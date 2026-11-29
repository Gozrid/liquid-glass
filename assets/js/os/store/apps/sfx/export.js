// export.js — Klangschmiede: Ausgabe-Dialog, Code-Erzeugung, Ablage, Einsatz in Sperrzone, Feld „Ziel“
//
// openExport(app, { items })   Dialog „Ausgeben“ → Promise<{ dest, files, paths } | null>
//     Was: dieser Klang (Variante) · alle Varianten · bei items die Einträge der Bibliothek (Variante 1 oder alle).
//     Format: WAV 16 / 24 / 32 Bit (Gleitkomma), 48 / 44,1 / 22,05 kHz, Mono erzwingen, Hall der Vorschau (app.prefs.room) einrechnen.
//     Wohin: auf das Gerät (eine Datei als .wav, mehrere als .zip) oder einzeln nach ~/Musik/Klangschmiede (Data-URL, audio/wav).
//     Daneben: Patch (.klang.json) und Code (Rezept, make, Tonfolge) in die Zwischenablage.
//     items = [{ id, label, variants, get(v) → Promise<{ ch, sr }> }] (Vertrag 7.6); ohne items der Klang der Schmiede.
//
// patchToCode(patch, { as = 'rezept', name, meta, date }) → Text (bei 'tones' null, wenn patchToTones null liefert)
//     Gedruckt wird das Programm aus compile() (Kopf von core/patch.js) – derselbe Rechenkern mit denselben Zahlen, also dieselben
//     Abtastwerte wie run (Abweichung 0; Prüfung: .claude/sfx-tests/unit/x-code.test.mjs).
//     'rezept': rezept('<name>', { n, bus, gain: spitze(<dB>, '<bus>'), prio, cap, reach, send, sendD, *make(K, rnd, v) { … } });
//               für shooter.js. make ist ein Generator (gibt nach jeder Schicht mit yield ab, das Backen des Spiels verteilt ihn so auf
//               mehrere Scheiben). Die Saat steht im Text; rnd des Spiels bleibt ungenutzt, die Variante kommt aus K.variant.
//               Rauschen mit Körnung (LIB) und Raumantworten (K.room) stehen im Text selbst – er braucht in shooter.js nur rezept und spitze.
//               meta = { n, bus, gain (dB vor dem Bus, mit Versatz), prio, cap, reach, send, sendD, loop, later, busDb }; fehlt es, gilt
//               patch.use.shooter (gain + offset), sonst die Vorgaben von rezept(). n aus meta ersetzt das n des Patches (wie beim Einsatz).
//     'make':   function make(K, rnd, v) { … } – dieselbe Rechnung als einfache Funktion (Rückgabe Float32Array oder { ch }).
//     'tones':  Eintrag einer Tabelle sounds (Vertrag 7.3): <schlüssel>: { label, tones: [{ type, f, f2, dur, vol, attack, when }, …] },
//
// mountTarget(host, app) → { destroy() }   Feld „Ziel“ der Schmiede: Datei · Sperrzone · Tonfolge (schmal, rund 260 px).
//     Sperrzone: Rezept wählen (Suche; vorbelegt aus use.shooter.name, sonst dem Rezept, aus dem der Klang stammt, oder dem Zwilling des
//     Werksklangs), Angaben des Rezepts, Pegelversatz, Einsetzen, Zurücknehmen, Original anhören, Im Spiel anhören, Rezept-Code kopieren,
//     Stand im Spiel („Original“, „Ersatz – entspricht diesem Klang“ oder „geändert seit dem Einsetzen“). Rezept und Versatz stehen im
//     Patch unter use.shooter = { name, bus, gain, prio, cap, reach, send, sendD, n, loop, later, offset } (gain ohne Versatz).
//
// einsatz   Ersatz-Klänge für Sperrzone, gespeichert unter appStore('sfx') 'einsatz' = { shooter: { <rezept>: { patch, gain, at } } }
//           (patch normalisiert, gain = Versatz in dB, at = Zeitpunkt) – genau so liest shooter.js sie beim Laden wieder ein.
//   list()                  → Namen der gespeicherten Ersatz-Klänge
//   get(name)               → { patch, gain, at } oder null
//   set(name, patch, gain)  speichert sofort; ist das Spiel geladen, wirkt es auch sofort (klang.replace). → Promise<boolean: im Spiel aktiv>
//   remove(name), clear()   nimmt zurück (Speicher und laufendes Spiel: replace(name, null) stellt das Original bis aufs Bit her)
//   attach(klang)           das Modul hat jemand anderes geladen (Bibliothek): ab jetzt wirken set/remove/clear darauf
//   status(name, patch?, gain?) → { stored, live, same, sameGain }   (live: null = Spiel nicht geladen)
//   on(fn) → abmelden       fn(name) nach jeder Änderung
//   „Geladen“ heißt: sys.apps.get('shooter').mount ist eine Funktion (oder attach/loadShooter). set lädt shooter.js nie nach.
// loadShooter() → Promise<klang>   lädt shooter.js unter derselben Adresse wie der Store (nur auf Wunsch des Nutzers: Ziel „Sperrzone“).
// copyText(text, app, was) → Promise<boolean>   Zwischenablage mit Rückfall (verstecktes Textfeld, execCommand) und Rückmeldung.

import { h } from '../../../../core/util.js';
import { forge, KSR } from '../../../../core/forge.js';
import { normalize, compile, renderPatch, patchToTones, patchLength, LIB, ROOMS, SOURCES, EFFECTS } from '../../../../core/patch.js';
import { playTones } from '../../../../core/audio.js';
import { sys } from '../../../sys.js';
import { bus } from '../../../bus.js';
import { vfs, HOME } from '../../../vfs.js';
import { style, appStore, download, saveDialog } from '../../../kit.js';
import { encodeWav, resample, zip, toDataUrl } from './wav.js';
import { fmt, seg, section, param } from './ui.js';

const WAV_DIR = `${HOME}/Musik/Klangschmiede`;
const SHOOTER_URL = new URL('../shooter.js', import.meta.url).href;     // dieselbe Adresse wie im Store (registry.moduleUrl)
/** Pegel der Busse wie BUSSE in shooter.js – nur Rückfall, wenn das Spiel nicht geladen ist (klang.busse geht vor). */
const BUSSE = { waffe: 0, welt: -3, foley: -8, ui: -10, amb: -18, musik: -14 };
const BUS_LABEL = { waffe: 'Waffe', welt: 'Welt', foley: 'Foley', ui: 'Oberfläche', amb: 'Umgebung', musik: 'Musik' };
/** Vorgaben von rezept() in shooter.js */
const REZEPT = { n: 3, bus: 'ui', gain: 0, prio: 5, cap: 4, reach: 0, send: 0, sendD: 0, loop: false, later: false };
const PREVIEW_SEND = 0.35;                                               // Hallanteil, mit dem der Spieler die Vorschau spielt

style('sfx-export', `
.sfxx-dlg { display: grid; gap: 12px; min-height: 0; overflow: auto; margin: 0 -4px; padding: 0 4px; font-size: 12.5px; }
.sfxx-form { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 10px 12px; align-items: start; }
.sfxx-form > .k { padding-top: 5px; font-size: 11px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: var(--fg-3); }
.sfxx-form > .v { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; min-width: 0; }
.sfxx-form .gseg { max-width: 100%; }
.sfxx-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--fg-2); cursor: pointer; }
.sfxx-check input { width: 15px; height: 15px; margin: 0; accent-color: var(--accent); }
.sfxx-check.is-off { opacity: .5; cursor: default; }
.sfxx-name { flex: 1 1 220px; }
.sfxx-sum { font-size: 12px; color: var(--fg-2); font-variant-numeric: tabular-nums; }
.sfxx-note { font-size: 11.5px; color: var(--fg-3); text-wrap: pretty; }
.sfxx-note.warn { color: var(--c-amber); }
.sfxx-more { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding-top: 10px; border-top: .5px solid var(--line); }
.sfxx-more > span { margin-right: 2px; font-size: 11px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: var(--fg-3); }
.sfxx-dlg .kit-btn, .sfxx-target .kit-btn { padding: 4px 10px; font-size: 12px; border-radius: 8px; }

.sfxx-target { display: grid; gap: 8px; min-width: 0; font-size: 12px; }
.sfxx-target .gseg { width: 100%; }
.sfxx-target .gseg button { flex: 1; }
.sfxx-pane { display: grid; gap: 8px; min-width: 0; }
.sfxx-pane[hidden] { display: none; }
.sfxx-pane p { margin: 0; color: var(--fg-3); text-wrap: pretty; }
.sfxx-row { display: flex; flex-wrap: wrap; gap: 6px; }
.sfxx-pick { display: flex; align-items: center; gap: 6px; width: 100%; min-width: 0; height: 28px; padding: 0 8px; border: 0; border-radius: 8px; background: var(--well);
  box-shadow: inset 0 0 0 1px var(--line); color: var(--fg); font: 600 12px var(--mono); text-align: left; }
.sfxx-pick:hover { box-shadow: inset 0 0 0 1px var(--fg-4); }
.sfxx-pick:focus-visible { box-shadow: inset 0 0 0 1.5px var(--accent); outline: 0; }
.sfxx-pick > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sfxx-pick > i { flex: none; font-style: normal; font: 500 10.5px var(--font); color: var(--fg-3); }
.sfxx-pick.is-empty > span { font-family: var(--font); color: var(--fg-3); }
.sfxx-finder { display: grid; gap: 4px; }
.sfxx-finder[hidden] { display: none; }
.sfxx-finder .kit-field { width: 100%; height: 28px; padding: 4px 9px; font-size: 12px; }
.sfxx-list { max-height: 190px; overflow: auto; padding: 2px; border-radius: 8px; background: var(--well); box-shadow: inset 0 0 0 1px var(--line); }
.sfxx-list [role="option"] { display: flex; align-items: baseline; gap: 6px; padding: 3px 7px; border-radius: 6px; cursor: pointer; }
.sfxx-list [role="option"] b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 600 11.5px var(--mono); }
.sfxx-list [role="option"] i { flex: none; font-style: normal; font-size: 10.5px; color: var(--fg-3); }
.sfxx-list [role="option"].is-active { background: var(--accent); color: #fff; }
.sfxx-list [role="option"].is-active i { color: rgba(255, 255, 255, .8); }
.sfxx-list .none { padding: 6px 8px; color: var(--fg-3); }
.sfxx-info { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 2px 10px; margin: 0; }
.sfxx-info dt { color: var(--fg-3); }
.sfxx-info dd { margin: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.sfxx-state { display: grid; gap: 2px; padding: 7px 9px; border-radius: 8px; background: var(--raise); }
.sfxx-state b { font-weight: 650; }
.sfxx-state span { color: var(--fg-3); }
.sfxx-state.is-live { box-shadow: inset 3px 0 0 var(--accent); }
.sfxx-state.is-changed { box-shadow: inset 3px 0 0 var(--c-amber); }
.sfxx-state .ok { color: var(--c-mint); }
.sfxx-state .chg { color: var(--c-amber); }
.sfxx-hint { margin: 0; font-size: 11.5px; color: var(--c-amber); text-wrap: pretty; }
.sfxx-hint[hidden] { display: none; }
.sfxx-pre { max-height: 132px; margin: 0; overflow: auto; padding: 6px 8px; border-radius: 8px; background: var(--well); font: 10.5px/1.45 var(--mono); white-space: pre; color: var(--fg-2); }
.sfxx-why { display: grid; gap: 3px; margin: 0; padding-left: 16px; color: var(--fg-2); }
/* helles Design: Minze und Bernstein abdunkeln (wie die Messwerte der Schmiede), sonst kaum lesbar */
[data-theme="light"] .sfxx-state .ok { color: color-mix(in srgb, var(--c-mint) 60%, #000); }
[data-theme="light"] :is(.sfxx-state .chg, .sfxx-hint, .sfxx-note.warn) { color: color-mix(in srgb, var(--c-amber) 55%, #000); }
`);

