// neben-rosweth.js — Glimmertal: Mutige Ringelblumen (S36), Schluss von Rosweths Nebengeschichte. Format: technik.md 17.2.
//
// Dämmerung in der Gärtnerei. Fast ohne Worte: Kommen beide näher, leuchten die Beete auf. Geht eine zurück, werden sie dunkel. Blumen und
// Licht gibt es nur im Bild.

const at = (x, y, z) => ['work.rosweth', [x, y, z]];
const MITTE = at(0, 0, -1.1);
const beet = (glow, time) => ({ links: { glow, time }, rechts: { glow, time }, hinten: { glow, time } });
const schein = (strength, time) => [{ at: at(-2, 0.9, 0.5), radius: 7, strength, time }, { at: at(2, 0.9, 1), radius: 6, strength, time }];

export default {
  id: 'neben.rosweth', name: 'Mutige Ringelblumen', place: 'lindhain', after: { side: 'rosweth' }, start: 'blende', end: 'blende', season: 'summer', alone: true,
  cast: { ich: { at: at(-1.9, 0, -1.9), face: at(-2, 0, 0.5) }, du: { at: at(2.3, 0, -2), face: at(2, 0, 1) }, rosweth: { at: at(0.1, 0, 0.2), face: 180 } },
  sky: { hour: 21.4 }, weather: 'sun', music: 'still',
  blocks: { platz: { at: 'work.rosweth', cells: [[0, 0, 1, 'block.air']] } },
  props: { links: { kind: 'blume', at: at(-2, 0, 0.5), radius: 1.2, count: 13, glow: 0.1 }, rechts: { kind: 'blume', at: at(2, 0, 1), radius: 0.9, count: 8, glow: 0.1 }, hinten: { kind: 'blume', at: at(0, 0, 1.3), radius: 0.7, count: 6, glow: 0.1 } },
  beats: [
    { say: 'rosweth', text: 'Schaut auf die Blumen, nicht auf mich. Und jetzt kommt langsam zusammen.', light: schein(0.12, 0),
      camera: { shot: 'fahrt', from: at(1.1, 2.4, 3.3), to: at(0.6, 2.2, 3.3), look: at(-0.1, 1.05, -0.6), time: 4 }, face: { ich: at(-2, 0, 0.5), du: at(2, 0, 1) } },
    // Näher, heller
    { camera: { shot: 'fahrt', from: at(0.6, 2.2, 3.3), to: at(0, 1.65, 3.2), look: at(0, 0.95, -1), time: 4.6 }, move: { ich: { to: at(-0.4, 0, -1.4), start: 0.6, time: 3.2, face: 180 }, du: { to: at(0.4, 0, -1.4), start: 0.6, time: 3.2, face: 180 }, rosweth: { to: at(-2, 0, -1.7), start: 1.8, time: 1.8, face: at(-0.5, 0, 0.6) } },
      props: beet([0.1, 0.7], 4), light: schein(0.6, 4), sound: { name: 'gift.light', start: 1.6, gain: 0.8 }, particles: { kind: 'funken', at: at(0, 0.3, 0), radius: 2.4, count: 24, color: [255, 180, 80], start: 2.4 } },
    // Eine geht zurück
    { camera: { shot: 'fest', at: at(0, 1.65, 3.2), look: at(0, 0.95, -1) }, move: { du: { to: at(2.1, 0, -2.4), time: 1.2, face: at(0, 0, 0.8) } }, face: { ich: { to: 'du', start: 1 } }, props: beet([0.7, 0.1], 1.4), light: schein(0.15, 0), time: 2.4 },
    // Und kommt wieder
    { move: { du: { to: at(0.4, 0, -1.4), time: 1.2, face: 180 } }, face: { ich: { to: 180, start: 1.2 } }, props: beet([0.1, 0.95], 1.8), light: schein(0.75, 1.8), music: 'hof', sound: { name: 'story.gift', start: 0.9, gain: 0.7 }, particles: { kind: 'funken', at: at(0, 0.3, 0), radius: 2.6, count: 40, color: [255, 180, 80], start: 0.8 }, gesture: { ich: { kind: 'laugh', start: 1.5 }, du: { kind: 'laugh', start: 1.7 } }, time: 3.6 },
    { say: 'rosweth', text: 'Gewöhnliche Ringelblumen. Aber wenn zwei nah beieinander stehen, trauen sie sich was.', camera: { shot: 'fahrt', from: at(0.3, 1.5, 1.7), to: at(0.1, 1.55, 1.3), look: at(-1.3, 1.25, -1.8), time: 5 }, face: { rosweth: ['ich', 'du'], ich: 'rosweth', du: 'rosweth' } },
  ],
};
