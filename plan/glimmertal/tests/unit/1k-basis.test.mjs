// 1K · Gemeinsame Bausteine der Hofprobe — reine Prüfungen der Integration in Node:
//   node --test plan/glimmertal/tests/unit/1k-basis.test.mjs
// Blöcke mit Stil (technik.md 10.1), content/items.js, content/thread.js, newWorld mit zusätzlichen Datensätzen
// und die Prüfdaten hofprobe-v1.json gegen diese Bausteine.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { hofprobe, probePlace, hofprobeCheckpoint } from '../fixtures/index.mjs';

const B = await import(mod('glimmer/content/blocks.js'));
const I = await import(mod('glimmer/content/items.js'));
const T = await import(mod('glimmer/content/thread.js'));
const S = await import(mod('glimmer/state.js'));
const C = await import(mod('glimmer/content/catalog.js'));
const P = await import(mod('glimmer/place-format.js'));
const W = await import(mod('glimmer/save/codec.js'));

test('Blöcke: Ackerboden, besätes Beet und Saatgutbündel hängen am Ende, nicht abbaubar, mit Stil', () => {
  const ids = B.BLOCKS.map((b) => b.id);
  assert.deepEqual(ids.slice(0, 5), ['block.air', 'block.grass', 'block.stone', 'block.plank', 'block.lantern'], 'bisherige Reihenfolge bleibt');
  assert.deepEqual(ids.slice(5, 8), ['block.soil', 'block.soil_sown', 'block.seeds']);
  const blocks = B.createBlocks();
  for (const [id, style] of [['block.soil', 'soil'], ['block.soil_sown', 'sown'], ['block.seeds', 'seeds']]) {
    const def = blocks.list[blocks.index[id]];
    assert.equal(def.style, style);
    assert.equal(def.breakable, false);
    assert.equal(def.solid, true);
    assert.equal(def.transparent, false);
    assert.equal(def.lightThrough, false);
    assert.equal(def.light, 0);
  }
  assert.equal('style' in blocks.list[blocks.index['block.grass']], false, 'ohne Angabe kein Feld style');
  assert.doesNotThrow(() => structuredClone(blocks), 'die Palette bleibt an den Worker übertragbar');
});

test('Gegenstände: Tabelle, itemDef und knownItem', () => {
  const blocks = B.createBlocks();
  assert.equal(I.ITEMS[0].id, 'item.seed.carrot', 'die Möhrensaat aus 1K bleibt der erste Eintrag (seit Phase 2 aus content/farm.js)');
  assert.equal(I.itemDef('item.seed.carrot').name, 'Möhrensaat');
  assert.equal(I.itemDef('item.unbekannt'), null);
  assert.equal(I.knownItem(blocks, 'block.plank').id, 'block.plank');
  assert.equal(I.knownItem(blocks, 'item.seed.carrot').id, 'item.seed.carrot');
  assert.equal(I.knownItem(blocks, 'block.air'), null, 'Luft liegt nie im Inventar');
  assert.equal(I.knownItem(blocks, 'block.glas'), null);
  assert.equal(I.knownItem(blocks, null), null);
  assert.ok(Object.isFrozen(I.ITEMS) && Object.isFrozen(I.ITEMS[0]) && Object.isFrozen(I.ITEMS[0].color));
});