// ==========================================================================
// Kleine Helfer
// ==========================================================================
const db = () => appStore('sfx');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const range = (n) => Array.from({ length: Math.max(0, n | 0) }, (_, i) => i);
const plainObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** Dateiname ohne Zeichen, die ein Dateisystem ablehnt (auch nicht unter Windows), höchstens max Zeichen. */
export function safeFile(s, max = 60) {
  let t = String(s ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^[.\s]+/, '').slice(0, max).replace(/[.\s]+$/, '');
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(t)) t = `_${t}`;
  return t || 'Klang';
}
/**
 * Name für eine Datei in einem ZIP: nur ASCII (ä → ae, ß → ss, „“ weg, – → -). Das Flag „UTF-8“ im ZIP beachten nicht alle Programme
 * (das unzip von macOS und ältere Windows-Explorer machen aus „Öffnen.wav“ Zeichensalat oder brechen ab).
 */
export function zipName(s) {
  const t = String(s).replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[„“”‚‘’«»‹›]/g, '').replace(/[–—−]/g, '-').replace(/…/g, '...')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '_').replace(/\s+/g, ' ').trim();
  return t.replace(/^\.+/, '') || 'Klang.wav';
}
/** ASCII-Kennung aus einem Namen: „Münze groß“ → ['muenze', 'gross'] */
const words = (s) => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
const camel = (s) => { const w = words(s); const k = w.map((x, i) => (i ? x[0].toUpperCase() + x.slice(1) : x)).join('') || 'klang'; return /^\d/.test(k) ? `k${k}` : k; };
/** Zahl als JS-Ausdruck, rund-trip-genau (String() liefert die kürzeste Schreibweise, die genau diese Zahl ergibt). */
const num = (x) => (Object.is(x, -0) ? '-0' : String(x));
const quote = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')}'`;
/** Text für eine Kommentarzeile (Zeilenumbrüche beenden sonst den Kommentar). */
const oneLine = (s) => String(s ?? '').replace(/[\r\n\u2028\u2029]+/g, ' ').trim();
const today = () => new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const when = (ts) => new Date(ts).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

function mkdirs(dir) {
  let cur = '';
  for (const part of dir.split('/').filter(Boolean)) { cur += `/${part}`; if (!vfs.exists(cur)) vfs.mkdir(cur); }
}

/** Zwischenablage mit Rückfall; geht beides nicht, zeigt ein Dialog den Text zum Markieren. → Promise<boolean> */
export async function copyText(text, app = null, what = 'Text') {
  let ok = false;
  try {
    if (globalThis.navigator?.clipboard?.writeText) { await navigator.clipboard.writeText(text); ok = true; }
  } catch { ok = false; }
  if (!ok) {
    const before = document.activeElement;
    const ta = h('textarea', { value: text, readOnly: true, 'aria-hidden': 'true', style: { position: 'fixed', top: '0', left: '-9999px', width: '10px', height: '10px', opacity: '0' } });
    document.body.append(ta);
    try { ta.select(); ta.setSelectionRange(0, text.length); ok = !!document.execCommand?.('copy'); } catch { ok = false; }
    ta.remove();
    if (before?.isConnected) before.focus?.({ preventScroll: true });
  }
  if (ok) app?.toast(`${what} kopiert`);
  else if (app) {
    const area = h('textarea.kit-field', { value: text, readOnly: true, rows: 10, spellcheck: false, style: { font: '11px/1.4 var(--mono)', resize: 'vertical' } });
    requestAnimationFrame(() => { area.focus(); area.select(); });
    app.sheet({ title: `${what} kopieren`, text: 'Der Browser lässt das Kopieren hier nicht zu. Der Text ist markiert – mit ⌘C bzw. Strg+C kopieren.', body: area, wide: true });
  }
  return ok;
}

// ==========================================================================
// Code-Druck: Programm (compile) → JS-Text
// ==========================================================================
const K0 = forge(KSR);
const DEF_CACHE = new Map();
/** Vorgaben der Parameter eines Aufrufs, gelesen aus dem Quelltext der Funktion ({ f = 440, … } = {}); nur einfache Werte. */
function defaultsOf(fn, lib) {
  const key = `${lib ? 'LIB.' : ''}${fn}`;
  if (DEF_CACHE.has(key)) return DEF_CACHE.get(key);
  const out = {};
  const f = lib ? LIB[fn] : K0[fn];
  const m = typeof f === 'function' ? /\{([^{}]*)\}\s*=\s*\{\}/.exec(f.toString().slice(0, 600)) : null;
  if (m) {
    for (const part of m[1].split(/,(?![^[]*\])/)) {
      const d = /^\s*([A-Za-z_$][\w$]*)\s*=\s*('[^'\\]*'|-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|true|false)\s*$/.exec(part);
      if (!d) continue;
      const lit = d[2];
      out[d[1]] = lit[0] === "'" ? lit.slice(1, -1) : lit === 'true' ? true : lit === 'false' ? false : Number(lit);
    }
  }
  DEF_CACHE.set(key, out);
  return out;
}
const isFactor = (x) => plainObj(x) && (x.k === 'f' || x.k === 't' || x.k === 'g') && typeof x.v === 'number';
const isRef = (x) => plainObj(x) && typeof x.ref === 'string';

/**
 * Drucker für einen Block (Schicht oder Summe). w = Gewicht des Blocks: Faktoren mit genau diesem Gewicht heißen F, T, G
 * (const F = 1 + (V.fk - 1) * w, …), andere stehen ausgeschrieben – dieselben Formeln wie in run, also bitgleich.
 */
function scope(w, refs) {
  const used = new Set();
  const factor = (x) => {
    if (x.w === w) { const n = { f: 'F', t: 'T', g: 'G' }[x.k]; used.add(n); return `${num(x.v)} * ${n}`; }
    if (x.k === 'g') return `${num(x.v)} * V.gk ** ${num(x.w)}`;
    return `${num(x.v)} * (1 + (V.${x.k}k - 1) * ${num(x.w)})`;
  };
  const expr = (x) => {
    if (typeof x === 'number') return num(x);
    if (typeof x === 'string') return quote(x);
    if (typeof x === 'boolean' || x === null || x === undefined) return String(x);
    if (Array.isArray(x)) return `[${x.map(expr).join(', ')}]`;
    if (isFactor(x)) return factor(x);
    if (isRef(x)) return `${refs[x.ref] || x.ref}[${x.i === 'c' ? 'c' : num(x.i)}]`;
    return `{ ${entries(x).join(', ')} }`;
  };
  const entries = (o) => Object.entries(o).map(([k, v]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : quote(k)}: ${expr(v)}`);
  const decl = () => {
    const d = [];
    if (used.has('F')) d.push(`F = 1 + (V.fk - 1) * ${num(w)}`);
    if (used.has('T')) d.push(`T = 1 + (V.tk - 1) * ${num(w)}`);
    if (used.has('G')) d.push(`G = V.gk ** ${num(w)}`);
    return d;
  };
  return { expr, entries, decl, used, name: (ref) => refs[ref] || ref };
}

const MAX = 132;
/**
 * Aufruf drucken: head(args)tail. Ein Objekt als letztes Argument darf über mehrere Zeilen umbrechen (Einträge aufgefüllt bis MAX
 * Zeichen, Folgezeilen mit pad + 2 Leerzeichen); Einträge, die genau der Vorgabe der Funktion entsprechen (omit), entfallen.
 */
