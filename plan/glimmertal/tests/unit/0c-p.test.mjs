// 0C-P · Editorablage — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/0c-p.test.mjs
// save/ lädt ohne DOM und IndexedDB. drafts.js gegen eine Ersatz-Datenbank mit der tx-Schnittstelle aus db.js:
// Prüfung vor dem Schreiben, Fehlerformen, Kopien. Die echte IndexedDB prüft browser/0c-p.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { testBlocks, edgePlace } from '../fixtures/index.mjs';

const { openDb, UPGRADES, DB_NAME } = await import(mod('glimmer/save/db.js'));
const { createDrafts, DraftError } = await import(mod('glimmer/save/drafts.js'));

/** Ersatz für validatePlace (0C-B): Format, Orts-ID, Palette. */
function validatePlace(value, blocks) {
  const fail = (field, reason) => { throw Object.assign(new Error(`${field}: ${reason}`), { field, reason }); };
  if (!value || typeof value !== 'object') fail('place', 'not_object');
  if (value.format !== 1) fail('format', 'unsupported');
  if (typeof value.id !== 'string' || !/^[a-z][a-z0-9._-]{0,63}$/.test(value.id)) fail('id', 'invalid');
  if (!Array.isArray(value.palette) || value.palette[0] !== 'block.air') fail('palette', 'air_first');
  value.palette.forEach((b, i) => { if (!(b in blocks.index)) fail(`palette[${i}]`, 'unknown_block'); });
  return structuredClone(value);
}

/** Speicher-Ersatz: Map je Speicher, Kopien wie IndexedDB, Schreibvorgänge erst nach erfolgreichem fn sichtbar. */
function fakeDb() {
  const data = new Map();
  const calls = [];
  return {
    data,
    calls,
    async tx(store, mode, fn) {
      calls.push([store, mode]);
      const work = new Map(data);
      const t = {
        get: async (_, k) => structuredClone(work.get(k)),
        getAll: async () => [...work.keys()].sort().map((k) => structuredClone(work.get(k))),
        count: async (_, k) => (work.has(k) ? 1 : 0),
        put: async (_, v) => { assert.equal(mode, 'readwrite'); work.set(v.placeId, structuredClone(v)); },
        delete: async (_, k) => { assert.equal(mode, 'readwrite'); work.delete(k); },
      };
      const out = await fn(t);
      data.clear();
      for (const [k, v] of work) data.set(k, v);
      return out;
    },
  };
}

test('db.js: lädt in Node, Fassung 1 legt drafts an, ohne IndexedDB → unavailable', async () => {
  assert.equal(DB_NAME, 'fableos-glimmer');
  assert.ok(UPGRADES.length >= 1, 'Fassung 1 bleibt der erste Schritt; Fassung 2 (1P) prüft unit/1p.test.mjs');
  const created = [];
  UPGRADES[0]({ createObjectStore: (name, opts) => created.push([name, opts]) });
  assert.deepEqual(created, [['drafts', { keyPath: 'placeId' }]]);
  await assert.rejects(openDb(), (e) => e.name === 'GlimmerDbError' && e.code === 'unavailable');
});

test('putDraft prüft zuerst, speichert die normalisierte Kopie und meldet { placeId, savedAt }', async () => {
  const db = fakeDb();
  const d = createDrafts({ db, validatePlace, blocks: testBlocks() });
  const place = edgePlace().place;
  const r = await d.putDraft(place);
  assert.equal(r.placeId, 'test.edge');
  assert.ok(Number.isFinite(r.savedAt));
  assert.deepEqual(db.data.get('test.edge'), { placeId: 'test.edge', savedAt: r.savedAt, place });
  assert.deepEqual(await d.listDrafts(), [{ placeId: 'test.edge', savedAt: r.savedAt }]);
});

test('ungültiger Ort: DraftError invalid_place mit field/reason, keine Transaktion', async () => {
  const db = fakeDb();
  const d = createDrafts({ db, validatePlace, blocks: testBlocks() });
  const bad = { ...edgePlace().place, palette: ['block.air', 'block.glass'] };
  await assert.rejects(d.putDraft(bad), (e) => e instanceof DraftError && e.code === 'invalid_place' && e.field === 'palette[1]' && e.reason === 'unknown_block' && e.placeId === 'test.edge');
  assert.equal(db.calls.length, 0);
});

test('loadDraft: null ohne Entwurf, unabhängige Kopie, ungültig gewordener Entwurf → invalid_draft und bleibt liegen', async () => {
  const db = fakeDb();
  const d = createDrafts({ db, validatePlace, blocks: testBlocks() });
  assert.equal(await d.loadDraft('test.edge'), null);
  await d.putDraft(edgePlace().place);
  const a = await d.loadDraft('test.edge');
  a.cells.length = 0;
  assert.deepEqual(await d.loadDraft('test.edge'), edgePlace().place);
  const broken = { placeId: 'test.alt', savedAt: 1, place: { ...edgePlace().place, id: 'test.alt', format: 9 } };
  db.data.set('test.alt', structuredClone(broken));
  await assert.rejects(d.loadDraft('test.alt'), (e) => e.code === 'invalid_draft' && e.field === 'format' && e.placeId === 'test.alt');
  assert.deepEqual(db.data.get('test.alt'), broken);
  db.data.set('test.wo', { placeId: 'test.wo', savedAt: 2, place: edgePlace().place });
  await assert.rejects(d.loadDraft('test.wo'), (e) => e.code === 'invalid_draft' && e.field === 'id' && e.reason === 'mismatch');
  await assert.rejects(d.loadDraft(''), (e) => e.code === 'bad_id');
});

test('deleteDraft: true, dann false; Fehler der Datenbank werden durchgereicht', async () => {
  const db = fakeDb();
  const d = createDrafts({ db, validatePlace, blocks: testBlocks() });
  await d.putDraft(edgePlace().place);
  assert.equal(await d.deleteDraft('test.edge'), true);
  assert.equal(await d.deleteDraft('test.edge'), false);
  const boom = Object.assign(new Error('weg'), { name: 'GlimmerDbError', code: 'closed' });
  const dead = createDrafts({ db: { tx: async () => { throw boom; } }, validatePlace, blocks: testBlocks() });
  await assert.rejects(dead.putDraft(edgePlace().place), (e) => e === boom);
  assert.throws(() => createDrafts({ db: {}, validatePlace, blocks: testBlocks() }), TypeError);
});
