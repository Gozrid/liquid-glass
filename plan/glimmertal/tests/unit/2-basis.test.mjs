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
  assert.deepEqual(blocks.list.slice(0, 8).map((b) => b.id), ['block.air', 'block.grass', 'block.stone', 'block.plank', 'block.lantern', 'block.soil', 'block.soil_sown', 'block.seeds'], 'bestehende Indizes bleiben');
  assert.deepEqual(blocks.list.slice(8, 34).map((b) => b.id), HOF.map((n) => `block.${n}`));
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
  // 7G hängt Spitzhacke und Axt an (technik.md 16.5): Die beiden Arten des Basis-Commits stehen unverändert vorn.
  assert.deepEqual(R.TOOLS.slice(0, 8).map((t) => t.id), [...R.TIERS.map((t) => `item.tool.hoe.${t}`), ...R.TIERS.map((t) => `item.tool.can.${t}`)]);
  assert.deepEqual(R.TOOLS.filter((t) => t.kind === 'hoe').map((t) => [t.energy, t.power]), [[3, 1], [2, 1], [2, 3], [1, 9]]);   // Felder je Schlag: Korrekturen H11
  assert.deepEqual(R.TOOLS.filter((t) => t.kind === 'can').map((t) => [t.energy, t.power]), [[1, 10], [1, 20], [1, 40], [1, 80]]);
  for (const tool of R.TOOLS) assert.equal(I.itemDef(tool.id)?.kind, 'tool', tool.id);
  assert.equal(R.toolOf({ items: {} }, 'hoe'), null);
  assert.equal(R.toolOf(null, 'hoe'), null);
  assert.equal(R.toolOf({ items: { 'item.tool.hoe.wood': 1 } }, 'can'), null);
  assert.equal(R.toolOf({ items: { 'item.tool.can.wood': 1, 'item.tool.can.iron': 1, 'item.tool.hoe.glimmer': 1 } }, 'can').id, 'item.tool.can.iron');
  assert.equal(R.toolOf({ items: { 'item.tool.hoe.copper': 0, 'item.tool.hoe.wood': 2 } }, 'hoe').id, 'item.tool.hoe.wood');
});

const C = await import(mod('glimmer/sim/clock.js'));
const { WORLD, blockTable } = await import(mod('glimmer/content/catalog.js'));

test('Kalender: vier Jahreszeiten zu 14 Tagen, Tag 1 ist der 1. Frühling im Jahr 1', () => {
  assert.deepEqual(C.SEASONS, ['spring', 'summer', 'autumn', 'winter']);
  assert.equal(C.YEAR_DAYS, 56);
  assert.deepEqual(C.calendarOf(1), { year: 1, season: 'spring', seasonIndex: 0, dayOfSeason: 1, dayOfYear: 1 });
  assert.deepEqual(C.calendarOf(14), { year: 1, season: 'spring', seasonIndex: 0, dayOfSeason: 14, dayOfYear: 14 });
  assert.deepEqual(C.calendarOf(15), { year: 1, season: 'summer', seasonIndex: 1, dayOfSeason: 1, dayOfYear: 15 });
  assert.deepEqual(C.calendarOf(56), { year: 1, season: 'winter', seasonIndex: 3, dayOfSeason: 14, dayOfYear: 56 });
  assert.deepEqual(C.calendarOf(57), { year: 2, season: 'spring', seasonIndex: 0, dayOfSeason: 1, dayOfYear: 1 });
  assert.throws(() => C.calendarOf(0), RangeError);
  assert.equal(C.dayOf({ clock: { tick: C.tickAt(3, 9) } }), 3);
});