function callLines(pad, head, args, S, { tail = ';', omit = null, subst = null } = {}) {
  const fix = (s) => (subst ? subst(s) : s);
  const parts = args.map((a, i) => {
    if (i === args.length - 1 && plainObj(a) && !isFactor(a) && !isRef(a)) {
      const obj = omit ? Object.fromEntries(Object.entries(a).filter(([k, v]) => !(k in omit && Object.is(v, omit[k])))) : a;
      return { obj: S.entries(obj) };
    }
    return fix(S.expr(a));
  });
  const lastObj = parts.length && typeof parts[parts.length - 1] === 'object' ? parts.pop().obj : null;
  if (lastObj && !lastObj.length) return [`${pad}${head}(${parts.join(', ')})${tail}`];                // nur Vorgaben: Objekt weglassen
  const flat = `${head}(${[...parts, ...(lastObj ? [`{ ${lastObj.join(', ')} }`] : [])].join(', ')})${tail}`;
  if (!lastObj || pad.length + flat.length <= MAX) return [`${pad}${flat}`];
  const out = [`${pad}${head}(${[...parts, '{'].join(', ')}`];
  let line = '';
  for (const e of lastObj) {
    if (pad.length + 3 + e.length > MAX && /^[\w$]+: \[\[/.test(e)) {          // lange Tabelle (Resonanzen, Punkte, Echos): Zeilen umbrechen
      if (line) { out.push(`${pad}  ${line}`); line = ''; }
      out.push(...wrapRows(e, `${pad}  `));
      continue;
    }
    const add = line ? `${line} ${e},` : `${e},`;
    if (line && pad.length + 2 + add.length > MAX) { out.push(`${pad}  ${line}`); line = `${e},`; } else line = add;
  }
  if (line) out.push(`${pad}  ${line}`);
  out.push(`${pad}})${tail}`);
  return out;
}
/** 'modes: [[…], […]]' → mehrere Zeilen, die Einträge der Tabelle aufgefüllt bis MAX. */
function wrapRows(e, pad) {
  const i0 = e.indexOf('[');
  const inner = e.slice(i0 + 1, -1), items = [];
  let d = 0, s = 0;
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '[') d++;
    else if (inner[i] === ']') d--;
    else if (inner[i] === ',' && d === 0) { items.push(inner.slice(s, i).trim()); s = i + 1; }
  }
  items.push(inner.slice(s).trim());
  const out = [`${pad}${e.slice(0, i0)}[`];
  let line = '';
  for (const it of items) {
    const add = line ? `${line} ${it},` : `${it},`;
    if (line && pad.length + 2 + add.length > MAX) { out.push(`${pad}  ${line}`); line = `${it},`; } else line = add;
  }
  if (line) out.push(`${pad}  ${line}`);
  out.push(`${pad}],`);
  return out;
}

/** Quelltext einer Hilfe aus LIB als Methode eines Objektliterals, eingerückt mit pad. */
function libMethod(fn, pad) {
  const [first, ...rest] = LIB[fn].toString().split('\n');
  const ind = Math.min(...rest.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length), 99);
  return [`${pad}${first.trim()}`, ...rest.map((l) => (l.trim() ? `${pad}${l.slice(Math.min(ind, l.match(/^\s*/)[0].length))}` : ''))];
}

