import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mod } from '../lib.mjs';
import { actCalm, openUp, winFight } from '../waechter.mjs';
import { anchorPosition, createMountainWorld, gateCells, position } from '../fixtures/5berg.mjs';

const { default: chapter } = await import(mod('glimmer/content/chapters/kammgebirge.js'));
const { default: place } = await import(mod('glimmer/content/places/kammgebirge.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { validateChapter, withStory } = await import(mod('glimmer/sim/story.js'));
const { createGuardianSystem } = await import(mod('glimmer/sim/encounters.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { baseRules, createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { stepActor } = await import(mod('glimmer/sim/movement.js'));
const physics = await import(mod('glimmer/world/collision.js'));

const sample = new URL('../../berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world', import.meta.url);
const fixture = await createMountainWorld(readFile(sample, 'utf8'));
const id = chapter.id;
const { blocks } = fixture;

function worldOf(state = fixture.checkpoint) {
  return createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
}

test('Orts- und Kapitelvertrag lösen alle Kammgebirgsanker auf', () => {
  const { places, records } = fixture.checkpoint;
  assert.equal(validateChapter(chapter, { blocks, validatePlace, places }), chapter);
  assert.equal(chapter.requires, 'spiegelsee');
  assert.deepEqual(records.ability.formstab, { from: 'altwald' });
  const world = worldOf();
  for (const { id } of place.anchors) {
    const [x, y, z] = anchorPosition(id);
    assert.equal(world.getBlock(x, y, z), 'block.air', id);
    assert.equal(world.getBlock(x, y + 1, z), 'block.air', id);
    assert.ok(physics.solidAt(world, x, y - 1, z), id);
  }
  assert.ok(gateCells.every((pos) => world.getBlock(...pos) === 'block.log'));
});

test('Mit echter Bewegung führt die Treppe hinunter und mit Sprüngen wieder hinaus', () => {
  const world = worldOf();
  let actor = { pos: position([8.5, 12, 7.5]), yaw: Math.PI, pitch: 0 };
  let motion = { vel: [0, 0, 0], onGround: true };
  const walk = (input, until) => {
    for (let frame = 0; frame < 300 && !until(); frame++) {
      ({ actor, motion } = stepActor(world, physics, actor, motion, input, 0.05));
    }
    assert.ok(until(), `Figur bei ${actor.pos}`);
  };
  walk({ forward: 1 }, () => actor.pos[2] > 31.7);
  walk({}, () => motion.onGround);
  assert.equal(actor.pos[1], 13);
  walk({ yaw: 0, forward: 1, jump: true }, () => actor.pos[2] < 23.8);
  walk({}, () => motion.onGround);
  assert.equal(actor.pos[1], 20);
});

function start(peaceful) {
  let state = structuredClone(fixture.checkpoint);
  const actors = Object.keys(state.actors);
  const world = worldOf(state);
  const anchor = (placeId, anchorId) => world.anchors().find((a) => a.placeId === placeId && a.id === anchorId)?.pos;
  const previous = { id: 'spiegelsee', format: 2, steps: [{ id: 'frei', next: null }] };
  state.records.story[previous.id] = { step: 'offen', done: [] };
  state.records.story[id] = { step: 'start', done: [] };
  state.records.storySettings = { main: { peaceful } };
  const rules = withStory(baseRules, [previous, chapter], { anchor });
  let sim;
  function placeActors(a, b) {
    if (sim) state = sim.readState();
    for (const [i, local] of [a, b].entries()) state.actors[actors[i]].pos = position(local);
    sim = createSimulation({ world, state, rules, physics });
  }
  const submit = (slot, kind, payload) => {
    const actorId = actors[slot];
    const actionId = (sim.readState().lastActions?.[actorId]?.actionId ?? 0) + 1;
    return sim.submitAction({ actorId, actionId, kind, payload });
  };
  const send = (slot, kind, payload) => submit(slot, kind, payload).result;
  const vote = (slot, stepId, purpose, extra) => submit(slot, 'story.agree', { chapterId: id, stepId, purpose, ...extra });
  const strike = (slot) => send(slot, 'story.strike', { chapterId: id, stepId: 'waechter', weapon: null });
  const run = { state: () => sim.readState(), strike: (actorId) => strike(actors.indexOf(actorId)),
    edit(change) { state = structuredClone(sim.readState()); change(state); sim = createSimulation({ world, state, rules, physics }); } };
  const env = { system: createGuardianSystem({ chapters: [previous, chapter], anchor }), world: () => world, blocks, physics, ids: [...actors].sort(), chapterId: id, mark: anchor(id, 'waechter'), kind: 'nah' };
  const step = () => sim.readState().records.story[id].step;
  const agree = (...args) => assert.equal(vote(...args).result.accepted, true);
  const entry = [[4.5, 12, 5.5], [4.5, 12, 6.5]];
  placeActors(...entry);
  assert.equal(vote(0, 'start', 'start').result.reason, 'locked');
  state = sim.readState();
  state.records.story[previous.id].step = 'frei';
  sim = createSimulation({ world, state, rules, physics });
  agree(0, 'start', 'start');
  agree(1, 'start', 'start');
  assert.equal(step(), 'erzader');
  placeActors([8.5, 5, 15.5], [8.5, 5, 16.5]);
  assert.equal(vote(0, 'erzader', 'step').result.reason, 'locked');
  assert.equal(send(0, 'block.remove', { pos: position([6, 6, 15]) }).accepted, true);
  agree(0, 'erzader', 'step');
  agree(1, 'erzader', 'step');
  assert.equal(step(), 'winde');
  // Eine hält, eine geht (G2): Das Gegengewicht liegt hinter dem Gatter
  placeActors([16.5, 5, 17.5], [12.5, 5, 23.5]);
  assert.equal(vote(1, 'winde', 'hold', { station: 'mark' }).result.reason, 'out_of_reach');
  assert.equal(vote(1, 'winde', 'hold', { station: 'partnerMark' }).result.reason, 'not_ready');
  const held = vote(0, 'winde', 'hold', { station: 'mark' });
  assert.equal(held.result.accepted, true);
  assert.equal(held.delta.blocks.length, 6);
  assert.equal(step(), 'winde');
  assert.ok(gateCells.every((pos) => world.getBlock(...pos) === 'block.air'));
  const opened = vote(1, 'winde', 'hold', { station: 'partnerMark' });
  assert.equal(opened.result.accepted, true);
  assert.equal(step(), 'waechter');
  assert.ok(gateCells.every((pos) => world.getBlock(...pos) === 'block.air'));

  placeActors([15.5, 5, 23.5], [17.5, 5, 23.5]);
  if (peaceful) {
    agree(0, 'waechter', 'riddle', { choice: 'entlasten' });
    agree(1, 'waechter', 'riddle', { choice: 'belasten' });
    assert.equal(step(), 'waechter');
    agree(1, 'waechter', 'riddle', { choice: 'entlasten' });
    assert.equal(step(), 'waechter');
    actCalm(run, env);
  } else {
    assert.equal(strike(0).reason, 'not_ready');
    const target = openUp(run, env);
    assert.equal(run.strike(target).reason, 'not_ready');
    winFight(run, env, { rounds: 2 });
    assert.equal(step(), 'waechter');
    winFight(run, env);
  }
  assert.equal(step(), 'gabe');
  agree(0, 'gabe', 'step');
  assert.equal(sim.readState().records.ability.steinruf, undefined);
  const reward = vote(1, 'gabe', 'step');
  assert.equal(reward.result.accepted, true);
  assert.equal(step(), 'probe');   // weiter am Hof und in Branniks Schmiede: k29.test.mjs, k28.test.mjs
  assert.equal(vote(1, 'gabe', 'step').result.reason, 'locked');
  return sim.readState().records.ability.steinruf;
}

for (const peaceful of [true, false]) {
  const mode = peaceful ? 'Friedlich' : 'Regulär';
  test(`${mode}: Erzabbau, gehaltenes Gatter und einmaliger Steinruf`, () => {
    assert.deepEqual(start(peaceful), { from: id });
  });
}