test('Energie: ohne Datensatz voll, spend lehnt bei zu wenig ab, restore füllt bis max', () => {
  const state = { records: { energy: { a: { value: 4, max: 100 } } } };
  assert.deepEqual(C.energyOf(state, 'a'), { value: 4, max: 100 });
  assert.deepEqual(C.energyOf(state, 'b'), { value: 100, max: 100 });
  assert.deepEqual(C.energyOf({}, 'a'), { value: 100, max: 100 });
  assert.deepEqual(C.spend(state, 'a', 3), { collection: 'energy', id: 'a', value: { value: 1, max: 100 } });
  assert.equal(C.spend(state, 'a', 5), null);
  assert.deepEqual(C.spend(state, 'b', 100).value, { value: 0, max: 100 });
  assert.deepEqual(C.restore(state, 'a', 30).value, { value: 34, max: 100 });
  assert.deepEqual(C.restore(state, 'a', 500).value, { value: 100, max: 100 });
  assert.deepEqual(state.records.energy.a, { value: 4, max: 100 }, 'die Eingabe bleibt unverändert');
});

test('Ausstattung des Hofs: alles darin ist ein bekannter Block oder Gegenstand', () => {
  const blocks = blockTable();
  for (const group of [WORLD.kit.each, WORLD.kit.shared]) {
    for (const [id, n] of Object.entries(group)) {
      assert.ok(I.knownItem(blocks, id), id);
      assert.ok(Number.isInteger(n) && n > 0, id);
    }
  }
  assert.equal(WORLD.kit.coins, 100);
  assert.ok(R.toolOf({ items: WORLD.kit.each }, 'hoe') && R.toolOf({ items: WORLD.kit.each }, 'can'));
});

test('Neue Welt: beginnt auf aktuellem Inhaltsstand mit Ausstattung je Figur, Münzen und Tagesdatensätzen und braucht kein Heben', async () => {
  const C = await import(mod('glimmer/content/catalog.js'));
  const S = await import(mod('glimmer/state.js'));
  const M = await import(mod('glimmer/save/migrations.js'));
  const K = await import(mod('glimmer/save/codec.js'));
  const { validatePlace } = await import(mod('glimmer/place-format.js'));
  const { inventoryOf } = await import(mod('glimmer/sim/inventory.js'));
  const { energyOf, dayOf } = await import(mod('glimmer/sim/clock.js'));
  assert.equal(C.WORLD.content, M.CONTENT, 'der Katalog nennt den aktuellen Inhaltsstand');

  const start = C.worldStart();
  assert.deepEqual(start.startItems, { ...C.WORLD.startItems, ...C.WORLD.kit.each });
  assert.deepEqual(start.bar, [...C.HOTBAR, ...Object.keys(C.WORLD.kit.each), null, null]);
  assert.deepEqual(start.records, { purse: { main: { coins: 100 } }, calendar: { main: { day: 1 } }, farmday: { main: { day: 1 } }, tradeday: { main: { day: 1 } } });
  assert.deepEqual(C.worldStart({ without: ['item.seed.carrot'] }).bar.filter(Boolean).length, 6, 'ohne die Saat: vier Blöcke, Hacke, Kanne');

  const blocks = C.blockTable();
  const cp = S.newWorld({ generator: C.WORLD.generator, bounds: C.WORLD.bounds, places: C.worldPlaces(), ...start, name: 'Neu' });
  K.validateWorld(cp, { blocks, validatePlace });
  assert.deepEqual(cp.records.world.info, { name: 'Neu', content: M.CONTENT });
  assert.equal(M.contentOf(cp), M.CONTENT);
  assert.equal(M.upgradeContent(cp, { patches: [], kit: C.WORLD.kit, getBlock: () => 'block.air' }), null, 'nichts zu heben');
  assert.equal(dayOf(cp), 1);
  for (const id of Object.keys(cp.actors)) {
    assert.deepEqual(inventoryOf(cp, id).items, start.startItems);
    assert.deepEqual(energyOf(cp, id), { value: 100, max: 100 }, 'volle Kraft ohne eigenen Datensatz');
  }
  // Ohne Namen heißt eine Welt mit Inhaltsstand 'Glimmertal' (validateWorld verlangt einen Namen in info)
  const plainWorld = S.newWorld({ generator: C.WORLD.generator, bounds: C.WORLD.bounds, places: C.worldPlaces(), ...start });
  assert.deepEqual(plainWorld.records.world.info, { name: 'Glimmertal', content: M.CONTENT });
  K.validateWorld(plainWorld, { blocks, validatePlace });
});
