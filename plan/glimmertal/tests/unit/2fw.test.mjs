// 2FW · Wasser — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/2fw.test.mjs
// sim/water.js nach technik.md 11.4 mit einer Ersatzwelt und mit der echten Welt (world/chunks.js samt Hof):
// Gefälle, ebener Auslauf, Fall über eine Kante, zwei Quellen, Öffnen und Verschließen, Quelle entfernen, Zurückgehen,
// Weltgrenze, Budget und Speicher, cells/near/levelAt, gleicher hash über fest gesät gemischte Reihenfolgen und
// Stückelungen, Messwerte für einen 60 Zellen langen Graben (t.diagnostic, übernommen in den Bericht).
//
// Gegenprobe: `reference` rechnet den Ruhestand unabhängig vom Produktionscode – ganzer Quader, Gauß-Seidel-Durchläufe
// von oben nach unten ab lauter Nullen, bis sich nichts mehr ändert (kleinster Fixpunkt der Regeln aus 11.4).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { APPS, mod } from '../lib.mjs';

const W = await import(mod('glimmer/sim/water.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { blockTable, worldPlaces, WORLD } = await import(mod('glimmer/content/catalog.js'));

const { createWater, sourcesOf, WATER_SOURCE, WATER_REACH } = W;
const blocks = createBlocks();
const AIR = 'block.air', STONE = 'block.stone', WATER = 'block.water', GLASS = 'block.glass', GRASS = 'block.grass';

// ---------- Hilfen ----------

/** Fest gesäter Zufall (mulberry32). */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, n) => Math.floor(r() * n);
function shuffle(list, r) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = pick(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Ersatzwelt mit derselben Lese-Schnittstelle wie world/chunks.js: getBlock, inBounds, dazu set für die Prüfung. */
function fakeWorld(bounds, base = () => AIR) {
  const cells = new Map();
  const k = (x, y, z) => `${x},${y},${z}`;
  const inBounds = (x, y, z) => x >= bounds.min[0] && x < bounds.max[0] && y >= bounds.min[1] && y < bounds.max[1] && z >= bounds.min[2] && z < bounds.max[2];
  return {
    bounds,
    inBounds,
    getBlock: (x, y, z) => (!inBounds(x, y, z) ? AIR : cells.get(k(x, y, z)) ?? base(x, y, z)),
    set(pos, id) { cells.set(k(...pos), id); },
    applyChanges(edits) { for (const { pos, blockId } of edits) cells.set(k(...pos), blockId); },
  };
}
/** Flacher Steinboden bis einschließlich y = floor. */
const flat = (floor) => (x, y) => (y <= floor ? STONE : AIR);

/** Arbeit bis zum Ruhestand in Stücken; prüft das Budget jedes Schritts. Liefert die Zahl der Schritte. */
function drain(water, budgets, limit = 1e6) {
  let steps = 0;
  for (;;) {
    const budget = typeof budgets === 'function' ? budgets() : budgets;
    const before = water.stats().work;
    const { done } = water.step(budget);
    const used = water.stats().work - before;
    assert.ok(used <= budget, `step(${budget}) hat ${used} Zellen bearbeitet`);
    steps++;
    if (done) return steps;
    assert.ok(steps < limit, 'kein Ruhestand');
  }
}

/** Alle Wasserstände einer Wasserinstanz in einem Quader als 'x,y,z' → Stufe. */
function levelsIn(water, box) {
  const out = new Map();
  for (let y = box.min[1]; y < box.max[1]; y++) for (let z = box.min[2]; z < box.max[2]; z++) for (let x = box.min[0]; x < box.max[0]; x++) {
    const l = water.levelAt(x, y, z);
    if (l) out.set(`${x},${y},${z}`, l);
  }
  return out;
}

/** Unabhängige Gegenprobe der Regeln aus 11.4 über einen Quader (Weltgrenzen oder Ausschnitt). */
function reference(world, sources, box = world.bounds) {
  const solid = new Set(blocks.list.filter((d) => d.solid).map((d) => d.id));
  const [x0, y0, z0] = box.min, [sx, sy, sz] = [0, 1, 2].map((i) => box.max[i] - box.min[i]);
  const at = (x, y, z) => (x - x0) + sx * ((z - z0) + sz * (y - y0));
  const has = (x, y, z) => x >= x0 && y >= y0 && z >= z0 && x < x0 + sx && y < y0 + sy && z < z0 + sz && world.inBounds(x, y, z);
  const src = new Set(sources.filter((p) => has(...p) && world.getBlock(...p) === WATER).map((p) => at(...p)));
  // je Zelle des Quaders: 0 Luft, 1 Quelle, 2 fest, 3 sonst (auch nicht gemeldetes Wasser und außerhalb der Welt)
  const kind = new Uint8Array(sx * sy * sz).fill(3);
  for (let y = y0; y < y0 + sy; y++) for (let z = z0; z < z0 + sz; z++) for (let x = x0; x < x0 + sx; x++) {
    if (!world.inBounds(x, y, z)) continue;
    const id = world.getBlock(x, y, z);
    kind[at(x, y, z)] = id === AIR ? 0 : id === WATER ? (src.has(at(x, y, z)) ? 1 : 3) : solid.has(id) ? 2 : 3;
  }
  const lv = new Uint8Array(sx * sy * sz);
  const get = (x, y, z) => (has(x, y, z) ? lv[at(x, y, z)] : 0);
  const supported = (x, y, z) => has(x, y - 1, z) && (kind[at(x, y - 1, z)] === 1 || kind[at(x, y - 1, z)] === 2);
  for (let changed = true; changed;) {
    changed = false;
    for (let y = y0 + sy - 1; y >= y0; y--) for (let z = z0; z < z0 + sz; z++) for (let x = x0; x < x0 + sx; x++) {
      const i = at(x, y, z), k = kind[i];
      let v = 0;
      if (k === 1) v = 8;
      else if (k === 0) {
        if (get(x, y + 1, z) > 0) v = 8;
        else for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = get(x + dx, y, z + dz);
          if (n >= 2 && supported(x + dx, y, z + dz)) v = Math.max(v, n - 1);
        }
      }
      if (v !== lv[i]) { changed = true; lv[i] = v; }
    }
  }
  const out = new Map();
  for (let y = y0; y < y0 + sy; y++) for (let z = z0; z < z0 + sz; z++) for (let x = x0; x < x0 + sx; x++) {
    if (lv[at(x, y, z)]) out.set(`${x},${y},${z}`, lv[at(x, y, z)]);
  }
  return out;
}

/** Blockänderungen zusammenführen: je Zelle gilt die letzte (Reihenfolge danach beliebig mischbar). */
const merge = (...lists) => [...new Map(lists.flat().map((e) => [e.pos.join(','), e])).values()];

const sameLevels = (a, b, msg) => assert.deepEqual([...a].sort(), [...b].sort(), msg);

/**
 * Graben in +x-Richtung ab x0 auf Linie z. rows[i] ist die Höhe der Wasserzeile in Spalte i (darunter fester Boden).
 * Füllt den Quader x0−1…x0+n, z−1…z+1, min(rows)−1…top mit Stein und gräbt die Rinne von rows[i] bis top frei.
 * Liefert Blockänderungen { pos, blockId } – unabhängig davon, was vorher dort stand.
 */
function ditchEdits({ x0, z, rows, top = Math.max(...rows) + 1 }) {
  const lo = Math.min(...rows) - 1;
  const edits = [];
  for (let x = x0 - 1; x <= x0 + rows.length; x++) for (let dz = -1; dz <= 1; dz++) for (let y = lo; y <= top; y++) {
    const i = x - x0;
    const open = dz === 0 && i >= 0 && i < rows.length && y >= rows[i];
    edits.push({ pos: [x, y, z + dz], blockId: open ? AIR : STONE });
  }
  return edits;
}
/** Gefälle: alle `every` Spalten eine Stufe tiefer, ab Höhe y0. */
const slope = (n, y0, every = WATER_REACH) => Array.from({ length: n }, (_, i) => y0 - Math.floor(i / every));

// ---------- Modul ----------

test('Modul: rein, ohne Importe, Konstanten und Schnittstelle nach 11.4', () => {
  const src = fs.readFileSync(`${APPS}/glimmer/sim/water.js`, 'utf8');
  assert.match(src, /^\/\/ water\.js — Glimmertal: /);
  assert.doesNotMatch(src, /^\s*import\s/m, 'water.js importiert nichts');
  assert.doesNotMatch(src, /Math\.random|Date\.now|performance\.now|new Date/, 'kein Zufall, keine Uhr');
  assert.equal(WATER_SOURCE, 8);
  assert.equal(WATER_REACH, 7);
  const water = createWater({ world: fakeWorld({ min: [0, 0, 0], max: [4, 4, 4] }), blocks, sources: [] });
  for (const name of ['levelAt', 'near', 'changed', 'step', 'settle', 'cells', 'hash']) assert.equal(typeof water[name], 'function', name);
  assert.deepEqual(water.step(), { done: true, chunks: [] });
  assert.equal(water.settle(), true);
  assert.throws(() => createWater({ world: null, blocks, sources: [] }));
});

// ---------- Einzelregeln in der Ersatzwelt ----------

const PLAIN = { min: [-24, 0, -24], max: [24, 10, 24] };

test('ebener Auslauf: Quelle 8, je Zelle eine Stufe weniger, endet nach WATER_REACH Zellen', () => {
  const world = fakeWorld(PLAIN, flat(2));
  world.set([0, 3, 0], WATER);
  const water = createWater({ world, blocks, sources: [[0, 3, 0]] });
  assert.equal(water.settle(), true);
  assert.equal(water.levelAt(0, 3, 0), 8, 'Quelle');
  for (let d = 1; d <= WATER_REACH; d++) {
    assert.equal(water.levelAt(d, 3, 0), 8 - d, `Abstand ${d}`);
    assert.equal(water.levelAt(0, 3, -d), 8 - d, `Abstand ${d} nach Norden`);
  }
  assert.equal(water.levelAt(WATER_REACH + 1, 3, 0), 0, 'nach WATER_REACH Zellen trocken');
  assert.equal(water.levelAt(4, 3, 3), 1, 'Abstand über Ecken zählt je Schritt (Manhattan)');
  assert.equal(water.levelAt(4, 3, 4), 0);
  assert.equal(water.levelAt(0, 4, 0), 0, 'nichts fließt nach oben');
  assert.equal(water.stats().cells, 1 + 2 * WATER_REACH * (WATER_REACH + 1), 'Raute mit Radius 7');
  sameLevels(levelsIn(water, PLAIN), reference(world, [[0, 3, 0]]));
});

test('Gefälle: Graben mit Stufen, an jeder Kante Fall mit 8, danach wieder sieben Zellen Auslauf', () => {
  const world = fakeWorld(PLAIN, flat(0));
  const rows = slope(22, 6);                                   // Wasserzeilen 6,6,…,5,…,4,…,3
  world.applyChanges(ditchEdits({ x0: -10, z: 2, rows }));
  world.set([-10, 6, 2], WATER);
  const water = createWater({ world, blocks, sources: [[-10, 6, 2]] });
  assert.equal(water.settle(), true);
  const got = rows.map((y, i) => water.levelAt(-10 + i, y, 2));
  assert.deepEqual(got, [8, 7, 6, 5, 4, 3, 2, 8, 7, 6, 5, 4, 3, 2, 8, 7, 6, 5, 4, 3, 2, 8]);
  assert.deepEqual([7, 14, 21].map((i) => water.levelAt(-10 + i, rows[i] + 1, 2)), [1, 1, 1], 'Zelle über der Kante trägt 1 und fällt');
  assert.equal(water.levelAt(-10 + 22, rows[21], 2), 0, 'Grabenende ist Wand');
  sameLevels(levelsIn(water, PLAIN), reference(world, [[-10, 6, 2]]));
});

test('Fall über eine Kante: Säule mit 8 bis zum Boden, dort neuer Auslauf', () => {
  const world = fakeWorld(PLAIN, flat(0));
  for (let x = -3; x <= 0; x++) for (let z = -1; z <= 1; z++) world.set([x, 6, z], STONE);   // Sims in Höhe 6
  world.set([-1, 7, 0], WATER);
  const water = createWater({ world, blocks, sources: [[-1, 7, 0]] });
  assert.equal(water.settle(), true);
  assert.equal(water.levelAt(0, 7, 0), 7, 'auf dem Sims');
  assert.equal(water.levelAt(1, 7, 0), 6, 'über der Kante, ruht nicht');
  for (let y = 1; y <= 6; y++) assert.equal(water.levelAt(1, y, 0), 8, `Säule y ${y}`);
  assert.equal(water.levelAt(2, 7, 0), 0, 'fallendes Wasser läuft nicht zur Seite');
  for (let d = 1; d <= WATER_REACH; d++) assert.equal(water.levelAt(1 + d, 1, 0), 8 - d, `unten Abstand ${d}`);
  assert.equal(water.levelAt(1 + WATER_REACH + 1, 1, 0), 0);
  sameLevels(levelsIn(water, PLAIN), reference(world, [[-1, 7, 0]]));
});

test('zwei Quellen: jede Zelle trägt das Höhere, eine entfernt lässt die andere unberührt', () => {
  const world = fakeWorld(PLAIN, flat(2));
  const a = [-3, 3, 0], b = [3, 3, 0];
  world.set(a, WATER); world.set(b, WATER);
  const water = createWater({ world, blocks, sources: [a, b] });
  assert.equal(water.settle(), true);
  for (let x = -12; x <= 12; x++) {
    const want = Math.max(0, 8 - Math.abs(x + 3), 8 - Math.abs(x - 3));
    assert.equal(water.levelAt(x, 3, 0), want, `x ${x}`);
  }
  assert.equal(water.levelAt(0, 3, 4), 1);
  sameLevels(levelsIn(water, PLAIN), reference(world, [a, b]));
  world.set(a, AIR);
  water.changed([a]);
  assert.equal(water.settle(), true);
  const only = createWater({ world, blocks, sources: [b] });
  only.settle();
  assert.equal(water.hash(), only.hash());
  assert.equal(water.levelAt(-3, 3, 0), 2, 'frühere Quelle führt nur noch Wasser von b');
});

test('Öffnen und Verschließen: Pfropfen im Graben, dahinter danach wieder trocken', () => {
  const world = fakeWorld(PLAIN, flat(0));
  const rows = slope(20, 6, 5);
  world.applyChanges(ditchEdits({ x0: -8, z: -3, rows }));
  const src = [-8, 6, -3], plug = [-5, 6, -3];
  world.set(src, WATER); world.set(plug, STONE);
  const water = createWater({ world, blocks, sources: [src] });
  water.settle();
  const closed = water.hash();
  assert.equal(water.levelAt(-6, 6, -3), 6);
  assert.equal(water.levelAt(-4, 6, -3), 0, 'hinter dem Pfropfen trocken');

  world.set(plug, AIR); water.changed([plug]);
  assert.equal(water.settle(), true);
  assert.equal(water.levelAt(-5, 6, -3), 5);
  assert.equal(water.levelAt(-8 + 19, rows[19], -3), 4, 'Graben führt bis ans Ende Wasser');
  const open = water.hash();
  assert.notEqual(open, closed);
  sameLevels(levelsIn(water, PLAIN), reference(world, [src]));

  world.set(plug, STONE); water.changed([plug]);
  assert.equal(water.settle(), true);
  assert.equal(water.hash(), closed, 'verschlossen: derselbe Stand wie vorher');
  for (let i = 3; i < rows.length; i++) assert.equal(water.levelAt(-8 + i, rows[i], -3), 0, `Spalte ${i} trocken`);
});

test('Quelle entfernen: alles Wasser verschwindet, leere Teilstücke werden gemeldet und vergessen', () => {
  const world = fakeWorld(PLAIN, flat(2));
  const src = [-1, 3, -1];                                      // Raute über vier Teilstücke
  world.set(src, WATER);
  const water = createWater({ world, blocks, sources: [src] });
  water.settle();
  const before = water.step(0).chunks;
  assert.deepEqual(before, [[-1, 0, -1], [0, 0, -1], [-1, 0, 0], [0, 0, 0]], 'Teilstücke nach cy, cz, cx');
  assert.equal(water.stats().chunks, 4);
  world.set(src, AIR);
  water.changed([{ pos: src, blockId: AIR }]);
  assert.equal(water.settle(), true);
  assert.equal(water.stats().cells, 0);
  assert.equal(water.stats().chunks, 0);
  assert.equal(water.stats().sources, 0);
  assert.deepEqual(water.step().chunks, before, 'jedes Teilstück, das Wasser verlor');
  for (const c of before) assert.deepEqual(water.cells(c), []);
  assert.equal(water.levelAt(...src), 0);
  assert.equal(water.hash(), createWater({ world, blocks, sources: [] }).hash());
});

test('Zurückgehen: Becken hinter einem verschlossenen Zulauf trocknet vollständig, nichts stützt sich gegenseitig', () => {
  const world = fakeWorld(PLAIN, flat(0));
  // Wanne 9×9 auf Höhe 1, umrandet; Zulauf von Norden über eine Stufe, Wasser fällt hinein und verteilt sich
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) for (let y = 1; y <= 3; y++) {
    if (Math.abs(x) === 5 || Math.abs(z) === 5) world.set([x, y, z], STONE);
  }
  for (let z = -11; z <= -5; z++) for (let x = -1; x <= 1; x++) for (let y = 1; y <= 4; y++) world.set([x, y, z], x === 0 && y === 4 && z > -11 ? AIR : STONE);
  const src = [0, 4, -10], gate = [0, 4, -6];
  world.set(src, WATER);
  const water = createWater({ world, blocks, sources: [src] });
  water.settle();
  assert.equal(water.levelAt(0, 3, -4), 8, 'Fall in die Wanne');
  assert.ok(water.stats().cells > 40, 'Wanne führt Wasser');
  sameLevels(levelsIn(water, PLAIN), reference(world, [src]));
  world.set(gate, STONE); water.changed([gate]);
  assert.equal(water.settle(), true);
  for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) assert.equal(water.levelAt(x, 1, z), 0, `Wanne ${x},${z}`);
  assert.equal(water.stats().cells, 1 + 3, 'nur Quelle und drei Zellen bis zum Tor');
  sameLevels(levelsIn(water, PLAIN), reference(world, [src]));
});

