// neben-brannik.js — Glimmertal: Eine Klinge, die leuchtet (S31), Schluss von Branniks Nebengeschichte. Format: technik.md 17.2.
//
// Dunkle Schmiede, drei Schläge, die nur aus Funken bestehen. Dann klopft Brannik mit dem Knöchel an die Hacke, und alle hören zu.
// Der Amboss steht nur im Bild.

const at = (x, y, z) => ['work.brannik', [x, y, z]];
const AMBOSS = at(0, 1.05, 1), GLUT = { at: at(0, 1.2, -0.4), radius: 5, strength: 0.75 };
const schlag = (n) => ({
  time: 0.95, gesture: { brannik: { kind: 'lift', time: 0.5 } }, sound: { name: 'ship.put', start: 0.55 },
  light: [GLUT, { at: at(0, 1.5, 1), radius: 5 + n, strength: 0.45 + 0.18 * n, time: 0.5 }],
  particles: [{ kind: 'splitter', at: AMBOSS, radius: 0.3, count: 5 + 3 * n, color: [255, 150, 40], start: 0.52, time: 0.8 }, { kind: 'funken', at: AMBOSS, radius: 0.6 + 0.2 * n, count: 14 + 16 * n, color: [255, 170, 60], start: 0.5 }],
});

export default {
  id: 'neben.brannik', name: 'Eine Klinge, die leuchtet', place: 'lindhain', after: { side: 'brannik' }, start: 'blende', end: 'blende',
  cast: { eins: { at: at(-1.5, 0, -0.4), face: AMBOSS }, zwei: { at: at(1.4, 0, -0.4), face: AMBOSS }, brannik: { at: at(0, 0, 0.1), face: 180, hold: 'item.tool.pick.iron' } },
  sky: { hour: 22.2 }, weather: 'sun', music: 'still',
  blocks: { amboss: { at: 'work.brannik', cells: [[0, 0, 1, 'block.stone']] } },
  beats: [
    { ...schlag(1), camera: { shot: 'fest', at: at(1, 1.05, 3.9), look: at(0, 1.35, 0) } },
    schlag(2),
    schlag(3),
    // Die Hacke. Ein Knöchel, ein Ton
    { camera: { shot: 'fahrt', from: at(0.7, 1.7, 3.4), to: at(0.45, 1.75, 2.7), look: at(0, 1.85, 0), time: 3 }, hold: { brannik: 'item.tool.hoe.glimmer' }, gesture: { brannik: 'lift' }, light: [GLUT, { at: at(0, 2.2, 0.6), radius: 6, strength: 0.6, time: 1 }] },
    { camera: { shot: 'fest', at: at(0.45, 1.75, 2.7), look: at(0, 1.85, 0) }, sound: [{ name: 'block.set', start: 0.1, gain: 0.5 }, { name: 'story.gift', start: 0.2 }], light: [GLUT, { at: at(0, 2.2, 0.6), radius: 11, strength: 1, time: 0.5 }],
      particles: { kind: 'funken', at: at(-0.4, 2, 0.2), radius: 0.9, count: 34, color: [150, 235, 225], start: 0.2 }, time: 3.8 },
    { say: 'brannik', text: 'Gehärtet. Und leuchtet trotzdem. Ist gut geworden.', camera: { shot: 'nah', on: 'brannik' }, gesture: { brannik: null } },
    { text: 'Für Brannik war das eine Rede.', camera: { shot: 'fahrt', from: at(1.5, 1.8, 4.1), to: at(1.4, 1.7, 3.6), look: at(-0.05, 1.05, 0.3), time: 4 }, show: { eins: { at: at(-0.95, 0, 0.8), face: at(1.4, 0, 3.6) }, zwei: { at: at(1.3, 0, 0.5), face: 'eins' } }, hold: { brannik: null, eins: 'item.tool.hoe.glimmer' }, gesture: { eins: 'lift', zwei: { kind: 'thumbs', start: 0.8 }, brannik: { kind: 'nod', start: 1.6 } }, face: { brannik: 'eins' },
      light: [GLUT, { at: at(-0.9, 2.2, 1.4), radius: 8, strength: 0.9, time: 0.6 }] },
  ],
};
