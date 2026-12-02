// 2B · Hofbauplan — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/2b.test.mjs
// Hof Weidenhang Fassung 2 (technik.md 11.7): validatePlace, Anker, Fassung 1 bleibt Zelle für Zelle, Freiräume für die
// Prüfungen der Phasen 0 und 1 und der Hofprobe, HOF_PATCHES deckt genau den Bach, Wasser auf festem Boden, Graben zum Beet,
// Stall, Steinbruch, unbeleuchteter Hofweg. Baumeister: moveChange, boxOf, draft.anchors().
// Fassung 1 liegt als Prüfdatei unter fixtures/places/weidenhang-v1.json (Stand vor 2B, Basis-Commit 07f567d).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';
import { loadJson } from '../fixtures/index.mjs';

const HOF = await import(mod('glimmer/content/places/weidenhang.js'));
const { default: stollen } = await import(mod('glimmer/content/places/stollen.js'));
const { default: fadenprobe, HOFPROBE_ORIGIN } = await import(mod('glimmer/content/chapters/fadenprobe.js'));
const { blockTable, worldPlaces, WORLD } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace, placeAnchors, PlaceError } = await import(mod('glimmer/place-format.js'));
const { createDraft, moveChange, boxOf, boxCells, inBox } = await import(mod('glimmer/builder/draft.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { BODY, raycast, solidAt } = await import(mod('glimmer/world/collision.js'));
const { eyeOf } = await import(mod('glimmer/sim/movement.js'));
const T = await import(mod('glimmer/content/thread.js'));

const blocks = blockTable();
const hof = HOF.default;
const O = HOF.WEIDENHANG_ORIGIN;
const v1 = loadJson('places/weidenhang-v1.json');
const J = (v) => JSON.stringify(v);
const K = (p) => p.join(',');
const W = (l) => [l[0] + O[0], l[1] + O[1], l[2] + O[2]];          // lokal → Welt
const cellsOf = (place) => new Map(place.cells.map(([x, y, z, p]) => [K(W([x, y, z])), place.palette[p]]));   // Welt → Block
const H2 = cellsOf(hof);
const H1 = cellsOf(v1);

const SEEDS = [1, 20261202, fadenprobe.world.seed, 987654321];
const metaOf = (seed) => ({ seed, generator: WORLD.generator, bounds: WORLD.bounds });
const world2 = (seed = 20261202) => createWorld({ meta: metaOf(seed), places: worldPlaces(), blocks });
const world1 = (seed = 20261202) => createWorld({ meta: metaOf(seed), places: [{ origin: [...O], place: v1 }, worldPlaces()[1]], blocks });
const stand = (w, x, y, z) => !solidAt(w, x, y, z) && !solidAt(w, x, y + 1, z) && solidAt(w, x, y - 1, z);
const A2 = Object.fromEntries(placeAnchors(hof, O).map((a) => [a.id, a]));
const waterCells = [...H2].filter(([, b]) => b === 'block.water').map(([k]) => k.split(',').map(Number));
const cheb = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[2] - q[2]));
const nearWater = (p, r) => waterCells.some((w) => cheb(p, w) <= r);

// Einrichtung im Hofhaus: die einzigen Zellen von Fassung 1, die sich bewusst ändern (Luft des Innenraums → Möbel)
const FURNITURE = {
  '-5,20,-11': 'block.bed', '-5,20,-9': 'block.bed', '-5,20,-10': 'block.table', '1,20,-11': 'block.stove',
  '0,20,-9': 'block.table', '0,20,-8': 'block.table',
};

