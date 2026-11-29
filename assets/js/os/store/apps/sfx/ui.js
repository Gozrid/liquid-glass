// ui.js — Klangschmiede: Bausteine der Oberfläche – Regler nach ParamDef, Pegel in dB, Segmente, Symbolknöpfe,
// Abschnitte, Zahlenformat, eigene Symbole, Farben des Designs (auch für die Zeichenflächen in views.js)
//
// Regler (param, dbParam): eine Zeile von 24 px, die selbst der Balken ist – Name links, Wert rechts, Füllung dahinter.
//   · Ziehen waagerecht verstellt relativ (ganze Breite = ganzer Bereich), mit Umschalt zehnmal feiner.
//     Ein Klick ohne Ziehen verstellt nichts (bei hundert Reglern auf der Seite verrutscht so nichts aus Versehen).
//   · Doppelklick auf den Wert: eintippen („1,2k“, „35 ms“, „−6“, „42 %“; ohne Einheit gilt die angezeigte).
//     Doppelklick auf den übrigen Balken: Vorgabe. Mausrad, solange der Regler den Fokus hat.
//   · Tastatur: ← → ↑ ↓ (Umschalt fein), Bild ↑/↓ grob, Pos1/Ende, Rücktaste/Entf = Vorgabe, Eingabe oder
//     eine Ziffer öffnet das Eintippen. Diese Tasten bleiben im Regler (stopPropagation); die Leertaste nicht.
//   · onInput(v) bei jeder Änderung, onCommit(v) am Ende (Loslassen, Taste, Eintippen, 250 ms nach dem Rad).
//   · el.value liest und setzt (ohne Ereignis), el.def ist die ParamDef.
// Einheiten: '%' bedeutet einen Anteil (0,42 → „42 %“); bei max > 1,5 gilt der Wert schon als Prozent.
// 'gain' (linearer Faktor) zeigt param() über dbParam in dB von −60 bis +12.

import { h, clamp } from '../../../../core/util.js';
import { icon } from '../../../../core/icons.js';
import { initSeg, initSwitch } from '../../../../core/controls.js';
import { style } from '../../../kit.js';

// ==========================================================================
// Zahlenformat (Anzeige mit Dezimalkomma, echtes Minuszeichen)
// ==========================================================================
const MINUS = '−';
const trim = (s) => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);
const de = (s) => s.replace('-', MINUS).replace('.', ',');
/** Zahl mit höchstens d Nachkommastellen (ohne Nullen am Ende), Dezimalkomma. */
const num = (v, d = 2) => (Number.isFinite(v) ? de(trim((Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d))) : '–');
/** Zahl mit genau d Nachkommastellen (für Achsen und Tabellen: Stellen bleiben stehen), Dezimalkomma. */
const fixed = (v, d = 0) => { const s = Math.abs(v).toFixed(d); return (v < 0 && Number(s) !== 0 ? MINUS : '') + s.replace('.', ','); };

export const fmt = {
  num,
  fixed,
  /** „440 Hz“, „65,4 Hz“, „1,25 kHz“, „12,5 kHz“ */
  hz(v) {
    const a = Math.abs(v);
    if (a >= 10000) return `${num(v / 1000, 1)} kHz`;
    if (a >= 1000) return `${num(v / 1000, 2)} kHz`;
    return `${num(v, a >= 100 ? 0 : a >= 10 ? 1 : 2)} Hz`;
  },
  /** „0,5 ms“, „2,5 ms“, „35 ms“, „1,25 s“ */
  s(v) {
    const a = Math.abs(v);
    if (a >= 1) return `${num(v, 2)} s`;
    const ms = v * 1000;
    return `${num(ms, a >= 0.01 ? 0 : a >= 0.001 ? 1 : 2)} ms`;
  },
  /** „−6,0 dB“, „+3,0 dB“, „0,0 dB“, „−∞ dB“ */
  db(v) {
    if (!Number.isFinite(v)) return v < 0 ? `${MINUS}∞ dB` : '–';
    const r = Math.round(v * 10) / 10;
    return `${r > 0 ? '+' : r < 0 ? MINUS : ''}${Math.abs(r).toFixed(1).replace('.', ',')} dB`;
  },
  /** Anteil → „42 %“, „51,9 %“ */
  pct(v) {
    return `${num(v * 100, 1)} %`;
  },
};
/** Linearer Faktor ↔ dB */
export const toDb = (g) => (g > 0 ? 20 * Math.log10(g) : -Infinity);
export const fromDb = (db) => (Number.isFinite(db) ? 10 ** (db / 20) : 0);

