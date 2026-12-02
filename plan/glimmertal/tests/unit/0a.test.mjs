// 0A · Store und Prüfbasis — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/0a.test.mjs
// Paketbestand gegen `parts`, Fassungen, gemeinsame Prüfdaten und der steuerbare Testtransport.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod, shippedParts, catalogEntry } from '../lib.mjs';
import { testBlocks, edgePlace, actionsScript, checkpointFor } from '../fixtures/index.mjs';
import { createTransportPair } from '../fixtures/transport.mjs';

test('Katalog: Eintrag unter Spiele, parts nennt genau die ausgelieferten Dateien', async () => {
  const e = await catalogEntry('glimmer');
  assert.ok(e, 'Eintrag glimmer fehlt in catalog/spiele.js');
  assert.equal(e.name, 'Glimmertal');
  assert.equal(e.category, 'Spiele');
  assert.ok(fs.existsSync(path.join(APPS, 'glimmer.js')), 'Hauptmodul store/apps/glimmer.js fehlt');
  assert.deepEqual([...e.parts].sort(), shippedParts(), 'parts und Dateien unter store/apps/glimmer/ weichen ab');
  assert.equal(new Set(e.parts).size, e.parts.length, 'parts enthält Doppelte');
});

test('Fassungen: Katalogversion gleich VERSIONS.app, Verträglichkeit der Gegenstelle', async () => {
  const { VERSIONS, SUPPORTED, compatible } = await import(mod('glimmer/versions.js'));
  const e = await catalogEntry('glimmer');
  assert.equal(e.version, VERSIONS.app);
  assert.deepEqual(compatible({ protocol: VERSIONS.protocol, format: VERSIONS.world, generator: VERSIONS.generator }), { ok: true });
  const bad = compatible({ protocol: 99, format: 1, generator: 1 });
  assert.equal(bad.ok, false);
  assert.equal(bad.field, 'protocol');
  assert.equal(bad.theirs, 99);
  assert.equal(compatible({ protocol: VERSIONS.protocol, format: 1 }).field, 'generator');
  assert.ok(SUPPORTED.generator.includes(0), 'Generator 0 (leere Prüfwelt) muss lesbar sein');
});

test('Testpalette: die vier Beispielblöcke, Luft hat Index 0', () => {
  const blocks = testBlocks();
  assert.deepEqual(blocks.list.map((b) => b.id), ['block.air', 'block.grass', 'block.stone', 'block.plank']);
  assert.equal(blocks.index['block.air'], 0);
  assert.equal(blocks.index['block.plank'], 3);
  for (const def of blocks.list) {
    for (const key of ['solid', 'transparent', 'lightThrough', 'breakable']) assert.equal(typeof def[key], 'boolean', `${def.id}.${key}`);
  }
  assert.equal(blocks.list[0].solid, false);
  assert.ok(blocks.list.slice(1).every((b) => b.solid && Array.isArray(b.color) && b.color.length === 3));
});

test('Testort: Form PlaceV1, Anker landet im Nachbarstück', () => {
  const { origin, place, expect } = edgePlace();
  assert.deepEqual(origin, [15, 0, 0]);
  assert.equal(place.format, 1);
  assert.deepEqual(place.size, [3, 2, 1]);
  assert.equal(place.palette[0], 'block.air');
  const seen = new Set();
  for (const [x, y, z, p] of place.cells) {
    assert.ok(x >= 0 && x < place.size[0] && y >= 0 && y < place.size[1] && z >= 0 && z < place.size[2], 'Zelle außerhalb der Größe');
    assert.ok(p >= 0 && p < place.palette.length, 'Palettenindex');
    assert.ok(!seen.has(`${x},${y},${z}`), 'doppelte Zelle');
    seen.add(`${x},${y},${z}`);
  }
  assert.ok(place.cells.some(([, , , p]) => p === 0), 'eine ausdrückliche Luftzelle gehört zum Beispiel');
  const door = place.anchors.find((a) => a.id === 'door');
  const world = door.pos.map((v, i) => v + origin[i]);
  assert.deepEqual(world, [16, 1, 0]);
  assert.deepEqual(world.map((v) => Math.floor(v / 16)), expect.void.anchor.chunk);
  assert.equal(Math.floor(15 / 16), 0);
  assert.equal(Math.floor(-1 / 16), -1, 'Teilstückkoordinate westlich des Ursprungs');
});

