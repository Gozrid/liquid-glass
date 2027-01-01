// spiegelsee-schleuse.js — Glimmertal: Die Schleuse (S13), nach spiegelsee/schleuse. Format: technik.md 17.2.
//
// Beide stehen an ihren Former-Rädern. An jedem Ufer steigt im Pegel ein Licht zur Kerbe (G2), dann hebt sich das Schütz, Wasser strömt aus der oberen Kammer ins Ruinenbecken. In der Welt ist beides schon
// geschehen, deshalb zeigen Blockgruppen zuerst den alten Stand: die Pegel eine Stufe tiefer, das geschlossene Schütz und das ruhige Becken. Danach folgt S14.
import { SPIEGELSEE_DIALS, SPIEGELSEE_GATE_BLOCK, SPIEGELSEE_GATE_OFFSETS } from '../places/spiegelsee.js';

const bei = (x, y, z) => ['schleuse-west', [x, y, z]];                     // Rad im Westen, das im Osten steht 12 Blöcke weiter
const TOR = bei(6, 1, 2), AUSLASS = bei(9, -1.6, 2.8);
const dorf = (x, y, z) => ['waechter', [x, y, z]];

// Auslauf unter der Mauer: So weit trägt das Spiel das Wasser aus der Öffnung (sim/water.js), sechs Zellen im Umkreis. Pfähle und Selbstgebautes bleiben stehen.
const [ox, oy, oz] = SPIEGELSEE_GATE_OFFSETS.find((c) => c[1] < 0);
const STROM = [];
for (let weit = 0; weit <= 5; weit += 1) for (let x = -weit; x <= weit; x += 1) STROM.push([ox + x, oy, oz + 1 + weit - Math.abs(x)]);

/** Ein Pegel: das Ziel ist noch dunkel, das Licht steht eine Stufe tiefer. Selbstgebautes in den Zellen bleibt stehen. */
const stufe = (rad, tiefer) => ({ at: 'schleuse-west', cells: [[...SPIEGELSEE_DIALS.gauges[rad][SPIEGELSEE_DIALS.goals[rad] - tiefer]]], show: tiefer ? 'block.former_light' : 'block.former_dark', only: tiefer ? 'block.former_dark' : 'block.former_light' });
const WESTLICHT = bei(-2, 1.5, -2), OSTLICHT = bei(14, 2.5, -2), TUERKIS = [176, 246, 232];

