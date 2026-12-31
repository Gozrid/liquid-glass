// k21 · Zahlen der Korrekturfassung, Schritte von Inhaltsstand 5 auf 6 und Musterwelten 1.1 (technik.md 18) — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/k21.test.mjs
// Die drei Welten tal-*-1.1 hat der Code von 1.1 geschrieben (fixtures/saves/welten-1.1.make.mjs). Ein Paket, das einen Schritt baut,
// prüft ihn in seiner eigenen Prüfdatei; hier laufen die gebauten Schritte zusätzlich über alle Musterwelten, ohne Änderung an dieser Datei.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';
import { dump, fakeData, fakeDb } from '../fixtures/fake-db.mjs';

const { VERSIONS, SUPPORTED, compatible } = await import(mod('glimmer/versions.js'));
const { applyDelta, applyDeltas, hashState } = await import(mod('glimmer/state.js'));
const { decodeWorld, encodeWorld, validateWorld } = await import(mod('glimmer/save/codec.js'));
const { createWorldLibrary } = await import(mod('glimmer/save/world-store.js'));
const { CONTENT, contentOf, liftDue, openSteps } = await import(mod('glimmer/save/migrations.js'));
const { CONTENT_6 } = await import(mod('glimmer/save/content-6/index.js'));
const { liftOf, rehearseLift } = await import(mod('glimmer/save/lift.js'));
const { createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, raycast } = await import(mod('glimmer/world/collision.js'));
const { settingOf } = await import(mod('glimmer/scene/setting.js'));
const { blockTable, WORLD } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { decodeCode, MESSAGES } = await import(mod('glimmer/net/invite.js'));
const catalog = await import(mod('../catalog/spiele.js'));

const blocks = blockTable();
const codec = { blocks, validatePlace };
const load = (text) => decodeWorld(text, codec);
const validate = (state) => validateWorld(state, codec);
const read = (file) => readFileSync(new URL(`../fixtures/saves/${file}`, import.meta.url), 'utf8');
const SAMPLES = ['frueh', 'mitte', 'weit'].map((id) => ({ id, text: read(`tal-${id}-1.1.glimmertal.world`), expect: JSON.parse(read(`tal-${id}-1.1.expect.json`)) }));
const journal = (data, options) => createWorldLibrary({ db: fakeDb(data, options), validate, applyDeltas, hashState, flushEvery: 60000 });
const key = (pos) => pos.join();
const infoOf = (state) => state.records.world.info;

/** Probeschritt mit eigener Wirkung. at: Zellen, die er zu Laternen macht. */
const probe = (id, { needs = [], at = [], records = [] } = {}) => ({ id, needs, run: () => ({ blocks: at.map((pos) => ({ pos, blockId: 'block.lantern' })), records }) });
/** Freie Luftzellen hoch über dem Hof, je Schritt andere. */
const cell = (n) => [n, 40, 0];
const fails = (state, steps, what) => assert.throws(() => liftOf(state, { steps }), (err) => err.code === 'bad_step' && err.what === what, what);

test('Zahlen: App 1.2, Protokoll 11, Inhaltsstand 6, neue Welten beginnen dort', () => {
  assert.deepEqual([VERSIONS.app, VERSIONS.protocol, VERSIONS.world, VERSIONS.generator], ['1.2', 11, 1, 3]);
  assert.deepEqual(SUPPORTED.protocol, [11], '1.1 (Protokoll 10) und 1.2 spielen nicht zusammen');
  for (const old of [1, 2]) assert.ok(SUPPORTED.generator.includes(old), 'alte Welten bleiben lesbar');
  assert.equal(CONTENT, 6);
  assert.equal(WORLD.content, CONTENT);
});