test('Aktionsfolge: in sich stimmig (Zähler, Material, Revisionen)', () => {
  const script = actionsScript();
  const state = checkpointFor(script);
  assert.equal(state.rev, 0);
  assert.deepEqual(Object.keys(state.actors), ['a', 'b']);
  let rev = 0;
  const plank = { a: script.inventory.a.items['block.plank'], b: script.inventory.b.items['block.plank'] };
  for (const step of script.steps) {
    const { action, expect } = step;
    if (expect.delta) { rev += 1; assert.equal(expect.rev, rev, step.name); }
    assert.equal(expect.worldRev, rev, step.name);
    if (expect.delta && expect.accepted) plank[action.actorId] += action.kind === 'block.set' ? -1 : 1;
  }
  assert.equal(script.final.rev, rev);
  assert.equal(script.final.inventory.a.items['block.plank'], plank.a);
  assert.equal(script.final.inventory.b.items['block.plank'], plank.b);
});

test('Testtransport: geordnet zustellen, anhalten, trennen, verspätete Bewegungsmeldung', async () => {
  const pair = createTransportPair();
  const got = { a: [], b: [] };
  const states = { a: [], b: [] };
  const a = pair.end('a', { onMessage: (ch, m) => got.a.push([ch, m]), onState: (s) => states.a.push(s) });
  const b = pair.end('b', { onMessage: (ch, m) => got.b.push([ch, m]), onState: (s) => states.b.push(s) });
  assert.equal(a.send('reliable', { type: 'hello' }), false, 'vor connect() geht nichts hinaus');
  pair.connect();
  assert.deepEqual(states, { a: ['open'], b: ['open'] });

  a.send('reliable', { type: 'hello', n: 1 });
  a.send('reliable', { type: 'ready', n: 2 });
  await Promise.resolve();
  assert.deepEqual(got.b.map(([, m]) => m.n), [1, 2]);

  pair.hold();
  b.send('fast', { type: 'move', seq: 1 });
  b.send('fast', { type: 'move', seq: 2 });
  b.send('reliable', { type: 'action', actionId: 1 });
  assert.equal(pair.pending().length, 3);
  assert.equal(pair.reverseFast(), 2);
  assert.equal(pair.pump(), 3);
  assert.deepEqual(got.a.map(([, m]) => m.seq ?? m.type), [2, 1, 'action'], 'fast kommt verdreht an, reliable bleibt an seinem Platz');

  a.send('reliable', { type: 'syncPart', index: 0 });
  a.send('reliable', { type: 'syncPart', index: 1 });
  a.send('reliable', { type: 'syncPart', index: 2 });
  pair.cutAfter(2);
  pair.pump();
  assert.equal(got.b.filter(([, m]) => m.type === 'syncPart').length, 2, 'nach zwei Teilen bricht die Verbindung ab');
  assert.equal(pair.open, false);
  assert.equal(states.a.at(-1), 'closed');
  assert.equal(pair.log.at(-1).dropped, true);

  pair.connect();
  pair.release();
  const sent = { type: 'delta', blocks: [{ pos: [16, 1, 0], blockId: 'block.plank' }] };
  a.send('reliable', sent);
  await Promise.resolve();
  assert.deepEqual(got.b.at(-1)[1], sent);
  assert.notEqual(got.b.at(-1)[1], sent, 'Nachrichten kommen als Kopie an');
  assert.throws(() => a.send('irgendwas', {}), /unbekannter Kanal/);
});
