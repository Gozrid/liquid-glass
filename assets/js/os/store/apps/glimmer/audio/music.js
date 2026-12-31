// music.js — Glimmertal: ruhige, erzeugte Musik je Ort. Eigentümer: T. Vertrag: technik.md 11.6 (dazu 11.11 „Anzeige und Klang“)
// und 16.2 (eigene Stücke je Ort, für Feste und den Abspann).
//
// Jede Szene (Ort und Jahreszeit) hat ein eigenes Stück: Tonvorrat, Tempo und Klangfarbe kommen aus dem Stil des Orts (Hof: STYLES
// je Jahreszeit, alle anderen Orte: PLACE_STYLES, von der Jahreszeit getönt), die Tonfolge aus einem festen Startwert der Szene. Das Stück läuft in Phrasen zu 8 Schlägen, vier Phrasen bilden einen Abschnitt. Ein Abschnitt kehrt
// höchstens einmal abgewandelt wieder, dann folgt ein neuer mit anderer Harmoniefolge, anderem Rhythmus und langsam wanderndem
// Tonraum. So entsteht keine Schleife, die nach zehn Sekunden auffällt. Nacht und Wetter färben (Stimmung): nachts leiser,
// spärlicher, dunkler und ohne Bass, bei Regen und Gewitter zurückhaltend. Übergänge blenden über FADE Sekunden.
// Töne entstehen als kurze Puffer aus core/forge.js (abklingende Teiltöne, Flächen aus Sinus und Dreieck). Keine Klangdateien.
//
// Exporte
//   STYLES = { spring, summer, autumn, winter }     Hof: je { root (MIDI), mode [7 Halbtöne], melody [Stufen aus mode], chords [Stufen],
//                                                    bpm, lead: 'harp' | 'marimba' | 'piano' | 'bell', name }
//   SCENES = ['hof', 'lindhain', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'himmelsinseln', 'hoehle', 'fest', 'abspann']
//   PLACE_STYLES = { [Szene außer hof]: Stil }      wie STYLES, dazu pad (Flächenfarbe), bass (Klangfarbe oder null), rhythms
//                                                    (Rhythmusvorrat), repeat (Wiederkehr eines Abschnitts, Vorgabe 0,6), vary (Anteil
//                                                    gewanderter Töne in der Wiederkehr, Vorgabe 0,3), density und
//                                                    bright (Faktoren der Stimmung), perc (Trommel und
//                                                    Schellen), weather, night, season (false: Wetter, Nacht bzw. Jahreszeit färben nicht)
//   SEASON_TINT = { [Jahreszeit]: { tempo, bright, density } }    Tönung der Ortsstücke (der Hof hat eigene Stile je Jahreszeit)
//   WEATHERS = ['sun','rain','storm','snow','fog'] · FADE = 2 · MAX_VOICES = 16 · PHRASE_BEATS = 8 · SECTION_PHRASES = 4 · LEVEL
//   sceneOf({ placeId, festival, cave, credits }) → Szene     rein: Szene für setScene({ place }). credits → 'abspann'; festival in
//                                                    Lindhain → 'fest'; cave → 'hoehle' (außer im Kammgebirge, dessen Mine zum Stück
//                                                    des Gebirges gehört); sonst der Ort ('weidenhang' → 'hof', 'stollen' → 'hoehle'),
//                                                    Unbekanntes und null → 'hof'.
//   placeAt(places, pos) → Orts-ID oder null       rein: kleinster Ort aus [{ place: { id, size }, origin }…], dessen Kasten pos enthält
//   normScene(scene) → { place, season, weather, night } oder null       Unbekanntes: 'spring', 'sun', place null
//   styleOf(scene) → Stil des Orts (Hof und unbekannte Orte: Stil der Jahreszeit) · moodOf(scene) → { gain, density, filter, bass, pad }
//   sceneSeed(scene) → uint32                       Startwert des Stücks aus Ort und Jahreszeit
//   createScore(seed, style) → { next() → Phrase }  rein und bestimmt: derselbe Startwert ergibt dieselbe Folge
//     Phrase = { index, section, chord, rest, notes: [{ beat 0…8, len, midi, vel, part: 'lead' | 'pad' | 'bass' | 'perc', k 0…1, first?,
//               slot?, timbre? }] }   (perc nur mit style.perc, timbre 'drum' | 'shaker')
//     k entscheidet mit der Dichte der Stimmung, ob ein Melodieton erklingt (die Folge selbst hängt nicht von der Stimmung ab).
//   TIMBRES = [Klangfarbe…] · renderNote(timbre, midi, sampleRate = 48000, dur?) → Float32Array
//     Melodie 'harp', 'marimba', 'piano', 'bell' (Hof), 'lute', 'flute', 'glass', 'horn', 'reed', 'celesta', 'drop', 'fiddle', 'felt'
//     Fläche 'pad', 'drone', 'choir', 'strings' (dur: gehaltene Länge) · 'bass' · Schlagwerk 'drum', 'shaker'
//   PAD_RATE = 24000                                Abtastrate der Flächen im Spiel: halbe Rechenzeit, halber Speicher. Über 11 kHz haben sie
//                                                    nichts Hörbares, der Kontext rechnet beim Abspielen um
//   MAX_BYTES = 32 MB · PATIENCE = 4                 Obergrenze der Musikpuffer · Sekunden, die ein neues Stück höchstens auf Töne wartet
//   createMusic({ context?, timers?, tones? }) → music
//     context   wie bei createSounds: AudioContext, OfflineAudioContext, Ersatz oder Funktion, die ihn liefert; erst in resume() benutzt
//     timers    Vorgabe true außer bei OfflineAudioContext: plant alle 250 ms nach. Ohne timers plant pump() von Hand.
//     tones     Warteschlange aus audio/tones.js. Mit ihr rechnet die Musik keinen Ton selbst: Sie bestellt die erste Phrase eines neuen
//               Stücks und danach immer die nächste. Das alte Stück spielt, bis die erste Phrase da ist, höchstens PATIENCE. Fehlt ein
//               Ton zu seiner Zeit, entfällt er (late). Ohne tones, ohne timers und bei OfflineAudioContext entsteht jeder Ton sofort.
//   music.resume() → boolean · music.setVolume(0…1) · music.duck(0…1) leiser unter Sprache · music.dispose()
//   music.setNear(0…1)                Abstand zur Musik: leiser abseits des Festplatzes (G21), gleitet in etwa einer Sekunde
//   music.hush(an)                    Pause: in HUSH Sekunden aus- und wieder einblenden, unabhängig von Lautstärke und duck
//   music.setScene({ place, season, weather, night } oder null)     null blendet aus. Neuer Ort oder neue Jahreszeit: neues Stück,
//                                     das alte blendet in FADE aus, das neue ein. Nur Wetter oder Nacht: Stimmung gleitet in FADE.
//   music.pump(ahead = 1.5) → Zahl geplanter Töne      plant bis currentTime + ahead (für OfflineAudioContext vor startRendering)
//   music.stats() → { running, scene, voices, piece: { seed, place, season, root, bpm, lead, pad } oder null, mood, phrases, scheduled,
//                     skipped, changes, fading, volume, max, late, waiting, bytes, buffers }
//               piece    das gewünschte Stück, auch wenn es noch auf seine Töne wartet (waiting)
//               voices   Töne, die jetzt klingen · scheduled  geplante Töne · skipped  Töne ohne Stimme (Stimmung, Lautstärke 0)
//               late     Töne, die nicht rechtzeitig fertig waren · bytes, buffers  Belegung der Musikpuffer
//
// Ohne Kontext (Node, vor resume()) rechnet setScene Stück, Startwert und Stimmung, stats() zeigt sie, es entsteht kein Ton.
// Stimmen: höchstens MAX_VOICES Töne gleichzeitig, die älteste leise weicht (kleinster Restpegel, dann die älteste).
// Zeit kommt nur aus context.currentTime. Keine Zufallszahlen: alle Wahl aus dem Startwert.

