// neben-fabius.js — Glimmertal: Ein Licht für den Wagen (S41), Schluss von Fabius' Nebengeschichte. Format: technik.md 17.2.
//
// Fabius hängt die Laterne an den Wagen, will nie wieder etwas erzählen müssen, fährt durch das Südtor in die Nacht und erzählt im Regen
// am Pass dann doch. Den Wagen gibt es nur im Bild.

import { LINDEN } from '../people/builds.js';

const at = (x, y, z) => ['spawn.1', [x, y, z]];
const pass = (x, y, z) => ['kammgebirge/eingang', [x, y, z]];
const HAKEN = at(0.5, 1.85, -3.56), HINTER = [0, 0, -2.62], LICHT = ['fabius', [-0.5, 1.85, -1.2]];

export default {
  id: 'neben.fabius', name: 'Ein Licht für den Wagen', place: 'lindhain', after: { side: 'fabius' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: at(-1.5, 0, -5), face: HAKEN }, du: { at: at(-1.8, 0, -2), face: HAKEN }, fabius: { at: at(-0.15, 0, -2.9), face: at(0.4, 0, -3.5), hold: 'block.lantern', gesture: 'lift' } },
  sky: { hour: 20.4 }, weather: 'sun', music: 'lindhain',
  blocks: { ...LINDEN },                                                     // stehen Jorins Linden schon, blickt die Kamera erst zwischen ihnen hindurch
  props: { wagen: { kind: 'wagen', at: at(1, 0, -5), yaw: 180 } },
  beats: [
    { camera: { shot: 'fahrt', from: at(-4.6, 2.1, -4), to: at(-3.7, 1.9, -3.9), look: at(0, 1.45, -3.4), time: 3 }, light: { at: ['fabius', [0.2, 1.9, -0.3]], radius: 6, strength: 0.7 } },
    { say: 'fabius', text: 'Seht ihr? Ab heute muss ich gar nichts mehr erzählen. Ich zeige einfach nach vorn.', camera: { shot: 'fahrt', from: at(-3.1, 1.75, -4), to: at(-2.7, 1.75, -3.9), look: at(0, 1.5, -3.25), time: 4 }, hold: { fabius: null }, gesture: { fabius: null }, face: { fabius: { to: ['ich', 'du'], start: 0.5 } },
      props: { wagen: { glow: 1 } }, light: { at: HAKEN, radius: 8, strength: 0.95, time: 0.4 }, sound: { name: 'block.set' } },
    // Durch das Südtor in die Nacht
    { camera: { shot: 'fahrt', from: at(1.3, 2.5, -10.2), to: at(1.3, 2.2, -8.6), look: at(1, 1.1, -1), lookTo: at(1, 1.1, 4), time: 6.5 }, show: { fabius: { at: at(1, 0, -3.4), face: 180 }, ich: { at: at(-0.2, 0, -5.2), face: 180 }, du: { at: at(2.2, 0, -4.4), face: 180 } }, move: { fabius: { to: at(1, 0, 5.6), speed: 1.45 } },
      build: Object.fromEntries(Object.keys(LINDEN).map((id) => [id, { order: 'zugleich' }])), gesture: { fabius: 'carry', ich: { kind: 'wave', start: 1.6 }, du: { kind: 'wave', start: 2 } }, props: { wagen: { at: ['fabius', HINTER] } }, light: { at: LICHT, radius: 8, strength: 0.95 }, sky: { hour: 21.8, time: 6 } },
    // Am Pass, im Regen, allein
    { say: 'fabius', text: 'Also, das war so: Da kam ein Ballon über die Berge, und darin saßen {@ und &|zwei} …', camera: { shot: 'fahrt', from: pass(3.8, 1.5, 0.5), to: pass(4.6, 1.7, 0.3), look: pass(-4, 1.6, -0.9), lookTo: pass(0, 1.5, -0.9), time: 7 }, weather: 'rain', music: 'kammgebirge',
      show: { fabius: { at: pass(-6.6, 0, -1), face: -90 } }, move: { fabius: { to: pass(0.6, 0, -1), speed: 1.1 } }, gesture: { fabius: 'carry' }, sky: { hour: 22.6 }, props: { wagen: { at: ['fabius', [-2.62, 0, 0]], yaw: -90 } }, light: [{ at: ['fabius', [-1.2, 1.85, 0.5]], radius: 10, strength: 1 }, { at: ['fabius', [1, 1.8, 0.4]], radius: 5, strength: 0.6 }] },
  ],
};