/**
 * Eingetippten Text lesen. unit: angezeigte Einheit des Reglers ('Hz', 'kHz', 's', 'ms', 'dB', '%', '×', '').
 * Liefert den Wert in der Grundeinheit (Hz, s, dB, Anteil) oder null.
 */
export function parseValue(text, unit) {
  const m = String(text).trim().replace(MINUS, '-').replace(/\s+/g, '').replace(',', '.')
    .match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-zµ%×x]*)$/i);
  if (!m) return null;
  let v = Number(m[1]);
  const suf = m[2].toLowerCase();
  if (!Number.isFinite(v)) return null;
  if (suf === 'k' || suf === 'khz') return v * 1000;
  if (suf === 'hz') return v;
  if (suf === 'ms') return v / 1000;
  if (suf === 's') return v;
  if (suf === '%') return v / 100;
  if (suf === 'db' || suf === 'x' || suf === '×') return v;
  if (suf) return null;
  // ohne Einheit: die angezeigte
  if (unit === 'kHz') v *= 1000;
  else if (unit === 'ms') v /= 1000;
  else if (unit === '%') v /= 100;
  return v;
}

// ==========================================================================
// Eigene Symbole (24er-Raster wie core/icons.js)
// ==========================================================================
const svg = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const dot = (x, y, r = 1.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
export const IC = {
  anvil: svg('<path d="M3.500 8.500h12c1.700 0 3.300-.400 5-1.200-.500 2.700-2.400 4.400-5 4.700v.800c0 1.100.800 2 2 2.300v2.400h-10v-2.400c1.200-.300 2-1.200 2-2.300V12c-3.500-.300-6-1.500-6-3.500z"/><path d="M5.500 20.500h13"/><path d="M8 1.800v2.400M5.800 3l1.300 1.300M10.200 3 8.900 4.300" stroke-width="1.500"/>'),
  dice: svg(`<rect x="4" y="4" width="16" height="16" rx="4"/>${dot(9, 9)}${dot(15, 15)}${dot(15, 9)}${dot(9, 15)}${dot(12, 12)}`),
  mutate: svg('<path d="M2.500 15.500c2.300-4.500 4.700-4.500 7 0s4.700 4.500 7 0"/><path d="M18.500 3l1 2.300 2.300 1-2.300 1-1 2.300-1-2.300-2.300-1 2.300-1z"/>'),
  loop: svg('<path d="M4 11.500V10a3.500 3.500 0 0 1 3.500-3.500H18"/><path d="M15 3.500l3 3-3 3"/><path d="M20 12.500V14a3.500 3.500 0 0 1-3.500 3.500H6"/><path d="M9 20.500l-3-3 3-3"/>'),
  solo: svg('<path d="M4.500 15v-2.500a7.500 7.500 0 0 1 15 0V15"/><rect x="3.500" y="14" width="4" height="6.500" rx="1.600"/><rect x="16.500" y="14" width="4" height="6.500" rx="1.600"/>'),
  mute: svg('<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4H4z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>'),
  speaker: svg('<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4H4z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a8 8 0 0 1 0 11"/>'),
  ref: svg('<path d="M2.500 12h2.500l2-5 3 10 3-8 2 5 1.500-2h5" stroke-dasharray="2.200 2.200"/>'),
  compare: svg('<path d="M4 8.500h14.500M15 5l3.500 3.500L15 12"/><path d="M20 15.500H5.500M9 12l-3.500 3.500L9 19"/>'),
  layer: svg('<rect x="4" y="4" width="16" height="4.500" rx="1.500"/><rect x="4" y="10" width="16" height="4.500" rx="1.500"/><path d="M4 18.500h16"/>'),
  chain: svg('<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>'),
  export: svg('<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500"/><path d="M5 13v5.500A1.500 1.500 0 0 0 6.500 20h11a1.500 1.500 0 0 0 1.500-1.500V13"/>'),
  crosshair: svg('<circle cx="12" cy="12" r="7"/><path d="M12 2.500v5M12 16.500v5M2.500 12h5M16.500 12h5"/>'),
  room: svg('<path d="M3.500 20V9.500L12 4l8.500 5.500V20"/><path d="M8 20v-5a4 4 0 0 1 8 0v5"/>'),
  distance: svg(`${dot(5, 12, 2)}<path d="M10 8.500a5 5 0 0 1 0 7M14 6a8.500 8.500 0 0 1 0 12M18 3.500a12 12 0 0 1 0 17"/>`),
  direct: svg('<path d="M3 12h11M10.500 7.500 15 12l-4.500 4.500"/><path d="M19.500 5v14"/>'),
  spectro: svg('<path d="M4 20V4"/><path d="M8 17v-4M12 17V8M16 17v-6M20 17v-9"/><path d="M4 20h16"/>'),
  grip: svg(`${dot(9, 6)}${dot(15, 6)}${dot(9, 12)}${dot(15, 12)}${dot(9, 18)}${dot(15, 18)}`),
  sum: svg('<path d="M17.500 5H6.500l6 7-6 7h11"/>'),
  auto: svg('<path d="M13 2.500L5 13.500h6l-1 8 8-11h-6z"/>'),
  meter: svg('<path d="M5 20v-6M9.500 20V9M14 20v-8M18.500 20V5"/>'),
};

/** Symbol als SVG-Text: Schlüssel aus IC, Name aus core/icons.js oder schon SVG-Text. */
export const iconSvg = (name) => (String(name).startsWith('<svg') ? name : IC[name] || icon(name));
const ico = iconSvg;

// ==========================================================================
// Farben des Designs (für Zeichenflächen; views.js liest sie hier)
// ==========================================================================
const TOKENS = { fg: '--fg', fg2: '--fg-2', fg3: '--fg-3', fg4: '--fg-4', line: '--line', well: '--well', raise: '--raise', raise2: '--raise-2', solid: '--solid',
  accent: '--accent', amber: '--c-amber', coral: '--c-coral', violet: '--c-violet', cyan: '--c-cyan', mint: '--c-mint', mono: '--mono', font: '--font' };
/** Rückfall, falls eine Variable (noch) nicht gesetzt ist – Werte des dunklen Designs. */
const FALLBACK = { fg: '#f4f6ff', fg2: 'rgba(244,246,255,.74)', fg3: 'rgba(244,246,255,.6)', fg4: 'rgba(244,246,255,.3)', line: 'rgba(255,255,255,.11)', well: 'rgba(0,0,0,.26)',
  raise: 'rgba(255,255,255,.07)', raise2: 'rgba(255,255,255,.12)', solid: '#12142a', accent: '#ff6a3d', amber: '#ffb65c', coral: '#ff5d6c', violet: '#a06bff', cyan: '#45c8ff', mint: '#3fe0b0',
  mono: 'ui-monospace, Menlo, monospace', font: 'system-ui, sans-serif' };
/**
 * Farben aus den CSS-Variablen am Element (hell und dunkel) → { fg, fg2, fg3, fg4, line, well, raise, raise2, solid, accent, amber, coral,
 * violet, cyan, mint, mono, font, light, dark, halo (Grund für Beschriftungen auf Zeichenflächen), layers: [6] }
 */
export function themeColors(el = document.documentElement) {
  const cs = getComputedStyle(el);
  const c = {};
  for (const [k, n] of Object.entries(TOKENS)) c[k] = cs.getPropertyValue(n).trim() || FALLBACK[k];
  c.light = document.documentElement.dataset.theme === 'light';
  c.dark = !c.light;
  c.halo = c.light ? 'rgba(240,243,255,.78)' : 'rgba(5,6,15,.55)';
  c.layers = [c.amber, c.coral, c.violet, c.cyan, c.mint, c.accent];
  return c;
}
/** Farbe der Schicht i als CSS-Ausdruck (der Reihe nach amber, coral, violet, cyan, mint, accent). */
export const layerColor = (i) => ['var(--c-amber)', 'var(--c-coral)', 'var(--c-violet)', 'var(--c-cyan)', 'var(--c-mint)', 'var(--accent)'][((i % 6) + 6) % 6];

// ==========================================================================
// Stile
// ==========================================================================
style('sfx-ui', `
.sfx-p { --t: 0; --o: 0; position: relative; display: flex; align-items: center; gap: 8px; height: 24px; min-width: 0; padding: 0 8px;
  border-radius: 6px; background: var(--well); box-shadow: inset 0 0 0 .5px var(--line); overflow: hidden;
  font-size: 11.5px; line-height: 1; color: var(--fg-2); cursor: ew-resize; touch-action: none; user-select: none; -webkit-user-select: none; outline: 0; }
.sfx-p::before { content: ""; position: absolute; top: 0; bottom: 0; left: calc(min(var(--t), var(--o)) * 100%); width: calc(max(var(--t) - var(--o), var(--o) - var(--t)) * 100%);
  background: color-mix(in srgb, var(--accent) 34%, transparent); pointer-events: none; }
.sfx-p::after { content: ""; position: absolute; top: 3px; bottom: 3px; left: calc(var(--t) * 100% - 1px); width: 2px; border-radius: 2px; background: var(--accent); opacity: .9; pointer-events: none; }
.sfx-p:hover { background: color-mix(in srgb, var(--well) 70%, var(--raise)); }
.sfx-p:focus-visible { box-shadow: inset 0 0 0 1.5px var(--accent); }
.sfx-p.is-drag { cursor: ew-resize; }
.sfx-p.is-off::before, .sfx-p.is-off::after { opacity: 0; }
.sfx-p > span { position: relative; z-index: 1; pointer-events: none; white-space: nowrap; }
.sfx-p .n { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
.sfx-p .v { flex: none; font-family: var(--mono); font-size: 11px; font-variant-numeric: tabular-nums; color: var(--fg); pointer-events: auto; cursor: text; }
.sfx-p.is-off .v { color: var(--fg-3); }
.sfx-p input { position: relative; z-index: 2; width: 9em; min-width: 0; height: 18px; margin-right: -4px; padding: 0 5px; border: 0; outline: 0; border-radius: 4px;
  background: var(--solid); color: var(--fg); box-shadow: inset 0 0 0 1.5px var(--accent); font: 11px var(--mono); text-align: right; cursor: text; user-select: text; -webkit-user-select: text; }
.sfx-p.is-bad input { box-shadow: inset 0 0 0 1.5px #e5484d; }

.sfx-pr { display: flex; align-items: center; gap: 8px; height: 24px; min-width: 0; padding: 0 2px 0 8px; font-size: 11.5px; font-weight: 600; color: var(--fg-2); }
.sfx-pr > .n { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sfx-pr select { flex: 0 1 auto; min-width: 0; max-width: 62%; height: 22px; padding: 0 4px; border: 0; outline: 0; border-radius: 6px;
  background: var(--well); color: var(--fg); box-shadow: inset 0 0 0 .5px var(--line); font-size: 11.5px; font-weight: 500; cursor: pointer; }
.sfx-pr select:focus-visible { box-shadow: inset 0 0 0 1.5px var(--accent); }
.sfx-pr .gswitch { --w: 30px; --h: 18px; }
.sfx-pr .gswitch i { top: 2px; left: 2px; height: calc(var(--h) - 4px); width: calc(var(--h) - 2px); }
.sfx-pr .gswitch[aria-checked="true"] i { transform: translateX(calc(var(--w) - var(--h) - 2px)); }
.sfx-pr .sfx-list { font: 11px var(--mono); color: var(--fg-3); }

.sfx-sec { display: grid; gap: 4px; min-width: 0; }
.sfx-sec + .sfx-sec { margin-top: 10px; }
.sfx-sec-h { display: flex; align-items: center; gap: 6px; min-height: 20px; padding: 0 2px; font-size: 10.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--fg-3); }

.sfx-seg.gseg { padding: 2px; }
.sfx-seg.gseg button { padding: .28em .7em; font-size: 11.5px; }
.sfx-seg.gseg .ind { top: 2px; bottom: 2px; }
.tool.sfx-ib { width: 26px; height: 26px; }
.tool.sfx-ib .ico { width: 16px; height: 16px; }
.tool.sfx-ib[aria-pressed="true"] { background: var(--accent); color: #fff; }
`);

// ==========================================================================
// Regler
// ==========================================================================
const Z = 0.04;   // Anteil des Balkens für die Stellung „aus“ (zero)

/**
 * Allgemeiner Regler. spec: { label, value, def, toT(v), fromT(t), format(v), parse(text, v), unitOf(v), snap(v), stepV?, off?(v), origin? }
 * Liefert ein Element .sfx-p mit role="slider".
 */
function slider(spec, { onInput, onCommit } = {}) {
  const nameEl = h('span.n', spec.label || '');
  const valEl = h('span.v');
  const el = h('div.sfx-p', { tabIndex: 0, role: 'slider', 'aria-label': spec.label || 'Wert', 'aria-valuemin': spec.ariaMin, 'aria-valuemax': spec.ariaMax, title: spec.title || '' }, nameEl, valEl);
  let value = spec.value;
  let editing = null;
  el.style.setProperty('--o', spec.origin || 0);

  const paint = () => {
    const t = clamp(spec.toT(value), 0, 1);
    el.style.setProperty('--t', t.toFixed(4));
    const text = spec.format(value);
    if (!editing) valEl.textContent = text;
    el.classList.toggle('is-off', !!spec.off?.(value));
    el.setAttribute('aria-valuenow', Number.isFinite(value) ? String(+value.toFixed(6)) : '0');
    el.setAttribute('aria-valuetext', text);
  };
  const set = (v, fire) => {
    v = spec.snap(v);
    if (Object.is(v, value) || v === value) return false;
    value = v;
    paint();
    if (fire) onInput?.(value);
    return true;
  };
  const commit = () => onCommit?.(value);
  Object.defineProperty(el, 'value', { get: () => value, set: (v) => { value = spec.snap(Number(v)); paint(); } });
  el.def = spec.paramDef || null;

  // ---------- Ziehen ----------
  let drag = null;
  el.addEventListener('pointerdown', (e) => {
    if ((e.button && e.pointerType === 'mouse') || editing) return;
    e.preventDefault();
    el.focus({ preventScroll: true });
    try { el.setPointerCapture(e.pointerId); } catch { /* egal */ }
    drag = { x: e.clientX, t: clamp(spec.toT(value), 0, 1), fine: e.shiftKey, start: value, moved: false, w: Math.max(60, el.clientWidth) };
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (e.shiftKey !== drag.fine) { drag.t = clamp(spec.toT(value), 0, 1); drag.x = e.clientX; drag.fine = e.shiftKey; }
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 3) return;
    if (!drag.moved) { drag.moved = true; drag.x = e.clientX; el.classList.add('is-drag'); return; }
    set(spec.fromT(clamp(drag.t + (dx / drag.w) * (drag.fine ? 0.1 : 1), 0, 1)), true);
  });
  const end = () => {
    if (!drag) return;
    const changed = drag.moved && value !== drag.start;
    drag = null;
    el.classList.remove('is-drag');
    if (changed) commit();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);

  // ---------- Doppelklick: Wert eintippen oder Vorgabe ----------
  el.addEventListener('dblclick', (e) => {
    if (editing) return;
    // Zeigerfang lenkt den Doppelklick auf den Regler selbst: nach der Lage entscheiden
    const r = valEl.getBoundingClientRect();
    if (e.clientX >= r.left - 4 && e.clientX <= r.right + 4) startEdit();
    else if (set(spec.def, true)) commit();
  });
  function startEdit(first = null) {
    if (editing) return;
    const unit = spec.unitOf(value);
    const input = h('input', { type: 'text', spellcheck: false, autocomplete: 'off', 'aria-label': `${spec.label || 'Wert'} eingeben`, value: first ?? spec.editText(value) });
    editing = input;
    valEl.hidden = true;
    el.append(input);
    input.focus();
    if (first == null) input.select();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      if (ok) {
        const v = spec.parse(input.value, unit);
        if (v == null || !Number.isFinite(v)) { el.classList.add('is-bad'); input.focus(); return; }
        if (set(v, true)) commit();
      }
      done = true;
      editing = null;
      el.classList.remove('is-bad');
      input.remove();
      valEl.hidden = false;
      paint();
      el.focus({ preventScroll: true });
    };
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
    });
    input.addEventListener('input', () => el.classList.remove('is-bad'));
    input.addEventListener('blur', () => finish(!el.classList.contains('is-bad')) || finish(false));
    input.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    input.addEventListener('dblclick', (ev) => ev.stopPropagation());
  }
  el.edit = () => startEdit();

  // ---------- Tastatur ----------
  const nudge = (dir, mode) => {
    if (spec.stepV && mode !== 'coarse-t') {
      const k = mode === 'coarse' ? 10 : 1;
      const base = spec.off?.(value) ? spec.fromT(dir > 0 ? Z : 0) : value + dir * spec.stepV * k;
      return set(base, true);
    }
    const dt = mode === 'fine' ? 0.001 : mode === 'coarse' ? 0.1 : 0.01;
    let t = clamp(spec.toT(value), 0, 1) + dir * dt;
    // aus der Stellung „aus“ heraus genau auf das Minimum, und von dort zurück
    if (spec.hasZero) {
      if (spec.off(value) && dir > 0) t = Z;
      else if (dir < 0 && t < Z) t = 0;
    }
    return set(spec.fromT(clamp(t, 0, 1)), true);
  };
  el.addEventListener('keydown', (e) => {
    if (editing || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    let handled = true;
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 1, PageDown: -1 }[k];
    if (dir) { if (nudge(dir, k.startsWith('Page') ? 'coarse' : e.shiftKey ? 'fine' : 'step')) commit(); }
    else if (k === 'Home') { if (set(spec.fromT(0), true)) commit(); }
    else if (k === 'End') { if (set(spec.fromT(1), true)) commit(); }
    else if (k === 'Backspace' || k === 'Delete') { if (set(spec.def, true)) commit(); }
    else if (k === 'Enter') startEdit();
    else if (/^[0-9,.\-−]$/.test(k)) startEdit(k);
    else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  });

  // ---------- Mausrad: nur mit Fokus (sonst rollt die Seite) ----------
  let wheelTimer = 0;
  const onWheel = (e) => {
    if (editing || drag) return;
    const d = e.deltaY || e.deltaX;
    if (!d) return;
    e.preventDefault();
    if (nudge(d < 0 ? 1 : -1, e.shiftKey ? 'fine' : 'step')) {
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(commit, 250);
    }
  };
  el.addEventListener('focus', () => el.addEventListener('wheel', onWheel, { passive: false }));
  el.addEventListener('blur', () => { el.removeEventListener('wheel', onWheel); if (wheelTimer) { clearTimeout(wheelTimer); wheelTimer = 0; commit(); } });

  paint();
  return el;
}

