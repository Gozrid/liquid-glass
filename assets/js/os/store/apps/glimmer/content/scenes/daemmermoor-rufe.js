// daemmermoor-rufe.js — Glimmertal: Rufe im Nebel (S18), nach daemmermoor/start. Format: technik.md 17.2.
//
// Dichter Nebel in der Dämmerung. Nur Umrisse, Lichter und eine Stimme: Draußen auf dem Moor sucht eine Gestalt den Baum und findet ihn nicht.
// Wer sie ist, bleibt offen (as). Alle Laternen sind im Bild erst aus. Am Ende steigt über
// dem Becken das Irrlicht auf, das nächste Ziel des Kapitels (G2), und mit ihm gehen die Laternen wieder an.

const at = (x, y, z) => ['waechterin', [x, y, z]];                    // Bohlenweg bei z −9 und −8, dahinter offenes Moor, davor das Becken
const RUF = { say: 'moorwaechterin', as: 'Stimme im Nebel' };
const WEST = at(-6.6, 1.5, -6), OST = at(6.2, 1.5, -6), BECKEN = at(-1, 0.3, -6), IRR = [170, 255, 196];
const aus = (...cells) => ({ at: 'waechterin', cells, show: 'block.log', only: 'block.lantern' });
const glimmt = (ort, start) => ({ kind: 'funken', at: ort, radius: 0.8, count: 22, size: 1.5, color: [255, 196, 104], ...(start ? { start } : {}) });
const irrt = (ort, start) => ({ kind: 'funken', at: ort, radius: 0.5, count: 26, size: 1.5, color: IRR, ...(start ? { start } : {}) });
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
    { ...RUF, text: 'Wo ist der Baum?', camera: { shot: 'fahrt', from: at(0, 2.2, -4.2), to: at(0, 2, -4.7), look: at(0, 1, -9), time: 4 }, gesture: { ich: { kind: 'startle', start: 0.7 }, du: { kind: 'startle', start: 0.9 } }, face: { ich: { to: 0, time: 0.3 }, du: { to: 0, time: 0.3 } } },
    // Eine Gestalt mit einem Licht zieht vorbei, kleine Schatten folgen ihr
    { ...RUF, text: 'Ich finde den Baum nicht.', camera: { shot: 'fest', at: at(0, 2.1, -5), look: at(0, 1.1, -10) }, show: { moorwaechterin: true }, move: { moorwaechterin: { to: at(4.2, 0, -12), time: 8, ease: 'gleich' } },
      face: { ich: 'moorwaechterin', du: 'moorwaechterin' }, props: { schatten: { kind: 'schatten', count: 3, radius: 1, at: at(-7, -0.1, -12), to: at(1.8, -0.1, -12), time: 8, ease: 'gleich' } } },
    // Sie hält an, dann verliert sie sich
    { ...RUF, text: 'Zwei Lichter zeigten mir den Weg. Ich sehe sie nicht mehr.', camera: { shot: 'fahrt', from: at(0, 1.9, -7.4), to: at(0, 1.9, -8), look: at(0, 1.2, -12.9), time: 6 }, show: { moorwaechterin: { at: at(0, 0.1, -12.6), face: 180 } },
      move: { moorwaechterin: { to: at(0, 0.6, -22), start: 4, time: 4.5, ease: 'an' } }, props: { schatten: { at: at(0, 0, -13.6), to: at(0, 0.5, -23), start: 4, time: 4.5, ease: 'an', radius: 1.8 } }, face: { ich: 0, du: 0 } },
    // Über dem Becken geht ein kleines Licht auf und wandert
    { camera: { shot: 'fahrt', from: at(3.4, 2, -9.8), to: at(2.8, 1.8, -9.5), look: at(-0.6, 0.8, -6.8), time: 4.2 }, hide: ['moorwaechterin'], face: { ich: { to: BECKEN, start: 1.1 }, du: { to: BECKEN, start: 1.4 } },
      props: { schatten: null, irrlicht: { kind: 'lichtstrom', at: at(-1, -0.9, -6), via: [at(-1.3, 0.2, -6)], to: BECKEN, start: 0.6, time: 2, color: IRR, size: 0.7 } }, particles: irrt(BECKEN, 1.6), light: { at: BECKEN, radius: 7, strength: 1, start: 1, time: 1 },
      sound: { name: 'story.step', start: 0.8, gain: 0.6, at: BECKEN }, weather: { kind: 'fog', strength: 1.6, time: 1.6 } },
    // Links und rechts antworten die Laternen, das Licht schwebt dazwischen
    { text: 'Ein Irrlicht. Vielleicht kennt es den Weg.', camera: { shot: 'fahrt', from: at(0, 2.5, -12.9), to: at(0, 2.2, -12.2), look: at(0, 1.1, -7), time: 4 }, build: { west: { start: 0.5, order: 'zugleich' }, ost: { start: 1.1, order: 'zugleich' } }, props: { irrlicht: null },
      light: [{ at: BECKEN, radius: 7, strength: 1 }, schein(WEST, 0.5), schein(OST, 1.1)], particles: [irrt(BECKEN), glimmt(WEST, 0.5), glimmt(OST, 1.1)], sound: [{ name: 'story.step', start: 0.5, gain: 0.4, at: WEST }, { name: 'story.step', start: 1.1, gain: 0.4, at: OST }], music: 'ort' },
    { camera: { shot: 'fahrt', from: at(0, 1.9, -12.6), to: at(0, 1.8, -12), look: at(0, 1.25, -8.3), time: 3.4 }, face: { ich: { to: 'du', start: 0.2 }, du: { to: 'ich', start: 0.4 } }, gesture: { ich: { kind: 'nod', start: 0.9 }, du: { kind: 'nod', start: 1.3 } }, particles: [irrt(BECKEN), glimmt(WEST), glimmt(OST)],
      light: [schein(WEST), schein(OST), { at: at(0, 1.6, -9.6), radius: 5, strength: 0.6, time: 1 }], weather: { kind: 'fog', strength: 1.3, time: 3 } },
  ],
};
