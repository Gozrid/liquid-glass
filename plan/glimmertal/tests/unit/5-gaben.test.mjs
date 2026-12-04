import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { weatherOf } = await import(mod('glimmer/content/farm.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { newWorld, hashState } = await import(mod('glimmer/state.js'));
const { baseRules, giftRules, createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { tickAt, daySystem } = await import(mod('glimmer/sim/clock.js'));
const { farmRules, farmSystem } = await import(mod('glimmer/sim/farm.js'));
const { createWater, sourcesOf } = await import(mod('glimmer/sim/water.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const physics = await import(mod('glimmer/world/collision.js'));

const blocks = createBlocks();
const source = [15, 16, 5];
const light = [15, 16, 8];
const raised = [15, 16, 10];
const field = [16, 15, 8];
const comparison = [18, 15, 9];
const rules = { ...baseRules, ...giftRules, ...farmRules };
const abilities = { wasserform: { from: 'spiegelsee' }, steinruf: { from: 'kammgebirge' }, lichtsaat: { from: 'daemmermoor' } };

function checkpoint(ability = abilities) {
  const palette = ['block.air', 'block.grass', 'block.stone', 'block.plank'];
  const cells = [];
  for (let z = 0; z < 16; z++) {
    for (let x = 0; x < 32; x++) cells.push([x, 0, z, x === 21 && z === 7 ? 2 : 1]);
  }
  cells.push([20, 1, 7, 3]);
  const place = validatePlace({
    id: 'gabenhof', format: 1, size: [32, 4, 16], palette, cells,
    anchors: [{ id: 'spawn.1', kind: 'spawn', pos: [16, 1, 7] }, { id: 'spawn.2', kind: 'spawn', pos: [17, 1, 7] }],
  }, blocks);
  return newWorld({
    seed: 20261203, generator: 0, bounds: { min: [0, 0, 0], max: [32, 24, 16] },
    places: [{ origin: [0, 15, 0], place }], name: 'Gabenhof', test: true,
    tick: tickAt(1, 6), startItems: { 'item.tool.hoe.wood': 1, 'item.seed.carrot': 2 },
    records: { ability, calendar: { main: { day: 1 } }, farmday: { main: { day: 1 } } },
  });
}

function local(state, hostSlot) {
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  const water = createWater({ world, blocks, sources: sourcesOf({ world, places: state.places, edits: state.blockEdits }) });
  const sim = createSimulation({ world, water, state, rules, physics, systems: [daySystem, farmSystem] });
  const ids = Object.values(state.actors).sort((a, b) => a.slot - b.slot).map((a) => a.id);
  const markWater = (delta) => { if (delta?.blocks?.length) water.changed(delta.blocks); };
  return {
    world, water, sim, hostSlot, ids, markWater,
    action(kind, payload, slot = hostSlot) {
      const actorId = ids[slot];
      const actionId = (sim.readState().lastActions?.[actorId]?.actionId ?? 0) + 1;
      return { kind, payload, actorId, actionId };
    },
  };
}

function pair(state, hostSlot = 0) {
  const host = local(state, hostSlot);
  const guest = local(state, 1 - hostSlot);
  function replicate(delta) {
    if (!delta) return;
    host.markWater(delta);
    assert.equal(guest.sim.applyDelta(structuredClone(delta)).applied, true);
    guest.markWater(delta);
  }
  function send(action, reason = null) {
    const { result, delta } = host.sim.submitAction(action);
    assert.equal(result.reason, reason, action.kind + ' ' + JSON.stringify(action.payload));
    assert.equal(result.accepted, !reason);
    replicate(delta);
    return delta;
  }
  return {
    host, guest, send,
    act: (kind, payload, reason, slot) => send(host.action(kind, payload, slot), reason),
    morning(day) {
      host.sim.setClock(tickAt(day, 6));
      for (const { delta } of host.sim.step(0.05).deltas) replicate(delta);
      assert.equal(host.sim.readState().records.farmday.main.day, day);
    },
    async verify() {
      const a = host.sim.readState(), b = guest.sim.readState();
      assert.equal(await hashState(a), await hashState(b));
      for (const peer of [host, guest]) assert.equal(peer.water.settle(), true);
      assert.equal(host.water.hash(), guest.water.hash());
      return a;
    },
  };
}

test('5S · jede Gabe bleibt ohne Freischaltung gesperrt', () => {
  const run = pair(checkpoint({}));
  run.act('gift.water', { pos: source, mode: 'source' }, 'locked');
  run.act('gift.stone', { pos: [15, 15, 10], mode: 'raise' }, 'locked');
  run.act('gift.light', { pos: light, mode: 'plant' }, 'locked');
  assert.deepEqual(run.host.sim.readState().blockEdits, []);
});

test('5S · Gaben prüfen Grenzen, Reichweite, Belegung und Untergrund', async () => {
  const run = pair(checkpoint());
  run.act('gift.water', { pos: source, mode: 'unbekannt' }, 'invalid');
  run.act('gift.water', { pos: [32, 16, 7], mode: 'source' }, 'out_of_bounds');
  run.act('gift.water', { pos: [28, 16, 7], mode: 'source' }, 'out_of_reach');
  run.act('gift.water', { pos: [17, 16, 7], mode: 'source' }, 'blocked_by_actor');
  run.act('gift.stone', { pos: [20, 15, 7], mode: 'lower' }, 'occupied');
  run.act('gift.stone', { pos: [17, 15, 7], mode: 'raise' }, 'blocked_by_actor');
  run.act('gift.light', { pos: [21, 16, 7], mode: 'plant' }, 'not_tillable', 1);
  run.act('gift.light', { pos: light, mode: 'lift' }, 'nothing_there');
  run.act('gift.water', { pos: source, mode: 'stop' }, 'no_water');
  assert.deepEqual((await run.verify()).blockEdits, []);
});

test('5S · Quelle und Steinruf teilen genau eine Zelländerung und lassen sich zurücknehmen', async () => {
  const run = pair(checkpoint());
  const action = run.host.action('gift.water', { pos: source, mode: 'source' });
  assert.deepEqual(run.send(action).blocks, [{ pos: source, blockId: 'block.water' }]);
  assert.equal(run.send(action), null);
  run.act('gift.water', { pos: source, mode: 'source' }, 'occupied');
  assert.deepEqual(run.act('gift.stone', { pos: [15, 15, 10], mode: 'raise' }).blocks, [{ pos: raised, blockId: 'block.grass' }]);
  assert.equal(run.guest.world.getBlock(...raised), 'block.grass');
  run.act('gift.stone', { pos: [15, 15, 10], mode: 'raise' }, 'occupied');
  assert.deepEqual(run.act('gift.stone', { pos: raised, mode: 'lower' }).blocks, [{ pos: raised, blockId: 'block.air' }]);
  await run.verify();
  assert.equal(run.host.water.levelAt(16, 16, 5), 7);
  run.act('gift.water', { pos: source, mode: 'stop' });
  await run.verify();
  assert.equal(run.host.water.levelAt(16, 16, 5), 0);
});

test('5F · Wasser und Lichtsaat wirken über die Teilstückkante auch nach Export und Gastgeberwechsel', async () => {
  const run = pair(checkpoint());
  run.act('gift.water', { pos: source, mode: 'source' });
  run.act('gift.light', { pos: light, mode: 'plant' });
  run.act('gift.light', { pos: light, mode: 'plant' }, 'occupied');
  run.act('gift.stone', { pos: [15, 15, 10], mode: 'raise' });
  for (const pos of [field, comparison]) {
    const slot = pos === field ? 0 : 1;
    run.act('farm.till', { pos }, null, slot);
    run.act('farm.sow', { pos, itemId: 'item.seed.carrot' }, null, slot);
  }
  assert.equal(run.host.water.settle(), true);
  assert.equal(run.host.water.levelAt(16, 16, 5), 7);
  assert.equal(run.host.water.near(field), true);
  assert.equal(run.host.water.near(comparison), true);
  assert.equal(weatherOf(20261203, 1), 'sun');
  run.morning(2);
  const before = await run.verify();
  assert.equal(before.records.field[field.join(',')].crop.days, 2);
  assert.equal(before.records.field[comparison.join(',')].crop.days, 1);

  const encoded = encodeWorld(run.guest.sim.readState());
  const resumed = pair(decodeWorld(encoded, { blocks, validatePlace }), run.guest.hostSlot);
  const after = await resumed.verify();
  assert.equal(await hashState(after), await hashState(before));
  assert.equal(resumed.host.water.hash(), run.host.water.hash());
  assert.equal(resumed.host.world.getBlock(...light), 'block.lichtsaat');
  assert.equal(resumed.host.world.getBlock(...raised), 'block.grass');
  resumed.morning(3);
  assert.equal(resumed.host.sim.readState().records.field[field.join(',')].crop.ripe, true);
  resumed.act('farm.harvest', { pos: field });
  const harvested = await resumed.verify();
  assert.equal(harvested.records.inventory[resumed.host.ids[1]].items['item.crop.carrot'], 1);
  assert.equal(harvested.records.field[comparison.join(',')].crop.days, 2);
  resumed.act('farm.sow', { pos: field, itemId: 'item.seed.carrot' });
  resumed.act('gift.light', { pos: light, mode: 'lift' });
  resumed.act('gift.stone', { pos: raised, mode: 'lower' });
  resumed.morning(4);
  const next = await resumed.verify();
  assert.equal(next.records.field[comparison.join(',')].crop.days, 3);
  assert.equal(next.records.field[field.join(',')].crop.days, 1);
  assert.equal(resumed.guest.world.getBlock(...light), 'block.air');
  assert.equal(resumed.guest.world.getBlock(...raised), 'block.air');
});

test('5F · Lichtsaat beschleunigt trockene Felder bei Sonne nicht', async () => {
  const run = pair(checkpoint());
  run.act('gift.light', { pos: light, mode: 'plant' });
  run.act('farm.till', { pos: field });
  run.act('farm.sow', { pos: field, itemId: 'item.seed.carrot' });
  assert.equal(weatherOf(20261203, 1), 'sun');
  assert.equal(run.host.water.near(field), false);
  run.morning(2);
  const state = await run.verify();
  assert.equal(state.records.field[field.join(',')].crop.days ?? 0, 0);
});