/** Abbildung Wert ↔ Stellung 0…1 für lin/log, mit Stellung „aus“ (0 unter min). */
function mapping(def) {
  const min = Number(def.min), max = Number(def.max);
  const log = def.scale === 'log' && min > 0 && max > min;
  const hasZero = !!def.zero && min > 0;
  const base = (v) => (log ? Math.log(clamp(v, min, max) / min) / Math.log(max / min) : (clamp(v, min, max) - min) / (max - min || 1));
  const unbase = (t) => (log ? min * (max / min) ** t : min + t * (max - min));
  if (!hasZero) return { toT: base, fromT: unbase, hasZero };
  return {
    hasZero,
    toT: (v) => (v === 0 || v < min * 0.5 ? 0 : Z + (1 - Z) * base(v)),
    fromT: (t) => (t < Z / 2 ? 0 : unbase(clamp((t - Z) / (1 - Z), 0, 1))),
  };
}

/** Rasterung: int ganzzahlig, step auf Vielfache, sonst auf sinnvolle Stellen (vier gültige Ziffern). */
function snapper(def) {
  const step = Number(def.step) || (def.kind === 'int' ? 1 : 0);
  const min = Number(def.min), max = Number(def.max);
  return (v) => {
    if (!Number.isFinite(v)) v = Number(def.def) || 0;
    if (def.zero && min > 0 && (v === 0 || v < min * 0.5)) return 0;
    v = clamp(v, min, max);
    if (step) v = clamp(Math.round((v - min) / step) * step + min, min, max);
    else if (v !== 0) { const p = 10 ** (3 - Math.floor(Math.log10(Math.abs(v)))); v = Math.round(v * p) / p; }
    return +v.toFixed(10);
  };
}

