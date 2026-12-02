// sounds.js — Glimmertal: Ereignisklänge des Hofs, ganz aus Code. Eigentümer: T. Vertrag: technik.md 11.6 (dazu 11.11 „Anzeige und Klang“).
//
// Jeder Klang entsteht als kurzer Mono-Puffer aus dem Rechenkern core/forge.js (Oszillatoren, Rauschen, Filter, Hüllkurven, fester
// Startwert je Name). Es gibt keine Klangdateien. Die Wiedergabe hängt je Stimme Quelle → Pegel → Seite an einen gemeinsamen Ausgang
// (Lautstärke, weicher Begrenzer: unter 0,6 unverändert, Spitzen bis 0,98). Ohne Audiokontext (Node, vor resume(), Lautstärke 0) zählt alles weiter, es entsteht nur kein Ton.
//
// Exporte
//   SOUNDS = [name…]                  feste Reihenfolge, wächst nur am Ende (Mindestumfang aus 11.6)
//   LOOPS = ['rain', 'water']         Dauerklänge: play(name, { gain }) stellt die Stärke, gain 0 beendet sie
//   MAX_VOICES = 16 · NEAR = 2 · FAR = 24     Stimmen gleichzeitig · bis NEAR Blöcke volle Stärke · ab FAR still
//   KIND_SOUND = { [Aktionsart]: name oder null }     jede Aktionsart aus technik.md 8 bis 11
//   SYSTEM_SOUND = { [cause]: name oder null }        Revisionen ohne Figur: 'sys.day', 'sys.farm', 'sys.trade', 'sim.flush', 'content.2'
//   soundOf(cause, kind?, detail?) → name oder null
//     cause   delta.cause. String: Systemrevision ('sys.day' → 'morning', 'sys.trade' → 'coins') oder eine Aktionsart ('farm.till').
//             Objekt { actorId, actionId } (Aktion): Die Art steht nicht darin, deshalb nennt kind die Aktionsart.
//     detail  wahlfrei bei animal.place, animal.pet, animal.collect: die Tierart ('animal.cow', 'item.animal.cow', 'cow' oder der
//             Datensatz records.animal[id] mit kind). Dann antwortet das Tier selbst. Ohne detail: place 'animal.feed',
//             pet 'gesture', collect 'farm.harvest'.
//   kindOfDelta(delta) → Aktionsart oder null       rein: Art einer fremden Aktion aus den Sammlungen und Blöcken des Deltas
//             (das Gastgerät kennt die Art nicht). null bei Ablehnung (nur lastActions) oder wenn nichts eindeutig ist (nur inventory).
//   soundOfDelta(delta, kind?) → name oder null      soundOf mit Art, sonst über kindOfDelta. Tierstimme aus records.animal.
//   spatial(pos, listener, yaw) → { gain 0…1, pan −1…1, dist }      rein: Stärke und Seite aus Entfernung und Blickrichtung (8.1)
//   renderSound(name, sampleRate = 48000) → Float32Array             rein und bestimmt: derselbe Name ergibt dieselben Werte
//   createSounds({ context? }) → sounds
//     context   wahlfrei: ein AudioContext (auch OfflineAudioContext oder ein Ersatz) oder eine Funktion, die ihn liefert. Er wird
//               erst in resume() benutzt. Ohne Angabe legt resume() einen eigenen AudioContext an (nach einer Nutzereingabe aufrufen).
//               Klang und Musik können sich so einen Kontext teilen: createSounds({ context: () => ac ??= new AudioContext() }).
//   sounds.resume() → boolean          baut den Ausgang, startet laufende Dauerklänge. false ohne Web Audio (Node) oder nach dispose()
//   sounds.play(name, { pos?, gain? }) → boolean      false bei unbekanntem Namen oder nach dispose(). Zählt jeden bekannten Namen,
//               bei Dauerklängen nur gain > 0. Spielt nur mit Kontext, Lautstärke > 0 und Hörweite (≤ FAR).
//   sounds.setListener(pos, yaw)       Hörposition (z. B. Auge der eigenen Figur) und Blickwinkel. Ohne Hörposition gilt jeder Ort als nah.
//   sounds.setVolume(0…1)              Gesamtlautstärke, 0 stumm (es entstehen keine neuen Stimmen)
//   sounds.stats() → { running, played: { [name]: n }, voices, total, silent, evicted, loops: { rain, water }, volume, max }
//               voices   Stimmen, die jetzt klingen (Dauerklänge eingeschlossen) · total  Summe von played
//               silent   gezählte Klänge ohne Stimme (kein Kontext, Lautstärke 0, zu weit) · evicted  verdrängte Stimmen
//   sounds.dispose()                   beendet alle Stimmen, schließt einen selbst angelegten Kontext. Danach spielt nichts mehr.
//
// Stimmenbegrenzung: Beim 17. Klang weicht die älteste leise Stimme: die mit dem kleinsten geschätzten Restpegel (Pegel mal noch
// verbleibender Anteil der Dauer), bei Gleichstand die älteste. Sie blendet in 30 ms aus. Dauerklänge weichen nie.
// Zeit kommt nur aus context.currentTime. Keine Zufallszahlen: Rauschen und Körner aus festen Startwerten je Name.

