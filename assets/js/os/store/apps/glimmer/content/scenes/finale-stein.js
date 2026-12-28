// finale-stein.js — Glimmertal: Ein Stein aus zwei Hälften (S24), nach finale/vereint. Format: technik.md 17.2.
//
// Gegenstück zu S06: Dort zerbrach der Glimmstein, hier fügen sich die Hälften über dem Herz der Krone zusammen (Block block.crown_heart, seine
// Oberseite liegt bei y 1). Das Laub ist in der Welt schon golden. Im Bild schläft es noch und leuchtet erst von unten, dann bis zum Wipfel
// auf. Die Adern im Stamm schlafen bis zum Schluss: Sie erwachen in S25, wenn das Licht hinabläuft. Danach folgt die Gabe (gabe.js · finale.gabe).
import { CROWN_LEAVES } from '../places/himmelsinseln.js';

const herz = (x, y, z) => ['herz', [x, y, z]];
const MITTE = herz(0, 1.5, 0), LINKS = herz(-0.62, 0.2, 0.75), RECHTS = herz(0.62, 0.2, 0.75);
const laub = (test) => CROWN_LEAVES.filter(([, y]) => test(y)).map((c) => [...c]);

export default {
  id: 'finale.stein', name: 'Ein Stein aus zwei Hälften', place: 'himmelsinseln', after: { chapter: 'finale', step: 'vereint' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: herz(-0.95, -1, 1.15), face: 'herz' }, du: { at: herz(0.95, -1, 1.15), face: 'herz' } },
  sky: { hour: 21.4 }, weather: 'sun', music: 'still',
  blocks: { unten: { at: 'herz', cells: laub((y) => y > 0 && y <= 4), show: 'block.crown_dim' }, oben: { at: 'herz', cells: laub((y) => y > 4), show: 'block.crown_dim' }, adern: { at: 'herz', cells: laub((y) => y < 0), only: 'block.crown_glow', show: 'block.crown_dim' } },
  beats: [
    // Beide gehen auf das Herz zu, über ihnen schläft die Krone
    { camera: { shot: 'fahrt', from: herz(0.8, 1, 11), to: herz(0.4, 1.2, 7), look: herz(0, 2.4, 0), lookTo: herz(0, 1.1, 0), time: 4.6 }, show: { ich: herz(-0.6, -1, 4.4), du: herz(0.6, -1, 4.4) }, move: { ich: { to: herz(-0.95, -1, 1.15), speed: 1.4 }, du: { to: herz(0.95, -1, 1.15), speed: 1.4 } } },
    { text: 'Seit der Nacht am Hof habt ihr den Stein geteilt getragen.', camera: { shot: 'fahrt', from: herz(0.9, 0.9, 5), to: herz(0.3, 0.8, 4.4), look: herz(0, -0.35, 0.6), time: 4 }, face: { ich: 180, du: 180 }, gesture: { ich: 'carry', du: 'carry' },
      props: { links: { kind: 'glimmhaelfte', mode: 'links', at: herz(-0.95, 0.15, 1.7), size: 0.6, glow: 0.5 }, rechts: { kind: 'glimmhaelfte', mode: 'rechts', at: herz(0.95, 0.15, 1.7), size: 0.6, glow: 0.5 } }, light: { at: herz(0, 0.2, 1.8), radius: 5, strength: 0.5, time: 1 } },
    // Die Hälften ziehen sich an
    { camera: { shot: 'fahrt', from: herz(-1.8, 1.5, -3.8), to: herz(-0.5, 1.5, -3.6), look: herz(0, 0.9, 0.6), lookTo: MITTE, time: 4 }, face: { ich: 'herz', du: 'herz' }, gesture: { ich: 'lift', du: 'lift' }, thread: { ich: MITTE, du: MITTE }, sound: { name: 'thread.hold', start: 0.3 },
      props: { links: { to: herz(-0.09, 1.5, 0), time: 3.6, ease: 'an', glow: 1.3, size: 0.8 }, rechts: { to: herz(0.09, 1.5, 0), time: 3.6, ease: 'an', glow: 1.3, size: 0.8 } }, light: { at: MITTE, radius: 8, strength: 0.9, time: 3 } },
    // Ein Stein. Das Laub über ihnen erwacht
    { camera: { shot: 'fahrt', from: herz(1.2, -0.4, 4.4), to: herz(0.6, -0.5, 4), look: herz(0, 1.3, 0), lookTo: herz(0, 3.2, 0), time: 4.2 }, fade: { to: 'weiss', time: 0.9 }, thread: { ich: null, du: null }, gesture: { ich: null, du: null },
      props: { links: null, rechts: null, stein: { kind: 'glimmstein', at: MITTE, size: 0.85, glow: 1.9, turn: 24 } }, light: { at: MITTE, radius: 12, strength: 1 }, sound: [{ name: 'scene.deepbell', gain: 0.6 }, { name: 'story.gift', start: 0.2 }],
      particles: { kind: 'funken', at: herz(0, 1.2, 0), radius: 3, count: 60 }, build: { unten: { start: 0.6, time: 3, order: 'mitte' } } },
    // Von außen: Das Licht steigt bis in den Wipfel
    { camera: { shot: 'fahrt', from: herz(-7, 1.5, 14), to: herz(-13, 4, 24), look: herz(0, 4, 0), lookTo: herz(0, 3, 0), time: 5.5 }, build: { oben: { start: 0.2, time: 2.6, order: 'unten' } }, music: 'himmelsinseln', sound: { name: 'story.chapter', start: 1.4, gain: 0.8 },
      particles: [{ kind: 'funken', at: herz(0, 3, 0), radius: 8, count: 90, size: 2.4 }, { kind: 'wolken', at: herz(0, -20, 0), radius: 40, count: 70, size: 4.6 }] },
    { text: 'Zwei Hälften, ein Stein. Das Herz der Krone schlägt wieder.', camera: { shot: 'umkreisen', around: 'herz', von: -26, angle: 52, distance: 5.4, height: 1, look: herz(0, -0.1, 0.4), time: 7 }, face: { ich: { to: 'du', start: 1.4 }, du: { to: 'ich', start: 1.9 } }, gesture: { ich: { kind: 'laugh', start: 2.4 }, du: { kind: 'laugh', start: 2.8 } },
      props: { stein: { glow: 1.3 } }, particles: { kind: 'blueten', at: herz(0, -1, 0), radius: 4, count: 26, color: [255, 214, 120] } },
  ],
};