test('Stützen: auf einer Quelle ruht Wasser, auf Auslauf nicht; Glas trägt wie Stein; Luft unter dem Rand der Welt trägt nicht', () => {
  const world = fakeWorld({ min: [-8, 0, -8], max: [8, 8, 8] }, () => AIR);
  world.set([0, 3, 0], STONE); world.set([0, 4, 0], WATER); world.set([0, 5, 0], WATER);   // zwei Quellen übereinander
  const water = createWater({ world, blocks, sources: [[0, 4, 0], [0, 5, 0]] });
  water.settle();
  assert.equal(water.levelAt(1, 5, 0), 7, 'obere Quelle ruht auf der unteren');
  assert.equal(water.levelAt(1, 4, 0), 8, 'unter Wasser: Fall');
  assert.equal(water.levelAt(2, 5, 0), 0, 'Auslauf über Luft fällt nur');
  assert.equal(water.levelAt(1, 0, 0), 8, 'Fall bis zur untersten Zeile');
  assert.equal(water.levelAt(2, 0, 0), 0, 'unterste Zeile ruht auf nichts');
  world.set([3, 6, 3], GLASS); world.set([3, 7, 3], WATER);
  water.changed([[3, 6, 3], [3, 7, 3]]);
  water.settle();
  assert.equal(water.levelAt(4, 7, 3), 7, 'Glas ist fest');
  world.set([3, 5, 3], WATER);                                    // nicht gemeldeter Wasserblock gilt nicht als Quelle
  const fresh = createWater({ world, blocks, sources: [[0, 4, 0], [0, 5, 0], [3, 7, 3]] });
  fresh.settle();
  assert.equal(fresh.levelAt(3, 5, 3), 0);
  sameLevels(levelsIn(fresh, world.bounds), reference(world, [[0, 4, 0], [0, 5, 0], [3, 7, 3]]));
});

