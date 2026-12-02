// 1K-S · Fadenaktion — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/1k-s.test.mjs
// thread.hold und thread.release (technik.md 10.3) mit echter Welt, Kollision und Blickstrahl auf dem Testort der
// Hofprobe (hofprobe-v1.json). Die Folge läuft bis „a hält wieder“ samt der gesperrten Fälle (10.8 „S“).
// seed.take und farm.till (F) ersetzt bis zur Integration ein kleines Stück, das den in der Folge erwarteten Grund aus
// denselben Prüffunktionen ableitet (checkTarget, lightersOf). Ab Phase 2 (11.3) hackt farm.till ohne Freischaltung,
// der Ersatz nimmt Gras dann an wie die echte Regel (Prüfdaten locked). Den Schritt in records.story prüft G.
// Jede Revision läuft auf drei Wegen: Gastgeberin, Gastgerät (applyDelta der Simulation) und reines Nachspielen
// (applyDelta aus state.js). Alle drei müssen danach denselben Fingerabdruck haben.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';
import { hofprobe, hofprobeCheckpoint } from '../fixtures/index.mjs';

const A = await import(mod('glimmer/sim/actions.js'));
const TR = await import(mod('glimmer/sim/thread.js'));
const T = await import(mod('glimmer/content/thread.js'));
const IT = await import(mod('glimmer/content/items.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, raycast } = await import(mod('glimmer/world/collision.js'));
const { eyeOf } = await import(mod('glimmer/sim/movement.js'));
const { applyDelta, applyDeltas, hashState } = await import(mod('glimmer/state.js'));
const { createSimulation, baseRules, REASONS, checkTarget } = A;

const blocks = createBlocks();
const physics = Object.freeze({ moveBody, BODY, raycast });
const wire = (v) => JSON.parse(JSON.stringify(v));
const SEEDS = [12, 1, 1];
const TARGET = [12.5, 1.5, 2];
const bar = (...ids) => [...ids, ...Array(9 - ids.length).fill(null)];

/** Ersatz für sim/farm.js (F) bis zur Integration: liefert die Gründe aus 10.3, soweit die Folge bis „a hält wieder“ sie braucht. */
const farmStub = {
  'seed.take'(ctx, { actorId, payload }) {
    const why = checkTarget(ctx, payload?.pos);
    if (why) return { reject: why };
    if (ctx.world.getBlock(...payload.pos) !== 'block.seeds') return { reject: 'nothing_there' };
    const lighters = T.lightersOf(ctx.state.records, ctx.state.actors, payload.pos);
    if (!lighters.length) return { reject: 'not_lit' };
    if (lighters.every((id) => id === actorId)) return { reject: 'own_thread' };
    return { reject: 'stub_accepts_nothing' };                 // die Annahme liefert erst F
  },
  'farm.till'(ctx, { payload }) {                             // ab Phase 2 ohne Freischaltung (11.3)
    const why = checkTarget(ctx, payload?.pos);
    if (why) return { reject: why };
    if (ctx.world.getBlock(...payload.pos) !== 'block.grass') return { reject: 'not_tillable' };
    return { blocks: [{ pos: [...payload.pos], blockId: 'block.soil' }], records: [{ collection: 'field', id: payload.pos.join(','), value: { pos: [...payload.pos], tilled: ctx.state.clock.tick } }] };
  },
};
const RULES = Object.freeze({ ...baseRules, ...farmStub });

/** Ein Gerät: eigene Welt aus dem Zwischenstand und eine Simulation darüber. */
function device(cp, rules = RULES, phys = physics) {
  const state = wire(cp);
  const world = createWorld({ meta: { seed: state.seed, generator: state.generator, bounds: state.bounds }, places: state.places, blocks, edits: state.blockEdits });
  return { world, sim: createSimulation({ world, state, rules, config: hofprobe().config, physics: phys, blocks }) };
}

/** Stand mit versetzten Figuren (Einträge mit pos): keine Revision, nur ein neuer Ausgangspunkt. */
function placed(cp, positions) {
  const out = wire(cp);
  for (const [id, pos] of Object.entries(positions)) out.actors[id].pos = [...pos];
  return out;
}

/** Gastgeberin, Gastgerät und reines Nachspielen über denselben Deltas. */
function trio(cp) {
  let host = device(cp), guest = device(cp), folded = wire(cp);
  const deltas = [];
  const t = {
    get host() { return host; },
    get folded() { return folded; },
    deltas,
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
    /** Figuren versetzen wie in den Prüfdaten: Gastgeberin und Gastgerät neu aus dem bestätigten Stand. */
    place(positions) {
      const cp = placed(host.sim.readState(), positions);
      host = device(cp);
      guest = device(cp);
      folded = placed(folded, positions);
    },
    steps(n, inputs = {}) { let out; for (let i = 0; i < n; i++) out = host.sim.step(1 / 20, inputs); return out; },
    flush() { return t.take(host.sim.flush()); },
    async same(label = '') {
      const h = await hashState(host.sim.readState());
      assert.equal(await hashState(guest.sim.readState()), h, `Gastgerät ${label}`);
      assert.equal(await hashState(folded), h, `applyDelta ${label}`);
      return h;
    },
  };
  return t;
}

const state = (t) => t.host.sim.readState();
const collections = (delta) => delta.records.map((r) => `${r.collection}/${r.id}`);

/** Jeder Fadendatensatz eines Deltas trägt Uhr und Fußpunkt des bestätigten Stands derselben Revision (flush: true). */
function assertAligned(t, delta, label) {
  for (const r of delta?.records ?? []) {
    if (r.collection !== 'thread' || !r.value) continue;
    assert.equal(t.folded.rev, delta.rev, label);
    assert.equal(t.folded.clock.tick, r.value.tick, `${label}: tick`);
    assert.deepEqual(t.folded.actors[r.id].pos, r.value.pos, `${label}: pos`);
    assert.deepEqual(state(t).actors[r.id].pos, r.value.pos, `${label}: pos auf der Gastgeberin`);
  }
}

/** Folge aus den Prüfdaten abspielen; model hält die erwarteten Fadendatensätze. → { t, model, ran } */
async function runScript(cp, entries) {
  const t = trio(cp);
  const model = {};
  let ran = 0;
  for (const s of entries) {
    if (s.pos) {
      t.place(s.pos);
    } else {
      const { actorId, actionId, kind, payload } = s.action;
      const actor = state(t).actors[actorId];
      const out = t.act(actorId, actionId, kind, payload);
      const { accepted, reason, rev } = s.expect;
      assert.deepEqual({ accepted: out.result.accepted, reason: out.result.reason, rev: out.result.rev }, { accepted, reason, rev }, s.name);
      assert.equal(state(t).rev, rev, `${s.name}: Weltrevision`);
      if (accepted && kind === 'thread.hold') model[actorId] = { target: [...payload.target], pos: [...actor.pos], tick: state(t).clock.tick };
      if (accepted && kind === 'thread.release') delete model[actorId];
      if (s.expect.records?.thread) assert.deepEqual(state(t).records.thread, s.expect.records.thread, `${s.name}: thread laut Prüfdaten`);
      assertAligned(t, out.delta, s.name);
      ran++;
    }
    assert.deepEqual(state(t).records.thread ?? {}, model, `${s.name}: Fadendatensätze`);
    await t.same(s.name);
  }
  return { t, model, ran };
}

const untilHold = (fix) => fix.steps.slice(0, fix.steps.findIndex((s) => s.name === 'a hält wieder') + 1);

// ---------------------------------------------------------------------------
test('Folge der Hofprobe bis „a hält wieder“: Ergebnisse, Revisionen und Fadendatensätze wie in den Prüfdaten', async () => {
  const fix = hofprobe();
  const entries = untilHold(fix);
  assert.equal(entries.length, 12);
  const { t, ran } = await runScript(hofprobeCheckpoint(fix), entries);
  assert.equal(ran, 9, 'neun Aktionen, drei Versetzungen');
  const end = state(t);
  assert.equal(end.rev, 9);
  assert.deepEqual(end.records.thread, fix.threadRecord, 'a hält wie im Datensatz threadRecord');
  assert.deepEqual(T.lightersOf(end.records, end.actors, SEEDS), ['a'], 'das Bündel liegt im Licht von a');
  assert.deepEqual(end.records.story, fix.records.story, 'ohne withChapter bleibt story unberührt (G rückt vor)');
  assert.deepEqual(end.blockEdits, [], 'der Faden ändert keinen Block');
  assert.deepEqual(applyDeltas(hofprobeCheckpoint(fix), t.deltas).records, end.records, 'applyDeltas in einem Zug');
});

test('Gesperrt: ohne ability.thread lehnt thread.hold mit locked ab (farm.till geht ab Phase 2 ohne Freischaltung)', async () => {
  const fix = hofprobe();
  const { t, ran } = await runScript(hofprobeCheckpoint(fix, { locked: true }), fix.locked);
  assert.equal(ran, 2);
  assert.equal(state(t).records.thread, undefined);
  // Reihenfolge: invalid vor locked, locked vor out_of_reach und no_sight
  const far = trio(placed(hofprobeCheckpoint(fix, { locked: true }), { a: fix.spots.H3 }));
  assert.equal(far.act('a', 1, 'thread.hold', { target: [1, 2] }).result.reason, 'invalid');
  assert.equal(far.act('a', 2, 'thread.hold', { target: TARGET }).result.reason, 'locked', 'zu weit, aber zuerst gesperrt');
  const hidden = trio(placed(hofprobeCheckpoint(fix, { locked: true }), { a: fix.spots.H2 }));
  assert.equal(hidden.act('a', 1, 'thread.hold', { target: TARGET }).result.reason, 'locked', 'verdeckt, aber zuerst gesperrt');
});

test('thread.hold: Prüfreihenfolge, Nutzdaten, Sichtlinie mit dem echten Blickstrahl, eigener Faden wird ersetzt', async () => {
  const fix = hofprobe();
  const t = trio(placed(hofprobeCheckpoint(fix), { a: fix.spots.H1 }));
  let id = 1;
  const bad = [{}, { target: null }, { target: [1, 2, 3, 4] }, { target: [1, 2, '3'] }, { target: [1, NaN, 3] }, { target: [1, Infinity, 3] },
    { target: TARGET, extra: 1 }, { target: { x: 1 } }];
  for (const payload of bad) assert.equal(t.act('a', id++, 'thread.hold', payload).result.reason, 'invalid', JSON.stringify(payload));
  assert.equal(t.act('a', id++, 'thread.hold', null).result.reason, 'invalid', 'fehlende Nutzdaten');
  // out_of_reach vor no_sight: weit weg hinter der Wand
  const eyeH1 = eyeOf(fix.spots.H1, BODY);
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  assert.ok(dist(eyeH1, TARGET) < T.THREAD_RANGE);
  assert.equal(t.act('a', id++, 'thread.hold', { target: [eyeH1[0], eyeH1[1], eyeH1[2] - T.THREAD_RANGE - 0.01] }).result.reason, 'out_of_reach');
  // genau THREAD_RANGE ist erlaubt (Luft nach Süden: z 4.5 bis −11.5 liegt über dem Boden frei)
  const edge = [eyeH1[0], eyeH1[1], eyeH1[2] - T.THREAD_RANGE];
  const ok = t.act('a', id++, 'thread.hold', { target: edge });
  assert.equal(ok.result.accepted, true, 'Abstand genau THREAD_RANGE');
  assert.deepEqual(collections(ok.delta), ['thread/a', 'lastActions/a'], 'nichts offen: flush fügt nichts hinzu');
  // ein Ziel im Block selbst: der Strahl endet SIGHT_SLACK davor, die Fläche zählt nicht als Hindernis
  const onFace = t.act('a', id++, 'thread.hold', { target: [12.5, 1.5, 2] });
  assert.equal(onFace.result.accepted, true);
  assert.deepEqual(state(t).records.thread.a.target, [12.5, 1.5, 2], 'der eigene Faden ist ersetzt');
  // Ziel tiefer im Bündel als SIGHT_SLACK: der Strahl trifft das Bündel selbst
  assert.equal(t.act('a', id++, 'thread.hold', { target: [12.5, 1.5, 1.2] }).result.reason, 'no_sight');
  assert.deepEqual(state(t).records.thread.a.target, [12.5, 1.5, 2], 'Ablehnung lässt den Faden stehen');
  // Ziel nah am Auge (d ≤ SIGHT_SLACK): keine Sichtprüfung
  const near = [eyeH1[0], eyeH1[1] + 0.3, eyeH1[2]];
  assert.equal(t.act('a', id++, 'thread.hold', { target: near }).result.accepted, true);
  // die Wand bei x 8 verdeckt von H2 aus: der echte raycast trifft sie
  const eyeH2 = eyeOf(fix.spots.H2, BODY);
  const dir = TARGET.map((v, i) => v - eyeH2[i]);
  const hit = raycast(t.host.world, eyeH2, dir, Math.hypot(...dir) - T.SIGHT_SLACK);
  assert.equal(hit?.hit[0], 8, 'Treffer in der Wand');
  t.place({ a: fix.spots.H2 });
  assert.equal(t.act('a', id++, 'thread.hold', { target: TARGET }).result.reason, 'no_sight');
  await t.same('Ende');
});

test('flush: der Faden trägt Uhr und Fußpunkt des laufenden Stands, dieselbe Revision bestätigt sie für actors und clock', async () => {
  const fix = hofprobe();
  const t = trio(placed(hofprobeCheckpoint(fix), { a: fix.spots.H1 }));
  t.steps(2, { a: { right: 0, forward: 1, jump: false, yaw: 0, pitch: 0 } });   // zwei Schritte nach −z, Uhr auf 2
  const live = t.steps(1, {});
  assert.notDeepEqual(live.actors.a.pos, fix.spots.H1, 'a ist gegangen');
  const out = t.act('a', 1, 'thread.hold', { target: TARGET });
  assert.equal(out.result.accepted, true);
  assert.deepEqual(collections(out.delta), ['clock/world', 'actors/a', 'thread/a', 'lastActions/a']);
  const rec = state(t).records.thread.a;
  assert.deepEqual(rec, { target: TARGET, pos: live.actors.a.pos, tick: 3 });
  assert.equal(state(t).clock.tick, 3);
  assert.deepEqual(state(t).actors.a.pos, rec.pos);
  assertAligned(t, out.delta, 'nach dem Gehen');
  assert.deepEqual(T.lightersOf(t.folded.records, t.folded.actors, SEEDS), ['a'], 'auch das Gastgerät sieht das Licht');
  // ohne offene Änderung: nur Faden und lastActions
  const again = t.act('a', 2, 'thread.hold', { target: TARGET });
  assert.deepEqual(collections(again.delta), ['thread/a', 'lastActions/a']);
  // Rückweg aus der Regel: nie actors, clock oder lastActions
  const ctx = { world: t.host.world, blocks, config: { reach: 5 }, physics, state: state(t), actor: state(t).actors.a };
  const direct = TR.threadRules['thread.hold'](ctx, { actorId: 'a', payload: { target: TARGET } });
  assert.equal(direct.flush, true);
  assert.deepEqual(direct.records.map((r) => r.collection), ['thread']);
  await t.same('Ende');
});

test('thread.release: entfernt den eigenen Faden, ohne Faden angenommen ohne Änderung, Nutzdaten nur {}', async () => {
  const fix = hofprobe();
  const t = trio(placed(hofprobeCheckpoint(fix), { a: fix.spots.H1, b: fix.spots.P1 }));
  const none = t.act('a', 1, 'thread.release', {});
  assert.equal(none.result.accepted, true);
  assert.deepEqual(collections(none.delta), ['lastActions/a'], 'ohne Faden nur lastActions');
  assert.equal(t.act('a', 2, 'thread.release', { all: true }).result.reason, 'invalid');
  assert.equal(t.act('a', 3, 'thread.hold', { target: TARGET }).result.accepted, true);
  assert.equal(t.act('b', 1, 'thread.hold', { target: TARGET }).result.accepted, true, 'beide dürfen halten');
  assert.deepEqual(T.lightersOf(state(t).records, state(t).actors, SEEDS), ['a', 'b']);
  const off = t.act('b', 2, 'thread.release', {});
  assert.deepEqual(collections(off.delta), ['thread/b', 'lastActions/b'], 'release ohne flush');
  assert.deepEqual(Object.keys(state(t).records.thread), ['a'], 'nur der eigene Faden verschwindet');
  t.act('a', 4, 'thread.release', {});
  assert.equal(state(t).records.thread, undefined, 'leere Sammlung entfällt');
  await t.same('Ende');
});

test('Pause und Neuladen ändern den Faden nicht; ein später gesetzter Block unterbricht ihn nicht; Weggehen lässt ihn erlöschen', async () => {
  const fix = hofprobe();
  const t = trio(placed(hofprobeCheckpoint(fix), { a: fix.spots.H1, b: fix.spots.P1 }));
  t.act('a', 1, 'thread.hold', { target: TARGET });
  const before = state(t);
  // Pause: Aktionen anderer, flush und Lesen bewegen die Uhr nicht
  assert.equal(t.host.sim.flush(), null);
  t.act('b', 1, 'inventory.bar', { bar: bar('block.plank') });
  assert.deepEqual(state(t).records.thread, before.records.thread);
  assert.equal(state(t).clock.tick, before.clock.tick);
  // Neuladen: Stand exportieren, neue Welt und Simulation, der Faden gilt weiter
  const saved = wire(state(t));
  const fresh = device(saved);
  const loaded = fresh.sim.readState();
  assert.deepEqual(loaded, saved, 'neue Simulation liefert denselben Stand');
  assert.equal(await hashState(loaded), await hashState(saved));
  assert.deepEqual(loaded.records.thread, fix.threadRecord);
  assert.deepEqual(T.lightersOf(loaded.records, loaded.actors, SEEDS), ['a'], 'nach dem Laden beleuchtet');
  // die Halterin steht still: Schritte ohne Eingabe lassen sie am Platz, der Faden bleibt aktiv
  let run;
  for (let i = 0; i < 40; i++) run = fresh.sim.step(1 / 20, {});
  assert.equal(T.threadActive(loaded.records.thread.a, run.actors.a.pos), true);
  const flushed = fresh.sim.flush();
  assert.ok(flushed, 'Uhr läuft weiter');
  assert.deepEqual(fresh.sim.readState().records.thread, fix.threadRecord, 'flush lässt den Datensatz unverändert');
  // ein später gesetzter Block zwischen Halterin und Ziel unterbricht den Faden nicht
  const block = fresh.sim.submitAction({ actorId: 'b', actionId: 2, kind: 'block.set', payload: { pos: [11, 1, 3], blockId: 'block.plank' } });
  assert.equal(block.result.accepted, true);
  const eye = eyeOf(fix.spots.H1, BODY);
  const dir = TARGET.map((v, i) => v - eye[i]);
  assert.ok(raycast(fresh.world, eye, dir, Math.hypot(...dir) - T.SIGHT_SLACK), 'die Sicht ist jetzt verdeckt');
  const now = fresh.sim.readState();
  assert.deepEqual(T.lightersOf(now.records, now.actors, SEEDS), ['a'], 'der Faden leuchtet weiter');
  // Weggehen: ohne Aktion erloschen, der Datensatz bleibt
  for (let i = 0; i < 10; i++) run = fresh.sim.step(1 / 20, { a: { right: 0, forward: 1, jump: false, yaw: Math.PI, pitch: 0 } });
  fresh.sim.flush();
  const gone = fresh.sim.readState();
  assert.equal(T.threadActive(gone.records.thread.a, gone.actors.a.pos), false, 'erloschen');
  assert.deepEqual(gone.records.thread, fix.threadRecord, 'der Datensatz bleibt bis zum Loslassen');
});

test('Fehlt physics.raycast, wirft thread.hold und nichts ändert sich; andere Arten laufen weiter', () => {
  const fix = hofprobe();
  const cp = placed(hofprobeCheckpoint(fix), { a: fix.spots.H1 });
  const { sim } = device(cp, RULES, { moveBody, BODY });
  const before = sim.readState();
  assert.throws(() => sim.submitAction({ actorId: 'a', actionId: 1, kind: 'thread.hold', payload: { target: TARGET } }), /raycast/);
  assert.deepEqual(sim.readState(), before, 'nichts geändert');
  assert.equal(sim.submitAction({ actorId: 'a', actionId: 1, kind: 'thread.release', payload: {} }).result.accepted, true);
});

test('Leiste und Setzen: inventory.bar nimmt Gegenstände aus ITEMS, block.set mit Saat bleibt no_material', async () => {
  const fix = hofprobe();
  const cp = placed(hofprobeCheckpoint(fix), { b: fix.spots.B });
  cp.records.inventory.b.items['item.seed.carrot'] = 3;
  const t = trio(cp);
  const ok = t.act('b', 1, 'inventory.bar', { bar: bar('item.seed.carrot', 'block.plank') });
  assert.equal(ok.result.accepted, true);
  assert.deepEqual(state(t).records.inventory.b, { items: { 'block.plank': 4, 'item.seed.carrot': 3 }, bar: bar('item.seed.carrot', 'block.plank') });
  assert.equal(t.act('a', 1, 'inventory.bar', { bar: bar('item.seed.carrot', 'block.seeds', 'block.soil') }).result.accepted, true,
    'Menge 0 auf einem Platz ist erlaubt, Blöcke der Hofprobe sind bekannt');
  let aid = 2;
  for (const wrong of [bar('item.seed.unbekannt'), bar('block.air'), bar('item.seed.carrot', 'item.seed.carrot')]) {
    assert.equal(t.act('a', aid++, 'inventory.bar', { bar: wrong }).result.reason, 'invalid', JSON.stringify(wrong));
  }
  // block.set: Saat ist kein Block. Freie Zelle neben dem Beet → no_material; belegte Zelle → occupied zuerst.
  let id = 2;
  assert.equal(t.act('b', id++, 'block.set', { pos: [4, 1, 3], blockId: 'item.seed.carrot' }).result.reason, 'no_material');
  assert.equal(t.act('b', id++, 'block.set', { pos: [2, 0, 3], blockId: 'item.seed.carrot' }).result.reason, 'occupied');
  assert.equal(t.act('b', id++, 'block.set', { pos: [4, 1, 3], blockId: 'block.seeds' }).result.reason, 'no_material', 'kein Bündel im Inventar');
  assert.equal(state(t).records.inventory.b.items['item.seed.carrot'], 3, 'Saat unverändert');
  assert.equal(t.act('b', id++, 'block.remove', { pos: [1, 0, 1] }).result.accepted, true, 'Gras bleibt abbaubar');
  await t.same('Ende');
});

test('Registrierung und Gründe wie 10.3, Reinheit von sim/thread.js', () => {
  assert.deepEqual(Object.keys(TR.threadRules), ['thread.hold', 'thread.release']);
  assert.ok(Object.isFrozen(TR.threadRules) && Object.isFrozen(baseRules));
  for (const kind of Object.keys(TR.threadRules)) assert.equal(baseRules[kind], TR.threadRules[kind], kind);
  for (const kind of ['seed.take', 'farm.till', 'farm.sow']) assert.equal(Object.hasOwn(baseRules, kind), false, `${kind} bringt F`);
  assert.deepEqual(REASONS.slice(13, 19), ['locked', 'no_sight', 'not_lit', 'own_thread', 'not_tillable', 'not_soil']);
  assert.ok(REASONS.length >= 19, 'Phase 2 hängt weitere Gründe an (technik.md 11.2, unit/2s.test.mjs)');
  assert.equal(new Set(REASONS).size, REASONS.length);
  assert.ok(Object.isFrozen(REASONS));
  for (const s of [...hofprobe().steps, ...hofprobe().locked]) if (s.expect?.reason) assert.ok(REASONS.includes(s.expect.reason), s.expect.reason);
  assert.equal(TR.knownItem, IT.knownItem);

  const dir = path.join(APPS, 'glimmer/sim');
  const src = fs.readFileSync(path.join(dir, 'thread.js'), 'utf8');
  const specs = [...src.matchAll(/^\s*(?:import|export)\s[^'"]*from\s*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.ok(specs.length >= 3);
  for (const spec of specs) assert.match(spec, /^(\.\/[\w-]+|\.\.\/content\/(thread|items))\.js$/, `thread.js importiert ${spec}`);
  assert.doesNotMatch(src, /\b(document|window|indexedDB|localStorage|fetch|Math\.random|Date\.now|performance)\b/);
  assert.doesNotMatch(src, /collection:\s*'(actors|clock|lastActions)'/, 'schreibt nie actors, clock oder lastActions');
});
