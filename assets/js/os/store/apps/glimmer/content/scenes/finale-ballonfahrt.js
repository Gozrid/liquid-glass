// finale-ballonfahrt.js — Glimmertal: Ballonfahrt (S20), nach finale/aufstieg. Format: technik.md 17.2.
//
// Antwort auf den Absturz (S04): dieselbe Tageszeit, dieselbe Musik und über dem Tal dieselbe Einstellung wie damals, als der Stein erlosch.
// Diesmal leuchten seine Hälften, und der Ballon steigt durch die Wolken zu den Inseln. Weite Blicke nur mit Wolken davor.
// Spätere Fahrten laufen ohne Szene. Danach folgt der Schwenk über die Inseln (himmelsinseln.ankunft in gebiet.js).
import { BALLOON_REPAIR, CROWN_LEAVES, STORM_WALL_A, STORM_WALL_B, VALLEY_BALLOON_GONE } from '../places/himmelsinseln.js';

const auf = ([h, p], x, y, z) => [h, [p[0] + x, p[1] + y, p[2] + z]];
const WIESE = ['korb-tal', [0, 0, 0]];
const TAL = ['weidenhang/spawn.1', [10, 34, 38]];                          // wie in S04
const OBEN = ['korb-inseln', [-17, 4, 17]];                                // über den Wolken, vor den Inseln
const LANDUNG = ['korb-inseln', [0, 0, 0]];
const LINKS = [-0.35, 1.3, -0.72], RECHTS = [0.35, 1.3, -0.72];              // die Hälften, in den Händen der beiden

const wolken = (ort, count, radius, size = 4) => ({ kind: 'wolken', at: ort, radius, count, size });
const haelften = (ort, glow, more = {}) => ({
  links: { kind: 'glimmhaelfte', mode: 'links', size: 0.34, at: auf(ort, ...LINKS), glow, ...more }, rechts: { kind: 'glimmhaelfte', mode: 'rechts', size: 0.34, at: auf(ort, ...RECHTS), glow, ...more },
});