/** Rumpf von make(K, rnd, v) für ein Programm. gen: nach jeder Schicht yield (Generator für das Backen in Scheiben). */
function printBody(prog, patch, { gen = false, pad = '  ' } = {}) {
  const hd = prog.head;
  const solo = new Set(hd.solo);
  const act = prog.steps.filter((s) => !(s.layer != null && solo.size && !solo.has(s.layer)));
  const libs = [...new Set(act.filter((s) => s.lib).map((s) => s.fn))];
  const stereo = hd.ch === 2;
  const SI = scope(NaN, {});                                        // Faktoren ausgeschrieben (Kopf und Länge der Summe)
  const L = [];
  L.push(`${pad}// Streuung der Variante v von ${hd.n} (Variante 0 ist der Klang wie eingestellt)`);
  L.push(`${pad}const V = K.variant(${num(hd.seed)}, v, ${num(hd.n)}, ${SI.expr(hd.vary)});`);
  if (act.some((s) => s.span != null)) {
    L.push(`${pad}const upTo = (x, s, fn) => {   // Hüllkurven und „Rückwärts“ wirken nur bis s, danach Stille`,
      `${pad}  const m = Math.max(1, Math.min(x.length, Math.round(s * K.SR)));`, `${pad}  fn(x.subarray(0, m));`, `${pad}  x.fill(0, m);`, `${pad}};`);
  }
  if (act.some((s) => s.op === 'norm') || hd.peak > 0) {
    L.push(`${pad}const norm = (peak) => {   // gemeinsame Spitze aller Kanäle auf peak`, `${pad}  let p = 0;`,
      `${pad}  for (const x of out) p = Math.max(p, K.peak(x));`, `${pad}  if (p > 0) for (const x of out) K.gain(x, peak / p);`, `${pad}};`);
  }
  if (libs.length) {
    L.push(`${pad}const LIB = {   // Hilfen aus core/patch.js`);
    for (const fn of libs) { const m = libMethod(fn, `${pad}  `); m[m.length - 1] += ','; L.push(...m); }
    L.push(`${pad}};`);
  }
  L.push(`${pad}const P = [];   // Einsätze der Schichten: [Feld, Zeit in s, Pegel, Seite]`);

  // Schritte in Blöcke: je Schicht einer, dann die Summe
  const blocks = [];
  for (const s of act) {
    const key = s.layer != null ? `L:${s.layer}` : 'M';
    if (!blocks.length || blocks[blocks.length - 1].key !== key) blocks.push({ key, layer: s.layer, steps: [] });
    blocks[blocks.length - 1].steps.push(s);
  }
  const roomsOf = (steps) => Object.fromEntries(steps.filter((s) => s.op === 'room').map((s, j) => [s.to, `q${j + 1}`]));
  /** call bzw. master → Zeilen. target: Feld, auf dem der Aufruf arbeitet. */
  const callOf = (s, target, S, pd, prefix = '', tail = ';') => {
    const head = `${prefix}${s.lib ? 'LIB.' : 'K.'}${s.fn}`;
    const args = [...(s.lib ? ['\u0001K'] : []), '\u0001x', ...(s.rnd ? ['\u0001r'] : []), ...s.args];
    const subst = (t) => t.replace(/'\u0001K'/g, 'K').replace(/'\u0001x'/g, target).replace(/'\u0001r'/g, 'r');
    return callLines(pd, head, args, S, { omit: defaultsOf(s.fn, s.lib), subst, tail });
  };
  const calls = (steps, S, pd, lines, target) => {
    for (const s of steps) {
      if (s.op === 'norm') { lines.push(`${pd}norm(${num(s.peak)});`); continue; }
      if (s.op !== 'call' && s.op !== 'master') continue;
      const master = s.op === 'master';
      if (s.span != null) lines.push(...callOf(s, 'y', S, pd, `${master ? 'for (const x of out) upTo(x' : `upTo(${target}`}, ${S.expr(s.span)}, (y) => `, ');'));
      else if (!master) lines.push(...callOf(s, target, S, pd));
      else if (JSON.stringify(s.args).includes('"i":"c"')) lines.push(...callOf(s, 'out[c]', S, pd, 'for (let c = 0; c < out.length; c++) '));
      else lines.push(...callOf(s, 'x', S, pd, 'for (const x of out) '));
    }
  };

  const info = new Map(patch.layers.map((l) => [l.id, l]));
  let k = 0;
  const pd = `${pad}  `;
  for (const b of blocks) {
    if (b.key === 'M') continue;
    k++;
    const l = info.get(b.layer) || null;
    const S = scope(l ? l.vary : 1, roomsOf(b.steps));
    const body = [];
    const buf = b.steps.find((s) => s.op === 'buf'), rng = b.steps.find((s) => s.op === 'rng');
    const bufText = isFactor(buf.sec) ? `K.buf(Math.min(12, ${S.expr(buf.sec)}))` : `K.buf(${num(Math.min(12, buf.sec))})`;
    body.push(`${pd}const a = ${bufText}${rng ? `, r = V.rng(${quote(rng.salt)})` : ''};`);
    for (const s of b.steps) if (s.op === 'room') body.push(...callLines(pd, `const ${S.name(s.to)} = K.room`, [s.args], S, { omit: defaultsOf('room') }));
    calls(b.steps, S, pd, body, 'a');
    for (const s of b.steps) if (s.op === 'place') body.push(`${pd}P.push([a, ${S.expr(s.at)}, ${S.expr(s.gain)}, ${S.expr(s.pan)}]);`);
    const fx = l ? l.fx.filter((x) => x.on).map((x) => EFFECTS[x.type]?.label).filter(Boolean) : [];
    L.push(`${pad}{ // Schicht ${k}${l ? ` „${oneLine(l.name)}“: ${SOURCES[l.src.type]?.label || l.src.type}${fx.length ? ` → ${fx.join(' → ')}` : ''}` : ''}`);
    const d = S.decl();
    if (d.length) L.push(`${pd}const ${d.join(', ')};`);
    L.push(...body, `${pad}}`);
    if (gen) L.push(`${pad}yield;`);
  }

  // Summe
  const sum = act.find((s) => s.op === 'sum');
  const mfx = patch.master.filter((x) => x.on).map((x) => EFFECTS[x.type]?.label).filter(Boolean);
  L.push(`${pad}// Summe${mfx.length ? `: ${mfx.join(' → ')}` : ''}`);
  if (isFactor(sum.len) || sum.len > 0) L.push(`${pad}let L = Math.round(${SI.expr(sum.len)} * K.SR);`);
  else {
    L.push(`${pad}let L = 0;`);
    L.push(`${pad}for (const [a, at] of P) L = Math.max(L, Math.round(at * K.SR) + a.length);`);
    if (sum.tail) L.push(`${pad}L += Math.round(${num(sum.tail)} * K.SR);   // Ausklang der Kette der Summe`);
  }
  L.push(`${pad}L = Math.min(Math.round(12 * K.SR), Math.max(Math.round(0.005 * K.SR), L));`);
  L.push(`${pad}const out = ${stereo ? '[new Float32Array(L), new Float32Array(L)]' : '[new Float32Array(L)]'};`);
  L.push(`${pad}for (const [a, at, gain, pan] of P) K.place(${stereo ? 'out' : 'out[0]'}, a, { at, gain, pan });`);
  const ms = (blocks.find((b) => b.key === 'M')?.steps || []).filter((s) => s.op !== 'sum');
  if (ms.length) {
    const S = scope(1, roomsOf(ms));
    const body = [];
    for (const s of ms) {
      if (s.op === 'rng') body.push(`${pd}const r = V.rng(${quote(s.salt)});`);
      else if (s.op === 'room') body.push(...callLines(pd, `const ${S.name(s.to)} = K.room`, [s.args], S, { omit: defaultsOf('room') }));
    }
    calls(ms, S, pd, body, 'x');
    L.push(`${pad}{ // Kette der Summe, je Kanal`);
    const d = S.decl();
    if (d.length) L.push(`${pd}const ${d.join(', ')};`);
    L.push(...body, `${pad}}`);
  }
  L.push(`${pad}for (const x of out) for (let i = 0; i < x.length; i++) if (!Number.isFinite(x[i])) x[i] = 0;   // Sicherung wie in run`);
  if (hd.dc) L.push(`${pad}for (const x of out) K.dc(x);`);
  if (hd.peak > 0) L.push(`${pad}norm(${num(hd.peak)});`);
  L.push(`${pad}return ${stereo ? '{ ch: out }' : 'out[0]'};`);
  return L;
}
/** Angaben für ein Rezept: meta, sonst patch.use.shooter (gain + offset), sonst die Vorgaben von rezept(). */
function rezeptMeta(patch, meta) {
  const u = plainObj(patch.use?.shooter) ? patch.use.shooter : null;
  const base = meta || (u ? { ...u, gain: (Number(u.gain) || 0) + (Number(u.offset) || 0) } : {});
  const m = { ...REZEPT, n: patch.n, ...Object.fromEntries(Object.entries(base).filter(([, v]) => v !== undefined && v !== null)) };
  m.n = Math.max(1, Math.min(8, Math.round(Number(m.n) || patch.n)));
  return m;
}

/** → Text. as: 'rezept' | 'make' | 'tones' (siehe Kopf). */
export function patchToCode(patch, { as = 'rezept', name = '', meta = null, date = null } = {}) {
  const p0 = normalize(patch);
  const label = oneLine(p0.name) || 'Klang';
  const stamp = date || today();
  if (as === 'tones') {
    const tones = patchToTones(p0);
    if (!tones) return null;
    const def = { type: 'sine', dur: 0.12, vol: 0.2, attack: 0.004 };       // Vorgaben von tone() in core/audio.js
    const row = (t) => {
      const e = [];
      if (t.type !== def.type) e.push(`type: ${quote(t.type)}`);
      e.push(`f: ${num(t.f)}`);
      if (t.f2) e.push(`f2: ${num(t.f2)}`);
      for (const k of ['dur', 'vol', 'attack']) if (!Object.is(t[k], def[k])) e.push(`${k}: ${num(t[k])}`);
      if (t.when) e.push(`when: ${num(t.when)}`);
      return `  { ${e.join(', ')} },`;
    };
    return [
      `// ${label} – aus der Klangschmiede, ${stamp}. Tonfolge für tone() / playTones() aus core/audio.js (Eintrag einer Tabelle sounds)`,
      `${camel(name || p0.name)}: { label: ${quote(label)}, tones: [`,
      ...tones.map(row),
      '] },',
      '',
    ].join('\n');
  }
  if (as === 'make') {
    const prog = compile(p0);
    return [
      `// ${label} – aus der Klangschmiede, ${stamp}. make(K, rnd, v) für den Rechenkern core/forge.js (K = forge(48000)):`,
      `// Variante v von ${p0.n} (Saat ${p0.seed}); rnd wird nicht gebraucht. Liefert ${p0.ch === 2 ? '{ ch: [links, rechts] }' : 'ein Float32Array'}${p0.peak > 0 ? ` mit Spitze ${num(p0.peak)}` : ''}.`,
      'function make(K, rnd, v) {',
      ...printBody(prog, p0, { gen: false, pad: '  ' }),
      '}',
      '',
    ].join('\n');
  }
  // Rezept für shooter.js
  const m = rezeptMeta(p0, meta);
  const p = m.n === p0.n ? p0 : normalize({ ...p0, n: m.n });
  const prog = compile(p);
  const rname = name || p0.use?.shooter?.name || `eigen.${words(p0.name).join('_') || 'klang'}`;
  const busDb = Number.isFinite(m.busDb) ? m.busDb : BUSSE[m.bus];
  const gain = Number(m.gain) || 0;
  const gainText = Number.isFinite(busDb) ? `spitze(${num(Math.round((gain + busDb) * 100) / 100)}, ${quote(m.bus)})` : num(Math.round(gain * 100) / 100);
  const on = p.layers.filter((l) => l.on), solo = on.filter((l) => l.solo);
  const props = [`n: ${m.n}`, `bus: ${quote(m.bus)}`, `gain: ${gainText}`, `prio: ${num(+m.prio || 0)}`, `cap: ${num(+m.cap || 0)}`, `reach: ${num(+m.reach || 0)}`, `send: ${num(+m.send || 0)}`, `sendD: ${num(+m.sendD || 0)}`];
  if (m.loop) props.push('loop: true');
  if (m.later) props.push('later: true');
  return [
    `// ${label} – aus der Klangschmiede, ${stamp}. Rezept „${oneLine(rname)}“.`,
    `// ${(solo.length || on.length)} ${(solo.length || on.length) === 1 ? 'Schicht' : 'Schichten'}${solo.length ? ' (nur die Solo-Schichten)' : ''}, ${m.n} ${m.n === 1 ? 'Variante' : 'Varianten'}, Saat ${p.seed}. Der Zufall kommt aus der Saat (K.variant), rnd bleibt ungenutzt.`,
    '// Einfügen in shooter.js, Abschnitt 8b, hinter dem bisherigen Rezept (ein späterer Aufruf von rezept() ersetzt den früheren).',
    '// Braucht dort nur rezept() und spitze(); Raumantworten und Hilfen stehen im Text.',
    `rezept(${quote(rname)}, {`,
    `  ${props.join(', ')},`,
    '  *make(K, rnd, v) {',
    ...printBody(prog, p, { gen: true, pad: '    ' }),
    '  },',
    '});',
    '',
  ].join('\n');
}

// ==========================================================================
// Einsatz in Sperrzone
// ==========================================================================
let klangRef = null;
let loadJob = null;
const subs = new Set();
const emit = (name) => { for (const fn of [...subs]) { try { fn(name); } catch (err) { console.error('[sfx] einsatz', err); } } };
const readAll = () => { const s = db().get('einsatz', null)?.shooter; return plainObj(s) ? { ...s } : {}; };
const writeAll = (shooter) => db().set('einsatz', { shooter });
/** Ist das Spiel (das Modul shooter.js) schon geladen? Dann kostet sein Import nichts. */
const gameLoaded = () => typeof sys?.apps?.get?.('shooter')?.mount === 'function';
/** Was am Klang hängt (ohne Name, Rubrik, Notiz, use und Zahl der Varianten – die gibt im Spiel das Rezept vor). */
const soundKey = (p) => { try { const x = normalize(p); return JSON.stringify({ ...x, name: '', cat: '', note: '', gen: '', use: {}, n: 0 }); } catch { return ''; } };

/**
 * Gespeicherte Ersatz-Klänge sofort einsetzen. shooter.js tut das beim Laden selbst (nach dem Import von patch.js, mit dem Stand
 * des Speichers danach); hier geschieht es gleich, damit Anzeige und Spiel nicht auf diesen Schritt warten. Doppelt schadet nicht.
 */
function ensureStored(k) {
  for (const [name, e] of Object.entries(readAll())) {
    if (!k.meta(name) || k.meta(name).replaced || !plainObj(e?.patch)) continue;
    try { applyLive(k, name, normalize(e.patch), +e.gain || 0); } catch (err) { console.warn(`[sfx] Ersatz für „${name}“ übersprungen`, err); }
  }
}
/** Lädt shooter.js (gleiche Adresse wie der Store, also dasselbe Modul wie das Spiel) → Promise<klang> */
export function loadShooter() {
  if (klangRef) return Promise.resolve(klangRef);
  if (!loadJob) {
    loadJob = import(SHOOTER_URL).then(async (mod) => {
      if (!mod.klang) throw new Error('Diese Fassung von Sperrzone hat keinen Anschluss für die Klangschmiede.');
      ensureStored(mod.klang);
      klangRef = mod.klang;
      emit(null);
      return klangRef;
    }).finally(() => { loadJob = null; });
  }
  return loadJob;
}
/** klang, wenn das Spiel geladen ist (ohne es zu laden), sonst null. */
async function liveKlang() {
  if (klangRef) return klangRef;
  if (!gameLoaded()) return null;
  try { return await loadShooter(); } catch { return null; }
}
function applyLive(k, name, patch, gain) {
  const m = k.meta(name);
  if (!m) return false;
  return k.replace(name, k.patchMake(renderPatch, patch, m.n), { gain }) || !!k.meta(name)?.replaced;
}

export const einsatz = {
  list: () => Object.keys(readAll()),
  get(name) { const e = readAll()[name]; return plainObj(e) && plainObj(e.patch) ? e : null; },
  /** Speichert sofort; wirkt sofort, wenn das Spiel geladen ist. → Promise<boolean: im laufenden Spiel aktiv> */
  set(name, patch, gain = 0) {
    let p;
    try { p = normalize(patch); } catch (err) { return Promise.reject(err); }
    const g = Number.isFinite(+gain) ? +gain : 0;
    if (klangRef && !klangRef.meta(name)) return Promise.reject(new RangeError(`Sperrzone hat kein Rezept „${name}“.`));
    const all = readAll();
    all[name] = { patch: p, gain: g, at: Date.now() };
    if (!writeAll(all)) return Promise.reject(new Error('Der Speicher des Browsers ist voll – der Ersatz-Klang ließ sich nicht sichern.'));
    emit(name);
    return liveKlang().then((k) => {
      if (!k) return false;
      if (!k.meta(name)) { const a = readAll(); delete a[name]; writeAll(a); emit(name); throw new RangeError(`Sperrzone hat kein Rezept „${name}“.`); }
      const ok = applyLive(k, name, p, g);
      emit(name);
      return ok;
    });
  },
  /** Nimmt zurück. → Promise<boolean: im laufenden Spiel zurückgenommen> */
  remove(name) {
    const all = readAll();
    const had = name in all;
    delete all[name];
    if (had) writeAll(all);
    emit(name);
    return liveKlang().then((k) => { const r = !!k && k.replace(name, null); emit(name); return r; });
  },
  /** Nimmt alles zurück (Speicher und laufendes Spiel). → Promise<Zahl der im Spiel zurückgenommenen Rezepte> */
  clear() {
    const names = Object.keys(readAll());
    writeAll({});
    emit(null);
    return liveKlang().then((k) => {
      if (!k) return 0;
      let n = 0;
      for (const name of new Set([...names, ...k.replaced()])) if (k.replace(name, null)) n++;
      emit(null);
      return n;
    });
  },
  /** Das Modul hat jemand anderes geladen (z. B. die Bibliothek): ab jetzt wirken set/remove/clear sofort darauf. */
  attach(k) { if (k && typeof k.replace === 'function' && klangRef !== k) { klangRef = k; emit(null); } return einsatz; },
  /** Stand eines Rezepts: stored = Eintrag im Speicher, live = im Spiel ersetzt (null: Spiel nicht geladen), same = Eintrag gleich patch. */
  status(name, patch = null, gain = null) {
    const stored = einsatz.get(name);
    const live = klangRef ? !!klangRef.meta(name)?.replaced : null;
    const same = stored && patch ? soundKey(stored.patch) === soundKey(patch) : null;
    const sameGain = stored && gain != null ? Math.abs((+stored.gain || 0) - (+gain || 0)) < 0.05 : null;
    return { stored, live, same, sameGain };
  },
  on(fn) { subs.add(fn); return () => subs.delete(fn); },
  /** Für das Feld „Ziel“ und Prüfungen: das angeschlossene klang (oder null). */
  get klang() { return klangRef; },
};

/** Angaben eines Rezepts ohne den Versatz des Ersatzes (gain wie im Original). */
function baseMeta(k, name) {
  const m = k.meta(name);
  if (!m) return null;
  const gain = m.gain - (Number(m.offset) || 0);             // meta().offset: Versatz des Ersatzes (shooter.js)
  return { name, bus: m.bus, gain: Math.round(gain * 1e6) / 1e6, prio: m.prio, cap: m.cap, reach: m.reach, send: m.send, sendD: m.sendD, n: m.n, loop: !!m.loop, later: !!m.later };
}

// ==========================================================================
// WAV aus einem Ergebnis: Hall, Mono, Rate, Format
// ==========================================================================
const KS = new Map();
const kAt = (sr) => { let K = KS.get(sr); if (!K) KS.set(sr, (K = forge(sr))); return K; };
const IRS = new Map();
/** Hall der Vorschau wie im Spieler: trocken + 0,35 · Rückweg · (Signal ⊛ Raumantwort), mit Platz für den Ausklang. */
function withRoom(ch, sr, zone) {
  const R = ROOMS[zone];
  const K = kAt(sr);
  const key = `${zone}@${sr}`;
  if (!IRS.has(key)) IRS.set(key, K.room(R));
  const ir = IRS.get(key);
  const n = ch[0].length + ir[0].length;
  const mix = PREVIEW_SEND * 10 ** ((R.ret || 0) / 20);
  const src = ch.length === 1 ? [ch[0], ch[0]] : ch;
  return src.slice(0, 2).map((c, i) => { const a = new Float32Array(n); a.set(c); return K.convolve(a, ir[i] || ir[0], { mix }); });
}
/** { ch, sr } → { bytes, sr, ch, len, gainDb } nach den Wünschen o = { bits, rate, mono, room } */
export function toWav(buf, o) {
  let ch = buf.ch.map((c) => Float32Array.from(c));           // Felder der Bank nie verändern
  let sr = buf.sr || KSR;
  if (o.room && ROOMS[o.room]) ch = withRoom(ch, sr, o.room);
  if (o.mono && ch.length > 1) { const m = new Float32Array(ch[0].length); for (const c of ch) for (let i = 0; i < m.length; i++) m[i] += c[i] / ch.length; ch = [m]; }
  if (o.rate && o.rate !== sr) { ch = ch.map((c) => resample(c, sr, o.rate)); sr = o.rate; }
  let p = 0;
  for (const c of ch) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > p) p = a; }
  let gainDb = 0;
  if (p > 1) { const g = 0.98 / p; gainDb = 20 * Math.log10(g); for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g; }   // sonst übersteuert die Datei
  return { bytes: encodeWav(ch, sr, { bits: o.bits || 16 }), sr, ch: ch.length, len: ch[0].length / sr, gainDb };
}

