// 1P · Welt dauerhaft speichern — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/1p.test.mjs
// save/codec.js (Hülle, Prüfung fremder Stände, Fingerabdruck), save/migrations.js (Mechanik mit Beispielmigration),
// Musterwelt fixtures/saves/world-v1.glimmertal.world, Fassung 2 in save/db.js und save/world-store.js gegen eine
// Ersatz-Datenbank mit der tx-Schnittstelle aus db.js und dem Schlüsselvergleich von IndexedDB (Prüfreihe store-contract.mjs,
// Konflikt, Abbruch, Verdichtung). Maßgeblich für den Speicher bleibt der Browserlauf browser/1p.mjs auf IndexedDB.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mod } from '../lib.mjs';
import { FIXTURES } from '../fixtures/index.mjs';
import { fakeIdb } from '../fixtures/fake-idb.mjs';
import { fakeLocks } from '../fixtures/fake-locks.mjs';

// ---------- Ersatz-Datenbank mit der tx-Schnittstelle aus db.js ----------
// Schlüsselvergleich wie IndexedDB (Zahl < Text < Liste, Listen elementweise), IDBKeyRange.bound, Transaktionen laufen
// nacheinander auf einer Kopie und gelten nur bei Erfolg. Zwei fakeDb(data) auf denselben Daten sind zwei Verbindungen.
const rank = (v) => (Array.isArray(v) ? 3 : typeof v === 'string' ? 2 : 1);
function cmp(a, b) {
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (Array.isArray(a)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; }
    return a.length - b.length;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}
globalThis.IDBKeyRange ??= { bound: (lower, upper) => ({ lower, upper }) };
const isRange = (q) => q && typeof q === 'object' && !Array.isArray(q) && 'lower' in q;
const KEYS = { worlds: 'worldId', snapshots: ['worldId', 'rev', 'hash'], events: ['worldId', 'rev'] };
const keyOf = (store, v) => (Array.isArray(KEYS[store]) ? KEYS[store].map((k) => v[k]) : v[KEYS[store]]);
const dbError = (code, message) => Object.assign(new Error(message), { name: 'GlimmerDbError', code });
const fakeData = () => ({ stores: Object.fromEntries(Object.keys(KEYS).map((s) => [s, new Map()])), lock: Promise.resolve() });
function fakeDb(data) {
  return {
    tx(stores, mode, fn) {
      const run = async () => {
        const work = Object.fromEntries(Object.entries(data.stores).map(([s, m]) => [s, new Map(m)]));
        let aborted = false;
        const match = (s, q) => [...work[s].values()]
          .filter((v) => q === undefined || (isRange(q) ? cmp(q.lower, keyOf(s, v)) <= 0 && cmp(keyOf(s, v), q.upper) <= 0 : cmp(q, keyOf(s, v)) === 0))
          .sort((a, b) => cmp(keyOf(s, a), keyOf(s, b)));
        const writable = () => { if (mode !== 'readwrite') throw dbError('bad_request', 'readonly'); };
        const t = {
          get: async (s, k) => structuredClone(work[s].get(JSON.stringify(k))),
          getAll: async (s, q) => structuredClone(match(s, q)),
          getAllKeys: async (s, q) => match(s, q).map((v) => keyOf(s, v)),
          count: async (s, q) => match(s, q).length,
          put: async (s, v) => { writable(); work[s].set(JSON.stringify(keyOf(s, v)), structuredClone(v)); },
          delete: async (s, q) => { writable(); for (const v of match(s, q)) work[s].delete(JSON.stringify(keyOf(s, v))); },
          abort: () => { aborted = true; },
        };
        const out = await fn(t);
        if (aborted) throw dbError('aborted', 'Transaktion abgebrochen, nichts übernommen');
        if (mode === 'readwrite') Object.assign(data.stores, work);
        return out;
      };
      const p = data.lock.then(run);
      data.lock = p.catch(() => {});
      return p;
    },
  };
}

const S = await import(mod('glimmer/state.js'));
const { WORLD, worldPlaces, blockTable } = await import(mod('glimmer/content/catalog.js'));
const L = await import(mod('glimmer/content/looks.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { VERSIONS, SUPPORTED } = await import(mod('glimmer/versions.js'));
const C = await import(mod('glimmer/save/codec.js'));
const M = await import(mod('glimmer/save/migrations.js'));
const { UPGRADES, openDb, openLasting } = await import(mod('glimmer/save/db.js'));
const { createWorldLibrary, StoreError } = await import(mod('glimmer/save/world-store.js'));
const { storeCases, sampleDeltas } = await import('../fixtures/store-contract.mjs');

const blocks = blockTable();
const opts = { blocks, validatePlace };
const validate = (cp) => C.validateWorld(cp, opts);
const fresh = (name) => S.newWorld({ seed: 7, generator: WORLD.generator, bounds: WORLD.bounds, places: worldPlaces(), startItems: { 'block.plank': 100 }, name,
  bar: ['block.plank', null, null, null, null, null, null, null, null], looks: L.DEFAULT_LOOKS });
const built = (n = 30) => { const cp = fresh('Hof'); return S.applyDeltas(cp, sampleDeltas(cp, n)); };
/** Fehler mit field und reason erwarten. */
const rejects = (fn, field, reason) => assert.throws(fn, (e) => e.name === 'WorldError' && e.field === field && e.reason === reason && e.code === reason, `${field}/${reason}`);
const patch = (cp, f) => { const c = structuredClone(cp); f(c); return c; };
const canonSorted = (v) => (Array.isArray(v) ? v.map(canonSorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonSorted(v[k])])) : v);

// ---------- codec.js ----------
test('codec: Hülle schreiben und lesen, gleicher Fingerabdruck, gleicher Text', async () => {
  const cp = built();
  const text = C.encodeWorld(cp);
  assert.equal(C.WORLD_FILE, 'glimmertal.world');
  assert.ok(text.startsWith('{"type":"glimmertal.world","format":1,"world":{') && text.endsWith('}\n'));
  const back = C.decodeWorld(text, opts);
  assert.deepEqual(back, cp);
  assert.equal(await S.hashState(back), await S.hashState(cp));
  assert.equal(C.encodeWorld(back), text, 'gleicher Stand, gleicher Text');
  assert.equal(C.encodeWorld(canonSorted(cp)), text, 'Schlüsselreihenfolge ändert den Text nicht');
  const seen = [];
  assert.deepEqual(C.decodeWorld(text, { validate: (w) => { seen.push(w.worldId); return w; } }), cp, 'eigene Prüfung über validate');
  assert.deepEqual(seen, [cp.worldId]);
});

test('codec: validateWorld liefert eine unabhängige Kopie mit gleichem Fingerabdruck', async () => {
  for (const cp of [fresh('Neu'), built(60), canonSorted(built(9))]) {
    const v = C.validateWorld(cp, opts);
    assert.notEqual(v, cp);
    assert.equal(await S.hashState(v), await S.hashState(cp));
    v.blockEdits.push({ pos: [0, 0, 0], blockId: 'block.stone' });
    v.places[0].place.cells.length = 0;
    assert.equal(await S.hashState(C.validateWorld(cp, opts)), await S.hashState(cp), 'Original unverändert');
  }
  const kept = built(12);
  assert.equal(JSON.stringify(C.validateWorld(kept, opts)), JSON.stringify(kept), 'Reihenfolge der Schlüssel bleibt');
});

