// k27 · Wächterkampf in Runden (W2) und Wächter antworten im Rätsel (G10), in echten Welten mit echter Bewegung.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';
import { playedWorld, open } from '../szenen/welt.mjs';
import { battle, moveOf, places, until } from '../waechter.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const { createSimulation, baseRules } = await load('sim/actions.js');
const { withStory, storyView, storyMarks, storyTargetAt, storyReady, travelCells } = await load('sim/story.js');
const E = await load('sim/encounters.js');
const { combatRules, createCreatureSystem, creatureConfig, isDown, mutOf } = await load('sim/creatures.js');
const { reviveRules } = await load('sim/thread.js');
const { daySystem } = await load('sim/clock.js');
const { GUARDIANS, WEAPONS, COMBAT } = await load('content/creatures.js');
const { STORY_CHAPTERS, WORLD, blockTable } = await load('content/catalog.js');
const { decodeWorld } = await load('save/codec.js');
const { validatePlace } = await load('place-format.js');
const physics = await load('world/collision.js');
const { stepActor } = await load('sim/movement.js');

const FIGHTS = ['altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale'];
const guardStep = (id) => STORY_CHAPTERS[id].steps.find((s) => s.agree === 'encounter');
const beforeGuard = (id) => STORY_CHAPTERS[id].steps[STORY_CHAPTERS[id].steps.indexOf(guardStep(id)) - 1].id;
const clone = (v) => JSON.parse(JSON.stringify(v));

const worlds = new Map();      // je Stand eine Welt: gleiche Kennungen in jedem Durchgang
/** Partie am Wächter eines Kapitels: Gastgeberin mit den Systemen aus play.js, Gast spielt jedes Delta nach. */
function arena(chapterId, { peaceful = false, change = () => {}, far = false, from = null } = {}) {
  const key = `${chapterId}/${peaceful}`, cp = clone(from ?? worlds.get(key) ?? worlds.set(key, playedWorld(chapterId, beforeGuard(chapterId), { peaceful })).get(key));
  cp.lastActions = {};
  change(cp);
  const step = guardStep(chapterId);
  let host, guest, base, deltas = [], n = 0;
  const ids = Object.keys(cp.actors).sort((a, b) => cp.actors[a].slot - cp.actors[b].slot);
  function boot(state) {
    base = open(clone(state), { scenes: [] });
    const make = (w, systems) => createSimulation({ world: w.world, state: clone(state), physics: { BODY: physics.BODY, moveBody: physics.moveBody, raycast: physics.raycast }, blocks: w.blocks,
      config: { ...WORLD.config, village: w.village, creatures: creatureConfig({ places: w.setting.places, anchors: w.anchors }) }, systems,
      rules: withStory({ ...baseRules, ...combatRules, ...reviveRules, 'pruefung.setzen': (ctx, { payload }) => payload }, STORY_CHAPTERS, { anchor: w.anchor }) });
    host = make(base, [daySystem, E.createGuardianSystem({ chapters: STORY_CHAPTERS, anchor: base.anchor }), createCreatureSystem({ marks: (r) => storyMarks(STORY_CHAPTERS, r, base.anchor) })]);
    guest = make(open(clone(state), { scenes: [] }), []);
    n = Math.max(0, ...Object.values(state.lastActions ?? {}).map((a) => a.actionId ?? 0));
  }
  boot(cp);
  const run = {
    ids, step, chapterId, deltas,
    state: () => host.readState(), records: () => host.readState().records, tickNow: () => host.readState().clock.tick,
    rec: () => host.readState().records.story[chapterId], e: () => host.readState().records.story[chapterId].encounter ?? null,
    anchor: (...a) => base.anchor(...a), world: () => base.world,
    act(i, kind, payload) { const out = host.submitAction({ actorId: ids[i], actionId: ++n, kind, payload }); if (out.delta) { assert.equal(guest.applyDelta(clone(out.delta)).applied, true); deltas.push(out.delta); } return out.result; },
    ok(...a) { const r = run.act(...a); assert.equal(r.reason ?? null, null, JSON.stringify(a.slice(0, 3))); return r; },
    put: (out) => run.ok(0, 'pruefung.setzen', { flush: true, ...out }),
    tick(inputs = {}, count = 1) { for (let k = 0; k < count; k++) { const out = host.step(0.05, inputs); run.live = out.actors; for (const { delta: d } of out.deltas) { deltas.push(d); assert.equal(guest.applyDelta(clone(d)).applied, true, JSON.stringify(d.cause)); } } },
    same() { const d = host.flush(); if (d) guest.applyDelta(clone(d)); assert.deepEqual(clone(guest.readState()), clone(host.readState())); },
    reload() { host.flush(); boot(clone(host.readState())); },
    mark: null,
    at(i, dx, dz, yaw) { run.put({ move: { [ids[i]]: [run.mark[0] + 0.5 + dx, run.mark[1], run.mark[2] + 0.5 + dz] } }); if (yaw !== undefined) host.step(0.05, { [ids[i]]: { yaw } }); },
    gone(i) { const c = travelCells((p) => base.world.getBlock(...p), base.blocks, run.anchor('weidenhang', 'spawn.1'), 1)[0]; run.put({ move: { [ids[i]]: [c[0] + 0.5, c[1], c[2] + 0.5] } }); },
    pos: (i) => host.readState().actors[ids[i]].pos,
    phase: (p, max = 400) => until(() => run.tick(), () => run.e()?.phase === p, max, `Phase ${p} in ${chapterId}`),
    strike: (i, weapon = null) => run.act(i, 'story.strike', { chapterId, stepId: step.id, weapon }),
    choose: (i, choice) => run.ok(i, 'story.agree', { chapterId, stepId: step.id, purpose: 'riddle', choice }),
    target: () => ids.indexOf(run.e().target),
    view: (i = 0) => storyView(STORY_CHAPTERS, host.readState(), ids[i], { anchor: base.anchor, partner: ['Bo', 'Ada'][i] }),
    prop: () => E.guardianProps(STORY_CHAPTERS, host.readState().records, base.anchor)[0],
  };
  run.mark = base.anchor(step.mark.placeId, step.mark.anchorId);
  const cells = travelCells((p) => base.world.getBlock(...p), base.blocks, run.mark, 6).slice(1);
  if (!far) for (const i of [0, 1]) run.put({ move: { [ids[i]]: [cells[i * 2][0] + 0.5, cells[i * 2][1], cells[i * 2][2] + 0.5] } });
  return run;
}

