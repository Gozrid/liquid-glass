// library.js — Klangschmiede: Ansicht „Bibliothek“ und Hörprobe-Protokoll
//
// Links die Sammlungen (Werksklänge · Programme · Eigene Projekte), rechts die Einträge der gewählten Sammlung: Abspielknopf, Name,
// Angaben, kleine Wellenform (erst wenn sichtbar und gerechnet), Dauer, je Variante ein Knopf, Marken. Suche, Gruppen als Chips,
// Filter nach Marke, „Alle abspielen“, „Bericht kopieren“.
//
// Tastatur (nur in der Bibliothek, nicht in Textfeldern): Leertaste anhören/anhalten · ← → vorige/nächste Variante (spielt) ·
// ↑ ↓ voriger/nächster Eintrag · 1–8 Variante · Eingabe anhören · G gut · N nacharbeiten · K Notiz · A alle abspielen · Esc stopp ·
// E in der Schmiede öffnen · R als Referenz · L Schleife · / suchen · ⌘E ausgeben · ⇧F10 Aktionen.
// Die Leertaste ist im Gerüst der Befehl 'play' (spielt den Klang der Schmiede). Die Bibliothek meldet dafür 'lib.play' mit
// when (nur in der Bibliothek) an und fängt dort den Abspielknopf der Transportleiste ab; 'play' selbst bleibt unberührt.
//
// Hörprobe-Protokoll: app.db 'marks' = { <sammlung>: { <eintrag>: { <variante>: { m: 'gut' | 'nacharbeiten' | '', note, at, label, group, vlabel } } } }.
// Prüfhaken: host.querySelector('.sfxl')._lib.

import { h, debounce, clamp } from '../../../../core/util.js';
import { icon, LOGO } from '../../../../core/icons.js';
import { getVolume } from '../../../../core/audio.js';
import { forge } from '../../../../core/forge.js';
import { ROOMS } from '../../../../core/patch.js';
import { style } from '../../../kit.js';
import { appIcon, apps as sysApps } from '../../../sys.js';
import { bus } from '../../../bus.js';
import { vfs } from '../../../vfs.js';
import { entry as catalogEntry } from '../../catalog.js';
import { fmt, iconSvg, seg } from './ui.js';
import { thumb } from './views.js';
import { COLLECTIONS, projects, collectionById, loadCollection, loadedCollection, disposeSources, PROJECT_ROOT, uniqueKlangName } from './sources.js';
import { openExport, einsatz } from './export.js';

const PAUSE_MS = 350;          // Pause zwischen zwei Klängen bei „Alle abspielen“
const LOOP_S = 4;              // so lange spielt eine Schleife bei „Alle abspielen“
const NO_REACH = 1e5;          // Hörweite für Rezepte ohne Ort (reach 0): die Entfernung wirkt praktisch nicht
const EQUAL_PEAK = 0.9;        // „gleich laut“: Spitze wie in der Bank von Sperrzone
const MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || '');
const MORE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="1.500" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.500" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.500" fill="currentColor" stroke="none"/></svg>';
const FILTERS = [['all', 'Alle'], ['open', 'Offen'], ['good', 'Gut'], ['rework', 'Nacharbeiten']];
const SOURCE_OF = {
  shooter: 'Rezepte in `assets/js/os/store/apps/shooter.js` (Abschnitt 8b, `rezept(\'<name>\', …)`); Variante 1 entspricht `v = 0`.',
  system: 'Tabelle `sounds` in `assets/js/core/audio.js`.',
  game: 'Tabelle `sounds` in `assets/js/os/apps/game.js`.',
  presets: 'Werksklänge in `assets/js/os/store/apps/sfx/presets.js` (Kennung in Klammern).',
};

style('sfx-library', `
.sfxl { display: grid; grid-template-columns: 196px minmax(0, 1fr); flex: 1; min-height: 0; min-width: 0; }
.sfxl[hidden] { display: none; }
.sfxl-side { display: flex; flex-direction: column; gap: 1px; min-height: 0; overflow-y: auto; padding: 8px 8px 12px; border-right: .5px solid var(--line); background: rgba(0, 0, 14, .1); scrollbar-width: thin; }
[data-theme="light"] .sfxl-side { background: rgba(255, 255, 255, .22); }
.sfxl-sh { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 24px; margin-top: 10px; padding: 0 4px 0 8px; font-size: 10.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--fg-3); }
.sfxl-add { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--fg-3); }
.sfxl-add:hover { background: var(--raise); color: var(--fg); }
.sfxl-add .ico { width: 14px; height: 14px; }
.sfxl-c { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 30px; padding: 4px 8px; border: 0; border-radius: 8px; background: none; color: var(--fg-2); font-size: 12.5px; font-weight: 550; text-align: left; }
.sfxl-c:hover { background: var(--raise); }
.sfxl-c.is-on { background: var(--raise-2); color: var(--fg); }
.sfxl-c > span:not(.app-icon):not(.kit-count):not(.sfxl-fico) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sfxl-c .app-icon { flex: none; border-radius: 6px; box-shadow: none; }
.sfxl-fico { display: grid; place-items: center; flex: none; width: 20px; height: 20px; color: var(--accent); }
.sfxl-fico .ico { width: 16px; height: 16px; }
.sfxl-c .kit-count { font-size: 11px; }

.sfxl-main { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.sfxl-head { display: flex; align-items: center; gap: 10px; flex: none; min-height: 48px; padding: 8px 12px 6px 14px; }
.sfxl-head > .app-icon, .sfxl-head > .sfxl-fico { width: 30px; height: 30px; border-radius: 8px; }
.sfxl-head > .sfxl-fico .ico { width: 22px; height: 22px; }
.sfxl-ht { display: grid; min-width: 0; flex: 1 1 auto; }
.sfxl-ht b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; font-weight: 700; }
.sfxl-ht span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--fg-3); font-variant-numeric: tabular-nums; }
.sfxl-head .sfx-seg { flex: none; }
.sfxl-all { flex: none; gap: 6px; height: 30px; padding: 0 12px 0 10px; font-size: 12.5px; }
.sfxl-all .ico { width: 14px; height: 14px; }
.sfxl-all.is-on { background: var(--accent); color: #fff; }
.sfxl-allp { flex: none; font: 600 11.5px var(--mono); font-variant-numeric: tabular-nums; color: var(--fg-2); }
.sfxl-allp[hidden] { display: none; }
.sfxl-tb { display: grid; place-items: center; flex: none; width: 30px; height: 30px; padding: 0; border: 0; border-radius: 8px; background: none; color: var(--fg-2); }
.sfxl-tb:hover { background: var(--raise); color: var(--fg); }
.sfxl-tb .ico { width: 16px; height: 16px; }
.sfxl-tb[hidden], .sfxl-head .sfx-seg[hidden] { display: none; }
.sfxl-tools { display: flex; align-items: center; gap: 8px; flex: none; padding: 0 12px 6px 14px; }
.sfxl-find { flex: 0 1 240px; }
.sfxl-find .kit-field { height: 28px; padding-top: 0; padding-bottom: 0; font-size: 12.5px; }
.sfxl-chips { display: flex; gap: 4px; flex: none; overflow-x: auto; padding: 0 12px 8px 14px; scrollbar-width: none; }
.sfxl-chips::-webkit-scrollbar { display: none; }
.sfxl-chips[hidden] { display: none; }
.sfxl-chips .kit-chip { height: 24px; font-size: 11.5px; }
.sfxl-chips .kit-chip b { font-weight: 600; opacity: .6; font-variant-numeric: tabular-nums; }

.sfxl-list { flex: 1; min-height: 0; overflow-y: auto; padding: 0 8px 10px; outline: 0; scrollbar-width: thin; overscroll-behavior: contain; }
.sfxl-list[hidden] { display: none; }
.sfxl-g { position: sticky; top: 0; z-index: 2; display: flex; align-items: baseline; gap: 8px; height: 26px; margin: 0 -8px; padding: 6px 14px 0; font-size: 10.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--fg-3);
  background: color-mix(in srgb, var(--solid) 82%, transparent); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
.sfxl-g .kit-count { font-size: 10.5px; letter-spacing: 0; }
.sfxl-g[hidden] { display: none; }
.sfxl-list { --vw: 22px; }
.sfxl-row { display: grid; grid-template-columns: 28px minmax(0, 1fr) 96px 50px var(--vw) 16px 26px; align-items: center; gap: 8px; height: 46px; padding: 0 4px 0 6px; border-radius: 9px; cursor: default;
  content-visibility: auto; contain-intrinsic-size: auto 46px; }
.sfxl-row[hidden] { display: none; }
.sfxl-row:hover { background: var(--raise); }
.sfxl-row.is-cur { background: var(--raise-2); }
.sfxl-list:focus-visible .sfxl-row.is-cur { box-shadow: inset 0 0 0 1.5px var(--accent); }
.sfxl-pl { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 50%; background: var(--raise); color: var(--fg-2); }
.sfxl-pl:hover { background: var(--raise-2); color: var(--fg); }
.sfxl-pl .ico { width: 13px; height: 13px; }
.sfxl-row.is-play .sfxl-pl { background: var(--accent); color: #fff; }
.sfxl-row.is-wait .sfxl-pl .ico { animation: sfxl-spin 1s linear infinite; }
.sfxl-row.is-bad .sfxl-pl { color: var(--c-coral); }
@keyframes sfxl-spin { to { transform: rotate(360deg); } }
.sfxl-nm { display: grid; min-width: 0; line-height: 1.25; }
.sfxl-nm b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px; font-weight: 650; }
.sfxl-nm small { display: flex; align-items: center; gap: 5px; min-width: 0; overflow: hidden; white-space: nowrap; font-size: 11px; color: var(--fg-3); }
.sfxl-nm small > span { overflow: hidden; text-overflow: ellipsis; }
.sfxl-row.is-bad .sfxl-nm small { color: var(--c-coral); }
.sfxl-tag { flex: none; padding: 0 5px; border-radius: 5px; background: color-mix(in srgb, var(--c-amber) 26%, transparent); color: var(--fg); font-size: 10px; font-weight: 700; line-height: 15px; }
.sfxl-tag.is-twin { background: color-mix(in srgb, var(--c-cyan) 22%, transparent); }
.sfxl-act { flex: none; height: 16px; padding: 0 6px; border: 0; border-radius: 5px; background: var(--raise-2); color: var(--fg-2); font-size: 10.5px; font-weight: 650; line-height: 16px; }
.sfxl-act:hover { background: var(--accent); color: #fff; }
.sfxl-th { position: relative; height: 30px; min-width: 0; border-radius: 6px; background: var(--well); overflow: hidden; }
.sfxl-th canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
.sfxl-th em { position: absolute; inset: 0; display: none; place-items: center; font-size: 9.5px; font-style: normal; font-weight: 600; color: var(--fg-4); text-align: center; line-height: 1.1; padding: 0 4px; }
.sfxl-th.is-note em { display: grid; }
.sfxl-th i { position: absolute; top: 0; bottom: 0; left: 0; width: 2px; background: var(--accent); opacity: 0; pointer-events: none; }
.sfxl-row.is-play .sfxl-th i { opacity: 1; animation: sfxl-ph var(--d, 1s) linear forwards; }
.sfxl-row.is-play.is-loop .sfxl-th i { animation-iteration-count: infinite; }
@keyframes sfxl-ph { from { left: 0; } to { left: calc(100% - 2px); } }
.sfxl-du { font: 11px var(--mono); font-variant-numeric: tabular-nums; color: var(--fg-3); text-align: right; white-space: nowrap; }
.sfxl-vs { display: flex; flex-wrap: nowrap; justify-content: flex-end; gap: 2px; }
.sfxl-v { min-width: 22px; height: 22px; padding: 0 4px; border: 0; border-radius: 6px; background: var(--raise); color: var(--fg-2); font: 600 11px var(--mono); font-variant-numeric: tabular-nums; }
.sfxl-v:hover { background: var(--raise-2); color: var(--fg); }
.sfxl-v.is-good { background: color-mix(in srgb, var(--c-mint) 42%, var(--raise)); color: var(--fg); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c-mint) 70%, transparent), inset 0 -3px 0 var(--c-mint); }
.sfxl-v.is-rework { background: color-mix(in srgb, var(--c-coral) 42%, var(--raise)); color: var(--fg); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c-coral) 70%, transparent), inset 0 -3px 0 var(--c-coral); }
[data-theme="light"] .sfxl-v.is-good { background: color-mix(in srgb, var(--c-mint) 62%, #fff); }
[data-theme="light"] .sfxl-v.is-rework { background: color-mix(in srgb, var(--c-coral) 55%, #fff); }
.sfxl-v[aria-current="true"] { outline: 1.5px solid var(--fg-3); outline-offset: -1.5px; }
.sfxl-v.is-on { background: var(--accent); color: #fff; box-shadow: none; }
.sfxl-nt { display: grid; place-items: center; width: 16px; color: var(--fg-3); }
.sfxl-nt .ico { width: 13px; height: 13px; }
.sfxl-more { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 7px; background: none; color: var(--fg-3); opacity: .6; }
.sfxl-row:hover .sfxl-more, .sfxl-row.is-cur .sfxl-more { opacity: 1; }
.sfxl-more:hover { background: var(--raise-2); color: var(--fg); }
.sfxl-more .ico { width: 16px; height: 16px; }

.sfxl-state { flex: 1; min-height: 0; display: grid; place-content: center; justify-items: center; gap: 10px; padding: 24px; text-align: center; color: var(--fg-3); }
.sfxl-state[hidden] { display: none; }
.sfxl-state .ico { width: 40px; height: 40px; stroke-width: 1.3; }
.sfxl-state b { font-size: 14px; color: var(--fg-2); }
.sfxl-state span { max-width: 34em; font-size: 12.5px; }
.sfxl-state.is-error .ico { color: var(--c-coral); }
.sfxl-state.is-loading .ico { animation: sfxl-spin 1.4s linear infinite; }
.sfxl-foot { display: flex; align-items: center; gap: 10px; flex: none; min-height: 28px; padding: 4px 14px; border-top: .5px solid var(--line); font-size: 11.5px; color: var(--fg-3); }
.sfxl-status { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sfxl-status.is-warn { color: var(--c-coral); }
.sfxl-status.is-on { color: var(--fg-2); }
.sfxl-count { flex: none; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sfxl-count i { display: inline-block; width: 8px; height: 8px; margin: 0 3px 0 8px; border-radius: 50%; vertical-align: 0; background: var(--c-mint); }
.sfxl-count i.r { background: var(--c-coral); }
.sfxl-foot .sp { flex: 1; }
.sfx:has(> .sfx-views > .sfx-view[data-view="library"]:not([hidden])) .sfx-tp .sfx-var { display: none; }
.sfx:has(> .sfx-views > .sfx-view[data-view="library"]:not([hidden])) .sfx-tp .sfx-var + .sep { display: none; }
@container win (max-width: 980px) {
  .sfxl { grid-template-columns: 164px minmax(0, 1fr); }
  .sfxl-row { grid-template-columns: 28px minmax(0, 1fr) 70px 46px var(--vw) 16px 26px; gap: 6px; }
  .sfxl-all span { display: none; }
  .sfxl-all { padding: 0 9px; }
}
@container win (max-width: 820px) {
  .sfxl { grid-template-columns: 146px minmax(0, 1fr); }
  .sfxl-c { gap: 6px; padding-inline: 6px; font-size: 12px; }
  .sfxl-row { grid-template-columns: 28px minmax(0, 1fr) 54px 42px var(--vw) 14px 24px; }
  .sfxl-head { gap: 6px; }
  .sfxl-ht span { display: none; }
  .sfxl-find { flex-basis: 170px; }
}
`);

