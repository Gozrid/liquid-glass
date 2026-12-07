// 7a.test.mjs — Glimmertal 7A: Anschluss der Phase 7 an die Partie, reine Prüfungen.
//   node --test plan/glimmertal/tests/unit/7a.test.mjs
// Prüft, was der Anschluss in audio/sounds.js und play.js festlegt: jede Aktionsart der angeschlossenen Regeln hat eine
// Zuordnung in KIND_SOUND, echte Revisionen der Regeln und Systeme ergeben auf Gastgeberin (mit Art) und Gastgerät (ohne Art,
// kindOfDelta) genau denselben Klang, und die Partie nimmt Regeln, Systeme und gespiegelte Sammlungen auf (Quelltext von play.js,
// der in Node nicht lädt, weil er das DOM braucht). Die Szene im echten Spiel prüft browser/7a.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';
import { placed, fallState, scene, bySlot } from '../browser/pages/7k-fixture.mjs';

const S = await import(mod('glimmer/audio/sounds.js'));
const { combatRules } = await import(mod('glimmer/sim/creatures.js'));
const { reviveRules } = await import(mod('glimmer/sim/thread.js'));
const { COMBAT } = await import(mod('glimmer/content/creatures.js'));

const PLAY = fs.readFileSync(path.join(APPS, 'glimmer/play.js'), 'utf8');
const NEW_7K = ['combat.hit', 'combat.dispel', 'combat.touch', 'combat.fall', 'combat.revive', 'combat.wake'];
const TICK = 0.05;

/** Gastgeberin mit Systemen, Gast nur mit Deltas; jede Revision geht sofort weiter. Sammelt Deltas mit ihrer Art. */
function party(state, { systems = true } = {}) {
  const host = scene(state, { host: systems });
  const guest = scene(state, { host: false });
  const seen = [];
  const relay = (delta, kind = null) => { seen.push({ delta, kind }); assert.equal(guest.sim.applyDelta(delta).applied, true); };
  return {
    seen,
    state: () => host.sim.readState(),
    steps(n) { for (let i = 0; i < n; i++) for (const { delta } of host.sim.step(TICK, {}).deltas) relay(delta); },
    act(slot, kind, payload) {
      const actorId = bySlot(host.sim.readState())[slot].id;
      const actionId = (host.sim.readState().lastActions[actorId]?.actionId ?? 0) + 1;
      const out = host.sim.submitAction({ actorId, actionId, kind, payload });
      if (out.delta) relay(out.delta, kind);
      return out;
    },
    same: () => assert.deepEqual(guest.sim.readState(), host.sim.readState()),
  };
}

/** Klang auf Gastgeberin (mit Art) und Gastgerät mit und ohne Art: alle drei gleich. → Name */
function oneSound(delta, kind) {
  const host = S.soundOfDelta(delta, kind);
  assert.equal(S.soundOfDelta(structuredClone(delta), kind), host, `${kind}: Gastgerät mit Art`);
  assert.equal(S.soundOfDelta(structuredClone(delta)), host, `${kind}: Gastgerät ohne Art (kindOfDelta ${S.kindOfDelta(delta)})`);
  return host;
}

// ---------------------------------------------------------------------------
// 7K · Gefahr und Kampf
// ---------------------------------------------------------------------------
test('7K · KIND_SOUND: jede Art aus combatRules und reviveRules, Klänge angehängt, combat.carry bewusst still', () => {
  for (const kind of [...Object.keys(combatRules), ...Object.keys(reviveRules)]) assert.ok(Object.hasOwn(S.KIND_SOUND, kind), kind);
  for (const name of Object.values(S.KIND_SOUND)) assert.ok(name === null || S.SOUNDS.includes(name), name);
  assert.equal(S.KIND_SOUND['combat.carry'], null);
  assert.deepEqual(S.SOUNDS.slice(47, 47 + NEW_7K.length), NEW_7K, 'hinter dem Block aus 7T angehängt');
  assert.ok(Object.hasOwn(S.SYSTEM_SOUND, 'sys.creatures'));
  for (const name of NEW_7K) assert.ok(S.renderSound(name).length > 0, name);
});

