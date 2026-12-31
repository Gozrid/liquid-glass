import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';
import { actCalm, openUp, winFight } from '../waechter.mjs';
import { SAMPLE, blocks, createLakeScene, prepareSample } from '../fixtures/5see.mjs';

const { default: place } = await import(mod('glimmer/content/places/spiegelsee.js'));
const { default: chapter } = await import(mod('glimmer/content/chapters/spiegelsee.js'));
const { encodePlace, decodePlace, validatePlace } = await import(mod('glimmer/place-format.js'));
const { createWater, sourcesOf } = await import(mod('glimmer/sim/water.js'));
const { createGuardianSystem } = await import(mod('glimmer/sim/encounters.js'));
const physics = await import(mod('glimmer/world/collision.js'));
const { solidAt } = await import(mod('glimmer/world/collision.js'));
const sample = readFileSync(SAMPLE, 'utf8');
const fresh = () => createLakeScene(prepareSample(sample));

function walk(scene, slot, ...targets) {
  for (const pos of targets) assert.deepEqual(scene.walk(slot, pos), pos);
}

function accepted(scene, slot, kind, fields) {
  const { result, delta } = scene.act(slot, kind, fields);
  assert.equal(result.accepted, true, result.reason);
  return delta;
}

const agree = (scene, slot, purpose, fields) => accepted(scene, slot, 'agree', { purpose, ...fields });

function start(scene) {
  walk(scene, 1, scene.point('story-stein'));
  walk(scene, 2, [1, 20, 19]);
  agree(scene, 1, 'start');
  agree(scene, 2, 'start');
  assert.equal(scene.view().id, 'schleuse');
}

function operate(scene) {
  for (const [slot, x] of [[1, -6], [2, 6]]) walk(scene, slot, [x, 20, 19], [x, 20, 28]);
  assert.equal(scene.act(1, 'agree', { purpose: 'stations', station: 'partnerMark' }).result.reason, 'out_of_reach');
  agree(scene, 1, 'stations', { station: 'mark' });
  assert.equal(scene.view().id, 'schleuse');
  assert.ok(scene.gates.every((pos) => solidAt(scene.world, ...pos)));
  const { world } = scene;
  const water = createWater({ world, blocks, sources: sourcesOf({ world, places: scene.state().places, edits: scene.state().blockEdits }) });
  water.settle();
  assert.equal(water.levelAt(3, 18, 30), 0);
  assert.equal(water.levelAt(3, 18, 31), 0);
  const delta = agree(scene, 2, 'stations', { station: 'partnerMark' });
  assert.equal(scene.view().id, 'waechter');
  assert.equal(delta.blocks.length, scene.gates.length);
  water.changed(delta.blocks);
  water.settle();
  assert.ok(water.levelAt(3, 18, 31) > 0, 'Wasser steigt hinter dem Schütz im Ruinenbecken');
  assert.ok(delta.records.some(({ collection, id, value }) =>
    collection === 'story' && id === chapter.id && value.step === 'waechter'));
}

test('Ortsdatei ist kanonisch; Ufer und Tore liegen richtig in der 0.8-Musterwelt', () => {
  assert.deepEqual(validatePlace(place, blocks), place);
  assert.deepEqual(decodePlace(encodePlace(place), blocks), place);
  const scene = fresh();
  assert.equal(scene.state().records.ability.formstab.from, 'altwald');
  assert.equal(scene.state().records.story.altwald.step, 'frei');
  assert.equal(scene.state().records.ability.wasserform, undefined);
  for (const { id } of place.anchors) {
    const [x, y, z] = scene.point(id);
    assert.ok(scene.world.inBounds(x, y, z));
    assert.equal(scene.world.getBlock(x, y, z), 'block.air');
    assert.equal(scene.world.getBlock(x, y + 1, z), 'block.air');
    assert.ok(solidAt(scene.world, x, y - 1, z));
  }
  assert.equal(scene.world.getBlock(3, 18, 26), 'block.water');
  assert.equal(scene.world.getBlock(3, 18, 32), 'block.air');
  assert.equal(scene.world.getBlock(3, 17, 32), 'block.water');
  assert.equal(scene.world.getBlock(-7, 17, 37), 'block.brick');
  assert.ok(scene.gates.every((pos) => scene.world.getBlock(...pos) === 'block.fence'));
});

