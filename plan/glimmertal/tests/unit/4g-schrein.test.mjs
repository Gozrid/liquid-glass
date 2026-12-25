import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { WORLD, STORY_CHAPTERS, blockTable, storyWorld } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { baseRules, createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { validateChapter, withStory } = await import(mod('glimmer/sim/story.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { BODY, moveBody, raycast } = await import(mod('glimmer/world/collision.js'));

const blocks = blockTable();
const { places } = storyWorld();
const meta = { ...WORLD, seed: 20261203 };
const floor = [-34, 20, 1.5];

function start({ edits = [], withThread = true } = {}) {
  const world = createWorld({ meta, places, blocks, edits });
  const anchor = (placeId, anchorId) => world.anchors().find(({ placeId: id, id: name }) => id === placeId && name === anchorId)?.pos;
  const state = {
    rev: 0, worldId: '4g-schrein', clock: { tick: 0 }, actors: {
      a: { pos: [-33.5, 20, 1.5], yaw: 0, pitch: 0 }, b: { pos: [-32.5, 20, 1.5], yaw: 0, pitch: 0 },
    },
    records: { ability: withThread ? { thread: { from: 'prolog' } } : {}, story: {
      prolog: { step: 'frei', done: ['bruchlandung', 'glimmerfaden', 'ankunft'] },
      altwald: { step: 'schrein', done: ['start', 'bruecke'] },
    } },
  };
  const simulation = createSimulation({ world, state, rules: withStory(baseRules, STORY_CHAPTERS, { anchor }), physics: { BODY, moveBody, raycast } });
  const send = (actorId, kind, payload) => simulation.submitAction({ actorId, kind, payload,
    actionId: (simulation.readState().lastActions[actorId]?.actionId ?? 0) + 1 }).result;
  return {
    state: () => simulation.readState().records.story.altwald,
    hold: (actorId, target) => send(actorId, 'thread.hold', { target }),
    release: (actorId) => send(actorId, 'thread.release', {}),
    agree: (actorId) => send(actorId, 'story.agree', { chapterId: 'altwald', stepId: 'schrein', purpose: 'step' }),
    move: (actorId) => { for (let i = 0; i < 7; i++) simulation.step(0.05, { [actorId]: { right: 1 } }); },
  };
}

test('threadAtMark benötigt im Kapitelformat 2 einen Ortsanker und keine Blockkennung', () => {
  const chapter = structuredClone(STORY_CHAPTERS.altwald);
  const options = { blocks, places, validatePlace };
  assert.equal(validateChapter(chapter, options), chapter);
  const shrine = chapter.steps.find(({ id }) => id === 'schrein');
  shrine.when.blockId = 'block.lantern';
  assert.throws(() => validateChapter(chapter, options), { reason: 'unknown_field' });
  delete shrine.when.blockId;
  delete shrine.mark;
  assert.throws(() => validateChapter(chapter, options), { reason: 'bad_mark' });
  const legacy = { format: 1, id: 'legacy', name: 'Fassung 1', world: chapter.world, steps: [
    { ...shrine, mark: { placeId: 'altwald', anchorId: 'schrein' } }, chapter.steps.at(-1),
  ] };
  delete legacy.steps[0].agree;
  delete legacy.steps[0].use;                    // wie agree nur in Fassung 2 (Korrekturen G1)
  assert.throws(() => validateChapter(legacy, options), { reason: 'unknown_op' });
});

test('Ohne erworbenen, aktiven Glimmerfaden am Tor ist keine Zustimmung möglich', () => {
  const unopened = start({ withThread: false });
  assert.equal(unopened.hold('a', floor).reason, 'locked');
  assert.equal(unopened.agree('b').reason, 'locked');
  const run = start();
  assert.equal(run.agree('a').reason, 'locked');
  assert.equal(run.hold('a', [-30.5, 20, 1.5]).accepted, true);
  assert.equal(run.agree('b').reason, 'locked');
  assert.equal(run.state().votes, undefined);
});

test('Zustimmung beider Figuren braucht Fadenlicht bis zum Abschluss, auch nach umgebautem Tor', () => {
  const run = start({ edits: [
    { pos: [-34, 20, -1], blockId: 'block.air' },
    { pos: [-34, 20, 3], blockId: 'block.air' },
    { pos: [-34, 19, 1], blockId: 'block.plank' },
  ] });
  assert.equal(run.hold('a', floor).accepted, true);
  assert.equal(run.agree('b').accepted, true);
  assert.equal(run.state().step, 'schrein');
  assert.equal(run.release('a').accepted, true);
  assert.equal(run.agree('a').reason, 'locked');
  assert.equal(run.hold('a', floor).accepted, true);
  run.move('a');
  assert.equal(run.agree('a').reason, 'locked');
  assert.equal(run.hold('b', floor).accepted, true);
  assert.equal(run.agree('a').accepted, true);
  assert.equal(run.state().step, 'waechter');
  assert.deepEqual(run.state().done, ['start', 'bruecke', 'schrein']);
});
