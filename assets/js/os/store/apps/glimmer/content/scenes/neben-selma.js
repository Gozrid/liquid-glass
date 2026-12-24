// neben-selma.js — Glimmertal: Das Tal hat ein Oben (S40), Schluss von Selmas Nebengeschichte. Format: technik.md 17.2.
//
// Zwei Finger, eine Stelle. Dann entrollt sich auf der Karte ein zweites Blatt nach oben. Die große Karte hängt nur im Bild am Kartenstand.

const at = (x, y, z) => ['work.selma', [x, y, z]];
const STELLE = at(0.32, 1.62, 0.36);

export default {
  id: 'neben.selma', name: 'Das Tal hat ein Oben', place: 'lindhain', after: { side: 'selma' }, start: 'blende', end: 'blende',
  cast: { ich: { at: at(-1.6, 0, -1.3), face: STELLE }, du: { at: at(1.1, 0, -1.2), face: STELLE }, selma: { at: at(-1.25, 0, 0.1), face: 'ich' } },
  sky: { hour: 17.5 }, weather: 'sun', music: 'lindhain',
  props: { karte: { kind: 'karte', at: at(0, 1.45, 0.42), yaw: 0, size: 1.35 } },
  beats: [
    { say: 'selma', text: 'Beide zeigen. Gleichzeitig. Und nicht voneinander abschauen.', camera: { shot: 'fahrt', from: at(0.6, 1.9, -4.8), to: at(0.4, 1.85, -4), look: at(-0.5, 1.4, 0), time: 4 }, light: { at: at(0, 2, -0.6), radius: 6, strength: 0.6 } },
    // Zwei Finger
    { camera: { shot: 'fahrt', from: at(0.1, 1.9, -2.9), to: at(0.1, 1.75, -2.1), look: at(0, 1.5, 0.4), time: 3.4 }, music: 'still', gesture: { ich: { kind: 'look', target: STELLE, start: 0.5, time: 2.8 }, du: { kind: 'look', target: STELLE, start: 1.1, time: 2.2 } }, sound: { name: 'story.solve', start: 1.4, gain: 0.7 }, time: 3.6 },
    { say: 'selma', text: 'Zwei Finger, eine Stelle. Dann stimmt es.', camera: { shot: 'fest', at: at(-0.85, 1.6, -2.1), look: at(-1.1, 1.45, 0.1) }, face: { selma: { to: at(-0.85, 0, -2.1), start: 0.3 } } },
    // Das Blatt nach oben
    { camera: { shot: 'fahrt', from: at(0.1, 1.5, -2.4), to: at(0.1, 1.75, -2.9), look: at(0, 1.45, 0.4), lookTo: at(0, 1.95, 0.4), time: 4 }, music: 'himmelsinseln', props: { karte: { mode: 'oben' } }, sound: [{ name: 'lore.read', start: 0.3 }, { name: 'story.gift', start: 1.9, gain: 0.6 }], gesture: { ich: null, du: null }, light: { at: at(0, 2.3, -0.4), radius: 6, strength: 0.95, time: 2 } },
    { say: 'selma', text: 'Das Tal hat also ein Oben. Ich brauche eine höhere Wand.', camera: { shot: 'fahrt', from: at(-0.2, 1.8, -3.6), to: at(-0.2, 1.85, -4.2), look: at(-0.7, 1.6, 0), time: 3.5 }, face: { selma: ['ich', 'du'] } },
  ],
};