test('codec: kanonische Form – blockEdits sortiert, −0 als 0', async () => {
  const cp = built(30);
  const messy = patch(cp, (c) => { c.blockEdits.reverse(); c.blockEdits[0].pos[2] = c.blockEdits[0].pos[2] || -0; });
  const v = C.validateWorld(messy, opts);
  assert.deepEqual(v.blockEdits, cp.blockEdits);
  assert.ok(v.blockEdits.every((e) => e.pos.every((n) => !Object.is(n, -0))));
  assert.equal(await S.hashState(v), await S.hashState(cp));
});

test('codec: fremde und kaputte Dateien nennen Feld und Grund', () => {
  const cp = built(6);
  const file = (world, extra = {}) => JSON.stringify({ type: 'glimmertal.world', format: world.format, world, ...extra });
  const dec = (text) => () => C.decodeWorld(text, opts);
  rejects(dec('kein json'), 'file', 'bad_json');
  rejects(dec('[1,2]'), 'file', 'not_world_file');
  rejects(dec('{"kein":"hof"}'), 'type', 'not_world_file');
  rejects(dec(JSON.stringify({ type: 'glimmertal.place', format: 1, place: {} })), 'type', 'not_world_file');
  rejects(dec(JSON.stringify(cp)), 'type', 'not_world_file');
  rejects(dec(JSON.stringify({ type: 'glimmertal.world', format: 1 })), 'world', 'not_object');
  rejects(dec(file(cp, { format: 2 })), 'format', 'format_mismatch');
  rejects(dec(file({ ...cp, format: 2 })), 'format', 'too_new');
  rejects(dec(file({ ...cp, format: 0 })), 'format', 'unsupported_format');
  rejects(dec(file(patch(cp, (c) => { c.blockEdits[0].blockId = 'block.glas'; }))), 'blockEdits[0].blockId', 'unknown_block');
  rejects(dec(file(patch(cp, (c) => { c.places[0].place.palette[1] = 'block.glas'; }))), 'places[0].place.palette[1]', 'unknown_block');
  rejects(dec(file(patch(cp, (c) => { c.places[0].place.anchors[0].kind = 'tor'; }))), 'places[0].place.anchors[0].kind', 'unknown_kind');
  try { C.decodeWorld(file(patch(cp, (c) => { c.blockEdits[0].blockId = 'block.glas'; })), opts); } catch (e) { assert.equal(e.blockId, 'block.glas'); }
  try { C.decodeWorld(file({ ...cp, format: 3 }), opts); } catch (e) { assert.equal(e.theirs, 3); }
});

test('codec: validateWorld prüft jedes Feld', () => {
  const cp = built(9);
  const [a, b] = Object.keys(cp.actors);
  const bad = (f, field, reason) => rejects(() => C.validateWorld(patch(cp, f), opts), field, reason);
  rejects(() => C.validateWorld(null, opts), 'world', 'not_object');
  rejects(() => C.validateWorld([], opts), 'world', 'not_object');
  bad((c) => { c.format = 2; }, 'format', 'too_new');
  bad((c) => { c.format = '1'; }, 'format', 'unsupported_format');
  bad((c) => { delete c.clock; }, 'clock', 'missing_field');
  bad((c) => { c.extra = 1; }, 'extra', 'unknown_field');
  bad((c) => { c.generator = 9; }, 'generator', 'unsupported_generator');
  bad((c) => { c.worldId = 'w x'; }, 'worldId', 'bad_id');
  bad((c) => { c.seed = -1; }, 'seed', 'bad_seed');
  bad((c) => { c.bounds.max[1] = c.bounds.min[1]; }, 'bounds', 'bad_bounds');
  bad((c) => { c.bounds.extra = 1; }, 'bounds', 'bad_bounds');
  bad((c) => { c.rev = 1.5; }, 'rev', 'bad_rev');
  bad((c) => { c.places = {}; }, 'places', 'bad_place');
  bad((c) => { c.places[0].origin = [0, 0]; }, 'places[0].origin', 'bad_place');
  bad((c) => { c.places.push(structuredClone(c.places[0])); }, `places[${cp.places.length}].place.id`, 'duplicate_place');   // die Welt hat Hof und Stollen
  bad((c) => { c.places[0].place.format = 2; }, 'places[0].place.format', 'unsupported_format');
  bad((c) => { c.blockEdits[0].pos = [0.5, 1, 2]; }, 'blockEdits[0]', 'bad_edit');
  bad((c) => { c.blockEdits[0].extra = 1; }, 'blockEdits[0]', 'bad_edit');
  bad((c) => { c.blockEdits[0].pos = [96, 20, 0]; }, 'blockEdits[0].pos', 'out_of_bounds');
  bad((c) => { c.blockEdits.push(structuredClone(c.blockEdits[0])); }, `blockEdits[${cp.blockEdits.length}].pos`, 'duplicate_pos');
  bad((c) => { delete c.actors[b]; }, 'actors', 'actor_count');
  bad((c) => { c.actors.p3 = { ...c.actors[a], id: 'p3' }; }, 'actors', 'actor_count');
  bad((c) => { c.actors[a].id = 'x'; }, `actors.${a}.id`, 'bad_actor');
  bad((c) => { c.actors[b].slot = 1; }, `actors.${b}.slot`, 'bad_actor');
  bad((c) => { c.actors[a].pos = [0, null, 0]; }, `actors.${a}.pos`, 'bad_actor');
  bad((c) => { c.actors[a].held = 'block.plank'; }, `actors.${a}`, 'bad_actor');
  bad((c) => { c.clock = { tick: -1 }; }, 'clock', 'bad_clock');
  bad((c) => { c.records = []; }, 'records', 'bad_records');
  bad((c) => { c.records.note = 5; }, 'records.note', 'bad_records');
  bad((c) => { c.records.note = { x: null }; }, 'records.note.x', 'bad_record');
  bad((c) => { c.records.inventory[a].items['block.plank'] = -1; }, `records.inventory.${a}.items.block.plank`, 'bad_record');
  bad((c) => { c.records.inventory[a].bar = ['block.plank']; }, `records.inventory.${a}.bar`, 'bad_record');
  bad((c) => { c.records.inventory[a].hand = 1; }, `records.inventory.${a}`, 'bad_record');
  bad((c) => { c.records.world.info.name = ''; }, 'records.world.info', 'bad_record');
  bad((c) => { c.records.world.info.name = 'x'.repeat(41); }, 'records.world.info', 'bad_record');
  bad((c) => { c.lastActions.fremd = { actionId: 1, accepted: true, reason: null, rev: 1 }; }, 'lastActions.fremd', 'bad_last_action');
  bad((c) => { c.lastActions[a] = { actionId: 1, accepted: 'ja', reason: null, rev: 1 }; }, `lastActions.${a}`, 'bad_last_action');
  bad((c) => { c.lastActions[a] = { actionId: 1, accepted: true, reason: null }; }, `lastActions.${a}`, 'bad_last_action');
  assert.throws(() => C.validateWorld(cp, { blocks }), TypeError, 'ohne validatePlace');
  assert.ok(C.WORLD_REASONS.includes('unknown_block') && Object.isFrozen(C.WORLD_REASONS));
});