test('Weltgrenze: nichts fließt hinaus, Rand und Ecke wie im Inneren gekappt', () => {
  const bounds = { min: [0, 0, 0], max: [12, 6, 12] };
  const world = fakeWorld(bounds, flat(1));
  const src = [11, 2, 0];
  world.set(src, WATER);
  const water = createWater({ world, blocks, sources: [src, [40, 2, 0], [11, 9, 0]] });   // Quellen außerhalb zählen nicht
  water.settle();
  assert.equal(water.stats().sources, 1);
  assert.equal(water.levelAt(12, 2, 0), 0);
  assert.equal(water.levelAt(11, 2, -1), 0);
  assert.equal(water.levelAt(4, 2, 0), 1);
  assert.equal(water.levelAt(11, 2, 7), 1);
  assert.equal(water.stats().cells, 36, 'Viertel der Raute: dx + dz ≤ 7');
  for (const { pos } of water.step().chunks.flatMap((c) => water.cells(c))) assert.ok(world.inBounds(...pos), pos.join(','));
  sameLevels(levelsIn(water, { min: [-2, -2, -2], max: [14, 8, 14] }), reference(world, [src], bounds));
  water.changed([[12, 2, 0], [-1, 0, 0]]);                         // außerhalb: ohne Wirkung
  assert.equal(water.settle(), true);
});

