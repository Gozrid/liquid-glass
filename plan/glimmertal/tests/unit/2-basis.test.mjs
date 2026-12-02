// 2 · Basis-Commit der Phase 2 (technik.md 11.1): Blöcke des Hofs, zusammengestellte Gegenstände, Werkzeugtabelle.
//   node --test plan/glimmertal/tests/unit/2-basis.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const B = await import(mod('glimmer/content/blocks.js'));
const I = await import(mod('glimmer/content/items.js'));
const F = await import(mod('glimmer/content/farm.js'));
const R = await import(mod('glimmer/content/recipes.js'));

const HOF = ['water', 'dirt', 'sand', 'gravel', 'log', 'cobble', 'brick', 'roof', 'thatch', 'hay', 'leaves', 'glass', 'fence', 'ore_copper', 'ore_iron',
  'bed', 'crate', 'trough', 'hive', 'table', 'workbench', 'oven', 'stove', 'forge', 'loom', 'barrel'];

test('Blöcke des Hofs: Index 8 bis 33 in fester Reihenfolge, Stil gleich Kennung', () => {
  const blocks = B.createBlocks();
  assert.equal(blocks.list.length, 34);
  assert.deepEqual(blocks.list.slice(0, 8).map((b) => b.id), ['block.air', 'block.grass', 'block.stone', 'block.plank', 'block.lantern', 'block.soil', 'block.soil_sown', 'block.seeds'], 'bestehende Indizes bleiben');
  assert.deepEqual(blocks.list.slice(8).map((b) => b.id), HOF.map((n) => `block.${n}`));
  for (const name of HOF) {
    const def = blocks.list[blocks.index[`block.${name}`]];
    assert.equal(def.style, name, name);
    assert.ok(def.name && def.name !== def.id && Array.isArray(def.color), name);
  }
  assert.equal(new Set(blocks.list.map((b) => b.name)).size, blocks.list.length, 'jeder Block hat einen eigenen Namen');
});

test('Wasser ist die dauerhafte Quelle: nicht fest, durchscheinend, nicht abbaubar', () => {
  const blocks = B.createBlocks();
  const water = blocks.list[blocks.index['block.water']];
  assert.deepEqual([water.solid, water.transparent, water.lightThrough, water.breakable, water.light], [false, true, true, false, 0]);
  for (const name of ['leaves', 'glass', 'fence']) {
    const def = blocks.list[blocks.index[`block.${name}`]];
    assert.deepEqual([def.solid, def.transparent, def.lightThrough, def.breakable], [true, true, true, true], name);
  }
  for (const name of HOF.filter((n) => !['water', 'leaves', 'glass', 'fence'].includes(n))) {
    const def = blocks.list[blocks.index[`block.${name}`]];
    assert.deepEqual([def.solid, def.transparent, def.lightThrough, def.breakable], [true, false, false, true], name);
  }
});

test('Gegenstände: eine Tabelle aus drei Listen, Kennungen eindeutig, Arten bekannt', () => {
  assert.deepEqual(I.ITEMS.map((i) => i.id), [...I.BASE_ITEMS, ...F.FARM_ITEMS, ...R.GOODS].map((i) => i.id));
  assert.equal(new Set(I.ITEMS.map((i) => i.id)).size, I.ITEMS.length, 'jede Kennung genau einmal');
  const blocks = B.createBlocks();
  for (const item of I.ITEMS) {
    assert.match(item.id, /^item\.[a-z0-9_.]+$/, item.id);
    assert.ok(I.ITEM_KINDS.includes(item.kind), `${item.id}: kind ${item.kind}`);
    assert.ok(typeof item.name === 'string' && item.name.length > 0 && item.name.length <= 24, item.id);
    assert.ok(Array.isArray(item.color) && item.color.length === 3 && item.color.every((v) => Number.isInteger(v) && v >= 0 && v <= 255), item.id);
    for (const key of ['sell', 'buy', 'energy']) if (key in item) assert.ok(Number.isInteger(item[key]) && item[key] > 0, `${item.id}.${key}`);
    assert.ok(Object.isFrozen(item), item.id);
    assert.equal(I.itemDef(item.id), item);
    assert.equal(blocks.index[item.id], undefined, `${item.id} ist kein Block`);
  }
  assert.equal(F.FARM_ITEMS[0].id, 'item.seed.carrot');
  assert.equal(F.FARM_ITEMS[0].kind, 'seed');
});

test('Werkzeuge: zwei Arten in vier Stufen, toolOf nimmt das beste', () => {
  assert.deepEqual(R.TIERS, ['wood', 'copper', 'iron', 'glimmer']);
  assert.deepEqual(R.TOOLS.map((t) => t.id), [...R.TIERS.map((t) => `item.tool.hoe.${t}`), ...R.TIERS.map((t) => `item.tool.can.${t}`)]);
  assert.deepEqual(R.TOOLS.filter((t) => t.kind === 'hoe').map((t) => [t.energy, t.power]), [[3, 1], [2, 1], [2, 1], [1, 1]]);
  assert.deepEqual(R.TOOLS.filter((t) => t.kind === 'can').map((t) => [t.energy, t.power]), [[1, 10], [1, 20], [1, 40], [1, 80]]);
  for (const tool of R.TOOLS) assert.equal(I.itemDef(tool.id)?.kind, 'tool', tool.id);
  assert.equal(R.toolOf({ items: {} }, 'hoe'), null);
  assert.equal(R.toolOf(null, 'hoe'), null);
  assert.equal(R.toolOf({ items: { 'item.tool.hoe.wood': 1 } }, 'can'), null);
  assert.equal(R.toolOf({ items: { 'item.tool.can.wood': 1, 'item.tool.can.iron': 1, 'item.tool.hoe.glimmer': 1 } }, 'can').id, 'item.tool.can.iron');
  assert.equal(R.toolOf({ items: { 'item.tool.hoe.copper': 0, 'item.tool.hoe.wood': 2 } }, 'hoe').id, 'item.tool.hoe.wood');
});
