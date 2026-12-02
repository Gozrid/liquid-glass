// 1I · Gemeinsame Bausteine der Phase 1 — reine Prüfungen der Integration in Node:
//   node --test plan/glimmertal/tests/unit/1i-basis.test.mjs
// content/looks.js (Aussehen, technik.md 9.5), content/gestures.js (Gesten, 9.6), Blocktabelle mit Leuchten (9.3),
// Weltanlage mit den Datensätzen der Phase 1 (9.1) und der Speichervertrag (9.2) gegen den Speicherersatz.
// state.applyDelta gegen die Simulation prüft unit/0e-welt.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const L = await import(mod('glimmer/content/looks.js'));

test('Aussehen: Vorgaben sind gültig und entsprechen den Figuren der Phase 0', () => {
  for (const slot of [1, 2]) {
    const look = L.defaultLook(slot);
    assert.deepEqual(L.validateLook(look), look);
    assert.deepEqual(Object.keys(L.validateLook(look)), [...L.LOOK_FIELDS]);
    assert.notEqual(L.defaultLook(slot), L.DEFAULT_LOOKS[slot], 'unabhängige Kopie');
  }
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.006);
  assert.ok(near(L.colorOf('topColor', L.DEFAULT_LOOKS[1].topColor), [0.93, 0.47, 0.38]));
  assert.ok(near(L.colorOf('bottomColor', L.DEFAULT_LOOKS[1].bottomColor), [0.3, 0.35, 0.56]));
  assert.ok(near(L.colorOf('hairColor', L.DEFAULT_LOOKS[1].hairColor), [0.44, 0.27, 0.15]));
  assert.ok(near(L.colorOf('skin', L.DEFAULT_LOOKS[1].skin), [0.97, 0.8, 0.66]));
  assert.ok(near(L.colorOf('topColor', L.DEFAULT_LOOKS[2].topColor), [0.29, 0.68, 0.66]));
  assert.ok(near(L.colorOf('bottomColor', L.DEFAULT_LOOKS[2].bottomColor), [0.45, 0.34, 0.27]));
  assert.ok(near(L.colorOf('hairColor', L.DEFAULT_LOOKS[2].hairColor), [0.88, 0.72, 0.36]));
  assert.ok(near(L.colorOf('skin', L.DEFAULT_LOOKS[2].skin), [0.92, 0.74, 0.6]));
  assert.equal(L.defaultLook(7).body, L.DEFAULT_LOOKS[1].body, 'unbekannter Platz fällt auf Platz 1 zurück');
});

test('Aussehen: Prüfung nennt Feld und Grund', () => {
  const ok = L.defaultLook(1);
  const fails = (value, field, reason) => assert.throws(() => L.validateLook(value), (err) => err.name === 'LookError' && err.field === field && err.reason === reason);
  fails(null, null, 'not_object');
  fails([], null, 'not_object');
  fails({ ...ok, hair: 'irokese' }, 'hair', 'unknown');
  fails({ ...ok, skin: L.LOOKS.skin.length }, 'skin', 'out_of_range');
  fails({ ...ok, eyes: 1.5 }, 'eyes', 'out_of_range');
  fails({ ...ok, topColor: '0' }, 'topColor', 'out_of_range');
  fails({ ...ok, hut: 'zylinder' }, 'hut', 'unknown_field');
  const { body, ...rest } = ok;
  fails(rest, 'body', 'unknown');
  assert.ok(L.sameLook(ok, { ...ok }));
  assert.ok(!L.sameLook(ok, { ...ok, top: 'pulli' }));
  assert.throws(() => L.colorOf('hair', 0), /Keine Farbliste/);
});

test('Aussehen: Tabellen sind eingefroren, Kennungen eindeutig', () => {
  for (const key of ['body', 'hair', 'top']) {
    const ids = L.LOOKS[key].map((f) => f.id);
    assert.equal(new Set(ids).size, ids.length, key);
    assert.ok(Object.isFrozen(L.LOOKS[key]) && Object.isFrozen(L.LOOKS[key][0]));
  }
  for (const key of ['skin', 'hairColor', 'eyes', 'topColor', 'bottomColor']) {
    assert.ok(L.LOOKS[key].every((c) => c.length === 3 && c.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)), key);
  }
});

// ---------- Gesten ----------
const G = await import(mod('glimmer/content/gestures.js'));