/** Mit echter Bewegung aus der Fläche laufen: kürzeste von 16 Richtungen. → Eingabe je Bild oder null */
function escape(run, i, zones) {
  const start = run.state().actors[run.ids[i]], wide = zones.map((z) => ({ ...z, r: z.r + 0.2, b: z.b + 0.2, l: z.l }));
  let best = null;
  for (let k = 0; k < 16; k++) {
    let a = { ...start }, m = { vel: [0, 0, 0], onGround: true };
    const input = { forward: 1, yaw: k * Math.PI / 8 };
    for (let t = 1; t <= 34; t++) {
      ({ actor: a, motion: m } = stepActor(run.world(), physics, a, m, input, 0.05));
      if (a.pos[1] < start.pos[1] - 0.6) break;
      if (E.inZones(wide, a.pos)) continue;
      for (let k = 0; k < 20; k++) ({ actor: a, motion: m } = stepActor(run.world(), physics, a, m, {}, 0.05));     // und danach steht sie sicher
      if (a.pos[1] > start.pos[1] - 0.6 && (!best || t < best.t)) best = { t, input };
      break;
    }
  }
  return best;
}
function dodge(run, zones) {
  const plans = run.ids.map((id, i) => (E.inZones(zones, run.pos(i)) ? escape(run, i, zones) : { t: 0 }));
  const most = Math.max(...plans.map((p) => p?.t ?? 0));
  for (let t = 0; t < most; t++) run.tick(Object.fromEntries(run.ids.flatMap((id, i) => (plans[i] && t < plans[i].t ? [[id, plans[i].input]] : []))));
  return plans.every(Boolean);
}
/** Zum Wächter treten, wie eine Spielerin vor dem Schlag. */
const stepUp = (run, i) => { const near = travelCells((p) => run.world().getBlock(...p), open(run.state(), { scenes: [] }).blocks, run.mark, 4).slice(1); run.put({ move: { [run.ids[i]]: [near[i][0] + 0.5, near[i][1], near[i][2] + 0.5] } }); };

test('W2 · Tabelle: jede Begegnung hat ihre Werte, drei Antworten und einen Satz je falscher Antwort', () => {
  const rows = { altwald: [3, 3, 'kreis', 44, 100, 60, 3, 2], spiegelsee: [3, 4, 'ring', 44, 100, 60, 3, 2], kammgebirge: [3, 4, 'bahn', 40, 90, 55, 4, 2], daemmermoor: [4, 4, 'kreise', 40, 90, 55, 3, 4], finale: [5, 4, 'kreise', 38, 80, 50, 4, 2] };
  for (const [id, row] of Object.entries(rows)) {
    const { encounter } = guardStep(id), g = GUARDIANS[encounter.id], f = g.fight;
    assert.deepEqual([encounter.hits, f.schale, f.zone.kind, f.warn, f.offen, f.kurz, f.kraft, f.laterne], row, id);
    assert.equal(f.beide, id === 'finale');
    assert.equal(encounter.choices.length, 3);
    assert.ok(encounter.fight.length <= 120 && encounter.fight !== guardStep(id).text.both);
    assert.deepEqual(Object.keys(g.riddle.answers).sort(), [...encounter.choices].sort());
    assert.deepEqual(Object.keys(g.riddle.wrong).sort(), encounter.choices.filter((c) => c !== encounter.answer).sort());
    for (const text of [...Object.values(g.riddle.wrong).map((t) => `${g.name}: „${t}“`), g.riddle.calm.text]) assert.ok(text.length <= 120, text);
  }
  assert.equal(E.checkEncounter({ ...guardStep('altwald').encounter, fight: '' }), false);
  assert.equal(E.checkEncounter({ ...guardStep('altwald').encounter, fight: 'x'.repeat(121) }), false);
});

