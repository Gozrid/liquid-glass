// music.js — Glimmertal: ruhige, erzeugte Musik für den Hof. Eigentümer: T. Vertrag: technik.md 11.6 (dazu 11.11 „Anzeige und Klang“).
//
// Jede Szene (Ort und Jahreszeit) hat ein eigenes Stück: Tonvorrat, Tempo und Klangfarbe kommen aus STYLES, die Tonfolge aus einem
// festen Startwert der Szene. Das Stück läuft in Phrasen zu 8 Schlägen, vier Phrasen bilden einen Abschnitt. Ein Abschnitt kehrt
// höchstens einmal abgewandelt wieder, dann folgt ein neuer mit anderer Harmoniefolge, anderem Rhythmus und langsam wanderndem
// Tonraum. So entsteht keine Schleife, die nach zehn Sekunden auffällt. Nacht und Wetter färben (Stimmung): nachts leiser,
// spärlicher, dunkler und ohne Bass, bei Regen und Gewitter zurückhaltend. Übergänge blenden über FADE Sekunden.
// Töne entstehen als kurze Puffer aus core/forge.js (abklingende Teiltöne, Flächen aus Sinus und Dreieck). Keine Klangdateien.
//
// Exporte
//   STYLES = { spring, summer, autumn, winter }     je { root (MIDI), mode [7 Halbtöne], melody [Stufen aus mode], chords [Stufen],
//                                                    bpm, lead: 'harp' | 'marimba' | 'piano' | 'bell', name }
//   WEATHERS = ['sun','rain','storm','snow','fog'] · FADE = 2 · MAX_VOICES = 16 · PHRASE_BEATS = 8 · SECTION_PHRASES = 4 · LEVEL
//   normScene(scene) → { place, season, weather, night } oder null       Unbekanntes: 'spring', 'sun', place null
//   styleOf(scene) → Stil der Jahreszeit · moodOf(scene) → { gain, density, filter, bass, pad }
//   sceneSeed(scene) → uint32                       Startwert des Stücks aus Ort und Jahreszeit
//   createScore(seed, style) → { next() → Phrase }  rein und bestimmt: derselbe Startwert ergibt dieselbe Folge
//     Phrase = { index, section, chord, rest, notes: [{ beat 0…8, len, midi, vel, part: 'lead' | 'pad' | 'bass', k 0…1, first?, slot? }] }
//     k entscheidet mit der Dichte der Stimmung, ob ein Melodieton erklingt (die Folge selbst hängt nicht von der Stimmung ab).
//   renderNote(timbre, midi, sampleRate = 48000, dur?) → Float32Array      Klangfarben 'harp', 'marimba', 'piano', 'bell', 'pad', 'bass'
//   createMusic({ context?, timers? }) → music
//     context   wie bei createSounds: AudioContext, OfflineAudioContext, Ersatz oder Funktion, die ihn liefert; erst in resume() benutzt
//     timers    Vorgabe true außer bei OfflineAudioContext: plant alle 250 ms nach. Ohne timers plant pump() von Hand.
//   music.resume() → boolean · music.setVolume(0…1) · music.dispose()
//   music.setScene({ place, season, weather, night } oder null)     null blendet aus. Neuer Ort oder neue Jahreszeit: neues Stück,
//                                     das alte blendet in FADE aus, das neue ein. Nur Wetter oder Nacht: Stimmung gleitet in FADE.
//   music.pump(ahead = 1.5) → Zahl geplanter Töne      plant bis currentTime + ahead (für OfflineAudioContext vor startRendering)
//   music.stats() → { running, scene, voices, piece: { seed, season, root, bpm, lead } oder null, mood, phrases, scheduled,
//                     skipped, changes, fading, volume, max }
//               voices   Töne, die jetzt klingen · scheduled  geplante Töne · skipped  Töne ohne Stimme (Stimmung, Lautstärke 0)
//
// Ohne Kontext (Node, vor resume()) rechnet setScene Stück, Startwert und Stimmung, stats() zeigt sie, es entsteht kein Ton.
// Stimmen: höchstens MAX_VOICES Töne gleichzeitig, die älteste leise weicht (kleinster Restpegel, dann die älteste).
// Zeit kommt nur aus context.currentTime. Keine Zufallszahlen: alle Wahl aus dem Startwert.

