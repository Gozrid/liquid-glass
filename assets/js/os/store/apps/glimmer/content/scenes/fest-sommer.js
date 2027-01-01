// fest-sommer.js — Glimmertal: Lange Sommertafel (S27), erster gemeinsamer Moment auf dem Fest im Sommer nach dem Finale (G21). Format: technik.md 17.2.
//
// Mittag. Die Tafel reicht vom Brunnen bis ans andere Ende vom Platz, die Kamera fährt an ihr entlang. Alle wollen hören, wie es über den Wolken war.
// Tafel, Bänke und Wimpel gibt es nur im Bild. Wer sitzt, steht mit free auf der Bank (0,36 über dem Boden).

const at = (x, y, z) => ['market', [x, y, z]];
const sitzt = (x, seite) => ({ at: at(x, 0.36, seite * 0.98), face: seite > 0 ? 0 : 180, gesture: 'sit', free: true });
const leine = (x1, z1, x2, z2, y, more) => ({ kind: 'girlande', at: at((x1 + x2) / 2, y, (z1 + z2) / 2), yaw: (Math.atan2(z1 - z2, x2 - x1) * 180) / Math.PI, radius: Math.hypot(x2 - x1, z2 - z1) / 2, ...more });
const TISCH = ['pim', 'ich', 'du', 'hedda', 'jorin', 'ole', 'mira', 'anselm', 'selma', 'rosweth', 'lotte', 'brannik', 'fabius'];

export default {
  id: 'fest.sommer', name: 'Lange Sommertafel', place: 'lindhain', after: { festival: 'summer' }, start: 'blende', end: 'blende', alone: true,
  cast: {
    ich: sitzt(-4.48, 1), du: sitzt(-3.52, 1),
    fabius: sitzt(-8.6, 1), selma: sitzt(-7.2, 1), jorin: sitzt(-5.8, 1), ole: sitzt(-2.2, 1), rosweth: sitzt(-0.7, 1),
    brannik: sitzt(-8.2, -1), mira: sitzt(-6.8, -1), hedda: sitzt(-5.4, -1), pim: sitzt(-3.9, -1), anselm: sitzt(-2.6, -1), lotte: sitzt(0.4, -1),
    gerda: { at: at(-0.9, 0, -6.4), face: 180, gesture: 'carry', hidden: true },
  },
  season: 'summer', sky: { hour: 12.5 }, weather: 'sun', music: 'fest',
  props: {
    tafel: { kind: 'festtafel', at: at(-4, 0, 0), radius: 5.2 },
    w1: leine(-3.2, -3.2, 5.2, -3.2, 3.6, {}), w2: leine(-8, 4.2, 8.2, 4.2, 4.2, {}), w3: leine(-9, -2.6, -4, -2.6, 3.5, {}), w4: leine(6, -2.8, 12, -2.4, 3.5, {}),
  },
  beats: [
    // Dicht über der Tafel von einem Ende zur Mitte
    { camera: { shot: 'fahrt', from: at(-10.6, 2.5, 0.1), to: at(-5.4, 2, 0.05), look: at(-5, 0.9, 0), lookTo: at(1, 0.9, 0), time: 7 }, title: { text: 'Sommertafel', sub: 'Bis zum anderen Ende vom Platz', start: 0.8, time: 4.4 }, sound: { name: 'village.festival', start: 0.3, gain: 0.7 } },
    // Aus der Sicht der beiden über den Tisch
    { say: 'pim', text: 'Und dann? Wie weich sind Wolken wirklich? Habt ihr eine angefasst?', camera: { shot: 'fest', at: at(-4, 1.42, 0.75), look: at(-3.91, 0.98, -0.98) } },
    { camera: { shot: 'fest', at: at(-1, 2.6, 3.6), look: at(-1.3, 1.1, -2.2) }, show: { gerda: true }, move: { gerda: { to: at(-0.9, 0, -1.9), speed: 2.2 } }, props: { brote: { kind: 'korb', mode: 'brot', at: ['gerda', [0, 0.72, 0.5]] } } },
    { say: 'gerda', text: 'Lass sie erst essen, Pim. Die Wolken laufen nicht weg, die Suppe wird kalt.', camera: { shot: 'fest', at: at(-0.05, 1.8, 0.2), look: at(-0.95, 1.3, -1.9) }, face: { gerda: 180 } },
    // Alle heben die Becher
    { camera: { shot: 'fahrt', from: at(-1.4, 2.4, 3.8), to: at(1.8, 5.8, 5.6), look: at(-3.6, 0.9, 0), time: 6 }, hold: Object.fromEntries(TISCH.map((id) => [id, 'block.barrel'])), gesture: Object.fromEntries(TISCH.map((id, i) => [id, { kind: 'prost', start: 0.2 + i * 0.09 }])), sound: { name: 'gesture', start: 0.5 } },
  ],
};