test('codec: unmögliche Grenzen, Namen und Zähler werden abgelehnt (S11)', () => {
  const cp = built(9);
  const [a] = Object.keys(cp.actors);
  const bad = (f, field, reason) => rejects(() => C.validateWorld(patch(cp, f), opts), field, reason);
  const good = (f) => assert.ok(C.validateWorld(patch(cp, f), opts));
  // Grenzen: jede Koordinate −512 bis 512, höchstens 128 Höhe
  bad((c) => { c.bounds = { min: [-1e6, 0, -1e6], max: [1e6, 64, 1e6] }; }, 'bounds', 'bad_bounds');
  bad((c) => { c.bounds.max[0] = 513; }, 'bounds', 'bad_bounds');
  bad((c) => { c.bounds.min[2] = -513; }, 'bounds', 'bad_bounds');
  bad((c) => { c.bounds.min[1] = 0; c.bounds.max[1] = 129; }, 'bounds', 'bad_bounds');
  good((c) => { c.bounds = { min: [-512, 0, -512], max: [512, 128, 512] }; });
  // Namen aus Object.prototype, wie sie JSON.parse aus einer Datei liest
  const raw = (text) => JSON.parse(JSON.stringify(cp).replace('"records":{', `"records":{${text},`));
  rejects(() => C.validateWorld(raw('"__proto__":{"gift":{"a":1}}'), opts), 'records.__proto__', 'bad_records');
  rejects(() => C.validateWorld(raw('"constructor":{"gift":{"a":1}}'), opts), 'records.constructor', 'bad_records');
  rejects(() => C.validateWorld(raw('"mark":{"__proto__":{"a":1}}'), opts), 'records.mark.__proto__', 'bad_record');
  rejects(() => C.validateWorld(raw('"mark":{"toString":{"a":1}}'), opts), 'records.mark.toString', 'bad_record');
  bad((c) => { c.actors.constructor = { ...c.actors[a], id: 'constructor' }; delete c.actors[a]; }, 'actors.constructor.id', 'bad_actor');
  // Jeder Datensatz ist ein Objekt
  for (const v of [5, 'x', true, [1]]) bad((c) => { c.records.mark = { x: v }; }, 'records.mark.x', 'bad_record');
  // Fünf Zähler
  for (const name of ['calendar', 'farmday', 'tradeday']) {
    for (const day of [0, -5, 1.5, 'x', null, undefined]) bad((c) => { c.records[name] = { main: { day } }; }, `records.${name}.main`, 'bad_record');
    good((c) => { c.records[name] = { main: { day: 1 } }; });
  }
  for (const coins of [-1, 0.5, 'viel', null]) bad((c) => { c.records.purse = { main: { coins } }; }, 'records.purse.main', 'bad_record');
  good((c) => { c.records.purse = { main: { coins: 0 } }; });
  for (const v of [{ value: -1, max: 100 }, { value: 'müde', max: 100 }, { value: 5, max: 0 }, { value: 5 }, {}]) bad((c) => { c.records.energy = { [a]: v }; }, `records.energy.${a}`, 'bad_record');
  good((c) => { c.records.energy = { [a]: { value: 0, max: 100 } }; });
  // Die übrigen Sammlungen prüft das Spiel beim Lesen, auch die der Szenen aus 1.1
  good((c) => {
    c.records.story = { finale: { step: 'gibtsnicht' } };
    c.records.scene = { meta: { run: 3, known: ['prolog.ankunft'] }, main: { id: 'prolog.ankunft', run: 3, beat: 0, who: [a], there: [], next: [], skip: [] } };
    c.records.sceneSeen = { 'prolog.ankunft': { day: 1, how: 'gespielt' }, umarmung: { day: 2, how: 'aus' } };
  });
});

test('applyDeltas: verbotene Namen brechen ab, Object.prototype bleibt leer (S11)', () => {
  const cp = built(3);
  const clean = Object.getOwnPropertyNames(Object.prototype).sort();
  for (const [collection, id] of [['__proto__', 'verseucht'], ['constructor', 'x'], ['mark', '__proto__'], ['actors', '__proto__'], ['lastActions', 'toString']]) {
    const delta = JSON.parse(JSON.stringify({ worldId: cp.worldId, prevRev: cp.rev, rev: cp.rev + 1, records: [{ collection, id, value: { a: 1 } }] }));
    assert.throws(() => S.applyDeltas(cp, [delta]), /verbotene/, `${collection}/${id}`);
  }
  assert.deepEqual(Object.getOwnPropertyNames(Object.prototype).sort(), clean);
  assert.equal({}.verseucht, undefined);
});

// ---------- migrations.js ----------
test('migrations: Format 1 ohne Schritte, gleiche Fassung liefert eine Kopie', () => {
  assert.deepEqual([...M.MIGRATIONS], []);
  assert.ok(Object.isFrozen(M.MIGRATIONS));
  assert.equal(VERSIONS.world, 1);
  assert.deepEqual([...SUPPORTED.world], [1]);
  const cp = built(5);
  const out = M.migrateWorld(cp);
  assert.deepEqual(out, cp);
  assert.notEqual(out, cp);
  assert.equal(C.WorldError, M.WorldError, 'codec.js exportiert dieselbe Fehlerklasse');
});

test('migrations: Beispielmigration 1 → 2 schreibt eine Kopie, das Original bleibt', () => {
  const cp = built(5);
  const before = JSON.stringify(cp);
  const sample = [];
  sample[1] = (s) => { s.format = 2; s.records.world.info.name += ' (gehoben)'; s.blockEdits.length = 0; return s; };
  const up = M.migrateWorld(cp, 2, sample);
  assert.equal(up.format, 2);
  assert.equal(up.records.world.info.name, 'Hof (gehoben)');
  assert.deepEqual(up.blockEdits, []);
  assert.equal(JSON.stringify(cp), before, 'Original unverändert');
  // Kette über zwei Schritte
  sample[2] = (s) => ({ ...s, format: 3, clock: { tick: s.clock.tick + 1 } });
  assert.equal(M.migrateWorld(cp, 3, sample).clock.tick, cp.clock.tick + 1);
  // Fehlerfälle
  const fails = (fn, reason, theirs) => assert.throws(fn, (e) => e instanceof M.WorldError && e.field === 'format' && e.reason === reason && (theirs === undefined || e.theirs === theirs), reason);
  fails(() => M.migrateWorld({ ...cp, format: 2 }), 'too_new', 2);
  fails(() => M.migrateWorld({ ...cp, format: 0 }), 'unsupported_format', 0);
  fails(() => M.migrateWorld({ ...cp, format: 'eins' }), 'unsupported_format', 'eins');
  fails(() => M.migrateWorld({ ...cp, format: undefined }), 'unsupported_format', null);
  fails(() => M.migrateWorld(cp, 2), 'unsupported_format', 1);
  fails(() => M.migrateWorld(cp, 2, [, (s) => ({ ...s, format: 7 })]), 'bad_migration');
  assert.throws(() => M.migrateWorld(null), (e) => e.reason === 'not_object');
  assert.throws(() => M.migrateWorld(cp, 0), TypeError);
});

// ---------- Musterwelt ----------
test('Musterwelt world-v1: lädt, besteht die Prüfung und hat den erwarteten Fingerabdruck', async () => {
  const expect = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'saves/world-v1.expect.json'), 'utf8'));
  const text = fs.readFileSync(path.join(FIXTURES, 'saves', expect.file), 'utf8');
  const world = C.decodeWorld(text, opts);
  assert.equal(await S.hashState(world), expect.hash);
  assert.deepEqual([world.format, world.generator, world.worldId, world.rev, S.worldName(world), world.blockEdits.length], [expect.format, expect.generator, expect.worldId, expect.rev, expect.name, expect.blockEdits]);
  assert.deepEqual(Object.keys(world.actors), expect.actors);
  assert.deepEqual(Object.keys(world.records), expect.records);
  assert.equal(C.encodeWorld(world), text, 'Rundlauf ergibt dieselbe Datei');
});

