// 5F-Schatten · Schattenfiguren über freien Hofbeeten (reine Darstellung, hof.js und render/actors.js).
// Prüft Bedingungen, Auswahl, Reihenfolge und Gleichheit auf Gastgeberin und Gast mit echter Simulation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { shadowsAtNight, shadowPropsOf, SHADOW_MAX, SHADOW_GAP } = await import(mod('glimmer/hof.js'));
const { propParts } = await import(mod('glimmer/render/actors.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { newWorld, hashState } = await import(mod('glimmer/state.js'));
const { baseRules, giftRules, createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { tickAt, daySystem } = await import(mod('glimmer/sim/clock.js'));
const { farmRules, farmSystem } = await import(mod('glimmer/sim/farm.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const physics = await import(mod('glimmer/world/collision.js'));

test('Schatten erscheinen erst nach der Bruchlandung und nur in regulären Nächten', () => {
  const opening = { story: { prolog: { done: [] } } };
  const started = { story: { prolog: { done: ['bruchlandung'] } } };
  assert.equal(shadowsAtNight({}, 1260), false);
  assert.equal(shadowsAtNight(undefined, 1260), false);
  assert.equal(shadowsAtNight(opening, 1260), false);
  assert.equal(shadowsAtNight(started, 1259), false);
  assert.equal(shadowsAtNight(started, 1260), true);
  assert.equal(shadowsAtNight(started, 0), true);
  assert.equal(shadowsAtNight(started, 359), true);
  assert.equal(shadowsAtNight(started, 360), false);
  assert.equal(shadowsAtNight(started, 12 * 60), false);
  assert.equal(shadowsAtNight({ ...started, storySettings: { main: { peaceful: true } } }, 1260), false);
  assert.equal(shadowsAtNight({ ...started, storySettings: { main: { peaceful: false } } }, 1260), true);
});

test('Nur freie Hofbeete ohne Lichtsaat im Wirkradius tragen bis zu drei Schatten', () => {
  assert.equal(SHADOW_MAX, 3);
  assert.equal(SHADOW_GAP, 3);
  const cells = [[0, 3, 0], [1, 3, 1], [4, 3, 5], [5, 3, 5], [8, 3, 5], [12, 3, 5], [16, 3, 5], [19, 3, 5], [32, 3, 5]];
  const field = Object.fromEntries(cells.map((pos, i) => [String.fromCharCode(97 + i), { pos }]));
  const grid = new Map(cells.map((pos) => [pos.join(','), 'block.soil_sown']));
  grid.set('19,4,5', 'block.plank');
  grid.set('3,4,0', 'block.lichtsaat');
  const world = { getBlock: (...pos) => grid.get(pos.join(',')) ?? 'block.air' };
  const hof = { origin: [0, 0, 0], place: { size: [32, 16, 16] } };
  const find = (records = { field }) => shadowPropsOf({ records, world, hof }).map(({ pos }) => pos);
  assert.deepEqual(find(), [cells[2], cells[4], cells[5]]);
  assert.deepEqual(find({ field: { h: field.h, i: field.i } }), []);       // überbaut und außerhalb der Ortsbox
  grid.delete('3,4,0');
  assert.deepEqual(find(), [cells[0], cells[2], cells[4]]);
  grid.set('0,3,0', 'block.grass');                                         // Beet geräumt: Boden ist kein Acker mehr
  assert.deepEqual(find(), [cells[1], cells[2], cells[4]]);
});

test('Gleiche Eingaben ergeben dieselbe Liste, unabhängig von Einfügereihenfolge, ohne Bezug auf die Datensätze', () => {
  const cells = [[2, 3, 2], [9, 3, 2], [2, 3, 9], [9, 3, 9], [5, 3, 5]];
  const ids = cells.map((pos) => pos.join(','));
  const grid = new Map(cells.map((pos) => [pos.join(','), 'block.soil']));
  const world = { getBlock: (...pos) => grid.get(pos.join(',')) ?? 'block.air' };
  const hof = { origin: [0, 0, 0], place: { size: [16, 8, 16] } };
  const forward = { field: Object.fromEntries(ids.map((id, i) => [id, { pos: [...cells[i]] }])) };
  const backward = { field: Object.fromEntries([...ids].reverse().map((id) => [id, { pos: id.split(',').map(Number) }])) };
  const a = shadowPropsOf({ records: forward, world, hof });
  const b = shadowPropsOf({ records: backward, world, hof });
  assert.deepEqual(a, b);
  assert.equal(a.length, 3);
  assert.deepEqual(a.map(({ pos }) => pos.join(',')), [...ids].sort().slice(0, 3));
  a[0].pos[0] = 99;
  assert.notEqual(forward.field[ids.find((id) => id.startsWith('2,3,2'))].pos[0], 99);
  // fehlender Hof, fehlende Welt, kaputte Felder
  assert.deepEqual(shadowPropsOf({ records: forward, world, hof: undefined }), []);
  assert.deepEqual(shadowPropsOf({ records: forward, hof }), []);
  assert.deepEqual(shadowPropsOf(), []);
  assert.deepEqual(shadowPropsOf({ records: { field: { x: null, y: { pos: 'a' }, z: { pos: [1.5, 3, 2] } } }, world, hof }), []);
});

test('Ein Schatten ist ein animiertes, durchscheinendes Feldobjekt über der Bodenkante', () => {
  const prop = { kind: 'shadow', pos: [1, 3, 2] };
  const parts = propParts(prop, { time: 0, eye: [3, 5, 5] });
  assert.equal(parts.length, 6);
  assert.ok(parts.every(({ m, alpha, xray, add }) => m.length === 16 && alpha > 0 && alpha < 1 && !xray && !add));
  assert.notDeepEqual(propParts(prop, { time: 1, eye: [3, 5, 5] }), parts);
  assert.deepEqual(propParts({ kind: 'shadow', pos: [1, 3] }), []);
  // Unterkante jedes Teils über der Oberkante des Beets (y + 1), über eine ganze Schwebephase
  for (let t = 0; t < 8; t += 0.1) {
    for (const { m } of propParts(prop, { time: t, eye: [3, 5, 5] })) {
      const bottom = m[13] - Math.abs(m[1]) * 0.5 - Math.abs(m[5]) * 0.5 - Math.abs(m[9]) * 0.5;
      assert.ok(bottom > 3 + 1, `t=${t.toFixed(1)} Unterkante ${bottom.toFixed(3)}`);
    }
  }
});

// ---------- Zwei Geräte mit echter Simulation ----------

const blocks = createBlocks();
const rules = { ...baseRules, ...giftRules, ...farmRules };

function checkpoint() {
  const palette = ['block.air', 'block.grass'];
  const cells = [];
  for (let z = 0; z < 16; z++) for (let x = 0; x < 32; x++) cells.push([x, 0, z, 1]);
  const place = validatePlace({
    id: 'schattenhof', format: 1, size: [32, 4, 16], palette, cells,
    anchors: [{ id: 'spawn.1', kind: 'spawn', pos: [16, 1, 7] }, { id: 'spawn.2', kind: 'spawn', pos: [17, 1, 7] }],
  }, blocks);
  return newWorld({
    seed: 20261207, generator: 0, bounds: { min: [0, 0, 0], max: [32, 24, 16] },
    places: [{ origin: [0, 15, 0], place }], name: 'Schattenhof', test: true,
    tick: tickAt(1, 20), startItems: { 'item.tool.hoe.wood': 1, 'item.seed.carrot': 2 },
    records: {
      ability: { lichtsaat: { from: 'daemmermoor' } }, calendar: { main: { day: 1 } }, farmday: { main: { day: 1 } },
      story: { prolog: { step: 'glimmerfaden', done: ['bruchlandung'] } },
    },
  });
}

function peer(state) {
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  const sim = createSimulation({ world, state, rules, physics, systems: [daySystem, farmSystem] });
  const hof = state.places[0];
  return { world, sim, shadows: () => shadowPropsOf({ records: sim.readState().records, world, hof }) };
}

test('Gastgeberin und Gast zeigen dieselben Schattenzellen, Lichtsaat vertreibt und Aufnehmen bringt sie zurück', async () => {
  const state = checkpoint();
  const host = peer(state);
  const guest = peer(structuredClone(state));
  const ids = Object.values(state.actors).sort((a, b) => a.slot - b.slot).map((a) => a.id);
  const act = (kind, payload) => {
    const actorId = ids[0];
    const actionId = (host.sim.readState().lastActions?.[actorId]?.actionId ?? 0) + 1;
    const { result, delta } = host.sim.submitAction({ kind, payload, actorId, actionId });
    assert.equal(result.accepted, true, `${kind} ${JSON.stringify(payload)} ${result.reason}`);
    assert.equal(guest.sim.applyDelta(structuredClone(delta)).applied, true);
  };
  const both = () => {
    const a = host.shadows(), b = guest.shadows();
    assert.deepEqual(a, b);
    return a.map(({ pos }) => pos.join(','));
  };
  const A = [14, 15, 5], B = [19, 15, 5], C = [14, 15, 10], D = [19, 15, 10];
  assert.deepEqual(both(), []);
  for (const pos of [D, B, C, A]) act('farm.till', { pos });
  act('farm.sow', { pos: A, itemId: 'item.seed.carrot' });
  // Schlüssel sortiert: '14,15,10' < '14,15,5' < '19,15,10' < '19,15,5'; höchstens drei
  assert.deepEqual(both(), ['14,15,10', '14,15,5', '19,15,10']);
  act('gift.light', { pos: [16, 16, 8], mode: 'plant' });               // deckt C ab, A, B und D liegen außerhalb
  assert.deepEqual(both(), ['14,15,5', '19,15,10', '19,15,5']);
  act('gift.light', { pos: [16, 16, 8], mode: 'lift' });
  assert.deepEqual(both(), ['14,15,10', '14,15,5', '19,15,10']);
  act('farm.clear', { pos: C });
  assert.deepEqual(both(), ['14,15,5', '19,15,10', '19,15,5']);
  assert.equal(await hashState(host.sim.readState()), await hashState(guest.sim.readState()));
  // Ein drittes Gerät nach Export und Wiederaufnahme leitet dieselbe Liste ab
  const resumed = peer(decodeWorld(encodeWorld(guest.sim.readState()), { blocks, validatePlace }));
  assert.deepEqual(resumed.shadows(), host.shadows());
});
