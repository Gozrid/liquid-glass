// views.js — Zeichenflächen der Klangschmiede: Wellenform, Spektrogramm, Spektrum, Pegel, kleine Wellenform,
// Editoren für Hüllkurven-Punkte, Resonanzen und Echos
//
// Jede Ansicht: (host, opts) → { set(…), destroy(), el }. Sie hängt ein eigenes Element .sfxv in host, das host ganz
// ausfüllt (host gibt die Höhe vor; sonst gilt eine Mindesthöhe). Zeichnen mit devicePixelRatio, Farben aus den
// CSS-Variablen; Größe (ResizeObserver) und Design (data-theme, Akzentfarbe am <html>) werden verfolgt.
// set() zeichnet nie sofort: gezeichnet wird im nächsten Bild, schwere Rechnungen (Spektrogramm, Spektrum) danach,
// und nur für den jüngsten Stand.

import { h } from '../../../../core/util.js';
import { icon } from '../../../../core/icons.js';
import { style } from '../../../kit.js';
import { spectrogram, spectrum } from './dsp.js';

style('sfx-views', `
.sfxv { position: relative; display: block; width: 100%; height: 100%; min-height: var(--sfxv-min, 80px); border-radius: 10px; background: var(--well); overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; }
.sfxv > canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
.sfxv:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.sfxv.is-meter { border-radius: 4px; }
.sfxv.is-wave, .sfxv.is-env { cursor: crosshair; }
.sfxv.is-wave.is-zoomed { cursor: grab; }
.sfxv.is-grab { cursor: grabbing !important; }
.sfxv.is-env.is-over { cursor: grab; }
.sfxv-tab { display: grid; gap: 2px; font-size: 12px; }
.sfxv-tab .hd, .sfxv-tab .rw { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)) 24px; gap: 4px; align-items: center; }
.sfxv-tab .hd { padding: 0 2px 2px; color: var(--fg-3); font-size: 11px; font-weight: 600; }
.sfxv-tab .hd span { padding-left: 8px; }
.sfxv-tab .hd em { font-style: normal; font-weight: 500; color: var(--fg-4); }
.sfxv-tab input { width: 100%; height: 24px; padding: 0 8px; border-radius: 7px; font: 12px/24px var(--mono); font-variant-numeric: tabular-nums; text-align: right; }
.sfxv-tab input[aria-invalid="true"] { box-shadow: inset 0 0 0 1.5px var(--c-coral); }
.sfxv-tab .del { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 7px; background: none; color: var(--fg-3); }
.sfxv-tab .del:hover:not(:disabled) { background: var(--raise); color: var(--fg); }
.sfxv-tab .del:disabled { opacity: .3; }
.sfxv-tab .del .ico { width: 13px; height: 13px; }
.sfxv-tab .ft { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 4px; }
.sfxv-tab .add { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 10px 0 7px; border: 0; border-radius: 7px; background: var(--raise); color: var(--fg-2); font-size: 12px; font-weight: 600; }
.sfxv-tab .add:hover:not(:disabled) { background: var(--raise-2); color: var(--fg); }
.sfxv-tab .add:disabled { opacity: .4; }
.sfxv-tab .add .ico { width: 13px; height: 13px; }
.sfxv-tab .cnt { font: 11px var(--mono); font-variant-numeric: tabular-nums; color: var(--fg-4); }
`);

// ---------------------------------------------------------------------------
// Farben, Design, Zahlen
// ---------------------------------------------------------------------------
const TOKENS = { fg: '--fg', fg2: '--fg-2', fg3: '--fg-3', fg4: '--fg-4', line: '--line', well: '--well', accent: '--accent', amber: '--c-amber', coral: '--c-coral', violet: '--c-violet', cyan: '--c-cyan', mint: '--c-mint', solid: '--solid', mono: '--mono' };
const FALLBACK = { fg: '#f4f6ff', fg2: 'rgba(244,246,255,.74)', fg3: 'rgba(244,246,255,.6)', fg4: 'rgba(244,246,255,.3)', line: 'rgba(255,255,255,.11)', well: 'rgba(0,0,0,.26)', accent: '#ff6a3d', amber: '#ffb65c', coral: '#ff5d6c', violet: '#a06bff', cyan: '#45c8ff', mint: '#3fe0b0', solid: '#12142a', mono: 'ui-monospace, Menlo, monospace' };
/** Farben aus den CSS-Variablen am Element (hell und dunkel). */
function readColors(el = document.documentElement) {
  const cs = getComputedStyle(el), C = {};
  for (const [k, v] of Object.entries(TOKENS)) C[k] = cs.getPropertyValue(v).trim() || FALLBACK[k];
  C.light = document.documentElement.dataset.theme === 'light';
  C.halo = C.light ? 'rgba(240,243,255,.78)' : 'rgba(5,6,15,.55)';
  return C;
}
let rootColors = null;
const themeSubs = new Set();
let themeObs = null;
/** Meldet fn bei jedem Wechsel des Designs oder der Akzentfarbe an; → abmelden. Ein Beobachter für alle Ansichten. */
function onTheme(fn) {
  themeSubs.add(fn);
  if (!themeObs) {
    themeObs = new MutationObserver(() => { rootColors = null; for (const f of [...themeSubs]) f(); });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
  }
  return () => { themeSubs.delete(fn); if (!themeSubs.size && themeObs) { themeObs.disconnect(); themeObs = null; } };
}

const MINUS = '−', NB = ' ';
/** Zahl deutsch: Dezimalkomma, echtes Minuszeichen. */
function num(v, d = 0) {
  const s = Math.abs(v).toFixed(d);
  return (v < 0 && Number(s) !== 0 ? MINUS : '') + s.replace('.', ',');
}
const decimals = (step) => (step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step) - 1e-9)));
/** Beschriftung einer Zeitmarke; unit 's' oder 'ms', step bestimmt die Nachkommastellen. */
function fmtTime(t, step, unit) {
  if (Math.abs(t) < step * 1e-6) return '0';
  return unit === 's' ? `${num(t, decimals(step))}${NB}s` : `${num(t * 1000, decimals(step * 1000))}${NB}ms`;
}
const fmtHz = (f) => (f >= 1000 ? `${num(f / 1000, f % 1000 ? 1 : 0)}${NB}kHz` : `${num(f, 0)}${NB}Hz`);
/** Schöne Schrittweite (1, 2, 5 · 10^k) für mindestens minPx Abstand. */
function niceStep(span, px, minPx) {
  const raw = (span * minPx) / Math.max(1, px), p = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const db = (v) => (v > 1e-10 ? 20 * Math.log10(v) : -200);

/** Verlauf --grad (100°, nahezu waagerecht) auf eine Breite. */
function gradient(ctx, C, x0, x1, alpha = 1) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  const stops = [[0, C.amber], [0.36, C.coral], [0.7, C.violet], [1, C.cyan]];
  for (const [o, c] of stops) {
    const col = C.light ? mix(c, C.fg, 0.2) : c;
    g.addColorStop(o, alpha < 1 ? withAlpha(col, alpha) : col);
  }
  return g;
}
/** Farbe a zu einem Anteil k mit b mischen (deckend). */
function mix(a, b, k) { const x = rgba(a), y = rgba(b); return `rgb(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(x[1] + (y[1] - x[1]) * k)},${Math.round(x[2] + (y[2] - x[2]) * k)})`; }
/** Farbe als [r, g, b, a] (hex oder rgb/rgba). */
function rgba(c) {
  c = c.trim();
  if (c[0] === '#') {
    const x = c.length <= 4 ? c.slice(1).split('').map((d) => d + d).join('') : c.slice(1, 7);
    return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16), 1];
  }
  const m = c.match(/[\d.]+/g) || [0, 0, 0];
  return [+m[0], +m[1], +m[2], m[3] != null ? +m[3] : 1];
}
const withAlpha = (c, a) => { const [r, g, b, a0] = rgba(c); return `rgba(${r},${g},${b},${a0 * a})`; };

/** Text auf einem kleinen, halb deckenden Schild (lesbar auf jedem Untergrund, auf leerem Grund kaum zu sehen). */
function label(ctx, C, text, x, y, { align = 'left', color = C.fg3, size = 10 } = {}) {
  ctx.font = `${size}px ${C.mono}`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  const w = ctx.measureText(text).width, x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = C.halo;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x0 - 3, y - size * 0.82, w + 6, size * 1.12, 3); else ctx.rect(x0 - 3, y - size * 0.82, w + 6, size * 1.12);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------------------
