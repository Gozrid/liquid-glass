// neben-lotte.js — Glimmertal: Ein Brot für alle (S32), Schluss von Lottes Nebengeschichte. Format: technik.md 17.2.
//
// Zwei Köpfe hinter einem Laib, der zu groß ist, und Lotte lotst. Ein Schnitt, und nur der rissige Rand ist übrig. Brot und Tafel gibt es
// nur im Bild. Einen Brunnen hat der Platz nicht, die Tafel steht in seiner Mitte.

const at = (x, y, z) => ['market', [x, y, z]];
const LAIB = [-0.82, 0.6, 0.5], TAFEL = at(-3, 0, 0.6);
const sitz = (x, z) => ({ at: at(-3 + x, 0.36, 0.6 + z), face: z > 0 ? 0 : 180 });

export default {
  id: 'neben.lotte', name: 'Ein Brot für alle', place: 'lindhain', after: { side: 'lotte' }, start: 'blende', end: 'blende',
  cast: { eins: { at: at(6.6, 0, -1.3), face: 90, gesture: 'carry' }, zwei: { at: at(6.6, 0, -0.3), face: 90, gesture: 'carry' }, lotte: { at: at(3.8, 0, -1.9), face: 'eins' },
    ole: { ...sitz(-1.1, 0.98), free: true, gesture: 'sit' }, gerda: { ...sitz(0.1, 0.98), free: true, gesture: 'sit' }, pim: { at: at(-0.9, 0, -1.9), face: -90 } },
  sky: { hour: 12.5 }, weather: 'sun', music: 'lindhain',
  props: { brot: { kind: 'brot', at: ['eins', LAIB], yaw: 90, size: 1.75 }, tafel: { kind: 'festtafel', at: TAFEL, radius: 1.8 } },
  beats: [
    // Von vorn sieht man fast nur Brot
    { say: 'lotte', text: 'Links! Nein, mein Links!', camera: { shot: 'folgen', on: 'eins', offset: [-4, 2, 1.7], look: ['eins', [-0.6, 1.15, 0.5]] }, move: { eins: { to: at(3.4, 0, -0.9), speed: 1 }, zwei: { to: at(3.4, 0, 0.1), speed: 1 }, lotte: { to: at(0.9, 0, -2), speed: 0.9 } }, face: { lotte: { to: 'eins', start: 3.2 } }, sound: { name: 'story.step', start: 0.2, gain: 0.5 } },
    { say: 'pim', text: 'Das Brot hat vier Beine!', camera: { shot: 'fahrt', from: at(-3.4, 1.7, -1.6), to: at(-3.1, 1.65, -1.5), look: at(0.8, 1.1, -0.6), time: 4 }, move: { eins: { to: at(0.5, 0, -0.9), speed: 0.8 }, zwei: { to: at(0.5, 0, 0.1), speed: 0.8 } }, gesture: { pim: { kind: 'laugh', start: 0.4 }, lotte: { kind: 'come', start: 0.6 } } },
    // Später: nur der Rand
    { fade: 'weiss', sky: { hour: 15.5 }, props: { brot: { at: at(-3, 0.84, 0.6), yaw: 0, size: 0.3 } }, camera: { shot: 'fahrt', from: at(-2.7, 1.35, -1), to: at(-2.4, 1.85, -2.3), look: at(-3, 0.9, 0.6), lookTo: at(-3, 1, 0.6), time: 4.5 },
      show: { eins: { at: at(-1.8, 0.36, 1.58), face: 0 }, zwei: { at: at(-4.1, 0.36, -0.38), face: 180 }, ole: sitz(-1.1, 0.98), gerda: sitz(0.1, 0.98), pim: sitz(1.1, -0.98), lotte: { at: at(-5.5, 0, 0.4), face: -90 } }, gesture: { eins: 'sit', zwei: 'sit', ole: 'sit', gerda: 'sit', pim: 'sit' }, sound: { name: 'food.eat', start: 0.8 } },
    { say: 'lotte', text: 'Der rissige Rand ist für euch. Der ist der beste, aber das bleibt unter uns.', camera: { shot: 'fahrt', from: at(-3.2, 1.75, -1.7), to: at(-3.5, 1.7, -1.4), look: at(-5.4, 1.45, 0.4), time: 3 }, face: { lotte: at(-3.6, 0, -1.2) } },
  ],
};
