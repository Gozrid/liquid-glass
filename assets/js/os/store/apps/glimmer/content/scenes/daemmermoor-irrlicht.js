// daemmermoor-irrlicht.js — Glimmertal: Das Irrlicht (S60), nach daemmermoor/moorlichter. Format: technik.md 17.2.
//
// Das Irrlicht ist beiden Fäden bis zum Torbalken gefolgt (G2). Es schlüpft hindurch, das Tor geht auf, und es lässt sich in der Laterne unter dem
// Bogen nieder. Dahinter wartet jemand, den man nur als Umriss sieht: Wer sie ist, erzählt erst S19. In der Welt ist das Tor schon offen, deshalb
// zeigt eine Blockgruppe es zuerst geschlossen.
import { DAEMMERMOOR_GATE_OFFSETS } from '../places/daemmermoor.js';

const at = (x, y, z) => ['waechterin', [x, y, z]];                    // unter dem Bogen. Tor bei z −3, Bohlenweg bei −5, Becken bei −7
const IRR = [170, 255, 196], GOLD = [255, 214, 120];
const BAUM = at(6.3, 3, -4.2), BALKEN = at(0, 2.3, -4.1), LATERNE = at(0, 2.2, 0.6);
const irrt = (ort, start) => ({ kind: 'funken', at: ort, radius: 0.5, count: 26, size: 1.5, color: IRR, ...(start ? { start } : {}) });
const schein = (ort, start) => ({ at: ort, radius: 7, strength: 1, ...(start ? { start, time: 0.8 } : {}) });
const faden = (wer, start) => ({ kind: 'lichtstrom', at: [wer, [0, 1.3, 0]], to: BALKEN, start, time: 0.7, color: GOLD, size: 0.45 });

export default {
  id: 'daemmermoor.irrlicht', name: 'Das Irrlicht', place: 'daemmermoor', after: { chapter: 'daemmermoor', step: 'moorlichter' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: at(-1.3, 0, -8), face: BAUM }, du: { at: at(1.3, 0, -8), face: BAUM }, moorwaechterin: { at: at(-0.9, 0, 0.3), face: 0, hidden: true } },
  sky: { hour: 20.4 }, weather: { kind: 'fog', strength: 1.4 }, music: 'still',
  blocks: { tor: { at: 'moorlicht-west', cells: DAEMMERMOOR_GATE_OFFSETS.map((c) => [...c]), show: 'block.fence', only: 'block.air' } },
  beats: [
    // Vom Baum hinüber zum Tor
    { camera: { shot: 'fahrt', from: at(0.6, 2.6, -13), to: at(0, 2.4, -12.4), look: at(2.2, 1.7, -5), lookTo: at(0, 1.5, -5), time: 4.4 }, props: { irrlicht: { kind: 'lichtstrom', at: BAUM, via: [at(3.4, 3.4, -5)], to: BALKEN, start: 0.3, time: 3, color: IRR, size: 0.7 } },
      light: schein(BALKEN, 2.6), particles: irrt(BALKEN, 3), face: { ich: { to: BALKEN, start: 1.2, time: 1.6 }, du: { to: BALKEN, start: 1.2, time: 1.6 } }, sound: { name: 'story.step', start: 0.4, gain: 0.5, at: BAUM } },
    // Zwei Fäden, eine Stelle
    { text: 'Zwei Fäden, eine Stelle. Da fasst sich das kleine Licht ein Herz.', camera: { shot: 'fahrt', from: at(-4.6, 1.9, -9.6), to: at(-4, 1.8, -9.2), look: at(0, 1.5, -5.6), time: 4.6 }, gesture: { ich: { kind: 'lift', start: 0.2 }, du: { kind: 'lift', start: 0.5 } },
      props: { irrlicht: null, fadenich: faden('ich', 0.4), fadendu: faden('du', 0.8) }, particles: irrt(BALKEN), light: schein(BALKEN), sound: [{ name: 'thread.hold', start: 0.4, gain: 0.8, at: 'ich' }, { name: 'thread.hold', start: 0.8, gain: 0.8, at: 'du' }] },
    // Es schlüpft hindurch, und das Tor geht auf
    { camera: { shot: 'fahrt', from: at(0, 2.1, -10.4), to: at(0, 1.9, -9.2), look: at(0, 1.3, -3), time: 4 }, gesture: { ich: null, du: null }, props: { fadenich: null, fadendu: null, irrlicht: { kind: 'lichtstrom', at: BALKEN, via: [at(0, 1.1, -3.6), at(0, 1.2, -1.6)], to: LATERNE, start: 0.4, time: 2.2, color: IRR, size: 0.7 } },
      build: { tor: { start: 1, time: 1.2, order: 'mitte', sound: 'block.remove' } }, light: schein(LATERNE, 1.8), particles: irrt(LATERNE, 2.4), sound: { name: 'story.solve', start: 1 } },
    // Neben der Laterne steht jemand
    { text: 'Dahinter steht jemand und blickt hinaus aufs Moor.', camera: { shot: 'fahrt', from: at(0, 0.9, -5.4), to: at(0, 0.9, -3.9), look: at(-0.35, 1.35, 0.5), time: 4.6 }, show: { moorwaechterin: true }, props: { irrlicht: null }, light: schein(LATERNE), particles: irrt(LATERNE), music: 'ort',
      weather: { kind: 'fog', strength: 1.1, time: 4 } },
    { camera: { shot: 'fahrt', from: at(0, 1.8, -3.3), to: at(0, 1.8, -3.8), look: at(0, 1.2, -8), time: 3.2 }, face: { ich: { to: 'du', start: 0.2 }, du: { to: 'ich', start: 0.4 } }, gesture: { ich: { kind: 'nod', start: 0.9 }, du: { kind: 'nod', start: 1.2 } }, particles: [], light: { at: at(0, 1.8, -5.4), radius: 6, strength: 0.7 } },
  ],
};