import { forge } from '../../../../../core/forge.js';
import { SEASONS } from '../sim/clock.js';

const freeze = (o) => Object.freeze(o);
export const WEATHERS = freeze(['sun', 'rain', 'storm', 'snow', 'fog']);
export const FADE = 2;
export const MAX_VOICES = 16;
export const PHRASE_BEATS = 8;
export const SECTION_PHRASES = 4;
/** Grundpegel der Musik, damit sie unter den Ereignisklängen bleibt. */
export const LEVEL = 0.32;

const IONIAN = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
export const STYLES = freeze({
  spring: freeze({ name: 'Frühling', root: 62, mode: IONIAN, melody: [0, 1, 2, 4, 5], chords: [0, 3, 4, 5], bpm: 80, lead: 'harp' }),
  summer: freeze({ name: 'Sommer', root: 60, mode: IONIAN, melody: [0, 1, 2, 3, 4, 5, 6], chords: [0, 3, 4, 1, 5], bpm: 92, lead: 'marimba' }),
  autumn: freeze({ name: 'Herbst', root: 57, mode: DORIAN, melody: [0, 1, 2, 3, 4, 5, 6], chords: [0, 3, 6, 2], bpm: 72, lead: 'piano' }),
  winter: freeze({ name: 'Winter', root: 64, mode: AEOLIAN, melody: [0, 2, 3, 4, 6], chords: [0, 5, 2, 6, 3], bpm: 60, lead: 'bell' }),
});

export function normScene(scene) {
  if (!scene || typeof scene !== 'object') return null;
  return {
    place: typeof scene.place === 'string' ? scene.place : null,
    season: SEASONS.includes(scene.season) ? scene.season : 'spring',
    weather: WEATHERS.includes(scene.weather) ? scene.weather : 'sun',
    night: scene.night === true,
  };
}
export const styleOf = (scene) => STYLES[normScene(scene)?.season ?? 'spring'];

export function moodOf(scene) {
  const s = normScene(scene) ?? { weather: 'sun', night: false };
  let gain = 1, density = 0.92, filter = 6500, bass = true, pad = 3;
  if (s.night) { gain = 0.55; density = 0.42; filter = 1900; bass = false; pad = 2; }
  const w = { rain: [0.65, 0.65, 0.6], storm: [0.5, 0.5, 0.5], snow: [0.9, 0.85, 0.9], fog: [0.8, 0.8, 0.75] }[s.weather];
  if (w) { gain *= w[0]; density *= w[1]; filter *= w[2]; }
  return { gain, density, filter: Math.round(filter), bass, pad };
}

const hash = (str) => { let x = 2166136261; for (let i = 0; i < str.length; i++) x = Math.imul(x ^ str.charCodeAt(i), 16777619); return x >>> 0; };
export const sceneSeed = (scene) => { const s = normScene(scene); return s ? hash(`glimmer.music|${s.place ?? ''}|${s.season}`) : 0; };
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Partitur ----------
const RHYTHMS = [
  [0, 1, 2, 3, 4, 6], [0, 1.5, 2, 4, 5.5, 6], [0, 2, 3, 4, 7], [0, 0.5, 1, 2, 4, 4.5, 5, 6],
  [1, 2, 3, 5, 6], [0, 3, 4, 6, 7], [0, 2, 4, 5, 6], [0, 1, 3, 4, 6, 7],
];