// Stationen der Lichtprobe (browser/1i-licht.mjs) und Messpunkte daneben
const STATIONS = [
  { at: [-1.5, 20, -4.5], dir: [0, 0, 1] }, { at: [-1.5, 20, 1.5], dir: [1, 0, 0] },
  { at: [6.5, 20, 1.5], dir: [1, 0, 0] }, { at: [15.5, 20, 1.5], dir: [1, 0, 0] },
];
function probeCells() {
  const out = [];
  for (const st of STATIONS) {
    const side = [-st.dir[2], 0, st.dir[0]];
    for (const k of [2, 3, 4, 6, 8, 11]) {
      const c = [st.at[0] + st.dir[0] * k, 20, st.at[2] + st.dir[2] * k];
      for (const s of [0, -2, 2]) out.push([Math.floor(c[0] + side[0] * s), Math.floor(c[2] + side[2] * s)]);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Fassung 2
// ---------------------------------------------------------------------------
test('Fassung 2: validatePlace in Normalform, eingefroren, Größe, Ursprung, Blöcke aus 11.1, alles auf dem Plateau', async () => {
  assert.equal(J(validatePlace(hof, blocks)), J(hof), 'das Modul liefert die Normalform');
  assert.equal(hof.id, 'weidenhang');
  assert.deepEqual(O, [-16, 19, -16]);
  assert.ok(hof.size.every((n, i) => n <= [48, 24, 48][i]), `Größe ${hof.size}`);
  assert.ok(Object.isFrozen(hof) && Object.isFrozen(hof.cells[0]) && Object.isFrozen(HOF.HOF_PATCHES[0].cells[0].pos));
  const again = await import(`${mod('glimmer/content/places/weidenhang.js')}?neu=2b`);
  assert.equal(J(again.default), J(hof));
  assert.equal(J(again.HOF_PATCHES), J(HOF.HOF_PATCHES), 'HOF_PATCHES bei jedem Laden gleich');
  for (const b of ['block.water', 'block.bed', 'block.crate', 'block.workbench', 'block.stove', 'block.table', 'block.trough', 'block.fence',
    'block.ore_copper', 'block.log', 'block.leaves', 'block.roof', 'block.glass', 'block.brick', 'block.thatch', 'block.gravel', 'block.dirt']) {
    assert.ok(hof.palette.includes(b), `Palette enthält ${b}`);
  }
  for (const k of H2.keys()) { const [x, , z] = k.split(',').map(Number); assert.ok(Math.hypot(x, z) <= 28, `Zelle ${k} liegt auf dem Plateau`); }
  const count = (b) => [...H2.values()].filter((v) => v === b).length;
  assert.deepEqual([count('block.bed'), count('block.crate'), count('block.workbench'), count('block.stove'), count('block.trough')], [2, 1, 1, 1, 1]);
  // Bäume: Stammsäulen mit Laub darüber
  const trunks = [...H2].filter(([k, b]) => b === 'block.log' && !H2.has(K(k.split(',').map((v, i) => (i === 1 ? +v - 1 : +v)))) && k.split(',')[1] === '20')
    .map(([k]) => k.split(',').map(Number)).filter(([x, , z]) => [21, 22, 23, 24, 25, 26].some((y) => H2.get(K([x, y, z])) === 'block.leaves'));
  assert.ok(trunks.length >= 2 && trunks.length <= 3, `${trunks.length} Bäume`);
});

test('Fassung 1 bleibt Zelle für Zelle, nur der Innenraum des Hofhauses bekommt Betten, Tische und Kochherd', () => {
  assert.equal(J(validatePlace(v1, blocks)), J(v1), 'Prüfdatei ist Fassung 1 in Normalform');
  const changed = [];
  for (const [k, b] of H1) if (H2.get(k) !== b) changed.push(k);
  assert.deepEqual(changed.sort(), Object.keys(FURNITURE).sort(), 'geändert sind genau die Möbelzellen');
  for (const k of changed) { assert.equal(H1.get(k), 'block.air'); assert.equal(H2.get(k), FURNITURE[k]); }
  for (const a of v1.anchors) assert.deepEqual(hof.anchors.find((x) => x.id === a.id), a, `Anker ${a.id} unverändert`);
  // und in der echten Welt: jede Zelle von Fassung 1 steht gleich, außer den Möbeln
  const w = world2();
  for (const [k, b] of H1) if (!FURNITURE[k]) assert.equal(w.getBlock(...k.split(',').map(Number)), b, k);
});

test('Freiräume: Stollen, Lichtprobe, Hofprobe-Wege und Baumeister-Prüfung stehen wie in Fassung 1', () => {
  const w1 = world1(), w2 = world2();
  // nichts über dem Probestollen und an seinen Zellen
  for (const k of H2.keys()) {
    const [x, , z] = k.split(',').map(Number);
    assert.ok(H1.has(k) || !(x >= 4 && x <= 26 && z >= 0 && z <= 14), `keine neue Zelle über dem Stollen: ${k}`);
  }
  for (const [x, z] of [[25, 8], [26, 12], [16, 11], [6, 11]]) assert.equal(w2.skyTop(x, z), 19);
  // Lichtprobe: Weg- und Wiesenpunkte der vier Stationen
  for (const [x, z] of probeCells()) for (const y of [19, 20, 21]) assert.equal(w2.getBlock(x, y, z), w1.getBlock(x, y, z), `Lichtprobe ${x},${y},${z}`);
  // Wege der Hofprobe (1k.mjs) und der Weg von B aus dem Bild (1i-licht.mjs)
  // [von, nach, Breite]: Breite 1 prüft die Nachbarzellen mit, 0 nur die Zellen der Linie (B geht in der Reihe z -4 bis -3)
  const lines = [[[-1.5, 1.5], [15.5, 1.5], 1], [[6.5, 1.5], [-5.5, 1.5], 1], [[-5.5, 1.5], [-10.5, 0.5], 1], [[-5.5, 1.5], [-9.5, 2.5], 1],
    [[-0.5, -2.5], [4.5, -3.5], 0], [[-3, -3], [-1.5, -4.5], 0]];
  for (const [a, b, r] of lines) {
    for (let t = 0; t <= 1; t += 0.02) {
      const x = Math.floor(a[0] + (b[0] - a[0]) * t), z = Math.floor(a[1] + (b[1] - a[1]) * t);
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        assert.ok(solidAt(w2, x + dx, 19, z + dz), `Boden ${x + dx},${z + dz}`);
        for (const y of [20, 21, 22]) assert.equal(w2.getBlock(x + dx, y, z + dz), w1.getBlock(x + dx, y, z + dz), `Weg ${x + dx},${y},${z + dz}`);
      }
    }
  }
  // Baumeister-Prüfung 0c-b.mjs: lokale Zellen, an denen sie baut
  for (const l of [[15, 0, 12], [20, 0, 14], [20, 1, 14], [25, 0, 25], [25, 1, 25], [24, 1, 25], [25, 1, 24]]) assert.ok(!H2.has(K(W(l))), `lokal ${l} ohne Zelle`);
  assert.equal(H2.get(K(W([14, 0, 12]))), 'block.stone');
  // Rundgang in 0c-b.mjs: vom Startplatz nach Norden bis an die Hauswand
  for (let z = -5; z <= -3; z++) for (const x of [-3, -2]) for (const y of [20, 21]) assert.equal(w2.getBlock(x, y, z), 'block.air', `${x},${y},${z}`);
});

test('Anker: zehn Standplätze, jeder neben seinem Ziel in Griffweite, alle vom Startplatz zu Fuß erreichbar', () => {
  assert.deepEqual(Object.keys(A2), ['bed.1', 'bed.2', 'brook', 'crate', 'door', 'path.end', 'path.start', 'spawn.1', 'spawn.2', 'trough']);
  for (const id of ['bed.1', 'bed.2', 'brook', 'crate', 'trough']) assert.equal(A2[id].kind, 'path', id);
  const w = world2();
  const target = {
    'bed.1': [[-1, 0, 0], 'block.bed'], 'bed.2': [[-1, 0, 0], 'block.bed'], crate: [[0, 0, -1], 'block.crate'],
    trough: [[0, 0, -1], 'block.trough'], brook: [[0, -1, 1], 'block.water'],
  };
  for (const [id, a] of Object.entries(A2)) {
    assert.ok(stand(w, ...a.pos), `${id} ist ein Standplatz`);
    assert.equal(a.pos[1], 20);
    if (!target[id]) continue;
    const [d, b] = target[id];
    const cell = [a.pos[0] + d[0], a.pos[1] + d[1], a.pos[2] + d[2]];
    assert.equal(w.getBlock(...cell), b, `${id}: ${b} bei ${cell}`);
    const eye = eyeOf([a.pos[0] + 0.5, a.pos[1], a.pos[2] + 0.5], BODY);
    const reach = Math.hypot(cell[0] + 0.5 - eye[0], cell[1] + 0.5 - eye[1], cell[2] + 0.5 - eye[2]);
    assert.ok(reach <= WORLD.config.reach, `${id}: Griffweite ${reach.toFixed(2)}`);
  }
  // zu Fuß: Schritte von höchstens einer Zelle, Kopf frei
  const start = A2['spawn.1'].pos;
  const seen = new Set([K(start)]);
  const queue = [start];
  while (queue.length) {
    const [x, y, z] = queue.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) {
      const c = [x + dx, y + dy, z + dz];
      if (Math.abs(c[0]) > 40 || Math.abs(c[2]) > 40 || seen.has(K(c)) || !stand(w, ...c) || (dy === 1 && solidAt(w, x, y + 2, z))) continue;
      seen.add(K(c));
      queue.push(c);
    }
  }
  for (const [id, a] of Object.entries(A2)) assert.ok(seen.has(K(a.pos)), `${id} vom Startplatz aus erreichbar`);
});

test('Hofprobe: Anker, Sichtlinie im Stollen und Beet unverändert gegenüber Fassung 1', () => {
  const meta = metaOf(fadenprobe.world.seed);
  const mk = (first) => createWorld({ meta, places: [first, worldPlaces()[1], ...fadenprobe.world.places], blocks });
  const w1 = mk({ origin: [...O], place: v1 }), w2 = mk(worldPlaces()[0]);
  const A = Object.fromEntries(placeAnchors(fadenprobe.world.places[0].place, HOFPROBE_ORIGIN).map((a) => [a.id, a.pos]));
  assert.deepEqual(A, { beet: [-10, 20, 1], licht: [12, 13, 11], saatgut: [5, 13, 12] });
  for (const p of Object.values(A)) assert.ok(stand(w2, ...p));
  // ganzer Stollen samt Zugang, das Beet und der Hofweg dazwischen: Block für Block gleich
  const same = (x0, x1, y0, y1, z0, z1) => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) assert.equal(w2.getBlock(x, y, z), w1.getBlock(x, y, z), `${x},${y},${z}`);
  };
  same(4, 27, 12, 23, -1, 15);
  same(-14, -6, 19, 22, -3, 6);
  same(-6, 16, 20, 22, 0, 2);
  for (let z = 0; z <= 2; z++) for (let x = -6; x <= 16; x++) assert.ok(solidAt(w2, x, 19, z), `Boden am Weg zum Beet ${x},${z}`);
  const BUNDLE = [4, 13, 12];
  const eye = eyeOf([A.licht[0] + 0.5, A.licht[1], A.licht[2] + 0.5], BODY);
  const dir = [BUNDLE[0] + 1 - eye[0], BUNDLE[1] + 0.5 - eye[1], BUNDLE[2] + 0.5 - eye[2]];
  const d = Math.hypot(...dir);
  assert.ok(Math.abs(d - 7.65) < 0.01, d.toFixed(3));
  assert.equal(raycast(w2, eye, dir, d - T.SIGHT_SLACK), null, 'Sichtlinie frei');
  assert.deepEqual(raycast(w2, eye, dir, d + 1).hit, BUNDLE);
  let fields = 0;
  for (let z = -1; z <= 4; z++) for (let x = -12; x <= -8; x++) fields += w2.getBlock(x, 19, z) === 'block.grass' && w2.getBlock(x, 20, z) === 'block.air' ? 1 : 0;
  assert.equal(fields, 30, 'das ganze Beet: 5 × 6 Felder');
});

