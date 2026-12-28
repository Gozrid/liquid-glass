// 1S · Zeit und Spielzustand — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/1s.test.mjs
// Uhr (technik.md 9.4), Leiste (9.7), Aussehen (9.5), Gesten (9.6), Bauvorschläge (9.8), Regeln und Gründe (9.1).
// Echte Module ohne Ersatz: content/blocks.js, world/chunks.js, world/collision.js, sim/*, state.js. Prüfwelt und Figuren
// aus place-edge-v1.json und actions-v2.json. Jede Folge läuft auf drei Wegen: Gastgeberin (submitAction, step, flush),
// Gastgerät (applyDelta der Simulation) und reines Nachspielen (applyDelta aus state.js). Alle drei müssen nach jeder
// Revision denselben Fingerabdruck haben.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';
import { actionsScript, checkpointFor, loadJson } from '../fixtures/index.mjs';

const A = await import(mod('glimmer/sim/actions.js'));
const B = await import(mod('glimmer/sim/building.js'));
const K = await import(mod('glimmer/sim/clock.js'));
const I = await import(mod('glimmer/sim/inventory.js'));
const { GESTURES, HUG_WINDOW, HUG_DISTANCE, gestureActive } = await import(mod('glimmer/content/gestures.js'));
const { validateLook, DEFAULT_LOOKS } = await import(mod('glimmer/content/looks.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY } = await import(mod('glimmer/world/collision.js'));
const { applyDelta, applyDeltas, hashState, assertCheckpoint } = await import(mod('glimmer/state.js'));
const { createSimulation, baseRules } = A;

const blocks = createBlocks();
const physics = { moveBody, BODY };
const wire = (v) => JSON.parse(JSON.stringify(v));
const P = 'block.plank', S = 'block.stone', L = 'block.lantern';
const bar = (...ids) => [...ids, ...Array(9 - ids.length).fill(null)];
const LOOK = { body: 'schmal', skin: 2, hair: 'zopf', hairColor: 4, eyes: 2, top: 'kleid', topColor: 5, bottomColor: 3 };
const v2 = () => loadJson('actions-v2.json');
const WEST = Math.PI / 2, EAST = -Math.PI / 2;          // yaw: Blick nach −X bzw. +X

/** Zwischenstand der Prüfwelt mit den Figuren und Inventaren aus actions-v2.json. */
function start(mutate) {
  const cp = checkpointFor(v2());
  mutate?.(cp);
  return cp;
}

/** Ein Gerät: eigene Welt aus dem Zwischenstand und eine Simulation darüber. */
function device(cp, rules = baseRules) {
  const state = wire(cp);
  const world = createWorld({ meta: { seed: state.seed, generator: state.generator, bounds: state.bounds }, places: state.places, blocks, edits: state.blockEdits });
  return { world, sim: createSimulation({ world, state, rules, config: { reach: 5 }, physics, blocks }) };
}

/** Gastgeberin, Gastgerät und reines Nachspielen über denselben Deltas. */
function trio(cp, rules = baseRules) {
  const host = device(cp, rules);
  const guest = device(cp);                              // das Gastgerät braucht keine Regeln, nur die Deltas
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
    /** Aktion auf der Gastgeberin, Delta an Gast und Nachspielen. → Ergebnis samt Delta */
    act(actorId, actionId, kind, payload) {
      const out = host.sim.submitAction(wire({ actorId, actionId, kind, payload }));
      t.take(out.delta, out.chunks);
      return out;
    },
    steps(n, inputs = {}) { let out; for (let i = 0; i < n; i++) out = host.sim.step(1 / 20, inputs); return out; },
    flush() { return t.take(host.sim.flush()); },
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
const reasonOf = (out) => out.result.reason;
const state = (t) => t.host.sim.readState();
const collections = (delta) => delta.records.map((r) => `${r.collection}/${r.id}`);

// ---------------------------------------------------------------------------
test('Uhr: Konstanten, timeOf an Tagesbeginn, Mitternacht, 01:59, 02:00 und Tageswechsel, tickAt als Umkehrung', () => {
  assert.deepEqual([K.TICKS_PER_MINUTE, K.DAY_START, K.DAY_MINUTES, K.DAY_TICKS], [14, 360, 1200, 16800]);
  assert.deepEqual(K.timeOf(0), { day: 1, minute: 360, hour: 6, min: 0, label: '06:00', phase: 0 });
  assert.equal(K.timeOf(13).label, '06:00', 'eine Spielminute hat 14 Schritte');
  assert.equal(K.timeOf(14).label, '06:01');
  const midnight = K.tickAt(1, 0);
  assert.equal(midnight, (1440 - 360) * 14);
  assert.deepEqual(K.timeOf(midnight), { day: 1, minute: 1440, hour: 0, min: 0, label: '00:00', phase: 0.9 });
  assert.deepEqual(K.timeOf(K.DAY_TICKS - 1), { day: 1, minute: 1559, hour: 1, min: 59, label: '01:59', phase: (K.DAY_TICKS - 1) / K.DAY_TICKS });
  assert.equal(K.tickAt(1, 2), K.DAY_TICKS, '02:00 beendet den Tag');
  assert.equal(K.tickAt(2, 6), K.DAY_TICKS, '… und ist derselbe Schritt wie 06:00 des nächsten Tags');
  assert.deepEqual(K.timeOf(K.DAY_TICKS), { day: 2, minute: 360, hour: 6, min: 0, label: '06:00', phase: 0 });
  assert.deepEqual(K.timeOf(K.tickAt(3, 13, 37)), { day: 3, minute: 13 * 60 + 37, hour: 13, min: 37, label: '13:37', phase: (13 * 60 + 37 - 360) / 1200 });
  for (let day = 1; day <= 3; day++) {
    for (let minute = 360; minute < 1560; minute += 7) {
      const tick = K.tickAt(day, Math.floor(minute / 60) % 24, minute % 60);
      for (const t of [tick, tick + 13]) {
        const at = K.timeOf(t);
        assert.deepEqual([at.day, at.minute], [day, minute], `Tag ${day}, Minute ${minute}`);
      }
    }
  }
  for (const bad of [[1, 3], [1, 2, 1], [1, 5, 59], [0, 6], [1, 24], [1, 6, 60], [1.5, 6], [1, 6.5], [1, -1], ['1', 6]]) {
    assert.throws(() => K.tickAt(...bad), RangeError, JSON.stringify(bad));
  }
  for (const bad of [-1, NaN, Infinity, '5']) assert.throws(() => K.timeOf(bad), RangeError, String(bad));
});

test('Pause: ohne step vergeht keine Zeit; setClock stellt nur vor, wirkt mit dem nächsten Schritt, flush bringt die Uhr aufs Gastgerät', async () => {
  const t = trio(start());
  const sim = t.host.sim;
  const wave = t.act('a', 1, 'gesture.show', { kind: 'wave' });
  assert.equal(wave.result.accepted, true);
  // Pause: Aktionen, flush und Lesen bewegen die Uhr nicht, eine Geste altert nicht.
  for (let i = 2; i < 6; i++) t.act('a', i, 'look.set', { look: LOOK });
  assert.equal(sim.flush(), null, 'ohne Schritt ist nichts offen');
  assert.equal(state(t).clock.tick, 0);
  const rec = state(t).records.gesture.a;
  assert.equal(gestureActive(rec, state(t).clock.tick, state(t).actors.a.pos), true);
  // Die Zeit läuft nur in step.
  assert.equal(t.steps(49).tick, 49);
  assert.equal(gestureActive(rec, 49, rec.pos), true);
  assert.equal(t.steps(1).tick, 50);
  assert.equal(gestureActive(rec, 50, rec.pos), false, 'Winken dauert 50 Schritte');

  // setClock: nie zurück, keine Bruchteile, gleich ist erlaubt
  for (const bad of [49, 1.5, '60', NaN, null]) assert.throws(() => sim.setClock(bad), RangeError, String(bad));
  sim.setClock(50);
  const noon = K.tickAt(1, 12);
  sim.setClock(noon - 10);
  sim.setClock(noon);
  assert.throws(() => sim.setClock(noon - 1), RangeError, 'auch nicht hinter eine schon gestellte Uhr');
  // Wirkt mit dem nächsten Schritt: flush davor überführt nur den laufenden Stand.
  const before = t.flush();
  assert.deepEqual(before.records, [{ collection: 'clock', id: 'world', value: { tick: 50 } }]);
  assert.equal(t.steps(1).tick, noon);
  assert.equal(t.steps(1).tick, noon + 1, 'danach läuft sie normal weiter');
  assert.equal(state(t).clock.tick, 50, 'bestätigt erst mit flush');
  const d = t.flush();
  assert.equal(d.cause, 'sim.flush');
  assert.deepEqual(t.guest.sim.readState().clock, { tick: noon + 1 });
  assert.equal(K.timeOf(t.guest.sim.readState().clock.tick).label, '12:00');
  // Ein Gastgerät, das selbst Schritte rechnet, hätte keinen Einfluss auf den Stand: Gast-Uhr nur aus Revisionen.
  t.guest.sim.step(1 / 20, {});
  assert.equal(t.guest.sim.readState().clock.tick, noon + 1);
  await t.same('nach setClock und flush');
});

test('Inventar: normalize behält nur eine gültige Leiste, barOf liefert neun Plätze, ohne Leiste bleibt alles wie in Phase 0', async () => {
  const good = bar(P, null, S);
  const inv = { items: { [S]: 2, [P]: 1 }, bar: good };
  const n = I.normalize(inv);
  assert.deepEqual(n, { items: { [P]: 1, [S]: 2 }, bar: good });
  assert.notEqual(n.bar, good, 'Kopie');
  for (const bad of [bar(P).slice(0, 8), [...bar(P), null], bar(P, P), bar(''), bar(3), [P, , null, null, null, null, null, null, null], 'x', { 0: P }, null]) {
    assert.equal(I.isBar(bad), false, JSON.stringify(bad));
    assert.deepEqual(Object.keys(I.normalize({ items: { [P]: 1 }, bar: bad })), ['items'], 'ungültige Leiste fällt weg');
  }
  assert.equal(JSON.stringify(I.normalize({ items: { [S]: 2, [P]: 1, x: 0 } })), '{"items":{"block.plank":1,"block.stone":2}}', 'ohne Leiste Byte für Byte wie bisher');
  assert.equal(JSON.stringify(I.give({ items: { [S]: 1 } }, P)), '{"items":{"block.plank":1,"block.stone":1}}');
  assert.equal(JSON.stringify(I.take({ items: { [S]: 1 } }, S)), '{"items":{}}');
  // Entnehmen und Gutschreiben behalten die Leiste, ein leerer Posten bleibt auf seinem Platz.
  assert.deepEqual(I.take(inv, P), { items: { [S]: 2 }, bar: good });
  assert.deepEqual(I.give(inv, L, 2), { items: { [L]: 2, [P]: 1, [S]: 2 }, bar: good });
  assert.deepEqual(I.transfer(inv, { items: {} }, S), { from: { items: { [P]: 1, [S]: 1 }, bar: good }, to: { items: { [S]: 1 } } });
  // barOf
  assert.deepEqual(I.barOf(inv, [L]), good);
  assert.deepEqual(I.barOf({ items: { [P]: 1 } }, [P, S]), bar(P, S));
  assert.deepEqual(I.barOf({ items: {} }, [P, P, 7, '', S, null, L, 'a', 'b', 'c', 'd']), [P, null, null, null, S, null, L, 'a', 'b']);
  assert.deepEqual(I.barOf(null), bar());
  assert.deepEqual(I.barOf({ bar: bar(P, P) }, 'kein Feld'), bar(), 'ungültige Leiste und ungültiger Ersatz');
  // toBar: erster freier Platz, sonst unverändert
  assert.deepEqual(I.toBar(inv, L).bar, bar(P, L, S));
  assert.deepEqual(I.toBar(inv, S).bar, good, 'liegt schon auf einem Platz');
  assert.equal(JSON.stringify(I.toBar({ items: { [P]: 1 } }, P)), '{"items":{"block.plank":1}}', 'ohne Leiste keine');
  const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  const full = { items: Object.fromEntries(names.map((id) => [id, 1])), bar: names };
  assert.deepEqual(I.toBar(full, P), full, 'volle Leiste bleibt');

  // Fingerabdrücke von actions-v1 am Basisstand 632239e (Endstand der sieben Schritte, dann drei Schritte und flush)
  const script = actionsScript();
  const { sim } = device(checkpointFor(script));
  for (const s of script.steps) sim.submitAction(s.action);
  assert.equal(await hashState(sim.readState()), '18f5bcbd1d20f0105f563c872394768fdfc4706043c37d386a1ed89bc4bb5f05');
  for (let i = 0; i < 3; i++) sim.step(0.05, {});
  sim.flush();
  assert.equal(await hashState(sim.readState()), 'c47758bdb183de184c9002718bd50ec45d2f68133c296da5103d55b52d330d51');
});

test('Inventar: inventory.bar ordnet die Leiste, ungültige Leisten ergeben invalid, Gutschrift auf den ersten freien Platz', async () => {
  const t = trio(start());
  const ok = t.act('a', 1, 'inventory.bar', { bar: bar(null, P, null, null, null, null, null, null, L) });
  assert.equal(ok.result.accepted, true);
  assert.deepEqual(collections(ok.delta), ['inventory/a', 'lastActions/a']);
  assert.deepEqual(state(t).records.inventory.a, { items: { [P]: 4, [S]: 1 }, bar: bar(null, P, null, null, null, null, null, null, L) }, 'Mengen bleiben, Laterne mit 0');
  let id = 2;
  for (const payload of [{ bar: bar(P).slice(0, 8) }, { bar: [...bar(P), null] }, { bar: bar(P, P) }, { bar: bar('block.gold') },
    { bar: bar('block.air') }, { bar: bar(P), extra: 1 }, {}, { bar: 'x' }, { bar: bar(1) }, [bar(P)]]) {
    assert.equal(reasonOf(t.act('a', id++, 'inventory.bar', payload)), 'invalid', JSON.stringify(payload));
  }
  assert.deepEqual(state(t).records.inventory.a.bar, bar(null, P, null, null, null, null, null, null, L), 'Ablehnungen ändern nichts');

  // a setzt Stein und baut ihn wieder ab: Stein lag auf keinem Platz und kommt auf den ersten freien (Platz 0).
  assert.equal(t.act('a', id++, 'block.set', { pos: [16, 1, 0], blockId: S }).result.accepted, true);
  assert.deepEqual(state(t).records.inventory.a, { items: { [P]: 4 }, bar: bar(null, P, null, null, null, null, null, null, L) });
  assert.equal(t.act('a', id++, 'block.remove', { pos: [16, 1, 0] }).result.accepted, true);
  assert.deepEqual(state(t).records.inventory.a, { items: { [P]: 4, [S]: 1 }, bar: bar(S, P, null, null, null, null, null, null, L) });
  // Planke liegt schon auf Platz 1: die Leiste bleibt.
  assert.equal(t.act('a', id++, 'block.remove', { pos: [16, 0, 0] }).result.accepted, true);
  assert.deepEqual(state(t).records.inventory.a.bar, bar(S, P, null, null, null, null, null, null, L));
  // b hat keine Leiste: Gutschrift wie in Phase 0, der Datensatz bleibt { items }.
  assert.equal(t.act('b', 1, 'block.remove', { pos: [17, 0, 0] }).result.accepted, true);
  assert.equal(JSON.stringify(state(t).records.inventory.b), '{"items":{"block.plank":5,"block.stone":2}}');
  await t.same('Leiste');
});

test('Aussehen: look.set schreibt die geprüfte Kopie in look[actorId], ungültiges Aussehen ergibt invalid', async () => {
  const t = trio(start());
  const r = t.act('a', 1, 'look.set', { look: { ...LOOK } });
  assert.equal(r.result.accepted, true);
  assert.deepEqual(collections(r.delta), ['look/a', 'lastActions/a']);
  assert.deepEqual(state(t).records.look, { a: validateLook(LOOK) });
  const missing = { ...LOOK };
  delete missing.topColor;
  let id = 1;
  for (const payload of [{ look: { ...LOOK, skin: 99 } }, { look: { ...LOOK, hair: 'irokese' } }, { look: { ...LOOK, hut: 1 } }, { look: missing },
    { look: { ...LOOK, eyes: 1.5 } }, { look: null }, { look: [] }, {}, { look: LOOK, more: 1 }, 'schick']) {
    assert.equal(reasonOf(t.act('b', id++, 'look.set', payload)), 'invalid', JSON.stringify(payload));
  }
  assert.equal(state(t).records.look.b, undefined);
  assert.equal(t.act('b', id++, 'look.set', { look: DEFAULT_LOOKS[1] }).result.accepted, true);
  assert.equal(t.act('a', 2, 'look.set', { look: DEFAULT_LOOKS[2] }).result.accepted, true, 'erneut wählen ersetzt');
  assert.deepEqual(state(t).records.look, { a: { ...DEFAULT_LOOKS[2] }, b: { ...DEFAULT_LOOKS[1] } });
  await t.same('Aussehen');
});

test('Gesten: jede Geste, Zielpunkt nur wo erlaubt und in Reichweite, stop; Uhr und Fußpunkt stehen in derselben Revision', async () => {
  const t = trio(start());
  let id = 1;
  for (const g of GESTURES) {
    t.steps(1, { a: { forward: 1, yaw: WEST } });              // a geht: Uhr und Figur weichen vom bestätigten Stand ab
    const live = t.host.sim.step(0, {});                       // ein weiterer Schritt; liefert den laufenden Stand
    const payload = g.target ? { kind: g.id, target: [15.5, 1.5, 0.5] } : { kind: g.id };
    const r = t.act('a', id++, 'gesture.show', payload);
    assert.equal(r.result.accepted, true, g.id);
    assert.deepEqual(collections(r.delta), ['clock/world', 'actors/a', 'gesture/a', 'lastActions/a'], `${g.id}: eine Revision`);
    const rec = state(t).records.gesture.a;
    assert.deepEqual(rec, { kind: g.id, tick: live.tick, pos: live.actors.a.pos, ...(g.target ? { target: [15.5, 1.5, 0.5] } : {}) }, g.id);
    for (const dev of [t.host, t.guest]) {
      const s = dev.sim.readState();
      assert.equal(s.clock.tick, rec.tick, `${g.id}: bestätigte Uhr = tick des Datensatzes`);
      assert.deepEqual(s.actors.a.pos, rec.pos, `${g.id}: bestätigter Fußpunkt = pos des Datensatzes`);
      assert.equal(gestureActive(s.records.gesture.a, s.clock.tick, s.actors.a.pos), true, `${g.id} ist im bestätigten Stand aktiv`);
    }
  }
  // Ohne Bewegung seit der letzten Revision trägt die Geste keine weiteren Datensätze.
  assert.deepEqual(collections(t.act('a', id++, 'gesture.show', { kind: 'heart' }).delta), ['gesture/a', 'lastActions/a']);

  // Zielpunkt: nur bei look, höchstens 64 vom Auge, endliche Zahlen
  const eye = [state(t).actors.a.pos[0], state(t).actors.a.pos[1] + BODY.eye, state(t).actors.a.pos[2]];
  assert.equal(t.act('a', id++, 'gesture.show', { kind: 'look', target: [eye[0], eye[1], eye[2] + 64] }).result.accepted, true, 'genau 64');
  assert.equal(reasonOf(t.act('a', id++, 'gesture.show', { kind: 'look', target: [eye[0], eye[1], eye[2] + 64.01] })), 'out_of_reach');
  assert.equal(t.act('a', id++, 'gesture.show', { kind: 'look' }).result.accepted, true, 'look ohne Zielpunkt');
  assert.equal(state(t).records.gesture.a.target, undefined);
  for (const payload of [{ kind: 'wave', target: [16, 1, 0] }, { kind: 'sit', target: [16, 1, 0] }, { kind: 'hug', target: [16, 1, 0] },
    { kind: 'look', target: [16, 1] }, { kind: 'look', target: [16, 1, NaN] }, { kind: 'look', target: [16, 1, Infinity] },
    { kind: 'look', target: ['16', 1, 0] }, { kind: 'look', target: null }, { kind: 'fly' }, { kind: 3 }, { kind: 'toString' }, {},
    { kind: 'wave', extra: true }, ['wave']]) {
    assert.equal(reasonOf(t.act('b', id++, 'gesture.show', payload)), 'invalid', JSON.stringify(payload));
  }
  // stop entfernt den Datensatz, ohne Geste bleibt alles, wie es ist
  const stop = t.act('a', id++, 'gesture.stop', {});
  assert.deepEqual(collections(stop.delta), ['gesture/a', 'lastActions/a']);
  assert.equal(state(t).records.gesture, undefined, 'leere Sammlung entfällt');
  const again = t.act('a', id++, 'gesture.stop', {});
  assert.equal(again.result.accepted, true);
  assert.deepEqual(collections(again.delta), ['lastActions/a']);
  assert.equal(reasonOf(t.act('a', id++, 'gesture.stop', { kind: 'wave' })), 'invalid');

  // gehaltene Geste: endet, sobald sich die Figur weiter als HOLD_RADIUS bewegt
  t.act('b', id++, 'gesture.show', { kind: 'sit' });
  const sit = state(t).records.gesture.b;
  let live = t.steps(1, { b: { forward: 1, yaw: EAST } });
  assert.equal(gestureActive(sit, live.tick, live.actors.b.pos), true, '0,215 Blöcke');
  live = t.steps(1, { b: { forward: 1, yaw: EAST } });
  assert.equal(gestureActive(sit, live.tick, live.actors.b.pos), false, '0,43 Blöcke');
  t.flush();
  await t.same('Gesten');
});

test('Umarmen: Angebot und gemeinsame Geste in beiden Reihenfolgen, außerhalb von Frist oder Abstand bleibt es ein Angebot', async () => {
  // a bietet an, b antwortet nach 5 Schritten: beide Datensätze mit with und demselben tick
  let t = trio(start());
  const offer = t.act('a', 1, 'gesture.show', { kind: 'hug' });
  assert.deepEqual(state(t).records.gesture.a, { kind: 'hug', tick: 0, pos: [15.5, 1, 0.5] });
  assert.deepEqual(collections(offer.delta), ['gesture/a', 'lastActions/a']);
  t.steps(5);
  const pair = t.act('b', 1, 'gesture.show', { kind: 'hug' });
  assert.deepEqual(collections(pair.delta), ['clock/world', 'gesture/a', 'gesture/b', 'lastActions/b']);
  assert.deepEqual(state(t).records.gesture, {
    a: { kind: 'hug', tick: 5, pos: [15.5, 1, 0.5], with: 'b' },
    b: { kind: 'hug', tick: 5, pos: [17.5, 1, 0.5], with: 'a' },
  });
  assert.equal(state(t).clock.tick, 5);
  await t.same('a dann b');

  // umgekehrt: b bietet an, a antwortet genau am Ende der Frist
  t = trio(start());
  t.act('b', 1, 'gesture.show', { kind: 'hug' });
  t.steps(HUG_WINDOW);
  t.act('a', 1, 'gesture.show', { kind: 'hug' });
  assert.deepEqual(state(t).records.gesture, {
    a: { kind: 'hug', tick: HUG_WINDOW, pos: [15.5, 1, 0.5], with: 'b' },
    b: { kind: 'hug', tick: HUG_WINDOW, pos: [17.5, 1, 0.5], with: 'a' },
  });
  await t.same('b dann a');

  // Frist überschritten: a bleibt beim Angebot, b behält ihren alten Datensatz
  t = trio(start());
  t.act('b', 1, 'gesture.show', { kind: 'hug' });
  t.steps(HUG_WINDOW + 1);
  t.act('a', 1, 'gesture.show', { kind: 'hug' });
  assert.deepEqual(state(t).records.gesture, {
    a: { kind: 'hug', tick: HUG_WINDOW + 1, pos: [15.5, 1, 0.5] },
    b: { kind: 'hug', tick: 0, pos: [17.5, 1, 0.5] },
  });
  // eine andere Geste der Partnerin zählt nicht
  t.act('b', 2, 'gesture.show', { kind: 'wave' });
  t.act('a', 2, 'gesture.show', { kind: 'hug' });
  assert.equal(state(t).records.gesture.a.with, undefined);
  await t.same('Frist');

  // Abstand: b geht 3 Schritte nach +X (2,645 > HUG_DISTANCE), dann zeigen beide hug
  t = trio(start());
  const live = t.steps(3, { b: { forward: 1, yaw: EAST } });
  assert.ok(live.actors.b.pos[0] - 15.5 > HUG_DISTANCE);
  t.act('b', 1, 'gesture.show', { kind: 'hug' });
  t.act('a', 1, 'gesture.show', { kind: 'hug' });
  assert.equal(state(t).records.gesture.a.with, undefined);
  assert.equal(state(t).records.gesture.b.with, undefined);
  // zurück in die Nähe: jetzt finden sie zusammen
  t.steps(3, { b: { forward: 1, yaw: WEST } });
  t.act('b', 2, 'gesture.show', { kind: 'hug' });
  assert.equal(state(t).records.gesture.b.with, 'a');
  assert.deepEqual(state(t).actors.b.pos, state(t).records.gesture.b.pos, 'Fußpunkt der zurückgekehrten Figur im bestätigten Stand');
  await t.same('Abstand');
});

test('Bauvorschläge: Material genau einmal, einzeln und für alle, belegte Zelle, Figur in der Zelle, Grenze 64, fremder Vorschlag, clear, block.set', async () => {
  const rules = {
    ...baseRules,
    // Probe: legt einen Block ohne Rücksicht auf Vorschläge (wie eine spätere Regel, etwa Wasser oder Ernte).
    'probe.fill'(ctx, { payload }) { return { blocks: [{ pos: payload.pos, blockId: S }] }; },
  };
  const t = trio(start((cp) => { cp.records.inventory.b = { items: { [P]: 4 } }; }), rules);
  const ids = { a: 0, b: 0 };
  const act = (who, kind, payload) => t.act(who, ++ids[who], kind, payload);
  const inv = (who) => state(t).records.inventory[who];
  const ghosts = () => state(t).records.ghost ?? {};

  // setzen, eigenen ersetzen, fremder an derselben Stelle
  assert.equal(act('a', 'ghost.set', { pos: [16, 1, 0], blockId: P }).result.accepted, true);
  assert.deepEqual(ghosts(), { '16,1,0': { pos: [16, 1, 0], blockId: P, by: 'a' } });
  assert.deepEqual(inv('a'), start().records.inventory.a, 'kein Material nötig');
  assert.equal(act('a', 'ghost.set', { pos: [16, 1, 0], blockId: S }).result.accepted, true);
  assert.equal(ghosts()['16,1,0'].blockId, S, 'eigener Vorschlag ersetzt');
  assert.equal(reasonOf(act('b', 'ghost.set', { pos: [16, 1, 0], blockId: P })), 'occupied', 'fremder Vorschlag');
  for (const [payload, why] of [[{ pos: [16, -1, 0], blockId: P }, 'out_of_bounds'], [{ pos: [30, 1, 0], blockId: P }, 'out_of_reach'],
    [{ pos: [16, 0, 0], blockId: P }, 'occupied'], [{ pos: [16.5, 1, 0], blockId: P }, 'invalid'], [{ pos: [16, 2, 0], blockId: 'block.air' }, 'invalid'],
    [{ pos: [16, 2, 0], blockId: 'block.gold' }, 'invalid'], [{ pos: [16, 2, 0] }, 'invalid'], [{ pos: [16, 2, 0], blockId: P, by: 'b' }, 'invalid'], ['x', 'invalid']]) {
    assert.equal(reasonOf(act('a', 'ghost.set', payload)), why, JSON.stringify(payload));
  }

  // annehmen: Stein fehlt b, dann Planke einmal, auch bei wiederholter ID
  const poor = act('b', 'ghost.accept', { pos: [16, 1, 0] });
  assert.equal(reasonOf(poor), 'no_material');
  assert.deepEqual(t.host.sim.submitAction({ actorId: 'b', actionId: ids.b, kind: 'ghost.accept', payload: { pos: [16, 1, 0] } }).result, poor.result);
  assert.ok(ghosts()['16,1,0'], 'abgelehnt: der Vorschlag bleibt');
  act('a', 'ghost.set', { pos: [16, 1, 0], blockId: P });
  const take = act('b', 'ghost.accept', { pos: [16, 1, 0] });
  assert.equal(take.result.accepted, true);
  assert.deepEqual(take.delta.blocks, [{ pos: [16, 1, 0], blockId: P }]);
  assert.deepEqual(collections(take.delta), ['inventory/b', 'ghost/16,1,0', 'lastActions/b'], 'Block, Material und Vorschlag in einer Revision');
  const repeat = t.host.sim.submitAction({ actorId: 'b', actionId: ids.b, kind: 'ghost.accept', payload: { pos: [16, 1, 0] } });
  assert.deepEqual([repeat.result, repeat.delta], [take.result, null], 'Wiederholung: gespeichertes Ergebnis, kein Delta');
  assert.deepEqual(inv('b'), { items: { [P]: 3 } }, 'genau ein Stück verbraucht');
  assert.deepEqual(inv('a'), start().records.inventory.a, 'die Vorschlagende zahlt nichts');
  assert.equal(ghosts()['16,1,0'], undefined);
  assert.equal(reasonOf(act('b', 'ghost.accept', { pos: [16, 1, 0] })), 'no_ghost');
  assert.equal(reasonOf(act('b', 'ghost.remove', { pos: [16, 1, 0] })), 'no_ghost');
  for (const payload of [{}, { pos: [16, 1, 0], all: true }, { all: false }, { all: 'ja' }, { pos: [16, 1] }, null]) {
    assert.equal(reasonOf(act('b', 'ghost.accept', payload)), 'invalid', JSON.stringify(payload));
  }
  assert.equal(reasonOf(act('b', 'ghost.accept', { pos: [16, -1, 0] })), 'out_of_bounds');

  // Figur in der Zelle und inzwischen belegte Zelle
  assert.equal(act('a', 'ghost.set', { pos: [17, 1, 0], blockId: P }).result.accepted, true, 'Vorschlag in b’s Zelle ist erlaubt');
  assert.equal(reasonOf(act('b', 'ghost.accept', { pos: [17, 1, 0] })), 'blocked_by_actor');
  act('a', 'ghost.set', { pos: [16, 2, 0], blockId: P });
  act('a', 'probe.fill', { pos: [16, 2, 0] });
  assert.equal(reasonOf(act('b', 'ghost.accept', { pos: [16, 2, 0] })), 'occupied');
  assert.equal(reasonOf(act('b', 'ghost.accept', { all: true })), 'blocked_by_actor', 'eine Figur in einer der Zellen');
  assert.equal(act('b', 'ghost.remove', { pos: [17, 1, 0] }).result.accepted, true, 'jede darf jeden Vorschlag entfernen');
  const vanish = act('b', 'ghost.accept', { all: true });
  assert.equal(vanish.result.accepted, true);
  assert.deepEqual(vanish.delta.blocks, [], 'belegte Zelle: nur der Vorschlag verschwindet');
  assert.deepEqual(collections(vanish.delta), ['ghost/16,2,0', 'lastActions/b']);
  assert.deepEqual(inv('b'), { items: { [P]: 3 } });

  // alle annehmen: Material muss für alle reichen, dann alles in einer Revision in Zellreihenfolge
  for (const pos of [[16, 3, 0], [14, 2, 0], [15, 3, 1], [14, 1, 0]]) act('a', 'ghost.set', { pos, blockId: P });
  assert.equal(reasonOf(act('b', 'ghost.accept', { all: true })), 'no_material', 'vier Planken, b hat drei');
  assert.equal(Object.keys(ghosts()).length, 4, 'nichts angenommen');
  act('b', 'ghost.remove', { pos: [15, 3, 1] });
  const all = act('b', 'ghost.accept', { all: true });
  assert.equal(all.result.accepted, true);
  assert.deepEqual(all.delta.blocks.map((e) => e.pos), [[14, 1, 0], [14, 2, 0], [16, 3, 0]], 'nach y, z, x');
  assert.deepEqual(collections(all.delta), ['inventory/b', 'ghost/14,1,0', 'ghost/14,2,0', 'ghost/16,3,0', 'lastActions/b']);
  assert.deepEqual(inv('b'), { items: {} });
  assert.deepEqual(ghosts(), {});
  assert.equal(reasonOf(act('b', 'ghost.accept', { all: true })), 'no_ghost');

  // Grenze: 64 je Figur; ersetzen zählt nicht, die andere Figur hat ihr eigenes Kontingent
  const eye = [15.5, 1 + BODY.eye, 0.5];
  const free = [];
  for (let y = 1; y < 8; y++) for (let z = -4; z < 6; z++) for (let x = 10; x < 21; x++) {
    const near = Math.hypot(x + 0.5 - eye[0], y + 0.5 - eye[1], z + 0.5 - eye[2]) <= 5;
    if (near && t.host.world.getBlock(x, y, z) === 'block.air' && !(y < 3 && z === 0 && x >= 15 && x <= 17)) free.push([x, y, z]);
  }
  assert.ok(free.length > 66, `freie Zellen: ${free.length}`);
  for (let i = 0; i < B.GHOST_LIMIT; i++) assert.equal(act('a', 'ghost.set', { pos: free[i], blockId: P }).result.accepted, true, `Vorschlag ${i + 1}`);
  assert.equal(reasonOf(act('a', 'ghost.set', { pos: free[64], blockId: P })), 'too_many');
  assert.equal(act('a', 'ghost.set', { pos: free[0], blockId: S }).result.accepted, true, 'ersetzen geht auch an der Grenze');
  const eyeB = [17.5, 1 + BODY.eye, 0.5];
  const forB = free.slice(65).find(([x, y, z]) => Math.hypot(x + 0.5 - eyeB[0], y + 0.5 - eyeB[1], z + 0.5 - eyeB[2]) <= 5);
  assert.equal(act('b', 'ghost.set', { pos: forB, blockId: S }).result.accepted, true, 'b hat eigene 64');
  assert.equal(Object.keys(ghosts()).length, 65);

  // clear entfernt nur die eigenen, in einer Revision
  const clear = act('a', 'ghost.clear', {});
  assert.equal(clear.delta.records.length, 65, '64 Vorschläge und lastActions');
  assert.deepEqual(ghosts(), { [forB.join(',')]: { pos: forB, blockId: S, by: 'b' } });
  assert.equal(reasonOf(act('a', 'ghost.clear', {})), 'no_ghost');
  assert.equal(reasonOf(act('a', 'ghost.clear', { all: true })), 'invalid');

  // block.set auf einen Vorschlag: der Vorschlag verschwindet in derselben Revision, auch ein fremder
  const set = act('a', 'block.set', { pos: forB, blockId: S });
  assert.equal(set.result.accepted, true);
  assert.deepEqual(collections(set.delta), ['inventory/a', `ghost/${forB.join(',')}`, 'lastActions/a']);
  assert.deepEqual(ghosts(), {});
  // den eigenen Vorschlag einzeln annehmen ist erlaubt
  act('a', 'ghost.set', { pos: free[0], blockId: P });
  assert.equal(act('a', 'ghost.accept', { pos: free[0] }).result.accepted, true);
  assert.equal(state(t).records.inventory.a.items[P], 3);
  for (const d of t.deltas) assert.ok(d.records.every((r) => r.collection !== 'actors'), 'Regeln schreiben nie in actors');
  await t.same('Bauvorschläge');
});

test('Rollenwechsel: zwei Inventare mit Leiste, Aussehen, Gesten und Vorschläge überstehen den Tausch, die nächste Aktion jeder Figur gilt', async () => {
  const t = trio(start());
  const ids = { a: 0, b: 0 };
  const act = (who, kind, payload) => t.act(who, ++ids[who], kind, payload);
  act('a', 'inventory.bar', { bar: bar(S, P) });
  act('b', 'inventory.bar', { bar: bar(P, null, S) });
  act('a', 'look.set', { look: LOOK });
  act('b', 'look.set', { look: DEFAULT_LOOKS[1] });
  act('a', 'gesture.show', { kind: 'hug' });
  t.steps(3);
  act('b', 'gesture.show', { kind: 'hug' });
  t.steps(2, { a: { forward: 1, yaw: WEST } });
  act('a', 'gesture.show', { kind: 'look', target: [17.5, 2, 0.5] });
  act('a', 'ghost.set', { pos: [16, 1, 0], blockId: P });
  act('b', 'ghost.set', { pos: [16, 2, 0], blockId: S });
  t.steps(4);
  t.flush();
  const hash = await t.same('vor dem Tausch');
  const fromGuest = t.guest.sim.readState();
  const fromHost = t.host.sim.readState();
  assertCheckpoint(fromGuest);
  for (const kind of ['inventory', 'look', 'gesture', 'ghost']) assert.ok(fromGuest.records[kind], kind);
  assert.ok(Object.values(fromGuest.records.inventory).every((inv) => I.isBar(inv.bar)), 'beide Inventare mit Leiste');

  // Das bisherige Gastgerät wird Gastgeberin, die bisherige Gastgeberin spielt ein.
  const next = trio(fromGuest);
  const other = device(fromHost);
  assert.equal(await hashState(next.host.sim.readState()), hash, 'Fingerabdruck erhalten');
  assert.equal(await hashState(other.sim.readState()), hash);
  assert.deepEqual(next.host.sim.readState(), fromHost, 'alle Datensätze erhalten');
  const ra = next.act('a', ids.a + 1, 'ghost.accept', { pos: [16, 2, 0] });
  const rb = next.act('b', ids.b + 1, 'ghost.accept', { all: true });
  assert.equal(ra.result.accepted, true, ra.result.reason);
  assert.equal(rb.result.accepted, true, rb.result.reason);
  assert.deepEqual(next.host.sim.submitAction({ actorId: 'a', actionId: ids.a + 1, kind: 'look.set', payload: { look: LOOK } }).result, ra.result, 'Wiederholung nach dem Tausch: gespeichertes Ergebnis');
  assert.equal(reasonOf(next.act('a', ids.a, 'look.set', { look: LOOK })), 'stale_action', 'überholte ID ohne Delta');
  for (const d of next.deltas) assert.equal(other.sim.applyDelta(wire(d)).applied, true);
  await next.same('nach dem Tausch');
  assert.equal(await hashState(other.sim.readState()), await hashState(next.host.sim.readState()));
  assert.deepEqual(next.host.sim.readState().records.inventory, {
    a: { items: { [P]: 4 }, bar: bar(S, P) },
    b: { items: { [P]: 3, [S]: 2 }, bar: bar(P, null, S) },
  });
});

test('Gleichstand: actions-v2 läuft auf Gastgeberin, Gastgerät und applyDeltas; nach jedem Schritt derselbe Fingerabdruck', async () => {
  const script = v2();
  const cp = checkpointFor(script);
  const t = trio(cp);
  const kinds = new Set();
  const reasons = new Set();
  let repeats = 0;
  for (const s of script.steps) {
    if (s.action) {
      const out = t.host.sim.submitAction(wire(s.action));
      const e = s.expect;
      assert.deepEqual([out.result.accepted, out.result.reason, out.result.rev, !!out.delta], [e.accepted, e.reason, e.rev, e.delta], s.name);
      assert.equal(t.host.sim.readState().rev, e.worldRev, s.name);
      kinds.add(s.action.kind);
      if (e.reason) reasons.add(e.reason);
      if (!e.delta && e.accepted) repeats += 1;
      t.take(out.delta, out.chunks);
      // Gesten tragen Uhr und Fußpunkt im bestätigten Stand derselben Revision.
      for (const r of out.delta?.records ?? []) {
        if (r.collection !== 'gesture' || !r.value) continue;
        assert.equal(t.folded.clock.tick, r.value.tick, `${s.name}: tick`);
        assert.deepEqual(t.folded.actors[r.id].pos, r.value.pos, `${s.name}: pos`);
      }
    } else if (s.move) {
      t.steps(s.move.n, s.move.inputs);
    } else if (s.setClock !== undefined) {
      t.host.sim.setClock(s.setClock);
    } else if (s.flush) {
      assert.ok(t.flush(), s.name);
    }
    await t.same(s.name);
  }
  // Die Arten der Hofprobe (thread.*, seit 1K in baseRules) prüft unit/1k-s.test.mjs mit eigener Folge,
  // die Ruhe (rest.*, seit Phase 2) unit/2s.test.mjs.
  const phase1 = Object.keys(baseRules).filter((k) => !k.startsWith('thread.') && !k.startsWith('rest.')).sort();
  assert.deepEqual([...kinds].filter((k) => k !== 'ghost.paint').sort(), phase1, 'jede Art der Phase 1 aus baseRules kommt vor');
  for (const why of ['invalid', 'no_ghost', 'occupied', 'out_of_reach', 'unknown_kind', 'stale_action']) assert.ok(reasons.has(why), why);
  assert.equal(repeats, 2, 'zwei Wiederholungen');
  const end = t.host.sim.readState();
  assert.equal(end.rev, script.final.rev);
  assert.deepEqual(end.clock, script.final.clock);
  assert.deepEqual(end.records, script.final.records);
  assert.deepEqual(end.blockEdits, script.final.blocks);
  assert.deepEqual(applyDeltas(cp, t.deltas), end, 'applyDeltas in einem Zug');
  assert.equal(gestureActive(end.records.gesture.a, end.clock.tick, end.actors.a.pos), false, 'a ist nach dem Sitzen gegangen');
  assert.equal(gestureActive(end.records.gesture.b, end.clock.tick, end.actors.b.pos), true);
});

test('Regeln und Gründe: neue Arten in baseRules, Gründe angehängt, nie actors oder clock, Reinheit von clock.js und building.js', () => {
  // Phase 1, die seit 1K angehängten Arten des Fadens (technik.md 10.3, geprüft in unit/1k-s.test.mjs) und die Ruhe aus
  // Phase 2 (technik.md 11.2, geprüft in unit/2s.test.mjs)
  assert.deepEqual(Object.keys(baseRules).sort(), ['block.remove', 'block.set', 'gesture.show', 'gesture.stop', 'ghost.accept', 'ghost.clear',
    'ghost.remove', 'ghost.set', 'inventory.bar', 'look.set', 'rest.start', 'rest.stop', 'thread.hold', 'thread.release']);
  assert.ok(Object.isFrozen(baseRules));
  // Die Gründe der Phase 1 stehen unverändert vorn, 1K hängt an (technik.md 10.3, geprüft in unit/1k-s.test.mjs).
  assert.deepEqual(A.REASONS.slice(0, 13), ['unknown_actor', 'unknown_kind', 'stale_action', 'out_of_bounds', 'out_of_reach', 'occupied', 'blocked_by_actor',
    'no_material', 'nothing_there', 'not_breakable', 'invalid', 'too_many', 'no_ghost']);
  for (const name of ['AIR', 'isCell', 'inReach', 'actorInCell', 'checkTarget', 'blockDef', 'hasFields']) assert.equal(A[name], B[name], name);
  assert.equal(B.GHOST_LIMIT, 64);
  assert.equal(K.TARGET_RANGE, 64);
  assert.equal(B.hasFields({ a: 1 }, ['a']), true);
  assert.equal(B.hasFields({ a: 1, b: 2 }, ['a'], ['b']), true);
  assert.equal(B.hasFields({ a: 1, c: 2 }, ['a'], ['b']), false);
  assert.equal(B.hasFields({}, ['a']), false);
  assert.equal(B.hasFields([], []), false);

  const rules = {
    ...baseRules,
    'probe.move'(ctx, { actorId }) { return { records: [{ collection: 'actors', id: actorId, value: { ...ctx.actor, pos: [0, 5, 0] } }] }; },
    'probe.time'() { return { records: [{ collection: 'clock', id: 'world', value: { tick: 99 } }] }; },
  };
  const { sim } = device(start(), rules);
  const before = sim.readState();
  assert.throws(() => sim.submitAction({ actorId: 'a', actionId: 1, kind: 'probe.move', payload: {} }), /actors/);
  assert.throws(() => sim.submitAction({ actorId: 'a', actionId: 1, kind: 'probe.time', payload: {} }), /clock/);
  assert.deepEqual(sim.readState(), before, 'nichts geändert');

  const dir = path.join(APPS, 'glimmer/sim');
  for (const f of ['clock.js', 'building.js']) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const [, spec] of src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)) {
      // 7G: building.js liest die reine Grabtabelle aus content/recipes.js (technik.md 16.5), H7: Futter und Honig aus content/farm.js
      assert.match(spec, /^(\.\/[\w-]+|\.\.\/content\/(gestures|looks|blocks|recipes|farm))\.js$/, `${f} importiert ${spec}`);
    }
    assert.doesNotMatch(src, /\b(document|window|indexedDB|localStorage|fetch|Math\.random|Date\.now|performance)\b/, `${f} greift auf Browserdienste, Zufall oder Uhrzeit zu`);
  }
  for (const f of ['actions.js', 'inventory.js', 'movement.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /\b(Math\.random|Date\.now|performance)\b/, `${f} ohne Zufall und Uhrzeit`);
  }
});