test('Alt und neu im Koop: 1.1 wird vor jedem Weltdatum abgelehnt, auch am Einladungscode', async () => {
  const hello = { format: VERSIONS.world, generator: 2 };
  assert.deepEqual(compatible({ ...hello, protocol: 10 }), { ok: false, field: 'protocol', mine: [11], theirs: 10 });
  assert.equal(compatible({ ...hello, protocol: 11 }).ok, true);
  await assert.rejects(decodeCode('GLIM10-E-abcd1234-dAAAA=', { expect: 'invite' }), (err) => err.code === 'version' && err.message === MESSAGES.version);
  assert.match(MESSAGES.version, /Aktualisiert beide/);
});

test('Jeder Schritt liegt in parts und hat eine gültige, einmalige Kennung', () => {
  const app = Object.values(catalog).flat(2).find((entry) => entry?.id === 'glimmer' || /glimmer/.test(JSON.stringify(entry?.parts ?? '')));
  const parts = JSON.stringify(app.parts);
  assert.equal(app.version, VERSIONS.app);
  for (const file of ['save/lift.js', 'save/content-6/index.js', ...CONTENT_6.map(({ id }) => `save/content-6/${id}.js`)]) assert.ok(parts.includes(file), file);
  assert.equal(new Set(CONTENT_6.map(({ id }) => id)).size, CONTENT_6.length);
  for (const { id, needs, run } of CONTENT_6) {
    assert.match(id, /^[a-z0-9-]{1,32}$/);
    assert.ok(Array.isArray(needs) && (run === null || typeof run === 'function'), id);
  }
});

for (const { id, text, expect } of SAMPLES) {
  test(`Musterwelt ${id}: lädt mit dem Fingerabdruck, den 1.1 gerechnet hat`, async () => {
    const state = load(text);
    assert.equal(await hashState(state), expect.hash);
    assert.deepEqual([state.worldId, state.rev, contentOf(state), state.generator, state.blockEdits.length], [expect.worldId, expect.rev, 5, 2, expect.edits]);
    assert.equal(encodeWorld(state), text, 'unverändert geschrieben');
  });

  test(`Musterwelt ${id}: einmal gehoben, eigene Bauten gleich, beide Geräte gleich, zweites Heben ohne Wirkung`, async () => {
    const before = load(text), frozen = structuredClone(before);
    const { delta, state: after } = rehearseLift(before, { validate });
    assert.deepEqual(before, frozen, 'der Ausgangsstand bleibt unberührt');
    assert.equal(contentOf(after), CONTENT);
    assert.equal(after.rev, before.rev + 1, 'eine Revision');
    const built = CONTENT_6.filter(({ run }) => run).map((step) => step.id).sort();
    assert.deepEqual(infoOf(after).patched, built, 'alle gebauten Schritte liefen');
    // Eigene Blockänderungen samt Luft
    const now = new Map(after.blockEdits.map(({ pos, blockId }) => [key(pos), blockId]));
    for (const { pos, blockId } of before.blockEdits) assert.equal(now.get(key(pos)), blockId, `eigene Änderung bei ${pos}`);
    // Alles, was kein Schritt anfasst, ist unverändert
    assert.deepEqual([after.actors, after.clock, after.places], [before.actors, before.clock, before.places]);
    const touched = new Set(delta.records.map((r) => `${r.collection}/${r.id}`));
    for (const [collection, values] of Object.entries(before.records)) for (const [rid, value] of Object.entries(values)) {
      if (!touched.has(`${collection}/${rid}`)) assert.deepEqual(after.records[collection][rid], value, `${collection}/${rid}`);
    }
    for (const never of ['inventory', 'chest', 'ghost', 'animal', 'field', 'purse', 'look', 'blueprint', 'villageReputation']) {
      assert.ok(![...touched].some((t) => t.startsWith(`${never}/`)), `${never} gehört den Spielerinnen`);
    }
    // Der Gast spielt dasselbe Delta ein und rechnet es auch selbst gleich
    const guest = load(encodeWorld(before));
    assert.deepEqual(liftOf(guest), delta);
    assert.equal(await hashState(applyDelta(guest, JSON.parse(JSON.stringify(delta)))), await hashState(after));
    assert.equal(liftDue(after), false);
    assert.equal(liftOf(after), null);
    assert.equal(rehearseLift(after, { validate }), null);
  });
}