import { forge } from '../../../../../core/forge.js';

export const SOUNDS = Object.freeze([
  'block.set', 'block.remove', 'farm.till', 'farm.sow', 'farm.water', 'farm.harvest', 'can.fill',
  'animal.chicken', 'animal.goat', 'animal.cow', 'animal.sheep', 'animal.feed', 'hive.collect',
  'craft.make', 'food.eat', 'ship.put', 'coins', 'rest', 'morning', 'thread.hold', 'thread.release',
  'gesture', 'reject', 'ui.tap', 'step', 'rain', 'water',
]);
export const LOOPS = Object.freeze(['rain', 'water']);
export const MAX_VOICES = 16;
export const NEAR = 2;
export const FAR = 24;

const ANIMALS = ['chicken', 'goat', 'cow', 'sheep'];

/** Aktionsart → Klang. Jede Art aus technik.md 8 bis 11. null: bewusst still. */
export const KIND_SOUND = Object.freeze({
  'block.set': 'block.set', 'block.remove': 'block.remove',                                   // 8.4
  'inventory.bar': 'ui.tap', 'look.set': 'ui.tap',                                            // 9.1
  'gesture.show': 'gesture', 'gesture.stop': null,
  'ghost.set': 'ui.tap', 'ghost.remove': 'ui.tap', 'ghost.accept': 'block.set', 'ghost.clear': 'ui.tap',
  'thread.hold': 'thread.hold', 'thread.release': 'thread.release',                           // 10.3
  'seed.take': 'farm.harvest', 'farm.till': 'farm.till', 'farm.sow': 'farm.sow',
  'rest.start': 'rest', 'rest.stop': 'ui.tap',                                                // 11.2
  'farm.water': 'farm.water', 'can.fill': 'can.fill', 'farm.harvest': 'farm.harvest', 'farm.clear': 'block.remove',   // 11.3
  'animal.place': 'animal.feed', 'animal.feed': 'animal.feed', 'animal.pet': 'gesture', 'animal.collect': 'farm.harvest',
  'hive.collect': 'hive.collect',
  'craft.make': 'craft.make', 'craft.start': 'craft.make', 'craft.collect': 'craft.make', 'food.eat': 'food.eat',   // 11.5
  'ship.put': 'ship.put', 'ship.take': 'ship.put', 'order.place': 'coins', 'order.collect': 'ship.put',
});
/** Revisionen ohne Figur (cause als String). */
export const SYSTEM_SOUND = Object.freeze({
  'sys.day': 'morning', 'sys.trade': 'coins', 'sys.farm': null, 'sim.flush': null, 'content.2': null,
});
const ANIMAL_KINDS = new Set(['animal.place', 'animal.pet', 'animal.collect']);

/** Tierart aus 'animal.cow', 'item.animal.cow', 'cow' oder { kind } → Klangname oder null. */
function animalVoice(detail) {
  const s = typeof detail === 'string' ? detail : typeof detail?.kind === 'string' ? detail.kind : null;
  if (!s) return null;
  const art = s.split('.').pop();
  return ANIMALS.includes(art) ? `animal.${art}` : null;
}

export function soundOf(cause, kind, detail) {
  if (typeof cause === 'string') {
    if (Object.hasOwn(SYSTEM_SOUND, cause)) return SYSTEM_SOUND[cause];
    if (Object.hasOwn(KIND_SOUND, cause)) return (ANIMAL_KINDS.has(cause) && animalVoice(kind ?? detail)) || KIND_SOUND[cause];
    return null;
  }
  if (!cause || typeof cause !== 'object') return null;
  const k = typeof kind === 'string' ? kind : typeof cause.kind === 'string' ? cause.kind : null;
  if (!k || !Object.hasOwn(KIND_SOUND, k)) return null;
  return (ANIMAL_KINDS.has(k) && animalVoice(detail)) || KIND_SOUND[k];
}

/**
 * Aktionsart aus dem Inhalt einer Revision (für Aktionen der anderen Figur: das Gastgerät kennt deren Art nicht, cause trägt sie nicht).
 * Liest nur die Sammlungen und Blöcke des Deltas, keine Welt. null: nicht eindeutig oder abgelehnt (nur lastActions).
 * Tieraktionen ergeben 'animal.pet'; das Tier steht dann in detail (records.animal[id].kind) für soundOf.
 */
