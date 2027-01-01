// Dämmermoor: Bohlenwege und eine versunkene Lichtung südwestlich des Hofs.
import { comparePos, posKey, worldToPlace } from '../../place-format.js';

export const DAEMMERMOOR_ORIGIN = Object.freeze([-36, 12, 16]);
const SIZE = Object.freeze([20, 24, 20]);
const FEET = 20;
const WEST_LIGHT = [-31, FEET, 24];
const GATE = [-26, FEET, 27];
export const DAEMMERMOOR_GATE_OFFSETS = Object.freeze(
  [0, 1].flatMap((dy) => [0, 1, 2].map((dx) => Object.freeze([
    GATE[0] + dx - WEST_LIGHT[0], dy, GATE[2] - WEST_LIGHT[2],
  ]))),
);

/** Stellen des Irrlichts relativ zum westlichen Moorlicht (G2): über dem Torfbecken, neben dem Baum im Westen, neben dem Baum im Osten, am Torbalken. */
export const DAEMMERMOOR_WISP = Object.freeze([[-26, 19, 24], [-33, 22, 20], [-18, 23, 26], [-25, 22, 26]]
  .map((pos) => Object.freeze(worldToPlace(WEST_LIGHT, pos))));

const grid = new Map();
function put(x, y, z, material) {
  const pos = worldToPlace(DAEMMERMOOR_ORIGIN, [x, y, z]);
  grid.set(posKey(pos), [...pos, `block.${material}`]);
}
function box([x0, y0, z0], [x1, y1, z1], material) {
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) put(x, y, z, material);
    }
  }
}

box([-35, 12, 17], [-17, 17, 34], 'dirt');
box([-35, 18, 17], [-17, 35, 34], 'air');
box([-35, 18, 17], [-17, 18, 34], 'water');
box([-35, 18, 17], [-33, 19, 34], 'dirt');
box([-18, 18, 17], [-17, 19, 34], 'dirt');

// Der Zugang trifft das Hofplateau. Die beiden Bohlenarme verlaufen um ein Torfbecken.
box([-20, 19, 16], [-17, 19, 24], 'gravel');
box([-20, 20, 16], [-17, 35, 16], 'air');
box([-22, 19, 20], [-19, 19, 25], 'plank');
box([-32, 19, 21], [-22, 19, 22], 'plank');
box([-32, 19, 23], [-30, 19, 26], 'plank');
box([-32, 19, 25], [-19, 19, 26], 'plank');

box([-32, 19, 28], [-19, 19, 33], 'grass');
box([-26, 19, 25], [-24, 19, 31], 'cobble');
box([-32, 20, 27], [-27, 21, 27], 'stone');
box([-23, 20, 27], [-19, 21, 27], 'stone');
box(GATE, [-24, 21, 27], 'fence');
box([-27, 22, 27], [-23, 22, 27], 'log');
for (const x of [-27, -23]) put(x, 23, 27, 'lantern');

// Zwei niedrige Laternenpaare markieren die Standflächen. Hinter dem Gatter steht die Wächterin.
for (const [x, z] of [[-19, 18], [-32, 23], [-32, 24], [-19, 23], [-19, 24]]) {
  put(x, FEET, z, 'log');
  put(x, FEET + 1, z, 'lantern');
}
box([-26, 20, 32], [-24, 20, 32], 'cobble');
box([-25, 21, 32], [-25, 22, 32], 'log');
box([-26, 22, 32], [-24, 22, 32], 'log');
put(-25, 23, 32, 'stone');
put(-25, 22, 31, 'lantern');
for (const [x, z, height] of [[-34, 20, 3], [-34, 26, 4], [-34, 31, 5], [-17, 26, 4], [-17, 32, 5]]) {
  box([x, FEET, z], [x, FEET + height, z], 'log');
  put(x, FEET + height - 1, z - 1, 'log');
  put(x, FEET + height, z + 1, 'log');
}

// Drei Steine der Former mit Inschrift: zwei auf der Lichtung hinter dem Tor, einer am Westufer (W3). Welche Inschrift, bestimmt sim/wild.js.
for (const [x, z] of [[-31, 29], [-20, 33], [-35, 25]]) { put(x, FEET, z, 'former_stone'); put(x, FEET + 1, z, 'inscription'); }

const anchors = [
  ['eingang', 'door', [-18, FEET, 16]],
  ['moorlicht-ost', 'path', [-20, FEET, 24]],
  ['moorlicht-west', 'path', WEST_LIGHT],
  ['story-stein', 'path', [-18, FEET, 19]],
  ['waechterin', 'path', [-25, FEET, 30]],
].map(([id, kind, pos]) => Object.freeze({ id, kind, pos: Object.freeze(worldToPlace(DAEMMERMOOR_ORIGIN, pos)) }));

const ordered = [...grid.values()].sort(comparePos);
const palette = Object.freeze(['block.air', ...new Set(ordered.map((cell) => cell[3]).filter((id) => id !== 'block.air'))]);
const indices = new Map(palette.map((id, i) => [id, i]));

export default Object.freeze({
  format: 1,
  id: 'daemmermoor',
  size: SIZE,
  palette,
  cells: Object.freeze(ordered.map(([x, y, z, id]) => Object.freeze([x, y, z, indices.get(id)]))),
  anchors: Object.freeze(anchors),
});
