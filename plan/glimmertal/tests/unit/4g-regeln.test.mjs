import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { actCalm, openUp, winFight } from '../waechter.mjs';

const { validateChapter, withStory, storyView } = await import(mod('glimmer/sim/story.js'));
const { createGuardianSystem } = await import(mod('glimmer/sim/encounters.js'));
const { createSimulation, baseRules } = await import(mod('glimmer/sim/actions.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { BODY, moveBody, raycast } = await import(mod('glimmer/world/collision.js'));

const blocks = blockTable();
const AIR = 'block.air';
const STONE = 'block.stone';
const PLANK = 'block.plank';
const marks = { start: [0, 3, 0], prolog: [1, 3, -1], bridge: [0, 3, 0], guardian: [1, 3, -1] };
const anchor = (placeId, anchorId) => placeId === 'test' ? marks[anchorId] : null;
const place = { id: 'test', anchors: Object.keys(marks).map((id) => ({ id })) };

const step = (id, next, extras = {}) => ({ id, next, title: id, text: { both: id }, when: null, ...extras });
const mark = (anchorId) => ({ placeId: place.id, anchorId });
const chapter = (id, steps, extras = {}) => ({
  id, format: 2, name: id, world: { name: id, seed: 1, places: [], startItems: {}, abilities: [] }, steps, ...extras,
});
const prolog = chapter('prolog', [
  step('thread', 'hedda', { agree: 'step', mark: mark('prolog'), then: [{ op: 'grant', abilityId: 'thread' }] }),
  step('hedda', 'frei', { agree: 'step', mark: mark('prolog'), when: { op: 'questDone', personId: 'hedda' } }),
  step('frei', null),
]);
const altwald = chapter('altwald', [
  step('start', 'bruecke', { agree: 'start', mark: mark('start') }),
  step('bruecke', 'waechter', {
    agree: 'step', mark: mark('bridge'),
    when: { op: 'hasItem', itemId: PLANK, min: 5, who: 'both' },
    then: [{ op: 'bridge', blockId: PLANK, costPerActor: 5, offsets: [[0, -2, 0], [1, -2, 0], [2, -2, 0]] }],
  }),
  step('waechter', 'gabe', {
    agree: 'encounter', mark: mark('guardian'),
    encounter: { id: 'wurzelwaechter', hits: 2, choices: ['verbinden', 'trennen'], answer: 'verbinden' },
  }),
  step('gabe', 'frei', { agree: 'step', mark: mark('guardian'), then: [{ op: 'grant', abilityId: 'formstab' }] }),
  step('frei', null),
], { requires: 'prolog' });
const chapters = { prolog, altwald };
const initial = () => ({
  rev: 0, worldId: 'vier-g', clock: { tick: 0 }, actors: { a: { pos: [-1.5, 2, 0.5] }, b: { pos: [1.5, 2, 1.5] } },
  records: {
    story: { prolog: { step: 'thread', done: [] }, altwald: { step: 'start', done: [] } },
    inventory: { a: { items: { [PLANK]: 6 } }, b: { items: { [PLANK]: 5 } } },
  },
});

function testWorld(edits = []) {
  const cells = new Map(edits.map(({ pos, blockId }) => [pos.join(','), blockId]));
  const inBounds = (x, y, z) => [-16 <= x && x < 16, 0 <= y && y < 16, -16 <= z && z < 16].every(Boolean);
  return {
    blocks, inBounds,
    getBlock: (...pos) => cells.get(pos.join(',')) ?? AIR,
    getIndex: (...pos) => blocks.index[cells.get(pos.join(',')) ?? AIR],
    applyChanges: (changes) => { for (const { pos, blockId } of changes) cells.set(pos.join(','), blockId); },
    edits: () => [...cells].map(([key, blockId]) => ({ pos: key.split(',').map(Number), blockId })),
  };
}

/** Wächter für die Partie dieser Datei, siehe waechter.mjs. */
const env = { system: createGuardianSystem({ chapters, anchor }), world: () => testWorld(), blocks, physics: { BODY, raycast }, ids: ['a', 'b'], chapterId: 'altwald', mark: marks.guardian, kind: 'faden' };

function play({ peaceful = false, begun = 'thread', altStep = 'start', edits = [] } = {}) {
  const state = initial();
  state.records.story.prolog.step = begun;
  state.records.story.altwald.step = altStep;
  state.blockEdits = edits;
  state.records.storySettings = { main: { peaceful } };
  const rules = withStory(baseRules, chapters, { anchor });
  let world, host, guest;
  function reopen(editState = () => {}) {
    const next = host ? JSON.parse(JSON.stringify(host.readState())) : state;
    editState(next);
    world = testWorld(next.blockEdits);
    const options = { state: next, rules, physics: { BODY, moveBody, raycast } };
    host = createSimulation({ ...options, world });
    guest = createSimulation({ ...options, world: testWorld(next.blockEdits) });
  }
  reopen();
  function send(actorId, kind, payload, actionId = (host.readState().lastActions[actorId]?.actionId ?? 0) + 1) {
    const out = host.submitAction({ actorId, actionId, kind, payload });
    if (out.delta) assert.equal(guest.applyDelta(out.delta).applied, true);
    assert.deepEqual(guest.readState(), host.readState(), 'beide Geräte halten denselben bestätigten Stand');
    return out;
  }
  function vote(actor, chapterId, stepId, purpose = 'step', extras = {}, actionId) {
    return send(actor, 'story.agree', { chapterId, stepId, purpose, ...extras }, actionId);
  }
  return {
    reopen, send, vote,
    strike: (actor) => send(actor, 'story.strike', { chapterId: 'altwald', stepId: 'waechter', weapon: null }),
    edit: reopen,
    state: () => host.readState(),
    block: (...pos) => world.getBlock(...pos),
    view: () => storyView(chapters, host.readState(), 'b', { anchor }),
  };
}

const reason = (out) => out.result.reason;

test('Fassung 2 prüft Operationen, Ortsanker und Wächterdaten', () => {
  for (const ch of Object.values(chapters)) assert.equal(validateChapter(ch, { blocks, places: [{ place }] }), ch);
  assert.throws(() => validateChapter(altwald, { blocks }), { reason: 'unknown_place' });
  const bad = structuredClone(altwald);
  bad.steps[2].encounter.answer = 'unbekannt';
  assert.throws(() => validateChapter(bad, { blocks, places: [{ place }] }), { reason: 'bad_encounter' });
  bad.steps[1].then[0].costPerActor = 0;
  assert.throws(() => validateChapter(bad, { blocks, places: [{ place }] }), { reason: 'bad_effect' });
});

test('Prolog: je Figur eine Wahl, gemeinsamer Faden und Hedda-Auftrag als Voraussetzung', () => {
  const run = play();
  assert.equal(reason(run.vote('a', 'altwald', 'start', 'start')), 'locked');
  run.vote('a', 'prolog', 'thread');
  assert.equal(run.vote('a', 'prolog', 'thread', 'step', {}, 2).delta, null);
  run.vote('a', 'prolog', 'thread');
  assert.equal(run.state().records.ability?.thread, undefined);
  assert.deepEqual(run.view().votes, { step: { a: true } });
  run.reopen();
  const second = run.vote('b', 'prolog', 'thread');
  assert.deepEqual(run.state().records.ability.thread, { from: 'prolog' });
  assert.equal(second.delta.records.filter((r) => r.collection === 'ability').length, 1);
  assert.equal(run.view().id, 'hedda');
  assert.equal(reason(run.vote('a', 'prolog', 'hedda')), 'locked');
  run.reopen((state) => { state.records.villageQuest = { hedda: { stage: 'completed' } }; });
  run.vote('a', 'prolog', 'hedda');
  run.vote('b', 'prolog', 'hedda');
  assert.equal(run.view().id, 'start');
});

test('Blickstrahl verwendet Blockdistanz auch mit einem unnormierten Zielvektor', () => {
  const world = testWorld([{ pos: [2, 3, 0], blockId: STONE }]);
  assert.equal(raycast(world, [0.5, 3.5, 0.5], [10, 0, 0], 1.49), null);
  const hit = raycast(world, [0.5, 3.5, 0.5], [10, 0, 0], 1.5);
  assert.deepEqual(hit.hit, [2, 3, 0]);
  assert.equal(hit.distance, 1.5);
});

test('Eingemauerter Stein: Versetzung und Start stimmen beide für sich ab', () => {
  const wall = [-1, 3, 0];
  const target = [0, 3, -2];
  const alternate = [0, 3, -3];
  const floor = [0, 2, -2];
  const head = [0, 4, -2];
  const run = play({ begun: 'frei', edits: [
    { pos: floor, blockId: STONE }, { pos: [0, 2, -3], blockId: STONE },
  ] });
  run.vote('b', 'altwald', 'start', 'start');
  run.reopen((state) => { state.blockEdits.push({ pos: wall, blockId: STONE }); });
  assert.equal(reason(run.vote('a', 'altwald', 'start', 'start')), 'no_sight');
  run.reopen((state) => { state.actors.a.pos = [-1.5, 2, -2.5]; });
  assert.equal(reason(run.vote('a', 'altwald', 'start', 'relocate', { target })), null);
  run.vote('b', 'altwald', 'start', 'relocate', { target: alternate });
  assert.deepEqual(run.view().mark, marks.start);
  assert.deepEqual(run.view().votes.relocate, { a: target, b: alternate });
  run.reopen((state) => { state.blockEdits.push({ pos: target, blockId: STONE }); });
  assert.equal(reason(run.vote('b', 'altwald', 'start', 'relocate', { target })), 'occupied');
  run.reopen((state) => {
    state.blockEdits = state.blockEdits.filter((e) => e.pos.join() !== target.join() && e.pos.join() !== floor.join());
  });
  assert.equal(reason(run.vote('b', 'altwald', 'start', 'relocate', { target })), 'not_ready');
  assert.deepEqual(run.view().mark, marks.start);
  run.reopen((state) => { state.blockEdits.push({ pos: floor, blockId: STONE }, { pos: head, blockId: STONE }); });
  assert.equal(reason(run.vote('b', 'altwald', 'start', 'relocate', { target })), 'occupied');
  assert.deepEqual(run.view().mark, marks.start);
  run.reopen((state) => {
    state.blockEdits = state.blockEdits.filter((e) => e.pos.join() !== head.join());
    state.actors.a.pos = [-10.5, 2, 0.5];
  });
  assert.equal(reason(run.vote('b', 'altwald', 'start', 'relocate', { target })), 'partner_away');
  run.reopen((state) => { state.actors.a.pos = [-1.5, 2, -2.5]; state.actors.b.pos = [1.5, 2, -1.5]; });
  assert.equal(reason(run.vote('b', 'altwald', 'start', 'relocate', { target })), null);
  assert.equal(run.block(...wall), STONE);
  assert.deepEqual(run.view().mark, target);
  assert.deepEqual(run.view().votes, {});
  run.vote('a', 'altwald', 'start', 'start');
  run.reopen((state) => { state.actors.a.pos = [-10.5, 2, 0.5]; });
  assert.equal(reason(run.vote('b', 'altwald', 'start', 'start')), 'partner_away');
  run.reopen((state) => { state.actors.a.pos = [-1.5, 2, -2.5]; });
  run.vote('b', 'altwald', 'start', 'start');
  assert.equal(run.view().id, 'bruecke');
  assert.deepEqual(run.state().records.story.altwald.stone, target);
});

test('Brücke ist reguläre Voraussetzung, erhält Spielerblöcke und verbucht Kosten atomar', () => {
  const placed = [1, 1, 0];
  const run = play({ begun: 'frei', altStep: 'bruecke', edits: [{ pos: placed, blockId: STONE }] });
  assert.equal(reason(run.strike('a')), 'locked');
  assert.equal(reason(run.vote('a', 'altwald', 'gabe')), 'locked');
  run.vote('a', 'altwald', 'bruecke');
  assert.equal(run.block(0, 1, 0), AIR);
  run.reopen((state) => { state.records.inventory.a.items[PLANK] = 4; });
  assert.equal(reason(run.vote('b', 'altwald', 'bruecke')), 'locked');
  assert.equal(run.state().records.inventory.b.items[PLANK], 5);
  run.reopen((state) => { state.records.inventory.a.items[PLANK] = 6; });
  const out = run.vote('b', 'altwald', 'bruecke');
  assert.equal(reason(out), null);
  assert.equal(out.delta.blocks.length, 2);
  assert.equal(run.block(...placed), STONE);
  assert.equal(run.block(0, 1, 0), PLANK);
  assert.equal(run.state().records.inventory.a.items[PLANK], 1);
  assert.equal(run.state().records.inventory.b.items[PLANK], undefined);
  assert.equal(run.view().id, 'waechter');
  assert.equal(reason(run.vote('b', 'altwald', 'bruecke')), 'locked');
});

for (const peaceful of [true, false]) test(`Wächter und einmalige Gabe (${peaceful ? 'friedlich' : 'Kampf'})`, () => {
  const run = play({ begun: 'frei', altStep: 'waechter', peaceful });
  const riddle = (id, choice) => run.vote(id, 'altwald', 'waechter', 'riddle', { choice });
  if (peaceful) {
    assert.equal(reason(run.strike('a')), 'locked');
    riddle('a', 'trennen');
    riddle('b', 'trennen');
    assert.equal(run.view().id, 'waechter');
    assert.deepEqual([run.view().votes, run.view().encounter.wrong], [{}, { choice: 'trennen', n: 1 }], 'gemeinsam falsch: die Stimmen sind wieder frei');
    riddle('a', 'trennen');
    riddle('b', 'verbinden');
    assert.deepEqual(run.view().votes.riddle, { a: 'trennen', b: 'verbinden' });
    assert.equal('answer' in run.view().encounter, false);
    run.reopen();
    riddle('a', 'verbinden');
    assert.equal(run.view().id, 'waechter', 'erst die Handlung löst ihn');
    actCalm(run, env);
  } else {
    assert.equal(reason(riddle('a', 'verbinden')), 'locked');
    assert.equal(reason(run.strike('b')), 'not_ready');
    winFight(run, env, { rounds: 1 });
    assert.equal(run.view().encounter.hits, 1);
    const target = openUp(run, env);
    assert.equal(reason(run.strike(target)), 'not_ready', 'die Angesehene trifft nicht');
    winFight(run, env);
  }
  assert.equal(run.view().id, 'gabe');
  assert.equal(run.state().records.ability?.formstab, undefined);
  run.vote('a', 'altwald', 'gabe');
  run.reopen();
  const out = run.vote('b', 'altwald', 'gabe');
  assert.equal(out.delta.records.filter((r) => r.collection === 'ability').length, 1);
  run.reopen();
  assert.equal(run.vote('b', 'altwald', 'gabe', 'step', {}, out.result.actionId).delta, null);
  assert.equal(reason(run.vote('b', 'altwald', 'gabe')), 'locked');
  assert.deepEqual(run.state().records.ability.formstab, { from: 'altwald' });
  assert.equal(run.state().records.story.altwald.done.filter((id) => id === 'gabe').length, 1);
  assert.equal(run.view(), null);
});
