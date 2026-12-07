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
  assert.deepEqual(blocks.list.slice(0, 5).map((b) => [b.id, b.light]), [['block.air', 0], ['block.grass', 0], ['block.stone', 0], ['block.plank', 0], ['block.lantern', 14]]);
  // seit Phase 2 leuchten auch Ofen und Schmiede (technik.md 11.1)
  // Leuchtende Blöcke bis zum Ende der Tabelle nach 6FIN; spätere Lampen (7B) prüfen ihre eigenen Prüfungen
  assert.deepEqual(blocks.list.slice(0, blocks.index['block.crown_glow'] + 1).filter((b) => b.light > 0).map((b) => [b.id, b.light]), [['block.lantern', 14], ['block.oven', 6], ['block.forge', 8], ['block.ore_glimmer', 5], ['block.lichtsaat', 14], ['block.crown_glow', 13]]);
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

// ---------- Probestollen ----------
test('Probestollen: gültiger Ort im Fels, vom Hofweg bis zur Nische begehbar, ohne Himmel über den Gängen', async () => {
  const { default: stollen, STOLLEN_ORIGIN } = await import(mod('glimmer/content/places/stollen.js'));
  const { default: hof, WEIDENHANG_ORIGIN } = await import(mod('glimmer/content/places/weidenhang.js'));
  const { validatePlace, placeAnchors } = await import(mod('glimmer/place-format.js'));
  const { createWorld } = await import(mod('glimmer/world/chunks.js'));
  const { solidAt } = await import(mod('glimmer/world/collision.js'));
  const blocks = createBlocks();
  assert.deepEqual(validatePlace(stollen, blocks), JSON.parse(JSON.stringify(stollen)), 'der Bauplan ist schon in geprüfter Form');
  assert.deepEqual(WORLD.places.map((p) => p.placeId), ['weidenhang', 'stollen', 'lindhain']);
  assert.deepEqual(worldPlaces()[1].origin, [...STOLLEN_ORIGIN]);

  const meta = { seed: 20261202, generator: WORLD.generator, bounds: WORLD.bounds };
  const bare = createWorld({ meta, places: [{ origin: [...WEIDENHANG_ORIGIN], place: hof }], blocks });
  const world = createWorld({ meta, places: worldPlaces(), blocks });
  const hofCells = new Set(hof.cells.map(([x, y, z]) => [x + WEIDENHANG_ORIGIN[0], y + WEIDENHANG_ORIGIN[1], z + WEIDENHANG_ORIGIN[2]].join(',')));
  for (const [x, y, z, p] of stollen.cells) {
    const w = [x + STOLLEN_ORIGIN[0], y + STOLLEN_ORIGIN[1], z + STOLLEN_ORIGIN[2]];
    assert.ok(!hofCells.has(w.join(',')), `Zelle ${w} gehört schon zum Hof`);
    if (stollen.palette[p] === 'block.air') assert.notEqual(bare.getBlock(...w), 'block.air', `Luftzelle ${w} räumt nichts frei`);
  }
  // begehbar: Füße und Kopf frei, fester Boden, Stufen von einer Zelle
  const stand = (x, y, z) => !solidAt(world, x, y, z) && !solidAt(world, x, y + 1, z) && solidAt(world, x, y - 1, z);
  const anchors = Object.fromEntries(placeAnchors(stollen, STOLLEN_ORIGIN).map((a) => [a.id, a.pos]));
  const start = [15, 20, 1];                               // Ende des Hofwegs
  assert.ok(stand(...start) && stand(...anchors.eingang) && stand(...anchors.biegung) && stand(...anchors.nische));
  const seen = new Set([start.join(',')]);
  const queue = [start];
  while (queue.length) {
    const [x, y, z] = queue.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) {
      const c = [x + dx, y + dy, z + dz];
      if (Math.abs(c[0]) > 40 || Math.abs(c[2]) > 40 || !stand(...c) || (dy === 1 && solidAt(world, x, y + 2, z))) continue;
      if (!seen.has(c.join(','))) { seen.add(c.join(',')); queue.push(c); }
    }
  }
  for (const id of ['eingang', 'biegung', 'nische']) assert.ok(seen.has(anchors[id].join(',')), `${id} ist vom Hofweg aus erreichbar`);
  for (const [x, z] of [[25, 8], [26, 12], [16, 11], [6, 11]]) assert.equal(world.skyTop(x, z), 19, `über dem Gang bei ${x},${z} liegt die Plateaudecke`);
});

test('Probestollen: Tageslicht auf der Treppe, kein Himmelslicht in der Tiefe, eine Laterne leuchtet über die Teilstückgrenze', async () => {
  const { createWorld } = await import(mod('glimmer/world/chunks.js'));
  const blocks = createBlocks();
  const world = createWorld({ meta: { seed: 20261202, generator: WORLD.generator, bounds: WORLD.bounds }, places: worldPlaces(), blocks });
  const sky = (x, y, z) => world.lightAt(x, y, z).sky;
  const local = (x, y, z) => world.lightAt(x, y, z).local;
  assert.equal(sky(17, 20, 1), 15, 'vor dem Tor ist Tag');
  assert.equal(sky(20, 17, 1), 15, 'die oberen Stufen liegen unter freiem Himmel');
  const stairs = [21, 22, 23, 24].map((x) => sky(x, 37 - x, 1));
  assert.deepEqual(stairs, [...stairs].sort((a, b) => b - a), 'nach unten wird es dunkler');
  assert.ok(sky(25, 13, 1) > 0 && sky(25, 13, 1) < 10, 'am Absatz kommt noch Tageslicht an');
  for (const cell of [[25, 13, 9], [25, 13, 11], [16, 13, 11], [9, 13, 12], [6, 13, 11]]) {
    assert.deepEqual(world.lightAt(...cell), { sky: 0, local: 0 }, `Zelle ${cell} liegt ohne Laterne im Dunkeln`);
  }
  // Laterne auf dem Boden des Westgangs, eine Zelle neben der Teilstückgrenze x 15 | 16
  const hit = world.applyChanges([{ pos: [17, 13, 11], blockId: 'block.lantern' }]).map((c) => c.join(','));
  for (const chunk of ['0,0,0', '1,0,0']) assert.ok(hit.includes(chunk), `Teilstück ${chunk} bekommt neues Licht`);
  assert.equal(local(17, 13, 11), 14);
  assert.ok(local(15, 13, 12) >= 10 && local(18, 13, 12) >= 10, 'hell auf beiden Seiten der Grenze');
  assert.ok(local(25, 13, 11) >= 4, 'das Licht reicht bis zur Biegung');
  assert.ok(local(9, 13, 12) >= 4 && local(6, 13, 11) < local(9, 13, 12), 'zur Nische hin nimmt es ab');
  assert.equal(sky(16, 13, 11), 0, 'Himmelslicht bleibt aus');
  const gone = world.applyChanges([{ pos: [17, 13, 11], blockId: 'block.air' }]).map((c) => c.join(','));
  assert.deepEqual(gone, hit, 'Entfernen meldet dieselben Teilstücke');
  assert.deepEqual(world.lightAt(15, 13, 12), { sky: 0, local: 0 });
});
