// Himmelsinseln: Ballonwiese hinter dem Hof und schwebende Inseln bis zur Krone des Leuchtbaums (Ortsformat 1).
// Eigentümer: Geschichte (G). Vertrag: technik.md 15.1 und 15.2. Reine Daten, bei jedem Laden gleich, tief eingefroren.
//
// Ein Quader von der Talwiese bis unter die Weltgrenze (Welt x 22…69, y 12…63, z −60…−17). Nordöstlich an den Hof und östlich
// an Lindhain anschließend, ohne Überschneidung mit deren Bauplänen. Zwischen Wiese und Inseln bleibt das Gelände unberührt.
// Lage in Weltkoordinaten (x nach Osten, z nach Süden):
//
//   Ballonwiese   x 22…32, z −29…−17 eben auf y 19, darüber Luft bis y 34. Zugang vom Hofplateau bei x 23…24, z −17.
//                 Korb x 25…29, z −27…−23 (Boden y 19, Rand y 20 mit drei Lücken), Hülle mit vier Rissen darüber.
//   Landeinsel    Mitte (31, −40), Oberfläche y 44. Landekorb der Former x 29…33, z −42…−38.
//   Harfeninsel   Mitte (48, −40), Oberfläche y 46. Stege nach Westen (Landeinsel), Norden, Süden und Osten.
//   Windharfen    zwei Inselchen (48, −53) und (48, −27), Oberfläche y 47, je eine Harfe am äußeren Rand.
//   Sturmplatz    Mitte (62, −40), Oberfläche y 48. Der Sturmwächter steht am Ostrand. Sturmwand A auf dem Steg bei x 54.
//   Krone         Astplattform um (62, −54) auf y 52, Stamm bis y 53, Kronendach aus schlafendem Laub y 56…63.
//                 Treppe von Norden des Sturmplatzes (z −45…−48), davor Sturmwand B bei z −45.
//   Stamm         unter der Krone von y 50 bis y 12 in den Boden, nach unten breiter, mit acht Wurzeln. Die vier geraden tragen je
//                 Höhe außen eine Ader aus schlafendem Laub, die mit der Krone aufleuchtet.
//
// Exporte: default (der Ort) · HIMMELSINSELN_ORIGIN · BALLOON_REPAIR (Lücken und Risse relativ zu korb-tal) ·
//   VALLEY_BALLOON_GONE (Ballonwiese ohne Ballon) ·
//   STORM_WALL_A (relativ zu harfe-nord) · STORM_WALL_B (relativ zu waechter) · CROWN_LEAVES (relativ zu herz: alles, was mit dem
//   Schritt vereint aufleuchtet, Kronendach und Adern) · TRUNK_VEINS (nur die Adern) · TRUNK (jede Zelle des Stamms samt Wurzeln und
//   Adern, für save/content-6/p2.js) · BASKET (Korbzellen relativ zum Korbanker, { min, max }).

import { comparePos, worldToPlace } from '../../place-format.js';

export const HIMMELSINSELN_ORIGIN = Object.freeze([22, 12, -60]);
const SIZE = Object.freeze([48, 52, 44]);

/** Zellen des Korbs relativ zu seinem Anker (Mitte des Innenraums auf Fußhöhe): Boden und Rand, 5 × 5. */
export const BASKET = Object.freeze({ min: Object.freeze([-2, -1, -2]), max: Object.freeze([2, 0, 2]) });

const VALLEY_BASKET = [27, 20, -25];
const ISLAND_BASKET = [31, 45, -40];
const NORTH_HARP = [48, 48, -54];
const SOUTH_HARP = [48, 48, -26];
const GUARDIAN = [61, 49, -40];
const HEART = [62, 54, -54];

const grid = new Map();
const keyOf = (x, y, z) => `${x},${y},${z}`;
const inside = (x, y, z) => x >= HIMMELSINSELN_ORIGIN[0] && x < HIMMELSINSELN_ORIGIN[0] + SIZE[0]
  && y >= HIMMELSINSELN_ORIGIN[1] && y < HIMMELSINSELN_ORIGIN[1] + SIZE[1]
  && z >= HIMMELSINSELN_ORIGIN[2] && z < HIMMELSINSELN_ORIGIN[2] + SIZE[2];
