// editor.js — Glimmertal-Baumeister: Ort bearbeiten, frei bauen, Rundgang, Flächen versetzen, sichern, Export/Import.
// Eigentümer: Baumeister (B). Vertrag: technik.md 8.9 und 11.7. Exporte: mountEditor, REACH, FLY_SPEED, EDITOR_MODES,
// ANCHOR_NAMES, PAGE_SIZE, SELECT_KEYS, editorPalette. Zeichnet über die gemeinsame Spielfläche (stage.js) mit demselben Renderer und derselben Kollision
// wie die Partie. Kennt weder Sitzung noch Netz: Ablage, Welt-Metadaten und Rückwege kommen als Parameter.
//
// mountEditor(root, { blocks, shipped, origin, drafts, meta, onBack, onTestWorld }) → { dispose, calm, debug }
//   root         Ebene der Sitzung; der Editor legt darin über createStage seine Fläche `.glim-play[data-view="builder"]` an
//   blocks       Blocktabelle ({ list, index }, technik.md 8.2)
//   shipped      mitgelieferter Ort (PlaceV1): Ausgangspunkt ohne gesicherten Entwurf und Ziel von „Zurücksetzen“
//   origin       Ursprung des Orts in der Editorwelt, für den Hof WEIDENHANG_ORIGIN
//   drafts       Ablage aus createDrafts({ db, validatePlace, blocks }) (loadDraft, putDraft)
//   meta         { seed, generator, bounds } der Editorwelt
//   onBack({ keep })     zurück ins Startmenü; bei ungesicherten Änderungen fragt der Editor vorher nach
//   onTestWorld(place, { keep })   „Testwelt anlegen“: geprüfter, unabhängiger Ort (validatePlace) aus dem aktuellen Entwurf;
//                fragt vorher ebenso. keep: false heißt „Verwerfen“ oder „Ohne Sichern testen“ und geht an dispose weiter
//   dispose({ keep = true })   beendet Bildschleife, Eingabe, Zeitgeber, gibt die Fläche frei; mehrfach aufrufbar. Ein geänderter
//                Entwurf wird dabei still gesichert, außer mit keep: false. → Promise, erfüllt nach dem Sichern
//   calm()       lässt alles Gehaltene los und gibt den Zeiger frei, bevor eine Fläche der Sitzung aufgeht
//   debug        Prüfhaken (unten bei `debug`); die Spielerin erreicht dasselbe über Eingabe, Schnellleiste und Werkzeugleiste
//
// Ablauf: Laden über drafts.loadDraft(shipped.id) (null → shipped; ungültig → Meldung, mitgelieferter Ort, Datensatz bleibt
// liegen). Eigene Welt mit genau diesem Ort. Jede Änderung geht über draft.apply/undo/redo, danach world.setPlaces mit
// draft.toPlace() und stage.dirty. Arten: 'build' (freies Fliegen ohne Kollision, Ich-Sicht, senkrechte Achse) und 'walk'
// (Rundgang: stepActor + moveBody + BODY, Schulterkamera mit sichtbarer Figur, V wechselt die Kamera). In beiden lässt sich
// setzen und abbauen, Reichweite REACH (Auge bis Zellmitte).
// Abbauen: Zelle des Bauplans → entfernen (Untergrund erscheint), nur Untergrund → ausdrückliche Luftzelle. Außerhalb der
// Ortsgröße ändert sich nichts, der Editor meldet es. Setzen schreibt den gewählten Block der Palette.
// Palette (11.7): alle Blöcke, die sich im Spiel setzen lassen (abbaubar), dazu block.water; ohne Luft, block.soil,
// block.soil_sown und block.seeds. Die Schnellleiste zeigt sie in Seiten zu PAGE_SIZE (Knöpfe ‹ › oder Taste N), gegliedert nach
// den Blockgruppen aus content/blocks.js (groupIds: Natur, Baustoff, Farbe, Möbel, Licht): Jede Seite gehört zu genau einer
// Gruppe, die Auswahl „Gruppe“ neben den Knöpfen springt auf deren erste Seite (7A · 7B).
// Anker: alle als Marken (kind 'anchor'); „Anker hierher“ versetzt den gewählten auf die Zelle über dem Zielblock.
// Flächenauswahl (11.7): Werkzeug „Auswahl“ (Knopf oder F). Dann setzt Abbauen (Linksklick, Touch „Abbauen“, Q oder „Ecke 1“)
// die erste und Setzen (Rechtsklick, Touch „Setzen“, E oder „Ecke 2“) die zweite Ecke am Zielblock. Der Quader lässt sich
// bis zum höchsten Block über seiner Grundfläche erweitern („Bis oben“ oder H: so umfasst eine Auswahl am Boden ein ganzes
// Haus samt Dach), in der Vorschau verschieben (Pfeile der Auswahlleiste oder I J K L waagrecht relativ zum Blick, U hoch, O runter) und mit
// „Versetzen“ (Eingabetaste) samt seiner Anker als EIN zurücknehmbarer Schritt versetzen (moveChange aus draft.js). Die
// Auswahl wandert mit. X oder „Aufheben“ verwirft sie. Marken: Ecken der Auswahl weiß, Ecken des Ziels gelb, Anker im Ziel.

