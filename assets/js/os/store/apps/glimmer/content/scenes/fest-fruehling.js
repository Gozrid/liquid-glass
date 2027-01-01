// fest-fruehling.js — Glimmertal: Blütenfest im Glimmerlicht (S26), erster gemeinsamer Moment auf dem Fest im Frühling nach dem Finale (G21). Format: technik.md 17.2.
//
// Noch vor der Sonne steht Lindhain um den Festbaum. Die Knospen gehen von selbst auf und leuchten, das Licht läuft bis in die Girlanden.
// Baum, Beete und Girlanden gibt es nur im Bild. Das zweite Beet liegt um den Brunnen (G15). Alte Dörfer ohne ihn haben dort nur Blumen.

const at = (x, y, z) => ['market', [x, y, z]];
const BAUM = at(0, 0, 0.5);
/** Girlande zwischen zwei Stellen gleicher Höhe. */
const leine = (x1, z1, x2, z2, y, more) => ({ kind: 'girlande', at: at((x1 + x2) / 2, y, (z1 + z2) / 2), yaw: (Math.atan2(z1 - z2, x2 - x1) * 180) / Math.PI, radius: Math.hypot(x2 - x1, z2 - z1) / 2, ...more });
const lacht = (start) => ({ kind: 'laugh', start });

export default {
  id: 'fest.fruehling', name: 'Blütenfest im Glimmerlicht', place: 'lindhain', after: { festival: 'spring' }, start: 'blende', end: 'blende', alone: true,
  cast: {
    ich: { at: at(-0.75, 0, 3.4), face: BAUM }, du: { at: at(0.75, 0, 3.4), face: BAUM },
    rosweth: { at: at(-2.4, 0, 2.7), face: BAUM }, anselm: { at: at(-3.3, 0, 1), face: BAUM }, hedda: { at: at(-2.9, 0, -0.6), face: BAUM }, gerda: { at: at(-1.2, 0, -2.5), face: BAUM },
    jorin: { at: at(0.5, 0, -2.8), face: BAUM }, brannik: { at: at(2, 0, -2.1), face: BAUM }, selma: { at: at(3.5, 0, -2.4), face: BAUM }, lotte: { at: at(3.1, 0, 2.3), face: BAUM },
    pim: { at: at(2.3, 0, 2.9), face: BAUM }, ole: { at: at(3.5, 0, 4.1), face: BAUM }, mira: { at: at(-2.2, 0, 4.4), face: BAUM }, fabius: { at: at(4.9, 0, 3.6), face: BAUM },
  },
  season: 'spring', sky: { hour: 5.95 }, weather: 'sun', music: 'fest',
  props: {
    baum: { kind: 'festbaum', at: BAUM, glow: 0 }, beet: { kind: 'blumen', at: BAUM, radius: 1.9, count: 46 }, brunnen: { kind: 'blumen', at: at(3, 0, 0), radius: 2.7, count: 44 },
    nord: leine(-3.2, -3.2, 5.2, -3.2, 3.5, { mode: 'blueten', glow: 0 }), west: leine(-2.6, -0.6, -3, 4.2, 3.4, { mode: 'blueten', glow: 0 }), ost: leine(4, 3, 8, 4, 3.4, { mode: 'blueten', glow: 0 }),
  },
  beats: [
    { camera: { shot: 'fahrt', from: at(4, 9.5, 15), to: at(1.2, 5, 9.6), look: at(0, 1.5, 0), time: 5.5 }, title: { text: 'Blütenfest', sub: 'Der erste Frühling nach dem Leuchten', start: 1.2, time: 3.8, low: true }, sound: [{ name: 'scene.bell', start: 0.4, gain: 0.6 }, { name: 'scene.bell', start: 1.9, gain: 0.6 }] },
    { say: 'rosweth', text: 'Zwei habt ihr gesteckt, die anderen kamen von selbst. Seid mal still, gleich gehen sie auf.', camera: { shot: 'nah', on: 'rosweth' }, light: { at: ['rosweth', [0.5, 1.7, 0.9]], radius: 4, strength: 0.9 } },
    // Zwischen den beiden hindurch auf das Beet: Eine Blüte nach der anderen leuchtet auf, dann der Baum
    { camera: { shot: 'fahrt', from: at(0, 1, 4.5), to: at(0, 2, 6.6), look: at(0, 0.6, 0.5), lookTo: at(0, 2.2, 0.3), time: 6 }, props: { beet: { mode: 'leuchten' }, brunnen: { mode: 'leuchten' } }, sky: { hour: 6.5, time: 5 }, light: { at: at(0, 0.8, 0.5), radius: 7, strength: 0.7, time: 1.8 }, sound: { name: 'gift.light', start: 0.2 }, time: 1.9 },
    { props: { baum: { glow: 1 }, nord: { glow: 1 }, west: { glow: 1 }, ost: { glow: 1 } }, particles: [{ kind: 'blueten', at: at(0, 0, 0.5), radius: 5, count: 60 }, { kind: 'funken', at: at(0, 0.3, 0.5), radius: 2.6, count: 30 }],
      gesture: { gerda: lacht(0.5), jorin: lacht(1.1), hedda: lacht(0.8), lotte: { kind: 'wave', start: 0.9 }, ich: { kind: 'startle', start: 0.2 }, du: { kind: 'startle', start: 0.4 } }, sound: { name: 'story.solve', start: 0.1, gain: 0.7 }, time: 4 },
    { say: 'pim', text: 'Die sind für euch aufgegangen! Oder für mich. Na gut, für alle.', camera: { shot: 'fest', at: at(2.1, 1.6, 0.8), look: at(2.3, 1.25, 2.9) }, face: { pim: at(1.7, 0, 0.8) }, light: { at: ['pim', [-0.8, 1.6, -1]], radius: 4, strength: 0.5 } },
    // Über das Beet zurück auf die beiden
    { camera: { shot: 'fahrt', from: at(-1.3, 0.95, -0.3), to: at(-1.15, 1.6, -0.2), look: at(0.05, 1.05, 3.4), time: 5 }, light: { at: at(0, 1, 1.4), radius: 7, strength: 0.7 }, face: { ich: at(-0.6, 0, 0), du: at(0, 0, 0) }, gesture: { ich: lacht(1.6), du: lacht(1.9), pim: 'dance', ole: 'dance', mira: { kind: 'wave', start: 0.8 } },
      particles: { kind: 'blueten', at: at(0, 0, 2), radius: 5, count: 70 } },
  ],
};
