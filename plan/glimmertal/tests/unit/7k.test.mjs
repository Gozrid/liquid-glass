// 7k.test.mjs — Glimmertal 7K: Gefahr und Kampf, reine Prüfungen.
//   node --test plan/glimmertal/tests/unit/7k.test.mjs
// Vertrag: technik.md 16.8 (dazu 11.2, 14, 15.1). Szene: browser/pages/7k-fixture.mjs (Standardwelt, Bruchlandung erledigt).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { bySlot, placed, read, RULES, save, scene, sceneState, SPOTS, standOn } from '../browser/pages/7k-fixture.mjs';

const { createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { daySystem, tickAt } = await import(mod('glimmer/sim/clock.js'));
const { withStory } = await import(mod('glimmer/sim/story.js'));
const {
  COMBAT, CREATURES, WEAPONS, HAND, KRAFT_TABLE, COMBAT_ITEMS, CARRY_LIGHT, FUNKE, GUARDIANS, weaponDef,
} = await import(mod('glimmer/content/creatures.js'));
const {
  combatActive, combatRules, createCreatureSystem, creatureAt, creatureConfig, creatureProps, creatureStep, mutOf,
} = await import(mod('glimmer/sim/creatures.js'));
const { reviveRules } = await import(mod('glimmer/sim/thread.js'));
const { guardianAt, guardianProps, strikeOf } = await import(mod('glimmer/sim/encounters.js'));
const { STORY_CHAPTERS, WORLD, blockTable } = await import(mod('glimmer/content/catalog.js'));
const { ITEMS, itemDef, knownItem } = await import(mod('glimmer/content/items.js'));
const { RECIPES } = await import(mod('glimmer/content/recipes.js'));
const { itemIcon } = await import(mod('glimmer/ui/item-icons.js'));
const A = await import(mod('glimmer/render/actors.js'));
const physics = await import(mod('glimmer/world/collision.js'));

const C = COMBAT;
const TICK = 0.05;
const blocks = blockTable();
const ids = ['p-eins', 'p-zwei'];
const inside = (p, box) => p.every((v, i) => v >= box.min[i] && v < box.max[i]);

function accept(out) {
  assert.equal(out.result.accepted, true, out.result.reason);
  return out.delta;
}

/** Gastgeberin (mit Systemen) und Gast (nur Deltas). Jede Revision läuft sofort zum Gast. */
function party(state, { systems = true } = {}) {
  let host = scene(state, { host: systems });
  let guest = scene(state, { host: false });
  const counts = { revisions: 0, bytes: 0 };
  const relay = (delta) => {
    counts.revisions += 1;
    counts.bytes += JSON.stringify(delta).length;
    assert.equal(guest.sim.applyDelta(delta).applied, true);
  };
  const run = {
    counts,
    host: () => host,
    state: () => host.sim.readState(),
    same() { assert.deepEqual(guest.sim.readState(), host.sim.readState(), 'Gast und Gastgeberin gleich'); },
    flush() { const d = host.sim.flush(); if (d) relay(d); },
    steps(n, inputs = {}, each = () => {}) {
      for (let i = 0; i < n; i++) {
        const out = host.sim.step(TICK, typeof inputs === 'function' ? inputs(i) : inputs);
        for (const { delta } of out.deltas) { relay(delta); each(delta); }
      }
    },
    act(slot, kind, payload, actionId) {
      const actorId = ids[slot];
      const id = actionId ?? (host.sim.readState().lastActions[actorId]?.actionId ?? 0) + 1;
      const out = host.sim.submitAction({ actorId, actionId: id, kind, payload });
      if (out.delta) relay(out.delta);
      return out;
    },
    reload() {
      run.flush();                              // wie die Partie vor dem Speichern: laufende Uhr und Figuren bestätigen
      const next = read(save(host.sim.readState()));
      host = scene(next, { host: systems });
      guest = scene(next, { host: false });
    },
  };
  return run;
}

/** Ein Schatten genau vor der ersten Figur (Blick nach +z), ruhend ohne Wegstück. */
function withShadow(state, { dz = 2.5, kind = 'schatten', hp } = {}) {
  const a = state.actors[ids[0]];
  const tick = state.clock.tick;
  const def = CREATURES.find((c) => c.id === kind);
  state.records.creature = {
    ...state.records.creature,
    [`${kind}.1.0`]: { born: tick, home: [a.pos[0], a.pos[1], a.pos[2] + dz], hp: hp ?? def.hp, kind, until: tick + C.LIFE },
  };
  return `${kind}.1.0`;
}

// ---------------------------------------------------------------------------
// Inhalt
// ---------------------------------------------------------------------------
test('Wesen, Waffen und Krafttabelle: jede Gegend hat ein bis zwei eigene Wesen, jede Waffe fühlt sich anders an', () => {
  const regions = ['altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'himmelsinseln'];
  for (const id of regions) {
    const own = CREATURES.filter((c) => c.where === id);
    assert.ok(own.length >= 1 && own.length <= 2, id);
  }
  assert.equal(CREATURES.filter((c) => c.where === 'shadow').length, 1);
  assert.equal(new Set(CREATURES.map((c) => c.behavior)).size >= 4, true, 'erkennbar verschiedenes Verhalten');
  const sig = (w) => [w.reach, w.tempo, w.damage, !!w.area, !!w.light].join('/');
  assert.equal(new Set(WEAPONS.map(sig)).size >= 4, true);
  assert.equal(weaponDef(null), HAND);
  assert.equal(weaponDef('item.weapon.drache'), null);
  assert.deepEqual(KRAFT_TABLE.hit, { hand: 1, 'item.weapon.staff': 1, 'item.weapon.sword.copper': 2, 'item.weapon.sling': 2, 'item.weapon.lantern': 3 });
  assert.equal(KRAFT_TABLE.wake, C.WAKE_COST);
  assert.ok(Object.values(KRAFT_TABLE.touched).every((k) => k >= 2 && k <= 5));
  for (const g of ['wurzelwaechter', 'schleusenwaechter', 'steinwaechter', 'moorwaechterin', 'sturmwaechter']) assert.ok(GUARDIANS[g], g);
});

test('Waffen sind Gegenstände mit Rezept aus erreichbarem Material und Symbol', () => {
  for (const def of COMBAT_ITEMS) {
    assert.ok(itemDef(def.id), def.id);
    assert.ok(itemIcon(itemDef(def.id)), `Symbol ${def.id}`);
  }
  for (const w of WEAPONS) {
    const r = RECIPES.find((x) => Object.hasOwn(x.out, w.id));
    assert.ok(r, `Rezept für ${w.id}`);
    assert.ok(['workbench', 'forge'].includes(r.station));
    for (const id of Object.keys(r.in)) assert.ok(knownItem(blocks, id) && id !== FUNKE, `${w.id} braucht bekanntes ${id}`);
  }
  assert.equal(itemDef(FUNKE).kind, 'material');
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
  assert.deepEqual(Object.keys(CARRY_LIGHT).sort(), ['block.lantern', 'item.weapon.lantern']);
});

test('creatureConfig: Startplätze, Hofgrenze und Gegenden aus Orten und Ankern', () => {
  const state = sceneState();
  const { config } = scene(state, { host: false });
  const c = config.creatures;
  assert.deepEqual(c.home, { 1: [-3, 20, -3], 2: [-1, 20, -3] });
  assert.deepEqual(c.safe, [{ min: [-16, 19, -16], max: [32, 43, 32] }]);
  assert.deepEqual(c.regions.map((r) => r.id).sort(), ['altwald', 'daemmermoor', 'himmelsinseln', 'kammgebirge', 'spiegelsee']);
  assert.deepEqual(creatureConfig(), { home: {}, safe: [], regions: [] });
});

// ---------------------------------------------------------------------------
// Entstehen und Vergehen
// ---------------------------------------------------------------------------
test('Nachts auf der dunklen Wiese entstehen Schatten bestimmt aus Zustand und Uhr, auf Gast und Gastgeberin gleich', () => {
  const state = placed({ hour: 22 });
  const one = party(state), two = party(state);
  const seen = [];
  one.steps(1200, {}, (d) => seen.push(d));
  const again = [];
  two.steps(1200, {}, (d) => again.push(d));
  assert.deepEqual(again, seen, 'zweite Gastgeberin trifft dieselben Entscheidungen');
  one.same();
  const kinds = new Set(seen.flatMap((d) => d.records.filter((r) => r.collection === 'creature' && r.value).map((r) => r.value.kind)));
  assert.deepEqual([...kinds], ['schatten']);
  // Entscheidungen höchstens einmal je THINK: jede Revision der Wesen liegt auf einem Abschnittsanfang
  const causes = seen.filter((d) => d.cause === 'sys.creatures');
  assert.ok(causes.length > 0 && causes.length <= 1200 / C.THINK);
  // die Lage leitet jedes Gerät aus Datensatz und Uhr gleich ab
  const s = one.state();
  assert.deepEqual(creatureProps({ records: s.records, tick: s.clock.tick + 7.5 }), creatureProps({ records: two.state().records, tick: s.clock.tick + 7.5 }));
  // creatureStep ist rein
  const ctx = { world: one.host().world, blocks, state: s, config: one.host().config };
  assert.deepEqual(creatureStep(ctx), creatureStep(ctx));
});

test('Kein Wesen im Licht: Laternen ringsum halten Schatten fern, kein Entstehen im beleuchteten Feld', () => {
  const state = placed({ hour: 22 }, SPOTS.wiese, 60, (st) => {
    const probe = scene(st, { host: false }).world;
    const edits = [];
    for (let x = 44; x <= 78; x += 5) for (let z = -16; z <= 16; z += 5) {
      const foot = standOn(probe, x + 0.5, z + 0.5);
      if (foot) edits.push({ pos: [x, foot[1], z], blockId: 'block.lantern' });
    }
    st.blockEdits = edits;
  });
  const run = party(state);
  let spawned = 0;
  run.steps(1200, {}, (d) => { spawned += d.records.filter((r) => r.collection === 'creature' && r.value).length; });
  assert.equal(spawned, 0);
  assert.ok(Object.values(run.state().records.fight ?? {}).every((f) => !f.hit));
});

test('Wo Schatten entstehen, ist es dunkel; keiner innerhalb der Hofgrenze', () => {
  const state = placed({ hour: 22 });
  const run = party(state);
  const homes = [];
  run.steps(2400, {}, (d) => { for (const r of d.records) if (r.collection === 'creature' && r.value && !homes.some((h) => h.id === r.id)) homes.push({ id: r.id, pos: r.value.home }); });
  assert.ok(homes.length > 0);
  const world = run.host().world;
  const safe = run.host().config.creatures.safe[0];
  for (const { pos } of homes) {
    assert.ok(world.lightAt(Math.floor(pos[0]), Math.floor(pos[1] + 0.5), Math.floor(pos[2])).local < C.LIGHT_SAFE);
    assert.equal(inside(pos, safe), false);
  }
});

test('Auf dem Hof bleibt die Nacht ruhig; im Stollen darunter gibt es Höhlenschatten auch am Tag', () => {
  const hof = party(placed({ hour: 22 }, SPOTS.hof));
  hof.steps(1200);
  assert.deepEqual(hof.state().records.creature ?? {}, {});
  const stollen = party(placed({ hour: 12 }, SPOTS.stollen, 15));
  let cave = 0;
  stollen.steps(1200, {}, (d) => { cave += d.records.filter((r) => r.collection === 'creature' && r.value?.cave).length; });
  assert.ok(cave > 0);
  const day = party(placed({ hour: 12 }));
  day.steps(1200);
  assert.deepEqual(day.state().records.creature ?? {}, {}, 'am Tag auf der Wiese keine Schatten');
});

test('Gehaltenes Licht: Lichtscheue berühren die Trägerin nicht', () => {
  const run = party(placed({ hour: 22 }));
  accept(run.act(0, 'combat.carry', { itemId: 'block.lantern' }));
  run.act(1, 'combat.carry', { itemId: 'block.lantern' });
  run.steps(2400);
  const f = run.state().records.fight;
  assert.equal(f['p-eins'].hit, undefined);
  assert.equal(mutOf(f['p-eins'], run.state().clock.tick), C.MUT_MAX);
  run.same();
});

test('„Friedlich“: keine Wesen, keine Revision, dieselbe Nacht wie ohne das System', () => {
  const state = placed({ hour: 22, peaceful: true });
  const run = party(state);
  run.steps(1200, (i) => ({ [ids[0]]: { right: 0, forward: i % 200 < 100 ? 1 : 0, jump: false, yaw: 1, pitch: 0 } }));
  assert.equal(run.counts.revisions, 0);
  // Vergleich: die Partie ohne 7K (nur daySystem, Regeln ohne Kampf)
  const world = scene(state, { host: false }).world;
  const before = createSimulation({
    world, state, rules: withStory(RULES, STORY_CHAPTERS, {}), config: { ...WORLD.config }, physics, blocks, systems: [daySystem],
  });
  for (let i = 0; i < 1200; i++) before.step(TICK, { [ids[0]]: { right: 0, forward: i % 200 < 100 ? 1 : 0, jump: false, yaw: 1, pitch: 0 } });
  assert.deepEqual(run.state(), before.readState());
  assert.equal(combatActive(run.state().records), false);
  assert.deepEqual(run.act(0, 'combat.hit', { creatureId: 'schatten.1.0', weapon: null }).result.reason, 'locked');
});

test('Umschalten auf „Friedlich“ mitten in der Begegnung: Wesen vergehen, Gefallene stehen auf', () => {
  const state = placed({ hour: 22 });
  withShadow(state);
  state.records.fight = { 'p-zwei': { at: state.clock.tick, down: { pos: state.actors['p-zwei'].pos, tick: state.clock.tick }, hit: state.clock.tick, mut: 0 } };
  const run = party(state);
  accept(run.act(0, 'story.peaceful', { enabled: true }));
  run.steps(C.THINK);
  const s = run.state();
  assert.deepEqual(s.records.creature ?? {}, {});
  assert.equal(s.records.fight['p-zwei'].down, undefined);
  assert.equal(mutOf(s.records.fight['p-zwei'], s.clock.tick), C.MUT_MAX);
  run.same();
});

// ---------------------------------------------------------------------------
// Regeln: Treffer, Tragen, Fallen, Wiederbeleben, Aufwachen
// ---------------------------------------------------------------------------
test('combat.hit: Prüfreihenfolge der Ablehnungen', () => {
  const base = placed({ hour: 22, kit: { 'item.weapon.staff': 1, 'item.weapon.sword.copper': 1 } });
  const id = withShadow(base);
  const run = party(base, { systems: false });
  const hit = (payload, slot = 0) => run.act(slot, 'combat.hit', payload).result.reason;
  assert.equal(hit({ creatureId: 5, weapon: null }), 'invalid');
  assert.equal(hit({ creatureId: id, weapon: 'item.weapon.drache' }), 'invalid');
  assert.equal(hit({ creatureId: id }), 'invalid');
  assert.equal(hit({ creatureId: id, weapon: 'item.weapon.sling' }), 'no_tool');
  assert.equal(hit({ creatureId: 'schatten.9.9', weapon: null }), 'nothing_there');
  assert.equal(hit({ creatureId: id, weapon: null }), 'out_of_reach', 'Hand reicht 2');
  assert.equal(hit({ creatureId: id, weapon: 'item.weapon.sword.copper' }), 'out_of_reach', 'Schwert reicht 2,4');

  const tired = structuredClone(base);
  tired.records.energy = { 'p-eins': { max: 100, value: 0 } };
  assert.equal(party(tired, { systems: false }).act(0, 'combat.hit', { creatureId: id, weapon: 'item.weapon.staff' }).result.reason, 'no_energy');

  const wall = structuredClone(base);
  const [x, y, z] = wall.actors['p-eins'].pos.map(Math.floor);
  wall.blockEdits = [{ pos: [x, y + 1, z + 1], blockId: 'block.stone' }, { pos: [x, y + 2, z + 1], blockId: 'block.stone' }];
  assert.equal(party(wall, { systems: false }).act(0, 'combat.hit', { creatureId: id, weapon: 'item.weapon.staff' }).result.reason, 'no_sight');

  const down = structuredClone(base);
  down.records.fight = { 'p-eins': { at: 1, down: { pos: [0, 0, 0], tick: 1 }, mut: 0 } };
  assert.equal(party(down, { systems: false }).act(0, 'combat.hit', { creatureId: id, weapon: 'item.weapon.staff' }).result.reason, 'locked');

  accept(run.act(0, 'combat.hit', { creatureId: id, weapon: 'item.weapon.staff' }));
  assert.equal(hit({ creatureId: id, weapon: 'item.weapon.staff' }), 'not_ready', 'Stab: 14 Schritte bis zum nächsten Schlag');
  run.same();
});

test('combat.hit: Treffer kostet Kraft nach Tabelle, Rückstoß, ein Schatten vergeht und lässt einen Glimmerfunken', () => {
  const state = placed({ hour: 22, kit: { 'item.weapon.staff': 1 } });
  const id = withShadow(state);
  const run = party(state, { systems: false });
  const inv0 = structuredClone(run.state().records.inventory['p-eins']);
  const t0 = run.state().clock.tick;
  const first = accept(run.act(0, 'combat.hit', { creatureId: id, weapon: 'item.weapon.staff' }));
  let s = run.state();
  assert.equal(s.records.energy['p-eins'].value, 100 - KRAFT_TABLE.hit['item.weapon.staff']);
  assert.equal(s.records.creature[id].hp, 1);
  assert.equal(s.records.creature[id].hurt, t0);
  assert.equal(s.records.creature[id].leg.dur, C.KNOCK);
  assert.ok(s.records.creature[id].leg.to[2] > s.records.creature[id].leg.from[2], 'weg von der Figur');
  assert.equal(s.records.fight['p-eins'].swing, t0);
  // Wiederholte Aktionskennung: keine zweite Wirkung
  const lastId = s.lastActions['p-eins'].actionId;
  const again = run.act(0, 'combat.hit', { creatureId: id, weapon: 'item.weapon.staff' }, lastId);
  assert.equal(again.delta, null);
  assert.equal(again.result.accepted, true);
  assert.deepEqual(run.state(), s);
  // nach dem Rückstoß (12 Schritte) und dem Tempo (14) wieder in Reichweite schlagen
  run.steps(C.KNOCK + 4);
  run.flush();
  const c = run.state().records.creature[id];
  const out = run.act(0, 'combat.hit', { creatureId: id, weapon: 'item.weapon.staff' });
  if (out.result.reason === 'out_of_reach') {
    // Rückstoß 3 Blöcke: nachrücken
    const next = run.state();
    next.actors['p-eins'].pos = [c.leg.to[0], next.actors['p-eins'].pos[1], c.leg.to[2] - 2.5];
    const again2 = party(next, { systems: false });
    accept(again2.act(0, 'combat.hit', { creatureId: id, weapon: 'item.weapon.staff' }));
    s = again2.state();
  } else {
    accept(out);
    s = run.state();
  }
  assert.equal(s.records.creature?.[id], undefined, 'Schatten vergeht');
  const inv = s.records.inventory['p-eins'];
  assert.equal(JSON.stringify(inv).includes(FUNKE), true, 'Glimmerfunke im Bestand');
  // kein Gegenstand verloren: alles von vorher ist noch da
  for (const [k, v] of Object.entries(flatInv(inv0))) assert.ok((flatInv(inv)[k] ?? 0) >= v, k);
});

/** Bestand als { itemId: Anzahl } unabhängig von der Form des Datensatzes. */
function flatInv(inv) {
  const out = {};
  const add = (id, n) => { if (typeof id === 'string') out[id] = (out[id] ?? 0) + (Number.isFinite(n) ? n : 1); };
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      if (typeof v.itemId === 'string') add(v.itemId, v.count);
      else if (typeof v.id === 'string' && Number.isFinite(v.count)) add(v.id, v.count);
      else for (const [k, n] of Object.entries(v)) (Number.isFinite(n) && k.includes('.') ? add(k, n) : walk(n));
    }
  };
  walk(inv);
  return out;
}

