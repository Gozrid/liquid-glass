// altwald-bruecke.js — Glimmertal: Die Brücke (S09), nach altwald/bruecke. Format: technik.md 17.2.
//
// Die Planken setzen sich vom Hofufer aus nacheinander über die Schlucht, dann gehen beide hinüber. Die Kapitelregel legt Planken nur in leere
// Zellen. Hat jemand die Schlucht vorher selbst überbaut, bleibt das Eigene im Bild stehen (only) und nur die Lücken schließen sich.
import { ALTWALD_BRIDGE_OFFSETS } from '../places/altwald.js';

const ost = (x, y, z) => ['bruecke', [x, y, z]];
const west = (x, y, z) => ['schrein', [x, y, z]];
const BEIDE = [['ich', 'du'], [0, 1.15, 0]];

export default {
  id: 'altwald.bruecke', name: 'Die Brücke', place: 'altwald', after: { chapter: 'altwald', step: 'bruecke' }, start: 'blende', alone: true,
  cast: { ich: { at: ost(-1.6, 0, -0.65), face: 90, hold: 'block.plank' }, du: { at: ost(-1.6, 0, 0.65), face: 90, hold: 'block.plank' } },
  music: 'altwald',
  blocks: { bruecke: { at: 'bruecke', cells: ALTWALD_BRIDGE_OFFSETS.map((c) => [...c]), show: 'block.air', only: 'block.plank' } },
  beats: [
    // Beide an der Kante, vor ihnen die Lücke
    { camera: { shot: 'fahrt', from: ost(-7.4, 2.9, 1.2), to: ost(-6.6, 2.3, 0.8), look: BEIDE, time: 3 }, gesture: { ich: { kind: 'nod', start: 1.2 }, du: { kind: 'nod', start: 1.6 } }, face: { ich: { to: 'du', start: 0.5 }, du: { to: 'ich', start: 0.8 } } },
    // Planke für Planke, vom Hofufer hinüber
    { camera: [{ shot: 'fahrt', from: ost(-3.2, 2.6, 6.8), to: ost(-4.4, 2.2, 6.2), look: ost(-3.2, -0.2, 0), lookTo: ost(-4.2, -0.2, 0), time: 3 }, { shot: 'fahrt', from: ost(-4.6, -3.6, 4.6), to: ost(-3.8, -3.1, 4.2), look: ost(-4, -0.4, 0), time: 2.8 }],
      hold: { ich: null, du: null }, gesture: { ich: 'kneel', du: { kind: 'kneel', start: 0.2 } }, face: { ich: 90, du: 90 }, build: { bruecke: { start: 0.7, time: 4.6, order: 'zurueck', sound: 'block.set' } },
      particles: { kind: 'staub', at: ost(-4, -0.2, 0), radius: 1.6, start: 0.8, time: 4.4, count: 20, size: 0.6 } },
    // Hinüber
    { camera: { shot: 'fahrt', from: ost(-5.2, 2.3, 4.2), to: ost(-10.2, 2, 3.4), look: BEIDE, time: 3.6 }, gesture: { ich: null, du: null }, move: { ich: { to: west(3.2, 0, -0.65), speed: 2.2, start: 0.3 }, du: { to: west(3.2, 0, 0.65), speed: 2.15, start: 0.5 } } },
    { text: '{Fünf Planken von dir, fünf von &.|Zehn Planken, vier Hände.} Die Brücke trägt.', camera: { shot: 'fahrt', from: west(-1.6, 2.1, 0.7), to: west(-0.8, 1.9, 0.5), look: [['ich', 'du'], [0, 0.7, 0]], time: 4 },
      face: { ich: { to: 'du', start: 0.2 }, du: { to: 'ich', start: 0.4 } }, gesture: { ich: { kind: 'laugh', start: 0.9 }, du: { kind: 'thumbs', start: 0.7 } }, sound: { name: 'story.step', start: 0.4, gain: 0.5 } },
  ],
};
