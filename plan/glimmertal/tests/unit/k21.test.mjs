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
