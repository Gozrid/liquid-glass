// stimme.js — Hörprobe: Text → Lautfolge → Gebrabbel. Rein (kein DOM, kein AudioContext), in Node ladbar.
//
// VOICES                        { hedda, brannik, pim }  Werte je Stimme
//   pitch  Grundton in Hz · rate  Laute je Sekunde · swing  Melodie in Halbtönen · tract  Klangfarbe (über 1 heller, kleiner Mund)
//   hiss  Rauschen, 0 bis 1: Stärke von Zischlauten, Platzern und Hauch. Je weniger, desto mehr weiche Stimme füllt diese Laute.
//   breath  Hauch in dB bei hiss 1 · tilt  Dämpfung der Höhen in dB
// ENGINES                       ['klatt', 'forge']  fließende Laute (klatt-syn) · Einzellaute (core/forge.js, je Laut ein kurzer Puffer)
// soundsOf(text)                → [{ s: Laut oder null (Pause), from, to, w: Gewicht der Pause }]   from/to: Stelle im Text
// planOf(text, voice)           → { units: [{ s, t, dur, f0, gain, to }], dur }   Zeiten in Sekunden
// render(text, voice, engine)   → { samples: Float32Array, sampleRate, cues: [{ t, to }], units, dur }
//   cues   ab Zeit t ist der Text bis Zeichen `to` zu sehen

import { forge, hashStr } from '../../../assets/js/core/forge.js';
import { Generator } from './vendor/klatt-syn.js';

export const SR = 24000;
export const ENGINES = Object.freeze(['klatt', 'forge']);
export const VOICES = Object.freeze({
  hedda: Object.freeze({ pitch: 235, rate: 15, swing: 2.4, tract: 1.04, hiss: 0.15, breath: -24, tilt: 4 }),
  brannik: Object.freeze({ pitch: 118, rate: 12, swing: 1.8, tract: 0.86, hiss: 0.15, breath: -28, tilt: 7 }),
  pim: Object.freeze({ pitch: 345, rate: 18, swing: 3.8, tract: 1.26, hiss: 0.15, breath: -24, tilt: 2 }),
});

// ---------- Laute ----------
// f  Formanten F1 bis F3 in Hz (f2 Ziel bei Zwielauten) · w  Länge · v  Stimme · n  Rauschstärke · nf, nb  Rauschmitte und Breite
// asp  Hauch · stop  Verschluss mit Platzer · nas  nasal
const V = (f, x = {}) => ({ f, w: 1, v: 1, vowel: true, ...x });
const C = (f, x = {}) => ({ f, w: 0.62, v: 0.5, ...x });
export const SOUND = Object.freeze({
  a: V([800, 1350, 2700]), e: V([430, 2200, 2850]), i: V([300, 2550, 3200]), o: V([440, 820, 2700]), u: V([330, 780, 2550]),
  ae: V([620, 1950, 2750]), oe: V([430, 1550, 2400]), ue: V([300, 1850, 2350]),
  schwa: V([480, 1550, 2650], { w: 0.75, v: 0.75 }), er: V([640, 1300, 2650], { w: 0.85, v: 0.8 }),
  ei: V([780, 1400, 2700], { f2: [350, 2300, 3000], w: 1.4 }), au: V([780, 1300, 2700], { f2: [380, 850, 2600], w: 1.4 }),
  eu: V([470, 900, 2650], { f2: [360, 2100, 2800], w: 1.4 }),
  m: C([260, 1050, 2300], { v: 0.42, nas: 1 }), n: C([260, 1600, 2600], { v: 0.42, nas: 1 }), ng: C([270, 2100, 2700], { v: 0.4, nas: 1 }),
  l: C([350, 1250, 2850], { v: 0.6 }), r: C([470, 1250, 2100], { v: 0.55, asp: 0.15 }), j: C([280, 2300, 3050], { v: 0.6 }),
  w: C([300, 850, 2300], { v: 0.45, n: 0.05, nf: 4500, nb: 4000 }),
  b: C([220, 850, 2300], { v: 0.55, stop: 1, n: 0.12, nf: 900, nb: 900 }), d: C([240, 1750, 2700], { v: 0.55, stop: 1, n: 0.16, nf: 3800, nb: 2500 }),
  g: C([240, 1950, 2500], { v: 0.55, stop: 1, n: 0.16, nf: 2100, nb: 1200 }),
  p: C([350, 850, 2300], { v: 0, stop: 1, n: 0.18, nf: 1000, nb: 1100 }), t: C([350, 1750, 2700], { v: 0, stop: 1, n: 0.4, nf: 4600, nb: 3000 }),
  k: C([350, 1950, 2500], { v: 0, stop: 1, n: 0.4, nf: 2100, nb: 1200 }),
  s: C([320, 1700, 2700], { v: 0, w: 0.8, n: 0.26, nf: 6800, nb: 2600 }), z: C([280, 1700, 2700], { v: 0.35, n: 0.16, nf: 6500, nb: 2600 }),
  sch: C([320, 1700, 2500], { v: 0, w: 0.85, n: 0.34, nf: 2900, nb: 1300 }), f: C([320, 1100, 2400], { v: 0, w: 0.7, n: 0.12, nf: 5200, nb: 5000 }),
  ich: C([300, 2300, 3100], { v: 0, w: 0.7, n: 0.26, nf: 3900, nb: 1400 }), ach: C([500, 1200, 2500], { v: 0, w: 0.7, n: 0.16, nf: 1500, nb: 900 }),
  h: C([550, 1500, 2600], { v: 0, w: 0.5, asp: 0.7 }),
});

