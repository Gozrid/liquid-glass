import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mod } from '../lib.mjs';

const load = (file) => import(mod('glimmer/' + file));
const { WORLD, blockTable, worldPlaces, playablePlaces } = await load('content/catalog.js');
const { decodeWorld, encodeWorld } = await load('save/codec.js');
const { validatePlace } = await load('place-format.js');
const { createWorld } = await load('world/chunks.js');
const { createVillage } = await load('sim/village.js');
const { farmSystem, hiveSites } = await load('sim/farm.js');
const { hashState, newWorld } = await load('state.js');
const { tickAt } = await load('sim/clock.js');
const blocks = blockTable();

test('Gespeicherter Hof erhält Dorf und Tageswege auf beiden Geräten, eigene Bauten und Prüfsumme bleiben erhalten', async () => {
  const file = await readFile(new URL('../fixtures/saves/world-v2.glimmertal.world', import.meta.url), 'utf8');
  const checkpoint = decodeWorld(file, { blocks, validatePlace });
  assert.ok(!checkpoint.places.some(({ place }) => place.id === 'lindhain'));
  const edit = { pos: [-16, 20, -28], blockId: 'block.brick' }; // frühere Spielerinnen haben Heddas künftige Tür bebaut
  checkpoint.blockEdits.push(edit);
  const snapshot = encodeWorld(checkpoint);
  const guest = decodeWorld(snapshot, { blocks, validatePlace });
  const expected = await hashState(guest);
  for (const state of [decodeWorld(snapshot, { blocks, validatePlace }), guest]) {
    const places = playablePlaces(state);
    const world = createWorld({ meta: state, places, blocks, edits: state.blockEdits });
    const village = createVillage({ world, places });
    assert.equal(world.getBlock(...edit.pos), edit.blockId);
    assert.equal(village.peopleAt(tickAt(3, 10)).length, 12);
    assert.notDeepEqual(village.personAt('hedda', tickAt(3, 6)).pos.map(Math.floor), edit.pos);
    assert.equal(await hashState(state), expected);
    assert.equal(playablePlaces({ ...state, places }), places);
  }
  assert.equal(playablePlaces({ ...guest, generator: 0 }), guest.places);
  assert.equal(playablePlaces({ ...guest, bounds: { min: [0, 0, 0], max: [32, 32, 32] } }), guest.places);
});

test('Baumeister beginnt Testwelten an den eigenen Ortsankern, reguläre Welten am Hof', () => {
  const places = worldPlaces();
  for (const spawnPlace of [undefined, 'weidenhang', 'lindhain']) {
    const state = newWorld({ ...WORLD, places, seed: 11, spawnPlace });
    const { origin, place } = places.find((p) => p.place.id === (spawnPlace ?? 'weidenhang'));
    for (const { pos, slot } of Object.values(state.actors)) {
      const anchor = place.anchors.find((a) => a.id === 'spawn.' + slot);
      assert.deepEqual(pos, origin.map((n, i) => n + anchor.pos[i] + (i === 1 ? 0 : 0.5)));
    }
    assert.equal(playablePlaces(state), state.places);
  }
});

test('Anselms Bienenstock aus dem Ortsplan folgt der täglichen Hofabrechnung', () => {
  const places = worldPlaces();
  const world = createWorld({ meta: { ...WORLD, seed: 11 }, places, blocks });
  const hives = hiveSites(places);
  assert.deepEqual(hives, [[-10, 20, -31]]);
  const [pos] = hives;
  const records = { calendar: { main: { day: 2 } }, farmday: { main: { day: 1 } }, field: {} };
  for (const z of [-32, -31, -30]) {
    const field = [-13, 19, z];
    world.applyChanges([{ pos: field, blockId: 'block.soil_sown' }]);
    records.field[field.join(',')] = { pos: field, crop: { id: 'crop.marigold', days: 4 } };
  }
  const ctx = { world, config: { hives }, state: { seed: 11, records } };
  const entry = farmSystem.run(ctx).records.find((r) => r.collection === 'hive');
  assert.deepEqual(entry.value, { pos, since: 1 });
  records.hive = { [entry.id]: entry.value };
  world.applyChanges([{ pos, blockId: 'block.air' }]);
  assert.deepEqual(farmSystem.run(ctx).records.find((r) => r.collection === 'hive'), { ...entry, value: null });
});