// Grundgerüst einer Zeichenfläche
// ---------------------------------------------------------------------------
function surface(host, { cls, min = 80, label: aria = '', focus = false, role = 'img' }) {
  const ac = new AbortController();
  const el = h(`div.sfxv.${cls}`, { style: { '--sfxv-min': `${min}px` }, role, 'aria-label': aria, tabIndex: focus ? 0 : -1 });
  if (!focus) el.removeAttribute('tabindex');
  const cv = h('canvas', { 'aria-hidden': 'true' });
  el.append(cv);
  host.append(el);
  const s = {
    el, cv, ctx: cv.getContext('2d'), w: 0, h: 0, dpr: 1, C: readColors(el), signal: ac.signal, raf: 0, dirty: true, dead: false,
    draw: () => {}, onTheme: null,
    /** Größe übernehmen; → true, wenn sichtbar */
    fit() {
      const w = el.clientWidth, hh = el.clientHeight;
      const dpr = Math.min(3, globalThis.devicePixelRatio || 1);
      if (!w || !hh) { s.w = s.h = 0; return false; }
      const W = Math.round(w * dpr), H = Math.round(hh * dpr);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; s.resized = true; }
      s.w = w; s.h = hh; s.dpr = dpr;
      return true;
    },
    invalidate() { s.dirty = true; if (!s.raf && !s.dead) s.raf = requestAnimationFrame(s.frame); },
    frame() { s.raf = 0; if (s.dead || !s.dirty) return; s.dirty = false; if (s.fit()) s.draw(); },
    /** sofort zeichnen (für Prüfungen und Ausgabe) */
    now() { s.dirty = false; if (s.fit()) s.draw(); },
  };
  const ro = new ResizeObserver(() => s.invalidate());
  ro.observe(el);
  const offTheme = onTheme(() => { s.C = readColors(el); s.onTheme?.(); s.invalidate(); });
  s.destroy = () => {
    if (s.dead) return;
    s.dead = true;
    cancelAnimationFrame(s.raf);
    ro.disconnect(); offTheme(); ac.abort();
    el.remove();
  };
  s.invalidate();
  return s;
}

/** Senkrechte Zeitraster und Beschriftung; liefert nichts. */
function timeAxis(ctx, C, { t0, t1, x0, w, top, bottom, labels = true, dpr }) {
  const span = t1 - t0;
  if (span <= 0) return;
  const step = niceStep(span, w, 74);
  const unit = t1 >= 1 && step >= 0.1 ? 's' : 'ms';
  ctx.fillStyle = C.line;
  const first = Math.ceil(t0 / step - 1e-9);
  for (let k = first; k * step <= t1 + 1e-12; k++) {
    const t = k * step, x = x0 + ((t - t0) / span) * w;
    const xs = Math.round(x * dpr) / dpr;
    ctx.fillRect(xs, top, 1 / dpr, bottom - top);
    if (labels) {
      const text = fmtTime(t, step, unit);
      ctx.font = `10px ${C.mono}`;
      const tw = ctx.measureText(text).width;
      if (xs + 3 + tw > x0 + w - 2) continue;
      label(ctx, C, text, xs + 3, bottom - 3, { size: 10 });
    }
  }
}

// ---------------------------------------------------------------------------
// Wellenform
// ---------------------------------------------------------------------------
/**
 * Wellenform mit Referenz als blassem Schatten und Abspielmarke.
 * set({ ch, sr } | null, { ref, cursor }) – ref: { ch, sr } oder null; cursor: () => Sekunden oder null, wird je Bild gefragt.
 *   Fehlt ref bzw. cursor in den Optionen, bleibt der bisherige Wert.
 * Mausrad zoomt um den Zeiger (waagerechtes Rad oder Umschalt verschiebt), Ziehen verschiebt, Doppelklick zeigt alles,
 * Klick ohne Ziehen ruft onSeek(Sekunden). Tasten (mit Fokus): + − zoomen, ← → verschieben, 0 alles.
 * opts.onZoom(t0, t1) meldet den sichtbaren Ausschnitt (für ein Spektrogramm darunter, siehe spectroView().range).
 * → { set, destroy, draw, range(t0, t1), el }
 */