test('Der abgeschlossene Altwald ist Voraussetzung für den Kapitelstart', () => {
  const state = prepareSample(sample);
  state.records.story.altwald.step = 'gabe';
  const scene = createLakeScene(state);
  assert.equal(scene.act(1, 'agree', { purpose: 'start' }).result.reason, 'locked');
  assert.deepEqual(scene.state().records.story.spiegelsee, { step: 'start', done: [] });
});

test('Zwei Zustimmungen auf derselben Seite genügen nicht; eine alte Zustimmung erfordert erneute Reichweite', () => {
  const scene = fresh();
  start(scene);
  for (const slot of [1, 2]) {
    const z = slot === 1 ? 28 : 27;
    walk(scene, slot, [-6, 20, 19], [-6, 20, z]);
    agree(scene, slot, 'stations', { station: 'mark' });
  }
  assert.equal(scene.view().id, 'schleuse');
  walk(scene, 1, [-6, 20, 19]);
  walk(scene, 2, [-6, 20, 19], [6, 20, 19], [6, 20, 28]);
  assert.equal(scene.act(2, 'agree', { purpose: 'stations', station: 'partnerMark' }).result.reason, 'partner_away');
  assert.equal(scene.view().id, 'schleuse');
  walk(scene, 1, [-6, 20, 28]);
  agree(scene, 2, 'stations', { station: 'partnerMark' });
  assert.equal(scene.view().id, 'waechter');
});

for (const peaceful of [true, false]) {
  test(`Beide Uferhebel, offener Steg und gespeicherte Wasserform (${peaceful ? 'friedlich' : 'abwechselnd'})`, () => {
    let scene = fresh();
    start(scene);
    accepted(scene, 1, 'peaceful', { enabled: peaceful });
    walk(scene, 1, [0, 20, 28]);
    assert.notDeepEqual(scene.walk(1, [0, 20, 32], 60), [0, 20, 32]);
    walk(scene, 1, [0, 20, 19]);
    operate(scene);
    scene = scene.reopen();
    for (const [slot, x] of [[1, -6], [2, 6]]) walk(scene, slot, [x, 20, 19], [0, 20, 20], [0, 20, slot === 1 ? 38 : 37]);
    const slotOf = (actorId) => scene.actors().findIndex((a) => a.id === actorId) + 1;
    const run = { state: () => scene.state(), strike: (actorId) => accepted(scene, slotOf(actorId), 'strike', { weapon: null }), edit(change) { const s = structuredClone(scene.state()); change(s); scene = createLakeScene(s); } };
    const env = { system: createGuardianSystem({ chapters: [{ ...chapter, requires: null }], anchor: (placeId, id) => (placeId === place.id ? scene.point(id) : null) }), world: () => scene.world, blocks, physics,
      ids: scene.actors().map((a) => a.id).sort(), chapterId: chapter.id, mark: scene.point('waechter'), kind: 'seiten' };
    if (peaceful) {
      agree(scene, 1, 'riddle', { choice: 'wasser-stauen' });
      agree(scene, 2, 'riddle', { choice: 'wasser-ableiten' });
      assert.equal(scene.view().id, 'waechter');
      agree(scene, 1, 'riddle', { choice: 'wasser-ableiten' });
      assert.equal(scene.view().id, 'waechter');
      actCalm(run, env);
    } else {
      assert.equal(scene.act(1, 'strike', { weapon: null }).result.reason, 'not_ready');
      const target = openUp(run, env);
      assert.equal(scene.act(slotOf(target), 'strike', { weapon: null }).result.reason, 'not_ready');
      winFight(run, env, { rounds: 1 });
      scene = scene.reopen();
      winFight(run, env);
    }
    assert.equal(scene.view().id, 'gabe');
    agree(scene, 1, 'step');
    assert.equal(scene.state().records.ability.wasserform, undefined);
    agree(scene, 2, 'step');
    scene = scene.reopen();
    assert.deepEqual(scene.state().records.ability.wasserform, { from: chapter.id });
    assert.equal(scene.state().records.story.spiegelsee.step, 'heimkehr');
    assert.ok(scene.gates.every((pos) => scene.world.getBlock(...pos) === 'block.air'));
  });
}
