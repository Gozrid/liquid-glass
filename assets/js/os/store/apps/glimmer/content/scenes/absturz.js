// absturz.js — Glimmertal: Absturz (S04), der Beginn jeder neuen Welt. Format: technik.md 17.2.
//
// Morgen über den Wolken: Der Glimmstein trägt den Ballon. Die Wolken geben ein Tal frei, der Stein flackert und erlischt, der Ballon trudelt
// bis vor den Hof Weidenhang. Beide sitzen neben dem Wrack, der Stein leuchtet wieder. Weite Blicke nur kurz und mit Wolken davor: Das Spiel
// zeichnet etwa sechs Teilstücke weit. Der reparierte Ballon auf der Wiese fehlt im Bild, sonst gäbe es zwei.
import { VALLEY_BALLOON_GONE } from '../places/himmelsinseln.js';

const H = 'spawn.1';                                                      // alle Stellen zählen von hier: Hof, Boden auf y 20
const at = (x, y, z) => [H, [x, y, z]];
const HOCH = at(3, 68, 13);                                               // über den Wolken
const TAL = at(10, 34, 38);                                               // unter den Wolken, Blick aufs Tal
const WRACK = at(5.4, 0, 3.4);
const auf = ([h, p], x, y, z) => [h, [p[0] + x, p[1] + y, p[2] + z]];

const STEIN = [0, 1.32, -0.62];                                         // auf dem vorderen Rand des Korbs
const wolken = (ort, count, radius, size = 4) => ({ kind: 'wolken', at: ort, radius, count, size });

const NAH = { shot: 'fest', at: auf(TAL, 0.7, 2.1, -3.1), look: auf(TAL, 0, 1.5, 0) };

