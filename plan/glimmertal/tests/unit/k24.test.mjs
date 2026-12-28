// k24.test.mjs — Korrekturen W1 (aus dem Wasser), W4 (Generator 3) und W8 (wandernder Fund), soweit sie ohne Browser prüfbar sind.
//   node --test plan/glimmertal/tests/unit/k24.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mod, PLAN } from '../lib.mjs';

const { blockTable, REGIONS, storyWorld, WORLD } = await import(mod('glimmer/content/catalog.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, solidAt } = await import(mod('glimmer/world/collision.js'));
const M = await import(mod('glimmer/sim/movement.js'));
const { createWater, sourcesOf } = await import(mod('glimmer/sim/water.js'));
const { decodeWorld, validateWorld } = await import(mod('glimmer/save/codec.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { settingOf } = await import(mod('glimmer/scene/setting.js'));
const { regionPlacements, storyPlacement } = await import(mod('glimmer/save/migrations.js'));
const { liftOf, rehearseLift } = await import(mod('glimmer/save/lift.js'));
const { applyDelta } = await import(mod('glimmer/state.js'));
const { default: w1 } = await import(mod('glimmer/save/content-6/w1.js'));
const T = await import(mod('glimmer/world/terrain.js'));
const { keepDistance } = await import(mod('glimmer/world/features.js'));
const { loreAt } = await import(mod('glimmer/sim/wild.js'));
const lake = await import(mod('glimmer/content/places/spiegelsee.js'));

const blocks = blockTable();
const physics = { moveBody, BODY, solidAt };
const TICK = 1 / 20;
const SAVES = path.join(PLAN, 'tests/fixtures/saves');
const open = (name) => decodeWorld(fs.readFileSync(path.join(SAVES, `${name}.glimmertal.world`), 'utf8'), { blocks, validatePlace });
const validate = (state) => validateWorld(state, { blocks, validatePlace });
const worldOf = (state) => { const { places } = settingOf(state); return { places, world: createWorld({ meta: state, places, blocks, edits: state.blockEdits, cache: 2048 }) }; };
const waterOf = ({ world, places }) => { const water = createWater({ world, blocks, sources: sourcesOf({ world, places, edits: world.edits() }) }); water.settle(); return water; };
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);

/** Figur n Schritte bewegen. seen(actor, motion, i) je Schritt. */
function move(world, wet, pos, input, n, seen = () => {}) {
  let actor = { id: 'a', slot: 1, pos: [...pos], yaw: 0, pitch: 0 }, motion = { vel: [0, 0, 0], onGround: true };
  for (let i = 0; i < n; i++) {
    ({ actor, motion } = M.stepActor(world, physics, actor, motion, typeof input === 'function' ? input(i) : input, TICK, 1, wet));
    seen(actor, motion, i);
  }
  return actor.pos;
}

/** Ebener Boden bis y 9 (Standhöhe 10) mit einem Becken x, z 0…6: Grund bei 10 − depth, Wasser bis zum Rand. */
function pool(depth) {
  const inside = (x, z) => x >= 0 && x <= 6 && z >= 0 && z <= 6;
  const solid = (x, y, z) => y < (inside(x, z) ? 10 - depth : 10);
  return {
    world: { bounds: { min: [-32, 0, -32], max: [32, 64, 32] }, blocks: { list: [{ solid: false }, { solid: true }] }, getIndex: (x, y, z) => (solid(x, y, z) ? 1 : 0) },
    wet: (x, y, z) => inside(x, z) && y >= 10 - depth && y < 10,
  };
}

// ---------- W1 · Aus dem Wasser ----------
test('W1: ohne wet bleibt jede Bewegung Schritt für Schritt gleich, mit trockenem wet auch', () => {
  // dieselbe Rechnung wie bis Fassung 1.1, hier ausgeschrieben
  const old = (world, actor, motion, inp) => {
    let right = inp.right, forward = inp.forward;
    const len = Math.hypot(right, forward);
    if (len > 1) { right /= len; forward /= len; }
    const f = M.forwardOf(inp.yaw), r = M.rightOf(inp.yaw);
    const vy = Math.max((motion.onGround ? (inp.jump ? M.JUMP_SPEED : 0) : motion.vel[1]) - M.GRAVITY * TICK, -M.MAX_FALL);
    const out = moveBody(world, { pos: actor.pos, onGround: motion.onGround }, [(f[0] * forward + r[0] * right) * M.WALK_SPEED, vy, (f[2] * forward + r[2] * right) * M.WALK_SPEED], TICK);
    return { actor: { ...actor, pos: out.pos }, motion: { vel: out.vel, onGround: out.onGround } };
  };
  const { world } = pool(3), r = rng(7);
  const start = () => ({ actor: { pos: [-3.5, 10, 3.5], yaw: 0, pitch: 0 }, motion: { vel: [0, 0, 0], onGround: true } });
  let a = start(), b = start(), c = start();
  for (let i = 0; i < 4000; i++) {
    const inp = { right: Math.round(r() * 2) - 1, forward: Math.round(r() * 2) - 1, jump: r() < 0.3, yaw: Math.floor(i / 40) % 7 - 3, pitch: 0 };
    a = old(world, a.actor, a.motion, inp);
    b = M.stepActor(world, physics, b.actor, b.motion, inp, TICK);
    c = M.stepActor(world, physics, c.actor, c.motion, inp, TICK, 1, () => false);
    assert.deepEqual([b.actor.pos, b.motion], [a.actor.pos, a.motion], `Schritt ${i}`);
    assert.deepEqual([c.actor.pos, c.motion], [a.actor.pos, a.motion], `Schritt ${i}`);
  }
});

test('W1: Springen hebt mit 4,5 Blöcken/s, loslassen sinkt höchstens mit 3, am Grund läuft man wie an Land', () => {
  const { world, wet } = pool(8);
  let last = 2;
  move(world, wet, [3.5, 2, 3.5], { jump: true }, 30, ({ pos }) => { assert.ok(Math.abs(pos[1] - last - M.SWIM_UP * TICK) < 1e-9); last = pos[1]; });
  last = 10.5;
  let fastest = 0;
  move(world, wet, [3.5, 10.5, 3.5], {}, 100, ({ pos }) => { if (pos[1] < 9) fastest = Math.max(fastest, (last - pos[1]) / TICK); last = pos[1]; });
  assert.ok(fastest <= M.SINK + 1e-9 && fastest > M.SINK - 0.5, `sinkt mit ${fastest}`);
  assert.equal(last, 2, 'erreicht den Grund');
  const wade = move(world, wet, [3.5, 2, 5.5], { forward: 1 }, 20);
  assert.ok(Math.abs(5.5 - wade[2] - M.WALK_SPEED) < 1e-9 && wade[1] === 2);
});

for (const depth of [1, 2, 3, 6]) {
  test(`W1: ${depth} tiefes Becken: höchstens 1,35 über den Rand, eine Stufe am Ufer geht, zwei nicht`, () => {
    const { world, wet } = pool(depth);
    let top = 0;
    move(world, wet, [3.5, 10 - depth, 3.5], { jump: true }, 200, ({ pos }) => { top = Math.max(top, pos[1]); });
    assert.ok(top <= 10 + M.SWIM_OUT + 1e-9 && top > 10 + 1.2, `Füße bis ${top}`);
    const end = move(world, wet, [3.5, 10 - depth, 3.5], { jump: true, forward: 1 }, 80);
    assert.ok(end[2] < 0 && end[1] >= 10, `steht am Ufer: ${end}`);
    for (const [wall, out] of [[1, true], [2, false]]) {
      const walled = { ...world, getIndex: (x, y, z) => (z < 0 && y < 10 + wall ? 1 : world.getIndex(x, y, z)) };
      const at = move(walled, wet, [3.5, 10 - depth, 3.5], { jump: true, forward: 1 }, 120);
      assert.equal(at[2] < 0, out, `Rand ${wall} über dem Wasser`);
    }
  });
}

test('W1: nach dem Sturz von Steg und Bohlenweg kommt man an fünf Stellen wieder heraus', () => {
  const places = [...storyWorld().places, ...REGIONS];
  for (const seed of [20261202, 7, 99]) {
    const world = createWorld({ meta: { seed, generator: WORLD.storyGenerator, bounds: WORLD.bounds }, places, blocks, cache: 2048 });
    const wet = M.wetOf(waterOf({ world, places }));
    for (const [name, start, yaw, ways, limit] of [
      ['Moor nach Norden', [-26.5, 20, 21.5], 0, 16, 1], ['Moor zwischen den Armen', [-26.5, 20, 22.5], Math.PI, 16, 1],
      ['Steg nach Osten', [0.5, 20, 50.5], -Math.PI / 2, 9, 2.5], ['Steg nach Westen', [0.5, 20, 50.5], Math.PI / 2, 9, 2.5],
      ['obere Kammer', [0.5, 20, 41.5], -Math.PI / 2, 16, 2]]) {
      const low = move(world, wet, start, { forward: 1, yaw }, 60);
      assert.ok(low[1] < 19, `${name}: gefallen auf ${low[1]}`);
      let out = 0, best = Infinity;
      for (let k = 0; k < 16; k++) {
        let at = null;
        move(world, wet, low, { forward: 1, jump: true, yaw: k * Math.PI / 8 }, 200, ({ pos }, { onGround }, i) => { if (onGround && pos[1] >= 20 - 1e-6) at ??= i * TICK; });
        if (at !== null) { out += 1; best = Math.min(best, at); }
      }
      assert.ok(out >= ways && best <= limit, `Startwert ${seed}, ${name}: ${out} von 16 Richtungen, schnellste ${best} s`);
    }
  }
});

test('W1: Gastgerät rechnet im Wasser wie die Gastgeberin', async () => {
  const { createForecast } = await import(mod('glimmer/sim/forecast.js'));
  const { world, wet } = pool(4);
  const forecast = createForecast({ world, physics, dt: TICK, wet });
  const input = { right: 0, forward: 1, jump: true, yaw: 0, pitch: 0 };
  forecast.step(0, input);
  forecast.confirm({ ack: 0, pos: [3.5, 6, 5.5], rise: 0 });
  let host = { pos: [3.5, 6, 5.5], yaw: 0, pitch: 0 }, motion = { vel: [0, 0, 0], onGround: true };
  for (let i = 1; i <= 8; i++) {
    forecast.step(i, input);
    ({ actor: host, motion } = M.stepActor(world, physics, host, motion, input, TICK, 1, wet));
    assert.deepEqual(forecast.at(1), host.pos, `Schritt ${i}`);
  }
  assert.ok(host.pos[1] > 7);
});

// ---------- W1/W4 · Der Spiegelsee in bestehenden Welten ----------
const TOP = 16, LEDGE = lake.SPIEGELSEE_LEDGES;
const inLedge = (p) => LEDGE.some(([from, to]) => p.every((n, i) => n >= from[i] && n <= to[i]));

/** Fingerabdruck einer geladenen Welt, ohne die Zellen, die sich am Spiegelsee ändern dürfen. */
function print(state) {
  const { world, places } = worldOf(state);
  const at = places.find(({ place }) => place.id === 'spiegelsee');
  const free = (x, y, z) => {
    if (!at) return false;
    const p = [x, y, z].map((n, i) => n - at.origin[i]);
    return inLedge(p) || (p[0] >= 0 && p[0] < 25 && p[2] >= 0 && p[2] < 29 && p[1] >= TOP && p[1] < 22);
  };
  const { min, max } = state.bounds;
  let h = 0x811c9dc5;
  for (let y = min[1]; y < max[1]; y++) for (let z = min[2]; z < max[2]; z++) for (let x = min[0]; x < max[0]; x++) {
    h = Math.imul(h ^ (free(x, y, z) ? 0xffff : world.getIndex(x, y, z)), 0x01000193);
  }
  return { cells: h >>> 0, places: places.map(({ origin, place }) => `${place.id}@${origin}`).join(' ') };
}
const PRINTS = JSON.parse(fs.readFileSync(path.join(SAVES, 'k24-zellen.json'), 'utf8'));
const NAMES = fs.readdirSync(SAVES).filter((f) => f.endsWith('.glimmertal.world')).map((f) => f.replace('.glimmertal.world', ''));

test('W4: jede Musterwelt ist außerhalb des Spiegelsees Zelle für Zelle wie im Code vor k24', () => {
  assert.deepEqual(Object.keys(PRINTS.worlds).sort(), [...NAMES].sort());
  for (const name of NAMES) assert.deepEqual(print(open(name)), PRINTS.worlds[name], name);
});

test('W1/W4: am Spiegelsee stehen in alten Welten die Simse, darüber ist frei, eigene Blöcke bleiben', () => {
  for (const name of NAMES) {
    const state = open(name), { world, places } = worldOf(state);
    const at = places.find(({ place }) => place.id === 'spiegelsee');
    if (!at) continue;
    const own = new Map(state.blockEdits.map(({ pos, blockId }) => [pos.join(), blockId]));
    assert.equal(at.place.size[1], 22, name);
    for (let y = TOP; y < 22; y++) for (let z = 0; z < 29; z++) for (let x = 0; x < 25; x++) {
      const p = [x, y, z].map((n, i) => n + at.origin[i]);
      assert.equal(world.getBlock(...p), own.get(p.join()) ?? 'block.air', `${name} ${p}`);
    }
    for (const [from, to] of LEDGE) for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) {
      const p = [from[0], y, z].map((n, i) => n + at.origin[i]);
      assert.equal(world.getBlock(...p), own.get(p.join()) ?? 'block.cobble', `${name} ${p}`);
    }
  }
});

test('W4: Platzsuche ohne gespeicherten Ursprung wie bisher, volle Höhe nur mit freiem Himmel', () => {
  const base = open('lindhain-0.7');
  assert.equal(base.records.storyPlace, undefined, 'ohne gespeicherten Ursprung');
  const see = (state) => regionPlacements(state, storyPlacement(state)).find(({ place }) => place.id === 'spiegelsee');
  assert.deepEqual([see(base).origin, see(base).place.size], [[-12, 12, 32], [25, 22, 29]]);
  // eigene Blöcke knapp über den alten Maßen: Der Ort bleibt, wo ihn 1.1 hingelegt hätte
  const high = structuredClone(base);
  high.blockEdits.push({ pos: [0, 30, 40], blockId: 'block.plank' });
  assert.deepEqual([see(high).origin, see(high).place], [[-12, 12, 32], lake.default]);
  assert.equal(worldOf(high).world.getBlock(0, 30, 40), 'block.plank');
  // gespeichert unter der Weltdecke: 16 hoch passt, 22 nicht. Er bleibt dort und niedrig
  const saved = open('tal-mitte-1.1');
  saved.records.storyPlace.spiegelsee = { origin: [-12, 46, 32] };
  assert.deepEqual([see(saved).origin, see(saved).place], [[-12, 46, 32], lake.spiegelseeLow]);
  // ein anderer Ort liegt über dem See: niedrig, und dessen Zellen bleiben ganz
  const stacked = open('tal-mitte-1.1');
  stacked.records.storyPlace.daemmermoor = { origin: [-12, 28, 32] };
  assert.equal(see(stacked).place, lake.spiegelseeLow);
  const moor = REGIONS.find(({ place }) => place.id === 'daemmermoor').place;
  const world = createWorld({ meta: stacked, places: settingOf(stacked).places, blocks });
  for (const [x, y, z, i] of moor.cells) assert.equal(world.getBlock(x - 12, y + 28, z + 32), moor.palette[i]);
});

test('W1: niedriger und hoher Spiegelsee sind gültige Orte und unterscheiden sich nur in Luft', () => {
  for (const place of [lake.default, lake.spiegelseeLow]) assert.deepEqual(validatePlace(place, blocks), place);
  const low = new Set(lake.spiegelseeLow.cells.map(String));
  const more = lake.default.cells.filter((cell) => !low.has(String(cell)));
  assert.equal(more.length, 25 * 6 * 29);
  assert.ok(more.every(([, y, , i]) => y >= TOP && i === 0));
});

test('W1: Wer beim Update auf einem neuen Sims steht, bekommt Luft und schwimmt heraus', () => {
  const state = open('tal-mitte-1.1');
  const [origin] = settingOf(state).regions.filter(({ place }) => place.id === 'spiegelsee').map((r) => r.origin);
  assert.equal(liftOf(state, { steps: [w1] }).blocks.length, 0, 'niemand dort: nichts zu tun');
  const [a, b] = Object.keys(state.actors).sort();
  const spot = LEDGE[0][0].map((n, i) => n + origin[i]);
  state.actors[a].pos = [spot[0] + 0.5, spot[1], spot[2] + 4.5];
  state.actors[b].pos = [spot[0] + 1.2, spot[1] + 1.3, spot[2] + 9.9];      // nur mit der Schulter, über zwei Zellen hinweg
  state.blockEdits.push({ pos: [spot[0], spot[1] + 1, spot[2] + 4], blockId: 'block.air' });
  state.blockEdits.sort((p, q) => p.pos[1] - q.pos[1] || p.pos[2] - q.pos[2] || p.pos[0] - q.pos[0]);
  const { delta, state: after } = rehearseLift(state, { validate, steps: [w1] });
  const { world, places } = worldOf(after);
  const stuck = (pos, w = world) => { for (const y of [0, 1, 1.79]) for (const x of [-0.29, 0.29]) for (const z of [-0.29, 0.29]) if (solidAt(w, Math.floor(pos[0] + x), Math.floor(pos[1] + y), Math.floor(pos[2] + z))) return true; return false; };
  for (const id of [a, b]) {
    assert.ok(stuck(state.actors[id].pos, worldOf(state).world), 'ohne den Schritt im Stein');
    assert.ok(!stuck(after.actors[id].pos), 'danach frei');
  }
  assert.ok(delta.blocks.every(({ pos, blockId }) => blockId === 'block.air' && inLedge(pos.map((n, i) => n - origin[i]))));
  assert.ok(!delta.blocks.some(({ pos }) => pos.join() === [spot[0], spot[1] + 1, spot[2] + 4].join()), 'eigene Änderung bleibt unberührt');
  assert.equal(liftOf(after, { steps: [w1] }), null, 'ein zweites Mal ändert nichts');
  const wet = M.wetOf(waterOf({ world, places }));
  const out = move(world, wet, after.actors[a].pos, (i) => ({ jump: true, forward: 1, yaw: i < 25 ? 0 : Math.PI / 2 }), 100);
  assert.ok(out[1] >= 20 && out[0] < spot[0], `am Ufer: ${out}`);
  assert.deepEqual(applyDelta(state, delta), after);
});

// ---------- W4/W8 · Generator 3 ----------
const SEEDS = Array.from({ length: 60 }, (_, i) => (Math.imul(i + 1, 0x9e3779b1) ^ 0x5bd1e995) >>> 0);
const metaOf = (seed, generator = 3) => ({ seed, generator, bounds: WORLD.bounds });
const allChunks = (m) => { const out = []; for (let cy = 0; cy < 4; cy++) for (let cz = -6; cz < 6; cz++) for (let cx = -6; cx < 6; cx++) out.push(T.generateChunk(m, [cx, cy, cz], blocks)); return out; };

test('W4: Prüfsummen. Generator 2 wie im Code vor k24, Generator 3 bleibt ab der Auslieferung so', () => {
  const sums = {
    2: [193550413, 774709889, 2923957988, 4260272309],           // gerechnet mit dem Code vor k24 (Commit 01c7df17)
    3: [2070659648, 3211008318, 3516511748, 1976692005],
  };
  for (const generator of [2, 3]) {
    const got = [20261202, 7, 99, 0xfedcba98].map((seed) => { let h = 0x811c9dc5; for (const c of allChunks(metaOf(seed, generator))) for (const v of c) h = Math.imul(h ^ v, 0x01000193); return h >>> 0; });
    assert.deepEqual(got, sums[generator], `Generator ${generator}`);
  }
});

test('W4: Generator 3 lässt See und Berg frei, ringsum steigt das Gelände höchstens einen Block je Schritt', () => {
  const boxes = [[-12, 32, 12, 60, 19], [13, 32, 38, 59, 25]];
  for (const seed of SEEDS) for (let z = 20; z <= 72; z++) for (let x = -24; x <= 50; x++) {
    const h = T.terrainHeight(metaOf(seed), x, z);
    for (const [x0, z0, x1, z1, top] of boxes) {
      const away = Math.max(x0 - x, 0, x - x1, z0 - z, z - z1);
      if (away && keepDistance(x, z) === 0) continue;             // eine andere Ortsfläche mit eigenem Gelände
      if (away === 0 || (away < 12 && keepDistance(x, z) < 12)) assert.ok(h <= top + away, `Startwert ${seed}: ${h} bei (${x},${z}), ${away} vor dem Ort`);
    }
  }
});

test('W4: Generator 3 hält Bäume 2 und Höhlen 8 Blöcke vom Weltrand, Höhlen kreuzen die Hofhöhle nicht', () => {
  const log = blocks.index['block.log'];
  const ruins = [], caves = [];
  let short = 0;
  for (const seed of SEEDS) {
    const m = metaOf(seed), { home, ...sites } = T.wildSites(m);
    ruins.push(sites.ruins.length); caves.push(sites.caves.length);
    const [cx, cz] = [home.cave.x, home.cave.z];
    for (const c of sites.caves) {
      if (c.x === cx && c.z === cz) continue;
      for (const [x, , z] of c.points.slice(1)) {
        assert.ok(Math.min(x, z) >= -88 && Math.max(x, z) <= 87, `Startwert ${seed}: Gang bei (${x},${z})`);
        assert.ok(home.cave.points.every((p) => Math.max(Math.abs(p[0] - x), Math.abs(p[2] - z)) > 4), `Startwert ${seed}: Gang an der Hofhöhle`);
      }
    }
    const world = createWorld({ meta: m, blocks, cache: 2048 });
    for (let i = -96; i < 96; i++) for (const edge of [-96, -95, 94, 95]) for (const [x, z] of [[i, edge], [edge, i]]) {
      for (let y = 1; y < 60; y++) assert.notEqual(world.getIndex(x, y, z), log, `Startwert ${seed}: Stamm bei (${x},${y},${z})`);
    }
    if (sites.ruins.length < 3) short += 1;
    assert.equal(loreAt(seed, home.ruin.inscription, 3), 'inschrift.01', 'Ruine am Hof');
    assert.ok(new Set(sites.ruins.filter((r) => !r.home).map((r) => loreAt(seed, r.inscription, 3))).size >= Math.min(2, sites.ruins.length - 1));
  }
  const median = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
  assert.ok(median(ruins) >= 4 && median(caves) >= 4, `im Mittel ${median(ruins)} Ruinen und ${median(caves)} Höhlen`);
  assert.ok(short <= SEEDS.length / 10, `${short} von ${SEEDS.length} Welten mit weniger als drei Ruinen`);
});
