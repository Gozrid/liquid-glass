// 0B-S · Spielregeln — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/0b-s.test.mjs
// Aktionsfolge aus actions-v1.json, Wiederholung, Konkurrenz, Reichweite, Figurenzellen, Material, Gast-Abgleich,
// Lücke, flush, Bewegung und eine zusätzliche Regel. Die Welt (0B-W) entsteht parallel: Ersatzwelt und Ersatzkollision
// mit der Schnittstelle aus technik.md 8.3 stehen unten in dieser Datei.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';
import { testBlocks, edgePlace, actionsScript, checkpointFor } from '../fixtures/index.mjs';

const A = await import(mod('glimmer/sim/actions.js'));
const M = await import(mod('glimmer/sim/movement.js'));
const I = await import(mod('glimmer/sim/inventory.js'));
const { createSimulation, baseRules } = A;

// ---------------------------------------------------------------------------
// Ersatzwelt (8.3): Spieleränderungen, dann Orte (spätere überdecken frühere), dann Generator 0 (nur Luft)
// ---------------------------------------------------------------------------
const key = (p) => p.join(',');
function fakeWorld({ meta, places, blocks, edits = [] }) {
  const { min, max } = meta.bounds;
  const base = new Map();
  for (const { origin, place } of places) {
    for (const [x, y, z, p] of place.cells) base.set(key([x + origin[0], y + origin[1], z + origin[2]]), place.palette[p]);
  }
  const changed = new Map();
  for (const e of edits) changed.set(key(e.pos), { pos: [...e.pos], blockId: e.blockId });
  const inBounds = (x, y, z) => x >= min[0] && x < max[0] && y >= min[1] && y < max[1] && z >= min[2] && z < max[2];
  const getBlock = (x, y, z) => {
    if (!inBounds(x, y, z)) return 'block.air';
    const k = key([x, y, z]);
    return changed.get(k)?.blockId ?? base.get(k) ?? 'block.air';
  };
  const calls = [];
  return {
    calls,
    inBounds,
    getBlock,
    getIndex: (x, y, z) => blocks.index[getBlock(x, y, z)],
    applyChanges(list) {
      calls.push(list);
      const out = new Map();
      for (const e of list) {
        changed.set(key(e.pos), { pos: [...e.pos], blockId: e.blockId });
        const c = e.pos.map((v) => Math.floor(v / 16));
        out.set(key(c), c);
        e.pos.forEach((v, i) => {
          const l = v - c[i] * 16;
          if (l === 0 || l === 15) { const n = [...c]; n[i] += l === 0 ? -1 : 1; out.set(key(n), n); }
        });
      }
      return [...out.values()].sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
    },
    edits: () => [...changed.values()].sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0])
      .map((e) => ({ pos: [...e.pos], blockId: e.blockId })),
  };
}

// Ersatzkollision: Achsen einzeln (y, x, z) in kleinen Teilschritten; seitlich und unterhalb der Grenzen fest.
const BODY = { radius: 0.3, height: 1.8, eye: 1.62 };
function fakePhysics(blocks, bounds) {
  const { min, max } = bounds;
  const solidAt = (world, x, y, z) => {
    if (y < min[1] || x < min[0] || x >= max[0] || z < min[2] || z >= max[2]) return true;
    if (y >= max[1]) return false;
    return blocks.list[world.getIndex(x, y, z)].solid;
  };
  const e = 1e-7;
  const hits = (world, p) => {
    const r = BODY.radius;
    for (let y = Math.floor(p[1] + e); y <= Math.floor(p[1] + BODY.height - e); y++)
      for (let z = Math.floor(p[2] - r + e); z <= Math.floor(p[2] + r - e); z++)
        for (let x = Math.floor(p[0] - r + e); x <= Math.floor(p[0] + r - e); x++) if (solidAt(world, x, y, z)) return true;
    return false;
  };
  function moveBody(world, body, velocity, dt) {
    let pos = [...body.pos];
    const vel = [...velocity];
    let onGround = false;
    for (const ax of [1, 0, 2]) {
      const d = vel[ax] * dt;
      const n = Math.max(1, Math.ceil(Math.abs(d) / 0.25));
      for (let i = 0; i < n; i++) {
        const q = [...pos];
        q[ax] += d / n;
        if (!hits(world, q)) { pos = q; continue; }
        const half = ax === 1 ? 0 : BODY.radius, top = ax === 1 ? BODY.height : BODY.radius;
        q[ax] = d < 0 ? Math.floor(q[ax] - half) + 1 + half : Math.floor(q[ax] + top) - top;
        if (!hits(world, q)) pos = q;
        vel[ax] = 0;
        if (ax === 1 && d < 0) onGround = true;
        break;
      }
    }
    return { pos, vel, onGround };
  }
  return { moveBody, BODY };
}