export function createScore(seed, style) {
  const rnd = mulberry(seed);
  const M = style.melody, n = M.length, mode = style.mode, root = style.root;
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  /** Stufe im Tonvorrat (heptatonisch, darf über die Oktave hinaus) → MIDI */
  const deg = (d) => root + mode[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  /** Position in der Melodieleiter → Stufe */
  const posDeg = (p) => M[((p % n) + n) % n] + 7 * Math.floor(p / n);
  const chordPcs = (c) => [c, c + 2, c + 4].map((d) => ((deg(d) % 12) + 12) % 12);
  let index = 0, sectionNo = -1, section = null, phraseIn = 0, pass = 0, center = n, prev = n;

  function newSection() {
    sectionNo += 1;
    const chords = [];
    for (let i = 0; i < SECTION_PHRASES; i++) {
      if (i === 0) chords.push(rnd() < 0.6 ? 0 : pick(style.chords));
      else { let c = pick(style.chords); if (c === chords[i - 1]) c = pick(style.chords); chords.push(c); }
    }
    const rhythms = [];
    for (let i = 0; i < SECTION_PHRASES; i++) rhythms.push(i % 2 === 1 && rnd() < 0.5 ? rhythms[i - 1] : Math.floor(rnd() * RHYTHMS.length));
    const rests = chords.map((_, i) => i > 0 && rnd() < 0.12);
    center = Math.max(n - 2, Math.min(n + 3, center + (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.6 ? 1 : 0)));
    section = { no: sectionNo, chords, rhythms, rests, passes: rnd() < 0.6 ? 2 : 1, melodies: [] };
    pass = 0;
  }

  function melody(rhythm, chord) {
    const pcs = chordPcs(chord), out = [];
    let p = prev;
    for (const beat of rhythm) {
      const r = rnd();
      const step = r < 0.3 ? -1 : r < 0.6 ? 1 : r < 0.72 ? -2 : r < 0.84 ? 2 : 0;
      p = Math.max(center - 4, Math.min(center + 4, p + step));
      if (beat === 0 || beat === 4) {                                    // starke Schläge: Akkordton in der Nähe
        for (const d of [0, 1, -1, 2, -2]) {
          if (pcs.includes(((deg(posDeg(p + d)) % 12) + 12) % 12)) { p += d; break; }
        }
      }
      out.push({ beat, p, vel: 0.55 + 0.25 * rnd() + (beat === 0 ? 0.1 : 0), k: rnd() });
    }
    prev = p;
    return out;
  }

  function next() {
    if (!section || phraseIn >= SECTION_PHRASES) {
      if (section && pass + 1 < section.passes) { pass += 1; phraseIn = 0; }
      else { newSection(); phraseIn = 0; }
    }
    const i = phraseIn, chord = section.chords[i], rhythm = RHYTHMS[section.rhythms[i]];
    let mel;
    if (pass === 0) { mel = melody(rhythm, chord); section.melodies[i] = mel; }
    else {                                                                // Wiederkehr: gleiche Gestalt, einzelne Töne wandern
      mel = section.melodies[i].map((m) => {
        const r = rnd(), k = rnd();
        return { ...m, p: r < 0.3 ? m.p + (r < 0.15 ? -1 : 1) : m.p, k };
      });
      prev = mel[mel.length - 1].p;
    }
    const notes = [];
    if (!section.rests[i]) {
      mel.forEach((m, j) => {
        const nextBeat = j + 1 < mel.length ? mel[j + 1].beat : PHRASE_BEATS;
        notes.push({ beat: m.beat, len: nextBeat - m.beat, midi: deg(posDeg(m.p)), vel: Math.min(1, m.vel), part: 'lead', k: m.k, first: j === 0 });
      });
    }
    [chord, chord + 2, chord + 4].forEach((d, slot) => {                 // Fläche: Dreiklang um den Grundton
      let m = deg(d);
      while (m > root + 9) m -= 12;
      while (m < root - 5) m += 12;
      notes.push({ beat: 0, len: PHRASE_BEATS, midi: m, vel: 0.8, part: 'pad', k: 0, slot });
    });
    let b = deg(chord) - 12;
    if (b > root - 5) b -= 12;
    notes.push({ beat: 0, len: 4, midi: b, vel: 0.85, part: 'bass', k: 0 });
    if (section.rhythms[i] % 2 === 0) notes.push({ beat: 4, len: 4, midi: b, vel: 0.6, part: 'bass', k: 0 });
    const phrase = { index, section: section.no, chord, rest: section.rests[i], notes };
    index += 1;
    phraseIn += 1;
    return phrase;
  }
  return { next };
}

// ---------- Klangfarben ----------
const kernels = new Map();
const kernel = (sr) => { let K = kernels.get(sr); if (!K) { K = forge(sr); kernels.set(sr, K); } return K; };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const LENGTH = { harp: 2.4, marimba: 1.6, piano: 2.6, bell: 3, bass: 2 };

export function renderNote(timbre, midi, sampleRate = 48000, dur = 4) {
  const K = kernel(sampleRate), f = hz(midi), top = sampleRate * 0.45;
  const modes = (list) => list.filter(([fr]) => fr < top);
  let a;
  if (timbre === 'pad') {
    const rel = 1.2, len = dur + rel;
    a = K.buf(len);
    K.osc(a, { f: f * 0.997, gain: 0.45 });
    K.osc(a, { f: f * 1.003, gain: 0.45, phase: 0.3 });
    K.osc(a, { type: 'triangle', f, gain: 0.2, phase: 0.6 });
    K.lp(a, { f: Math.min(2400, f * 5) });
    const att = Math.min(1.2, dur * 0.4), sr = sampleRate;
    for (let i = 0; i < a.length; i++) {
      const t = i / sr;
      const e = t < att ? 0.5 - 0.5 * Math.cos((Math.PI * t) / att) : t < dur ? 1 - 0.15 * ((t - att) / Math.max(1e-6, dur - att)) : 0.85 * (0.5 + 0.5 * Math.cos((Math.PI * (t - dur)) / rel));
      a[i] *= e;
    }
  } else {
    a = K.buf(LENGTH[timbre] ?? 2);
    if (timbre === 'harp') {
      K.modal(a, { modes: modes([[f, 900, 1], [2 * f, 520, 0.42], [3 * f, 300, 0.18], [4 * f, 170, 0.08], [5 * f, 110, 0.04]]) });
      K.lp(a, { f: Math.min(5000, f * 6) });
    } else if (timbre === 'marimba') {
      K.modal(a, { modes: modes([[f, 420, 1], [4 * f, 70, 0.22], [9.9 * f, 18, 0.04]]) });
    } else if (timbre === 'piano') {
      K.modal(a, { modes: modes([[f, 1000, 1], [2.002 * f, 620, 0.36], [3.005 * f, 360, 0.13], [4.01 * f, 220, 0.05]]) });
      K.lp(a, { f: 2200 });
    } else if (timbre === 'bell') {
      K.modal(a, { modes: modes([[f, 1300, 1], [2 * f, 650, 0.28], [3 * f, 300, 0.07], [4.16 * f, 180, 0.05]]) });
    } else {                                                               // bass
      K.modal(a, { modes: modes([[f, 900, 1], [2 * f, 380, 0.3], [3 * f, 160, 0.08]]) });
      K.lp(a, { f: 700 });
    }
    K.fade(a, { inT: { harp: 0.003, marimba: 0.004, piano: 0.007, bell: 0.002 }[timbre] ?? 0.012, outT: 0.15 });
  }
  return K.norm(a, 0.9);
}
const PART_GAIN = { lead: 0.5, pad: 0.13, bass: 0.32 };
/** Ausgleich der Klangfarben: die kurz klingende Marimba trägt sonst kaum über die Fläche. */
const LEAD_GAIN = { harp: 1, marimba: 1.6, piano: 1, bell: 0.9 };

// ---------- Wiedergabe ----------
const isOffline = (ctx) => typeof ctx?.startRendering === 'function';
const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const sameScene = (a, b) => (!a && !b) || (a && b && a.place === b.place && a.season === b.season && a.weather === b.weather && a.night === b.night);

export function createMusic({ context = null, timers } = {}) {
  let ctx = null, own = false, master = null, running = false, disposed = false, timer = null;
  let volume = 1, scene = null, piece = null, fading = [], notes = [];
  let phrases = 0, scheduled = 0, skipped = 0, changes = 0;
  const buffers = new Map();
  const now = () => ctx?.currentTime ?? 0;

  function bufferOf(timbre, midi, dur) {
    const key = `${timbre}|${midi}|${timbre === 'pad' ? dur.toFixed(2) : ''}`;
    let b = buffers.get(key);
    if (!b) {
      const sr = ctx.sampleRate || 48000, data = renderNote(timbre, midi, sr, dur);
      b = ctx.createBuffer(1, data.length, sr);
      b.getChannelData(0).set(data);
      buffers.set(key, b);
    }
    return b;
  }

  function attach(p) {
    const t = now();
    p.bus = ctx.createGain();
    p.bus.gain.setValueAtTime(0, t);
    p.level = LEVEL * p.mood.gain;
    p.bus.gain.linearRampToValueAtTime(p.level, t + FADE);
    if (typeof ctx.createBiquadFilter === 'function') {
      p.filter = ctx.createBiquadFilter();
      p.filter.type = 'lowpass';
      p.filter.frequency.value = p.mood.filter;
      p.bus.connect(p.filter);
      p.filter.connect(master);
    } else p.bus.connect(master);
    p.phraseAt = t + 0.05;
    p.queue = [];
  }
  function fadeOut(p) {
    if (!p?.bus) return;
    const t = now(), end = t + FADE;
    p.bus.gain.cancelScheduledValues(t);
    p.bus.gain.setValueAtTime(p.level, t);
    p.bus.gain.linearRampToValueAtTime(0, end);
    for (const n of notes) {
      if (n.piece !== p || n.end <= end) continue;
      try { n.src.stop(Math.max(end, n.start)); } catch { /* egal */ }
      n.end = Math.max(end, n.start);
    }
    p.queue = [];
    fading.push({ bus: p.bus, filter: p.filter, until: end + 0.2 });
  }

  function setScene(next) {
    const s = normScene(next);
    if (sameScene(s, scene)) return;
    scene = s;
    changes += 1;
    const key = s ? `${s.place ?? ''}|${s.season}` : null;
    if (!piece || piece.key !== key) {
      if (running) fadeOut(piece);
      piece = s ? { key, seed: sceneSeed(s), style: styleOf(s), mood: moodOf(s), bus: null, filter: null, level: 0, queue: [], phraseAt: 0 } : null;
      if (piece) piece.score = createScore(piece.seed, piece.style);
      if (piece && running) attach(piece);
    } else {
      piece.mood = moodOf(s);
      if (running && piece.bus) {                                        // nur Stimmung: gleitet über FADE
        const t = now();
        piece.bus.gain.cancelScheduledValues(t);
        piece.bus.gain.setValueAtTime(piece.level, t);
        piece.level = LEVEL * piece.mood.gain;
        piece.bus.gain.linearRampToValueAtTime(piece.level, t + FADE);
        if (piece.filter) { piece.filter.frequency.cancelScheduledValues(t); piece.filter.frequency.setTargetAtTime(piece.mood.filter, t, FADE / 3); }
      }
    }
    pump();
  }

  const rest = (n, t) => n.gain * Math.max(0, (n.end - t) / Math.max(1e-6, n.end - n.start));
  function play(p, n, time) {
    const m = p.mood, spb = 60 / p.style.bpm;
    if (n.part === 'lead' && !(n.first || n.k < m.density)) { skipped += 1; return; }
    if (n.part === 'bass' && !m.bass) { skipped += 1; return; }
    if (n.part === 'pad' && m.pad < 3 && n.slot === 1) { skipped += 1; return; }
    if (volume <= 0) { skipped += 1; return; }
    const live = notes.filter((o) => o.start <= time && o.end > time);
    if (live.length >= MAX_VOICES) {
      let victim = null;
      for (const o of live) if (!victim || rest(o, time) < rest(victim, time) || (rest(o, time) === rest(victim, time) && o.id < victim.id)) victim = o;
      try {
        victim.g.gain.cancelScheduledValues(time);
        victim.g.gain.setValueAtTime(victim.gain, time);
        victim.g.gain.linearRampToValueAtTime(0, time + 0.03);
        victim.src.stop(time + 0.035);
      } catch { /* egal */ }
      victim.end = time;
    }
    const timbre = n.part === 'lead' ? p.style.lead : n.part;
    const buf = bufferOf(timbre, n.midi, n.len * spb);
    const full = buf.duration ?? buf.length / (buf.sampleRate || 48000);
    const life = n.part === 'lead' ? Math.min(full, n.len * spb + 1) : full;
    const gain = n.vel * PART_GAIN[n.part] * (n.part === 'lead' ? LEAD_GAIN[p.style.lead] ?? 1 : 1);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(p.bus);
    src.start(time);
    if (life < full) {
      g.gain.setValueAtTime(gain, time + life - 0.25);
      g.gain.linearRampToValueAtTime(0, time + life);
      src.stop(time + life + 0.01);
    }
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch { /* egal */ } };
    notes.push({ id: scheduled, piece: p, start: time, end: time + life, gain, src, g });
    scheduled += 1;
  }

  function pump(ahead = 1.5) {
    if (!running || !piece?.bus) return 0;
    const t = now(), until = t + ahead, p = piece, spb = 60 / p.style.bpm;
    let count = 0;
    for (;;) {
      if (!p.queue.length) {
        if (p.phraseAt < t) p.phraseAt = t + 0.05;                       // nach einer Pause nicht nachholen
        if (p.phraseAt >= until) break;
        const ph = p.score.next();
        phrases += 1;
        p.queue = ph.notes.map((n) => ({ n, time: p.phraseAt + n.beat * spb })).sort((a, b) => a.time - b.time);
        p.phraseAt += PHRASE_BEATS * spb;
      }
      if (p.queue[0].time >= until) break;
      const { n, time } = p.queue.shift();
      if (time < t - 0.05) { skipped += 1; continue; }
      const before = scheduled;
      play(p, n, time);
      count += scheduled - before;
    }
    notes = notes.filter((o) => o.end > t - 0.5);
    fading = fading.filter((f) => {
      if (f.until > t) return true;
      try { f.bus.disconnect(); f.filter?.disconnect(); } catch { /* egal */ }
      return false;
    });
    return count;
  }

  function resume() {
    if (disposed) return false;
    if (running) return true;
    if (!ctx) {
      const given = typeof context === 'function' ? context() : context;
      if (given) ctx = given;
      else {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        own = true;
      }
    }
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    if (ctx.state === 'suspended' && !isOffline(ctx) && typeof ctx.resume === 'function') {
      try { const r = ctx.resume(); r?.catch?.(() => {}); } catch { /* egal */ }
    }
    running = true;
    if (piece) attach(piece);
    const auto = timers ?? !isOffline(ctx);
    if (auto && typeof setInterval === 'function') timer = setInterval(() => pump(), 250);
    pump();
    return true;
  }

  function setVolume(v) {
    volume = clamp01(v);
    if (master) { const t = now(); master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(volume, t, 0.05); }
  }

  function stats() {
    const t = now();
    return {
      running,
      scene: scene ? { ...scene } : null,
      voices: running ? notes.filter((n) => n.start <= t && n.end > t).length : 0,
      piece: piece ? { seed: piece.seed, season: scene.season, root: piece.style.root, bpm: piece.style.bpm, lead: piece.style.lead } : null,
      mood: piece ? { ...piece.mood } : null,
      phrases, scheduled, skipped, changes, fading: fading.filter((f) => f.until > t).length, volume, max: MAX_VOICES,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (timer !== null) { clearInterval(timer); timer = null; }
    for (const n of notes) { try { n.src.stop(); } catch { /* egal */ } try { n.src.disconnect(); n.g.disconnect(); } catch { /* egal */ } }
    notes = [];
    for (const f of fading) { try { f.bus.disconnect(); f.filter?.disconnect(); } catch { /* egal */ } }
    fading = [];
    try { piece?.bus?.disconnect(); piece?.filter?.disconnect(); master?.disconnect(); } catch { /* egal */ }
    if (own && ctx && typeof ctx.close === 'function') { try { ctx.close()?.catch?.(() => {}); } catch { /* egal */ } }
    running = false;
    ctx = null;
    buffers.clear();
  }

  return { resume, setScene, setVolume, pump, stats, dispose };
}
