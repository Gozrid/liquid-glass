// neben-hedda.js — Glimmertal: Eine Tafel am Rathaus (S30), Schluss von Heddas Nebengeschichte. Format: technik.md 17.2.
//
// Hedda läutet zweimal. Ihre Hand will ein drittes Mal, sie lässt es. Danach die Tafel mit zwei sehr kleinen Namen. Glocke, Gestell und Tafel
// gibt es nur im Bild.

const at = (x, y, z) => ['door.hedda', [x, y, z]];
const SEIL = ['hedda', [0.12, 1.85, -0.3]], TAFEL = at(1.35, 1.35, -0.6);
const pfosten = [-4, -2].flatMap((x) => [0, 1, 2].map((y) => [x, y, -2, 'block.fence']));

export default {
  id: 'neben.hedda', name: 'Eine Tafel am Rathaus', place: 'lindhain', after: { side: 'hedda' }, start: 'blende', end: 'blende',
  cast: { ich: { at: at(-4.15, 0, -3.2), face: 0 }, du: { at: at(-1.85, 0, -3.2), face: 0 }, hedda: { at: at(-3, 0, -3), face: 0, gesture: 'lift' } },
  sky: { hour: 10 }, weather: 'sun', music: 'still',
  blocks: { gestell: { at: 'door.hedda', cells: [...pfosten, ...[-4, -3, -2].map((x) => [x, 3, -2, 'block.log']), ...[2, 3].map((x) => [x, 0, -1, 'block.air']), [3, 0, 0, 'block.air'], [1, 0, -3, 'block.air']] } },
  props: { tafel: { kind: 'tafel', mode: 'wand', at: at(1.35, 0.3, -0.6) }, glocke: { kind: 'glocke', at: at(-3, 1.9, -2), size: 0.95, tie: SEIL } },
  beats: [
    // Zweimal
    { camera: { shot: 'fahrt', from: at(-2.4, 1.2, -8.8), to: at(-2.8, 1.4, -7.8), look: at(-3, 1.7, -2), time: 4.6 }, props: { glocke: { mode: 'laeuten' } }, sound: [{ name: 'scene.bell', start: 0.4 }, { name: 'scene.bell', start: 2.3 }] },
    // Die Hand liegt noch am Seil. Beide sehen Hedda an, die Hand geht herunter
    { camera: { shot: 'fest', at: at(-2.3, 1.6, -5.2), look: ['hedda', [0, 1.6, 0]] }, props: { glocke: { mode: 'ruhe' } }, gesture: { hedda: { kind: 'lift', time: 1.5 } }, face: { ich: { to: 'hedda', start: 0.5 }, du: { to: 'hedda', start: 0.8 } }, time: 2.4 },
    { say: 'hedda', text: 'Zweimal. Fürs dritte Mal müsste ich die Leiter holen, und Brannik sieht zu.', props: { glocke: { tie: null } }, camera: { shot: 'nah', on: 'hedda' }, music: 'lindhain' },
    // Die Tafel
    { text: 'Auf der Tafel steht, was mit dem Baum war. {„@ und &“ steht|Eure Namen stehen} ganz unten, ganz klein.', camera: { shot: 'fahrt', from: at(0.9, 1.7, -4), to: at(1, 1.25, -1.6), look: TAFEL, lookTo: at(0.95, 1.12, -0.6), time: 5 } },
    { say: 'hedda', text: 'Lindhain prahlt nicht. Aber ich lese sie jeden Morgen.', camera: { shot: 'fahrt', from: at(0.7, 1.7, -5.2), to: at(0.7, 1.65, -4.5), look: at(0.75, 1.3, -1.3), time: 3 }, show: { hedda: { at: at(0.1, 0, -1.7), face: TAFEL }, ich: { at: at(2.5, 0, -1.6), face: TAFEL }, du: { at: at(2.7, 0, -2.8), face: TAFEL } }, face: { hedda: { to: at(0.7, 0, -5), start: 0.7 } } },
  ],
};