/** Gastgeberin oder Gast über der leeren Prüfwelt mit dem Testort. */
function setup({ script = actionsScript(), rules, blocks = testBlocks(), withBlocks = true, mutate } = {}) {
  const state = checkpointFor(script);
  if (mutate) mutate(state);
  const edge = edgePlace();
  const world = fakeWorld({ meta: edge.worlds[script.world], places: state.places, blocks, edits: state.blockEdits });
  const physics = fakePhysics(blocks, state.bounds);
  if (!withBlocks) world.blocks = blocks;
  const sim = createSimulation({ world, state, rules, config: script.config, physics, ...(withBlocks ? { blocks } : {}) });
  return { sim, world, state, script, blocks };
}
const plank = (sim, actor) => sim.readState().records.inventory?.[actor]?.items['block.plank'] ?? 0;
const act = (actorId, actionId, kind, payload) => ({ actorId, actionId, kind, payload });

// ---------------------------------------------------------------------------
test('Inventar: Entnehmen und Gutschreiben als reine Funktionen, nie negativ, leere Posten entfallen', () => {
  const inv = { items: { 'block.stone': 2, 'block.plank': 1 } };
  const before = JSON.stringify(inv);
  assert.equal(I.take(inv, 'block.plank', 2), null, 'zu wenig: null');
  const t = I.take(inv, 'block.plank');
  assert.deepEqual(t, { items: { 'block.stone': 2 } }, 'Posten mit 0 entfällt');
  assert.deepEqual(I.give(t, 'block.grass', 3), { items: { 'block.grass': 3, 'block.stone': 2 } });
  assert.deepEqual(Object.keys(I.give(t, 'block.grass').items), ['block.grass', 'block.stone'], 'Schlüssel sortiert');
  assert.equal(JSON.stringify(inv), before, 'Eingabe bleibt unverändert');
  assert.equal(I.countOf(null, 'block.plank'), 0);
  assert.deepEqual(I.normalize({ items: { a: 0, b: -1, c: 1.5, d: 2 } }), { items: { d: 2 } });
  assert.deepEqual(I.inventoryOf({ records: {} }, 'x'), { items: {} });
  assert.deepEqual(I.transfer({ items: { a: 1 } }, null, 'a'), { from: { items: {} }, to: { items: { a: 1 } } });
  assert.equal(I.transfer({ items: {} }, null, 'a'), null);
  assert.throws(() => I.take(inv, 'block.stone', 0), RangeError);
  assert.throws(() => I.give(inv, 'block.stone', -2), RangeError);
  assert.deepEqual(I.inventoryRecord('a', { items: { x: 1 } }), { collection: 'inventory', id: 'a', value: { items: { x: 1 } } });
});

