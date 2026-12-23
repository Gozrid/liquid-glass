// empfang.js — Glimmertal: Heddas Empfang (S05), nach prolog/bruchlandung. Format: technik.md 17.2.
//
// Hedda kommt den Hofweg herauf, sieht das Licht im Stein und bietet beiden den leeren Hof an. Das Wrack liegt wie am Ende von S04.
import { VALLEY_BALLOON_GONE } from '../places/himmelsinseln.js';

const at = (x, y, z) => ['spawn.1', [x, y, z]];
const STEIN = at(1, 0.4, 0.9);

export default {
  id: 'prolog.empfang', name: 'Heddas Empfang', place: 'weidenhang', after: { chapter: 'prolog', step: 'bruchlandung' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: 'spawn.1', face: STEIN }, du: { at: 'spawn.2', face: STEIN }, hedda: { at: 'path.end', hidden: true } },
  sky: { hour: 7.6 }, weather: 'sun', music: 'hof',
  blocks: { wiese: { at: 'himmelsinseln/korb-tal', cells: VALLEY_BALLOON_GONE.map((c) => [...c]), show: 'block.air' } },
  props: { wrack: { kind: 'ballon', mode: 'liegen', at: at(5.4, 0, 3.4), yaw: 24 }, stein: { kind: 'glimmstein', at: STEIN, size: 0.7, glow: 1, turn: 10 } },
  beats: [
    // Hedda kommt den Weg herauf und winkt
    { camera: { shot: 'fahrt', from: at(-1.6, 2.6, -1.9), to: at(-0.9, 2.2, -1.5), look: at(11, 1.4, 2.4), time: 4 }, light: { at: STEIN, radius: 5, strength: 0.7 },
      show: { hedda: 'path.end' }, move: { hedda: { to: at(8, 0, 0.6), speed: 2.8 } }, gesture: { hedda: { kind: 'wave', start: 0.6 } }, face: { ich: { to: 'path.end', start: 0.8 }, du: { to: 'path.end', start: 0.5 } } },
    { camera: { shot: 'folgen', on: 'hedda', offset: [-3.6, 1.7, 2.2] }, move: { hedda: { to: at(1, 0, 2.6), via: [at(4, 0, 0.6)], speed: 3 } }, face: { ich: { to: at(1, 0, 2.6), start: 0.8 }, du: { to: at(1, 0, 2.6), start: 0.8 } } },
    { say: 'hedda', text: 'Ihr lebt! Und euer Stein leuchtet noch. So ein Licht habe ich hier lange nicht gesehen.', camera: { shot: 'nah', on: 'hedda' }, face: { hedda: 'ich' } },
    // Der Stein im Vordergrund, sie erzählt vom Baum
    { say: 'hedda', text: 'Früher kam es vom Leuchtbaum, durch die Wurzeln bis in jeden Keller. Jetzt wird es jedes Jahr dunkler.',
      camera: { shot: 'fahrt', from: at(1, 2.4, -2.4), to: at(1, 2.15, -2), look: at(1, 0.8, 1.6), time: 5 }, face: { hedda: STEIN, ich: STEIN, du: STEIN } },
    { say: 'hedda', text: 'Der Hof Weidenhang steht leer. Bleibt, so lange ihr wollt. Euren Ballon ziehen wir auf die Wiese dahinter.', camera: { shot: 'schulter', from: 'ich', on: 'hedda' }, face: { hedda: 'ich', ich: 'hedda', du: 'hedda' } },
    // Der Hof
    { camera: { shot: 'fahrt', from: at(15, 10, 18), to: at(9, 7.5, 14.5), look: at(2, 1, -3), time: 5.5 }, title: { text: 'Weidenhang', sub: 'Ein Hof für euch beide', low: true, start: 0.6, time: 4.4 }, sound: { name: 'story.step', start: 0.5, gain: 0.7 }, face: { ich: 'du', du: 'ich' } },
    // Abschied
    { camera: { shot: 'fest', at: at(-1.4, 2.6, -1.9), look: at(8, 1.2, 2.2) }, gesture: { ich: { kind: 'wave', start: 0.7 }, du: { kind: 'wave', start: 1 } }, face: { ich: 'hedda', du: 'hedda' }, show: { hedda: at(3.4, 0, 0.6) }, move: { hedda: { to: at(11, 0, 1.6), speed: 2.6 } } },
    { camera: { shot: 'alle', on: ['ich', 'du'] }, face: { ich: { to: 'du', start: 0.3 }, du: { to: 'ich', start: 0.6 } }, gesture: { ich: { kind: 'nod', start: 1 }, du: { kind: 'nod', start: 1.3 } }, time: 3 },
  ],
};
