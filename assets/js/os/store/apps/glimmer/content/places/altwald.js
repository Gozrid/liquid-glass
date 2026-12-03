// Altwald: Waldlichtung westlich von Weidenhang, als Bauplan im Ortsformat 1.
import { comparePos, posKey, worldToPlace } from '../../place-format.js';

export const ALTWALD_ORIGIN = Object.freeze([-42, 11, -11]);
const SIZE = Object.freeze([26, 22, 23]);
const FEET = 20;
const BRIDGE = [-23, FEET, 1];

// Die Öffnung liegt zwischen den beiden verbliebenen Brückenköpfen.
export const ALTWALD_BRIDGE_OFFSETS = Object.freeze([-5, -4, -3].flatMap((x) =>
  [-1, 0, 1].map((z) => Object.freeze([x, -1, z]))));

const grid = new Map();
function put(x, y, z, material) {
  const pos = worldToPlace(ALTWALD_ORIGIN, [x, y, z]);
  grid.set(posKey(pos), [...pos, `block.${material}`]);
}
function box([x0, y0, z0], [x1, y1, z1], material) {
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) put(x, y, z, material);
    }
  }
}

// Die Laufflächen und der freie Luftraum sind für alle Startwerte gleich.
box([-42, 11, -11], [-17, 18, 11], 'stone');
box([-42, 19, -11], [-17, 19, 11], 'grass');
box([-42, 20, -11], [-17, 32, 11], 'air');
box([-29, 13, -11], [-25, 19, 11], 'air');
box([-28, 12, -11], [-26, 12, 11], 'gravel');
// Im Süden führt eine schmale Gerölltreppe aus der Schlucht zurück zum Hofufer.
for (let i = 0; i < 6; i++) {
  box([-25, 12, 5 + i], [-25, 12 + i, 5 + i], 'stone');
  put(-25, 13 + i, 5 + i, 'cobble');
}

box([-24, 19, 0], [-17, 19, 2], 'gravel');
box([-35, 19, 0], [-30, 19, 2], 'gravel');
for (const x of [-29, -25]) {
  box([x, 17, 0], [x, 18, 2], 'log');
  box([x, 19, 0], [x, 19, 2], 'plank');
  for (const z of [-1, 3]) {
    put(x, 19, z, 'log');
    put(x, 20, z, 'fence');
  }
}

function tree(x, z, crown) {
  box([x - 1, crown, z - 1], [x + 1, crown + 1, z + 1], 'leaves');
  box([x, crown + 2, z - 1], [x, crown + 2, z + 1], 'leaves');
  box([x - 1, crown + 2, z], [x + 1, crown + 2, z], 'leaves');
  box([x, FEET, z], [x, crown, z], 'log');
}
for (const [x, z, crown] of [
  [-41, -7, 24], [-40, 6, 24], [-36, -7, 23], [-35, 8, 24], [-32, -4, 24], [-31, 7, 23],
  [-23, -8, 24], [-22, 7, 24], [-19, -4, 23], [-18, 5, 23],
]) tree(x, z, crown);

// Zwei Sockel und ein Sturz aus Stein markieren den Eingang des Schreins.
box([-40, 19, -2], [-33, 19, 4], 'cobble');
for (const z of [-1, 3]) {
  box([-35, 20, z], [-35, 23, z], 'stone');
  put(-34, 20, z, 'lantern');
}
box([-35, 23, -1], [-35, 23, 3], 'stone');
put(-35, 24, 1, 'lantern');

// Der Wurzelwächter steht am hinteren Ende, zwischen zwei freien Rätselplätzen.
box([-40, 20, 1], [-40, 24, 1], 'log');
box([-40, 22, -1], [-40, 23, 3], 'log');
for (const z of [-1, 3]) put(-40, 21, z, 'leaves');
for (const z of [0, 2]) put(-39, 20, z, 'log');
put(-39, 22, 1, 'lantern');
put(-40, 24, 0, 'leaves');
put(-40, 24, 2, 'leaves');
put(-40, 25, 1, 'leaves');

// Der versetzbare Story-Stein ist der freie Marker neben diesem Sockel.
put(-20, 20, 3, 'cobble');
put(-20, 21, 3, 'lantern');

const anchors = [
  ['bruecke', 'path', BRIDGE],
  ['eingang', 'door', [-17, FEET, 1]],
  ['schrein', 'door', [-34, FEET, 1]],
  ['story-stein', 'path', [-20, FEET, 1]],
  ['waechter', 'path', [-38, FEET, 1]],
  ['wurzel-links', 'path', [-38, FEET, -1]],
  ['wurzel-rechts', 'path', [-38, FEET, 3]],
].map(([id, kind, pos]) => Object.freeze({ id, kind, pos: Object.freeze(worldToPlace(ALTWALD_ORIGIN, pos)) }));

const ordered = [...grid.values()].sort(comparePos);
const palette = Object.freeze(['block.air', ...new Set(ordered.map((cell) => cell[3]).filter((id) => id !== 'block.air'))]);
const indices = new Map(palette.map((id, i) => [id, i]));

export default Object.freeze({
  format: 1,
  id: 'altwald',
  size: SIZE,
  palette,
  cells: Object.freeze(ordered.map(([x, y, z, id]) => Object.freeze([x, y, z, indices.get(id)]))),
  anchors: Object.freeze(anchors),
});
