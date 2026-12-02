// editor.js — Glimmertal-Baumeister: Ort bearbeiten, frei bauen, Rundgang, sichern, Export/Import. Eigentümer: Baumeister (B).
// Vertrag: technik.md 8.9. Zeichnet über die gemeinsame Spielfläche (stage.js) mit demselben Renderer und derselben Kollision
// wie die Partie. Kennt weder Sitzung noch Netz: Ablage, Welt-Metadaten und Rückwege kommen als Parameter.
//
// mountEditor(root, { blocks, shipped, origin, drafts, meta, onBack, onTestWorld }) → { dispose, debug }
//   root         Ebene der Sitzung; der Editor legt darin über createStage seine Fläche `.glim-play[data-view="builder"]` an
//   blocks       Blocktabelle ({ list, index }, technik.md 8.2)
//   shipped      mitgelieferter Ort (PlaceV1): Ausgangspunkt ohne gesicherten Entwurf und Ziel von „Zurücksetzen“
//   origin       Ursprung des Orts in der Editorwelt, für den Hof WEIDENHANG_ORIGIN
//   drafts       Ablage aus createDrafts({ db, validatePlace, blocks }) (loadDraft, putDraft)
//   meta         { seed, generator, bounds } der Editorwelt
//   onBack()     zurück ins Startmenü; bei ungesicherten Änderungen fragt der Editor vorher nach
//   onTestWorld(place)   „Testwelt anlegen“: geprüfter, unabhängiger Ort (validatePlace) aus dem aktuellen Entwurf
//   dispose()    beendet Bildschleife, Eingabe, Zeitgeber, gibt die Fläche frei; mehrfach aufrufbar
//   debug        Prüfhaken (unten bei `debug`); die Spielerin erreicht dasselbe über Eingabe, Schnellleiste und Werkzeugleiste
//
// Ablauf: Laden über drafts.loadDraft(shipped.id) (null → shipped; ungültig → Meldung, mitgelieferter Ort, Datensatz bleibt
// liegen). Eigene Welt mit genau diesem Ort. Jede Änderung geht über draft.apply/undo/redo, danach world.setPlaces mit
// draft.toPlace() und stage.dirty. Arten: 'build' (freies Fliegen ohne Kollision, Ich-Sicht, senkrechte Achse) und 'walk'
// (Rundgang: stepActor + moveBody + BODY, Schulterkamera mit sichtbarer Figur, V wechselt die Kamera). In beiden lässt sich
// setzen und abbauen, Reichweite REACH (Auge bis Zellmitte).
// Abbauen: Zelle des Bauplans → entfernen (Untergrund erscheint), nur Untergrund → ausdrückliche Luftzelle. Außerhalb der
// Ortsgröße ändert sich nichts, der Editor meldet es. Setzen schreibt den gewählten Block der Palette (alle festen Blöcke).
// Anker: alle als Marken (kind 'anchor'); „Anker hierher“ versetzt den gewählten auf die Zelle über dem Zielblock.

import { h } from '../../../../../core/util.js';
import { style, download } from '../../../../kit.js';
import { validatePlace, encodePlace, decodePlace, PLACE_FILE, inSize, placeToWorld, worldToPlace, posKey } from '../place-format.js';
import { createDraft } from './draft.js';
import { createWorld } from '../world/chunks.js';
import { moveBody, solidAt, BODY } from '../world/collision.js';
import { stepActor, eyeOf, lookDir, forwardOf, rightOf, bodyOverlapsCell, PITCH_LIMIT, MAX_DT } from '../sim/movement.js';
import { createStage } from '../stage.js';
import { attachInput } from '../ui/input.js';
import { mountHud, targetMarks } from '../ui/hud.js';

/** Reichweite im Editor: Auge bis Zellmitte, in Blöcken. */
export const REACH = 8;
/** Fluggeschwindigkeit in der Bauart, Blöcke je Sekunde. */
export const FLY_SPEED = 8;
export const EDITOR_MODES = Object.freeze(['build', 'walk']);
export const ANCHOR_NAMES = Object.freeze({ spawn: 'Startplatz', door: 'Tür', path: 'Weg' });

const PHYSICS = { moveBody, BODY };
const ME = 'baumeister';
const MSG_MS = 6000;
const AIR = 'block.air';

const ICONS = {
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  mode: '<path d="M4 8h13l-3-3"/><path d="M20 16H7l3 3"/>',
  anchor: '<path d="M6 21V4"/><path d="M6 4h11l-2.5 3.5L17 11H6"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4"/><path d="M8 20v-6h8v6"/>',
  export: '<path d="M12 15V4"/><path d="M7 9l5-5 5 5"/><path d="M5 15v5h14v-5"/>',
  import: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 15v5h14v-5"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/>',
  test: '<path d="M7 4h10"/><path d="M9 4v6l-5 9a1 1 0 0 0 1 1.5h14a1 1 0 0 0 1-1.5l-5-9V4"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
};