test('Aktionsfolge actions-v1: jeder Schritt gegen expect, Endstand gegen final', () => {
  const { sim, world, script } = setup();
  let deltas = 0;
  for (const step of script.steps) {
    const { result, delta, chunks } = sim.submitAction(step.action);
    const ex = step.expect;
    assert.equal(result.accepted, ex.accepted, step.name);
    assert.equal(result.reason, ex.reason, step.name);
    assert.equal(result.rev, ex.rev, step.name);
    assert.equal(result.actorId, step.action.actorId);
    assert.equal(result.actionId, step.action.actionId);
    assert.equal(sim.readState().rev, ex.worldRev, `${step.name}: Weltrevision`);
    assert.equal(delta !== null, ex.delta, `${step.name}: Delta ja/nein`);
    if (delta) {
      deltas++;
      assert.equal(delta.rev, ex.worldRev);
      assert.equal(delta.prevRev, ex.worldRev - 1);
      assert.equal(delta.worldId, 'w-test-0001');
      assert.deepEqual(delta.cause, { actorId: step.action.actorId, actionId: step.action.actionId });
      assert.deepEqual(delta.blocks, ex.blocks, `${step.name}: Blockänderungen`);
      const la = delta.records.filter((r) => r.collection === 'lastActions');
      assert.deepEqual(la, [{ collection: 'lastActions', id: step.action.actorId,
        value: { actionId: step.action.actionId, accepted: ex.accepted, reason: ex.reason, rev: ex.rev } }]);
      if (!ex.accepted) assert.equal(delta.records.length, 1, `${step.name}: Ablehnung ändert nur lastActions`);
      if (ex.blocks.length) assert.ok(chunks.some((c) => key(c) === '1,0,0'), 'Teilstück der Mitte gemeldet');
    } else {
      assert.deepEqual(chunks, []);
    }
  }
  assert.equal(deltas, script.final.rev);
  const s = sim.readState();
  assert.equal(s.rev, script.final.rev);
  assert.deepEqual(s.records.inventory, script.final.inventory);
  assert.deepEqual(s.lastActions, script.final.lastActions);
  assert.deepEqual(s.blockEdits, script.final.blocks);
  assert.deepEqual(world.edits(), script.final.blocks);
  assert.equal(world.getBlock(16, 1, 0), 'block.air');
  assert.equal(world.calls.length, 2, 'die Welt sieht nur die beiden angenommenen Blockänderungen');
});

test('Dieselbe Aktion zweimal: angenommene und abgelehnte Wiederholung ohne Delta und ohne Material', () => {
  const { sim } = setup();
  const set = act('a', 1, 'block.set', { pos: [16, 1, 0], blockId: 'block.plank' });
  const first = sim.submitAction(set);
  const again = sim.submitAction(structuredClone(set));
  assert.deepEqual(again.result, first.result);
  assert.equal(again.delta, null);
  assert.equal(plank(sim, 'a'), 3, 'genau ein Stück verbraucht');
  // Wiederholung erhält das gespeicherte Ergebnis, auch wenn der Inhalt inzwischen anders lautet.
  assert.deepEqual(sim.submitAction(act('a', 1, 'block.remove', { pos: [16, 1, 0] })).result, first.result);

  const bad = act('b', 1, 'block.set', { pos: [40, 1, 0], blockId: 'block.plank' });
  const r1 = sim.submitAction(bad);
  assert.equal(r1.result.reason, 'out_of_reach');
  assert.ok(r1.delta);
  const r2 = sim.submitAction(bad);
  assert.deepEqual(r2.result, r1.result);
  assert.equal(r2.delta, null);
  assert.equal(sim.readState().rev, 2);
});

test('Zwei Figuren auf dasselbe Ziel: genau eine verbraucht Material, die andere erhält occupied', () => {
  const { sim, world } = setup();
  const ra = sim.submitAction(act('b', 1, 'block.set', { pos: [16, 2, 0], blockId: 'block.plank' }));
  const rb = sim.submitAction(act('a', 1, 'block.set', { pos: [16, 2, 0], blockId: 'block.plank' }));
  assert.equal(ra.result.accepted, true);
  assert.deepEqual([rb.result.accepted, rb.result.reason, rb.result.rev], [false, 'occupied', 2]);
  assert.equal(plank(sim, 'a') + plank(sim, 'b'), 7);
  assert.equal(plank(sim, 'b'), 3);
  assert.equal(world.getBlock(16, 2, 0), 'block.plank');
  assert.deepEqual(sim.readState().blockEdits, [{ pos: [16, 2, 0], blockId: 'block.plank' }]);
});

