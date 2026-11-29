// sfx.js — Klangschmiede: Soundeffekte entwerfen, anhören, vergleichen und ausgeben. Gerüst der App: Dokument, Befehle, Tasten,
// Menüs, Werkzeuge in der Titelleiste, Transportleiste, Sitzung; die Ansichten „Schmiede“ (editor.js) und „Bibliothek“ (library.js)
// hängen sich über das Objekt app ein.
//
// app = {
//   win, root, db, prefs, setPref(key, value), S, R, P,
//   toast(text), menu(items, pos),
//   command(id, fn, { label, keys, menu, icon, hint, checked, enabled, when }) → abmelden
//       label/checked/enabled dürfen Funktionen sein. keys: 'mod+s', 'space', 'w', 'delete', mehrere mit Komma ('mod+shift+z, mod+y').
//       menu: Name des Menüs ('Klang', 'Klang/Referenz' für ein Untermenü); bekannte ids haben ihren Platz schon (MENUS).
//       when: () => boolean – nur dann gelten die Tasten (z. B. nur in einer Ansicht). Später angemeldete Befehle gewinnen bei gleicher Taste.
//   run(id, …args), view(name?), openPatch(patch, doc) → Promise<boolean>, openFile(path), save(), saveAs(),
//   audition(source, opts) → Promise<Stimme | null>  (source = { ch, sr } oder ein Promise darauf; opts wie P.play, dazu name, reach)
//   sheet(opts), confirm(opts), prompt(opts),
//   on('pref' | 'view' | 'audition', fn) → abmelden,  tools(view) → Element in der Titelleiste, das nur in dieser Ansicht sichtbar ist,
//   playCurrent() spielt das Ergebnis des aktuellen Patches (wartet, bis es gerechnet ist),
// }
// Prüfhaken: root._sfx = { app, S, R, P, patch: () => S.patch, result: () => S.result }.
//
// Ansichten: mountEditor / mountLibrary(host, app) → { show(), hide(), destroy(), focus(), play?(force, why), loop?(on) }.
//   play(force, why) → true, wenn die Ansicht das Abspielen übernimmt (why: 'user' = Knopf, Leertaste, Menü; 'auto' = nach einer
//   Änderung oder einem Wechsel der Variante); sonst spielt das Gerüst den aktuellen Patch. loop(on) → true, wenn die Ansicht das
//   gerade Gespielte selbst neu startet bzw. anhält. So gelten Knopf, Leertaste, L und das Menü „Klang“ in jeder Ansicht für das,
//   was dort zu hören ist (Bibliothek: der gewählte Eintrag; Schmiede im Vergleich: der gemerkte Stand).
//
// Befehle des Gerüsts: play (Leertaste; run('play', true) startet immer), stop, loop (L), auto, variant.1…8 (1–8), undo (⌘Z),
// redo (⇧⌘Z), new.blank, open, save (⌘S), saveAs (⇧⌘S), export (⌘E), view.editor, view.library, view.toggle (B), spectro.
// Die Schmiede meldet dazu an: new.preset, new.random, layer.duplicate (⌘D), layer.delete (Entf/Rücktaste), dice (W),
// mutate.light/medium/strong (M = mittel), compare (V), ref.* (R spielt die Referenz).

import { h, debounce } from '../../../core/util.js';
import { forge } from '../../../core/forge.js';
import { blankPatch, normalize, ROOMS } from '../../../core/patch.js';
import { sys } from '../../sys.js';
import { openMenu } from '../../ui.js';
import { vfs, HOME, basename, dirname } from '../../vfs.js';
import { style, appStore, toast, sheet, confirmSheet, promptSheet, openDialog, saveDialog } from '../../kit.js';
import { createState } from './sfx/state.js';
import { createRenderer } from './sfx/render.js';
import { createPlayer } from './sfx/player.js';
import { fmt, iconBtn, iconSvg, seg, param } from './sfx/ui.js';
import { meterView } from './sfx/views.js';
import { mountEditor } from './sfx/editor.js';
import { mountLibrary } from './sfx/library.js';
import { openExport } from './sfx/export.js';
import { presetById } from './sfx/presets.js';
import { klangStem } from './sfx/sources.js';

const DOC_DIR = `${HOME}/Dokumente/Klangschmiede/Eigene`;
const FIRST = 'gewehr';                // Werksklang beim allerersten Start (ohne gemerkte Sitzung)
const EXT = /\.klang\.json$/i;
const PREFS = { view: 'editor', monitor: 'direct', auto: true, loop: false, room: '', dist: 0, vol: 0.8, spectro: true, mutate: 0.15 };
const DISTS = [0, 5, 30, 80];
const DEFAULT_REACH = 110;
const MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || '');