style('glimmer-editor', `
.glim-ed { position: absolute; inset: 0; z-index: 6; pointer-events: none; container-type: inline-size; color: #fff; font: 500 13px/1.25 system-ui, -apple-system, sans-serif; }
.glim-ed > * { pointer-events: auto; }
.glim-ed-bar { position: absolute; left: 8px; top: 8px; max-width: calc(100% - 16px); display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 4px;
  border-radius: 14px; background: rgba(10, 16, 26, .72); box-shadow: 0 0 0 .5px rgba(255, 255, 255, .22), 0 4px 18px rgba(0, 0, 0, .35);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.glim-play:has(.glim-touch) .glim-ed-bar { max-width: calc(100% - 300px); }
.glim-ed-btn { display: inline-flex; align-items: center; gap: 6px; min-width: 44px; min-height: 44px; padding: 0 10px; border: 0; border-radius: 10px;
  background: rgba(255, 255, 255, .08); color: inherit; font: inherit; font-weight: 600; cursor: pointer; text-shadow: 0 1px 2px rgba(0, 0, 0, .7);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .16); transition: background .12s; touch-action: manipulation; }
.glim-ed-btn svg { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round;
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, .6)); }
.glim-ed-btn:hover:not(:disabled) { background: rgba(255, 255, 255, .2); }
.glim-ed-btn:focus-visible, .glim-ed-sel:focus-visible { outline: 3px solid #ffe2a6; outline-offset: 1px; }
.glim-ed-btn:disabled { opacity: .4; cursor: default; }
.glim-ed-btn[data-act="save"] { background: rgba(120, 200, 110, .28); }
.glim-ed-btn[data-act="back"] { background: rgba(255, 255, 255, .04); }
.glim-ed-sel { min-height: 44px; max-width: 170px; padding: 0 8px; border: 0; border-radius: 10px; background: rgba(255, 255, 255, .92); color: #111; font: inherit; }
.glim-ed-sep { width: 1px; align-self: stretch; margin: 6px 2px; background: rgba(255, 255, 255, .22); }
.glim-ed-pill { display: inline-flex; align-items: center; min-height: 32px; padding: 0 10px; border-radius: 16px; font-weight: 700; white-space: nowrap;
  background: rgba(255, 255, 255, .12); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .2); }
.glim-ed-btn[data-act="mode"] { min-width: 112px; }
.glim-ed-btn[data-mode="walk"] { background: rgba(80, 170, 255, .42); }
.glim-ed-state[data-state="dirty"] { background: #ffd27a; color: #2a1d00; text-shadow: none; }
.glim-ed-state[data-state="saved"] { background: rgba(120, 210, 110, .55); }
.glim-ed-state[data-state="saving"] { background: rgba(255, 255, 255, .25); }
.glim-ed-msg { position: absolute; left: 8px; top: calc(var(--glim-ed-bar, 60px) + 14px); max-width: min(92%, 520px); padding: 8px 12px; border-radius: 12px;
  background: rgba(10, 16, 26, .78); box-shadow: 0 0 0 .5px rgba(255, 255, 255, .22), 0 4px 18px rgba(0, 0, 0, .35); text-shadow: 0 1px 2px rgba(0, 0, 0, .7);
  opacity: 0; transition: opacity .2s; pointer-events: none; }
.glim-ed-msg.is-on { opacity: 1; }
.glim-ed-msg[data-kind="error"] { box-shadow: 0 0 0 2px #ff9a7a, 0 4px 18px rgba(0, 0, 0, .35); }
.glim-ed-help { position: absolute; left: 10px; bottom: 10px; max-width: 34%; padding: 5px 9px; border-radius: 10px; font-size: 11.5px; line-height: 1.35;
  background: rgba(10, 16, 26, .55); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); pointer-events: none; }
.glim-ed-help kbd { font: inherit; font-weight: 700; color: #ffe2a6; }
.glim-play:has(.glim-touch) .glim-ed-help { display: none; }
.glim-ed-ask { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0, 0, 0, .45); }
.glim-ed-ask[hidden] { display: none; }
.glim-ed-card { width: min(92%, 380px); padding: 18px; border-radius: 16px; background: #1b2330; color: #fff; box-shadow: 0 10px 40px rgba(0, 0, 0, .5), 0 0 0 1px rgba(255, 255, 255, .15); }
.glim-ed-card b { display: block; font-size: 16px; margin-bottom: 6px; }
.glim-ed-card p { margin: 0 0 14px; line-height: 1.4; }
.glim-ed-card div { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
@container (max-width: 980px) { .glim-ed-btn:not([data-act="mode"]) span { display: none; } .glim-ed-sel { max-width: 124px; } .glim-ed-help { display: none; } }
@media (prefers-reduced-motion: reduce) { .glim-ed-btn, .glim-ed-msg { transition: none; } }
`);

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const icon = (name) => h('span', { html: `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`, style: { display: 'contents' } });

