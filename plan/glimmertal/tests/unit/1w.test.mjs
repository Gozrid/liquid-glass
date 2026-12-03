// 1W · Lichtausbreitung — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/1w.test.mjs
// Himmelslicht und lokales Licht nach technik.md 9.3: Testhöhle (fixtures/place-cave-v1.json) mit Laterne und Dach über
// zwei Teilstückgrenzen, Einzelregeln, Bestimmtheit bei Ladereihenfolge, Verdrängung und Änderungsreihenfolge, Baumeister
// (setPlaces), Hofwelt mit Weidenhang samt Messwerten (t.diagnostic).
//
// Gegenprobe: `reference` rechnet das Licht unabhängig vom Produktionscode – ganze Welt samt 16 Zellen Außenraum,
// Himmelszugang je Spalte durch Abwärtssuchen, Ausbreitung mit einer einfachen Schlange bis nichts mehr heller wird.
// Erwartete Teilstücklisten von applyChanges ergeben sich daraus genau: alle Teilstücke im Weltraster, deren Feld mit
// Rand eine Zelle enthält, deren Block oder Licht sich zwischen vorher und nachher unterscheidet.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';
import { loadJson } from '../fixtures/index.mjs';

const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { CHUNK, MESH, meshIndex, chunksIn, chunkRange } = await import(mod('glimmer/world/coords.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const light = await import(mod('glimmer/world/light.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { blockTable, worldPlaces } = await import(mod('glimmer/content/catalog.js'));

const blocks = createBlocks();
const cave = loadJson('place-cave-v1.json');
const caveAt = (origin = cave.origin) => ({ origin, place: cave.place });
const SMALL = { seed: 1, generator: 0, bounds: { min: [-16, 0, -16], max: [32, 24, 32] } };
const key = (list) => list.map((p) => p.join(',')).join(' ');
const at = (world, pos) => world.lightAt(...pos);
const LANTERN = 'block.lantern';

/** FNV-1a über ein Byte- oder Wortfeld. */
function fnv(values, h = 0x811c9dc5) {
  for (let i = 0; i < values.length; i++) { h ^= values[i] & 0xffff; h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

// ---------------------------------------------------------------------------------------------------------------
// Gegenprobe
// ---------------------------------------------------------------------------------------------------------------

/**
 * Licht der Welt im Quader [x0,y0,z0, x1,y1,z1] (Vorgabe: Grenzen ± 16), unabhängig gerechnet.
 * Verlässlich sind Zellen mit mindestens 15 Zellen Abstand zum Quaderrand: `trusted`.
 */
function reference(world, area) {
  const { min, max } = world.bounds;
  const [x0, y0, z0, x1, y1, z1] = area ?? [min[0] - 16, min[1] - 16, min[2] - 16, max[0] + 15, max[1] + 15, max[2] + 15];
  const sx = x1 - x0 + 1, sy = y1 - y0 + 1, sz = z1 - z0 + 1, n = sx * sy * sz;
  const blk = new Uint16Array(n), pass = new Uint8Array(n), sky = new Uint8Array(n), loc = new Uint8Array(n);
  const inside = (x, y, z) => x >= min[0] && x < max[0] && y >= min[1] && y < max[1] && z >= min[2] && z < max[2];
  const idx = (x, y, z) => (x - x0) + sx * ((z - z0) + sz * (y - y0));
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    let covered = false;
    for (let y = Math.max(y1, max[1] - 1); y >= y0; y--) {
      const b = world.getIndex(x, y, z), def = world.blocks.list[b];
      const open = !covered || !inside(x, y, z);
      if (inside(x, y, z) && !def.lightThrough) covered = true;
      if (y > y1) continue;
      const i = idx(x, y, z);
      blk[i] = b;
      pass[i] = def.lightThrough ? 1 : 0;
      sky[i] = def.lightThrough && open ? 15 : 0;
      loc[i] = def.light || 0;
    }
  }
  const q = [];
  for (let i = 0; i < n; i++) if (sky[i] || loc[i]) q.push(i);
  const steps = [1, -1, sx, -sx, sx * sz, -sx * sz];
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % sx, z = Math.floor(i / sx) % sz, y = Math.floor(i / (sx * sz));
    for (let d = 0; d < 6; d++) {
      if ((d === 0 && x === sx - 1) || (d === 1 && x === 0) || (d === 2 && z === sz - 1) || (d === 3 && z === 0) || (d === 4 && y === sy - 1) || (d === 5 && y === 0)) continue;
      const j = i + steps[d];
      if (!pass[j]) continue;
      let up = false;
      if (sky[i] - 1 > sky[j]) { sky[j] = sky[i] - 1; up = true; }
      if (loc[i] - 1 > loc[j]) { loc[j] = loc[i] - 1; up = true; }
      if (up) q.push(j);
    }
  }
  const has = (x, y, z) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
  return {
    area: [x0, y0, z0, x1, y1, z1],
    trusted: (x, y, z) => x >= x0 + 15 && x <= x1 - 15 && y >= y0 + 15 && y <= y1 - 15 && z >= z0 + 15 && z <= z1 - 15,
    light: (x, y, z) => { if (!has(x, y, z)) throw new Error(`Gegenprobe: ${x},${y},${z} außerhalb`); const i = idx(x, y, z); return (sky[i] << 4) | loc[i]; },
    block: (x, y, z) => blk[idx(x, y, z)],
  };
}

/** Alle Teilstücke im Weltraster, deren Feld eine Zelle mit anderem Block oder Licht enthält (Gegenprobe vorher/nachher). */
function changedChunks(world, a, b) {
  const grid = new Set(chunksIn(world.bounds).map((p) => p.join(',')));
  const hit = new Set();
  const [x0, y0, z0, x1, y1, z1] = a.area;
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    if (!a.trusted(x, y, z)) continue;
    if (a.light(x, y, z) === b.light(x, y, z) && a.block(x, y, z) === b.block(x, y, z)) continue;
    const [ax, bx] = chunkRange(x, x), [ay, by] = chunkRange(y, y), [az, bz] = chunkRange(z, z);
    for (let cy = ay; cy <= by; cy++) for (let cz = az; cz <= bz; cz++) for (let cx = ax; cx <= bx; cx++) {
      if (grid.has(`${cx},${cy},${cz}`)) hit.add(`${cx},${cy},${cz}`);
    }
  }
  return [...hit].map((s) => s.split(',').map(Number)).sort((p, q) => p[1] - q[1] || p[2] - q[2] || p[0] - q[0]);
}

/** Feld eines Teilstücks gegen die Gegenprobe (alle 5832 Werte). */
function assertField(world, ref, c, label = '') {
  const m = world.meshInput(c, 0);
  for (let y = -1; y <= 16; y++) for (let z = -1; z <= 16; z++) for (let x = -1; x <= 16; x++) {
    const wx = c[0] * CHUNK + x, wy = c[1] * CHUNK + y, wz = c[2] * CHUNK + z;
    const want = ref.light(wx, wy, wz), got = m.light[meshIndex(x, y, z)];
    if (want !== got) assert.fail(`${label} Teilstück ${c}, Zelle ${wx},${wy},${wz}: Licht ${got >> 4}/${got & 15}, erwartet ${want >> 4}/${want & 15}`);
  }
}
const assertAll = (world, ref, label) => { for (const c of chunksIn(world.bounds)) assertField(world, ref, c, label); };

/** applyChanges prüfen: Rückgabe = genau die Teilstücke aus der Gegenprobe; liefert die Gegenprobe danach. */
function change(world, edits, refBefore, area) {
  const got = world.applyChanges(edits);
  const after = reference(world, area);
  assert.deepEqual(key(got), key(changedChunks(world, refBefore, after)), `applyChanges(${JSON.stringify(edits)})`);
  return { chunks: got, ref: after };
}

// ---------------------------------------------------------------------------------------------------------------
// Modul und Prüfdaten
// ---------------------------------------------------------------------------------------------------------------

test('light.js: rein, ohne Importe außer coords.js, Schnittstelle', () => {
  const root = path.join(APPS, 'glimmer');
  const src = fs.readFileSync(path.join(root, 'world/light.js'), 'utf8');
  for (const [, spec] of src.matchAll(/\bimport\b[^'"]*['"]([^'"]+)['"]/g)) assert.equal(spec, './coords.js', `light.js: Import ${spec}`);
  assert.doesNotMatch(src, /\b(document|window|indexedDB|WebGL|fetch|self|postMessage)\b/);
  const chunks = fs.readFileSync(path.join(root, 'world/chunks.js'), 'utf8');
  assert.deepEqual([...chunks.matchAll(/\bimport\b[^'"]*['"]([^'"]+)['"]/g)].map((m) => m[1]), ['./coords.js', './terrain.js', './light.js']);
  assert.equal(light.RANGE, 14);
  const t = light.lightTables(blocks);
  assert.equal(t.glow[blocks.index[LANTERN]], 14);
  assert.equal(t.pass[blocks.index['block.air']], 1);
  assert.equal(t.pass[blocks.index[LANTERN]], 0, 'Laterne ist lichtundurchlässig');
  assert.equal(t.pass[999], 0, 'unbekannte Indizes sind undurchlässig');
  // spread auf einem kleinen Gitter mit Rahmen: eine Zeile, links direkter Himmel, rechts eine Quelle mit 5.
  const sx = 9, sy = 3, sz = 3, n = sx * sy * sz;
  const pass = new Uint8Array(n), sky = new Uint8Array(n), local = new Uint8Array(n);
  const row = (x) => x + sx * (1 + sz * 1);
  for (let x = 1; x < 8; x++) pass[row(x)] = 1;
  sky[row(1)] = 15; local[row(7)] = 5;
  light.spread({ sx, sy, sz, pass, sky, local });
  assert.deepEqual([...Array(7)].map((_, k) => sky[row(k + 1)]), [15, 14, 13, 12, 11, 10, 9]);
  assert.deepEqual([...Array(7)].map((_, k) => local[row(k + 1)]), [0, 0, 1, 2, 3, 4, 5]);
  assert.equal(sky[row(0)] + sky[row(8)], 0, 'Rahmen bleibt dunkel');
});

test('Testhöhle: gültiger Ort, Gang 26 Zellen lang und 2 hoch mit Biegung, kreuzt zwei Teilstückgrenzen', () => {
  const place = validatePlace(cave.place, blocks);
  assert.deepEqual(place.size, [16, 5, 16]);
  const air = new Set(place.cells.filter((c) => c[3] === 0).map((c) => c.slice(0, 3).join(',')));
  // Gangzellen auf Bodenhöhe (lokal y = 1), jede mit einer Luftzelle darüber
  const floor = [...air].map((s) => s.split(',').map(Number)).filter((p) => p[1] === 1);
  assert.equal(floor.length, 26);
  for (const [x, , z] of floor) assert.ok(air.has(`${x},2,${z}`), `zwei Zellen hoch bei ${x},${z}`);
  assert.ok(floor.some((p) => p[0] === 13 && p[2] === 1) && floor.some((p) => p[0] === 13 && p[2] === 13) && floor.some((p) => p[0] === 0), 'Biegung');
  const [ox, , oz] = cave.origin;
  const xs = new Set(floor.map((p) => Math.floor((ox + p[0]) / 16))), zs = new Set(floor.map((p) => Math.floor((oz + p[2]) / 16)));
  assert.deepEqual([[...xs].sort(), [...zs].sort()], [[-1, 0], [0, 1]], 'Teilstückgrenzen x = -1|0 und z = 15|16');
  assert.ok(cave.place.anchors.some((a) => a.kind === 'door'));
});

for (const which of ['void', 'hof']) {
  const label = which === 'void' ? 'leere Prüfwelt' : 'Hofwelt mit Weidenhang';
  const make = () => which === 'void'
    ? createWorld({ meta: cave.worlds.void, places: [caveAt()], blocks })
    : createWorld({ meta: cave.worlds.hof, places: [...worldPlaces(), caveAt()], blocks: blockTable() });
  // Gegenprobe in der Hofwelt nur um die Höhle (Licht reicht nie weiter als 14), in der leeren Welt überall.
  const area = which === 'void' ? undefined : [-7 - 32, 19 - 32, 8 - 32, 8 + 32, 23 + 32, 23 + 32];
  const probes = (world, state) => {
    for (const p of cave.expect.probes) assert.deepEqual(at(world, p.pos), p[state], `${label}, ${state}: ${p.about} ${p.pos}`);
  };
  const sides = [[-1, 1, 0], [0, 1, 0], [0, 1, 1]];

  test(`Testhöhle (${label}): Laterne setzen und entfernen, beide Seiten der Grenze`, () => {
    const world = make();
    let ref = reference(world, area);
    probes(world, 'open');
    for (const c of sides) assertField(world, ref, c, 'offen');
    const { pos, blockId, restore } = cave.lantern;
    let r = change(world, [{ pos, blockId }], ref, area);
    assert.deepEqual(r.chunks, cave.expect.chunks.lantern);
    probes(world, 'lantern');
    for (const c of sides) assertField(world, r.ref, c, 'Laterne');
    r = change(world, [{ pos, blockId: restore }], r.ref, area);
    assert.deepEqual(r.chunks, cave.expect.chunks.lantern, 'Entfernen meldet dieselben Teilstücke');
    probes(world, 'open');
    for (const c of sides) assertField(world, r.ref, c, 'entfernt');
  });

  test(`Testhöhle (${label}): Dach über dem Eingang schließen und öffnen, beide Seiten der Grenze`, () => {
    const world = make();
    const ref = reference(world, area);
    const close = cave.roof.cells.map((pos) => ({ pos, blockId: cave.roof.blockId }));
    let r = change(world, close, ref, area);
    assert.deepEqual(r.chunks, cave.expect.chunks.roof);
    probes(world, 'roof');
    for (const c of sides) assertField(world, r.ref, c, 'Dach zu');
    r = change(world, cave.roof.cells.map((pos) => ({ pos, blockId: 'block.air' })), r.ref, area);
    assert.deepEqual(r.chunks, cave.expect.chunks.roof);
    probes(world, 'open');
    for (const c of sides) assertField(world, r.ref, c, 'Dach offen');
    // Felder beider Seiten der Grenze x = -1 | 0: Rand des einen gleich Innerem des anderen, Werte wie die Sonden.
    const w = world.meshInput([-1, 1, 0], 1), e = world.meshInput([0, 1, 0], 2);
    assert.equal(w.light[meshIndex(15, 4, 9)], 10 << 4);
    assert.equal(w.light[meshIndex(16, 4, 9)], 9 << 4, 'Rand West = x 0');
    assert.equal(e.light[meshIndex(-1, 4, 9)], 10 << 4, 'Rand Ost = x -1');
    assert.equal(e.light[meshIndex(0, 4, 9)], 9 << 4);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Einzelregeln (kleine leere Welt, jedes Feld gegen die Gegenprobe)
// ---------------------------------------------------------------------------------------------------------------

const small = (edits = []) => createWorld({ meta: SMALL, blocks, edits });
const local = (world, pos) => world.lightAt(...pos).local;
const sky = (world, pos) => world.lightAt(...pos).sky;

test('Regel: Verlust von 1 je Schritt, leuchtender Block selbst, Himmel bleibt 15', () => {
  const world = small([{ pos: [0, 5, 0], blockId: LANTERN }]);
  assert.deepEqual(world.lightAt(0, 5, 0), { sky: 0, local: 14 }, 'Laterne selbst: lokal 14, lichtundurchlässig');
  for (let d = 1; d <= 16; d++) assert.equal(local(world, [d, 5, 0]), Math.max(0, 14 - d), `Abstand ${d}`);
  assert.equal(local(world, [3, 8, -4]), 14 - 10, 'Weglänge zählt (3 + 3 + 4)');
  assert.equal(sky(world, [3, 5, 0]), 15);
  assert.equal(sky(world, [0, 4, 0]), 14, 'unter der Laterne seitlich beschienen');
  const m = world.meshInput([0, 0, 0], 1);
  assert.equal(m.light[meshIndex(0, 5, 0)], 14, 'Feld: Laterne trägt lokal 14, Himmel 0');
  assert.equal(m.light[meshIndex(1, 5, 0)], (15 << 4) | 13);
  assertAll(world, reference(world), 'Verlust');
});

test('Regel: Licht um Ecken, Wand hält es auf', () => {
  const world = small([{ pos: [0, 5, 0], blockId: LANTERN }]);
  assert.equal(local(world, [2, 5, 0]), 12);
  let ref = reference(world);
  // Ein Stein zwischen Quelle und Ziel: das Licht geht oben herum (4 Schritte statt 2).
  ({ ref } = change(world, [{ pos: [1, 5, 0], blockId: 'block.stone' }], ref));
  assert.equal(local(world, [2, 5, 0]), 10);
  // Die Laterne rundum einmauern: außen kein lokales Licht mehr, die Laterne selbst leuchtet weiter.
  const shell = [[-1, 5, 0], [0, 4, 0], [0, 6, 0], [0, 5, 1], [0, 5, -1]].map((pos) => ({ pos, blockId: 'block.stone' }));
  ({ ref } = change(world, shell, ref));
  for (const p of [[2, 5, 0], [0, 7, 0], [-2, 5, 0], [0, 5, 2], [1, 6, 1]]) assert.equal(local(world, p), 0, `${p} hinter der Wand`);
  assert.deepEqual(world.lightAt(0, 5, 0), { sky: 0, local: 14 });
  // Himmelslicht um die Ecke: unter einem Dach 3×3 bei y = 10 ist die Mitte 13, der Rand 14.
  ({ ref } = change(world, [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => ({ pos: [10 + dx, 10, 10 + dz], blockId: 'block.stone' }))), ref));
  assert.equal(sky(world, [10, 9, 10]), 13);
  assert.equal(sky(world, [9, 9, 10]), 14);
  assert.equal(sky(world, [10, 5, 10]), 13, 'die ganze Spalte darunter');
  assert.equal(sky(world, [10, 0, 10]), 14, 'unterste Zelle: von unten fällt Himmelslicht aus dem Raum außerhalb der Grenzen ein');
  assertAll(world, ref, 'Ecken');
});

test('Regel: zwei Quellen (das Größere gilt), eine von zwei entfernen', () => {
  const world = small([{ pos: [0, 5, 0], blockId: LANTERN }]);
  const single = reference(world);
  let ref = single;
  ({ ref } = change(world, [{ pos: [6, 5, 0], blockId: LANTERN }], ref));
  assert.equal(local(world, [3, 5, 0]), 11, 'Mitte: 11, nicht die Summe');
  assert.equal(local(world, [2, 5, 0]), 12);
  assert.equal(local(world, [5, 5, 0]), 13);
  assert.equal(local(world, [12, 5, 0]), 8);
  assertAll(world, ref, 'zwei Quellen');
  ({ ref } = change(world, [{ pos: [6, 5, 0], blockId: 'block.air' }], ref));
  assert.equal(local(world, [5, 5, 0]), 9);
  assert.equal(local(world, [12, 5, 0]), 2);
  const fresh = small([{ pos: [0, 5, 0], blockId: LANTERN }, { pos: [6, 5, 0], blockId: 'block.air' }]);
  for (const c of chunksIn(SMALL.bounds)) assert.deepEqual(world.meshInput(c, 0).light, fresh.meshInput(c, 0).light, `wie mit einer Quelle: ${c}`);
  assertAll(world, single, 'eine Quelle entfernt');
});

test('Regel: Quelle an der Weltgrenze, Licht außerhalb', () => {
  const { max, min } = SMALL.bounds;
  const world = small([{ pos: [max[0] - 1, 5, 0], blockId: LANTERN }, { pos: [3, min[1], 3], blockId: LANTERN }]);
  assert.equal(local(world, [max[0] - 2, 5, 0]), 13);
  assert.deepEqual(world.lightAt(max[0], 5, 0), { sky: 15, local: 13 }, 'außerhalb: Luft mit Himmel 15, die Quelle reicht hinaus');
  assert.equal(local(world, [max[0] + 5, 5, 0]), 8);
  assert.deepEqual(world.lightAt(3, min[1] - 1, 3), { sky: 15, local: 13 }, 'unter der Weltgrenze');
  assert.deepEqual(world.lightAt(3, min[1], 3), { sky: 0, local: 14 });
  assert.equal(sky(world, [3, min[1] + 1, 3]), 15);
  // Feld am Rand und das Feld eines Teilstücks außerhalb der Grenzen
  const edge = world.meshInput([1, 0, 0], 1), out = world.meshInput([2, 0, 0], 2);
  assert.equal(edge.light[meshIndex(16, 5, 0)], (15 << 4) | 13);
  assert.equal(out.light[meshIndex(0, 5, 0)], (15 << 4) | 13);
  assert.equal(out.blocks[meshIndex(-1, 5, 0)], blocks.index[LANTERN], 'Rand des Teilstücks außerhalb zeigt die Laterne');
  assert.ok(out.blocks.every((b, i) => b === 0 || i === meshIndex(-1, 5, 0)));
  assertAll(world, reference(world), 'Weltgrenze');
  const r = reference(world);
  for (let x = -1; x <= 15; x++) assert.equal(out.light[meshIndex(x, 5, 0)], r.light(32 + x, 5, 0));
  assert.deepEqual(world.lightAt(200, 5, 0), { sky: 15, local: 0 });
});

test('Regel: Himmelslicht in der Tiefe 0, Überhang 14, Ort mit Leuchtblock und Änderung darüber', () => {
  const lamp = { format: 1, id: 'test.lamp', size: [1, 1, 1], palette: ['block.air', LANTERN], cells: [[0, 0, 0, 1]], anchors: [] };
  const world = createWorld({ meta: SMALL, blocks, places: [{ origin: [8, 3, 8], place: lamp }] });
  assert.deepEqual(world.lightAt(8, 3, 8), { sky: 0, local: 14 }, 'Laterne aus einem Ort');
  assert.equal(local(world, [8, 3, 10]), 12);
  let ref = reference(world);
  // Eine Spieleränderung überdeckt die Ortslaterne: kein Leuchten mehr.
  ({ ref } = change(world, [{ pos: [8, 3, 8], blockId: 'block.plank' }], ref));
  assert.deepEqual(world.lightAt(8, 3, 10), { sky: 15, local: 0 });
  ({ ref } = change(world, [{ pos: [8, 3, 8], blockId: LANTERN }], ref));
  assert.equal(local(world, [8, 3, 10]), 12);
  // Überhang: ein Stein hoch über leerer Spalte, darunter 14.
  ({ ref } = change(world, [{ pos: [20, 20, 20], blockId: 'block.stone' }], ref));
  assert.equal(sky(world, [20, 5, 20]), 14);
  assertAll(world, ref, 'Tiefe');
  const testCave = createWorld({ meta: cave.worlds.void, places: [caveAt()], blocks });
  assert.equal(sky(testCave, [6, 20, 21]), 0, 'hinten in der Testhöhle');
});

// ---------------------------------------------------------------------------------------------------------------
// Bestimmtheit
// ---------------------------------------------------------------------------------------------------------------

/** Alle Felder einer Welt in einer Reihenfolge → Map(Teilstück → [Prüfsumme Blöcke, Prüfsumme Licht]). */
function fields(world, order) {
  const out = new Map();
  for (const c of order) { const m = world.meshInput(c, 0); out.set(c.join(','), [fnv(m.blocks), fnv(m.light)]); }
  return out;
}
/** Deterministisch gemischte Reihenfolge (ganzzahlige Mischung, kein Math.random). */
function shuffled(list, seed) {
  const out = [...list];
  let h = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    h = (h ^ (h >>> 12)) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

test('Bestimmtheit: Ladereihenfolge, winziger Zwischenspeicher und Änderungsreihenfolge ergeben dieselben Felder', () => {
  const meta = cave.worlds.void;
  const list = chunksIn(meta.bounds);
  const edits = [
    { pos: cave.lantern.pos, blockId: LANTERN },
    ...cave.roof.cells.map((pos) => ({ pos, blockId: 'block.stone' })),
    { pos: [0, 20, 9], blockId: LANTERN },               // Laterne mitten im Gang A, an der Grenze
    { pos: [-20, 10, -20], blockId: LANTERN },           // frei schwebend
    { pos: [15, 0, 15], blockId: LANTERN },              // am Boden in der Ecke von vier Teilstücken
    { pos: [-20, 12, -20], blockId: 'block.stone' },
  ];
  const a = createWorld({ meta, blocks, places: [caveAt()], edits });
  const want = fields(a, list);
  // Gegenprobe für die erste Welt
  assertAll(a, reference(a), 'Bestimmtheit');
  // b: umgekehrte Ladereihenfolge, Zwischenspeicher 2, Änderungen einzeln in umgekehrter Reihenfolge mit Umweg
  const b = createWorld({ meta, blocks, places: [caveAt()], cache: 2 });
  b.applyChanges([{ pos: [0, 20, 9], blockId: 'block.stone' }]);
  for (const e of [...edits].reverse()) b.applyChanges([e]);
  b.applyChanges([{ pos: cave.lantern.pos, blockId: 'block.stone' }]);
  b.applyChanges([{ pos: cave.lantern.pos, blockId: LANTERN }]);
  const gotB = fields(b, [...list].reverse());
  assert.ok(b.stats().cached <= 2 && b.stats().generated > list.length, 'ständige Verdrängung');
  // c: gemischte Reihenfolge, Zwischenspeicher 1, alle Änderungen gemischt in einem Aufruf, Felder zweimal gelesen
  const c = createWorld({ meta, blocks, places: [caveAt()], cache: 1 });
  c.applyChanges(shuffled(edits, 7));
  fields(c, shuffled(list, 3));
  const gotC = fields(c, shuffled(list, 11));
  for (const p of list) {
    assert.deepEqual(gotB.get(p.join(',')), want.get(p.join(',')), `Reihenfolge b: Teilstück ${p}`);
    assert.deepEqual(gotC.get(p.join(',')), want.get(p.join(',')), `Reihenfolge c: Teilstück ${p}`);
  }
  // Byte für Byte, nicht nur Prüfsumme: das Grenzstück der Höhle
  for (const p of [[0, 1, 0], [0, 1, 1], [-1, 1, 0]]) {
    assert.deepEqual(b.meshInput(p, 0).light, a.meshInput(p, 0).light);
    assert.deepEqual(c.meshInput(p, 0).light, a.meshInput(p, 0).light);
  }
});

test('Bestimmtheit: Rand jedes Felds gleich dem Inneren des Nachbarn', () => {
  const world = createWorld({ meta: cave.worlds.void, blocks, places: [caveAt()], edits: [{ pos: cave.lantern.pos, blockId: LANTERN }, { pos: [15, 0, 15], blockId: LANTERN }] });
  const all = new Map(chunksIn(world.bounds).map((c) => [c.join(','), world.meshInput(c, 0)]));
  let pairs = 0;
  for (const [k, m] of all) {
    const c = k.split(',').map(Number);
    for (const [dx, dy, dz] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
      const n = all.get([c[0] + dx, c[1] + dy, c[2] + dz].join(','));
      if (!n) continue;
      pairs++;
      // Schicht 16 des einen ist Schicht 0 des Nachbarn, Schicht 15 ist dessen −1.
      for (let u = -1; u <= 16; u++) for (let v = -1; v <= 16; v++) {
        for (const [mine, theirs] of [[16, 0], [15, -1]]) {
          const p = dx ? [mine, u, v] : dy ? [u, mine, v] : [u, v, mine];
          const q = dx ? [theirs, u, v] : dy ? [u, theirs, v] : [u, v, theirs];
          assert.equal(m.light[meshIndex(...p)], n.light[meshIndex(...q)], `${k} → Nachbar ${dx},${dy},${dz} bei ${p}`);
          assert.equal(m.blocks[meshIndex(...p)], n.blocks[meshIndex(...q)]);
        }
      }
    }
  }
  assert.ok(pairs > 100, `${pairs} Nachbarpaare`);
});

test('Baumeister: setPlaces hält das Licht wie eine neu angelegte Welt und meldet genau die betroffenen Teilstücke', () => {
  const meta = cave.worlds.void;
  const world = createWorld({ meta, blocks, edits: [{ pos: [0, 20, 9], blockId: LANTERN }] });
  let ref = reference(world);
  const steps = [[caveAt()], [caveAt([-20, 2, -20])], [caveAt([-20, 2, -20]), caveAt()], []];
  for (const places of steps) {
    const got = world.setPlaces(places);
    const after = reference(world);
    assert.deepEqual(key(got), key(changedChunks(world, ref, after)), `setPlaces ${places.map((p) => p.origin).join(' | ')}`);
    const fresh = createWorld({ meta, blocks, places, edits: [{ pos: [0, 20, 9], blockId: LANTERN }] });
    for (const c of chunksIn(meta.bounds)) assert.deepEqual(world.meshInput(c, 0).light, fresh.meshInput(c, 0).light, `Teilstück ${c}`);
    ref = after;
  }
  assertAll(world, ref, 'Baumeister');
});

// ---------------------------------------------------------------------------------------------------------------
// Hofwelt
// ---------------------------------------------------------------------------------------------------------------

const hofMeta = cave.worlds.hof;
const hofWorld = (extra = {}) => createWorld({ meta: { seed: hofMeta.seed, generator: hofMeta.generator, bounds: hofMeta.bounds }, places: worldPlaces(), blocks: blockTable(), ...extra });
// Hofhaus von Weidenhang in Weltkoordinaten (Ursprung [-16,19,-16], Innenraum lokal x 11…17, z 5…9, y 1…4)
const HOUSE = { x: [-5, 1], y: [20, 23], z: [-11, -7], door: [-2, 20, -6] };
const FURNITURE = new Set(['block.bed', 'block.table', 'block.stove']);

test('Hofwelt: offene Wiese 15, im Hofhaus weniger, aber nicht 0 neben Tür und Fenstern', (t) => {
  const world = hofWorld();
  for (const p of [[20, 20, 20], [-30, 20, 25], [0, 40, 0], [-20, 20, 0]]) assert.deepEqual(world.lightAt(...p), { sky: 15, local: 0 }, `Wiese ${p}`);
  assert.ok(world.lightAt(10, 20, -20).local > 0, 'Laterne am südlichen Dorftor');
  const inner = [];
  for (let y = HOUSE.y[0]; y <= HOUSE.y[1]; y++) for (let z = HOUSE.z[0]; z <= HOUSE.z[1]; z++) for (let x = HOUSE.x[0]; x <= HOUSE.x[1]; x++) {
    // Hof Fassung 2 (2B, technik.md 11.7): Betten, Tische und Kochherd stehen auf dem Boden des Innenraums
    if (y === HOUSE.y[0] && FURNITURE.has(world.getBlock(x, y, z))) continue;
    assert.equal(world.getBlock(x, y, z), 'block.air', `Innenraum ${x},${y},${z}`);
    inner.push(world.lightAt(x, y, z).sky);
  }
  assert.ok(inner.every((s) => s > 0 && s < 15), `Innenraum ${Math.min(...inner)}…${Math.max(...inner)}`);
  const [dx, dy, dz] = HOUSE.door;
  assert.equal(world.getBlock(dx, dy, dz), 'block.air');
  const door = world.lightAt(dx, dy, dz).sky, behind = world.lightAt(dx, dy, dz - 1).sky;
  assert.ok(door >= 12 && behind === door - 1, `Tür ${door}, dahinter ${behind}`);
  assert.equal(world.lightAt(-5, 21, -7).sky, world.lightAt(-5, 21, -6).sky - 1, 'hinter dem Fenster vorn links');
  t.diagnostic(`Hofhaus: Himmelslicht innen ${Math.min(...inner)}…${Math.max(...inner)} (Mittel ${(inner.reduce((a, b) => a + b, 0) / inner.length).toFixed(1)}), Tür ${door}, dahinter ${behind}`);
  // Gegenprobe um das Haus
  const ref = reference(world, [-40, 0, -45, 36, 60, 30]);
  for (const c of [[-1, 1, -1], [0, 1, -1]]) assertField(world, ref, c, 'Hofhaus');
});

test('Messung Hofwelt: alle 576 Felder und einzelne Blockänderungen samt neuer Felder', (t) => {
  const list = chunksIn(hofMeta.bounds);
  assert.equal(list.length, 576);
  const runs = [];
  for (let r = 0; r < 3; r++) {
    const world = hofWorld();
    const t0 = performance.now();
    for (const c of list) world.meshInput(c, 0);
    const t1 = performance.now();
    for (const c of list) world.meshInput(c, 0);
    runs.push([t1 - t0, performance.now() - t1]);
  }
  runs.sort((a, b) => a[0] - b[0]);
  t.diagnostic(`alle 576 meshInput mit Licht (neue Welt, Teilstücke werden dabei erzeugt): Median ${runs[1][0].toFixed(1)} ms (min ${runs[0][0].toFixed(1)}, max ${runs[2][0].toFixed(1)}); zweiter Durchgang ${runs[1][1].toFixed(1)} ms`);
  assert.ok(runs[1][0] <= 1200, `Zielwert 1,2 s: ${runs[1][0].toFixed(1)} ms`);

  const world = hofWorld();
  for (const c of list) world.meshInput(c, 0);
  const cases = [
    ['Planke auf die Wiese', [20, 20, 20], 'block.plank', 'block.air'],
    ['Laterne ins Hofhaus', [-3, 20, -9], LANTERN, 'block.air'],
    ['Loch in die Hauswand', [-6, 21, -8], 'block.air', 'block.plank'],
    ['Dachstein des Hofhauses entfernen', [-2, 24, -12], 'block.air', 'block.stone'],
    ['Stein hoch über der Wiese (lange Spalte)', [30, 62, 30], 'block.stone', 'block.air'],
    ['Laterne an der Teilstückecke', [16, 20, 16], LANTERN, 'block.air'],
  ];
  const lines = [];
  let worst = 0;
  for (const [name, pos, set, back] of cases) {
    assert.equal(world.getBlock(...pos), back, `${name}: Ausgangsblock`);
    const times = [], counts = [];
    for (let r = 0; r < 7; r++) {
      for (const blockId of [set, back]) {
        const t0 = performance.now();
        const chunks = world.applyChanges([{ pos, blockId }]);
        for (const c of chunks) world.meshInput(c, 0);
        times.push(performance.now() - t0);
        counts.push(chunks.length);
      }
    }
    times.sort((a, b) => a - b);
    const median = times[times.length >> 1];
    worst = Math.max(worst, median);
    lines.push(`${name}: Median ${median.toFixed(2)} ms, max ${times.at(-1).toFixed(2)} ms, ${Math.max(...counts)} Teilstücke`);
  }
  for (const l of lines) t.diagnostic(l);
  assert.ok(worst <= 30, `Zielwert 30 ms je Blockänderung: ${worst.toFixed(2)} ms`);

  // Baumeister: Weidenhang neu setzen (ganzer Hof) samt neuer Felder
  const t0 = performance.now();
  const moved = world.setPlaces(worldPlaces().map((p) => ({ ...p, origin: [p.origin[0] + 1, p.origin[1], p.origin[2]] })));
  for (const c of moved) world.meshInput(c, 0);
  t.diagnostic(`setPlaces Weidenhang um 1 verschoben: ${(performance.now() - t0).toFixed(1)} ms, ${moved.length} Teilstücke`);
});
