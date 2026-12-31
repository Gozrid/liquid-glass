// fest-herbst.js — Glimmertal: Großes Erntefest (S28), erster gemeinsamer Moment auf dem Fest im Herbst nach dem Finale (G21). Format: technik.md 17.2.
//
// Goldener Abend. Volle Körbe stehen um den Platz, unter der Erntekrone dreht sich der Reigen um die beiden.
// Körbe, Strohballen und Erntekrone gibt es nur im Bild.

const M = [-1.4, 1.5], R = 2.6;                                           // Mitte und Halbmesser des Tanzes, zwischen Marktstand und Brunnen
const at = (x, y, z) => ['market', [x, y, z]];
const kreis = (grad, r = R) => at(M[0] + r * Math.sin((grad * Math.PI) / 180), 0, M[1] + r * Math.cos((grad * Math.PI) / 180));
/** Ein Bogen auf dem Kreis, gegen den Uhrzeigersinn von oben. */
const reigen = (von, um, time) => ({ to: kreis(von + um), via: Array.from({ length: Math.round(um / 20) - 1 }, (_, i) => kreis(von + (i + 1) * 20)), free: true, time, ease: 'gleich' });
const TANZ = { mira: 0, brannik: 45, lotte: 90, jorin: 135, rosweth: 180, anselm: 225, selma: 270, ole: 315 };
const alle = (f) => Object.fromEntries(Object.entries(TANZ).map(([id, w]) => [id, f(w)]));
const laub = { kind: 'blaetter', at: at(0, 0, 2), radius: 7, count: 60 };

export default {
  id: 'fest.herbst', name: 'Großes Erntefest', place: 'lindhain', after: { festival: 'autumn' }, start: 'blende', end: 'blende', alone: true,
  cast: {
    ich: { at: at(M[0] - 0.65, 0, M[1] + 1.2), face: 200 }, du: { at: at(M[0] + 0.65, 0, M[1] + 1.2), face: 160 },
    ...alle((w) => ({ at: kreis(w), gesture: 'reigen' })),
    gerda: { at: at(-4.6, 0, 3.3), face: at(M[0], 0, M[1]) }, fabius: { at: at(4.9, 0, 3.8), face: at(M[0], 0, M[1]) }, hedda: { at: at(-1.1, 0, 4.8), face: at(1, 0, 8) }, pim: { at: at(3.4, 0, 4.4), face: at(M[0], 0, M[1]) },
  },
  season: 'autumn', sky: { hour: 19 }, weather: 'sun', music: 'fest',
  blocks: { stroh: { at: 'market', cells: [[-3, 0, 5], [-2, 0, 5], [-3, 1, 5], [5, 0, 5], [6, 0, 5], [5, 0, -2]], show: 'block.hay' } },
  props: {
    krone: { kind: 'festbaum', mode: 'ernte', at: at(M[0], 0, M[1]) },
    k1: { kind: 'korb', mode: 'kuerbis', at: at(-0.8, 0, 6.1), size: 1.25 }, k2: { kind: 'korb', mode: 'aepfel', at: at(0.2, 0, 6.4), size: 1.2, yaw: 20 }, k3: { kind: 'korb', mode: 'korn', at: at(1.2, 0, 6), size: 1.3 }, k4: { kind: 'korb', mode: 'kohl', at: at(2.1, 0, 6.4), size: 1.2 },
    k5: { kind: 'korb', mode: 'brot', at: at(-2, 1, 5), size: 1.1 }, k6: { kind: 'korb', mode: 'aepfel', at: at(5, 1, 5), size: 1.1 }, k7: { kind: 'korb', mode: 'kuerbis', at: at(6, 1, 5) }, k8: { kind: 'korb', mode: 'korn', at: at(5, 1, -2) },
  },
  beats: [
    // Dicht an den Körben los, darüber hinweg auf den Tanz
    { camera: { shot: 'fahrt', from: at(0.6, 0.85, 8.6), to: at(-0.4, 3.6, 8.4), look: at(0.4, 0.5, 5), lookTo: at(-1.1, 1.4, 1.5), time: 6 }, move: alle((w) => reigen(w, 120, 6)), gesture: alle(() => 'reigen'), title: { text: 'Erntefest', sub: 'Mehr Körbe als Hände', start: 1.6, time: 4 }, particles: laub },
    { say: 'hedda', text: 'So voll waren die Körbe seit Jahren nicht. Stehen lassen, tanzen! Getragen wird morgen.', camera: { shot: 'fest', at: at(0.1, 1.75, 6.9), look: at(-1.05, 1.3, 4.8) }, face: { hedda: at(0.6, 0, 7.4) }, particles: laub },
    // Die beiden tanzen in der Mitte, der Reigen zieht vorbei
    { camera: { shot: 'fahrt', from: at(-2.8, 2.9, 5.9), to: at(1, 3.1, 6), look: ['ich', 'du'], time: 6 }, move: alle((w) => reigen(w + 120, 120, 6)), gesture: { ...alle(() => 'reigen'), ich: 'dance', du: 'dance' }, particles: laub, sound: { name: 'village.festival', start: 0.2, gain: 0.6 } },
    { camera: { shot: 'fahrt', from: at(0.6, 4, 7.6), to: at(2.2, 8, 10.6), look: at(-0.4, 1, 1.7), time: 5 }, face: alle(() => at(M[0], 0, M[1])), gesture: { ...alle(() => 'dance'), pim: 'dance', gerda: { kind: 'wave', start: 0.6 }, hedda: { kind: 'laugh', start: 1 } }, particles: laub },
  ],
};