for (const id of FIGHTS) test(`W2 · ${id}: Ausweichen mit echter Bewegung verhindert jeden Schaden, der Kampf geht zu Ende`, () => {
  const run = arena(id);
  let clean = 0, warns = 0;
  const steps = battle({ chapterId: id, state: run.state, tick: () => run.tick(), last: id === 'finale' && false,
    warn: (e) => { warns++; if (dodge(run, e.zones)) clean++; },
    strike: (actorId, e) => { const i = run.ids.indexOf(actorId); stepUp(run, i); return run.ok(i, 'story.strike', { chapterId: id, stepId: run.step.id, weapon: null }); },
    ...(id === 'finale' ? { rounds: 4 } : {}) });
  assert.equal(clean, warns, 'von jedem Platz reicht die Zeit');
  assert.ok(warns >= run.step.encounter.hits - (id === 'finale' ? 1 : 0));
  assert.ok(Object.values(run.records().fight ?? {}).every((f) => !f.hit), 'kein Treffer');
  if (id === 'finale') return;
  assert.ok(run.rec().done.includes(run.step.id));
  assert.equal(run.rec().encounter, undefined);
  assert.equal(run.prop(), undefined);
  assert.ok(steps * 0.05 < 90, `${steps * 0.05} s`);
  assert.ok(run.records().energy[run.ids[0]].value > 80);
  run.same();
});

test('W2 · die Angesehene trifft nicht, die andere schon, und nur wenn das Licht frei liegt', () => {
  const run = arena('altwald');
  assert.equal(run.strike(0).reason, 'not_ready', 'er wartet noch');
  run.phase('ruhe'); assert.equal(run.strike(1).reason, 'not_ready');
  run.phase('warn'); for (const i of [0, 1]) assert.equal(run.strike(i).reason, 'not_ready');
  run.phase('offen');
  const t = run.target();
  assert.equal(run.strike(t).reason, 'not_ready');
  assert.equal(run.strike(1 - t, 'item.weapon.sword.copper').reason, 'no_tool');
  assert.equal(run.strike(1 - t, 'gurke').reason, 'invalid');
  assert.equal(run.act(1 - t, 'story.strike', { chapterId: 'altwald', stepId: 'waechter' }).reason, 'invalid', 'ohne Waffe gemeldet');
  run.at(1 - t, 0, 4.5);
  assert.equal(run.strike(1 - t).reason, 'out_of_reach');
  run.at(1 - t, 0, 2);
  // Die andere muss nicht am Wächter stehen
  run.at(t, 0, 8);
  assert.equal(run.strike(1 - t).reason ?? null, null);
  assert.equal(run.e().schale, 2);
  assert.equal(run.strike(1 - t).reason, 'not_ready', 'im Takt der Hand');
  run.tick({}, 16);
  run.put({ blocks: [{ pos: [run.mark[0], run.mark[1], run.mark[2] + 1], blockId: 'block.stone' }, { pos: [run.mark[0], run.mark[1] + 1, run.mark[2] + 1], blockId: 'block.stone' }] });
  assert.equal(run.strike(1 - t).reason, 'no_sight');
  run.same();
});

test('W2 · „Schlagen“ steht genau dort, wo der Schlag auch zählt, bei jedem Wächter und mit jeder Waffe für die Nähe', () => {
  for (const id of FIGHTS) for (const weapon of [null, 'item.weapon.staff', 'item.weapon.sword.copper']) {
    const run = arena(id, { change: (cp) => { if (weapon) for (const a of Object.keys(cp.actors)) cp.records.inventory[a].items[weapon] = 1; } });
    run.phase('warn'); dodge(run, run.e().zones); run.phase('offen');
    const i = 1 - run.target(), [mx, my, mz] = run.mark, clear = (x, z) => [0, 1].every((h) => ['block.air', 'block.water'].includes(run.world().getBlock(x, my + h, z)));
    const [ux, uz] = [[0, -1], [0, 1], [1, 0], [-1, 0]].find(([x, z]) => [1, 2, 3, 4, 5].every((n) => [-1, 0, 1].every((side) => clear(mx + x * n + z * side, mz + z * n + x * side))));
    let hit = false, far = 0;
    for (let d = 4.6; d > 1 && !hit; d -= 0.1) {
      run.at(i, ux * d, uz * d);
      const p = run.pos(i), near = E.inReach(run.prop(), [p[0], p[1] + physics.BODY.eye, p[2]], weapon), { reason = null } = run.strike(i, weapon);
      assert.equal(reason, near ? null : 'out_of_reach', `${id} ${weapon} ${d.toFixed(1)}`);
      if (near) hit = true; else far += 1;
    }
    assert.ok(hit && far > 3, `${id} ${weapon}`);
  }
});