// ---------------------------------------------------------------------------
// Bach, Wasser, HOF_PATCHES
// ---------------------------------------------------------------------------
test('Wasser: jede Bachzelle ist eine Quelle auf y 19 mit festem Boden, ringsum fest oder Wasser (nichts läuft aus)', () => {
  assert.ok(waterCells.length >= 40, `${waterCells.length} Wasserzellen`);
  for (const seed of SEEDS) {
    const w = world2(seed);
    for (const [x, y, z] of waterCells) {
      assert.equal(y, 19, 'Bachbett auf Höhe 18 bis 19');
      assert.equal(w.getBlock(x, y, z), 'block.water');
      assert.ok(solidAt(w, x, y - 1, z), `fester Boden unter ${x},${y},${z} (Startwert ${seed})`);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const b = w.getBlock(x + dx, y, z + dz);
        assert.ok(b === 'block.water' || solidAt(w, x + dx, y, z + dz), `Ufer bei ${x + dx},${y},${z + dz}: ${b}`);
      }
    }
  }
  // nicht über Beet, Hofweg und Stollen
  for (const [x, , z] of waterCells) {
    assert.ok(!(x >= -13 && x <= -7 && z >= -2 && z <= 5), 'nicht im Beet');
    assert.ok(!(x >= 4 && x <= 26 && z >= 0 && z <= 14), 'nicht über dem Stollen');
    for (const y of [19, 20]) assert.ok(!H1.has(K([x, y, z])), 'nicht auf einer Zelle von Fassung 1 (Hofweg, Haus, Beet)');
  }
});