test('Unerreichbares Ziel und Weltgrenze: Reihenfolge out_of_bounds vor out_of_reach, Reichweite vom Auge zur Zellmitte', () => {
  const { sim } = setup();
  const r = (id, pos, kind = 'block.set') => sim.submitAction(act('a', id, kind, { pos, blockId: 'block.plank' })).result.reason;
  assert.equal(r(1, [40, -1, 0]), 'out_of_bounds', 'außerhalb und unerreichbar → zuerst out_of_bounds');
  assert.equal(r(2, [48, 1, 0]), 'out_of_bounds', 'halboffene Grenze');
  assert.equal(r(3, [16.5, 1, 0]), 'out_of_bounds', 'keine ganze Zelle');
  assert.equal(r(4, [21, 1, 0]), 'out_of_reach', 'Mitte 6,1 vom Auge');
  assert.equal(r(5, [21, 1, 0], 'block.remove'), 'out_of_reach');
  // Auge (15.5, 2.62, 0.5); Zelle [19,2,0] hat die Mitte bei (19.5, 2.5, 0.5): Abstand ≈ 4,0018 ≤ 5.
  assert.equal(r(6, [19, 2, 0]), null);
  // Zelle [15,2,4]: Mitte (15.5, 2.5, 4.5), Abstand ≈ 4,0018 – erreichbar; [15,2,5] liegt bei ≈ 5,0014 außerhalb.
  assert.equal(r(7, [15, 2, 5]), 'out_of_reach');
  assert.equal(r(8, [15, 2, 4]), null);
  assert.equal(plank(sim, 'a'), 2);
});

test('Setzen in die Zelle einer Figur: blocked_by_actor für fremde und eigene Zelle, kein Material verbraucht', () => {
  const { sim } = setup();
  const r = (actorId, id, pos) => sim.submitAction(act(actorId, id, 'block.set', { pos, blockId: 'block.plank' })).result;
  assert.equal(r('a', 1, [17, 1, 0]).reason, 'blocked_by_actor', 'Füße von b');
  assert.equal(r('a', 2, [17, 2, 0]).reason, 'blocked_by_actor', 'Kopf von b');
  assert.equal(r('a', 3, [15, 1, 0]).reason, 'blocked_by_actor', 'eigene Zelle (ausdrückliche Luftzelle des Orts)');
  assert.equal(r('a', 4, [17, 3, 0]).accepted, true, 'über dem Kopf (1 + 1,8 < 3) ist frei');
  assert.equal(r('b', 1, [16, 1, 0]).accepted, true, 'Nachbarzelle: Körperkante berührt nur');
  assert.deepEqual([plank(sim, 'a'), plank(sim, 'b')], [3, 3]);
  assert.equal(sim.readState().rev, 5, 'drei Ablehnungen und zwei Bauten sind je eine Revision');
});

test('Fehlendes Material, unbekannter Block, Abbau: nothing_there, not_breakable, unbekannte Art und Figur', () => {
  const blocks = testBlocks();
  blocks.list.push({ id: 'block.bedrock', name: 'Grundfels', solid: true, transparent: false, lightThrough: false, breakable: false, color: [40, 40, 40] });
  blocks.index['block.bedrock'] = blocks.list.length - 1;
  const { sim, world } = setup({ blocks });
  world.applyChanges([{ pos: [16, 2, 0], blockId: 'block.bedrock' }]);   // vorhandener Bestand, nicht über die Simulation
  const s = (id, payload, kind = 'block.set', actorId = 'a') => sim.submitAction(act(actorId, id, kind, payload));

  assert.equal(s(1, { pos: [16, 1, 0], blockId: 'block.stone' }).result.reason, 'no_material');
  assert.equal(s(2, { pos: [16, 1, 0], blockId: 'block.gold' }).result.reason, 'no_material', 'unbekannter Block');
  assert.equal(s(3, { pos: [16, 1, 0], blockId: 'block.air' }).result.reason, 'no_material', 'Luft ist kein Material');
  assert.equal(s(4, { pos: [16, 2, 0], blockId: 'block.plank' }).result.reason, 'occupied', 'occupied vor no_material');
  assert.equal(s(5, { pos: [17, 1, 0], blockId: 'block.stone' }).result.reason, 'blocked_by_actor', 'blocked_by_actor vor no_material');
  assert.equal(s(6, { pos: [16, 3, 0] }, 'block.remove').result.reason, 'nothing_there');
  assert.equal(s(7, { pos: [16, 2, 0] }, 'block.remove').result.reason, 'not_breakable');
  const u = s(8, {}, 'zauber');
  assert.equal(u.result.reason, 'unknown_kind');
  assert.ok(u.delta, 'erstmals abgelehnte unbekannte Art wird verbucht');
  assert.equal(s(3, {}, 'zauber').result.reason, 'unknown_kind', 'unbekannte Art vor stale_action');
  assert.equal(s(3, {}, 'zauber').delta, null, 'ältere ID verbucht nichts');
  const x = s(1, { pos: [16, 1, 0], blockId: 'block.plank' }, 'block.set', 'z');
  assert.deepEqual(x.result, { actorId: 'z', actionId: 1, accepted: false, reason: 'unknown_actor', rev: null });
  assert.equal(x.delta, null);
  assert.equal(s(9, { pos: [16, 2, 0] }, 'toString').result.reason, 'unknown_kind', 'nur eigene Einträge in rules');

  // Den Abbau eines Grasblocks gutschreiben: neuer Posten im Inventar.
  world.applyChanges([{ pos: [16, 3, 0], blockId: 'block.grass' }]);
  const g = s(10, { pos: [16, 3, 0] }, 'block.remove');
  assert.equal(g.result.accepted, true);
  assert.deepEqual(sim.readState().records.inventory.a.items, { 'block.grass': 1, 'block.plank': 4 });
  // Material vollständig aufbrauchen und dann no_material.
  const { sim: s2 } = setup({ mutate: (st) => { st.records.inventory.a.items['block.plank'] = 1; } });
  assert.equal(s2.submitAction(act('a', 1, 'block.set', { pos: [16, 1, 0], blockId: 'block.plank' })).result.accepted, true);
  assert.deepEqual(s2.readState().records.inventory.a, { items: {} }, 'leerer Posten entfällt');
  assert.equal(s2.submitAction(act('a', 2, 'block.set', { pos: [16, 2, 0], blockId: 'block.plank' })).result.reason, 'no_material');
});