/** Stärken eines Lauts bei gegebenem Rauschen: Stimmlose Laute bekommen umso mehr Stimme, je weniger sie rauschen. */
function mixOf(d, hiss) {
  return { v: d.v || 0.3 * (1 - hiss), n: (d.n || 0) * hiss, asp: (d.asp || 0) * hiss };
}

// ---------- Text zu Lauten ----------
const VOWELS = 'aeiouäöüy';
const isVowel = (c) => !!c && VOWELS.includes(c);
const isLetter = (c) => !!c && /[a-zäöüß]/.test(c);
const DIGITS = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
const PAUSE = { ',': 2.6, ';': 3.4, ':': 3.4, '.': 5, '!': 5, '?': 5, '…': 6, '\n': 5, '–': 3, '—': 3 };
const PAIRS = [
  ['tsch', 't', 'sch'], ['sch', 'sch'], ['ck', 'k'], ['ph', 'f'], ['th', 't'], ['dt', 't'], ['tz', 't', 's'], ['qu', 'k', 'w'], ['nk', 'ng', 'k'], ['ng', 'ng'],
  ['ieh', 'i'], ['ie', 'i'], ['ei', 'ei'], ['ai', 'ei'], ['ey', 'ei'], ['ay', 'ei'], ['eu', 'eu'], ['äu', 'eu'], ['au', 'au'],
];
const SINGLE = {
  a: ['a'], e: ['e'], i: ['i'], o: ['o'], u: ['u'], ä: ['ae'], ö: ['oe'], ü: ['ue'], y: ['ue'], b: ['b'], c: ['k'], d: ['d'], f: ['f'], g: ['g'], j: ['j'],
  k: ['k'], l: ['l'], m: ['m'], n: ['n'], p: ['p'], q: ['k'], r: ['r'], t: ['t'], v: ['f'], w: ['w'], x: ['k', 's'], z: ['t', 's'], ß: ['s'],
};

