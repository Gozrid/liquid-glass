// k26 · Leuchtbaum (P2), Herz der Krone (G17), Brunnen und Festschmuck (G15), Bauten der Bewohner (G14) — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/k26.test.mjs
// Die Umstellung alter Welten läuft an den Musterwelten tal-*-1.1 (fixtures/saves), je Eintrag nur mit dem eigenen Schritt.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';

const { applyDelta } = await import(mod('glimmer/state.js'));
const { decodeWorld, validateWorld } = await import(mod('glimmer/save/codec.js'));
const { liftOf, rehearseLift } = await import(mod('glimmer/save/lift.js'));
const { settingOf } = await import(mod('glimmer/scene/setting.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { terrainHeight } = await import(mod('glimmer/world/terrain.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const islands = await import(mod('glimmer/content/places/himmelsinseln.js'));
const { default: p2 } = await import(mod('glimmer/save/content-6/p2.js'));

const blocks = blockTable();
const codec = { blocks, validatePlace };
const validate = (state) => validateWorld(state, codec);
const read = (id) => decodeWorld(readFileSync(new URL(`../fixtures/saves/tal-${id}-1.1.glimmertal.world`, import.meta.url), 'utf8'), codec);
const add = (a, b) => a.map((n, i) => n + b[i]);
const key = (pos) => pos.join();
const def = (id) => blocks.list[blocks.index[id]];
const worldOf = (state) => createWorld({ meta: state, places: settingOf(state).places, blocks, edits: state.blockEdits });
/** Hebt mit genau diesen Schritten, geprobt wie im Spiel. → { state, world, cells: Map Zelle → Block } */
function lift(before, ...steps) {
  const out = rehearseLift(before, { validate, steps });
  return { state: out.state, world: worldOf(out.state), cells: new Map(out.delta.blocks.map(({ pos, blockId }) => [key(pos), blockId])) };
}

// ---------------------------------------------------------------------------
// P2 · Leuchtbaum
// ---------------------------------------------------------------------------
const { TRUNK, TRUNK_VEINS, CROWN_LEAVES, HIMMELSINSELN_ORIGIN } = islands;
const HEART = add(HIMMELSINSELN_ORIGIN, islands.default.anchors.find(({ id }) => id === 'herz').pos);
const trunk = TRUNK.map((cell) => add(HEART, cell));
const veins = TRUNK_VEINS.map((cell) => add(HEART, cell));

test('P2 · Der Stamm steht von der Krone bis in den Boden, Sturmplatz und Treppe bleiben frei', () => {
  assert.deepEqual(validatePlace(islands.default, blocks), islands.default);
  assert.deepEqual(HEART, [62, 54, -54]);
  const palette = new Map(islands.default.cells.map(([x, y, z, p]) => [key(add(HIMMELSINSELN_ORIGIN, [x, y, z])), islands.default.palette[p]]));
  const vein = new Set(veins.map(key));
  for (const pos of trunk) assert.equal(palette.get(key(pos)), vein.has(key(pos)) ? 'block.crown_dim' : 'block.log', key(pos));
  for (let y = 12; y <= 50; y++) assert.equal(palette.get(`62,${y},-54`), 'block.log', `Mitte auf y ${y}`);
  assert.equal(veins.length, 4 * 39, 'vier Adern auf jeder Höhe');
  assert.ok(TRUNK_VEINS.every((cell) => CROWN_LEAVES.some((leaf) => key(leaf) === key(cell))), 'die Adern leuchten mit der Krone auf');
  assert.ok(trunk.every(([x, y, z]) => y <= 50 && Math.abs(x - 62) <= 6 && Math.abs(z + 54) <= 6));
  assert.ok(trunk.every(([, y, z]) => y < 41 || z <= -51), 'nichts unter oder auf Treppe und Sturmplatz');
  for (const seed of [1, 7, 20261207, 0xffffffff]) assert.ok(terrainHeight({ seed, generator: 1 }, 62, -54) >= 12, 'der Fuß steckt im Boden');
});

test('P2 · Alte Welt vor dem Finale: Der Baum steht, die Adern schlafen, um eine Figur bleibt Platz', () => {
  assert.equal(liftOf(read('frueh'), { steps: [p2] }).blocks.length, 0, 'ohne Bauten und Figuren dort nichts zu tun');
  const early = lift(read('frueh'), p2);
  assert.ok(trunk.every((pos) => ['block.log', 'block.crown_dim'].includes(early.world.getBlock(...pos))));
  const middle = read('mitte');                                         // eine Figur steht genau am Fuß
  const { world, cells } = lift(middle, p2);
  assert.deepEqual([...new Set(cells.values())], ['block.air']);
  for (const actor of Object.values(middle.actors)) for (const dy of [0, 1]) {
    const [x, y, z] = [Math.floor(actor.pos[0]), Math.floor(actor.pos[1]) + dy, Math.floor(actor.pos[2])];
    assert.equal(def(world.getBlock(x, y, z)).solid, false, `Figur bei ${x},${y},${z} steckt nicht fest`);
  }
  assert.ok(veins.every((pos) => ['block.crown_dim', 'block.air'].includes(world.getBlock(...pos))));
});

test('P2 · Alte Welt nach dem Finale: Die Adern leuchten vom Boden bis zur Krone', () => {
  const before = read('weit');
  const own = new Set(before.blockEdits.map(({ pos }) => key(pos)));     // eigene Planken am Fuß bleiben
  const { world, cells } = lift(before, p2);
  const glowing = veins.filter((pos) => world.getBlock(...pos) === 'block.crown_glow');
  assert.ok(glowing.length >= 150, `${glowing.length} Adern leuchten`);
  assert.ok(veins.every((pos) => own.has(key(pos)) || ['block.crown_glow', 'block.air'].includes(world.getBlock(...pos))), 'keine schläft mehr');
  assert.ok([...cells].every(([, id]) => id === 'block.air' || id === 'block.crown_glow'));
});

test('P2 · Alte Welt mit eigenem Haus am Stamm: Es bleibt ganz, innen wächst kein Holz', () => {
  const before = read('frueh');
  const floor = terrainHeight(before, 62, -54) + 1;
  const house = [];
  for (let y = floor; y <= floor + 3; y++) for (let x = 60; x <= 66; x++) for (let z = -57; z <= -51; z++) {
    if (y === floor + 3 || x === 60 || x === 66 || z === -57 || z === -51) house.push({ pos: [x, y, z], blockId: 'block.plank' });
  }
  before.blockEdits.push(...house);
  before.blockEdits.sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  const { world } = lift(validate(before), p2);
  for (const { pos } of house) assert.equal(world.getBlock(...pos), 'block.plank');
  for (let y = floor; y < floor + 3; y++) for (let x = 61; x <= 65; x++) for (let z = -56; z <= -52; z++) if (y > terrainHeight(before, x, z)) assert.equal(world.getBlock(x, y, z), 'block.air', `innen ${x},${y},${z}`);
  assert.equal(world.getBlock(62, floor + 12, -54), 'block.log', 'darüber steht der Stamm');
});

test('P2 · Figur im Stamm unter der Erde und in der Herzzelle bekommt Luft', () => {
  const before = read('frueh');
  const [a, b] = Object.values(before.actors);
  a.pos = [62.5, 14, -53.5];
  b.pos = [...HEART.map((n, i) => (i === 1 ? n : n + 0.5))];
  const { world } = lift(before, p2);
  for (const pos of [[62, 14, -54], [62, 15, -54], HEART, add(HEART, [0, 1, 0])]) assert.equal(def(world.getBlock(...pos)).solid, false, key(pos));
});

// ---------------------------------------------------------------------------
// G17 · Herz der Krone
// ---------------------------------------------------------------------------
test('G17 · Das Herz ist ein leuchtender Block an der Marke, auf ihm ist kein Standplatz', async () => {
  const { travelCells } = await import(mod('glimmer/sim/story.js'));
  const heart = def('block.crown_heart');
  assert.deepEqual([heart.name, heart.solid, heart.breakable, heart.light], ['Herz der Krone', true, false, 12]);
  for (const id of ['frueh', 'mitte', 'weit']) {
    const { world } = lift(read(id), p2);
    assert.equal(world.getBlock(...HEART), 'block.crown_heart', `tal-${id}`);
    assert.equal(world.getBlock(...add(HEART, [0, 2, 0])), id === 'weit' ? 'block.crown_glow' : 'block.crown_dim', 'das Dach über dem Herz ist zu');
    for (const [, y] of travelCells((pos) => world.getBlock(...pos), blocks, HEART, 4)) assert.equal(y, HEART[1] - 1, 'gestanden wird auf der Plattform');
  }
});