function put(x, y, z, material) {
  if (!inside(x, y, z)) throw new Error(`himmelsinseln: ${x},${y},${z} liegt außerhalb des Orts`);
  grid.set(keyOf(x, y, z), `block.${material}`);
}
const has = (x, y, z) => grid.has(keyOf(x, y, z));
function box([x0, y0, z0], [x1, y1, z1], material) {
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) put(x, y, z, material);
}
/** Fester kleiner Wert 0…1 aus der Zelle (kein Zufall: jede Ladung gleich). */
function noise(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------- Ballonwiese ----------
box([22, 12, -29], [32, 18, -17], 'dirt');
box([22, 19, -29], [32, 19, -17], 'grass');
box([22, 20, -29], [32, 34, -17], 'air');
box([23, 19, -22], [24, 19, -17], 'gravel');
put(22, 20, -20, 'fence');
put(22, 21, -20, 'lantern');

/** Korb 5 × 5 um die Mitte c (Fußhöhe): Boden darunter, Rand auf Fußhöhe, gaps bleiben offen. */
function basket([cx, cy, cz], gaps = []) {
  box([cx - 2, cy - 1, cz - 2], [cx + 2, cy - 1, cz + 2], 'basket');
  for (let z = cz - 2; z <= cz + 2; z++) for (let x = cx - 2; x <= cx + 2; x++) {
    const rim = Math.abs(x - cx) === 2 || Math.abs(z - cz) === 2;
    if (!rim) put(x, cy, z, 'air');
    else put(x, cy, z, gaps.some((g) => g[0] === x - cx && g[2] === z - cz) ? 'air' : 'basket');
  }
}

const GAPS = [[-2, 0, 0], [2, 0, -1], [0, 0, 2]];
basket(VALLEY_BASKET, GAPS);
for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) box([VALLEY_BASKET[0] + dx, 21, VALLEY_BASKET[2] + dz], [VALLEY_BASKET[0] + dx, 23, VALLEY_BASKET[2] + dz], 'fence');

// Hülle: hohle Ellipse über dem Korb, unten offen. Vier Risse bleiben Luft, bis die Reparatur sie schließt.
const ENVELOPE = { c: [VALLEY_BASKET[0] + 0.5, 28.5, VALLEY_BASKET[2] + 0.5], r: [4.2, 4.8, 4.2] };
const inEnvelope = (x, y, z) => ((x + 0.5 - ENVELOPE.c[0]) / ENVELOPE.r[0]) ** 2 + ((y + 0.5 - ENVELOPE.c[1]) / ENVELOPE.r[1]) ** 2
  + ((z + 0.5 - ENVELOPE.c[2]) / ENVELOPE.r[2]) ** 2 <= 1;
const shell = [];
for (let y = 24; y <= 33; y++) for (let z = -30; z <= -20; z++) for (let x = 22; x <= 32; x++) {
  if (!inEnvelope(x, y, z)) continue;
  const edge = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !inEnvelope(x + a, y + b, z + c));
  const mouth = y === 24 && Math.hypot(x + 0.5 - ENVELOPE.c[0], z + 0.5 - ENVELOPE.c[2]) < 1.6;
  if (edge && !mouth) shell.push([x, y, z]);
}
// Risse: die südlichsten Hüllenzellen in zwei Spalten und die östlichste in einer Zeile
const southmost = (x, y) => shell.filter((c) => c[0] === x && c[1] === y).sort((a, b) => b[2] - a[2])[0];
const eastmost = (y, z) => shell.filter((c) => c[1] === y && c[2] === z).sort((a, b) => b[0] - a[0])[0];
const TEARS = [southmost(27, 28), southmost(27, 29), southmost(28, 29), eastmost(28, -25)];
for (const [x, y, z] of shell) put(x, y, z, TEARS.some((t) => t[0] === x && t[1] === y && t[2] === z) ? 'air' : 'envelope');

export const BALLOON_REPAIR = Object.freeze({
  gaps: Object.freeze(GAPS.map((g) => Object.freeze([...g]))),
  tears: Object.freeze(TEARS.map((pos) => Object.freeze(worldToPlace(VALLEY_BASKET, pos)))),
});