test('Alle Musterwelten laden mit unverändertem Stand (S11)', () => {
  const files = fs.readdirSync(path.join(FIXTURES, 'saves')).filter((f) => f.endsWith('.glimmertal.world'));
  assert.ok(files.length >= 8, `${files.length} Musterwelten`);
  for (const file of files) {
    const text = fs.readFileSync(path.join(FIXTURES, 'saves', file), 'utf8');
    assert.equal(C.encodeWorld(C.decodeWorld(text, opts)), C.encodeWorld(JSON.parse(text).world), file);
  }
});

// ---------- db.js Fassung 2 ----------
test('db.js: Fassung 2 hängt worlds, snapshots und events an', () => {
  assert.equal(UPGRADES.length, 2);
  const created = [];
  UPGRADES[1]({ createObjectStore: (name, o) => created.push([name, o]) });
  assert.deepEqual(created, [['worlds', { keyPath: 'worldId' }], ['snapshots', { keyPath: ['worldId', 'rev', 'hash'] }], ['events', { keyPath: ['worldId', 'rev'] }]]);
});

// ---------- world-store.js gegen die Ersatz-Datenbank ----------
function envFor() {
  return {
    profile() {
      const data = fakeData();
      let clock = 1000;
      return { data, library: async () => createWorldLibrary({ db: fakeDb(data), applyDeltas: S.applyDeltas, hashState: S.hashState, validate, now: () => (clock += 1) }) };
    },
    newWorld: (name) => fresh(name),
    applyDeltas: S.applyDeltas,
    hashState: S.hashState,
  };
}
for (const c of storeCases(envFor())) test(`Speichervertrag (Ersatz-DB): ${c.name}`, () => c.run());

const libOf = (data, extra = {}) => createWorldLibrary({ db: fakeDb(data), applyDeltas: S.applyDeltas, hashState: S.hashState, validate, flushEvery: 60000, ...extra });

test('world-store: savedAt nennt das letzte Sichern, ein Schnappschuss beim Öffnen zählt nicht', async () => {
  const data = fakeData();
  const cp = fresh('Uhr');
  const deltas = sampleDeltas(cp, 3);
  let time = 1000;
  const lib = () => libOf(data, { now: () => time, compactAfter: 2 });
  const guest = lib().guest();
  assert.equal(guest.savedAt(), null);
  const first = lib();
  const store = await first.create(cp);
  assert.equal(store.savedAt(), 1000);
  time = 2000;
  store.append(deltas[0]);
  await store.flush();
  assert.equal(store.savedAt(), 2000);
  time = 3000;                                                       // wie nach einem Absturz: Das Journal reicht über den Schnappschuss hinaus
  const again = await lib().open(cp.worldId);
  await again.close();
  const l = lib();
  assert.equal((await l.list())[0].savedAt, 2000);
  const third = await l.open(cp.worldId);
  assert.deepEqual([third.savedAt(), third.head().rev], [2000, 1]);
  time = 4000;
  await third.put(await third.exportState());
  assert.equal(third.savedAt(), 4000);
});

test('world-store: zweite Verbindung schreibt dazwischen → conflict, status nennt es, Stand bleibt ladbar', async () => {
  const data = fakeData();
  const cp = fresh('Zwei Fenster');
  const deltas = sampleDeltas(cp, 6);
  const a = libOf(data);
  const b = libOf(data);
  const sa = await a.create(cp, { actorId: Object.keys(cp.actors)[0] });
  const sb = await b.open(cp.worldId);
  sa.append(deltas[0]);
  await sa.flush();
  const seen = [];
  sb.watch((s) => seen.push(s.error?.code ?? null));
  sb.append({ ...deltas[0], records: [] });
  await assert.rejects(sb.flush(), (e) => e instanceof StoreError && e.code === 'conflict');
  assert.equal(sb.status().error.code, 'conflict');
  assert.equal(sb.status().pending, 1, 'das Vorgemerkte bleibt liegen');
  assert.ok(seen.includes('conflict'));
  await assert.rejects(sb.put(S.applyDeltas(cp, deltas.slice(0, 3))), (e) => e.code === 'conflict');
  sa.append(deltas[1]);
  await sa.flush();
  assert.equal(sa.status().error, null, 'die erste Verbindung schreibt weiter');
  const again = await libOf(data).open(cp.worldId);
  assert.deepEqual(await again.exportState(), S.applyDeltas(cp, deltas.slice(0, 2)), 'Stand der ersten Verbindung ist ladbar');
});

test('world-store: abgebrochene Schreibtransaktion → write, nichts übernommen, nächster Versuch gelingt', async () => {
  const data = fakeData();
  const cp = fresh('Abbruch');
  const deltas = sampleDeltas(cp, 4);
  let mode = null;
  const real = fakeDb(data);
  const db = { tx: (s, m, fn) => real.tx(s, m, async (t) => { const r = await fn(t); if (m === 'readwrite' && mode === 'throw') throw new Error('Absichtlicher Abbruch'); if (m === 'readwrite' && mode === 'abort') t.abort(); return r; }) };
  const lib = createWorldLibrary({ db, applyDeltas: S.applyDeltas, hashState: S.hashState, validate, flushEvery: 60000 });
  const store = await lib.create(cp);
  store.append(deltas[0]);
  await store.flush();
  const before = structuredClone([...data.stores.events.entries()]);
  for (const kind of ['throw', 'abort']) {
    mode = kind;
    if (store.status().pending === 0) store.append(deltas[1]);
    await assert.rejects(store.flush(), (e) => e.code === 'write' && !!e.cause);
    assert.equal(store.status().error.code, 'write');
    assert.deepEqual([...data.stores.events.entries()], before, `${kind}: nichts übernommen`);
  }
  mode = null;
  await store.flush();
  assert.equal(store.status().error, null);
  assert.equal(store.status().pending, 0);
  const again = await libOf(data).open(cp.worldId);
  assert.deepEqual(await again.exportState(), S.applyDeltas(cp, deltas.slice(0, 2)));
});

test('world-store: Verdichtung nach compactAfter, hashAt und deltas über keepRevs, bestätigter Stand bleibt', async () => {
  const data = fakeData();
  const cp = fresh('Lang');
  const deltas = sampleDeltas(cp, 95);
  const lib = libOf(data, { compactAfter: 10, keepRevs: 25 });
  const store = await lib.create(cp);
  await store.confirm(store.head());
  for (const [i, d] of deltas.entries()) { store.append(d); if (i % 7 === 6) await store.flush(); }
  await store.flush();
  const L = 95;
  assert.ok(store.head().rev >= L - 10, `Schnappschuss nach compactAfter: Kopf bei ${store.head().rev}`);
  for (let rev = L - 25; rev <= L; rev += 1) assert.equal(await store.hashAt(rev), await S.hashState(S.applyDeltas(cp, deltas.slice(0, rev))), `hashAt(${rev})`);
  assert.deepEqual(await store.deltas(L - 25, L), deltas.slice(L - 25, L));
  const events = [...data.stores.events.values()];
  assert.ok(events.length <= 25 + 2 * 10, `Journal verdichtet: ${events.length} Deltas`);
  assert.equal(await store.deltas(0, 5), null, 'Älteres als keepRevs darf fehlen');
  const snaps = [...data.stores.snapshots.values()];
  const full = snaps.filter((s) => s.state).map((s) => s.rev);
  assert.ok(full.includes(0), 'der bestätigte Stand bleibt vollständig');
  assert.ok(full.length <= 25 / 10 + 3, `wenige vollständige Stände: ${full}`);
  assert.equal(snaps.length, (await store.ancestors(1000)).length, 'jeder Schnappschuss bleibt als Beleg');
  assert.equal(store.confirmed().rev, 0);
  assert.equal(await store.hashAt(0), await S.hashState(cp));
  const again = await libOf(data, { compactAfter: 10, keepRevs: 25 }).open(cp.worldId);
  assert.equal(again.head().hash, await S.hashState(S.applyDeltas(cp, deltas)));
  assert.equal(await again.hashAt(L - 20), await S.hashState(S.applyDeltas(cp, deltas.slice(0, L - 20))));
});