test('7K · play.js: Regeln, System der Gastgeberin, gespiegelte Sammlungen, Konfiguration', () => {
  assert.match(PLAY, /\.\.\.combatRules, \.\.\.reviveRules/);
  assert.match(PLAY, /systems: host \? \[contentSystem, daySystem, createCreatureSystem\(\), farmSystem, tradeSystem\]/);
  assert.match(PLAY, /const COMBAT_RECORDS = \['creature', 'fight'\]/);
  assert.match(PLAY, /\.\.\.COMBAT_RECORDS[,\]]/);
  assert.match(PLAY, /creatures: creatureConfig\(\{ places, anchors \}\)/);
});

test('7K · Schlag: Treffer klingt combat.hit, ein aufgelöster Schatten combat.dispel, auf beiden Geräten gleich', () => {
  const hitWith = (weapon) => {
    const state = placed({ hour: 22 });
    const [a] = bySlot(state);
    const t = state.clock.tick;
    state.records.creature = {
      'schatten.1.0': { born: t, home: [a.pos[0], a.pos[1], a.pos[2] + 2], hp: 2, kind: 'schatten', until: t + COMBAT.LIFE },
    };
    const run = party(state, { systems: false });
    const out = run.act(0, 'combat.hit', { creatureId: 'schatten.1.0', weapon });
    assert.equal(out.result.accepted, true, out.result.reason);
    assert.equal(S.kindOfDelta(out.delta), 'combat.hit');
    run.same();
    return out.delta;
  };
  const staff = hitWith('item.weapon.staff');           // ein Treffer, der Schatten bleibt (hp 2 − 1)
  assert.ok(staff.records.some((r) => r.collection === 'creature' && r.value?.hp === 1));
  assert.equal(oneSound(staff, 'combat.hit'), 'combat.hit');
  const sword = hitWith('item.weapon.sword.copper');    // zwei Treffer auf einmal: der Schatten löst sich auf
  assert.ok(sword.records.some((r) => r.collection === 'creature' && r.value === null));
  assert.equal(oneSound(sword, 'combat.hit'), 'combat.dispel');
});

test('7K · Wesen: Entstehen und Ziehen still, Berührung combat.touch, Fall combat.fall, Frieden still', () => {
  const fall = party(fallState());
  fall.steps(COMBAT.THINK + 1);
  const fell = fall.seen.find(({ delta }) => delta.cause === 'sys.creatures' && delta.records.some((r) => r.collection === 'fight' && r.value?.down));
  assert.ok(fell, 'Fall als Revision des Systems');
  assert.equal(oneSound(fell.delta, null), 'combat.fall');

  const touchState = fallState();
  for (const f of Object.values(touchState.records.fight)) f.mut = COMBAT.MUT_MAX;
  const touch = party(touchState);
  touch.steps(COMBAT.THINK + 1);
  const touched = touch.seen.find(({ delta }) => delta.cause === 'sys.creatures' && delta.records.some((r) => r.collection === 'fight'));
  assert.ok(touched, 'Berührung als Revision des Systems');
  assert.equal(oneSound(touched.delta, null), 'combat.touch');

  // reine Überlegungen ohne Kampfstand (Entstehen, Wegstück) bleiben still
  const quiet = { worldId: 'w', prevRev: 1, rev: 2, cause: 'sys.creatures', blocks: [], records: [
    { collection: 'creature', id: 'schatten.40.0', value: { kind: 'schatten', home: [0, 20, 0], born: 40, hp: 2, until: 1240 } }] };
  assert.equal(S.soundOfDelta(quiet), null);
  // „Friedlich“: Kampfstand zurück ohne hit und down
  const calm = { ...quiet, records: [{ collection: 'creature', id: 'schatten.40.0', value: null }, { collection: 'fight', id: 'a', value: { mut: 5, at: 80 } }] };
  assert.equal(S.soundOfDelta(calm), null);
});