/** Wasser nach technik.md 11.4 für eine Testwelt mit Überlagerung: Quellen 8, auf festem Grund L − 1 zur Seite, Fall 8. */
function flow(w, dug, box) {
  const air = new Set(dug.map(K));
  const block = (x, y, z) => (air.has(K([x, y, z])) ? 'block.air' : w.getBlock(x, y, z));
  const solid = (x, y, z) => !air.has(K([x, y, z])) && solidAt(w, x, y, z);
  const level = new Map();
  const queue = [];
  for (let y = box[1]; y <= box[4]; y++) for (let z = box[2]; z <= box[5]; z++) for (let x = box[0]; x <= box[3]; x++) {
    if (block(x, y, z) === 'block.water') { level.set(K([x, y, z]), 8); queue.push([x, y, z]); }
  }
  while (queue.length) {
    const [x, y, z] = queue.shift();
    const L = level.get(K([x, y, z]));
    const below = [x, y - 1, z];
    if (block(...below) === 'block.air') {
      if ((level.get(K(below)) ?? 0) < 8) { level.set(K(below), 8); queue.push(below); }
      continue;
    }
    if (!solid(...below) && block(...below) !== 'block.water') continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [x + dx, y, z + dz];
      if (block(...n) !== 'block.air' || L - 1 < 1) continue;
      if ((level.get(K(n)) ?? 0) < L - 1) { level.set(K(n), L - 1); queue.push(n); }
    }
  }
  return level;
}

