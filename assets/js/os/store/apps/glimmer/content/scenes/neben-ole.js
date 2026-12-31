// neben-ole.js — Glimmertal: Ein Licht am Steg (S33), Schluss von Oles Nebengeschichte. Format: technik.md 17.2.
//
// Nebel vor Sonnenaufgang über dem versunkenen Dorf. Die Szene lebt von Stille: keine Musik, lange Bilder, wenige Worte. Einmal zuckt die Schnur,
// das war das Wasser. Dann zuckt sie zweimal. Die neue Laterne steht am Stegende, wo das Dorf
// sie am nächsten Morgen baut (content/people/builds.js, G14). Beide bleiben im Spiel, wo sie sind (cast ohne at).

const at = (x, y, z) => ['spiegelsee/waechter', [x, y, z]];
const P = -1.2, SCHWIMMER = at(-3.5, -1.94, P);                              // Oles Platz am Rand des Stegs, davor die Dächer unter Wasser
const nebel = { kind: 'nebel', at: at(-6, -1.6, P), radius: 11, count: 60 };
const WASSER = { shot: 'fest', at: at(-1.55, 1.2, P + 2.3), look: at(-3.4, -1.7, P + 0.2) };
const GESICHT = { shot: 'fest', at: at(-3.3, 1.15, P + 0.95), look: at(-1.2, 0.8, P + 0.1) };

export default {
  id: 'neben.ole', name: 'Ein Licht am Steg', place: 'lindhain', after: { side: 'ole' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: {}, du: {}, ole: { at: at(-1.1, 0, P) } },
  sky: { hour: 5.55 }, weather: 'fog', music: 'still',
  blocks: { licht: { at: 'spiegelsee/waechter', cells: [[-1, 0, 3, 'block.log'], [-1, 1, 3, 'block.lantern']] } },
  props: { angel: { kind: 'angel', at: at(-1.35, 0.72, P), yaw: 82, tie: SCHWIMMER } },
  beats: [
    { show: { ole: { at: at(-1.1, 0, P), face: 90 }, ich: { at: at(-1.1, 0, P - 1.3), face: 90 }, du: { at: at(-1.1, 0, P + 1.3), face: 90 } }, gesture: { ich: 'sit', du: 'sit', ole: 'sit' }, particles: nebel,
      camera: { shot: 'fahrt', from: at(-10, 1.4, P + 4.6), to: at(-7, 0.4, P + 3.4), look: at(-1.2, 0.7, P + 0.2), time: 6, ease: 'aus' } },
    { say: 'ole', text: 'Jetzt ganz still. Auch die Zehen.', camera: GESICHT, particles: nebel },
    // Nichts. Dann einmal, und Ole rührt sich nicht: das Wasser
    { camera: WASSER, particles: nebel, time: 3.4 },
    { camera: [{ ...WASSER, time: 1.8 }, { shot: 'fest', at: at(-5.2, 0.9, P + 0.2), look: at(-1.2, 0.7, P), time: 2.8 }], particles: nebel, props: { angel: { mode: 'zucken', count: 1 } }, face: { ich: { to: 'ole', start: 2.2 }, du: { to: 'ole', start: 2.5 } } },
    // Langes Warten
    { camera: { shot: 'fahrt', from: at(3.4, 2.5, P + 1.6), to: at(3.4, 2.4, P + 0.8), look: at(-3, 0.2, P - 0.6), time: 5, ease: 'gleich' }, face: { ich: 90, du: 90 }, props: { angel: { mode: 'ruhe' } }, particles: nebel },
    // Zweimal, und tief unten die Glocke
    { camera: WASSER, particles: nebel, props: { angel: { mode: 'zucken', count: 2 } }, sound: { name: 'scene.deepbell', start: 1.6, gain: 0.5 }, time: 3.8 },
    { say: 'ole', text: 'Das war nicht das Wasser.', camera: GESICHT, props: { angel: { mode: 'ruhe' } }, face: { ich: 'ole', du: 'ole' }, particles: nebel },
    { say: 'ole', text: 'Sie hat gemerkt, dass hier wieder ein Licht brennt.', camera: { shot: 'fahrt', from: at(-6.4, 0.3, P + 3), to: at(-11.5, 3.6, P + 5.4), look: at(-1.2, 0.8, P + 0.5), time: 8, ease: 'an' }, face: { ich: 90, du: 90, ole: 90 },
      sound: { name: 'scene.deepbell', start: 4, gain: 0.3 }, particles: nebel },
  ],
};