/** Anzeige eines Werts nach ParamDef. */
export function formatParam(def, v) {
  if (def.zero && v === 0) return def.zero;
  if (def.kind === 'enum') return (def.options || []).find(([x]) => x === v)?.[1] ?? String(v);
  if (def.kind === 'bool') return v ? 'an' : 'aus';
  switch (def.unit) {
    case 'Hz': return fmt.hz(v);
    case 's': return fmt.s(v);
    case 'dB': return fmt.db(v);
    case '%': return Number(def.max) > 1.5 ? `${num(v, 1)} %` : fmt.pct(v);
    case '×': return `${num(v, v >= 10 ? 1 : 2)} ×`;
    default: return def.kind === 'int' ? num(v, 0) : num(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : Math.abs(v) >= 1 ? 2 : 3);
  }
}
/** Angezeigte Einheit (für das Eintippen ohne Einheit). */
function unitShown(def, v) {
  if (def.unit === 'Hz') return Math.abs(v) >= 1000 ? 'kHz' : 'Hz';
  if (def.unit === 's') return Math.abs(v) >= 1 ? 's' : 'ms';
  if (def.unit === '%') return Number(def.max) > 1.5 ? '' : '%';
  return def.unit || '';
}
/** Text zum Bearbeiten: wie angezeigt, ohne Einheit. */
function editText(def, v) {
  if (def.zero && v === 0) return '0';
  return formatParam(def, v).replace(/\s*(kHz|Hz|ms|s|dB|%|×)$/, '').replace(MINUS, '-').replace(/^\+/, '');
}

