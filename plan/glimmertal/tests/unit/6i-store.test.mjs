// 6I-Store · Musterwelt „Lindhain nach dem Abspann“ (Store-Fassung 0.95, Inhaltsstand 5) — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/6i-store.test.mjs
// Die Datei fixtures/saves/lindhain-nach-dem-abspann-0.95.glimmertal.world stammt aus dem Prüftor browser/6i.mjs (Bericht unter
// berichte/6i-store/): die 0.9-Musterwelt im Store auf Inhaltsstand 5 gehoben, Finale friedlich bis frei, eine Blaupause kopiert
// und gedreht und gespiegelt gesetzt, Rollenwechsel, Blütenfest des Folgejahrs und ein Schritt von Heddas Nebengeschichte.
// Die Werte stehen in der .expect.json daneben. Spätere Fassungen müssen die Welt laden und weiterspielen können.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';

const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { contentOf } = await import(mod('glimmer/save/migrations.js'));
const { hashState } = await import(mod('glimmer/state.js'));
const { blueprintCells } = await import(mod('glimmer/sim/building.js'));
const { default: finale } = await import(mod('glimmer/content/chapters/finale.js'));

const DIR = new URL('../fixtures/saves/', import.meta.url);
const text = readFileSync(new URL('lindhain-nach-dem-abspann-0.95.glimmertal.world', DIR), 'utf8');
const expect = JSON.parse(readFileSync(new URL('lindhain-nach-dem-abspann-0.95.expect.json', DIR), 'utf8'));
const codec = { blocks: blockTable(), validatePlace };

test('Musterwelt 0.95 lädt mit Welt-ID, Revision und Fingerabdruck der .expect.json', async () => {
  const state = decodeWorld(text, codec);
  assert.equal(state.worldId, expect.worldId);
  assert.equal(state.rev, expect.rev);
  assert.equal(await hashState(state), expect.hash);
  assert.equal(encodeWorld(decodeWorld(encodeWorld(state), codec)), encodeWorld(state), 'Kodieren ist stabil');
});

test('Musterwelt 0.95 steht auf Inhaltsstand 5, Finale beendet, Folgejahr läuft', () => {
  const state = decodeWorld(text, codec);
  assert.equal(contentOf(state), expect.content);
  assert.equal(expect.content, 5);
  assert.deepEqual(state.records.story, expect.story);
  assert.equal(state.records.story.finale.step, 'frei');
  assert.deepEqual(state.records.story.finale.done, finale.steps.slice(0, -1).map((s) => s.id).filter((id) => id !== 'auftakt'));   // die Welt ist älter als G4
  assert.ok(state.records.story.folgejahr.done.includes('fest.spring'));
  assert.deepEqual(state.records.ability.freiform, { from: 'finale' });
  assert.deepEqual(state.records.sideStory, expect.sideStory);
});

test('Blaupause der Musterwelt steht gedreht und gespiegelt in der Welt', () => {
  const state = decodeWorld(text, codec);
  assert.deepEqual(state.records.blueprint, expect.blueprint);
  const [print] = Object.values(state.records.blueprint);
  const { origin, turn, mirror } = expect.placed;
  const edits = new Map(state.blockEdits.map(({ pos, blockId }) => [pos.join(), blockId]));
  for (const [x, y, z, blockId] of blueprintCells(print, { turn, mirror }).cells) {
    assert.equal(edits.get([origin[0] + x, origin[1] + y, origin[2] + z].join()), blockId);
  }
});