/** Die Ballonwiese ohne den Ballon, relativ zu korb-tal: für Szenen, die vor seiner Reparatur spielen (blocks, [x, y, z, 'block.id']). */
export const VALLEY_BALLOON_GONE = Object.freeze([...grid].filter(([, id]) => id === 'block.basket' || id === 'block.envelope').map(([key]) => key.split(',').map(Number))
  .concat([[-2, -2], [2, -2], [-2, 2], [2, 2]].flatMap(([dx, dz]) => [21, 22, 23].map((y) => [VALLEY_BASKET[0] + dx, y, VALLEY_BASKET[2] + dz])))
  .map((pos) => Object.freeze([...worldToPlace(VALLEY_BASKET, pos), pos[1] === 19 ? 'block.grass' : 'block.air'])));

// ---------- Inseln ----------
/** Schwebende Insel: Oberfläche auf top, Kegel aus Himmelsstein darunter, Wolkensaum am Rand. */
function island([cx, cz], top, radius, surface = 'grass') {
  for (let z = cz - radius - 2; z <= cz + radius + 2; z++) for (let x = cx - radius - 2; x <= cx + radius + 2; x++) {
    const d = Math.hypot(x - cx, z - cz);
    if (d <= radius + 0.4) {
      put(x, top, z, surface);
      const depth = 1 + Math.floor((radius + 0.4 - d) * 1.1 + noise(x, top, z) * 2);
      for (let y = top - 1; y >= top - depth; y--) put(x, y, z, 'skystone');
      if (d > radius - 1.2 && noise(x, 0, z) < 0.35) put(x, top - 1, z, 'cloud');
    } else if (d <= radius + 1.9 && noise(x, top, z) < 0.55) {
      put(x, top - 1, z, 'cloud');
      if (noise(z, top, x) < 0.4) put(x, top - 2, z, 'cloud');
    }
  }
}
/** Steg aus Wolken zwischen zwei Inseln: drei Zellen breit, Boden auf floorAt(t), seitlich Zaun. Inselzellen bleiben. */
function walkway(axis, from, to, across, floorAt) {
  const step = Math.sign(to - from);
  for (let t = from; t !== to + step; t += step) {
    const floor = floorAt(t);
    for (let w = -2; w <= 2; w++) {
      const [x, z] = axis === 'x' ? [t, across + w] : [across + w, t];
      if (Math.abs(w) === 2) {
        if (!has(x, floor, z)) put(x, floor, z, 'cloud');
        if (!has(x, floor + 1, z)) put(x, floor + 1, z, 'fence');
      } else if (!has(x, floor, z) || grid.get(keyOf(x, floor, z)) === 'block.cloud') {
        put(x, floor, z, 'cloud');
        for (let y = floor + 1; y <= floor + 3; y++) if (!has(x, y, z)) put(x, y, z, 'air');
      }
    }
  }
}

island([31, -40], 44, 6);
island([48, -40], 46, 5);
island([48, -53], 47, 3, 'skystone');
island([48, -27], 47, 3, 'skystone');
island([62, -40], 48, 4, 'skystone');

// Landekorb der Former auf der Landeinsel, an vier Pfosten mit Laternen vertäut
basket(ISLAND_BASKET);
for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
  box([ISLAND_BASKET[0] + dx, 45, ISLAND_BASKET[2] + dz], [ISLAND_BASKET[0] + dx, 46, ISLAND_BASKET[2] + dz], 'fence');
  put(ISLAND_BASKET[0] + dx, 47, ISLAND_BASKET[2] + dz, 'lantern');
}

// Stege: Landeinsel → Harfeninsel (steigt um zwei), Harfeninsel → beide Windharfen, Harfeninsel → Sturmplatz
walkway('x', 37, 43, -40, (x) => (x <= 39 ? 44 : x <= 41 ? 45 : 46));
walkway('z', -45, -50, 48, (z) => (z >= -47 ? 46 : 47));
walkway('z', -35, -30, 48, (z) => (z <= -33 ? 46 : 47));
walkway('x', 53, 58, -40, (x) => (x <= 54 ? 46 : x <= 56 ? 47 : 48));

/** Windharfe: zwei Stämme mit Saiten aus Zaun und einem Wolkenbalken, davor der Standplatz. */
function harp([x, y, z], dz) {
  const back = z + dz * 2;
  for (const dx of [-1, 1]) box([x + dx, y, back], [x + dx, y + 2, back], 'log');
  box([x, y, back], [x, y + 2, back], 'fence');
  box([x - 1, y + 3, back], [x + 1, y + 3, back], 'cloud');
  put(x - 1, y + 4, back, 'lantern');
  put(x + 1, y + 4, back, 'lantern');
}
harp(NORTH_HARP, -1);
harp(SOUTH_HARP, 1);