test('W2 · Hinter den Steinpfeilern im Altwald steht nicht „Schlagen“: inView urteilt wie die Regel', () => {
  const weapon = 'item.weapon.staff', run = arena('altwald', { change: (cp) => { for (const a of Object.keys(cp.actors)) cp.records.inventory[a].items[weapon] = 1; } });
  run.phase('warn'); dodge(run, run.e().zones); run.phase('offen');
  const i = 1 - run.target(), [mx, my, mz] = run.mark, air = (x, y, z) => run.world().getBlock(x, y, z) === 'block.air';
  let hidden = 0;
  for (let dx = -4; dx <= 4; dx += 0.25) for (let dz = -4; dz <= 4; dz += 0.25) {
    const x = mx + 0.5 + dx, z = mz + 0.5 + dz;
    if (![-0.3, 0.3].every((u) => [-0.3, 0.3].every((v) => [0, 1].every((h) => air(Math.floor(x + u), my + h, Math.floor(z + v)))))) continue;
    const eye = [x, my + physics.BODY.eye, z];
    if (!E.inReach(run.prop(), eye, weapon) || E.inView(run.prop(), eye, (o, d, far) => physics.raycast(run.world(), o, d, far))) continue;
    run.at(i, dx, dz);
    assert.equal(run.strike(i, weapon).reason, 'no_sight', `${dx} ${dz}`);
    hidden += 1;
  }
  assert.ok(hidden > 0, 'es gibt solche Plätze');
});

test('W2 · Waffen: Schaden, Kraft, Laterne nach Wächter, ohne Kraft bleibt die Hand', () => {
  const open1 = (id, weapon, energy = 100) => {
    const run = arena(id, { change: (cp) => { for (const a of Object.keys(cp.actors)) { cp.records.energy = { ...cp.records.energy, [a]: { value: energy, max: 100 } }; if (weapon) cp.records.inventory[a].items[weapon] = 1; } } });
    run.phase('warn'); dodge(run, run.e().zones); run.phase('offen');
    const i = 1 - run.target(); stepUp(run, i);
    const before = run.e().schale, power = run.records().energy[run.ids[i]].value, hits = run.e().hits;
    run.ok(i, 'story.strike', { chapterId: id, stepId: run.step.id, weapon });
    return [run.e().hits > hits ? before : before - run.e().schale, power - run.records().energy[run.ids[i]].value];
  };
  assert.deepEqual(open1('kammgebirge', null), [1, 1]);
  assert.deepEqual(open1('kammgebirge', 'item.weapon.staff'), [2, 1]);
  assert.deepEqual(open1('kammgebirge', 'item.weapon.sword.copper'), [3, 2]);
  assert.deepEqual(open1('kammgebirge', 'item.weapon.sling'), [2, 2]);
  assert.deepEqual(open1('kammgebirge', 'item.weapon.lantern'), [2, 3]);
  assert.deepEqual(open1('daemmermoor', 'item.weapon.lantern'), [4, 3]);
  assert.deepEqual(open1('kammgebirge', 'item.weapon.sword.copper', 0), [1, 0]);
  assert.equal(WEAPONS.length, 4);
});

test('W2 · Einschlag: ein Mut und die Kraft des Wächters, das Licht liegt kürzer frei; Zeitablauf nimmt keinen Fortschritt', () => {
  const run = arena('altwald');
  run.phase('warn');
  const t = run.target(), other = 1 - t, power = run.records().energy?.[run.ids[t]]?.value ?? 100;
  run.at(other, 0, 6);
  run.phase('offen');
  assert.equal(mutOf(run.records().fight[run.ids[t]], run.tickNow()), COMBAT.MUT_MAX - 1);
  assert.equal(run.records().energy[run.ids[t]].value, power - 3);
  assert.equal(run.records().fight?.[run.ids[other]]?.hit, undefined);
  assert.equal(run.e().dur, 60);
  run.at(other, 0, 2);
  assert.equal(run.strike(other).reason ?? null, null);
  const { hits, schale } = run.e();
  run.phase('ruhe');
  assert.deepEqual([run.e().hits, run.e().schale, run.target()], [hits, schale, other], 'Schaden bleibt, der Blick wechselt');
  run.phase('warn'); dodge(run, run.e().zones); run.phase('offen');
  assert.equal(run.e().dur, 100, 'ausgewichen');
});