export function kindOfDelta(delta) {
  if (!delta || typeof delta !== 'object') return null;
  if (typeof delta.cause === 'string') return Object.hasOwn(KIND_SOUND, delta.cause) ? delta.cause : null;
  const recs = Array.isArray(delta.records) ? delta.records : [], blocks = Array.isArray(delta.blocks) ? delta.blocks : [];
  const by = (c) => recs.find((r) => r?.collection === c);
  const has = (c) => !!by(c), val = (c) => by(c)?.value ?? null;
  if (has('rest')) return val('rest') ? 'rest.start' : 'rest.stop';
  if (has('thread')) return val('thread') ? 'thread.hold' : 'thread.release';
  if (has('gesture')) return val('gesture') ? 'gesture.show' : 'gesture.stop';
  if (has('ghost')) return blocks.length ? 'ghost.accept' : val('ghost') ? 'ghost.set' : 'ghost.remove';
  if (has('look')) return 'look.set';
  if (has('meal')) return 'food.eat';
  if (has('station')) return val('station') ? 'craft.start' : 'craft.collect';
  if (has('delivery')) return 'order.collect';
  if (has('order')) return 'order.place';
  if (has('shipping')) return 'ship.put';
  if (has('hive')) return 'hive.collect';
  if (has('animal')) return 'animal.pet';
  if (has('trough')) return 'animal.feed';
  if (has('can')) return has('field') ? 'farm.water' : 'can.fill';
  if (has('field')) {
    const f = val('field');
    if (!f) return 'farm.clear';
    if (blocks.some((b) => b?.blockId === 'block.soil_sown') && f.crop && !f.crop.days) return 'farm.sow';
    if (blocks.some((b) => b?.blockId === 'block.soil') && !f.crop && !has('inventory')) return 'farm.till';
    return 'farm.harvest';
  }
  if (blocks.length) return blocks.some((b) => b?.blockId === 'block.air') ? 'block.remove' : 'block.set';
  return null;
}
/** Klang einer bestätigten Revision: mit bekannter Art wie soundOf, sonst aus dem Inhalt (kindOfDelta). */
export function soundOfDelta(delta, kind) {
  if (!delta || typeof delta !== 'object') return null;
  if (typeof delta.cause === 'string' && !Object.hasOwn(KIND_SOUND, delta.cause)) return soundOf(delta.cause);
  const k = typeof kind === 'string' ? kind : kindOfDelta(delta);
  const animal = (delta.records || []).find((r) => r?.collection === 'animal')?.value;
  return k ? soundOf({ kind: k }, k, animal) : null;
}

export function spatial(pos, listener, yaw = 0) {
  if (!Array.isArray(pos) || !Array.isArray(listener)) return { gain: 1, pan: 0, dist: 0 };
  const dx = pos[0] - listener[0], dy = pos[1] - listener[1], dz = pos[2] - listener[2];
  const dist = Math.hypot(dx, dy, dz);
  if (!Number.isFinite(dist)) return { gain: 0, pan: 0, dist: Infinity };
  const x = Math.min(1, Math.max(0, (dist - NEAR) / (FAR - NEAR)));
  const gain = dist >= FAR ? 0 : (1 - x) ** 2;
  const y = Number.isFinite(yaw) ? yaw : 0;
  const side = (dx * Math.cos(y) - dz * Math.sin(y)) / Math.max(1, Math.hypot(dx, dz));     // rechts = [cos yaw, 0, −sin yaw]
  return { gain, pan: Math.max(-1, Math.min(1, side)) * 0.85, dist };
}

// ---------- Klangrezepte ----------
// Jedes Rezept (K, rnd) → Float32Array, Zeiten in Sekunden. Alles weich: Tiefpass, sanfte Einsätze, kurze Dauer.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const seedOf = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };

/** Abklingender Ton mit weichem Einsatz, in a gemischt. */
function note(K, a, { f, f2 = 0, at = 0, dur = 0.3, gain = 0.5, attack = 0.006, tau = 0.1, type = 'sine', vib = 0, vibF = 6, over = 0 }) {
  const b = K.buf(dur);
  K.osc(b, { type, f, f2, glide: dur, dur, gain: 1, vib, vibF });
  if (over) K.osc(b, { f: f * 2, f2: f2 ? f2 * 2 : 0, glide: dur, dur, gain: over });
  K.decay(b, { attack, tau });
  K.fade(b, { outT: Math.min(0.03, dur * 0.3) });
  return K.mix(a, b, { at, gain });
}
/** Gefilterter Rauschstoß mit Hüllkurve. */
function hush(K, a, rnd, { at = 0, dur = 0.1, color = 'pink', lp = 0, lp2 = 0, hp = 0, bp = 0, q = 0.8, attack = 0.004, tau = 0.04, gain = 0.5 }) {
  const b = K.noise(K.buf(dur), rnd, color);
  if (hp) K.hp(b, { f: hp });
  if (bp) K.bp(b, { f: bp, q });
  if (lp) K.lp(b, { f: lp, f2: lp2 });
  K.decay(b, { attack, tau });
  K.fade(b, { outT: Math.min(0.02, dur * 0.3) });
  return K.mix(a, K.norm(b, 1), { at, gain });
}
/** Ton mit fester Hüllkurve aus Punkten (linear), für Tierlaute. */
function shaped(K, a, { f, f2 = 0, dur, type = 'sawtooth', vib = 0, vibF = 6, pts, lp, lp2 = 0, formant = 0, fq = 1.2, at = 0, gain = 0.6 }) {
  const b = K.buf(dur);
  K.osc(b, { type, f, f2, glide: dur, dur, gain: 1, vib, vibF });
  const sr = K.SR;
  for (let i = 0, j = 0; i < b.length; i++) {
    const t = i / sr;
    while (j < pts.length - 2 && t >= pts[j + 1][0]) j++;
    const [t0, v0] = pts[j], [t1, v1] = pts[j + 1];
    b[i] *= t <= t0 ? v0 : t >= t1 ? v1 : v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  }
  const body = K.lp(Float32Array.from(b), { f: lp, f2: lp2 });
  if (formant) K.mix(body, K.bp(b, { f: formant, q: fq }), { gain: 0.6 });
  return K.mix(a, K.norm(body, 1), { at, gain });
}
/** Abklingende Teiltöne (Holz, Glas, Münze). modes = [[Hz, tau ms, Pegel]…] */
function knock(K, a, rnd, at, modes, { click = 0.15, clickLp = 2500 } = {}) {
  K.modal(a, { at, modes });
  if (click) hush(K, a, rnd, { at, dur: 0.02, color: 'white', lp: clickLp, tau: 0.004, attack: 0.001, gain: click });
  return a;
}
/** Nahtlose Schleife: hängt die letzten X Sekunden mit gleicher Leistung über den Anfang. */
function loopify(K, a, X) {
  const n = Math.round(X * K.SR), L = a.length - n, out = a.slice(0, L);
  for (let i = 0; i < n; i++) {
    const w = (i / n) * (Math.PI / 2);
    out[i] = a[i] * Math.sin(w) + a[L + i] * Math.cos(w);
  }
  return out;
}