// Sturmwand A versperrt den Steg zum Sturmplatz, bis beide Harfen klingen.
const WALL_A = [];
for (let y = 47; y <= 49; y++) for (let z = -42; z <= -38; z++) WALL_A.push([54, y, z]);
for (const [x, y, z] of WALL_A) put(x, y, z, 'storm');
export const STORM_WALL_A = Object.freeze(WALL_A.map((pos) => Object.freeze(worldToPlace(NORTH_HARP, pos))));

// Der Sturmwächter: Sockel aus Himmelsstein, Leib aus Sturmwolken, Haupt aus Wolken mit zwei Laternenaugen.
box([64, 49, -41], [66, 49, -39], 'skystone');
box([64, 50, -41], [66, 52, -39], 'storm');
box([63, 51, -42], [63, 52, -42], 'storm');
box([63, 51, -38], [63, 52, -38], 'storm');
box([64, 53, -41], [66, 55, -39], 'cloud');
put(63, 54, -41, 'lantern');
put(63, 54, -39, 'lantern');

// Treppe vom Sturmplatz zur Krone, davor Sturmwand B
for (let z = -45; z >= -48; z--) {
  const floor = 48 + (-45 - z);
  box([61, floor, z], [63, floor, z], 'skystone');
  box([61, floor + 1, z], [63, floor + 4, z], 'air');
  for (const x of [60, 64]) { put(x, floor, z, 'skystone'); put(x, floor + 1, z, 'fence'); }
}
const WALL_B = [];
for (let y = 49; y <= 51; y++) for (let x = 60; x <= 64; x++) WALL_B.push([x, y, -45]);
for (const [x, y, z] of WALL_B) put(x, y, z, 'storm');
export const STORM_WALL_B = Object.freeze(WALL_B.map((pos) => Object.freeze(worldToPlace(GUARDIAN, pos))));

// ---------- Krone des Leuchtbaums ----------
const CROWN = [62, -54];
for (let y = 38; y <= 46; y++) for (let z = CROWN[1] - 4; z <= CROWN[1] + 4; z++) for (let x = CROWN[0] - 4; x <= CROWN[0] + 4; x++) {
  const d = Math.hypot(x - CROWN[0], (y - 43) * 1.6, z - CROWN[1]);
  if (d <= 4.2 && noise(x, y, z) < 0.8) put(x, y, z, 'cloud');
}
for (let z = CROWN[1] - 5; z <= CROWN[1] + 5; z++) for (let x = CROWN[0] - 5; x <= CROWN[0] + 5; x++) {
  const d = Math.hypot(x - CROWN[0], z - CROWN[1]);
  if (d > 5.4) continue;
  put(x, 52, z, d > 4.4 ? 'log' : 'plank');
  for (let y = 53; y <= 55; y++) put(x, y, z, 'air');
}
box([CROWN[0], 38, CROWN[1]], [CROWN[0], HEART[1] - 1, CROWN[1]], 'log');
for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(CROWN[0] + dx, 51, CROWN[1] + dz, 'log');
// Äste tragen das Dach an vier Ecken
for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) box([CROWN[0] + dx, 53, CROWN[1] + dz], [CROWN[0] + dx, 56, CROWN[1] + dz], 'log');
// Stamm bis in den Boden, darunter breiter, mit acht Wurzeln. Nur ganzzahlige Richtungen: jedes Gerät erhält dieselben Zellen.
// Er füllt nur, was frei oder Wolke ist. Plattform, Treppe und Sturmplatz bleiben, wie sie sind.
const STEM = [];
const VEINS = [];
const stemCells = new Set();
/** → true, wenn die Zelle zum Stamm gehört (auch vom vorigen Aufruf). */
function stem(x, y, z, material) {
  const key = keyOf(x, y, z);
  if (stemCells.has(key)) { if (material !== 'log') put(x, y, z, material); return true; }
  if (has(x, y, z) && grid.get(key) !== 'block.cloud') return false;
  put(x, y, z, material);
  stemCells.add(key);
  STEM.push([x, y, z]);
  return true;
}
for (let y = 12; y <= 50; y++) {
  const r = y >= 36 ? 2.3 : 2.3 + (36 - y) * 0.06;
  const reach = Math.min(6, r + Math.max(0, 36 - y) * 0.2);
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) if (dx * dx + dz * dz <= r * r) stem(CROWN[0] + dx, y, CROWN[1] + dz, 'log');
  for (const [ax, az] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const straight = ax === 0 || az === 0;
    let tip = null;
    for (let n = 1; n * n * (straight ? 1 : 2) <= reach * reach; n++) {
      tip = [CROWN[0] + ax * n, y, CROWN[1] + az * n];
      stem(...tip, 'log');
    }
    if (straight && tip && stem(...tip, 'crown_dim')) VEINS.push(tip);
  }
}
// Das Herz: Ziel des Glimmerfadens und Marke der letzten Schritte. Der Anker liegt in dieser Zelle.
put(...HEART, 'crown_heart');
const CANOPY = { c: [CROWN[0] + 0.5, 59.5, CROWN[1] + 0.5], r: [6.2, 4, 6.2] };
const inCanopy = (x, y, z) => ((x + 0.5 - CANOPY.c[0]) / CANOPY.r[0]) ** 2 + ((y + 0.5 - CANOPY.c[1]) / CANOPY.r[1]) ** 2
  + ((z + 0.5 - CANOPY.c[2]) / CANOPY.r[2]) ** 2 <= 1;