export default {
  id: 'prolog.absturz', name: 'Absturz', place: 'weidenhang', after: { world: 'neu' }, order: -10, start: 'blende', end: 'weich', alone: true, wide: true,
  cast: { ich: { at: 'spawn.1', face: WRACK, free: true }, du: { at: 'spawn.2', face: WRACK, free: true } },
  sky: { hour: 6.9 }, weather: 'sun', music: 'himmelsinseln',
  blocks: { wiese: { at: 'himmelsinseln/korb-tal', cells: VALLEY_BALLOON_GONE.map((c) => [...c]), show: 'block.air' } },
  props: { ballon: { kind: 'ballon', at: HOCH, riders: ['ich', 'du'] }, stein: { kind: 'glimmstein', at: auf(HOCH, ...STEIN), size: 0.46, glow: 1.1, turn: 14 } },
  beats: [
    // Über den Wolken
    { camera: { shot: 'fahrt', from: auf(HOCH, 15, 5, -17), to: auf(HOCH, 6, 3.4, -8.5), look: auf(HOCH, 0, 3.6, 0), lookTo: auf(HOCH, 0, 2.6, 0), time: 6.5, ease: 'sanft' },
      face: { ich: 0, du: 0 }, title: { text: 'Glimmertal', start: 1, time: 4.6, low: true }, particles: wolken(auf(HOCH, 0, -8, 0), 90, 46), sound: { name: 'balloon', start: 0.6, gain: 0.5 } },
    // Nah: beide im Korb, der Stein zwischen ihnen
    { text: 'Seit Tagen trägt euch der Glimmstein über die Wolken.', camera: { shot: 'fahrt', from: auf(HOCH, 1, 2.1, -4.6), to: auf(HOCH, 0.15, 1.9, -3.9), look: auf(HOCH, 0, 1.45, 0), time: 4 },
      face: { ich: { to: 'du', start: 1 }, du: { to: 'ich', start: 1.4 } }, gesture: { ich: { kind: 'nod', start: 1.8 }, du: { kind: 'wave', start: 0.4 } },
      particles: wolken(auf(HOCH, 0, -15, 10), 80, 46), light: { at: auf(HOCH, 0, 1.5, -0.7), radius: 4, strength: 0.8 } },
    // Die Wolken geben das Tal frei
    { text: 'Dann liegt ein Tal unter euch, das auf keiner Karte steht.', camera: { shot: 'fahrt', from: auf(TAL, 1, 13, 17), to: auf(TAL, -1.5, 9, 12.5), look: auf(TAL, -3, -1, -8), lookTo: auf(TAL, -4, -8, -22), time: 5 },
      face: { ich: 0, du: 0 }, gesture: { ich: { kind: 'nod', start: 2 }, du: null }, props: { ballon: { at: TAL }, stein: { at: auf(TAL, ...STEIN) } },
      particles: wolken(auf(TAL, -8, 9, -18), 14, 32, 3), light: { at: auf(TAL, 0, 1.5, -0.7), radius: 4, strength: 0.8 } },
    // Der Stein flackert und erlischt
    { camera: { ...NAH, shake: { strength: 0.35, time: 0.5 } }, props: { stein: { glow: 0.2 } }, face: { ich: 0, du: 0 }, gesture: { ich: null }, music: 'still', sound: { name: 'story.strike', gain: 0.6 }, light: { at: auf(TAL, 0, 1.5, -0.7), radius: 4, strength: 0.1 }, time: 0.45 },
    { camera: NAH, props: { stein: { glow: 1.2 } }, light: { at: auf(TAL, 0, 1.5, -0.7), radius: 4, strength: 0.9 }, time: 0.4 },
    { camera: { ...NAH, shake: { strength: 0.6, start: 0.3, time: 1.4 } }, props: { stein: { glow: 0.02 } }, gesture: { ich: { kind: 'startle', start: 0.4 }, du: { kind: 'startle', start: 0.55 } },
      light: { at: auf(TAL, 0, 1.5, -0.7), radius: 4, strength: 0 }, sound: { name: 'scene.storm', start: 0.4 }, time: 1.9 },
    // Trudeln: erst neben dem Ballon, dann vom Hof aus
    { camera: { shot: 'folgen', on: 'ich', offset: [7, 4.5, 9], look: ['ich', [0, 1.6, 0]], free: true, shake: { strength: 0.5, time: 2.6 } }, gesture: { ich: 'startle', du: 'startle' },
      props: { ballon: { mode: 'trudeln', to: at(9, 13, 15), time: 2.5, ease: 'an' }, stein: { at: auf(TAL, ...STEIN), to: at(9, 14.3, 14.4), time: 2.5, ease: 'an' } }, particles: wolken(auf(TAL, 0, -8, -10), 12, 26, 3) },
    { camera: { shot: 'fest', at: at(-3, 1.6, 6.5), look: at(7, 6.4, 5), shake: { strength: 1, start: 1.4, time: 0.8 }, time: 1.8 }, props: { ballon: { at: at(17, 16, 10), to: WRACK, time: 1.55, ease: 'gleich' }, stein: { at: at(17, 17.3, 9.4), to: auf(WRACK, 0, 1.3, -0.6), time: 1.55, ease: 'gleich' } },
      sound: { name: 'scene.crash', start: 1.45 }, fade: { to: 'weiss', start: 1.4, time: 0.4 } },
    // Aufschlag
    { camera: { shot: 'fest', at: at(1, 3, 11.5), look: at(2.4, 0.8, 1.5), shake: { strength: 0.8, time: 1.2 }, time: 2.8 }, sky: null, weather: null,
      props: { ballon: { at: WRACK, mode: 'liegen', yaw: 24, riders: [] }, stein: { at: at(1, 0.4, 0.9), size: 0.7, glow: 0.15 } }, show: { ich: 'spawn.1', du: 'spawn.2' }, face: { ich: WRACK, du: WRACK }, gesture: { ich: 'sit', du: 'sit' },
      particles: [{ kind: 'staub', at: WRACK, radius: 4, count: 80, size: 2.6, time: 2.4 }, { kind: 'splitter', at: WRACK, count: 44, color: [150, 108, 60], size: 1.5, time: 1.6 }], sound: { name: 'scene.rock', start: 0.4, gain: 0.35 } },
    // Beide sitzen im Gras. Der Stein leuchtet wieder, sie sehen sich an und lachen
    { camera: { shot: 'fahrt', from: at(1.2, 1.5, 5.6), to: at(1, 1.9, 5), look: at(1, 0.8, 0), time: 5 }, music: 'ort', face: { ich: 'du', du: 'ich' }, props: { stein: { glow: 1.1 } }, light: { at: at(1, 0.6, 0.9), radius: 6, strength: 0.9, time: 1.2 },
      gesture: { ich: { kind: 'laugh', start: 2 }, du: { kind: 'laugh', start: 2.4 } }, particles: { kind: 'funken', at: at(1, 0.4, 0.9), radius: 0.9, count: 24 }, sound: { name: 'story.step', start: 0.5, gain: 0.7 } },
  ],
};