test('Die Glimmerlaterne scheucht alle Schatten im Umkreis auf einmal', () => {
  const state = placed({ hour: 22, kit: { 'item.weapon.lantern': 1 } });
  const a = withShadow(state, { dz: 2.5 });
  const tick = state.clock.tick;
  const p = state.actors['p-eins'].pos;
  state.records.creature['schatten.1.1'] = { born: tick, home: [p[0] + 2, p[1], p[2] + 1], hp: 2, kind: 'schatten', until: tick + C.LIFE };
  const run = party(state, { systems: false });
  accept(run.act(0, 'combat.hit', { creatureId: a, weapon: 'item.weapon.lantern' }));
  const s = run.state();
  assert.deepEqual(s.records.creature ?? {}, {});
  assert.equal(flatInv(s.records.inventory['p-eins'])[FUNKE], 2);
  assert.equal(s.records.energy['p-eins'].value, 100 - KRAFT_TABLE.hit['item.weapon.lantern']);
});

test('combat.carry: nur gehaltene Lichter, ohne Änderung kein Datensatz', () => {
  const run = party(placed({ hour: 22, kit: {} }), { systems: false });
  assert.equal(run.act(0, 'combat.carry', {}).result.reason, 'invalid');
  assert.equal(run.act(0, 'combat.carry', { itemId: 'block.stone' }).result.reason, 'invalid');
  assert.equal(run.act(0, 'combat.carry', { itemId: 'item.weapon.lantern' }).result.reason, 'no_material');
  const d = accept(run.act(0, 'combat.carry', { itemId: 'block.lantern' }));
  assert.ok(d.records.some((r) => r.collection === 'fight' && r.value.carry === 'block.lantern'));
  assert.equal(accept(run.act(0, 'combat.carry', { itemId: 'block.lantern' })).records.filter((r) => r.collection === 'fight').length, 0);
  const off = accept(run.act(0, 'combat.carry', { itemId: null }));
  assert.equal(off.records.find((r) => r.collection === 'fight').value.carry, undefined);
  run.same();
});

