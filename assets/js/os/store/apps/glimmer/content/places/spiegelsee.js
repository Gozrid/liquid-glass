// Zwei Uferwege führen vom Hof zur Schleuse und der Steg zum versunkenen Dorf.
//
// Zwei Fassungen desselben Orts (W4): Die Vorgabe räumt bis y 33 frei, denn in älteren Welten hängt sonst ein Hügel über dem See.
// `spiegelseeLow` reicht nur bis y 27 wie bis Fassung 1.1. Seine Maße gelten weiter für die Platzsuche, und er bleibt liegen, wo über
// dem See schon ein anderer Ort oder die Weltdecke ist (save/migrations.js · regionPlacements).
import { comparePos, posKey, worldToPlace } from '../../place-format.js';

export const SPIEGELSEE_ORIGIN = Object.freeze([-12, 12, 16]);
const SIZE = Object.freeze([25, 22, 29]);
const LOW = 16;             // Höhe bis Fassung 1.1
const FEET = 20;
const WEST_STATION = [-6, FEET, 28];
const GATE_Z = 30;
const gate = [-1, 0, 1].flatMap((x) => [20, 21].map((y) => [x, y, GATE_Z]));
// Unter der östlichen Mauer hebt dieselbe Winde das Schütz. Dadurch speist die obere Kammer das Ruinenbecken.
gate.push([3, 18, GATE_Z]);
export const SPIEGELSEE_GATE_BLOCK = 'block.fence';
export const SPIEGELSEE_GATE_OFFSETS = Object.freeze(gate.map((pos) =>
  Object.freeze(worldToPlace(WEST_STATION, pos))));

const WEST_GAUGE = [0, 1, 2, 3].map((n) => [-8, FEET + n, 26]), EAST_GAUGE = [0, 1, 2, 3].map((n) => [8, FEET + n, 26]);
const fromWest = (pos) => Object.freeze(worldToPlace(WEST_STATION, pos));
/** Rätsel „Zwei Pegel“ (sim/puzzles.js · dials), Versätze zur Weststation: Das Westrad (mark) hebt den Pegel im Osten und umgekehrt. */
export const SPIEGELSEE_DIALS = Object.freeze({
  gauges: Object.freeze({ mark: Object.freeze(EAST_GAUGE.map(fromWest)), partnerMark: Object.freeze(WEST_GAUGE.map(fromWest)) }),
  goals: Object.freeze({ mark: 2, partnerMark: 1 }),
  wheel: Object.freeze({ mark: fromWest([-7, FEET, 29]), partnerMark: fromWest([7, FEET, 29]) }),
});

/** Pegel mit Kerbe und Blenden an beiden Ufern als [von, bis] in Ortszellen. Neu in Fassung 1.2, siehe save/content-6/g2.js. */
export const SPIEGELSEE_BOXES = Object.freeze([[-9, -7, 26], [7, 9, 26], [-5, -5, 27], [5, 5, 27], [-8, -7, 25], [7, 8, 25]].map(([from, to, z]) => Object.freeze([[from, FEET, z], [to, FEET + 3, z]]
  .map((pos) => Object.freeze(worldToPlace(SPIEGELSEE_ORIGIN, pos))))));

const grid = new Map();
function put(x, y, z, blockId) {
  const pos = worldToPlace(SPIEGELSEE_ORIGIN, [x, y, z]);
  grid.set(posKey(pos), [...pos, blockId]);
}
function box([x0, y0, z0], [x1, y1, z1], material) {
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) put(x, y, z, `block.${material}`);
    }
  }
}

box([-12, 12, 16], [12, 18, 44], 'stone');
box([-12, 19, 16], [12, 19, 44], 'grass');
box([-12, 20, 16], [12, 33, 44], 'air');
box([-9, 19, 17], [9, 19, 20], 'gravel');
for (const x of [-7, 5]) box([x, 19, 21], [x + 2, 19, 31], 'gravel');

// Die Schleusenmauer hält die obere Kammer einen Block höher als das Ruinenbecken.
box([-4, 15, 21], [4, 19, 29], 'air');
box([-4, 17, 21], [4, 18, 29], 'water');
box([-8, 14, 31], [8, 19, 42], 'air');
box([-8, 15, 31], [8, 17, 42], 'water');
box([-8, 19, 30], [8, 19, 30], 'cobble');
box([-1, 19, 20], [1, 19, 41], 'plank');
for (const z of [22, 27, 33, 39]) {
  for (const x of [-1, 1]) box([x, 13, z], [x, 18, z], 'log');
}

