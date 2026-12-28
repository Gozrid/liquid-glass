// k22 · Korrekturen H1, H6, H4 und H5: Preise, Erz und Werkzeug, neue Gerichte, verdiente Rezepte — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/k22.test.mjs        Einkauf gegen Verkauf: unit/preise.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const R = await load('content/recipes.js');
const { itemDef } = await load('content/items.js');
const { WEAPONS } = await load('content/creatures.js');
const { blockTable } = await load('content/catalog.js');
const { createSimulation, baseRules } = await load('sim/actions.js');
const { craftRules } = await load('sim/crafting.js');
const { tradeRules, tradeSystem } = await load('sim/trade.js');
const { villageRules } = await load('sim/village.js');
const { tickAt } = await load('sim/clock.js');
const { createWorld } = await load('world/chunks.js');
const { moveBody, BODY, raycast } = await load('world/collision.js');
const { oreText } = await load('ui/item-info.js');

const blocks = blockTable();
const physics = { moveBody, BODY, raycast };
const RULES = { ...baseRules, ...craftRules, ...tradeRules, ...villageRules };
const BOUNDS = { min: [-16, 0, -16], max: [48, 32, 48] };

/** Prüffeld: Steinboden 12 × 12, darauf extra = [[x, y, z, blockId]…] als gewachsene Blöcke des Orts id. */
function start({ id = 'probe-k22', extra = [], records = {}, systems = [], config = {}, tick = tickAt(1, 8) } = {}) {
  const palette = [...new Set(['block.air', 'block.stone', ...extra.map((c) => c[3])])];
  const cells = Array.from({ length: 144 }, (_, i) => [i % 12, 0, Math.floor(i / 12), 1]);
  cells.push(...extra.map(([x, y, z, b]) => [x, y, z, palette.indexOf(b)]));
  const places = [{ origin: [0, 0, 0], place: { format: 1, id, name: 'Prüffeld', size: [12, 6, 12], palette, cells, anchors: [] } }];
  const actors = Object.fromEntries([['a', [3.5, 1, 3.5]], ['b', [2.5, 1, 2.5]]].map(([who, pos], i) => [who, { id: who, slot: i + 1, pos, yaw: 0, pitch: 0 }]));
  const cp = { format: 1, generator: 0, worldId: 'w-k22', seed: 7, bounds: BOUNDS, rev: 0, places, blockEdits: [], actors, clock: { tick }, records: structuredClone(records), lastActions: {} };
  const world = createWorld({ meta: { seed: 7, generator: 0, bounds: BOUNDS }, places, blocks, edits: [] });
  const sim = createSimulation({ world, state: cp, rules: RULES, config: { reach: 5, tickRate: 20, ...config }, physics, blocks, systems });
  const n = {};
  return {
    sim, world, state: () => sim.readState(), inv: (who) => sim.readState().records.inventory?.[who]?.items ?? {},
    act: (actorId, kind, payload) => sim.submitAction({ actorId, actionId: (n[actorId] = (n[actorId] ?? 0) + 1), kind, payload }).result.reason ?? 'ok',
  };
}
const bag = (items, more = {}) => ({ inventory: { a: { items } }, ...more });

// ---------- H1 ----------
const ORES = ['block.ore_copper', 'block.ore_iron', 'block.ore_glimmer'];
const PICKS = [null, ...R.TIERS];
const NEED = { 'block.ore_copper': 0, 'block.ore_iron': 2, 'block.ore_glimmer': 3 };      // kleinste Stufe in PICKS
const ORE_AT = [5, 1, 3];

