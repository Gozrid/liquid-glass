// 2S · Systeme, Kalender, Schlaf und Energie — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/2s.test.mjs
// Vertrag: technik.md 11.2. Echte Module ohne Ersatz: content/blocks.js, world/chunks.js, world/collision.js, sim/*, state.js.
// Prüfwelt und Figuren aus place-edge-v1.json und actions-v2.json, dazu zwei Betten als Blockänderungen. Jede Folge läuft auf
// drei Wegen: Gastgeberin (submitAction, step mit Systemen, setClock), Gastgerät ohne Systeme und ohne step (applyDelta der
// Simulation) und reines Nachspielen (applyDelta aus state.js). Alle drei haben nach jeder Revision denselben Fingerabdruck.
// Nachbarn, die es am Basis-Commit noch nicht gibt (Wasser aus 2FW), ersetzt ein kleines Objekt mit der Schnittstelle aus 11.4.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { checkpointFor, loadJson } from '../fixtures/index.mjs';

const A = await import(mod('glimmer/sim/actions.js'));
const K = await import(mod('glimmer/sim/clock.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY } = await import(mod('glimmer/world/collision.js'));
const { applyDelta, applyDeltas, hashState } = await import(mod('glimmer/state.js'));
const { createSimulation, baseRules, REASONS } = A;
const { tickAt, timeOf, DAY_TICKS, daySystem, restRules, morningEnergy, MORNING, calendarOf } = K;

const blocks = createBlocks();
const physics = { moveBody, BODY };
const wire = (v) => JSON.parse(JSON.stringify(v));
const BED_A = [15, 0, 1], BED_B = [17, 0, 1], BED_FAR = [15, 0, 20];
const at = (day, hour, min = 0) => tickAt(day, hour, min);
const probe = (id, value) => ({ collection: 'probe', id, value });

/** Prüfwelt mit zwei Betten neben den Figuren und einem außer Reichweite. mutate ändert den Zwischenstand vorher. */
function start(mutate) {
  const cp = checkpointFor(loadJson('actions-v2.json'));
  cp.blockEdits = [BED_A, BED_B, BED_FAR].map((pos) => ({ pos, blockId: 'block.bed' }))
    .sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  cp.records.calendar = { main: { day: 1 } };
  mutate?.(cp);
  return cp;
}

/** Ein Gerät: eigene Welt aus dem Zwischenstand und eine Simulation darüber. */
function device(cp, { rules = baseRules, systems, water, config } = {}) {
  const state = wire(cp);
  const world = createWorld({ meta: { seed: state.seed, generator: state.generator, bounds: state.bounds }, places: state.places, blocks, edits: state.blockEdits });
  return { world, sim: createSimulation({ world, state, rules, config: { reach: 5, ...config }, physics, blocks, systems, water }) };
}

/** Gastgeberin mit Systemen, Gastgerät ohne Systeme und ohne step, reines Nachspielen über denselben Deltas. */
function trio(cp, opts = {}) {
  const host = device(cp, opts);
  const guest = device(cp);
  let folded = wire(cp);
  const deltas = [];
  const t = {
    host, guest, deltas,
    get folded() { return folded; },
    take(delta, chunks) {
      if (!delta) return null;
      const got = guest.sim.applyDelta(wire(delta));
      assert.equal(got.applied, true, `Gastgerät übernimmt Revision ${delta.rev}`);
      if (chunks) assert.deepEqual(got.chunks, chunks, 'dieselben Teilstücke');
      folded = applyDelta(folded, wire(delta));
      deltas.push(wire(delta));
      return delta;
    },
    act(actorId, actionId, kind, payload) {
      const out = host.sim.submitAction(wire({ actorId, actionId, kind, payload }));
      t.take(out.delta, out.chunks);
      return out;
    },
    /** Ein Schritt der Gastgeberin; alle Revisionen der Systeme gehen an Gast und Nachspielen. → step()-Ergebnis */
    step(inputs = {}) {
      const out = host.sim.step(1 / 20, inputs);
      for (const { delta, chunks } of out.deltas) t.take(delta, chunks);
      return out;
    },
    state: () => host.sim.readState(),
    async same(label = '') {
      const h = await hashState(host.sim.readState());
      assert.equal(await hashState(guest.sim.readState()), h, `Gastgerät ${label}`);
      assert.equal(await hashState(folded), h, `applyDelta ${label}`);
      assert.deepEqual(guest.sim.readState(), host.sim.readState(), label);
      return h;
    },
  };
  return t;
}

/** Fängt console.error für die Dauer von fn ab. → Liste der Meldungen */
async function captureErrors(fn) {
  const seen = [];
  const original = console.error;
  console.error = (...args) => seen.push(args.map((a) => (a instanceof Error ? a.message : String(a))).join(' '));
  try { await fn(); } finally { console.error = original; }
  return seen;
}

/** Prüfsystem: schreibt probe[id] = { n } bis n = times, protokolliert jeden Aufruf und was es vom früheren System sah. */
function counter(id, log, times = 2) {
  return {
    id,
    run(ctx) {
      const n = ctx.state.records.probe?.[id]?.n ?? 0;
      log.push({ id, tick: ctx.state.clock.tick, seen: Object.keys(ctx.state.records.probe ?? {}).sort(), keys: Object.keys(ctx).sort() });
      return n < times ? { records: [probe(id, { n: n + 1 })] } : null;
    },
  };
}

// ---------------------------------------------------------------------------
test('Systeme: Reihenfolge, je Schritt höchstens einmal, Budget 4, cause sys.<id> und Uhr samt Figuren voran', async () => {
  const log = [];
  const systems = ['s1', 's2', 's3', 's4', 's5', 's6'].map((id) => counter(id, log));
  const t = trio(start(), { systems });
  const walk = { a: { right: 0, forward: 1, jump: false, yaw: -Math.PI / 2, pitch: 0 } };

  // Schritt 1: s1 bis s4 liefern, das Budget ist erschöpft, s5 und s6 werden nicht gefragt.
  const before = t.state().rev;
  let out = t.step(walk);
  assert.deepEqual(log.map((e) => e.id), ['s1', 's2', 's3', 's4']);
  assert.deepEqual(out.deltas.map((d) => d.delta.cause), ['sys.s1', 'sys.s2', 'sys.s3', 'sys.s4']);
  assert.deepEqual(out.deltas.map((d) => d.delta.rev), [before + 1, before + 2, before + 3, before + 4]);
  assert.deepEqual(log[0].keys, ['blocks', 'config', 'physics', 'state', 'water', 'world'], 'ctx wie bei Regeln, ohne actor');
  assert.deepEqual(log.map((e) => e.seen), [[], ['s1'], ['s1', 's2'], ['s1', 's2', 's3']], 'ein späteres System sieht die früheren Revisionen');
  // Die erste Revision trägt wie flush() Uhr und bewegte Figur vorn, die nächsten nur noch ihre eigene Gruppe.
  const first = out.deltas[0].delta;
  assert.deepEqual(first.records.map((r) => `${r.collection}/${r.id}`), ['clock/world', 'actors/a', 'probe/s1']);
  assert.equal(first.records[0].value.tick, out.tick);
  assert.deepEqual(first.records[1].value.pos, out.actors.a.pos, 'Figurenstand des laufenden Schritts');
  assert.deepEqual(out.deltas[1].delta.records.map((r) => `${r.collection}/${r.id}`), ['probe/s2']);
  for (const { delta, chunks } of out.deltas) assert.deepEqual([delta.blocks, chunks], [[], []]);
  await t.same('Schritt 1');

  // Schritt 2: dieselben vier noch einmal (n = 2), s5 und s6 warten weiter.
  log.length = 0;
  out = t.step();
  assert.deepEqual(log.map((e) => e.id), ['s1', 's2', 's3', 's4']);
  assert.deepEqual(out.deltas[0].delta.records.map((r) => `${r.collection}/${r.id}`), ['clock/world', 'probe/s1'], 'ohne Bewegung nur die Uhr');

  // Schritt 3: s1 bis s4 sind fertig (null), jetzt kommen s5 und s6 an die Reihe.
  log.length = 0;
  out = t.step();
  assert.deepEqual(log.map((e) => e.id), ['s1', 's2', 's3', 's4', 's5', 's6'], 'jedes System höchstens einmal je Schritt');
  assert.deepEqual(out.deltas.map((d) => d.delta.cause), ['sys.s5', 'sys.s6']);
  t.step();
  log.length = 0;
  out = t.step();
  assert.deepEqual(out.deltas, [], 'nichts fällig: keine Revision');
  assert.equal(log.length, 6);
  assert.deepEqual(Object.fromEntries(Object.entries(t.state().records.probe).map(([k, v]) => [k, v.n])), { s1: 2, s2: 2, s3: 2, s4: 2, s5: 2, s6: 2 });
  await t.same('Ende');
  assert.deepEqual(applyDeltas(start(), t.deltas), t.state(), 'applyDeltas in einem Zug');

  // Budget aus config, 0 schaltet die Systeme ab; ohne Systeme liefert step() deltas: [].
  const one = trio(start(), { systems: ['x', 'y'].map((id) => counter(id, [])), config: { systemBudget: 1 } });
  assert.deepEqual(one.step().deltas.map((d) => d.delta.cause), ['sys.x']);
  assert.deepEqual(one.step().deltas.map((d) => d.delta.cause), ['sys.x']);
  assert.deepEqual(one.step().deltas.map((d) => d.delta.cause), ['sys.y']);
  await one.same('Budget 1');
  const off = trio(start(), { systems: [counter('x', [])], config: { systemBudget: 0 } });
  assert.deepEqual(off.step().deltas, []);
  const none = device(start());
  const plain = none.sim.step(1 / 20, {});
  assert.deepEqual(plain.deltas, []);
  assert.deepEqual(Object.keys(plain).sort(), ['actors', 'deltas', 'tick']);
  assert.equal(none.sim.readState().rev, 0, 'ohne Systeme keine Revision');
});

test('Systeme: Fehler ändern nichts, halten die Simulation nicht an und erscheinen in console.error', async () => {
  const good = counter('good', [], 3);
  const bad = [
    { id: 'wirft', run() { throw new Error('kaputt'); } },
    { id: 'figur', run(ctx) { return { records: [{ collection: 'actors', id: 'a', value: { ...ctx.state.actors.a, pos: [0, 9, 0] } }] }; } },
    { id: 'zurueck', run(ctx) { return { records: [probe('z', { n: 1 })], clock: ctx.state.clock.tick - 1 }; } },
    { id: 'form', run() { return 5; } },
    { id: 'block', run() { return { blocks: [{ pos: [999, 0, 0], blockId: 'block.stone' }] }; } },
    { id: 'leer', run() { return {}; } },
  ];
  const t = trio(start(), { systems: [...bad, good] });
  let out;
  const first = await captureErrors(() => { out = t.step(); });
  assert.deepEqual(out.deltas.map((d) => d.delta.cause), ['sys.good'], 'nur das fehlerfreie System, leere Gruppe ohne Revision');
  assert.equal(first.length, 5, 'je fehlerhaftem System eine Meldung');
  for (const id of ['wirft', 'figur', 'zurueck', 'form', 'block']) assert.ok(first.some((m) => m.includes(`System ${id}`)), id);
  assert.equal(t.state().rev, 1);
  assert.equal(t.state().records.probe.z, undefined, 'zurückgestellte Uhr: Gruppe verworfen');
  assert.equal(t.state().actors.a.pos[1], 1, 'Figur unverändert');
  // Ein System, das weiter scheitert, meldet sich nicht in jedem Schritt erneut, das fehlerfreie läuft weiter.
  const again = await captureErrors(() => { out = t.step(); });
  assert.deepEqual(again, []);
  assert.deepEqual(out.deltas.map((d) => d.delta.cause), ['sys.good']);
  await t.same('nach Fehlern');

  // Fehlerhafte Systemlisten wirft schon createSimulation.
  for (const systems of [{}, [{ run() {} }], [{ id: '', run() {} }], [{ id: 'x' }], [counter('x', []), counter('x', [])]]) {
    assert.throws(() => device(start(), { systems }), TypeError, JSON.stringify(systems));
  }
  assert.throws(() => device(start(), { config: { systemBudget: -1 } }), RangeError);
});

test('clock im Ergebnis: Regel und System stellen die Uhr in derselben Revision vor, nie zurück', async () => {
  const rules = {
    ...baseRules,
    'probe.skip'(ctx, { payload }) { return { records: [probe('skip', { tick: payload.tick })], clock: payload.tick, ...(payload.flush ? { flush: true } : {}) }; },
  };
  let wake = null;
  const alarm = { id: 'alarm', run(ctx) { return wake !== null && ctx.state.clock.tick < wake ? { clock: wake } : null; } };
  const t = trio(start(), { rules, systems: [alarm] });
  t.step();
  const tick = t.state().clock.tick;

  let out = t.act('a', 1, 'probe.skip', { tick: at(1, 12) });
  assert.equal(out.result.accepted, true);
  assert.deepEqual(out.delta.records.map((r) => `${r.collection}/${r.id}`), ['clock/world', 'probe/skip', 'lastActions/a'], 'Uhr vorn, ohne flush keine Figuren');
  assert.equal(out.delta.records[0].value.tick, at(1, 12));
  assert.equal(t.state().clock.tick, at(1, 12));
  assert.equal(t.step().tick, at(1, 12) + 1, 'die Uhr läuft von dort weiter');
  await t.same('Regel');

  // Gleich der laufenden Uhr ist erlaubt; mit flush tragen Uhr und Figuren dieselbe Revision.
  const now = t.step().tick;
  out = t.act('a', 2, 'probe.skip', { tick: now, flush: true });
  assert.equal(out.result.accepted, true);
  assert.equal(out.delta.records[0].value.tick, now);

  // Zurück oder keine ganze Zahl wirft wie eine fehlerhafte Regel, nichts ändert sich.
  const before = t.state();
  for (const bad of [tick, now - 1, now + 0.5, 'morgen']) {
    assert.throws(() => t.host.sim.submitAction({ actorId: 'a', actionId: 3, kind: 'probe.skip', payload: { tick: bad } }), RangeError, String(bad));
  }
  assert.deepEqual(t.state(), before, 'nichts geändert');

  // Ein System stellt die Uhr vor: eigene Revision mit cause sys.alarm, step() nennt die neue Uhr.
  wake = at(1, 20);
  out = t.step();
  assert.deepEqual(out.deltas.map((d) => d.delta.cause), ['sys.alarm']);
  assert.deepEqual(out.deltas[0].delta.records, [{ collection: 'clock', id: 'world', value: { tick: wake } }]);
  assert.equal(out.tick, wake);
  assert.deepEqual(t.step().deltas, [], 'danach nichts mehr fällig');
  // setClock bleibt nutzbar und prüft gegen die vorgestellte Uhr.
  assert.throws(() => t.host.sim.setClock(wake - 1), RangeError);
  t.host.sim.setClock(at(1, 21));
  assert.equal(t.step().tick, at(1, 21));
  await t.same('System');
});

test('ctx.water: Regeln und Systeme erhalten das übergebene Wasser, sonst null', () => {
  const water = { levelAt: () => 8, near: () => true };          // Ersatz mit der Schnittstelle aus 11.4 (2FW)
  const seen = [];
  const rules = { ...baseRules, 'probe.water'(ctx) { seen.push(['regel', ctx.water]); return {}; } };
  const sys = { id: 'w', run(ctx) { seen.push(['system', ctx.water]); return null; } };
  const wet = device(start(), { rules, systems: [sys], water });
  wet.sim.step(1 / 20, {});
  wet.sim.submitAction({ actorId: 'a', actionId: 1, kind: 'probe.water', payload: {} });
  const dry = device(start(), { rules, systems: [sys] });
  dry.sim.step(1 / 20, {});
  dry.sim.submitAction({ actorId: 'a', actionId: 1, kind: 'probe.water', payload: {} });
  assert.deepEqual(seen.map(([who, w]) => [who, w === water ? 'water' : w]), [['system', 'water'], ['regel', 'water'], ['system', null], ['regel', null]]);
});

// ---------------------------------------------------------------------------
test('Ruhe: rest.start prüft in Vertragsreihenfolge, zu früh und belegtes Bett, rest.stop', async () => {
  const t = trio(start(), { systems: [daySystem] });
  let id = 1;
  const act = (who, kind, payload) => t.act(who, id++, kind, payload).result;
  for (const payload of [{}, { pos: [15, 0] }, { pos: [15.5, 0, 1] }, { pos: BED_A, extra: 1 }, null]) {
    assert.equal(act('a', 'rest.start', payload).reason, 'invalid', JSON.stringify(payload));
  }
  assert.equal(act('a', 'rest.start', { pos: [500, 0, 0] }).reason, 'out_of_bounds');
  assert.equal(act('a', 'rest.start', { pos: BED_FAR }).reason, 'out_of_reach');
  assert.equal(act('a', 'rest.start', { pos: [16, 0, 1] }).reason, 'nothing_there', 'Luft');
  assert.equal(act('a', 'rest.start', { pos: [16, 0, 0] }).reason, 'nothing_there', 'Brett');
  assert.equal(act('a', 'rest.start', { pos: BED_A }).reason, 'too_early', '06:00');
  t.host.sim.setClock(at(1, 17, 59));
  t.step();
  assert.equal(act('a', 'rest.start', { pos: BED_A }).reason, 'too_early', '17:59');
  t.host.sim.setClock(at(1, 18));
  t.step();

  // 18:00: b legt sich in Bett A. Die Revision trägt Uhr und Figuren (flush) und den Datensatz mit der Uhr.
  let out = t.act('b', id++, 'rest.start', { pos: BED_A });
  assert.equal(out.result.accepted, true);
  assert.deepEqual(out.delta.records.map((r) => `${r.collection}/${r.id}`).filter((k) => !k.startsWith('actors/')), ['clock/world', 'rest/b', 'lastActions/b']);
  assert.deepEqual(t.state().records.rest.b, { bed: BED_A, tick: at(1, 18) });
  assert.equal(t.state().clock.tick, at(1, 18), 'die andere ruht nicht: kein Tagesende');
  assert.equal(act('a', 'rest.start', { pos: BED_A }).reason, 'occupied', 'b liegt in Bett A');
  assert.equal(act('a', 'rest.start', { pos: BED_FAR }).reason, 'out_of_reach', 'Reichweite vor belegt');

  // Noch einmal dasselbe Bett behält die Zeit, ein anderes Bett nimmt die laufende Uhr.
  t.host.sim.setClock(at(1, 19));
  t.step();
  assert.equal(act('b', 'rest.start', { pos: BED_A }).accepted, true);
  assert.equal(t.state().records.rest.b.tick, at(1, 18));
  assert.equal(act('b', 'rest.start', { pos: BED_B }).accepted, true);
  assert.deepEqual(t.state().records.rest.b, { bed: BED_B, tick: at(1, 19) });

  // rest.stop: entfernt den Datensatz, ohne Datensatz angenommen ohne Änderung, Nutzdaten nur {}.
  assert.equal(act('b', 'rest.stop', { now: true }).reason, 'invalid');
  out = t.act('b', id++, 'rest.stop', {});
  assert.deepEqual(out.delta.records.map((r) => `${r.collection}/${r.id}`), ['rest/b', 'lastActions/b']);
  assert.equal(t.state().records.rest, undefined);
  out = t.act('b', id++, 'rest.stop', {});
  assert.equal(out.result.accepted, true);
  assert.deepEqual(out.delta.records.map((r) => r.collection), ['lastActions']);
  // Bett A ist wieder frei.
  assert.equal(act('a', 'rest.start', { pos: BED_A }).accepted, true);
  await t.same('Ruhe');
});

test('Ruhe beider Figuren beendet den Tag in einer Revision, der Morgen kommt mit dem nächsten Schritt', async () => {
  const t = trio(start(), { systems: [daySystem] });
  t.host.sim.setClock(at(1, 22));
  t.step();
  assert.equal(t.act('a', 1, 'rest.start', { pos: BED_A }).result.accepted, true);
  const rev = t.state().rev;
  const out = t.act('b', 1, 'rest.start', { pos: BED_B });
  assert.equal(out.result.accepted, true);
  assert.equal(out.delta.rev, rev + 1, 'eine Revision');
  assert.deepEqual(out.delta.records.filter((r) => r.collection !== 'actors').map((r) => `${r.collection}/${r.id}`), ['clock/world', 'rest/b', 'lastActions/b']);
  assert.equal(out.delta.records[0].value.tick, at(2, 6));
  assert.equal(at(2, 6), DAY_TICKS);
  assert.deepEqual(t.state().records.rest.b, { bed: BED_B, tick: at(1, 22) }, 'Ruhe mit der Uhr vor dem Tagesende');
  assert.equal(timeOf(t.state().clock.tick).label, '06:00');
  await t.same('Tagesende');

  // Nächster Schritt: daySystem rechnet den Morgen in einer Revision ab.
  const step = t.step();
  assert.deepEqual(step.deltas.map((d) => d.delta.cause), ['sys.day']);
  const day = step.deltas[0].delta;
  assert.deepEqual(day.records.map((r) => `${r.collection}/${r.id}`), ['clock/world', 'calendar/main', 'energy/a', 'energy/b', 'rest/a', 'rest/b']);
  assert.deepEqual(t.state().records.calendar.main, { day: 2 });
  assert.deepEqual(t.state().records.energy, { a: { value: 100, max: 100 }, b: { value: 100, max: 100 } });
  assert.equal(t.state().records.rest, undefined);
  assert.deepEqual(t.state().records.inventory, start().records.inventory, 'Gegenstände bleiben');
  assert.deepEqual(t.step().deltas, [], 'einmal je Tag');
  // Am Morgen ist es für das Bett zu früh.
  assert.equal(t.act('a', 2, 'rest.start', { pos: BED_A }).result.reason, 'too_early');
  await t.same('Morgen');
});

test('Energie am Morgen: vor 00:00, nach 00:00, nicht im Bett um 02:00, Energie 0', async () => {
  // Reine Hilfe in allen Fällen.
  const st = (rest, energy) => ({ clock: { tick: at(2, 6) }, records: { ...(rest ? { rest: { a: rest } } : {}), ...(energy ? { energy: { a: energy } } : {}) } });
  assert.deepEqual(MORNING, { early: 100, late: 90, awake: 60, empty: 50 });
  assert.deepEqual(morningEnergy(st({ bed: BED_A, tick: at(1, 23, 59) }), 'a'), { value: 100, max: 100 }, 'vor 00:00');
  assert.deepEqual(morningEnergy(st({ bed: BED_A, tick: at(1, 18) }, { value: 7, max: 100 }), 'a'), { value: 100, max: 100 });
  assert.deepEqual(morningEnergy(st({ bed: BED_A, tick: at(1, 0) }), 'a'), { value: 90, max: 100 }, 'um 00:00');
  assert.deepEqual(morningEnergy(st({ bed: BED_A, tick: at(1, 1, 59) }), 'a'), { value: 90, max: 100 });
  assert.deepEqual(morningEnergy(st(null, { value: 80, max: 100 }), 'a'), { value: 60, max: 100 }, 'nicht im Bett');
  assert.deepEqual(morningEnergy(st({ bed: BED_A, tick: at(1, 20) }, { value: 0, max: 100 }), 'a'), { value: 50, max: 100 }, 'leer, früh im Bett');
  assert.deepEqual(morningEnergy(st(null, { value: 0, max: 100 }), 'a'), { value: 50, max: 100 }, 'leer, wach');
  assert.deepEqual(morningEnergy(st({ bed: BED_A, tick: at(1, 20) }, { value: 1, max: 100 }), 'a'), { value: 100, max: 100 }, '1 ist nicht leer');
  assert.deepEqual(morningEnergy(st({ bed: BED_A, tick: at(1, 20) }, { value: 40, max: 80 }), 'a'), { value: 80, max: 80 }, 'nie über max');

  // Dasselbe über die Simulation: Energie per spend leeren, zwei Nächte mit allen vier Fällen.
  const rules = {
    ...baseRules,
    'probe.work'(ctx, { actorId, payload }) {
      const rec = K.spend(ctx.state, actorId, payload.n);
      return rec ? { records: [rec] } : { reject: 'no_energy' };
    },
  };
  const t = trio(start(), { rules, systems: [daySystem] });
  assert.equal(t.act('b', 1, 'probe.work', { n: 101 }).result.reason, 'no_energy');
  assert.equal(t.act('b', 2, 'probe.work', { n: 100 }).result.accepted, true);
  assert.deepEqual(t.state().records.energy.b, { value: 0, max: 100 });
  // Nacht 1: a geht vor 00:00 ins Bett (100), b mit leerer Energie nach 00:00 (90, höchstens 50 → 50).
  t.host.sim.setClock(at(1, 23, 30));
  t.step();
  t.act('a', 1, 'rest.start', { pos: BED_A });
  t.host.sim.setClock(at(1, 0, 30));
  t.step();
  t.act('b', 3, 'rest.start', { pos: BED_B });
  t.step();
  assert.deepEqual(t.state().records.energy, { a: { value: 100, max: 100 }, b: { value: 50, max: 100 } });
  // Nacht 2: a geht nach 00:00 ins Bett (90), b bleibt wach, um 02:00 endet der Tag von selbst (60).
  t.host.sim.setClock(at(2, 1));
  t.step();
  t.act('a', 2, 'rest.start', { pos: BED_A });
  t.host.sim.setClock(at(2, 1, 59) + 13);
  const last = t.step();
  assert.equal(timeOf(last.tick).day, 2, 'noch 01:59');
  assert.deepEqual(last.deltas, []);
  const morning = t.step();
  assert.equal(morning.tick, at(3, 6), '02:00 ist 06:00 des nächsten Tags');
  assert.deepEqual(morning.deltas.map((d) => d.delta.cause), ['sys.day']);
  assert.deepEqual(t.state().records.energy, { a: { value: 90, max: 100 }, b: { value: 60, max: 100 } });
  assert.deepEqual(t.state().records.calendar.main, { day: 3 });
  await t.same('zwei Nächte');
});

test('Ältere Welt ohne calendar: daySystem schreibt nur den heutigen Tag', async () => {
  const t = trio(start((cp) => {
    delete cp.records.calendar;
    cp.clock = { tick: at(3, 9) };
    cp.records.energy = { a: { value: 12, max: 100 } };
    cp.records.rest = { b: { bed: BED_B, tick: at(2, 22) } };
  }), { systems: [daySystem] });
  const out = t.step();
  assert.deepEqual(out.deltas.map((d) => d.delta.cause), ['sys.day']);
  assert.deepEqual(out.deltas[0].delta.records.map((r) => `${r.collection}/${r.id}`), ['clock/world', 'calendar/main']);
  assert.deepEqual(t.state().records.calendar.main, { day: 3 });
  assert.deepEqual(t.state().records.energy, { a: { value: 12, max: 100 } }, 'Energie unberührt');
  assert.ok(t.state().records.rest.b, 'Ruhe unberührt');
  assert.deepEqual(t.step().deltas, []);
  await t.same('ältere Welt');

  // Ein kaputter Kalender (kein ganzzahliger Tag) wird ebenso nur neu gesetzt.
  const odd = trio(start((cp) => { cp.records.calendar = { main: { day: 'eins' } }; }), { systems: [daySystem] });
  assert.deepEqual(odd.step().deltas[0].delta.records.map((r) => `${r.collection}/${r.id}`), ['clock/world', 'calendar/main']);
  assert.deepEqual(odd.state().records.calendar.main, { day: 1 });
  // Derselbe Tag: billig null, ohne Revision.
  assert.equal(daySystem.run({ state: { clock: { tick: at(4, 7) }, actors: {}, records: { calendar: { main: { day: 4 } } } } }), null);
  assert.equal(daySystem.run({ state: { clock: { tick: at(4, 7) }, actors: {}, records: { calendar: { main: { day: 9 } } } } }), null, 'nie zurück');
});

test('Folge über drei Tage mit setClock: Kalender, Ruhe, Energie, Gleichstand mit dem Gastgerät', async () => {
  const rules = {
    ...baseRules,
    'probe.work'(ctx, { actorId, payload }) {
      const rec = K.spend(ctx.state, actorId, payload.n);
      return rec ? { records: [rec] } : { reject: 'no_energy' };
    },
  };
  const t = trio(start(), { rules, systems: [daySystem] });
  const ids = { a: 1, b: 1 };
  const act = (who, kind, payload) => t.act(who, ids[who]++, kind, payload).result;
  const hashes = [];

  // Tag 1: beide arbeiten, schlafen um 21:00 und 21:30, der Tag endet mit der zweiten.
  assert.equal(calendarOf(timeOf(t.step().tick).day).season, 'spring');
  assert.equal(act('a', 'probe.work', { n: 30 }).accepted, true);
  assert.equal(act('b', 'probe.work', { n: 45 }).accepted, true);
  t.host.sim.setClock(at(1, 21));
  t.step();
  assert.equal(act('a', 'rest.start', { pos: BED_A }).accepted, true);
  t.host.sim.setClock(at(1, 21, 30));
  t.step();
  assert.equal(act('b', 'rest.start', { pos: BED_B }).accepted, true);
  assert.equal(t.state().clock.tick, at(2, 6));
  t.step();
  assert.deepEqual(t.state().records.calendar.main, { day: 2 });
  assert.deepEqual(t.state().records.energy, { a: { value: 100, max: 100 }, b: { value: 100, max: 100 } });
  hashes.push(await t.same('Tag 2'));

  // Tag 2: a steht wieder auf (rest.stop), legt sich um 23:00 erneut hin, b kommt erst um 00:15.
  t.host.sim.setClock(at(2, 23));
  t.step();
  act('a', 'rest.start', { pos: BED_A });
  act('a', 'rest.stop', {});
  t.host.sim.setClock(at(2, 23, 10));
  t.step();
  act('a', 'rest.start', { pos: BED_A });
  t.host.sim.setClock(at(2, 0, 15));
  t.step();
  act('b', 'rest.start', { pos: BED_B });
  t.step();
  assert.deepEqual(t.state().records.calendar.main, { day: 3 });
  assert.deepEqual(t.state().records.energy, { a: { value: 100, max: 100 }, b: { value: 90, max: 100 } });
  hashes.push(await t.same('Tag 3'));

  // Tag 3: niemand schläft, a ist am Abend leer; setClock über das Tagesende hinweg auf 08:00 von Tag 4.
  assert.equal(act('a', 'probe.work', { n: 100 }).accepted, true);
  assert.equal(act('a', 'probe.work', { n: 1 }).reason, 'no_energy');
  t.host.sim.setClock(at(4, 8));
  const out = t.step();
  assert.deepEqual(out.deltas.map((d) => d.delta.cause), ['sys.day']);
  assert.deepEqual(t.state().records.calendar.main, { day: 4 });
  assert.deepEqual(t.state().records.energy, { a: { value: 50, max: 100 }, b: { value: 60, max: 100 } });
  assert.deepEqual(calendarOf(4), { year: 1, season: 'spring', seasonIndex: 0, dayOfSeason: 4, dayOfYear: 4 });
  hashes.push(await t.same('Tag 4'));
  assert.equal(new Set(hashes).size, 3);
  assert.deepEqual(applyDeltas(start(), t.deltas), t.state(), 'applyDeltas in einem Zug');
  assert.deepEqual(t.state().records.inventory, start().records.inventory, 'Gegenstände gehen nie verloren');
  // Jede Systemrevision steht im Journal mit cause sys.day, je Tag genau eine.
  assert.deepEqual(t.deltas.filter((d) => d.cause === 'sys.day').map((d) => d.records.find((r) => r.collection === 'calendar').value.day), [2, 3, 4]);
});

test('Registrierung: Ruhe in baseRules, Gründe aus 11.2 in Vertragsreihenfolge angehängt, daySystem eingefroren', () => {
  assert.deepEqual(Object.keys(restRules), ['rest.start', 'rest.stop']);
  assert.ok(Object.isFrozen(restRules) && Object.isFrozen(baseRules));
  for (const kind of Object.keys(restRules)) assert.equal(baseRules[kind], restRules[kind], kind);
  assert.deepEqual(REASONS.slice(19), ['too_early', 'no_energy', 'no_tool', 'no_water', 'not_needed', 'not_ripe', 'wrong_season', 'not_ready',
    'no_room', 'no_station', 'unknown_recipe', 'no_coins', 'not_for_sale', 'full']);
  assert.equal(REASONS.length, 33);
  assert.equal(new Set(REASONS).size, REASONS.length);
  assert.ok(Object.isFrozen(REASONS));
  assert.equal(daySystem.id, 'day');
  assert.ok(Object.isFrozen(daySystem) && Object.isFrozen(MORNING));
  assert.deepEqual([K.ENERGY_MAX, K.BED_FROM, K.LATE_FROM, K.SEASON_DAYS, K.YEAR_DAYS], [100, 1080, 1440, 14, 56]);
});