export default {
  id: 'finale.ballonfahrt', name: 'Ballonfahrt', place: 'himmelsinseln', after: { chapter: 'finale', step: 'aufstieg' }, start: 'blende', end: 'blende', alone: true, wide: true,
  cast: { ich: { at: 'korb-inseln', face: 0, free: true }, du: { at: 'korb-inseln', face: 0, free: true }, hedda: { at: ['korb-tal', [2, 0, 3.8]], face: 'korb-tal' } },
  sky: { hour: 7 }, weather: 'sun', music: 'himmelsinseln',
  // Auf der Wiese steht der geflickte Ballon als Blöcke. Im Bild fliegt er davon.
  blocks: { wiese: { at: 'korb-tal', cells: [...VALLEY_BALLOON_GONE, ...BALLOON_REPAIR.tears, ...BALLOON_REPAIR.gaps].map((c) => [...c]), show: 'block.air' },
    krone: { at: 'herz', cells: CROWN_LEAVES.map((c) => [...c]), show: 'block.crown_dim' },
    wand: { at: 'harfe-nord', cells: STORM_WALL_A.map((c) => [...c]), show: 'block.storm' }, steg: { at: 'waechter', cells: STORM_WALL_B.map((c) => [...c]), show: 'block.storm' } },
  props: { ballon: { kind: 'ballon', at: WIESE, riders: ['ich', 'du'] } },
  beats: [
    // Auf der Wiese: Hedda verabschiedet die beiden
    { camera: { shot: 'fahrt', from: ['korb-tal', [-3.4, 4, 13]], to: ['korb-tal', [-1.4, 2.2, 9.6]], look: ['korb-tal', [0.4, 4, 0]], lookTo: ['korb-tal', [1, 2.6, 0]], time: 4 }, face: { ich: 'hedda', du: 'hedda' },
      gesture: { hedda: { kind: 'wave', start: 1.2 }, ich: { kind: 'wave', start: 2 } }, sound: { name: 'balloon', start: 0.4, gain: 0.5 } },
    { say: 'hedda', text: 'Vier Risse, und jeder hält. Winkt mir von oben! Ich sehe euch nicht, aber ich winke zurück.', camera: { shot: 'nah', on: 'hedda' }, face: { hedda: 'ich' } },
    // Der Ballon hebt ab, erst nach Süden: Wo die Hülle aus Blöcken steht, ist kein Tageslicht
    { camera: { shot: 'fest', at: ['korb-tal', [-5, 1.6, 11.5]], look: ['ich', [0, 3, 0]], free: true, time: 4.6 }, props: { ballon: { via: [['korb-tal', [0, 3.2, 5.6]]], to: ['korb-tal', [0.5, 13, 7]], time: 4.6, ease: 'an' } },
      gesture: { hedda: { kind: 'wave', start: 0.6 }, ich: { kind: 'wave', start: 1 }, du: { kind: 'wave', start: 1.4 } }, sound: { name: 'balloon', start: 0.1, gain: 0.9 }, particles: { kind: 'blaetter', at: ['korb-tal', [0, 0, 2]], radius: 4, count: 20, color: [120, 170, 90], time: 3 } },
    // Das Tal wird klein
    { text: 'Der Hof wird klein, dann das Dorf, dann das ganze Tal.', camera: { shot: 'fahrt', from: auf(TAL, -3, -1, 9), to: auf(TAL, 2, 15, 17), look: auf(TAL, 0, -13, -14), lookTo: auf(TAL, -3, -10, -14), time: 6.5 },
      props: { ballon: { at: auf(TAL, 0, -8, 0), to: TAL, time: 6, ease: 'aus' } }, face: { ich: 0, du: 0 }, hide: ['hedda'], particles: wolken(auf(TAL, -8, 7, -18), 12, 32, 3) },
    // Dieselbe Einstellung wie beim Absturz
    { text: 'Hier oben ist der Stein damals erloschen. Jetzt trägt jede Hälfte ihr eigenes Licht.', camera: { shot: 'fahrt', from: auf(TAL, 0.7, 2, -3.7), to: auf(TAL, 0.2, 1.85, -3.4), look: auf(TAL, 0, 0.9, 0), time: 4 },
      gesture: { ich: 'carry', du: 'carry' }, props: haelften(TAL, 1), light: { at: auf(TAL, 0, 1.6, -0.8), radius: 5, strength: 0.9, time: 1.2 }, sound: { name: 'story.gift', start: 0.4, gain: 0.7 } },
    // In die Wolken
    { camera: { shot: 'folgen', on: 'ich', offset: [4, -1.5, 8], look: ['ich', [0, 2.6, 0]], free: true }, gesture: { ich: null, du: null }, props: { ballon: { at: TAL, to: auf(TAL, 0, 16, 0), time: 2.9, ease: 'an' }, links: null, rechts: null }, light: [],
      particles: wolken(auf(TAL, 0, 14, 0), 60, 14, 4), sound: { name: 'balloon', start: 0.2, gain: 0.8 } },
    // Über den Wolken: die Inseln
    { camera: { shot: 'fahrt', from: auf(OBEN, -9, 3, 11), to: auf(OBEN, -5, 3.4, 9), look: auf(OBEN, 1, 2.6, 0), lookTo: ['herz', [-8, 1, 6]], time: 6.5 }, props: { ballon: { at: auf(OBEN, 0, -5, 0), to: OBEN, time: 5, ease: 'aus' } }, fade: { to: 'weiss', time: 0.8 },
      face: { ich: 'herz', du: 'herz' }, particles: wolken(['korb-inseln', [14, -13, 0]], 110, 44, 4.6) },
    { text: 'Über den Wolken steht die Krone des Leuchtbaums. Sie schläft.', camera: { shot: 'fahrt', from: ['herz', [-17, -1, 19]], to: ['herz', [-13, 0, 15]], look: ['herz', [0, 0.2, 0]], time: 5 }, particles: wolken(['herz', [0, -21, 0]], 90, 40, 4.6) },
    // Landung im Korb der Former
    { camera: { shot: 'fest', at: ['korb-inseln', [-10.5, 4.4, 1.5]], look: ['ich', [0, 2.4, 0]], free: true, time: 4.2 }, props: { ballon: { at: ['korb-inseln', [-2, 8, 7]], to: LANDUNG, time: 3.6, ease: 'aus' } }, particles: [wolken(['korb-inseln', [14, -13, -10]], 80, 44, 4.6), { kind: 'staub', at: LANDUNG, radius: 2, count: 24, start: 3.2, time: 1 }],
      sound: { name: 'block.set', start: 3.4 } },
    { camera: { shot: 'fahrt', from: ['korb-inseln', [-1, 2.3, -4]], to: ['korb-inseln', [0, 2.1, -3.4]], look: ['korb-inseln', [0, 1.6, 0]], time: 3 }, face: { ich: { to: 'du', start: 0.2 }, du: { to: 'ich', start: 0.4 } }, gesture: { ich: { kind: 'nod', start: 0.7 }, du: { kind: 'nod', start: 1 } }, particles: wolken(['korb-inseln', [0, -13, 20]], 80, 40, 4.6) },
  ],
};
