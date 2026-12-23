// finale-versoehnung.js — Glimmertal: Versöhnung im Sturm (S23), nach finale/krone. Format: technik.md 17.2.
//
// Der Wächter erkennt, dass er wirklich zwei vor sich hat. Der Sturm legt sich, die Wand vor der Treppe löst sich auf, der Weg zur Krone ist
// frei. Passt nach der Antwort in S22 und nach dem Kräftemessen: Beide stehen dicht zusammen, wie es dazu kam, sagt niemand.
import { CROWN_LEAVES, STORM_WALL_B } from '../places/himmelsinseln.js';

const bei = (x, y, z) => ['waechter', [x, y, z]];
const HERR = 'sturmwaechter';

export default {
  id: 'finale.versoehnung', name: 'Versöhnung im Sturm', place: 'himmelsinseln', after: { chapter: 'finale', step: 'krone' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: bei(-1.8, 0, 0.36), face: HERR }, du: { at: bei(-1.8, 0, -0.36), face: HERR }, sturmwaechter: { at: bei(1.1, 0, 0), face: 90, gesture: 'aufrichten' } },
  sky: { hour: 19.1 }, weather: { kind: 'storm', strength: 1 }, music: 'still',
  blocks: { krone: { at: 'herz', cells: CROWN_LEAVES.map((c) => [...c]), show: 'block.crown_dim' }, wand: { at: 'waechter', cells: STORM_WALL_B.map((c) => [...c]), show: 'block.storm' } },
  beats: [
    // Der Sturm zerrt an ihnen, beide bleiben stehen
    { camera: { shot: 'fahrt', from: bei(-5.4, 2.6, 4), to: bei(-4.6, 2, 2.6), look: bei(-0.6, 1.6, 0), lookTo: ['ich', 'du'], time: 4, shake: { strength: 0.6, time: 3.4 } }, sound: { name: 'scene.storm' }, particles: { kind: 'staub', at: bei(0, 0, 0), radius: 5, count: 80, color: [140, 146, 166], size: 1.5 } },
    { say: HERR, text: 'Zwei. Ihr seid wirklich zwei.', camera: { shot: 'nah', on: HERR }, light: { at: bei(-0.4, 1.8, 0), radius: 7, strength: 0.6, time: 1 } },
    // Er sinkt in sich zusammen, der Regen hört auf
    { camera: { shot: 'fahrt', from: bei(-6, 1.9, 5), to: bei(-7.6, 2.6, 6.4), look: bei(0, 1.6, 0), lookTo: bei(0, 2.4, -1), time: 5.5 }, gesture: { sturmwaechter: { kind: 'beruhigen', start: 0.3 } }, weather: { kind: 'storm', strength: 0, time: 4.6 }, sky: { hour: 19.7, time: 5 }, music: 'himmelsinseln',
      sound: { name: 'story.gift', start: 1.6, gain: 0.6 }, particles: { kind: 'funken', at: bei(0.8, 0, 0), radius: 2, count: 30, color: [200, 220, 255], start: 1.4 } },
    { say: HERR, text: 'Ich hielt den Sturm fest, damit die Krone schlafen kann. Jetzt darf er ziehen, und ich auch.', camera: { shot: 'fest', at: bei(-2.6, 2, 1.8), look: bei(1.1, 1.15, 0) }, weather: 'sun' },
    // Die Wand vor der Treppe löst sich
    { camera: { shot: 'fahrt', from: bei(-3.4, 2.4, 1.8), to: bei(-1.2, 2.6, 0.6), look: bei(1, 1.4, -5), lookTo: bei(1, 4, -9), time: 5 }, build: { wand: { time: 2.6, start: 0.6, order: 'oben' } }, face: { ich: 0, du: 0, sturmwaechter: { to: 0, time: 1.2 } }, sound: { name: 'story.solve', start: 0.5 },
      particles: { kind: 'staub', at: bei(1, 0, -5), radius: 3, count: 80, color: [170, 176, 196], size: 1.6, start: 0.5, time: 2.4 } },
    { say: HERR, text: 'Geht hinauf. Sie wartet länger auf euch, als ihr sie sucht.', camera: { shot: 'fest', at: bei(-2.4, 1.9, -1.7), look: bei(1.1, 1.15, 0) }, face: { sturmwaechter: ['ich', 'du'], ich: HERR, du: HERR } },
    { camera: { shot: 'fahrt', from: bei(-0.9, 1.8, -3.4), to: bei(-1.4, 1.7, -2.9), look: ['ich', 'du'], time: 3.4 }, move: { ich: { to: bei(-1.4, 0, 0), time: 0.8, face: 0 }, du: { to: bei(-2.5, 0, 0), time: 0.8, face: 0 } }, gesture: { ich: { kind: 'nod', start: 1.7 }, du: { kind: 'nod', start: 2 } }, face: { ich: 'du', du: 'ich' } },
  ],
};
