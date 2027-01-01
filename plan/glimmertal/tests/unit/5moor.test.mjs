import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';
import { actCalm, winFight } from '../waechter.mjs';
import { anchor, blocks, chapters, bySlot, gateCells, read, sample, save, scene, sceneState, stations } from '../browser/pages/5moor-fixture.mjs';

const { createGuardianSystem } = await import(mod('glimmer/sim/encounters.js'));
const physics = await import(mod('glimmer/world/collision.js'));
const file = readFileSync(new URL(sample, new URL('../browser/pages/', import.meta.url)), 'utf8');
const id = 'daemmermoor';
const done = (state) => state.records.story[id];
const type = (world, x, y, z) => blocks.list[blocks.index[world.getBlock(x, y, z)]];
const stationSlots = ['mark', 'partnerMark'];
const stationLocations = ['moorlicht-west', 'moorlicht-ost'];

function walkable(world, ...points) {
  for (let i = 1; i < points.length; i++) {
    const [x0, z0] = points[i - 1];
    const [x1, z1] = points[i];
    assert.ok(x0 === x1 || z0 === z1, 'orthogonaler Wegabschnitt');
    const dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0);
    for (let n = 0; n <= Math.abs(x1 - x0) + Math.abs(z1 - z0); n++) {
      const x = x0 + n * dx, z = z0 + n * dz;
      assert.ok(type(world, x, 19, z).solid, `Boden bei ${x}/${z}`);
      for (const y of [20, 21]) assert.equal(world.getBlock(x, y, z), 'block.air', `Kopfraum bei ${x}/${y}/${z}`);
    }
  }
}

function party(peaceful, unlocked = true, edit = () => {}) {
  const state = sceneState(file, peaceful, unlocked);
  const actors = bySlot(state).map(({ id: actorId }) => actorId);
  edit(state);
  let host = scene(state);
  let peer = scene(state);
  function open(next) {
    host = scene(next);
    peer = scene(next);
  }
  return {
    at(first, second) {
      const next = host.sim.readState();
      [first, second].forEach((station, slot) => {
        next.actors[actors[slot]].pos = stations[station].map((n, i) => n + (i === 1 ? 0 : .5));
      });
      open(next);
    },
    edit(change) { const next = structuredClone(host.sim.readState()); change(next); open(next); },
    strike(actorId) { return accept(this.send(actors.indexOf(actorId), { weapon: null }, 'story.strike')); },
    env: { system: createGuardianSystem({ chapters, anchor }), world: () => host.world, blocks, physics, ids: [...actors].sort(), chapterId: id, mark: stations.waechterin, kind: 'faeden' },
    reload() { open(read(save(host.sim.readState()))); },
    send(slot, fields, kind = 'story.agree', stepId = done(host.sim.readState()).step) {
      const actorId = actors[slot];
      const actionId = (host.sim.readState().lastActions[actorId]?.actionId ?? 0) + 1;
      const out = host.sim.submitAction({ actorId, actionId, kind, payload: { chapterId: id, stepId, ...fields } });
      if (out.delta) assert.equal(peer.sim.applyDelta(out.delta).applied, true);
      assert.deepEqual(peer.sim.readState(), host.sim.readState());
      return out;
    },
    state: () => host.sim.readState(),
    world: () => host.world,
  };
}

function accept(out) {
  assert.equal(out.result.accepted, true, out.result.reason);
  return out.delta;
}

test('Bohlenwege verbinden das Hofplateau mit beiden Moorlichtern', () => {
  const { world } = scene(sceneState(file, false));
  walkable(world, [-18, 13], [-18, 20], [-20, 20], [-20, 24]);
  walkable(world, [-20, 22], [-31, 22], [-31, 24]);
  assert.ok(gateCells.every((pos) => world.getBlock(...pos) === 'block.fence'));
  assert.equal(world.getBlock(-28, 18, 23), 'block.water');
});

test('Der abgeschlossene Vorgänger schaltet den Kapitelstart frei', () => {
  const run = party(false, false);
  run.at('story-stein', 'story-stein');
  assert.equal(run.send(0, { purpose: 'start' }).result.reason, 'locked');
});

