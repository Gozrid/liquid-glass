// daemmermoor-rufe.js — Glimmertal: Rufe im Nebel (S18), nach daemmermoor/start. Format: technik.md 17.2.
//
// Dichter Nebel in der Dämmerung. Nur Umrisse, Lichter und eine Stimme: Draußen auf dem Moor sucht eine Gestalt den Baum und findet ihn nicht.
// Wer sie ist, bleibt offen (as). Alle Laternen sind im Bild erst aus. Am Ende gehen die zwei Moorlichter an, das nächste Ziel des Kapitels.

const at = (x, y, z) => ['waechterin', [x, y, z]];                    // Bohlenweg bei z −9 und −8, dahinter offenes Moor, davor das Becken
const RUF = { say: 'moorwaechterin', as: 'Stimme im Nebel' };
const WEST = at(-6.6, 1.5, -6), OST = at(6.2, 1.5, -6);
const aus = (...cells) => ({ at: 'waechterin', cells, show: 'block.log', only: 'block.lantern' });
const glimmt = (ort, start) => ({ kind: 'funken', at: ort, radius: 0.8, count: 22, size: 1.5, color: [255, 196, 104], ...(start ? { start } : {}) });
const schein = (ort, start) => ({ at: ort, radius: 8, strength: 1, ...(start ? { start, time: 0.8 } : {}) });

export default {
  id: 'daemmermoor.rufe', name: 'Rufe im Nebel', place: 'daemmermoor', after: { chapter: 'daemmermoor', step: 'start' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: at(3.8, 0, -8), face: 90 }, du: { at: at(4.6, 0, -8.8), face: 90 }, moorwaechterin: { at: at(-4.4, 0, -12), face: -90, free: true, hidden: true } },
  sky: { hour: 20.2 }, weather: { kind: 'fog', strength: 1.85 }, music: 'still',
  blocks: { west: aus([-7, 1, -7], [-7, 1, -6]), ost: aus([6, 1, -7], [6, 1, -6]), uebrige: aus([-2, 3, -3], [2, 3, -3], [0, 2, 1], [6, 1, -12]) },
  beats: [
    // Zwei Umrisse kommen über die Bohlen aus dem Nebel
    { camera: { shot: 'fahrt', from: at(-7.4, 2.4, -9.8), to: at(-5.6, 2, -9.4), look: at(0, 1.1, -8.4), time: 5.5 }, move: { ich: { to: at(-0.8, 0, -8.3), speed: 1.15 }, du: { to: at(0.8, 0, -8.3), speed: 1.15 } },
      particles: { kind: 'blasen', at: at(-1, -1, -11.5), radius: 2.5, count: 18 } },
    { ...RUF, text: 'Wo ist der Baum?', camera: { shot: 'fahrt', from: at(0, 2.2, -4.2), to: at(0, 2, -4.7), look: at(0, 1.4, -9), time: 4 }, gesture: { ich: { kind: 'startle', start: 0.7 }, du: { kind: 'startle', start: 0.9 } }, face: { ich: { to: 0, time: 0.3 }, du: { to: 0, time: 0.3 } } },
    // Eine Gestalt mit einem Licht zieht vorbei, kleine Schatten folgen ihr
    { ...RUF, text: 'Ich finde den Baum nicht.', camera: { shot: 'fest', at: at(0, 2.1, -5), look: at(0, 1.5, -10) }, show: { moorwaechterin: true }, move: { moorwaechterin: { to: at(4.2, 0, -12), time: 8, ease: 'gleich' } },
      face: { ich: 'moorwaechterin', du: 'moorwaechterin' }, props: { schatten: { kind: 'schatten', count: 3, radius: 1, at: at(-7, -0.1, -12), to: at(1.8, -0.1, -12), time: 8, ease: 'gleich' } } },
    // Sie hält an, dann verliert sie sich
    { ...RUF, text: 'Zwei Lichter zeigten mir den Weg. Ich sehe sie nicht mehr.', camera: { shot: 'fahrt', from: at(0, 1.9, -7.4), to: at(0, 1.9, -8), look: at(0, 1.6, -12.9), time: 6 }, show: { moorwaechterin: { at: at(0, 0.1, -12.6), face: 180 } },
      move: { moorwaechterin: { to: at(0, 0.6, -22), start: 4, time: 4.5, ease: 'an' } }, props: { schatten: { at: at(0, 0, -13.6), to: at(0, 0.5, -23), start: 4, time: 4.5, ease: 'an', radius: 1.8 } }, face: { ich: 0, du: 0 } },
    // Links und rechts am Becken geht je ein Licht an
    { camera: { shot: 'fest', at: at(4.6, 2.2, -8.7), look: at(-3, 1.2, -7.6) }, hide: ['moorwaechterin'], props: { schatten: null }, face: { ich: { to: WEST, start: 1.1 }, du: { to: WEST, start: 1.3 } }, build: { west: { start: 0.8, order: 'zugleich' } }, light: schein(WEST, 0.8),
      particles: glimmt(WEST, 0.8), sound: { name: 'story.step', start: 0.8, gain: 0.6, at: WEST }, weather: { kind: 'fog', strength: 1.6, time: 1.6 }, time: 3.2 },
    { camera: { shot: 'fest', at: at(-5, 2.2, -8.7), look: at(3, 1.2, -7.6) }, face: { ich: { to: OST, start: 1.3 }, du: { to: OST, start: 1.1 } }, build: { ost: { start: 0.8, order: 'zugleich' } }, light: [schein(WEST), schein(OST, 0.8)],
      particles: glimmt(OST, 0.8), sound: { name: 'story.step', start: 0.8, gain: 0.6, at: OST }, music: 'ort', time: 3.2 },
    { camera: { shot: 'fahrt', from: at(0, 1.9, -12.6), to: at(0, 1.8, -12), look: at(0, 1.25, -8.3), time: 3.4 }, face: { ich: { to: 'du', start: 0.2 }, du: { to: 'ich', start: 0.4 } }, gesture: { ich: { kind: 'nod', start: 0.9 }, du: { kind: 'nod', start: 1.3 } }, particles: [glimmt(WEST), glimmt(OST)],
      light: [schein(WEST), schein(OST), { at: at(0, 1.6, -9.6), radius: 5, strength: 0.6, time: 1 }], weather: { kind: 'fog', strength: 1.3, time: 3 } },
  ],
};
