import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { CHEST_BLOCK, createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { chestPlanUnlocked, recipeLock } = await import(mod('glimmer/content/recipes.js'));
const { baseRules, createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { craftRules } = await import(mod('glimmer/sim/crafting.js'));
const { chestRules, tradeRules } = await import(mod('glimmer/sim/trade.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { BODY, moveBody, raycast } = await import(mod('glimmer/world/collision.js'));
const { encodeWorld, decodeWorld } = await import(mod('glimmer/save/codec.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { applyDeltas, hashState } = await import(mod('glimmer/state.js'));

const plank = 'block.plank';
const seed = 'item.seed.carrot';
const recipeId = 'recipe.chest';
const bench = [2, 1, 2];
const chestA = [3, 1, 2];
const chestB = [4, 1, 2];
const crate = [5, 1, 2];
const actor = (id, slot, pos) => ({ id, slot, pos, yaw: 0, pitch: 0 });
const meta = { seed: 1, generator: 0, bounds: { min: [0, 0, 0], max: [24, 16, 24] } };
const blocks = createBlocks();

function host({ records = {}, edits = [] } = {}) {
  const cp = {
    ...meta, format: 1, worldId: 'w-3m', rev: 0, places: [], clock: { tick: 0 },
    blockEdits: [{ pos: bench, blockId: 'block.workbench' }, { pos: crate, blockId: 'block.crate' }, ...edits],
    actors: { a: actor('a', 1, [2.5, 1, 0.5]), b: actor('b', 2, [4.5, 1, 0.5]) },
    records: { inventory: { a: { items: { [plank]: 20, [seed]: 6 } }, b: { items: { [plank]: 5 } } }, ...records },
    lastActions: {},
  };
  const makeWorld = () => createWorld({ meta, blocks, edits: cp.blockEdits });
  const world = makeWorld();
  const options = { state: cp, blocks, physics: { BODY, moveBody, raycast },
    rules: { ...baseRules, ...craftRules, ...tradeRules, ...chestRules } };
  const sim = createSimulation({ ...options, world });
  const deltas = [];
  const ids = { a: 0, b: 0 };
  const act = (who, kind, payload, expected = null) => {
    const { result, delta } = sim.submitAction({ actorId: who, actionId: ++ids[who], kind, payload });
    assert.equal(result.reason, expected, `${who} ${kind} ${JSON.stringify(payload)}`);
    if (delta) deltas.push(delta);
    return delta;
  };
  return { act, cp, world, deltas, sim, guest: () => createSimulation({ ...options, world: makeWorld() }) };
}

test('Bauplan fehlt in alten Welten und wird für beide über Heddas Ruf oder Auftrag freigeschaltet', () => {
  const locked = host();
  locked.act('a', 'craft.make', { pos: bench, recipeId }, 'recipe_locked');
  assert.equal(locked.sim.readState().records.inventory.a.items[plank], 20);
  assert.equal(blocks.index[CHEST_BLOCK], 34);
  assert.match(recipeLock(recipeId, {}), /Ruf 3.*Hedda.*Auftrag/);
  assert.equal(chestPlanUnlocked({ villageReputation: { hedda: { value: 2 } } }), false);
  assert.equal(chestPlanUnlocked({ villageReputation: { hedda: { value: '3' } } }), false);
  for (const records of [{ villageReputation: { hedda: { value: 3 } } }, { villageQuest: { hedda: { stage: 'completed', day: 1 } } }]) {
    const h = host({ records });
    assert.equal(recipeLock(recipeId, records), '');
    h.act('b', 'craft.make', { pos: bench, recipeId }, 'no_material');
    h.act('a', 'craft.make', { pos: crate, recipeId }, 'no_station');
    h.act('a', 'craft.make', { pos: bench, recipeId, count: 2 });
    assert.deepEqual(h.sim.readState().records.inventory.a.items, { [CHEST_BLOCK]: 2, [plank]: 8, [seed]: 6 });
  }
});

test('Zwei Zellen, gemeinsame atomare Ein- und Auslagerung, konkurrierende Entnahmen und Weltrundlauf', async () => {
  const h = host({ records: { villageQuest: { hedda: { stage: 'completed', day: 1 } } } });
  h.act('a', 'craft.make', { pos: bench, recipeId, count: 2 });
  for (const pos of [chestA, chestB]) h.act('a', 'block.set', { pos, blockId: CHEST_BLOCK });
  const put = h.act('a', 'chest.put', { pos: chestA, itemId: seed, count: 5 });
  assert.deepEqual(put.records.filter(({ collection }) => ['chest', 'inventory'].includes(collection)).map(({ collection }) => collection).sort(), ['chest', 'inventory']);
  h.act('b', 'chest.take', { pos: chestB, itemId: seed, count: 1 }, 'no_material');
  h.act('b', 'chest.put', { pos: chestB, itemId: plank, count: 2 });
  h.act('a', 'chest.take', { pos: chestB, itemId: plank, count: 1 });
  h.act('b', 'chest.take', { pos: chestA, itemId: seed, count: 4 });
  h.act('a', 'chest.take', { pos: chestA, itemId: seed, count: 2 }, 'no_material');
  const data = h.sim.readState();
  assert.deepEqual(data.records.chest, { [chestA.join(',')]: { items: { [seed]: 1 } }, [chestB.join(',')]: { items: { [plank]: 1 } } });
  assert.equal(data.records.inventory.b.items[seed], 4);
  const guest = h.guest();
  for (const delta of h.deltas) assert.equal(guest.applyDelta(delta).applied, true);
  const digest = await hashState(data);
  assert.equal(await hashState(guest.readState()), digest);
  assert.equal(await hashState(applyDeltas(h.cp, h.deltas)), digest);
  assert.equal(await hashState(decodeWorld(encodeWorld(data), { blocks, validatePlace })), digest);
});

test('Belegte Truhe bleibt gegen Abbauen, Überschreiben und Bauvorschläge geschützt, leere Truhe ist bewegbar', () => {
  const key = chestA.join(',');
  const h = host({ edits: [{ pos: chestA, blockId: CHEST_BLOCK }],
    records: { ghost: { [key]: { pos: chestA, blockId: plank, by: 'a' } } } });
  h.act('a', 'chest.put', { pos: chestA, itemId: seed, count: 2 });
  h.act('a', 'block.remove', { pos: chestA }, 'chest_not_empty');
  h.act('a', 'block.set', { pos: chestA, blockId: plank }, 'occupied');
  h.act('a', 'ghost.set', { pos: chestA, blockId: plank }, 'occupied');
  h.act('b', 'ghost.accept', { pos: chestA }, 'occupied');
  h.act('b', 'ghost.accept', { all: true });
  assert.equal(h.world.getBlock(...chestA), CHEST_BLOCK);
  assert.deepEqual(h.sim.readState().records.chest[key].items, { [seed]: 2 });
  assert.equal(h.sim.readState().records.ghost?.[key], undefined);
  h.act('b', 'chest.take', { pos: chestA, itemId: seed, count: 2 });
  assert.equal(h.sim.readState().records.chest?.[chestA.join(',')], undefined);
  h.act('b', 'block.remove', { pos: chestA });
  assert.equal(h.world.getBlock(...chestA), 'block.air');
  h.act('a', 'ghost.set', { pos: chestA, blockId: CHEST_BLOCK });
  h.act('b', 'ghost.accept', { pos: chestA });
  h.act('a', 'chest.take', { pos: chestA, itemId: seed, count: 1 }, 'no_material');
  assert.equal(h.world.getBlock(...chestA), CHEST_BLOCK);
});

test('Host prüft Zielblock, Reichweite, Artikel, sichere Mengen und trennt Versandware', () => {
  const h = host({ records: { shipping: { main: { items: { 'item.egg': 2 } } } },
    edits: [{ pos: chestA, blockId: CHEST_BLOCK }, { pos: [20, 1, 20], blockId: CHEST_BLOCK }] });
  for (const [pos, itemId, count, reason] of [
    [chestA, 'block.air', 1, 'invalid'], [chestA, 'item.fake', 1, 'invalid'],
    [chestA, plank, -1, 'invalid'], [chestA, plank, 1000, 'invalid'],
    [crate, seed, 1, 'nothing_there'], [[20, 1, 20], seed, 1, 'out_of_reach'],
    [[25, 1, 20], seed, 1, 'out_of_bounds'], [chestA, seed, 7, 'no_material'],
  ]) h.act('a', 'chest.put', { pos, itemId, count }, reason);
  h.act('a', 'ship.take', { pos: chestA, itemId: 'item.egg', count: 1 }, 'nothing_there');
  assert.deepEqual(h.sim.readState().records.shipping, { main: { items: { 'item.egg': 2 } } });
  assert.equal(h.sim.readState().records.chest, undefined);
});

test('Beim Überlauf bleibt der Bestand auf beiden Seiten erhalten', () => {
  const key = chestA.join(',');
  const h = host({ edits: [{ pos: chestA, blockId: CHEST_BLOCK }],
    records: { chest: { [key]: { items: { [plank]: Number.MAX_SAFE_INTEGER } } } } });
  h.act('a', 'chest.put', { pos: chestA, itemId: plank, count: 1 }, 'chest_full');
  assert.equal(h.sim.readState().records.chest[key].items[plank], Number.MAX_SAFE_INTEGER);
  assert.equal(h.sim.readState().records.inventory.a.items[plank], 20);
  h.act('a', 'chest.take', { pos: chestA, itemId: plank, count: 1 });
  h.act('a', 'chest.put', { pos: chestA, itemId: plank, count: 1 });
  assert.equal(h.sim.readState().records.chest[key].items[plank], Number.MAX_SAFE_INTEGER);
});