export function waveView(host, { onSeek = null, onZoom = null } = {}) {
  const s = surface(host, { cls: 'is-wave', min: 96, label: 'Wellenform – Mausrad zoomt, Ziehen verschiebt, Doppelklick zeigt alles', focus: true, role: 'figure' });
  const base = document.createElement('canvas'), bctx = base.getContext('2d');
  let data = null, ref = null, cursor = null, view = null, baseOk = false, lastCur = null, poll = 0;
  const cols = { top: new Float32Array(0), bot: new Float32Array(0) }; // Arbeitsfelder für die Spalten
  const PAD_T = 6, AXIS = 16, GAP = 6;
  const total = () => Math.max(data ? data.ch[0].length / data.sr : 0, ref ? ref.ch[0].length / ref.sr : 0);
  const win = () => { const T = total() || 1; return view ? [view[0], view[1]] : [0, T]; };

  /** Spalten (Minimum/Maximum je Gerätepixel) oder Linie durch die Abtastwerte. */
  function trace(ctx, x, sr, t0, t1, W, cy, amp, fill, line) {
    const n = x.length, spp = ((t1 - t0) * sr) / W, s0 = t0 * sr;
    if (spp >= 1) {
      // Ein Vieleck: oben die Maxima von links nach rechts, unten die Minima zurück; jede Spalte mindestens 1 Gerätepixel
      // hoch und lückenlos an die Nachbarspalte angeschlossen. Ein Vieleck ist für den Browser viel billiger als 1000 Rechtecke.
      const top = cols.top.length >= W ? cols.top : (cols.top = new Float32Array(W)), bot = cols.bot.length >= W ? cols.bot : (cols.bot = new Float32Array(W));
      let c0 = -1, c1 = -1, pLo = 0, pHi = 0;
      for (let c = 0; c < W; c++) {
        let a = Math.floor(s0 + c * spp), b = Math.floor(s0 + (c + 1) * spp);
        if (b <= 0 || a >= n) continue;
        a = Math.max(0, a); b = Math.min(n, Math.max(b, a + 1));
        let lo = x[a], hi = lo;
        for (let i = a + 1; i < b; i++) { const v = x[i]; if (v < lo) lo = v; else if (v > hi) hi = v; }
        const l = c0 >= 0 ? Math.min(lo, pHi) : lo, u = c0 >= 0 ? Math.max(hi, pLo) : hi;
        pLo = lo; pHi = hi;
        if (c0 < 0) c0 = c;
        c1 = c;
        let yT = cy - u * amp, yB = cy - l * amp;
        if (yB - yT < 1) { const m = (yT + yB) / 2; yT = m - 0.5; yB = m + 0.5; }
        top[c] = yT; bot[c] = yB;
      }
      if (c0 < 0) return;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(c0, top[c0]);
      for (let c = c0; c <= c1; c++) { ctx.lineTo(c, top[c]); ctx.lineTo(c + 1, top[c]); }
      for (let c = c1; c >= c0; c--) { ctx.lineTo(c + 1, bot[c]); ctx.lineTo(c, bot[c]); }
      ctx.closePath();
      ctx.fill();
      return;
    }
    // vergrößert: Linie, bei mehr als 6 Pixeln je Wert auch die Werte selbst
    const pps = 1 / spp, i0 = Math.max(0, Math.floor(s0) - 1), i1 = Math.min(n - 1, Math.ceil(t1 * sr) + 1);
    if (i1 < i0) return;
    ctx.strokeStyle = line; ctx.lineWidth = 1.5 * s.dpr; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = i0; i <= i1; i++) { const X = (i - s0) * pps, Y = cy - x[i] * amp; if (i === i0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }
    ctx.stroke();
    if (pps > 6) {
      ctx.fillStyle = line;
      ctx.beginPath();
      const r = Math.min(3, pps / 5) * s.dpr;
      for (let i = i0; i <= i1; i++) { const X = (i - s0) * pps, Y = cy - x[i] * amp; ctx.moveTo(X + r, Y); ctx.arc(X, Y, r, 0, Math.PI * 2); }
      ctx.fill();
    }
  }

  function drawBase() {
    const { w, h: hh, dpr, C } = s, W = s.cv.width, H = s.cv.height;
    if (base.width !== W || base.height !== H) { base.width = W; base.height = H; }
    const ctx = bctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const [t0, t1] = win();
    const lanes = Math.max(1, data?.ch.length || ref?.ch.length || 1);
    const laneH = (hh - PAD_T - AXIS - GAP * (lanes - 1)) / lanes;
    // Raster und Zeitachse
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    timeAxis(ctx, C, { t0, t1, x0: 0, w, top: 0, bottom: hh, labels: !!(data || ref), dpr });
    const fill = gradient(ctx, C, 0, W), refCol = withAlpha(C.fg4, C.light ? 0.5 : 0.62);
    for (let L = 0; L < lanes; L++) {
      const top = PAD_T + L * (laneH + GAP), cy = top + laneH / 2, amp = (laneH / 2) * 0.94;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = C.line;
      ctx.fillRect(0, Math.round(cy * dpr) / dpr, w, 1 / dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (ref) trace(ctx, ref.ch[Math.min(L, ref.ch.length - 1)], ref.sr, t0, t1, W, cy * dpr, amp * dpr, refCol, refCol);
      if (data) trace(ctx, data.ch[Math.min(L, data.ch.length - 1)], data.sr, t0, t1, W, cy * dpr, amp * dpr, fill, fill);
      if (lanes > 1) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); label(ctx, C, L === 0 ? 'L' : L === 1 ? 'R' : String(L + 1), 6, top + 11, { color: C.fg2 }); }
    }
    // Ausschnitt-Anzeige oben, wenn vergrößert
    if (view) {
      const T = total() || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = withAlpha(C.fg4, 0.35);
      ctx.fillRect(0, 0, w, 2);
      ctx.fillStyle = C.fg2;
      ctx.fillRect((t0 / T) * w, 0, Math.max(3, ((t1 - t0) / T) * w), 2);
    }
    baseOk = true;
  }

  function compose(cur) {
    const { ctx, cv, dpr, w, h: hh, C } = s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(base, 0, 0);
    if (cur == null) return;
    const [t0, t1] = win();
    if (cur < t0 || cur > t1) return;
    const x = Math.round(((cur - t0) / (t1 - t0)) * w * dpr) / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = withAlpha(C.fg, 0.07);
    ctx.fillRect(0, 0, x, hh - AXIS);
    ctx.fillStyle = C.fg;
    ctx.fillRect(x - 0.75, 0, 1.5, hh - AXIS);
    ctx.beginPath(); ctx.moveTo(x - 4, 0); ctx.lineTo(x + 4, 0); ctx.lineTo(x, 5); ctx.closePath(); ctx.fill();
  }

  s.draw = () => {
    if (!baseOk || s.resized) { s.resized = false; drawBase(); }
    lastCur = cursor ? cursor() : null;
    compose(lastCur);
  };
  s.onTheme = () => { baseOk = false; };
  const redraw = () => { baseOk = false; s.invalidate(); };

  // Abspielmarke: je Bild fragen, nur bei Änderung zeichnen. Liefert cursor() null (nichts spielt), endet die Schleife; wake()
  // startet sie wieder (das Gerüst ruft es beim Abspielen).
  function tick() {
    poll = 0;
    if (s.dead || !cursor || !seen) return;
    const c = cursor();
    if (c !== lastCur && s.w) { lastCur = c; if (baseOk) compose(c); else s.invalidate(); }
    if (c == null && lastCur == null) return;
    poll = requestAnimationFrame(tick);
  }
  const startPoll = () => { if (!poll && cursor && !s.dead && seen) poll = requestAnimationFrame(tick); };
  // unsichtbar (Fenster im Dock, andere Ansicht): keine Bildschleife; wieder sichtbar: weiter verfolgen
  let seen = true;
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((en) => { seen = en[en.length - 1].isIntersecting; if (seen) startPoll(); }) : null;
  io?.observe(s.el);

  // Ausschnitt
  function setView(t0, t1, notify = true) {
    const T = total();
    if (!T) { view = null; return; }
    const minSpan = Math.max(16 / (data?.sr || 48000), 0.0004);
    let span = clamp(t1 - t0, minSpan, T);
    if (span >= T * 0.999) view = null;
    else { t0 = clamp(t0, 0, T - span); view = [t0, t0 + span]; }
    s.el.classList.toggle('is-zoomed', !!view);
    redraw();
    if (notify) onZoom?.(...win());
  }
  const tAt = (clientX) => { const r = s.el.getBoundingClientRect(), [t0, t1] = win(); return t0 + ((clientX - r.left) / Math.max(1, r.width)) * (t1 - t0); };

  const sig = { signal: s.signal };
  s.el.addEventListener('wheel', (e) => {
    if (!data && !ref) return;
    e.preventDefault();
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const dx = e.deltaX * k, dy = e.deltaY * k, [t0, t1] = win(), span = t1 - t0;
    if (Math.abs(dx) > Math.abs(dy) || e.shiftKey) {
      const d = (Math.abs(dx) > Math.abs(dy) ? dx : dy) / Math.max(1, s.w);
      setView(t0 + d * span, t1 + d * span);
    } else {
      const f = Math.exp(dy * 0.0025), tc = tAt(e.clientX), ns = span * f;
      setView(tc - (tc - t0) * (ns / span), tc + (t1 - tc) * (ns / span));
    }
  }, { passive: false, signal: s.signal });
  let drag = null;
  s.el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, id: e.pointerId, win: win(), moved: false };
    s.el.setPointerCapture(e.pointerId);
  }, sig);
  s.el.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 4) return;
    drag.moved = true;
    if (!view) return;
    s.el.classList.add('is-grab');
    const [t0, t1] = drag.win, dt = (-dx / Math.max(1, s.w)) * (t1 - t0);
    setView(t0 + dt, t1 + dt);
  }, sig);
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    s.el.classList.remove('is-grab');
    const click = !drag.moved && e.type === 'pointerup';
    drag = null;
    if (click && (data || ref) && onSeek) onSeek(clamp(tAt(e.clientX), 0, total()));
  };
  s.el.addEventListener('pointerup', up, sig);
  s.el.addEventListener('pointercancel', up, sig);
  s.el.addEventListener('dblclick', () => setView(0, total()), sig);
  s.el.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (!data && !ref)) return;
    const [t0, t1] = win(), span = t1 - t0, c = (t0 + t1) / 2;
    if (e.key === '+' || e.key === '=') setView(c - span / 3, c + span / 3);
    else if (e.key === '-' || e.key === '_') setView(c - span * 0.75, c + span * 0.75);
    else if (e.key === 'ArrowLeft' && view) setView(t0 - span * 0.2, t1 - span * 0.2);
    else if (e.key === 'ArrowRight' && view) setView(t0 + span * 0.2, t1 + span * 0.2);
    else if (e.key === '0') setView(0, total());
    else return;
    e.preventDefault(); e.stopPropagation();
  }, sig);

  return {
    el: s.el,
    set(d, opts = {}) {
      data = d && d.ch?.length && d.ch[0]?.length ? d : null;
      if ('ref' in opts) ref = opts.ref && opts.ref.ch?.length && opts.ref.ch[0]?.length ? opts.ref : null;
      if ('cursor' in opts) cursor = typeof opts.cursor === 'function' ? opts.cursor : null;
      if (view) { const T = total(); if (!T || view[0] >= T) setView(0, T, true); else setView(view[0], Math.min(view[1], T), false); }
      redraw();
      startPoll();
    },
    /** Abspielmarke wieder verfolgen (nach dem Start einer Wiedergabe). */
    wake() { startPoll(); },
    /** Ausschnitt setzen (Sekunden); ohne Werte: alles. */
    range(t0, t1) { if (t0 == null) setView(0, total(), false); else setView(t0, t1, false); },
    draw() { baseOk = false; s.now(); },
    destroy() { cancelAnimationFrame(poll); poll = 0; io?.disconnect(); s.destroy(); },
  };
}

