// finale-windharfen.js — Glimmertal: Die Windharfen (S21), nach finale/inseln. Format: technik.md 17.2.
//
// Der dritte Akkord (G2): Beide Harfen klingen, ihr Klang läuft als Licht zur letzten Reihe der Sturmwand und treibt sie vom Steg. Die oberen
// Reihen haben die ersten beiden Akkorde im Spiel schon gelöst, im Bild steht deshalb nur noch die unterste. Dahinter wartet der Sturmwächter (S22 folgt
// unmittelbar). Die Szene nennt das Rätsel nicht im Einzelnen. Beide stehen in der Welt 28 Blöcke auseinander. Der Platz in cast liegt
// deshalb auf der Insel dazwischen, damit das Spiel niemanden versetzt, und der erste Abschnitt stellt sie an ihre Harfen.
import { CROWN_LEAVES, STORM_WALL_A, STORM_WALL_B } from '../places/himmelsinseln.js';

const nord = (x, y, z) => ['harfe-nord', [x, y, z]], sued = (x, y, z) => ['harfe-sued', [x, y, z]];
const UNTEN = Math.min(...STORM_WALL_A.map((c) => c[1])), REST = STORM_WALL_A.filter((c) => c[1] === UNTEN);
const WAND = nord(6.5, UNTEN + 0.5, 14);                                   // Mitte der letzten Reihe auf dem Steg
const KLANG = [150, 210, 255];

export default {
  id: 'finale.windharfen', name: 'Die Windharfen', place: 'himmelsinseln', after: { chapter: 'finale', step: 'inseln' }, start: 'blende', end: 'blende', alone: true,
  cast: { eins: { at: nord(0, -1, 12), face: 0 }, zwei: { at: nord(0, -1, 15), face: 180 }, sturmwaechter: { at: ['waechter', [0.8, 0, 0]], face: 90, gesture: 'schlafen' } },
  sky: { hour: 18.9 }, weather: { kind: 'storm', strength: 0.8 }, music: 'still',
  blocks: { krone: { at: 'herz', cells: CROWN_LEAVES.map((c) => [...c]), show: 'block.crown_dim' }, steg: { at: 'waechter', cells: STORM_WALL_B.map((c) => [...c]), show: 'block.storm' }, wand: { at: 'harfe-nord', cells: REST.map((c) => [...c]), show: 'block.storm' } },
  beats: [
    // Was vom Sturm noch auf dem Steg liegt
    { camera: { shot: 'fahrt', from: nord(-3, 2.6, 12), to: nord(-0.6, 1.8, 13), look: WAND, time: 3.4, shake: { strength: 0.25, start: 0.6, time: 2 } }, show: { eins: { at: 'harfe-nord', face: 0 }, zwei: { at: 'harfe-sued', face: 180 } },
      sound: { name: 'scene.storm', gain: 0.9 }, particles: { kind: 'staub', at: WAND, radius: 2.4, count: 60, color: [120, 124, 140], size: 1.5 } },
    // Eine Harfe, dann die andere
    { camera: { shot: 'fahrt', from: nord(3.6, 1.4, 1.8), to: nord(2.9, 1.2, 1.3), look: nord(-0.1, 1.2, -1.2), time: 2.8 }, gesture: { eins: { kind: 'come', start: 0.2 } }, sound: { name: 'story.agree', start: 0.5 },
      light: { at: nord(0, 1.2, -1.4), radius: 6, strength: 0.9, start: 0.4, time: 0.5 }, particles: { kind: 'funken', at: nord(0, 0.1, -1.4), radius: 0.8, count: 26, color: KLANG, start: 0.4 } },
    { camera: { shot: 'fahrt', from: sued(3.6, 1.4, -1.8), to: sued(2.9, 1.2, -1.3), look: sued(-0.1, 1.2, 1.2), time: 2.8 }, gesture: { zwei: { kind: 'come', start: 0.2 } }, sound: { name: 'story.agree', start: 0.5 },
      light: { at: sued(0, 1.2, 1.4), radius: 6, strength: 0.9, start: 0.4, time: 0.5 }, particles: { kind: 'funken', at: sued(0, 0.1, 1.4), radius: 0.8, count: 26, color: KLANG, start: 0.4 } },
    // Der Klang läuft zusammen
    { text: 'Zwei Harfen klingen zusammen, und der Wind dreht sich.', camera: { shot: 'fahrt', from: nord(-6.5, 6.4, -9), to: nord(-5.2, 5.4, -7.6), look: nord(2, -1.8, 5), time: 5 }, sound: { name: 'thread.hold', start: 0.2 },
      props: { klangnord: { kind: 'lichtstrom', at: nord(0, 1.4, -1.6), via: [nord(3, 2.6, 5)], to: WAND, time: 2.6, color: KLANG, size: 0.8 }, klangsued: { kind: 'lichtstrom', at: sued(0, 1.4, 1.6), via: [sued(3, 2.6, -5)], to: WAND, time: 2.6, color: KLANG, size: 0.8 } },
      light: { at: WAND, radius: 9, strength: 0.8, start: 2.2, time: 0.8 } },
    // Die Wand weicht
    { camera: { shot: 'fahrt', from: nord(-0.6, 1.8, 13), to: nord(1.4, 1.9, 13.4), look: WAND, lookTo: nord(12, 1.2, 14), time: 3.8 }, build: { wand: { time: 2.8, start: 0.4, order: 'mitte' } }, sound: [{ name: 'story.solve', start: 0.3 }, { name: 'scene.storm', start: 0.6, gain: 0.7 }],
      props: { klangnord: null, klangsued: null }, particles: [{ kind: 'staub', at: WAND, radius: 3, count: 90, color: [150, 156, 176], size: 1.6, start: 0.3 }, { kind: 'funken', at: nord(6.5, -1, 14), radius: 2, count: 40, color: KLANG }] },
    // Der Steg ist frei, am Ende rührt sich etwas
    { camera: { shot: 'fahrt', from: nord(3, 1.9, 14), to: nord(7.4, 2.1, 14), look: ['sturmwaechter', [0, 2, 0]], time: 3.6 }, music: 'himmelsinseln', gesture: { sturmwaechter: { kind: 'erwachen', start: 1.6 } }, light: [], sound: { name: 'scene.rock', start: 1.6, gain: 0.4 } },
  ],
};