/**
 * Regler nach ParamDef: lin/log, Einheit, „aus“ bei zero, enum als Auswahl, bool als Schalter, gain in dB.
 * modes/points/taps zeigen nur die Zahl der Zeilen – dafür gibt es envEditor, modesEditor, tapsEditor (views.js).
 */
export function param(def, value, { onInput, onCommit, label } = {}) {
  const name = label ?? def.label ?? '';
  if (def.kind === 'gain') return dbParam(value, { onInput, onCommit, label: name, def: def.def });
  if (def.kind === 'enum') {
    const sel = h('select', { 'aria-label': name }, (def.options || []).map(([v, text]) => h('option', { value: String(v) }, text)));
    const opts = def.options || [];
    const row = h('label.sfx-pr', h('span.n', name), sel);
    const read = () => opts.find(([v]) => String(v) === sel.value)?.[0];
    sel.value = String(value ?? def.def);
    sel.addEventListener('change', () => { const v = read(); onInput?.(v); onCommit?.(v); });
    Object.defineProperty(row, 'value', { get: read, set: (v) => { sel.value = String(v); } });
    row.def = def;
    return row;
  }
  if (def.kind === 'bool') {
    const sw = initSwitch(h('button.gswitch', { type: 'button', 'aria-label': name, 'aria-checked': String(!!(value ?? def.def)) }));
    const row = h('div.sfx-pr', h('span.n', name), sw);
    sw.addEventListener('change', (e) => { e.stopPropagation(); onInput?.(sw.checked); onCommit?.(sw.checked); });
    row.addEventListener('click', (e) => { if (e.target === row || e.target.classList.contains('n')) sw.click(); });
    Object.defineProperty(row, 'value', { get: () => sw.checked, set: (v) => { sw.checked = !!v; } });
    row.def = def;
    return row;
  }
  if (def.kind === 'modes' || def.kind === 'points' || def.kind === 'taps') {
    const out = h('span.sfx-list');
    const row = h('div.sfx-pr', h('span.n', name), out);
    let v = value;
    const paint = () => { out.textContent = `${Array.isArray(v) ? v.length : 0} Zeilen`; };
    Object.defineProperty(row, 'value', { get: () => v, set: (x) => { v = x; paint(); } });
    row.def = def;
    paint();
    return row;
  }
  const m = mapping(def);
  const snap = snapper(def);
  const min = Number(def.min), max = Number(def.max);
  const step = Number(def.step) || (def.kind === 'int' ? 1 : 0);
  return slider({
    label: name, value: snap(Number(value ?? def.def)), def: snap(Number(def.def)), paramDef: def,
    toT: m.toT, fromT: m.fromT, hasZero: m.hasZero, snap,
    stepV: step || 0,
    off: (v) => !!def.zero && v === 0,
    origin: min < 0 && max > 0 && def.scale !== 'log' ? m.toT(0) : 0,
    ariaMin: def.zero && min > 0 ? 0 : min, ariaMax: max,
    format: (v) => formatParam(def, v),
    unitOf: (v) => unitShown(def, v),
    editText: (v) => editText(def, v),
    parse: (text, unit) => {
      if (def.zero && /^(0|aus|off|-)$/i.test(String(text).trim())) return 0;
      const v = parseValue(text, unit);
      return v == null ? null : v;
    },
  }, { onInput, onCommit });
}