// ---------------------------------------------------------------------------
// Spektrogramm
// ---------------------------------------------------------------------------
const F_LO = 40, F_HI = 20000, DB_LO = -90, DB_HI = 0;
/** Farbtabelle (256 Einträge RGBA) – tief: durchsichtig, dann Violett, Koralle, Bernstein; im hellen Design zum Dunklen hin. */
function colormap(C) {
  const V = rgba(C.violet), K = rgba(C.coral), A = rgba(C.amber);
  const stops = C.light
    ? [[0, [...V.slice(0, 3), 0]], [0.28, [...V.slice(0, 3), 0.45]], [0.55, [...K.slice(0, 3), 0.85]], [0.8, [200, 45, 70, 1]], [1, [70, 8, 40, 1]]]
    : [[0, [...V.slice(0, 3), 0]], [0.3, [...V.slice(0, 3), 0.55]], [0.56, [...K.slice(0, 3), 0.92]], [0.82, [...A.slice(0, 3), 1]], [1, [255, 246, 228, 1]]];
  const lut = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const v = i / 255;
    let j = 0;
    while (j < stops.length - 2 && v > stops[j + 1][0]) j++;
    const [va, ca] = stops[j], [vb, cb] = stops[j + 1], f = clamp((v - va) / (vb - va), 0, 1);
    for (let c = 0; c < 3; c++) lut[i * 4 + c] = ca[c] + (cb[c] - ca[c]) * f;
    lut[i * 4 + 3] = 255 * (ca[3] + (cb[3] - ca[3]) * f);
  }
  return lut;
}
const monoOf = (ch) => {
  if (ch.length === 1) return ch[0];
  const n = ch[0].length, x = new Float32Array(n);
  for (const c of ch) for (let i = 0; i < n; i++) x[i] += c[i];
  for (let i = 0; i < n; i++) x[i] /= ch.length;
  return x;
};
/** Frequenzachse (logarithmisch): Gitter und Beschriftung der Dekaden. */
function freqGrid(ctx, C, { fLo, fHi, y0, hgt, x0, w, dpr, labels = true, vertical = true }) {
  const L = Math.log(fHi / fLo);
  for (let dec = 10; dec <= 100000; dec *= 10) {
    for (const m of [1, 2, 5]) {
      const f = dec * m;
      if (f < fLo * 1.0001 || f > fHi) continue;
      const p = Math.log(f / fLo) / L;
      ctx.fillStyle = m === 1 ? C.line : withAlpha(C.line, 0.5);
      if (vertical) {
        const y = Math.round((y0 + hgt - p * hgt) * dpr) / dpr;
        ctx.fillRect(x0, y, w, 1 / dpr);
        if (labels && m === 1 && y > y0 + 8) label(ctx, C, fmtHz(f), x0 + 5, y - 3);
      } else {
        const x = Math.round((x0 + p * w) * dpr) / dpr;
        ctx.fillRect(x, y0, 1 / dpr, hgt);
        if (labels && m === 1 && x < x0 + w - 40) label(ctx, C, fmtHz(f), x + 3, y0 + hgt - 3);
      }
    }
  }
}

/**
 * Spektrogramm: Zeit waagerecht, Frequenz logarithmisch 40 Hz – 20 kHz (höchstens sr/2), −90…0 dB.
 * set({ ch, sr } | null). Gerechnet wird nach dem nächsten Bild und nur für den jüngsten Stand.
 * opts.time = false lässt die Zeitbeschriftung weg (wenn eine Wellenform darüber sie schon zeigt).
 * → { set, destroy, draw, range(t0, t1), el }
 */
export function spectroView(host, { time = true } = {}) {
  const s = surface(host, { cls: 'is-spectro', min: 110, label: 'Spektrogramm' });
  let data = null, gen = 0, done = -1, img = null, meta = null, view = null, lut = colormap(s.C), timer = 0, pendingRaf = 0;
  const imgCv = document.createElement('canvas');

  function compute() {
    const x = monoOf(data.ch), sr = data.sr, n = x.length, dur = n / sr;
    const hgt = Math.max(1, Math.round(s.h * s.dpr));
    const fHi = Math.min(F_HI, sr / 2), fLo = F_LO;
    // Fenster: kurz genug für harte Anfänge, lang genug für die Tiefen
    let size = 256;
    while (size < (dur > 3 ? 2048 : 1024) && size * 2 <= n / 5) size *= 2;
    const cols = Math.min(1200, Math.max(32, Math.round(s.w * s.dpr * 0.75)));
    const hop = Math.max(16, Math.min(size >> 1, Math.round(n / cols)));
    // um size/2 auffüllen: Rahmen i liegt mittig bei i·hop
    const padded = new Float32Array(n + size);
    padded.set(x, size >> 1);
    const sp = spectrogram(padded, sr, { size, hop });
    const frames = Math.min(sp.frames, Math.ceil(n / hop) + 1), bins = sp.bins;
    // Zeilen: je Gerätepixel ein Frequenzband; wenige Linien → zwischen ihnen einpassen, viele → Maximum
    const rowLo = new Float32Array(hgt), rowHi = new Float32Array(hgt);
    const L = Math.log(fHi / fLo), bw = sr / size;
    for (let r = 0; r < hgt; r++) {
      const p = 1 - (r + 0.5) / hgt;
      rowLo[r] = (fLo * Math.exp(L * (p - 0.5 / hgt))) / bw;
      rowHi[r] = (fLo * Math.exp(L * (p + 0.5 / hgt))) / bw;
    }
    const id = new ImageData(frames, hgt), px = id.data, D = sp.data, scale = 255 / (DB_HI - DB_LO);
    for (let f = 0; f < frames; f++) {
      const row = f * bins;
      for (let r = 0; r < hgt; r++) {
        const a = rowLo[r], b = rowHi[r];
        let v;
        if (b - a < 1) {
          const c = (a + b) / 2, i = Math.min(bins - 2, Math.floor(c)), t = c - i;
          v = D[row + i] * (1 - t) + D[row + i + 1] * t;
        } else {
          v = -999;
          for (let k = Math.ceil(a), e = Math.min(bins - 1, Math.floor(b)); k <= e; k++) if (D[row + k] > v) v = D[row + k];
        }
        const li = clamp(Math.round((v - DB_LO) * scale), 0, 255) * 4, o = (r * frames + f) * 4;
        px[o] = lut[li]; px[o + 1] = lut[li + 1]; px[o + 2] = lut[li + 2]; px[o + 3] = lut[li + 3];
      }
    }
    imgCv.width = frames; imgCv.height = hgt;
    imgCv.getContext('2d').putImageData(id, 0, 0);
    img = imgCv;
    meta = { frames, dt: hop / sr, dur, fLo, fHi, hgt };
  }

  s.draw = () => {
    const { ctx, cv, dpr, w, h: hh, C } = s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    // Höhe geändert: Bild neu rechnen (die Zeilen sind Gerätepixel)
    if (data && meta && meta.hgt !== Math.round(hh * dpr)) { schedule(); }
    const fHi = meta?.fHi || F_HI;
    if (img && meta && data) {
      const T = meta.dur, [t0, t1] = view || [0, T];
      // Bildspalte f (Quelle [f, f+1)) gehört zum Rahmen mit der Mitte f·dt: Quelle u ↔ Zeit (u − ½)·dt
      const sx = t0 / meta.dt + 0.5, sw = (t1 - t0) / meta.dt;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, 0, Math.max(0.01, sw), img.height, 0, 0, cv.width, cv.height);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    freqGrid(ctx, C, { fLo: F_LO, fHi, y0: 0, hgt: hh, x0: 0, w, dpr });
    if (time && data) {
      const T = data.ch[0].length / data.sr, [t0, t1] = view || [0, T];
      timeAxis(ctx, C, { t0, t1, x0: 0, w, top: hh - 6, bottom: hh, labels: true, dpr });
    }
  };
  function schedule() {
    const my = ++gen;
    if (pendingRaf) cancelAnimationFrame(pendingRaf);
    clearTimeout(timer);
    // hinter das nächste Bild: erst zeichnen lassen, dann rechnen
    pendingRaf = requestAnimationFrame(() => {
      pendingRaf = 0;
      timer = setTimeout(() => {
        if (s.dead || my !== gen) return;      // inzwischen ein neuerer Stand
        if (!data) { img = null; meta = null; done = my; s.now(); return; }
        if (!s.fit()) return;                   // unsichtbar: beim nächsten Größenwechsel
        compute();
        done = my;
        s.now();
      }, 0);
    });
  }
  s.onTheme = () => { lut = colormap(s.C); if (data) schedule(); };
  const ro = new ResizeObserver(() => { if (data && (!meta || meta.hgt !== Math.round(s.el.clientHeight * Math.min(3, devicePixelRatio || 1)) || done !== gen)) schedule(); });
  ro.observe(s.el);

  return {
    el: s.el,
    set(d) {
      data = d && d.ch?.length && d.ch[0]?.length ? d : null;
      if (!data) { img = null; meta = null; }
      schedule();
      s.invalidate();
    },
    /** Zeitausschnitt (Sekunden) wie in der Wellenform; ohne Werte: alles. */
    range(t0, t1) { view = t0 == null ? null : [t0, t1]; s.invalidate(); },
    /** sofort rechnen und zeichnen (für Prüfungen) */
    draw() { if (data && s.fit()) { compute(); done = gen; } s.now(); },
    destroy() { cancelAnimationFrame(pendingRaf); clearTimeout(timer); ro.disconnect(); s.destroy(); },
  };
}