/** Fall durch eine Berührung: Mut 1, Schatten am Herzen, die Überlegung am nächsten Abschnitt. */
function fallScene(extra = () => {}) {
  const state = placed({ hour: 22 });
  const t = state.clock.tick;
  const p = state.actors['p-eins'].pos;
  state.records.fight = { 'p-eins': { at: t, mut: 1 } };
  state.records.creature = { 'schatten.1.0': { born: t, home: [p[0], p[1], p[2] + 0.4], hp: 2, kind: 'schatten', until: t + C.LIFE } };
  extra(state);
  const run = party(state);
  run.steps(C.THINK - (t % C.THINK) + 1);
  return run;
}

test('Fallen und Wiederbeleben mit dem Glimmerfaden: Frist, Reichweite, kein Gegenstand verloren', () => {
  const run = fallScene();
  let s = run.state();
  const f = s.records.fight['p-eins'];
  assert.ok(f.down, 'gefallen');
  assert.equal(mutOf(f, s.clock.tick), 0);
  assert.equal(s.records.energy['p-eins'].value, 100 - KRAFT_TABLE.touched.schatten);
  const inv0 = structuredClone(s.records.inventory);
  assert.equal(run.act(0, 'combat.hit', { creatureId: 'schatten.1.0', weapon: null }).result.reason, 'locked');
  assert.equal(run.act(0, 'combat.wake', {}).result.reason, 'not_ready', 'Frist läuft, die Partnerin kann noch helfen');
  assert.equal(run.act(1, 'thread.revive', { actorId: 'p-zwei' }).result.reason, 'invalid');
  assert.equal(run.act(1, 'thread.revive', { actorId: 'p-drei' }).result.reason, 'invalid');
  assert.equal(run.act(0, 'thread.revive', { actorId: 'p-zwei' }).result.reason, 'locked', 'die Gefallene kann nicht helfen');
  const d = accept(run.act(1, 'thread.revive', { actorId: 'p-eins' }));
  assert.ok(d.records.some((r) => r.collection === 'fight' && r.id === 'p-eins'));
  s = run.state();
  assert.deepEqual(s.records.fight['p-eins'].revived, { by: 'p-zwei', tick: s.clock.tick });
  assert.equal(s.records.fight['p-eins'].down, undefined);
  assert.equal(mutOf(s.records.fight['p-eins'], s.clock.tick), C.REVIVE_MUT);
  assert.deepEqual(s.records.inventory, inv0, 'keine Gegenstände verloren');
  assert.equal(run.act(1, 'thread.revive', { actorId: 'p-eins' }).result.reason, 'not_needed');
  run.same();
});

