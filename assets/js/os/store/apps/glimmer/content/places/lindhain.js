// Lindhain als PlaceV1. Der Kiesweg am Südrand führt zum Hof Weidenhang.
export const LINDHAIN_ORIGIN = Object.freeze([-21, 12, -51]);

/** Brunnen auf dem Marktplatz (G15), Zellen relativ zu seiner Mitte: acht Bruchsteine um das Wasser, zwei Stützen, ein Dach. */
export const WELL_CELLS = Object.freeze([
  [0, 0, 0, 'block.water'],
  ...[-1, 0, 1].flatMap((dz) => [-1, 0, 1].filter((dx) => dx || dz).map((dx) => [dx, 0, dz, 'block.cobble'])),
  ...[-1, 1].flatMap((dx) => [1, 2].map((dy) => [dx, dy, 0, 'block.log'])),
  ...[-1, 0, 1].map((dx) => [dx, 3, 0, 'block.roof']),
].map((cell) => Object.freeze(cell)));
/** Seine Mitte, von der Platzmitte (Anker market) aus. Der Anker brunnen liegt dort, in der Wasserzelle. */
export const WELL_FROM_MARKET = Object.freeze([3, 0, 0]);

const SIZE = Object.freeze([43, 26, 37]);
const GROUND = 7; // Welt y 19, dieselbe Bodenhöhe wie am Hof
const FEET = GROUND + 1;
const cells = new Map();
const anchors = [];

function put(x, y, z, block) {
  cells.set(`${x},${y},${z}`, [x, y, z, `block.${block}`]);
}

function box(x0, x1, z0, z1, y0, y1, block) {
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) put(x, y, z, block);
    }
  }
}

function anchor(id, kind, x, z) {
  anchors.push(Object.freeze({ id, kind, pos: Object.freeze([x, FEET, z]) }));
}

// Der Tal-Generator liefert hier je nach Weltstartwert unterschiedliche Hügel.
// Fundament und Aushub überdecken die möglichen Höhen von Generator 1 an jeder
// Ortszelle. Unter y 19 reicht der Stein bis in das niedrigste mögliche Gelände.
function terrace(x, z, surface) {
  const wx = LINDHAIN_ORIGIN[0] + x;
  const wz = LINDHAIN_ORIGIN[2] + z;
  const radius = Math.floor(Math.hypot(wx, wz));
  const lift = radius >= 44 ? (radius - 44) >> 3 : 0;
  // Rauschen liefert 0 bis 20 Höhenzellen. Auf dem Hofplateau sind es exakt y 19.
  const blend = Math.min(16, Math.max(0, radius - 28));
  const low = 19 + (((12 + lift - 19) * blend) >> 4);
  const high = 19 + (((32 + lift - 19) * blend) >> 4);
  for (let y = low + 1; y < 19; y++) put(x, y - LINDHAIN_ORIGIN[1], z, 'stone');
  put(x, GROUND, z, surface);
  for (let y = 20; y <= high; y++) put(x, y - LINDHAIN_ORIGIN[1], z, 'air');
}

for (let z = 0; z <= 30; z++) {
  for (let x = 0; x < SIZE[0]; x++) {
    const square = x >= 9 && x <= 33 && z >= 16 && z <= 21;
    const lane = (z >= 7 && z <= 8) || (x >= 20 && x <= 22) || z === 15;
    terrace(x, z, square ? ((x + z) % 4 === 0 ? 'cobble' : 'stone') : lane ? 'gravel' : 'grass');
  }
}
for (let z = 30; z < SIZE[2]; z++) {
  for (let x = 26; x <= 28; x++) terrace(x, z, 'gravel');
}

// Ein niedriger Rand fasst die Terrasse. Die Straße zwischen den beiden
// Laternen bleibt am Südtor offen und führt eben auf das Hofplateau.
for (let x = 0; x < SIZE[0]; x++) {
  put(x, FEET, 0, 'fence');
  if (x < 26 || x > 28) put(x, FEET, 30, 'fence');
}
for (let z = 1; z < 30; z++) {
  put(0, FEET, z, 'fence');
  put(42, FEET, z, 'fence');
}
for (const x of [25, 29]) put(x, FEET + 1, 30, 'lantern');
anchor('spawn.1', 'spawn', 26, 29);
anchor('spawn.2', 'spawn', 28, 29);
anchor('market', 'path', 20, 18);

function cottage(id, x, z, facing, wall, roof) {
  const front = z + 2 * facing;
  const rear = z - 2 * facing;
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
      const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
      put(x + dx, FEET, z + dz, corner ? 'log' : 'cobble');
      box(x + dx, x + dx, z + dz, z + dz, FEET + 1, FEET + 2, corner ? 'log' : wall);
    }
  }
  for (const dx of [-1, 1]) put(x + dx, FEET + 1, front, 'glass');
  put(x, FEET + 1, rear, 'glass');
  box(x, x, front, front, FEET, FEET + 1, 'air');
  put(x, FEET + 2, front, 'lantern');
  put(x - 1, FEET, rear + facing, 'bed');
  for (let step = 0; step < 3; step++) {
    const eave = 3 - step;
    box(x - 3, x + 3, z - eave, z + eave, FEET + 3 + step, FEET + 3 + step, roof);
  }
  anchor(`door.${id}`, 'door', x, front);
}