// ==========================================================================
// Dialog „Ausgeben“
// ==========================================================================
const BITS = [[16, '16 Bit'], [24, '24 Bit'], [32, '32 Bit Gleitkomma']];
const RATES = [[48000, '48 kHz'], [44100, '44,1 kHz'], [22050, '22,05 kHz']];
const sizeText = (b) => (b >= 1048576 ? `${fmt.num(b / 1048576, 1)} MB` : `${fmt.num(Math.max(1, Math.round(b / 1024)), 0)} KB`);

/** Dialog „Ausgeben“. → Promise<{ dest, files, paths } | null> (null: abgebrochen) */
export async function openExport(app, { items = null } = {}) {
  const S = app.S;
  const list = Array.isArray(items) ? items.filter((it) => it && typeof it.get === 'function') : null;
  if (list && !list.length) { app.toast('Nichts zum Ausgeben ausgewählt.'); return null; }
  const patch = S.patch;
  const n = list ? Math.max(1, ...list.map((it) => it.variants || 1)) : patch.n;
  const saved = app.db?.get('export', null) || {};
  const st = {
    what: saved.what === 'all' ? 'all' : 'one',
    bits: [16, 24, 32].includes(saved.bits) ? saved.bits : 16,
    rate: [48000, 44100, 22050].includes(saved.rate) ? saved.rate : 48000,
    mono: !!saved.mono, room: !!saved.room, dest: saved.dest === 'fableos' ? 'fableos' : 'device',
    name: list ? (list.length === 1 ? list[0].label : 'Klangschmiede') : patch.name,
  };
  const zone = app.prefs?.room && ROOMS[app.prefs.room] ? app.prefs.room : '';
  const variant = Math.min(S.variant || 0, patch.n - 1);

  const check = (label, key, disabled = false) => {
    const input = h('input', { type: 'checkbox', checked: !!st[key] && !disabled, disabled, onchange: () => { st[key] = input.checked; paint(); } });
    return h(`label.sfxx-check${disabled ? '.is-off' : ''}`, input, h('span', label));
  };
  const whatSeg = list
    ? seg([['one', 'Je Eintrag Variante 1'], ['all', 'Alle Varianten']], st.what, (v) => { st.what = v; paint(); }, 'Was')
    : seg([['one', `Variante ${variant + 1}`], ['all', `Alle ${patch.n} Varianten`]], st.what, (v) => { st.what = v; paint(); }, 'Was');
  const whatBox = h('div.v', list ? h('span', `${list.length} ${list.length === 1 ? 'Eintrag' : 'Einträge'} aus der Bibliothek ·`) : h('span', `„${patch.name}“ ·`), n > 1 ? whatSeg : h('span.kit-muted', 'ein Klang ohne Varianten'));
  const nameIn = h('input.kit-field.sfxx-name', { type: 'text', value: st.name, spellcheck: false, autocomplete: 'off', 'aria-label': 'Name', 'data-autofocus': '', oninput: () => { st.name = nameIn.value; paint(); } });
  const sum = h('div.sfxx-sum', { 'aria-live': 'polite' });
  const notes = h('div');
  const body = h('div.sfxx-dlg',
    h('div.sfxx-form',
      h('div.k', 'Was'), whatBox,
      h('div.k', 'Format'), h('div.v',
        seg(BITS, st.bits, (v) => { st.bits = v; paint(); }, 'Bittiefe'),
        seg(RATES, st.rate, (v) => { st.rate = v; paint(); }, 'Abtastrate'),
        check('Mono erzwingen', 'mono'),
        check(zone ? `Hall der Vorschau einrechnen („${ROOMS[zone].label}“)` : 'Hall der Vorschau einrechnen (Raum ist aus)', 'room', !zone)),
      h('div.k', 'Wohin'), h('div.v',
        seg([['device', 'Auf dieses Gerät'], ['fableos', 'In fableOS: Musik › Klangschmiede']], st.dest, (v) => { st.dest = v; paint(); }, 'Wohin')),
      h('div.k', 'Name'), h('div.v', nameIn),
      h('div.k', ''), h('div.v', sum)),
    notes,
    list ? null : h('div.sfxx-more',
      h('span', 'Außerdem'),
      h('button.kit-btn', { type: 'button', onclick: () => savePatch(app, st) }, 'Patch (.klang.json)'),
      h('button.kit-btn', { type: 'button', title: 'Aufruf rezept(…) für shooter.js', onclick: () => copyCode(app, 'rezept') }, 'Rezept-Code'),
      h('button.kit-btn', { type: 'button', title: 'Nur die Funktion make(K, rnd, v)', onclick: () => copyCode(app, 'make') }, 'make-Code'),
      h('button.kit-btn', { type: 'button', title: 'Eintrag einer Tabelle sounds für tone()', disabled: !patchToTones(patch), onclick: () => copyCode(app, 'tones') }, 'Tonfolge')));

  function paint() {
    const count = list ? list.reduce((s, it) => s + (st.what === 'all' ? it.variants || 1 : 1), 0) : st.what === 'all' ? patch.n : 1;
    const base = safeFile(st.name);
    const outCh = st.mono ? 1 : st.room && zone ? 2 : list ? null : patch.ch;
    let size = '';
    if (!list) {
      const len = patchLength(patch) + (st.room && zone ? ROOMS[zone].len : 0);
      size = ` · zusammen etwa ${sizeText(count * (44 + len * st.rate * outCh * st.bits / 8))}`;
    }
    const kind = `WAV ${st.bits === 32 ? '32 Bit Gleitkomma' : `${st.bits} Bit`}, ${fmt.num(st.rate / 1000, 2)} kHz${outCh ? `, ${outCh === 1 ? 'mono' : 'stereo'}` : ''}`;
    if (st.dest === 'device') sum.textContent = count > 1 ? `→ ${base}.zip mit ${count} Dateien (${kind})${size}` : `→ ${base}.wav (${kind})${size}`;
    else sum.textContent = `→ ${count} ${count === 1 ? 'Datei' : 'Dateien'} in ~/Musik/Klangschmiede (${kind})${size}`;
    const warn = [];
    if (!list) {
      const solo = patch.layers.filter((l) => l.on && l.solo);
      if (solo.length) warn.push(`Solo ist gesetzt: Ausgegeben ${solo.length === 1 ? 'wird nur die Schicht' : 'werden nur die Schichten'} ${solo.map((l) => `„${l.name}“`).join(', ')}.`);
      if (!patch.layers.some((l) => l.on)) warn.push('Keine Schicht ist eingeschaltet – die Datei wäre still.');
    }
    if (st.room && zone) warn.push('Mit Hall wird die Datei um den Ausklang des Raums länger; wird sie zu laut, senkt die Ausgabe den Pegel (sonst übersteuert sie).');
    notes.replaceChildren(...warn.map((t) => h('p.sfxx-note.warn', t)));
  }
  paint();

  const res = await app.sheet({
    title: 'Ausgeben', wide: true, body,
    buttons: [{ label: 'Abbrechen', value: null }, { label: 'Ausgeben', primary: true, value: () => ({ ...st }) }],
  });
  if (!res) return null;
  try { app.db?.set('export', { what: res.what, bits: res.bits, rate: res.rate, mono: res.mono, room: res.room, dest: res.dest }); } catch { /* egal */ }
  return runExport(app, { ...res, room: res.room && zone ? zone : '' }, list);
}

