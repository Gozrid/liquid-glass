// neben-lotte.js — Glimmertal: Ein Brot für alle (S32), Schluss von Lottes Nebengeschichte. Format: technik.md 17.2.
//
// Zwei Köpfe hinter einem Laib, der zu groß ist, und Lotte lotst. Ein Schnitt, dasselbe Bild, und nur der rissige Rand ist übrig. Brot und
// Tische gibt es nur im Bild. Einen Brunnen hat der Platz nicht, die Tische stehen in seiner Mitte.

const at = (x, y, z) => ['market', [x, y, z]];
const LAIB = [-0.82, 0.6, 0.5], TISCH = at(-3, 1, 1);
const gast = (x, z = 2.2) => ({ at: at(x, 0, z), face: TISCH });

export default {
  id: 'neben.lotte', name: 'Ein Brot für alle', place: 'lindhain', after: { side: 'lotte' }, start: 'blende', end: 'blende',
  cast: { eins: { at: at(6.6, 0, -1.3), face: 90, gesture: 'carry' }, zwei: { at: at(6.6, 0, -0.3), face: 90, gesture: 'carry' }, lotte: { at: at(3.8, 0, -1.9), face: 'eins' }, ole: gast(-4.5), gerda: gast(-3.5), pim: { at: at(0, 0, -1.9), face: -90 } },
  sky: { hour: 12.5 }, weather: 'sun', music: 'lindhain',
  blocks: { tische: { at: 'market', cells: [-4, -3, -2].map((x) => [x, 0, 1, 'block.table']) } },
  props: { brot: { kind: 'brot', at: ['eins', LAIB], yaw: 90, size: 1.75 } },
  beats: [
    // Von vorn sieht man fast nur Brot
    { say: 'lotte', text: 'Links! Nein, mein Links!', camera: { shot: 'folgen', on: 'eins', offset: [-4, 2, 1.7], look: ['eins', [-0.6, 1.15, 0.5]] }, move: { eins: { to: at(3.4, 0, -0.9), speed: 1 }, zwei: { to: at(3.4, 0, 0.1), speed: 1 }, lotte: { to: at(0.9, 0, -2), speed: 0.9 } }, face: { lotte: { to: 'eins', start: 3.2 } }, sound: { name: 'story.step', start: 0.2, gain: 0.5 } },
    { say: 'pim', text: 'Das Brot hat vier Beine!', camera: { shot: 'fahrt', from: at(-3, 1.75, -0.2), to: at(-2.6, 1.7, -0.2), look: at(0.8, 1.1, -0.6), time: 4 }, move: { eins: { to: at(0.5, 0, -0.9), speed: 0.8 }, zwei: { to: at(0.5, 0, 0.1), speed: 0.8 } }, gesture: { pim: { kind: 'laugh', start: 0.4 }, lotte: { kind: 'come', start: 0.6 } } },
    // Auf dem Tisch
    { camera: { shot: 'fest', at: at(-3, 2.4, -1.9), look: at(-3, 1.3, 1.2) }, show: { eins: gast(-0.9, 1.2), zwei: gast(-5.1, 1), ole: gast(-4.4), gerda: gast(-3.5), lotte: gast(-2.5), pim: gast(-1.6) }, gesture: { eins: null, zwei: null }, props: { brot: { at: TISCH, yaw: 0, size: 1.5 } }, sound: { name: 'block.set', start: 0.1 }, time: 2 },
    // Später: nur der Rand
    { fade: 'weiss', sky: { hour: 15.5 }, props: { brot: { at: at(-2.9, 1, 0.9), yaw: 25, size: 0.32 } }, camera: { shot: 'fahrt', from: at(-3, 2.4, -1.9), to: at(-3, 1.9, -1.1), look: at(-3, 1.3, 1.2), time: 3.2 }, gesture: { ole: { kind: 'laugh', start: 1 }, gerda: { kind: 'nod', start: 0.7 }, pim: { kind: 'laugh', start: 0.5 } }, sound: { name: 'food.eat', start: 0.6 } },
    { say: 'lotte', text: 'Der rissige Rand ist für euch. Der ist der beste, aber das bleibt unter uns.', camera: { shot: 'fahrt', from: at(-2.9, 1.7, -0.6), to: at(-2.8, 1.65, -0.2), look: at(-2.5, 1.4, 2.2), time: 3 }, face: { lotte: ['eins', 'zwei'] } },
  ],
};