test('world-store: importState und importWorld prüfen fremde Stände, bevor sie schreiben', async () => {
  const data = fakeData();
  const lib = libOf(data);
  const cp = fresh('Fremd');
  const guest = lib.guest();
  const broken = patch(cp, (c) => { c.blockEdits.push({ pos: [0, 20, 0], blockId: 'block.glas' }); });
  await assert.rejects(guest.importState(broken), (e) => e.code === 'invalid_file' && e.field === 'blockEdits[0].blockId' && e.reason === 'unknown_block');
  await assert.rejects(guest.importState(cp, { ancestors: [{ rev: 0, hash: 'kurz' }] }), (e) => e.code === 'invalid_file' && e.field === 'ancestors[0]');
  await assert.rejects(lib.importWorld(C.encodeWorld({ ...cp, format: 2 })), (e) => e.code === 'invalid_file' && e.reason === 'too_new');
  assert.equal(data.stores.worlds.size + data.stores.snapshots.size, 0, 'nichts geschrieben');
  assert.equal(guest.head(), null);
  await guest.importState(cp);
  const bad = sampleDeltas(cp, 2);
  bad[1].blocks = [{ pos: [0, 20, 0], blockId: 'block.glas' }];
  await assert.rejects(guest.importDeltas(bad), (e) => e.code === 'invalid_file' && e.reason === 'unknown_block');
  assert.equal(guest.status().rev, 0, 'abgelehnte Deltas sind nicht vorgemerkt');
});

test('world-store: jeder Speicher der Bibliothek ist dauerhaft (S3)', async () => {
  const lib = createWorldLibrary({ db: fakeDb(fakeData()), applyDeltas: S.applyDeltas, hashState: S.hashState, validate });
  const cp = fresh('Dauer');
  assert.deepEqual([(await lib.create(cp)).durable, (await lib.open(cp.worldId)).durable, lib.guest().durable], [true, true, true]);
  await lib.close();
});

test('world-store: inspect sieht eine Datei an, importWorld ersetzt oder legt eine Kopie an, die Figur bleibt (S6)', async () => {
  const data = fakeData();
  const lib = libOf(data);
  const cp = fresh('Unser Hof');
  const actorId = Object.keys(cp.actors)[1];
  const withDay = (state, day) => patch(state, (c) => { c.records.calendar = { main: { day } }; });
  const older = withDay(S.applyDeltas(cp, sampleDeltas(cp, 3)), 9);
  const text = C.encodeWorld(older);
  assert.deepEqual(await lib.inspect(text), { worldId: cp.worldId, name: 'Unser Hof', rev: 3, day: 9, here: null });
  await assert.rejects(lib.inspect('kein json'), (e) => e.code === 'invalid_file' && e.reason === 'bad_json');
  assert.equal(data.stores.worlds.size, 0, 'inspect schreibt nichts');

  const first = await lib.importWorld(text, { copy: true });
  assert.ok(first.worldId !== cp.worldId && first.name === 'Unser Hof (Kopie)' && first.actorId === null, 'ohne vorhandene Welt gehört die Kopie noch keiner Figur');
  await lib.remove(first.worldId);

  const store = await lib.create(withDay(cp, 1), { actorId });
  store.append({ worldId: cp.worldId, prevRev: 0, rev: 1, cause: 'sys.day', blocks: [], records: [{ collection: 'calendar', id: 'main', value: { day: 12 } }] });
  await store.flush();
  await store.close();
  const seen = await lib.inspect(text);
  assert.deepEqual([seen.rev, seen.day, seen.here.rev, seen.here.day, seen.here.actorId], [3, 9, 1, 12, actorId], 'here nennt den Stand am Ende des Journals');

  const copy = await lib.importWorld(text, { copy: true });
  assert.deepEqual([copy.name, copy.rev, copy.actorId], ['Unser Hof (Kopie)', 3, actorId], 'die Kopie behält die bisherige Figur');
  const same = await lib.importWorld(text, { replace: true });
  assert.deepEqual([same.worldId, same.rev, same.actorId], [cp.worldId, 3, actorId]);
  assert.equal((await lib.list()).length, 2);
  data.stores.snapshots.clear();
  assert.equal((await lib.inspect(text)).here.day, null, 'eine unvollständige Welt lässt sich weiter ansehen');
});

test('world-store: Löschen und Ersetzen gelten nur für den gezeigten Stand, sonst changed und nichts ist geschrieben (S6, S12)', async () => {
  const data = fakeData();
  const [one, two] = [libOf(data), libOf(data)];
  const cp = fresh('Unser Hof');
  const text = C.encodeWorld(cp);
  const deltas = sampleDeltas(cp, 2);
  const play = async (d) => { const s = await one.open(cp.worldId); if (d) s.append(d); else await s.confirm(s.head()); await s.close(); };
  const is = (p, what) => assert.rejects(p, (e) => e instanceof StoreError && e.code === 'changed', what);
  const disk = () => JSON.stringify([...data.stores.worlds.values()]);
  await (await one.create(cp)).close();
  for (const step of [deltas[0], null, deltas[1]]) {
    const [seen] = await two.list();
    const { here } = await two.inspect(text);
    await play(step);
    const before = disk();
    await is(two.remove(cp.worldId, { seen }), 'remove');
    await is(two.importWorld(text, { replace: true, seen: here }), 'importWorld');
    assert.equal(disk(), before, 'nichts geändert');
  }
  const { here } = await two.inspect(text);
  assert.equal((await two.importWorld(text, { replace: true, seen: here })).rev, 0, 'mit dem gültigen Stand wird ersetzt');
  const [seen] = await two.list();
  assert.equal(await two.remove(cp.worldId, { seen }), true);
  assert.equal(await two.remove(cp.worldId, { seen }), false, 'schon gelöscht ist kein anderer Stand');
  await is(two.importWorld(text, { replace: true, seen }), 'was gelöscht ist, wird nicht stillschweigend ersetzt');
});

test('world-store: Kopie und fork bekommen eine neue Welt-ID w-…, Name bleibt höchstens 40 Zeichen', async () => {
  const lib = libOf(fakeData());
  const cp = fresh('N'.repeat(40));
  const store = await lib.create(cp, { actorId: 'x' });
  const info = await lib.copy(cp.worldId);
  assert.match(info.worldId, /^w-[a-z0-9]{14}$/);
  assert.ok(info.name.length <= 40 && info.name.endsWith(' (Kopie)'));
  const named = await store.fork({ name: 'Eigener Stand' });
  assert.match(named.worldId, /^w-[a-z0-9]{14}$/);
  assert.equal(named.name, 'Eigener Stand');
  await assert.rejects(lib.copy('w-fehlt'), (e) => e.code === 'no_world');
  await lib.close();
  assert.throws(() => lib.guest(), (e) => e.code === 'closed');
  await assert.rejects(store.exportState(), (e) => e.code === 'closed');
});