test('Gast spielt alle Deltas ein und liefert denselben readState; doppeltes Delta und Lücke', () => {
  const host = setup();
  const guest = setup();
  const deltas = [];
  for (const step of host.script.steps) {
    const { delta, chunks } = host.sim.submitAction(step.action);
    if (!delta) continue;
    deltas.push({ delta: JSON.parse(JSON.stringify(delta)), chunks });   // wie über den Datenkanal
  }
  // Lücke: Revision 2 vor Revision 1 – nichts ändert sich.
  const before = guest.sim.readState();
  assert.deepEqual(guest.sim.applyDelta(deltas[1].delta), { applied: false, gap: true, chunks: [] });
  assert.deepEqual(guest.sim.readState(), before);
  assert.equal(guest.world.calls.length, 0);
  for (const { delta, chunks } of deltas) {
    const r = guest.sim.applyDelta(delta);
    assert.equal(r.applied, true);
    assert.equal(r.gap, false);
    assert.deepEqual(r.chunks, chunks, 'dieselben Teilstücke wie bei der Gastgeberin');
    // Doppelt eingespielt: wirkt nicht.
    assert.deepEqual(guest.sim.applyDelta(delta), { applied: false, gap: false, chunks: [] });
  }
  assert.deepEqual(guest.sim.applyDelta(deltas[0].delta), { applied: false, gap: false, chunks: [] }, 'alte Revision');
  assert.deepEqual(guest.sim.readState(), host.sim.readState());
  assert.equal(JSON.stringify(guest.sim.readState()), JSON.stringify(host.sim.readState()), 'auch in der Schlüsselreihenfolge gleich');
  assert.deepEqual(guest.world.edits(), host.world.edits());
  const skip = { ...structuredClone(deltas[0].delta), prevRev: 7, rev: 8 };
  assert.equal(guest.sim.applyDelta(skip).gap, true);
  assert.throws(() => guest.sim.applyDelta({ ...skip, worldId: 'fremd' }), /Welt/);
});

test('Gast: ein Delta mit einem Namen aus Object.prototype wirkt nicht und verändert die Seite nicht (S11)', () => {
  const { sim, world } = setup();
  const before = sim.readState();
  for (const [collection, id] of [['__proto__', 'verseucht'], ['mark', '__proto__'], ['constructor', 'x']]) {
    const delta = JSON.parse(JSON.stringify({ worldId: before.worldId, prevRev: before.rev, rev: before.rev + 1, cause: 'sim.flush', blocks: [], records: [{ collection, id, value: { a: 1 } }] }));
    assert.throws(() => sim.applyDelta(delta), /verbotene/, `${collection}/${id}`);
    assert.equal({}.verseucht, undefined);
  }
  assert.deepEqual(sim.readState(), before);
  assert.equal(world.calls.length, 0);
});