test('thread.revive: Reichweite und Frist; ohne Faden kein Wiederbeleben', () => {
  const far = fallScene((st) => { st.actors['p-zwei'].pos = standOn(scene(st, { host: false }).world, 80.5, 0.5); });
  assert.equal(far.act(1, 'thread.revive', { actorId: 'p-eins' }).result.reason, 'out_of_reach');
  const late = fallScene();
  late.steps(C.REVIVE_WINDOW + 1, { 'p-eins': { right: 0, forward: 0, jump: false, yaw: 0, pitch: 0 } });
  const fight = late.state().records.fight['p-eins'];
  if (fight?.down) assert.equal(late.act(1, 'thread.revive', { actorId: 'p-eins' }).result.reason, 'locked');
  const none = fallScene((st) => { delete st.records.ability.thread; });
  assert.equal(none.act(1, 'thread.revive', { actorId: 'p-eins' }).result.reason, 'locked');
  // ohne Faden kann niemand helfen: Aufwachen sofort möglich
  accept(none.act(0, 'combat.wake', {}));
});

test('Aufwachen zu Hause: move auf den Startplatz, Kraft −15, voller Mut, Gegenstände bleiben', () => {
  const state = placed({ hour: 23 });
  const t = state.clock.tick;
  state.records.fight = { 'p-eins': { at: t, down: { pos: state.actors['p-eins'].pos, tick: t }, hit: t, mut: 0 } };
  state.records.energy = { 'p-eins': { max: 100, value: 40 } };
  const run = party(state, { systems: false });
  const inv0 = structuredClone(run.state().records.inventory);
  assert.equal(run.act(1, 'combat.wake', {}).result.reason, 'not_needed');
  assert.equal(run.act(0, 'combat.wake', { jetzt: true }).result.reason, 'invalid');
  assert.equal(run.act(0, 'combat.wake', {}).result.reason, 'not_ready');
  run.steps(C.REVIVE_WINDOW);
  const d = accept(run.act(0, 'combat.wake', {}));
  const s = run.state();
  assert.deepEqual(s.actors['p-eins'].pos, [-2.5, 20, -2.5]);
  assert.ok(d.records.some((r) => r.collection === 'fight' && r.id === 'p-eins'));
  assert.equal(s.records.fight['p-eins'].down, undefined);
  assert.equal(mutOf(s.records.fight['p-eins'], s.clock.tick), C.MUT_MAX);
  assert.equal(s.records.energy['p-eins'].value, 40 - C.WAKE_COST);
  assert.deepEqual(s.records.inventory, inv0);
  assert.equal(run.act(0, 'combat.wake', {}).result.reason, 'not_needed');
  run.same();
  // beide gefallen: niemand kann helfen, die erste wacht sofort zu Hause auf; danach könnte sie die zweite noch holen
  const both = placed({ hour: 23 });
  both.records.fight = Object.fromEntries(ids.map((id) => [id, { at: t, down: { pos: both.actors[id].pos, tick: t }, mut: 0 }]));
  const pair = party(both, { systems: false });
  accept(pair.act(0, 'combat.wake', {}));
  assert.equal(pair.act(1, 'combat.wake', {}).result.reason, 'not_ready');
  pair.steps(C.REVIVE_WINDOW);
  accept(pair.act(1, 'combat.wake', {}));
  const homes = pair.state();
  assert.notDeepEqual(homes.actors['p-eins'].pos, homes.actors['p-zwei'].pos);
  pair.same();
});