// ---------------------------------------------------------------------------
// Spektrum
// ---------------------------------------------------------------------------
/**
 * Mittleres Spektrum, Frequenz logarithmisch 20 Hz – 20 kHz, Referenz als blasse Linie dahinter.
 * set({ ch, sr } | null, { ref }) – fehlt ref in den Optionen, bleibt die bisherige. → { set, destroy, draw, el }
 */
export function spectrumView(host) {
  const s = surface(host, { cls: 'is-spectrum', min: 110, label: 'Spektrum' });
  let data = null, ref = null, spec = null, refSpec = null, refOf = null, gen = 0, timer = 0, raf = 0;
  const FL = 20;
  const specOf = (d) => {
    const size = d.ch[0].length > 4 * d.sr ? 8192 : 4096;
    return { db: spectrum(d.ch, d.sr, { size }), size, sr: d.sr };
  };
  /** Kurve je Pixelspalte: Leistungsmittel der Linien im Band, wenige Linien → eingepasst. */
  function curve(sp, W, fHi) {
    const out = new Float32Array(W), L = Math.log(fHi / FL), bw = sp.sr / sp.size, D = sp.db, nb = D.length;
    for (let c = 0; c < W; c++) {
      const a = (FL * Math.exp((L * c) / W)) / bw, b = (FL * Math.exp((L * (c + 1)) / W)) / bw;
      if (b - a < 1) {
        const m = (a + b) / 2, i = Math.min(nb - 2, Math.floor(m)), t = m - i;
        out[c] = D[i] * (1 - t) + D[i + 1] * t;
      } else {
        let p = 0, k0 = Math.ceil(a), k1 = Math.min(nb - 1, Math.floor(b)), cnt = 0;
        for (let k = k0; k <= k1; k++) { p += 10 ** (D[k] / 10); cnt++; }
        out[c] = cnt ? 10 * Math.log10(p / cnt + 1e-30) : -200;
      }
    }
    return out;
  }
  s.draw = () => {
    const { ctx, cv, dpr, w, h: hh, C } = s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    const sr = data?.sr || ref?.sr || 48000, fHi = Math.min(20000, sr / 2);
    const W = Math.max(2, Math.round(w)), cur = spec && data ? curve(spec, W, fHi) : null, rc = refSpec && ref ? curve(refSpec, W, fHi) : null;
    // Pegelbereich: 80 dB unter der höchsten Spitze, in 10-dB-Schritten
    let top = -40;
    for (const c of [cur, rc]) if (c) for (const v of c) if (v > top) top = v;
    top = Math.min(12, Math.ceil(top / 10) * 10);
    const bot = top - 80, Y = (v) => hh - 14 - ((clamp(v, bot, top) - bot) / (top - bot)) * (hh - 22);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let d = top; d >= bot; d -= 20) {
      const y = Math.round(Y(d) * dpr) / dpr;
      ctx.fillStyle = C.line; ctx.fillRect(0, y, w, 1 / dpr);
      if (d < top) label(ctx, C, `${num(d)}${NB}dB`, 5, y - 3);
    }
    freqGrid(ctx, C, { fLo: FL, fHi, y0: 0, hgt: hh, x0: 0, w, dpr, vertical: false });
    const path = (c) => { ctx.beginPath(); for (let i = 0; i < c.length; i++) { const x = (i + 0.5) * (w / c.length), y = Y(c[i]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } };
    if (rc) { path(rc); ctx.strokeStyle = withAlpha(C.fg4, C.light ? 0.7 : 0.8); ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke(); }
    if (cur) {
      path(cur); ctx.lineTo(w, hh); ctx.lineTo(0, hh); ctx.closePath();
      ctx.fillStyle = gradient(ctx, C, 0, w, C.light ? 0.28 : 0.22); ctx.fill();
      path(cur); ctx.strokeStyle = gradient(ctx, C, 0, w); ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
    }
  };
  function schedule() {
    const my = ++gen;
    cancelAnimationFrame(raf); clearTimeout(timer);
    raf = requestAnimationFrame(() => {
      raf = 0;
      timer = setTimeout(() => {
        if (s.dead || my !== gen) return;
        spec = data ? specOf(data) : null;
        if (ref && refOf !== ref) { refSpec = specOf(ref); refOf = ref; }
        if (!ref) { refSpec = null; refOf = null; }
        if (my === gen) s.now();
      }, 0);
    });
  }
  return {
    el: s.el,
    set(d, opts = {}) {
      data = d && d.ch?.length && d.ch[0]?.length ? d : null;
      if ('ref' in opts) ref = opts.ref && opts.ref.ch?.length && opts.ref.ch[0]?.length ? opts.ref : null;
      if (!data) spec = null;
      schedule();
      s.invalidate();
    },
    draw() { spec = data ? specOf(data) : null; if (ref) { refSpec = specOf(ref); refOf = ref; } s.now(); },
    destroy() { cancelAnimationFrame(raf); clearTimeout(timer); s.destroy(); },
  };
}

// ---------------------------------------------------------------------------
// Pegelanzeige
// ---------------------------------------------------------------------------
/**
 * Pegelanzeige (Spitze hell, RMS kräftig, Haltemarke 1,5 s), −60…0 dBFS; waagerecht, wenn breiter als hoch.
 * getLevel() → { peak, rms } (linear) wird je Bild gefragt; gezeichnet wird nur, wenn sich die Anzeige ändert.
 * Die Bildschleife ruht, solange die Anzeige nicht sichtbar ist (Fenster im Dock) oder alles still und abgeklungen ist (dann sieht
 * sie nur alle 250 ms nach); wake() weckt sie sofort (das Gerüst ruft es beim Abspielen). → { set(getLevel), wake(), destroy, el }
 */
