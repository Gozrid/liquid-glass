// speech.js — Glimmertal: Text → Lautfolge → Zeitplan des Gebrabbels. Vertrag: technik.md 17.7.
//
// Rein: kein DOM, kein Audiokontext. Derselbe Text und dieselbe Stimme ergeben auf jedem Gerät denselben Zeitplan, deshalb rechnen
// auch die Zeitleiste einer Szene (scene/timeline.js) und die Prüfungen damit.
//
// soundsOf(text)       → [{ s: Laut oder null (Pause), from, to, w }]   from/to: Stelle im Text
// planOf(text, voice)  → { units: [{ s, t, dur, f0, gain, to }], dur }  Zeiten in Sekunden
// shownAt(plan, t)     → Zahl der Zeichen, die nach t Sekunden zu sehen sind
// SOUND                Lauttabelle · mixOf(laut, hiss)  Anteile aus Stimme, Rauschen und Hauch

import { hashStr } from '../../../../../core/forge.js';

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
export function mixOf(d, hiss) {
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
  return { units, dur: t + 0.08, size: text.length };
}

/** Text im Takt: Ein Laut deckt seine Zeichen auf, sobald er beginnt. */
export function shownAt(plan, t) {
  let to = 0;
  for (const u of plan.units) { if (u.t > t) break; to = u.to; }
  return t >= plan.dur ? plan.size : to;
}