const RECIPES = {
  'block.set': (K, rnd) => {          // Holzklotz setzt auf: dumpfes „tock“
    const a = K.buf(0.22);
    knock(K, a, rnd, 0, [[190, 55, 0.6], [430, 32, 0.32], [980, 12, 0.08]], { click: 0.12 });
    return K.lp(a, { f: 2600 });
  },
  'block.remove': (K, rnd) => {       // bröselndes Lösen mit kleinem Plumps
    const a = K.buf(0.34);
    hush(K, a, rnd, { dur: 0.3, color: 'pink', lp: 1500, lp2: 500, attack: 0.006, tau: 0.08, gain: 0.55 });
    K.grains(a, rnd, { n: 9, t0: 0.02, t1: 0.22, f0: 500, f1: 1600, d0: 0.006, d1: 0.016, q: 2, gain: 0.35 });
    note(K, a, { f: 120, f2: 70, dur: 0.14, tau: 0.04, attack: 0.003, gain: 0.45 });
    return K.lp(a, { f: 2400 });
  },
  'farm.till': (K, rnd) => {          // Hacke in die Erde: Plumps und Kratzen
    const a = K.buf(0.3);
    note(K, a, { f: 96, f2: 58, dur: 0.16, tau: 0.05, attack: 0.002, gain: 0.55 });
    hush(K, a, rnd, { at: 0.005, dur: 0.22, color: 'brown', bp: 520, q: 0.9, attack: 0.012, tau: 0.06, gain: 0.5 });
    K.grains(a, rnd, { n: 6, t0: 0.03, t1: 0.2, f0: 300, f1: 900, d0: 0.006, d1: 0.014, q: 2, gain: 0.25 });
    return K.lp(a, { f: 2000 });
  },
  'farm.sow': (K, rnd) => {           // Samen rieseln: feine, leise Körner
    const a = K.buf(0.42);
    K.grains(a, rnd, { n: 16, t0: 0, t1: 0.32, f0: 1900, f1: 3800, d0: 0.003, d1: 0.007, q: 4, gain: 0.5, dens: 1.3 });
    hush(K, a, rnd, { dur: 0.35, color: 'pink', bp: 2600, q: 0.7, attack: 0.03, tau: 0.12, gain: 0.08 });
    return K.lp(a, { f: 4200 });
  },
  'farm.water': (K, rnd) => {         // Gießkanne: Rauschen mit Blubbern
    const a = K.buf(0.62);
    const b = K.noise(K.buf(0.6), rnd, 'pink');
    K.bp(b, { f: 1250, q: 0.8 });
    K.env(b, [[0, 0.02], [0.07, 1], [0.42, 0.55], [0.6, 0.01]]);
    K.mix(a, K.norm(b, 1), { gain: 0.45 });
    for (let i = 0; i < 6; i++) note(K, a, { f: 480 + rnd() * 260, f2: 820 + rnd() * 300, at: 0.05 + rnd() * 0.45, dur: 0.05, tau: 0.016, attack: 0.002, gain: 0.18 });
    return K.lp(a, { f: 3400 });
  },
  'farm.harvest': (K, rnd) => {       // Pflücken: weiches „plopp“ und Blattrascheln
    const a = K.buf(0.3);
    note(K, a, { f: 540, f2: 230, dur: 0.09, tau: 0.03, attack: 0.002, gain: 0.55 });
    K.grains(a, rnd, { n: 8, t0: 0.02, t1: 0.18, f0: 1400, f1: 3200, d0: 0.004, d1: 0.01, q: 2.5, gain: 0.25 });
    return K.lp(a, { f: 3800 });
  },
  'can.fill': (K, rnd) => {           // Kanne füllt sich: vier Glucker, jeder höher
    const a = K.buf(0.56);
    [250, 320, 400, 500].forEach((f, i) => note(K, a, { f, f2: f * 1.6, at: i * 0.1 + rnd() * 0.02, dur: 0.07, tau: 0.03, attack: 0.004, gain: 0.4 }));
    hush(K, a, rnd, { dur: 0.5, color: 'brown', lp: 700, attack: 0.05, tau: 0.2, gain: 0.15 });
    return K.lp(a, { f: 2400 });
  },
  'animal.chicken': (K) => {          // „gock-gock-gock“ in drei kurzen Rufen
    const a = K.buf(0.4);
    [[0, 640], [0.12, 600], [0.21, 700]].forEach(([at, f]) =>
      shaped(K, a, { at, f, f2: f * 0.85, dur: 0.075, type: 'square', pts: [[0, 0], [0.006, 1], [0.05, 0.6], [0.075, 0]], lp: 1500, formant: 1100, fq: 2, gain: 0.5 }));
    return a;
  },
  'animal.goat': (K) => {             // „mäh“ mit Meckern
    const a = K.buf(0.55);
    shaped(K, a, { f: 390, f2: 340, dur: 0.5, vib: 0.045, vibF: 11, pts: [[0, 0], [0.04, 1], [0.32, 0.8], [0.5, 0]], lp: 1700, formant: 950, gain: 0.6 });
    return a;
  },
  'animal.cow': (K) => {              // tiefes, rundes „muuh“, das sich öffnet
    const a = K.buf(0.9);
    shaped(K, a, { f: 128, f2: 112, dur: 0.85, vib: 0.012, vibF: 4.5, pts: [[0, 0], [0.14, 0.9], [0.55, 1], [0.85, 0]], lp: 420, lp2: 900, formant: 520, fq: 1.5, gain: 0.65 });
    return a;
  },
  'animal.sheep': (K) => {            // wolliges, zitterndes „bäh“
    const a = K.buf(0.62);
    shaped(K, a, { f: 300, f2: 280, dur: 0.6, vib: 0.06, vibF: 14, pts: [[0, 0], [0.05, 1], [0.4, 0.75], [0.6, 0]], lp: 1300, formant: 720, gain: 0.6 });
    return a;
  },
  'animal.feed': (K, rnd) => {        // Futter rieselt in den Trog
    const a = K.buf(0.4);
    hush(K, a, rnd, { dur: 0.36, color: 'pink', bp: 1700, q: 0.7, attack: 0.03, tau: 0.12, gain: 0.25 });
    K.grains(a, rnd, { n: 18, t0: 0, t1: 0.3, f0: 800, f1: 2400, d0: 0.004, d1: 0.01, q: 2.5, gain: 0.45 });
    return K.lp(a, { f: 3200 });
  },
  'hive.collect': (K, rnd) => {       // sanftes Summen, dann ein heller Honigtropfen
    const a = K.buf(0.62);
    shaped(K, a, { f: 215, f2: 228, dur: 0.38, vib: 0.02, vibF: 28, pts: [[0, 0], [0.06, 1], [0.26, 0.7], [0.38, 0]], lp: 650, gain: 0.35 });
    K.modal(a, { at: 0.2, modes: [[1047, 260, 0.28], [2094, 110, 0.06]] });
    note(K, a, { f: 520, f2: 880, at: 0.2, dur: 0.06, tau: 0.02, gain: 0.12 });
    return K.lp(a, { f: 3600 });
  },
  'craft.make': (K, rnd) => {         // zwei Holzklopfer, dann ein kleines Glöckchen
    const a = K.buf(0.65);
    knock(K, a, rnd, 0, [[310, 45, 0.55], [740, 22, 0.25], [1500, 8, 0.06]], { click: 0.1 });
    knock(K, a, rnd, 0.13, [[330, 45, 0.5], [780, 22, 0.22], [1560, 8, 0.05]], { click: 0.1 });
    K.modal(a, { at: 0.27, modes: [[880, 280, 0.22], [1760, 130, 0.06]] });
    return K.lp(a, { f: 3400 });
  },
  'food.eat': (K, rnd) => {           // drei kleine Bissen
    const a = K.buf(0.46);
    [0, 0.15, 0.29].forEach((at, i) => {
      hush(K, a, rnd, { at, dur: 0.07, color: 'pink', lp: 1700 - i * 200, attack: 0.004, tau: 0.02, gain: 0.45 });
      K.grains(a, rnd, { n: 4, t0: at, t1: at + 0.05, f0: 900, f1: 2200, d0: 0.003, d1: 0.007, q: 2, gain: 0.2 });
    });
    return K.lp(a, { f: 2600 });
  },
  'ship.put': (K, rnd) => {           // in die Holzkiste gelegt, Deckel klappt
    const a = K.buf(0.36);
    hush(K, a, rnd, { dur: 0.05, color: 'pink', lp: 900, attack: 0.003, tau: 0.015, gain: 0.25 });
    knock(K, a, rnd, 0.01, [[140, 85, 0.55], [330, 45, 0.28], [690, 18, 0.08]], { click: 0.08 });
    knock(K, a, rnd, 0.14, [[180, 50, 0.3], [420, 25, 0.12]], { click: 0.06 });
    return K.lp(a, { f: 2200 });
  },
  'coins': (K, rnd) => {              // drei weiche Münzklänge
    const a = K.buf(0.62);
    [[0, 1568], [0.08, 1865], [0.16, 2093]].forEach(([at, f]) => knock(K, a, rnd, at, [[f, 230, 0.3], [f * 1.5, 120, 0.08], [f * 2.02, 60, 0.03]], { click: 0.05, clickLp: 4000 }));
    return K.lp(a, { f: 4600 });
  },
  'rest': (K) => {                    // Gute Nacht: drei Töne abwärts
    const a = K.buf(1.15);
    [[0, 79], [0.26, 76], [0.52, 72]].forEach(([at, m]) => note(K, a, { f: hz(m), at, dur: 0.6, attack: 0.03, tau: 0.3, gain: 0.4, over: 0.12 }));
    return K.lp(a, { f: 2600 });
  },
  'morning': (K) => {                 // Morgen: helle Folge aufwärts
    const a = K.buf(1.25);
    [[0, 72], [0.12, 76], [0.24, 79], [0.36, 84]].forEach(([at, m]) => note(K, a, { f: hz(m), at, dur: 0.85 - at, attack: 0.012, tau: 0.4, gain: 0.35, over: 0.1 }));
    return K.lp(a, { f: 3600 });
  },
  'thread.hold': (K, rnd) => {        // Glimmerfaden: schimmernder Akkord, der langsam aufgeht
    const a = K.buf(0.85);
    [[69, 0], [76, 0.04], [81, 0.08], [85, 0.12]].forEach(([m, at]) => {
      const b = K.buf(0.8 - at);
      K.osc(b, { f: hz(m), f2: hz(m) * 1.03, glide: 0.4, gain: 1, vib: 0.004, vibF: 5 + m / 20 });
      K.env(b, [[0, 0.01], [0.16, 1], [0.45, 0.5], [0.8 - at, 0.01]]);
      K.mix(a, b, { at, gain: 0.18 });
    });
    hush(K, a, rnd, { dur: 0.7, color: 'white', bp: 3800, q: 1.5, attack: 0.15, tau: 0.2, gain: 0.03 });
    return K.lp(a, { f: 4200 });
  },
  'thread.release': (K) => {          // Faden löst sich: Schimmer gleitet abwärts
    const a = K.buf(0.6);
    [[81, 0], [76, 0.05], [69, 0.1]].forEach(([m, at]) => note(K, a, { f: hz(m), f2: hz(m) * 0.84, at, dur: 0.45, attack: 0.02, tau: 0.16, gain: 0.25 }));
    return K.lp(a, { f: 3600 });
  },
  'gesture': (K) => {                 // freundliches „pling-pling“
    const a = K.buf(0.48);
    note(K, a, { f: hz(81), dur: 0.4, attack: 0.005, tau: 0.14, gain: 0.35, over: 0.1 });
    note(K, a, { f: hz(88), at: 0.09, dur: 0.38, attack: 0.005, tau: 0.14, gain: 0.3, over: 0.08 });
    return K.lp(a, { f: 3800 });
  },
  'reject': (K) => {                  // sanftes, tiefes „bup-bup“, nie schrill
    const a = K.buf(0.32);
    note(K, a, { f: 247, f2: 233, dur: 0.1, attack: 0.006, tau: 0.04, gain: 0.5, over: 0.15 });
    note(K, a, { f: 208, f2: 196, at: 0.13, dur: 0.14, attack: 0.006, tau: 0.05, gain: 0.5, over: 0.15 });
    return K.lp(a, { f: 1600 });
  },
  'ui.tap': (K, rnd) => {             // leises Tippen
    const a = K.buf(0.07);
    note(K, a, { f: 1150, f2: 900, dur: 0.05, attack: 0.002, tau: 0.012, gain: 0.5 });
    hush(K, a, rnd, { dur: 0.01, color: 'white', lp: 3000, attack: 0.001, tau: 0.003, gain: 0.1 });
    return a;
  },
  'step': (K, rnd) => {               // Schritt auf Gras
    const a = K.buf(0.11);
    hush(K, a, rnd, { dur: 0.1, color: 'brown', lp: 700, attack: 0.004, tau: 0.025, gain: 0.5 });
    note(K, a, { f: 90, f2: 62, dur: 0.05, attack: 0.002, tau: 0.018, gain: 0.35 });
    return a;
  },
  'rain': (K, rnd) => {               // Regen: weiches Rauschen und Tropfen, nahtlose Schleife
    const L = 4, X = 0.35, a = K.buf(L + X);
    const b = K.noise(K.buf(L + X), rnd, 'pink');
    K.hp(b, { f: 450 }); K.lp(b, { f: 4200 });
    K.mix(a, K.norm(b, 1), { gain: 0.45 });
    const lo = K.noise(K.buf(L + X), rnd, 'brown');
    K.lp(lo, { f: 280 });
    K.mix(a, K.norm(lo, 1), { gain: 0.2 });
    K.grains(a, rnd, { n: 70, t0: 0, t1: L + X - 0.01, f0: 1400, f1: 4200, d0: 0.002, d1: 0.006, q: 3, gain: 0.35 });
    return loopify(K, K.lp(a, { f: 5000 }), X);
  },
  'water': (K, rnd) => {              // Bach: gurgelndes Rauschen mit Blasen, nahtlose Schleife
    const L = 4, X = 0.35, a = K.buf(L + X);
    const b = K.noise(K.buf(L + X), rnd, 'pink');
    K.bp(b, { f: 650, q: 0.6 });
    for (let i = 0; i < b.length; i++) b[i] *= 0.75 + 0.25 * Math.sin((2 * Math.PI * 0.5 * i) / K.SR);
    K.mix(a, K.norm(b, 1), { gain: 0.45 });
    for (let i = 0; i < 46; i++) {
      const at = rnd() * (L + X - 0.06), f = 380 + rnd() * 700;
      note(K, a, { f, f2: f * 1.5, at, dur: 0.05, attack: 0.003, tau: 0.014, gain: 0.1 + rnd() * 0.08 });
    }
    return loopify(K, K.lp(a, { f: 3000 }), X);
  },
};
/** Spitzenpegel je Klang nach dem Normieren: leise Bedienklänge, kräftigere Hofklänge, Dauerklänge darunter. */
const LEVEL = {
  'ui.tap': 0.3, 'step': 0.28, 'reject': 0.42, 'farm.sow': 0.42, 'rain': 0.4, 'water': 0.4, 'coins': 0.45, 'rest': 0.42,
  'animal.chicken': 0.4, 'animal.goat': 0.4, 'animal.cow': 0.45, 'animal.sheep': 0.4,          // gehaltene Laute klingen lauter
};
const PEAK = 0.5;