test('levelAt, near und cells: Formen der Aufrufe, Sortierung, Übereinstimmung', () => {
  const world = fakeWorld(PLAIN, flat(2));
  const src = [14, 3, 14];
  world.set(src, WATER);
  const water = createWater({ world, blocks, sources: [src] });
  assert.equal(water.levelAt(...src), 0, 'vor der ersten Arbeit noch nichts');
  water.settle();
  assert.equal(water.levelAt(src), 8, 'Feldform levelAt([x,y,z])');
  assert.equal(water.levelAt(14.5, 3, 14), 0, 'keine halben Zellen');
  assert.equal(water.near([14, 3, 14]), true);
  assert.equal(water.near([24, 3, 14]), true, '|dx| = 3 erreicht die Zelle mit Stufe 1 bei x 21');
  assert.equal(water.near([25, 3, 14]), false);
  assert.equal(water.near([14, 5, 14]), false, '|dy| = 2');
  assert.equal(water.near([14, 4, 24]), true, '|dy| = 1');
  assert.equal(water.near([14, 3, 25], 1), false);
  assert.equal(water.near([14, 3, 25], 4), true);
  const all = [];
  for (const c of [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]]) {
    const list = water.cells(c);
    const order = list.map(({ pos: [x, y, z] }) => y * 1e8 + z * 1e4 + x);
    assert.deepEqual(order, [...order].sort((p, q) => p - q), 'sortiert nach y, z, x');
    for (const { pos, level } of list) {
      assert.deepEqual(pos.map((v) => Math.floor(v / 16)), c);
      assert.equal(level, water.levelAt(...pos));
    }
    all.push(...list);
  }
  assert.equal(all.length, water.stats().cells);
  assert.deepEqual(water.cells([5, 5, 5]), []);
  assert.deepEqual(water.cells('x'), []);
});