test('readState: unabhängige Kopie, Schlüssel sortiert, blockEdits wie world.edits()', () => {
  const { sim, world } = setup();
  sim.submitAction(act('a', 1, 'block.set', { pos: [16, 1, 0], blockId: 'block.plank' }));
  const s = sim.readState();
  s.records.inventory.a.items['block.plank'] = 99;
  s.actors.a.pos[0] = 0;
  s.blockEdits.length = 0;
  assert.equal(plank(sim, 'a'), 3);
  assert.equal(sim.readState().actors.a.pos[0], 15.5);
  assert.deepEqual(sim.readState().blockEdits, world.edits());
  const sorted = (v) => {
    if (Array.isArray(v)) return v.every(sorted);
    if (v && typeof v === 'object') { const k = Object.keys(v); return k.join() === [...k].sort().join() && k.every((x) => sorted(v[x])); }
    return true;
  };
  assert.ok(sorted(sim.readState()));
  assert.deepEqual(Object.keys(sim.readState()), ['actors', 'blockEdits', 'bounds', 'clock', 'format', 'generator', 'lastActions', 'places', 'records', 'rev', 'seed', 'worldId']);
});

test('Bewegung: Stillstand ohne Eingabe, Gehen, Fallen über die Kante, Springen; keine Revision', () => {
  for (const k of ['WALK_SPEED', 'JUMP_SPEED', 'GRAVITY', 'MAX_FALL', 'PITCH_LIMIT']) assert.equal(typeof M[k], 'number', k);
  const { sim } = setup();
  const dt = 1 / 20;
  const a0 = sim.readState().actors.a;
  let out;
  for (let i = 0; i < 10; i++) out = sim.step(dt, {});
  assert.equal(out.tick, 10);
  assert.deepEqual(out.actors.a, a0, 'ohne Eingabe bleibt a stehen');
  assert.deepEqual(out.actors.b, sim.readState().actors.b);
  assert.equal(sim.readState().rev, 0, 'Bewegung erzeugt keine Revision');
  assert.equal(sim.readState().clock.tick, 0, 'bestätigte Uhr bleibt bis flush');

  // a blickt nach +X (yaw −π/2) und geht 4 Schritte vorwärts: 4 · 0,05 · 4,3 = 0,86.
  for (let i = 0; i < 4; i++) out = sim.step(dt, { a: { forward: 1, right: 0, jump: false, yaw: -Math.PI / 2, pitch: 0 } });
  assert.ok(Math.abs(out.actors.a.pos[0] - (15.5 + 0.86)) < 1e-9, `x = ${out.actors.a.pos[0]}`);
  assert.equal(out.actors.a.pos[1], 1, 'bleibt auf dem Boden');
  assert.ok(Math.abs(out.actors.a.pos[2] - 0.5) < 1e-9);
  const stop = out.actors.a.pos;
  for (let i = 0; i < 5; i++) out = sim.step(dt, { a: { forward: 0, right: 0, jump: false } });
  assert.deepEqual(out.actors.a.pos, stop, 'Eingabe 0: Stillstand ohne Nachrutschen');
  assert.equal(out.actors.a.yaw, -Math.PI / 2, 'Blick bleibt ohne neue Angabe');

  // Sprung: steigt über 1 Block (bei 20 Schritten/s 0,05 · (7,6 + 6,2 + 4,8 + 3,4 + 2,0 + 0,6) = 1,23), landet auf y = 1.
  let peak = 0;
  out = sim.step(dt, { a: { jump: true } });
  for (let i = 0; i < 30; i++) { peak = Math.max(peak, out.actors.a.pos[1]); out = sim.step(dt, {}); }
  assert.ok(Math.abs(peak - 2.23) < 1e-9, `Sprunghöhe ${peak - 1}`);
  assert.equal(sim.step(dt, { a: { jump: true } }).actors.a.pos[1] > 1, true, 'vom Boden aus erneut sprungbereit');
  for (let i = 0; i < 30; i++) out = sim.step(dt, { a: { jump: false } });
  assert.equal(out.actors.a.pos[1], 1, 'gelandet');

  // b geht nach +X über die Kante bei x = 18 und fällt bis auf die untere Weltgrenze (y = 0, darunter fest).
  for (let i = 0; i < 6; i++) out = sim.step(dt, { b: { forward: 1, yaw: -Math.PI / 2 } });
  assert.ok(out.actors.b.pos[0] > 18.3, 'über die Kante hinaus');
  for (let i = 0; i < 30; i++) out = sim.step(dt, {});
  assert.equal(out.actors.b.pos[1], 0, 'gefallen und auf der unteren Grenze gelandet');
  assert.equal(sim.readState().rev, 0);

  // Blick: pitch auf ±1,55 begrenzt, yaw gefaltet, Diagonale nicht schneller.
  out = sim.step(dt, { a: { yaw: 3 * Math.PI, pitch: 3 } });
  assert.equal(out.actors.a.pitch, M.PITCH_LIMIT);
  assert.ok(Math.abs(Math.abs(out.actors.a.yaw) - Math.PI) < 1e-9);
  const p = out.actors.a.pos;
  out = sim.step(dt, { a: { forward: 1, right: 1, yaw: 0 } });
  assert.ok(Math.abs(Math.hypot(out.actors.a.pos[0] - p[0], out.actors.a.pos[2] - p[2]) - M.WALK_SPEED * dt) < 1e-9);
  assert.deepEqual(M.lookDir(0, 0).map((v) => Math.round(v) + 0), [0, 0, -1]);
  assert.ok(Math.abs(M.forwardOf(Math.PI / 2)[0] + 1) < 1e-12, 'positives yaw dreht nach links (−X)');
});