// Platz der bekannten Befehle in den Menüs (fehlt ein Befehl, fehlt sein Eintrag)
const MENUS = [
  ['Ablage', [{ sub: 'Neu', items: ['new.blank', 'new.preset', 'new.random'] }, 'open', '-', 'save', 'saveAs', '-', 'export']],
  ['Bearbeiten', ['undo', 'redo', '-', 'layer.duplicate', 'layer.delete']],
  ['Klang', ['play', 'loop', 'auto', '-', 'dice', { sub: 'Mutieren', items: ['mutate.light', 'mutate.medium', 'mutate.strong'] }, { sub: 'Referenz', items: [] }, 'compare']],
  ['Darstellung', ['view.editor', 'view.library', '-', 'spectro']],
];

style('sfx', `
.sfx { position: relative; }
.sfx-views { display: flex; flex-direction: column; flex: 1; min-height: 0; min-width: 0; }
.sfx-view { display: flex; flex-direction: column; flex: 1; min-height: 0; min-width: 0; }
.sfx-view[hidden] { display: none; }
.sfx-tp { display: flex; align-items: center; gap: 8px; flex: none; min-height: 46px; padding: 6px 12px; border-top: .5px solid var(--line); background: rgba(0, 0, 14, .08); font-size: 11.5px; }
[data-theme="light"] .sfx-tp { background: rgba(255, 255, 255, .25); }
.sfx-tp .sep { flex: none; width: .5px; height: 20px; background: var(--line); }
.sfx-play { display: grid; place-items: center; flex: none; width: 32px; height: 32px; padding: 0; border: 0; border-radius: 50%; background: var(--accent); color: #fff;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .4), 0 6px 14px -7px var(--accent); transition: transform .4s var(--spring); }
.sfx-play:hover { transform: scale(1.07); }
.sfx-play:active { transform: scale(.9); }
.sfx-play .ico { width: 15px; height: 15px; }
.sfx-var { display: flex; align-items: center; gap: 2px; flex: none; }
.sfx-var > span { margin-right: 4px; font-weight: 600; color: var(--fg-3); }
.sfx-var[hidden], .sfx-tp .sep[hidden] { display: none; }
.sfx-var button { min-width: 22px; height: 22px; padding: 0 4px; border: 0; border-radius: 6px; background: var(--raise); color: var(--fg-2); font: 600 11px var(--mono); font-variant-numeric: tabular-nums; }
.sfx-var button:hover { background: var(--raise-2); color: var(--fg); }
.sfx-var button[aria-checked="true"] { background: var(--accent); color: #fff; }
.sfx-chip { display: inline-flex; align-items: center; gap: 5px; flex: none; height: 26px; max-width: 150px; padding: 0 8px; border: 0; border-radius: 7px; background: var(--raise); color: var(--fg-3); font-size: 11.5px; font-weight: 600; white-space: nowrap; }
.sfx-chip:hover { background: var(--raise-2); color: var(--fg-2); }
.sfx-chip .ico { width: 14px; height: 14px; }
.sfx-chip b { overflow: hidden; text-overflow: ellipsis; font-weight: 650; color: var(--fg); }
.sfx-chip.is-set .ico { color: var(--accent); }
.sfx-vol { flex: 0 1 120px; min-width: 70px; }
.sfx-meter { flex: 0 1 80px; min-width: 40px; height: 10px; }
.sfx-meter > .sfxv { width: 100%; height: 100%; }
.sfx-now { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: right; color: var(--fg-4); font-variant-numeric: tabular-nums; }
.sfx-now.is-on { color: var(--fg-2); }
.sfx-tools { display: flex; align-items: center; gap: 2px; }
.sfx-tools[hidden] { display: none; }
.win-tools .sfx-seg.gseg button { padding: .2em .75em; font-size: 12px; }
.win[data-app="sfx"] .win-tools { min-width: max-content; }   /* die Werkzeuge bleiben ganz, der Titel kürzt mit … */
@container win (max-width: 1000px) {
  .sfx-chip > span { display: none; }
  .sfx-var > span { display: none; }
}
@container win (max-width: 860px) {
  .sfx-now { display: none; }
  .sfx-tp { gap: 6px; padding-inline: 10px; }
  .sfx-vol .n { display: none; }
}
`);

/** Tastenbeschreibung lesen: 'mod+shift+z' → { mod, shift, alt, key } */
function parseKeys(spec) {
  if (!spec) return [];
  const names = { space: ' ', del: 'delete', esc: 'escape', left: 'arrowleft', right: 'arrowright', up: 'arrowup', down: 'arrowdown', plus: '+' };
  return String(spec).split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    const parts = s.toLowerCase().split('+').filter(Boolean);
    const key = parts.pop() || '';
    return { mod: parts.includes('mod'), shift: parts.includes('shift'), alt: parts.includes('alt'), key: names[key] || key, text: s };
  });
}
function matches(k, e) {
  const mod = e.metaKey || e.ctrlKey;
  if (k.mod !== mod || k.alt !== e.altKey) return false;
  const key = (e.key || '').toLowerCase();
  if (/^[0-9]$/.test(k.key)) return !e.shiftKey && (key === k.key || e.code === `Digit${k.key}` || e.code === `Numpad${k.key}`);
  const plain = /^[a-z ]$/.test(k.key) || k.key.length > 1;
  if (plain && k.shift !== e.shiftKey) return false;
  return key === k.key;
}
/** Anzeige im Menü: ⌘S, ⇧⌘Z, Leertaste, Entf … */
function keyHint(spec) {
  const k = parseKeys(spec)[0];
  if (!k) return '';
  const names = { ' ': 'Leertaste', delete: 'Entf', backspace: '⌫', escape: 'Esc', enter: '↩', arrowleft: '←', arrowright: '→', arrowup: '↑', arrowdown: '↓' };
  const key = names[k.key] || k.key.toUpperCase();
  if (MAC) return `${k.alt ? '⌥' : ''}${k.shift ? '⇧' : ''}${k.mod ? '⌘' : ''}${key}`;
  return [k.mod && 'Strg', k.alt && 'Alt', k.shift && '⇧', key].filter(Boolean).join('+');
}
const val = (x) => (typeof x === 'function' ? x() : x);