/** Laute eines Buchstabenlaufs: [[Laut…], Länge] an der Stelle i. low hat genau so viele Zeichen wie der Text. */
function match(low, i) {
  const c = low[i], prev = low[i - 1], next = low[i + 1], start = !isLetter(prev);
  if (start && c === 's' && (next === 't' || next === 'p')) return [['sch'], 1];
  if (c === 'c' && next === 'h') return [[start ? 'k' : 'aou'.includes(prev) && !(prev === 'u' && 'eä'.includes(low[i - 2] || '-')) ? 'ach' : 'ich'], 2];
  for (const [text, ...sounds] of PAIRS) if (low.startsWith(text, i)) return [sounds, text.length];
  if (c === 'h') return isVowel(prev) ? [[], 1] : [['h'], 1];                       // Dehnungs-h bleibt stumm
  let len = 1;
  if (next === c) len = 2;                                                           // Doppelte klingen einmal
  if (c === 's') return [[len === 1 && isVowel(next) ? 'z' : 's'], len];
  if (c === 'e' && len === 1 && !start) {                                            // unbetonte Endung: -e, -en, -el, -er
    const tail = /^e([nlr]?)(?![a-zäöüß])/.exec(low.slice(i, i + 3));
    let k = i - 1, earlier = false;
    while (isLetter(low[k])) { if (isVowel(low[k])) earlier = true; k -= 1; }
    if (tail && earlier) return tail[1] === 'r' ? [['er'], 2] : [['schwa'], 1];
  }
  return [SINGLE[c] || [], len];
}

export function soundsOf(text) {
  const low = Array.from({ length: text.length }, (_, i) => {
    const c = text[i].toLowerCase();
    if (c.length !== 1) return ' ';
    return 'äöüß'.includes(c) ? c : c.normalize('NFD')[0];
  }).join('');
  const out = [];
  for (let i = 0; i < low.length;) {
    const c = low[i];
    if (isLetter(c)) {
      const [sounds, len] = match(low, i);
      sounds.forEach((s) => out.push({ s, from: i, to: i + len }));
      if (!sounds.length && out.length) out[out.length - 1].to = i + len;
      i += len;
      continue;
    }
    if (c >= '0' && c <= '9') {
      for (const x of soundsOf(DIGITS[c])) out.push({ s: x.s, from: i, to: i + 1 });
      i += 1;
      continue;
    }
    let j = i, w = 0, end = '';
    while (j < low.length && !isLetter(low[j]) && !(low[j] >= '0' && low[j] <= '9')) {
      w = Math.max(w, PAUSE[low[j]] ?? 0.35);
      if ('.!?…\n'.includes(low[j]) && !end.includes('?')) end = low[j];
      j += 1;
    }
    out.push({ s: null, from: i, to: j, w, end });
    i = j;
  }
  return out;
}

// ---------- Zeiten und Melodie ----------
export function planOf(text, voice) {
  const list = soundsOf(text), units = [], step = 1 / voice.rate;
  let t = 0.03, from = 0;
  while (from < list.length) {
    let to = from;
    while (to < list.length && !list[to].end) to += 1;
    const part = list.slice(from, to + 1), end = list[to]?.end ?? '.', spoken = part.filter((u) => u.s).length;
    const shout = end === '!', ask = end === '?', pace = shout ? 1.1 : 1;
    let k = 0, bend = 0;
    for (const u of part) {
      const def = u.s ? SOUND[u.s] : null;
      const dur = (step * (def ? def.w : u.w)) / pace;
      if (def) {
        const p = spoken > 1 ? k / (spoken - 1) : 1;
        if (def.vowel || k === 0) bend = (hashStr(`${text}|${from}|${k}`) % 2001) / 1000 - 1;       // je Silbe, bei gleichem Text gleich
        const rise = ask ? Math.max(0, 1 - (spoken - 1 - k) / 5) * 5 : 0;                             // Frage: die letzten Laute steigen
        const semi = bend * voice.swing + (1.4 - 2.8 * p) + rise + (shout ? 1.2 : 0);
        units.push({ s: u.s, t, dur, f0: voice.pitch * 2 ** (semi / 12), gain: shout ? 1.2 : 1, to: u.to });
        k += 1;
      } else units.push({ s: null, t, dur, f0: 0, gain: 0, to: u.to });
      t += dur;
    }
    from = to + 1;
  }
  return { units, dur: t + 0.08 };
}

