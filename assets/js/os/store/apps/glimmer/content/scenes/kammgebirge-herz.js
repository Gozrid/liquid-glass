// kammgebirge-herz.js — Glimmertal: Das Herz des Steinwächters (S17), nach kammgebirge/waechter. Format: technik.md 17.2.
//
// Ein Fels liegt auf der Brust des Wächters. Beide stemmen ihn gemeinsam fort, darunter schlägt wieder ein Licht. Das passt zum Kampf und
// zum friedlichen Weg: Beides hat den Fels gelockert. Die Szene endet beim Wächter, der Steinruf folgt in gabe.js.

const w = (x, y, z) => ['waechter', [x, y, z]];
/** Der Fels auf dem Wächter, der nach Norden zum Gatter schaut. Auch kammgebirge-gatter.js zeigt ihn. */
export const FELS = [[1, 1, -1, 'block.stone'], [-2, 0, -1, 'block.gravel'], [2, 0, 0, 'block.stone'], [2, 0, -1, 'block.gravel'], [-2, 0, 0, 'block.cobble'], [1, 0, -1, 'block.cobble'], [-1, 0, -1, 'block.stone'], [0, 0, -1, 'block.stone']];
const GEROELL = [[-3, 0, -1], [3, 0, -1], [3, 0, 0], [-3, 0, 1], [4, 0, -2]];
const HERZ = [130, 245, 220];

export default {
  id: 'kammgebirge.herz', name: 'Das Herz des Steinwächters', place: 'kammgebirge', after: { chapter: 'kammgebirge', step: 'waechter' }, start: 'blende', end: 'blende',
  cast: { ich: { at: w(-2.6, 0, -2.6), face: 'steinwaechter' }, du: { at: w(2.6, 0, -2.6), face: 'steinwaechter' }, steinwaechter: { at: 'waechter', face: 0, gesture: 'schlafen' } },
  music: 'still',
  blocks: { fels: { at: 'waechter', cells: FELS }, geroell: { at: 'waechter', cells: GEROELL, show: 'block.air' } },
  beats: [
    // Er liegt unter dem Fels, das Herz glimmt nur noch
    { camera: { shot: 'fahrt', from: w(0.9, 3, -3.1), to: w(0.3, 2, -3), look: w(0, 1.1, -0.5), time: 4 }, light: { at: w(0, 2.2, -2.2), radius: 6, strength: 0.5 }, sound: { name: 'scene.rock', start: 1, gain: 0.3 } },
    // Beide stemmen sich dagegen
    { camera: { shot: 'fahrt', from: w(-2.6, 3.1, 0.9), to: w(-2.3, 2.7, 0.8), look: w(0.1, 1, -1.9), time: 3.4 }, show: { ich: w(-1.1, 0, -3), du: w(1.1, 0, -3) }, move: { ich: { to: w(-0.75, 0, -2.1), speed: 1.6 }, du: { to: w(0.75, 0, -2.1), speed: 1.6 } }, face: { ich: 180, du: 180 },
      gesture: { ich: { kind: 'carry', start: 0.4 }, du: { kind: 'carry', start: 0.5 } }, particles: { kind: 'staub', at: w(0, 0.9, -1), radius: 1.2, start: 1.6, time: 1.6 }, sound: { name: 'scene.rock', start: 1.4, gain: 0.6 } },
    // Der Fels löst sich, Licht bricht hervor
    { camera: { shot: 'fest', at: w(0, 1.6, -4.3), look: w(0, 0.95, -1), shake: { strength: 0.6, start: 0.4, time: 2.4 } }, build: { fels: { start: 0.4, time: 2, order: 'liste', sound: 'block.remove' }, geroell: { start: 1, time: 1.4, to: 'block.stone' } },
      move: { ich: { to: w(-1.25, 0, -2.3), start: 1.8 }, du: { to: w(1.25, 0, -2.3), start: 1.8 } }, face: { ich: 180, du: 180 }, gesture: { ich: { kind: 'startle', start: 1.7 }, du: { kind: 'startle', start: 1.8 } },
      particles: [{ kind: 'splitter', at: w(0, 0.6, -1), start: 1, time: 1.6, count: 40 }, { kind: 'staub', at: w(0, 0.3, -1), radius: 2.4, start: 0.6, time: 2, count: 40 }, { kind: 'funken', at: w(0, 0.4, -1.2), start: 2.2, radius: 0.8, count: 30, color: HERZ }],
      light: { at: w(0, 0.9, -1.4), radius: 9, strength: 1, start: 1.9, time: 0.8 }, sound: [{ name: 'scene.rock', start: 0.4 }, { name: 'scene.shatter', start: 2.1, gain: 0.5 }], time: 4 },
    // Er richtet sich auf
    { camera: { shot: 'fahrt', from: w(0.3, 1, -4.2), to: w(0, 1.4, -5), look: w(0, 1.1, 0), lookTo: w(0, 1.9, 0), time: 3.6 }, show: { ich: w(-1.7, 0, -2.5), du: w(1.7, 0, -2.5) }, face: { ich: 'steinwaechter', du: 'steinwaechter' }, gesture: { steinwaechter: 'erwachen', ich: null, du: null },
      light: { at: w(0, 1.8, -1.4), radius: 9, strength: 1, time: 2 }, particles: { kind: 'funken', at: w(0, 0.6, -0.8), radius: 1.4, count: 34, color: HERZ }, music: 'kammgebirge' },
    { say: 'steinwaechter', text: 'So leicht war mir seit hundert Wintern nicht.', camera: { shot: 'nah', on: 'steinwaechter' }, show: { ich: w(-0.68, 0, -2.9), du: w(0.68, 0, -2.9) } },
    { say: 'steinwaechter', text: 'Ich hielt den Berg zu, damit das letzte Licht nicht versiegt. Jetzt haltet ihr es.', camera: { shot: 'schulter', from: 'ich', on: 'steinwaechter' } },
    // Er kommt zur Ruhe, das Licht zieht zu den beiden
    { camera: { shot: 'fahrt', from: w(0, 1.5, -4.9), to: w(0, 1.6, -5.4), look: w(0, 1.25, -1), time: 4.4 }, gesture: { steinwaechter: 'beruhigen', ich: { kind: 'nod', start: 1.6 }, du: { kind: 'nod', start: 1.9 } }, face: { ich: { to: 'du', start: 0.8 }, du: { to: 'ich', start: 1 } },
      particles: { kind: 'funken', at: w(0, 0.5, -1.9), radius: 1.2, count: 34, size: 0.8, color: HERZ }, sound: { name: 'story.step', start: 0.6, gain: 0.7 } },
  ],
};
