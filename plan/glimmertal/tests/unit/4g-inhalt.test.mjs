import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { default: place, ALTWALD_ORIGIN, ALTWALD_BRIDGE_OFFSETS } = await import(mod('glimmer/content/places/altwald.js'));
const { default: altwald } = await import(mod('glimmer/content/chapters/altwald.js'));
const { default: prolog } = await import(mod('glimmer/content/chapters/prolog.js'));
const { WORLD, blockTable, worldPlaces } = await import(mod('glimmer/content/catalog.js'));
const { placeToWorld, validatePlace, encodePlace, decodePlace } = await import(mod('glimmer/place-format.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { BODY, moveBody, solidAt } = await import(mod('glimmer/world/collision.js'));
const { stepActor } = await import(mod('glimmer/sim/movement.js'));

const blocks = blockTable();
const places = [...worldPlaces().filter(({ place }) => place.id !== 'altwald'), { origin: ALTWALD_ORIGIN, place }];
const worldAt = (seed = 20261203) => createWorld({ meta: { ...WORLD, seed }, places, blocks });
const anchor = (world, placeId, id) => world.anchors().find((a) => a.placeId === placeId && a.id === id)?.pos;
const point = (world, id) => anchor(world, 'altwald', id);
const center = ([x, y, z]) => [x + 0.5, y, z + 0.5];
const walkable = (world, [x, y, z]) => world.getBlock(x, y, z) === 'block.air' &&
  world.getBlock(x, y + 1, z) === 'block.air' && solidAt(world, x, y - 1, z);

function walk(world, from, to, { jump = false, frames = 120 } = {}) {
  let actor = { pos: center(from), yaw: 0, pitch: 0 };
  let motion = { vel: [0, 0, 0], onGround: true };
  const [tx, ty, tz] = center(to);
  const dt = 0.05;
  for (let frame = 0; frame < frames; frame++) {
    const [x, y, z] = actor.pos;
    if (Math.hypot(tx - x, tz - z) < 0.1 && Math.abs(ty - y) < 0.1 && motion.onGround) break;
    ({ actor, motion } = stepActor(world, { BODY, moveBody }, actor, motion, {
      right: Math.max(-1, Math.min(1, (tx - x) / 0.215)),
      forward: Math.max(-1, Math.min(1, (z - tz) / 0.215)),
      jump,
    }, dt));
  }
  return actor.pos;
}

const nearest = ([x, y, z]) => [Math.floor(x), Math.round(y), Math.floor(z)];

function bridgeCells(world) {
  const bridge = point(world, 'bruecke');
  return ALTWALD_BRIDGE_OFFSETS.map((offset) => placeToWorld(bridge, offset));
}

test('Altwald bleibt ein eigenständiger, kanonischer Ortsplan innerhalb der Weltgrenzen', () => {
  assert.deepEqual(validatePlace(place, blocks), place);
  assert.deepEqual(decodePlace(encodePlace(place), blocks), place);
  assert.deepEqual(place.anchors.map(({ id }) => id), [
    'bruecke', 'eingang', 'schrein', 'story-stein', 'waechter', 'wurzel-links', 'wurzel-rechts',
  ]);
  for (const cell of place.cells) {
    const pos = placeToWorld(ALTWALD_ORIGIN, cell);
    assert.ok(pos.every((coord, axis) => coord >= WORLD.bounds.min[axis] && coord < WORLD.bounds.max[axis]));
  }
});

test('Hofseite, Story-Stein und beide Wurzeln haben über mehrere Startwerte freie Standplätze', () => {
  for (const seed of [0, 1, 20261203, 987654321, 0xffffffff]) {
    const world = worldAt(seed);
    for (const { id } of place.anchors) assert.ok(walkable(world, point(world, id)), `${seed}: ${id}`);
    assert.deepEqual(nearest(walk(world, [-15, 20, 1], point(world, 'bruecke'))), point(world, 'bruecke'));
    assert.deepEqual(nearest(walk(world, point(world, 'schrein'), point(world, 'waechter'))), point(world, 'waechter'));
  }
});

test('Die Schlucht stoppt selbst einen Sprung über die Brücke und lässt einen seitlichen Eigenbau zu', () => {
  const world = worldAt();
  const bridge = bridgeCells(world);
  assert.equal(bridge.length, 9);
  bridge.forEach((pos) => assert.equal(world.getBlock(...pos), 'block.air'));
  assert.equal(world.getBlock(-29, 19, 1), 'block.plank');
  assert.equal(world.getBlock(-25, 19, 1), 'block.plank');
  assert.notDeepEqual(nearest(walk(world, [-25, 20, 1], [-30, 20, 1], { jump: true })), [-30, 20, 1]);

  const side = [-29, -28, -27, -26, -25].map((x) => ({ pos: [x, 19, -4], blockId: 'block.stone' }));
  world.applyChanges(side);
  assert.deepEqual(nearest(walk(world, [-24, 20, -4], [-30, 20, -4])), [-30, 20, -4]);
  bridge.forEach((pos) => assert.equal(world.getBlock(...pos), 'block.air'));
});

test('Das Schließen der neun Reparaturzellen ergibt einen durchgehend begehbaren Weg bis zum Wächter', () => {
  const world = worldAt();
  const repair = altwald.steps.find(({ id }) => id === 'bruecke').then[0];
  world.applyChanges(bridgeCells(world).map((pos) => ({ pos, blockId: repair.blockId })));
  assert.deepEqual(nearest(walk(world, point(world, 'eingang'), point(world, 'waechter'))), point(world, 'waechter'));
});

test('Die Gerölltreppe führt mit sechs Sprüngen aus der Schlucht', () => {
  const world = worldAt();
  let from = [-25, 13, 4];
  for (let i = 0; i < 6; i++) {
    const to = [-25, 14 + i, 5 + i];
    assert.deepEqual(nearest(walk(world, from, to, { jump: true })), to);
    from = to;
  }
  const bank = [-24, 20, 10];
  assert.deepEqual(nearest(walk(world, from, bank, { jump: true })), bank);
});

test('Echte Orte lösen Kapitelfortschritt und Voraussetzungen über stabile Anker auf', () => {
  const world = worldAt();
  for (const chapter of [prolog, altwald]) {
    assert.equal(chapter.format, 2);
    assert.deepEqual(chapter.steps.map(({ next }) => next), [...chapter.steps.slice(1).map(({ id }) => id), null]);
    for (const { mark, text } of chapter.steps) {
      assert.ok(text.both.length <= 120, text.both);
      if (mark) {
        const pos = anchor(world, mark.placeId, mark.anchorId);
        assert.ok(pos, `${mark.placeId}/${mark.anchorId}`);
        assert.ok(walkable(world, pos), `${mark.placeId}/${mark.anchorId}: ${pos}`);
      }
    }
  }
  assert.deepEqual(altwald.requires, prolog.id);
  assert.deepEqual(prolog.steps.find(({ id }) => id === 'ankunft').when, { op: 'questDone', personId: 'hedda' });
  assert.deepEqual(prolog.steps.flatMap(({ then }) => then ?? []), [{ op: 'grant', abilityId: 'thread' }]);
  const [opening, start, repair, shrine, guardian, gift] = altwald.steps;
  assert.deepEqual(opening.when, { op: 'did', kind: 'village.talk', personId: 'jorin' });
  assert.equal(start.agree, 'start');
  assert.deepEqual(repair.when, { op: 'hasItem', itemId: 'block.plank', min: repair.then[0].costPerActor, who: 'both' });
  assert.equal(shrine.next, guardian.id);
  assert.equal(guardian.agree, 'encounter');
  assert.equal(guardian.encounter.id, 'wurzelwaechter');
  assert.equal(guardian.next, gift.id);
  assert.deepEqual(gift.then, [{ op: 'grant', abilityId: 'formstab' }]);
});