// ---------- Klangart 1: fließend, klatt-syn ----------
const dB = (x) => (x > 1e-4 ? 20 * Math.log10(x) : -99);
const FRAME = 0.004;
const HISS = 9, HUSH = 1.3;           // Rauschen und Hauch gegenüber der Stimme, je Laut nachgemessen (Zischlaute etwa 6 bis 12 dB unter den Vokalen)
function renderKlatt(plan, voice) {
  const gen = new Generator({ sampleRate: SR, glottalSourceType: 1 });
  const n = Math.round(FRAME * SR), out = new Float64Array(Math.ceil((plan.dur * SR) / n) * n);
  const glideF = 1 - Math.exp(-FRAME / 0.011), glideA = 1 - Math.exp(-FRAME / 0.0045);
  const now = { f: [500, 1500, 2600], v: 0, n: 0, asp: 0, f0: voice.pitch, nf: 4000, nb: 2500 };
  let k = 0;
  for (let pos = 0; pos < out.length; pos += n) {
    const t = pos / SR;
    while (k < plan.units.length - 1 && t >= plan.units[k + 1].t) k += 1;
    const u = plan.units[k], live = t >= u.t && t < u.t + u.dur, d = u.s && live ? SOUND[u.s] : null;
    const goal = { v: 0, n: 0, asp: 0 };
    if (d) {
      const p = (t - u.t) / u.dur, way = d.f2 ? Math.min(1, Math.max(0, (p - 0.25) / 0.5)) : 0;
      for (let i = 0; i < 3; i++) now.f[i] += glideF * (d.f[i] + (d.f2 ? (d.f2[i] - d.f[i]) * way : 0) - now.f[i]);
      const closed = d.stop && p < 0.5, mix = mixOf(d, voice.hiss);
      goal.v = mix.v * u.gain * (closed ? 0.3 : 1);
      goal.n = closed ? 0 : mix.n * u.gain;
      goal.asp = closed ? 0 : mix.asp * u.gain;
      if (d.nf) { now.nf = d.nf; now.nb = d.nb; }
      now.f0 += (1 - Math.exp(-FRAME / 0.016)) * (u.f0 - now.f0);
    }
    for (const key of ['v', 'n', 'asp']) now[key] += glideA * (goal[key] - now[key]);
    const T = voice.tract, nf = Math.min(9500, now.nf * Math.sqrt(T));
    const F = now.f.map((f, i) => (i === 0 ? Math.max(f * T, now.f0 * 0.95) : f * T));
    gen.generateFrame({
      duration: FRAME, f0: now.f0, flutterLevel: 0.2, openPhaseRatio: 0.65, breathinessDb: voice.hiss > 0 ? voice.breath + dB(voice.hiss) : -99, tiltDb: voice.tilt, gainDb: 0, agcRmsLevel: 0,
      nasalFormantFreq: NaN, nasalFormantBw: NaN, nasalAntiformantFreq: NaN, nasalAntiformantBw: NaN, nasalFormantDb: NaN,
      oralFormantFreq: [F[0], F[1], F[2], Math.min(3700 * T, 9000), nf], oralFormantBw: [80, 110, 150, 260, now.nb],
      cascadeEnabled: true, cascadeVoicingDb: dB(now.v), cascadeAspirationDb: dB(now.asp * 0.35 * HUSH), cascadeAspirationMod: 0.3,
      parallelEnabled: true, parallelVoicingDb: -99, parallelAspirationDb: -99, parallelAspirationMod: 0,
      fricationDb: dB(now.n * HISS * Math.min(1, nf / 5000) ** 1.3), fricationMod: 0.2, parallelBypassDb: -99, oralFormantDb: [-99, -99, -99, -99, 0],
    }, out.subarray(pos, pos + n));
  }
  return Float32Array.from(out);
}

