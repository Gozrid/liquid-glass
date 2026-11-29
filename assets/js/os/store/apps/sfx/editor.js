// editor.js — Klangschmiede: Ansicht „Schmiede“. Schichten links, Bild (Wellenform, Spektrogramm) und das Feld der gewählten
// Schicht oder der Summe in der Mitte, Messwerte mit Hinweisen und das Feld „Ziel“ rechts (unter 900 px unter der Mitte).
//
// Alle Regler entstehen aus dem Schema von core/patch.js (SOURCES, EFFECTS, LAYER, TOP); Tabellen über envEditor, modesEditor,
// tapsEditor aus views.js. Jede Änderung geht über S.update: beim Ziehen live, am Ende ein Eintrag im Verlauf (key je Regler).
// Gerechnet und gespielt wird im Gerüst (sfx.js); die Schmiede zeichnet nur, was als Ergebnis zurückkommt.
//
// Die Liste der Regler wird nur neu gebaut, wenn sich die Struktur ändert (andere Schicht, andere Quelle, andere Kette). Sonst
// werden die vorhandenen Regler auf die Werte des Patches gesetzt – beim Ziehen springt und stockt so nichts.
//
// Befehle, die die Schmiede anmeldet: dice (W), mutate.light/medium/strong (M = mittel), compare (V), compare.store (⇧V),
// compare.clear, ref.play (R), ref.file, ref.vfs, ref.current, ref.clear, layer.add (A), layer.duplicate (⌘D),
// layer.delete (Entf/Rücktaste), new.preset, new.random. Abspielen (Leertaste, Knopf, Menü, L, Auto) fragt das Gerüst über
// play(force, why) und loop(on) dieser Ansicht: im Vergleich spielt der gemerkte Stand.
//
// Vergleich: „Stand merken“ legt den aktuellen Patch beiseite (gerechnet mit R.renderAll, je Variante). V schaltet zwischen
// gemerktem und aktuellem Stand; der Patch und der Verlauf bleiben dabei unberührt. Ein Wechsel der Variante bleibt beim
// gezeigten Stand; eine Änderung am Klang oder ein Wechsel der Ansicht kehrt zum aktuellen Stand zurück.
//
// mountEditor(host, app) → { show(), hide(), destroy(), focus(), play(force), loop(on) }

import { h } from '../../../../core/util.js';
import { icon } from '../../../../core/icons.js';
import { initSwitch } from '../../../../core/controls.js';
import { SOURCES, EFFECTS, LAYER, TOP, CATEGORIES, LIMITS, blankLayer, blankFx, getAt, setAt, mutate, patchLength } from '../../../../core/patch.js';
import { vfs, HOME, basename } from '../../../vfs.js';
import { style, importFiles, openDialog } from '../../../kit.js';
import { param, dbParam, iconBtn, iconSvg, fmt, layerColor, themeColors, toDb } from './ui.js';
import { waveView, spectroView, thumb, envEditor, modesEditor, tapsEditor, onTheme } from './views.js';
import { measure, compare } from './dsp.js';
import { PRESETS, GENERATORS, generatorById } from './presets.js';
import { mountTarget } from './export.js';

const MUTATE = { light: [0.05, 'Leicht – 5 %'], medium: [0.15, 'Mittel – 15 %'], strong: [0.35, 'Stark – 35 %'] };
const GROUPS = ['Filter', 'Hüllkurve', 'Verzerrung', 'Zeit', 'Modulation', 'Pegel'];
const AUDIO = /\.(wav|wave|mp3|ogg|oga|opus|m4a|aac|flac|webm|aif|aiff|caf)$/i;
const REF_MAX_S = 30;
const MORE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>';
const num = fmt.num;
const MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || '');
const UNDO = MAC ? '⌘Z' : 'Strg+Z';
const catLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label || id;
const clean = (s) => String(s || '').replace(/\.[a-z0-9]{2,5}$/i, '').trim() || 'Referenz';
/** Zufallsquelle mit Saat (mulberry32), für Würfeln und Mutieren. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const freshSeed = () => (Math.random() * 4294967296) >>> 0;
const dbfs = (d) => (d <= -199 ? 'still' : `${fmt.db(d).replace(' dB', '')} dBFS`);

style('sfx-ed', `
.sfx-ed { --ly-w: 188px; --side-w: 236px; display: grid; grid-template-columns: var(--ly-w) minmax(0, 1fr) var(--side-w); flex: 1; min-height: 0; min-width: 0; font-size: 12px; }
.sfx-ed[hidden] { display: none; }
.sfx-ed [hidden] { display: none !important; }
.sfx-ed.is-narrow { --ly-w: 166px; grid-template-columns: var(--ly-w) minmax(0, 1fr); }

/* ---------- Schichten ---------- */
.sfx-ed-layers { display: flex; flex-direction: column; min-height: 0; min-width: 0; border-right: .5px solid var(--line); background: rgba(0, 0, 14, .1); }
[data-theme="light"] .sfx-ed-layers { background: rgba(255, 255, 255, .2); }
.sfx-ed-lh { display: flex; align-items: center; gap: 6px; flex: none; height: 30px; padding: 6px 10px 0 12px; font-size: 10.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--fg-3); }
.sfx-ed-lh .cnt { margin-left: auto; font: 10.5px var(--mono); letter-spacing: 0; font-variant-numeric: tabular-nums; color: var(--fg-4); text-transform: none; }
.sfx-ed-list { position: relative; display: grid; align-content: start; gap: 1px; flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 4px 6px; outline: 0; }
.sfx-ed-empty { padding: 10px 8px; font-size: 11.5px; line-height: 1.45; color: var(--fg-3); }
.sfx-ly { position: relative; display: grid; grid-template-columns: 8px minmax(0, 1fr) auto; align-items: center; gap: 7px; height: 30px; padding: 0 3px 0 9px;
  border-radius: 8px; color: var(--fg-2); cursor: default; user-select: none; -webkit-user-select: none; outline: 0; touch-action: none; }
.sfx-ly:hover { background: var(--raise); }
.sfx-ly.is-sel { background: var(--raise-2); color: var(--fg); }
.sfx-ly:focus-visible { box-shadow: inset 0 0 0 1.5px var(--accent); }
.sfx-ly .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 2px color-mix(in srgb, var(--c) 22%, transparent); }
.sfx-ly .n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 600; }
.sfx-ly .n input { width: 100%; height: 22px; padding: 0 5px; border: 0; outline: 0; border-radius: 5px; background: var(--solid); color: var(--fg); box-shadow: inset 0 0 0 1.5px var(--accent); font: 600 12px var(--font); user-select: text; -webkit-user-select: text; }
.sfx-ly .aux { display: flex; align-items: center; gap: 1px; }
.sfx-ly canvas { display: block; width: 45px; height: 16px; opacity: .9; }
.sfx-ly .tg { display: none; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--fg-4); }
.sfx-ly .tg:hover { background: var(--raise); color: var(--fg-2); }
.sfx-ly .tg .ico { width: 14px; height: 14px; }
.sfx-ly .tg.m[aria-pressed="true"] { color: var(--c-coral); }
.sfx-ly .tg.s[aria-pressed="true"] { background: var(--accent); color: #fff; }
.sfx-ly .tg[aria-pressed="true"], .sfx-ly:is(:hover, .is-sel, :focus-within) .tg { display: grid; }
.sfx-ly:is(:hover, .is-sel, :focus-within) canvas { display: none; }
.sfx-ly.is-off .dot { background: transparent; box-shadow: inset 0 0 0 1.5px var(--c); }
.sfx-ly.is-off .n, .sfx-ly.is-off canvas, .sfx-ly.is-quiet .n, .sfx-ly.is-quiet canvas { opacity: .42; }
.sfx-ly.is-drag { opacity: .5; }
.sfx-ed-drop { position: absolute; left: 8px; right: 8px; height: 2px; margin-top: -1.5px; border-radius: 2px; background: var(--accent); pointer-events: none; }
.sfx-ed-lfoot { display: grid; gap: 2px; flex: none; padding: 4px 6px 8px; border-top: .5px solid var(--line); }
.sfx-ed-addl { display: flex; align-items: center; gap: 7px; height: 28px; padding: 0 8px; border: 0; border-radius: 8px; background: none; color: var(--fg-3); font-size: 12px; font-weight: 600; text-align: left; }
.sfx-ed-addl:hover:not(:disabled) { background: var(--raise); color: var(--fg); }
.sfx-ed-addl:disabled { opacity: .4; }
.sfx-ed-addl .ico { width: 14px; height: 14px; color: var(--accent); }
.sfx-ly.is-master { grid-template-columns: 14px minmax(0, 1fr) auto; }
.sfx-ly.is-master .ico { width: 14px; height: 14px; color: var(--fg-3); }
.sfx-ly.is-master .k { font: 10.5px var(--mono); font-variant-numeric: tabular-nums; color: var(--fg-4); padding-right: 6px; }

/* ---------- Mitte ---------- */
.sfx-ed-main { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.sfx-ed-pic { display: flex; flex-direction: column; gap: 5px; flex: none; height: clamp(150px, 37%, 330px); padding: 6px 10px 8px; }
.sfx-ed-pich { display: flex; align-items: center; gap: 6px; flex: none; height: 24px; min-width: 0; font-size: 11.5px; color: var(--fg-3); }
.sfx-ed-pich .what { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; font-variant-numeric: tabular-nums; }
.sfx-ed-pich .sp { flex: 1 1 0; }
.sfx-ed-pich .tool.sfx-ib[aria-pressed="true"] { background: var(--raise-2); color: var(--accent); }
.sfx-ed-pich .sfx-ed-tl { display: flex; gap: 2px; padding-left: 4px; margin-left: 2px; border-left: .5px solid var(--line); }
.sfx-ed-pich .sfx-ed-tl:empty { display: none; }
.sfx-ed-pill { display: inline-flex; align-items: center; gap: 2px; flex: 0 1 auto; min-width: 0; height: 22px; padding: 0 2px 0 8px; border-radius: 7px; background: var(--raise); color: var(--fg-2); font-size: 11.5px; font-weight: 600; white-space: nowrap; }
.sfx-ed-pill > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.sfx-ed-pill > b { margin-right: 4px; font-weight: 700; color: var(--fg-3); }
.sfx-ed-pill .tool.sfx-ib { width: 20px; height: 20px; }
.sfx-ed-pill .tool.sfx-ib .ico { width: 12px; height: 12px; }
.sfx-ed-pill.is-ref > b::before { content: ""; display: inline-block; width: 10px; height: 2px; margin: 0 5px 3px 0; border-radius: 1px; background: var(--fg-4); }
.sfx-ed-ab { display: inline-flex; flex: none; padding: 2px; border-radius: 7px; background: var(--raise); }
.sfx-ed-ab button { height: 18px; padding: 0 8px; border: 0; border-radius: 5px; background: none; color: var(--fg-3); font-size: 11px; font-weight: 650; }
.sfx-ed-ab button[aria-pressed="true"] { background: var(--accent); color: #fff; }
.sfx-ed-ab .x { padding: 0 4px; }
.sfx-ed-ab .x .ico { width: 11px; height: 11px; }
.sfx-ed-wave { flex: 3 1 0; min-height: 0; }
.sfx-ed-spec { flex: 2 1 0; min-height: 0; }
.sfx-ed-pic .sfxv { min-height: 0; }
.sfx-ed-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 2px 10px 16px; border-top: .5px solid var(--line); scroll-padding: 12px; }

/* ---------- Feld der Schicht / Summe ---------- */
.sfx-ed-ph { display: flex; align-items: center; gap: 8px; min-width: 0; height: 36px; }
.sfx-ed-ph .dot { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--c); }
.sfx-ed-ph b { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13.5px; font-weight: 700; color: var(--fg); }
.sfx-ed-ph .k { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fg-3); }
.sfx-ed-ph .sp { flex: 1 1 0; }
.sfx-ed-ph .tool.sfx-ib .ico { width: 15px; height: 15px; }
.sfx-ed-sec { display: grid; gap: 5px; min-width: 0; }
.sfx-ed-sec + .sfx-ed-sec { margin-top: 12px; }
.sfx-ed-sh { display: flex; align-items: center; gap: 8px; min-height: 24px; min-width: 0; }
.sfx-ed-sh > h3 { flex: none; font-size: 10.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--fg-3); }
.sfx-ed-sh .hint { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--fg-4); }
.sfx-ed-sh .cnt { flex: none; margin-left: auto; font: 10.5px var(--mono); font-variant-numeric: tabular-nums; color: var(--fg-4); }
.sfx-ed-sh select { flex: none; height: 22px; padding: 0 4px; border: 0; outline: 0; border-radius: 6px; background: var(--well); color: var(--fg); box-shadow: inset 0 0 0 .5px var(--line); font-size: 12px; font-weight: 600; cursor: pointer; }
.sfx-ed-sh select:focus-visible { box-shadow: inset 0 0 0 1.5px var(--accent); }
.sfx-ed-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(176px, 1fr)); gap: 4px 8px; min-width: 0; }
.sfx-ed-grid > .full { grid-column: 1 / -1; }
.sfx-ed-grid .is-dim { opacity: .5; }
.sfx-ed-seed { display: flex; gap: 4px; min-width: 0; }
.sfx-ed-seed > .sfx-p { flex: 1 1 auto; }
.sfx-ed-seed .tool.sfx-ib { flex: none; width: 24px; height: 24px; }
.sfx-ed-txt { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; min-width: 0; padding-left: 8px; font-size: 11.5px; font-weight: 600; color: var(--fg-2); }
.sfx-ed-txt input, .sfx-ed-txt textarea, .sfx-ed-txt select { width: 100%; min-width: 0; height: 24px; padding: 0 8px; border: 0; outline: 0; border-radius: 6px; background: var(--well); color: var(--fg); box-shadow: inset 0 0 0 .5px var(--line); font: 500 12px var(--font); }
.sfx-ed-txt textarea { height: 46px; padding: 5px 8px; resize: vertical; line-height: 1.4; }
.sfx-ed-txt :is(input, textarea, select):focus-visible { box-shadow: inset 0 0 0 1.5px var(--accent); }
.sfx-ed-txt.top { align-items: start; }
.sfx-ed-txt.top > span { padding-top: 5px; }
.sfx-ed-table { min-width: 0; }
.sfx-ed-envh { height: 132px; }