test('Ein Fehler im zweiten Schritt lässt nichts vom ersten übrig', () => {
  const state = load(SAMPLES[2].text), frozen = structuredClone(state);
  const steps = [probe('eins', { at: [cell(0)] }), { id: 'zwei', needs: [], run: () => { throw new Error('mittendrin'); } }, probe('drei', { at: [cell(1)] })];
  assert.throws(() => liftOf(state, { steps }), /mittendrin/);
  assert.throws(() => rehearseLift(state, { validate, steps }), (err) => err.code === 'lift_failed' && /mittendrin/.test(err.message));
  assert.deepEqual(state, frozen);
  assert.equal(contentOf(state), 5);
  // Ergebnis, das der Weltprüfung nicht standhält, fällt schon in der Probe auf
  const broken = [probe('kaputt', { records: [{ collection: 'purse', id: 'main', value: { coins: -5 } }] })];
  assert.throws(() => rehearseLift(state, { validate: () => { throw new Error('ungültig'); }, steps: broken }), { code: 'lift_failed' });
});

test('Vertrag: fremde Zellen, unbekannte Blöcke, doppelte Schreiber und world.info brechen alles ab', () => {
  const state = load(SAMPLES[1].text);
  const own = state.blockEdits[0].pos;
  fails(state, [probe('a', { at: [own] })], 'own_build');
  fails(state, [probe('a', { at: [[0, 9999, 0]] })], 'cell');
  fails(state, [probe('a', { at: [[0.5, 40, 0]] })], 'cell');
  fails(state, [{ id: 'a', needs: [], run: () => ({ blocks: [{ pos: cell(0), blockId: 'block.gibtsnicht' }] }) }], 'block');
  fails(state, [probe('a', { at: [cell(0)] }), probe('b', { at: [cell(0)] })], 'twice');
  const rec = { collection: 'story', id: 'prolog', value: { step: 'frei', done: [] } };
  fails(state, [probe('a', { records: [rec] }), probe('b', { records: [rec] })], 'twice');
  fails(state, [probe('a', { records: [{ collection: 'world', id: 'info', value: {} }] })], 'reserved');
  fails(state, [probe('a', { records: [{ collection: 'story', id: 'prolog' }] })], 'record');
  fails(state, [{ id: 'a', needs: [], run: () => ({ zellen: [] }) }], 'shape');
});

test('Die Probe prüft, was die Partie prüft: actors, clock, lastActions und unreine Daten fallen schon dort durch', () => {
  const state = load(SAMPLES[1].text), before = structuredClone(state);
  const [id, actor] = Object.entries(state.actors)[0];
  const refused = [['actors', id, { ...actor, pos: [actor.pos[0], actor.pos[1] + 1, actor.pos[2]] }], ['clock', 'world', { tick: state.clock.tick + 20 }],
    ['lastActions', id, { actionId: 9999, accepted: true, reason: null, rev: state.rev }]];
  for (const [collection, rid, value] of refused) {
    const steps = [probe('a', { records: [{ collection, id: rid, value }] })];
    fails(state, steps, 'reserved');
    assert.throws(() => rehearseLift(state, { validate, steps }), (err) => err.code === 'lift_failed' && err.cause.what === 'reserved', collection);
  }
  const record = (value, collection = 'story', rid = 'probe') => [probe('a', { records: [{ collection, id: rid, value }] })];
  for (const value of [{ n: NaN }, { n: Infinity }, { n: undefined }, { n: new Date(0) }, { n: () => 1 }, { n: [undefined] }]) fails(state, record(value), 'record');
  for (const [collection, rid] of [['', 'x'], ['story', ''], ['constructor', 'x'], ['story', '__proto__']]) fails(state, record({ n: 1 }, collection, rid), 'record');
  fails(state, [{ id: 'a', needs: [], run: async () => ({ blocks: [] }) }], 'shape');
  assert.deepEqual(state, before);
});