function complete(peaceful) {
  const run = party(peaceful);
  run.at('story-stein', 'story-stein');
  accept(run.send(0, { purpose: 'start' }));
  assert.equal(done(run.state()).step, 'start');
  accept(run.send(1, { purpose: 'start' }));
  assert.equal(done(run.state()).step, 'moorlichter');

  const [west, east] = stationLocations;
  const [mark, partnerMark] = stationSlots;
  const [first, second] = peaceful ? [1, 0] : [0, 1];
  run.at(west, west);
  accept(run.send(first, { purpose: 'stations', station: mark }));
  accept(run.send(second, { purpose: 'stations', station: mark }));
  assert.equal(done(run.state()).step, 'moorlichter');
  assert.equal(run.send(second, { purpose: 'stations', station: partnerMark }).result.reason, 'out_of_reach');

  run.at(...(peaceful ? [east, 'eingang'] : ['eingang', east]));
  assert.equal(run.send(second, { purpose: 'stations', station: partnerMark }).result.reason, 'partner_away', 'vorige Zusage räumlich neu prüfen');
  run.at(...(peaceful ? [east, west] : [west, east]));
  run.reload();
  const gate = accept(run.send(second, { purpose: 'stations', station: partnerMark }));
  assert.equal(gate.blocks.length, gateCells.length);
  assert.ok(gateCells.every((pos) => run.world().getBlock(...pos) === 'block.air'));
  walkable(run.world(), [-31, 24], [-31, 26], [-25, 26], [-25, 30]);
  walkable(run.world(), [-20, 24], [-20, 26], [-25, 26], [-25, 30]);

  run.at('waechterin', 'waechterin');
  if (peaceful) {
    accept(run.send(0, { purpose: 'riddle', choice: 'heimleuchten' }));
    accept(run.send(1, { purpose: 'riddle', choice: 'verbergen' }));
    assert.equal(done(run.state()).step, 'waechterin');
    run.reload();
    accept(run.send(1, { purpose: 'riddle', choice: 'heimleuchten' }));
    assert.equal(done(run.state()).step, 'waechterin');
    actCalm(run, run.env);
  } else {
    assert.equal(run.send(0, { weapon: null }, 'story.strike').result.reason, 'not_ready');
    winFight(run, run.env, { rounds: 2 });
    run.reload();
    assert.equal(done(run.state()).encounter.hits, 2);
    winFight(run, run.env);
  }
  assert.equal(done(run.state()).step, 'gabe');
  accept(run.send(0, { purpose: 'step' }));
  assert.equal(run.state().records.ability.lichtsaat, undefined);
  const granted = accept(run.send(1, { purpose: 'step' }));
  assert.equal(granted.records.filter(({ id: record }) => record === 'lichtsaat').length, 1);
  assert.equal(run.send(0, { purpose: 'step' }, 'story.agree', 'gabe').result.reason, 'locked');
  run.reload();
  return { story: done(run.state()), ability: run.state().records.ability.lichtsaat };
}

test('Reguläre und friedliche Begegnung ergeben denselben gespeicherten Abschluss', () => {
  const regular = complete(false);
  assert.deepEqual(complete(true), regular);
  assert.deepEqual(regular, {
    story: { step: 'heimkehr', done: ['start', 'moorlichter', 'waechterin', 'gabe'] },
    ability: { from: id },
  });
});

test('Das Öffnen des Moortors erhält einen selbst gesetzten anderen Block', () => {
  const run = party(false, true, (state) => {
    state.records.story[id] = { step: 'moorlichter', done: ['start'] };
    state.blockEdits.push({ pos: gateCells[0], blockId: 'block.plank' });
  });
  run.at(...stationLocations);
  accept(run.send(0, { purpose: 'stations', station: 'mark' }));
  const opened = accept(run.send(1, { purpose: 'stations', station: 'partnerMark' }));
  assert.equal(opened.blocks.length, gateCells.length - 1);
  assert.equal(run.world().getBlock(...gateCells[0]), 'block.plank');
});