// ---------- db.js: Die Verbindung heilt sich selbst (S1) ----------
/** Das echte db.js über einem Ersatz für indexedDB, dazu die Bibliothek darauf. */
async function onIdb(run, options) {
  const data = { stores: Object.fromEntries(['worlds', 'snapshots', 'events', 'drafts'].map((s) => [s, new Map()])), lock: Promise.resolve() };
  const idb = fakeIdb(data);
  const before = globalThis.indexedDB;
  globalThis.indexedDB = idb;
  try {
    const db = await openLasting(options);
    const lib = createWorldLibrary({ db, applyDeltas: S.applyDeltas, hashState: S.hashState, validate, flushEvery: 60000 });
    await run({ data, idb, db, lib });
    db.close();
    assert.equal(idb.connections, 0, 'keine Verbindung bleibt offen');
  } finally { if (before === undefined) delete globalThis.indexedDB; else globalThis.indexedDB = before; }
}
const dbFails = (p, code) => assert.rejects(p, (e) => e.name === 'GlimmerDbError' && e.code === code, code);

for (const [how, cut] of Object.entries({
  'close-Ereignis': (idb) => idb.lose(),
  'InvalidStateError ohne close': (idb) => idb.lose({ silent: true }),
  versionchange: (idb) => idb.upgradeElsewhere(),
})) {
  test(`openLasting: Trennung zwischen zwei flush (${how}) → die nächste Revision steht in der Datenbank`, () => onIdb(async ({ data, idb, db, lib }) => {
    const cp = fresh('Getrennt');
    const deltas = sampleDeltas(cp, 4);
    const store = await lib.create(cp);
    store.append(deltas[0]);
    await store.flush();
    cut(idb);
    store.append(deltas[1]);
    await store.flush();
    assert.equal(idb.opens, 2, 'einmal neu geöffnet');
    assert.equal(store.status().error, null);
    assert.deepEqual([...data.stores.events.values()].map((e) => e.rev), [1, 2], 'jede Revision genau einmal');
    assert.equal([...data.stores.worlds.values()][0].stamp, 3, 'anlegen, zwei Schreibvorgänge');
    assert.deepEqual((await lib.list()).map((w) => [w.name, w.rev]), [['Getrennt', 2]], 'die Weltliste ist vollständig');
    assert.equal(db.closed, null);
    assert.equal(db.version, 2);
    assert.ok(db.stores.includes('worlds'));
  }));
}

test('openLasting: gleichzeitige Zugriffe öffnen nur einmal, je Verbindung eine Meldung', () => {
  const told = [];
  return onIdb(async ({ idb, db }) => {
    idb.upgradeElsewhere();
    assert.equal(told.length, 1);
    const read = () => db.tx('worlds', 'readonly', (t) => t.getAll('worlds'));
    assert.deepEqual(await Promise.all([read(), read(), read()]), [[], [], []]);
    assert.equal(idb.opens, 2);
    assert.equal(idb.connections, 1);
    idb.upgradeElsewhere();
    assert.equal(told.length, 2, 'auch die neue Verbindung meldet sich');
    await read();
    assert.equal(idb.opens, 3);
  }, { onVersionChange: (e) => told.push(e) });
});

test('openLasting: gescheitertes Öffnen geht hinaus, der nächste Versuch heilt, nichts Vorgemerktes fehlt', () => onIdb(async ({ data, idb, db, lib }) => {
  const cp = fresh('Später');
  const deltas = sampleDeltas(cp, 3);
  const store = await lib.create(cp);
  idb.lose();
  for (const [name, code] of [['UnknownError', 'open_failed'], ['VersionError', 'too_new']]) {
    idb.failOpen = name;
    if (!store.status().pending) store.append(deltas[0]);
    await assert.rejects(store.flush(), (e) => e instanceof StoreError && e.code === 'closed' && e.cause.code === code);
    assert.equal(store.status().error.code, 'closed');
    await assert.rejects(lib.list(), (e) => e.code === 'closed' && e.cause.code === code);
    await dbFails(db.tx('worlds', 'readonly', (t) => t.getAll('worlds')), code);
  }
  idb.failOpen = null;
  store.append(deltas[1]);
  await store.flush();
  assert.equal(store.status().error, null);
  assert.deepEqual([...data.stores.events.values()].map((e) => e.rev), [1, 2]);
}));

test('openLasting: erstes Öffnen scheitert wie openDb, nach close() öffnet nichts neu, andere Fehler wiederholen nichts', async () => {
  await dbFails(openLasting(), 'unavailable');
  await onIdb(async ({ idb, db }) => {
    let runs = 0;
    await assert.rejects(db.tx('worlds', 'readwrite', () => { runs += 1; throw new Error('Absicht'); }), /Absicht/);
    assert.equal(runs, 1);
    await dbFails(db.tx('worlds', 'readwrite', (t) => { runs += 1; t.abort(); }), 'aborted');
    assert.equal(runs, 2);
    assert.equal(idb.opens, 1);
    // close() trifft ein laufendes Öffnen: die späte Verbindung schließt sich
    idb.lose();
    const waiting = db.tx('worlds', 'readonly', (t) => t.getAll('worlds'));
    await Promise.resolve();
    db.close();
    await dbFails(waiting, 'closed');
    await dbFails(db.tx('worlds', 'readonly', (t) => t.getAll('worlds')), 'closed');
    assert.equal(db.closed, 'closed');
    assert.ok(idb.opens <= 2);
    // getrennt und dann selbst geschlossen
    const again = await openLasting();
    idb.lose();
    again.close();
    const n = idb.opens;
    await dbFails(again.tx('worlds', 'readonly', (t) => t.getAll('worlds')), 'closed');
    assert.equal(idb.opens, n);
    // openDb selbst heilt nicht
    const plain = await openDb();
    idb.lose({ silent: true });
    await dbFails(plain.tx('worlds', 'readonly', (t) => t.getAll('worlds')), 'connection_lost');
    assert.equal(plain.closed, 'connection_lost');
  });
});

// ---------- Voller Speicher (S5) ----------
test('world-store: QuotaExceededError → full, das Vorgemerkte bleibt und steht nach der Freigabe in der Datenbank', () => onIdb(async ({ data, idb, lib }) => {
  const cp = fresh('Voll');
  const deltas = sampleDeltas(cp, 4);
  const store = await lib.create(cp);
  const seen = [];
  store.watch((s) => seen.push(s.error?.code ?? null));
  idb.failCommit = 'QuotaExceededError';
  store.append(deltas[0]);
  await assert.rejects(store.flush(), (e) => e instanceof StoreError && e.code === 'full' && e.cause.code === 'aborted' && e.cause.cause.name === 'QuotaExceededError');
  store.append(deltas[1]);
  await assert.rejects(store.put(S.applyDeltas(cp, deltas.slice(0, 2))), (e) => e.code === 'full');
  assert.deepEqual(seen, [null, 'full', 'full', 'full'], 'vormerken, scheitern, vormerken, scheitern: der Fehler bleibt stehen');
  assert.equal(store.status().pending, 2);
  assert.equal(data.stores.events.size, 0);
  await assert.rejects(lib.importWorld(C.encodeWorld(fresh('Datei'))), (e) => e.code === 'full');
  idb.failCommit = 'UnknownError';
  await assert.rejects(store.flush(), (e) => e.code === 'write', 'jeder andere Abbruch bleibt write');
  idb.failCommit = null;
  await store.flush();
  assert.deepEqual([store.status().error, store.status().pending], [null, 0]);
  assert.deepEqual([...data.stores.events.values()].map((e) => e.rev), [1, 2]);
}));