test('Das geprobte Delta ergibt in der Simulation der Partie auf beiden Geräten denselben Stand wie die Probe', async () => {
  for (const { text } of SAMPLES) {
    const state = load(text);
    const steps = [probe('a', { at: [cell(0)], records: [{ collection: 'story', id: 'probe', value: { step: 'x', done: [], n: -0 } }] })];
    const { delta, state: after } = rehearseLift(state, { validate, steps });
    assert.equal(delta.cause, 'sys.content');
    for (const sent of [delta, JSON.parse(JSON.stringify(delta))]) {
      const { places } = settingOf(state);
      const sim = createSimulation({ world: createWorld({ meta: state, places, blocks, edits: state.blockEdits }), state, blocks, physics: { moveBody, BODY, raycast } });
      assert.equal(sim.applyDelta(sent).applied, true);
      assert.equal(await hashState(sim.readState()), await hashState(after));
    }
  }
});

test('Nur lesen ist erzwungen: Jeder direkte Schreibzugriff auf ctx bricht die Probe ab, der Stand bleibt gleich', () => {
  const state = load(SAMPLES[0].text), before = structuredClone(state);
  const writes = {
    'Datensatz in der Tiefe': (ctx) => { ctx.state.records.story.prolog.step = 'saat'; },
    'Liste im Datensatz': (ctx) => { ctx.state.records.story.prolog.done.push('x'); },
    'neue Sammlung': (ctx) => { ctx.state.records.neu = {}; },
    'Figur': (ctx) => { Object.values(ctx.state.actors)[0].pos[1] += 1; },
    'Uhr': (ctx) => { ctx.state.clock.tick += 1; },
    'Blockänderungen sortieren': (ctx) => { ctx.state.blockEdits.sort(() => -1); },
    'Bauplan': (ctx) => { ctx.placeOf('lindhain').place.anchors[0].pos[0] += 1; },
    'Ursprung': (ctx) => { ctx.placeOf('lindhain').origin[0] += 1; },
    'Blocktabelle': (ctx) => { ctx.blocks.list[1].solid = false; },
    'ctx selbst': (ctx) => { ctx.edited = () => false; },
    'Datensatz eines früheren Schritts': (ctx) => { ctx.state.records.story.probe.step = 'y'; },
  };
  const earlier = probe('a', { records: [{ collection: 'story', id: 'probe', value: { step: 'x', done: [] } }] });
  for (const [what, write] of Object.entries(writes)) {
    const steps = [earlier, { id: 'b', needs: [], run: (ctx) => { write(ctx); return null; } }];
    assert.throws(() => rehearseLift(state, { validate, steps }), (err) => err.code === 'lift_failed' && err.cause instanceof TypeError, what);
    assert.deepEqual(state, before, what);
  }
  // Der erlaubte Weg: den Datensatz neu bauen und zurückgeben
  const right = [{ id: 'b', needs: [], run: (ctx) => ({ records: [{ collection: 'story', id: 'prolog', value: { ...ctx.state.records.story.prolog, step: 'saat' } }] }) }];
  assert.equal(rehearseLift(state, { validate, steps: right }).state.records.story.prolog.step, 'saat');
  assert.deepEqual(state, before);
});

test('Unabhängige Schritte: jede Reihenfolge ergibt dieselbe Welt, spätere sehen frühere', async () => {
  const state = load(SAMPLES[2].text);
  const steps = [probe('a', { at: [cell(0)] }), probe('b', { at: [cell(1)] }), probe('c', { records: [{ collection: 'story', id: 'probe', value: { step: 'x', done: [] } }] })];
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const hashes = await Promise.all(orders.map((o) => hashState(applyDelta(state, liftOf(state, { steps: o.map((i) => steps[i]) })))));
  assert.equal(new Set(hashes).size, 1);
  let saw = null;
  liftOf(state, { steps: [steps[0], steps[2], { id: 'd', needs: [], run: (ctx) => { saw = [ctx.getBlock(...cell(0)), ctx.state.records.story.probe?.step, ctx.edited(...cell(0)), ctx.placeOf('lindhain')?.place.id, ctx.figures.length]; return null; } }] });
  assert.deepEqual(saw, ['block.lantern', 'x', false, 'lindhain', 2]);
});