test('Speichern und Laden mitten in der Begegnung: der geladene Stand geht genauso weiter', () => {
  const state = placed({ hour: 22 });
  const straight = party(state);
  straight.steps(1400);
  const split = party(state);
  split.steps(613);
  assert.ok(Object.keys(split.state().records.creature ?? {}).length > 0, 'Begegnung läuft');
  split.reload();
  split.steps(787);
  const a = straight.state(), b = split.state();
  assert.deepEqual(b.records.creature, a.records.creature);
  assert.deepEqual(b.records.fight, a.records.fight);
  assert.deepEqual(b.records.energy, a.records.energy);
  assert.deepEqual(b.actors, a.actors);
});

// ---------------------------------------------------------------------------
// Wächter als Figur in der Welt
// ---------------------------------------------------------------------------
const GUARDIAN_CHAPTERS = ['altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale'];

/** Stand vor dem Wächter eines Kapitels: Vorgänger abgeschlossen, Kapitel am Wächterschritt, beide Figuren nahe der Marke. */
function guardianScene(chapterId, peaceful) {
  const state = sceneState({ peaceful, hour: 14 });
  let chapter = STORY_CHAPTERS[chapterId];
  const step = chapter.steps.find((s) => s.agree === 'encounter');
  const done = chapter.steps.slice(0, chapter.steps.indexOf(step)).map((s) => s.id);
  state.records.story[chapterId] = { step: step.id, done };
  for (let prev = STORY_CHAPTERS[chapter.requires]; prev; prev = STORY_CHAPTERS[prev.requires]) {
    state.records.story[prev.id] = { step: prev.steps.at(-1).id, done: prev.steps.slice(0, -1).map((s) => s.id) };
  }
  const { anchor, world } = scene(state, { host: false });
  const mark = anchor(step.mark.placeId, step.mark.anchorId);
  const spots = [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]]
    .map(([dx, dz]) => standOn(world, mark[0] + dx + 0.5, mark[2] + dz + 0.5, mark[1] + 4))
    .filter((p) => p && Math.abs(p[1] - mark[1]) <= 2);
  bySlot(state).forEach((a, i) => { a.pos = spots[i]; });
  return { state, step, mark };
}