test('Faden: aktiv nur nahe am Fußpunkt, beleuchtete Zellen um den Zielpunkt', () => {
  const rec = { target: [12.5, 1.5, 2], pos: [10.5, 1, 4.5], tick: 0 };
  assert.equal(T.threadActive(rec, [10.5, 1, 4.5]), true);
  assert.equal(T.threadActive(rec, [11.4, 1, 4.5]), true, 'innerhalb von THREAD_SLACK');
  assert.equal(T.threadActive(rec, [11.6, 1, 4.5]), false, 'weiter weg erloschen');
  assert.equal(T.threadActive(null, [10.5, 1, 4.5]), false);
  assert.equal(T.threadActive({ target: [1, 2], pos: [0, 0, 0] }, [0, 0, 0]), false, 'unvollständiger Datensatz');
  assert.equal(T.threadActive(rec, undefined), false);
  const cells = T.litCells(rec.target);
  assert.ok(cells.length > 20 && cells.length < 90, String(cells.length));
  const mid = (c) => Math.hypot(c[0] + 0.5 - rec.target[0], c[1] + 0.5 - rec.target[1], c[2] + 0.5 - rec.target[2]);
  assert.ok(cells.every((c) => mid(c) <= T.THREAD_GLOW));
  const sorted = [...cells].sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  assert.deepEqual(cells, sorted, 'nach y, z, x');
  // vollständig: jede Zelle im Würfel um das Ziel steht genau dann in der Liste, wenn ihre Mitte im Radius liegt
  const key = new Set(cells.map(String));
  for (let y = -3; y <= 6; y++) for (let z = -3; z <= 7; z++) for (let x = 8; x <= 17; x++) assert.equal(key.has(String([x, y, z])), mid([x, y, z]) <= T.THREAD_GLOW, String([x, y, z]));
  assert.equal(T.lightsCell(rec, [10.5, 1, 4.5], [12, 1, 1]), true, 'das Bündel der Prüfdaten');
  assert.equal(T.lightsCell(rec, [14, 1, 4.5], [12, 1, 1]), false, 'Halterin ist weggegangen');
  assert.equal(T.lightsCell(rec, [10.5, 1, 4.5], [2, 0, 1]), false, 'das Beet liegt außerhalb');
  assert.equal(T.lightsCell(rec, [10.5, 1, 4.5], [12.5, 1, 1]), false, 'nur ganze Zellen');
  assert.deepEqual(T.litCells(null), []);
});

test('Faden: lightersOf nennt die Halterinnen sortiert und nur mit aktivem Faden', () => {
  const records = { thread: { b: { target: [12.5, 1.5, 2], pos: [13.5, 1, 3.5], tick: 4 }, a: { target: [12.5, 1.5, 2], pos: [10.5, 1, 4.5], tick: 2 } } };
  const actors = { a: { pos: [10.5, 1, 4.5] }, b: { pos: [13.5, 1, 3.5] } };
  assert.deepEqual(T.lightersOf(records, actors, [12, 1, 1]), ['a', 'b']);
  assert.deepEqual(T.lightersOf(records, { ...actors, a: { pos: [2.5, 1, 3.5] } }, [12, 1, 1]), ['b']);
  assert.deepEqual(T.lightersOf(records, actors, [1, 0, 1]), []);
  assert.deepEqual(T.lightersOf({}, actors, [12, 1, 1]), []);
  assert.deepEqual(T.lightersOf(records, {}, [12, 1, 1]), [], 'ohne Figur kein Licht');
});

test('Weltanlage: zusätzliche Datensätze kommen unverändert in den Stand und bestehen die Prüfung', () => {
  const extra = { story: { fadenprobe: { step: 'faden', done: [] } }, ability: { thread: { from: 'fadenprobe' }, farm: { from: 'fadenprobe' } } };
  const cp = S.newWorld({ generator: C.WORLD.generator, bounds: C.WORLD.bounds, places: C.worldPlaces(), startItems: { 'block.plank': 4 }, name: 'Hofprobe', records: extra });
  assert.deepEqual(cp.records.story, extra.story);
  assert.deepEqual(cp.records.ability, extra.ability);
  assert.notEqual(cp.records.story, extra.story, 'unabhängige Kopie');
  assert.equal(Object.keys(cp.records.inventory).length, 2);
  assert.equal(cp.records.world.info.name, 'Hofprobe');
  const blocks = C.blockTable();
  assert.doesNotThrow(() => W.validateWorld(cp, { blocks, validatePlace: P.validatePlace }));
  const plain = S.newWorld({ generator: C.WORLD.generator, bounds: C.WORLD.bounds, places: C.worldPlaces(), startItems: {} });
  assert.deepEqual(Object.keys(plain.records), ['inventory'], 'ohne Angabe wie bisher');
});

test('Prüfdaten der Hofprobe: Ort und Zwischenstand sind gültig, das Bündel liegt im Licht des Beispielfadens', () => {
  const fix = hofprobe();
  const blocks = C.blockTable();
  const place = probePlace(fix);
  assert.doesNotThrow(() => P.validatePlace(place, blocks));
  const cp = hofprobeCheckpoint(fix);
  assert.doesNotThrow(() => W.validateWorld(cp, { blocks, validatePlace: P.validatePlace }));
  const locked = hofprobeCheckpoint(fix, { locked: true });
  assert.equal(locked.records.ability, undefined);
  assert.equal(locked.records.story, undefined);
  const seeds = fix.place.boxes.find((b) => b[2] === 'block.seeds')[0];
  assert.equal(T.lightsCell(fix.threadRecord.a, fix.spots.H1, seeds), true);
  assert.equal(fix.steps.length, 34);
});