test('7K · Wiederbeleben combat.revive, Aufwachen combat.wake, gehaltenes Licht still: auf beiden Geräten gleich', () => {
  const run = party(fallState());
  run.steps(COMBAT.THINK + 1);
  const up = run.act(1, 'thread.revive', { actorId: bySlot(run.state())[0].id });
  assert.equal(up.result.accepted, true, up.result.reason);
  assert.equal(S.kindOfDelta(up.delta), 'thread.revive');
  assert.equal(oneSound(up.delta, 'thread.revive'), 'combat.revive');

  const alone = fallState();
  delete alone.records.ability.thread;                   // niemand kann helfen: Aufwachen sofort
  const home = party(alone);
  home.steps(COMBAT.THINK + 1);
  const woke = home.act(0, 'combat.wake', {});
  assert.equal(woke.result.accepted, true, woke.result.reason);
  assert.equal(S.kindOfDelta(woke.delta), 'combat.wake');
  assert.equal(oneSound(woke.delta, 'combat.wake'), 'combat.wake');

  const light = party(placed({ hour: 22 }), { systems: false });
  const carry = light.act(0, 'combat.carry', { itemId: 'block.lantern' });
  assert.equal(carry.result.accepted, true, carry.result.reason);
  assert.equal(S.kindOfDelta(carry.delta), 'combat.carry');
  assert.equal(oneSound(carry.delta, 'combat.carry'), null);
  light.same();
});

// ---------------------------------------------------------------------------
// 7F · Pflanzen und Glimmerwesen
// ---------------------------------------------------------------------------
const { farmExtraRules } = await import(mod('glimmer/sim/farm.js'));
const { createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { WORLD } = await import(mod('glimmer/content/catalog.js'));
const { creatureConfig } = await import(mod('glimmer/sim/creatures.js'));
const { RULES: RULES_7K, blocks, physics } = await import('../browser/pages/7k-fixture.mjs');
const NEW_7F = ['farm.fertilize', 'pet.adopt', 'pet.pet'];
const KIT_7F = { 'item.seed.radish': 2, 'item.fertilizer': 2, 'item.crop.glimmerberry': 2, 'item.tool.hoe.wood': 1 };

/** Wie scene() aus 7k-fixture, mit den Regeln aus 7F (Gastgeberin ohne Systeme: jede Revision stammt aus einer Aktion). */
function party7f(state) {
  const make = () => {
    const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
    const config = { ...WORLD.config, creatures: creatureConfig({ places: state.places, anchors: world.anchors() }) };
    return createSimulation({ world, state, rules: { ...RULES_7K, ...farmExtraRules }, config, physics, blocks, systems: [] });
  };
  const host = make(), guest = make();
  return {
    act(slot, kind, payload) {
      const actorId = bySlot(host.readState())[slot].id;
      const out = host.submitAction({ actorId, actionId: (host.readState().lastActions[actorId]?.actionId ?? 0) + 1, kind, payload });
      if (out.delta) assert.equal(guest.applyDelta(out.delta).applied, true);
      return out;
    },
    state: () => host.readState(),
    same: () => assert.deepEqual(guest.readState(), host.readState()),
  };
}
const accepted = (out) => { assert.equal(out.result.accepted, true, out.result.reason); return out.delta; };

test('7F · KIND_SOUND: jede Art aus farmExtraRules, drei Klänge hinter denen aus 7K, Mitbringsel wie Einsammeln', () => {
  for (const kind of Object.keys(farmExtraRules)) assert.ok(Object.hasOwn(S.KIND_SOUND, kind), kind);
  assert.deepEqual(S.SOUNDS.slice(47 + NEW_7K.length, 47 + NEW_7K.length + NEW_7F.length), NEW_7F);
  assert.equal(S.KIND_SOUND['pet.collect'], 'farm.harvest');
  assert.ok(S.AMBIGUOUS.some((g) => g.includes('pet.adopt') && g.includes('pet.collect')));
});

test('7F · play.js: farmExtraRules, Sammlung pet, farmUseOf vor useOf, Saat nach sowSeasons', () => {
  assert.match(PLAY, /\.\.\.reviveRules, \.\.\.farmExtraRules \}/);
  assert.match(PLAY, /\.\.\.COMBAT_RECORDS, 'pet'\]/);
  const use = PLAY.slice(PLAY.indexOf('function useNow()'), PLAY.indexOf('function atFestival()'));
  assert.ok(use.indexOf('travelUse') < use.indexOf('wildUse') && use.indexOf('wildUse') < use.indexOf('farmUseOf') && use.indexOf('farmUseOf') < use.indexOf('useOf({'),
    'Reihenfolge Ballon, Wildnis, Glimmerwesen und Dünger, Hof');
  assert.match(PLAY, /sowSeasons\(cropOfSeed\(id\)\)\.includes\(season\)/);
});