for (const chapterId of GUARDIAN_CHAPTERS) {
  test(`Wächter ${chapterId}: steht als Figur, ist im Kampf und als Rätsel lösbar, beide Wege enden gleich`, () => {
    const ends = [];
    for (const peaceful of [false, true]) {
      const { state, step, mark } = guardianScene(chapterId, peaceful);
      const run = party(state, { systems: false });
      const { anchor } = run.host();
      let [g] = guardianProps(STORY_CHAPTERS, run.state().records, anchor);
      assert.equal(guardianProps(STORY_CHAPTERS, run.state().records, anchor).length, 1);
      assert.equal(g.id, step.encounter.id);
      assert.deepEqual(g.pos, [mark[0] + 0.5, mark[1], mark[2] + 0.5]);
      assert.equal(g.peaceful, peaceful);
      // Zielen: vom Auge der ersten Figur auf die Brust der Figur
      const eye = [...run.state().actors['p-eins'].pos];
      eye[1] += 1.6;
      const aim = [g.pos[0] - eye[0], g.pos[1] + 1.2 - eye[1], g.pos[2] - eye[2]];
      const len = Math.hypot(...aim);
      assert.equal(guardianAt({ eye, dir: aim.map((v) => v / len), limit: 6, guardians: [g] })?.id, g.id);
      if (!peaceful) {
        let slot = 0;
        for (let n = 0; n < step.encounter.hits; n++) {
          const action = strikeOf(guardianProps(STORY_CHAPTERS, run.state().records, anchor)[0]);
          assert.equal(action.kind, 'story.strike');
          accept(run.act(slot, action.kind, action.payload));
          if (n === 0) assert.equal(run.act(slot, action.kind, action.payload).result.reason, 'not_ready');
          if (n === 0) { run.reload(); }
          slot = 1 - slot;
        }
      } else {
        assert.equal(strikeOf(g), null, '„Friedlich“: Rätsel statt Kampf');
        for (const slot of [0, 1]) accept(run.act(slot, 'story.agree', { chapterId, stepId: step.id, purpose: 'riddle', choice: step.encounter.answer }));
      }
      const s = run.state();
      assert.notEqual(s.records.story[chapterId].step, step.id);
      assert.ok(s.records.story[chapterId].done.includes(step.id));
      [g] = guardianProps(STORY_CHAPTERS, s.records, anchor);
      assert.equal(g, undefined, 'nach dem Sieg steht der Wächter nicht mehr');
      run.same();
      ends.push(s.records.story[chapterId]);
    }
    assert.deepEqual(ends[1], ends[0]);
  });
}

