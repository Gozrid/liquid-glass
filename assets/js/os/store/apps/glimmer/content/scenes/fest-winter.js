// fest-winter.js — Glimmertal: Lichterabend im Glimmer (S29), erster gemeinsamer Moment auf dem Fest im Winter nach dem Finale (G21). Format: technik.md 17.2.
//
// Nacht und Schnee. Aus allen Gassen kommen Laternen auf den Platz. Die letzte in der Mitte zünden beide an, sie brennt für den Leuchtbaum.
// Sockel, große Laterne und Lampions gibt es nur im Bild.

const at = (x, y, z) => ['market', [x, y, z]];
const LICHT = at(0, 1, 1);
const kommt = (von, nach, start = 0) => ({ von, nach, start });
const leine = (x1, z1, x2, z2, y, more) => ({ kind: 'girlande', at: at((x1 + x2) / 2, y, (z1 + z2) / 2), yaw: (Math.atan2(z1 - z2, x2 - x1) * 180) / Math.PI, radius: Math.hypot(x2 - x1, z2 - z1) / 2, ...more });
const WEGE = {
  ich: kommt([-0.8, 8.6], [-0.95, 2.6]), du: kommt([0.8, 8.9], [0.95, 2.6]), hedda: kommt([-9, 0.4], [-2.6, 1.8]), gerda: kommt([-5.4, 3.4], [-3.1, 0.4], 0.8), rosweth: kommt([-8, -0.6], [-2.6, -0.9]),
  anselm: kommt([-3.4, -2.9], [-1.4, -1.9], 1), jorin: kommt([0.6, -8], [0.2, -2.3]), brannik: kommt([5.2, -2.8], [1.8, -1.9], 0.6), selma: kommt([9, 0.2], [3.3, -2.3]), lotte: kommt([9.4, 1], [3.2, 2.5]),
  pim: kommt([5.2, 7], [2.5, 2.3]), ole: kommt([-2.4, 7.4], [-1.7, 4.4]), mira: kommt([2, 10], [2.2, 3.9]), fabius: kommt([7, 5.4], [3.6, 3.6], 0.4),
};

export default {
  id: 'fest.winter', name: 'Lichterabend im Glimmer', place: 'lindhain', after: { festival: 'winter' }, start: 'blende', end: 'blende', alone: true,
  cast: Object.fromEntries(Object.entries(WEGE).map(([id, { von }]) => [id, { at: at(von[0], 0, von[1]), face: LICHT, hold: 'block.lantern' }])),
  season: 'winter', sky: { hour: 22 }, weather: { kind: 'snow', strength: 0.6 }, music: 'fest',
  blocks: { sockel: { at: 'market', cells: [[0, 0, 1]], show: 'block.stone_brick' } },
  props: { licht: { kind: 'laterne', at: LICHT, size: 2, glow: 0 }, nord: leine(-3.2, -3.2, 5.2, -3.2, 3.6, { mode: 'laternen', count: 9, glow: 0 }), west: leine(-2.6, -0.6, -3, 4.4, 3.4, { mode: 'laternen', count: 5, glow: 0 }), ost: leine(4, 3, 8, 4, 3.4, { mode: 'laternen', count: 5, glow: 0 }) },
  beats: [
    { camera: { shot: 'fahrt', from: at(0, 14, 13), to: at(0, 7.6, 10.4), look: at(0, 0, 1.4), time: 6.5 }, title: { text: 'Lichterabend', sub: 'Zwölf Türen, zwölf Laternen', start: 1, time: 4.6, low: true },
      move: Object.fromEntries(Object.entries(WEGE).map(([id, { nach, start }]) => [id, { to: at(nach[0], 0, nach[1]), start, speed: 1.7, face: LICHT }])) },
    { say: 'hedda', text: 'Eine Laterne für jede Tür. Und die in der Mitte brennt für den Leuchtbaum. Zündet ihr sie an?', camera: { shot: 'schulter', from: 'ich', on: 'hedda' } },
    // Beide treten an die große Laterne, dann geht sie an und mit ihr der ganze Platz
    { camera: { shot: 'fahrt', from: at(0, 2.5, -2), to: at(0, 2.2, -1.4), look: at(0, 1.45, 1.6), time: 5 }, move: { ich: { to: at(-0.9, 0, 1.9), speed: 0.8, face: LICHT }, du: { to: at(0.9, 0, 1.9), speed: 0.8, face: LICHT } }, time: 1.5 },
    { props: { licht: { glow: 1.3 }, nord: { glow: 1 }, west: { glow: 1 }, ost: { glow: 1 } }, light: { at: at(0, 1.6, 1), radius: 13, strength: 1, time: 1.4 }, sound: { name: 'gift.light' }, particles: { kind: 'funken', at: at(0, 1.6, 1.2), radius: 1, count: 18, size: 0.7 }, face: { ich: { to: 'du', start: 1.4 }, du: { to: 'ich', start: 1.6 } }, time: 3.5 },
    { say: 'gerda', text: 'Die darf brennen, bis es hell wird. Ich bin sowieso als Erste wach.', camera: { shot: 'nah', on: 'gerda' } },
    // Vom Licht hinauf, bis der Platz selbst wie ein Sternbild aussieht
    { camera: { shot: 'fahrt', from: at(1.6, 2.3, 6), to: at(0, 9.5, 11.5), look: at(0, 1.5, 1), lookTo: at(0, 1, 0), time: 6 }, face: { ich: LICHT, du: LICHT }, particles: { kind: 'funken', at: at(0, 2, 1), radius: 2.4, count: 50 } },
  ],
};