test('W2 · Fallen, Aufhelfen und Weggehen behalten Runden und Schaden', () => {
  const run = arena('altwald', { change: (cp) => { cp.records.ability = { ...cp.records.ability, thread: { from: 'prolog' } }; } });
  battle({ chapterId: 'altwald', state: run.state, tick: () => run.tick(), rounds: 1, strike: (a) => { const i = run.ids.indexOf(a); stepUp(run, i); run.strike(i); } });
  run.phase('warn');
  const t = run.target(), id = run.ids[t];
  run.put({ records: [{ collection: 'fight', id, value: { mut: 1, at: run.tickNow() } }] });
  until(() => run.tick(), () => isDown(run.records(), id), 200);
  run.tick({}, 2);
  assert.equal(run.e().phase, 'wartet');
  assert.equal(run.e().hits, 1);
  assert.equal(run.e().zones, undefined);
  assert.equal(run.strike(1 - t).reason, 'not_ready');
  assert.equal(run.act(t, 'story.strike', { chapterId: 'altwald', stepId: 'waechter', weapon: null }).reason, 'locked', 'gefallen');
  run.tick({}, 200);
  assert.equal(run.e().phase, 'wartet', 'er wartet, bis beide stehen');
  run.ok(1 - t, 'thread.revive', { actorId: id });
  run.phase('offen');
  assert.deepEqual([run.e().hits, run.e().schale], [1, 3]);
  // Weggehen: 14 Blöcke entfernt
  run.gone(0);
  run.tick({}, 2);
  assert.equal(run.e().phase, 'wartet');
  run.tick({}, 700);
  run.put({ records: run.ids.map((a) => ({ collection: 'fight', id: a, value: null })) });      // was im Wald sonst noch zupft, zählt hier nicht
  assert.equal(run.act(1, 'travel.home', {}).reason ?? null, null, 'ein wartender Wächter hält niemanden fest');
  assert.equal(run.e().hits, 1);
  run.same();
});

test('W2 · Laden mitten in jeder Phase geht genauso weiter', () => {
  for (const phase of ['wartet', 'ruhe', 'warn', 'offen']) {
    const play = (reload) => {
      const run = arena('kammgebirge');
      if (phase === 'wartet') { run.tick({}, 1); run.gone(0); run.tick({}, 2); } else run.phase(phase);
      run.tick({}, 7);
      if (reload) run.reload();
      if (phase === 'wartet') stepUp(run, 0);
      const seen = [];
      for (let k = 0; k < 420; k++) { run.tick(); seen.push(JSON.stringify(run.e())); }
      return { seen, fight: run.records().fight, energy: run.records().energy };
    };
    assert.deepEqual(play(true), play(false), phase);
  }
});

test('W2 · der letzte Treffer des Sturmwächters braucht beide im selben Augenblick', () => {
  const run = arena('finale'), sword = 'item.weapon.sword.copper';
  run.put({ records: [{ collection: 'story', id: 'finale', value: { ...run.rec(), encounter: { hits: 4, last: run.ids[0] } } }, ...run.ids.map((id) => ({ collection: 'inventory', id, value: { items: { [sword]: 1 } } }))] });
  run.phase('warn'); dodge(run, run.e().zones); run.phase('offen');
  assert.equal(run.prop().both, true);
  assert.deepEqual([0, 1].map((i) => E.canStrike(run.prop(), run.ids[i])), [true, true]);
  for (const i of [0, 1]) stepUp(run, i);
  for (let k = 0; k < 3; k++) { run.ok(0, 'story.strike', { chapterId: 'finale', stepId: run.step.id, weapon: sword }); run.tick({}, 9); }
  assert.equal(run.rec().step, run.step.id, 'eine allein schafft es nicht');
  assert.deepEqual([run.e().schale, run.e().struck], [0, [run.ids[0]]]);
  assert.equal(E.guardianLine(run.prop(), { actorId: run.ids[0], partner: 'Bo', figures: run.state().actors }), 'Getroffen! Jetzt ist Bo dran.');
  run.phase('ruhe');
  assert.equal(run.e().struck, undefined, 'neue Gelegenheit, neu zusammen');
  run.phase('warn'); dodge(run, run.e().zones); run.phase('offen');
  for (const i of [0, 1]) stepUp(run, i);
  for (const i of [1, 0]) run.ok(i, 'story.strike', { chapterId: 'finale', stepId: run.step.id, weapon: sword });
  assert.ok(run.rec().done.includes(run.step.id));
  run.same();
});

