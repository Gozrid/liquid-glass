// Kammgebirge: gepflasterter Zugang, Tiefmine und Formerhalle im Ortsformat 1.
import { comparePos, posKey } from '../../place-format.js';

export const KAMMGEBIRGE_ORIGIN = Object.freeze([13, 8, 16]);
const SIZE = Object.freeze([26, 29, 28]);
const WINDE = [16, 5, 17];
const WHEELS = { mark: [18, 5, 17], partnerMark: [11, 5, 23] };   // an der Winde und, hinter dem Gatter, am Gegengewicht (G2)

export const KAMMGEBIRGE_GATE = Object.freeze([0, 1].flatMap((y) =>
  [-1, 0, 1].map((x) => Object.freeze([x, y, 2]))));

/** Dieselben Räder relativ zur Winde, für sim/puzzles.js. */
export const KAMMGEBIRGE_WHEELS = Object.freeze(Object.fromEntries(Object.entries(WHEELS).map(([key, pos]) => [key, Object.freeze(pos.map((v, i) => v - WINDE[i]))])));
/** Zellen der Räder als [von, bis]. Neu in Fassung 1.2, siehe save/content-6/g2.js. */
export const KAMMGEBIRGE_BOXES = Object.freeze(Object.values(WHEELS).map((pos) => Object.freeze([Object.freeze([...pos]), Object.freeze([...pos])])));

const grid = new Map();
function put(x, y, z, material) {
  grid.set(posKey([x, y, z]), [x, y, z, `block.${material}`]);
}

function box([x0, y0, z0], [x1, y1, z1], material) {
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) put(x, y, z, material);
    }
  }
}

// Der Zubringer bleibt unabhängig vom Startwert auf der Höhe des Hofplateaus.
box([0, 8, 5], [10, 10, 9], 'stone');
box([0, 11, 5], [10, 11, 9], 'cobble');
box([0, 12, 5], [10, 17, 7], 'air');

// Übereinanderliegende Felsbänke bilden den schrägen Bergrücken.
box([4, 0, 8], [23, 16, 27], 'stone');
box([6, 17, 10], [22, 20, 27], 'stone');
box([8, 21, 12], [20, 24, 27], 'stone');
box([11, 25, 16], [18, 27, 26], 'stone');
box([14, 28, 19], [16, 28, 23], 'gravel');

// Eine breite Treppe führt bis zum Knick. Der Fels über der Treppe bleibt geschlossen.
for (let z = 7; z <= 15; z++) {
  const feet = 12 - Math.max(0, z - 8);
  box([7, feet - 1, z], [9, feet - 1, z], 'cobble');
  box([7, feet, z], [9, feet + 3, z], 'air');
}
box([6, 11, 7], [6, 14, 7], 'log');
box([10, 11, 7], [10, 14, 7], 'log');
box([6, 15, 7], [10, 15, 7], 'log');
put(6, 15, 6, 'lantern');
put(10, 15, 6, 'lantern');

// Am Knick liegt die Erzader. Der zweite Gang führt quer zur ehemaligen Förderwinde.
box([7, 5, 15], [18, 8, 17], 'air');
box([7, 4, 15], [18, 4, 17], 'gravel');
put(6, 6, 15, 'ore_glimmer');
put(6, 6, 16, 'ore_glimmer');
put(7, 6, 18, 'ore_glimmer');
put(7, 7, 17, 'lantern');
put(12, 7, 15, 'lantern');
put(18, 7, 17, 'lantern');
put(9, 4, 16, 'plank');
put(16, 4, 17, 'plank');

// Ein verschließbarer Durchgang trennt Fördergang und Halle.
box([15, 4, 18], [17, 4, 21], 'cobble');
box([15, 5, 18], [17, 7, 21], 'air');
box([15, 7, 19], [17, 7, 19], 'cobble');
for (const [x, y, z] of KAMMGEBIRGE_GATE) put(WINDE[0] + x, WINDE[1] + y, WINDE[2] + z, 'log');

// Die Formerhalle ist breiter als der Fördergang und trägt ein steinernes Wächterbild.
box([11, 4, 21], [21, 4, 26], 'cobble');
box([11, 5, 21], [21, 10, 26], 'air');
for (const x of [11, 21]) {
  box([x, 5, 21], [x, 9, 21], 'brick');
  box([x, 5, 26], [x, 9, 26], 'brick');
  put(x, 7, 22, 'lantern');
}
box([15, 5, 26], [17, 8, 26], 'cobble');
box([14, 7, 26], [18, 7, 26], 'brick');
put(16, 9, 26, 'stone');
put(16, 8, 25, 'lantern');
for (const pos of Object.values(WHEELS)) put(...pos, 'former_wheel');

// Zwei Steine der Former mit Inschrift: neben der Treppe und in der Halle (W3). Welche Inschrift, bestimmt sim/wild.js.
for (const [x, y, z] of [[7, 12, 6], [20, 5, 25]]) { put(x, y, z, 'former_stone'); put(x, y + 1, z, 'inscription'); }

const anchors = [
  ['eingang', 'door', [0, 12, 7]],
  ['erzader', 'path', [8, 5, 16]],
  ['formerhalle', 'door', [16, 5, 21]],
  ['gegengewicht', 'path', [12, 5, 23]],
  ['story-stein', 'path', [4, 12, 6]],
  ['waechter', 'path', [16, 5, 24]],
  ['winde', 'path', WINDE],
].map(([id, kind, pos]) => Object.freeze({ id, kind, pos: Object.freeze(pos) }));

const ordered = [...grid.values()].sort(comparePos);
const palette = Object.freeze(['block.air', ...new Set(ordered.map((cell) => cell[3]).filter((id) => id !== 'block.air'))]);
const indices = new Map(palette.map((id, i) => [id, i]));

export default Object.freeze({
  format: 1,
  id: 'kammgebirge',
  size: SIZE,
  palette,
  cells: Object.freeze(ordered.map(([x, y, z, id]) => Object.freeze([x, y, z, indices.get(id)]))),
  anchors: Object.freeze(anchors),
});
