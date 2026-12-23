// kammgebirge-tiefmine.js — Glimmertal: Die Tiefmine (S15), nach kammgebirge/start. Format: technik.md 17.2.
//
// Brannik bringt die beiden bis ans Tor des Stollens. Während sie hinunterschauen, fährt der Blick ihnen voraus: die Treppe hinab bis zur
// glitzernden Ader. Am Ende stehen sie wieder oben, dort geht das Spiel weiter. Die Kameras bleiben auf der Straße und im Treppengang, das
// Gelände daneben sieht in jeder Welt anders aus. Die Ader ist im Bild immer unversehrt, auch beim Wiedersehen nach dem Abbau.

const tor = (x, y, z) => ['story-stein', [4 + x, y, 1 + z]];                 // Mitte des Stollentors, davor (−z) die Straße, dahinter die Treppe
const ader = (x, y, z) => ['erzader', [x, y, z]];
const ERZ = [[-2, 1, -1], [-2, 1, 0], [-1, 1, 2]];

export default {
  id: 'kammgebirge.tiefmine', name: 'Die Tiefmine', place: 'kammgebirge', after: { chapter: 'kammgebirge', step: 'start' }, start: 'blende', end: 'blende',
  cast: { ich: { at: tor(-4.4, 0, -1.6), face: tor(0, 0, -1) }, du: { at: tor(-4.6, 0, -0.4), face: tor(0, 0, -1) }, brannik: { at: tor(-2.4, 0, -1), face: tor(2, 0, -1) } },
  sky: { hour: 9 }, weather: 'sun', music: 'kammgebirge',
  blocks: { ader: { at: 'erzader', cells: ERZ, show: 'block.ore_glimmer' } },
  beats: [
    // Die Straße entlang zum Stollentor
    { camera: { shot: 'fahrt', from: tor(-9, 3.6, -1.6), to: tor(-6.2, 2.7, -1.5), look: tor(-2, 1.2, -0.9), lookTo: tor(0.3, 1.1, -0.8), time: 4 },
      move: { brannik: { to: tor(1.5, 0, -1), speed: 2, face: 'ich' }, ich: { to: tor(-0.4, 0, -1.4), speed: 2, start: 0.3 }, du: { to: tor(-1.6, 0, -1), speed: 2, start: 0.3 } } },
    { say: 'brannik', text: 'Da unten liegt Glimmererz. Haltet mal das Ohr an den Fels. Er summt.', camera: { shot: 'nah', on: 'brannik' } },
    { say: 'brannik', text: 'Meine Esse braucht ein Stück davon. Nehmt Licht mit und bleibt da unten beieinander.', camera: { shot: 'schulter', from: 'ich', on: 'brannik' }, hold: { ich: 'block.lantern', du: 'block.lantern' } },
    // Von unten gesehen: zwei Lichter vor dem Himmel
    { camera: { shot: 'fahrt', from: tor(0.2, -1.5, 4.5), to: tor(0, -0.6, 3.4), look: tor(0, 1, -0.6), time: 3.4 }, move: { ich: { to: tor(0.65, 0, -0.2) }, du: { to: tor(-0.65, 0, -0.2) } }, face: { ich: 180, du: 180, brannik: 180 }, music: 'still' },
    // Der Blick eilt voraus, die Treppe hinab
    { camera: { shot: 'fahrt', from: tor(0, 1.8, 0.4), via: [tor(0, -1.4, 4.2)], to: ader(0.7, 1.8, -1.2), look: tor(0, -3, 7), lookTo: ader(-1.6, 1.4, -0.35), time: 7 }, sound: { name: 'scene.rock', start: 2.6, gain: 0.12 },
      particles: { kind: 'funken', at: ader(-1.6, 0.8, -0.2), radius: 0.5, count: 12, size: 0.4, color: [130, 235, 205] } },
    { text: 'Glimmer im Fels. Nirgends im Tal liegt er so dicht.', camera: { shot: 'fahrt', from: ader(0.7, 1.8, -1.2), to: ader(0.5, 1.75, 0.1), look: ader(-1.6, 1.4, -0.35), time: 4.5 },
      particles: { kind: 'funken', at: ader(-1.6, 0.8, -0.2), radius: 0.6, count: 26, size: 0.45, color: [130, 235, 205] }, light: { at: ader(-0.8, 1.7, 0), radius: 5, strength: 0.75, time: 1.4 }, sound: { name: 'story.step', start: 0.3, gain: 0.7 } },
    // Wieder oben am Tor
    { say: 'brannik', text: 'Ich heize schon mal die Esse an.', camera: { shot: 'fest', at: tor(0, 0.7, 3), look: tor(0, 1.2, -0.6) }, show: { brannik: { at: tor(0, 0, -1.35), face: 180 } }, face: { ich: 'brannik', du: 'brannik', brannik: 180 }, gesture: { brannik: { kind: 'wave', start: 0.8 } }, music: 'ort' },
    { camera: { shot: 'fahrt', from: tor(0, 0.7, 3), to: tor(0, 0.9, 2.7), look: tor(0, 1.2, -0.6), time: 3.4 }, move: { brannik: { to: tor(-5.4, 0, -1.2), speed: 2.4 } }, face: { ich: { to: 'du', start: 0.3 }, du: { to: 'ich', start: 0.5 } }, gesture: { ich: { kind: 'nod', start: 1.1 }, du: { kind: 'nod', start: 1.4 } } },
  ],
};