/* ---------- Kette ---------- */
.sfx-chain { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; align-items: start; min-width: 0; }
.sfx-card { position: relative; display: grid; gap: 4px; min-width: 0; padding: 3px 6px 6px; border-radius: 10px; background: rgba(255, 255, 255, .035); box-shadow: inset 0 0 0 .5px var(--line); }
[data-theme="light"] .sfx-card { background: rgba(255, 255, 255, .4); }
.sfx-card.is-sel { box-shadow: inset 0 0 0 1.5px var(--accent); }
.sfx-card.is-wide { grid-column: 1 / -1; }
.sfx-card.is-off .sfx-card-b { opacity: .42; }
.sfx-card.is-drag { opacity: .5; }
.sfx-card.drop-before::before, .sfx-card.drop-after::after { content: ""; position: absolute; top: 4px; bottom: 4px; width: 2px; border-radius: 2px; background: var(--accent); }
.sfx-card.drop-before::before { left: -5px; }
.sfx-card.drop-after::after { right: -5px; }
.sfx-card-h { display: flex; align-items: center; gap: 5px; height: 26px; min-width: 0; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
.sfx-card-h .no { flex: none; min-width: 12px; font: 10px var(--mono); font-variant-numeric: tabular-nums; color: var(--fg-4); text-align: right; }
.sfx-card-h b { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 650; color: var(--fg); }
.sfx-card-h .gswitch { --w: 26px; --h: 16px; flex: none; }
.sfx-card-h .gswitch i { top: 2px; left: 2px; height: calc(var(--h) - 4px); width: calc(var(--h) - 2px); }
.sfx-card-h .gswitch[aria-checked="true"] i { transform: translateX(calc(var(--w) - var(--h) - 2px)); }
.sfx-card-h .tool.sfx-ib { flex: none; width: 22px; height: 22px; color: var(--fg-3); }
.sfx-card-h .tool.sfx-ib .ico { width: 13px; height: 13px; }
.sfx-card-b { display: grid; gap: 4px; min-width: 0; }
.sfx-card-b.cols { grid-template-columns: repeat(auto-fill, minmax(176px, 1fr)); column-gap: 8px; }
.sfx-card-b > .full { grid-column: 1 / -1; }
.sfx-card-b .none { padding: 2px 4px 2px; font-size: 11.5px; color: var(--fg-4); }
.sfx-addfx { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px; padding: 0 10px; border: 0; border-radius: 10px; background: none;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fg-4) 55%, transparent); color: var(--fg-3); font-size: 12px; font-weight: 600; }
.sfx-addfx:hover:not(:disabled) { background: var(--raise); color: var(--fg); }
.sfx-addfx:disabled { opacity: .4; }
.sfx-addfx .ico { width: 14px; height: 14px; color: var(--accent); }