test('Grabenstelle: ebenes Gras zwischen Bach und Beet, ein Graben von sechs Zellen bringt Wasser bis ans Beet', () => {
  const w = world2();
  const box = [-20, 15, -5, 10, 22, 25];
  const still = flow(w, [], box);
  assert.equal(still.size, waterCells.length, 'ohne Graben bleibt das Wasser im Bach');
  const ditch = [];
  for (let z = 6; z <= 11; z++) ditch.push([-10, 19, z]);
  for (const [x, y, z] of ditch) {
    assert.equal(w.getBlock(x, y, z), 'block.grass', `Grabenstrecke ${x},${y},${z} ist Gras`);
    assert.equal(w.getBlock(x, y + 1, z), 'block.air');
    for (const dx of [-1, 1]) if (z < 11) assert.equal(w.getBlock(x + dx, y, z), 'block.grass', 'eben daneben');
  }
  assert.equal(w.getBlock(-10, 19, 12), 'block.water', 'der Bach liegt direkt an der Grabenstelle');
  assert.equal(w.getBlock(-10, 19, 5), 'block.plank', 'am anderen Ende der Beetrahmen');
  assert.deepEqual([w.getBlock(-11, 19, 11), w.getBlock(-9, 19, 11)], ['block.cobble', 'block.cobble'], 'Bruchsteine fassen die Stelle ein');
  const dug = flow(w, ditch, box);
  const lv = (p) => dug.get(K(p)) ?? 0;
  assert.deepEqual(ditch.map(lv), [2, 3, 4, 5, 6, 7], 'Auslauf über sechs Zellen');
  assert.equal(dug.size, waterCells.length + ditch.length, 'Wasser nur im Graben');
  // near(pos, 3) wie in 11.4: die Felder der beiden südlichen Beetreihen erhalten Wasser
  const near = (p) => [...dug.keys()].some((k) => { const q = k.split(',').map(Number); return Math.abs(q[0] - p[0]) <= 3 && Math.abs(q[2] - p[2]) <= 3 && Math.abs(q[1] - p[1]) <= 1; });
  for (let x = -12; x <= -8; x++) for (const z of [3, 4]) assert.ok(near([x, 19, z]), `Feld ${x},${z} nahe am Wasser`);
  assert.ok(!near([-12, 19, -1]), 'die nördlichen Reihen brauchen einen längeren Graben');
});

