// kammgebirge-gatter.js — Glimmertal: Das Gatter (S16), nach kammgebirge/winde. Format: technik.md 17.2.
//
// Schnitte zwischen den beiden Stationen und dem Gatter: Jede zieht an ihrem Ende, Reihe um Reihe geht es auf. Am Schluss der erste Blick in
// die Halle. In der Welt ist das Gatter schon offen, die Stämme und das Gewicht gibt es nur im Bild. swap stellt jede an ihre wirkliche Station.
import { KAMMGEBIRGE_GATE } from '../places/kammgebirge.js';
import { FELS } from './kammgebirge-herz.js';

const winde = (x, y, z) => ['winde', [x, y, z]];
const last = (x, y, z) => ['gegengewicht', [x, y, z]];
const halle = (x, y, z) => ['waechter', [x, y, z]];
const reihe = (y) => ({ at: 'winde', cells: KAMMGEBIRGE_GATE.filter((c) => c[1] === y).map((c) => [...c]), show: 'block.log' });
/** Das Gewicht: ein Steinpfeiler, der Stufe um Stufe aus der Decke sinkt. */
const stufe = (y) => ({ at: 'gegengewicht', cells: [[1, y, 1]], show: 'block.air' });

export default {
  id: 'kammgebirge.gatter', name: 'Das Gatter', place: 'kammgebirge', after: { chapter: 'kammgebirge', step: 'winde' }, start: 'blende', end: 'blende', swap: true,
  cast: { ich: { at: 'winde', face: winde(0, 0, 2), gesture: 'carry' }, du: { at: 'gegengewicht', face: last(2, 0, 1), gesture: 'lift' }, steinwaechter: { at: 'waechter', face: 0, gesture: 'schlafen' } },
  music: 'still',
  blocks: { unten: reihe(0), oben: reihe(1), fels: { at: 'waechter', cells: FELS }, gewicht: { at: 'gegengewicht', cells: [[1, 3, 1]], show: 'block.stone_brick' }, tief2: stufe(2), tief1: stufe(1), tief0: stufe(0) },
  beats: [
    // Eine vorn an der Winde, eine hinten am Gewicht
    { camera: { shot: 'fahrt', from: winde(2.3, 1.7, -1.9), to: winde(2.1, 1.6, -1.7), look: winde(-1.4, 1, -0.1), time: 3 } },
    // Das Gewicht sinkt
    { camera: { shot: 'fahrt', from: last(2.4, 1.6, -1), to: last(2.25, 1.6, -1), look: last(0.35, 1.3, 0.45), time: 2.4, shake: { strength: 0.25, start: 0.9 } }, gesture: { du: { kind: 'kneel', start: 0.4 } }, build: { tief2: { to: 'block.stone_brick', start: 0.9, sound: 'block.set' } }, sound: { name: 'scene.rock', start: 0.8, gain: 0.4 },
      particles: { kind: 'staub', at: last(1, 1.6, 1), radius: 0.5, start: 0.9, time: 1.2, size: 0.6 } },
    // Die untere Reihe geht auf, von der Halle aus gesehen
    { camera: { shot: 'fahrt', from: halle(0.4, 1.4, -1.6), to: halle(0.2, 1.4, -1.9), look: halle(0, 1.1, -5), time: 2.8, shake: { strength: 0.4, start: 0.6 } }, gesture: { du: 'lift' }, build: { unten: { start: 0.6, time: 1.2, order: 'mitte', sound: 'block.remove' } }, light: { at: winde(0, 0.9, 0.9), radius: 6, strength: 0.6, start: 0.9, time: 0.8 },
      particles: { kind: 'staub', at: winde(0, 1.6, 2), radius: 1.2, start: 0.6, time: 1.6 }, sound: { name: 'scene.rock', start: 0.5, gain: 0.4 } },
    // Noch ein Zug, das Gewicht setzt auf
    { camera: { shot: 'fahrt', from: last(2.25, 1.6, -1), to: last(2.4, 1.6, -1), look: last(0.35, 1.2, 0.45), time: 2.4, shake: { strength: 0.7, start: 1.3 } }, gesture: { du: { kind: 'kneel', start: 0.5 } }, build: { tief1: { to: 'block.stone_brick', start: 0.8, sound: 'block.set' }, tief0: { to: 'block.stone_brick', start: 1.3, sound: 'scene.rock' } },
      particles: { kind: 'staub', at: last(1, 0, 1), radius: 1.2, start: 1.3, time: 1.1 } },
    // Die obere Reihe, dahinter stehen beide im Licht
    { camera: { shot: 'fahrt', from: halle(0.2, 1.4, -1.9), to: halle(0, 1.5, -2.2), look: halle(0, 1.3, -5), time: 3.6 }, build: { oben: { start: 0.2, time: 1, order: 'mitte', sound: 'block.remove' } }, light: { at: winde(0, 1.8, 1.4), radius: 7, strength: 0.8, start: 0.3, time: 1 }, sound: { name: 'story.step', start: 1.1, gain: 0.7 },
      show: { du: winde(-3, 0, -0.6) }, move: { ich: { to: winde(0.75, 0, 0.6), start: 1.2 }, du: { to: winde(-0.75, 0, 0.6), start: 0.4 } }, face: { ich: 180, du: 180 }, gesture: { ich: null, du: null } },
    // Der erste Blick hinein
    { text: 'Dahinter liegt eine Halle. Und darin atmet der Fels.', camera: { shot: 'fahrt', from: winde(0, 1.75, 0.1), to: winde(0, 1.65, 1.8), look: halle(0, 1, -0.5), time: 5 }, light: { at: halle(0, 2.2, -2.2), radius: 7, strength: 0.75, time: 2.4 }, sound: [{ name: 'scene.rock', start: 1.2, gain: 0.3 }, { name: 'scene.rock', start: 3.6, gain: 0.2 }] },
  ],
};