/* ---------- Messwerte, Hinweise, Ziel ---------- */
.sfx-ed-side { display: flex; flex-direction: column; gap: 12px; min-width: 0; min-height: 0; overflow-y: auto; padding: 8px 10px 16px; border-left: .5px solid var(--line); }
.sfx-ed.is-narrow .sfx-ed-side { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); align-items: start; gap: 14px; overflow: visible; margin-top: 14px; padding: 10px 0 0; border-left: 0; border-top: .5px solid var(--line); }
.sfx-ed-side h3 { display: flex; align-items: center; min-height: 22px; font-size: 10.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--fg-3); }
.sfx-ed-m { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 3px 10px; margin: 0; font-size: 11.5px; }
.sfx-ed-m dt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fg-3); }
.sfx-ed-m dd { margin: 0; font-family: var(--mono); font-size: 11px; font-variant-numeric: tabular-nums; color: var(--fg); text-align: right; white-space: nowrap; }
.sfx-ed-m dd.ok { color: var(--c-mint); }
.sfx-ed-m dd.warn { color: var(--c-amber); }
.sfx-ed-m dd.bad { color: var(--c-coral); }
[data-theme="light"] .sfx-ed-m dd.ok { color: color-mix(in srgb, var(--c-mint) 60%, #000); }
[data-theme="light"] .sfx-ed-m dd.warn { color: color-mix(in srgb, var(--c-amber) 55%, #000); }
[data-theme="light"] .sfx-ed-m dd.bad { color: color-mix(in srgb, var(--c-coral) 75%, #000); }
.sfx-ed-m dd.mute { color: var(--fg-4); }
.sfx-ed-bands { grid-column: 1 / -1; display: grid; gap: 3px; margin-top: 3px; }
.sfx-ed-bands .bar { display: flex; height: 6px; overflow: hidden; border-radius: 3px; background: var(--well); }
.sfx-ed-bands .bar i { display: block; height: 100%; }
.sfx-ed-bands .bar i:nth-child(1) { background: var(--c-violet); }
.sfx-ed-bands .bar i:nth-child(2) { background: var(--c-coral); }
.sfx-ed-bands .bar i:nth-child(3) { background: var(--c-amber); }
.sfx-ed-bands .lg { display: flex; justify-content: space-between; font: 10.5px var(--mono); font-variant-numeric: tabular-nums; color: var(--fg-3); }
.sfx-ed-hints { display: grid; gap: 4px; }
.sfx-ed-hint { display: grid; grid-template-columns: 14px minmax(0, 1fr); gap: 6px; padding: 6px 8px; border-radius: 8px; font-size: 11.5px; line-height: 1.4; color: var(--fg-2);
  background: color-mix(in srgb, var(--c-amber) 13%, transparent); }
.sfx-ed-hint .ico { width: 14px; height: 14px; margin-top: 1px; color: var(--c-amber); }
.sfx-ed-hint.bad { background: color-mix(in srgb, var(--c-coral) 15%, transparent); }
.sfx-ed-hint.bad .ico { color: var(--c-coral); }
.sfx-ed-hint.info { background: var(--raise); }
.sfx-ed-hint.info .ico { color: var(--fg-3); }
.sfx-ed-target { min-width: 0; }
`);

/** → { show(), hide(), destroy(), focus() } */
export function mountEditor(host, app) {
  const { S, P, R } = app;
  const offs = [];
  const ac = new AbortController();
  const sig = { signal: ac.signal };
  let visible = false;
  let dead = false;
  let dirty = { list: true, panel: true, pic: true, measure: true };
  let TC = themeColors();
  const stats = { rebuilds: 0, listBuilds: 0, measures: 0 };

  const inEditor = () => app.view() === 'editor';
  const Lof = (p, id) => p?.layers.find((l) => l.id === id) || null;
  const selLayer = () => (S.sel.layer === 'master' ? null : Lof(S.patch, S.sel.layer));
  const layerIndex = (id) => S.patch.layers.findIndex((l) => l.id === id);
  const chainOf = (p, where) => (where === 'master' ? p.master : Lof(p, where)?.fx);

  // ======================================================================
  // Gerüst der Ansicht
  // ======================================================================
  const list = h('div.sfx-ed-list', { role: 'listbox', 'aria-label': 'Schichten' });
  const layerCount = h('span.cnt');
  const bAddLayer = h('button.sfx-ed-addl', { type: 'button', 'aria-haspopup': 'menu', title: 'Schicht hinzufügen' }, h('i', { html: icon('plus') }), h('span', 'Schicht'));
  const masterRow = h('div.sfx-ly.is-master', { role: 'button', tabIndex: 0, 'aria-label': 'Summe – Kette und Einstellungen des ganzen Klangs' },
    h('i', { html: iconSvg('sum') }), h('span.n', 'Summe'), h('span.k'));
  const left = h('aside.sfx-ed-layers', { 'aria-label': 'Schichten' },
    h('div.sfx-ed-lh', h('span', 'Schichten'), layerCount), list, h('div.sfx-ed-lfoot', bAddLayer, masterRow));

  const what = h('span.what');
  const abBox = h('div.sfx-ed-ab', { role: 'group', 'aria-label': 'Vergleich' });
  const refPill = h('div.sfx-ed-pill.is-ref');
  const bSpec = iconBtn('spectro', 'Spektrogramm ein- oder ausblenden', () => app.run('spectro'));
  const picTools = h('div.sfx-ed-tl', { role: 'toolbar', 'aria-label': 'Werkzeuge' });
  const picHead = h('div.sfx-ed-pich', what, abBox, refPill, h('span.sp'), bSpec, picTools);
  const waveHost = h('div.sfx-ed-wave');
  const specHost = h('div.sfx-ed-spec');
  const pic = h('div.sfx-ed-pic', picHead, waveHost, specHost);
  const panel = h('div.sfx-ed-panel');
  const scroller = h('div.sfx-ed-scroll', panel);
  const main = h('div.sfx-ed-main', pic, scroller);

  const mList = h('dl.sfx-ed-m');
  const hints = h('div.sfx-ed-hints', { 'aria-live': 'polite' });
  const targetHost = h('div.sfx-ed-target');
  const side = h('aside.sfx-ed-side', { 'aria-label': 'Messwerte und Ziel' },
    h('section', h('h3', 'Messwerte'), mList), hints, targetHost);

  const el = h('div.sfx-ed', { hidden: true }, left, main, side);
  host.append(el);
  el._ed = { stats, cmp: () => ({ stored: !!cmp.patch, showing: cmp.showing, ready: !!cmp.results }) };

  // ======================================================================
  // Bild
  // ======================================================================
  const cursorFn = () => app.P.position()?.t ?? null;
  let spec = null;
  const wave = waveView(waveHost, {
    onSeek: () => app.run('play', true),
    onZoom: (a, b) => spec?.range(a, b),
  });
  spec = spectroView(specHost, { time: false });
  let specTimer = 0;
  let specLast = 0;
  let specData = null;
  /** Spektrogramm gedrosselt: beim Ziehen höchstens alle 160 ms neu rechnen, danach sofort. */
  function setSpec(r, now = false) {
    specData = r;
    if (!app.prefs.spectro) return;
    const t = performance.now();
    if (now || t - specLast > 160) { clearTimeout(specTimer); specTimer = 0; specLast = t; spec.set(r); return; }
    if (!specTimer) specTimer = setTimeout(() => { specTimer = 0; specLast = performance.now(); if (!dead) spec.set(specData); }, 160 - (t - specLast));
  }
  function applySpectro() {
    specHost.hidden = !app.prefs.spectro;
    bSpec.setAttribute('aria-pressed', String(!!app.prefs.spectro));
    if (app.prefs.spectro) spec.set(shown());
  }

  function paintPicture(live = false) {
    if (!visible) { dirty.pic = true; return; }
    dirty.pic = false;
    const r = shown();
    wave.set(r, { ref: S.ref || null, cursor: cursorFn });
    setSpec(r, !live);
    const p = S.patch;
    const n = p?.n || 1;
    const stored = cmp.showing;
    const res = stored ? storedResult() : S.result;
    const parts = [stored ? 'Gemerkter Stand' : (p?.name || 'Unbenannt')];
    if (n > 1) parts.push(`Variante ${Math.min(S.variant, (stored ? cmp.patch.n : n) - 1) + 1}`);
    if (res) parts.push(fmt.s(res.len));
    else parts.push(stored && !cmp.results ? 'wird gerechnet …' : '…');
    what.textContent = parts.join(' · ');
    what.title = what.textContent;
  }

  // ======================================================================
  // Vergleich
  // ======================================================================
  const cmp = { patch: null, results: null, showing: false, wantPlay: false, job: 0 };
  const storedResult = () => (cmp.results ? cmp.results[Math.min(S.variant, cmp.results.length - 1)] || null : null);
  const shown = () => (cmp.showing ? storedResult() : S.result);
  function storeCompare() {
    cmp.patch = S.patch;
    cmp.results = null;
    cmp.showing = false;
    const job = ++cmp.job;
    R.renderAll(cmp.patch).then((rs) => {
      if (dead || job !== cmp.job) return;
      cmp.results = rs;
      if (cmp.showing) { paintPicture(); scheduleMeasure(); }
      if (cmp.wantPlay) { cmp.wantPlay = false; playStored(); }
    }).catch((err) => { if (!dead && job === cmp.job) { app.toast(`Gemerkter Stand lässt sich nicht rechnen: ${err?.message || err}`); clearCompare(); } });
    paintCompare();
    app.toast('Stand gemerkt – V schaltet zwischen gemerktem und aktuellem Stand.');
  }
  function clearCompare() {
    cmp.job++;
    cmp.patch = null;
    cmp.results = null;
    cmp.wantPlay = false;
    const was = cmp.showing;
    cmp.showing = false;
    paintCompare();
    if (was) { paintPicture(); scheduleMeasure(); }
  }
  /** Zum aktuellen Stand zurück (ohne zu spielen). */
  function leaveStored() {
    if (!cmp.showing) return;
    cmp.showing = false;
    cmp.wantPlay = false;
    paintCompare();
    paintPicture();
    scheduleMeasure();
  }
  function showStored(on) {
    if (!cmp.patch || cmp.showing === on) return;
    cmp.showing = on;
    paintCompare();
    paintPicture();
    scheduleMeasure();
    app.run('play', true);
  }
  function toggleCompare() {
    if (!cmp.patch) { storeCompare(); return; }
    showStored(!cmp.showing);
  }
  function playStored() {
    const r = storedResult();
    if (!r) { cmp.wantPlay = true; return; }
    const n = cmp.patch?.n || 1;
    app.audition(r, { name: `Gemerkter Stand${n > 1 ? ` · Variante ${Math.min(S.variant, n - 1) + 1}` : ''}`, loop: !!app.prefs.loop });
  }
  function paintCompare() {
    abBox.hidden = !cmp.patch;
    if (cmp.patch && !abBox.childElementCount) {
      const mk = (label, on, t) => h('button', { type: 'button', title: t, onclick: () => showStored(on) }, label);
      abBox.append(mk('Gemerkt', true, 'Gemerkten Stand zeigen und spielen (V)'), mk('Aktuell', false, 'Aktuellen Stand zeigen und spielen (V)'),
        h('button.x', { type: 'button', title: 'Gemerkten Stand vergessen', 'aria-label': 'Gemerkten Stand vergessen', html: icon('close'), onclick: () => clearCompare() }));
    }
    const [a, b] = abBox.querySelectorAll('button');
    if (a) { a.setAttribute('aria-pressed', String(cmp.showing)); b.setAttribute('aria-pressed', String(!cmp.showing)); }
    tCompare.setAttribute('aria-pressed', String(cmp.showing));
    const t = !cmp.patch ? 'Vergleich: aktuellen Stand merken (V)' : cmp.showing ? 'Vergleich: zurück zum aktuellen Stand (V)' : 'Vergleich: gemerkten Stand zeigen und spielen (V)';
    tCompare.title = t;
    tCompare.setAttribute('aria-label', t);
    tCompare.classList.toggle('is-stored', !!cmp.patch);
  }

  // ======================================================================
  // Referenz
  // ======================================================================
  let refM = null;          // Messwerte der Referenz (einmal je Referenz)
  let refMOf = null;
  function paintRef() {
    const r = S.ref;
    refPill.hidden = !r;
    if (!r) { refPill.replaceChildren(); return; }
    const len = r.ch?.[0]?.length / (r.sr || 48000) || 0;
    refPill.replaceChildren(h('b', 'Referenz'), h('span', r.name || 'Referenz'),
      iconBtn('play', 'Referenz abspielen (R)', () => app.run('ref.play')),
      iconBtn('close', 'Referenz entfernen', () => app.run('ref.clear')));
    refPill.title = `Referenz: ${r.name || ''} · ${fmt.s(len)} – als blasser Schatten im Bild`;
  }
  function playRef() {
    if (!S.ref) { app.toast('Keine Referenz gesetzt – „Klang ▸ Referenz ▸ Aus Datei …“'); return; }
    app.audition(S.ref, { name: `Referenz · ${S.ref.name || ''}` });
  }
  async function decodeRef(name, buf) {
    const ab = await P.ctx().decodeAudioData(buf);
    const n = Math.min(ab.length, Math.round(ab.sampleRate * REF_MAX_S));
    const ch = [];
    for (let c = 0; c < Math.min(2, ab.numberOfChannels); c++) ch.push(ab.getChannelData(c).slice(0, n));
    if (!ch.length || !n) throw new Error('leer');
    S.setRef({ name, ch, sr: ab.sampleRate });
    app.toast(ab.length > n ? `Referenz „${name}“ – auf ${REF_MAX_S} s gekürzt` : `Referenz: „${name}“`);
  }
  const dataUrlBuffer = async (url) => (await fetch(url)).arrayBuffer();
  async function refFromDevice() {
    const files = await importFiles({ accept: 'audio/*' });
    if (dead || !files?.length) return;
    const f = files[0];
    try { await decodeRef(clean(f.name), await dataUrlBuffer(f.data)); } catch { app.toast(`„${f.name}“ lässt sich nicht als Ton lesen.`); }
  }
  async function refFromVfs() {
    const music = `${HOME}/Musik`;
    const path = await openDialog(app.win, { title: 'Referenz wählen', dir: vfs.isDir(`${music}/Klangschmiede`) ? `${music}/Klangschmiede` : music, filter: (st) => AUDIO.test(st.name) || /^audio\//.test(st.mime || ''), ok: 'Als Referenz' });
    if (dead || !path) return;
    try {
      const data = vfs.read(path);
      if (typeof data !== 'string' || !data.startsWith('data:')) throw new Error('keine Tondatei');
      await decodeRef(clean(basename(path)), await dataUrlBuffer(data));
    } catch { app.toast(`„${basename(path)}“ lässt sich nicht als Ton lesen.`); }
  }
  function refFromCurrent() {
    const r = shown();
    if (!r) { app.toast('Der Klang ist noch nicht gerechnet.'); return; }
    const n = S.patch.n || 1;
    S.setRef({ name: `${cmp.showing ? 'Gemerkter Stand' : S.patch.name}${n > 1 ? ` · Var. ${S.variant + 1}` : ''}`, ch: r.ch.map((c) => c.slice()), sr: r.sr });
    app.toast('Der Klang liegt jetzt als Schatten im Bild.');
  }

  // ======================================================================
  // Bearbeiten: kleine Helfer
  // ======================================================================
  const edit = (fn, { live = false, key = '', reason = '' } = {}) => S.update((p) => { fn(p); }, { live, key, reason });
  const newId = (p) => { const used = new Set(p.layers.map((l) => l.id)); let k = 1; while (used.has(`l${k}`)) k++; return `l${k}`; };

  function addLayer(type) {
    if (S.patch.layers.length >= LIMITS.layers) { app.toast(`Höchstens ${LIMITS.layers} Schichten.`); return; }
    const id = newId(S.patch);
    const at = selLayer() ? layerIndex(S.sel.layer) + 1 : S.patch.layers.length;
    edit((p) => { p.layers.splice(at, 0, blankLayer(type, id)); }, { reason: 'Schicht hinzugefügt' });
    S.select(id);
    focusLater(() => rowOf(id));
  }
  function duplicateLayer(id = S.sel.layer) {
    const L = Lof(S.patch, id);
    if (!L) return;
    if (S.patch.layers.length >= LIMITS.layers) { app.toast(`Höchstens ${LIMITS.layers} Schichten.`); return; }
    const nid = newId(S.patch);
    const i = layerIndex(id);
    edit((p) => { const c = JSON.parse(JSON.stringify(p.layers[i])); c.id = nid; c.solo = false; c.name = `${L.name} Kopie`.slice(0, 40); p.layers.splice(i + 1, 0, c); }, { reason: 'Schicht dupliziert' });
    S.select(nid);
    focusLater(() => rowOf(nid));
  }
  function deleteLayer(id = S.sel.layer) {
    const i = layerIndex(id);
    if (i < 0) return;
    const name = S.patch.layers[i].name;
    const next = S.patch.layers[i + 1]?.id ?? S.patch.layers[i - 1]?.id ?? 'master';
    edit((p) => { p.layers.splice(i, 1); }, { reason: 'Schicht gelöscht' });
    S.select(next);
    app.toast(`„${name}“ gelöscht – ${UNDO} holt sie zurück.`);
    focusLater(() => (next === 'master' ? masterRow : rowOf(next)));
  }
  function moveLayer(id, to) {
    const from = layerIndex(id);
    to = Math.max(0, Math.min(S.patch.layers.length - 1, to));
    if (from < 0 || from === to) return;
    edit((p) => { const [L] = p.layers.splice(from, 1); p.layers.splice(to, 0, L); }, { reason: 'Schicht verschoben' });
    focusLater(() => rowOf(id));
  }
  function toggleLayer(id, field) {
    const L = Lof(S.patch, id);
    if (!L) return;
    edit((p) => { const x = Lof(p, id); x[field] = !x[field]; }, { reason: field === 'on' ? 'Stumm' : 'Solo' });
  }
  function renameLayer(id, name) {
    const v = String(name || '').trim().slice(0, 40);
    const L = Lof(S.patch, id);
    if (!L || !v || v === L.name) return;
    edit((p) => { Lof(p, id).name = v; }, { reason: 'Schicht umbenannt' });
  }
  function addFx(where, type) {
    const chain = chainOf(S.patch, where);
    if (!chain) return;
    if (chain.length >= LIMITS.fx) { app.toast(`Höchstens ${LIMITS.fx} Bausteine in einer Kette.`); return; }
    const at = S.sel.layer === where && S.sel.fx >= 0 ? S.sel.fx + 1 : chain.length;
    edit((p) => { chainOf(p, where).splice(at, 0, blankFx(type)); }, { reason: 'Baustein hinzugefügt' });
    S.select(where, at);
    focusLater(() => panel.querySelector(`.sfx-card[data-i="${at}"] .sfx-card-h .gswitch`));
  }
  function removeFx(where, i) {
    const chain = chainOf(S.patch, where);
    if (!chain?.[i]) return;
    const label = EFFECTS[chain[i].type].label;
    edit((p) => { chainOf(p, where).splice(i, 1); }, { reason: 'Baustein entfernt' });
    const left = chain.length - 1;
    S.select(where, left ? Math.min(i, left - 1) : -1);
    app.toast(`„${label}“ entfernt – ${UNDO} holt ihn zurück.`);
    focusLater(() => panel.querySelector(`.sfx-card[data-i="${Math.min(i, left - 1)}"] .sfx-card-h .gswitch`) || panel.querySelector('.sfx-addfx'));
  }
  function moveFx(where, from, to) {
    const chain = chainOf(S.patch, where);
    if (!chain) return;
    to = Math.max(0, Math.min(chain.length - 1, to));
    if (from === to || !chain[from]) return;
    edit((p) => { const c = chainOf(p, where); const [x] = c.splice(from, 1); c.splice(to, 0, x); }, { reason: 'Baustein verschoben' });
    S.select(where, to);
    focusLater(() => panel.querySelector(`.sfx-card[data-i="${to}"] .sfx-card-h .more`));
  }
  function toggleFx(where, i) {
    const chain = chainOf(S.patch, where);
    if (!chain?.[i]) return;
    edit((p) => { const x = chainOf(p, where)[i]; x.on = !x.on; }, { reason: 'Baustein an/aus' });
  }
  function duplicateFx(where, i) {
    const chain = chainOf(S.patch, where);
    if (!chain?.[i]) return;
    if (chain.length >= LIMITS.fx) { app.toast(`Höchstens ${LIMITS.fx} Bausteine in einer Kette.`); return; }
    edit((p) => { const c = chainOf(p, where); c.splice(i + 1, 0, JSON.parse(JSON.stringify(c[i]))); }, { reason: 'Baustein dupliziert' });
    S.select(where, i + 1);
  }
  const canDelete = () => (S.sel.fx >= 0 && !!chainOf(S.patch, S.sel.layer)?.[S.sel.fx]) || !!selLayer();
  function deleteSel() {
    if (S.sel.fx >= 0 && chainOf(S.patch, S.sel.layer)?.[S.sel.fx]) removeFx(S.sel.layer, S.sel.fx);
    else if (selLayer()) deleteLayer(S.sel.layer);
  }
  /** Fokus nach dem nächsten Aufbau setzen (nach S.update baut die Ansicht synchron, das Menü gibt den Fokus aber erst danach zurück). */
  function focusLater(get) {
    setTimeout(() => { if (dead || !visible) return; const t = get(); if (t?.isConnected) t.focus({ preventScroll: false }); }, 0);
  }

  // ======================================================================
  // Menüs: Schicht hinzufügen, Baustein hinzufügen
  // ======================================================================
  const sourceItems = () => Object.entries(SOURCES).map(([type, s]) => ({ label: s.label, run: () => addLayer(type) }));
  function openAddLayer(anchor = bAddLayer) {
    if (S.patch.layers.length >= LIMITS.layers) { app.toast(`Höchstens ${LIMITS.layers} Schichten.`); return; }
    app.menu([{ heading: 'Neue Schicht mit Quelle' }, ...sourceItems()], { anchor });
  }
  function fxItems(where) {
    return GROUPS.map((g) => ({
      label: g,
      items: Object.entries(EFFECTS).filter(([, e]) => e.group === g).map(([type, e]) => ({ label: e.label, run: () => addFx(where, type) })),
    }));
  }
  function openAddFx(where, anchor) {
    app.menu([{ heading: where === 'master' ? 'Baustein für die Summe' : 'Baustein für die Schicht' }, ...fxItems(where)], { anchor });
  }

  // ======================================================================
  // Schichtenliste
  // ======================================================================
  let listSig = '';
  const rows = new Map();             // id → { el, dot, n, cv, m, s }
  const thumbData = new Map();        // id → Float32Array (letzte Wellenform, auch für stumme Schichten)
  const rowOf = (id) => rows.get(id)?.el || null;

  function buildRow(L) {
    const dot = h('i.dot');
    const n = h('span.n');
    const cv = h('canvas', { 'aria-hidden': 'true' });
    const m = h('button.tg.m', { type: 'button', tabIndex: -1, html: iconSvg('mute') });
    const s = h('button.tg.s', { type: 'button', tabIndex: -1, html: iconSvg('solo') });
    const row = h('div.sfx-ly', { role: 'option', tabIndex: -1, dataset: { id: L.id } }, dot, n, h('span.aux', cv, m, s));
    return { el: row, dot, n, cv, m, s };
  }
  function renderList() {
    if (!visible) { dirty.list = true; return; }
    dirty.list = false;
    const p = S.patch;
    const ids = p.layers.map((l) => l.id);
    const sig = ids.join('|');
    if (sig !== listSig) {
      listSig = sig;
      stats.listBuilds++;
      const focusId = document.activeElement?.closest?.('.sfx-ly')?.dataset.id;
      for (const id of [...rows.keys()]) if (!ids.includes(id)) { rows.delete(id); thumbData.delete(id); }
      const els = p.layers.map((L) => { if (!rows.has(L.id)) rows.set(L.id, buildRow(L)); return rows.get(L.id).el; });
      list.replaceChildren(...els);
      if (!els.length) list.append(h('div.sfx-ed-empty', 'Noch keine Schicht. „+ Schicht“ legt eine an – mit Oszillator, Rauschen, Klick, Druckstoß und mehr.'));
      if (focusId && rows.has(focusId)) rows.get(focusId).el.focus({ preventScroll: true });
      paintThumbs();
    }
    const anySolo = p.layers.some((l) => l.on && l.solo);
    p.layers.forEach((L, i) => {
      const r = rows.get(L.id);
      const sel = S.sel.layer === L.id;
      r.el.style.setProperty('--c', layerColor(i));
      if (r.n.firstChild?.tagName !== 'INPUT' && r.n.textContent !== L.name) r.n.textContent = L.name;
      r.el.title = `${L.name} · ${SOURCES[L.src.type].label}`;
      r.el.classList.toggle('is-sel', sel);
      r.el.classList.toggle('is-off', !L.on);
      r.el.classList.toggle('is-quiet', L.on && anySolo && !L.solo);
      r.el.setAttribute('aria-selected', String(sel));
      r.el.setAttribute('aria-label', `${L.name}, ${SOURCES[L.src.type].label}${L.on ? '' : ', stumm'}${L.solo ? ', solo' : ''}`);
      r.el.tabIndex = sel || (S.sel.layer === 'master' && i === 0) ? 0 : -1;
      r.m.setAttribute('aria-pressed', String(!L.on));
      r.m.setAttribute('aria-label', L.on ? `${L.name} stumm schalten` : `${L.name} wieder hörbar`);
      r.m.title = L.on ? 'Stumm' : 'Stumm – wieder hörbar machen';
      r.s.setAttribute('aria-pressed', String(L.solo));
      r.s.setAttribute('aria-label', L.solo ? `Solo für ${L.name} aus` : `${L.name} allein hören (Solo)`);
      r.s.title = L.solo ? 'Solo aus' : 'Solo';
    });
    const ms = S.sel.layer === 'master';
    masterRow.classList.toggle('is-sel', ms);
    masterRow.setAttribute('aria-pressed', String(ms));
    masterRow.querySelector('.k').textContent = p.master.length ? `${p.master.length} Baust.` : '';
    layerCount.textContent = `${p.layers.length}/${LIMITS.layers}`;
    bAddLayer.disabled = p.layers.length >= LIMITS.layers;
    bAddLayer.title = bAddLayer.disabled ? `Höchstens ${LIMITS.layers} Schichten` : 'Schicht hinzufügen';
  }
  let thumbRaf = 0;
  function paintThumbs() {
    if (thumbRaf || !visible) return;
    thumbRaf = requestAnimationFrame(() => {
      thumbRaf = 0;
      if (dead) return;
      const p = S.patch;
      for (const x of S.result?.layers || []) thumbData.set(x.id, x.data);
      p.layers.forEach((L, i) => { const r = rows.get(L.id); if (r) thumb(r.cv, thumbData.get(L.id) || null, { color: TC.layers[i % 6] }); });
    });
  }

  // Bedienung der Liste: Wählen, Ziehen, Stumm, Solo, Umbenennen, Kontextmenü, Tasten
  let ldrag = null;
  let dropLine = null;
  list.addEventListener('pointerdown', (e) => {
    const row = e.target.closest('.sfx-ly');
    if (!row || e.target.closest('button, input') || (e.button && e.pointerType === 'mouse')) return;
    S.select(row.dataset.id);
    ldrag = { id: row.dataset.id, y: e.clientY, pid: e.pointerId, moved: false, to: -1, row };
    try { row.setPointerCapture(e.pointerId); } catch { /* egal */ }
  }, sig);
  list.addEventListener('pointermove', (e) => {
    if (!ldrag || e.pointerId !== ldrag.pid) return;
    if (!ldrag.moved && Math.abs(e.clientY - ldrag.y) < 5) return;
    if (!ldrag.moved) { ldrag.moved = true; ldrag.row.classList.add('is-drag'); dropLine = h('div.sfx-ed-drop'); list.append(dropLine); }
    const els = [...list.querySelectorAll('.sfx-ly')];
    let k = els.length;
    for (let i = 0; i < els.length; i++) { const r = els[i].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { k = i; break; } }
    ldrag.to = k;
    const ref = els[k] || els[els.length - 1];
    dropLine.style.top = `${k < els.length ? ref.offsetTop : ref.offsetTop + ref.offsetHeight + 1}px`;
    const lr = list.getBoundingClientRect();
    if (e.clientY < lr.top + 16) list.scrollTop -= 8; else if (e.clientY > lr.bottom - 16) list.scrollTop += 8;
  }, sig);
  const endLDrag = (e) => {
    if (!ldrag || (e.pointerId !== undefined && e.pointerId !== ldrag.pid)) return;
    const d = ldrag;
    ldrag = null;
    d.row.classList.remove('is-drag');
    dropLine?.remove();
    dropLine = null;
    if (d.moved && d.to >= 0 && e.type === 'pointerup') {
      const from = layerIndex(d.id);
      const to = d.to > from ? d.to - 1 : d.to;
      moveLayer(d.id, to);
    }
  };
  list.addEventListener('pointerup', endLDrag, sig);
  list.addEventListener('pointercancel', endLDrag, sig);
  list.addEventListener('click', (e) => {
    const b = e.target.closest('button.tg');
    if (!b) return;
    const id = b.closest('.sfx-ly').dataset.id;
    toggleLayer(id, b.classList.contains('m') ? 'on' : 'solo');
  }, sig);
  list.addEventListener('dblclick', (e) => {
    const row = e.target.closest('.sfx-ly');
    if (!row || e.target.closest('button')) return;
    startRename(row.dataset.id);
  }, sig);
  list.addEventListener('contextmenu', (e) => {
    const row = e.target.closest('.sfx-ly');
    if (!row) return;
    e.preventDefault();
    S.select(row.dataset.id);
    layerMenu(row.dataset.id, { x: e.clientX, y: e.clientY });
  }, sig);
  list.addEventListener('keydown', (e) => {
    const row = e.target.closest('.sfx-ly');
    if (!row || e.target.tagName === 'INPUT' || e.defaultPrevented) return;   // offenes Menü hat die Pfeile schon genommen
    const id = row.dataset.id;
    const i = layerIndex(id);
    const ids = S.patch.layers.map((l) => l.id);
    let done = true;
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.altKey) moveLayer(id, i + (e.key === 'ArrowUp' ? -1 : 1));
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (e.key === 'ArrowDown' && i === ids.length - 1) { S.select('master'); masterRow.focus(); }
      else { const nid = ids[Math.max(0, Math.min(ids.length - 1, i + (e.key === 'ArrowUp' ? -1 : 1)))]; S.select(nid); rowOf(nid)?.focus(); }
    } else if (e.key === 'Home' || e.key === 'End') { const nid = ids[e.key === 'Home' ? 0 : ids.length - 1]; S.select(nid); rowOf(nid)?.focus(); }
    else if (e.key === 'F2') startRename(id);
    else if (e.key === 'Enter' || e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) layerMenu(id, { anchor: row });
    else done = false;
    if (done) { e.preventDefault(); e.stopPropagation(); }
  }, sig);
  list.addEventListener('focusin', (e) => { const row = e.target.closest('.sfx-ly'); if (row && S.sel.layer !== row.dataset.id) S.select(row.dataset.id); }, sig);

  function startRename(id) {
    const r = rows.get(id);
    const L = Lof(S.patch, id);
    if (!r || !L || r.n.querySelector('input')) return;
    const input = h('input', { type: 'text', value: L.name, maxLength: 40, spellcheck: false, autocomplete: 'off', 'aria-label': 'Name der Schicht' });
    r.n.replaceChildren(input);
    input.focus();
    input.select();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      const v = input.value;
      r.n.textContent = Lof(S.patch, id)?.name || L.name;
      if (ok) renameLayer(id, v);
      if (!dead) setTimeout(() => rowOf(id)?.focus({ preventScroll: true }), 0);
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    input.addEventListener('dblclick', (e) => e.stopPropagation());
  }
  function layerMenu(id, pos) {
    const L = Lof(S.patch, id);
    if (!L) return;
    const i = layerIndex(id);
    const n = S.patch.layers.length;
    const full = n >= LIMITS.layers;
    app.menu([
      { heading: L.name },
      { label: 'Umbenennen', hint: 'F2', run: () => startRename(id) },
      { label: 'Stumm', checked: !L.on, run: () => toggleLayer(id, 'on') },
      { label: 'Solo', checked: L.solo, run: () => toggleLayer(id, 'solo') },
      { label: 'Allein anhören', icon: 'play', disabled: !thumbData.get(id), run: () => auditionLayer(id) },
      '-',
      { label: 'Duplizieren', hint: MAC ? '⌘D' : 'Strg+D', disabled: full, run: () => duplicateLayer(id) },
      { label: 'Nach oben', hint: MAC ? '⌥↑' : 'Alt+↑', disabled: i <= 0, run: () => moveLayer(id, i - 1) },
      { label: 'Nach unten', hint: MAC ? '⌥↓' : 'Alt+↓', disabled: i >= n - 1, run: () => moveLayer(id, i + 1) },
      '-',
      { label: 'Löschen', hint: 'Entf', danger: true, run: () => deleteLayer(id) },
    ], { ...pos, onClose: () => { const a = document.activeElement; if (!a || a === app.win.el || a === document.body) rowOf(S.sel.layer)?.focus({ preventScroll: true }); } });
  }
  function auditionLayer(id) {
    const data = thumbData.get(id);
    const L = Lof(S.patch, id);
    if (!data || !L) return;
    app.audition({ ch: [data], sr: S.result?.sr || 48000 }, { name: `${L.name} (allein, vor der Summe)` });
  }

  bAddLayer.addEventListener('click', () => openAddLayer(bAddLayer), sig);
  masterRow.addEventListener('click', () => S.select('master'), sig);
  masterRow.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); S.select('master'); }
    else if (e.key === 'ArrowUp' && S.patch.layers.length) { e.preventDefault(); e.stopPropagation(); const id = S.patch.layers[S.patch.layers.length - 1].id; S.select(id); rowOf(id)?.focus(); }
  }, sig);

  // ======================================================================
  // Feld: Schicht oder Summe – Regler aus dem Schema
  // ======================================================================
  let panelSig = '';
  let panelOf = null;      // Schicht (oder 'master'), deren Feld gerade steht
  let ctrls = [];          // { key, el, get(p), show?(p), dim?(p), kind: 'param' | 'table' | 'env' | 'text', ed?, len?(p), last? }
  let cardEls = [];        // { el, where, i, sw, no }
  let head = null;         // Kopf des Felds (Name der Schicht)

  function panelSignature(p) {
    if (S.sel.layer === 'master') return `M|${p.master.map((x) => x.type).join(',')}`;
    const L = Lof(p, S.sel.layer);
    return L ? `L|${L.id}|${L.src.type}|${L.fx.map((x) => x.type).join(',')}` : 'E';
  }

  /** Ein Regler nach ParamDef; get/set lesen und schreiben im Patch. */
  function ctrl(def, key, get, set, { show = null, dim = null, reason = '' } = {}) {
    const v = get(S.patch);
    const opts = {
      onInput: (x) => edit((p) => set(p, x), { live: true, key, reason }),
      onCommit: (x) => edit((p) => set(p, x), { key, reason }),
    };
    let el;
    if (def.kind === 'gain') el = dbParam(v, { ...opts, label: def.label, def: def.def, min: -60, max: Math.round(toDb(def.max)) });   // Schicht bis +18 dB, Ton/Rauschstoß 0 dB
    else el = param(def, v, opts);
    el.dataset.k = key;
    if (def.hint) el.title = def.hint;
    ctrls.push({ key, el, get, show, dim, kind: 'param' });
    return el;
  }
  /** Tabelle (Resonanzen, Echos) oder Hüllkurve aus Punkten. */
  function tableCtrl(def, key, get, set, { len = null } = {}) {
    const wrap = h('div.sfx-ed-table.full', { dataset: { k: key } });
    const v = get(S.patch);
    const cb = {
      onInput: (x) => edit((p) => set(p, x), { live: true, key, reason: def.label }),
      onCommit: (x) => edit((p) => set(p, x), { key, reason: def.label }),
    };
    const lim = { max: def.rows?.[1], min: def.rows?.[0] };
    let ed;
    if (def.kind === 'points') {
      const box = h('div.sfx-ed-envh');
      wrap.append(box);
      ed = envEditor(box, { pts: v, len: len(S.patch), ...cb, ...lim });
      ctrls.push({ key, el: wrap, get, kind: 'env', ed, len, last: JSON.stringify([v, len(S.patch)]) });
    } else if (def.kind === 'modes') {
      const c = def.cols;
      ed = modesEditor(wrap, { modes: v, ...cb, ...lim, ranges: { hz: [c[0].min, c[0].max], ms: [c[1].min, c[1].max], gain: [c[2].min, c[2].max] } });
      ctrls.push({ key, el: wrap, get, kind: 'table', ed, last: JSON.stringify(v) });
    } else {
      const c = def.cols;
      ed = tapsEditor(wrap, { taps: v, ...cb, ...lim, ranges: { s: [c[0].min, c[0].max], db: [c[1].min, c[1].max] } });
      ctrls.push({ key, el: wrap, get, kind: 'table', ed, last: JSON.stringify(v) });
    }
    return wrap;
  }
  /** Regler einer Parametertabelle (SOURCES/EFFECTS params) an ein Objekt im Patch binden. */
  function paramsOf(defs, keyBase, objOf, reason, lenOf = () => 0.3) {
    const out = [];
    for (const [name, def] of Object.entries(defs)) {
      const get = (p) => objOf(p)?.[name];
      const set = (p, x) => { const o = objOf(p); if (o) o[name] = x; };
      const key = `${keyBase}.${name}`;
      if (def.rows) out.push(tableCtrl(def, key, get, set, { len: lenOf }));
      else out.push(ctrl(def, key, get, set, { show: def.show ? (p) => { const o = objOf(p); return o ? def.show(o) : true; } : null, reason: reason || def.label }));
    }
    return out;
  }
  /** Länge für den Hüllkurven-Editor: Länge der Schicht (bei Ton/Rauschstoß deren Dauer) bzw. des ganzen Klangs. */
  function lenFor(where) {
    const p = S.patch;
    if (where === 'master') return patchLength(p);
    const L = Lof(p, where);
    if (!L) return 0.3;
    return L.src.type === 'tone' || L.src.type === 'burst' ? L.src.dur + 0.03 : L.len;
  }
  const secHead = (title, ...rest) => h('div.sfx-ed-sh', h('h3', title), ...rest);

  function renderPanel(force = false) {
    if (!visible) { dirty.panel = true; return; }
    dirty.panel = false;
    const p = S.patch;
    const sigNow = panelSignature(p);
    if (!force && sigNow === panelSig) { syncPanel(); return; }
    panelSig = sigNow;
    stats.rebuilds++;
    const a = document.activeElement;
    const focusKey = panel.contains(a) ? (a.closest('[data-k]')?.dataset.k || (a.closest('.sfx-card') ? `card.${a.closest('.sfx-card').dataset.i}.${a.classList.contains('more') ? 'more' : 'sw'}` : '')) : '';
    const keepScroll = panelOf === S.sel.layer ? scroller.scrollTop : 0;      // gleiche Schicht: Lage behalten, sonst nach oben
    panelOf = S.sel.layer;
    for (const c of ctrls) c.ed?.destroy?.();
    ctrls = [];
    cardEls = [];
    head = null;
    const kids = S.sel.layer === 'master' ? masterPanel(p) : layerPanel(p);
    panel.replaceChildren(...kids);
    syncPanel();
    scroller.scrollTop = keepScroll;
    if (focusKey) {
      let t = panel.querySelector(`[data-k="${CSS.escape(focusKey)}"]`);
      if (!t && focusKey.startsWith('card.')) { const [, i, w] = focusKey.split('.'); t = panel.querySelector(`.sfx-card[data-i="${i}"] .${w === 'more' ? 'more' : 'gswitch'}`); }
      if (t) { (t.matches('.sfx-p, button, select, input, textarea, .sfxv') ? t : t.querySelector('.sfx-p, input, select, button, .sfxv'))?.focus({ preventScroll: true }); }
    }
  }

  function layerPanel(p) {
    const L = Lof(p, S.sel.layer);
    if (!L) return [h('div.sfx-ed-empty', 'Keine Schicht gewählt.')];
    const id = L.id;
    const i = layerIndex(id);
    const srcOf = (q) => Lof(q, id)?.src;
    const layerOf = (q) => Lof(q, id);
    // Kopf
    const nameEl = h('b');
    const kindEl = h('span.k');
    const bSolo = iconBtn('play', 'Schicht allein anhören (vor der Summe)', () => auditionLayer(id));
    head = { id, nameEl, kindEl, row: h('div.sfx-ed-ph', { style: { '--c': layerColor(i) } }, h('i.dot'), nameEl, kindEl, h('span.sp'), bSolo) };
    // Quelle
    const sel = h('select', { 'aria-label': 'Art der Quelle', dataset: { k: `l.${id}.type` } }, Object.entries(SOURCES).map(([t, s]) => h('option', { value: t }, s.label)));
    sel.value = L.src.type;
    sel.addEventListener('change', () => changeSource(id, sel.value));
    const srcHint = h('span.hint', SOURCES[L.src.type].hint);
    srcHint.title = SOURCES[L.src.type].hint;
    const srcSec = h('section.sfx-ed-sec', secHead('Quelle', sel, srcHint),
      h('div.sfx-ed-grid', ...paramsOf(SOURCES[L.src.type].params, `l.${id}.src`, srcOf, '')));
    // Kette
    const chainSec = chainSection(p, id, L.fx);
    // Lage
    const lageCtrls = Object.entries(LAYER).map(([path, def]) => ctrl(def, `l.${id}.${path}`, (q) => getAt(layerOf(q), path), (q, x) => { const o = layerOf(q); if (o) setAt(o, path, x); }, {
      reason: def.label,
      show: path === 'len' ? (q) => !['tone', 'burst'].includes(layerOf(q)?.src.type) : path.startsWith('rep.') && path !== 'rep.n' ? (q) => (layerOf(q)?.rep.n || 1) > 1 : null,
      dim: path === 'pan' ? (q) => q.ch !== 2 : null,
    }));
    const lageSec = h('section.sfx-ed-sec', secHead('Lage', h('span.hint', 'Einsatz, Länge, Pegel, Seite und Wiederholungen')), h('div.sfx-ed-grid', ...lageCtrls));
    return [head.row, srcSec, chainSec, lageSec];
  }

  function masterPanel(p) {
    const nameEl = h('b', 'Summe');
    const kindEl = h('span.k');
    head = { id: 'master', nameEl, kindEl, row: h('div.sfx-ed-ph', h('i', { html: iconSvg('sum'), style: { width: '16px', height: '16px', color: 'var(--fg-3)' } }), nameEl, kindEl) };
    // Klang: Name, Rubrik, Notiz
    const name = h('input', { type: 'text', maxLength: 80, spellcheck: false, autocomplete: 'off', 'aria-label': 'Name des Klangs' });
    name.addEventListener('change', () => { const v = name.value.trim().slice(0, 80); if (v && v !== S.patch.name) edit((q) => { q.name = v; }, { reason: 'Name' }); else name.value = S.patch.name; });
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } else if (e.key === 'Escape') { name.value = S.patch.name; name.blur(); } });
    const cat = h('select', { 'aria-label': 'Rubrik' }, CATEGORIES.map((c) => h('option', { value: c.id }, c.label)));
    cat.addEventListener('change', () => edit((q) => { q.cat = cat.value; }, { reason: 'Rubrik' }));
    const note = h('textarea', { maxLength: 2000, spellcheck: true, 'aria-label': 'Notiz', placeholder: 'Wofür, wie gedacht, was noch fehlt …' });
    note.addEventListener('change', () => { if (note.value !== S.patch.note) edit((q) => { q.note = note.value.slice(0, 2000); }, { reason: 'Notiz' }); });
    const nameRow = h('label.sfx-ed-txt', { dataset: { k: 'm.name' } }, h('span', 'Name'), name);
    const catRow = h('label.sfx-ed-txt', { dataset: { k: 'm.cat' } }, h('span', 'Rubrik'), cat);
    const noteRow = h('label.sfx-ed-txt.top.full', { dataset: { k: 'm.note' } }, h('span', 'Notiz'), note);
    ctrls.push({ key: 'm.name', el: name, kind: 'text', get: (q) => q.name });
    ctrls.push({ key: 'm.cat', el: cat, kind: 'text', get: (q) => q.cat });
    ctrls.push({ key: 'm.note', el: note, kind: 'text', get: (q) => q.note });
    const klangSec = h('section.sfx-ed-sec', secHead('Klang'), h('div.sfx-ed-grid', nameRow, catRow, noteRow));
    // Summe (TOP)
    const top = Object.entries(TOP).map(([path, def]) => {
      const c = ctrl(def, `m.${path}`, (q) => getAt(q, path), (q, x) => setAt(q, path, x), { reason: def.label });
      if (path !== 'seed') return c;
      const b = iconBtn('dice', 'Neue Saat würfeln', () => edit((q) => { q.seed = freshSeed(); }, { reason: 'Saat' }));
      return h('div.sfx-ed-seed', c, b);
    });
    const sumSec = h('section.sfx-ed-sec', secHead('Summe', h('span.hint', 'Länge, Kanäle, Varianten, Spitze und Streuung')), h('div.sfx-ed-grid', ...top));
    const chainSec = chainSection(p, 'master', p.master);
    return [head.row, klangSec, sumSec, chainSec];
  }

  function changeSource(id, type) {
    const L = Lof(S.patch, id);
    if (!L || L.src.type === type || !SOURCES[type]) return;
    const fresh = blankLayer(type, id).src;
    // Gleichnamige Parameter mitnehmen, wenn sie dieselbe Art haben (Frequenz, Wellenform …)
    const defsNew = SOURCES[type].params;
    const defsOld = SOURCES[L.src.type].params;
    for (const k of Object.keys(defsNew)) {
      if (defsOld[k] && defsOld[k].kind === defsNew[k].kind && defsNew[k].kind !== 'enum') fresh[k] = L.src[k];
      else if (defsOld[k] && defsNew[k].kind === 'enum' && defsNew[k].options.some(([v]) => v === L.src[k])) fresh[k] = L.src[k];
    }
    const oldLabel = SOURCES[L.src.type].label;
    edit((p) => { const x = Lof(p, id); x.src = fresh; if (x.name === oldLabel) x.name = SOURCES[type].label; }, { reason: 'Quelle' });
  }

  function chainSection(p, where, chain) {
    const cnt = h('span.cnt', `${chain.length}/${LIMITS.fx}`);
    const grid = h('div.sfx-chain', { role: 'list', 'aria-label': where === 'master' ? 'Kette der Summe' : 'Kette der Schicht' });
    chain.forEach((x, i) => grid.append(card(where, x, i)));
    const add = h('button.sfx-addfx', { type: 'button', 'aria-haspopup': 'menu', disabled: chain.length >= LIMITS.fx, title: chain.length >= LIMITS.fx ? `Höchstens ${LIMITS.fx} Bausteine` : 'Baustein hinzufügen' }, h('i', { html: icon('plus') }), h('span', 'Baustein'));
    add.addEventListener('click', () => openAddFx(where, add));
    grid.append(add);
    const hint = h('span.hint', chain.length ? 'Von links nach rechts; Kopf ziehen ordnet um' : 'Filter, Hüllkurven, Verzerrung, Echo, Hall …');
    return h('section.sfx-ed-sec', secHead(where === 'master' ? 'Kette der Summe' : 'Kette', hint, cnt), grid);
  }

  function card(where, x, i) {
    const E = EFFECTS[x.type];
    const objOf = (q) => chainOf(q, where)?.[i];
    const sw = initSwitch(h('button.gswitch', { 'aria-label': `${E.label} an oder aus`, 'aria-checked': String(x.on), title: 'An/aus' }));
    sw.addEventListener('change', (e) => { e.stopPropagation(); const o = objOf(S.patch); if (o && o.on !== sw.checked) edit((q) => { objOf(q).on = sw.checked; }, { reason: 'Baustein an/aus' }); });
    const no = h('span.no', String(i + 1));
    const title = h('b', E.label);
    title.title = E.hint;
    const more = h('button.tool.sfx-ib.more', { type: 'button', 'aria-label': `${E.label}: Menü (Alt+← → verschiebt)`, title: 'Menü', 'aria-haspopup': 'menu', html: MORE });
    const del = iconBtn('close', `${E.label} entfernen`, () => removeFx(where, i));
    const hd = h('div.sfx-card-h', no, sw, title, more, del);
    const params = paramsOf(E.params, `${where === 'master' ? 'm' : `l.${where}`}.fx.${i}`, objOf, E.label, () => lenFor(where));
    const wide = Object.values(E.params).some((d) => d.kind === 'points');
    const body = h(`div.sfx-card-b${wide ? '.cols' : ''}`, ...(params.length ? params : [h('span.none', E.hint)]));
    const el = h(`div.sfx-card${wide ? '.is-wide' : ''}`, { role: 'listitem', 'aria-label': `${i + 1}. ${E.label}`, dataset: { i } }, hd, body);
    more.addEventListener('click', () => fxMenu(where, i, { anchor: more }));
    el.addEventListener('pointerdown', () => { if (S.sel.layer !== where || S.sel.fx !== i) S.select(where, i); }, { capture: true });
    el.addEventListener('focusin', () => { if (S.sel.layer !== where || S.sel.fx !== i) S.select(where, i); });
    el.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || !e.altKey || e.metaKey || e.ctrlKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      if (e.target.closest('input, textarea, .sfxv')) return;
      e.preventDefault();
      e.stopPropagation();
      moveFx(where, i, i + (e.key === 'ArrowLeft' ? -1 : 1));
    });
    el.addEventListener('contextmenu', (e) => { if (e.target.closest('input, textarea, .sfxv')) return; e.preventDefault(); fxMenu(where, i, { x: e.clientX, y: e.clientY }); });
    hd.addEventListener('pointerdown', (e) => startCardDrag(e, where, i, el));
    cardEls.push({ el, where, i, sw, no });
    return el;
  }
  function fxMenu(where, i, pos) {
    const chain = chainOf(S.patch, where);
    const x = chain?.[i];
    if (!x) return;
    S.select(where, i);
    app.menu([
      { heading: EFFECTS[x.type].label },
      { label: 'Eingeschaltet', checked: x.on, run: () => toggleFx(where, i) },
      { label: 'Nach links', hint: MAC ? '⌥←' : 'Alt+←', disabled: i <= 0, run: () => moveFx(where, i, i - 1) },
      { label: 'Nach rechts', hint: MAC ? '⌥→' : 'Alt+→', disabled: i >= chain.length - 1, run: () => moveFx(where, i, i + 1) },
      { label: 'Duplizieren', disabled: chain.length >= LIMITS.fx, run: () => duplicateFx(where, i) },
      '-',
      { label: 'Entfernen', hint: 'Entf', danger: true, run: () => removeFx(where, i) },
    ], { ...pos, onClose: () => { const a = document.activeElement; if (!a || a === app.win.el || a === document.body) panel.querySelector(`.sfx-card[data-i="${S.sel.fx}"] .more`)?.focus({ preventScroll: true }); } });
  }
  // Karten ziehen: nächstgelegene Karte bestimmt die Lücke (davor oder dahinter)
  let cdrag = null;
  function startCardDrag(e, where, i, cardEl) {
    if (e.target.closest('button') || (e.button && e.pointerType === 'mouse')) return;
    e.preventDefault();
    cdrag = { where, from: i, x: e.clientX, y: e.clientY, pid: e.pointerId, moved: false, to: -1, el: cardEl, mark: null };
    const hd = e.currentTarget;
    try { hd.setPointerCapture(e.pointerId); } catch { /* egal */ }
    const move = (ev) => {
      if (!cdrag || ev.pointerId !== cdrag.pid) return;
      if (!cdrag.moved && Math.hypot(ev.clientX - cdrag.x, ev.clientY - cdrag.y) < 5) return;
      if (!cdrag.moved) { cdrag.moved = true; cardEl.classList.add('is-drag'); }
      const cards = [...cardEl.parentElement.querySelectorAll('.sfx-card')];
      let best = null;
      let bd = Infinity;
      for (const c of cards) { const r = c.getBoundingClientRect(); const d = Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)); if (d < bd) { bd = d; best = c; } }
      cdrag.mark?.classList.remove('drop-before', 'drop-after');
      if (!best) return;
      const r = best.getBoundingClientRect();
      const after = ev.clientX > r.left + r.width / 2;
      const bi = +best.dataset.i;
      best.classList.add(after ? 'drop-after' : 'drop-before');
      cdrag.mark = best;
      let to = after ? bi + 1 : bi;
      if (to > cdrag.from) to -= 1;
      cdrag.to = to;
    };
    const up = (ev) => {
      if (!cdrag || ev.pointerId !== cdrag.pid) return;
      const d = cdrag;
      cdrag = null;
      hd.removeEventListener('pointermove', move);
      hd.removeEventListener('pointerup', up);
      hd.removeEventListener('pointercancel', up);
      d.mark?.classList.remove('drop-before', 'drop-after');
      cardEl.classList.remove('is-drag');
      if (d.moved && ev.type === 'pointerup' && d.to >= 0 && d.to !== d.from) moveFx(d.where, d.from, d.to);
    };
    hd.addEventListener('pointermove', move);
    hd.addEventListener('pointerup', up);
    hd.addEventListener('pointercancel', up);
  }

  /** Werte des Patches in die vorhandenen Regler übernehmen (ohne Neuaufbau). */
  function syncPanel() {
    const p = S.patch;
    const a = document.activeElement;
    for (const c of ctrls) {
      const v = c.get(p);
      if (c.kind === 'param') {
        if (v !== undefined && c.el.value !== v) c.el.value = v;
        const vis = c.show ? !!c.show(p) : true;
        if (c.el.hidden === vis) c.el.hidden = !vis;
        if (c.dim) {
          const d = !!c.dim(p);
          c.el.classList.toggle('is-dim', d);
          if (d) c.el.title = 'Wirkt nur in Stereo (Summe ▸ Kanäle)';
        }
      } else if (c.kind === 'text') {
        if (a !== c.el && c.el.value !== String(v ?? '')) c.el.value = String(v ?? '');
      } else if (c.kind === 'table') {
        const s = JSON.stringify(v);
        if (s !== c.last) { c.last = s; c.ed.set(v); }
      } else if (c.kind === 'env') {
        const len = c.len(p);
        const s = JSON.stringify([v, len]);
        if (s !== c.last) { c.last = s; c.ed.set({ pts: v, len }); }
      }
    }
    for (const c of cardEls) {
      const x = chainOf(p, c.where)?.[c.i];
      if (!x) continue;
      if (c.sw.checked !== x.on) c.sw.checked = x.on;
      c.el.classList.toggle('is-off', !x.on);
      c.el.classList.toggle('is-sel', S.sel.layer === c.where && S.sel.fx === c.i);
    }
    if (head) {
      if (head.id === 'master') {
        head.kindEl.textContent = `· ${p.name}`;
        head.kindEl.title = p.name;
      } else {
        const L = Lof(p, head.id);
        if (L) {
          head.nameEl.textContent = L.name;
          head.nameEl.title = L.name;
          head.kindEl.textContent = `· ${SOURCES[L.src.type].label}${L.on ? '' : ' · stumm'}${L.solo ? ' · solo' : ''}`;
          head.row.style.setProperty('--c', layerColor(layerIndex(L.id)));
        }
      }
    }
  }

  // ======================================================================
  // Messwerte und Hinweise
  // ======================================================================
  let mTimer = 0;
  let mLast = 0;
  function scheduleMeasure() {
    if (!visible) { dirty.measure = true; return; }
    if (mTimer) return;
    const wait = Math.max(0, 110 - (performance.now() - mLast));
    mTimer = setTimeout(() => { mTimer = 0; mLast = performance.now(); if (!dead && visible) paintMeasure(); }, wait);
  }
  const row = (k, v, cls = '', title = '') => [h('dt', { title: title || k }, k), h(`dd${cls ? `.${cls}` : ''}`, { title }, v)];
  function paintMeasure() {
    dirty.measure = false;
    const r = shown();
    if (!r?.ch?.length) {
      mList.replaceChildren(...row('Ergebnis', 'wird gerechnet …', 'mute'));
      hints.replaceChildren();
      hints.dataset.key = '[]';
      return;
    }
    stats.measures++;
    const m = measure(r.ch, r.sr);
    const silent = m.peak <= 0;
    const tailOk = m.tailDb <= -50;
    const kids = [
      ...row('Dauer', fmt.s(m.dur)),
      ...row('Hörbar', silent ? '–' : fmt.s(m.audible), silent ? 'mute' : '', 'Bis zum letzten Wert über Spitze −60 dB'),
      ...row('Spitze', dbfs(m.peakDb), m.clipped ? 'bad' : ''),
      ...row('Lautheit', silent ? 'still' : `${num(m.lufs, 1)} LUFS`, '', 'K-bewertet nach BS.1770, ohne Tor'),
      ...row('Scheitelfaktor', silent ? '–' : `${num(m.crest, 1)} dB`, '', 'Spitze über dem Effektivwert'),
      ...row('Anstieg', silent ? '–' : fmt.s(m.attackMs / 1000), '', 'Zeit bis 90 % der Spitze'),
      ...row('Schwerpunkt', silent ? '–' : fmt.hz(m.centroid), '', 'Spektraler Schwerpunkt'),
      ...row('Ende', silent ? 'still' : `${dbfs(m.tailDb)}${tailOk ? ' ✓' : ''}`, silent ? 'mute' : tailOk ? 'ok' : 'warn', 'Spitze der letzten 5 ms'),
    ];
    if (Math.abs(m.dc) >= 0.0005) kids.push(...row('Gleichanteil', num(m.dc, 4), Math.abs(m.dc) > 0.005 ? 'warn' : ''));
    if (!cmp.showing && S.result?.ms != null) kids.push(...row('Rechenzeit', `${num(S.result.ms, S.result.ms < 10 ? 1 : 0)} ms`, 'mute'));
    if (!silent) {
      const b = m.bands;
      const pct = (x) => `${Math.round(x * 100)} %`;
      kids.push(h('div.sfx-ed-bands', { title: 'Anteile der Energie: Tiefen unter 150 Hz, Mitten bis 2 kHz, Höhen darüber' },
        h('div.bar', h('i', { style: { width: `${b.low * 100}%` } }), h('i', { style: { width: `${b.mid * 100}%` } }), h('i', { style: { width: `${b.high * 100}%` } })),
        h('div.lg', h('span', `T ${pct(b.low)}`), h('span', `M ${pct(b.mid)}`), h('span', `H ${pct(b.high)}`))));
    }
    // gegen die Referenz
    if (S.ref && !silent) {
      if (refMOf !== S.ref) { refMOf = S.ref; refM = measure(S.ref.ch, S.ref.sr); }
      if (refM && refM.peak > 0) {
        const c = compare(refM, m);
        const pctD = (x) => `${x >= 1 ? '+' : '−'}${Math.round(Math.abs(x - 1) * 100)} %`;
        kids.push(h('dt.full', { style: { gridColumn: '1 / -1', marginTop: '6px', color: 'var(--fg-4)', fontSize: '10.5px', fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase' } }, 'Gegen Referenz'));
        kids.push(...row('Dauer', Number.isFinite(c.rDur) ? pctD(c.rDur) : '–', Math.abs(c.rDur - 1) > 0.2 ? 'warn' : ''));
        kids.push(...row('Lautheit', `${c.dLufs >= 0 ? '+' : '−'}${num(Math.abs(c.dLufs), 1)} LU`, Math.abs(c.dLufs) > 4 ? 'warn' : ''));
        kids.push(...row('Schwerpunkt', Number.isFinite(c.centroidRatio) ? `× ${num(c.centroidRatio, 2)}` : '–', c.centroidRatio < 0.7 || c.centroidRatio > 1.4 ? 'warn' : ''));
      }
    }
    mList.replaceChildren(...kids);
    // Hinweise in Klartext
    const H = [];
    if (silent) H.push(['info', 'Still – keine Schicht ist hörbar.']);
    if (!silent && !tailOk) {
      const fixed = (cmp.showing ? cmp.patch : S.patch)?.len || 0;
      H.push(['warn', fixed > 0
        ? `Der Klang endet nicht still – länger ausblenden; seine Länge ist unter „Summe“ fest auf ${fmt.s(fixed)} gestellt (ganz links: „selbsttätig“ lässt den Ausklang zu).`
        : 'Der Klang endet nicht still – länger ausblenden (Hüllkurve, Blenden oder längere Schicht).']);
    }
    if (m.clipped) H.push(['bad', `Übersteuert: ${m.clipped} ${m.clipped === 1 ? 'Wert erreicht' : 'Werte erreichen'} die Grenze – Spitze unter 1 halten oder einen Begrenzer einsetzen.`]);
    if (Math.abs(m.dc) > 0.005) H.push(['warn', `Gleichanteil von ${num(m.dc, 3)} – in der Summe „Gleichanteil weg“ einschalten.`]);
    if (m.dur > 6) H.push(['warn', `Länger als 6 s (${fmt.s(m.dur)}) – für einen Effekt ungewöhnlich lang.`]);
    const key = JSON.stringify(H);
    if (hints.dataset.key !== key) {
      hints.dataset.key = key;
      hints.replaceChildren(...H.map(([cls, text]) => h(`div.sfx-ed-hint.${cls}`, h('i', { html: icon(cls === 'info' ? 'info' : 'bolt') }), h('span', text))));
    }
  }

  // ======================================================================
  // Werkzeuge in der Titelleiste
  // ======================================================================
  const tools = app.tools('editor');
  const tDice = iconBtn('dice', 'Würfeln: neuer Klang aus dem Generator der Rubrik (W)', () => app.run('dice'));
  const tMutate = iconBtn('mutate', 'Mutieren … (M = mittel)', () => app.menu([{ heading: 'Mutieren – Zahlen zufällig versetzen' },
    ...Object.keys(MUTATE).map((k) => ({ label: MUTATE[k][1], hint: k === 'medium' ? 'M' : '', run: () => app.run(`mutate.${k}`) }))], { anchor: tMutate, align: 'right' }));
  tMutate.setAttribute('aria-haspopup', 'menu');
  const tCompare = iconBtn('compare', 'Vergleich: aktuellen Stand merken (V)', () => app.run('compare'));
  tCompare.addEventListener('contextmenu', (e) => { e.preventDefault(); compareMenu(tCompare); });
  const tRef = iconBtn('ref', 'Referenz …', () => refMenu(tRef));
  tRef.setAttribute('aria-haspopup', 'menu');
  tools.append(tDice, tMutate, tCompare, tRef);
  function compareMenu(anchor) {
    app.menu([{ heading: 'Vergleich' },
      { label: cmp.showing ? 'Zum aktuellen Stand' : 'Zum gemerkten Stand', hint: 'V', disabled: !cmp.patch, run: () => app.run('compare') },
      { label: 'Aktuellen Stand merken', hint: MAC ? '⇧V' : '⇧+V', run: () => app.run('compare.store') },
      { label: 'Gemerkten Stand vergessen', disabled: !cmp.patch, run: () => app.run('compare.clear') }], { anchor, align: 'right' });
  }
  function refMenu(anchor) {
    app.menu([{ heading: S.ref ? `Referenz: ${S.ref.name}` : 'Referenz – Klang zum Vergleichen' },
      { label: 'Abspielen', hint: 'R', icon: 'play', disabled: !S.ref, run: () => app.run('ref.play') },
      '-',
      { label: 'Aus Datei …', run: () => app.run('ref.file') },
      { label: 'Aus fableOS …', run: () => app.run('ref.vfs') },
      { label: 'Aktuellen Klang als Referenz', run: () => app.run('ref.current') },
      '-',
      { label: 'Entfernen', disabled: !S.ref, run: () => app.run('ref.clear') }], { anchor, align: 'right' });
  }
  const paintTools = () => {
    tRef.classList.toggle('is-set', !!S.ref);
    tRef.setAttribute('aria-pressed', String(!!S.ref));
    tRef.title = S.ref ? `Referenz: ${S.ref.name} … (R spielt sie)` : 'Referenz …';
  };

  // ======================================================================
  // Würfeln, Mutieren, Neu
  // ======================================================================
  function dice() {
    const p = S.patch;
    if (!GENERATORS.length) { app.toast('Noch keine Generatoren vorhanden.'); return; }
    const own = generatorById(p.gen);
    const pool = GENERATORS.filter((g) => g.cat === p.cat);
    const g = own && own.cat === p.cat ? own : pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    if (!g) { app.toast(`Für „${catLabel(p.cat)}“ gibt es keinen Generator – Rubrik unter „Summe“ wählen.`); return; }
    let np;
    try { np = g.make(rng(freshSeed())); } catch (err) { app.toast(`Würfeln fehlgeschlagen: ${err?.message || err}`); return; }
    if (!np || typeof np !== 'object') { app.toast('Würfeln fehlgeschlagen.'); return; }
    leaveStored();
    S.set({ ...np, gen: g.id, cat: np.cat || g.cat, use: p.use || {} }, { reason: 'Würfeln' });
  }
  function doMutate(k) {
    const [amount] = MUTATE[k];
    if (!S.patch.layers.length && !S.patch.master.length) { app.toast('Nichts zum Mutieren – erst eine Schicht anlegen.'); return; }
    leaveStored();
    S.set(mutate(S.patch, amount, rng(freshSeed())), { reason: 'Mutieren' });
  }
  /** Auswahl in einem Dialog: Suche und gruppierte Liste. → Promise<id | null> */
  function chooser({ title, text = '', items, empty, ok = 'Öffnen', search = true }) {
    if (!items.length) return app.sheet({ title, text: empty }).then(() => null);
    let chosen = null;
    const q = search ? h('input.kit-field', { type: 'search', placeholder: 'Suchen …', spellcheck: false, autocomplete: 'off', 'aria-label': 'Suchen' }) : null;
    const box = h('div.kit-fd-list.scroll', { role: 'listbox', style: { maxHeight: 'min(320px, 50vh)', minHeight: '120px' } });
    const okClick = () => box.closest('.kit-sheet')?.querySelector('.kit-sheet-btns .kit-btn.primary')?.click();
    const paint = () => {
      const s = (q?.value || '').trim().toLowerCase();
      const vis = items.filter((it) => !s || `${it.label} ${it.group} ${it.sub || ''}`.toLowerCase().includes(s));
      const kids = [];
      let g = null;
      for (const it of vis) {
        if (it.group !== g) { g = it.group; kids.push(h('div.menu-head', { style: { padding: '6px 8px 2px' } }, g)); }
        const b = h('button.kit-row', { type: 'button', role: 'option', class: it.id === chosen ? 'is-on' : '', dataset: { id: it.id } }, h('span.grow', it.label), it.sub ? h('span.kit-muted', { style: { fontSize: '11.5px' } }, it.sub) : null);
        b.addEventListener('click', () => { chosen = it.id; for (const x of box.querySelectorAll('.kit-row')) x.classList.toggle('is-on', x === b); });
        b.addEventListener('dblclick', () => { chosen = it.id; okClick(); });
        b.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); chosen = it.id; okClick(); }
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const all = [...box.querySelectorAll('.kit-row')]; all[Math.max(0, Math.min(all.length - 1, all.indexOf(b) + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus(); }
        });
        kids.push(b);
      }
      box.replaceChildren(...(kids.length ? kids : [h('div.kit-empty', h('span', 'Nichts gefunden.'))]));
      if (!vis.some((it) => it.id === chosen)) chosen = null;
    };
    q?.addEventListener('input', paint);
    q?.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); box.querySelector('.kit-row')?.focus(); } });
    paint();
    const firstVisible = () => box.querySelector('.kit-row')?.dataset.id || null;
    return app.sheet({ title, text, wide: true, body: h('div', { style: { display: 'grid', gap: '8px' } }, q, box), buttons: [{ label: 'Abbrechen', value: null }, { label: ok, value: () => chosen || firstVisible(), primary: true }] });
  }
  async function newFromPreset() {
    const items = PRESETS.map((x) => ({ id: x.id, label: x.name, group: catLabel(x.cat), sub: x.twin ? `wie ${x.twin}` : (x.tags || []).slice(0, 3).join(', ') }))
      .sort((a, b) => CATEGORIES.findIndex((c) => c.label === a.group) - CATEGORIES.findIndex((c) => c.label === b.group));
    const id = await chooser({ title: 'Neu aus Werksklang', items, empty: 'Es sind noch keine Werksklänge vorhanden.' });
    if (!id || dead) return;
    const pr = PRESETS.find((x) => x.id === id);
    if (pr) await app.openPatch(JSON.parse(JSON.stringify(pr.patch)), { origin: { kind: 'preset', id } });
  }
  async function newRandom() {
    const cats = CATEGORIES.filter((c) => GENERATORS.some((g) => g.cat === c.id));
    const items = cats.map((c) => {
      const gs = GENERATORS.filter((g) => g.cat === c.id);
      return { id: c.id, label: c.label, group: 'Rubrik', sub: gs.map((g) => g.name).join(', ') };
    });
    const cat = await chooser({ title: 'Zufall aus Rubrik', text: 'Ein Generator der Rubrik baut einen neuen Klang. W würfelt danach weiter.', items, empty: 'Es sind noch keine Generatoren vorhanden.', ok: 'Würfeln', search: false });
    if (!cat || dead) return;
    const gs = GENERATORS.filter((g) => g.cat === cat);
    const g = gs[Math.floor(Math.random() * gs.length)];
    if (!g) return;
    let np;
    try { np = g.make(rng(freshSeed())); } catch (err) { app.toast(`Würfeln fehlgeschlagen: ${err?.message || err}`); return; }
    await app.openPatch({ ...np, gen: g.id, cat: np.cat || g.cat }, { origin: { kind: 'new', id: g.id } });
  }

  // ======================================================================
  // Befehle
  // ======================================================================
  const cmd = (id, fn, o = {}) => offs.push(app.command(id, fn, { when: inEditor, ...o }));
  cmd('dice', dice, { label: 'Würfeln', keys: 'w' });
  for (const k of Object.keys(MUTATE)) cmd(`mutate.${k}`, () => doMutate(k), { label: MUTATE[k][1], ...(k === 'medium' ? { keys: 'm' } : {}) });
  cmd('compare', toggleCompare, { label: () => (!cmp.patch ? 'Vergleich: Stand merken' : cmp.showing ? 'Vergleich: zum aktuellen Stand' : 'Vergleich: zum gemerkten Stand'), keys: 'v', checked: () => cmp.showing });
  cmd('compare.store', storeCompare, { label: 'Aktuellen Stand merken', keys: 'shift+v', menu: 'Klang' });
  cmd('compare.clear', clearCompare, { label: 'Gemerkten Stand vergessen', menu: 'Klang', enabled: () => !!cmp.patch });
  cmd('ref.play', playRef, { label: 'Referenz abspielen', keys: 'r', menu: 'Klang/Referenz', enabled: () => !!S.ref });
  cmd('ref.file', refFromDevice, { label: 'Aus Datei …', menu: 'Klang/Referenz' });
  cmd('ref.vfs', refFromVfs, { label: 'Aus fableOS …', menu: 'Klang/Referenz' });
  cmd('ref.current', refFromCurrent, { label: 'Aktuellen Klang als Referenz', menu: 'Klang/Referenz' });
  cmd('ref.clear', () => S.setRef(null), { label: 'Referenz entfernen', menu: 'Klang/Referenz', enabled: () => !!S.ref });
  cmd('layer.add', () => { if (!inEditor()) app.view('editor'); openAddLayer(bAddLayer); }, { label: 'Schicht hinzufügen …', keys: 'a', menu: 'Bearbeiten', enabled: () => S.patch.layers.length < LIMITS.layers });
  cmd('layer.duplicate', () => duplicateLayer(), { label: 'Schicht duplizieren', keys: 'mod+d', enabled: () => !!selLayer() && S.patch.layers.length < LIMITS.layers });
  // Entf/Rücktaste löschen nur, wenn der Fokus auf der Schichtenliste, der Summe, dem Kopf einer Karte oder dem Fenster selbst liegt –
  // nicht auf einem anderen Knopf im Feld (z. B. „Resonanz 1 entfernen“), einem Regler oder einem Textfeld.
  const deleteHere = () => {
    const a = document.activeElement;
    if (!a || a === document.body || a === app.win.el || !app.root.contains(a)) return true;
    if (a.closest('input, textarea, select, [contenteditable]')) return false;
    return !!a.closest('.sfx-ed-list, .sfx-ly.is-master, .sfx-card-h');
  };
  cmd('layer.delete', deleteSel, {
    label: () => (S.sel.fx >= 0 && chainOf(S.patch, S.sel.layer)?.[S.sel.fx] ? 'Baustein löschen' : 'Schicht löschen'),
    keys: 'delete, backspace', when: () => inEditor() && deleteHere(), enabled: canDelete,
  });
  cmd('new.preset', newFromPreset, { label: 'Aus Werksklang …' });
  cmd('new.random', newRandom, { label: 'Zufall aus Rubrik …' });

  // ======================================================================
  // Ereignisse
  // ======================================================================
  offs.push(S.on('patch', ({ reason, live, quiet }) => {
    if (reason === 'load') { clearCompare(); wave.range(); spec.range(); panelSig = ''; }
    else if (cmp.showing && !quiet) leaveStored();
    renderList();
    renderPanel();
    if (!live) paintPicture();
  }));
  offs.push(S.on('sel', () => { renderList(); renderPanel(); }));
  offs.push(S.on('result', () => {
    if (!cmp.showing) paintPicture(true);
    paintThumbs();
    if (!cmp.showing) scheduleMeasure();
  }));
  // Im Vergleich bleibt ein Wechsel der Variante beim gemerkten Stand (Auto spielt dann dessen Variante, siehe play)
  offs.push(S.on('variant', () => { paintPicture(); if (cmp.showing) scheduleMeasure(); }));
  offs.push(S.on('ref', () => { paintRef(); paintTools(); if (visible) { wave.set(shown(), { ref: S.ref || null }); scheduleMeasure(); } }));
  offs.push(app.on('pref', (key) => { if (key === 'spectro') applySpectro(); }));
  offs.push(app.on('view', (v) => { if (v !== 'editor') leaveStored(); }));
  offs.push(app.on('audition', () => { if (visible) wave.wake(); }));   // Abspielmarke nur verfolgen, solange etwas spielt

  // Design: Farben der kleinen Wellenformen
  const offTheme = onTheme(() => { TC = themeColors(); paintThumbs(); });

  // Schmal: rechte Spalte unter die Mitte (in den Rollbereich)
  let narrow = null;
  const ro = new ResizeObserver(() => {
    const w = el.clientWidth;
    if (!w) return;
    const n = w < 900;
    if (n === narrow) return;
    narrow = n;
    el.classList.toggle('is-narrow', n);
    if (n) scroller.append(side); else el.append(side);
    // In der schmalen Titelleiste ist kein Platz für die Werkzeuge der Schmiede: sie rücken in den Kopf des Bilds
    (n ? picTools : tools).append(tDice, tMutate, tCompare, tRef);
  });
  ro.observe(el);

  // Ziel (Paket X)
  let target = null;
  try { target = mountTarget(targetHost, app); } catch (err) {
    console.error('[sfx] Ziel', err);
    targetHost.append(h('h3', 'Ziel'), h('div.sfx-ed-hint.info', h('i', { html: icon('info') }), h('span', 'Das Feld „Ziel“ lässt sich gerade nicht laden.')));
  }

  applySpectro();
  paintRef();
  paintTools();
  paintCompare();

  return {
    /** Abspielen (Gerüst, siehe sfx.js): im Vergleich spielt der gemerkte Stand, sonst spielt das Gerüst den aktuellen Patch. */
    play(force) {
      if (!cmp.showing) return false;
      if (!force && P.playing()) P.stop(); else playStored();
      return true;
    },
    loop(on) {
      if (!cmp.showing) return false;
      if (on) playStored(); else P.stop();
      return true;
    },
    show() {
      if (dead) return;
      visible = true;
      el.hidden = false;
      TC = themeColors();
      renderList();
      renderPanel(dirty.panel);
      paintPicture();
      paintThumbs();
      scheduleMeasure();
    },
    hide() {
      visible = false;
      el.hidden = true;
      wave.set(shown(), { cursor: null });
    },
    focus() {
      const t = selLayer() ? rowOf(S.sel.layer) : S.sel.layer === 'master' ? masterRow : bAddLayer;
      (t || bAddLayer).focus({ preventScroll: true });
    },
    destroy() {
      if (dead) return;
      dead = true;
      visible = false;
      cmp.job++;
      offs.forEach((f) => { try { f(); } catch { /* egal */ } });
      ac.abort();
      clearTimeout(mTimer);
      clearTimeout(specTimer);
      cancelAnimationFrame(thumbRaf);
      offTheme();
      ro.disconnect();
      for (const c of ctrls) c.ed?.destroy?.();
      ctrls = [];
      wave.destroy();
      spec.destroy();
      try { target?.destroy?.(); } catch (err) { console.error(err); }
      for (const b of [tDice, tMutate, tCompare, tRef]) b.remove();
      el.remove();
    },
  };
}