test('Wesen ruhen nach dem Wächter ihrer Gegend; Ruhige berühren nicht', () => {
  const props = creatureProps({
    records: { creature: { 'dornigel.1.0': { born: 0, home: [0, 0, 0], hp: 3, kind: 'dornigel', until: 99 } }, story: { altwald: { done: ['waechter'], step: 'frei' } } },
    tick: 10,
  });
  assert.equal(props[0].calm, true);
  assert.equal(props[0].type, 'dornigel');
});

// ---------------------------------------------------------------------------
// Darstellung und Zielen
// ---------------------------------------------------------------------------
test('Darstellung: jedes Wesen und jeder Wächter hat Teile, Unbekanntes ergibt nichts', () => {
  for (const def of CREATURES) {
    const prop = { kind: 'creature', id: `${def.id}.1.0`, type: def.id, pos: [0, 0, 0], yaw: 0, moving: 1, lift: def.lift, hurt: 0.2, calm: false };
    const parts = A.propParts(prop, { time: 3, eye: [0, 2, 5] });
    assert.ok(parts.length >= 4, def.id);
    for (const p of parts) {
      assert.ok(p.m && p.m.length === 16 && p.m.every(Number.isFinite), def.id);
      assert.ok(Array.isArray(p.color) && p.color.length === 3);
    }
  }
  for (const id of Object.keys(GUARDIANS)) {
    const g = { kind: 'guardian', id, pos: [0, 0, 0], hits: 1, requiredHits: 2, peaceful: false, look: GUARDIANS[id] };
    assert.ok(A.propParts(g, { time: 1, eye: [0, 2, 5] }).length >= 6, id);
    assert.ok(A.propParts({ ...g, peaceful: true }, { time: 1, eye: [0, 2, 5] }).length >= 6, id);
  }
  assert.deepEqual(A.propParts({ kind: 'creature', type: 'drache', pos: [0, 0, 0] }), []);
  assert.equal(A.toolKind('item.weapon.staff'), 'staff');
  assert.equal(A.toolKind('item.weapon.sling'), 'sling');
  assert.equal(A.toolKind('item.weapon.lantern'), 'lantern');
});

