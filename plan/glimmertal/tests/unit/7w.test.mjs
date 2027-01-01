// 7W · Wildnis — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/7w.test.mjs
// Generator 2 (technik.md 16.1): Ladereihenfolge und Teilstückgrenzen, Generator 0 und 1 unverändert, Ortsflächen frei,
// Mindestvorkommen am Hof samt begehbarem Weg zu den Erzen, Licht in Höhlen, Seen als Quellen auf beiden Geräten,
// Schatzkisten und Inschriften (sim/wild.js) auf Gastgeberin und Gast, nach dem Laden und bei Wiederholung.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mod, PLAN } from '../lib.mjs';

const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const T = await import(mod('glimmer/world/terrain.js'));
const { keepDistance, WILD } = await import(mod('glimmer/world/features.js'));
const { chunksIn, CHUNK, MESH } = await import(mod('glimmer/world/coords.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { createLight, NO_TOP } = await import(mod('glimmer/world/light.js'));
const { BODY, moveBody, raycast } = await import(mod('glimmer/world/collision.js'));
const { createWater, sourcesOf } = await import(mod('glimmer/sim/water.js'));
const { baseRules, createSimulation } = await import(mod('glimmer/sim/actions.js'));
const W = await import(mod('glimmer/sim/wild.js'));
const { LORE, LOOT, LORE_TEXT_MAX, LORE_TITLE_MAX } = await import(mod('glimmer/content/lore.js'));
const { knownItem } = await import(mod('glimmer/content/items.js'));
const { storyWorld, WORLD } = await import(mod('glimmer/content/catalog.js'));
const { decodeWorld } = await import(mod('glimmer/save/codec.js'));

const blocks = createBlocks();
const BOUNDS = { min: [-96, 0, -96], max: [96, 64, 96] };
let wildnis = 2;
/** Dieselbe Prüfung für beide Wildnisfassungen (W4). Die Prüfungen einer Datei laufen nacheinander. */
const beide = (name, fn) => { for (const n of [2, 3]) test(`Generator ${n} · ${name}`, (t) => { wildnis = n; return fn(t); }); };
const meta = (seed, generator = wildnis, bounds = BOUNDS) => ({ seed, generator, bounds });
const SEEDS = [20261202, 7, 99, 0xfedcba98, 1, 424242, 31337, 5, 123456789, 2026, 88, 0x7fffffff];
const places = storyWorld().places;
const id = (n) => blocks.list[n].id;
const solid = (world, x, y, z) => blocks.list[world.getIndex(x, y, z)].solid;

function fnv(arr) {
  let h = 0x811c9dc5;
  for (const v of arr) { h ^= v & 0xffff; h = Math.imul(h, 0x01000193); h ^= (v >>> 16) & 0xffff; h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

// Fingerabdruck von Generator 0 und 1 über 4 × 12 × 12 Teilstücke und ein Höhenraster, aufgenommen am Basis-Commit d6c4c72
// vor der ersten Änderung (Skript im Bericht 7W).
const BASE = {
  g0s20261202: { chunks: 882513541, heights: 1871117765 }, g0s4275878552: { chunks: 882513541, heights: 1871117765 },
  g0s7: { chunks: 882513541, heights: 1871117765 }, g1s20261202: { chunks: 958323551, heights: 3559790137 },
  g1s4275878552: { chunks: 3142824517, heights: 2788694058 }, g1s7: { chunks: 445021555, heights: 1017888250 },
};

test('Generator 0 und 1: Zelle für Zelle wie am Basis-Commit (Fingerabdruck), GENERATORS = [0, 1, 2, 3]', () => {
  assert.deepEqual([...T.GENERATORS], [0, 1, 2, 3]);
  for (const generator of [0, 1]) for (const seed of [20261202, 0xfedcba98, 7]) {
    const m = meta(seed, generator);
    let h = 0x811c9dc5;
    for (let cy = 0; cy < 4; cy++) for (let cz = -6; cz < 6; cz++) for (let cx = -6; cx < 6; cx++) {
      h = Math.imul(h ^ fnv(T.generateChunk(m, [cx, cy, cz], blocks)), 0x01000193) >>> 0;
    }
    const hs = [];
    for (let z = -96; z < 96; z += 3) for (let x = -96; x < 96; x += 3) hs.push(T.terrainHeight(m, x, z) ?? -1);
    assert.deepEqual({ chunks: h >>> 0, heights: fnv(hs) }, BASE[`g${generator}s${seed}`], `Generator ${generator}, Startwert ${seed}`);
    assert.deepEqual(T.generatedGlow(m, [0, 0, 0]), []);
    assert.deepEqual(T.generatedWater(m), []);
  }
});

beide('gleiche Welt bei umgekehrter und vermischter Ladereihenfolge, jedes Teilstück auch ohne seine Nachbarn', (t) => {
  const list = chunksIn(BOUNDS);
  const blocksOf = (gen, m, p) => fnv(gen.chunk(m, p, blocks));
  for (const seed of [20261202, 7]) {
    const m = meta(seed);
    const a = T.freshWild(wildnis), b = T.freshWild(wildnis), c = T.freshWild(wildnis);
    const t0 = performance.now();
    const forward = new Map(list.map((p) => [p.join(','), blocksOf(a, m, p)]));
    const ms = performance.now() - t0;
    for (const p of [...list].reverse()) assert.equal(blocksOf(b, m, p), forward.get(p.join(',')), `rückwärts ${p}`);
    const mixed = [...list].sort((p, q) => ((p[0] * 7919 + p[2] * 104729 + p[1] * 31) & 1023) - ((q[0] * 7919 + q[2] * 104729 + q[1] * 31) & 1023));
    for (const p of mixed) assert.equal(blocksOf(c, m, p), forward.get(p.join(',')), `vermischt ${p}`);
    // jedes zehnte Teilstück aus einer frischen Instanz, die nie einen Nachbarn erzeugt hat
    for (let i = 0; i < list.length; i += 10) assert.equal(blocksOf(T.freshWild(wildnis), m, list[i]), forward.get(list[i].join(',')), `allein ${list[i]}`);
    // und über die öffentliche Schnittstelle mit kleinem Zwischenspeicher (Verdrängung)
    const w = createWorld({ meta: m, blocks, cache: 6 });
    for (const p of list.filter((_, i) => i % 7 === 0)) assert.equal(fnv(T.generateChunk(m, p, blocks)), forward.get(p.join(',')));
    for (const [x, y, z] of [[-80, 30, 70], [60, 12, -4], [0, 19, 0], [90, 40, -90]]) {
      const v = w.getIndex(x, y, z);
      for (let k = 0; k < 40; k++) w.getIndex(-96 + ((k * 37) % 192), (k * 13) % 64, -96 + ((k * 71) % 192));
      assert.equal(w.getIndex(x, y, z), v);
    }
    t.diagnostic(`Startwert ${seed}: ${list.length} Teilstücke in ${ms.toFixed(0)} ms (${(ms / list.length).toFixed(2)} ms je Teilstück, erste Instanz)`);
  }
});

beide('Auflagen über Teilstückgrenzen sind auf beiden Seiten vollständig (Baumkronen, Höhlengänge)', () => {
  const m = meta(20261202);
  const world = createWorld({ meta: m, blocks });
  let crowns = 0, tunnels = 0;
  for (let z = -96; z < 96; z++) for (let x = -96 + 15; x < 95; x += 16) for (let y = 1; y < 60; y++) {
    const a = id(world.getIndex(x, y, z)), b = id(world.getIndex(x + 1, y, z));
    if (a === 'block.leaves' && b === 'block.leaves') crowns++;
    if (a === 'block.air' && b === 'block.air' && y < T.terrainHeight(m, x, z) - 1 && y < T.terrainHeight(m, x + 1, z) - 1) tunnels++;
  }
  assert.ok(crowns > 50, `${crowns} Laubpaare über x-Grenzen`);
  assert.ok(tunnels > 5, `${tunnels} Höhlenzellenpaare über x-Grenzen`);
});

// Himmelsinseln (6FIN, Nachtrag der Integration vom 07.12.2026): Ursprung [22,12,-60], Größe 48 × 52 × 44, Inseln ab y 34.
const SKY = { origin: [22, 12, -60], size: [48, 52, 44], islands: 34 };

beide('Himmelsinseln: Grundfläche in KEEP, Gelände bleibt unter y 34, sonst wie Generator 1, nichts Erzeugtes', () => {
  for (const seed of SEEDS) {
    const m2 = meta(seed), m1 = meta(seed, 1);
    for (let z = SKY.origin[2]; z < SKY.origin[2] + SKY.size[2]; z++) for (let x = SKY.origin[0]; x < SKY.origin[0] + SKY.size[0]; x++) {
      assert.equal(keepDistance(x, z), 0, `(${x},${z})`);
      const h = T.terrainHeight(m2, x, z);
      assert.ok(h < SKY.islands, `Startwert ${seed}: Gelände ${h} bei (${x},${z})`);
      assert.equal(h, Math.min(T.terrainHeight(m1, x, z), SKY.islands - 1));
    }
  }
  const w = createWorld({ meta: meta(1), blocks });
  for (let z = SKY.origin[2]; z < SKY.origin[2] + SKY.size[2]; z++) for (let x = SKY.origin[0]; x < SKY.origin[0] + SKY.size[0]; x++) {
    const h = T.terrainHeight(meta(1), x, z);
    for (let y = 0; y < 64; y++) assert.equal(id(w.getIndex(x, y, z)), y > h ? 'block.air' : y === h ? 'block.grass' : 'block.stone', `(${x},${y},${z})`);
  }
});

beide('Ortsflächen: jede Ortsfläche liegt in KEEP und gleicht dort Generator 1 Spalte für Spalte, auch mit den Orten darüber', () => {
  for (const { origin, place } of places) {
    for (let z = origin[2]; z < origin[2] + place.size[2]; z++) for (let x = origin[0]; x < origin[0] + place.size[0]; x++) {
      if (x < BOUNDS.min[0] || x >= BOUNDS.max[0] || z < BOUNDS.min[2] || z >= BOUNDS.max[2]) continue;
      assert.equal(keepDistance(x, z), 0, `${place.id} (${x},${z}) außerhalb von KEEP`);
    }
  }
  for (const seed of [20261202, 7, 99]) {
    const w1 = createWorld({ meta: meta(seed, 1), places, blocks }), w2 = createWorld({ meta: meta(seed), places, blocks });
    let cells = 0;
    for (const { origin, place } of places) {
      for (let z = origin[2]; z < origin[2] + place.size[2]; z++) for (let x = origin[0]; x < origin[0] + place.size[0]; x++) {
        for (let y = 0; y < 64; y++) { assert.equal(w2.getIndex(x, y, z), w1.getIndex(x, y, z), `${place.id} (${x},${y},${z})`); cells++; }
      }
    }
    assert.ok(cells > 300000);
  }
});

beide('Ortsrand: im Umkreis von drei Blöcken um die Ortsflächen weder Baum noch Wasser, Höhle, Ruine oder Erz', () => {
  const BAD = new Set(['block.log', 'block.leaves', 'block.water', 'block.former_stone', 'block.former_cache', 'block.inscription', 'block.ore_copper', 'block.ore_iron', 'block.ore_glimmer']);
  for (const seed of SEEDS.slice(0, 6)) {
    const m = meta(seed);
    const w = createWorld({ meta: m, blocks });
    let n = 0;
    for (let z = -96; z < 96; z++) for (let x = -96; x < 96; x++) {
      const d = keepDistance(x, z);
      if (d === 0 || d > 3) continue;
      n++;
      const top = T.terrainHeight(m, x, z);
      for (let y = 1; y < 64; y++) {
        const b = id(w.getIndex(x, y, z));
        assert.ok(!BAD.has(b), `Startwert ${seed}: ${b} bei (${x},${y},${z})`);
        if (y <= top) assert.notEqual(b, 'block.air', `Startwert ${seed}: Höhlenzelle bei (${x},${y},${z})`);
      }
    }
    assert.ok(n > 1000);
  }
});

/** Begehbare Standzellen ab start (Füße frei, Kopf frei, fester Boden), Stufe hinauf nur eins, hinab bis vier. */
function walk(world, start, box, limit = 400000) {
  const ok = (x, y, z) => x >= box[0] && x <= box[3] && z >= box[2] && z <= box[5] && y >= 1 && y < 63;
  const free = (x, y, z) => !solid(world, x, y, z) && world.getBlock(x, y, z) !== 'block.water';
  const stand = (x, y, z) => ok(x, y, z) && free(x, y, z) && free(x, y + 1, z) && solid(world, x, y - 1, z);
  const key = (x, y, z) => `${x},${y},${z}`;
  const seen = new Set([key(...start)]), queue = [start];
  while (queue.length && seen.size < limit) {
    const [x, y, z] = queue.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      const tries = [y, ...(free(x, y + 2, z) ? [y + 1] : []), y - 1, y - 2, y - 3, y - 4];
      for (const ny of tries) {
        if (ny < y && ![...Array(y - ny).keys()].every((k) => free(nx, y - k, nz) && free(nx, y - k + 1, nz))) break;
        if (!stand(nx, ny, nz)) continue;
        const k = key(nx, ny, nz);
        if (!seen.has(k)) { seen.add(k); queue.push([nx, ny, nz]); }
        break;
      }
    }
  }
  return seen;
}

beide('Mindestvorkommen: in Laufweite des Hofs Wald, Blumen, Kräuter, See, Ruine mit Kiste und Inschrift, Höhle mit erreichbarem Erz', (t) => {
  const FLORA = ['block.wild_poppy', 'block.wild_bluebell', 'block.wild_daisy', 'block.wild_thyme', 'block.wild_sorrel', 'block.wild_fern'];
  const summary = [];
  for (const seed of SEEDS) {
    const m = meta(seed);
    const w = createWorld({ meta: m, blocks, places });
    const sites = T.wildSites(m);
    const near = (x, z) => Math.hypot(x, z) <= 96;
    const { home } = sites;
    for (const [name, x, z] of [['Höhle', home.cave.x, home.cave.z], ['See', home.lake.x, home.lake.z], ['Ruine', home.ruin.x, home.ruin.z], ['Hain', home.grove[0], home.grove[1]], ['Wiese', home.meadow[0], home.meadow[1]]]) {
      assert.ok(near(x, z), `Startwert ${seed}: ${name} bei (${x},${z}) liegt zu weit`);
    }
    // Zählung über die ganze Welt (192 × 192, Hof in der Mitte)
    const count = {};
    for (let z = -96; z < 96; z++) for (let x = -96; x < 96; x++) {
      const top = T.terrainHeight(m, x, z);
      for (let y = Math.max(1, top - 2); y <= Math.min(63, top + 9); y++) { const b = id(w.getIndex(x, y, z)); count[b] = (count[b] || 0) + 1; }
    }
    for (const b of ['block.log', 'block.water', ...FLORA]) assert.ok(count[b] > 0, `Startwert ${seed}: kein ${b}`);
    assert.ok(count['block.log'] > 300, `Startwert ${seed}: nur ${count['block.log']} Stammzellen`);
    for (const R of sites.ruins) {
      assert.equal(w.getBlock(...R.cache), 'block.former_cache');
      assert.equal(w.getBlock(...R.inscription), 'block.inscription');
    }
    assert.equal(w.getBlock(...home.ruin.cache), 'block.former_cache');
    // Höhle am Hof: vom Eingang zu Fuß zu Kupfer, Eisen und Glimmererz in Reichweite
    const c = home.cave, p0 = c.points[0];
    const start = [p0[0], p0[1] - 1, p0[2]];
    assert.ok(!solid(w, ...start) && solid(w, start[0], start[1] - 1, start[2]), `Startwert ${seed}: Eingang ohne Standplatz`);
    assert.ok(start[1] >= T.terrainHeight(m, p0[0], p0[2]), 'Eingang an der Oberfläche');
    const reached = walk(w, start, c.box);
    const found = {};
    for (const k of reached) {
      const [x, y, z] = k.split(',').map(Number);
      for (let dy = -1; dy <= 3; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const b = w.getBlock(x + dx, y + dy, z + dz);
        if (b.startsWith('block.ore_')) found[b] = Math.max(found[b] ?? -99, c.y0 - (y + dy));
      }
    }
    for (const b of ['block.ore_copper', 'block.ore_iron', 'block.ore_glimmer']) assert.ok(found[b] !== undefined, `Startwert ${seed}: ${b} nicht erreichbar`);
    assert.ok(found['block.ore_glimmer'] >= 8, `Startwert ${seed}: Glimmererz nur ${found['block.ore_glimmer']} unter dem Eingang`);
    // Hofweg (path.end) bis vor die Höhle zu Fuß, ohne Bauen
    const surf = walk(w, [15, 20, 1], [-96, 0, -96, 95, 64, 95]);
    const atCave = [...surf].some((k) => { const [x, , z] = k.split(',').map(Number); return Math.abs(x - p0[0]) <= 2 && Math.abs(z - p0[2]) <= 2; });
    assert.ok(atCave, `Startwert ${seed}: vom Hofweg kein Fußweg zum Höhleneingang`);
    const toLake = [...surf].some((k) => { const [x, , z] = k.split(',').map(Number); return Math.hypot(x - home.lake.x, z - home.lake.z) <= home.lake.r + 3; });
    const toRuin = surf.has(`${home.ruin.x},${home.ruin.f + 1},${home.ruin.z}`);
    assert.ok(toLake && toRuin, `Startwert ${seed}: See ${toLake}, Ruine ${toRuin} zu Fuß`);
    summary.push(`${seed}: Seen ${sites.lakes.length}, Ruinen ${sites.ruins.length}, Höhlen ${sites.caves.length}, Stamm ${count['block.log']}, Blumen ${FLORA.map((f) => count[f] || 0).join('/')}`);
  }
  t.diagnostic(summary.join(' · '));
});

beide('Licht: Glimmererz leuchtet in der Höhle, der schnelle Lichtweg übersieht es nicht, tief im Gang ist es dunkel', () => {
  const m = meta(20261202);
  const w = createWorld({ meta: m, blocks });
  const { home } = T.wildSites(m);
  const glim = home.cave.ores.filter((o) => o[4] === 3);
  assert.ok(glim.length >= 1);
  const src = {
    readBox(x0, y0, z0, sx, sy, sz, out, ox = sx, oz = sz, off = 0) {
      for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) out[off + x + ox * (z + oz * y)] = w.getIndex(x0 + x, y0 + y, z0 + z);
    },
    top(x, z) { if (!w.inBounds(x, 0, z)) return NO_TOP; const t = w.skyTop(x, z); return t === null ? NO_TOP : t; },
    emitterNear: () => true,
  };
  const slow = createLight(blocks, 0);
  const chunks = new Set();
  for (const [x, y, z] of glim) for (const d of [-1, 0, 1]) chunks.add([(x >> 4) + d, y >> 4, z >> 4].join(','));
  for (const k of chunks) {
    const [cx, cy, cz] = k.split(',').map(Number);
    const fast = w.meshInput([cx, cy, cz], 1).light;
    const want = slow.box(src, cx * 16 - 1, cy * 16 - 1, cz * 16 - 1, MESH, MESH, MESH);
    assert.deepEqual([...fast], [...want], `Teilstück ${k}`);
  }
  const end = home.cave.points.at(-1);
  const deep = w.lightAt(end[0], end[1], end[2]);
  assert.equal(deep.sky, 0, 'Kammer ohne Himmelslicht');
  const lit = glim.some(([x, y, z]) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([dx, dy, dz]) => {
    const p = [x + dx * 2, y + dy * 2, z + dz * 2];
    return w.getBlock(...p) === 'block.air' && w.lightAt(...p).local > 0;
  }));
  assert.ok(lit, 'Luft am Glimmererz hat lokales Licht');
});

beide('Wasser: erzeugter See auf beiden Geräten gleich, unabhängig von der Ladereihenfolge, läuft in einen gegrabenen Kanal', () => {
  const m = meta(20261202);
  const cells = T.generatedWater(m);
  assert.ok(cells.length > 200);
  const device = (reverse) => {
    const world = createWorld({ meta: m, blocks, places });
    if (reverse) for (const p of [...chunksIn(BOUNDS)].reverse()) world.getIndex(p[0] * 16, p[1] * 16, p[2] * 16);
    const sources = [...sourcesOf({ world, places }), ...T.generatedWater(m).filter((p) => world.getBlock(...p) === 'block.water')];
    const water = createWater({ world, blocks, sources });
    assert.equal(water.settle(), true);
    return { world, water };
  };
  const host = device(false), guest = device(true);
  assert.equal(host.water.hash(), guest.water.hash());
  const L = T.wildSites(m).home.lake;
  assert.equal(host.water.levelAt(L.x, L.w, L.z), 8, 'Seemitte ist Quelle');
  assert.equal(host.water.levelAt(L.x + L.r + 1, L.w + 1, L.z), 0, 'Ufer bleibt trocken');
  // Kanal nach Osten auf Höhe des Wasserspiegels graben, darüber freiräumen
  const dig = [];
  for (let x = L.x + L.r - 1; x <= L.x + L.r + 6; x++) {
    if (host.world.getBlock(x, L.w, L.z) === 'block.water') continue;
    for (let y = L.w; y <= Math.max(L.w, T.terrainHeight(m, x, L.z)); y++) if (host.world.getBlock(x, y, L.z) !== 'block.air') dig.push({ pos: [x, y, L.z], blockId: 'block.air' });
    if (!solid(host.world, x, L.w - 1, L.z)) dig.push({ pos: [x, L.w - 1, L.z], blockId: 'block.stone' });
  }
  for (const d of [host, guest]) { d.world.applyChanges(dig); d.water.changed(dig.map((e) => e.pos)); assert.equal(d.water.settle(), true); }
  assert.equal(host.water.hash(), guest.water.hash());
  const first = L.x + L.r;
  assert.ok(host.water.levelAt(first, L.w, L.z) >= 6, `Kanal am Ufer: Stufe ${host.water.levelAt(first, L.w, L.z)}`);
  assert.ok(host.water.levelAt(first + 4, L.w, L.z) >= 2, 'Wasser läuft weiter in den Kanal');
});

// ---------------------------------------------------------------- Schatzkiste und Inschrift
const RULES = { ...baseRules, ...W.wildRules };
function ruinGame(seed = 20261202) {
  const m = meta(seed);
  const R = T.wildSites(m).home.ruin;
  const stand = [R.x + 0.5, R.f + 1, R.z + 0.5];
  const cp = {
    ...m, format: 1, worldId: 'w7w', rev: 0, clock: { tick: 100 }, lastActions: {}, places: [], blockEdits: [],
    actors: { a: { id: 'a', slot: 1, pos: stand, yaw: 0, pitch: 0 }, b: { id: 'b', slot: 2, pos: [stand[0] + 1, stand[1], stand[2]], yaw: 0, pitch: 0 } },
    records: { inventory: { a: { items: {}, bar: Array(9).fill(null) }, b: { items: {} } } },
  };
  const make = (state) => {
    const physics = { BODY, moveBody, raycast };
    const host = createSimulation({ world: createWorld({ meta: m, blocks, edits: state.blockEdits }), state, rules: RULES, physics });
    const guest = createSimulation({ world: createWorld({ meta: m, blocks, edits: state.blockEdits }), state, rules: RULES, physics });
    const ids = {};
    const act = (actorId, kind, payload) => {
      ids[actorId] = (host.readState().lastActions?.[actorId]?.actionId ?? 0) + 1;
      const out = host.submitAction({ actorId, actionId: ids[actorId], kind, payload });
      if (out.delta) assert.equal(guest.applyDelta(out.delta).applied, true);
      assert.deepEqual(host.readState(), guest.readState(), 'Gast und Gastgeberin gleich');
      return out.result;
    };
    return { host, guest, act };
  };
  return { m, R, cp, make };
}

beide('Schatzkiste: genau einmal Beute, auch bei wiederholter Aktion, für die andere Figur und nach dem Laden', () => {
  const { m, R, cp, make } = ruinGame();
  let g = make(cp);
  const loot = W.cacheLoot(m.seed, R.cache);
  assert.ok(loot.length >= 1 && loot.every(([item, n]) => knownItem(blocks, item) && n > 0));
  assert.equal(g.act('a', 'cache.open', { pos: [R.x, R.f + 1, R.z] }).reason, 'nothing_there');
  assert.equal(g.act('a', 'cache.open', { pos: R.cache, extra: 1 }).reason, 'invalid');
  assert.equal(g.act('a', 'cache.open', { pos: [R.cache[0] + 40, R.cache[1], R.cache[2]] }).reason, 'out_of_reach');
  assert.equal(g.act('a', 'cache.open', { pos: R.cache }).accepted, true);
  let s = g.host.readState();
  for (const [item, n] of loot) assert.equal(s.records.inventory.a.items[item], n, item);
  assert.ok(loot.every(([item]) => s.records.inventory.a.bar.includes(item)), 'Beute liegt auf der Leiste');
  assert.deepEqual(s.records.cache[R.cache.join(',')], { by: 'a', tick: s.clock.tick });
  assert.deepEqual(s.blockEdits, [{ pos: R.cache, blockId: 'block.former_cache_open' }]);
  const before = JSON.stringify(s.records.inventory);
  assert.equal(g.act('a', 'cache.open', { pos: R.cache }).reason, 'cache_open');
  assert.equal(g.act('b', 'cache.open', { pos: R.cache }).reason, 'cache_open');
  assert.equal(JSON.stringify(g.host.readState().records.inventory), before);
  // Laden: neue Welt aus dem Stand, die Kiste bleibt offen
  g = make(JSON.parse(JSON.stringify(g.host.readState())));
  assert.equal(g.act('b', 'cache.open', { pos: R.cache }).reason, 'cache_open');
  assert.equal(JSON.stringify(g.host.readState().records.inventory), before);
  // auch wenn der Datensatz fehlt, verrät der Block die geöffnete Kiste
  const bare = JSON.parse(JSON.stringify(g.host.readState()));
  delete bare.records.cache;
  assert.equal(make(bare).act('b', 'cache.open', { pos: R.cache }).reason, 'cache_open');
  // Kiste und Inschrift lassen sich nicht abbauen
  g = make(cp);
  assert.equal(g.act('a', 'block.remove', { pos: R.cache }).reason, 'not_breakable');
  assert.equal(g.act('a', 'block.remove', { pos: R.inscription }).reason, 'not_breakable');
});

beide('Inschrift: wird einmal vermerkt, die zweite Figur ändert nichts, nach dem Laden ebenso; Hilfen für Partie und Tagebuch', () => {
  const { m, R, cp, make } = ruinGame();
  let g = make(cp);
  const loreId = W.loreAt(m.seed, R.inscription);
  assert.equal(loreId, LORE[0].id, 'Ruine am Hof trägt die erste Inschrift');
  assert.equal(g.act('a', 'lore.read', { pos: R.cache }).reason, 'nothing_there');
  assert.equal(g.act('a', 'lore.read', { pos: R.inscription }).accepted, true);
  let s = g.host.readState();
  assert.deepEqual(s.records.lore, { [loreId]: { by: 'a', tick: s.clock.tick, pos: R.inscription } });   // W3: mit Stelle
  assert.equal(g.act('b', 'lore.read', { pos: R.inscription }).accepted, true);
  assert.deepEqual(g.host.readState().records.lore, s.records.lore);
  g = make(JSON.parse(JSON.stringify(g.host.readState())));
  assert.equal(g.act('a', 'lore.read', { pos: R.inscription }).accepted, true);
  assert.deepEqual(g.host.readState().records.lore, s.records.lore);
  s = g.host.readState();
  // Hilfen
  const use = W.wildUse({ state: s, blockId: 'block.inscription', pos: R.inscription });
  assert.deepEqual([use.kind, use.verb, use.what, use.lore.read], ['lore.read', 'Lesen', LORE[0].title, true]);
  assert.deepEqual(W.wildUse({ state: cp, blockId: 'block.former_cache', pos: R.cache }), { kind: 'cache.open', payload: { pos: R.cache }, verb: 'Öffnen', what: 'Schatzkiste der Former' });
  assert.equal(W.wildUse({ state: cp, blockId: 'block.former_cache_open', pos: R.cache }).none, true);
  assert.equal(W.wildUse({ state: cp, blockId: 'block.stone', pos: R.cache }), null);
  assert.deepEqual(W.loreJournal(s).map((e) => e.id), [loreId]);
  assert.match(W.lootText([['item.ingot.copper', 2]], (i) => (i === 'item.ingot.copper' ? 'Kupferbarren' : i)), /^Kupferbarren ×2$/);
});

beide('Inschriften und Beute: 12 bis 16 Texte in den Längengrenzen, Ruinen verteilen sie, Beute nur aus vorhandenen Gegenständen', () => {
  assert.ok(LORE.length >= 12 && LORE.length <= 16);
  assert.equal(new Set(LORE.map((e) => e.id)).size, LORE.length);
  for (const e of LORE) assert.ok(e.title.length <= LORE_TITLE_MAX && e.text.length <= LORE_TEXT_MAX && e.text.length > 40, e.id);
  for (const entry of LOOT) for (const [item, n] of entry) assert.ok(knownItem(blocks, item) && Number.isInteger(n) && n > 0, item);
  const seen = new Set();
  for (const seed of SEEDS) for (const R of T.wildSites(meta(seed)).ruins) seen.add(W.loreAt(seed, R.inscription));
  assert.ok(seen.size >= 10, `${seen.size} verschiedene Inschriften über ${SEEDS.length} Welten`);
});

test('Musterwelten: alle gespeicherten Welten tragen Generator 1 und laden unverändert', () => {
  const dir = path.join(PLAN, 'tests/fixtures/saves');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.glimmertal.world'));
  assert.ok(files.length >= 3);
  for (const f of files) {
    const s = decodeWorld(fs.readFileSync(path.join(dir, f), 'utf8'), { validate: (cp) => cp });
    // Die Musterwelt der Vollversion (7Q) ist mit Generator 2 angelegt und nennt das in ihrer .expect.json
    const expectFile = path.join(dir, f.replace(/\.glimmertal\.world$/, '.expect.json'));
    const expected = fs.existsSync(expectFile) ? JSON.parse(fs.readFileSync(expectFile, 'utf8')).generator ?? 1 : 1;
    assert.equal(s.generator, expected, f);
    assert.equal(WORLD.generator, 1, 'Integration stellt neue Welten erst beim Zusammenführen um');
  }
});

beide('Pflanzen und Ruinenblöcke: Eigenschaften und Grenzen', () => {
  for (const b of ['block.wild_poppy', 'block.wild_bluebell', 'block.wild_daisy', 'block.wild_thyme', 'block.wild_sorrel', 'block.wild_fern']) {
    const d = blocks.list[blocks.index[b]];
    assert.deepEqual([d.solid, d.transparent, d.lightThrough, d.breakable], [false, true, true, true], b);
  }
  for (const b of ['block.former_cache', 'block.former_cache_open', 'block.inscription']) assert.equal(blocks.list[blocks.index[b]].breakable, false, b);
  // nichts Erzeugtes über WILD.top
  for (const seed of SEEDS.slice(0, 4)) {
    const m = meta(seed);
    for (let cz = -6; cz < 6; cz++) for (let cx = -6; cx < 6; cx++) {
      const c = T.generateChunk(m, [cx, 3, cz], blocks);
      for (let i = 0; i < c.length; i++) if (c[i]) assert.ok(48 + (i >> 8) <= WILD.top, `Startwert ${seed}: ${id(c[i])} über ${WILD.top}`);
    }
  }
});