import { forge } from '../../../../../core/forge.js';
import { SEASONS } from '../sim/clock.js';

const freeze = (o) => Object.freeze(o);
export const WEATHERS = freeze(['sun', 'rain', 'storm', 'snow', 'fog']);
export const FADE = 2;
const HUSH = 1;                         // Sekunden, in denen die Musik in der Pause aus- und danach wieder einblendet
export const MAX_VOICES = 16;
export const PHRASE_BEATS = 8;
export const SECTION_PHRASES = 4;
export const PAD_RATE = 24000;
export const MAX_BYTES = 32 * 1048576;
export const PATIENCE = 4;
/** Grundpegel der Musik, damit sie unter den Ereignisklängen bleibt. */
export const LEVEL = 0.32;

const IONIAN = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11], MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];
const ALL = [0, 1, 2, 3, 4, 5, 6];
export const STYLES = freeze({
  spring: freeze({ name: 'Frühling', root: 62, mode: IONIAN, melody: [0, 1, 2, 4, 5], chords: [0, 3, 4, 5], bpm: 80, lead: 'harp' }),
  summer: freeze({ name: 'Sommer', root: 60, mode: IONIAN, melody: [0, 1, 2, 3, 4, 5, 6], chords: [0, 3, 4, 1, 5], bpm: 92, lead: 'marimba' }),
  autumn: freeze({ name: 'Herbst', root: 57, mode: DORIAN, melody: [0, 1, 2, 3, 4, 5, 6], chords: [0, 3, 6, 2], bpm: 72, lead: 'piano' }),
  winter: freeze({ name: 'Winter', root: 64, mode: AEOLIAN, melody: [0, 2, 3, 4, 6], chords: [0, 5, 2, 6, 3], bpm: 60, lead: 'bell' }),
});

// Rhythmusvorräte: Schläge 0…8 einer Phrase. Ohne Angabe gilt RHYTHMS (Hof).
const R = (...list) => freeze(list.map((r) => freeze(r)));
const FLOWING = R([0, 1.5, 3, 4, 5.5, 7], [0, 2, 3.5, 4, 6], [0, 1, 2, 4, 6, 7], [0, 3, 4, 5.5], [0, 2, 4, 5, 7], [1, 2, 4, 6]);
const SPARSE = R([0, 3], [0, 2, 5], [1, 4, 6], [0, 4], [0, 5, 6], [2, 4], [0, 3, 6]);
const BUSY = R([0, 0.5, 1, 1.5, 2, 3, 4, 4.5, 5, 6, 7], [0, 1, 1.5, 2, 3, 3.5, 4, 5, 6, 6.5, 7], [0, 0.5, 1, 2, 2.5, 3, 4, 5, 5.5, 6, 7],
  [0, 1, 2, 2.5, 3, 4, 4.5, 5, 6, 7, 7.5], [0, 0.5, 1, 2, 3, 4, 4.5, 5, 6], [0, 1, 1.5, 2, 4, 5, 5.5, 6, 7]);