test('7F · Säen, Düngen, Glimmerwesen gewinnen, streicheln, Mitbringsel: ein Klang, auf beiden Geräten gleich', () => {
  const state = placed({ hour: 22, kit: KIT_7F });
  state.records.story.finale = { step: 'frei', done: ['start', 'ballon', 'aufstieg', 'inseln', 'krone', 'vereint', 'gabe', 'abspann'] };
  const [a] = bySlot(state);
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  const [x, y, z] = a.pos.map(Math.floor);
  const cells = [];
  for (const dz of [1, 2, -1, -2]) for (const dx of [-1, 0, 1]) {
    const c = [x + dx, y - 1, z + dz];
    if (world.getBlock(...c) === 'block.grass' && world.getBlock(c[0], y, c[2]) === 'block.air') cells.push(c);
  }
  assert.ok(cells.length >= 2, 'zwei Rasenzellen in Reichweite');
  const [bed, glow] = cells;
  // ein reifes Glimmerbeerenbeet (Musterzustand wie nach einigen Morgen)
  const t = state.clock.tick;
  state.blockEdits = [...state.blockEdits, { pos: glow, blockId: 'block.soil_sown' }].sort((p, q) => p.pos[1] - q.pos[1] || p.pos[2] - q.pos[2] || p.pos[0] - q.pos[0]);
  state.records.field = { ...state.records.field, [glow.join(',')]: { pos: glow, tilled: t, crop: { id: 'crop.glimmerberry', sown: t, by: a.id, days: 6, ripe: true } } };
  const run = party7f(state);
  accepted(run.act(0, 'farm.till', { pos: bed }));
  const sow = accepted(run.act(0, 'farm.sow', { pos: bed, itemId: 'item.seed.radish' }));
  assert.equal(oneSound(sow, 'farm.sow'), 'farm.sow');
  const dung = accepted(run.act(0, 'farm.fertilize', { pos: bed }));
  assert.equal(S.kindOfDelta(dung), 'farm.fertilize');
  assert.equal(oneSound(dung, 'farm.fertilize'), 'farm.fertilize');
  const adopt = accepted(run.act(0, 'pet.adopt', { pos: glow }));
  assert.equal(S.kindOfDelta(adopt), 'pet.adopt');
  assert.equal(oneSound(adopt, 'pet.adopt'), 'pet.adopt');
  const pet = accepted(run.act(1, 'pet.pet', { owner: a.id }));
  assert.equal(S.kindOfDelta(pet), 'pet.pet');
  assert.equal(oneSound(pet, 'pet.pet'), 'pet.pet');
  run.same();
  // Mitbringsel: mit Art klingt es wie Einsammeln; ohne Art nur, wenn das Wesen schon gestreichelt war (AMBIGUOUS)
  const collect = { worldId: 'w', prevRev: 1, rev: 2, cause: { actorId: a.id, actionId: 9 }, blocks: [], records: [
    { collection: 'inventory', id: a.id, value: { items: { 'item.egg': 1 } } },
    { collection: 'pet', id: a.id, value: { kind: 'pet.fox', mood: 4, since: 1, petted: 2 } }] };
  assert.equal(S.kindOfDelta(collect), 'pet.collect');
  assert.equal(oneSound(collect, 'pet.collect'), 'farm.harvest');
});
