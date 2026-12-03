import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';

const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { decodeWorld, encodeWorld, validateWorld } = await import(mod('glimmer/save/codec.js'));
const { hashState, worldName } = await import(mod('glimmer/state.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));

test('Musterwelt Lindhain 0.7: Store-Export bleibt lesbar und enthält den gemeinsamen Auftrag und beide Truhen', async () => {
  const fixtures = new URL('../fixtures/saves/', import.meta.url);
  const expected = JSON.parse(readFileSync(new URL('lindhain-0.7.expect.json', fixtures), 'utf8'));
  const text = readFileSync(new URL(expected.file, fixtures), 'utf8');
  const blocks = blockTable();
  const options = { blocks, validatePlace };
  const saved = decodeWorld(text, options);
  assert.deepEqual(validateWorld(saved, options), saved);
  assert.equal(encodeWorld(saved), text);
  assert.equal(await hashState(saved), expected.hash);
  assert.deepEqual([saved.worldId, worldName(saved), saved.format, saved.records.world.info.content, saved.rev],
    [expected.worldId, expected.name, expected.format, expected.content, expected.rev]);
  assert.deepEqual(saved.places.map(({ place }) => place.id), ['weidenhang', 'stollen', 'lindhain']);
  assert.equal(saved.records.villageReputation.hedda.value, expected.hedda.reputation);
  assert.deepEqual(saved.records.villageQuest.hedda, expected.hedda.quest);

  const world = createWorld({ meta: saved, places: saved.places, edits: saved.blockEdits, blocks });
  for (const { pos, items } of expected.chests) {
    assert.equal(world.getBlock(...pos), 'block.chest');
    assert.deepEqual(saved.records.chest[pos.join(',')]?.items ?? {}, items);
  }
  assert.equal(saved.blockEdits.filter(({ blockId }) => blockId === 'block.chest').length, 2);
  assert.equal(Object.keys(saved.records.chest).length, 1, 'die leere Truhe braucht keinen Fachdatensatz');
  const actors = Object.values(saved.actors);
  assert.deepEqual(actors.map(({ slot }) => slot).sort(), [1, 2]);
  for (const { id, slot } of actors) {
    for (const [item, amount] of Object.entries(expected.inventoryBySlot[slot])) {
      assert.equal(saved.records.inventory[id].items[item], amount, `Platz ${slot}, ${item}`);
    }
  }
});