/** Linearer Faktor (0…), angezeigt in dB von min bis max; ganz links = −∞ (Faktor 0). */
export function dbParam(value, { min = -60, max = 12, onInput, onCommit, label = 'Pegel', def = 1 } = {}) {
  const span = max - min;
  const toT = (g) => (g <= 0 ? 0 : clamp((toDb(g) - min) / span, 0, 1));
  const fromT = (t) => (t <= 0.002 ? 0 : fromDb(min + t * span));
  const snap = (g) => {
    if (!Number.isFinite(g) || g <= 0) return 0;
    const db = clamp(Math.round(toDb(g) * 10) / 10, min, max);
    return db <= min ? 0 : +fromDb(db).toPrecision(6);
  };
  return slider({
    label, value: snap(Number(value ?? def)), def: snap(def), toT, fromT, snap,
    off: (g) => g <= 0, ariaMin: min, ariaMax: max, origin: 0,
    format: (g) => fmt.db(toDb(g)),
    unitOf: () => 'dB',
    editText: (g) => (g <= 0 ? String(min) : (Math.round(toDb(g) * 10) / 10).toString()),
    parse: (text) => {
      const s = String(text).trim();
      if (/^(-?inf|−∞|-∞|aus)$/i.test(s)) return 0;
      const db = parseValue(s, 'dB');
      return db == null ? null : db <= min ? 0 : fromDb(Math.min(db, max));
    },
  }, { onInput, onCommit });
}