test('W2 · Umschalten auf „Friedlich“ führt mitten im Kampf zum Rätsel, zurück geht es mit denselben Runden weiter', () => {
  for (const phase of ['ruhe', 'warn', 'offen']) {
    const run = arena('spiegelsee');
    battle({ chapterId: 'spiegelsee', state: run.state, tick: () => run.tick(), rounds: 1, strike: (a) => { const i = run.ids.indexOf(a); stepUp(run, i); run.strike(i); } });
    run.phase(phase);
    run.ok(0, 'story.peaceful', { enabled: true });
    assert.deepEqual(['phase', 'zones', 'start', 'dur'].map((k) => run.e()[k]), [undefined, undefined, undefined, undefined]);
    const mut = clone(run.records().fight ?? {});
    run.tick({}, 200);
    assert.ok(Object.entries(run.records().fight ?? {}).every(([a, f]) => !f.hit || f.hit === mut[a]?.hit), 'kein Schlag mehr');
    assert.equal(run.view().text, run.step.text.both);
    assert.equal(run.strike(0).reason, 'locked');
    run.ok(0, 'story.peaceful', { enabled: false });
    run.phase('offen');
    assert.equal(run.e().hits, 1);
  }
});

test('W2 · Stände aus 1.1: ein laufender Kampf mit hits: 1 zählt als eine Runde, ohne Angaben geht es von vorn los', () => {
  for (const id of FIGHTS) for (const encounter of [undefined, { hits: 1, last: 'x' }, { hits: 1, last: null }]) {
    const run = arena(id, { change: (cp) => { if (encounter) cp.records.story[id].encounter = clone(encounter); } });
    if (encounter) { assert.equal(run.view().encounter.hits, 1); assert.equal(run.view().encounter.round, 2); }
    run.phase('offen');
    assert.ok(run.ids.includes(run.e().target));
    assert.equal(run.e().hits, encounter ? 1 : 0);
  }
});

test('W2 · ruht in einer Szene, allein und fern; schreibt nur bei einem Wechsel', () => {
  const run = arena('altwald');
  run.put({ records: [{ collection: 'scene', id: 'main', value: { id: 's', run: 1 } }] });
  run.tick({}, 100);
  assert.equal(run.e(), null);
  run.put({ records: [{ collection: 'scene', id: 'main', value: null }] });
  run.deltas.length = 0;
  run.tick({}, 24 + 44 + 60 + 4);
  assert.equal(run.deltas.filter((d) => d.cause === 'sys.guardian').length, 4, 'ruhe, warn, offen, ruhe');
});

test('W2 · Satz im Spielbild für beide Seiten', () => {
  const run = arena('daemmermoor'), line = (i, down = {}) => E.guardianLine(run.prop(), { actorId: run.ids[i], partner: ['Bo', 'Ada'][i], figures: run.state().actors, down });
  assert.equal(line(0), 'Sie wartet, bis ihr beide da seid.');
  assert.equal(line(0, { [run.ids[1]]: true }), 'Sie wartet, bis ihr beide wieder steht.');
  run.phase('warn');
  const t = run.target();
  assert.deepEqual([line(t), line(1 - t)], ['Sie sieht dich an. Weg da!', `Sie sieht ${['Ada', 'Bo'][t]} an. Mach dich bereit.`]);
  run.phase('offen');
  assert.deepEqual([line(t), line(1 - t)], [`${['Bo', 'Ada'][t]} ist dran. Bleib in Bewegung.`, 'Jetzt! Triff das Licht.']);
  assert.equal(E.guardianLine(run.prop(), { actorId: run.ids[0], figures: { [run.ids[0]]: { pos: [0, 0, 0] } } }), '', 'weit weg');
});

// ---------------------------------------------------------------------------
// G10
// ---------------------------------------------------------------------------
test('G10 · zweimal dieselbe falsche Antwort leert die Stimmen, zählt, und der Wächter antwortet', () => {
  for (const id of FIGHTS) {
    const run = arena(id, { peaceful: true }), { encounter } = run.step, g = GUARDIANS[encounter.id];
    const wrong = encounter.choices.filter((c) => c !== encounter.answer);
    run.choose(0, wrong[0]); run.choose(1, encounter.answer);
    assert.equal(run.view(0).text, `Ihr seid euch noch nicht einig: Bo will „${g.riddle.answers[encounter.answer]}“.`);
    assert.equal(run.view(1).text, `Ihr seid euch noch nicht einig: Ada will „${g.riddle.answers[wrong[0]]}“.`);
    let n = 0;
    for (const choice of [...wrong, wrong[0]]) {
      run.choose(0, choice); run.choose(1, choice);
      assert.equal(run.rec().votes, undefined);
      assert.deepEqual(run.e().wrong, { choice, n: ++n });
      assert.equal(run.view(0).text, `${g.name}: „${g.riddle.wrong[choice]}“`);
      assert.deepEqual(run.view(0), { ...run.view(1) }, 'beide lesen dasselbe');
    }
    run.reload();
    assert.equal(run.e().wrong.n, 3);
    run.choose(1, encounter.answer); run.choose(0, encounter.answer);
    assert.deepEqual(run.e().calm, { n: 0 });
    assert.equal(run.rec().step, run.step.id, 'erst die Handlung löst ihn');
    assert.equal(run.view().text, g.riddle.calm.text);
    assert.equal(run.act(0, 'story.agree', { chapterId: id, stepId: run.step.id, purpose: 'riddle', choice: wrong[0] }).reason, 'not_needed');
    assert.equal(storyReady(run.view(), run.ids[0]), null);
    run.same();
  }
});