export function meterView(host, getLevel) {
  const s = surface(host, { cls: 'is-meter', min: 6, label: 'Pegel' });
  s.el.setAttribute('role', 'meter');
  s.el.setAttribute('aria-valuemin', '-60'); s.el.setAttribute('aria-valuemax', '0');
  const LO = -60, HI = 0;
  let pk = LO, rm = LO, hold = LO, holdT = 0, last = 0, shown = '', loop = 0, ariaT = 0;
  const pos = (d) => clamp((d - LO) / (HI - LO), 0, 1);
  s.draw = () => {
    const { ctx, cv, dpr, w, h: hh, C } = s, horiz = w >= hh;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const len = horiz ? w : hh, thick = horiz ? hh : w;
    const g = horiz ? ctx.createLinearGradient(0, 0, w, 0) : ctx.createLinearGradient(0, hh, 0, 0);
    g.addColorStop(0, C.mint); g.addColorStop(pos(-18), C.mint); g.addColorStop(pos(-9), C.amber); g.addColorStop(pos(-3), C.coral); g.addColorStop(1, C.coral);
    const bar = (p, a, inset) => {
      const l = p * len;
      if (l <= 0) return;
      ctx.globalAlpha = a; ctx.fillStyle = g;
      if (horiz) ctx.fillRect(0, inset, l, thick - 2 * inset); else ctx.fillRect(inset, hh - l, thick - 2 * inset, l);
    };
    bar(pos(pk), 0.38, 0);
    bar(pos(rm), 1, thick > 8 ? 1 : 0);
    ctx.globalAlpha = 1;
    // Teilung bei −40, −20, −6
    ctx.fillStyle = C.halo;
    for (const d of [-40, -20, -6]) { const p = pos(d) * len; if (horiz) ctx.fillRect(p, 0, 1, thick); else ctx.fillRect(0, hh - p, thick, 1); }
    if (hold > LO + 0.5) {
      const p = pos(hold) * len;
      ctx.fillStyle = hold >= -0.1 ? C.coral : C.fg;
      if (horiz) ctx.fillRect(Math.min(w - 2, p - 1), 0, 2, thick); else ctx.fillRect(0, Math.max(0, hh - p - 1), thick, 2);
    }
  };
  function tick(now) {
    loop = 0;
    if (s.dead) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    let lv = null;
    try { lv = getLevel?.(); } catch { lv = null; }
    const p = clamp(db(lv?.peak || 0), LO - 1, 6), r = clamp(db(lv?.rms || 0), LO - 1, 6);
    pk = p > pk ? p : Math.max(p, pk - 26 * dt);
    rm = r > rm ? rm + (r - rm) * Math.min(1, dt * 30) : Math.max(r, rm - 20 * dt);
    if (p >= hold) { hold = p; holdT = now; } else if (now - holdT > 1500) hold = Math.max(LO - 1, hold - 14 * dt);
    const key = `${pk.toFixed(1)}|${rm.toFixed(1)}|${hold.toFixed(1)}|${s.cv.width}|${s.cv.height}`;
    if (key !== shown && s.fit()) { shown = key; s.draw(); }
    if (now - ariaT > 500) { ariaT = now; s.el.setAttribute('aria-valuenow', String(Math.round(Math.max(LO, pk)))); }
    // still und abgeklungen (oder unsichtbar): ruhen bis wake()
    const quiet = !(lv?.peak > 1e-6) && pk <= LO && rm <= LO && hold <= LO;
    if (!seen || quiet) { last = 0; s.el.setAttribute('aria-valuenow', String(Math.round(Math.max(LO, pk)))); if (seen) nap(); return; }
    loop = requestAnimationFrame(tick);
  }
  let napT = 0;
  const wake = () => { clearTimeout(napT); napT = 0; if (!loop && !s.dead && seen) loop = requestAnimationFrame(tick); };
  /** Ruhend nur alle 250 ms nachsehen, ob Pegel anliegt (statt 60 Bilder je Sekunde). */
  function nap() { clearTimeout(napT); napT = setTimeout(() => { napT = 0; if (s.dead || loop || !seen) return; let lv = null; try { lv = getLevel?.(); } catch { lv = null; } if (lv?.peak > 1e-6) wake(); else nap(); }, 250); }
  let seen = true;
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((en) => { seen = en[en.length - 1].isIntersecting; if (seen) wake(); else clearTimeout(napT); }) : null;
  io?.observe(s.el);
  s.onTheme = () => { shown = ''; if (s.fit()) s.draw(); };
  loop = requestAnimationFrame(tick);
  return {
    el: s.el,
    set(fn) { getLevel = fn; wake(); },
    wake,
    /** läuft die Bildschleife gerade? (für Prüfungen) */
    running: () => !!loop,
    destroy() { cancelAnimationFrame(loop); loop = 0; clearTimeout(napT); io?.disconnect(); s.destroy(); },
  };
}

// ---------------------------------------------------------------------------
// Kleine Wellenform
// ---------------------------------------------------------------------------
/**
 * Kleine Wellenform in ein vorhandenes canvas (für Listen). Größe aus der CSS-Größe des canvas (sonst canvas.width/height),
 * auf die Spitze normiert. opts: { color = --fg-3 | 'grad', normalize = true }. Zeichnet sofort.
 */
export function thumb(canvas, data, { color = null, normalize = true } = {}) {
  const dpr = Math.min(3, globalThis.devicePixelRatio || 1);
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (cw && ch && (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr))) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!data?.length || !W || !H) return;
  if (!rootColors) rootColors = readColors();
  const C = rootColors, n = data.length;
  let pk = 0;
  if (normalize) for (let i = 0; i < n; i++) { const a = data[i] < 0 ? -data[i] : data[i]; if (a > pk) pk = a; }
  const amp = (H / 2) * 0.92 / (normalize && pk > 1e-6 ? pk : 1), cy = H / 2, spp = n / W;
  ctx.fillStyle = color === 'grad' ? gradient(ctx, C, 0, W) : color || C.fg3;
  ctx.beginPath();
  for (let c = 0; c < W; c++) {
    const a = Math.floor(c * spp), b = Math.min(n, Math.max(a + 1, Math.floor((c + 1) * spp)));
    if (a >= n) break;
    let lo = data[a], hi = lo;
    for (let i = a + 1; i < b; i++) { const v = data[i]; if (v < lo) lo = v; else if (v > hi) hi = v; }
    const yT = cy - hi * amp, yB = cy - lo * amp;
    ctx.rect(c, yT, 1, Math.max(1, yB - yT));
  }
  ctx.fill();
}

// ---------------------------------------------------------------------------
// Hüllkurve aus Punkten
// ---------------------------------------------------------------------------
const ENV_MIN = 1e-5, ENV_DB = -100;
/**
 * Editor für Hüllkurven-Punkte [[t, Pegel], …] (Pegel 0,00001…1, exponentiell dazwischen – im Bild gerade Linien in dB).
 * Ziehen verschiebt einen Punkt (Zeit auf 0…len geklemmt), Doppelklick setzt einen Punkt, Rechtsklick oder Rücktaste/Entf
 * löscht (nie unter zwei). Tasten mit Fokus: [ ] wählen, ← → Zeit, ↑ ↓ Pegel (1 dB; mit Umschalt fein), Einfg fügt ein.
 * onInput(punkte) während des Ziehens, onCommit(punkte) danach; punkte immer nach t sortiert und geklemmt.
 * opts.max = 16 (höchstens), opts.min = 2. → { set({ pts, len }), destroy, el }
 */