async function savePatch(app, st) {
  const text = `${JSON.stringify(app.S.patch, null, 2)}\n`;
  if (st.dest === 'fableos') { await app.saveAs(); return; }
  download(`${safeFile(st.name)}.klang.json`, new Blob([text], { type: 'application/json' }));
  app.toast(`${safeFile(st.name)}.klang.json geladen`);
}

async function copyCode(app, as) {
  const p = app.S.patch;
  let code, partial = false;
  try {
    let meta = null;
    const name = p.use?.shooter?.name || '';
    const k = klangRef;
    if (as === 'rezept' && name && k?.meta(name)) meta = { ...baseMeta(k, name), busDb: k.busse?.[k.meta(name).bus], gain: baseMeta(k, name).gain + (Number(p.use?.shooter?.offset) || 0) };
    // Ohne geladenes Spiel stehen die Angaben des Rezepts nur im Patch, wenn das Feld „Ziel“ sie dort gemerkt hat
    partial = as === 'rezept' && !meta && !(p.use?.shooter && 'bus' in p.use.shooter);
    code = patchToCode(p, { as, name, meta });
  } catch (err) { app.toast(`Kein Code: ${err?.message || err}`); return false; }
  if (!code) { app.toast('Dieser Klang lässt sich nicht als Tonfolge schreiben (siehe Ziel › Tonfolge).'); return false; }
  const ok = await copyText(code, app, as === 'rezept' ? 'Rezept-Code' : as === 'make' ? 'make-Code' : 'Tonfolge');
  if (ok && partial) app.toast('Rezept-Code kopiert – Bus, Pegel und Hörweite sind Vorgaben von rezept(): erst unter Ziel › Sperrzone ein Rezept wählen.');
  return ok;
}

/** Ausgabe ausführen. o = { what, bits, rate, mono, room (Zone oder ''), dest, name } → { dest, files, paths } */
async function runExport(app, o, items) {
  const jobs = [];
  if (!items) {
    const p = app.S.patch, base = safeFile(o.name);
    const vs = o.what === 'all' ? range(p.n) : [Math.min(app.S.variant || 0, p.n - 1)];
    let all = null;
    const get = (v) => (all ||= app.R.renderAll(p)).then((r) => r[v]);
    for (const v of vs) jobs.push({ name: vs.length > 1 ? `${base}_${v + 1}.wav` : `${base}.wav`, get: () => get(v) });
  } else {
    for (const it of items) {
      const base = safeFile(it.label), nv = Math.max(1, it.variants || 1);
      const vs = o.what === 'all' ? range(nv) : [0];
      for (const v of vs) jobs.push({ name: vs.length > 1 ? `${base}_${v + 1}.wav` : `${base}.wav`, get: () => it.get(v) });
    }
  }
  // gleiche Namen (zwei Einträge mit gleichem Namen) unterscheiden
  const seen = new Map();
  for (const j of jobs) {
    const key = j.name.toLowerCase();
    const k = (seen.get(key) || 0) + 1;
    seen.set(key, k);
    if (k > 1) j.name = j.name.replace(/\.wav$/, ` ${k}.wav`);
  }
  const files = [], errors = [];
  let lowered = 0;
  for (const [i, j] of jobs.entries()) {
    if (jobs.length > 2) app.toast(`Wird gerechnet … ${i + 1} von ${jobs.length}`);
    try {
      const buf = await j.get();
      if (!buf?.ch?.length || !buf.ch[0]?.length) throw new Error('kein Ergebnis');
      const w = toWav(buf, o);
      if (w.gainDb < 0) lowered = Math.min(lowered, w.gainDb);
      files.push({ name: j.name, data: w.bytes });
    } catch (err) { errors.push(`${j.name}: ${err?.message || err}`); }
    await sleep(0);
  }
  const report = () => { if (errors.length) app.sheet({ title: files.length ? 'Nicht alles ließ sich ausgeben' : 'Nichts ausgegeben', text: errors.slice(0, 12).join(' · ') }); };
  if (!files.length) { report(); return { dest: o.dest, files: [], paths: [] }; }
  const extra = lowered < 0 ? ` (Pegel um ${fmt.db(-lowered).replace('+', '')} gesenkt)` : '';
  if (o.dest === 'device') {
    if (files.length === 1) download(files[0].name, new Blob([files[0].data], { type: 'audio/wav' }));
    else {
      const seenZ = new Set();                                    // nach dem Umschreiben auf ASCII wieder eindeutig machen
      const entries = files.map((f) => {
        let n = zipName(f.name);
        for (let k = 2; seenZ.has(n.toLowerCase()); k++) n = zipName(f.name).replace(/\.wav$/, ` ${k}.wav`);
        seenZ.add(n.toLowerCase());
        return { name: n, data: f.data };
      });
      download(`${safeFile(o.name)}.zip`, new Blob([zip(entries)], { type: 'application/zip' }));
    }
    app.toast(`${files.length === 1 ? files[0].name : `${safeFile(o.name)}.zip (${files.length} Dateien)`} geladen${extra}`);
    report();
    return { dest: 'device', files: files.map((f) => f.name), paths: [] };
  }
  try { mkdirs(WAV_DIR); } catch (err) { app.sheet({ title: 'Ablage nicht möglich', text: String(err?.message || err) }); return null; }
  const taken = files.filter((f) => vfs.exists(`${WAV_DIR}/${f.name}`));
  if (taken.length) {
    const how = await app.sheet({
      title: taken.length === 1 ? `„${taken[0].name}“ gibt es schon` : `${taken.length} Dateien gibt es schon`,
      text: 'In Musik › Klangschmiede liegen schon Dateien mit diesen Namen.',
      buttons: [{ label: 'Abbrechen', value: null }, { label: 'Neue Namen', value: 'unique' }, { label: 'Ersetzen', value: 'replace', danger: true }],
    });
    if (!how) return null;
    if (how === 'unique') {
      // neue Namen nur für vergebene; frei ist ein Name erst, wenn ihn weder der Ordner noch eine andere Datei dieses Auftrags hat
      const used = new Set(files.filter((f) => !vfs.exists(`${WAV_DIR}/${f.name}`)).map((f) => f.name.toLowerCase()));
      for (const f of files) {
        if (!vfs.exists(`${WAV_DIR}/${f.name}`)) continue;
        const [, stem, ext = ''] = f.name.match(/^(.*?)(\.[^.]*)?$/);
        for (let k = 2; ; k++) {
          const n = `${stem} ${k}${ext}`;
          if (!vfs.exists(`${WAV_DIR}/${n}`) && !used.has(n.toLowerCase())) { f.name = n; used.add(n.toLowerCase()); break; }
        }
      }
    }
  }
  const paths = [];
  for (const f of files) {
    const path = `${WAV_DIR}/${f.name}`;
    try { vfs.write(path, toDataUrl(f.data, 'audio/wav'), 'audio/wav'); paths.push(path); } catch (err) { errors.push(`${f.name}: ${err?.message || err}`); }
  }
  if (paths.length) app.toast(`${paths.length === 1 ? f0(paths[0]) : `${paths.length} Dateien`} in Musik › Klangschmiede gesichert${extra}`);
  report();
  return { dest: 'fableos', files: paths.map(f0), paths };
}
const f0 = (p) => p.split('/').pop();
let uid = 0;

// ==========================================================================
// Feld „Ziel“
// ==========================================================================
/** Angaben für das Ziel ändern den Klang nicht: still (kein Abspielen) und im Verlauf ein Eintrag, solange nichts anderes dazwischen kommt. */
const ZIEL = { reason: 'ziel', key: 'ziel', merge: true, quiet: true };
const OFFSET = { label: 'Pegelversatz', hint: 'Lauter oder leiser als das Original', kind: 'db', min: -24, max: 12, def: 0, step: 0.1, scale: 'lin', unit: 'dB' };