test('HOF_PATCHES: genau der Bach samt Bett und Ufer, from wie in Fassung 1, to wie in Fassung 2', () => {
  assert.equal(HOF.HOF_PATCHES.length, 1);
  const [patch] = HOF.HOF_PATCHES;
  assert.equal(patch.id, 'hof-2');
  const list = patch.cells;
  const keys = list.map((c) => K(c.pos));
  assert.equal(new Set(keys).size, keys.length, 'jede Stelle einmal');
  const sorted = [...list].sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  assert.deepEqual(list.map((c) => K(c.pos)), sorted.map((c) => K(c.pos)), 'nach y, z, x');
  for (const c of list) {
    assert.deepEqual(Object.keys(c), ['pos', 'from', 'to']);
    assert.equal(H2.get(K(c.pos)), c.to, `to bei ${c.pos}`);
    assert.notEqual(c.from, c.to);
    assert.ok(!H1.has(K(c.pos)), 'keine Zelle von Fassung 1 wird überschrieben');
    assert.ok(nearWater(c.pos, 1) || (c.pos[1] >= 19 && nearWater(c.pos, 2)), `${c.pos} gehört zum Bach`);
    assert.ok(c.pos[1] >= 19 && c.pos[1] <= 22);
  }
  for (const seed of SEEDS) { const w = world1(seed); for (const c of list) assert.equal(w.getBlock(...c.pos), c.from, `from bei ${c.pos} (Startwert ${seed})`); }
  // jede Wasserzelle steht in der Liste, und jede Abweichung von Fassung 1 am Bach auch (außer Steg und Teichlaterne)
  for (const p of waterCells) assert.ok(keys.includes(K(p)), `Wasser ${p} fehlt`);
  const extra = new Set(['-5,20,12', '-5,20,13', '-5,20,14', '-5,20,15', '4,20,16', '4,21,16']);
  const w1 = world1();
  for (const [k, b] of H2) {
    const p = k.split(',').map(Number);
    if (p[1] < 19 || p[1] > 22 || !nearWater(p, 1) || extra.has(k)) continue;
    if (w1.getBlock(...p) !== b) assert.ok(keys.includes(k), `${k} (${b}) gehört zum Bach, fehlt aber in HOF_PATCHES`);
  }
  for (const k of extra) assert.ok(H2.has(k) && !keys.includes(k), `${k} ist Steg oder Laterne, kein Teil des Bachs`);
  const kinds = new Set(list.map((c) => c.to));
  for (const b of ['block.water', 'block.dirt', 'block.gravel', 'block.sand', 'block.cobble']) assert.ok(kinds.has(b), `Bett und Ufer mit ${b}`);
  // eine ältere Welt mit den Änderungen hat denselben Bach wie eine neue
  const w = world1();
  const edits = list.filter((c) => w.getBlock(...c.pos) === c.from);
  assert.equal(edits.length, list.length);
  const patched = createWorld({ meta: metaOf(20261202), places: [{ origin: [...O], place: v1 }, worldPlaces()[1]], blocks });
  patched.applyChanges(edits.map((c) => ({ pos: c.pos, blockId: c.to })));
  const fresh = world2();
  for (const c of list) assert.equal(patched.getBlock(...c.pos), fresh.getBlock(...c.pos), `nach dem Heben wie neu: ${c.pos}`);
});

// ---------------------------------------------------------------------------
// Stall, Steinbruch, Licht
// ---------------------------------------------------------------------------
test('Stall: Trog in der Mitte der Weide, im Umkreis von 4 Blöcken frei, Zaun ringsum mit Tor, Stall mit Dach', () => {
  const w = world2();
  const trough = [A2.trough.pos[0], 20, A2.trough.pos[2] - 1];
  assert.equal(w.getBlock(...trough), 'block.trough');
  for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
    if (!dx && !dz) continue;
    const x = trough[0] + dx, z = trough[2] + dz;
    assert.ok(solidAt(w, x, 19, z), `Boden bei ${x},${z}`);
    for (let y = 20; y <= 22; y++) assert.ok(!solidAt(w, x, y, z), `frei bei ${x},${y},${z}`);
  }
  // Zaun ringsum (x 8 und 18, z -6), Tor bei 13
  const ring = [];
  for (let z = -12; z <= -6; z++) ring.push([8, z], [18, z]);
  for (let x = 9; x <= 17; x++) ring.push([x, -6]);
  const gaps = ring.filter(([x, z]) => w.getBlock(x, 20, z) !== 'block.fence');
  assert.deepEqual(gaps, [[13, -6]], 'eine Lücke als Tor');
  for (let x = 9; x <= 17; x++) assert.equal(w.skyTop(x, -14), 23, `Dach über dem Stall bei x ${x}`);
});