// ---------- Änderungen während put (S9) ----------
const { checkProfileBackup, exportProfileBackup } = await import(mod('glimmer/save/backup.js'));
/** Der ganze Bestand besteht die Prüfung der Sicherung: Köpfe, Fingerabdrücke, lückenloses Journal, bestätigter Stand. */
const sound = async (data) => checkProfileBackup(await exportProfileBackup({ db: { ...fakeDb(data), stores: ['worlds', 'snapshots', 'events'] } }));

for (const compactAfter of [400, 3]) for (const flushFirst of [false, true]) {
  test(`world-store: put(11), während 12 eintrifft${flushFirst ? ', nach eingereihtem flush' : ''}, compactAfter ${compactAfter}: Verlauf vollständig`, async () => {
    const data = fakeData();
    const lib = libOf(data, { compactAfter });
    const cp = fresh('Rennen');
    const deltas = sampleDeltas(cp, 20);
    const at = (n) => S.applyDeltas(cp, deltas.slice(0, n));
    const store = await lib.create(cp, { actorId: Object.keys(cp.actors)[0] });
    for (let n = 1; n <= 10; n += 1) { store.append(deltas[n - 1]); if (n % 3 === 0) await store.put(at(n)); }
    await store.confirm(await store.put(at(10)));
    const before = await store.ancestors(99);
    assert.deepEqual(before.map((p) => p.rev), [10, 9, 6, 3, 0]);

    store.append(deltas[10]);
    const flushed = flushFirst ? store.flush() : null;
    const saving = store.put(at(11));
    store.append(deltas[11]);
    const head = await saving;
    await flushed;
    assert.deepEqual(head, { worldId: cp.worldId, rev: 11, hash: await S.hashState(at(11)) }, 'put nennt den gesicherten Stand');
    const proofs = await store.ancestors(99);
    for (const p of [...before, { rev: 11, hash: head.hash }]) assert.ok(proofs.some((q) => q.rev === p.rev && q.hash === p.hash), `Beleg ${p.rev} bleibt`);
    assert.equal(proofs[0].hash, store.head().hash, 'der Kopf steht vorn');
    assert.ok(store.head().rev >= 11, 'der Kopf geht nicht zurück');
    assert.equal(store.confirmed().rev, 10, 'der gemeinsame Stand bleibt');
    assert.equal(store.status().rev, 12);
    assert.equal(await store.hashAt(5), await S.hashState(at(5)));
    store.append(deltas[12]);
    assert.equal(store.status().rev, 13, 'append(13) schließt an');
    await sound(data);
    // Weitere Durchgänge verdichten, dann kommt die Bestätigung der anderen Seite für Revision 11.
    for (let n = 14; n <= 20; n += 1) { store.append(deltas[n - 1]); await store.flush(); }
    await store.confirm(head);
    assert.equal(store.confirmed().rev, 11);
    await sound(data);
    for (let rev = 11; rev <= 20; rev += 1) assert.equal(await store.hashAt(rev), await S.hashState(at(rev)), `hashAt(${rev})`);
    assert.deepEqual(await store.deltas(10, 20), deltas.slice(10, 20));
    const again = await libOf(data, { compactAfter }).open(cp.worldId);
    assert.deepEqual(await again.exportState(), at(20));
    assert.equal(again.confirmed().rev, 11);
  });
}

test('world-store: put merkt Späteres für den nächsten Durchgang vor und schreibt es von selbst', async () => {
  const data = fakeData();
  const cp = fresh('Von selbst');
  const deltas = sampleDeltas(cp, 3);
  const store = await libOf(data, { flushEvery: 5 }).create(cp);
  store.append(deltas[0]);
  const flushed = store.flush();                          // hält den Zeitgeber an, put muss selbst planen
  const saving = store.put(S.applyDeltas(cp, deltas.slice(0, 1)));
  await flushed;
  store.append(deltas[1]);
  await saving;
  const end = Date.now() + 3000;
  while (store.status().pending && Date.now() < end) await new Promise((r) => { setTimeout(r, 5); });
  assert.equal(store.status().pending, 0);
  assert.equal([...data.stores.worlds.values()][0].rev, 2);
  await sound(data);
  await store.close();
});

test('world-store: ein Neubeginn zwischen Aufruf und Schreiben gilt nicht als derselbe Verlauf', async () => {
  const data = fakeData();
  const cp = fresh('Rückschritt');
  const deltas = sampleDeltas(cp, 6);
  const at = (n) => S.applyDeltas(cp, deltas.slice(0, n));
  const store = await libOf(data).create(cp);
  for (const d of deltas) store.append(d);
  const back = store.put(at(3));
  const front = store.put(at(6));
  await back;
  await front;
  assert.equal(store.head().rev, 6);
  assert.equal(await store.deltas(3, 6), null, 'über die Lücke gibt es keine Deltas');
  await sound(data);
});

// ---------- Ein Fenster je Welt (S4) ----------
const elsewhere = (p, what) => assert.rejects(p, (e) => e instanceof StoreError && e.code === 'open_elsewhere', what);
const lockName = (cp) => `fableos-glimmer:welt:${cp.worldId}`;

test('world-store: eine offene Welt ist für jedes andere Fenster gesperrt, das erste sichert ungestört weiter (S4)', async () => {
  const data = fakeData();
  const locks = fakeLocks();
  const cp = fresh('Ein Fenster');
  const deltas = sampleDeltas(cp, 6);
  const one = libOf(data, { locks: locks.window() });
  const two = libOf(data, { locks: locks.window() });
  const store = await one.create(cp, { actorId: Object.keys(cp.actors)[0] });
  assert.deepEqual(locks.held(), [lockName(cp)]);
  store.append(deltas[0]);
  await store.flush();

  const before = JSON.stringify([...data.stores.worlds.values()]);
  const text = await two.exportWorld(cp.worldId);
  await elsewhere(two.open(cp.worldId), 'open');
  await elsewhere(two.remove(cp.worldId), 'remove');
  await elsewhere(two.importWorld(text, { replace: true }), 'importWorld');
  const guest = two.guest();
  await elsewhere(guest.use(cp.worldId), 'use');
  await elsewhere(guest.importState(S.applyDeltas(cp, deltas)), 'importState');
  await elsewhere(guest.put(S.applyDeltas(cp, deltas)), 'put eines leeren Speichers');
  assert.equal(guest.head(), null);
  assert.equal(JSON.stringify([...data.stores.worlds.values()]), before, 'das zweite Fenster hat nichts geschrieben');
  assert.equal((await two.list()).length, 1, 'die Liste bleibt lesbar');
  await two.copy(cp.worldId);

  store.append(deltas[1]);
  await store.flush();
  assert.equal(store.status().error, null, 'das erste Fenster sichert weiter');
  await store.close();
  assert.deepEqual(locks.held(), [], 'close löst erst auf, wenn die Sperre frei ist');
  const again = await two.open(cp.worldId);
  assert.equal(again.head().rev, 2);
  await elsewhere(one.open(cp.worldId), 'jetzt hält das zweite Fenster sie');
  await two.close();
  assert.deepEqual(locks.held(), [], 'das Schließen der Bibliothek gibt alles frei');
});