// ==========================================================================
// Weitere Bausteine
// ==========================================================================
/** Segment-Auswahl (.gseg). options: [[wert, text], …] oder ['text', …]. el.value liest und setzt (ohne Ereignis). */
export function seg(options, value, onChange, label = '') {
  const opts = options.map((o) => (Array.isArray(o) ? o : [o, String(o)]));
  const el = h('div.gseg.sfx-seg', { 'aria-label': label },
    opts.map(([v, text], i) => h('button', { type: 'button', dataset: { i }, 'aria-selected': String(v === value) }, text)));
  initSeg(el);
  el.addEventListener('change', (e) => { e.stopPropagation(); onChange?.(opts[e.detail.index][0]); });
  Object.defineProperty(el, 'value', {
    get: () => opts[el.index]?.[0],
    set: (v) => { const i = opts.findIndex(([x]) => x === v); if (i >= 0 && i !== el.index) el.select(i, false); },
  });
  return el;
}

/** Symbolknopf .tool mit aria-label; icon = Name aus core/icons.js, Schlüssel aus IC oder SVG-Text. */
export function iconBtn(name, label, onClick, cls = '') {
  return h(`button.tool.sfx-ib${cls ? `.${cls.split(/\s+/).join('.')}` : ''}`, { type: 'button', 'aria-label': label, title: label, html: ico(name), onclick: onClick });
}

/** Abschnitt mit Überschrift (ohne schweren Rahmen). title darf ein Element sein (z. B. mit Knöpfen). */
export function section(title, ...kids) {
  return h('section.sfx-sec', title ? h('h3.sfx-sec-h', title) : null, ...kids);
}