test('Steinbruch: Kupfererz liegt frei, Felsnase auf dem Plateau', () => {
  const w = world2();
  const ore = [...H2].filter(([, b]) => b === 'block.ore_copper').map(([k]) => k.split(',').map(Number));
  assert.ok(ore.length >= 10, `${ore.length} Erzzellen`);
  for (const [x, y, z] of ore) {
    const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]].some(([dx, dy, dz]) => w.getBlock(x + dx, y + dy, z + dz) === 'block.air');
    assert.ok(open, `Erz ${x},${y},${z} liegt frei`);
  }
});

test('Lichtprobe: Hofweg und Messpunkte bleiben nachts unbeleuchtet, Laternen nur an Stall und Teich', () => {
  const w = world2();
  const lanterns = [...H2].filter(([, b]) => b === 'block.lantern').map(([k]) => k);
  assert.deepEqual(lanterns.sort(), ['18,22,-13', '4,21,16'].sort());
  const path = [...H1].filter(([k, b]) => b === 'block.stone' && k.split(',')[1] === '19').map(([k]) => k.split(',').map(Number));
  assert.ok(path.length > 20);
  for (const [x, , z] of path) assert.equal(w.lightAt(x, 20, z).local, 0, `Weg ${x},${z}`);
  for (const [x, z] of probeCells()) assert.equal(w.lightAt(x, 20, z).local, 0, `Messpunkt ${x},${z}`);
});

// ---------------------------------------------------------------------------
// Baumeister: Auswahl versetzen
// ---------------------------------------------------------------------------
/** Unabhängig gerechnet: was nach dem Versetzen im Bauplan stehen muss. */
function expectMove(place, box, d) {
  const m = new Map(place.cells.map(([x, y, z, p]) => [K([x, y, z]), place.palette[p]]));
  const src = new Map();
  for (const [k, b] of m) if (inBox(box, k.split(',').map(Number))) src.set(k, b);
  for (const k of src.keys()) m.delete(k);
  for (let y = box.min[1]; y <= box.max[1]; y++) for (let z = box.min[2]; z <= box.max[2]; z++) for (let x = box.min[0]; x <= box.max[0]; x++) {
    const to = K([x + d[0], y + d[1], z + d[2]]);
    m.delete(to);
    const b = src.get(K([x, y, z]));
    if (b) m.set(to, b);
  }
  const anchors = place.anchors.map((a) => (inBox(box, a.pos) ? { ...a, pos: [a.pos[0] + d[0], a.pos[1] + d[1], a.pos[2] + d[2]] } : a));
  const palette = [...place.palette];
  return validatePlace({ ...place, cells: [...m].map(([k, b]) => [...k.split(',').map(Number), palette.indexOf(b)]), anchors }, blocks);
}

test('Auswahl: boxOf ordnet die Ecken, boxCells und inBox zählen richtig', () => {
  const b = boxOf([5, 2, 9], [1, 4, 3]);
  assert.deepEqual(b, { min: [1, 2, 3], max: [5, 4, 9] });
  assert.deepEqual(boxOf([2, 2, 2]), { min: [2, 2, 2], max: [2, 2, 2] });
  assert.equal(boxCells(b), 5 * 3 * 7);
  assert.equal(inBox(b, [1, 2, 3]), true);
  assert.equal(inBox(b, [5, 4, 9]), true);
  assert.equal(inBox(b, [0, 2, 3]), false);
});

test('Versetzen: Hofhaus samt Ankern in einem Schritt, zurücknehmen und wiederholen genau', () => {
  const shipped = validatePlace(hof, blocks);
  const draft = createDraft(hof, blocks);
  const house = boxOf([9, 0, 3], [19, 9, 11]);                   // Haus mit Dachüberstand und Wegbeginn
  const want = expectMove(shipped, house, [0, 0, -2]);
  const change = moveChange(draft, house, [0, 0, -2]);
  assert.deepEqual(change.anchors.map((a) => a.id), ['bed.1', 'bed.2', 'door', 'path.start']);
  const r = draft.apply(change);
  assert.equal(r.changed, true);
  assert.equal(J(draft.toPlace()), J(want), 'Bauplan nach dem Versetzen');
  assert.deepEqual(draft.anchor('door').pos, [14, 1, 8]);
  assert.deepEqual(draft.anchor('spawn.1').pos, [13, 1, 13], 'Anker außerhalb bleiben');
  assert.equal(draft.blockAt([14, 0, 11]), null, 'an der alten Stelle erscheint das Gelände');
  const undo = draft.undo();
  assert.equal(undo.changed, true);
  assert.equal(J(draft.toPlace()), J(shipped), 'ein Schritt nimmt alles zurück');
  assert.equal(draft.canUndo, false);
  draft.redo();
  assert.equal(J(draft.toPlace()), J(want), 'Wiederholen');
  assert.deepEqual(draft.anchors().map((a) => a.id), shipped.anchors.map((a) => a.id), 'anchors() nach ID');
  const copy = draft.anchors();
  copy[0].pos[0] = 99;
  assert.notEqual(draft.anchors()[0].pos[0], 99, 'anchors() liefert Kopien');
});