const kernels = new Map();
export function renderSound(name, sampleRate = 48000) {
  const recipe = RECIPES[name];
  if (!recipe) throw new Error(`unbekannter Klang: ${name}`);
  let K = kernels.get(sampleRate);
  if (!K) { K = forge(sampleRate); kernels.set(sampleRate, K); }
  const a = recipe(K, K.rng(seedOf(name)));
  if (!LOOPS.includes(name)) { K.dc(a); K.fade(a, { inT: 0.0015, outT: Math.min(0.02, a.length / sampleRate / 4) }); }
  return K.norm(a, LEVEL[name] ?? PEAK);
}

// ---------- Wiedergabe ----------
const FADE_OUT = 0.03;
/** Kennlinie des Begrenzers über Eingänge −HEADROOM … +HEADROOM (der Eingang wird vorher durch HEADROOM geteilt). */
const HEADROOM = 4;
const LIMIT_CURVE = (() => {
  const n = 2049, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * HEADROOM, a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= 0.6 ? a : 0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38));
  }
  return c;
})();
const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const isOffline = (ctx) => typeof ctx?.startRendering === 'function';

export function createSounds({ context = null } = {}) {
  const played = Object.fromEntries(SOUNDS.map((n) => [n, 0]));
  const loops = Object.fromEntries(LOOPS.map((n) => [n, { gain: 0, pos: null, voice: null }]));
  const buffers = new Map();
  let ctx = null, own = false, out = null, master = null, running = false, disposed = false;
  let volume = 1, listener = null, yaw = 0, voices = [], silent = 0, evicted = 0, nextId = 1;

  const now = () => ctx?.currentTime ?? 0;
  const bufferOf = (name) => {
    let b = buffers.get(name);
    if (!b) {
      const data = renderSound(name, ctx.sampleRate || 48000);
      b = ctx.createBuffer(1, data.length, ctx.sampleRate || 48000);
      b.getChannelData(0).set(data);
      buffers.set(name, b);
    }
    return b;
  };
  const prune = () => { const t = now(); voices = voices.filter((v) => v.loop ? !v.stopped : v.end > t); };
  /** Restpegel: Pegel mal verbleibender Anteil der Dauer. Dauerklänge zählen voll und weichen nie. */
  const rest = (v, t) => (v.loop ? Infinity : v.gain * Math.max(0, (v.end - t) / Math.max(1e-6, v.end - v.start)));
  function evict() {
    const t = now();
    let victim = null;
    for (const v of voices) {
      if (v.loop) continue;
      if (!victim || rest(v, t) < rest(victim, t) || (rest(v, t) === rest(victim, t) && v.id < victim.id)) victim = v;
    }
    if (!victim) return false;
    try {
      victim.g.gain.cancelScheduledValues(t);
      victim.g.gain.setValueAtTime(victim.gain, t);
      victim.g.gain.linearRampToValueAtTime(0, t + FADE_OUT);
      victim.src.stop(t + FADE_OUT + 0.005);
    } catch { /* schon beendet */ }
    voices = voices.filter((v) => v !== victim);
    evicted += 1;
    return true;
  }
  function chain(name, gain, pan, loop) {
    const src = ctx.createBufferSource();
    src.buffer = bufferOf(name);
    src.loop = loop;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    let p = null;
    if (typeof ctx.createStereoPanner === 'function') { p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(master); }
    else g.connect(master);
    src.onended = () => { try { src.disconnect(); g.disconnect(); p?.disconnect(); } catch { /* egal */ } };
    return { src, g, p };
  }
  function startLoop(name) {
    const L = loops[name];
    const { gain, pan } = spatial(L.pos, listener, yaw);
    const t = now(), target = L.gain * gain;
    const { src, g, p } = chain(name, 0, pan, true);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(target, t + 0.5);
    src.start(t);
    L.voice = { id: nextId++, name, loop: true, start: t, end: Infinity, gain: target, src, g, p, stopped: false };
    voices.push(L.voice);
  }
  function updateLoop(name) {
    const L = loops[name];
    if (!running) return;
    const v = L.voice;
    if (L.gain <= 0) {
      if (v) {
        const t = now();
        v.g.gain.cancelScheduledValues(t);
        v.g.gain.setValueAtTime(v.gain, t);
        v.g.gain.linearRampToValueAtTime(0, t + 0.5);
        try { v.src.stop(t + 0.55); } catch { /* egal */ }
        v.stopped = true;
        L.voice = null;
      }
      return;
    }
    if (!v) { prune(); if (voices.length >= MAX_VOICES) evict(); startLoop(name); return; }
    const { gain, pan } = spatial(L.pos, listener, yaw), t = now();
    v.gain = L.gain * gain;
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setTargetAtTime(v.gain, t, 0.15);
    if (v.p) v.p.pan.setTargetAtTime(pan, t, 0.15);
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
    if (typeof ctx.createWaveShaper === 'function') {                      // Begrenzer: unter 0,6 unverändert, darüber weich bis 0,98
      out = ctx.createGain();
      out.gain.value = 1 / HEADROOM;
      const shaper = ctx.createWaveShaper();
      shaper.curve = LIMIT_CURVE;
      master.connect(out);
      out.connect(shaper);
      shaper.connect(ctx.destination);
      out.shaper = shaper;
    } else master.connect(ctx.destination);
    if (ctx.state === 'suspended' && !isOffline(ctx) && typeof ctx.resume === 'function') {
      try { const p = ctx.resume(); p?.catch?.(() => {}); } catch { /* egal */ }
    }
    running = true;
    for (const name of LOOPS) if (loops[name].gain > 0) updateLoop(name);
    return true;
  }

  function play(name, { pos = null, gain = 1 } = {}) {
    if (disposed || !SOUNDS.includes(name)) return false;
    const g0 = clamp01(gain);
    if (LOOPS.includes(name)) {
      if (g0 > 0) played[name] += 1;
      loops[name].gain = g0;
      loops[name].pos = Array.isArray(pos) ? pos.slice(0, 3) : null;
      updateLoop(name);
      return true;
    }
    played[name] += 1;
    const sp = spatial(pos, listener, yaw), level = g0 * sp.gain;
    if (!running || volume <= 0 || level <= 0.001) { silent += 1; return true; }
    prune();
    if (voices.length >= MAX_VOICES) evict();
    const t = now();
    const { src, g, p } = chain(name, level, sp.pan, false);
    src.start(t);
    const dur = src.buffer.duration ?? src.buffer.length / (src.buffer.sampleRate || 48000);
    voices.push({ id: nextId++, name, loop: false, start: t, end: t + dur, gain: level, src, g, p });
    return true;
  }

  function setListener(pos, yawNew = 0) {
    listener = Array.isArray(pos) && pos.length >= 3 && pos.every(Number.isFinite) ? pos.slice(0, 3) : null;
    yaw = Number.isFinite(yawNew) ? yawNew : 0;
    if (loops.water.voice && loops.water.pos) updateLoop('water');
  }

  function setVolume(v) {
    volume = clamp01(v);
    if (master) { const t = now(); master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(volume, t, 0.03); }
  }

  function stats() {
    prune();
    const total = Object.values(played).reduce((s, n) => s + n, 0);
    return {
      running, played: { ...played }, voices: voices.length, total, silent, evicted,
      loops: Object.fromEntries(LOOPS.map((n) => [n, loops[n].gain])), volume, max: MAX_VOICES,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const v of voices) { try { v.src.stop(); } catch { /* egal */ } try { v.src.disconnect(); v.g.disconnect(); v.p?.disconnect(); } catch { /* egal */ } }
    voices = [];
    for (const n of LOOPS) { loops[n].voice = null; loops[n].gain = 0; }
    try { master?.disconnect(); out?.disconnect(); out?.shaper?.disconnect(); } catch { /* egal */ }
    if (own && ctx && typeof ctx.close === 'function') { try { ctx.close()?.catch?.(() => {}); } catch { /* egal */ } }
    running = false;
    ctx = null;
    buffers.clear();
  }

  return { resume, play, setListener, setVolume, stats, dispose };
}
