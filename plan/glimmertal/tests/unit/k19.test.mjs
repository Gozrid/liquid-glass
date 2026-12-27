// k19 · Entwurf mit mehr Änderungen, als sich zurücknehmen lassen (Korrektur B23).
import assert from 'node:assert/strict';
import test from 'node:test';
import { mod } from '../lib.mjs';

const { createDraft, HISTORY_LIMIT } = await import(mod('glimmer/builder/draft.js'));
const place = { format: 1, id: 'probe', size: [40, 4, 40], palette: ['block.air', 'block.stone'], cells: [], anchors: [] };
const fresh = () => createDraft(structuredClone(place));
const change = (d, from, n) => { for (let i = from; i < from + n; i += 1) d.apply({ cells: [{ pos: [i % 40, Math.floor(i / 1600), Math.floor(i / 40) % 40], blockId: 'block.stone' }] }); };
const undo = (d, n) => { let k = 0; while (k < n && d.undo().changed) k += 1; return k; };

test('600 Änderungen, 500-mal zurückgenommen: Der Entwurf bleibt geändert', () => {
  const d = fresh();
  change(d, 0, 600);
  assert.equal(undo(d, 1000), HISTORY_LIMIT);
  assert.equal(d.toPlace().cells.length, 100);
  assert.equal(d.dirty, true);
  while (d.redo().changed);
  assert.equal(d.dirty, true);
});
test('gesicherter Stand ist die neue Grundlage oder liegt darüber: Zurücknehmen bis dorthin ist sauber', () => {
  const d = fresh();
  change(d, 0, 100);
  d.markSaved();
  change(d, 100, HISTORY_LIMIT);
  assert.equal(d.dirty, true);
  assert.equal(undo(d, 1000), HISTORY_LIMIT);
  assert.equal(d.dirty, false);
});
test('gesicherter Stand ist weggefallen: Der Entwurf bleibt geändert, bis er neu gesichert ist', () => {
  const d = fresh();
  change(d, 0, 50);
  d.markSaved();
  change(d, 50, HISTORY_LIMIT + 1);
  undo(d, 1000);
  assert.equal(d.dirty, true);
  d.markSaved();
  assert.equal(d.dirty, false);
  d.redo();
  assert.equal(d.dirty, true);
});
test('ohne Kürzen bleibt alles wie bisher', () => {
  const d = fresh();
  assert.equal(d.dirty, false);
  change(d, 0, HISTORY_LIMIT);
  assert.equal(d.dirty, true);
  assert.equal(undo(d, 1000), HISTORY_LIMIT);
  assert.equal(d.dirty, false);
});