test('Budget und Speicher: step bearbeitet höchstens budget Zellen, gemerkt wird nur Wasser', () => {
  const world = fakeWorld(PLAIN, flat(2));
  const src = [0, 3, 0];
  world.set(src, WATER);
  const water = createWater({ world, blocks, sources: [src] });
  const steps = drain(water, 7);
  assert.ok(steps > 10, `${steps} Schritte`);
  const s = water.stats();
  assert.equal(s.queued, 0);
  assert.equal(s.cells, 113);
  assert.equal(s.chunks, 4);
  assert.equal(water.step(0).done, true);
  world.set(src, AIR); water.changed([src]);
  assert.equal(water.step(0).done, false, 'offene Arbeit');
  drain(water, 1);
  assert.deepEqual([water.stats().cells, water.stats().chunks, water.stats().queued], [0, 0, 0]);
  world.set(src, WATER); water.changed([src]);
  assert.equal(water.settle(10), false, 'abgebrochen');
  assert.equal(water.settle(), true);
  assert.equal(water.stats().cells, 113);
});

// ---------- Eindeutigkeit über Reihenfolgen und Stückelung ----------

/** Zufälliges Gelände über acht Teilstücke (auch negative Koordinaten und y-Grenze), mit Simsen zum Herabfallen. */
function randomTerrain(seed) {
  const r = rng(seed);
  const bounds = { min: [-20, -6, -12], max: [20, 12, 20] };
  const heights = new Map();
  for (let x = -20; x < 20; x++) for (let z = -12; z < 20; z++) {
    heights.set(`${x},${z}`, Math.floor(1.5 * Math.sin(x * 0.31 + seed) + 1.2 * Math.cos(z * 0.27) + (r() < 0.15 ? 1 : 0)));
  }
  const world = fakeWorld(bounds, (x, y, z) => (y <= heights.get(`${x},${z}`) ? STONE : AIR));
  for (let n = 0; n < 6; n++) {                                    // Simse
    const x = -18 + pick(r, 34), z = -10 + pick(r, 26), y = 4 + pick(r, 4);
    for (let i = 0; i < 2 + pick(r, 5); i++) world.set([x + i, y, z], STONE);
  }
  const sources = [];
  for (let n = 0; n < 4; n++) {
    const x = -18 + pick(r, 36), z = -10 + pick(r, 28);
    const y = Math.max(heights.get(`${x},${z}`) + 1 + pick(r, 3), -5);
    world.set([x, y, z], WATER); sources.push([x, y, z]);
  }
  return { world, bounds, sources, r, heights };
}

