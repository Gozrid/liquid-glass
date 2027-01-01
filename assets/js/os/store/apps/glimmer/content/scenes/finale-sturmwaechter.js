// finale-sturmwaechter.js — Glimmertal: Der Sturmwächter (S22), unmittelbar nach den Windharfen (S21). Format: technik.md 17.2.
//
// Auftritt vor der Krone. Friedlich treten beide vor ihn und antworten in der Szene. Mit Gefahren bleiben sie auf dem Steg, danach beginnt
// das Kräftemessen. Die richtige Antwort zeigen beide ihm danach im Spiel (G10). Die Sturmwand steht im Bild, bis er sie in S23 selbst ziehen lässt.
// Der Platz in cast liegt an der Marke des Schritts, weil die Antwort eine echte Kapitelaktion ist.
import { GUARDIANS } from '../creatures.js';
import { CROWN_LEAVES, STORM_WALL_B } from '../places/himmelsinseln.js';

const bei = (x, y, z) => ['waechter', [x, y, z]];
const HERR = 'sturmwaechter', { answers, wrong } = GUARDIANS[HERR].riddle;        // dieselben Antworten wie im Tagebuch
const BOEN = { kind: 'staub', at: bei(1, 0, 0), radius: 4, count: 70, color: [140, 146, 166], size: 1.5 };

export default {
  id: 'finale.sturmwaechter', name: 'Der Sturmwächter', place: 'himmelsinseln', after: { scene: 'finale.windharfen' }, when: { open: 'finale/krone' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: bei(-1.8, 0, 0.65), face: HERR }, du: { at: bei(-1.8, 0, -0.65), face: HERR }, sturmwaechter: { at: bei(1.1, 0, 0), face: 90, gesture: 'schlafen' } },
  blocks: { krone: { at: 'herz', cells: CROWN_LEAVES.map((c) => [...c]), show: 'block.crown_dim' }, wand: { at: 'waechter', cells: STORM_WALL_B.map((c) => [...c]), show: 'block.storm' } },
  sky: { hour: 19 }, weather: { kind: 'storm', strength: 0.9 }, music: 'still',
  beats: [
    // Beide kommen über den Steg
    { camera: { shot: 'fahrt', from: bei(-0.4, 3, 1.1), to: bei(-1.6, 2.2, 0.7), look: bei(-9, 0, 0), lookTo: bei(-6, 0.4, 0), time: 4 }, show: { ich: bei(-11.4, -2, 0.65), du: bei(-11.4, -2, -0.65) }, move: { ich: { to: bei(-6, -1, 0.65), speed: 2 }, du: { to: bei(-6, -1, -0.65), speed: 2 } },
      sound: { name: 'scene.storm', gain: 0.8 } },
    // Er richtet sich auf, dahinter die dunkle Krone
    { camera: { shot: 'fahrt', from: bei(-4.6, 0.8, 6.4), to: bei(-5.4, 1, 7.4), look: bei(1, 2, 0), lookTo: bei(0.6, 4.4, -3), time: 4.4, shake: { strength: 0.5, start: 0.8, time: 2.6 } }, gesture: { sturmwaechter: { kind: 'aufrichten', start: 0.6 }, ich: { kind: 'startle', start: 1 }, du: { kind: 'startle', start: 1.2 } },
      sound: [{ name: 'scene.rock', start: 0.5 }, { name: 'scene.storm', start: 1.2 }], particles: BOEN, light: { at: bei(-0.4, 1.8, 0), radius: 7, strength: 0.7, start: 0.8, time: 1 } },
    { say: HERR, text: 'Die Krone schläft. Allein lasse ich niemanden zu ihr.', camera: { shot: 'nah', on: HERR }, music: 'himmelsinseln', face: { sturmwaechter: ['ich', 'du'] } },
    // Friedlich: vor ihn treten und antworten
    { when: { peaceful: true }, camera: { shot: 'fahrt', from: bei(-7.6, 2.4, 3.6), to: bei(-5.2, 2.3, 3.2), look: bei(0, 1.8, 0), time: 3 }, move: { ich: { to: bei(-1.8, 0, 0.65), speed: 2 }, du: { to: bei(-1.8, 0, -0.65), speed: 2 } }, particles: BOEN },
    { when: { peaceful: true }, say: HERR, text: 'Viele kamen zu zweit herauf. Dann kam der Wind. Was tut ihr, wenn er kommt?', camera: { shot: 'fest', at: bei(-3.6, 3.1, 1.7), look: bei(1.1, 1.9, 0) },
      choice: { chapter: 'finale', step: 'krone', options: answers, wrong } },
    { when: { peaceful: true }, say: HERR, text: 'Das sagen viele. Zeigt es mir. Der Wind ist gleich hier.', camera: { shot: 'fahrt', from: bei(-4.6, 2.2, 1.7), to: bei(-4.2, 2, 1.3), look: bei(0, 1.6, 0), time: 4, shake: { strength: 0.4, start: 1.6, time: 1.8 } }, face: { ich: { to: 'du', start: 1.4 }, du: { to: 'ich', start: 1.7 } },
      gesture: { sturmwaechter: 'sprechen' }, sound: { name: 'scene.storm', start: 1.2 }, particles: BOEN },
    // Mit Gefahren: Er fordert sie heraus
    { when: { peaceful: false }, say: HERR, text: 'Zwei Gestalten im Sturm. Zeigt mir, dass ihr zusammengehört.', camera: { shot: 'fahrt', from: bei(-8.6, 1.6, 1.9), to: bei(-8.2, 1.5, 1.7), look: bei(0.8, 2.2, 0), time: 4 }, gesture: { sturmwaechter: 'aufrichten' }, particles: BOEN, sound: { name: 'scene.storm', start: 0.4, gain: 0.8 } },
    { when: { peaceful: false }, camera: { shot: 'alle', on: ['ich', 'du'] }, face: { ich: { to: 'du', start: 0.2 }, du: { to: 'ich', start: 0.4 } }, gesture: { ich: { kind: 'nod', start: 0.7 }, du: { kind: 'nod', start: 1 } }, time: 2.8 },
  ],
};
