import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { default: lindhain, LINDHAIN_ORIGIN } = await import(mod('glimmer/content/places/lindhain.js'));
const { WORLD, blockTable, worldPlaces } = await import(mod('glimmer/content/catalog.js'));
const { placeToWorld, validatePlace, encodePlace, decodePlace } = await import(mod('glimmer/place-format.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, solidAt } = await import(mod('glimmer/world/collision.js'));
const { boxOf, createDraft, moveChange } = await import(mod('glimmer/builder/draft.js'));
const { newWorld, hashState } = await import(mod('glimmer/state.js'));
const { encodeWorld, decodeWorld } = await import(mod('glimmer/save/codec.js'));
const { splitUtf8, utf8Length } = await import(mod('glimmer/net/sync.js'));
const { check, PART_BYTES } = await import(mod('glimmer/net/protocol.js'));

const people = ['hedda', 'brannik', 'lotte', 'ole', 'mira', 'pim', 'rosweth', 'anselm', 'gerda', 'jorin', 'selma', 'fabius'];
const blocks = blockTable();
const seeds = [0, 1, 20261203, 987654321, 0xffffffff];
const withVillage = (place) => [...worldPlaces().filter(({ place }) => place.id !== 'lindhain'), { origin: LINDHAIN_ORIGIN, place }];
const worldAt = (seed, place = lindhain) => createWorld({ meta: { ...WORLD, seed }, places: withVillage(place), blocks });
const center = ([x, y, z]) => [x + 0.5, y, z + 0.5];
const walkable = (world, [x, y, z]) =>
  world.getBlock(x, y, z) === 'block.air' && world.getBlock(x, y + 1, z) === 'block.air' && solidAt(world, x, y - 1, z);

function walkFrom(world, start) {
  assert.ok(walkable(world, start), `Start begehbar: ${start}`);
  const distances = new Map([[start.join(','), 0]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const [x, y, z] = queue[i];
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const next = [x + dx, y, z + dz];
      const key = next.join(',');
      if (distances.has(key) || !walkable(world, next)) continue;
      const moved = moveBody(world, { pos: center(queue[i]), onGround: true }, [dx, 0, dz], 1);
      if (!moved.onGround || !moved.pos.every((value, j) => value === center(next)[j])) continue;
      distances.set(key, distances.get(queue[i].join(',')) + 1);
      queue.push(next);
    }
  }
  return distances;
}
/** Alles außer dem Brunnen: Sein Anker liegt in der Wasserzelle (G15), dort geht niemand hin. */
const reachable = ({ id }) => id !== 'brunnen';

test('PlaceV1 in Normalform, Weltgrenzen, genau 28 Anker und UTF-8-Teilung eines Zwischenstands', async (t) => {
  assert.equal(lindhain.id, 'lindhain');
  assert.deepEqual(validatePlace(lindhain, blocks), lindhain);
  assert.deepEqual(decodePlace(encodePlace(lindhain), blocks), lindhain);
  assert.deepEqual(lindhain.anchors.map(({ id }) => id), [
    ...people.flatMap((id) => [`door.${id}`, `work.${id}`]), 'market', 'brunnen', 'spawn.1', 'spawn.2',
  ].sort());
  assert.equal(new Set(lindhain.anchors.map(({ pos }) => pos.join(','))).size, 28);
  for (const [x, y, z] of lindhain.cells) {
    const pos = placeToWorld(LINDHAIN_ORIGIN, [x, y, z]);
    assert.ok(pos.every((value, i) => value >= WORLD.bounds.min[i] && value < WORLD.bounds.max[i]), pos.join(','));
  }
  const state = newWorld({ ...WORLD, name: 'Lindhain', seed: seeds[2], places: withVillage(lindhain) });
  const restored = decodeWorld(encodeWorld(state), { blocks, validatePlace });
  assert.equal(await hashState(restored), await hashState(state));
  const serialized = JSON.stringify(restored);
  const parts = splitUtf8(serialized, PART_BYTES);
  for (const [index, data] of parts.entries()) {
    assert.ok(utf8Length(data) <= PART_BYTES);
    assert.ok(check({ type: 'syncPart', id: 'lindhain', index, data }, 'reliable').ok);
  }
  assert.equal(parts.join(''), serialized);
  t.diagnostic(`${lindhain.cells.length} Zellen, ${utf8Length(encodePlace(lindhain))} Bytes Ortsdatei, ${utf8Length(serialized)} Bytes Zwischenstand in ${parts.length} Teilen`);
});

test('Vom Hof zu beiden Ankunftsplätzen und allen Tageszielen bei ebenerdiger Kollision', (t) => {
  for (const seed of seeds) {
    const world = worldAt(seed);
    const village = world.anchors().filter(({ placeId }) => placeId === 'lindhain');
    const hof = world.anchors().filter(({ placeId, kind }) => placeId === 'weidenhang' && kind === 'spawn');
    const allStarts = [...hof, ...village.filter(({ kind }) => kind === 'spawn')];
    for (const start of allStarts) {
      const distances = walkFrom(world, start.pos);
      for (const { id, pos } of village.filter(reachable)) {
        assert.equal(pos[1], 20);
        assert.ok(distances.has(pos.join(',')), `${seed}: ${start.placeId}/${start.id} → ${id} (${pos})`);
      }
      if (start.placeId === 'weidenhang' && start.id === 'spawn.1') {
        t.diagnostic(`Seed ${seed}: Hof → Markt ${distances.get(village.find(({ id }) => id === 'market').pos.join(','))} Schritte`);
      }
    }
  }
});

test('Baumeister versetzt Heddas Haus samt Tür und Vorgarten; Welt liest die neue Tür', (t) => {
  const box = boxOf([2, 8, 22], [8, 13, 28]);
  const draft = createDraft(lindhain, blocks);
  const change = moveChange(draft, box, [15, 0, 0]);
  const result = draft.apply(change);
  assert.deepEqual(result.anchors.map(({ id }) => id), ['door.hedda']);
  assert.deepEqual(draft.anchor('door.hedda').pos, [20, 8, 23]);
  assert.equal(draft.blockAt([22, 8, 22]), 'block.fence');
  assert.equal(draft.blockAt([7, 8, 22]), null);
  assert.equal(draft.blockAt([18, 12, 24]), 'block.roof');
  assert.equal(draft.blockAt([3, 12, 24]), null);
  draft.undo();
  assert.deepEqual(draft.toPlace(), lindhain);
  draft.redo();
  const moved = decodePlace(encodePlace(draft.toPlace()), blocks);
  for (const seed of seeds) {
    const world = worldAt(seed, moved);
    const village = new Map(world.anchors().filter(({ placeId }) => placeId === 'lindhain').map(({ id, pos }) => [id, pos]));
    const movedDoor = village.get('door.hedda');
    assert.deepEqual(movedDoor, [-1, 20, -28]);
    assert.equal(world.getBlock(1, 20, -29), 'block.fence');
    assert.equal(world.getBlock(-3, 24, -27), 'block.roof');
    const distances = walkFrom(world, village.get('market'));
    for (const [id, pos] of village) if (reachable({ id })) assert.ok(distances.has(pos.join(',')), `Nach dem Versetzen: ${id} (${pos})`);
    if (seed === seeds[2]) t.diagnostic(`Markt → versetzte Tür ${distances.get(movedDoor.join(','))} Schritte, ${result.cells.length} geänderte Zellen`);
  }
});
