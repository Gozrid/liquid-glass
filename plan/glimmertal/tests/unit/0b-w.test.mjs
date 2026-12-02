// 0B-W · Welt — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/0b-w.test.mjs
// Blockpalette, Teilstückgrenzen, deterministischer Generator, Ortsauflagen, Änderungen, Mesh-Eingabe mit Licht,
// Raycast und Körperkollision gegen technik.md 8.1–8.3 und die Prüfdaten aus fixtures/place-edge-v1.json.
// Ein Messlauf nennt die Zeit für alle Teilstücke der Phase-0-Grenzen (t.diagnostic).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';
import { testBlocks, edgePlace, loadJson } from '../fixtures/index.mjs';

const { BLOCKS, createBlocks } = await import(mod('glimmer/content/blocks.js'));
const coords = await import(mod('glimmer/world/coords.js'));
const { CHUNK, chunkOf, localIndex, meshIndex, chunksIn } = coords;
const { generateChunk, terrainHeight, PLATEAU } = await import(mod('glimmer/world/terrain.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { BODY, raycast, moveBody, solidAt } = await import(mod('glimmer/world/collision.js'));

const FILES = ['content/blocks.js', 'world/coords.js', 'world/terrain.js', 'world/chunks.js', 'world/collision.js'];
const PHASE0 = { min: [-96, 0, -96], max: [96, 64, 96] };
const blocks = createBlocks();
const edge = edgePlace();
const AIR = 0, GRASS = blocks.index['block.grass'], STONE = blocks.index['block.stone'], PLANK = blocks.index['block.plank'];
const voidWorld = (extra = {}) => createWorld({ meta: edge.worlds.void, places: [{ origin: edge.origin, place: edge.place }], blocks, ...extra });
const hofMeta = edge.worlds.hof;
// Festgeschriebener Stand von Generatorfassung 1 (beim ersten Lauf am 02.12.2026 ermittelt).
const GOLDEN = { heights: 4215318436, chunk: 437987935 };
const sorted = (list) => [...list].map((p) => p.join(',')).sort();

/** FNV-1a über ein Feld ganzer Zahlen (für Vergleiche und den festgeschriebenen Generatorstand). */
function fnv(values, h = 0x811c9dc5) {
  for (let i = 0; i < values.length; i++) { h ^= values[i] & 0xffff; h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/** Sichtbare Flächen eines Teilstücks aus seiner Mesh-Eingabe (Gegenprobe zu expect.void.faces, wie 0B-R zählt). */
function faces(input) {
  let n = 0;
  for (let y = 0; y < CHUNK; y++) for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
    const b = input.blocks[meshIndex(x, y, z)];
    if (!b || blocks.list[b].transparent) continue;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      if (blocks.list[input.blocks[meshIndex(x + dx, y + dy, z + dz)]].transparent) n++;
    }
  }
  return n;
}

test('Reine Module: in Node geladen, nur relative Importe innerhalb von glimmer/, Generator ohne Fließkommafunktionen', () => {
  const root = path.join(APPS, 'glimmer');
  for (const file of FILES) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [, spec] of src.matchAll(/\bimport\b[^'"]*['"]([^'"]+)['"]/g)) {
      assert.match(spec, /^\.\.?\//, `${file}: nur relative Importe (${spec})`);
      assert.ok(path.resolve(path.dirname(path.join(root, file)), spec).startsWith(root + path.sep), `${file}: Import ${spec} verlässt glimmer/`);
    }
    assert.doesNotMatch(src, /\b(document|window|indexedDB|WebGL|fetch)\b/, `${file}: kein DOM, kein Netz`);
  }
  const terrain = fs.readFileSync(path.join(root, 'world/terrain.js'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(terrain, /Math\.(random|sin|cos|tan|atan2?|pow|exp|log\w*|sqrt|hypot|cbrt)\b/, 'terrain.js: nur ganzzahlige Mischung und Grundrechenarten');
});

test('Blockpalette: erste vier Einträge gleich blocks-v1.json, index, Prüfung der Definitionen', () => {
  const fixture = loadJson('blocks-v1.json').blocks;
  assert.deepEqual(BLOCKS.slice(0, 4).map((b) => ({ ...b, color: b.color && [...b.color] })), fixture);
  assert.deepEqual(blocks.list.slice(0, 4), fixture);
  assert.deepEqual(blocks.index, Object.fromEntries(BLOCKS.map((b, i) => [b.id, i])));
  assert.deepEqual(createBlocks(fixture), testBlocks(), 'createBlocks(defs) hat die Form der Testpalette');
  assert.deepEqual(structuredClone(blocks), blocks, 'an den Worker übertragbar');
  assert.notEqual(createBlocks().list[1], createBlocks().list[1], 'jede Palette ist eine eigene Kopie');
  assert.throws(() => createBlocks(fixture.slice(1)), /block\.air/);
  assert.throws(() => createBlocks([...fixture, fixture[1]]), /doppelte/);
  assert.throws(() => createBlocks([fixture[0], { id: 'block.x', solid: true }]), /block\.x\.transparent/);
});

test('Koordinaten: Teilstückgrenzen bei −1/0 und 15/16, lokaler Index, chunksIn', () => {
  assert.deepEqual(chunkOf(-1, -1, -1), [-1, -1, -1]);
  assert.deepEqual(chunkOf(0, 0, 0), [0, 0, 0]);
  assert.deepEqual(chunkOf(15, 15, 15), [0, 0, 0]);
  assert.deepEqual(chunkOf(16, 16, 16), [1, 1, 1]);
  assert.deepEqual(chunkOf(-16, -17, -96), [-1, -2, -6]);
  assert.equal(CHUNK, 16);
  assert.equal(localIndex(0, 0, 0), 0);
  assert.equal(localIndex(15, 0, 0), 15);
  assert.equal(localIndex(0, 0, 1), 16);
  assert.equal(localIndex(0, 1, 0), 256);
  assert.equal(localIndex(15, 15, 15), 4095);
  assert.equal(localIndex(-1, -1, -1), 4095, 'Weltkoordinate −1 ist lokal 15');
  assert.equal(localIndex(16, 17, -16), localIndex(0, 1, 0));
  assert.equal(meshIndex(-1, -1, -1), 0);
  assert.equal(meshIndex(16, 16, 16), 18 ** 3 - 1);
  assert.equal(meshIndex(0, 0, 0), 1 + 18 + 18 * 18);
  const all = chunksIn(PHASE0);
  assert.equal(all.length, 12 * 4 * 12);
  assert.deepEqual(all[0], [-6, 0, -6]);
  assert.deepEqual(all.at(-1), [5, 3, 5]);
  assert.deepEqual(chunksIn({ min: [-1, 0, 15], max: [17, 1, 16] }), [[-1, 0, 0], [0, 0, 0], [1, 0, 0]]);
});

test('Generator 0: nur Luft; Generator 1: Höhen 12…40, Gras oben, Stein darunter, unbekannte Fassung wirft', () => {
  const g0 = { seed: 1, generator: 0, bounds: PHASE0 };
  assert.ok(generateChunk(g0, [0, 1, 0], blocks).every((v) => v === 0));
  assert.equal(terrainHeight(g0, 5, 5), null);
  assert.throws(() => generateChunk({ ...g0, generator: 7 }, [0, 0, 0], blocks), /Generatorfassung 7/);
  let lo = Infinity, hi = -Infinity;
  for (let z = -96; z < 96; z++) for (let x = -96; x < 96; x++) {
    const h = terrainHeight(hofMeta, x, z);
    lo = Math.min(lo, h); hi = Math.max(hi, h);
  }
  assert.ok(lo >= 12 && hi <= 40, `Höhen ${lo}…${hi}`);
  assert.ok(hi - lo >= 8, `Tal hat Relief (${lo}…${hi})`);
  // Säulenaufbau in einem Teilstück am Talhang, über zwei Teilstücke in der Höhe.
  for (const [x, z] of [[-90, -90], [70, 3], [-50, 40]]) {
    const h = terrainHeight(hofMeta, x, z);
    const [cx, , cz] = chunkOf(x, 0, z);
    for (let y = 0; y < 64; y++) {
      const v = generateChunk(hofMeta, [cx, y >> 4, cz], blocks)[localIndex(x, y, z)];
      assert.equal(v, y < h ? STONE : y === h ? GRASS : AIR, `(${x},${y},${z})`);
    }
  }
  // Außerhalb der Grenzen bleibt auch der Generator leer.
  assert.ok(generateChunk(hofMeta, [6, 0, 0], blocks).every((v) => v === 0));
  assert.ok(generateChunk({ ...hofMeta, bounds: { min: [0, 0, 0], max: [8, 64, 8] } }, [0, 1, 0], blocks).every((v, i) => (i & 15) < 8 && ((i >> 4) & 15) < 8 || v === 0));
});

test('Generator 1: deterministisch, unabhängig von der Reihenfolge, Startwert wirkt, festgeschriebener Stand', () => {
  const list = chunksIn(PHASE0);
  const forward = new Map(list.map((p) => [p.join(','), fnv(generateChunk(hofMeta, p, blocks))]));
  for (const p of [...list].reverse()) assert.equal(fnv(generateChunk(hofMeta, p, blocks)), forward.get(p.join(',')), `Teilstück ${p}`);
  // Ränder: die Spalten beiderseits einer Teilstückgrenze passen zur Höhenfunktion.
  for (const x of [-17, -16, -1, 0, 15, 16, 31, 32]) for (const z of [-60, 50]) {
    const h = terrainHeight(hofMeta, x, z);
    const c = generateChunk(hofMeta, [Math.floor(x / 16), h >> 4, Math.floor(z / 16)], blocks);
    assert.equal(c[localIndex(x, h, z)], GRASS, `Grasdecke (${x},${z})`);
  }
  const heights = [];
  for (let z = -96; z < 96; z++) for (let x = -96; x < 96; x++) heights.push(terrainHeight(hofMeta, x, z));
  const other = [];
  for (let z = -96; z < 96; z++) for (let x = -96; x < 96; x++) other.push(terrainHeight({ ...hofMeta, seed: 7 }, x, z));
  assert.notEqual(fnv(other), fnv(heights), 'anderer Startwert, andere Hügel');
  // Generatorfassung 1 ist ausgeliefert: diese Prüfsumme darf sich nie ändern (alte Welten müssen gleich bleiben).
  assert.equal(fnv(heights), GOLDEN.heights, 'Höhenkarte Startwert 20261202');
  assert.equal(fnv(generateChunk({ ...hofMeta, seed: 0xfedcba98 }, [-3, 1, 2], blocks)), GOLDEN.chunk, 'Teilstück [-3,1,2] Startwert 0xfedcba98');
});

test('Hofplateau: im Umkreis 28 oberste feste Zelle y = 19 (Gras), Figur steht auf 20, Angleichung bis 44', () => {
  const world = createWorld({ meta: hofMeta, blocks });
  let n = 0;
  for (let z = -28; z <= 28; z++) for (let x = -28; x <= 28; x++) {
    if (x * x + z * z > PLATEAU.radius ** 2) continue;
    n++;
    assert.equal(world.getBlock(x, 19, z), 'block.grass', `(${x},19,${z})`);
    assert.equal(world.getBlock(x, 18, z), 'block.stone');
    assert.equal(world.getBlock(x, 20, z), 'block.air');
    assert.equal(world.skyTop(x, z), 19);
  }
  assert.equal(n, 2453, `${n} Spalten geprüft`);
  // Weidenhang [-16,19,-16] bis [16,·,16] liegt ganz auf dem Plateau.
  for (const [x, z] of [[-16, -16], [15, 15], [-16, 15], [15, -16]]) assert.equal(terrainHeight(hofMeta, x, z), 19);
  // Angleichung: zwischen 28 und 44 liegt die Höhe zwischen Plateau und freiem Gelände, Schritte bleiben klein.
  for (let a = 0; a < 360; a += 15) {
    let prev = 19;
    for (let r = 28; r <= 60; r++) {
      const x = Math.round(r * Math.cos((a * Math.PI) / 180)), z = Math.round(r * Math.sin((a * Math.PI) / 180));
      const h = terrainHeight(hofMeta, x, z);
      assert.ok(Math.abs(h - prev) <= 3, `Stufe bei Winkel ${a}, r ${r}: ${prev} → ${h}`);
      prev = h;
    }
  }
  // Eine Figur auf dem Plateau fällt auf y = 20 und steht.
  let body = { pos: [3.5, 24, -2.5], onGround: false };
  for (let i = 0; i < 40 && !body.onGround; i++) body = moveBody(world, body, [0, -10, 0], 0.05);
  assert.deepEqual(body.pos, [3.5, 20, -2.5]);
  assert.equal(body.onGround, true);
});

test('Prüfwelt void: Blöcke, Anker in Weltkoordinaten, Teilstücke, Raycast und Stand auf der Planke (expect.void)', () => {
  const ex = edge.expect.void;
  const world = voidWorld();
  for (const { pos, blockId } of ex.blocks) assert.equal(world.getBlock(...pos), blockId, `Block ${pos}`);
  const anchors = world.anchors();
  assert.deepEqual(anchors, [{ placeId: 'test.edge', id: 'door', kind: 'door', pos: ex.anchor.world }]);
  assert.deepEqual(chunkOf(...anchors[0].pos), ex.anchor.chunk);
  assert.deepEqual(chunkOf(15, 0, 0), ex.chunks.floor15);
  assert.deepEqual(chunkOf(16, 0, 0), ex.chunks.floor16);
  anchors[0].pos[0] = 99;
  assert.deepEqual(world.anchors()[0].pos, ex.anchor.world, 'anchors() liefert Kopien');

  const rc = ex.raycast;
  const hit = raycast(world, rc.origin, rc.direction, rc.maxDistance);
  assert.deepEqual(hit.hit, rc.hit);
  assert.deepEqual(hit.adjacent, rc.adjacent);
  assert.deepEqual(hit.normal, [0, 1, 0]);
  assert.equal(hit.distance, 2.5);
  assert.equal(hit.blockId, 'block.plank');
  assert.equal(raycast(world, rc.origin, rc.direction, 2.4), null, 'zu kurz');
  assert.deepEqual(raycast(world, rc.origin, [0, -7, 0], 5).hit, rc.hit, 'Richtung wird normiert');

  // Figur fällt aus 2 Blöcken Höhe auf die mittlere Planke und steht dort.
  let body = { pos: [16.5, 3, 0.5], onGround: false };
  for (let i = 0; i < 20 && !body.onGround; i++) body = moveBody(world, body, [0, -9, 0], 0.05);
  assert.deepEqual(body.pos, ex.stand.pos);
  assert.equal(body.onGround, true);
  assert.deepEqual(body.vel, [0, 0, 0]);
  const still = moveBody(world, { pos: ex.stand.pos, onGround: true }, [0, 0, 0], 0.05);
  assert.deepEqual(still, { pos: ex.stand.pos, vel: [0, 0, 0], onGround: true });
  // Neben der Planke fällt sie bis auf den festen Raum unter der Weltgrenze (y = 0).
  body = moveBody(world, { pos: [20.5, 1, 0.5], onGround: false }, [0, -30, 0], 0.1);
  assert.deepEqual(body.pos, [20.5, 0, 0.5]);
  assert.equal(body.onGround, true);
});

test('Raycast: Grenzschritte über −1/0 und 15/16, schräge Strahlen, Start in einem Block, außerhalb der Welt Luft', () => {
  const world = voidWorld();
  world.applyChanges([{ pos: [-1, 4, 2], blockId: 'block.stone' }, { pos: [0, 4, 2], blockId: 'block.stone' }]);
  // Von Westen nach Osten über die Planken: erster Treffer x = 15 (Teilstück 0).
  let r = raycast(world, [12.5, 0.5, 0.5], [1, 0, 0], 10);
  assert.deepEqual([r.hit, r.adjacent, r.normal, r.distance], [[15, 0, 0], [14, 0, 0], [-1, 0, 0], 2.5]);
  // Von Osten nach Westen: erster Treffer x = 17 (Teilstück 1).
  r = raycast(world, [20.5, 0.5, 0.5], [-1, 0, 0], 10);
  assert.deepEqual([r.hit, r.adjacent, r.normal], [[17, 0, 0], [18, 0, 0], [1, 0, 0]]);
  // Über die Grenze 0/−1: von Westen trifft −1, von Osten 0.
  assert.deepEqual(raycast(world, [-4.5, 4.5, 2.5], [1, 0, 0], 10).hit, [-1, 4, 2]);
  assert.deepEqual(raycast(world, [3.5, 4.5, 2.5], [-1, 0, 0], 10).hit, [0, 4, 2]);
  // Schräg nach unten auf die Planke [16,0,0]: die Nachbarzelle teilt eine Fläche mit dem Treffer.
  r = raycast(world, [16.2, 1.7, -0.6], [0.1, -1, 0.6], 5);
  assert.deepEqual(r.hit, [16, 0, 0]);
  assert.equal(r.normal.reduce((s, v) => s + Math.abs(v), 0), 1);
  assert.deepEqual(r.adjacent, r.hit.map((v, i) => v + r.normal[i]));
  assert.equal(world.getBlock(...r.adjacent), 'block.air');
  // Start in der Planke: Treffer mit Abstand 0, keine Nachbarzelle.
  r = raycast(world, [16.5, 0.5, 0.5], [0, 1, 0], 5);
  assert.deepEqual([r.hit, r.adjacent, r.distance], [[16, 0, 0], null, 0]);
  // Außerhalb der Grenzen (unter y = 0) gibt es keinen Treffer; Nullrichtung liefert null.
  assert.equal(raycast(world, [30.5, 0.5, 0.5], [0, -1, 0], 20), null);
  assert.equal(raycast(world, [16.5, 3.5, 0.5], [0, 0, 0], 5), null);
});

test('Ort im Gelände (Generator 1): ausdrückliche Luftzelle räumt frei, fehlende Zelle lässt Gras, Licht folgt', () => {
  // Ursprung [15,18,0]: Planken ersetzen den Stein auf y = 18, die Luftzelle [15,19,0] räumt das Gras weg.
  const world = createWorld({ meta: hofMeta, places: [{ origin: [15, 18, 0], place: edge.place }], blocks });
  assert.equal(world.getBlock(15, 18, 0), 'block.plank');
  assert.equal(world.getBlock(16, 18, 0), 'block.plank');
  assert.equal(world.getBlock(17, 18, 0), 'block.plank');
  assert.equal(world.getBlock(15, 19, 0), 'block.air', 'ausdrückliche Luftzelle');
  assert.equal(world.getBlock(16, 19, 0), 'block.grass', 'fehlende Zelle: Untergrund bleibt');
  assert.equal(world.getBlock(17, 19, 0), 'block.grass');
  assert.equal(world.getBlock(14, 19, 0), 'block.grass');
  assert.deepEqual(world.anchors()[0].pos, [16, 19, 0]);
  assert.equal(world.skyTop(15, 0), 18);
  assert.equal(world.skyTop(16, 0), 19);
  const m0 = world.meshInput([0, 1, 0], 1), m1 = world.meshInput([1, 1, 0], 2);
  assert.equal(m0.blocks[meshIndex(15, 3, 0)], AIR);
  assert.equal(m0.light[meshIndex(15, 3, 0)], 15 << 4, 'freigeräumte Zelle sieht den Himmel');
  assert.equal(m0.blocks[meshIndex(15, 2, 0)], PLANK);
  assert.equal(m0.blocks[meshIndex(16, 3, 0)], GRASS, 'Nachbarrand aus Teilstück 1');
  assert.equal(m1.blocks[meshIndex(-1, 3, 0)], AIR, 'Nachbarrand aus Teilstück 0');
  assert.equal(m1.blocks[meshIndex(-1, 2, 0)], PLANK);
});

test('Abfragereihenfolge: Änderung vor Ort vor Generator, spätere Orte überdecken frühere', () => {
  const cover = { format: 1, id: 'test.cover', size: [1, 1, 1], palette: ['block.air', 'block.stone'], cells: [[0, 0, 0, 1]], anchors: [{ id: 'spawn.1', kind: 'spawn', pos: [0, 1, 0] }] };
  const world = createWorld({ meta: edge.worlds.void, blocks, places: [{ origin: edge.origin, place: edge.place }, { origin: [16, 0, 0], place: cover }] });
  assert.equal(world.getBlock(16, 0, 0), 'block.stone', 'späterer Ort gewinnt');
  assert.equal(world.getBlock(15, 0, 0), 'block.plank');
  assert.deepEqual(world.anchors().map((a) => `${a.placeId}/${a.id}@${a.pos}`), ['test.edge/door@16,1,0', 'test.cover/spawn.1@16,1,0']);
  world.applyChanges([{ pos: [16, 0, 0], blockId: 'block.air' }]);
  assert.equal(world.getBlock(16, 0, 0), 'block.air', 'Spieleränderung gewinnt, Luft räumt frei');
  const swapped = createWorld({ meta: edge.worlds.void, blocks, places: [{ origin: [16, 0, 0], place: cover }, { origin: edge.origin, place: edge.place }] });
  assert.equal(swapped.getBlock(16, 0, 0), 'block.plank', 'umgekehrte Platzierungsreihenfolge');
  // Spieleränderungen aus dem Zwischenstand wirken beim Anlegen.
  const restored = voidWorld({ edits: [{ pos: [16, 0, 0], blockId: 'block.stone' }] });
  assert.equal(restored.getBlock(16, 0, 0), 'block.stone');
  assert.throws(() => createWorld({ meta: edge.worlds.void, blocks, places: [{ origin: [0, 0, 0], place: { ...cover, palette: ['block.air', 'block.lehm'] } }] }), /block\.lehm/);
});

test('Änderungen: betroffene Teilstücke samt Rand- und Lichtnachbarn, alles oder nichts', () => {
  const key = (list) => list.map((p) => p.join(',')).join(' ');
  let world = voidWorld();
  // Randblock x = 15: Teilstück 0 und östlicher Nachbar 1. Licht darunter bleibt in Teilstück 0.
  assert.equal(key(world.applyChanges([{ pos: [15, 5, 3], blockId: 'block.plank' }])), '0,0,0 1,0,0');
  // Innenblock: nur das eigene Teilstück.
  assert.equal(key(world.applyChanges([{ pos: [5, 5, 5], blockId: 'block.plank' }])), '0,0,0');
  // x = 16 ist lokal 0: westlicher Nachbar 0; y = 0 hat keinen Nachbarn unterhalb der Welt.
  assert.equal(key(world.applyChanges([{ pos: [16, 0, 8], blockId: 'block.plank' }])), '0,0,0 1,0,0');
  // x = −1 / 0: beide Seiten der Grenze am Ursprung.
  assert.deepEqual(sorted(world.applyChanges([{ pos: [-1, 7, 7], blockId: 'block.stone' }])), ['-1,0,0', '0,0,0']);
  assert.deepEqual(sorted(world.applyChanges([{ pos: [0, 7, 7], blockId: 'block.stone' }])), ['-1,0,0', '0,0,0']);
  // Ecke [15,15,15]: alle acht Teilstücke, deren Feld mit Rand die Zelle enthält.
  assert.equal(world.applyChanges([{ pos: [15, 15, 15], blockId: 'block.stone' }]).length, 8);
  // Block hoch über leerer Spalte: Licht ändert sich auch im Teilstück darunter.
  world = voidWorld();
  assert.equal(key(world.applyChanges([{ pos: [5, 20, 5], blockId: 'block.stone' }])), '0,0,0 0,1,0');
  // Seit 1W (technik.md 9.3) fällt Himmelslicht seitlich in die verdeckte Spalte: 14 statt 0.
  assert.equal(world.meshInput([0, 0, 0], 1).light[meshIndex(5, 15, 5)], 14 << 4);
  // Entfernen öffnet die Spalte wieder.
  assert.equal(key(world.applyChanges([{ pos: [5, 20, 5], blockId: 'block.air' }])), '0,0,0 0,1,0');
  assert.equal(world.meshInput([0, 0, 0], 2).light[meshIndex(5, 15, 5)], 15 << 4);
  // Ungültige Liste: nichts wirkt.
  const before = world.edits();
  assert.throws(() => world.applyChanges([{ pos: [1, 1, 1], blockId: 'block.stone' }, { pos: [48, 0, 0], blockId: 'block.stone' }]), RangeError);
  assert.throws(() => world.applyChanges([{ pos: [1, 1, 1], blockId: 'block.lehm' }]), /block\.lehm/);
  assert.throws(() => world.applyChanges([{ pos: [1.5, 1, 1], blockId: 'block.stone' }]), /pos/);
  assert.deepEqual(world.edits(), before);
  assert.equal(world.getBlock(1, 1, 1), 'block.air');
});

test('edits(): letzte Änderung je Position, sortiert nach y, dann z, dann x', () => {
  const world = voidWorld({ edits: [{ pos: [3, 2, 1], blockId: 'block.stone' }] });
  world.applyChanges([
    { pos: [5, 1, 0], blockId: 'block.plank' },
    { pos: [-2, 1, 0], blockId: 'block.plank' },
    { pos: [0, 0, 9], blockId: 'block.grass' },
    { pos: [0, 1, -3], blockId: 'block.plank' },
    { pos: [5, 1, 0], blockId: 'block.stone' },
  ]);
  world.applyChanges([{ pos: [3, 2, 1], blockId: 'block.air' }, { pos: [20, 0, 9], blockId: 'block.grass' }]);
  assert.deepEqual(world.edits(), [
    { pos: [0, 0, 9], blockId: 'block.grass' },
    { pos: [20, 0, 9], blockId: 'block.grass' },
    { pos: [0, 1, -3], blockId: 'block.plank' },
    { pos: [-2, 1, 0], blockId: 'block.plank' },
    { pos: [5, 1, 0], blockId: 'block.stone' },
    { pos: [3, 2, 1], blockId: 'block.air' },
  ]);
  // Eine neue Welt aus edits() ergibt dieselben Blöcke.
  const copy = voidWorld({ edits: world.edits() });
  for (const { pos } of world.edits()) assert.equal(copy.getBlock(...pos), world.getBlock(...pos));
  assert.deepEqual(copy.edits(), world.edits());
});

test('setPlaces: ersetzt Ortsauflagen, liefert betroffene Teilstücke, Anker wandern, Änderungen bleiben vorn', () => {
  const world = voidWorld({ edits: [{ pos: [17, 0, 0], blockId: 'block.stone' }] });
  // Der Testort berührt z = 0 (lokal 0): auch die Nachbarn bei z = −1 enthalten ihn im Rand.
  assert.deepEqual(sorted(world.setPlaces([])), ['0,0,-1', '0,0,0', '1,0,-1', '1,0,0']);
  assert.equal(world.getBlock(15, 0, 0), 'block.air');
  assert.equal(world.getBlock(16, 0, 0), 'block.air');
  assert.equal(world.getBlock(17, 0, 0), 'block.stone', 'Spieleränderung bleibt');
  assert.deepEqual(world.anchors(), []);
  // Hofweg nach z = 20 setzen (lokal 4, keine Randzelle): nur die beiden Teilstücke bei z = 1, Anker folgt.
  assert.deepEqual(sorted(world.setPlaces([{ origin: [15, 0, 20], place: edge.place }])), ['0,0,1', '1,0,1']);
  assert.equal(world.getBlock(16, 0, 20), 'block.plank');
  assert.deepEqual(world.anchors()[0].pos, [16, 1, 20]);
  // Zurück an den alten Platz: alter und neuer Bereich betroffen.
  assert.deepEqual(sorted(world.setPlaces([{ origin: edge.origin, place: edge.place }])), ['0,0,-1', '0,0,0', '0,0,1', '1,0,-1', '1,0,0', '1,0,1']);
  assert.equal(world.getBlock(16, 0, 20), 'block.air');
  assert.equal(world.getBlock(16, 0, 0), 'block.plank');
  assert.equal(world.getBlock(17, 0, 0), 'block.stone');
  // Ein fehlerhafter Ort lässt den Stand unverändert.
  assert.throws(() => world.setPlaces([{ origin: [0, 0, 0], place: { ...edge.place, palette: ['block.air', 'block.lehm'] } }]), /block\.lehm/);
  assert.equal(world.getBlock(16, 0, 0), 'block.plank');
  assert.equal(world.anchors().length, 1);
});

test('Weltgrenzen: Abfragen außerhalb Luft, Kollision seitlich und unten fest, oben offen', () => {
  const world = voidWorld();
  const { min, max } = edge.worlds.void.bounds;
  assert.equal(world.inBounds(...min), true);
  assert.equal(world.inBounds(max[0] - 1, max[1] - 1, max[2] - 1), true);
  assert.equal(world.inBounds(max[0], 0, 0), false);
  assert.equal(world.inBounds(0, -1, 0), false);
  assert.equal(world.inBounds(0, max[1], 0), false);
  assert.equal(world.getBlock(max[0], 0, 0), 'block.air');
  assert.equal(world.getIndex(min[0] - 1, 0, 0), 0);
  assert.equal(solidAt(world, min[0] - 1, 5, 0), true);
  assert.equal(solidAt(world, 0, -1, 0), true);
  assert.equal(solidAt(world, 0, max[1], 0), false);
  // Gegen die östliche und westliche Grenze laufen.
  let b = moveBody(world, { pos: [46, 5, 0.5], onGround: false }, [20, 0, 0], 1);
  assert.deepEqual(b.pos, [max[0] - BODY.radius, 5, 0.5]);
  assert.equal(b.vel[0], 0);
  b = moveBody(world, { pos: [-30, 5, 0.5], onGround: false }, [-20, 0, -0], 1);
  assert.deepEqual(b.pos, [min[0] + BODY.radius, 5, 0.5]);
  b = moveBody(world, { pos: [0.5, 5, 46], onGround: false }, [0, 0, 9], 1);
  assert.equal(b.pos[2], max[2] - BODY.radius);
  // Nach oben offen: Sprung über die Obergrenze hinaus ist möglich, Raycast dort ist Luft.
  b = moveBody(world, { pos: [0.5, 30, 0.5], onGround: false }, [0, 10, 0], 1);
  assert.deepEqual(b.pos, [0.5, 40, 0.5]);
  assert.equal(b.onGround, false);
  // Kopf stößt an eine Decke: Fußpunkt = Decke − Höhe.
  world.applyChanges([{ pos: [0, 9, 0], blockId: 'block.stone' }]);
  b = moveBody(world, { pos: [0.5, 6, 0.5], onGround: false }, [0, 5, 0], 1);
  assert.deepEqual(b.pos, [0.5, 9 - BODY.height, 0.5]);
  assert.equal(b.vel[1], 0);
  // Seitlich gegen eine Wand aus Planken über die Grenze 15/16 und an der Kante vorbei.
  world.applyChanges([{ pos: [16, 1, 0], blockId: 'block.plank' }, { pos: [16, 2, 0], blockId: 'block.plank' }]);
  b = moveBody(world, { pos: [14.5, 1, 0.5], onGround: true }, [4, 0, 0], 1);
  assert.deepEqual(b.pos, [16 - BODY.radius, 1, 0.5]);
  assert.equal(b.onGround, true, 'steht weiter auf der Planke x = 15');
  b = moveBody(world, { pos: [14.5, 1, 1.4], onGround: true }, [4, 0, 0], 1);
  assert.equal(b.pos[0], 18.5, 'z-Abstand 1,1 − 0,3 > 1: an der Wand vorbei');
});

test('Mesh-Eingabe: 18³ mit Nachbarrand über 15/16, Lichtspalte, Flächenzahl wie expect.void.faces', () => {
  const world = voidWorld();
  const a = world.meshInput([0, 0, 0], 7), b = world.meshInput([1, 0, 0], 8);
  assert.deepEqual(a.chunkPos, [0, 0, 0]);
  assert.equal(a.jobId, 7);
  assert.ok(a.blocks instanceof Uint16Array && a.blocks.length === 5832);
  assert.ok(a.light instanceof Uint8Array && a.light.length === 5832);
  assert.equal(a.blocks[meshIndex(15, 0, 0)], PLANK);
  assert.equal(a.blocks[meshIndex(16, 0, 0)], PLANK, 'Rand: x = 16 aus Teilstück 1');
  assert.equal(a.blocks[meshIndex(14, 0, 0)], AIR);
  assert.equal(b.blocks[meshIndex(-1, 0, 0)], PLANK, 'Rand: x = 15 aus Teilstück 0');
  assert.equal(b.blocks[meshIndex(0, 0, 0)], PLANK);
  assert.equal(b.blocks[meshIndex(1, 0, 0)], PLANK);
  assert.equal(b.blocks[meshIndex(2, 0, 0)], AIR);
  // Jeder Wert des Feldes stimmt mit getIndex überein (Index (x+1) + 18·((z+1) + 18·(y+1))).
  for (let y = -1; y <= 16; y++) for (let z = -1; z <= 16; z++) for (let x = -1; x <= 16; x++) {
    assert.equal(b.blocks[meshIndex(x, y, z)], world.getIndex(16 + x, y, z));
  }
  // Licht: über den Planken 15, in ihnen 0, leere Spalten ganz hell; lokales Licht 0. Unter der Weltgrenze liegt seit 1W
  // (technik.md 9.3) Luft mit Himmelslicht 15, auch unter einer Planke.
  assert.equal(b.light[meshIndex(0, 1, 0)], 15 << 4);
  assert.equal(b.light[meshIndex(0, 0, 0)], 0);
  assert.equal(b.light[meshIndex(0, -1, 0)], 15 << 4);
  assert.equal(b.light[meshIndex(-1, 0, 0)], 0, 'Lichtspalte des Nachbarrands');
  assert.equal(b.light[meshIndex(3, 0, 0)], 15 << 4);
  assert.equal(a.light[meshIndex(0, -1, 0)], 15 << 4);
  assert.ok(b.light.every((v) => (v & 15) === 0), 'lokales Licht 0 in Phase 0');
  // Flächen wie die Mesh-Probe sie zählt: 5 in Teilstück 0, 9 in Teilstück 1.
  const f = edge.expect.void.faces;
  assert.equal(faces(a), f.chunk0);
  assert.equal(faces(b), f.chunk1);
  assert.equal(faces(a) + faces(b), f.total);
  // Mesh-Eingabe ist eine Kopie: Ändern des Feldes ändert die Welt nicht.
  b.blocks[meshIndex(0, 0, 0)] = AIR;
  assert.equal(world.getBlock(16, 0, 0), 'block.plank');
  // Außerhalb der Grenzen: nur Luft, voller Himmel.
  const out = world.meshInput([5, 0, 0], 9);
  assert.ok(out.blocks.every((v) => v === 0) && out.light.every((v) => v === 15 << 4));
});

test('Gleiche Welt bei umgekehrter Ladereihenfolge und knappem Zwischenspeicher', () => {
  const places = [{ origin: [15, 18, 0], place: edge.place }];
  const edits = [{ pos: [-1, 19, -1], blockId: 'block.plank' }, { pos: [0, 30, 0], blockId: 'block.stone' }, { pos: [40, 10, -60], blockId: 'block.air' }];
  const list = chunksIn(PHASE0);
  const a = createWorld({ meta: hofMeta, places, blocks, edits });
  const b = createWorld({ meta: hofMeta, places, blocks, edits, cache: 3 });
  const sums = new Map();
  for (const p of list) { const m = a.meshInput(p, 0); sums.set(p.join(','), [fnv(m.blocks), fnv(m.light)]); }
  for (const p of [...list].reverse()) {
    const m = b.meshInput(p, 0);
    assert.deepEqual([fnv(m.blocks), fnv(m.light)], sums.get(p.join(',')), `Teilstück ${p}`);
  }
  assert.ok(b.stats().cached <= 3, `Zwischenspeicher ${b.stats().cached}`);
  assert.ok(b.stats().generated > list.length, 'verdrängte Teilstücke wurden neu erzeugt');
  // Nach der Verdrängung sind Ort und Änderungen weiterhin da.
  assert.equal(b.getBlock(15, 19, 0), 'block.air');
  assert.equal(b.getBlock(-1, 19, -1), 'block.plank');
  assert.equal(b.getBlock(40, 10, -60), 'block.air');
  assert.deepEqual(b.edits(), a.edits());
  // Änderung bei verdrängtem Teilstück wirkt nach dem Neuaufbau.
  b.applyChanges([{ pos: [-90, 5, 90], blockId: 'block.plank' }]);
  for (const p of list.slice(0, 10)) b.meshInput(p, 0);
  assert.equal(b.getBlock(-90, 5, 90), 'block.plank');
});

test('Messung: alle Teilstücke der Phase-0-Grenzen erzeugen und als Mesh-Eingabe lesen', (t) => {
  const list = chunksIn(PHASE0);
  const now = () => performance.now();
  for (const p of list.slice(0, 50)) generateChunk(hofMeta, p, blocks);   // Aufwärmen
  const runs = [];
  for (let r = 0; r < 5; r++) {
    const t0 = now();
    for (const p of list) generateChunk(hofMeta, p, blocks);
    runs.push(now() - t0);
  }
  runs.sort((x, y) => x - y);
  const world = createWorld({ meta: hofMeta, blocks, places: [{ origin: edge.origin, place: edge.place }] });
  const t1 = now();
  for (const p of list) world.getIndex(p[0] * 16, p[1] * 16, p[2] * 16);
  const compose = now() - t1;
  const t2 = now();
  for (const p of list) world.meshInput(p, 0);
  const mesh = now() - t2;
  t.diagnostic(`generateChunk: ${list.length} Teilstücke, Median ${runs[2].toFixed(1)} ms (min ${runs[0].toFixed(1)}, max ${runs[4].toFixed(1)}) aus 5 Läufen`);
  t.diagnostic(`createWorld: ${list.length} Teilstücke zusammensetzen ${compose.toFixed(1)} ms, alle meshInput ${mesh.toFixed(1)} ms`);
  assert.ok(runs[2] < 5000, 'Erzeugen bleibt unter fünf Sekunden');
});

