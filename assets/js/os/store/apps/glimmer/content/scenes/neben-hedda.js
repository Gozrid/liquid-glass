// neben-hedda.js — Glimmertal: Eine Tafel am Rathaus (S30), Schluss von Heddas Nebengeschichte. Format: technik.md 17.2.
//
// Hedda läutet zweimal. Ihre Hand will ein drittes Mal, sie lässt es. Danach die Tafel mit zwei sehr kleinen Namen. Die Glocke hängt
// über der Rathaustür wie im Spiel, die Tafel steht dort, wo das Dorf sie am nächsten Morgen baut (content/people/builds.js, G14). Vor ihr ist
// Platz für die Bank, falls Heddas Auftrag schon erledigt ist.

const at = (x, y, z) => ['door.hedda', [x, y, z]];
const SEIL = ['hedda', [0.12, 1.85, -0.3]], TAFEL = at(-1.5, 1.47, -1.56);

export default {
  id: 'neben.hedda', name: 'Eine Tafel am Rathaus', place: 'lindhain', after: { side: 'hedda' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: at(-1.2, 0, -3.1), face: 0 }, du: { at: at(1.35, 0, -1.9), face: 0 }, hedda: { at: at(0, 0, -2.1), face: 0, gesture: 'lift' } },
  sky: { hour: 10 }, weather: 'sun', music: 'still',
  blocks: { tafel: { at: 'door.hedda', cells: [0, 1].flatMap((y) => [-2, -1].map((x) => [x, y, -1, 'block.plank'])) } },
  props: { tafel: { kind: 'tafel', mode: 'wand', at: at(-1.5, 0.42, -1.56) }, glocke: { kind: 'glocke', at: at(0, 2.13, -1), size: 0.7, tie: SEIL } },
  beats: [
    // Zweimal
    { camera: { shot: 'fahrt', from: at(0.7, 1.3, -6.9), to: at(0.3, 1.45, -5.9), look: at(0, 1.75, -1.4), time: 4.6 }, props: { glocke: { mode: 'laeuten' } }, sound: [{ name: 'scene.bell', start: 0.4 }, { name: 'scene.bell', start: 2.3 }] },
    // Die Hand liegt noch am Seil. Beide sehen Hedda an, die Hand geht herunter
    { camera: { shot: 'fest', at: at(0.7, 1.6, -4.4), look: ['hedda', [0, 1.6, 0]] }, props: { glocke: { mode: 'ruhe' } }, gesture: { hedda: { kind: 'lift', time: 1.5 } }, face: { ich: { to: 'hedda', start: 0.5 }, du: { to: 'hedda', start: 0.8 } }, time: 2.4 },
    { say: 'hedda', text: 'Zweimal. Fürs dritte Mal müsste ich die Leiter holen, und Brannik sieht zu.', props: { glocke: { tie: null } }, camera: { shot: 'nah', on: 'hedda' }, music: 'lindhain' },
    // Die Tafel
    { text: 'Auf der Tafel steht, was mit dem Baum war. {„@ und &“ steht|Eure Namen stehen} ganz unten, ganz klein.', camera: { shot: 'fahrt', from: at(-2, 1.9, -5), to: at(-1.6, 1.75, -3), look: TAFEL, lookTo: at(-1.5, 1.4, -1.56), time: 5 }, show: { ich: { at: at(-3.85, 0, -2.3), face: TAFEL }, du: { at: at(-3.4, 0, -3.4), face: TAFEL } } },
    { say: 'hedda', text: 'Lindhain prahlt nicht. Aber ich lese sie jeden Morgen.', camera: { shot: 'fahrt', from: at(-1.1, 1.75, -6.4), to: at(-1.1, 1.7, -5.8), look: at(-0.95, 1.2, -1.8), time: 3 }, show: { hedda: { at: at(-0.05, 0, -2), face: TAFEL } }, face: { hedda: { to: at(-1.1, 0, -6), start: 0.7 } } },
  ],
};