test('Reichweite folgt der laufenden Position: nach dem Gehen ist ein vorher fernes Ziel erreichbar', () => {
  const { sim } = setup();
  const far = act('a', 1, 'block.set', { pos: [20, 2, 0], blockId: 'block.plank' });   // vom Start ≈ 5,0 + ε
  assert.equal(sim.submitAction(far).result.reason, 'out_of_reach');
  for (let i = 0; i < 4; i++) sim.step(0.05, { a: { forward: 1, yaw: -Math.PI / 2 } });
  assert.equal(sim.submitAction({ ...far, actionId: 2 }).result.accepted, true);
});

test('flush: null ohne Änderung, sonst Uhr und Figuren in einer Revision; der Gast zieht gleich', () => {
  const host = setup();
  const guest = setup();
  assert.equal(host.sim.flush(), null);
  for (let i = 0; i < 3; i++) host.sim.step(0.05, { a: { forward: 1, yaw: -Math.PI / 2 } });
  const d = host.sim.flush();
  assert.equal(d.cause, 'sim.flush');
  assert.deepEqual([d.prevRev, d.rev], [0, 1]);
  assert.deepEqual(d.blocks, []);
  assert.deepEqual(d.records.map((r) => `${r.collection}/${r.id}`), ['clock/world', 'actors/a'], 'b hat sich nicht bewegt');
  assert.deepEqual(d.records[0].value, { tick: 3 });
  assert.equal(host.sim.flush(), null, 'nach flush ist nichts offen');
  assert.equal(guest.sim.applyDelta(d).applied, true);
  assert.deepEqual(guest.sim.readState(), host.sim.readState());
  assert.equal(guest.sim.readState().actors.a.pos[0], host.sim.step(0, {}).actors.a.pos[0], 'Position übernommen');
  // Aktion danach: Gast bleibt gleich, auch die nächste flush-Revision.
  const { delta } = host.sim.submitAction(act('a', 1, 'block.set', { pos: [16, 2, 0], blockId: 'block.plank' }));
  assert.equal(delta.prevRev, 1);
  guest.sim.applyDelta(delta);
  const d2 = host.sim.flush();
  assert.deepEqual(d2.records.map((r) => `${r.collection}/${r.id}`), ['clock/world'], 'nur die Uhr lief weiter (Schritt ohne Eingabe)');
  guest.sim.applyDelta(d2);
  assert.deepEqual(guest.sim.readState(), host.sim.readState());
});