test('Versetzen: überlappende Verschiebung, Luftzellen und Lücken wandern mit, Ziel außerhalb wird abgelehnt', () => {
  const draft = createDraft(hof, blocks);
  const shipped = validatePlace(hof, blocks);
  for (const [box, d] of [[boxOf([3, 0, 14], [9, 1, 21]), [1, 0, 0]], [boxOf([10, 1, 5], [17, 3, 9]), [0, 1, 0]], [boxOf([0, 0, 0], [6, 4, 4]), [3, 0, 2]]]) {
    const before = draft.toPlace();
    const want = expectMove(before, box, d);
    draft.apply(moveChange(draft, box, d));
    assert.equal(J(draft.toPlace()), J(want), `${J(box)} um ${d}`);
    draft.undo();
    assert.equal(J(draft.toPlace()), J(shipped));
  }
  assert.deepEqual(moveChange(draft, boxOf([1, 1, 1]), [0, 0, 0]), { cells: [], anchors: [] }, 'ohne Versatz nichts');
  assert.equal(draft.apply({ cells: [], anchors: [] }).changed, false);
  const fails = (fn, field, reason) => {
    let err = null;
    try { fn(); } catch (e) { err = e; }
    assert.ok(err instanceof PlaceError, `PlaceError erwartet (${field})`);
    assert.deepEqual([err.field, err.reason], [field, reason]);
  };
  fails(() => moveChange(draft, boxOf([40, 0, 0], [47, 2, 3]), [1, 0, 0]), 'offset', 'out_of_size');
  fails(() => moveChange(draft, boxOf([0, 0, 0], [2, 2, 2]), [0, -1, 0]), 'offset', 'out_of_size');
  fails(() => moveChange(draft, boxOf([0, 0, 0], [48, 2, 2]), [0, 0, 0]), 'box', 'out_of_size');
  fails(() => moveChange(draft, boxOf([0, 0, 0]), [0.5, 0, 0]), 'offset', 'bad_change');
  assert.equal(J(draft.toPlace()), J(shipped), 'abgelehnte Änderungen lassen den Entwurf stehen');
});

test('Reinheit und Kopf: weidenhang.js und draft.js ohne DOM, nur relative Importe, Kopfzeile nennt Datei und Exporte', () => {
  const root = path.join(APPS, 'glimmer');
  for (const [rel, exports] of [['content/places/weidenhang.js', ['HOF_PATCHES', 'WEIDENHANG_ORIGIN']], ['builder/draft.js', ['moveChange', 'boxOf']],
    ['builder/editor.js', ['mountEditor', 'editorPalette', 'PAGE_SIZE']]]) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.match(src.split('\n')[0], new RegExp(`^// ${path.basename(rel).replace('.', '\\.')} — Glimmertal`));
    for (const e of exports) assert.match(src.split('\n').slice(0, 40).join('\n'), new RegExp(e), `${rel} nennt ${e} im Kopf`);
    if (rel === 'builder/editor.js') continue;
    for (const [, spec] of src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)) assert.ok(spec.startsWith('.'), spec);
    assert.doesNotMatch(src, /\b(document|window|indexedDB|localStorage|Math\.random|Date\.now)\b/, rel);
  }
  // Stollen: unverändert, keine Zelle des Hofs an seinen Stellen
  const so = worldPlaces()[1].origin;
  for (const [x, y, z] of stollen.cells) assert.ok(!H2.has(K([x + so[0], y + so[1], z + so[2]])), 'keine Hofzelle im Stollen');
});