/** Feld „Ziel“ im Editor: Datei · Sperrzone · Tonfolge → { destroy() } */
export function mountTarget(host, app) {
  const { S } = app;
  const offs = [];
  let destroyed = false;
  const remembered = app.db?.get('ziel', null);
  let tab = ['file', 'shooter', 'tones'].includes(remembered) ? remembered : S.patch?.use?.shooter?.name ? 'shooter' : 'file';
  let twin = null;                     // Zwilling aus dem Werksklang (wird nachgeladen)
  let loadState = klangRef ? 'ready' : 'idle';  // idle | loading | ready | error
  let loadError = '';

  // ---------- Datei ----------
  const paneFile = h('div.sfxx-pane',
    h('p', 'WAV (16, 24 oder 32 Bit), alle Varianten als ZIP oder in fableOS unter Musik › Klangschmiede; dazu Patch und Code.'),
    h('div.sfxx-row',
      h('button.kit-btn.primary', { type: 'button', onclick: () => app.run('export') }, 'Ausgeben …'),
      h('button.kit-btn', { type: 'button', onclick: () => app.run('save') }, 'Sichern')));

  // ---------- Sperrzone ----------
  const loadBox = h('div.sfxx-pane');
  const pickBtn = h('button.sfxx-pick', { type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', onclick: () => openFinder() }, h('span'), h('i'));
  const findIn = h('input.kit-field', { type: 'search', placeholder: 'Rezept suchen …', spellcheck: false, autocomplete: 'off', 'aria-label': 'Rezept suchen', role: 'combobox', 'aria-expanded': 'true' });
  const listId = `sfxx-list-${++uid}`;
  const findList = h('div.sfxx-list', { id: listId, role: 'listbox', 'aria-label': 'Rezepte von Sperrzone' });
  findIn.setAttribute('aria-controls', listId);
  const finder = h('div.sfxx-finder', { hidden: true }, findIn, findList);
  const info = h('dl.sfxx-info');
  const state = h('div.sfxx-state', { 'aria-live': 'polite' });
  const hintN = h('p.sfxx-hint', { hidden: true });
  const hintSolo = h('p.sfxx-hint', { hidden: true });
  const offset = param(OFFSET, S.patch?.use?.shooter?.offset || 0, { onCommit: (v) => setOffset(v) });
  const bInsert = h('button.kit-btn.primary', { type: 'button', dataset: { act: 'insert' }, onclick: () => doInsert() }, 'Einsetzen');
  const bRevert = h('button.kit-btn', { type: 'button', dataset: { act: 'revert' }, onclick: () => doRevert() }, 'Zurücknehmen');
  const bOrig = h('button.kit-btn', { type: 'button', dataset: { act: 'original' }, onclick: () => listen('original') }, 'Original anhören');
  const bGame = h('button.kit-btn', { type: 'button', dataset: { act: 'game' }, title: 'So, wie das Spiel ihn gerade hat', onclick: () => listen('game') }, 'Im Spiel anhören');
  const bCode = h('button.kit-btn', { type: 'button', dataset: { act: 'code' }, onclick: () => copyRecipe() }, 'Rezept-Code kopieren');
  const work = h('div.sfxx-pane', pickBtn, finder, info, state, hintN, hintSolo, offset,
    h('div.sfxx-row', bInsert, bRevert), h('div.sfxx-row', bOrig, bGame), h('div.sfxx-row', bCode));
  const paneShooter = h('div.sfxx-pane', loadBox, work);

  // ---------- Tonfolge ----------
  const tonesInfo = h('div.sfxx-pane');
  const paneTones = h('div.sfxx-pane', tonesInfo);

  const panes = { file: paneFile, shooter: paneShooter, tones: paneTones };
  const tabs = seg([['file', 'Datei'], ['shooter', 'Sperrzone'], ['tones', 'Tonfolge']], tab, (v) => choose(v, true), 'Ziel');
  const root = h('div.sfxx-target', section('Ziel', tabs, paneFile, paneShooter, paneTones));
  host.append(root);

  function choose(v, byUser = false) {
    tab = v;
    try { app.db?.set('ziel', v); } catch { /* egal */ }
    if (tabs.value !== v) tabs.value = v;
    for (const [k, el] of Object.entries(panes)) el.hidden = k !== v;
    if (v === 'shooter' && !klangRef && (byUser || gameLoaded()) && loadState !== 'loading') load();
    paint();
  }

  async function load() {
    loadState = 'loading';
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    paintNow();                                                    // Anzeige sofort, nicht erst im nächsten Bild
    try { await loadShooter(); loadState = 'ready'; } catch (err) { loadState = 'error'; loadError = String(err?.message || err); }
    if (!destroyed) paint();
  }

  // ---------- Rezept ----------
  /** Gewähltes Rezept: im Patch gemerkt, sonst das Rezept, aus dem der Klang stammt, sonst der Zwilling des Werksklangs. */
  const chosen = () => {
    const u = S.patch?.use?.shooter?.name;
    if (u) return u;
    const o = S.doc?.origin;
    if (o?.kind === 'shooter' && typeof o.id === 'string') return o.id;
    return twin;
  };
  const offsetOf = () => Number(S.patch?.use?.shooter?.offset) || 0;
  function resolveTwin() {
    const o = S.doc?.origin;
    twin = null;
    if (o?.kind !== 'preset' || !o.id) return;
    const id = o.id;
    import('./presets.js').then((m) => { if (!destroyed && S.doc?.origin?.id === id) { twin = m.presetById?.(id)?.twin || null; paint(); } }).catch(() => {});
  }
  /** Rezept im Patch merken (use.shooter), mit seinen Angaben; offset bleibt beim selben Rezept, sonst der gespeicherte Versatz. */
  function remember(name) {
    const k = klangRef;
    const m = k && baseMeta(k, name);
    if (!m) return false;
    const cur = S.patch?.use?.shooter;
    const off = cur?.name === name ? Number(cur.offset) || 0 : +(einsatz.get(name)?.gain || 0);
    const next = { ...m, offset: off };
    if (cur && JSON.stringify(cur) === JSON.stringify(next)) return true;
    S.update((p) => { p.use = plainObj(p.use) ? p.use : {}; p.use.shooter = next; }, ZIEL);
    return true;
  }
  function setOffset(v) {
    const name = chosen();
    if (!name || !klangRef?.meta(name)) return;
    remember(name);
    const val = Math.round(v * 10) / 10;
    if (offsetOf() === val) return;
    S.update((p) => { p.use.shooter.offset = val; }, ZIEL);
  }

  // Suche
  let active = 0, shown = [];
  function openFinder() {
    if (!klangRef) return;
    finder.hidden = false;
    pickBtn.hidden = true;
    pickBtn.setAttribute('aria-expanded', 'true');
    findIn.value = '';
    fill();
    findIn.focus();
  }
  function closeFinder(focusBtn = true) {
    if (finder.hidden) return;
    finder.hidden = true;
    pickBtn.hidden = false;
    pickBtn.setAttribute('aria-expanded', 'false');
    if (focusBtn) pickBtn.focus({ preventScroll: true });
  }
  function fill() {
    const k = klangRef;
    const q = findIn.value.trim().toLowerCase();
    const all = k.names();
    const terms = q.split(/\s+/).filter(Boolean);
    shown = all.filter((n) => { const t = `${n} ${k.group(n)}`.toLowerCase(); return terms.every((w) => t.includes(w)); });
    const cur = chosen();
    active = Math.max(0, shown.indexOf(cur));
    findList.replaceChildren(...(shown.length ? shown.map((n, i) => {
      const o = h('div', { role: 'option', id: `${listId}-${i}`, 'aria-selected': String(n === cur), class: i === active ? 'is-active' : '' }, h('b', n), h('i', `${k.group(n)}${k.meta(n)?.replaced ? ' · ersetzt' : ''}`));
      o.addEventListener('pointerdown', (e) => e.preventDefault());
      o.addEventListener('click', () => pick(n));
      return o;
    }) : [h('div.none', 'Kein Rezept passt.')]));
    findIn.setAttribute('aria-activedescendant', shown.length ? `${listId}-${active}` : '');
    findList.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }
  function move(d) {
    if (!shown.length) return;
    findList.children[active]?.classList.remove('is-active');
    active = (active + d + shown.length) % shown.length;
    findList.children[active]?.classList.add('is-active');
    findIn.setAttribute('aria-activedescendant', `${listId}-${active}`);
    findList.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }
  function pick(name) {
    closeFinder();
    remember(name);
    paint();
  }
  findIn.addEventListener('input', fill);
  findIn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (shown[active]) pick(shown[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFinder(); }
  });
  findIn.addEventListener('blur', () => setTimeout(() => { if (!destroyed && !finder.contains(document.activeElement)) closeFinder(false); }, 120));

  // ---------- Aktionen ----------
  async function doInsert() {
    const name = chosen();
    const k = klangRef;
    if (!name || !k?.meta(name)) return;
    remember(name);
    if (!S.patch.layers.some((l) => l.on)) { app.toast('Keine Schicht ist eingeschaltet – es gäbe nichts zu hören.'); return; }
    bInsert.disabled = true;
    try {
      const live = await einsatz.set(name, S.patch, offsetOf());
      app.toast(live ? `„${name}“ ist im Spiel ersetzt – ab dem nächsten Abspielen klingt es neu.` : `Gespeichert – Sperrzone setzt „${name}“ beim nächsten Start ein.`);
    } catch (err) {
      app.sheet({ title: 'Einsetzen hat nicht geklappt', text: String(err?.message || err) });
    } finally { bInsert.disabled = false; paint(); }
  }
  async function doRevert() {
    const name = chosen();
    if (!name) return;
    try {
      await einsatz.remove(name);
      app.toast(`„${name}“ klingt wieder wie das Original.`);
    } catch (err) { app.sheet({ title: 'Zurücknehmen hat nicht geklappt', text: String(err?.message || err) }); }
    paint();
  }
  function listen(which) {
    const name = chosen();
    const k = klangRef;
    const m = name && k?.meta(name);
    if (!m) return;
    const v = Math.min(S.variant || 0, m.n - 1);
    const src = (which === 'original' ? k.original(name, v) : k.get(name, v)).then((r) => ({ ch: r.ch, sr: r.sr }));
    app.audition(src, { name: `${name}${m.n > 1 ? ` · Variante ${v + 1}` : ''} · ${which === 'original' ? 'Original' : 'im Spiel'}`, reach: Math.max(0, m.reach || 0), send: m.send || 0 });   // reach 0: im Spiel ohne Ort, also ohne Entfernung
  }
  function copyRecipe() {
    const name = chosen();
    const k = klangRef;
    const m = name && k && baseMeta(k, name);
    if (!m) return;
    let code;
    try { code = patchToCode(S.patch, { as: 'rezept', name, meta: { ...m, gain: m.gain + offsetOf(), busDb: k.busse?.[m.bus] } }); } catch (err) { app.toast(`Kein Code: ${err?.message || err}`); return; }
    copyText(code, app, 'Rezept-Code');
  }

  // ---------- Zeichnen ----------
  const row = (k, v, title = '') => [h('dt', k), h('dd', { title: title || v }, v)];
  function paintShooter() {
    const k = klangRef;
    const busy = loadState === 'loading';
    if (!k) {
      work.hidden = true;
      loadBox.hidden = false;
      if (busy) loadBox.replaceChildren(h('p', { role: 'status' }, 'Sperrzone wird geladen …'));
      else if (loadState === 'error') loadBox.replaceChildren(h('p', `Sperrzone ließ sich nicht laden: ${loadError}`), h('div.sfxx-row', h('button.kit-btn', { type: 'button', onclick: () => load() }, 'Erneut versuchen')));
      else loadBox.replaceChildren(h('p', 'Die Rezepte stehen im Spiel. Sperrzone ist noch nicht geladen.'), h('div.sfxx-row', h('button.kit-btn.primary', { type: 'button', onclick: () => load() }, 'Rezepte laden')));
      return;
    }
    loadBox.hidden = true;
    work.hidden = false;
    const name = chosen();
    const m = name ? k.meta(name) : null;
    pickBtn.classList.toggle('is-empty', !m);
    pickBtn.firstChild.textContent = m ? name : name ? `„${name}“ gibt es nicht` : 'Rezept wählen …';
    pickBtn.lastChild.textContent = m ? k.group(name) : '';
    pickBtn.setAttribute('aria-label', m ? `Rezept: ${name} (ändern)` : 'Rezept wählen');
    for (const b of [bInsert, bRevert, bOrig, bGame, bCode]) b.disabled = !m;
    offset.hidden = !m;
    if (!m) {
      info.replaceChildren();
      state.className = 'sfxx-state';
      state.replaceChildren(h('span', `${k.names().length} Rezepte. Wähle eines, um diesen Klang dort einzusetzen.`));
      hintN.hidden = hintSolo.hidden = true;
      return;
    }
    const base = baseMeta(k, name);
    const busDb = k.busse?.[base.bus] ?? BUSSE[base.bus] ?? 0;
    const off = offsetOf();
    info.replaceChildren(
      ...row('Bus', `${BUS_LABEL[base.bus] || base.bus} (${fmt.db(busDb)})`),
      ...row('Pegel', `${fmt.db(base.gain)} vor dem Bus${off ? `, mit Versatz ${fmt.db(base.gain + off)}` : ''}`),
      ...row('Varianten', String(base.n)),
      ...row('Hörweite', base.reach ? `${fmt.num(base.reach, 0)} m` : 'überall (nicht ortsgebunden)'),
      ...(base.loop ? row('Schleife', 'ja – der Klang wird nahtlos wiederholt') : []),
      ...(base.send ? row('Hallanteil', fmt.pct(base.send)) : []));
    if (offset.value !== off) offset.value = off;
    const st = einsatz.status(name, S.patch, off);
    const live = st.live;
    bRevert.disabled = !st.stored && !live;
    bGame.disabled = !live;
    bInsert.textContent = st.stored ? 'Erneut einsetzen' : 'Einsetzen';
    let cls = 'sfxx-state', kids;
    if (st.stored && live) {
      const changed = !st.same || !st.sameGain;
      cls += changed ? ' is-changed' : ' is-live';
      kids = [h('b', 'Im Spiel: Ersatz aus der Klangschmiede'), h('span', `eingesetzt ${when(st.stored.at)}${st.stored.gain ? `, Versatz ${fmt.db(st.stored.gain)}` : ''}`),
        changed ? h('span.chg', !st.same ? '⚠ geändert seit dem Einsetzen – „Erneut einsetzen“ übernimmt den neuen Stand' : '⚠ Pegelversatz geändert seit dem Einsetzen')
          : h('span.ok', '✓ entspricht diesem Klang')];
    } else if (st.stored) {
      cls += ' is-changed';
      kids = [h('b', 'Gespeichert, im laufenden Spiel nicht aktiv'), h('span', `eingesetzt ${when(st.stored.at)} – Sperrzone setzt ihn beim nächsten Start ein.`),
        ...(!st.same ? [h('span.chg', '⚠ geändert seit dem Einsetzen')] : [])];
    } else if (live) {
      cls += ' is-changed';
      kids = [h('b', 'Im Spiel ersetzt, aber nicht gespeichert'), h('span', 'Gilt nur bis zum Neuladen. „Einsetzen“ speichert diesen Klang, „Zurücknehmen“ stellt das Original her.')];
    } else kids = [h('b', 'Im Spiel: Original'), h('span', '„Einsetzen“ ersetzt das Rezept sofort; das Original bleibt erhalten.')];
    state.className = cls;
    state.replaceChildren(...kids);
    hintN.hidden = base.n === S.patch.n;
    if (!hintN.hidden) {
      hintN.replaceChildren(`Das Rezept hat ${base.n} Varianten, dieser Klang ${S.patch.n} – im Spiel und im Code gelten ${base.n}. `,
        h('button.kit-btn', { type: 'button', onclick: () => S.update((p) => { p.n = base.n; }, { reason: 'ziel' }) }, `Auf ${base.n} stellen`));
    }
    const solo = S.patch.layers.filter((l) => l.on && l.solo);
    hintSolo.hidden = !solo.length;
    if (solo.length) hintSolo.textContent = `Solo ist gesetzt: Eingesetzt ${solo.length === 1 ? 'würde nur die Schicht' : 'würden nur die Schichten'} ${solo.map((l) => `„${l.name}“`).join(', ')}.`;
  }

  /** Warum keine Tonfolge? → [{ text, fix? }] */
  function whyNot(p) {
    const out = [];
    const on = p.layers.filter((l) => l.on);
    if (!on.length) out.push({ text: 'Keine Schicht ist eingeschaltet.' });
    const names = (list, fn) => { const s = list.slice(0, 4).map(fn).join(', '); return list.length > 4 ? `${s} und ${list.length - 4} weitere` : s; };
    const other = on.filter((l) => l.src.type !== 'tone'), chained = on.filter((l) => l.src.type === 'tone' && l.fx.length);
    if (other.length) out.push({ text: `${other.length === 1 ? 'Die Schicht' : `${other.length} Schichten`} ${names(other, (l) => `„${l.name}“ (${SOURCES[l.src.type]?.label || l.src.type})`)} ${other.length === 1 ? 'hat' : 'haben'} eine andere Quelle als „Ton“.` });
    if (chained.length) out.push({ text: `${names(chained, (l) => `„${l.name}“`)} ${chained.length === 1 ? 'hat' : 'haben'} Bausteine – tone() kennt keine Kette.` });
    if (p.master.length) out.push({ text: `Die Summe hat ${p.master.length === 1 ? 'einen Baustein' : `${p.master.length} Bausteine`}.` });
    if (p.peak !== 0) out.push({ text: `Der Klang wird auf Spitze ${fmt.num(p.peak, 2)} normiert; eine Tonfolge spielt die Lautstärken der Töne unverändert.`, fix: ['Normieren abschalten', (q) => { q.peak = 0; }] });
    return out;
  }
  function paintTones() {
    const p = S.patch;
    const tones = p ? patchToTones(p) : null;
    if (!tones) {
      const why = p ? whyNot(p) : [];
      const fixes = why.filter((w) => w.fix);
      const kids = [h('p', 'Dieser Klang lässt sich nicht als Tonfolge für tone() schreiben:'), h('ul.sfxx-why', why.map((w) => h('li', w.text)))];
      // Ist Normieren der einzige Grund, behebt es ein Knopf
      if (fixes.length && fixes.length === why.length) kids.push(h('div.sfxx-row', fixes.map((w) => h('button.kit-btn', { type: 'button', onclick: () => S.update(w.fix[1], { reason: 'ziel' }) }, w.fix[0]))));
      kids.push(h('p', 'Ein Klang aus Tönen ohne Bausteine entsteht z. B. aus einer Tonfolge der Bibliothek („In der Schmiede öffnen“).'));
      tonesInfo.replaceChildren(...kids);
      return;
    }
    const code = patchToCode(p, { as: 'tones' });
    const end = tones.reduce((m, t) => Math.max(m, (t.when || 0) + t.dur), 0);
    const notes = [];
    if (p.n > 1) notes.push('Varianten gibt es in einer Tonfolge nicht – sie spielt immer Variante 1.');
    if (p.ch === 2 && p.layers.some((l) => l.on && l.pan)) notes.push('Die Seite (Stereo) geht verloren: tone() spielt mono.');
    tonesInfo.replaceChildren(
      h('p', `${tones.length} ${tones.length === 1 ? 'Ton' : 'Töne'} · ${fmt.s(end)} – als Eintrag einer Tabelle sounds für tone() / playTones().`),
      h('pre.sfxx-pre', code),
      ...notes.map((t) => h('p.sfxx-hint', t)),
      h('div.sfxx-row',
        h('button.kit-btn.primary', { type: 'button', onclick: () => copyText(code, app, 'Tonfolge') }, 'Tabelle kopieren'),
        h('button.kit-btn', { type: 'button', title: 'Über tone() aus core/audio.js – so klingt es in einer App', onclick: () => { try { playTones(tones); } catch (err) { app.toast(`Lässt sich nicht abspielen: ${err?.message || err}`); } } }, 'Mit tone() anhören')));
  }

  let raf = 0;
  function paintNow() {
    raf = 0;
    if (destroyed) return;
    if (tab === 'shooter') paintShooter();
    else if (tab === 'tones') paintTones();
  }
  function paint() {
    if (raf || destroyed) return;
    raf = requestAnimationFrame(paintNow);
  }

  offs.push(S.on('patch', ({ reason, live } = {}) => { if (reason === 'load') { resolveTwin(); closeFinder(false); } if (!live) paint(); }));
  offs.push(S.on('doc', () => paint()));
  offs.push(einsatz.on(() => paint()));
  // Wird das Spiel später geöffnet, während „Sperrzone“ gewählt ist: Rezepte gleich holen (das Modul ist dann schon da)
  offs.push(bus.on('apps', () => { if (tab === 'shooter' && !klangRef && loadState !== 'loading' && gameLoaded()) load(); }));
  resolveTwin();
  choose(tab);
  paintNow();

  return {
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      offs.forEach((f) => f());
      root.remove();
    },
  };
}