/** Stellt beide so hin, wie es die Antwort sagt. only: nur eine Figur tut es, die andere steht daneben und tut nichts. */
function act(run, only = null) {
  const kind = GUARDIANS[run.step.encounter.id].riddle.calm.kind, m = run.mark, does = (i) => only === null || only === i;
  const face = (i) => { const p = run.pos(i); return Math.atan2(p[0] - m[0] - 0.5, p[2] - m[2] - 0.5); };
  const free = travelCells((p) => run.world().getBlock(...p), open(run.state(), { scenes: [] }).blocks, m, 6).map((c) => [c[0] - m[0], c[2] - m[2]]).filter(([x, z]) => x || z);
  const thread = (i) => run.ok(i, 'thread.hold', { target: [m[0] + 0.5, m[1] + 0.02, m[2] + 0.5] });
  if (kind === 'faden') { run.at(0, 0, 2); run.at(1, does(1) ? 2 : 7, 0); if (does(0)) thread(0); }
  if (kind === 'faeden') { run.at(0, ...free[0]); run.at(1, ...free[1]); for (const i of [0, 1]) if (does(i)) thread(i); }
  if (kind === 'seiten') { run.at(0, -1, 0); run.at(1, does(0) && does(1) ? 1 : -1, does(0) && does(1) ? 0 : 1); }
  if (kind === 'nah') for (const i of [0, 1]) { run.at(i, ...free[i]); run.tick({ [run.ids[i]]: { yaw: face(i) + (does(i) ? 0 : Math.PI) } }); }
  if (kind === 'zusammen') { run.at(0, ...free[0]); if (does(0) && does(1)) run.at(1, ...free[0].map((v, k) => v + (k ? 0 : 0.7))); else run.at(1, 0, 5); }
}
for (const id of FIGHTS) test(`G10 · ${id}: die Handlung gelingt nur zu zweit, Weggehen schadet nicht, dann verneigt er sich`, () => {
  const ready = () => { const run = arena(id, { peaceful: true }); for (const i of [0, 1]) run.choose(i, run.step.encounter.answer); return run; };
  for (const only of [0, 1]) {
    const run = ready();
    act(run, only);
    run.tick({}, 200);
    assert.equal(run.e().calm.n, 0, `Figur ${only + 1} allein`);
  }
  const run = ready();
  act(run);
  // Wer schon richtig steht, hat trotzdem zwei Sekunden Zeit, die Aufforderung zu lesen
  run.tick();
  const from = run.e().calm.from;
  assert.equal(run.e().calm.n, 0);
  until(() => run.tick(), () => run.e().calm.n > 0, 100, 'zählt');
  assert.ok(run.tickNow() >= from, `zählt erst ab ${from}`);
  run.tick({}, 15);
  const half = run.e().calm.n;
  assert.ok(half >= 2 && half < E.CALM_STEPS, `angefangen: ${half}`);
  run.gone(1);
  run.tick({}, 100);
  assert.equal(run.e().calm.n, half, 'bleibt stehen');
  run.reload();
  act(run);
  until(() => run.tick(), () => Number.isFinite(run.e()?.calm?.at), 100, 'Verneigung');
  assert.equal(run.prop().calm.n, E.CALM_STEPS);
  const at = run.tickNow();
  until(() => run.tick(), () => run.rec().step !== run.step.id, 100, 'nächster Schritt');
  assert.equal(run.tickNow() - at, E.CALM_BOW);
  assert.equal(run.rec().encounter, undefined);
  assert.ok(run.rec().done.includes(run.step.id));
  if (id === 'finale') assert.ok(run.deltas.some((d) => d.cause === 'sys.guardian' && d.blocks?.length), 'die Sturmwand öffnet sich');
  run.same();
});

test('G10 · Kampf und Rätsel enden im selben Stand; Umschalten während der Handlung führt zurück in den Kampf', () => {
  const run = arena('altwald', { peaceful: true });
  for (const i of [0, 1]) run.choose(i, 'verbinden');
  run.ok(0, 'story.peaceful', { enabled: false });
  assert.equal(run.e().calm, undefined);
  battle({ chapterId: 'altwald', state: run.state, tick: () => run.tick(), warn: (e) => dodge(run, e.zones), strike: (a) => { const i = run.ids.indexOf(a); stepUp(run, i); run.strike(i); } });
  const calm = arena('altwald', { peaceful: true });
  for (const i of [0, 1]) calm.choose(i, 'verbinden');
  act(calm);
  until(() => calm.tick(), () => calm.rec().step !== 'waechter', 200);
  assert.deepEqual(calm.rec(), run.rec());
});