export function mountEditor(root, { blocks, shipped, origin, drafts, meta, onBack = () => {}, onTestWorld = () => {} }) {
  const at = [origin[0], origin[1], origin[2]];
  const palette = blocks.list.filter((d) => d.solid && d.id !== AIR).map((d) => d.id);
  let draft = createDraft(shipped, blocks);
  const placesOf = () => [{ origin: [...at], place: draft.toPlace() }];
  const world = createWorld({ meta, places: placesOf(), blocks });
  const stage = createStage({ root, blocks, world, mode: 'first', label: 'Baumeister: Ort bearbeiten', dataset: { view: 'builder' } });
  const { el, camera } = stage;
  el.dataset.state = 'loading';
  el.dataset.mode = 'build';
  const hud = mountHud(el, { blocks, onSlot: (n) => pickSlot(n) });

  // ---------- Zustand ----------
  let disposed = false;
  let ready = false;
  let raf = 0;
  let last = 0;
  let frames = 0;
  let mode = 'build';
  let walkCam = 'shoulder';
  const look = { yaw: 0, pitch: -0.35 };
  const axes = { right: 0, forward: 0, up: 0, jump: false };
  let pos = [0, 0, 0];                     // Fußpunkt; in der Bauart liegt das Auge BODY.eye darüber
  let motion = { vel: [0, 0, 0], onGround: false };
  let slot = Math.max(0, palette.indexOf('block.stone'));
  let target = null;
  let aimMode = 'break';
  let selected = 'spawn.1';
  let savedOnce = false;                   // ein gesicherter Stand existiert (geladen oder in dieser Sitzung gesichert)
  let saving = null;
  let lastMsg = { text: '', kind: '', n: 0 };      // n zählt die Meldungen (für Prüfungen)
  let anchorMarks = [];
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };

  // ---------- Werkzeugleiste ----------
  const btn = (act, label, title = label) => h('button.glim-ed-btn', { type: 'button', dataset: { act }, title, 'aria-label': title }, icon(act), label ? h('span', label) : null);
  const b = {
    undo: btn('undo', '', 'Zurücknehmen (Strg/Cmd+Z)'),
    redo: btn('redo', '', 'Wiederholen (Umschalt+Strg/Cmd+Z)'),
    mode: btn('mode', 'Bauen', 'Art wechseln zwischen Bauen und Rundgang (B)'),
    anchor: btn('anchor', 'Anker hierher', 'Gewählten Anker auf die Zelle über dem Zielblock setzen'),
    save: btn('save', 'Sichern', 'Entwurf sichern'),
    export: btn('export', 'Export', 'Bauplan als Datei exportieren'),
    import: btn('import', 'Import', 'Bauplan aus einer Datei importieren'),
    reset: btn('reset', 'Zurücksetzen', 'Auf den mitgelieferten Ort zurücksetzen (zurücknehmbar)'),
    test: btn('test', 'Testwelt', 'Testwelt mit diesem Entwurf anlegen'),
    back: btn('back', 'Menü', 'Zurück zum Startmenü'),
  };
  const statePill = h('span.glim-ed-pill.glim-ed-state', { role: 'status', 'aria-live': 'polite', dataset: { state: 'loading' } }, 'lädt …');
  const anchorSel = h('select.glim-ed-sel', { dataset: { field: 'anchor' }, 'aria-label': 'Anker wählen', title: 'Anker wählen' });
  const file = h('input', { type: 'file', accept: `.place,.json,application/json,text/plain`, hidden: true, tabIndex: -1, dataset: { field: 'import' } });
  const sep = () => h('span.glim-ed-sep', { 'aria-hidden': 'true' });
  const bar = h('div.glim-ed-bar', { role: 'toolbar', 'aria-label': 'Baumeister' },
    b.undo, b.redo, sep(), b.mode, sep(), anchorSel, b.anchor, sep(), b.save, statePill, b.export, b.import, b.reset, b.test, sep(), b.back, file);
  const msg = h('div.glim-ed-msg', { role: 'status', 'aria-live': 'polite' });
  const help = h('div.glim-ed-help', { html: 'Klick links <kbd>abbauen</kbd>, rechts <kbd>setzen</kbd> · <kbd>WASD</kbd> bewegen · '
    + '<kbd>Leertaste</kbd>/<kbd>Umschalt</kbd> hoch/runter · <kbd>B</kbd> Bauen/Rundgang · <kbd>1–9</kbd> Block · <kbd>Esc</kbd> Zeiger frei' });
  const askText = h('p');
  const ask = h('div.glim-ed-ask', { hidden: true, role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'Ungesicherte Änderungen' },
    h('div.glim-ed-card', h('b', 'Ungesicherte Änderungen'), askText,
      h('div',
        h('button.glim-ed-btn', { type: 'button', dataset: { act: 'ask-cancel' } }, 'Weiterbauen'),
        h('button.glim-ed-btn', { type: 'button', dataset: { act: 'ask-discard' } }, 'Verwerfen'),
        h('button.glim-ed-btn', { type: 'button', dataset: { act: 'ask-save' } }, 'Sichern und zurück'))));
  const ui = h('div.glim-ed', { dataset: { glimUi: '' } }, bar, msg, help, ask);
  el.append(ui);
  const placeBar = () => { if (!disposed) ui.style.setProperty('--glim-ed-bar', `${Math.round(bar.offsetHeight)}px`); };
  placeBar();
  const barObserver = new ResizeObserver(placeBar);
  barObserver.observe(bar);

  ui.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-act]');
    if (!t || t.disabled || disposed) return;
    command(t.dataset.act);
    // Mit der Maus geklickt: Tasten wieder an die Spielfläche (Leertaste soll steigen, nicht den Knopf auslösen)
    if (e.detail > 0 && ask.hidden && t.dataset.act !== 'import') stage.canvas.focus({ preventScroll: true });
  });
  anchorSel.addEventListener('change', () => { selected = anchorSel.value; refreshAnchors(); });
  file.addEventListener('change', () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    f.text().then((text) => { if (!disposed) importText(text); }, (err) => say(`Die Datei ließ sich nicht lesen: ${err?.message || err}`, 'error'));
  });
  ask.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); hideAsk(); } });

  function command(act) {
    switch (act) {
      case 'undo': return undo();
      case 'redo': return redo();
      case 'mode': return setMode(mode === 'build' ? 'walk' : 'build');
      case 'anchor': return act_('anchor');
      case 'save': return save();
      case 'export': return exportFile();
      case 'import': if (ready) file.click(); return null;
      case 'reset': return reset();
      case 'test': return testWorld();
      case 'back': return back();
      case 'ask-cancel': hideAsk(); return null;
      case 'ask-discard': hideAsk(); onBack(); return null;
      case 'ask-save':
        return save().then((r) => { if (r.ok && !disposed) { hideAsk(); onBack(); } else hideAsk(); return r; });
      default: return null;
    }
  }

  // ---------- Meldungen und Anzeige ----------
  let msgTimer = 0;
  function say(text, kind = 'info') {
    lastMsg = { text, kind, n: lastMsg.n + 1 };
    if (disposed) return;
    clearTimeout(msgTimer);
    timers.delete(msgTimer);
    msg.textContent = text;
    msg.dataset.kind = kind;
    msg.classList.toggle('is-on', !!text);
    if (text) msgTimer = later(() => msg.classList.remove('is-on'), kind === 'error' ? MSG_MS * 2 : MSG_MS);
  }
  function stateOf() {
    if (!ready) return 'loading';
    if (saving) return 'saving';
    if (draft.dirty) return 'dirty';
    return savedOnce ? 'saved' : 'clean';
  }
  const STATE_TEXT = { loading: 'lädt …', saving: 'sichert …', dirty: 'geändert', saved: 'Gesichert', clean: 'unverändert' };
  function refreshBar() {
    if (disposed) return;
    const st = stateOf();
    statePill.dataset.state = st;
    statePill.textContent = STATE_TEXT[st];
    b.undo.disabled = !ready || !draft.canUndo;
    b.redo.disabled = !ready || !draft.canRedo;
    for (const k of ['anchor', 'save', 'export', 'import', 'reset', 'test', 'mode']) b[k].disabled = !ready;
    b.save.disabled = !ready || !!saving;
    b.mode.dataset.mode = mode;
    b.mode.lastChild.textContent = mode === 'build' ? 'Bauen' : 'Rundgang';
  }
  function refreshAnchors() {
    const list = draft.toPlace().anchors;
    if (!list.some((a) => a.id === selected)) selected = list[0]?.id ?? '';
    const want = list.map((a) => `${a.id}|${a.kind}`).join(',');
    if (anchorSel.dataset.list !== want) {
      anchorSel.dataset.list = want;
      anchorSel.replaceChildren(...list.map((a) => h('option', { value: a.id }, `${a.id} · ${ANCHOR_NAMES[a.kind] || a.kind}`)));
    }
    anchorSel.value = selected;
    anchorMarks = list.map((a) => ({ pos: placeToWorld(at, a.pos), kind: 'anchor', anchorKind: a.kind, active: a.id === selected }));
  }

  // ---------- Palette ----------
  const slots = () => palette.slice(0, 9).map((blockId) => ({ blockId, count: null }));
  function pickSlot(n) {
    const len = Math.min(9, palette.length);
    slot = ((Number(n) || 0) % len + len) % len;
    offInput?.setSlot(slot);
    hud.setSlots(slots(), slot);
  }

  // ---------- Änderungen ----------
  /** Ergebnis von apply/undo/redo in die Welt übernehmen. */
  function commit(result) {
    if (!result?.changed) return false;
    stage.dirty(world.setPlaces(placesOf()));
    refreshAnchors();
    refreshBar();
    if (mode === 'walk') unstick();
    return true;
  }
  function change(c) {
    if (!ready) { say('Der Entwurf wird noch geladen …'); return false; }
    let r;
    try { r = draft.apply(c); } catch (err) { say(err?.message || String(err), 'error'); return false; }
    return commit(r);
  }
  const outside = () => say(`Außerhalb des Orts „${draft.id}“ (${draft.size.join(' × ')}): hier ändert der Baumeister nichts.`);

  function breakAt(cell) {
    const local = worldToPlace(at, cell);
    if (!inSize(draft.size, local)) { outside(); return false; }
    // Zelle des Bauplans entfernen (der Untergrund erscheint wieder), sonst den Untergrund ausdrücklich freiräumen
    return change({ cells: [{ pos: local, blockId: draft.blockAt(local) !== null ? null : AIR }] });
  }
  function placeAt(cell) {
    if (!cell) { say('Hier lässt sich nichts setzen.'); return false; }
    const local = worldToPlace(at, cell);
    if (!inSize(draft.size, local)) { outside(); return false; }
    if (mode === 'walk' && bodyOverlapsCell(pos, cell, BODY)) { say('Da stehst du gerade selbst.'); return false; }
    return change({ cells: [{ pos: local, blockId: palette[slot] }] });
  }
  function anchorAt(hit) {
    const a = selected ? draft.anchor(selected) : null;
    if (!a) { say('Kein Anker gewählt.'); return false; }
    const local = worldToPlace(at, [hit[0], hit[1] + 1, hit[2]]);
    if (!inSize(draft.size, local)) { outside(); return false; }
    const done = change({ anchors: [{ id: a.id, kind: a.kind, pos: local }] });
    if (done) say(`Anker „${a.id}“ steht jetzt bei ${local.join(', ')}.`);
    return done;
  }
  /** Bedienweg: Abbauen, Setzen oder Anker am aktuellen Ziel. → true, wenn sich der Entwurf geändert hat */
  function act_(name) {
    if (name === 'break' || name === 'place') aimMode = name;
    if (!ready) { say('Der Entwurf wird noch geladen …'); return false; }
    if (!target) { if (name === 'anchor') say('Zuerst einen Block anvisieren.'); return false; }
    if (name === 'break') return breakAt(target.hit);
    if (name === 'place') return target.adjacent ? placeAt(target.adjacent) : (say('Hier lässt sich nichts setzen.'), false);
    if (name === 'anchor') return anchorAt(target.hit);
    return false;
  }
  function undo() {
    if (!ready) return false;
    const r = draft.undo();
    if (!r.changed) { say('Nichts zum Zurücknehmen.'); return false; }
    return commit(r);
  }
  function redo() {
    if (!ready) return false;
    const r = draft.redo();
    if (!r.changed) { say('Nichts zum Wiederholen.'); return false; }
    return commit(r);
  }
  /** Ersetzt den ganzen Inhalt des Entwurfs durch `place` als einen zurücknehmbaren Schritt. */
  function replaceWith(place) {
    const cur = draft.toPlace();
    const want = new Map(place.cells.map(([x, y, z, p]) => [posKey([x, y, z]), place.palette[p]]));
    const cells = cur.cells.filter(([x, y, z]) => !want.has(posKey([x, y, z]))).map(([x, y, z]) => ({ pos: [x, y, z], blockId: null }));
    for (const [k, blockId] of want) cells.push({ pos: k.split(',').map(Number), blockId });
    const ids = new Set(place.anchors.map((a) => a.id));
    const anchors = cur.anchors.filter((a) => !ids.has(a.id)).map((a) => ({ id: a.id, kind: a.kind, pos: null }));
    for (const a of place.anchors) anchors.push({ id: a.id, kind: a.kind, pos: [...a.pos] });
    return change({ cells, anchors });
  }
  function reset() {
    if (!ready) return false;
    const done = replaceWith(validatePlace(shipped, blocks));
    say(done ? 'Auf den mitgelieferten Ort zurückgesetzt. „Zurücknehmen“ holt den vorigen Stand zurück.' : 'Der Entwurf entspricht schon dem mitgelieferten Ort.');
    return done;
  }

  // ---------- Sichern, Export, Import, Testwelt, Rückweg ----------
  /** Entwurf sichern. „Gesichert“ erst nach dem aufgelösten putDraft. → Promise<{ ok, error? }> */
  function save() {
    if (!ready) return Promise.resolve({ ok: false, error: 'Der Entwurf wird noch geladen.' });
    if (saving) return saving;
    const place = draft.toPlace();
    const snap = JSON.stringify(place);
    saving = (async () => {
      try {
        await drafts.putDraft(place);
      } catch (err) {
        const text = err?.message || String(err);
        saving = null;
        if (!disposed) { say(`Sichern fehlgeschlagen: ${text}`, 'error'); refreshBar(); }
        return { ok: false, error: text };
      }
      saving = null;
      if (disposed) return { ok: true };
      // Nur den Stand als gesichert markieren, der wirklich in der Ablage liegt
      if (JSON.stringify(draft.toPlace()) === snap) { draft.markSaved(); savedOnce = true; say('Entwurf gesichert.'); } else say('Gesichert. Inzwischen gibt es weitere Änderungen.');
      refreshBar();
      return { ok: true };
    })();
    refreshBar();
    return saving;
  }
  const fileName = () => `${draft.id}.${PLACE_FILE}`;
  const exportText = () => encodePlace(draft.toPlace());
  function exportFile() {
    if (!ready) return null;
    const name = fileName();
    download(name, exportText(), 'application/json');
    say(`Bauplan exportiert als „${name}“.`);
    return name;
  }
  /** Importiert den Text einer Ortsdatei als einen zurücknehmbaren Schritt. → { ok, changed?, error? } */
  function importText(text) {
    if (!ready) return { ok: false, error: 'Der Entwurf wird noch geladen.' };
    let place;
    try { place = decodePlace(text, blocks); } catch (err) {
      const m = err?.message || String(err);
      say(`Import fehlgeschlagen: ${m}. Der Entwurf bleibt unverändert.`, 'error');
      return { ok: false, error: m, field: err?.field ?? null, reason: err?.reason ?? null };
    }
    const size = draft.size;
    let why = null;
    if (place.id !== draft.id) why = `Die Datei enthält den Ort „${place.id}“, bearbeitet wird „${draft.id}“`;
    else if (place.size.some((v, i) => v !== size[i])) why = `Die Datei hat die Größe ${place.size.join(' × ')}, der Ort ${size.join(' × ')}`;
    if (why) { say(`Import fehlgeschlagen: ${why}. Der Entwurf bleibt unverändert.`, 'error'); return { ok: false, error: why }; }
    const changed = replaceWith(place);
    say(changed ? 'Bauplan importiert. „Zurücknehmen“ holt den vorigen Stand zurück.' : 'Die Datei entspricht schon dem Entwurf.');
    return { ok: true, changed };
  }
  function testWorld() {
    if (!ready) return null;
    let place;
    try { place = validatePlace(draft.toPlace(), blocks); } catch (err) { say(`Der Entwurf ist nicht gültig: ${err?.message || err}`, 'error'); return null; }
    onTestWorld(place);
    return place;
  }
  function showAsk() {
    askText.textContent = saving ? 'Der Entwurf wird gerade gesichert.' : 'Der Entwurf hat Änderungen, die noch nicht gesichert sind. Ohne Sichern gehen sie verloren.';
    ask.hidden = false;
    offInput?.release();
    ask.querySelector('[data-act="ask-save"]').focus({ preventScroll: true });
  }
  function hideAsk() {
    if (ask.hidden) return;
    ask.hidden = true;
    if (!disposed) stage.canvas.focus({ preventScroll: true });
  }
  /** Zurück zum Startmenü: ohne ungesicherte Änderungen sofort, sonst erst nachfragen. → 'left' | 'asked' */
  function back() {
    if (ready && (draft.dirty || saving)) { showAsk(); return 'asked'; }
    onBack();
    return 'left';
  }

  // ---------- Arten, Bewegung, Zielen ----------
  const footOf = (cell) => [cell[0] + 0.5, cell[1], cell[2] + 0.5];
  function spawnFoot() {
    const list = draft.toPlace().anchors;
    const a = list.find((x) => x.id === 'spawn.1') || list.find((x) => x.kind === 'spawn') || list[0];
    if (a) return footOf(placeToWorld(at, a.pos));
    const s = draft.size;
    return groundBelow([at[0] + s[0] / 2, at[1] + s[1], at[2] + s[2] / 2], true) || [at[0] + s[0] / 2, at[1] + s[1], at[2] + s[2] / 2];
  }
  /** Fester Boden unter einem Punkt mit zwei freien Zellen darüber → Fußpunkt in der Zellmitte oder null. */
  function groundBelow(p, fromEye = false) {
    const x = Math.floor(p[0]), z = Math.floor(p[2]);
    const { min, max } = world.bounds;
    let y = Math.min(Math.floor(p[1] + (fromEye ? 0 : BODY.eye)), max[1] - 3);
    for (; y >= min[1]; y--) {
      if (solidAt(world, x, y, z) && !solidAt(world, x, y + 1, z) && !solidAt(world, x, y + 2, z)) return [x + 0.5, y + 1, z + 0.5];
    }
    return null;
  }
  function bodyBlocked(p) {
    const r = BODY.radius - 1e-4;
    for (let y = Math.floor(p[1]); y <= Math.floor(p[1] + BODY.height - 1e-4); y++) {
      for (let x = Math.floor(p[0] - r); x <= Math.floor(p[0] + r); x++) {
        for (let z = Math.floor(p[2] - r); z <= Math.floor(p[2] + r); z++) if (solidAt(world, x, y, z)) return true;
      }
    }
    return false;
  }
  /** Steckt die Figur nach einer Änderung in Blöcken, hebt sie auf die nächste freie Höhe. */
  function unstick() {
    for (let i = 0; i < 24 && bodyBlocked(pos); i++) pos = [pos[0], Math.floor(pos[1]) + 1, pos[2]];
  }
  /**
   * Art wechseln. 'walk' beginnt auf festem Grund unter der Kamera, sonst (oder mit where = 'spawn') am Anker spawn.1.
   * 'build' fliegt von der aktuellen Stelle aus weiter. → neue Art
   */
  function setMode(next, where = null) {
    if (!EDITOR_MODES.includes(next)) return mode;
    if (next === 'walk') {
      const ground = where === 'spawn' ? null : groundBelow(pos);
      pos = ground && !bodyBlocked(ground) ? ground : spawnFoot();
      motion = { vel: [0, 0, 0], onGround: false };
      unstick();
      camera.setMode(walkCam);
    } else {
      motion = { vel: [0, 0, 0], onGround: false };
      camera.setMode('first');
    }
    const changed = next !== mode;
    mode = next;
    el.dataset.mode = mode;
    refreshBar();
    if (changed) say(mode === 'walk' ? 'Rundgang: mit Kollision und Schwerkraft wie in der Partie. V wechselt die Kamera.' : 'Bauen: freies Fliegen, Leertaste hoch, Umschalt runter.');
    return mode;
  }
  function fly(dt) {
    let { right, forward } = axes;
    const len = Math.hypot(right, forward);
    if (len > 1) { right /= len; forward /= len; }
    const f = forwardOf(look.yaw), r = rightOf(look.yaw);
    const s = FLY_SPEED * dt;
    const { min, max } = world.bounds;
    pos = [
      clamp(pos[0] + (f[0] * forward + r[0] * right) * s, min[0] + 0.5, max[0] - 0.5),
      clamp(pos[1] + clamp(axes.up, -1, 1) * s, min[1] - BODY.eye + 0.5, max[1] + 16),
      clamp(pos[2] + (f[2] * forward + r[2] * right) * s, min[2] + 0.5, max[2] - 0.5),
    ];
  }
  function walk(dt) {
    const actor = { id: ME, slot: 1, pos, yaw: look.yaw, pitch: look.pitch };
    const out = stepActor(world, PHYSICS, actor, motion, { right: axes.right, forward: axes.forward, jump: axes.jump, yaw: look.yaw, pitch: look.pitch }, dt);
    pos = out.actor.pos;
    motion = out.motion;
    if (pos[1] < world.bounds.min[1] - 4) { pos = spawnFoot(); motion = { vel: [0, 0, 0], onGround: false }; }
  }
  /** Zielblock wie in der Partie: Strahl vom Auge; in der Schulterkamera erst der Punkt unter dem Fadenkreuz. */
  function aim(cam) {
    const eye = eyeOf(pos, BODY);
    const dir = lookDir(look.yaw, look.pitch);
    let toward = dir;
    if (mode === 'walk' && cam && camera.mode !== 'first') {
      const t0 = Math.max(0, (eye[0] - cam.eye[0]) * dir[0] + (eye[1] - cam.eye[1]) * dir[1] + (eye[2] - cam.eye[2]) * dir[2]);
      const from = [cam.eye[0] + dir[0] * t0, cam.eye[1] + dir[1] * t0, cam.eye[2] + dir[2] * t0];
      const far = REACH + 2;
      const seen = stage.raycast(from, dir, far);
      if (!seen || seen.distance > 0) {
        const d = seen ? seen.distance + 0.01 : far;
        const v = [from[0] + dir[0] * d - eye[0], from[1] + dir[1] * d - eye[1], from[2] + dir[2] * d - eye[2]];
        if (Math.hypot(v[0], v[1], v[2]) > 1e-6) toward = v;
      }
    }
    const hit = stage.raycast(eye, toward, REACH + 1);
    if (!hit) return null;
    const near = (c) => Math.hypot(c[0] + 0.5 - eye[0], c[1] + 0.5 - eye[1], c[2] + 0.5 - eye[2]) <= REACH;
    if (!near(hit.hit)) return null;
    const canPlace = !!hit.adjacent && near(hit.adjacent) && world.inBounds(...hit.adjacent);
    const local = worldToPlace(at, hit.hit);
    return { hit: hit.hit, adjacent: hit.adjacent, blockId: hit.blockId, canPlace, local, inside: inSize(draft.size, local) };
  }

  // ---------- Eingabe ----------
  let offInput = null;
  offInput = attachInput(el, {
    onMove(m) { axes.right = m.right; axes.forward = m.forward; axes.jump = !!m.jump; axes.up = Number(m.up) || 0; },
    onLook(d) { look.yaw += d.dyaw; look.pitch = clamp(look.pitch + d.dpitch, -PITCH_LIMIT, PITCH_LIMIT); },
    onAction(name, detail) {
      if (disposed) return;
      if (name === 'slot') pickSlot(detail);
      else if (name === 'camera') {
        if (mode === 'walk') { walkCam = camera.mode === 'shoulder' ? 'first' : 'shoulder'; camera.setMode(walkCam); }
      } else if (name === 'menu') {
        if (!ask.hidden) hideAsk();
        else offInput?.release();
      } else if (name === 'undo') undo();
      else if (name === 'redo') redo();
      else if (name === 'mode') setMode(mode === 'build' ? 'walk' : 'build');
      else if (name === 'break' || name === 'place') act_(name);
    },
  }, { editor: true, slots: Math.min(9, palette.length) });
  pickSlot(slot);

  // ---------- Bildschleife ----------
  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    let dt = (now - (last || now)) / 1000;
    last = now;
    if (dt > 0.25) dt = 0;                       // nach Pause oder Tabwechsel den verstrichenen Zeitraum verwerfen
    dt = Math.min(dt, MAX_DT);
    if (dt > 0) { if (mode === 'build') fly(dt); else walk(dt); }
    const cam = stage.look({ pos, yaw: look.yaw, pitch: look.pitch });
    target = ready ? aim(cam) : null;
    const ziel = target ? { hit: target.hit, adjacent: target.adjacent, blockId: target.blockId, mode: aimMode === 'place' && target.canPlace ? 'place' : 'break' } : null;
    hud.setTarget(ziel);
    const actors = mode === 'walk' && camera.mode !== 'first' ? [{ id: ME, slot: 1, pos, yaw: look.yaw, pitch: look.pitch }] : [];
    stage.draw({ actors, marks: [...targetMarks(ziel), ...anchorMarks], time: now / 1000 });
    frames += 1;
  }

  // ---------- Start: Blick auf den Hof, Entwurf laden ----------
  {
    const s = spawnFoot();
    pos = [s[0] + 0.5, s[1] + 2.5, s[2] + 7];
    look.yaw = 0;
    look.pitch = -0.3;
  }
  refreshAnchors();
  refreshBar();
  raf = requestAnimationFrame(frame);

  const loading = (async () => {
    let loaded = null;
    let note = '';
    try {
      loaded = await drafts.loadDraft(shipped.id);
    } catch (err) {
      note = err?.code === 'invalid_draft'
        ? `${err.message} Du beginnst mit dem mitgelieferten Ort.`
        : `Der gesicherte Entwurf ließ sich nicht laden (${err?.message || err}). Du beginnst mit dem mitgelieferten Ort.`;
    }
    if (disposed) return;
    if (loaded) {
      try {
        draft = createDraft(loaded, blocks);
        savedOnce = true;
        stage.dirty(world.setPlaces(placesOf()));
      } catch (err) {
        draft = createDraft(shipped, blocks);
        note = `Der gesicherte Entwurf passt nicht zu diesem Ort (${err?.message || err}). Du beginnst mit dem mitgelieferten Ort.`;
      }
    }
    ready = true;
    el.dataset.state = 'ready';
    refreshAnchors();
    refreshBar();
    if (note) say(note, 'error');
  })();

  // ---------- Aufräumen ----------
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    try { offInput?.(); } catch (err) { console.error('[glimmer] Eingabe', err); }
    offInput = null;
    try { hud.dispose(); } catch (err) { console.error('[glimmer] HUD', err); }
    for (const t of timers) clearTimeout(t);
    timers.clear();
    barObserver.disconnect();
    ui.remove();
    stage.dispose();
  }

  /** Prüfhaken für die Browserprüfungen. */
  const debug = {
    get draft() { return draft; },
    world, stage, el, hud, blocks, palette,
    origin: [...at],
    get input() { return offInput; },
    ready: loading,
    isReady: () => ready,
    mode: () => mode,
    setMode,
    look(yaw, pitch) { look.yaw = yaw; look.pitch = clamp(pitch, -PITCH_LIMIT, PITCH_LIMIT); },
    move(right = 0, forward = 0, up = 0, jump = false) { axes.right = right; axes.forward = forward; axes.up = up; axes.jump = !!jump; },
    pose: () => ({ pos: [...pos], yaw: look.yaw, pitch: look.pitch, onGround: !!motion.onGround, camera: camera.mode, eye: eyeOf(pos, BODY) }),
    setPose({ pos: p = pos, yaw = look.yaw, pitch = look.pitch } = {}) { pos = [p[0], p[1], p[2]]; look.yaw = yaw; look.pitch = clamp(pitch, -PITCH_LIMIT, PITCH_LIMIT); motion = { vel: [0, 0, 0], onGround: false }; },
    target: () => (target ? { ...target, hit: [...target.hit], adjacent: target.adjacent && [...target.adjacent] } : null),
    act: act_,
    pick(blockId) { const i = palette.indexOf(blockId); if (i >= 0) pickSlot(i); return palette[slot]; },
    selected: () => palette[slot],
    selectAnchor(id) { selected = id; refreshAnchors(); return selected; },
    anchor: () => selected,
    anchorMarks: () => anchorMarks.map((m) => ({ ...m, pos: [...m.pos] })),
    undo, redo, save, reset, back, testWorld, command,
    dirty: () => draft.dirty,
    state: () => stateOf(),
    status: () => ({ ...lastMsg }),
    block: (x, y, z) => world.getBlock(x, y, z),
    cell: (x, y, z) => draft.blockAt([x, y, z]),
    exportText,
    importText,
    fileName,
    frames: () => frames,
    stats: () => stage.stats(),
  };
  return { dispose, debug };
}