export function envEditor(host, { pts = [[0, 0.02], [0.02, 1], [0.3, 0.003]], len = 0.3, onInput = null, onCommit = null, max = 16, min = 2 } = {}) {
  const s = surface(host, { cls: 'is-env', min: 120, label: 'Hüllkurve – Punkte ziehen, Doppelklick setzt einen Punkt, Rücktaste löscht; Tasten: [ ] wählen, Pfeile verschieben', focus: true, role: 'application' });
  const PL = 34, PR = 10, PT = 10, PB = 16;
  let P = [], L = len, sel = -1, hover = -1, drag = null, pending = null;
  const load = (p, l) => {
    P = (p || []).map(([t, v]) => ({ t: Math.max(0, +t || 0), v: clamp(+v || ENV_MIN, ENV_MIN, 1) })).sort((a, b) => a.t - b.t);
    L = l > 0 ? l : Math.max(0.05, ...P.map((q) => q.t));
    if (sel >= P.length) sel = P.length - 1;
  };
  load(pts, len);
  const span = () => Math.max(L, ...P.map((q) => q.t)) || 0.3;
  const X = (t) => PL + (t / span()) * (s.w - PL - PR);
  const Yv = (v) => PT + (db(v) / ENV_DB) * (s.h - PT - PB);
  const T = (x) => ((x - PL) / Math.max(1, s.w - PL - PR)) * span();
  const V = (y) => 10 ** ((clamp((y - PT) / Math.max(1, s.h - PT - PB), 0, 1) * ENV_DB) / 20);
  const out = () => [...P].sort((a, b) => a.t - b.t).map((q) => [Math.round(q.t * 1e5) / 1e5, +q.v.toPrecision(5)]);
  const emit = (commit) => { const o = out(); onInput?.(o); if (commit) onCommit?.(o); };
  const resort = () => { const cur = P[sel]; P.sort((a, b) => a.t - b.t); sel = cur ? P.indexOf(cur) : -1; };

  s.draw = () => {
    const { ctx, cv, dpr, w, h: hh, C } = s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Raster: dB waagerecht, Zeit senkrecht
    for (let d = 0; d >= ENV_DB; d -= 20) {
      const y = Math.round(Yv(10 ** (d / 20)) * dpr) / dpr;
      ctx.fillStyle = C.line; ctx.fillRect(PL, y, w - PL - PR, 1 / dpr);
      label(ctx, C, d === 0 ? '0' : num(d), PL - 5, y + 3.5, { align: 'right' });
    }
    timeAxis(ctx, C, { t0: 0, t1: span(), x0: PL, w: w - PL - PR, top: PT, bottom: hh - PB, labels: false, dpr });
    const step = niceStep(span(), w - PL - PR, 74), unit = span() >= 1 && step >= 0.1 ? 's' : 'ms';
    for (let k = 0; k * step <= span() + 1e-12; k++) {
      const x = X(k * step), text = fmtTime(k * step, step, unit);
      ctx.font = `10px ${C.mono}`;
      if (x + ctx.measureText(text).width / 2 > w - 2) continue;
      label(ctx, C, text, x, hh - 4, { align: k ? 'center' : 'left' });
    }
    // Länge der Schicht
    if (L < span()) { ctx.fillStyle = withAlpha(C.fg4, 0.25); ctx.fillRect(X(L), PT, w - PR - X(L), hh - PT - PB); }
    if (!P.length) return;
    // Kurve und Fläche
    const yBot = hh - PB;
    ctx.beginPath();
    ctx.moveTo(PL, Yv(P[0].v));
    for (const q of P) ctx.lineTo(X(q.t), Yv(q.v));
    ctx.lineTo(w - PR, Yv(P[P.length - 1].v));
    ctx.lineTo(w - PR, yBot); ctx.lineTo(PL, yBot); ctx.closePath();
    ctx.fillStyle = withAlpha(C.accent, C.light ? 0.16 : 0.14); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(PL, Yv(P[0].v));
    for (const q of P) ctx.lineTo(X(q.t), Yv(q.v));
    ctx.lineTo(w - PR, Yv(P[P.length - 1].v));
    ctx.strokeStyle = C.accent; ctx.lineWidth = 1.75; ctx.lineJoin = 'round'; ctx.stroke();
    // Punkte
    P.forEach((q, i) => {
      const x = X(q.t), y = Yv(q.v), on = i === sel, r = on ? 5.5 : i === hover ? 5 : 4;
      ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, Math.PI * 2); ctx.fillStyle = C.halo; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = on ? C.fg : C.accent; ctx.fill();
      if (on) { ctx.beginPath(); ctx.arc(x, y, r - 2, 0, Math.PI * 2); ctx.fillStyle = C.accent; ctx.fill(); }
    });
    // Wert des gewählten Punkts
    const q = P[sel];
    if (q && (drag || s.el.matches(':focus-visible') || s.showValue)) {
      const text = `${fmtTime(q.t, q.t < 1 ? 0.001 : 0.01, q.t < 1 ? 'ms' : 's')} · ${num(db(q.v), 1)}${NB}dB`;
      ctx.font = `10px ${C.mono}`;
      const tw = ctx.measureText(text).width, x = clamp(X(q.t) + 9, PL + 2, w - PR - tw - 2), y = Yv(q.v) < PT + 18 ? Yv(q.v) + 18 : Yv(q.v) - 9;
      label(ctx, C, text, x, y, { color: C.fg });
    }
  };

  const local = (e) => { const r = s.el.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * s.w, ((e.clientY - r.top) / r.height) * s.h]; };
  const hit = (x, y) => { let best = -1, bd = 10 * 10; P.forEach((q, i) => { const d = (X(q.t) - x) ** 2 + (Yv(q.v) - y) ** 2; if (d <= bd) { bd = d; best = i; } }); return best; };
  const remove = (i) => { if (i < 0 || P.length <= min) return false; P.splice(i, 1); sel = Math.min(i, P.length - 1); emit(true); s.invalidate(); return true; };
  const add = (t, v) => {
    if (P.length >= max) return false;
    const q = { t: clamp(t, 0, L), v: clamp(v, ENV_MIN, 1) };
    P.push(q); P.sort((a, b) => a.t - b.t); sel = P.indexOf(q);
    emit(true); s.invalidate(); return true;
  };
  const sig = { signal: s.signal };
  s.el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const [x, y] = local(e), i = hit(x, y);
    if (i < 0) return;
    sel = i;
    drag = { id: e.pointerId, q: P[i], moved: false, fine: false, x0: x, y0: y, t0: P[i].t, v0: P[i].v };
    s.el.setPointerCapture(e.pointerId);
    s.el.classList.add('is-grab');
    s.invalidate();
  }, sig);
  s.el.addEventListener('pointermove', (e) => {
    const [x, y] = local(e);
    if (!drag) {
      const i = hit(x, y);
      if (i !== hover) { hover = i; s.el.classList.toggle('is-over', i >= 0); s.invalidate(); }
      return;
    }
    if (e.pointerId !== drag.id) return;
    const k = e.shiftKey ? 0.2 : 1;
    const xx = drag.x0 + (x - drag.x0) * k, yy = drag.y0 + (y - drag.y0) * k;
    drag.q.t = clamp(T(xx), 0, L);
    drag.q.v = clamp(V(yy), ENV_MIN, 1);
    drag.moved = true;
    resort();
    emit(false);
    s.invalidate();
  }, sig);
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    s.el.classList.remove('is-grab');
    if (moved) emit(true);
    if (pending) { const p = pending; pending = null; load(p.pts, p.len); }
    s.invalidate();
  };
  s.el.addEventListener('pointerup', up, sig);
  s.el.addEventListener('pointercancel', up, sig);
  s.el.addEventListener('pointerleave', () => { if (hover >= 0 && !drag) { hover = -1; s.el.classList.remove('is-over'); s.invalidate(); } }, sig);
  s.el.addEventListener('dblclick', (e) => {
    const [x, y] = local(e);
    if (hit(x, y) >= 0 || x < PL || x > s.w - PR) return;
    add(T(x), V(y));
  }, sig);
  s.el.addEventListener('contextmenu', (e) => {
    const [x, y] = local(e), i = hit(x, y);
    if (i < 0) return;
    e.preventDefault();
    remove(i);
  }, sig);
  s.el.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const q = P[sel], fine = e.shiftKey;
    let done = true;
    if (e.key === 'Backspace' || e.key === 'Delete') remove(sel);
    else if (e.key === ']' ) { sel = P.length ? (sel + 1) % P.length : -1; s.invalidate(); }
    else if (e.key === '[') { sel = P.length ? (sel - 1 + P.length) % P.length : -1; s.invalidate(); }
    else if (e.key === 'Insert' || e.key === '+') {
      const a = P[Math.max(0, sel)], b = P[Math.max(0, sel) + 1];
      if (a && b) add((a.t + b.t) / 2, Math.sqrt(a.v * b.v)); else if (a) add(Math.min(L, a.t + span() * 0.1), a.v);
    } else if (q && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      q.t = clamp(q.t + (e.key === 'ArrowLeft' ? -1 : 1) * span() * (fine ? 0.002 : 0.02), 0, L); resort(); emit(true); s.invalidate();
    } else if (q && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      q.v = clamp(q.v * 10 ** (((e.key === 'ArrowUp' ? 1 : -1) * (fine ? 0.1 : 1)) / 20), ENV_MIN, 1); emit(true); s.invalidate();
    } else done = false;
    if (done) { e.preventDefault(); e.stopPropagation(); }
  }, sig);
  s.el.addEventListener('focus', () => { if (sel < 0 && P.length) sel = 0; s.invalidate(); }, sig);
  s.el.addEventListener('blur', () => s.invalidate(), sig);

  return {
    el: s.el,
    set({ pts: p, len: l } = {}) {
      if (drag) { pending = { pts: p ?? out(), len: l ?? L }; return; }
      load(p ?? out(), l ?? L);
      s.invalidate();
    },
    /** aktuelle Punkte (sortiert, geklemmt) */
    get value() { return out(); },
    destroy() { s.destroy(); },
  };
}