import { controlSvg } from '../ui/pixels.js';
import { h } from '../../../../../core/util.js';
import { style, download } from '../../../../kit.js';
import { validatePlace, encodePlace, decodePlace, PLACE_FILE, inSize, placeToWorld, worldToPlace, posKey } from '../place-format.js';
import { createDraft, boxOf, boxCells, inBox, moveChange } from './draft.js';
import { createWorld } from '../world/chunks.js';
import { moveBody, solidAt, BODY } from '../world/collision.js';
import { stepActor, eyeOf, lookDir, forwardOf, rightOf, bodyOverlapsCell, PITCH_LIMIT, MAX_DT } from '../sim/movement.js';
import { createStage } from '../stage.js';
import { attachInput } from '../ui/input.js';
import { mountHud, targetMarks } from '../ui/hud.js';
import { groupIds } from '../content/blocks.js';

/** Reichweite im Editor: Auge bis Zellmitte, in Blöcken. */
export const REACH = 8;
/** Fluggeschwindigkeit in der Bauart, Blöcke je Sekunde. */
export const FLY_SPEED = 8;
export const EDITOR_MODES = Object.freeze(['build', 'walk']);
export const ANCHOR_NAMES = Object.freeze({ spawn: 'Startplatz', door: 'Tür', path: 'Weg' });
/** Plätze je Seite der Palette (eine Schnellleiste). */
export const PAGE_SIZE = 9;
/** Tasten der Flächenauswahl und der Palette (KeyboardEvent.code), zusätzlich zu EDITOR_KEYS aus ui/input.js. */
export const SELECT_KEYS = Object.freeze({
  tool: 'KeyF', cornerA: 'KeyQ', cornerB: 'KeyE', top: 'KeyH', clear: 'KeyX', move: 'Enter, NumpadEnter',
  fwd: 'KeyI', back: 'KeyK', left: 'KeyJ', right: 'KeyL', up: 'KeyU', down: 'KeyO', page: 'KeyN',
});
const KEY_ACT = {
  KeyF: 'select', KeyQ: 'sel-a', KeyE: 'sel-b', KeyH: 'sel-top', KeyX: 'sel-clear', Enter: 'sel-move', NumpadEnter: 'sel-move',
  KeyI: 'sel-fwd', KeyK: 'sel-back', KeyJ: 'sel-left', KeyL: 'sel-right', KeyU: 'sel-up', KeyO: 'sel-down', KeyN: 'page-next',
};
/** Blöcke der Palette in Tabellenfolge: setzbar (abbaubar) oder Wasser, ohne Luft (11.7). */
export const editorPalette = (blocks) => blocks.list.filter((d) => d.id !== AIR && (d.breakable || d.id === WATER)).map((d) => d.id);