test('world-store: Schließen und sofort wieder Öffnen im selben Fenster gelingt, auch beim Löschen (S4)', async () => {
  const data = fakeData();
  const locks = fakeLocks();
  const cp = fresh('Gleiches Fenster');
  const lib = libOf(data, { locks: locks.window() });
  const store = await lib.create(cp);
  store.append(sampleDeltas(cp, 1)[0]);
  const closing = store.close();
  const again = await lib.open(cp.worldId);                 // ohne auf closing zu warten
  assert.equal(again.head().rev, 1, 'das Vorgemerkte des ersten Speichers ist dabei');
  await closing;
  // Doppelter Klick auf „Öffnen“: beide bekommen die Welt, frei ist sie erst nach dem letzten
  const [a, b] = await Promise.all([lib.open(cp.worldId), lib.open(cp.worldId)]);
  await Promise.all([a.close(), b.close()]);
  assert.deepEqual(locks.held(), [lockName(cp)]);
  again.close();
  assert.equal(await lib.remove(cp.worldId), true);
  assert.deepEqual(locks.held(), []);
});

test('world-store: jeder Fehlschlag gibt die Sperre wieder frei (S4)', async () => {
  const data = fakeData();
  const locks = fakeLocks();
  const lib = libOf(data, { locks: locks.window() });
  const cp = fresh('Erste');
  const other = fresh('Zweite');
  await (await lib.create(cp)).close();
  await assert.rejects(lib.create(cp), (e) => e.code === 'exists');
  await assert.rejects(lib.importWorld(C.encodeWorld(cp)), (e) => e.code === 'exists');
  assert.equal(await lib.open('w-gibt-es-nicht'), null);
  assert.equal(await lib.remove('w-gibt-es-nicht'), false);
  const guest = lib.guest();
  assert.equal(await guest.use(other.worldId), null);
  assert.deepEqual(locks.held(), []);
  await guest.importState(other);
  assert.deepEqual(locks.held(), [lockName(other)], 'der Gast hält die empfangene Welt');
  await guest.put(cp);
  assert.deepEqual(locks.held(), [lockName(cp)], 'wechselt er die Welt, wandert die Sperre mit');
  await guest.close();
  assert.deepEqual(locks.held(), []);
});

test('world-store: ein abgestürztes Fenster sperrt nicht, eine verweigerte Schnittstelle auch nicht (S4)', async () => {
  const data = fakeData();
  const locks = fakeLocks();
  const cp = fresh('Absturz');
  const first = locks.window();
  await libOf(data, { locks: first }).create(cp);
  const next = libOf(data, { locks: locks.window() });
  await elsewhere(next.open(cp.worldId), 'noch offen');
  first.crash();
  const store = await next.open(cp.worldId);
  assert.equal(store.head().rev, 0);
  await store.close();
  const refusing = libOf(data, { locks: { request: async () => { throw new Error('SecurityError'); } } });
  const plain = await refusing.open(cp.worldId);
  assert.equal(plain.head().rev, 0, 'dann gilt allein die Prüfung über stamp');
  await plain.close();
});

test('world-store: ist die offene Welt verschwunden, nennt conflict den Grund gone', async () => {
  const data = fakeData();
  const cp = fresh('Weg');
  const store = await libOf(data).create(cp);
  data.stores.worlds.clear();
  store.append(sampleDeltas(cp, 1)[0]);
  await assert.rejects(store.flush(), (e) => e.code === 'conflict' && e.reason === 'gone');
  assert.equal(store.status().error.reason, 'gone');
});

// ---------- Nichts geht still verloren (k20, Nachtrag aus der Prüfung von S3) ----------
/** Ein Gast hat eine Welt empfangen und ist gegangen. In einem anderen Fenster kommen n Revisionen dazu, danach bringt ein neuer Gastspeicher `next`. */
async function returning(n, next, { ancestors } = {}) {
  const data = fakeData();
  const cp = fresh('Unser Hof');
  const shared = S.applyDeltas(cp, sampleDeltas(cp, 3));
  const first = libOf(data).guest();
  await first.importState(shared);
  first.bind(Object.keys(cp.actors)[1]);
  await first.close();
  const lib = libOf(data);
  const alone = await lib.open(cp.worldId);
  for (const d of sampleDeltas(shared, n)) alone.append(d);
  await alone.close();
  const guest = lib.guest();
  const state = next(shared);
  const head = await guest.importState(state, ancestors ? { ancestors: await ancestors(shared, n) } : {});
  assert.deepEqual(head, await S.headOf(state), 'der empfangene Stand gilt');
  return { lib, guest, shared, actor: Object.keys(cp.actors)[1], own: S.applyDeltas(shared, sampleDeltas(shared, n)) };
}

test('world-store: Bringt der Abgleich ohne Verlauf einen älteren oder abgezweigten Stand, bleibt der eigene als Kopie', async () => {
  const cases = {
    älter: (s) => s,
    'gleich weit, anders': (s) => patch(S.applyDeltas(s, sampleDeltas(s, 39)), (c) => { c.clock.tick += 5000; }),
    'höhere Revision, aber die Uhr geht nach': (s) => patch(S.applyDeltas(s, sampleDeltas(s, 60)), (c) => { c.clock = { ...s.clock }; }),
  };
  for (const [name, next] of Object.entries(cases)) {
    const run = await returning(39, (s) => { const out = next(s); return out; });
    const behind = name.startsWith('höhere');
    if (behind) assert.ok(run.own.clock.tick > run.shared.clock.tick, 'die Probe bewegt die Uhr');
    const aside = run.guest.aside();
    assert.equal(aside?.name, 'Unser Hof (Kopie)', name);
    assert.equal(run.guest.aside(), null, 'gemeldet wird sie einmal');
    assert.deepEqual([aside.rev, aside.actorId, run.guest.actorId()], [42, run.actor, run.actor], `${name}: beide behalten die Figur`);
    const kept = await (await run.lib.open(aside.worldId)).exportState();
    assert.deepEqual([kept.blockEdits, kept.clock, kept.actors], [run.own.blockEdits, run.own.clock, run.own.actors], `${name}: alles ist noch da`);
    assert.equal((await run.lib.list()).length, 2);
  }
});

test('world-store: Kommt der empfangene Stand nach dem eigenen, entsteht keine Kopie', async () => {
  const later = (s) => S.applyDeltas(s, sampleDeltas(s, 50));
  const cases = [
    [39, later], [39, (s) => S.applyDeltas(s, sampleDeltas(s, 39))],
    // Belege der Absenderin gehen vor: Der eigene Stand steht in ihrer Liste
    [2, (s) => patch(later(s), (c) => { c.clock = { ...s.clock }; }), { ancestors: async (s, n) => { const h = await S.headOf(S.applyDeltas(s, sampleDeltas(s, n))); return [{ rev: h.rev, hash: h.hash }]; } }],
  ];
  for (const [n, next, more] of cases) {
    const run = await returning(n, next, more);
    assert.equal(run.guest.aside(), null);
    assert.equal((await run.lib.list()).length, 1);
  }
});

test('world-store: Gelingt die Kopie nicht, wird nichts überschrieben', async () => {
  const data = fakeData();
  const cp = built(9);
  const db = fakeDb(data);
  let full = false;
  const lib = libOf(data, { db: { tx: (stores, mode, fn) => (full && mode === 'readwrite' ? Promise.reject(dbError('tx_failed', 'voll')) : db.tx(stores, mode, fn)) } });
  await (await lib.create(cp)).close();
  full = true;
  await assert.rejects(lib.guest().importState(fresh('Hof') && patch(cp, (c) => { c.rev = 3; })), (e) => e.code === 'write');
  full = false;
  assert.deepEqual((await lib.list()).map((w) => [w.worldId, w.rev]), [[cp.worldId, 9]]);
});