test('H1 · jedes Erz mit jeder Spitzhacke: Eisen ab Kupfer, Glimmer ab Eisen, abgelehnt ändert sich nichts', () => {
  for (const ore of ORES) for (const [stage, tier] of PICKS.entries()) {
    const items = tier ? { [`item.tool.pick.${tier}`]: 1 } : {};
    const g = start({ extra: [[...ORE_AT, ore]], records: bag(items) });
    const allowed = stage >= NEED[ore];
    assert.equal(g.act('a', 'block.remove', { pos: ORE_AT }), allowed ? 'ok' : 'no_tool', `${ore} mit ${tier ?? 'der Hand'}`);
    assert.equal(g.world.getBlock(...ORE_AT), allowed ? 'block.air' : ore);
    assert.equal(g.inv('a')[ore] ?? 0, allowed ? 1 : 0);
    if (!allowed) assert.equal(g.state().records.energy, undefined, 'keine Kraft verloren');
  }
});

test('H1 · die beste Spitzhacke im Inventar zählt, die der anderen nicht, eine Axt hilft nicht', () => {
  const extra = [[...ORE_AT, 'block.ore_glimmer']];
  const dig = (inventory) => start({ extra, records: { inventory } }).act('a', 'block.remove', { pos: ORE_AT });
  assert.equal(dig({ a: { items: { 'item.tool.pick.wood': 1, 'item.tool.pick.iron': 1 } } }), 'ok');
  assert.equal(dig({ a: { items: { 'item.tool.axe.glimmer': 1, 'item.tool.hoe.glimmer': 1 } } }), 'no_tool');
  assert.equal(dig({ a: { items: {} }, b: { items: { 'item.tool.pick.glimmer': 1 } } }), 'no_tool');
});

test('H1 · Ausnahmen: selbst gesetztes Erz und jedes Erz im Ort Kammgebirge', () => {
  for (const ore of ORES) {
    const g = start({ records: bag({ [ore]: 1 }) });
    assert.equal(g.act('a', 'block.set', { pos: ORE_AT, blockId: ore }), 'ok');
    assert.equal(g.act('a', 'block.remove', { pos: ORE_AT }), 'ok', `${ore} selbst gesetzt`);
    assert.equal(start({ id: 'kammgebirge', extra: [[...ORE_AT, ore]] }).act('a', 'block.remove', { pos: ORE_AT }), 'ok', `${ore} im Kammgebirge`);
  }
});

test('H1 · der Satz im HUD nennt die Spitzhacke', () => {
  assert.equal(oreText('block.ore_iron'), 'Dafür braucht ihr eine Kupferspitzhacke.');
  assert.equal(oreText('block.ore_glimmer'), 'Dafür braucht ihr eine Eisenspitzhacke.');
  for (const id of ['block.ore_copper', 'block.stone', 'block.air', 'toString']) assert.equal(oreText(id), '');
});

test('H1 · Waffen sind unverkäuflich, Barren billiger, was schon in der Kiste liegt, bleibt und kommt zurück', () => {
  const crate = [5, 1, 2];
  const staff = 'item.weapon.staff';
  for (const { id } of WEAPONS) assert.equal(itemDef(id).sell, undefined, id);
  assert.deepEqual(['item.glimmer.funke', 'item.ingot.copper', 'item.ingot.iron', 'item.ingot.glimmer'].map((id) => itemDef(id).sell), [12, 30, 40, 100]);
  const g = start({
    extra: [[...crate, 'block.crate']], systems: [tradeSystem],
    records: bag({ [staff]: 1 }, { shipping: { main: { items: { [staff]: 2, 'item.ingot.iron': 1 } } }, purse: { main: { coins: 5 } }, calendar: { main: { day: 2 } }, tradeday: { main: { day: 1 } } }),
  });
  assert.equal(g.act('a', 'ship.put', { pos: crate, itemId: staff, count: 1 }), 'not_for_sale');
  g.sim.step(1 / 20, {});
  assert.deepEqual(g.state().records.purse.main, { coins: 45 }, 'nur der Barren ist verkauft');
  assert.deepEqual(g.state().records.shipping.main.items, { [staff]: 2 });
  assert.equal(g.act('a', 'ship.take', { pos: crate, itemId: staff, count: 2 }), 'ok');
  assert.equal(g.inv('a')[staff], 3);
});