/** Szenen der Musik. Die Partie wählt sie mit sceneOf. Nur anhängen. */
export const SCENES = freeze(['hof', 'lindhain', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'himmelsinseln', 'hoehle', 'fest', 'abspann']);
/**
 * Stile der Orte. Tonvorrat (Grundton und Modus), Tempo und Melodiefarbe unterscheiden sich von jedem anderen Ort und von jeder
 * Jahreszeit des Hofs: Die Tonvorräte entsprechen paarweise verschiedenen Tonarten, die Tempi liegen mindestens 4 Schläge
 * auseinander, jede Melodiefarbe gehört nur einem Ort.
 */
export const PLACE_STYLES = freeze({
  lindhain: freeze({ name: 'Dorf Lindhain', root: 58, mode: MIXOLYDIAN, melody: ALL, chords: [0, 3, 6, 4], bpm: 100, lead: 'lute',
    pad: 'pad', bass: 'bass', density: 1.05, bright: 1 }),
  altwald: freeze({ name: 'Altwald', root: 59, mode: DORIAN, melody: ALL, chords: [0, 3, 6, 4], bpm: 68, lead: 'flute',
    pad: 'strings', bass: 'bass', rhythms: FLOWING, density: 0.85, bright: 0.8 }),
  spiegelsee: freeze({ name: 'Spiegelsee', root: 63, mode: LYDIAN, melody: ALL, chords: [0, 1, 4, 5], bpm: 56, lead: 'glass',
    pad: 'pad', bass: 'bass', rhythms: FLOWING, density: 0.75, bright: 1.1 }),
  kammgebirge: freeze({ name: 'Kammgebirge', root: 61, mode: AEOLIAN, melody: [0, 2, 3, 4, 6], chords: [0, 5, 6, 3], bpm: 76, lead: 'horn',
    pad: 'drone', bass: 'bass', density: 0.85, bright: 0.75 }),
  daemmermoor: freeze({ name: 'Dämmermoor', root: 53, mode: PHRYGIAN, melody: ALL, chords: [0, 1, 5, 6], bpm: 52, lead: 'reed',
    pad: 'drone', bass: 'bass', rhythms: SPARSE, repeat: 0.3, vary: 0.6, density: 0.75, bright: 0.6 }),
  himmelsinseln: freeze({ name: 'Himmelsinseln', root: 64, mode: LYDIAN, melody: ALL, chords: [0, 1, 4, 5], bpm: 86, lead: 'celesta',
    pad: 'choir', bass: null, rhythms: FLOWING, density: 0.9, bright: 1.2, weather: false }),
  hoehle: freeze({ name: 'Höhle', root: 60, mode: PHRYGIAN, melody: [0, 1, 3, 4, 5], chords: [0, 1, 5], bpm: 46, lead: 'drop',
    pad: 'drone', bass: null, rhythms: SPARSE, repeat: 0.3, vary: 0.6, density: 0.7, bright: 0.55, weather: false, night: false, season: false }),
  fest: freeze({ name: 'Fest', root: 65, mode: IONIAN, melody: ALL, chords: [0, 3, 4, 5], bpm: 116, lead: 'fiddle',
    pad: 'pad', bass: 'bass', rhythms: BUSY, density: 1.05, bright: 1.1, perc: true }),
  abspann: freeze({ name: 'Abspann', root: 54, mode: IONIAN, melody: [0, 1, 2, 4, 5], chords: [0, 5, 3, 4, 1], bpm: 64, lead: 'felt',
    pad: 'strings', bass: 'bass', density: 0.9, bright: 0.9, weather: false, night: false, season: false }),
});
/** Tönung der Ortsstücke je Jahreszeit: Tempo, Helligkeit und Dichte. */
export const SEASON_TINT = freeze({
  spring: freeze({ tempo: 1, bright: 1, density: 1 }),
  summer: freeze({ tempo: 1.05, bright: 1.12, density: 1.05 }),
  autumn: freeze({ tempo: 0.96, bright: 0.85, density: 0.95 }),
  winter: freeze({ tempo: 0.92, bright: 0.75, density: 0.85 }),
});
/** Orts-IDs der Welt, die nicht gleich ihrer Szene heißen. */
const PLACE_SCENE = freeze({ weidenhang: 'hof', stollen: 'hoehle' });

export function sceneOf({ placeId = null, festival = false, cave = false, credits = false } = {}) {
  if (credits) return 'abspann';
  const id = typeof placeId === 'string' ? placeId : '';
  const place = Object.hasOwn(PLACE_SCENE, id) ? PLACE_SCENE[id] : SCENES.includes(id) && id !== 'fest' && id !== 'abspann' ? id : 'hof';
  if (festival && place === 'lindhain') return 'fest';
  if (cave && place !== 'kammgebirge') return 'hoehle';
  return place;
}

export function placeAt(places, pos) {
  if (!Array.isArray(places) || !Array.isArray(pos) || pos.length < 3 || !pos.every(Number.isFinite)) return null;
  const cell = pos.slice(0, 3).map(Math.floor);
  let best = null, size = Infinity;
  for (const entry of places) {
    const o = entry?.origin, s = entry?.place?.size, id = entry?.place?.id;
    if (typeof id !== 'string' || !Array.isArray(o) || !Array.isArray(s)) continue;
    if (!cell.every((v, i) => v >= o[i] && v < o[i] + s[i])) continue;
    const volume = s[0] * s[1] * s[2];
    if (volume < size) { best = id; size = volume; }
  }
  return best;
}

