import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { actCalm, winFight } from '../waechter.mjs';

const { blockTable, STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
const { baseRules, createSimulation, formRules } = await import(mod('glimmer/sim/actions.js'));
const { farmRules } = await import(mod('glimmer/sim/farm.js'));
const { withStory, storyView } = await import(mod('glimmer/sim/story.js'));
const { createGuardianSystem } = await import(mod('glimmer/sim/encounters.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { BODY, moveBody, raycast } = await import(mod('glimmer/world/collision.js'));

const blocks = blockTable();
const AIR = 'block.air';
const PLANK = 'block.plank';
const STONE = 'block.stone';
const SEED = 'item.seed.carrot';
const meta = { seed: 7, generator: 0, bounds: { min: [-8, 0, -8], max: [8, 16, 8] } };
const guardian = [0, 2, 1];
const anchor = (placeId, id) => placeId === 'altwald' && id === 'waechter' ? guardian : null;

function play({ ability = {}, count = 8, edits = [], actors = [[-1.5, 1, 0.5], [2.5, 1, 0.5]], ghost = {} } = {}) {
  const cp = {
    ...meta, format: 1, worldId: '4s', rev: 0, clock: { tick: 0 }, lastActions: {}, places: [], blockEdits: edits,
    actors: Object.fromEntries(actors.map((pos, i) => [['a', 'b'][i], { pos, yaw: 0, pitch: 0 }])),
    records: {
      ability, ghost,
      inventory: { a: { items: { [PLANK]: count, [SEED]: 12 } }, b: { items: { [PLANK]: count } } },
      story: { prolog: { step: 'frei', done: [] }, altwald: { step: 'waechter', done: [] } },
    },
  };
  let world, host, guest;
  function open(state, localPeaceful = false) {
    world = createWorld({ meta, blocks, edits: state.blockEdits });
    // Absichtlich eine sachfremde Option mitreichen: nur der Weltzustand soll die Spielweise bestimmen.
    const options = {
      state, physics: { BODY, moveBody, raycast },
      rules: withStory({ ...baseRules, ...formRules, ...farmRules }, STORY_CHAPTERS, { anchor, peaceful: localPeaceful }),
    };
    host = createSimulation({ ...options, world });
    guest = createSimulation({ ...options, world: createWorld({ meta, blocks, edits: state.blockEdits }) });
  }
  open(cp);
  function act(actorId, kind, payload, actionId = (host.readState().lastActions?.[actorId]?.actionId ?? 0) + 1) {
    const out = host.submitAction({ actorId, actionId, kind, payload });
    if (out.delta) assert.equal(guest.applyDelta(out.delta).applied, true);
    assert.deepEqual(host.readState(), guest.readState());
    return out;
  }
  return {
    act,
    form: (actor, from, to, blockId = PLANK, actionId) => act(actor, 'form.place', { from, to, blockId }, actionId),
    reopen: (localPeaceful) => open(JSON.parse(JSON.stringify(guest.readState())), localPeaceful),
    edit(change) { const s = JSON.parse(JSON.stringify(host.readState())); change(s); open(s); },
    strike: (id) => act(id, 'story.strike', { chapterId: 'altwald', stepId: 'waechter', weapon: null }),
    state: () => host.readState(),
    block: (...pos) => world.getBlock(...pos),
  };
}

const guard = { system: createGuardianSystem({ chapters: STORY_CHAPTERS, anchor }), world: () => createWorld({ meta, blocks, edits: [] }), blocks, physics: { BODY, raycast }, ids: ['a', 'b'], chapterId: 'altwald', mark: guardian, kind: 'faden' };
const reason = ({ result }) => result.reason;
const formstab = { formstab: { from: 'altwald' } };
const thread = { thread: { from: 'prolog' } };
const L = [0, 2, 1];
const R = [2, 2, 1];
const ghost = { '1,2,1': { by: 'b', pos: [1, 2, 1], blockId: STONE } };

test('Formstab: Freischaltung, Reihe von rechts, Wand von oben und genau einmal je Aktion', () => {
  const locked = play();
  assert.equal(reason(locked.form('a', L, R)), 'locked');

  const run = play({ ability: formstab, ghost });
  const result = run.form('a', R, L);
  assert.deepEqual(result.delta.blocks.map(({ pos }) => pos), [L, [1, 2, 1], R]);
  assert.deepEqual(result.delta.records.find((r) => r.collection === 'ghost'), { collection: 'ghost', id: '1,2,1', value: null });
  assert.equal(run.state().records.inventory.a.items[PLANK], 5);
  assert.equal(run.state().records.inventory.b.items[PLANK], 8);
  assert.equal(run.form('a', R, L, PLANK, result.result.actionId).delta, null);
  assert.equal(reason(run.form('b', R, L)), 'occupied');

  run.reopen();
  const wall = run.form('b', [3, 3, 1], [1, 2, 1]);
  assert.equal(reason(wall), 'occupied');
  const moved = run.form('b', [3, 3, 2], [1, 2, 2]);
  assert.equal(moved.delta.blocks.length, 6);
  assert.equal(run.state().records.inventory.b.items[PLANK], 2);
  assert.equal(run.state().records.inventory.a.items[PLANK], 5);
});

test('Formstab: ein Fehler in der letzten Zelle ändert weder Vorgängerzellen noch Material oder Vorschläge', () => {
  for (const [options, expected, existing] of [
    [{ edits: [{ pos: R, blockId: STONE }] }, 'occupied', STONE],
    [{ actors: [[-1.5, 1, 0.5], [2.5, 1, 1.5]] }, 'blocked_by_actor', AIR],
    [{ count: 2 }, 'no_material', AIR],
  ]) {
    const run = play({ ability: formstab, ghost, ...options });
    const before = run.state().records;
    const out = run.form('a', L, R);
    assert.equal(reason(out), expected);
    assert.deepEqual(out.delta.blocks, []);
    assert.deepEqual(out.delta.records.map(({ collection }) => collection), ['lastActions']);
    assert.equal(run.block(...L), AIR);
    assert.equal(run.block(1, 2, 1), AIR);
    assert.equal(run.block(...R), existing);
    assert.deepEqual(run.state().records, before);
  }
});

test('Formstab: Grundriss, Weltgrenze, Zellreichweite und Itemprüfung', () => {
  const run = play({ ability: formstab });
  assert.equal(reason(run.form('a', L, [2, 3, 2])), 'invalid');
  assert.equal(reason(run.form('a', L, [8, 2, 1])), 'out_of_bounds');
  assert.equal(reason(run.form('a', L, [7, 2, 1])), 'out_of_reach');
  // Gegenüberliegende Eckzellen sind erreichbar, die seitliche Ecke des Rechtecks ist zu weit weg.
  assert.equal(reason(run.form('a', [-1, 2, 4], [2, 2, 1])), 'out_of_reach');
  for (const id of [SEED, AIR, 'block.unbekannt']) assert.equal(reason(run.form('a', L, R, id)), 'no_material');
  assert.equal(reason(run.form('a', [0, , 1], R)), 'invalid');
  const point = run.form('a', L, L);
  assert.deepEqual(point.delta.blocks, [{ pos: L, blockId: PLANK }]);
  assert.equal(run.state().records.inventory.a.items[PLANK], 7);
});

test('Faden im regulären Spiel: Reichweite, Weltgrenze, Sicht und kooperatives Saatgut mit beiden Rollen', () => {
  const source = [0, 2, 1];
  const target = [0, 2.5, 1.5];
  const edits = [{ pos: source, blockId: 'block.seeds' }];
  const locked = play({ edits });
  assert.equal(reason(locked.act('a', 'thread.hold', { target })), 'locked');

  const obstructed = play({ ability: thread, edits: [...edits, { pos: [-1, 2, 0], blockId: STONE }] });
  assert.equal(reason(obstructed.act('a', 'thread.hold', { target })), 'no_sight');
  const range = play({ ability: thread, edits });
  assert.equal(reason(range.act('a', 'thread.hold', { target: [20, 2.5, 0.5] })), 'out_of_reach');
  assert.equal(reason(range.act('a', 'thread.hold', { target: [-9, 2.5, 0.5] })), 'out_of_bounds');

  for (const [holder, gatherer, goal] of [['a', 'b', target], ['b', 'a', [1, 2.5, 1.5]]]) {
    const run = play({ ability: thread, edits });
    assert.equal(reason(run.act(gatherer, 'seed.take', { pos: source })), 'not_lit');
    assert.equal(reason(run.act(holder, 'thread.hold', { target: goal })), null);
    assert.equal(reason(run.act(holder, 'seed.take', { pos: source })), 'own_thread');
    run.reopen();
    const gather = run.act(gatherer, 'seed.take', { pos: source });
    assert.equal(reason(gather), null);
    assert.equal(run.block(...source), AIR);
    assert.equal(run.state().records.inventory.a.items[SEED], 15);
    assert.equal(run.state().records.inventory.b.items[SEED], 3);
    assert.equal(run.act(gatherer, 'seed.take', { pos: source }, gather.result.actionId).delta, null);
  }
});

test('Friedlich ist die bestätigte Weltregel, auf Gast und bei neuer Gastgeberrolle', () => {
  const run = play();
  const target = { chapterId: 'altwald', stepId: 'waechter' };
  const fight = (id) => run.strike(id);
  const riddle = (id) => run.act(id, 'story.agree', { ...target, purpose: 'riddle', choice: 'verbinden' });
  assert.equal(reason(riddle('a')), 'locked');
  assert.equal(reason(run.act('a', 'story.peaceful', { enabled: 'true' })), 'invalid');
  const change = run.act('b', 'story.peaceful', { enabled: true });
  assert.deepEqual(change.delta.records.find((r) => r.collection === 'storySettings'), {
    collection: 'storySettings', id: 'main', value: { peaceful: true },
  });
  assert.equal(reason(fight('a')), 'locked');
  assert.equal(reason(riddle('a')), null);
  run.reopen(false);
  assert.equal(storyView(STORY_CHAPTERS, run.state(), 'b', { anchor, peaceful: false }).peaceful, true);
  assert.equal(reason(fight('b')), 'locked');
  assert.equal(reason(riddle('b')), null);
  assert.equal(run.state().records.story.altwald.step, 'waechter');
  actCalm(run, guard);
  assert.equal(run.state().records.story.altwald.step, 'gabe');
  for (const id of ['b', 'a']) {
    assert.equal(reason(run.act(id, 'story.agree', { chapterId: 'altwald', stepId: 'gabe', purpose: 'step' })), null);
  }
  assert.deepEqual(run.state().records.ability.formstab, { from: 'altwald' });
  assert.equal(reason(run.form('a', L, R)), null);
  assert.equal(reason(run.form('b', [0, 2, 2], [2, 2, 2])), null);
  assert.equal(reason(run.act('a', 'story.peaceful', { enabled: false })), null);
  assert.deepEqual(run.state().records.storySettings.main, { peaceful: false });

  // Auch eine alte Welt ohne Einstellung bleibt bei normalem Kampf, unabhängig von einer lokalen Vorgabe.
  const normal = play();
  normal.reopen(true);
  assert.equal(storyView(STORY_CHAPTERS, normal.state(), 'b', { anchor, peaceful: true }).peaceful, false);
  winFight(normal, guard);
  assert.equal(normal.state().records.story.altwald.step, 'gabe');
});