test('gleicher Ruhestand für jede Reihenfolge und Stückelung, nach und nach wie frisch (fest gesät)', () => {
  let batches = 0, compared = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { world, bounds, sources, r, heights } = randomTerrain(seed);
    const water = createWater({ world, blocks, sources: shuffle(sources, r) });
    drain(water, () => 1 + pick(r, 40));
    const live = new Set(sources.map((p) => p.join(',')));
    for (let batch = 0; batch < 25; batch++) {
      const edits = [];
      const seen = new Set();
      for (let n = 1 + pick(r, 6); n > 0; n--) {
        const x = -20 + pick(r, 40), z = -12 + pick(r, 32);
        const y = heights.get(`${x},${z}`) + pick(r, 4) - 1;
        if (y < bounds.min[1] || y >= bounds.max[1] || seen.has(`${x},${y},${z}`)) continue;
        seen.add(`${x},${y},${z}`);
        const roll = r();
        const id = roll < 0.35 ? AIR : roll < 0.75 ? STONE : roll < 0.9 ? WATER : GRASS;
        edits.push({ pos: [x, y, z], blockId: id });
      }
      // Wiederholt eine Quelle entfernen, damit auch Rückgang vorkommt
      if (live.size && r() < 0.4) {
        const p = shuffle([...live], r)[0].split(',').map(Number);
        if (!seen.has(p.join(','))) edits.push({ pos: p, blockId: r() < 0.5 ? AIR : STONE });
      }
      for (const e of edits) {
        const k = e.pos.join(',');
        if (e.blockId === WATER) live.add(k); else live.delete(k);
      }
      // Änderungen in gemischter Reihenfolge, teils mitten in offener Arbeit gemeldet
      const parts = [];
      let rest = shuffle(edits, r);
      while (rest.length) { const n = 1 + pick(r, rest.length); parts.push(rest.slice(0, n)); rest = rest.slice(n); }
      for (const part of parts) {
        world.applyChanges(part);
        water.changed(r() < 0.5 ? part.map((e) => e.pos) : part);
        if (r() < 0.6) water.step(pick(r, 30));
      }
      drain(water, () => 1 + pick(r, 200));
      batches++;
      if (batch % 5 === 4) {
        const srcList = [...live].map((k) => k.split(',').map(Number));
        const want = reference(world, srcList, bounds);
        sameLevels(levelsIn(water, bounds), want, `Saat ${seed}, Gruppe ${batch}`);
        const fresh = createWater({ world, blocks, sources: shuffle(srcList, r) });
        drain(fresh, () => 1 + pick(r, 500));
        assert.equal(fresh.hash(), water.hash(), `frisch gleich nach und nach (Saat ${seed}, Gruppe ${batch})`);
        const reset = createWater({ world, blocks, sources: [] });
        for (const p of shuffle(srcList, r)) reset.changed([p]);
        reset.settle();
        assert.equal(reset.hash(), water.hash(), 'Quellen einzeln gemeldet');
        water.changed(null);
        drain(water, () => 1 + pick(r, 100));
        assert.equal(water.hash(), fresh.hash(), 'changed(null) rechnet alles neu');
        compared++;
      }
    }
  }
  assert.equal(batches, 150);
  assert.equal(compared, 30);
});

test('hash: Fingerabdruck des Stands, unabhängig von Arbeitsreihenfolge, empfindlich für jede Stufe', () => {
  const world = fakeWorld(PLAIN, flat(2));
  const a = [-2, 3, 1], b = [5, 3, -4];
  world.set(a, WATER); world.set(b, WATER);
  const one = createWater({ world, blocks, sources: [a, b] }); one.settle();
  const two = createWater({ world, blocks, sources: [b, a] }); drain(two, 3);
  assert.equal(one.hash(), two.hash());
  assert.match(one.hash(), /^w\d+-[0-9a-f]{8}$/);
  world.set([0, 3, 0], STONE);
  one.changed([[0, 3, 0]]); one.settle();
  assert.notEqual(one.hash(), two.hash());
});

// ---------- Echte Welt mit Hof ----------

const HOF_META = { seed: 20261202, generator: 1, bounds: WORLD.bounds };
const hofWorld = () => createWorld({ meta: HOF_META, places: worldPlaces(), blocks: blockTable() });