// ---------- Klangart 2: Einzellaute, core/forge.js ----------
const K = forge(SR);
const tables = new Map();
/** Kurzer Puffer eines Lauts auf dem Grundton der Stimme. Abgespielt wird er schneller oder langsamer, das ergibt die Melodie. */
function pieceOf(name, voice, len) {
  const key = [name, voice.pitch, voice.tract, voice.tilt, voice.hiss, len.toFixed(3)].join('|');
  if (tables.has(key)) return tables.get(key);
  if (tables.size > 600) tables.clear();
  const d = SOUND[name], a = K.buf(len), T = voice.tract, rnd = K.rng(hashStr(name)), mix = mixOf(d, voice.hiss);
  if (mix.v > 0) {
    const src = K.osc(K.buf(len), { type: 'sawtooth', f: voice.pitch, gain: 1 });
    K.lp(src, { f: 2600 * T });
    [1, 0.55, 0.28].forEach((g, i) => {
      const f = Math.max(d.f[i] * T, i ? 0 : voice.pitch), part = Float32Array.from(src);
      K.bp(part, { f, f2: d.f2 ? Math.max(d.f2[i] * T, i ? 0 : voice.pitch) : 0, q: [5, 9, 11][i] });
      for (let j = 0; j < a.length; j++) a[j] += part[j] * g * mix.v * 1.5;
    });
    if (d.stop) K.env(a, [[0, 0.15], [len * 0.45, 0.2], [len * 0.55, 1]]);
  }
  const hiss = mix.n + mix.asp * 0.15;
  if (hiss) {
    const noise = K.noise(K.buf(len), rnd), f = d.nf || d.f[1] * T;
    K.bp(noise, { f: Math.min(9500, f), q: Math.max(0.5, f / (d.nb || 1500)) });
    const open = d.stop ? Math.round(len * SR * 0.5) : 0;
    for (let j = open; j < a.length; j++) a[j] += noise[j] * hiss * 0.8;
  }
  K.adsr(a, { att: Math.min(0.006, len / 5), dec: len * 2, sus: 0.7, rel: Math.min(0.018, len / 2.5) });
  tables.set(key, a);
  return a;
}
function renderForge(plan, voice) {
  const out = new Float32Array(Math.ceil(plan.dur * SR) + SR / 10);
  for (const u of plan.units) {
    if (!u.s) continue;
    const speed = u.f0 / voice.pitch, piece = pieceOf(u.s, voice, (SOUND[u.s].w * 1.18) / voice.rate), at = Math.round(u.t * SR);
    for (let i = 0; ; i++) {
      const p = i * speed, j = Math.floor(p);
      if (j + 1 >= piece.length || at + i >= out.length) break;
      out[at + i] += (piece[j] + (piece[j + 1] - piece[j]) * (p - j)) * u.gain;
    }
  }
  return out;
}

// ---------- Ausgabe ----------
/** Gleicht alle Stimmen und beide Klangarten auf dieselbe mittlere Stärke an und begrenzt Spitzen weich. */
function level(a, target = 0.13) {
  let sum = 0, n = 0;
  for (const x of a) if (Math.abs(x) > 1e-3) { sum += x * x; n += 1; }
  const g = n ? target / Math.sqrt(sum / n) : 0;
  for (let i = 0; i < a.length; i++) { const x = a[i] * g, m = Math.abs(x); a[i] = m > 0.6 ? Math.sign(x) * (0.6 + 0.35 * Math.tanh((m - 0.6) / 0.35)) : x; }
  return a;
}
export function render(text, voice, engine = 'klatt') {
  const plan = planOf(text, voice);
  const samples = plan.units.some((u) => u.s) ? level(engine === 'forge' ? renderForge(plan, voice) : renderKlatt(plan, voice)) : new Float32Array(1);
  return { samples, sampleRate: SR, cues: plan.units.map(({ t, to }) => ({ t, to })), units: plan.units, dur: plan.dur };
}
