// spiegelsee-heimkehr.js — Glimmertal: Gute Nacht da unten (S43), nach spiegelsee/heimkehr. Format: technik.md 17.2.
//
// Abend an Oles Platz in Lindhain. Von weit her klingt die Glocke unter dem See, und Ole grüßt zurück. Wenig Worte, keine Musik.

const at = (x, y, z) => ['work.ole', [x, y, z]];
const SEE = at(5, 1.2, 9);

export default {
  id: 'spiegelsee.heimkehr', name: 'Gute Nacht da unten', place: 'lindhain', after: { chapter: 'spiegelsee', step: 'heimkehr' }, start: 'blende', end: 'blende',
  cast: { eins: { at: at(-1.1, 0, 1.3), face: 'ole' }, zwei: { at: at(1.4, 0, 1), face: 'ole' }, ole: { at: at(0.1, 0, 0), face: 180 } },
  sky: { hour: 19.6 }, weather: 'sun', music: 'still',
  // Der Heuballen im Beet läge vor der Kamera
  blocks: { heu: { at: 'work.ole', cells: [[1, 0, 3, 'block.air']] } },
  beats: [
    { camera: { shot: 'fahrt', from: at(0.9, 2.2, 6), to: at(0.6, 1.9, 5), look: at(0.1, 1.2, 0.2), time: 4.4 }, light: { at: at(0.4, 2.2, 1.6), radius: 6, strength: 0.6 }, sound: { name: 'scene.deepbell', start: 1.8, gain: 0.35 }, face: { ole: { to: SEE, start: 2.6 } } },
    { say: 'ole', text: 'Da hat also jemand aufgepasst. Die ganze Zeit.', camera: { shot: 'fahrt', from: at(0.75, 1.7, 2.9), to: at(0.65, 1.65, 2.5), look: at(0.1, 1.4, 0), time: 4 } },
    // Alle drei hören hin
    { camera: { shot: 'fahrt', from: at(0.5, 1.9, 4.8), to: at(0.4, 1.85, 4.4), look: at(0.1, 1.2, 0.3), time: 4.6 }, face: { ole: SEE, eins: { to: SEE, start: 0.8 }, zwei: { to: SEE, start: 1 } }, sky: { hour: 20.4, time: 4 }, sound: { name: 'scene.deepbell', start: 0.5, gain: 0.55 } },
    { say: 'ole', text: 'Gute Nacht da unten.', camera: { shot: 'fahrt', from: at(0.4, 1.9, 4.4), to: at(0.6, 3.4, 6), look: at(0.1, 1.2, 0.3), time: 5.5, ease: 'an' }, face: { ole: SEE, eins: SEE, zwei: SEE }, gesture: { ole: { kind: 'wave', start: 0.6 }, eins: { kind: 'wave', start: 1.8 }, zwei: { kind: 'wave', start: 2.1 } }, sound: { name: 'scene.deepbell', start: 3.4, gain: 0.3 } },
  ],
};