for (const x of [-7, 7]) {
  put(x, 20, 29, 'block.former_wheel');
  put(x, 21, 29, 'block.lantern');
  // Zwei Pegel (G2): vier Formersteine übereinander, offen nach Süden zum Rad am selben Ufer. Blenden verdecken ihn zur Seemitte und nach
  // Norden, eine weitere am Wegrand den flachen Blick vom anderen Ufer auf die Vorderseite (Sichtprüfung: k30.test.mjs). Höher dürfen sie
  // nicht werden, dort oben fährt im Finale die Kamera vorbei (finale-tal.js). Außen hängt eine Laterne als Kerbe an der Zielstufe.
  const side = Math.sign(x), [cells, goal] = side > 0 ? [EAST_GAUGE, 2] : [WEST_GAUGE, 1];
  box([x, FEET, 26], [x, FEET + 3, 26], 'former_stone');
  box([Math.min(x, x + side), FEET, 25], [Math.max(x, x + side), FEET + 3, 25], 'former_stone');
  box([5 * side, FEET, 27], [5 * side, FEET + 3, 27], 'former_stone');
  cells.forEach((pos, i) => put(...pos, i ? 'block.former_dark' : 'block.former_light'));
  put(x + 2 * side, FEET + goal, 26, 'block.lantern');
}
for (const x of [-2, 2]) box([x, 20, GATE_Z], [x, 23, GATE_Z], 'cobble');
box([-2, 22, GATE_Z], [2, 23, GATE_Z], 'cobble');
for (const [x, y, z] of gate) put(x, y, z, SPIEGELSEE_GATE_BLOCK);
put(-2, 24, GATE_Z, 'block.lantern');
put(2, 24, GATE_Z, 'block.lantern');
put(2, 20, 18, 'block.barrel');
put(2, 21, 18, 'block.lantern');

// Das Wasser überdeckt die Fundamente und Fenster; der Glockenturm ragt daraus hervor.
for (const x of [-7, 3]) {
  box([x, 14, 34], [x + 4, 14, 38], 'cobble');
  box([x, 15, 36], [x, 17, 38], 'brick');
  box([x, 15, 38], [x + 4, 17, 38], 'brick');
  box([x + 3, 17, 33], [x + 4, 17, 35], 'roof');
}
for (const x of [-3, 3]) {
  box([x, 14, 40], [x, 24, 40], 'cobble');
  put(x, 22, 39, 'block.lantern');
}
box([-3, 23, 40], [3, 24, 40], 'cobble');
box([-2, 25, 40], [2, 25, 40], 'roof');
put(0, 26, 40, 'block.roof');
put(0, 22, 40, 'block.lantern');

// Rückweg nach einem Sturz vom Steg (W1): „Springen“ hebt im Wasser bis zum Spiegel und einen guten Block darüber. In der oberen Kammer
// genügt das überall. Das Ruinenbecken hat einen Rand zwei Blöcke über dem Wasser: Dort führen Simse an beiden Längsseiten hinauf, dazu
// die Ufertreppe im Südosten.
box([-4, 19, 24], [-4, 19, 26], 'cobble');
box([8, 18, 39], [8, 18, 41], 'cobble');
box([7, 17, 39], [7, 17, 41], 'cobble');
/** Simse des Ruinenbeckens als [von, bis] in Ortszellen. Neu in Fassung 1.2, siehe save/content-6/w1.js. */
export const SPIEGELSEE_LEDGES = Object.freeze([-8, 8].map((x) => Object.freeze([[x, 14, 31], [x, 18, 42]]
  .map((pos) => Object.freeze(worldToPlace(SPIEGELSEE_ORIGIN, pos))))));
box([-8, 14, 31], [-8, 18, 42], 'cobble');
box([8, 14, 31], [8, 18, 42], 'cobble');

// Zwei Steine der Former mit Inschrift, je Uferweg einer (W3). Welche Inschrift, bestimmt sim/wild.js.
for (const x of [-10, 10]) { put(x, FEET, 41, 'block.former_stone'); put(x, FEET + 1, 41, 'block.inscription'); }

const anchors = [
  ['eingang', 'door', [0, FEET, 16]],
  ['schleuse-ost', 'path', [6, FEET, 28]],
  ['schleuse-west', 'path', WEST_STATION],
  ['story-stein', 'path', [0, FEET, 19]],
  ['waechter', 'path', [0, FEET, 38]],
].map(([id, kind, pos]) => Object.freeze({ id, kind, pos: Object.freeze(worldToPlace(SPIEGELSEE_ORIGIN, pos)) }));

const ordered = [...grid.values()].sort(comparePos);
const palette = Object.freeze(['block.air', ...new Set(ordered.map((cell) => cell[3]).filter((id) => id !== 'block.air'))]);
const indices = new Map(palette.map((id, i) => [id, i]));

const spiegelsee = Object.freeze({
  format: 1,
  id: 'spiegelsee',
  size: SIZE,
  palette,
  cells: Object.freeze(ordered.map(([x, y, z, id]) => Object.freeze([x, y, z, indices.get(id)]))),
  anchors: Object.freeze(anchors),
});
export default spiegelsee;
export const spiegelseeLow = Object.freeze({
  ...spiegelsee, size: Object.freeze([SIZE[0], LOW, SIZE[2]]), cells: Object.freeze(spiegelsee.cells.filter(([, y]) => y < LOW)),
});
