// 0E · Integration — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/0e.test.mjs
// Zwischenstand anlegen, kanonische Form, Fingerabdruck und flüchtiger Speicher (glimmer/state.js).

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { edgePlace, checkpointFor } from '../fixtures/index.mjs';

const S = await import(mod('glimmer/state.js'));

const hofLike = () => ({
  origin: [-16, 19, -16],
  place: {
    format: 1, id: 'test.hof', size: [8, 4, 8], palette: ['block.air', 'block.stone'], cells: [[2, 0, 2, 1]],
    anchors: [{ id: 'spawn.1', kind: 'spawn', pos: [3, 1, 4] }, { id: 'spawn.2', kind: 'spawn', pos: [5, 1, 4] }],
  },
});

test('newWorld: Revision 0, zwei Figuren an den Startplätzen, Material je Figur', () => {
  const cp = S.newWorld({ seed: 7, generator: 1, bounds: { min: [-96, 0, -96], max: [96, 64, 96] }, places: [hofLike()], startItems: { 'block.plank': 32 } });
  S.assertCheckpoint(cp);
  assert.equal(cp.rev, 0);
  assert.equal(cp.seed, 7);
  const actors = Object.values(cp.actors);
  assert.deepEqual(actors.map((a) => a.slot), [1, 2]);
  assert.deepEqual(actors[0].pos, [-12.5, 20, -11.5]);
  assert.deepEqual(actors[1].pos, [-10.5, 20, -11.5]);
  assert.notEqual(actors[0].id, actors[1].id);
  assert.match(cp.worldId, /^w-[0-9a-z]{14}$/);
  for (const a of actors) assert.deepEqual(cp.records.inventory[a.id], { items: { 'block.plank': 32 } });
  cp.records.inventory[actors[0].id].items['block.plank'] = 1;
  assert.equal(cp.records.inventory[actors[1].id].items['block.plank'], 32, 'Material ist je Figur eine eigene Kopie');
  assert.throws(() => S.newWorld({ generator: 0, bounds: edgePlace().worlds.void.bounds, places: [{ origin: [15, 0, 0], place: edgePlace().place }] }), /spawn/);
});

test('kanonische Form und Fingerabdruck: unabhängig von der Schlüsselreihenfolge, empfindlich für jede Änderung', async () => {
  const a = checkpointFor();
  const b = Object.fromEntries(Object.entries(checkpointFor()).reverse());
  b.actors = Object.fromEntries(Object.entries(b.actors).reverse());
  assert.equal(S.canonicalJson(a), S.canonicalJson(b));
  const ha = await S.hashState(a);
  assert.match(ha, /^[0-9a-f]{64}$/);
  assert.equal(await S.hashState(b), ha);
  const c = checkpointFor();
  c.records.inventory.a.items['block.plank'] = 3;
  assert.notEqual(await S.hashState(c), ha);
  assert.equal(S.canonicalJson({ b: 1, a: [2, { d: 1, c: undefined }] }), '{"a":[2,{"d":1}],"b":1}');
});

test('flüchtiger Speicher: Kopf, unabhängige Kopien, Figurenzuordnung', async () => {
  const store = S.createVolatileStore();
  assert.equal(store.head(), null);
  assert.equal(store.actorId(), null);
  await assert.rejects(store.exportState(), /Kein Stand/);
  const cp = checkpointFor();
  const head = await store.put(cp);
  assert.deepEqual(head, { worldId: cp.worldId, rev: 0, hash: await S.hashState(cp) });
  assert.deepEqual(store.head(), head);
  cp.rev = 99;
  assert.equal((await store.exportState()).rev, 0, 'der Speicher hält eine eigene Kopie');
  const out = await store.exportState();
  out.actors.a.pos[0] = -1;
  assert.notEqual((await store.exportState()).actors.a.pos[0], -1);
  store.bind('b');
  assert.equal(store.actorId(), 'b');

  const guest = S.createVolatileStore();
  const got = await guest.importState(await store.exportState());
  assert.deepEqual(got, store.head(), 'derselbe Stand ergibt auf beiden Seiten denselben Kopf');
  await assert.rejects(guest.importState({ format: 1 }), /Feld/);
  assert.deepEqual(guest.head(), got, 'ein abgelehnter Stand lässt den bisherigen stehen');
});