export default {
  singleton: true,
  width: 1180, height: 740, minW: 760, minH: 520,

  mount(win, args = {}) {
    const db = appStore('sfx');
    const prefs = { ...PREFS, ...(db.get('prefs', null) || {}) };
    const S = createState({ normalize });
    const R = createRenderer();
    const P = createPlayer();
    const cmds = new Map();
    const fns = new Map();               // Ereignisse des Gerüsts
    const offs = [];
    let closed = false;
    let booting = true;
    let current = null;                  // Name der sichtbaren Ansicht
    const views = {};                    // name → { host, api }
    let reach = null;                    // Hörweite der zuletzt gespielten Quelle: null = aus dem Patch, 0 = ohne Ort (keine Entfernung)

    const emit = (ev, ...a) => { for (const fn of [...(fns.get(ev) || [])]) { try { fn(...a); } catch (err) { console.error(`[sfx] ${ev}`, err); } } };

    // ---------- Gerüst ----------
    const viewsEl = h('div.sfx-views');
    const tp = h('div.sfx-tp', { role: 'toolbar', 'aria-label': 'Wiedergabe' });
    const root = h('div.kit-app.sfx', viewsEl, tp);
    win.body.append(root);

    const app = {
      win, root, db, prefs, S, R, P,
      setPref(key, value) {
        if (prefs[key] === value) return;
        prefs[key] = value;
        db.set('prefs', prefs);
        applyPref(key);
        emit('pref', key, value);
      },
      toast: (text) => toast(win, text),
      /** Menü öffnen; danach gehört die Tastatur wieder dem Fenster. */
      menu: (items, pos = {}) => openMenu(items, { ...pos, onClose: () => setTimeout(() => {
        const a = document.activeElement;
        if (!closed && sys.wm?.focused === win && (!a || a === document.body || !a.isConnected)) win.el.focus({ preventScroll: true });
        pos.onClose?.();
      }, 0) }),
      command(id, fn, o = {}) {
        cmds.delete(id);                 // neu angemeldet = zuletzt angemeldet (gewinnt bei gleichen Tasten)
        cmds.set(id, { id, fn, label: o.label ?? id, keys: parseKeys(o.keys), keyText: o.keys || '', menu: o.menu || '', icon: o.icon || '', hint: o.hint || '', checked: o.checked, enabled: o.enabled, when: o.when });
        paintTools();
        return () => { if (cmds.get(id)?.fn === fn) { cmds.delete(id); paintTools(); } };
      },
      run(id, ...a) {
        const c = cmds.get(id);
        if (!c || closed || val(c.enabled) === false) return undefined;
        try { return c.fn(...a); } catch (err) { console.error(`[sfx] Befehl ${id}`, err); app.toast('Das hat nicht geklappt.'); return undefined; }
      },
      has: (id) => cmds.has(id),
      view(name) {
        if (name === undefined) return current;
        if (!['editor', 'library'].includes(name) || name === current || closed) return current;
        const prev = current;
        current = name;
        if (prev) views[prev]?.api?.hide();
        const v = ensureView(name);
        for (const [n, x] of Object.entries(views)) x.host.hidden = n !== name;
        v.api?.show();
        viewSeg.value = name;
        for (const [n, el] of toolSlots) el.hidden = n !== name;
        paintVariants();
        if (!booting) app.setPref('view', name);
        emit('view', name);
        saveSession();
        return name;
      },
      openPatch, openFile, save, saveAs, audition, playCurrent,
      sheet: (o) => sheet(win, o),
      confirm: (o) => confirmSheet(win, o),
      prompt: (o) => promptSheet(win, o),
      on(ev, fn) {
        if (!fns.has(ev)) fns.set(ev, new Set());
        fns.get(ev).add(fn);
        return () => fns.get(ev)?.delete(fn);
      },
      tools(view) {
        if (!toolSlots.has(view)) {
          const el = h('div.sfx-tools', { hidden: view !== current });
          toolSlots.set(view, el);
          bExport.before(el);
        }
        return toolSlots.get(view);
      },
    };
    root._sfx = { app, S, R, P, patch: () => S.patch, result: () => S.result };

    // ---------- Werkzeuge in der Titelleiste ----------
    const toolSlots = new Map();
    const viewSeg = seg([['editor', 'Schmiede'], ['library', 'Bibliothek']], prefs.view, (v) => app.view(v), 'Ansicht');
    const bUndo = iconBtn('undo', `Widerrufen (${keyHint('mod+z')})`, () => app.run('undo'));
    const bRedo = iconBtn('redo', `Wiederholen (${keyHint('mod+shift+z')})`, () => app.run('redo'));
    const bExport = iconBtn('export', `Ausgeben … (${keyHint('mod+e')})`, () => app.run('export'));
    win.tools.append(viewSeg, bUndo, bRedo, bExport);
    function paintTools() {
      bUndo.disabled = !S.canUndo();
      bRedo.disabled = !S.canRedo();
      bExport.disabled = !cmds.has('export');
    }

    // ---------- Transportleiste ----------
    const bPlay = h('button.sfx-play', { type: 'button', onclick: () => app.run('play') });
    const bLoop = iconBtn('loop', `Schleife (L)`, () => app.run('loop'));
    const bAuto = iconBtn('auto', 'Auto: nach jeder Änderung spielen', () => app.run('auto'));
    const varBox = h('div.sfx-var', { role: 'radiogroup', 'aria-label': 'Variante' });
    const chip = (ic, label, onclick) => {
      const b = h('button.sfx-chip', { type: 'button', title: label, 'aria-haspopup': 'menu', onclick: () => onclick(b) }, h('i', { html: iconSvg(ic) }), h('span', label), h('b'));
      return b;
    };
    const bRoom = chip('room', 'Raum', (b) => app.menu([{ heading: 'Vorschau-Raum' }, { label: 'Aus', checked: !prefs.room, run: () => app.setPref('room', '') }, '-',
      ...Object.entries(ROOMS).map(([id, r]) => ({ label: r.label, checked: prefs.room === id, run: () => app.setPref('room', id) }))], { anchor: b }));
    const bDist = chip('distance', 'Entfernung', (b) => app.menu([{ heading: currentReach() > 0 ? `Entfernung (Hörweite ${fmt.num(currentReach(), 0)} m)` : 'Entfernung – wirkt bei diesem Klang nicht (im Spiel ohne Ort)' },
      ...DISTS.map((d) => ({ label: d ? `${d} m` : 'direkt', checked: prefs.dist === d, run: () => app.setPref('dist', d) }))], { anchor: b }));
    const bMon = chip('direct', 'Abhören', (b) => app.menu([{ heading: 'Abhörweg' },
      { label: 'Direkt – unverfälscht', checked: prefs.monitor === 'direct', run: () => app.setPref('monitor', 'direct') },
      { label: 'Über fableOS – mit dem Kompressor des Systems', checked: prefs.monitor === 'system', run: () => app.setPref('monitor', 'system') }], { anchor: b }));
    const vol = param({ label: 'Lautstärke', kind: 'unit', min: 0, max: 1, def: 0.8, scale: 'lin', unit: '%' }, prefs.vol, {
      onInput: (v) => P.setVolume(v), onCommit: (v) => app.setPref('vol', v),
    });
    vol.classList.add('sfx-vol');
    const meterHost = h('div.sfx-meter');
    const now = h('div.sfx-now', { 'aria-live': 'polite' }, '');
    const varSep = h('span.sep');
    tp.append(bPlay, bLoop, bAuto, h('span.sep'), varBox, varSep, bRoom, bDist, bMon, h('span.sep'), vol, meterHost, now);
    const meter = meterView(meterHost, () => P.level());

    let playingVoice = null;
    function paintTransport() {
      const on = P.playing();
      bPlay.innerHTML = iconSvg(on ? 'stop' : 'play');
      bPlay.setAttribute('aria-label', on ? 'Stopp' : 'Abspielen');
      bPlay.title = `${on ? 'Stopp' : 'Abspielen'} (Leertaste)`;
      bLoop.setAttribute('aria-pressed', String(!!prefs.loop));
      bAuto.setAttribute('aria-pressed', String(!!prefs.auto));
      bRoom.lastChild.textContent = prefs.room ? ROOMS[prefs.room]?.label || prefs.room : 'Aus';
      bRoom.classList.toggle('is-set', !!prefs.room);
      const noPlace = !(currentReach() > 0);
      bDist.lastChild.textContent = !prefs.dist ? 'direkt' : noPlace ? 'ohne Ort' : `${prefs.dist} m`;
      bDist.classList.toggle('is-set', !!prefs.dist && !noPlace);
      bDist.title = prefs.dist && noPlace ? `Entfernung ${prefs.dist} m – wirkt bei diesem Klang nicht (im Spiel ohne Ort)` : 'Entfernung';
      bMon.lastChild.textContent = prefs.monitor === 'system' ? 'fableOS' : 'direkt';
      now.classList.toggle('is-on', on);
    }
    function paintVariants() {
      const n = Math.max(1, S.patch?.n || 1);
      if (varBox.childElementCount !== n + 1) {
        varBox.replaceChildren(h('span', 'Variante'), ...Array.from({ length: n }, (_, v) => h('button', {
          type: 'button', role: 'radio', 'aria-label': `Variante ${v + 1}`, title: `Variante ${v + 1} (${v + 1})`, onclick: () => S.setVariant(v),
        }, String(v + 1))));
      }
      [...varBox.querySelectorAll('button')].forEach((b, v) => b.setAttribute('aria-checked', String(v === S.variant)));
      // In der Bibliothek gehören die Varianten zu jedem Eintrag (Knöpfe in der Zeile), nicht zum Klang der Schmiede
      varBox.hidden = n < 2 || current === 'library';
      varSep.hidden = varBox.hidden;
    }

    // ---------- Einstellungen anwenden ----------
    const irCache = new Map();
    function applyRoom() {
      const zone = prefs.room;
      if (!zone || !ROOMS[zone]) { P.setRoom(null); return; }
      const sr = P.ctx().sampleRate;
      const key = `${zone}@${sr}`;
      if (!irCache.has(key)) irCache.set(key, forge(sr).room(ROOMS[zone]));
      P.setRoom({ ir: irCache.get(key), ret: ROOMS[zone].ret || 0, send: 0.35 });
    }
    /** Hörweite in m: die der gespielten Quelle, sonst die des Rezepts im Patch (use.shooter.reach), sonst 110 m; 0 = ohne Ort. */
    function currentReach() {
      if (reach != null) return reach;
      const r = S.patch?.use?.shooter?.reach;
      return typeof r === 'number' && Number.isFinite(r) ? Math.max(0, r) : DEFAULT_REACH;
    }
    let distNow = '';
    /** Entfernung an den Spieler: ohne Ort (Hörweite 0) wirkt sie nicht. */
    function applyDist() {
      const r = currentReach();
      const key = `${r > 0 ? prefs.dist : 0}|${r > 0 ? r : DEFAULT_REACH}`;
      if (key === distNow) return;
      distNow = key;
      P.setDistance(r > 0 ? prefs.dist : 0, r > 0 ? r : DEFAULT_REACH);
    }
    function applyPref(key) {
      if (key === 'monitor') P.setMonitor(prefs.monitor);
      else if (key === 'vol') { P.setVolume(prefs.vol); vol.value = prefs.vol; }
      else if (key === 'room') applyRoom();
      else if (key === 'dist') applyDist();
      paintTransport();
    }
    P.setMonitor(prefs.monitor);
    P.setVolume(prefs.vol);

    // ---------- Rechnen und Spielen ----------
    const job = { busy: false, again: false };
    let wantPlay = '';                   // '' | 'auto' (nach einer Änderung; die Ansicht darf übernehmen) | 'direct' (playCurrent)
    let failShown = '';
    /**
     * Die sichtbare Ansicht fragen, ob sie das Abspielen übernimmt: api.play(force, why) → true = erledigt.
     * why: 'user' (Knopf, Leertaste, Menü), 'auto' (nach einer Änderung oder einem Wechsel der Variante). So spielt die Bibliothek
     * ihren Eintrag und die Schmiede im Vergleich den gemerkten Stand – mit denselben Tasten, Knöpfen und Menüs.
     */
    function viewPlay(force, why) {
      const api = views[current]?.api;
      if (typeof api?.play !== 'function') return false;
      try { return api.play(force, why) === true; } catch (err) { console.error('[sfx] Abspielen', err); return false; }
    }
    function schedule() {
      if (closed) return;
      if (job.busy) { job.again = true; return; }
      renderNow();
    }
    async function renderNow() {
      job.busy = true;
      job.again = false;
      let r = null;
      try {
        r = await R.render(S.patch, { variant: S.variant, keepLayers: true });
        failShown = '';
      } catch (err) {
        const msg = String(err?.message || err);
        if (msg !== failShown) { failShown = msg; app.toast(`Rechnen fehlgeschlagen: ${msg}`); }
      }
      job.busy = false;
      if (closed) return;
      if (r) S.setResult(r);
      if (job.again) { renderNow(); return; }
      if (wantPlay && S.result) {
        const why = wantPlay;
        wantPlay = '';
        if (why === 'auto' && viewPlay(true, 'auto')) return;
        startCurrent();
      }
    }
    const label = () => `${S.patch?.name || 'Klang'}${(S.patch?.n || 1) > 1 ? ` · Variante ${S.variant + 1}` : ''}`;
    function startCurrent() {
      if (!S.result) return;
      audition(S.result, { name: label(), loop: !!prefs.loop });
    }
    /** Spielt das Ergebnis des aktuellen Patches (ohne die Ansicht zu fragen); ist es noch nicht gerechnet, sobald es da ist. */
    function playCurrent() {
      if (S.result && !job.busy) startCurrent();
      else { wantPlay = 'direct'; schedule(); }
    }
    let auditionSeq = 0;
    /** reach: Hörweite der Quelle in m (0 = ohne Ort, die Entfernung wirkt nicht; null = die des Patches). */
    async function audition(source, { name = '', reach: rch = null, ...o } = {}) {
      const token = ++auditionSeq;
      let buf;
      try { buf = await source; } catch (err) { app.toast(`Lässt sich nicht abspielen: ${err?.message || err}`); return null; }
      if (closed || token !== auditionSeq || !buf?.ch?.length) return null;
      const want = rch == null || !Number.isFinite(+rch) ? null : Math.max(0, +rch);
      if (want !== reach) reach = want;
      applyDist();
      P.stop(0.012);
      const voice = P.play(buf, o);
      if (!voice) return null;
      playingVoice = voice;
      const len = (buf.ch[0]?.length || 0) / (buf.sr || 48000);
      now.textContent = `${name || 'Klang'} · ${fmt.s(len)}`;
      now.title = now.textContent;
      paintTransport();
      voice.ended.then(() => { if (!closed && playingVoice === voice) { playingVoice = null; paintTransport(); } });
      meter.wake();                      // die Pegelanzeige ruht, solange nichts spielt
      emit('audition', { name, len, voice });
      return voice;
    }

    offs.push(S.on('patch', ({ live, reason, quiet }) => {
      if (!live && !quiet && prefs.auto && !booting && wantPlay !== 'direct') wantPlay = 'auto';
      if (reason === 'load') reach = null;
      if (!live) { applyDist(); paintTransport(); }
      schedule();
      paintVariants();
      paintTools();
      paintTitle();
      if (!live) saveSession();
    }));
    offs.push(S.on('variant', () => {
      if (prefs.auto && !booting && wantPlay !== 'direct') wantPlay = 'auto';
      schedule();
      paintVariants();
      saveSession();
    }));
    offs.push(S.on('doc', () => { paintTitle(); saveSession(); }));

    // ---------- Dokument ----------
    let lastTitle = '';
    function paintTitle() {
      // Lange Namen kürzen: bei 760 px schöbe der Titel sonst die Werkzeuge aus dem Fenster
      const n = S.patch?.name || 'Unbenannt';
      const t = `${S.doc.dirty ? '• ' : ''}${n.length > 36 ? `${n.slice(0, 35).trimEnd()}…` : n} – Klangschmiede`;
      if (t !== lastTitle) { lastTitle = t; win.setTitle(t); }
    }
    const fail = (err) => sheet(win, { title: 'Das hat nicht geklappt', text: String(err?.message || err) });
    const okToReplace = async () => !S.doc.dirty || confirmSheet(win, {
      title: `„${S.patch?.name || 'Unbenannt'}“ verwerfen?`, text: 'Der Klang wurde seit dem letzten Sichern geändert. Die Änderungen gehen verloren.', ok: 'Verwerfen', danger: true,
    });
    /** Neues Dokument aus einem Patch. doc = { path, origin: { kind, id } }. Fragt bei ungesicherten Änderungen. */
    async function openPatch(patch, doc = {}) {
      let p;
      try { p = normalize(patch); } catch (err) { fail(err); return false; }
      if (!(await okToReplace())) return false;
      if (closed) return false;
      S.load(p, { path: doc.path ?? null, dirty: !!doc.dirty, origin: doc.origin || { kind: 'new', id: null } });
      app.view('editor');
      return true;
    }
    async function openFile(path) {
      try {
        if (!path || !vfs.exists(path) || vfs.isDir(path)) throw new Error(`„${basename(path || '')}“ wurde nicht gefunden.`);
        let data;
        try { data = JSON.parse(vfs.read(path)); } catch { throw new Error(`„${basename(path)}“ ist keine Klangschmiede-Datei (kein JSON).`); }
        let p;
        try { p = normalize(data); } catch (err) { throw new Error(`„${basename(path)}“ ist keine Klangschmiede-Datei (${err.message}).`); }
        return openPatch(p, { path, origin: { kind: 'file', id: path } });
      } catch (err) {
        fail(err);
        return false;
      }
    }
    function mkdirs(dir) {
      const parts = dir.split('/').filter(Boolean);
      let cur = '';
      for (const part of parts) { cur += `/${part}`; if (!vfs.exists(cur)) vfs.mkdir(cur); }
    }
    function writeDoc(path) {
      vfs.write(path, `${JSON.stringify(S.patch, null, 2)}\n`, 'application/json');
      S.markSaved(path);
      app.toast(`Gesichert: ${basename(path)}`);
      return true;
    }
    async function save() {
      if (!S.doc.path) return saveAs();
      try { return writeDoc(S.doc.path); } catch (err) { fail(err); return false; }
    }
    async function saveAs() {
      try { mkdirs(DOC_DIR); } catch { /* der Dialog zeigt dann den nächsten vorhandenen Ort */ }
      let p = await saveDialog(win, { title: 'Klang sichern', dir: S.doc.path ? dirname(S.doc.path) : DOC_DIR, name: `${klangStem(S.patch?.name)}.klang.json` });
      if (!p || closed) return false;
      if (!EXT.test(p)) {
        p = `${p.replace(/\.json$/i, '')}.klang.json`;
        if (vfs.exists(p) && !(await confirmSheet(win, { title: `„${basename(p)}“ ersetzen?`, text: 'In diesem Ordner gibt es bereits eine Datei mit diesem Namen.', ok: 'Ersetzen', danger: true }))) return false;
      }
      if (basename(p).length > 80) { fail(new Error(`„${basename(p)}“ ist zu lang – höchstens 80 Zeichen samt „.klang.json“.`)); return false; }
      try { return writeDoc(p); } catch (err) { fail(err); return false; }
    }
    async function openAsk() {
      try { mkdirs(DOC_DIR); } catch { /* egal */ }
      const p = await openDialog(win, { title: 'Klang öffnen', dir: S.doc.path ? dirname(S.doc.path) : dirname(DOC_DIR), filter: (st) => EXT.test(st.name) });
      if (p) await openFile(p);
    }

    // ---------- Sitzung ----------
    const saveSession = debounce(() => { if (!closed && !booting) writeSession(); }, 400);
    /** Ein Textfeld mit Fokus (Name, Notiz, Eintippen eines Werts) übernimmt erst beim Verlassen – vor dem Sichern der Sitzung übernehmen. */
    function commitFocused() {
      const a = document.activeElement;
      if (a && a !== document.body && root.contains(a) && typing(a)) a.blur();
    }
    function writeSession() {
      db.set('session', { patch: S.patch, path: S.doc.path, dirty: S.doc.dirty, origin: S.doc.origin, view: current, variant: S.variant });
    }

    // ---------- Befehle des Gerüsts ----------
    const C = app.command;
    C('play', (force) => {
      if (viewPlay(!!force, 'user')) return;
      if (!force && P.playing()) P.stop(); else playCurrent();
    }, { label: () => (P.playing() ? 'Stopp' : 'Abspielen'), keys: 'space', icon: 'play' });
    C('stop', () => P.stop(), { label: 'Stopp' });
    C('loop', () => {
      app.setPref('loop', !prefs.loop);
      if (!P.playing()) return;
      // Was gerade spielt, gleich mit (oder ohne) Schleife – die Ansicht weiß, was das ist (api.loop(on) → true = erledigt)
      const api = views[current]?.api;
      let done = false;
      try { done = api?.loop?.(prefs.loop) === true; } catch (err) { console.error('[sfx] Schleife', err); }
      if (done) return;
      if (prefs.loop) startCurrent(); else P.stop();
    }, { label: 'Schleife', keys: 'l', checked: () => prefs.loop });
    C('auto', () => app.setPref('auto', !prefs.auto), { label: 'Nach jeder Änderung spielen', checked: () => prefs.auto });
    for (let v = 0; v < 8; v++) C(`variant.${v + 1}`, () => S.setVariant(v), { label: `Variante ${v + 1}`, keys: String(v + 1), when: () => v < (S.patch?.n || 1) });
    C('undo', () => S.undo(), { label: 'Widerrufen', keys: 'mod+z', icon: 'undo', enabled: () => S.canUndo() });
    C('redo', () => S.redo(), { label: 'Wiederholen', keys: 'mod+shift+z, mod+y', icon: 'redo', enabled: () => S.canRedo() });
    C('new.blank', async () => { if (await okToReplace()) { S.load(blankPatch('Unbenannt'), { origin: { kind: 'new', id: null } }); app.view('editor'); } }, { label: 'Leer' });
    C('open', () => openAsk(), { label: 'Öffnen …' });
    C('save', () => save(), { label: 'Sichern', keys: 'mod+s' });
    C('saveAs', () => saveAs(), { label: 'Sichern unter …', keys: 'mod+shift+s' });
    C('export', () => openExport(app), { label: 'Ausgeben …', keys: 'mod+e', icon: 'download' });
    C('view.editor', () => app.view('editor'), { label: 'Schmiede', checked: () => current === 'editor' });
    C('view.library', () => app.view('library'), { label: 'Bibliothek', checked: () => current === 'library' });
    C('view.toggle', () => app.view(current === 'editor' ? 'library' : 'editor'), { label: 'Ansicht wechseln', keys: 'b' });
    C('spectro', () => app.setPref('spectro', !prefs.spectro), { label: 'Spektrogramm', checked: () => prefs.spectro });

    // ---------- Tasten ----------
    const typing = (el) => !!el?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
    // In Textfeldern gelten nur Kombinationen mit ⌘/Strg (⌘S, ⌘E, ⌘D …) – nicht die Textkürzel des Felds selbst. Vorher wird das
    // Feld übernommen (blur löst change aus), damit z. B. eine eben getippte Notiz mit gesichert wird.
    const TEXT_KEYS = new Set(['z', 'y', 'a', 'c', 'v', 'x', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'backspace', 'delete']);
    const onKey = (e) => {
      if (e.defaultPrevented || e.isComposing) return;
      const inText = typing(e.target);
      if (inText && !(e.metaKey || e.ctrlKey)) return;
      const list = [...cmds.values()].reverse();
      for (const c of list) {
        if (!c.keys.some((k) => matches(k, e) && (!inText || (k.mod && !TEXT_KEYS.has(k.key))))) continue;
        if (c.when && !c.when()) continue;
        if (val(c.enabled) === false) { e.preventDefault(); return; }
        e.preventDefault();
        e.stopPropagation();
        if (inText) e.target.blur?.();
        app.run(c.id);
        return;
      }
    };
    // Leertaste auf einem Knopf: nicht zusätzlich den Knopf auslösen
    const onKeyUp = (e) => { if (e.key === ' ' && !typing(e.target) && e.target.closest?.('button')) e.preventDefault(); };
    win.el.addEventListener('keydown', onKey);
    // Seite wird verlassen oder neu geladen: offenes Textfeld übernehmen, Sitzung sofort schreiben
    const onHide = () => { if (closed || booting) return; commitFocused(); writeSession(); };
    window.addEventListener('pagehide', onHide);
    win.el.addEventListener('keyup', onKeyUp);

    // ---------- Menüs ----------
    function item(id) {
      const c = cmds.get(id);
      if (!c) return null;
      const checked = c.checked ? !!val(c.checked) : undefined;
      return { label: val(c.label), icon: checked === undefined ? c.icon || undefined : undefined, checked, hint: c.hint || keyHint(c.keyText), disabled: val(c.enabled) === false, run: () => app.run(id) };
    }
    function buildMenus() {
      const placed = new Set();
      const tidy = (items) => {
        const out = [];
        for (const it of items) {
          if (it === '-') { if (out.length && out[out.length - 1] !== '-') out.push('-'); continue; }
          if (it) out.push(it);
        }
        while (out[out.length - 1] === '-') out.pop();
        return out;
      };
      const extra = (path) => [...cmds.values()].filter((c) => c.menu === path && !placed.has(c.id)).map((c) => { placed.add(c.id); return item(c.id); });
      const menus = MENUS.map(([label, layout]) => {
        const items = layout.map((x) => {
          if (typeof x === 'string') { if (x !== '-') placed.add(x); return x === '-' ? '-' : item(x); }
          x.items.forEach((id) => placed.add(id));
          const sub = tidy([...x.items.map(item), ...extra(`${label}/${x.sub}`)]);
          return sub.length ? { label: x.sub, items: sub } : null;
        });
        return { label, items: tidy([...items, ...extra(label)]) };
      });
      // Befehle mit einem eigenen Menünamen
      for (const c of cmds.values()) {
        if (!c.menu || placed.has(c.id)) continue;
        const [top] = c.menu.split('/');
        let m = menus.find((x) => x.label === top);
        if (!m) { m = { label: top, items: [] }; menus.push(m); }
        m.items.push(item(c.id));
        placed.add(c.id);
      }
      return menus.filter((m) => m.items.length);
    }

    // ---------- Ansichten ----------
    function ensureView(name) {
      if (views[name]) return views[name];
      const host = h('div.sfx-view', { dataset: { view: name } });
      viewsEl.append(host);
      views[name] = { host, api: null };
      try {
        views[name].api = name === 'editor' ? mountEditor(host, app) : mountLibrary(host, app);
      } catch (err) {
        console.error(`[sfx] Ansicht ${name}`, err);
        host.append(h('div.kit-empty', h('b', 'Diese Ansicht lässt sich nicht öffnen'), h('span', String(err?.message || err))));
      }
      return views[name];
    }

    // ---------- Start ----------
    const session = db.get('session', null);
    let start = null;
    try { if (session?.patch) start = normalize(session.patch); } catch { start = null; }
    // Ohne gemerkte Sitzung: ein fertiger Klang (Werksklang „Gewehr“) als ungesichertes Dokument – gleich etwas zu hören und zu drehen
    const first = start ? null : presetById(FIRST);
    const fromSession = !!start;
    if (!start && first) { try { start = normalize(first.patch); } catch { start = null; } }
    S.load(start || blankPatch('Unbenannt'), fromSession
      ? { path: session.path && vfs.exists(session.path) ? session.path : null, dirty: !!session.dirty, origin: session.origin }
      : { origin: first && start ? { kind: 'preset', id: FIRST } : { kind: 'new', id: null } });
    if (fromSession) S.setVariant(session.variant || 0);
    app.view(fromSession && session.view ? session.view : prefs.view);
    applyRoom();
    paintTransport();
    paintVariants();
    paintTools();
    paintTitle();
    booting = false;
    if (args.path) openFile(args.path);

    return {
      onFocus() { if (!win.el.contains(document.activeElement)) views[current]?.api?.focus?.(); },
      onArgs(a) { if (a?.path) openFile(a.path); },
      menus: buildMenus,
      onClose() {
        if (closed) return;
        commitFocused();
        writeSession();
        window.removeEventListener('pagehide', onHide);
        closed = true;
        P.dispose();
        R.dispose();
        meter.destroy();
        for (const v of Object.values(views)) { try { v.api?.destroy(); } catch (err) { console.error(err); } }
        offs.forEach((f) => f());
        fns.clear();
        cmds.clear();
        win.el.removeEventListener('keydown', onKey);
        win.el.removeEventListener('keyup', onKeyUp);
      },
    };
  },
};
