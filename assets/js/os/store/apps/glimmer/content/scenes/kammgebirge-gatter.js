// kammgebirge-gatter.js — Glimmertal: Das Gatter (S16), nach kammgebirge/winde. Format: technik.md 17.2.
//
// Eine hält die Winde, die andere geht durchs offene Gatter und löst dahinter das Gegengewicht (G2). Es sinkt Stufe um Stufe aus der Decke der
// Halle, dann bleibt das Gatter von selbst offen, und die erste darf loslassen. Am Schluss der erste Blick in die Halle. Das Gewicht gibt es nur
// im Bild. swap stellt jede an ihre wirkliche Station.
import { FELS } from './kammgebirge-herz.js';

const winde = (x, y, z) => ['winde', [x, y, z]];                           // Gatter bei z 2, die Halle beginnt bei z 4
const last = (x, y, z) => ['gegengewicht', [x, y, z]];
const halle = (x, y, z) => ['waechter', [x, y, z]];
/** Das Gewicht: ein Steinpfeiler, der Stufe um Stufe aus der Decke sinkt. */
const stufe = (y) => ({ at: 'gegengewicht', cells: [[0, y, 2]], show: 'block.air' });
const SINKT = { to: 'block.stone_brick', sound: 'block.set' };

export default {
  id: 'kammgebirge.gatter', name: 'Das Gatter', place: 'kammgebirge', after: { chapter: 'kammgebirge', step: 'winde' }, start: 'blende', end: 'blende', swap: true,
  cast: { ich: { at: 'winde', face: winde(2, 0, 0), gesture: 'carry' }, du: { at: 'gegengewicht', face: last(-1, 0, 0) }, steinwaechter: { at: 'waechter', face: 0, gesture: 'schlafen' } },
  music: 'still',
  blocks: { fels: { at: 'waechter', cells: FELS }, gewicht: { at: 'gegengewicht', cells: [[0, 5, 2], [0, 4, 2], [0, 3, 2]], show: 'block.stone_brick' }, tief2: stufe(2), tief1: stufe(1), tief0: stufe(0) },
  beats: [
    // Eine hält, die andere geht durch
    { camera: { shot: 'fahrt', from: winde(-3.4, 2, -1.7), to: winde(-2.9, 1.9, -1.6), look: winde(0.3, 0.9, 1), time: 4 }, show: { du: winde(-1, 0, 0.9) }, move: { du: { to: winde(-0.4, 0, 5), start: 0.5, speed: 1.5 } }, sound: { name: 'scene.rock', start: 0.3, gain: 0.3, at: winde(0, 1, 2) } },
    // Hinter dem Gatter: das Rad am Gegengewicht
    { camera: { shot: 'fahrt', from: last(3.6, 2, -1.3), to: last(3.3, 1.9, -1.2), look: last(-0.1, 1.4, 1), time: 3, shake: { strength: 0.25, start: 1.3 } }, show: { du: { at: 'gegengewicht', face: last(-1, 0, 0) } }, gesture: { du: { kind: 'carry', start: 0.3 } }, build: { tief2: { ...SINKT, start: 1.3 } },
      particles: { kind: 'staub', at: last(0, 2, 2), radius: 0.5, start: 1.3, time: 1.2, size: 0.6 }, sound: { name: 'scene.rock', start: 1.1, gain: 0.4 } },
    // Vorn zittert das Rad, sie hält fest
    { camera: { shot: 'fahrt', from: winde(-1.9, 1.7, -1.5), to: winde(-1.6, 1.6, -1.4), look: winde(0.9, 0.9, 0), time: 2.2, shake: { strength: 0.35, start: 0.3 } }, particles: { kind: 'staub', at: winde(0, 2.2, 1.6), radius: 1, start: 0.4, time: 1.4 }, sound: { name: 'scene.rock', start: 0.3, gain: 0.3 } },
    // Das Gewicht setzt auf
    { camera: { shot: 'fahrt', from: last(3.3, 1.9, -1.2), to: last(3.6, 2, -1.3), look: last(-0.1, 1, 1.2), time: 2.6, shake: { strength: 0.7, start: 1.2 } }, build: { tief1: { ...SINKT, start: 0.6 }, tief0: { ...SINKT, start: 1.2, sound: 'scene.rock' } }, gesture: { du: { kind: 'startle', start: 1.3 } },
      particles: { kind: 'staub', at: last(0, 0, 2), radius: 1.2, start: 1.2, time: 1.2 } },
    // Sie lässt los, und das Gatter bleibt offen
    { camera: { shot: 'fahrt', from: halle(0.2, 1.5, -1.9), to: halle(0, 1.5, -2.2), look: halle(0, 1.2, -6), time: 4 }, light: { at: winde(0, 1.8, 1.4), radius: 7, strength: 0.8, start: 0.5, time: 1 }, sound: { name: 'story.step', start: 1, gain: 0.7 },
      show: { du: winde(-1, 0, 3.4) }, gesture: { ich: null, du: null }, face: { ich: 180, du: { to: 'ich', time: 0.3 } }, move: { ich: { to: winde(0.75, 0, 2.2), start: 1, speed: 1.5 } } },
    // Der erste Blick hinein
    { text: 'Das Gatter bleibt offen. Und in der Halle dahinter atmet der Fels.', camera: { shot: 'fahrt', from: winde(0, 1.75, 0.1), to: winde(0, 1.65, 1.8), look: halle(0, 1, -0.5), time: 5 }, show: { ich: { at: winde(1.1, 0, 3.2), face: 180 }, du: { at: winde(-1.1, 0, 3.2), face: 180 } },
      light: { at: halle(0, 2.2, -2.2), radius: 7, strength: 0.75, time: 2.4 }, sound: [{ name: 'scene.rock', start: 1.2, gain: 0.3 }, { name: 'scene.rock', start: 3.6, gain: 0.2 }] },
  ],
};