// Zwei Gassen nördlich des Marktes und die Häuserzeile am Südtor.
cottage('ole',     5,  4,  1, 'plank', 'thatch');
cottage('mira',   14,  4,  1, 'cobble', 'roof');
cottage('pim',    28,  4,  1, 'plank', 'thatch');
cottage('jorin',  37,  4,  1, 'log', 'thatch');
cottage('rosweth', 5, 12,  1, 'plank', 'thatch');
cottage('anselm', 14, 12,  1, 'log', 'thatch');
cottage('brannik',28, 12,  1, 'cobble', 'roof');
cottage('lotte',  37, 12,  1, 'brick', 'roof');
cottage('hedda',   5, 25, -1, 'brick', 'roof');
cottage('gerda',  14, 25, -1, 'plank', 'roof');
cottage('selma',  31, 25, -1, 'cobble', 'thatch');
cottage('fabius', 38, 25, -1, 'plank', 'thatch');
for (const x of [35, 41]) {
  for (const z of [24, 26]) put(x, FEET, z, 'log'); // Räder am überdachten Reisewagen
}

// Arbeitsorte, jeweils mit eigenem Gegenstand und freiem Standplatz davor.
function station(id, x, z, block, facing = 1) {
  put(x, FEET, z, block);
  anchor(`work.${id}`, 'path', x, z + facing);
}
station('hedda',   17, 16, 'table');
station('brannik', 27, 16, 'forge');
station('lotte',   37, 16, 'oven');
station('ole',      5, 16, 'barrel');
station('mira',    18,  4, 'table');
station('pim',     24,  5, 'crate');
station('rosweth',  6, 20, 'hay', -1);
station('anselm',  11, 20, 'hive', -1);
station('gerda',   14, 20, 'stove', -1);
station('jorin',   33,  6, 'workbench');
station('selma',   31, 20, 'table', -1);
station('fabius',  25, 20, 'crate', -1);

// Marktdächer, Beete, eingefasstes Wasserbecken und die Linden am Platz.
for (const [x, roof] of [[17, 'roof'], [25, 'thatch'], [31, 'roof']]) {
  const z = x === 17 ? 16 : 20;
  for (const dx of [-1, 1]) box(x + dx, x + dx, z, z, FEET, FEET + 2, 'log');
  box(x - 1, x + 1, z - 1, z + 1, FEET + 3, FEET + 3, roof);
  put(x, FEET + 2, z, 'lantern');
}
for (const [dx, dy, dz, block] of WELL_CELLS) put(23 + dx, FEET + dy, 18 + dz, block.slice(6));
anchor('brunnen', 'path', 23, 18);
box(3, 5, 19, 20, GROUND, GROUND, 'soil');
box(8, 8, 19, 21, GROUND, GROUND, 'soil');
box(2, 4, 16, 18, GROUND, GROUND, 'cobble');
box(2, 4, 16, 18, GROUND - 1, GROUND - 1, 'stone');
put(3, GROUND, 17, 'water');
for (const [x, z] of [[9, 17], [33, 18], [39, 19], [19, 10]]) {
  box(x, x, z, z, FEET, FEET + 3, 'log');
  box(x - 1, x + 1, z - 1, z + 1, FEET + 3, FEET + 4, 'leaves');
  put(x, FEET + 3, z, 'log');
  put(x, FEET + 5, z, 'leaves');
}
// Zaun und Grenzsteine für Heddas Vorgarten. Die Grenzsteine markieren die
// unteren Ecken der gesamten Parzelle einschließlich Dachüberstand.
for (const [x, z] of [[7, 22], [8, 22], [8, 23]]) put(x, FEET, z, 'fence');
for (const [x, z] of [[2, 22], [8, 28]]) put(x, FEET, z, 'cobble');
for (const [x, z] of [[11, 21], [23, 16], [35, 18]]) {
  put(x, FEET, z, 'fence');
  put(x, FEET + 1, z, 'lantern');
}
for (let z = 21; z < 30; z++) {
  put(27, GROUND, z, 'gravel');
  put(28, GROUND, z, 'gravel');
}

const ordered = [...cells.values()].sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
const palette = Object.freeze(['block.air', ...new Set(ordered.map((cell) => cell[3]).filter((id) => id !== 'block.air'))]);
const indices = new Map(palette.map((id, i) => [id, i]));

export default Object.freeze({
  format: 1,
  id: 'lindhain',
  size: SIZE,
  palette,
  cells: Object.freeze(ordered.map(([x, y, z, id]) => Object.freeze([x, y, z, indices.get(id)]))),
  anchors: Object.freeze(anchors.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
});