test('Nachzügler: ein später gebauter Schritt läuft in gehobenen Welten genau einmal nach, in neuen nie', () => {
  const state = load(SAMPLES[0].text);
  const a = probe('a', { at: [cell(0)] }), late = { id: 'b', needs: [], run: null }, b = probe('b', { at: [cell(1)] });
  const first = applyDelta(state, liftOf(state, { steps: [a, late] }));
  assert.deepEqual(infoOf(first).patched, ['a'], 'ungebaute Schritte bleiben offen');
  assert.equal(liftOf(first, { steps: [a, late] }), null);
  const delta = liftOf(first, { steps: [a, b] });
  assert.deepEqual(delta.blocks.map(({ pos }) => pos), [cell(1)], 'nur der neue Schritt');
  const second = applyDelta(first, delta);
  assert.deepEqual([contentOf(second), infoOf(second).patched], [6, ['a', 'b']]);
  assert.equal(liftOf(second, { steps: [a, b] }), null);
  // Eine neue Welt trägt content 6 ohne patched: Sie hat alles schon aus dem Code
  const fresh = structuredClone(state); infoOf(fresh).content = 6;
  assert.deepEqual(openSteps(fresh, [a, b]), []);
  assert.equal(liftOf(fresh, { steps: [a, b] }), null);
});

test('Fehlt der Ort eines Schritts, wartet er, die übrigen laufen', () => {
  const state = load(SAMPLES[0].text);
  const steps = [probe('da', { needs: ['lindhain'], at: [cell(0)] }), probe('fern', { needs: ['mondkrater'], at: [cell(1)] })];
  const after = applyDelta(state, liftOf(state, { steps }));
  assert.deepEqual(infoOf(after).patched, ['da']);
  assert.deepEqual(openSteps(after, steps).map(({ id }) => id), ['fern']);
  assert.equal(liftOf(after, { steps }), null, 'kein leeres Delta bei jedem Öffnen');
});

test('Sicherung: Kopie des alten Stands, kein Duplikat, Original unberührt, Abbruch danach schadet nicht', async () => {
  const { text, expect } = SAMPLES[2];
  const data = fakeData();
  const lib = journal(data);
  const { worldId } = await lib.importWorld(text);
  const store = await lib.open(worldId);
  const copy = await store.backup();
  assert.match(copy.worldId, /^v-/);
  assert.match(copy.name, /\(vor dem Update\)$/);
  assert.ok(copy.name.length <= 40, copy.name);
  assert.equal((await store.backup()).worldId, copy.worldId);
  assert.equal((await lib.list()).length, 2, 'dieselbe Kopie, keine zweite');
  assert.equal(await hashState(await store.exportState()), expect.hash);
  await lib.close();                                                     // Strom weg zwischen Sicherung und Umstellung
  const next = journal(data);
  const again = await (await next.open(worldId)).exportState();
  assert.equal(await hashState(again), expect.hash);
  assert.equal(liftDue(again), true, 'die Umstellung holt der nächste Start nach');
  // Die Kopie ist der alte Stand unter eigenem Namen und lässt sich wieder heben
  const kept = load(await next.exportWorld(copy.worldId));
  assert.deepEqual(kept.blockEdits, again.blockEdits);
  assert.deepEqual({ ...kept.records, world: null }, { ...again.records, world: null });
  assert.equal(contentOf(kept), 5);
  assert.ok(rehearseLift(kept, { validate }));
  await next.close();
});

