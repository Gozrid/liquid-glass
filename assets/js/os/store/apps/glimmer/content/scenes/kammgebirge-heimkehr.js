// kammgebirge-heimkehr.js — Glimmertal: Weiß im Kern (S44), nach kammgebirge/heimkehr. Format: technik.md 17.2.
//
// Dunkle Schmiede, müde Glut. Das Glimmererz wandert aus den Händen der beiden in die Esse, und die Flamme wird weiß.

const at = (x, y, z) => ['work.brannik', [x, y, z]];
const ESSE = at(0, 1.15, -0.55);
const glut = (radius, strength, more = {}) => ({ at: at(0, 1.6, 0.1), radius, strength, ...more });
const WEISS = [226, 244, 255];

export default {
  id: 'kammgebirge.heimkehr', name: 'Weiß im Kern', place: 'lindhain', after: { chapter: 'kammgebirge', step: 'heimkehr' }, start: 'blende', end: 'blende',
  cast: { eins: { at: at(-1.6, 0, 1.5), face: 'brannik', hold: 'block.ore_glimmer' }, zwei: { at: at(1.75, 0, 1.1), face: 'brannik' }, brannik: { at: at(0.8, 0, 0.15), face: 'eins' } },
  sky: { hour: 21.6 }, weather: 'sun', music: 'still',
  beats: [
    // Blasse Glut. Das Erz leuchtet heller als die Esse
    { camera: { shot: 'fahrt', from: at(0.6, 2, 5.4), to: at(0.4, 1.8, 4.6), look: at(0, 1.1, 0.4), time: 4 }, light: [glut(4, 0.45), { at: ['eins', [0.2, 1.5, 0.4]], radius: 4, strength: 0.5 }], particles: { kind: 'funken', at: ESSE, radius: 0.25, count: 6, color: [255, 150, 70] },
      move: { eins: { to: at(-1.15, 0, 0.35), speed: 0.9, start: 1 } }, gesture: { eins: { kind: 'lift', start: 2, time: 1.4 } } },
    { say: 'brannik', text: 'Kleiner Brocken. Gib her.', camera: { shot: 'fahrt', from: at(-0.35, 1.75, 3.1), to: at(-0.3, 1.7, 2.8), look: at(0.3, 1.4, 0.3), time: 3 }, light: [glut(4, 0.5), { at: at(0.1, 1.9, 1.3), radius: 4, strength: 0.6 }], hold: { eins: null, brannik: 'block.ore_glimmer' }, gesture: { eins: null }, face: { brannik: 'eins' } },
    // In die Esse
    { camera: { shot: 'fahrt', from: at(0, 1.9, 3.6), to: at(-0.05, 1.8, 3), look: at(-0.05, 1.2, -0.4), time: 4.4 }, face: { brannik: ESSE, eins: ESSE, zwei: ESSE }, hold: { brannik: null }, gesture: { brannik: { kind: 'lift', time: 0.8 }, eins: { kind: 'startle', start: 1.5 }, zwei: { kind: 'startle', start: 1.6 } },
      light: [glut(12, 1, { start: 1.2, time: 0.7 }), { at: at(0, 2.1, 1.9), radius: 10, strength: 0.9, start: 1.2, time: 0.7 }], sound: [{ name: 'block.set', start: 0.5 }, { name: 'story.gift', start: 1.2, gain: 0.8 }],
      particles: [{ kind: 'funken', at: ESSE, radius: 0.9, count: 60, color: WEISS, start: 1.2 }, { kind: 'splitter', at: ESSE, radius: 0.4, count: 16, color: WEISS, start: 1.2, time: 1 }] },
    { text: 'Brannik sieht lange hinein. Dann nickt er, einmal, und mehr braucht es nicht.', camera: { shot: 'fahrt', from: at(0.4, 1.8, 4.4), to: at(0.6, 2.3, 5.8), look: at(0, 1.1, 0.3), time: 5 }, music: 'lindhain', particles: { kind: 'funken', at: ESSE, radius: 0.6, count: 26, color: WEISS },
      face: { brannik: { to: 'zwei', start: 1.6 }, eins: { to: 'zwei', start: 0.8 }, zwei: { to: 'eins', start: 1 } }, gesture: { brannik: { kind: 'nod', start: 2.4 }, eins: { kind: 'thumbs', start: 1.6 }, zwei: { kind: 'thumbs', start: 1.9 } } },
  ],
};