export function normScene(scene) {
  if (!scene || typeof scene !== 'object') return null;
  return {
    place: typeof scene.place === 'string' ? scene.place : null,
    season: SEASONS.includes(scene.season) ? scene.season : 'spring',
    weather: WEATHERS.includes(scene.weather) ? scene.weather : 'sun',
    night: scene.night === true,
  };
}
const placeStyle = (s) => (s && Object.hasOwn(PLACE_STYLES, s.place) ? PLACE_STYLES[s.place] : null);
const tinted = new Map();
export function styleOf(scene) {
  const s = normScene(scene), base = placeStyle(s);
  if (!base) return STYLES[s?.season ?? 'spring'];
  if (base.season === false) return base;
  const key = `${s.place}|${s.season}`;
  if (!tinted.has(key)) tinted.set(key, freeze({ ...base, bpm: Math.round(base.bpm * SEASON_TINT[s.season].tempo) }));
  return tinted.get(key);
}

export function moodOf(scene) {
  const s = normScene(scene) ?? { weather: 'sun', night: false };
  const st = placeStyle(s);
  const night = s.night && st?.night !== false, weather = st?.weather === false ? 'sun' : s.weather;
  let gain = 1, density = 0.92, filter = 6500, bass = true, pad = 3;
  if (night) { gain = 0.55; density = 0.42; filter = 1900; bass = false; pad = 2; }
  const w = { rain: [0.65, 0.65, 0.6], storm: [0.5, 0.5, 0.5], snow: [0.9, 0.85, 0.9], fog: [0.8, 0.8, 0.75] }[weather];
  if (w) { gain *= w[0]; density *= w[1]; filter *= w[2]; }
  if (st) {
    const tint = st.season === false ? SEASON_TINT.spring : SEASON_TINT[s.season] ?? SEASON_TINT.spring;
    density = Math.min(1, density * (st.density ?? 1) * tint.density);
    filter *= (st.bright ?? 1) * tint.bright;
    if (!st.bass) bass = false;
  }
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
  const M = style.melody, n = M.length, mode = style.mode, root = style.root, RH = style.rhythms ?? RHYTHMS, vary = style.vary ?? 0.3;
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
    for (let i = 0; i < SECTION_PHRASES; i++) rhythms.push(i % 2 === 1 && rnd() < 0.5 ? rhythms[i - 1] : Math.floor(rnd() * RH.length));
    const rests = chords.map((_, i) => i > 0 && rnd() < 0.12);
    center = Math.max(n - 2, Math.min(n + 3, center + (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.6 ? 1 : 0)));
    section = { no: sectionNo, chords, rhythms, rests, passes: rnd() < (style.repeat ?? 0.6) ? 2 : 1, melodies: [] };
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
    const i = phraseIn, chord = section.chords[i], rhythm = RH[section.rhythms[i]];
    let mel;
    if (pass === 0) { mel = melody(rhythm, chord); section.melodies[i] = mel; }
    else {                                                                // Wiederkehr: gleiche Gestalt, einzelne Töne wandern
      mel = section.melodies[i].map((m) => {
        const r = rnd(), k = rnd();
        return { ...m, p: r < vary ? m.p + (r < vary / 2 ? -1 : 1) : m.p, k };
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
    if (style.perc) {                                                     // Fest: Trommel auf den Schwerpunkten, Schellen dazwischen (ohne Zufall)
      const fill = phraseIn % 2 === 1;
      for (const [beat, vel] of [[0, 1], [2, 0.6], [3, 0.5], [4, 0.85], [6, 0.6], ...(fill ? [[7, 0.5], [7.5, 0.45]] : [])]) {
        notes.push({ beat, len: 0.5, midi: 45, vel, part: 'perc', k: 0, timbre: 'drum' });
      }
      for (let beat = 0.5; beat < PHRASE_BEATS; beat += 1) notes.push({ beat, len: 0.5, midi: 90, vel: beat % 2 === 1.5 ? 0.7 : 0.5, part: 'perc', k: (beat * 0.37) % 1, timbre: 'shaker' });
    }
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
const LENGTH = { harp: 2.4, marimba: 1.6, piano: 2.6, bell: 3, bass: 2,
  lute: 1.8, flute: 1.7, glass: 3.2, horn: 2.2, reed: 1.9, celesta: 1.5, drop: 2.4, fiddle: 1.4, felt: 2.8, drum: 0.5, shaker: 0.16 };
/** Flächen: gehalten über dur, dann 1,2 s Ausklang. */
const PADS = new Set(['pad', 'drone', 'choir', 'strings']);
export const TIMBRES = freeze(['harp', 'marimba', 'piano', 'bell', 'pad', 'bass',
  'lute', 'flute', 'glass', 'horn', 'reed', 'celesta', 'drop', 'fiddle', 'felt', 'drone', 'choir', 'strings', 'drum', 'shaker']);
/** Weicher Einsatz und Ausklang einer Fläche (wie die Fläche des Hofs). */
function padShape(a, dur, rel, att, sr) {
  for (let i = 0; i < a.length; i++) {
    const t = i / sr;
    const e = t < att ? 0.5 - 0.5 * Math.cos((Math.PI * t) / att) : t < dur ? 1 - 0.15 * ((t - att) / Math.max(1e-6, dur - att)) : 0.85 * (0.5 + 0.5 * Math.cos((Math.PI * (t - dur)) / rel));
    a[i] *= e;
  }
  return a;
}

export function renderNote(timbre, midi, sampleRate = 48000, dur = 4) {
  const K = kernel(sampleRate), f = hz(midi), top = sampleRate * 0.45;
  const modes = (list) => list.filter(([fr]) => fr < top);
  const rnd = K.rng(hash(`glimmer.note|${timbre}|${midi}`));
  let a;
  if (timbre === 'pad') {
    const rel = 1.2, len = dur + rel;
    a = K.buf(len);
    K.osc(a, { f: f * 0.997, gain: 0.45 });
    K.osc(a, { f: f * 1.003, gain: 0.45, phase: 0.3 });
    K.osc(a, { type: 'triangle', f, gain: 0.2, phase: 0.6 });
    K.lp(a, { f: Math.min(2400, f * 5) });
    padShape(a, dur, rel, Math.min(1.2, dur * 0.4), sampleRate);
  } else if (PADS.has(timbre)) {
    const rel = 1.2;
    a = K.buf(dur + rel);
    if (timbre === 'drone') {                                              // Gebirge, Moor, Höhle: dunkle Sägezähne mit leiser Quinte
      K.osc(a, { type: 'sawtooth', f: f * 0.998, gain: 0.45 });
      K.osc(a, { type: 'sawtooth', f: f * 1.004, gain: 0.35, phase: 0.5 });
      K.osc(a, { f: f * 1.5, gain: 0.12, phase: 0.2 });
      K.lp(a, { f: Math.min(900, f * 3) });
      padShape(a, dur, rel, Math.min(1.5, dur * 0.45), sampleRate);
    } else if (timbre === 'choir') {                                       // Himmelsinseln: gehauchtes „aah“
      K.osc(a, { type: 'sawtooth', f, gain: 0.5, vib: 0.004, vibF: 4.8 });
      K.osc(a, { type: 'sawtooth', f: f * 1.005, gain: 0.4, vib: 0.004, vibF: 5.3 });
      const body = K.lp(Float32Array.from(a), { f: 900 });
      K.bp(a, { f: 1150, q: 3 });
      K.mix(a, body, { gain: 0.8 });
      const air = K.noise(K.buf(dur + rel), rnd, 'white');
      K.bp(air, { f: 2400, q: 2 });
      K.mix(a, air, { gain: 0.02 * Math.sqrt(sampleRate / 48000) });       // bei halber Rate liegt das Rauschen doppelt dicht
      padShape(a, dur, rel, Math.min(1.4, dur * 0.45), sampleRate);
    } else {                                                               // strings: Altwald und Abspann, drei verstimmte Sägezähne
      K.osc(a, { type: 'sawtooth', f: f * 0.995, gain: 0.35 });
      K.osc(a, { type: 'sawtooth', f, gain: 0.35, phase: 0.33 });
      K.osc(a, { type: 'sawtooth', f: f * 1.006, gain: 0.35, phase: 0.66 });
      K.lp(a, { f: Math.min(2000, f * 5) });
      padShape(a, dur, rel, Math.min(1.6, dur * 0.5), sampleRate);
    }
  } else if (timbre === 'drum' || timbre === 'shaker') {
    a = K.buf(LENGTH[timbre]);
    if (timbre === 'drum') {                                               // Rahmentrommel: tiefer Schlag mit Fell
      const b = K.buf(0.45);
      K.osc(b, { f: f * 2.2, f2: f, glide: 0.06, gain: 1 });
      K.decay(b, { attack: 0.002, tau: 0.11 });
      K.mix(a, b);
      const n = K.noise(K.buf(0.06), rnd, 'white');
      K.lp(n, { f: 1200 });
      K.decay(n, { attack: 0.001, tau: 0.015 });
      K.mix(a, n, { gain: 0.25 });
    } else {                                                               // Schellen: kurzes, helles Rauschen
      K.noise(a, rnd, 'white');
      K.bp(a, { f: 5200, q: 1.2 });
      K.decay(a, { attack: 0.004, tau: 0.03 });
    }
    K.fade(a, { inT: 0.002, outT: 0.03 });
  } else {
    a = K.buf(LENGTH[timbre] ?? 2);
    if (timbre === 'lute') {                                               // Dorf: gezupfte Laute
      K.pluck(a, rnd, { f, tau: 0.9, bright: 0.35, gain: 1 });
      K.lp(a, { f: Math.min(4200, f * 8) });
    } else if (timbre === 'flute') {                                       // Altwald: Holzflöte mit Atem
      K.osc(a, { f, gain: 1, vib: 0.006, vibF: 5 });
      K.osc(a, { f: 2 * f, gain: 0.12 });
      K.osc(a, { f: 3 * f, gain: 0.04 });
      const breath = K.noise(K.buf(LENGTH.flute), rnd, 'white');
      K.bp(breath, { f: f * 1.5, q: 2 });
      K.mix(a, K.norm(breath, 1), { gain: 0.06 });
      K.env(a, [[0, 0.001], [0.07, 1], [0.6, 0.6], [LENGTH.flute, 0.001]]);
    } else if (timbre === 'glass') {                                       // Spiegelsee: Glas mit leiser Schwebung
      K.modal(a, { modes: modes([[f, 2000, 1], [f * 1.003, 2000, 0.6], [2.32 * f, 800, 0.2], [4.25 * f, 300, 0.06]]) });
      K.lp(a, { f: Math.min(6000, f * 8) });
    } else if (timbre === 'horn') {                                        // Kammgebirge: weiches Horn
      K.osc(a, { type: 'sawtooth', f, gain: 1, vib: 0.003, vibF: 4.5 });
      K.lp(a, { f: Math.min(1800, f * 3.5) });
      K.env(a, [[0, 0.001], [0.09, 1], [0.8, 0.65], [LENGTH.horn, 0.001]]);
    } else if (timbre === 'reed') {                                        // Dämmermoor: dunkles Rohrblatt
      K.osc(a, { type: 'square', f, gain: 1, vib: 0.005, vibF: 4.2 });
      K.lp(a, { f: Math.min(1200, f * 3) });
      K.env(a, [[0, 0.001], [0.16, 1], [0.8, 0.55], [LENGTH.reed, 0.001]]);
    } else if (timbre === 'celesta') {                                     // Himmelsinseln: helle Celesta
      K.modal(a, { modes: modes([[f, 520, 1], [2 * f, 240, 0.25], [4 * f, 120, 0.4], [6.02 * f, 50, 0.08]]) });
    } else if (timbre === 'drop') {                                        // Höhle: Tropfen mit Widerhall
      const b = K.buf(0.5);
      K.osc(b, { f: f * 0.75, f2: f, glide: 0.035, gain: 1 });
      K.decay(b, { attack: 0.002, tau: 0.12 });
      K.mix(a, b);
      K.echo(a, { taps: [[0.37, -9], [0.74, -15], [1.11, -21]], lp: 2500 });
    } else if (timbre === 'fiddle') {                                      // Fest: Fiedel mit Vibrato
      K.osc(a, { type: 'sawtooth', f, gain: 1, vib: 0.01, vibF: 5.5 });
      const body = K.bp(Float32Array.from(a), { f: Math.min(3000, f * 3), q: 1.5 });
      K.lp(a, { f: Math.min(2600, f * 5) });
      K.mix(a, body, { gain: 0.5 });
      K.env(a, [[0, 0.001], [0.05, 1], [0.4, 0.75], [LENGTH.fiddle, 0.001]]);
    } else if (timbre === 'felt') {                                        // Abspann: gedämpftes Klavier
      K.modal(a, { modes: modes([[f, 1100, 1], [2.002 * f, 500, 0.25], [3.005 * f, 250, 0.06]]) });
      K.lp(a, { f: 1300 });
    } else if (timbre === 'harp') {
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
    K.fade(a, { inT: { harp: 0.003, marimba: 0.004, piano: 0.007, bell: 0.002, lute: 0.002, glass: 0.003, celesta: 0.002, drop: 0.002 }[timbre] ?? 0.012, outT: 0.15 });
  }
  return K.norm(a, 0.9);
}
const PART_GAIN = { lead: 0.5, pad: 0.13, bass: 0.32, perc: 0.3 };
/** Ausgleich der Klangfarben: die kurz klingende Marimba trägt sonst kaum über die Fläche. */
const LEAD_GAIN = { harp: 1, marimba: 1.6, piano: 1, bell: 0.9,
  lute: 1.3, flute: 0.75, glass: 0.8, horn: 0.7, reed: 0.65, celesta: 1, drop: 1.8, fiddle: 0.6, felt: 1.1 };
const PAD_GAIN = { pad: 1, drone: 0.9, choir: 0.85, strings: 0.8 };
const PERC_GAIN = { drum: 1, shaker: 0.35 };

// ---------- Wiedergabe ----------
const isOffline = (ctx) => typeof ctx?.startRendering === 'function';
const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const sameScene = (a, b) => (!a && !b) || (a && b && a.place === b.place && a.season === b.season && a.weather === b.weather && a.night === b.night);

export function createMusic({ context = null, timers, tones = null } = {}) {
  let ctx = null, own = false, master = null, running = false, disposed = false, timer = null;
  let curtain = null, hushed = false, fadeAt = -Infinity;                  // Pause: Blende hinter master, fadeAt ihr rechnerischer Beginn
  let volume = 1, ducked = 1, close = 1, scene = null, piece = null, fading = [], notes = [];
  let phrases = 0, scheduled = 0, skipped = 0, changes = 0, late = 0;
  let lazy = false, coming = null;                                         // lazy: Töne kommen aus tones · coming: Stück, das auf sie wartet
  const buffers = new Map(), asked = new Map(), broken = new Set();        // Puffer, zuletzt gebraucht hinten · bestellte Töne · nicht berechenbare
  let bytes = 0;
  const now = () => ctx?.currentTime ?? 0;

  /** Klangfarbe, Tonhöhe und Länge eines Tons im Stück p. */
  function toneOf(p, n) {
    const timbre = n.part === 'lead' ? p.style.lead : n.part === 'pad' ? p.style.pad ?? 'pad' : n.part === 'bass' ? p.style.bass ?? 'bass' : n.timbre;
    const dur = (n.len * 60) / p.style.bpm;
    return { timbre, midi: n.midi, dur, key: `${timbre}|${n.midi}|${PADS.has(timbre) ? dur.toFixed(2) : ''}` };
  }
  const rateOf = (timbre) => { const sr = ctx.sampleRate || 48000; return PADS.has(timbre) ? Math.min(PAD_RATE, sr) : sr; };
  function keep(key, timbre, data) {
    const b = ctx.createBuffer(1, data.length, rateOf(timbre));
    b.getChannelData(0).set(data);
    buffers.set(key, b);
    bytes += data.length * 4;
    if (bytes > MAX_BYTES) trim();
    return b;
  }
  /** Fertiger Puffer oder null. Ohne Warteschlange rechnet er ihn sofort. */
  function bufferOf({ timbre, midi, dur, key }) {
    const b = buffers.get(key);
    if (b) { buffers.delete(key); buffers.set(key, b); return b; }
    return lazy ? null : keep(key, timbre, renderNote(timbre, midi, rateOf(timbre), dur));
  }
  /** Verwirft die am längsten ungenutzten Puffer. Die laufende und die nächste Phrase bleiben, klingende Quellen halten ihren Puffer selbst. */
  function trim() {
    const used = needed();
    for (const [key, b] of buffers) {
      if (bytes <= MAX_BYTES) return;
      if (used.has(key)) continue;
      buffers.delete(key);
      bytes -= b.length * 4;
    }
  }
  const phraseTones = (p, ph) => (ph ? ph.notes.filter((n) => n.part !== 'bass' || p.style.bass !== null).map((n) => toneOf(p, n)) : []);
  /** Kennungen aller Töne der laufenden und der nächsten Phrase, auch des wartenden Stücks. */
  const needed = () => new Set([piece, coming].flatMap((p) => (p ? [p.phrase, p.ahead, { notes: p.queue.map((x) => x.n) }].flatMap((ph) => phraseTones(p, ph)) : [])).map((x) => x.key));
  /** Bestellt die fehlenden Töne einer Phrase. Bei Lautstärke 0 entsteht nichts. */
  function order(p, ph, rank) {
    if (!lazy || volume <= 0) return;
    for (const { timbre, midi, dur, key } of phraseTones(p, ph)) {
      if (buffers.has(key) || broken.has(key)) continue;
      const open = asked.get(key);
      if (open && (open.rank === rank || rank === 'later' || !tones.cancel(open.ticket))) continue;
      const entry = { rank, ticket: 0 };
      asked.set(key, entry);
      entry.ticket = tones.ask({ art: 'note', timbre, midi, rate: rateOf(timbre), dur }, rank, (data) => {
        asked.delete(key);
        if (disposed) return;
        if (data) keep(key, timbre, data); else broken.add(key);
        pump();
      });
    }
  }
  /** Nimmt wartende Bestellungen zurück, die kein Stück mehr braucht. */
  function sweep() {
    const used = needed();
    for (const [key, { ticket }] of asked) if (!used.has(key) && tones.cancel(ticket)) asked.delete(key);
  }
  /** Beginnt das wartende Stück, sobald seine erste Phrase da ist, spätestens zu seiner Frist. → hat es begonnen? */
  function settle() {
    if (!coming) return false;
    const has = ({ key }) => buffers.has(key) || broken.has(key);
    if (volume > 0 && now() < coming.deadline && !phraseTones(coming, coming.ahead).every(has)) return false;
    fadeOut(piece);
    piece = coming;
    coming = null;
    attach(piece);
    sweep();
    return true;
  }
  /** Ein neues Stück: sofort oder, mit Warteschlange, sobald seine ersten Töne da sind. */
  function begin(p) {
    if (!lazy) { fadeOut(piece); piece = p; attach(p); return; }
    coming = p;
    p.deadline = now() + PATIENCE;
    order(p, p.ahead, 'next');
    sweep();
    settle();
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
    p.phrase = null;
  }
  function fadeOut(p) {
    if (!p?.bus) return;
    const t = now(), end = t + FADE;
    p.bus.gain.cancelScheduledValues(t);
    p.bus.gain.setValueAtTime(p.level, t);
    p.bus.gain.linearRampToValueAtTime(0, end);
    for (const n of notes) {                                              // klingende Töne blenden mit, vorausgeplante entfallen
      if (n.piece !== p || n.end <= (n.start > t ? n.start : end)) continue;
      const stop = n.start > t ? n.start : end;
      try { n.src.stop(stop); } catch { /* egal */ }
      n.end = stop;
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
    if (coming && coming.key === key) coming.mood = moodOf(s);
    else if (!piece || piece.key !== key) {
      coming = null;                                                      // es gilt nur der letzte Wechsel
      const p = s ? { key, seed: sceneSeed(s), style: styleOf(s), mood: moodOf(s), bus: null, filter: null, level: 0, queue: [], phraseAt: 0, phrase: null } : null;
      if (p) { p.score = createScore(p.seed, p.style); p.ahead = p.score.next(); }
      if (p && running) begin(p);
      else { if (running) fadeOut(piece); piece = p; if (lazy) sweep(); }
    } else {
      if (coming) { coming = null; sweep(); }                             // zurück, bevor das andere Stück begonnen hat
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
  /** Plant einen Ton ein. false: Er ist noch nicht gerechnet. */
  function play(p, n, time) {
    const m = p.mood, spb = 60 / p.style.bpm;
    if (n.part === 'lead' && !(n.first || n.k < m.density)) { skipped += 1; return true; }
    if (n.part === 'bass' && !m.bass) { skipped += 1; return true; }
    if (n.part === 'pad' && m.pad < 3 && n.slot === 1) { skipped += 1; return true; }
    if (n.part === 'perc' && n.timbre === 'shaker' && !(n.k < m.density)) { skipped += 1; return true; }
    if (volume <= 0) { skipped += 1; return true; }
    const tone = toneOf(p, n), { timbre } = tone, buf = bufferOf(tone);
    if (!buf) return false;
    const live = notes.filter((o) => o.start <= time && o.end > time);
    if (live.length >= MAX_VOICES) {
      let victim = null;
      for (const o of live) if (!victim || rest(o, time) < rest(victim, time) || (rest(o, time) === rest(victim, time) && o.id < victim.id)) victim = o;
      const from = Math.max(now(), time - 0.035);                         // ausblenden, bevor der neue Ton beginnt
      try {
        victim.g.gain.cancelScheduledValues(from);
        victim.g.gain.setValueAtTime(victim.gain, from);
        victim.g.gain.linearRampToValueAtTime(0, from + 0.03);
        victim.src.stop(from + 0.035);
      } catch { /* egal */ }
      victim.end = from + 0.035;
    }
    const full = buf.duration ?? buf.length / (buf.sampleRate || 48000);
    const life = n.part === 'lead' ? Math.min(full, n.len * spb + 1) : full;
    const color = n.part === 'lead' ? LEAD_GAIN[timbre] : n.part === 'pad' ? PAD_GAIN[timbre] : n.part === 'perc' ? PERC_GAIN[timbre] : 1;
    const gain = n.vel * PART_GAIN[n.part] * (color ?? 1);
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
    notes.push({ id: scheduled, piece: p, start: time, end: time + life + (life < full ? 0.01 : 0), gain, src, g });
    scheduled += 1;
    return true;
  }

  function pump(ahead = 1.5) {
    if (!running) return 0;
    settle();
    if (!piece?.bus) return 0;
    const t = now(), until = t + ahead, p = piece, spb = 60 / p.style.bpm, before = scheduled;
    for (;;) {
      if (p.phraseAt < t) p.phraseAt = t + 0.05;                         // nach einer Pause nicht nachholen
      if (p.phraseAt >= until) break;
      p.phrase = p.ahead;
      p.ahead = p.score.next();
      phrases += 1;
      p.queue.push(...p.phrase.notes.map((n) => ({ n, time: p.phraseAt + n.beat * spb })).sort((a, b) => a.time - b.time));
      p.phraseAt += PHRASE_BEATS * spb;
      order(p, p.phrase, 'next');                                      // schon da, außer nach Lautstärke 0 oder einem Beginn zur Frist
      order(p, p.ahead, 'later');
    }
    const missing = [];
    while (p.queue.length && p.queue[0].time < until) {
      const item = p.queue.shift();
      if (item.time < t - 0.05) { if (item.missed) late += 1; else skipped += 1; continue; }
      if (play(p, item.n, item.time)) continue;
      if (item.time > t) { item.missed = true; missing.push(item); } else late += 1;       // bis zu seiner Zeit kann er noch kommen
    }
    p.queue.unshift(...missing);
    notes = notes.filter((o) => o.end > t - 0.5);
    fading = fading.filter((f) => {
      if (f.until > t) return true;
      try { f.bus.disconnect(); f.filter?.disconnect(); } catch { /* egal */ }
      return false;
    });
    return scheduled - before;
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
    master.gain.value = volume * ducked * close;
    curtain = ctx.createGain();
    curtain.gain.value = hushed ? 0 : 1;
    fadeAt = -Infinity;
    master.connect(curtain);
    curtain.connect(ctx.destination);
    if (ctx.state === 'suspended' && !isOffline(ctx) && typeof ctx.resume === 'function') {
      try { const r = ctx.resume(); r?.catch?.(() => {}); } catch { /* egal */ }
    }
    running = true;
    const auto = timers ?? !isOffline(ctx);
    lazy = !!tones && auto && !isOffline(ctx);
    if (piece) { const p = piece; piece = null; begin(p); }
    if (auto && typeof setInterval === 'function') timer = setInterval(() => pump(), 250);
    pump();
    return true;
  }

  function setVolume(v) {
    const silent = volume <= 0;
    volume = clamp01(v);
    if (silent && volume > 0) for (const p of [piece, coming]) if (p) { order(p, p.phrase, 'next'); order(p, p.ahead, p === coming ? 'next' : 'later'); }
    if (master) { const t = now(); master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(volume * ducked * close, t, 0.05); }
  }
  function setNear(k) {
    const next = clamp01(k);
    if (next === close) return;
    close = next;
    if (master) { const t = now(); master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(volume * ducked * close, t, 0.4); }
  }
  /** Leiser unter Sprache (Szenen, technik.md 17.7): 1 volle Lautstärke, 0.35 deutlich leiser. Gleitet weich, die Einstellung bleibt. */
  function duck(k) {
    const next = clamp01(k);
    if (next === ducked) return;
    const down = next < ducked;
    ducked = next;
    if (master) { const t = now(); master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(volume * ducked * close, t, down ? 0.12 : 0.45); }
  }
  /** Pause (setRunning in play.js): eigener Pegel hinter master, damit das Ende eines Satzes (duck) die Stille nicht aufhebt. */
  function hush(on) {
    if (!!on === hushed) return;
    const t = now(), k = Math.min(1, Math.max(0, (t - fadeAt) / HUSH)), level = hushed ? 1 - k : k;      // Stand der laufenden Blende
    hushed = !!on;
    fadeAt = t - HUSH * (hushed ? 1 - level : level);
    if (!curtain) return;
    curtain.gain.cancelScheduledValues(t);
    curtain.gain.setValueAtTime(level, t);
    curtain.gain.linearRampToValueAtTime(hushed ? 0 : 1, fadeAt + HUSH);
  }

  function stats() {
    const t = now(), p = coming ?? piece;
    return {
      running,
      scene: scene ? { ...scene } : null,
      voices: running ? notes.filter((n) => n.start <= t && n.end > t).length : 0,
      piece: p ? { seed: p.seed, place: scene.place, season: scene.season, root: p.style.root, bpm: p.style.bpm, lead: p.style.lead, pad: p.style.pad ?? 'pad' } : null,
      mood: p ? { ...p.mood } : null,
      phrases, scheduled, skipped, changes, fading: fading.filter((f) => f.until > t).length, volume, ducked, close, hushed, max: MAX_VOICES,
      late, waiting: !!coming, bytes, buffers: buffers.size,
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
    try { piece?.bus?.disconnect(); piece?.filter?.disconnect(); master?.disconnect(); curtain?.disconnect(); } catch { /* egal */ }
    if (own && ctx && typeof ctx.close === 'function') { try { ctx.close()?.catch?.(() => {}); } catch { /* egal */ } }
    for (const { ticket } of asked.values()) tones.cancel(ticket);
    asked.clear();
    piece = null;
    coming = null;
    running = false;
    ctx = null;
    buffers.clear();
    bytes = 0;
  }

  return { resume, setScene, setVolume, setNear, duck, hush, pump, stats, dispose };
}