const LEAVES = [];
for (let y = 56; y <= 63; y++) for (let z = CROWN[1] - 7; z <= CROWN[1] + 7; z++) for (let x = CROWN[0] - 7; x <= CROWN[0] + 7; x++) {
  if (!inCanopy(x, y, z) || has(x, y, z)) continue;
  const edge = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !inCanopy(x + a, y + b, z + c));
  if (edge) LEAVES.push([x, y, z]);
}
// Über dem Herz war das Dach eine Zelle weit offen. Zu, sonst gilt der Platz auf dem Herz als freier Standplatz und hält dort jemanden fest.
LEAVES.push([HEART[0], HEART[1] + 2, HEART[2]]);
for (const [x, y, z] of LEAVES) put(x, y, z, 'crown_dim');
const fromHeart = (list) => Object.freeze(list.map((pos) => Object.freeze(worldToPlace(HEART, pos))));
export const TRUNK = fromHeart(STEM);
export const TRUNK_VEINS = fromHeart(VEINS);
export const CROWN_LEAVES = fromHeart([...LEAVES, ...VEINS]);

// ---------- Steine der Former mit Inschrift (W3): einer auf der Ballonwiese, drei über den Wolken. Welche Inschrift, bestimmt sim/wild.js. ----------
for (const [x, y, z] of [[22, 20, -25], [41, 46, -40], [49, 47, -34], [60, 53, -52]]) { put(x, y, z, 'former_stone'); put(x, y + 1, z, 'inscription'); }

// ---------- Anker (Fußzellen) ----------
const anchors = [
  ['eingang', 'door', [23, 20, -17]],
  ['story-stein', 'path', [23, 20, -21]],
  ['korb-tal', 'spawn', VALLEY_BASKET],
  ['korb-inseln', 'spawn', ISLAND_BASKET],
  ['harfe-nord', 'path', NORTH_HARP],
  ['harfe-sued', 'path', SOUTH_HARP],
  ['waechter', 'path', GUARDIAN],
  ['kronenplatz', 'path', [62, 53, -50]],
  ['herz', 'path', HEART],
].sort((a, b) => (a[0] < b[0] ? -1 : 1))
  .map(([id, kind, pos]) => Object.freeze({ id, kind, pos: Object.freeze(worldToPlace(HIMMELSINSELN_ORIGIN, pos)) }));

const ordered = [...grid].map(([key, blockId]) => [...worldToPlace(HIMMELSINSELN_ORIGIN, key.split(',').map(Number)), blockId]).sort(comparePos);
const palette = Object.freeze(['block.air', ...new Set(ordered.map((cell) => cell[3]).filter((id) => id !== 'block.air'))]);
const indices = new Map(palette.map((id, i) => [id, i]));

export default Object.freeze({
  format: 1,
  id: 'himmelsinseln',
  size: SIZE,
  palette,
  cells: Object.freeze(ordered.map(([x, y, z, id]) => Object.freeze([x, y, z, indices.get(id)]))),
  anchors: Object.freeze(anchors),
});