test('creatureAt: das erste Wesen im Blickstrahl', () => {
  const records = {
    creature: {
      'schatten.1.0': { born: 0, home: [0, 0, 4], hp: 2, kind: 'schatten', until: 99 },
      'schatten.1.1': { born: 0, home: [0, 0, 8], hp: 2, kind: 'schatten', until: 99 },
    },
  };
  const hit = creatureAt({ eye: [0, 1.5, 0], dir: [0, 0, 1], limit: 10, records, tick: 0 });
  assert.equal(hit.id, 'schatten.1.0');
  assert.ok(hit.distance > 3 && hit.distance < 4);
  assert.equal(creatureAt({ eye: [0, 1.5, 0], dir: [0, 0, -1], limit: 10, records, tick: 0 }), null);
  assert.equal(creatureAt({ eye: [0, 1.5, 0], dir: [0, 0, 1], limit: 2, records, tick: 0 }), null);
});

test('Regeln liegen außerhalb von baseRules; die Partie ergänzt sie', () => {
  assert.deepEqual(Object.keys(combatRules).sort(), ['combat.carry', 'combat.hit', 'combat.wake']);
  assert.deepEqual(Object.keys(reviveRules), ['thread.revive']);
  assert.ok(Object.isFrozen(combatRules) && Object.isFrozen(reviveRules));
  const system = createCreatureSystem();
  assert.equal(system.id, 'creatures');
  assert.equal(typeof tickAt, 'function');
});