// Graben im Hof nördlich des Hofhauses (Welt z −14): Quelle bei x −6 auf der Grasebene y 19, vier Zellen eben, Stufe auf y 18,
// dann über die Teilstückgrenze x 0 hinweg weiter bis x 9. Pfropfen bei x 0 (erste Zelle im Teilstück 0).
const HOF_DITCH = { x0: -6, z: -14, rows: [19, 19, 19, 19, ...Array(12).fill(18)] };
const HOF_SRC = [-6, 19, -14], HOF_PLUG = [0, 18, -14];

test('echte Welt: Graben im Hof über die Teilstückgrenze öffnen und verschließen, gleicher hash in jeder Reihenfolge', () => {
  const bt = blockTable();
  const edits = merge(ditchEdits(HOF_DITCH), [{ pos: HOF_SRC, blockId: WATER }, { pos: HOF_PLUG, blockId: STONE }]);
  const r = rng(11);
  const hashes = { closed: new Set(), open: new Set(), shut: new Set() };
  let first = null;
  for (let run = 0; run < 6; run++) {
    const world = hofWorld();
    const water = createWater({ world, blocks: bt, sources: [] });
    water.settle();
    const order = run === 0 ? edits : shuffle(edits, r);
    for (let i = 0; i < order.length;) {                              // gestückelt wie Revisionen
      const part = order.slice(i, i += 1 + pick(r, 40));
      world.applyChanges(part);
      water.changed(part.map((e) => e.pos));
      if (r() < 0.5) water.step(pick(r, 64));
    }
    drain(water, run === 0 ? 256 : () => 1 + pick(r, 300));
    hashes.closed.add(water.hash());
    if (run === 0) {
      const lv = HOF_DITCH.rows.map((y, i) => water.levelAt(HOF_DITCH.x0 + i, y, HOF_DITCH.z));
      assert.deepEqual(lv, [8, 7, 6, 5, 8, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'verschlossen');
    }
    world.applyChanges([{ pos: HOF_PLUG, blockId: AIR }]);
    water.changed([HOF_PLUG]);
    drain(water, run === 0 ? 256 : () => 1 + pick(r, 300));
    hashes.open.add(water.hash());
    if (run === 0) {
      const lv = HOF_DITCH.rows.map((y, i) => water.levelAt(HOF_DITCH.x0 + i, y, HOF_DITCH.z));
      assert.deepEqual(lv, [8, 7, 6, 5, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, 0, 0], 'offen: Fall bei x −2, Auslauf endet nach 7 Zellen bei x 5');
      assert.equal(water.levelAt(-2, 19, -14), 4, 'über der Stufe');
      const chunks = [[-1, 1, -1], [0, 1, -1]];
      assert.deepEqual(chunks.map((c) => water.cells(c).length), [7, 6], 'Wasser in beiden Teilstücken');
      assert.deepEqual(water.cells([0, 1, -1]).map((c) => c.level), [6, 5, 4, 3, 2, 1]);
      sameLevels(levelsIn(water, { min: [-12, 14, -18], max: [16, 24, -10] }), reference(world, [HOF_SRC], { min: [-12, 14, -18], max: [16, 24, -10] }));
      first = water;
    }
    world.applyChanges([{ pos: HOF_PLUG, blockId: STONE }]);
    water.changed([HOF_PLUG]);
    drain(water, run === 0 ? 256 : () => 1 + pick(r, 300));
    hashes.shut.add(water.hash());
    // frisch angelegt mit denselben Blöcken
    const fresh = createWater({ world, blocks: bt, sources: [HOF_SRC] });
    fresh.settle();
    assert.equal(fresh.hash(), water.hash(), 'frisch wie nach und nach');
  }
  assert.equal(hashes.closed.size, 1);
  assert.equal(hashes.open.size, 1);
  assert.equal(hashes.shut.size, 1);
  assert.deepEqual([...hashes.shut], [...hashes.closed], 'wieder verschlossen = vorher verschlossen');
  assert.ok(first);
});

test('sourcesOf: Quellen aus Ortsauflagen und Änderungen, nur wo die Welt wirklich Wasser hat', () => {
  const places = worldPlaces();
  const brook = { format: 1, id: 'bach', size: [4, 2, 1], palette: [AIR, WATER, STONE], cells: [[0, 0, 0, 2], [0, 1, 0, 1], [1, 1, 0, 1], [2, 1, 0, 1], [3, 1, 0, 0]], anchors: [] };
  const all = [...places, { origin: [20, 30, 20], place: brook }];
  const world = createWorld({ meta: HOF_META, places: all, blocks: blockTable() });
  const edits = [{ pos: [22, 31, 20], blockId: STONE }, { pos: [5, 40, 5], blockId: WATER }, { pos: [6, 40, 5], blockId: WATER }, { pos: [6, 40, 5], blockId: AIR }];
  world.applyChanges(edits);
  const everything = sourcesOf({ world, places: all, edits: [...edits, { pos: [500, 1, 1], blockId: WATER }] });
  // Seit 2B bringt der Hof seinen Bach mit (54 Quellen auf y 19): Hier zählen nur die Quellen dieser Prüfung.
  const brookOfHof = sourcesOf({ world, places: places.filter(({ place }) => place.id === 'weidenhang') });
  assert.equal(brookOfHof.length, 54, 'Bach des Hofs Fassung 2');
  const shipped = new Set(sourcesOf({ world, places }).map((p) => p.join(',')));
  assert.equal(shipped.size, 56, 'Hofbach, Wasserbecken und Brunnen (G15) in Lindhain');
  const got = everything.filter((p) => !shipped.has(p.join(',')));
  assert.deepEqual(got, [[20, 31, 20], [21, 31, 20], [5, 40, 5]], 'überbaute Quelle fällt weg, Reihenfolge y, z, x');
  assert.deepEqual(everything.map((p) => p[1]), [...everything.map((p) => p[1])].sort((x, y) => x - y), 'alle Quellen nach y geordnet');
  const water = createWater({ world, blocks: blockTable(), sources: got });
  water.settle();
  assert.equal(water.levelAt(20, 31, 20), 8);
  assert.equal(water.levelAt(5, 39, 5), 8, 'Quelle in der Luft fällt');
  const hof = hofWorld();
  for (const pos of sourcesOf({ world: hof, places: worldPlaces() })) assert.equal(hof.getBlock(...pos), WATER, 'Bach des Hofs (ab 2B)');
});

// ---------- Messwerte: 60 Zellen langer Graben ----------

const time = (fn) => { const t0 = process.hrtime.bigint(); const out = fn(); return [Number(process.hrtime.bigint() - t0) / 1e6, out]; };
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

/** Misst Anlegen, Öffnen und Verschließen eines 60 Zellen langen Grabens mit Gefälle (Stufe alle 7 Zellen). */
function measure60(t, label, makeWorld, x0, z, y0, bt) {
  const rows = slope(60, y0);
  const src = [x0, y0, z], plug = [x0 + 1, y0, z];
  const world = makeWorld();
  world.applyChanges(merge(ditchEdits({ x0, z, rows }), [{ pos: src, blockId: WATER }]));
  const expected = rows.map((_, i) => 8 - (i % 7));
  const run = (water) => { let steps = 0; for (let done = false; !done; steps++) done = water.step(256).done; return steps; };

  const runs = [];
  for (let n = 0; n < 25; n++) {
    const water = createWater({ world, blocks: bt, sources: [src] });
    const [ms, steps] = time(() => run(water));
    runs.push({ ms, steps, work: water.stats().work, cells: water.stats().cells, water });
  }
  const { water, steps, work, cells } = runs[0];
  assert.deepEqual(rows.map((y, i) => water.levelAt(x0 + i, y, z)), expected, 'je Abschnitt 8 bis 2');
  for (let i = 7; i < 60; i += 7) assert.equal(water.levelAt(x0 + i, rows[i] + 1, z), 1, `über der Kante ${i}`);
  assert.equal(cells, 60 + 8, '60 Grabenzellen und 8 Zellen über den Kanten');
  const ms = median(runs.map((x) => x.ms));

  // Verschließen direkt hinter der Quelle und wieder öffnen
  const shut = [], open = [];
  for (let n = 0; n < 25; n++) {
    world.applyChanges([{ pos: plug, blockId: STONE }]);
    const w0 = water.stats().work;
    water.changed([plug]);
    const [ms1, s1] = time(() => run(water));
    shut.push({ ms: ms1, steps: s1, work: water.stats().work - w0 });
    assert.equal(water.stats().cells, 1);
    world.applyChanges([{ pos: plug, blockId: AIR }]);
    const w1 = water.stats().work;
    water.changed([plug]);
    const [ms2, s2] = time(() => run(water));
    open.push({ ms: ms2, steps: s2, work: water.stats().work - w1 });
    assert.equal(water.stats().cells, 68);
  }
  const fmt = (name, list, n) => `${name}: ${list[0].steps} Schritte bei budget 256, ${list[0].work} Zellauswertungen, `
    + `Median ${median(list.map((x) => x.ms)).toFixed(3)} ms, ${(list[0].work / median(list.map((x) => x.ms))).toFixed(0)} Zellen/ms (${n} Wasserzellen)`;
  const lines = [
    `${label} · ${fmt('Anlegen', runs, cells)}`,
    `${label} · ${fmt('Verschließen', shut, 1)}`,
    `${label} · ${fmt('Öffnen', open, 68)}`,
  ];
  for (const line of lines) t.diagnostic(line);
  return { steps, work, ms, lines };
}

test('Messwerte: 60 Zellen langer Graben in Ersatzwelt und echter Welt (Zellen je ms, Schritte bis Ruhestand)', (t) => {
  const plain = { min: [-40, 0, -8], max: [40, 24, 8] };
  const fake = measure60(t, 'Ersatzwelt', () => fakeWorld(plain, flat(2)), -30, 0, 12, blocks);
  const real = measure60(t, 'echte Welt', hofWorld, -30, 40, 30, blockTable());
  for (const m of [fake, real]) {
    assert.ok(m.steps <= 4, `${m.steps} Schritte bis zum Ruhestand`);
    assert.ok(m.work < 1024);
  }
});