test('Gesten: Tabelle, Dauer und gehaltene Gesten', () => {
  assert.deepEqual(G.GESTURES.map((g) => g.id), ['wave', 'heart', 'thumbs', 'come', 'look', 'laugh', 'sit', 'dance', 'hug']);
  for (const g of G.GESTURES) assert.ok(g.hold ? g.ticks === undefined : g.ticks > 0, g.id);
  assert.equal(G.gestureDef('wave').name, 'Winken');
  assert.equal(G.gestureDef('nope'), null);
  const wave = { kind: 'wave', tick: 100, pos: [0, 20, 0] };
  assert.equal(G.gestureActive(wave, 100, [5, 20, 5]), true, 'zeitlich begrenzte Geste hängt nicht am Ort');
  assert.equal(G.gestureActive(wave, 149, [0, 20, 0]), true);
  assert.equal(G.gestureActive(wave, 150, [0, 20, 0]), false);
  assert.equal(G.gestureActive(wave, 99, [0, 20, 0]), false, 'Geste aus der Zukunft');
  const sit = { kind: 'sit', tick: 100, pos: [0, 20, 0] };
  assert.equal(G.gestureActive(sit, 100000, [0.2, 20, 0.2]), true, 'Sitzen bleibt, solange die Figur am Platz ist');
  assert.equal(G.gestureActive(sit, 101, [0.5, 20, 0]), false, 'Sitzen endet mit der Bewegung');
  assert.equal(G.gestureActive(null, 5, [0, 0, 0]), false);
  assert.equal(G.gestureActive({ kind: 'nope', tick: 0 }, 5, [0, 0, 0]), false);
});

// ---------- Blocktabelle und Weltanlage ----------
const { BLOCKS, createBlocks } = await import(mod('glimmer/content/blocks.js'));
const S = await import(mod('glimmer/state.js'));
const { WORLD, worldPlaces } = await import(mod('glimmer/content/catalog.js'));

test('Blocktabelle: Leuchten je Block, Laterne an fünfter Stelle', () => {
  const blocks = createBlocks();
  assert.deepEqual(blocks.list.map((b) => [b.id, b.light]), [['block.air', 0], ['block.grass', 0], ['block.stone', 0], ['block.plank', 0], ['block.lantern', 14]]);
  assert.equal(createBlocks([{ ...BLOCKS[0] }, { id: 'x', name: 'X', solid: true, transparent: false, lightThrough: false, breakable: true, color: null }]).list[1].light, 0, 'fehlendes light gilt als 0');
  assert.equal(createBlocks([{ ...BLOCKS[0] }, { ...BLOCKS[4], light: 99 }]).list[1].light, 15, 'light bleibt in 0…15');
});

const fresh = (name) => S.newWorld({ seed: 7, generator: WORLD.generator, bounds: WORLD.bounds, places: worldPlaces(), startItems: { 'block.plank': 100 }, name,
  bar: ['block.plank', null, null, null, null, null, null, null, null], looks: L.DEFAULT_LOOKS });

test('Weltanlage: Name, Leiste, Aussehen und Startzeit als Datensätze', () => {
  const cp = fresh('Unser Hof');
  const [a, b] = Object.keys(cp.actors);
  assert.equal(S.worldName(cp), 'Unser Hof');
  assert.deepEqual(cp.records.inventory[a], { items: { 'block.plank': 100 }, bar: ['block.plank', null, null, null, null, null, null, null, null] });
  assert.deepEqual([cp.records.look[a], cp.records.look[b]], [L.defaultLook(1), L.defaultLook(2)]);
  assert.equal(S.newWorld({ generator: 1, bounds: WORLD.bounds, places: worldPlaces(), tick: 9000 }).clock.tick, 9000);
  const plain = S.newWorld({ generator: 1, bounds: WORLD.bounds, places: worldPlaces(), startItems: { 'block.plank': 1 } });
  assert.deepEqual(Object.keys(plain.records), ['inventory'], 'ohne die neuen Angaben bleibt die Form der Phase 0');
  assert.equal(S.worldName(plain), 'Glimmertal');
});

test('applyDeltas: Folge am Stück gleich Schritt für Schritt, Eingabe bleibt unverändert', async () => {
  const { sampleDeltas } = await import('../fixtures/store-contract.mjs');
  const cp = fresh('Hof');
  const before = JSON.stringify(cp);
  const deltas = sampleDeltas(cp, 20);
  let step = cp;
  for (const d of deltas) step = S.applyDelta(step, d);
  assert.deepEqual(S.applyDeltas(cp, deltas), step);
  assert.equal(JSON.stringify(cp), before);
  assert.deepEqual(S.applyDeltas(cp, []), cp);
  assert.throws(() => S.applyDeltas(cp, [deltas[0], deltas[2]]), /passt nicht/);
});

// ---------- Speichervertrag gegen den Speicherersatz ----------
const { storeCases } = await import('../fixtures/store-contract.mjs');
const { createMemoryProfile, createMemoryLibrary } = await import('../fixtures/memory-store.mjs');

const env = {
  profile() {
    const profile = createMemoryProfile();
    let clock = 1000;
    return { library: async () => createMemoryLibrary({ profile, applyDeltas: S.applyDeltas, hashState: S.hashState, now: () => (clock += 1) }) };
  },
  newWorld: (name) => fresh(name),
  applyDeltas: S.applyDeltas,
  hashState: S.hashState,
};
for (const c of storeCases(env)) test(`Speichervertrag (Ersatz): ${c.name}`, () => c.run());