test('G10 · laufende Rätsel aus 1.1: Stimmen für dieselbe falsche Antwort bleiben nicht stumm', () => {
  const run = arena('altwald', { peaceful: true, change: (cp) => { cp.records.story.altwald.votes = { riddle: Object.fromEntries(Object.keys(cp.actors).map((a) => [a, 'trennen'])) }; } });
  assert.match(run.view().text, /^Wurzelwächter: „Noch ein Schnitt/);
  run.choose(0, 'verbinden');
  assert.match(run.view(0).text, /^Ihr seid euch noch nicht einig: Bo will „Trennen“/);
  run.choose(1, 'verbinden');
  assert.deepEqual(run.e().calm, { n: 0 });
  assert.equal(storyTargetAt({ eye: run.pos(0), dir: [0, 0, -1], view: run.view(), actorId: run.ids[0] }), null);
});

test('W2: Der Plan der Browsertore (moveOf) besiegt jeden der fünf mit der Hand, niemand fällt', () => {
  for (const id of FIGHTS) {
    const run = arena(id), [mx, y, mz] = run.mark, w = run.world(), { list } = blockTable(), solid = (x, h, z) => !!list[w.getIndex(x, h, z)]?.solid, cells = new Set();
    for (let x = mx - 12; x <= mx + 12; x++) for (let z = mz - 12; z <= mz + 12; z++) if (solid(x, y - 1, z) && !solid(x, y, z) && !solid(x, y + 1, z)) cells.add([x, z].join());
    const homes = places(cells, run.mark), low = [9, 9], swing = [-99, -99];
    let n = 0;
    run.tick();
    for (;;) {
      const s = run.state(), { tick } = s.clock, rec = s.records.story[id];                // ein Abzug je Schritt, readState kopiert die ganze Welt
      if (rec.step !== run.step.id) break;
      assert.ok(n++ < 5000, `${id}: ${JSON.stringify([rec.encounter, run.live, homes])}`);
      const [g] = E.guardianProps(STORY_CHAPTERS, s.records, run.anchor), inputs = {};
      for (const [i, who] of run.ids.entries()) {
        const me = run.live[who].pos, next = moveOf({ me, actorId: who, g, cells, home: homes[i] }), to = next.go ?? g.pos;
        inputs[who] = { yaw: Math.atan2(-(to[0] - me[0]), -(to[2] - me[2])), forward: next.go ? 1 : 0, right: 0 };
        if (next.strike && !next.go && tick - swing[i] > 16) { swing[i] = tick; run.strike(i); }
        low[i] = Math.min(low[i], mutOf(s.records.fight?.[who], tick));
      }
      run.tick(inputs);
    }
    assert.ok(low.every((v) => v >= 3), `${id}: Mut ${low}`);
  }
});

test('W2 und G10 · Welt aus 1.1 mitten im Kampf: der Treffer zählt als eine Runde, beide Wege führen weiter', () => {
  const file = readFileSync(new URL('../fixtures/saves/tal-mitte-1.1.glimmertal.world', import.meta.url), 'utf8'), from = decodeWorld(file, { blocks: blockTable(), validatePlace });
  const before = clone(from.records.story.spiegelsee);
  assert.equal(before.step, 'waechter');
  assert.equal(before.encounter.hits, 1);
  const run = arena('spiegelsee', { from });
  assert.deepEqual(run.rec(), before, 'Laden allein ändert nichts');
  assert.match(run.view().text, /Flut/);
  battle({ chapterId: 'spiegelsee', state: run.state, tick: () => run.tick(), warn: (e) => dodge(run, e.zones), rounds: 2, strike: (who) => { const i = run.ids.indexOf(who); stepUp(run, i); run.strike(i); } });
  assert.equal(run.e().hits, 2, 'eine Runde nach dem alten Treffer');
  run.reload();
  battle({ chapterId: 'spiegelsee', state: run.state, tick: () => run.tick(), warn: (e) => dodge(run, e.zones), strike: (who) => { const i = run.ids.indexOf(who); stepUp(run, i); run.strike(i); } });
  assert.equal(run.rec().step, 'gabe');
  // Friedlich, mit zwei gleichen falschen Stimmen aus 1.1
  const calm = arena('spiegelsee', { from, change: (s) => { s.records.storySettings = { main: { peaceful: true } }; s.records.story.spiegelsee.votes = { riddle: Object.fromEntries(Object.keys(s.actors).map((a) => [a, 'wasser-stauen'])) }; } });
  assert.match(calm.view().text, /macht es zornig/);
  for (const i of [0, 1]) calm.choose(i, 'wasser-ableiten');
  calm.at(0, 0, -1.6); calm.at(1, 0, 1.6);
  until(() => calm.tick(), () => calm.rec().step === 'gabe', 300, 'Handlung');
});