test('Zusätzliche Regel in rules: Block und Datensatz in einer Revision, eigene Ablehnung, Fehler ändert nichts', () => {
  const rules = {
    ...baseRules,
    // Probe: setzt Stein ohne Material und hinterlegt eine Markierung; zweite Markierung derselben Zelle → eigener Grund.
    'probe.mark'(ctx, { actorId, payload }) {
      const why = A.checkTarget(ctx, payload.pos);
      if (why) return { reject: why };
      const id = payload.pos.join(',');
      if (ctx.state.records.mark?.[id]) return { reject: 'already_marked' };
      return { blocks: [{ pos: payload.pos, blockId: 'block.stone' }], records: [{ collection: 'mark', id, value: { by: actorId, tick: ctx.state.clock.tick } }] };
    },
    'probe.unmark'(ctx, { payload }) {
      return { blocks: [{ pos: payload.pos, blockId: 'block.air' }], records: [{ collection: 'mark', id: payload.pos.join(','), value: null }] };
    },
    'probe.broken'() { return { blocks: [{ pos: [999, 0, 0], blockId: 'block.stone' }] }; },
    'probe.cheat'() { return { records: [{ collection: 'lastActions', id: 'b', value: { actionId: 99 } }] }; },
  };
  const host = setup({ rules });
  const guest = setup({ rules: baseRules });            // der Gast braucht die Regel nicht, nur die Deltas
  const toGuest = (d) => assert.equal(guest.sim.applyDelta(d).applied, true);
  host.sim.step(0.05, {});
  const r = host.sim.submitAction(act('a', 1, 'probe.mark', { pos: [16, 1, 0] }));
  assert.equal(r.result.accepted, true);
  assert.equal(r.result.rev, 1);
  assert.deepEqual(r.delta.blocks, [{ pos: [16, 1, 0], blockId: 'block.stone' }]);
  assert.deepEqual(r.delta.records.map((x) => x.collection), ['mark', 'lastActions'], 'Datensatz und lastActions in derselben Revision');
  assert.deepEqual(host.sim.readState().records.mark, { '16,1,0': { by: 'a', tick: 1 } }, 'Regel sieht die laufende Uhr');
  toGuest(r.delta);
  // Der Gast kennt die Probe-Regel nicht und übernimmt trotzdem Block und Datensatz.
  assert.equal(guest.world.getBlock(16, 1, 0), 'block.stone');
  assert.deepEqual(guest.sim.readState(), host.sim.readState());

  const again = host.sim.submitAction(act('b', 1, 'probe.mark', { pos: [16, 1, 0] }));
  assert.equal(again.result.reason, 'already_marked');
  toGuest(again.delta);

  const before = host.sim.readState();
  assert.throws(() => host.sim.submitAction(act('a', 2, 'probe.broken', {})), /außerhalb/);
  assert.throws(() => host.sim.submitAction(act('a', 2, 'probe.cheat', {})), /lastActions/);
  assert.deepEqual(host.sim.readState(), before, 'fehlerhafte Regel ändert nichts');

  const u = host.sim.submitAction(act('a', 2, 'probe.unmark', { pos: [16, 1, 0] }));
  assert.equal(u.result.accepted, true);
  assert.equal(host.sim.readState().records.mark, undefined, 'value null entfernt, leere Sammlung entfällt');
  toGuest(u.delta);
  assert.deepEqual(guest.sim.readState(), host.sim.readState());
  assert.equal(guest.sim.readState().rev, 3);
});

test('Aufbau: world.blocks als Ersatz für blocks, Fehler ohne physics, Prüfstand bleibt unberührt', () => {
  const { sim, state } = setup({ withBlocks: false });
  assert.equal(sim.submitAction(act('a', 1, 'block.set', { pos: [16, 1, 0], blockId: 'block.plank' })).result.accepted, true);
  assert.deepEqual(state, checkpointFor(), 'der übergebene Zwischenstand wird kopiert, nicht verändert');
  const blocks = testBlocks();
  const world = fakeWorld({ meta: edgePlace().worlds.void, places: [], blocks });
  assert.throws(() => createSimulation({ world, state: checkpointFor(), blocks }), /physics/);
  assert.throws(() => createSimulation({ world, state: checkpointFor(), physics: fakePhysics(blocks, state.bounds) }), /Blocktabelle/);
});

test('Reinheit: sim/ importiert nichts außerhalb von sim/ und nutzt kein DOM', () => {
  const dir = path.join(APPS, 'glimmer/sim');
  for (const f of ['actions.js', 'movement.js', 'inventory.js']) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const [, spec] of src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)) {
      assert.match(spec, /^\.\/[\w-]+\.js$/, `${f} importiert ${spec}`);
    }
    assert.doesNotMatch(src, /\b(document|window|indexedDB|localStorage|fetch)\b/, `${f} greift auf Browserdienste zu`);
  }
});
