// lindhain.js — Glimmertal: Ankunft in Lindhain (S07), nach prolog/ankunft. Format: technik.md 17.2.
//
// Beide kommen von Süden auf den Marktplatz, das Dorf winkt, Mira erzählt von den Formern und ihren Wächtern.

import { LINDEN } from '../people/builds.js';

const at = (x, y, z) => ['market', [x, y, z]];
const winkt = (start) => ({ kind: 'wave', start });

export default {
  id: 'prolog.lindhain', name: 'Ankunft in Lindhain', place: 'lindhain', after: { chapter: 'prolog', step: 'ankunft' }, start: 'blende', end: 'blende',
  cast: {
    ich: { at: at(3.6, 0, 8), face: 0 }, du: { at: at(5, 0, 8.5), face: 0 }, mira: { at: at(-1, 0, -9.5), hidden: true },
    hedda: { at: 'work.hedda', face: at(1, 0, 1.5) }, gerda: { at: 'work.gerda', face: at(1, 0, 1.5) }, anselm: { at: at(-4.6, 0, 3), face: at(1, 0, 1.5) },
    brannik: { at: 'work.brannik', face: at(1, 0, 1.5) }, fabius: { at: 'work.fabius', face: at(1, 0, 1.5) }, selma: { at: 'work.selma', face: at(1, 0, 1.5) },
  },
  sky: { hour: 10.5 }, weather: 'sun', music: 'lindhain',
  blocks: { ...LINDEN },                                                     // beim Wiedersehen: Jorin hat sie an diesem Tag noch nicht gepflanzt
  beats: [
    { camera: { shot: 'fahrt', from: at(7, 4.2, 12.6), to: at(4.6, 3.2, 9), look: at(2.4, 1, 3), lookTo: at(0.8, 1, -1), time: 4 }, move: { ich: { to: at(-0.7, 0, 1.9), speed: 2.6 }, du: { to: at(0.9, 0, 2.1), speed: 2.6 } } },
    // Schwenk über den Platz
    { camera: { shot: 'fahrt', from: at(8, 11, 15), to: at(-0.5, 9, 11), look: at(5, 0.5, -3), lookTo: at(-1, 0.5, -3), time: 6.5 }, title: { text: 'Lindhain', sub: 'Zwölf Türen, zwölf Nachbarn', low: true, start: 0.7, time: 5 }, sound: { name: 'story.step', start: 0.6, gain: 0.7 },
      gesture: { hedda: winkt(1), brannik: winkt(1.6), gerda: winkt(2.4), selma: winkt(3) } },
    // Die einen im Westen, die anderen im Osten
    { camera: { shot: 'fest', at: at(1.1, 2.4, 0), look: at(-5, 1, 0.7) }, gesture: { hedda: winkt(0.1), gerda: winkt(0.5), anselm: winkt(0.9) }, time: 2.8 },
    { camera: { shot: 'fest', at: at(4.6, 2.5, -3), look: at(7.3, 1, 0.3) }, gesture: { brannik: winkt(0.1), fabius: winkt(0.4), selma: winkt(0.8) }, time: 2.8 },
    // Mira kommt aus der Gasse im Norden
    { camera: { shot: 'fahrt', from: at(0.2, 3.2, 6.8), to: at(0.2, 2.8, 6.1), look: at(0.2, 1, -1.5), time: 3 }, show: { mira: at(0.6, 0, -7) }, move: { mira: { to: at(0.1, 0, -0.4), speed: 2.6 } }, face: { ich: { to: 'mira', start: 0.6 }, du: { to: 'mira', start: 0.8 } }, gesture: { ich: winkt(0.8) } },
    { say: 'mira', text: 'Die Former haben dieses Tal gebaut, Block für Block. Dann sind sie gegangen.', camera: { shot: 'nah', on: 'mira' }, face: { mira: 'ich' }, light: { at: ['mira', [0, 2, 1.4]], radius: 4, strength: 0.4 } },
    { say: 'mira', text: 'Ihre Wächter sind geblieben. Aber seit der Baum müde wird, erkennen sie niemanden mehr.', camera: { shot: 'schulter', from: 'ich', on: 'mira' }, face: { mira: 'ich' } },
    { camera: { shot: 'alle', on: ['ich', 'du'] }, face: { ich: { to: 'du', start: 0.3 }, du: { to: 'ich', start: 0.6 } }, gesture: { ich: { kind: 'nod', start: 1 }, du: { kind: 'nod', start: 1.3 } }, time: 3 },
  ],
};