const PHYSICS = { moveBody, BODY };
const ME = 'baumeister';
const MSG_MS = 6000;
const AIR = 'block.air';
const WATER = 'block.water';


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
.glim-ed-btn[data-act="select"][aria-pressed="true"] { background: rgba(255, 214, 120, .5); }
.glim-ed-page { min-width: 74px; justify-content: center; }
.glim-ed-selbar { position: absolute; left: 8px; top: calc(var(--glim-ed-bar, 60px) + 14px); max-width: calc(100% - 16px); display: flex;
  flex-wrap: wrap; align-items: center; gap: 4px; padding: 4px; border-radius: 14px; background: rgba(40, 30, 6, .74);
  box-shadow: 0 0 0 1px rgba(255, 214, 120, .55), 0 4px 18px rgba(0, 0, 0, .35); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.glim-ed-selbar[hidden] { display: none; }
.glim-play:has(.glim-touch) .glim-ed-selbar { max-width: calc(100% - 300px); }
.glim-ed-selinfo { padding: 0 8px; font-weight: 600; white-space: nowrap; text-shadow: 0 1px 2px rgba(0, 0, 0, .7); }
.glim-ed-btn[data-act="sel-move"] { background: rgba(255, 214, 120, .42); }
.glim-ed-msg { position: absolute; left: 8px; top: calc(var(--glim-ed-bar, 60px) + var(--glim-ed-sel, 0px) + var(--glim-ed-tip, 0px) + 14px); max-width: min(92%, 520px); padding: 8px 12px; border-radius: 12px;
  background: rgba(10, 16, 26, .78); box-shadow: 0 0 0 .5px rgba(255, 255, 255, .22), 0 4px 18px rgba(0, 0, 0, .35); text-shadow: 0 1px 2px rgba(0, 0, 0, .7);
  opacity: 0; transition: opacity .2s; pointer-events: none; }
.glim-ed-msg.is-on { opacity: 1; }
.glim-ed-msg[data-kind="error"] { box-shadow: 0 0 0 2px #ff9a7a, 0 4px 18px rgba(0, 0, 0, .35); }
.glim-ed-help { position: absolute; left: 10px; bottom: 88px; max-width: 34%; padding: 5px 9px; border-radius: 10px; font-size: 11.5px; line-height: 1.35;
  background: rgba(10, 16, 26, .55); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); pointer-events: none; }
.glim-ed-help p { margin: 0; }
.glim-ed-help[data-open="false"], .glim-ed-help .touch, .glim-play:has(.glim-touch) .glim-ed-help .keys { display: none; }
.glim-play:has(.glim-touch) .glim-ed-help .touch { display: block; }
.glim-ed-help kbd { font: inherit; font-weight: 700; color: #ffe2a6; }
/* Mit Touch und im schmalen Fenster kommt die Hilfe erst mit „?“ und steht dann unter der Leiste */
.glim-play:has(.glim-touch) .glim-ed-help { left: 8px; top: calc(var(--glim-ed-bar, 60px) + var(--glim-ed-sel, 0px) + 14px); bottom: auto; max-width: min(92%, 460px); padding: 9px 13px; font-size: 14px; line-height: 1.45; }
.glim-play:has(.glim-touch) .glim-ed-help:not([data-open="true"]) { display: none; }
.glim-ed-btn[data-act="help"] { justify-content: center; font-size: 17px; }
.glim-ed-btn[data-act="help"][aria-expanded="true"] { background: rgba(255, 214, 120, .5); }
.glim-ed-ask { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0, 0, 0, .45); }
.glim-ed-ask[hidden] { display: none; }
.glim-ed-card { width: min(92%, 380px); padding: 18px; border-radius: 16px; background: #1b2330; color: #fff; box-shadow: 0 10px 40px rgba(0, 0, 0, .5), 0 0 0 1px rgba(255, 255, 255, .15); }
.glim-ed-card b { display: block; font-size: 16px; margin-bottom: 6px; }
.glim-ed-card p { margin: 0 0 14px; line-height: 1.4; }
.glim-ed-card div { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
@container (max-width: 980px) {
  .glim-ed-btn:not([data-act="mode"]):not([data-act="sel-move"]):not([data-act="test"]):not([data-act="back"]) span { display: none; }
  .glim-ed-sel { max-width: 124px; }
  .glim-ed-help { left: 8px; top: calc(var(--glim-ed-bar, 60px) + var(--glim-ed-sel, 0px) + 14px); bottom: auto; max-width: min(92%, 460px); padding: 9px 13px; font-size: 14px; line-height: 1.45; }
  .glim-ed-help:not([data-open="true"]) { display: none; }
}
/* Handy: Die Leiste ist eine Spalte über die ganze Höhe. „?“ steht oben, die Hilfe liegt darüber und lässt Berührungen durch */
@container (max-width: 719.98px) {
  .glim-ed-btn:is([data-act="test"], [data-act="back"]) span { display: none; }
  .glim-ed-btn[data-act="help"] { order: -1; }
  .glim-play:has(.glim-touch) .glim-ed-help { top: 66px; }
  .glim .glim-play:has(.glim-touch) .glim-ed-help { background-color: #22342d; }
}
@media (prefers-reduced-motion: reduce) { .glim-ed-btn, .glim-ed-msg { transition: none; } }
`);

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const icon = (name) => h('span', { html: controlSvg(name), style: { display: 'contents' } });

export function mountEditor(root, { blocks, shipped, origin, drafts, meta, onBack = () => {}, onTestWorld = () => {} }) {
  const at = [origin[0], origin[1], origin[2]];
  const palette = editorPalette(blocks);
  // Seiten je Blockgruppe (7B): { group, name, ids } mit höchstens PAGE_SIZE Blöcken
  const pageSet = groupIds(palette, blocks).flatMap((g) => Array.from({ length: Math.ceil(g.ids.length / PAGE_SIZE) },
    (_, i) => ({ group: g.id, name: g.name, ids: g.ids.slice(i * PAGE_SIZE, i * PAGE_SIZE + PAGE_SIZE) })));
  if (!pageSet.length) pageSet.push({ group: '', name: 'Blöcke', ids: palette.slice(0, PAGE_SIZE) });
  const pages = pageSet.length;
  let draft = createDraft(shipped, blocks);
  const placesOf = () => [{ origin: [...at], place: draft.toPlace() }];
  const world = createWorld({ meta, places: placesOf(), blocks });
  const stage = createStage({ root, blocks, world, mode: 'first', stillWater: true, label: 'Baumeister: Ort bearbeiten', dataset: { view: 'builder' } });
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
  let page = Math.max(0, pageSet.findIndex((p) => p.ids.includes('block.stone')));   // Seite der Palette in der Schnellleiste
  let slot = Math.max(0, pageSet[page].ids.indexOf('block.stone'));                // Platz auf der Seite
  let target = null;
  let aimMode = 'break';
  let selected = 'spawn.1';
  let savedOnce = false;                   // ein gesicherter Stand existiert (geladen oder in dieser Sitzung gesichert)
  let saving = null;
  let lastMsg = { text: '', kind: '', n: 0 };      // n zählt die Meldungen (für Prüfungen)
  let anchorMarks = [];
  let tool = 'build';                      // 'build' · 'select' (Flächenauswahl)
  let sel = null;                          // { a, b } lokale Ecken; b fehlt, solange nur eine gesetzt ist
  let shift = [0, 0, 0];                   // Versatz der Vorschau
  let selMarks = [];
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
    back: btn('back', 'Zurück', 'Zurück zum Startmenü'),
    help: h('button.glim-ed-btn', { type: 'button', dataset: { act: 'help' }, title: 'Hilfe', 'aria-label': 'Hilfe', 'aria-expanded': 'false' }, '?'),
    select: btn('select', 'Auswahl', 'Fläche auswählen und versetzen (F)'),
    pagePrev: btn('page-prev', '', 'Vorige Blockseite'),
    pageNext: btn('page-next', '', 'Nächste Blockseite (N)'),
  };
  b.select.setAttribute('aria-pressed', 'false');
  const pagePill = h('span.glim-ed-pill.glim-ed-page', { dataset: { page: '1' }, title: 'Seite der Palette' }, 'Blöcke 1/1');
  const sb = {
    a: btn('sel-a', 'Ecke 1', 'Erste Ecke am Zielblock setzen (Q, Abbauen)'),
    b: btn('sel-b', 'Ecke 2', 'Zweite Ecke am Zielblock setzen (E, Setzen)'),
    top: btn('sel-top', 'Bis oben', 'Auswahl bis zum höchsten Block darüber erweitern (H)'),
    left: btn('sel-left', '', 'Auswahl nach links schieben (J)'),
    fwd: btn('sel-fwd', '', 'Auswahl nach vorn schieben (I)'),
    back: btn('sel-back', '', 'Auswahl nach hinten schieben (K)'),
    right: btn('sel-right', '', 'Auswahl nach rechts schieben (L)'),
    up: btn('sel-up', 'Hoch', 'Auswahl nach oben schieben (U)'),
    down: btn('sel-down', 'Runter', 'Auswahl nach unten schieben (O)'),
    move: btn('sel-move', 'Versetzen', 'Auswahl samt Ankern an die Vorschau versetzen (Eingabetaste)'),
    clear: btn('sel-clear', 'Aufheben', 'Auswahl aufheben (X)'),
  };
  const selInfo = h('span.glim-ed-selinfo', { role: 'status', 'aria-live': 'polite', dataset: { size: '', shift: '0,0,0' } }, '');
  const statePill = h('span.glim-ed-pill.glim-ed-state', { role: 'status', 'aria-live': 'polite', dataset: { state: 'loading' } }, 'lädt …');
  const anchorSel = h('select.glim-ed-sel', { dataset: { field: 'anchor' }, 'aria-label': 'Anker wählen', title: 'Anker wählen' });
  const groupSel = h('select.glim-ed-sel.glim-ed-group', { dataset: { field: 'group' }, 'aria-label': 'Blockgruppe wählen', title: 'Blockgruppe wählen' },
    ...[...new Map(pageSet.map((p) => [p.group, p.name]))].map(([id, name]) => h('option', { value: id }, name)));
  const file = h('input', { type: 'file', accept: `.place,.json,application/json,text/plain`, hidden: true, tabIndex: -1, dataset: { field: 'import' } });
  const sep = () => h('span.glim-ed-sep', { 'aria-hidden': 'true' });
  const bar = h('div.glim-ed-bar', { role: 'toolbar', 'aria-label': 'Baumeister' },
    b.undo, b.redo, sep(), b.mode, b.select, sep(), anchorSel, b.anchor, sep(), groupSel, b.pagePrev, pagePill, b.pageNext, sep(),
    b.save, statePill, b.export, b.import, b.reset, b.test, sep(), b.back, b.help, file);
  const selBar = h('div.glim-ed-selbar', { role: 'toolbar', 'aria-label': 'Auswahl', hidden: true },
    selInfo, sb.a, sb.b, sb.top, sep(), sb.left, sb.fwd, sb.back, sb.right, sb.up, sb.down, sep(), sb.move, sb.clear);
  const msg = h('div.glim-ed-msg', { role: 'status', 'aria-live': 'polite' });
  // data-open: '' ist die Vorgabe (sichtbar nur ohne Touch und ab 980 Pixeln Breite), „?“ setzt 'true' oder 'false'
  const help = h('div.glim-ed-help', { role: 'note', 'aria-label': 'Hilfe zum Baumeister', dataset: { open: '' } }, h('p.keys', { html: 'Klick links <kbd>abbauen</kbd>, rechts <kbd>setzen</kbd> · <kbd>WASD</kbd> bewegen · '
    + '<kbd>Leertaste</kbd>/<kbd>Umschalt</kbd> hoch/runter · <kbd>B</kbd> Bauen/Rundgang · <kbd>1–9</kbd> Block · <kbd>N</kbd> Blockseite · '
    + '<kbd>F</kbd> Auswahl: <kbd>Q</kbd>/<kbd>E</kbd> Ecken, <kbd>H</kbd> bis oben, <kbd>I J K L U O</kbd> schieben, <kbd>Eingabe</kbd> versetzen · <kbd>Esc</kbd> Zeiger frei' }),
    h('p.touch', 'Links ziehen: bewegen. Rechts ziehen: umsehen. Abbauen und Setzen liegen rechts, Hoch und Runter daneben. '
      + 'Den Block wählst du unten in der Leiste. Auswahl: „Auswahl“ antippen, dann zwei Ecken setzen.'));
  const askText = h('p');
  const ask = h('div.glim-ed-ask', { hidden: true, role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'Ungesicherte Änderungen' },
    h('div.glim-ed-card', h('b', 'Ungesicherte Änderungen'), askText,
      h('div',
        h('button.glim-ed-btn', { type: 'button', dataset: { act: 'ask-cancel' } }, 'Weiterbauen'),
        h('button.glim-ed-btn', { type: 'button', dataset: { act: 'ask-discard' } }),
        h('button.glim-ed-btn', { type: 'button', dataset: { act: 'ask-save' } }))));
  let askFor = 'back';                     // wohin es nach der Frage geht: 'back' · 'test'
  const ui = h('div.glim-ed', { dataset: { glimUi: '' } }, bar, selBar, msg, help, ask);
  el.append(ui);
  const placeBar = () => {
    if (disposed) return;
    ui.style.setProperty('--glim-ed-bar', `${Math.round(bar.offsetHeight)}px`);
    ui.style.setProperty('--glim-ed-sel', selBar.hidden ? '0px' : `${Math.round(selBar.offsetHeight) + 6}px`);
    // Meldungen rücken unter die Hilfe, wenn beide unter der Leiste stehen
    const shown = help.offsetHeight > 0;
    const below = shown && help.offsetTop < ui.offsetHeight / 2;
    ui.style.setProperty('--glim-ed-tip', below ? `${Math.round(help.offsetHeight) + 6}px` : '0px');
    b.help.setAttribute('aria-expanded', String(shown));
  };
  placeBar();
  const barObserver = new ResizeObserver(placeBar);
  barObserver.observe(bar);
  barObserver.observe(selBar);
  barObserver.observe(help);

  ui.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-act]');
    if (!t || t.disabled || disposed) return;
    command(t.dataset.act);
    // Mit der Maus geklickt: Tasten wieder an die Spielfläche (Leertaste soll steigen, nicht den Knopf auslösen)
    if (e.detail > 0 && ask.hidden && t.dataset.act !== 'import') stage.canvas.focus({ preventScroll: true });
  });
  anchorSel.addEventListener('change', () => { selected = anchorSel.value; refreshAnchors(); });
  groupSel.addEventListener('change', () => { setGroup(groupSel.value); });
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
      case 'help': help.dataset.open = String(!help.offsetHeight); placeBar(); return null;
      case 'select': return setTool(tool === 'select' ? 'build' : 'select');
      case 'sel-a': return corner('a');
      case 'sel-b': return corner('b');
      case 'sel-top': return toTop();
      case 'sel-left': case 'sel-right': case 'sel-fwd': case 'sel-back': case 'sel-up': case 'sel-down': return nudge(act.slice(4));
      case 'sel-move': return moveSelection();
      case 'sel-clear': return clearSelection(true);
      case 'page-prev': return setPage(page - 1);
      case 'page-next': return setPage(page + 1);
      case 'ask-cancel': hideAsk(); return null;
      case 'ask-discard': hideAsk(); go(askFor, { keep: false }); return null;
      case 'ask-save':
        return save().then((r) => { hideAsk(); if (r.ok && !disposed) go(askFor); return r; });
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
    for (const k of ['anchor', 'save', 'export', 'import', 'reset', 'test', 'mode', 'select']) b[k].disabled = !ready;
    b.save.disabled = !ready || !!saving;
    b.mode.dataset.mode = mode;
    b.mode.lastChild.textContent = mode === 'build' ? 'Bauen' : 'Rundgang';
    b.select.setAttribute('aria-pressed', String(tool === 'select'));
    el.dataset.tool = tool;
    pagePill.dataset.page = String(page + 1);
    pagePill.textContent = `Blöcke ${page + 1}/${pages}`;
    pagePill.title = `Seite der Palette · ${pageSet[page].name}`;
    if (groupSel.value !== pageSet[page].group) groupSel.value = pageSet[page].group;
    groupSel.disabled = groupSel.options.length < 2;
    b.pagePrev.disabled = b.pageNext.disabled = pages < 2;
    refreshSel();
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
  const pageList = () => pageSet[page].ids;
  const slots = () => pageList().map((blockId) => ({ blockId, count: null }));
  const current = () => pageList()[slot] ?? palette[0];
  function pickSlot(n) {
    const len = Math.max(1, pageList().length);
    slot = ((Number(n) || 0) % len + len) % len;
    offInput?.setSlot(slot);
    hud.setSlots(slots(), slot);
  }
  /** Seite der Palette wechseln (ringsum). Der Platz bleibt, soweit die Seite ihn hat. → Seite (0-basiert) */
  function setPage(n) {
    page = ((Number(n) || 0) % pages + pages) % pages;
    pickSlot(Math.min(slot, pageList().length - 1));
    refreshBar();
    say(`Blöcke ${page + 1}/${pages} · ${pageSet[page].name}: ${pageList().map((id) => blocks.list[blocks.index[id]]?.name || id).join(', ')}`);
    return page;
  }
  /** Auf die erste Seite einer Blockgruppe springen (Auswahl „Gruppe“). → Seite (0-basiert) */
  function setGroup(id) {
    const i = pageSet.findIndex((p) => p.group === id);
    return i >= 0 ? setPage(i) : page;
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
    return change({ cells: [{ pos: local, blockId: current() }] });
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
    if (tool === 'select' && (name === 'break' || name === 'place')) return corner(name === 'break' ? 'a' : 'b');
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

  // ---------- Flächenauswahl und Versetzen (technik.md 11.7) ----------
  const addV = (p, d) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
  const selBox = () => (sel ? boxOf(sel.a, sel.b || sel.a) : null);
  const zero = (v) => v[0] === 0 && v[1] === 0 && v[2] === 0;
  function setTool(next) {
    if (next !== 'build' && next !== 'select') return tool;
    if (next === tool) return tool;
    tool = next;
    if (tool === 'build') clearSelection(false);
    aimMode = 'break';
    refreshBar();
    placeBar();
    say(tool === 'select'
      ? 'Auswahl: Abbauen setzt Ecke 1, Setzen Ecke 2. Dann schieben und „Versetzen“.'
      : 'Bauen: Abbauen und Setzen wirken wieder auf Blöcke.');
    return tool;
  }
  /** Ecke 'a' oder 'b' auf den Zielblock legen. → true, wenn sich die Auswahl geändert hat */
  function corner(which) {
    if (!ready) { say('Der Entwurf wird noch geladen …'); return false; }
    if (tool !== 'select') setTool('select');
    if (!target) { say('Zuerst einen Block anvisieren.'); return false; }
    const local = worldToPlace(at, target.hit);
    if (!inSize(draft.size, local)) { outside(); return false; }
    if (!sel) sel = { a: local, b: null };
    else if (which === 'a') sel = { a: local, b: sel.b };
    else sel = { a: sel.a, b: local };
    shift = [0, 0, 0];
    refreshSel();
    const box = selBox();
    say(`Ecke ${which === 'a' ? 1 : 2} bei ${local.join(', ')} · Auswahl ${dims(box)} (${boxCells(box)} Zellen).`);
    return true;
  }
  const dims = (box) => [0, 1, 2].map((i) => box.max[i] - box.min[i] + 1).join(' × ');
  /** Richtung der Vorschau relativ zum Blick, auf die nächste Achse gerundet. */
  function axisOf(dir) {
    if (dir === 'up') return [0, 1, 0];
    if (dir === 'down') return [0, -1, 0];
    const v = dir === 'fwd' || dir === 'back' ? forwardOf(look.yaw) : rightOf(look.yaw);
    const s = dir === 'back' || dir === 'left' ? -1 : 1;
    return Math.abs(v[0]) >= Math.abs(v[2]) ? [Math.sign(v[0]) * s, 0, 0] : [0, 0, Math.sign(v[2]) * s];
  }
  /** Auswahl nach oben bis zum höchsten Block des Entwurfs über ihrer Grundfläche erweitern. → true, wenn sie gewachsen ist */
  function toTop() {
    if (!ready) return false;
    const box = selBox();
    if (!box) { say('Erst eine Fläche auswählen: Ecke 1 und Ecke 2 setzen.'); return false; }
    let top = box.max[1];
    for (let y = draft.size[1] - 1; y > top; y--) {
      let hit = false;
      for (let x = box.min[0]; x <= box.max[0] && !hit; x++) for (let z = box.min[2]; z <= box.max[2] && !hit; z++) hit = draft.blockAt([x, y, z]) !== null;
      if (hit) { top = y; break; }
    }
    if (top === box.max[1]) { say('Über der Auswahl liegt kein Block mehr.'); return false; }
    sel = { a: [...box.min], b: [box.max[0], top, box.max[2]] };
    shift = [0, 0, 0];
    refreshSel();
    const next = selBox();
    say(`Auswahl reicht bis Höhe ${top}: ${dims(next)} (${boxCells(next)} Zellen).`);
    return true;
  }
  /** Vorschau um einen Block schieben. → true, wenn sie sich bewegt hat */
  function nudge(dir) {
    if (!ready) return false;
    const box = selBox();
    if (!box) { say('Erst eine Fläche auswählen: Ecke 1 und Ecke 2 setzen.'); return false; }
    const next = addV(shift, axisOf(dir));
    const size = draft.size;
    if (!inSize(size, addV(box.min, next)) || !inSize(size, addV(box.max, next))) {
      say(`Weiter geht es nicht: Das Ziel ragt aus dem Ort „${draft.id}“ (${size.join(' × ')}).`);
      return false;
    }
    shift = next;
    refreshSel();
    return true;
  }
  /** Auswahl samt Ankern an die Vorschau versetzen: ein Schritt. → true, wenn sich der Entwurf geändert hat */
  function moveSelection() {
    if (!ready) return false;
    const box = selBox();
    if (!box) { say('Erst eine Fläche auswählen: Ecke 1 und Ecke 2 setzen.'); return false; }
    if (zero(shift)) { say('Die Vorschau steht noch an derselben Stelle: erst schieben, dann versetzen.'); return false; }
    let c;
    try { c = moveChange(draft, box, shift); } catch (err) { say(err?.message || String(err), 'error'); return false; }
    const moved = c.anchors.map((a) => a.id);
    const done = change(c);
    if (!done) { if (!c.cells.length && !c.anchors.length) say('An der Vorschau sieht schon alles genauso aus.'); return false; }
    const by = shift;
    sel = { a: addV(sel.a, by), b: addV(sel.b || sel.a, by) };
    shift = [0, 0, 0];
    refreshSel();
    say(`Versetzt um ${by.join(', ')}: ${c.cells.length} Zellen${moved.length ? `, Anker ${moved.join(', ')}` : ''}. „Zurücknehmen“ holt alles in einem Schritt zurück.`);
    return true;
  }
  function clearSelection(tell) {
    const had = !!sel;
    sel = null;
    shift = [0, 0, 0];
    refreshSel();
    if (tell) say(had ? 'Auswahl aufgehoben.' : 'Es gibt keine Auswahl.');
    return had;
  }
  /** Leiste, Kennungen und Marken der Auswahl nachziehen. */
  function refreshSel() {
    const box = selBox();
    const show = tool === 'select';
    if (selBar.hidden === show) { selBar.hidden = !show; placeBar(); }
    selInfo.dataset.size = box ? dims(box).replaceAll(' × ', 'x') : '';
    selInfo.dataset.shift = shift.join(',');
    selInfo.textContent = !box ? 'Ecke 1 und 2 setzen' : `${dims(box)}${zero(shift) ? '' : ` · Versatz ${shift.join(', ')}`}`;
    for (const k of ['top', 'left', 'fwd', 'back', 'right', 'up', 'down', 'clear']) sb[k].disabled = !ready || !box;
    sb.move.disabled = !ready || !box || zero(shift);
    sb.a.disabled = sb.b.disabled = !ready;
    el.dataset.selection = box ? `${box.min.join(',')}:${box.max.join(',')}` : '';
    selMarks = [];
    if (!show || !box) return;
    const frames = (bx, kind) => {
      const seen = new Set();
      for (const x of [bx.min[0], bx.max[0]]) for (const y of [bx.min[1], bx.max[1]]) for (const z of [bx.min[2], bx.max[2]]) {
        const k = `${x},${y},${z}`;
        if (seen.has(k)) continue;
        seen.add(k);
        selMarks.push({ pos: placeToWorld(at, [x, y, z]), kind });
      }
    };
    frames(box, 'hit');
    if (!zero(shift)) {
      frames({ min: addV(box.min, shift), max: addV(box.max, shift) }, 'adjacent');
      for (const a of draft.anchors()) {
        if (inBox(box, a.pos)) selMarks.push({ pos: placeToWorld(at, addV(a.pos, shift)), kind: 'anchor', anchorKind: a.kind, active: false });
      }
    }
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
  const ASK = {
    back: { text: 'Der Entwurf hat Änderungen, die noch nicht gesichert sind. Ohne Sichern gehen sie verloren.', discard: 'Verwerfen', save: 'Sichern und zurück' },
    test: {
      text: 'Der Entwurf hat Änderungen, die noch nicht gesichert sind. In der Testwelt sind sie zu sehen, im Baumeister gehen sie sonst verloren.',
      discard: 'Ohne Sichern testen', save: 'Sichern und testen',
    },
  };
  /** Der geprüfte Ort des Entwurfs oder null mit Meldung. */
  function checkedPlace() {
    try { return validatePlace(draft.toPlace(), blocks); } catch (err) { say(`Der Entwurf ist nicht gültig: ${err?.message || err}`, 'error'); return null; }
  }
  /** Verlässt den Baumeister. keep: false lässt ungesicherte Änderungen fallen. */
  function go(goal, { keep = true } = {}) {
    if (goal === 'back') { onBack({ keep }); return; }
    const place = checkedPlace();
    if (place) onTestWorld(place, { keep });
  }
  /** Testwelt öffnen: ohne ungesicherte Änderungen sofort, sonst erst nachfragen. → 'left' | 'asked' | null (nicht möglich) */
  function testWorld() {
    if (!ready || !checkedPlace()) return null;
    if (draft.dirty || saving) { showAsk('test'); return 'asked'; }
    go('test');
    return 'left';
  }
  function showAsk(goal) {
    askFor = goal;
    askText.textContent = saving ? 'Der Entwurf wird gerade gesichert.' : ASK[goal].text;
    ask.querySelector('[data-act="ask-discard"]').textContent = ASK[goal].discard;
    ask.querySelector('[data-act="ask-save"]').textContent = ASK[goal].save;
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
    if (ready && (draft.dirty || saving)) { showAsk('back'); return 'asked'; }
    go('back');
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
  }, { editor: true, slots: Math.min(PAGE_SIZE, palette.length) });
  pickSlot(slot);

  // Tasten der Flächenauswahl und der Palette. input.js belegt sie im Editor nicht (technik.md 8.6, 9.10). Gelauscht wird an
  // der Spielfläche: Die Tasten wirken, solange der Fokus in ihr liegt (Zeichenfläche oder Leiste), wie nach jedem Klick.
  const keyActive = (e) => {
    if (disposed || !ready || !ask.hidden || e.metaKey || e.ctrlKey || e.altKey) return false;
    const t = e.target;
    if (t?.closest?.('input, select, textarea, [contenteditable=""], [contenteditable="true"]')) return false;
    if (ui.contains(t) && (e.code === 'Enter' || e.code === 'NumpadEnter')) return false;   // Eingabe gehört dem Knopf
    return true;
  };
  const onKey = (e) => {
    const act = KEY_ACT[e.code];
    if (!act || !keyActive(e)) return;
    if (act === 'sel-move' && tool !== 'select') return;
    e.preventDefault();
    if (e.repeat && !/^sel-(left|right|fwd|back|up|down)$/.test(act)) return;
    command(act);
  };
  el.addEventListener('keydown', onKey);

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
    const ziel = target ? { hit: target.hit, adjacent: target.adjacent, blockId: target.blockId, mode: tool !== 'select' && aimMode === 'place' && target.canPlace ? 'place' : 'break' } : null;
    if (ziel && tool === 'select') ziel.verb = 'Ecke';
    hud.setTarget(ziel);
    const actors = mode === 'walk' && camera.mode !== 'first' ? [{ id: ME, slot: 1, pos, yaw: look.yaw, pitch: look.pitch }] : [];
    stage.draw({ actors, marks: [...targetMarks(ziel), ...anchorMarks, ...selMarks], time: now / 1000 });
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
  let kept = Promise.resolve();
  function dispose({ keep = true } = {}) {
    if (disposed) return kept;
    disposed = true;
    if (keep && ready && draft.dirty) {
      const place = draft.toPlace();
      kept = Promise.resolve(saving).then(() => drafts.putDraft(place)).then(() => {}, (err) => console.warn('[glimmer] Entwurf beim Schließen', err));
    } else if (saving) kept = saving.then(() => {});
    cancelAnimationFrame(raf);
    el.removeEventListener('keydown', onKey);
    try { offInput?.(); } catch (err) { console.error('[glimmer] Eingabe', err); }
    offInput = null;
    try { hud.dispose(); } catch (err) { console.error('[glimmer] HUD', err); }
    for (const t of timers) clearTimeout(t);
    timers.clear();
    barObserver.disconnect();
    ui.remove();
    stage.dispose();
    return kept;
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
    pick(blockId) {
      const p = pageSet.findIndex((q) => q.ids.includes(blockId));
      if (p >= 0) { page = p; pickSlot(pageSet[p].ids.indexOf(blockId)); refreshBar(); }
      return current();
    },
    selected: () => current(),
    page: () => page,
    setPage,
    setGroup,
    group: () => pageSet[page].group,
    pageIds: () => pageSet.map((p) => [...p.ids]),
    tool: () => tool,
    setTool,
    corner,
    toTop,
    nudge,
    moveSelection,
    clearSelection: () => clearSelection(true),
    selection: () => {
      const box = selBox();
      return { tool, a: sel?.a ? [...sel.a] : null, b: sel?.b ? [...sel.b] : null, box: box && { min: [...box.min], max: [...box.max] }, shift: [...shift] };
    },
    selMarks: () => selMarks.map((m) => ({ ...m, pos: [...m.pos] })),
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
  return { dispose, calm() { offInput?.reset(); offInput?.release(); }, debug };
}