const vRange = (n) => Array.from({ length: n }, (_, v) => v);
const safeName = (s) => String(s || 'Unbenannt').replace(/[/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Unbenannt';
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ').trim();
const when = (ts) => (ts ? new Date(ts).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '');
const peaks = new WeakMap();
/** Spitze aller Kanäle (gemerkt je Feld). */
function peakOf(buf) {
  if (!buf?.ch?.length) return 0;
  if (peaks.has(buf)) return peaks.get(buf);
  let p = 0;
  for (const c of buf.ch) for (let i = 0; i < c.length; i++) { const a = c[i] < 0 ? -c[i] : c[i]; if (a > p) p = a; }
  peaks.set(buf, p);
  return p;
}
const lenOf = (buf) => (buf?.ch?.[0]?.length || 0) / (buf?.sr || 48000);

/** → { show(), hide(), destroy(), focus() } */
export function mountLibrary(host, app) {
  const db = app.db;
  const lp = { coll: 'shooter', group: '', query: '', filter: 'all', level: 'equal', ...(db.get('library', null) || {}) };
  if (!FILTERS.some(([v]) => v === lp.filter)) lp.filter = 'all';
  const saveLp = debounce(() => { if (!destroyed) db.set('library', lp); }, 300);
  let marks = db.get('marks', null) || {};
  const saveMarks = () => db.set('marks', marks);

  let coll = null;               // gewählte Sammlung
  let data = null;               // { items, groups, klang? }
  let loadToken = 0;
  let byId = new Map();          // id → Eintrag
  const rows = new Map();        // id → Zeile
  let order = [];                // alle Einträge in Anzeigereihenfolge
  let visible = [];              // nach Suche, Gruppe und Filter
  let cursor = null;             // { id, v }
  let playing = null;            // { id, v, voice }
  let pendingRow = null;
  let playSeq = 0;
  let all = null;                // „Alle abspielen“: { queue: [[id, v]], i, paused, step, timer, heard }
  let shown = false;
  let destroyed = false;
  let lastReport = '';
  let rowSeq = 0;
  const offs = [];

  // ---------- Aufbau ----------
  const sideEl = h('nav.sfxl-side', { 'aria-label': 'Sammlungen' });
  const headIcon = h('span.sfxl-fico');
  const titleEl = h('b');
  const subEl = h('span');
  const levelBox = h('span');
  const allBtn = h('button.kit-btn.sfxl-all', { type: 'button', onclick: () => toggleAll() });
  const allProg = h('span.sfxl-allp', { hidden: true, 'aria-live': 'off' });
  const saveBtn = h('button.sfxl-tb', { type: 'button', title: 'Aktuellen Klang der Schmiede hier sichern', 'aria-label': 'Aktuellen Klang der Schmiede hier sichern', html: icon('plus'), hidden: true, onclick: () => saveHere() });
  const reportBtn = h('button.sfxl-tb', { type: 'button', title: 'Bericht kopieren (Markdown)', 'aria-label': 'Bericht kopieren', html: icon('copy'), onclick: () => copyReport([coll?.id]) });
  const moreBtn = h('button.sfxl-tb', { type: 'button', title: 'Weitere Aktionen', 'aria-label': 'Weitere Aktionen', 'aria-haspopup': 'menu', html: MORE, onclick: () => headMenu(moreBtn) });
  const head = h('div.sfxl-head', headIcon, h('div.sfxl-ht', titleEl, subEl), levelBox, allProg, allBtn, saveBtn, reportBtn, moreBtn);
  const search = h('input.kit-field', { type: 'search', placeholder: 'Suchen …', 'aria-label': 'Klänge suchen', spellcheck: false, autocomplete: 'off', value: lp.query });
  const filterSeg = seg(FILTERS, lp.filter, (v) => { lp.filter = v; saveLp(); applyFilter(); }, 'Nach Marke filtern');
  const tools = h('div.sfxl-tools', h('label.kit-search.sfxl-find', { html: icon('search') }, search), filterSeg);
  const chips = h('div.sfxl-chips', { role: 'group', 'aria-label': 'Gruppe', hidden: true });
  const listEl = h('div.sfxl-list', { role: 'listbox', tabIndex: 0, 'aria-label': 'Klänge' });
  const stateEl = h('div.sfxl-state', { hidden: true });
  const statusEl = h('span.sfxl-status', { role: 'status', 'aria-live': 'polite' });
  const countEl = h('span.sfxl-count');
  const foot = h('div.sfxl-foot', statusEl, h('span.sp'), countEl);
  const main = h('div.sfxl-main', head, tools, chips, listEl, stateEl, foot);
  const el = h('div.sfxl', sideEl, main);
  el.hidden = true;
  host.append(el);

  // ---------- Sammlungen (links) ----------
  function iconOf(c) {
    if (!c || c.kind === 'project') return h('span.sfxl-fico', { html: icon('folder') });
    if (c.id === 'system') return appIcon({ colors: ['#ff8a5c', '#a04bff'], glyph: LOGO }, 'xs');
    if (c.id === 'presets') return appIcon(catalogEntry('sfx') || { colors: ['#ffb65c', '#e0325a'], icon: 'wave' }, 'xs');
    if (c.id === 'game') return appIcon(sysApps.get('game') || { colors: ['#8468ff', '#3a1fb8'], icon: 'prism' }, 'xs');
    return appIcon(catalogEntry(c.appId) || { icon: 'music' }, 'xs');
  }
  const projectList = () => { const p = projects(); return p.length ? p : [collectionById('project:Eigene')]; };
  function sideBtn(c) {
    const n = loadedCollection(c.id, app)?.items.length;
    const on = coll?.id === c.id;
    return h(`button.sfxl-c${on ? '.is-on' : ''}`, {
      type: 'button', dataset: { id: c.id }, title: c.hint || c.name, 'aria-current': on ? 'true' : null,
      onclick: () => open(c.id),
      oncontextmenu: c.kind === 'project' ? (e) => { e.preventDefault(); projectMenu(c, { x: e.clientX, y: e.clientY }); } : null,
    }, iconOf(c), h('span', c.name), h('span.kit-count', n != null ? String(n) : ''));
  }
  let sideKey = '';
  function paintSide() {
    // Gleiche Sammlungen: nur Auswahl und Zahlen nachführen (der Fokus bleibt auf dem Knopf)
    const key = [...COLLECTIONS, ...projectList()].map((c) => c.id).join('|');
    if (key === sideKey) {
      for (const b of sideEl.querySelectorAll('.sfxl-c')) {
        const on = coll?.id === b.dataset.id;
        b.classList.toggle('is-on', on);
        if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        const n = loadedCollection(b.dataset.id, app)?.items.length;
        b.querySelector('.kit-count').textContent = n != null ? String(n) : '';
      }
      return;
    }
    sideKey = key;
    sideEl.replaceChildren(
      sideBtn(COLLECTIONS[0]),
      h('div.sfxl-sh', h('span', 'Programme')),
      ...COLLECTIONS.slice(1).map(sideBtn),
      h('div.sfxl-sh', h('span', 'Eigene Projekte'), h('button.sfxl-add', { type: 'button', title: 'Neues Projekt …', 'aria-label': 'Neues Projekt …', html: icon('plus'), onclick: () => newProject() })),
      ...projectList().map(sideBtn));
  }

  // ---------- Kopf ----------
  const noun = () => (coll?.kind === 'shooter' ? 'Rezepte' : 'Klänge');
  function paintHead() {
    head.firstChild.replaceWith(iconOf(coll));
    titleEl.textContent = coll?.name || '';
    const items = data?.items || [];
    const nv = items.reduce((a, e) => a + e.variants, 0);
    subEl.textContent = data ? `${items.length} ${noun()} · ${nv} Varianten${coll?.hint ? ` · ${coll.hint}` : ''}` : coll?.hint || '';
    // Pegel: nur, wo er sich unterscheidet (Programme); Patches sind ohnehin normiert
    const lvl = coll && (coll.kind === 'app' || coll.kind === 'shooter');
    levelBox.replaceChildren(lvl ? seg([['equal', 'Gleich laut'], ['game', coll.kind === 'shooter' ? 'Wie im Spiel' : 'Wie im Programm']], lp.level, (v) => setLevel(v), 'Pegel') : '');
    const s = levelBox.firstChild;
    if (s) s.title = coll.kind === 'shooter' ? 'Pegel wie im Spiel: Pegel des Rezepts und seines Busses' : 'Pegel wie im Programm: so laut, wie die App den Klang spielt';
    saveBtn.hidden = coll?.kind !== 'project';
    paintAll();
  }
  function paintCounts() {
    const items = data?.items || [];
    const nv = items.reduce((a, e) => a + e.variants, 0);
    let good = 0, rework = 0;
    const m = marks[coll?.id] || {};
    for (const e of items) for (const v of vRange(e.variants)) { const x = m[e.id]?.[v]?.m; if (x === 'gut') good++; else if (x === 'nacharbeiten') rework++; }
    countEl.replaceChildren(
      visible.length !== items.length ? `${visible.length} von ${items.length} · ` : '',
      `${good + rework} von ${nv} bewertet`, h('i', { title: 'gut' }), String(good), h('i.r', { title: 'nacharbeiten' }), String(rework));
    countEl.title = `${good} gut, ${rework} nacharbeiten, ${nv - good - rework} offen`;
  }
  function paintAll() {
    allBtn.classList.toggle('is-on', !!all);
    allBtn.innerHTML = '';
    allBtn.append(h('i', { html: iconSvg(all ? (all.paused ? 'play' : 'stop') : 'play') }), h('span', all ? (all.paused ? 'Weiter' : 'Anhalten') : 'Alle abspielen'));
    allBtn.title = all ? (all.paused ? 'Weiter (Leertaste) – Esc beendet' : 'Anhalten (Leertaste) – Esc beendet') : 'Alle sichtbaren Einträge nacheinander abspielen (A)';
    allBtn.setAttribute('aria-label', all ? (all.paused ? 'Alle abspielen: weiter' : 'Alle abspielen: anhalten') : 'Alle abspielen');
    allBtn.disabled = !all && !visible.length;
    allProg.hidden = !all;
    if (all) allProg.textContent = `${all.i + 1} / ${all.queue.length}`;
  }

  // ---------- Status (unten links) ----------
  let statusTimer = 0;
  function status(text, kind = '') {
    clearTimeout(statusTimer);
    statusEl.textContent = text;
    statusEl.title = text;
    statusEl.className = `sfxl-status${kind ? ` is-${kind}` : ''}`;
  }

  // ---------- Laden einer Sammlung ----------
  function showState(kind, title = '', text = '', buttons = []) {
    if (!kind) { stateEl.hidden = true; listEl.hidden = false; return; }
    const ic = kind === 'error' ? 'info' : kind === 'loading' ? 'reload' : 'music';
    stateEl.className = `sfxl-state is-${kind}`;
    stateEl.replaceChildren(h('i', { html: icon(ic) }), h('b', title), text ? h('span', text) : null, buttons.length ? h('div', { style: { display: 'flex', gap: '8px' } }, buttons) : null);
    stateEl.hidden = false;
    listEl.hidden = true;
  }
  async function open(id, { reload = false } = {}) {
    if (destroyed) return;
    const c = collectionById(id) || collectionById('shooter');
    const same = coll?.id === c.id;
    if (!same) { stopAll(); cursor = null; lp.group = ''; status(''); }
    coll = c;
    lp.coll = c.id;
    saveLp();
    const tok = ++loadToken;
    if (!same) { data = loadedCollection(c.id, app) && c.kind !== 'project' ? loadedCollection(c.id, app) : null; }
    paintSide();
    paintHead();
    let slow = 0;
    if (!data || reload) {
      if (!data) {
        clearRows();
        slow = setTimeout(() => { if (tok === loadToken) showState('loading', `„${c.name}“ wird geladen …`, c.kind === 'shooter' ? 'Das Spiel bringt 114 Rezepte mit – das Modul ist groß und braucht einen Augenblick.' : ''); }, 120);
      }
      try {
        const res = await loadCollection(c.id, app, { reload });
        clearTimeout(slow);
        if (tok !== loadToken || destroyed) return;
        data = res;
      } catch (err) {
        clearTimeout(slow);
        if (tok !== loadToken || destroyed) return;
        data = null;
        clearRows();
        paintHead();
        showState('error', `„${c.name}“ lässt sich nicht öffnen`, String(err?.message || err), [h('button.kit-btn.primary', { type: 'button', onclick: () => open(c.id, { reload: true }) }, 'Erneut versuchen')]);
        status(String(err?.message || err), 'warn');
        return;
      }
    }
    renderList(same);
    paintSide();
    paintHead();
    applyRoom();
  }

  // ---------- Liste ----------
  const thumbQ = [];
  let pumping = false;
  const io = new IntersectionObserver((list) => {
    for (const en of list) {
      const r = en.target;
      r._vis = en.isIntersecting;
      if (r._vis && !r._drawn) thumbQ.push(r);
    }
    pump();
  }, { root: listEl, rootMargin: '160px 0px' });

  function clearRows() {
    io.disconnect();
    thumbQ.length = 0;
    rows.clear();
    byId = new Map();
    order = [];
    visible = [];
    listEl.replaceChildren();
    chips.hidden = true;
    paintCounts();
    paintAll();
  }
  function renderList(keep = false) {
    const top = keep ? listEl.scrollTop : 0;
    io.disconnect();
    thumbQ.length = 0;
    rows.clear();
    const items = data?.items || [];
    byId = new Map(items.map((e) => [e.id, e]));
    if (cursor && !byId.has(cursor.id)) cursor = null;
    if (playing && !byId.has(playing.id)) playing = null;
    const groups = data?.groups || [];
    if (lp.group && !groups.includes(lp.group)) lp.group = '';
    const heads = groups.length > 1;
    const frag = document.createDocumentFragment();
    order = [];
    for (const g of groups) {
      const list = items.filter((e) => e.group === g);
      if (!list.length) continue;
      const gh = heads ? h('div.sfxl-g', { dataset: { g } }, h('span', g), h('span.kit-count', String(list.length))) : null;
      if (gh) frag.append(gh);
      for (const e of list) {
        const r = makeRow(e);
        r._head = gh;
        rows.set(e.id, r);
        order.push(e);
        frag.append(r);
      }
    }
    listEl.replaceChildren(frag);
    // Spalte der Varianten so breit wie die meisten Varianten der Sammlung: Wellenformen und Dauern stehen untereinander
    listEl.style.setProperty('--vw', `${Math.max(1, ...items.map((e) => e.variants)) * 24 - 2}px`);
    for (const r of rows.values()) io.observe(r);
    paintChips(groups, items);
    applyFilter();
    paintCursor();
    if (playing) paintPlaying(true);
    listEl.scrollTop = top;
    if (!items.length) {
      const proj = coll?.kind === 'project';
      showState('empty', proj ? `Noch keine Klänge in „${coll.name}“` : 'Diese Sammlung ist leer',
        proj ? 'Sichere einen Klang aus der Schmiede hierher – oder lege ihn mit „Sichern unter …“ (⇧⌘S) in diesem Ordner ab.' : coll?.kind === 'presets' ? 'Die Werksklänge folgen in Kürze.' : '',
        proj ? [h('button.kit-btn.primary', { type: 'button', onclick: () => saveHere() }, 'Aktuellen Klang hier sichern')] : []);
    }
  }
  function paintChips(groups, items) {
    if (groups.length < 2) { chips.hidden = true; chips.replaceChildren(); return; }
    const count = (g) => items.filter((e) => e.group === g).length;
    chips.replaceChildren(...['', ...groups].map((g) => h(`button.kit-chip${lp.group === g ? '.is-on' : ''}`, {
      type: 'button', 'aria-pressed': String(lp.group === g), dataset: { g },
      onclick: () => { lp.group = g; saveLp(); for (const b of chips.children) { const on = b.dataset.g === g; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); } applyFilter(); },
    }, g || 'Alle', ' ', h('b', String(g ? count(g) : items.length)))));
    chips.hidden = false;
  }

  function metaParts(e) {
    const m = e.meta || {};
    if (e.kind === 'shooter') return [m.bus, `${fmt.db(m.gain)}`, m.reach ? `${m.reach} m` : 'ohne Ort', m.loop ? 'Schleife' : '', m.later && !m.loop ? 'im Hintergrund' : ''].filter(Boolean);
    if (e.kind === 'tones') return [m.art, e.variantLabel ? vRange(e.variants).map((v) => e.variantLabel(v)).join(' · ') : `${m.tones} ${m.tones === 1 ? 'Ton' : 'Töne'}`];
    if (e.kind === 'play') return ['WebAudio-Aufbau', 'roh gepegelt'];
    if (e.kind === 'preset') return [m.twin ? `Zwilling von ${m.twin}` : '', ...(m.tags || [])].filter(Boolean);
    if (e.kind === 'file') return e.error ? [e.error] : [m.note || e.group, e.variants > 1 ? `${e.variants} Varianten` : ''].filter(Boolean);
    return [];
  }
  const vLabel = (e, v) => (e.variantLabel ? e.variantLabel(v) : `Variante ${v + 1}`);
  function makeRow(e) {
    const tags = [];
    if (e.kind === 'shooter' && e.meta.replaced) {
      tags.push(h('span.sfxl-tag', { title: 'Das Spiel spielt einen Klang aus der Klangschmiede' }, 'ersetzt'),
        h('button.sfxl-act', { type: 'button', tabIndex: -1, dataset: { act: 'orig' }, title: 'Das ursprüngliche Rezept anhören' }, 'Original'),
        h('button.sfxl-act', { type: 'button', tabIndex: -1, dataset: { act: 'repl' }, title: 'Den eingesetzten Ersatz anhören' }, 'Ersatz'),
        h('button.sfxl-act', { type: 'button', tabIndex: -1, dataset: { act: 'revert' }, title: 'Ersatz zurücknehmen – das Spiel spielt wieder das Original' }, 'Zurücknehmen'));
    } else if (e.kind === 'shooter' && e.twin) tags.push(h('span.sfxl-tag.is-twin', { title: `Nachbau in der Klangschmiede: „${e.twin.name}“ – als Vorlage öffnen (E)` }, 'Vorlage'));
    const cv = h('canvas', { 'aria-hidden': 'true' });
    const note = h('em');
    const th = h('div.sfxl-th', cv, h('i'), note);
    const du = h('span.sfxl-du');
    const vs = h('div.sfxl-vs', { role: 'group', 'aria-label': 'Varianten' },
      vRange(e.variants).map((v) => h('button.sfxl-v', { type: 'button', tabIndex: -1, dataset: { v }, 'aria-label': `${e.label}, ${vLabel(e, v)}` }, String(v + 1))));
    const nt = h('span.sfxl-nt');
    const row = h('div.sfxl-row', { role: 'option', id: `sfxl-r${++rowSeq}`, 'aria-selected': 'false', dataset: { id: e.id } },
      h('button.sfxl-pl', { type: 'button', tabIndex: -1, 'aria-label': `„${e.label}“ anhören`, html: iconSvg('play') }),
      h('div.sfxl-nm', h('b', { title: e.label }, e.label), h('small', ...tags, h('span', metaParts(e).join(' · ')))),
      th, du, vs, nt,
      h('button.sfxl-more', { type: 'button', tabIndex: -1, 'aria-label': `Aktionen für „${e.label}“`, 'aria-haspopup': 'menu', html: MORE }));
    Object.assign(row, { _e: e, _tv: 0, _drawn: false, _vis: false, _cv: cv, _th: th, _note: note, _du: du, _vs: vs, _nt: nt });
    if (e.error) row.classList.add('is-bad');
    const b = e.cached(0);
    paintDur(row, b);
    paintMarks(row);
    return row;
  }
  function paintDur(row, buf) {
    const e = row._e;
    const len = buf ? lenOf(buf) : e.dur;
    row._du.textContent = len ? `${e.loop ? '⟳ ' : ''}${fmt.s(len)}` : e.loop ? '⟳' : '–';
    row._du.title = e.loop ? 'Schleife – spielt bis zum Stopp' : len ? `Dauer ${fmt.s(len)}` : 'Dauer noch nicht gerechnet';
  }
  function thumbNote(row, text) {
    row._th.classList.add('is-note');
    row._note.textContent = text;
    const c = row._cv.getContext('2d');
    c.clearRect(0, 0, row._cv.width, row._cv.height);
  }
  function drawThumb(row, buf) {
    if (!row.isConnected) return;
    row._th.classList.remove('is-note');
    thumb(row._cv, buf.ch[0], {});
    row._drawn = true;
    paintDur(row, buf);
  }

  // ---------- kleine Wellenformen: erst, wenn sichtbar; eine nach der anderen ----------
  const idle = () => new Promise((res) => setTimeout(res, 0));
  async function pump() {
    if (pumping) return;
    pumping = true;
    try {
      while (thumbQ.length && !destroyed) {
        const r = thumbQ.shift();
        if (!r.isConnected || !r._vis || r._drawn) continue;
        const e = r._e;
        let buf = e.cached(r._tv);
        if (!buf) {
          if (e.error) { thumbNote(r, 'Fehler'); r._drawn = true; continue; }
          // Schleifen und Musik rechnet Sperrzone im Hintergrund (Sekunden): erst beim Anhören, nicht für ein Vorschaubild
          if (e.kind === 'shooter' && (e.meta.loop || e.meta.later)) { thumbNote(r, e.meta.loop ? 'Schleife · beim Anhören' : 'Musik · beim Anhören'); r._drawn = true; continue; }
          try { buf = await e.get(r._tv); } catch { thumbNote(r, 'Fehler'); r._drawn = true; continue; }
          await idle();
          if (destroyed) return;
        }
        drawThumb(r, buf);
      }
    } finally { pumping = false; }
  }
  // Design gewechselt: Wellenformen neu zeichnen (im nächsten Bild, wenn views.js seine Farben neu gelesen hat)
  const themeObs = new MutationObserver(() => requestAnimationFrame(() => {
    for (const r of rows.values()) { if (r._drawn && !r._th.classList.contains('is-note')) { r._drawn = false; if (r._vis) thumbQ.push(r); } }
    pump();
  }));
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style', 'class'] });

  // ---------- Filter ----------
  function matches(e) {
    if (lp.group && e.group !== lp.group) return false;
    const q = lp.query.trim().toLowerCase();
    if (q && !`${e.label} ${e.id} ${e.group} ${metaParts(e).join(' ')}`.toLowerCase().includes(q)) return false;
    if (lp.filter !== 'all') {
      const rec = marks[coll?.id]?.[e.id] || {};
      const ms = vRange(e.variants).map((v) => rec[v]?.m || '');
      if (lp.filter === 'open' && !ms.some((m) => !m)) return false;
      if (lp.filter === 'good' && !ms.includes('gut')) return false;
      if (lp.filter === 'rework' && !ms.includes('nacharbeiten')) return false;
    }
    return true;
  }
  function applyFilter() {
    visible = order.filter(matches);
    const vis = new Set(visible);
    const headOn = new Set();
    for (const r of rows.values()) { const on = vis.has(r._e); r.hidden = !on; if (on && r._head) headOn.add(r._head); }
    for (const g of listEl.querySelectorAll('.sfxl-g')) g.hidden = !headOn.has(g);
    if (order.length) {
      if (!visible.length) {
        showState('empty', 'Kein Klang passt', 'Suche, Gruppe und Filter lassen keinen Eintrag übrig.', [h('button.kit-btn', { type: 'button', onclick: () => resetFilter() }, 'Filter zurücksetzen')]);
      } else showState(null);
    }
    paintCounts();
    paintAll();
  }
  function resetFilter() {
    lp.query = ''; lp.group = ''; lp.filter = 'all';
    search.value = '';
    filterSeg.value = 'all';
    for (const b of chips.children) { const on = b.dataset.g === ''; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); }
    saveLp();
    applyFilter();
  }
  search.addEventListener('input', () => { lp.query = search.value; saveLp(); applyFilter(); });
  search.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' || ev.key === 'Enter') {
      ev.preventDefault();
      listEl.focus({ preventScroll: true });
      if ((!cursor || !visible.some((e) => e.id === cursor.id)) && visible[0]) setCursor(visible[0].id, 0, { scroll: true });
      if (ev.key === 'Enter' && cursor) play(cursor.id, cursor.v);
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      if (search.value) { search.value = ''; lp.query = ''; saveLp(); applyFilter(); } else listEl.focus({ preventScroll: true });
    }
  });

  // ---------- Auswahl ----------
  const cur = () => (cursor ? byId.get(cursor.id) || null : null);
  const cursorV = (e) => (cursor?.id === e.id ? cursor.v : 0);
  function setCursor(id, v = 0, { scroll = false } = {}) {
    const e = byId.get(id);
    if (!e) return;
    cursor = { id, v: clamp(v | 0, 0, e.variants - 1) };
    paintCursor();
    if (scroll) rows.get(id)?.scrollIntoView({ block: 'nearest' });
  }
  function paintCursor() {
    for (const r of listEl.querySelectorAll('.sfxl-row.is-cur, .sfxl-row[aria-selected="true"]')) { r.classList.remove('is-cur'); r.setAttribute('aria-selected', 'false'); for (const b of r._vs.children) b.removeAttribute('aria-current'); }
    const r = cursor && rows.get(cursor.id);
    if (!r) { listEl.removeAttribute('aria-activedescendant'); return; }
    r.classList.add('is-cur');
    r.setAttribute('aria-selected', 'true');
    r._vs.children[cursor.v]?.setAttribute('aria-current', 'true');
    listEl.setAttribute('aria-activedescendant', r.id);
  }

  // ---------- Marken ----------
  const markOf = (id, v) => marks[coll?.id]?.[id]?.[v] || null;
  function paintMarks(row) {
    const e = row._e;
    const rec = marks[coll?.id]?.[e.id] || {};
    const notes = [];
    [...row._vs.children].forEach((b, v) => {
      const m = rec[v]?.m || '';
      b.classList.toggle('is-good', m === 'gut');
      b.classList.toggle('is-rework', m === 'nacharbeiten');
      const lab = vLabel(e, v);
      b.title = `${lab}${m ? ` – ${m}` : ''}${rec[v]?.note ? ` – „${rec[v].note}“` : ''}`;
      if (rec[v]?.note) notes.push(`${e.variants > 1 ? `${v + 1}: ` : ''}${rec[v].note}`);
    });
    row._nt.innerHTML = notes.length ? icon('note') : '';
    row._nt.title = notes.join('\n');
  }
  /** Marke setzen: m = 'gut' | 'nacharbeiten' | '' (gleiche Marke noch einmal = entfernen); note: Text oder undefined (bleibt). */
  function setMark(id, v, m, note) {
    const e = byId.get(id);
    if (!e || !coll) return null;
    const c = (marks[coll.id] ||= {});
    const rec = (c[id] ||= {});
    const old = rec[v] || {};
    let mm = m === undefined ? old.m || '' : m;
    if (m && note === undefined && old.m === m) mm = '';        // noch einmal: entfernen
    const nn = note === undefined ? old.note || '' : String(note).trim();
    if (!mm && !nn) delete rec[v];
    else rec[v] = { m: mm, note: nn, at: Date.now(), label: e.label, group: e.group, vlabel: e.variantLabel ? e.variantLabel(v) : '', variants: e.variants };
    if (!Object.keys(rec).length) delete c[id];
    if (!Object.keys(c).length) delete marks[coll.id];
    saveMarks();
    const r = rows.get(id);
    if (r) paintMarks(r);
    paintCounts();
    return rec[v] || null;
  }
  function markCurrent(m) {
    const t = target();
    if (!t) { status('Erst einen Klang wählen (↑ ↓ oder ein Klick).'); return; }
    const e = byId.get(t.id);
    const rec = setMark(t.id, t.v, m);
    status(rec?.m ? `${e.label}${e.variants > 1 ? ` · ${vLabel(e, t.v)}` : ''}: ${rec.m}` : `${e.label}: Marke entfernt`, 'on');
  }
  /** Ziel von G, N, K: was „Alle abspielen“ gerade spielt, sonst die Auswahl. */
  const target = () => (all ? { id: all.queue[all.i][0], v: all.queue[all.i][1] } : cursor);
  async function editNote(t = target()) {
    if (!t) { status('Erst einen Klang wählen.'); return; }
    const e = byId.get(t.id);
    if (!e) return;
    const wasAll = all && !all.paused;
    if (wasAll) pauseAll();
    const old = markOf(t.id, t.v);
    const text = await app.prompt({ title: `Notiz zu „${e.label}“${e.variants > 1 ? ` · ${vLabel(e, t.v)}` : ''}`, text: 'Was soll anders klingen? Die Notiz steht im Bericht.', value: old?.note || '', placeholder: 'z. B. „zu dumpf, Knall fehlt“', ok: 'Merken' });
    if (destroyed) return;
    if (text !== null) setMark(t.id, t.v, old?.m || (text ? 'nacharbeiten' : ''), text);
    if (wasAll && all) resumeAll();
  }
  function clearMarks() {
    if (!coll || !marks[coll.id]) return;
    app.confirm({ title: `Marken in „${coll.name}“ löschen?`, text: 'Alle Urteile und Notizen dieser Sammlung gehen verloren.', ok: 'Löschen', danger: true }).then((ok) => {
      if (!ok || destroyed) return;
      delete marks[coll.id];
      saveMarks();
      for (const r of rows.values()) paintMarks(r);
      applyFilter();
    });
  }

  // ---------- Bericht ----------
  /** Markdown-Bericht der genannten Sammlungen (nur Bewertetes, „nacharbeiten“ zuerst). */
  function buildReport(ids) {
    const out = [];
    const today = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    let total = 0;
    for (const id of ids) {
      const c = collectionById(id);
      const recs = [];
      for (const [eid, vs] of Object.entries(marks[id] || {})) {
        for (const [v, r] of Object.entries(vs)) if (r?.m || r?.note) recs.push({ eid, v: +v, ...r });
      }
      if (!recs.length) continue;
      const loaded = loadedCollection(id, app);
      const pos = new Map((loaded?.items || []).map((e, i) => [e.id, i]));
      const rank = (r) => (r.m === 'nacharbeiten' ? 0 : r.m === 'gut' ? 2 : 1);
      recs.sort((a, b) => rank(a) - rank(b) || (pos.get(a.eid) ?? 1e9) - (pos.get(b.eid) ?? 1e9) || a.eid.localeCompare(b.eid) || a.v - b.v);
      const nRe = recs.filter((r) => r.m === 'nacharbeiten').length, nOk = recs.filter((r) => r.m === 'gut').length;
      total += recs.length;
      const src = SOURCE_OF[id] || (c?.kind === 'project' ? `Klänge in fableOS unter \`~/Dokumente/Klangschmiede/${c.name}/\` (Dateien \`<Name>.klang.json\`).` : `Tabelle \`sounds\` in \`assets/js/os/store/apps/${c?.appId || id}.js\` (Kennung in Klammern).`);
      out.push(`## Hörprobe ${c?.name || id} (${today})`, '',
        `${recs.length} bewertet: ${nRe} nacharbeiten, ${nOk} gut${recs.length - nRe - nOk ? `, ${recs.length - nRe - nOk} nur mit Notiz` : ''}. ${src}`, '',
        '| Gruppe | Name | Variante | Urteil | Notiz | Datum |', '| --- | --- | --- | --- | --- | --- |',
        ...recs.map((r) => {
          const name = c?.kind === 'shooter' ? `\`${r.eid}\`` : c?.kind === 'project' ? cell(r.label || r.eid) : `${cell(r.label || r.eid)} (\`${r.eid}\`)`;
          const vv = `${r.v + 1}${r.vlabel ? ` (${cell(r.vlabel)})` : ''}`;
          const verdict = r.m === 'nacharbeiten' ? '**nacharbeiten**' : r.m || '–';
          return `| ${cell(r.group || c?.name || '')} | ${name} | ${vv} | ${verdict} | ${cell(r.note) || '–'} | ${when(r.at)} |`;
        }), '');
    }
    if (!total) return '';
    return `${out.join('\n').trim()}\n`;
  }
  async function copyReport(ids) {
    const list = ids.filter(Boolean);
    const text = buildReport(list);
    lastReport = text;
    if (!text) { status(list.length === 1 ? `In „${coll?.name}“ ist noch nichts bewertet – G (gut) oder N (nacharbeiten) setzt eine Marke.` : 'Noch nichts bewertet.', 'warn'); return ''; }
    const n = (text.match(/^\| (?!Gruppe|---)/gm) || []).length;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { ok = false; }
    if (!ok) {
      try {
        const ta = h('textarea', { value: text, style: { position: 'fixed', left: '-9999px', top: '0' } });
        document.body.append(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch { ok = false; }
    }
    if (ok) { app.toast(`Bericht kopiert – ${n} ${n === 1 ? 'Eintrag' : 'Einträge'}`); status(`Bericht in der Zwischenablage: ${n} ${n === 1 ? 'Eintrag' : 'Einträge'} (Markdown).`, 'on'); }
    else {
      const ta = h('textarea.kit-field', { readOnly: true, rows: 12, style: { width: '100%', font: '11.5px var(--mono)' } }, text);
      requestAnimationFrame(() => { ta.focus(); ta.select(); });
      app.sheet({ title: 'Bericht', text: 'Die Zwischenablage ist gesperrt – bitte selbst kopieren (⌘C).', body: ta, wide: true });
    }
    return text;
  }

  // ---------- Pegel ----------
  function setLevel(v) {
    lp.level = v === 'game' ? 'game' : 'equal';
    saveLp();
    const s = levelBox.firstChild;
    if (s && s.value !== lp.level) s.value = lp.level;
    // was gerade spielt, gleich im neuen Pegel
    if (playing && app.P.playing() && !all) play(playing.id, playing.v);
  }
  /** Pegel der Wiedergabe: gleich laut (Spitze 0,9) oder wie im Spiel (10^((gain + Bus)/20)·lvl) bzw. wie im Programm (roh). */
  function gainOf(e, buf) {
    const p = peakOf(buf);
    if (lp.level === 'game' && (coll?.kind === 'shooter' || coll?.kind === 'app')) {
      // wie im Spiel bzw. Programm – aber nie über 0,98 (die Apps spielen roh bis Spitze 1,19, das Spiel hat einen Begrenzer)
      const f = e.kind === 'shooter' ? 10 ** (((e.meta.gain || 0) + (e.meta.busDb || 0)) / 20) * (buf.lvl ?? 1) : 1;
      return p > 1e-6 ? Math.min(f, 0.98 / p) : f;
    }
    return p > 1e-6 ? EQUAL_PEAK / p : 1;
  }
  /** Hallanteil wie im Spiel: send + sendD·d/reach (d = Entfernung der Transportleiste). */
  function sendOf(e) {
    if (e.kind !== 'shooter') return null;
    const m = e.meta;
    return (m.send || 0) + (m.reach > 0 ? ((m.sendD || 0) * (app.prefs.dist || 0)) / m.reach : 0);
  }

  // ---------- Raum: für Sperrzone die Raumantworten des Spiels ----------
  const irCache = new Map();
  let roomOwned = false;
  function applyRoom() {
    const zone = app.prefs.room;
    const want = shown && coll?.kind === 'shooter' && data?.klang && zone && ROOMS[zone];
    if (!want) { restoreRoom(); return; }
    try {
      const sr = app.P.ctx().sampleRate;
      const key = `sz:${zone}@${sr}`;
      if (!irCache.has(key)) irCache.set(key, data.klang.room(zone, sr));
      const r = irCache.get(key);
      if (!r?.ir) { restoreRoom(); return; }
      app.P.setRoom({ ir: r.ir, ret: r.ret ?? ROOMS[zone].ret ?? 0, send: 0.35 });
      roomOwned = true;
    } catch (err) { console.warn('[sfx] Raum des Spiels', err); restoreRoom(); }
  }
  /** Zurück zum Vorschau-Raum des Gerüsts (gleiche Rechnung wie applyRoom in sfx.js). */
  function restoreRoom() {
    if (!roomOwned) return;
    roomOwned = false;
    const zone = app.prefs.room;
    if (!zone || !ROOMS[zone]) { app.P.setRoom(null); return; }
    const sr = app.P.ctx().sampleRate;
    const key = `fx:${zone}@${sr}`;
    if (!irCache.has(key)) irCache.set(key, forge(sr).room(ROOMS[zone]));
    app.P.setRoom({ ir: irCache.get(key), ret: ROOMS[zone].ret || 0, send: 0.35 });
  }
  offs.push(app.on('pref', (key) => {
    if (key === 'room') { roomOwned = false; applyRoom(); }      // das Gerüst hat gerade seinen Raum gesetzt
    if (key === 'loop' || key === 'dist') paintAll();
  }));

  // ---------- Abspielen ----------
  function setPending(row) {
    if (pendingRow && pendingRow !== row) pendingRow.classList.remove('is-wait');
    pendingRow = row;
    if (row) row.classList.add('is-wait');
  }
  const playName = (e, v, which) => `${coll?.name}: ${e.label}${e.variants > 1 || e.variantLabel ? ` · ${vLabel(e, v)}` : ''}${which === 'original' ? ' (Original)' : e.meta?.replaced ? ' (Ersatz)' : ''}`;
  /** Spielt Variante v eines Eintrags. via: 'user' | 'all'; which: 'get' | 'original'. → Stimme oder null. */
  async function play(id, v = 0, { via = 'user', which = 'get' } = {}) {
    const e = byId.get(id);
    if (!e || destroyed) return null;
    v = clamp(v | 0, 0, e.variants - 1);
    if (via === 'user' && all) {                     // Klick während „Alle abspielen“: dort weitermachen
      const i = all.queue.findIndex(([qi, qv]) => qi === id && qv === v);
      if (i >= 0) { jumpAll(i); return null; }
      stopAll(true);
    }
    setCursor(id, v, { scroll: via === 'all' });
    const row = rows.get(id);
    const tok = ++playSeq;
    let src;
    try { src = which === 'original' && e.original ? e.original(v) : e.get(v); } catch (err) { src = Promise.reject(err); }
    const slow = setTimeout(() => {
      if (tok !== playSeq) return;
      setPending(row);
      status(e.loop || e.meta?.later ? `„${e.label}“ wird berechnet – Schleifen und Musik rechnet das Spiel im Hintergrund, das dauert einige Sekunden …` : `„${e.label}“ wird berechnet …`, 'on');
    }, 120);
    let buf;
    try { buf = await src; } catch (err) {
      clearTimeout(slow);
      if (tok === playSeq) {
        setPending(null);
        row?.classList.add('is-bad');
        status(`„${e.label}“ lässt sich nicht abspielen: ${err?.message || err}`, 'warn');
      }
      return null;
    }
    clearTimeout(slow);
    if (tok !== playSeq || destroyed) return null;
    setPending(null);
    if (row) { row._tv = v; drawThumb(row, buf); }      // die kleine Wellenform zeigt die zuletzt gespielte Variante
    if (!(peakOf(buf) > 1e-5)) {
      row?.classList.add('is-bad');
      status(`„${e.label}“${e.variants > 1 ? ` · ${vLabel(e, v)}` : ''} ist still – da ist nichts zu hören.`, 'warn');
      return null;
    }
    const loop = !!e.loop || (via === 'user' && !!app.prefs.loop);
    const voice = await app.audition(buf, {
      name: playName(e, v, which), loop, gain: gainOf(e, buf),
      reach: e.kind === 'shooter' ? (e.meta.reach > 0 ? e.meta.reach : NO_REACH) : e.reach || null,
      send: sendOf(e),
    });
    if (!voice || tok !== playSeq || destroyed) return null;
    playing = { id, v, voice, len: lenOf(buf), loop };
    paintPlaying(true);
    status(`Spielt: ${playName(e, v, which)}${loop ? ' – Schleife, Leertaste hält an' : ''}`, 'on');
    voice.ended.then(() => {
      if (playing?.voice !== voice || destroyed) return;
      paintPlaying(false);
      playing = null;
      if (statusEl.textContent.startsWith('Spielt:')) status('');
    });
    checkAudible();
    return voice;
  }
  function paintPlaying(on) {
    for (const r of listEl.querySelectorAll('.sfxl-row.is-play')) { r.classList.remove('is-play', 'is-loop'); r.querySelector('.sfxl-pl').innerHTML = iconSvg('play'); for (const b of r._vs.children) b.classList.remove('is-on'); }
    if (!on || !playing) return;
    const r = rows.get(playing.id);
    if (!r) return;
    r.style.setProperty('--d', `${Math.max(0.05, playing.len)}s`);
    void r.offsetWidth;                                  // Abspielmarke von vorn
    r.classList.add('is-play');
    r.classList.toggle('is-loop', !!playing.loop);
    r.querySelector('.sfxl-pl').innerHTML = iconSvg('stop');
    r._vs.children[playing.v]?.classList.add('is-on');
  }
  let audibleTimer = 0;
  function checkAudible() {
    clearTimeout(audibleTimer);
    audibleTimer = setTimeout(() => {
      if (destroyed || !playing) return;
      let st = 'running';
      try { st = app.P.ctx().state; } catch { st = 'running'; }
      if (st !== 'running') status('Der Ton ist gesperrt – einmal in das Fenster klicken oder eine Taste drücken, dann noch einmal anhören.', 'warn');
      else if (getVolume() <= 0) status('Die Lautstärke von fableOS steht auf 0 – in der Menüleiste lauter stellen.', 'warn');
      else if (!(app.prefs.vol > 0)) status('Die Lautstärke der Klangschmiede steht auf 0 – Regler in der Transportleiste.', 'warn');
    }, 300);
  }
  function stopSound() { app.P.stop(); }

  // ---------- Alle abspielen ----------
  function toggleAll() {
    if (!all) startAll();
    else if (all.paused) resumeAll();
    else pauseAll();
  }
  function startAll() {
    const queue = visible.filter((e) => !e.error).flatMap((e) => vRange(e.variants).map((v) => [e.id, v]));
    if (!queue.length) { status('Nichts zum Abspielen – Suche oder Filter lassen keinen Eintrag übrig.', 'warn'); return; }
    let i = 0;
    if (cursor) { const k = queue.findIndex(([id, v]) => id === cursor.id && v === cursor.v); if (k > 0) i = k; }
    all = { queue, i, paused: false, step: 0, timer: 0, heard: 0 };
    listEl.focus({ preventScroll: true });
    runAll();
  }
  async function runAll() {
    const A = all;
    if (!A || A.paused) return;
    clearTimeout(A.timer);
    const step = ++A.step;
    const [id, v] = A.queue[A.i];
    paintAll();
    const live = () => all === A && A.step === step && !A.paused && !destroyed;
    const voice = await play(id, v, { via: 'all' });
    if (!live()) return;
    if (!voice) { A.timer = setTimeout(() => { if (live()) advance(1); }, PAUSE_MS + 250); return; }
    A.heard++;
    if (byId.get(id)?.loop) A.timer = setTimeout(() => { if (live()) voice.stop(0.25); }, LOOP_S * 1000);
    await voice.ended;
    if (!live()) return;
    A.timer = setTimeout(() => { if (live()) advance(1); }, PAUSE_MS);
  }
  function advance(d) {
    const A = all;
    if (!A) return;
    const j = A.i + d;
    if (j >= A.queue.length) { finishAll(); return; }
    A.i = Math.max(0, j);
    A.paused = false;
    runAll();
  }
  function jumpAll(i) {
    if (!all) return;
    all.i = clamp(i, 0, all.queue.length - 1);
    all.paused = false;
    runAll();
  }
  /** Zum Anfang des vorigen/nächsten Eintrags in der Warteschlange. */
  function jumpEntry(d) {
    const A = all;
    if (!A) return;
    const q = A.queue, id = q[A.i][0];
    let j = A.i;
    if (d > 0) { while (j < q.length && q[j][0] === id) j++; if (j >= q.length) { finishAll(); return; } }
    else {
      while (j > 0 && q[j - 1][0] === id) j--;
      if (j === A.i && j > 0) { j--; const pid = q[j][0]; while (j > 0 && q[j - 1][0] === pid) j--; }
    }
    jumpAll(j);
  }
  function pauseAll() {
    if (!all) return;
    all.paused = true;
    all.step++;
    clearTimeout(all.timer);
    app.P.stop();
    paintAll();
    status('„Alle abspielen“ angehalten – Leertaste spielt weiter, Esc beendet.', 'on');
  }
  function resumeAll() { if (all) { all.paused = false; runAll(); } }
  function stopAll(keepSound = false) {
    if (!all) return;
    clearTimeout(all.timer);
    all = null;
    if (!keepSound) app.P.stop();
    paintAll();
  }
  function finishAll() {
    const n = all?.heard || 0;
    if (all) clearTimeout(all.timer);
    all = null;
    paintAll();
    status(`„Alle abspielen“ fertig: ${n} ${n === 1 ? 'Variante' : 'Varianten'} gehört.`, 'on');
  }

  // ---------- Springen ----------
  const flat = () => visible.flatMap((e) => vRange(e.variants).map((v) => [e.id, v]));
  function step(d) {
    if (all) { advance(d); return; }
    const f = flat();
    if (!f.length) return;
    let i = cursor ? f.findIndex(([id, v]) => id === cursor.id && v === cursor.v) : -1;
    i = i < 0 ? (d > 0 ? 0 : f.length - 1) : clamp(i + d, 0, f.length - 1);
    const [id, v] = f[i];
    setCursor(id, v, { scroll: true });
    play(id, v);
  }
  function stepEntry(d) {
    if (all) { jumpEntry(d); return; }
    if (!visible.length) return;
    let i = cursor ? visible.findIndex((e) => e.id === cursor.id) : -1;
    i = i < 0 ? (d > 0 ? 0 : visible.length - 1) : clamp(i + d, 0, visible.length - 1);
    setCursor(visible[i].id, 0, { scroll: true });
  }
  function edge(last) {
    if (!visible.length) return;
    const e = visible[last ? visible.length - 1 : 0];
    setCursor(e.id, 0, { scroll: true });
  }

  // ---------- Aktionen je Eintrag ----------
  const canOpen = (e) => e.kind === 'file' ? !e.error : !!e.patch?.(0);
  async function openInForge(e, v = cursorV(e)) {
    stopAll();
    if (e.kind === 'file') { if (await app.openFile(e.path)) app.S.setVariant(v); return; }
    const p = e.patch?.(v);
    if (!p) {
      status(e.kind === 'shooter' ? `Für „${e.label}“ gibt es noch keinen Nachbau (Zwilling) – anhören, als Referenz setzen und ausgeben geht.` : `„${e.label}“ ist ein WebAudio-Aufbau und kein Patch – als Referenz setzen geht.`, 'warn');
      return;
    }
    const origin = e.kind === 'shooter' ? { kind: 'shooter', id: e.id } : e.kind === 'preset' ? { kind: 'preset', id: e.id } : { kind: 'tones', id: `${coll.id}.${e.id}${e.variantLabel ? `#${v}` : ''}` };
    const ok = await app.openPatch(p, { origin });
    if (!ok || destroyed) return;
    if (e.kind !== 'tones') app.S.setVariant(Math.min(v, (app.S.patch?.n || 1) - 1));
    app.view('editor');
  }
  async function asRef(e, v = cursorV(e)) {
    try {
      const buf = await e.get(v);
      app.S.setRef({ name: playName(e, v), ch: buf.ch.map((c) => new Float32Array(c)), sr: buf.sr });
      app.toast(`Referenz: ${e.label}${e.variants > 1 ? ` · ${vLabel(e, v)}` : ''}`);
      status(`Als Referenz gesetzt: ${playName(e, v)} – in der Schmiede spielt R sie ab.`, 'on');
    } catch (err) { status(`„${e.label}“ lässt sich nicht als Referenz setzen: ${err?.message || err}`, 'warn'); }
  }
  function exportItems(items) {
    stopAll();
    try { openExport(app, { items }); } catch (err) { status(`Ausgeben geht nicht: ${err?.message || err}`, 'warn'); }
  }
  async function revert(e) {
    const ok = await app.confirm({ title: `„${e.id}“ zurücknehmen?`, text: 'Das Spiel spielt wieder das ursprüngliche Rezept; der Ersatz aus der Klangschmiede wird entfernt.', ok: 'Zurücknehmen' });
    if (!ok || destroyed) return;
    try { await einsatz.remove(e.id); } catch (err) { console.warn('[sfx] einsatz.remove', err); }
    // falls export.js das geladene Spiel (noch) nicht selbst zurücksetzt
    try { if (data?.klang?.replaced?.().includes(e.id)) data.klang.replace(e.id, null); } catch (err) { console.warn('[sfx] klang.replace', err); }
    await open(coll.id, { reload: true });
    status(`„${e.id}“ spielt wieder das Original.`, 'on');
  }
  function rowMenu(e, pos) {
    const v = cursorV(e);
    const rec = markOf(e.id, v);
    const file = e.kind === 'file';
    app.menu([
      { heading: `${e.label}${e.variants > 1 ? ` · ${vLabel(e, v)}` : ''}` },
      { label: 'Anhören', icon: 'play', hint: 'Leertaste', run: () => play(e.id, v) },
      { label: e.kind === 'shooter' ? 'Als Vorlage öffnen' : 'In der Schmiede öffnen', icon: 'brush', hint: 'E', disabled: !canOpen(e), run: () => openInForge(e, v) },
      { label: 'Als Referenz', icon: 'wave', hint: 'R', disabled: !!e.error, run: () => asRef(e, v) },
      { label: 'Ausgeben …', icon: 'download', hint: MAC ? '⌘E' : 'Strg+E', disabled: !!e.error, run: () => exportItems([e]) },
      '-',
      { label: 'Gut', checked: rec?.m === 'gut', hint: 'G', run: () => setMark(e.id, v, 'gut') },
      { label: 'Nacharbeiten', checked: rec?.m === 'nacharbeiten', hint: 'N', run: () => setMark(e.id, v, 'nacharbeiten') },
      { label: rec?.note ? 'Notiz ändern …' : 'Notiz …', icon: 'note', hint: 'K', run: () => editNote({ id: e.id, v }) },
      rec ? { label: 'Marke und Notiz entfernen', icon: 'eraser', run: () => setMark(e.id, v, '', '') } : null,
      ...(e.kind === 'shooter' && e.meta.replaced ? ['-',
        { label: 'Original anhören', icon: 'play', run: () => play(e.id, v, { which: 'original' }) },
        { label: 'Ersatz anhören', icon: 'play', run: () => play(e.id, v) },
        { label: 'Zurücknehmen', icon: 'undo', run: () => revert(e) }] : []),
      ...(file ? ['-',
        { label: 'Umbenennen …', run: () => renameFile(e) },
        { label: 'Duplizieren', icon: 'copy', run: () => duplicateFile(e) },
        { label: 'In den Papierkorb', icon: 'trash', danger: true, run: () => deleteFile(e) }] : []),
    ], pos);
  }
  function headMenu(anchor) {
    const proj = coll?.kind === 'project';
    app.menu([
      { label: 'Bericht kopieren', icon: 'copy', hint: `„${coll?.name || ''}“`, disabled: !marks[coll?.id], run: () => copyReport([coll?.id]) },
      { label: 'Bericht aller Sammlungen kopieren', icon: 'copy', disabled: !Object.keys(marks).length, run: () => copyReport(Object.keys(marks)) },
      { label: 'Marken dieser Sammlung löschen …', icon: 'eraser', disabled: !marks[coll?.id], run: () => clearMarks() },
      '-',
      { label: 'Alle sichtbaren ausgeben …', icon: 'download', disabled: !visible.length, run: () => exportItems(visible.filter((e) => !e.error)) },
      { label: 'Neu laden', icon: 'reload', run: () => open(coll.id, { reload: true }) },
      '-',
      proj ? { label: 'Aktuellen Klang hier sichern', icon: 'plus', run: () => saveHere() } : null,
      proj && vfs.isDir(coll.path) ? { label: 'Projekt umbenennen …', run: () => renameProject(coll) } : null,
      proj && vfs.isDir(coll.path) ? { label: 'Projekt in den Papierkorb', icon: 'trash', danger: true, run: () => deleteProject(coll) } : null,
      { label: 'Neues Projekt …', icon: 'folder', run: () => newProject() },
    ], { anchor, align: 'right' });
  }
  function projectMenu(c, pos) {
    const exists = vfs.isDir(c.path);
    app.menu([
      { heading: c.name },
      { label: 'Öffnen', run: () => open(c.id) },
      exists ? { label: 'Umbenennen …', run: () => renameProject(c) } : null,
      exists ? { label: 'In den Papierkorb', icon: 'trash', danger: true, run: () => deleteProject(c) } : null,
    ], pos);
  }

  // ---------- Eigene Projekte ----------
  const fail = (err) => app.sheet({ title: 'Das hat nicht geklappt', text: String(err?.message || err) });
  function mkdirs(dir) {
    let p = '';
    for (const part of dir.split('/').filter(Boolean)) { p += `/${part}`; if (!vfs.exists(p)) vfs.mkdir(p); }
  }
  async function newProject() {
    const name = await app.prompt({ title: 'Neues Projekt', text: 'Ein Ordner unter Dokumente › Klangschmiede für zusammengehörige Klänge.', placeholder: 'Name des Projekts', ok: 'Anlegen' });
    if (!name || destroyed) return null;
    const safe = safeName(name);
    const path = `${PROJECT_ROOT}/${safe}`;
    try {
      mkdirs(PROJECT_ROOT);
      if (vfs.exists(path)) throw new Error(`Ein Projekt „${safe}“ gibt es schon.`);
      vfs.mkdir(path);
    } catch (err) { fail(err); return null; }
    await open(`project:${safe}`);
    return path;
  }
  function saveHere() {
    if (coll?.kind !== 'project') return null;
    try {
      mkdirs(coll.path);
      const name = uniqueKlangName(coll.path, app.S.patch?.name);
      const path = `${coll.path}/${name}`;
      vfs.write(path, `${JSON.stringify(app.S.patch, null, 2)}\n`, 'application/json');
      app.toast(`Gesichert: ${name}`);
      cursor = { id: name, v: 0 };
      return path;
    } catch (err) { fail(err); return null; }
  }
  function moveMarks(cid, from, to, toColl = cid) {
    const c = marks[cid];
    if (!c?.[from]) return;
    (marks[toColl] ||= {})[to] = c[from];
    delete c[from];
    if (!Object.keys(c).length) delete marks[cid];
    saveMarks();
  }
  async function renameFile(e) {
    const name = await app.prompt({ title: 'Umbenennen', value: e.label, ok: 'Umbenennen' });
    if (!name || destroyed || safeName(name) === e.label) return;
    const safe = safeName(name);
    const dir = coll.path;
    const to = `${dir}/${safe}.klang.json`;
    try {
      if (vfs.exists(to)) throw new Error(`„${safe}“ gibt es in diesem Projekt schon.`);
      let txt = vfs.read(e.path);
      try { const d = JSON.parse(txt); d.name = safe; txt = `${JSON.stringify(d, null, 2)}\n`; } catch { /* Datei bleibt, wie sie ist */ }
      vfs.move(e.path, to);
      vfs.write(to, txt, 'application/json');
    } catch (err) { fail(err); return; }
    moveMarks(coll.id, e.id, `${safe}.klang.json`);
    if (app.S.doc.path === e.path && !app.S.doc.dirty) app.S.markSaved(to);
    cursor = { id: `${safe}.klang.json`, v: 0 };
  }
  function duplicateFile(e) {
    try {
      const name = uniqueKlangName(coll.path, `${e.label} Kopie`);
      let txt = vfs.read(e.path);
      try { const d = JSON.parse(txt); d.name = name.replace(/\.klang\.json$/i, ''); txt = `${JSON.stringify(d, null, 2)}\n`; } catch { /* wie sie ist */ }
      vfs.write(`${coll.path}/${name}`, txt, 'application/json');
      cursor = { id: name, v: 0 };
    } catch (err) { fail(err); }
  }
  async function deleteFile(e) {
    const ok = await app.confirm({ title: `„${e.label}“ in den Papierkorb legen?`, text: 'Aus dem Papierkorb lässt sich die Datei in „Dateien“ zurückholen.', ok: 'In den Papierkorb', danger: true });
    if (!ok || destroyed) return;
    try { vfs.trash(e.path); } catch (err) { fail(err); return; }
    if (marks[coll.id]?.[e.id]) { delete marks[coll.id][e.id]; if (!Object.keys(marks[coll.id]).length) delete marks[coll.id]; saveMarks(); }
    app.toast(`„${e.label}“ liegt im Papierkorb`);
  }
  async function renameProject(c) {
    const name = await app.prompt({ title: 'Projekt umbenennen', value: c.name, ok: 'Umbenennen' });
    if (!name || destroyed || safeName(name) === c.name) return;
    const safe = safeName(name);
    try {
      if (vfs.exists(`${PROJECT_ROOT}/${safe}`)) throw new Error(`Ein Projekt „${safe}“ gibt es schon.`);
      vfs.move(c.path, `${PROJECT_ROOT}/${safe}`);
    } catch (err) { fail(err); return; }
    if (marks[c.id]) { marks[`project:${safe}`] = marks[c.id]; delete marks[c.id]; saveMarks(); }
    if (coll?.id === c.id) await open(`project:${safe}`);
  }
  async function deleteProject(c) {
    const ok = await app.confirm({ title: `Projekt „${c.name}“ in den Papierkorb legen?`, text: 'Der Ordner und alle Klänge darin wandern in den Papierkorb.', ok: 'In den Papierkorb', danger: true });
    if (!ok || destroyed) return;
    try { vfs.trash(c.path); } catch (err) { fail(err); return; }
    if (coll?.id === c.id) open(projectList()[0].id);
  }
  // Änderungen im Dateisystem (auch aus „Dateien“): Projekte und Liste neu, ohne Neustart
  const fsChanged = debounce(() => {
    if (destroyed) return;
    paintSide();
    if (coll?.kind !== 'project') return;
    if (!vfs.isDir(coll.path) && projects().length) { open(projectList()[0].id); return; }
    open(coll.id, { reload: true });
  }, 120);
  // Ersatz eingesetzt oder zurückgenommen (Ziel „Sperrzone“ der Schmiede, Ausgabe): Marken „ersetzt“ neu, wenn sichtbar
  const einsatzChanged = debounce(() => { if (!destroyed && shown && coll?.kind === 'shooter' && data) open(coll.id, { reload: true }); }, 150);
  try { const off = einsatz.on?.(() => einsatzChanged()); if (typeof off === 'function') offs.push(off); } catch { /* ältere export.js */ }
  offs.push(bus.on('fs', (p) => {
    const path = String(p || '');
    if (path === '/' || path === PROJECT_ROOT || path.startsWith(`${PROJECT_ROOT}/`) || PROJECT_ROOT.startsWith(`${path}/`)) fsChanged();
  }));

  // ---------- Maus in der Liste ----------
  listEl.addEventListener('mousedown', (ev) => {
    if (ev.button !== 0 || !ev.target.closest('.sfxl-row')) return;
    ev.preventDefault();                               // der Fokus bleibt auf der Liste (Tastatur wie gehabt)
    listEl.focus({ preventScroll: true });
  });
  listEl.addEventListener('click', (ev) => {
    const row = ev.target.closest('.sfxl-row');
    if (!row) return;
    const e = row._e;
    const vb = ev.target.closest('.sfxl-v');
    if (vb) { play(e.id, +vb.dataset.v); return; }
    const more = ev.target.closest('.sfxl-more');
    if (more) { setCursor(e.id, cursorV(e)); rowMenu(e, { anchor: more, align: 'right' }); return; }
    const act = ev.target.closest('[data-act]')?.dataset.act;
    if (act === 'orig') { play(e.id, cursorV(e), { which: 'original' }); return; }
    if (act === 'repl') { play(e.id, cursorV(e)); return; }
    if (act === 'revert') { revert(e); return; }
    if (ev.target.closest('.sfxl-pl') && playing?.id === e.id && app.P.playing()) { stopAll(); stopSound(); return; }
    play(e.id, cursorV(e));
  });
  listEl.addEventListener('contextmenu', (ev) => {
    const row = ev.target.closest('.sfxl-row');
    if (!row) return;
    ev.preventDefault();
    setCursor(row._e.id, cursorV(row._e));
    rowMenu(row._e, { x: ev.clientX, y: ev.clientY });
  });

  // ---------- Befehle und Tasten ----------
  const inLib = () => shown && app.view() === 'library';
  const C = (id, fn, o) => offs.push(app.command(id, fn, o));
  // Leertaste und Abspielknopf der Transportleiste: in der Bibliothek der gewählte Eintrag (bzw. „Alle abspielen“ anhalten).
  // Eigener Befehl 'lib.play' mit when statt 'play' neu anzumelden: 'play' gehört dem Gerüst und der Schmiede (Vergleich) – so bleibt
  // die Reihenfolge des Einhängens egal. Der Knopf ruft app.run('play'); in der Bibliothek fängt ihn ein Klick-Lauscher vorher ab.
  function playKey(force = false) {
    if (all) { if (all.paused) resumeAll(); else pauseAll(); return; }
    if (!force && app.P.playing()) { app.P.stop(); return; }
    const t = cursor || (visible[0] && { id: visible[0].id, v: 0 });
    if (t) play(t.id, t.v); else status('Erst einen Klang wählen.');
  }
  C('lib.play', () => playKey(), { label: 'Abspielen', keys: 'space', when: inLib });
  const onPlayBtn = (ev) => {
    if (!inLib() || !ev.target.closest?.('.sfx-play')) return;
    ev.stopPropagation();
    ev.preventDefault();
    playKey();
  };
  app.root.addEventListener('click', onPlayBtn, true);
  offs.push(() => app.root.removeEventListener('click', onPlayBtn, true));
  const focusOk = () => { const a = document.activeElement; return !a || a === document.body || a === listEl || listEl.contains(a) || a === app.win.el || !a.closest?.('button, a, select, [role="menuitem"], [role="slider"]'); };
  C('lib.enter', () => { const t = cursor; if (t) play(t.id, t.v); else if (visible[0]) play(visible[0].id, 0); }, { keys: 'enter', when: () => inLib() && focusOk() });
  C('lib.prev', () => step(-1), { keys: 'left', when: inLib });
  C('lib.next', () => step(1), { keys: 'right', when: inLib });
  C('lib.up', () => stepEntry(-1), { keys: 'up, shift+left', when: inLib });
  C('lib.down', () => stepEntry(1), { keys: 'down, shift+right', when: inLib });
  C('lib.home', () => edge(false), { keys: 'home', when: () => inLib() && !all });
  C('lib.end', () => edge(true), { keys: 'end', when: () => inLib() && !all });
  for (let v = 1; v <= 8; v++) C(`lib.variant.${v}`, () => { const e = cur() || visible[0]; if (e && v <= e.variants) play(e.id, v - 1); }, { keys: String(v), when: inLib });
  C('lib.escape', () => { if (all) stopAll(); else stopSound(); status(''); }, { keys: 'escape', when: () => inLib() && (!!all || app.P.playing()) });
  C('lib.loop', () => {
    app.setPref('loop', !app.prefs.loop);
    if (playing && app.P.playing() && !all) { if (app.prefs.loop) play(playing.id, playing.v); else stopSound(); }
  }, { keys: 'l', when: inLib });
  C('lib.find', () => { search.focus(); search.select(); }, { keys: '/, mod+f', when: inLib });
  C('lib.menu', () => { const e = cur(); if (e) rowMenu(e, { anchor: rows.get(e.id)?.querySelector('.sfxl-more'), align: 'right' }); }, { keys: 'shift+f10, contextmenu', when: inLib });
  const inLibSel = () => inLib() && !!(target() && byId.get(target().id));
  const M = 'Bibliothek';
  C('lib.all', () => { if (!inLib()) app.view('library'); toggleAll(); }, { label: () => (all ? (all.paused ? 'Alle abspielen: weiter' : 'Alle abspielen: anhalten') : 'Alle abspielen'), keys: 'a', when: inLib, menu: M });
  C('lib.good', () => markCurrent('gut'), { label: 'Gut', keys: 'g', when: inLib, menu: M, enabled: inLibSel });
  C('lib.rework', () => markCurrent('nacharbeiten'), { label: 'Nacharbeiten', keys: 'n', when: inLib, menu: M, enabled: inLibSel });
  C('lib.note', () => editNote(), { label: 'Notiz …', keys: 'k', when: inLib, menu: M, enabled: inLibSel });
  C('lib.open', () => { const e = cur(); if (e) openInForge(e); }, { label: 'In der Schmiede öffnen', keys: 'e', when: inLib, menu: M, enabled: () => inLib() && !!cur() && canOpen(cur()) });
  C('lib.ref', () => { const e = cur(); if (e) asRef(e); }, { label: 'Als Referenz', keys: 'r', when: inLib, menu: M, enabled: () => inLib() && !!cur() && !cur().error });
  C('lib.export', () => { const e = cur(); if (e) exportItems([e]); else exportItems(visible.filter((x) => !x.error)); }, { label: 'Ausgeben …', keys: 'mod+e', when: inLib });
  C('lib.report', () => copyReport([coll?.id]), { label: 'Bericht kopieren', menu: M, enabled: () => !!coll && !!marks[coll.id] });
  C('lib.level', () => setLevel(lp.level === 'equal' ? 'game' : 'equal'), { label: 'Gleich laut', menu: M, checked: () => lp.level === 'equal', enabled: () => coll?.kind === 'shooter' || coll?.kind === 'app' });
  C('lib.newProject', () => { if (!inLib()) app.view('library'); newProject(); }, { label: 'Neues Projekt …', menu: M });
  const stepColl = (d) => {
    const list = [...COLLECTIONS, ...projectList()];
    const i = list.findIndex((c) => c.id === coll?.id);
    open(list[(i + d + list.length) % list.length].id);
  };
  C('lib.collPrev', () => stepColl(-1), { label: 'Vorige Sammlung', keys: 'alt+up', when: inLib, menu: M });
  C('lib.collNext', () => stepColl(1), { label: 'Nächste Sammlung', keys: 'alt+down', when: inLib, menu: M });

  // ---------- Prüfhaken ----------
  const api = {
    open: (id, o) => open(id, o),
    coll: () => coll, data: () => data,
    visible: () => visible.map((e) => e.id),
    cursor: () => cursor && { ...cursor },
    playing: () => (playing ? { id: playing.id, v: playing.v } : null),
    all: () => (all ? { i: all.i, n: all.queue.length, paused: all.paused, cur: all.queue[all.i], heard: all.heard } : null),
    play: (id, v, o) => play(id, v, o), select: (id, v) => setCursor(id, v, { scroll: true }),
    mark: (id, v, m, note) => setMark(id, v, m, note), marks: () => JSON.parse(JSON.stringify(marks)),
    report: (ids) => buildReport(ids || [coll?.id]), copyReport: (ids) => copyReport(ids || [coll?.id]), lastReport: () => lastReport,
    gainOf: (id, buf) => gainOf(byId.get(id), buf), setLevel, level: () => lp.level,
    startAll, stopAll, pauseAll, resumeAll, toggleAll,
    setQuery: (q) => { search.value = q; lp.query = q; applyFilter(); }, setGroup: (g) => { [...chips.children].find((b) => b.dataset.g === g)?.click(); }, setFilter: (f) => { lp.filter = f; filterSeg.value = f; applyFilter(); },
    rows: () => rows.size, drawn: () => [...rows.values()].filter((r) => r._drawn).length,
    status: () => statusEl.textContent, roomOwned: () => roomOwned,
    newProject, saveHere, openInForge: (id, v) => openInForge(byId.get(id), v), asRef: (id, v) => asRef(byId.get(id), v), revert: (id) => revert(byId.get(id)),
    renameFile: (id) => renameFile(byId.get(id)), duplicateFile: (id) => duplicateFile(byId.get(id)), deleteFile: (id) => deleteFile(byId.get(id)),
  };
  el._lib = api;

  let opened = false;
  return {
    show() {
      shown = true;
      el.hidden = false;
      // Tastatur gleich in die Liste (wenn das Fenster sie hat und kein Textfeld sie braucht)
      requestAnimationFrame(() => {
        const a = document.activeElement;
        if (!destroyed && shown && a && app.win.el.contains(a) && !el.contains(a) && !a.closest('input, textarea, select, .kit-sheet-wrap')) listEl.focus({ preventScroll: true });
      });
      if (!opened) { opened = true; open(lp.coll); }
      else if (coll && (coll.kind === 'shooter' || coll.kind === 'project')) open(coll.id, { reload: true });   // ersetzte Rezepte, neue Dateien
      else applyRoom();
    },
    hide() {
      shown = false;
      stopAll();
      el.hidden = true;
      restoreRoom();
    },
    destroy() {
      destroyed = true;
      shown = false;
      if (all) clearTimeout(all.timer);
      all = null;
      clearTimeout(audibleTimer);
      clearTimeout(statusTimer);
      io.disconnect();
      themeObs.disconnect();
      offs.forEach((f) => { try { f(); } catch { /* egal */ } });
      offs.length = 0;
      disposeSources(app);
      el.remove();
    },
    focus() { listEl.focus({ preventScroll: true }); },
  };
}