test('Wer eine Sicherung weiterspielt, bekommt einen eigenen Namen: Namen bleiben einmalig, die Sicherung erkennbar', async () => {
  const lib = journal(fakeData());
  const { worldId } = await lib.importWorld(SAMPLES[0].text);
  const names = async () => (await lib.list()).map((w) => w.name).sort();
  /** Wie die Sitzung: Namen holen, Kopie anlegen, heben, schreiben. */
  const liftWorld = async (id) => {
    const store = await lib.open(id);
    const name = await store.liftedName();
    const saved = await store.backup();
    const { state } = rehearseLift(await store.exportState(), { validate, name });
    await store.put(state);
    await store.close();
    return { name, saved, state };
  };
  const first = await liftWorld(worldId);
  assert.equal(first.name, null, 'eine gewöhnliche Welt behält ihren Namen');
  assert.deepEqual(await names(), ['Früher Abend', 'Früher Abend (vor dem Update)']);
  // Abbruch zwischen Kopie und Umstellung: schon jetzt keine zwei gleichen Namen, und der nächste Versuch nimmt dieselbe Kopie
  const stopped = await lib.open(first.saved.worldId);
  const again = await stopped.backup();
  await stopped.close();
  assert.deepEqual(await names(), ['Früher Abend', 'Früher Abend (vor dem Update 2)', 'Früher Abend (vor dem Update)']);
  const second = await liftWorld(first.saved.worldId);
  assert.equal(second.saved.worldId, again.worldId);
  assert.deepEqual([contentOf(second.state), second.state.records.world.info.name], [CONTENT, 'Früher Abend (weitergespielt)']);
  assert.deepEqual(await names(), ['Früher Abend', 'Früher Abend (vor dem Update 2)', 'Früher Abend (weitergespielt)']);
  const third = await liftWorld(second.saved.worldId);
  assert.equal(third.name, 'Früher Abend (weitergespielt 2)');
  for (const w of await lib.list()) assert.equal(contentOf(load(await lib.exportWorld(w.worldId))) < CONTENT, /\(vor dem Update/.test(w.name), w.name);
  assert.equal(new Set(await names()).size, 4);
  await lib.close();
});

test('Lange Namen: Kopien zweier Welten mit gleichem Anfang heißen verschieden, höchstens 40 Zeichen', async () => {
  const lib = journal(fakeData());
  const base = load(SAMPLES[0].text);
  const names = [];
  for (const [i, end] of ['eins', 'zwei'].entries()) {
    const state = structuredClone(base);
    state.worldId = `w-lang${i}`;
    infoOf(state).name = `Unser langer gemeinsamer Name 🌙🌙 ${end}`;
    const store = await lib.create(state, { actorId: null });
    names.push((await store.backup()).name);
  }
  assert.equal(new Set(names).size, 2);
  for (const name of names) assert.ok(name.length <= 40 && /\(vor dem Update( 2)?\)$/.test(name) && name.isWellFormed(), name);
  await lib.close();
});

test('Schreiben scheitert mitten in Sicherung oder Umstellung: alter Stand Byte für Byte, der nächste Start holt es nach', async () => {
  const { text, expect } = SAMPLES[1];
  const data = fakeData();
  let full = false;                                                      // der Weltdatensatz kommt als Letztes, nach Schnappschuss und Journal
  const lib = journal(data, { fail: (store, op) => full && store === 'worlds' && op === 'put' });
  const { worldId } = await lib.importWorld(text);
  const store = await lib.open(worldId);
  const untouched = dump(data);
  full = true;
  await assert.rejects(store.backup());
  assert.equal(dump(data), untouched, 'keine halbe Kopie');
  store.append(liftOf(await store.exportState()));
  await store.flush().catch(() => {});
  assert.equal(dump(data), untouched, 'keine halbe Umstellung');
  const old = await (await journal(data).open(worldId)).exportState();
  assert.equal(await hashState(old), expect.hash);
  full = false;
  await store.flush();
  await lib.close();
  const next = journal(data);
  const state = await (await next.open(worldId)).exportState();
  assert.deepEqual([contentOf(state), state.rev], [6, expect.rev + 1]);
  await next.close();
});