export default {
  id: 'spiegelsee.schleuse', name: 'Die Schleuse', place: 'spiegelsee', after: { chapter: 'spiegelsee', step: 'schleuse' }, start: 'blende', end: 'blende', alone: true, swap: true,
  cast: { ich: { at: 'schleuse-west', face: bei(-1, 0, 1), gesture: 'carry' }, du: { at: 'schleuse-ost', face: bei(13, 0, 1), gesture: 'carry' },
    schleusenwaechter: { at: 'waechter', hidden: true } },                 // im Spiel wartet er schon auf dem Steg, im Bild kommt er erst mit S14
  sky: { hour: 19 }, weather: 'sun', music: 'spiegelsee',
  blocks: { westtief: stufe('partnerMark', 1), west: stufe('partnerMark', 0), osttief: stufe('mark', 1), ost: stufe('mark', 0), schuetz: { at: 'schleuse-west', cells: SPIEGELSEE_GATE_OFFSETS.map((c) => [...c]), show: SPIEGELSEE_GATE_BLOCK, only: 'block.air' }, strom: { at: 'schleuse-west', cells: STROM, show: 'block.air', only: 'block.air' } },
  beats: [
    // Eine links, eine rechts, dazwischen das geschlossene Schütz
    { camera: [{ shot: 'fahrt', from: bei(6, 6.5, -13), to: bei(6, 4.8, -10), look: bei(6, 0.6, 1), time: 3.4 }, { shot: 'fest', at: bei(2.2, 2, 3.4), look: bei(-1.1, 1.1, -1), time: 2.2 }, { shot: 'fest', at: bei(9.8, 2, 3.4), look: bei(13.1, 1.5, -1), time: 2.2 }],
      build: { westtief: { start: 4.2 }, west: { start: 4.2 }, osttief: { start: 6.4 }, ost: { start: 6.4 } }, light: [{ at: WESTLICHT, radius: 5, strength: 0.6, start: 4.2, time: 0.4 }, { at: OSTLICHT, radius: 5, strength: 0.6, start: 6.4, time: 0.4 }],
      particles: [{ kind: 'funken', at: WESTLICHT, radius: 0.6, count: 16, color: TUERKIS, start: 4.2, time: 1.2 }, { kind: 'funken', at: OSTLICHT, radius: 0.6, count: 16, color: TUERKIS, start: 6.4, time: 1.2 }],
      sound: [{ name: 'story.agree', start: 4.2, gain: 0.8, at: WESTLICHT }, { name: 'story.agree', start: 6.4, gain: 0.8, at: OSTLICHT }, { name: 'scene.rock', start: 7, gain: 0.35, at: TOR }] },
    // Es hebt sich
    { camera: { shot: 'fahrt', from: bei(4.4, 1.5, -3.6), to: bei(4.9, 1.7, -2.8), look: TOR, time: 3.6, shake: { strength: 0.35, start: 0.5, time: 2.4 } }, build: { schuetz: { start: 0.7, time: 2.2, order: 'unten', sound: 'block.set' } },
      sound: { name: 'scene.rock', start: 0.5, gain: 0.7, at: TOR }, particles: { kind: 'staub', at: bei(6, 0, 2), start: 0.6, time: 2.2, radius: 1.6, count: 30 } },
    // Wasser schießt unter der Mauer hervor
    { camera: { shot: 'fahrt', from: bei(9.6, -0.6, 8.6), to: bei(10.6, 0.5, 9.4), look: AUSLASS, lookTo: bei(8.8, -1.6, 4.2), time: 4.6 }, build: { strom: { to: 'block.water', start: 0.4, time: 2.6, order: 'liste' } },
      sound: [{ name: 'gift.water', start: 0.3, at: AUSLASS }, { name: 'scene.storm', start: 0.3, gain: 0.3, at: AUSLASS }, { name: 'gift.water', start: 1.9, gain: 0.8, at: AUSLASS }],
      particles: [{ kind: 'staub', at: AUSLASS, start: 0.4, time: 3, radius: 0.9, count: 40, color: [220, 240, 255], size: 0.8 }, { kind: 'blasen', at: bei(9, -1.9, 4.5), start: 1, radius: 2.4, count: 30 }] },
    // Über dem Dorf wird es laut, dann ganz still
    { text: 'Das Wasser hat seinen alten Weg wieder. Unten im Dorf antwortet eine Glocke.', camera: { shot: 'fahrt', from: dorf(8, 6, -6), to: dorf(6, 4.4, -4.5), look: dorf(1, -2, 0), time: 5.5 }, sound: { name: 'scene.deepbell', start: 1.2, at: dorf(0, -3, 0) }, build: { strom: { time: 2, order: 'zurueck' } },
      gesture: { ich: null, du: null }, face: { ich: 'waechter', du: 'waechter' } },
    // Etwas steigt auf
    { camera: { shot: 'fahrt', from: dorf(2.4, 1.6, -7), to: dorf(2.7, 0.8, -5.8), look: dorf(3.4, -2.2, -1.5), time: 3.4, shake: { strength: 0.4, start: 1, time: 2 } }, music: 'still', light: { at: dorf(3.6, -2.4, -1.5), radius: 8, strength: 1, time: 2 },
      particles: { kind: 'blasen', at: dorf(3.6, -2.2, -1.5), radius: 1.4, count: 50, size: 1.4 }, sound: { name: 'scene.rock', start: 0.8, gain: 0.5, at: dorf(3.6, -2, -1.5) } },
  ],
};