// ---------------------------------------------------------------------------
// Tabellen: Resonanzen und Echos
// ---------------------------------------------------------------------------
const parseNum = (str) => { const v = Number(String(str).trim().replace(/−/g, '-').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(v) ? v : null; };

function tableEditor(host, { rows, cols, max, min, onInput, onCommit, addLabel, rowLabel, newRow }) {
  const ac = new AbortController(), sig = { signal: ac.signal };
  let R = (rows || []).map((r) => cols.map((c, j) => clamp(+r[j] || 0, c.min, c.max)));
  const el = h('div.sfxv-tab', { style: { '--cols': cols.length }, role: 'group', 'aria-label': addLabel.replace(/^\+\s*/, '') });
  const head = h('div.hd', ...cols.map((c) => h('span', c.label, ' ', h('em', c.unit))), h('i'));
  const body = h('div.bd');
  const addBtn = h('button.add', { type: 'button' });
  addBtn.innerHTML = `${icon('plus')}<span>${addLabel.replace(/^\+\s*/, '')}</span>`;
  const cnt = h('span.cnt');
  el.append(head, body, h('div.ft', addBtn, cnt));
  host.append(el);
  const copy = () => R.map((r) => [...r]);
  const emit = (commit) => { const o = copy(); onInput?.(o); if (commit) onCommit?.(o); };
  const fmtCell = (j, v) => cols[j].fmt(v);

  function render(focus = null) {
    body.textContent = '';
    R.forEach((r, i) => {
      const inputs = cols.map((c, j) => {
        const inp = h('input.kit-field', { type: 'text', inputMode: 'decimal', spellcheck: false, autocomplete: 'off', value: fmtCell(j, r[j]), 'aria-label': `${c.label} ${rowLabel} ${i + 1}` });
        inp.dataset.i = i; inp.dataset.j = j;
        return inp;
      });
      const del = h('button.del', { type: 'button', 'aria-label': `${rowLabel} ${i + 1} entfernen`, title: 'Entfernen', disabled: R.length <= min });
      del.innerHTML = icon('close');
      del.dataset.i = i;
      body.append(h('div.rw', ...inputs, del));
    });
    addBtn.disabled = R.length >= max;
    cnt.textContent = `${R.length}/${max}`;
    if (focus) body.querySelector(`input[data-i="${focus[0]}"][data-j="${focus[1]}"]`)?.focus();
  }
  render();

  const cellOf = (t) => (t instanceof HTMLInputElement && t.dataset.i != null ? [+t.dataset.i, +t.dataset.j] : null);
  body.addEventListener('input', (e) => {
    const c = cellOf(e.target);
    if (!c) return;
    const v = parseNum(e.target.value);
    e.target.setAttribute('aria-invalid', v == null ? 'true' : 'false');
    if (v == null) return;
    R[c[0]][c[1]] = clamp(cols[c[1]].fromShown ? cols[c[1]].fromShown(v) : v, cols[c[1]].min, cols[c[1]].max);
    emit(false);
  }, sig);
  const commitCell = (t) => {
    const c = cellOf(t);
    if (!c) return;
    t.value = fmtCell(c[1], R[c[0]][c[1]]);
    t.setAttribute('aria-invalid', 'false');
    emit(true);
  };
  body.addEventListener('change', (e) => commitCell(e.target), sig);
  body.addEventListener('keydown', (e) => {
    const c = cellOf(e.target);
    if (!c) return;
    if (e.key === 'Enter') { e.preventDefault(); commitCell(e.target); return; }
    if (e.key === 'Escape') { e.target.value = fmtCell(c[1], R[c[0]][c[1]]); e.target.setAttribute('aria-invalid', 'false'); e.stopPropagation(); return; }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const col = cols[c[1]];
    R[c[0]][c[1]] = clamp(col.step(R[c[0]][c[1]], e.key === 'ArrowUp' ? 1 : -1, e.shiftKey), col.min, col.max);
    e.target.value = fmtCell(c[1], R[c[0]][c[1]]);
    emit(true);
  }, sig);
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button.del');
    if (!b || b.disabled) return;
    const i = +b.dataset.i;
    if (R.length <= min) return;
    R.splice(i, 1);
    render(R.length ? [Math.min(i, R.length - 1), 0] : null);
    emit(true);
  }, sig);
  addBtn.addEventListener('click', () => {
    if (R.length >= max) return;
    R.push(newRow(R).map((v, j) => clamp(v, cols[j].min, cols[j].max)));
    render([R.length - 1, 0]);
    emit(true);
  }, sig);

  return {
    el,
    set(rows) {
      const next = (rows || []).map((r) => cols.map((c, j) => clamp(+r[j] || 0, c.min, c.max)));
      const same = next.length === R.length && next.every((r, i) => r.every((v, j) => Math.abs(v - R[i][j]) < 1e-9));
      if (same) return;
      const active = el.contains(document.activeElement) ? cellOf(document.activeElement) : null;
      if (next.length === R.length) {
        R = next;
        for (const inp of body.querySelectorAll('input')) {
          const c = cellOf(inp);
          if (active && c[0] === active[0] && c[1] === active[1]) continue; // Feld mit Fokus nicht überschreiben
          inp.value = fmtCell(c[1], R[c[0]][c[1]]);
        }
      } else { R = next; render(active); }
    },
    get value() { return copy(); },
    destroy() { ac.abort(); el.remove(); },
  };
}

const semis = (v, dir, fine) => v * 2 ** ((dir * (fine ? 0.1 : 1)) / 12);
const fmtHzCell = (v) => num(v, v < 100 ? 1 : 0);
const fmtSig = (v, d) => num(v, d);

/**
 * Tabelle der Resonanzen [[Hz, ms, Pegel], …] (wie K.modal). Pfeiltasten im Feld: Hz in Halbtönen, ms ×1,1, Pegel ±0,05
 * (mit Umschalt jeweils ein Zehntel). opts.max = 12, opts.ranges = { hz: [20, 20000], ms: [0.5, 4000], gain: [0, 1] } (Vorgabe wie in core/patch.js).
 * → { set(modes), destroy, el }  (set nimmt auch { modes })
 */
export function modesEditor(host, { modes = [[800, 60, 1], [1250, 40, 0.6], [2100, 25, 0.35]], onInput = null, onCommit = null, max = 12, min = 1, ranges = {} } = {}) {
  const r = { hz: [20, 20000], ms: [0.5, 4000], gain: [0, 1], ...ranges }; // wie SOURCES.modal.params.modes.cols in core/patch.js
  const t = tableEditor(host, {
    rows: modes, max, min, onInput, onCommit, addLabel: '+ Resonanz', rowLabel: 'Resonanz',
    cols: [
      { label: 'Frequenz', unit: 'Hz', min: r.hz[0], max: r.hz[1], fmt: fmtHzCell, step: semis },
      { label: 'Abklingzeit', unit: 'ms', min: r.ms[0], max: r.ms[1], fmt: (v) => fmtSig(v, v < 10 ? 1 : 0), step: (v, d, f) => v * (1 + (f ? 0.01 : 0.1)) ** d },
      { label: 'Pegel', unit: '', min: r.gain[0], max: r.gain[1], fmt: (v) => fmtSig(v, v > 0 && v < 0.1 ? 3 : 2), step: (v, d, f) => Math.round((v + d * (f ? 0.005 : 0.05)) * 1000) / 1000 },
    ],
    newRow: (R) => { const l = R[R.length - 1]; return l ? [l[0] * 1.5, l[1] * 0.75, l[2] * 0.6] : [800, 60, 1]; },
  });
  return { el: t.el, set: (v) => t.set(Array.isArray(v) ? v : v?.modes), get value() { return t.value; }, destroy: t.destroy };
}

/**
 * Tabelle der Echos [[s, dB], …] (wie K.echo). Die Zeit erscheint in ms, die Werte bleiben Sekunden.
 * Pfeiltasten: ms ×1,1 bzw. ±1 dB (mit Umschalt fein). opts.max = 8, opts.ranges = { s: [0.001, 2], db: [-60, 6] } (Vorgabe wie in core/patch.js).
 * → { set(taps), destroy, el }  (set nimmt auch { taps })
 */
export function tapsEditor(host, { taps = [[0.14, -6], [0.26, -10]], onInput = null, onCommit = null, max = 8, min = 1, ranges = {} } = {}) {
  const r = { s: [0.001, 2], db: [-60, 6], ...ranges }; // wie EFFECTS.echo.params.taps.cols in core/patch.js
  const t = tableEditor(host, {
    rows: taps, max, min, onInput, onCommit, addLabel: '+ Echo', rowLabel: 'Echo',
    cols: [
      { label: 'Zeit', unit: 'ms', min: r.s[0], max: r.s[1], fmt: (v) => num(v * 1000, v < 0.01 ? 1 : 0), fromShown: (v) => v / 1000, step: (v, d, f) => (f ? v + d * 0.001 : v * 1.1 ** d) },
      { label: 'Pegel', unit: 'dB', min: r.db[0], max: r.db[1], fmt: (v) => num(v, 1), step: (v, d, f) => Math.round((v + d * (f ? 0.1 : 1)) * 10) / 10 },
    ],
    newRow: (R) => { const l = R[R.length - 1]; return l ? [l[0] + 0.12, l[1] - 4] : [0.14, -6]; },
  });
  return { el: t.el, set: (v) => t.set(Array.isArray(v) ? v : v?.taps), get value() { return t.value; }, destroy: t.destroy };
}
