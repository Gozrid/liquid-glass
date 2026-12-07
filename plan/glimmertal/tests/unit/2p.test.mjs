// 2P · Speicher und Inhaltsstand — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/2p.test.mjs
// technik.md 11.10: CONTENT, contentOf und upgradeContent in save/migrations.js (Ausstattung, Geld, Energie, Kalender, Patches,
// kanonische Reihenfolge, gleicher Fingerabdruck auf zwei Geräten, Ablehnungen), info.content und Gegenstände in
// validateWorld (save/codec.js), die Musterwelten world-v1, backup-v1 und world-v2 samt erwarteten Fingerabdrücken nach dem
// Heben, das Journal des Weltspeichers und die fableOS-Sicherung mit Welten auf Inhaltsstand 2 (Ersatz-Datenbank).
// HOF_PATCHES liefert B parallel: hier gilt die eigene Prüfliste PATCHES aus fixtures/saves/world-v2.make.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mod } from '../lib.mjs';
import { FIXTURES, hofprobeCheckpoint } from '../fixtures/index.mjs';
import { fakeData, fakeDb } from '../fixtures/fake-db.mjs';
import { PATCHES, worldOf } from '../fixtures/saves/world-v2.make.mjs';

const S = await import(mod('glimmer/state.js'));
const { WORLD, CHAPTERS, blockTable, worldPlaces, chapterWorld, startBar } = await import(mod('glimmer/content/catalog.js'));
const { ITEMS } = await import(mod('glimmer/content/items.js'));
const { DEFAULT_LOOKS } = await import(mod('glimmer/content/looks.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const C = await import(mod('glimmer/save/codec.js'));
const M = await import(mod('glimmer/save/migrations.js'));
const upgradeHof = (state, options = {}) => M.upgradeContent(state, { ...options, target: 2 });
const B = await import(mod('glimmer/save/backup.js'));
const { createWorldLibrary } = await import(mod('glimmer/save/world-store.js'));
const { tickAt, ENERGY_MAX } = await import(mod('glimmer/sim/clock.js'));

const blocks = blockTable();
const validate = (cp) => C.validateWorld(cp, { blocks, validatePlace });
const wire = (v) => JSON.parse(JSON.stringify(v));
const saves = (name) => fs.readFileSync(path.join(FIXTURES, 'saves', name), 'utf8');
const v1Expect = JSON.parse(saves('world-v1.expect.json'));
const backupExpect = JSON.parse(saves('backup-v1.expect.json'));
const v2Expect = JSON.parse(saves('world-v2.expect.json'));
const KIT = v2Expect.lift.kit;
const libFor = (db) => createWorldLibrary({ db, applyDeltas: S.applyDeltas, hashState: S.hashState, validate, flushEvery: 60000 });
const v1 = () => C.decodeWorld(saves('world-v1.glimmertal.world'), { validate });
const lift = async (state, { patches = PATCHES, kit = KIT } = {}) => upgradeHof(state, { patches, kit, getBlock: (await worldOf(state)).getBlock });
const comparePos = (a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0];
const recordKey = (r) => `${r.collection}\u0000${r.id}`;
const worldError = (reason, field) => (e) => {
  assert.equal(e.name, 'WorldError', e.stack);
  assert.equal(e.reason, reason, e.message);
  assert.equal(e.code, reason);
  if (field !== undefined) assert.equal(e.field, field, e.message);
  return true;
};
/** Object mit umgekehrter Schlüsselreihenfolge, rekursiv: gleicher Inhalt, andere Anordnung (zweites Gerät). */
const reversed = (v) => (Array.isArray(v) ? v.map(reversed) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).reverse().map((k) => [k, reversed(v[k])])) : v);

test('CONTENT und contentOf: ohne Angabe 1, sonst die ganze Zahl aus world.info', () => {
  assert.equal(M.CONTENT, 5);
  assert.equal(M.contentOf({}), 1);
  assert.equal(M.contentOf(null), 1);
  assert.equal(M.contentOf({ records: { world: { info: { name: 'A' } } } }), 1);
  assert.equal(M.contentOf({ records: { world: { info: { name: 'A', content: 2 } } } }), 2);
  assert.equal(M.contentOf({ records: { world: { info: { name: 'A', content: 7 } } } }), 7);
  for (const bad of [0, -1, 1.5, '2', null]) assert.equal(M.contentOf({ records: { world: { info: { name: 'A', content: bad } } } }), 1, String(bad));
  assert.equal(M.contentOf(v1()), 1, 'Musterwelt der Phase 1');
});

test('upgradeContent an world-v1: eine Änderung content.2 mit Ausstattung, Geld, Energie, Kalender, Patches und info.content', async () => {
  const state = v1();
  const before = wire(state);
  const delta = await lift(state);
  assert.deepEqual(state, before, 'der Stand bleibt unverändert');
  assert.deepEqual(Object.keys(delta).sort(), ['blocks', 'cause', 'prevRev', 'records', 'rev', 'worldId']);
  assert.deepEqual([delta.worldId, delta.prevRev, delta.rev, delta.cause], [state.worldId, 40, 41, 'content.2']);
  assert.deepEqual(delta, wire(delta), 'JSON-fähig');

  // Blöcke: nach y, z, x, nur wo from steht, Patches der Reihe nach
  assert.deepEqual(delta.blocks.map((e) => e.pos), [...delta.blocks.map((e) => e.pos)].sort(comparePos), 'Blöcke nach y, z, x');
  assert.deepEqual(delta.blocks, v2Expect.upgrade.blocks);
  const at = new Map(delta.blocks.map((e) => [e.pos.join(','), e.blockId]));
  for (const z of [0, 1, 2]) {
    assert.equal(at.get(`17,19,${z}`), 'block.water', `Bach bei z ${z}`);
    assert.equal(at.get(`17,18,${z}`), 'block.gravel', `Bett bei z ${z}`);
  }
  assert.equal(at.get('16,19,1'), 'block.dirt', 'zweiter Patch sieht den Sand des ersten');
  assert.equal(at.get('16,19,0'), 'block.sand');
  assert.equal(at.get('15,19,1'), 'block.gravel', 'Zelle des Orts (Ende des Hofwegs)');
  assert.equal(at.has('-6,19,3'), false, 'von Hand geänderte Zelle bleibt');
  assert.equal(delta.blocks.length, 10);

  // Datensätze: nach Sammlung und Kennung
  const keys = delta.records.map(recordKey);
  assert.deepEqual(keys, [...keys].sort(), 'Datensätze nach Sammlung und Kennung');
  assert.equal(new Set(keys).size, keys.length, 'jeder Datensatz einmal');
  const rec = (collection, id) => delta.records.find((r) => r.collection === collection && r.id === id)?.value;
  const [a, b] = Object.keys(state.actors).sort();
  assert.equal(state.actors[a].slot, 1);
  assert.deepEqual(rec('inventory', a).items, {
    'block.bed': 2, 'block.crate': 1, 'block.grass': 13, 'block.lantern': 3, 'block.plank': 41, 'block.stone': 14, 'block.trough': 1,
    'block.workbench': 1, 'item.seed.carrot': 6, 'item.tool.can.wood': 1, 'item.tool.hoe.wood': 1,
  }, 'Platz 1: each und shared');
  assert.deepEqual(rec('inventory', a).bar, ['block.plank', 'block.stone', 'block.grass', 'block.lantern', 'item.tool.hoe.wood', 'item.tool.can.wood', 'item.seed.carrot', 'block.bed', 'block.crate']);
  assert.deepEqual(rec('inventory', b).items, {
    'block.grass': 12, 'block.lantern': 4, 'block.plank': 41, 'block.stone': 14, 'item.seed.carrot': 6, 'item.tool.can.wood': 1, 'item.tool.hoe.wood': 1,
  }, 'Platz 2: nur each');
  assert.deepEqual(rec('inventory', b).bar, ['block.plank', 'block.stone', 'block.grass', 'block.lantern', 'item.tool.hoe.wood', 'item.tool.can.wood', 'item.seed.carrot', null, null]);
  for (const id of [a, b]) assert.deepEqual(rec('energy', id), { value: ENERGY_MAX, max: ENERGY_MAX });
  assert.deepEqual(rec('purse', 'main'), { coins: KIT.coins });
  for (const c of ['calendar', 'farmday', 'tradeday']) assert.deepEqual(rec(c, 'main'), { day: 1 }, c);
  assert.deepEqual(rec('world', 'info'), { name: 'Musterhof', content: 2 });
  assert.deepEqual([...new Set(delta.records.map((r) => r.collection))], ['calendar', 'energy', 'farmday', 'inventory', 'purse', 'tradeday', 'world']);

  // Anwenden: gültig, Inhaltsstand 2, erwarteter Fingerabdruck, ein zweites Heben ändert nichts
  const next = validate(S.applyDelta(state, delta));
  assert.equal(next.rev, 41);
  assert.equal(M.contentOf(next), 2);
  assert.equal(await S.hashState(next), v2Expect.lift.worlds['world-v1'].hash);
  assert.equal(await S.hashState(next), await S.hashState(S.applyDelta(state, delta)), 'validateWorld ändert den gehobenen Stand nicht');
  assert.equal(await lift(next), null, 'schon gehoben: null');
  assert.equal(upgradeHof(next, { kit: KIT }), null, 'auch ohne getBlock und Patches');
  const world = await worldOf(next);
  for (const z of [0, 1, 2]) assert.equal(world.getBlock(17, 19, z), 'block.water');
  assert.equal(world.getBlock(-6, 19, 3), 'block.air');
});

test('Zwei Geräte heben getrennt: dieselbe Änderung, derselbe Fingerabdruck, auch bei anderer Schlüssel- und Zellenreihenfolge', async () => {
  const host = v1();
  const guest = reversed(wire(host));
  const shuffled = PATCHES.map((p) => ({ ...p, cells: [...p.cells].reverse() }));
  const d1 = await lift(host);
  const d2 = upgradeHof(guest, { patches: shuffled, kit: wire(KIT), getBlock: (await worldOf(guest)).getBlock });
  assert.equal(JSON.stringify(d1), JSON.stringify(d2), 'Änderung Zeichen für Zeichen gleich');
  // Die Reihenfolge im kit-Objekt (dieselbe Tabelle auf beiden Geräten) legt nur fest, auf welchen Platz der Leiste ein
  // Posten kommt. Bestände, Blöcke und alle übrigen Datensätze hängen nicht davon ab.
  const d3 = await lift(host, { kit: reversed(KIT) });
  const strip = (d) => ({ ...d, records: d.records.map((r) => (r.collection === 'inventory' ? { ...r, value: r.value.items } : r)) });
  assert.deepEqual(strip(d3), strip(d1));
  assert.notDeepEqual(d3, d1);
  const h1 = await S.hashState(S.applyDelta(host, d1));
  const h2 = await S.hashState(S.applyDelta(guest, wire(d2)));
  assert.equal(h1, h2);
  // Gastgerät faltet das empfangene Delta, Gastgeberin hebt selbst: gleich
  assert.equal(await S.hashState(S.applyDeltas(wire(host), [wire(d1)])), h1);
  assert.equal(h1, v2Expect.lift.worlds['world-v1'].hash);
});

test('Heute, volle Energie, Platz 1 nach slot, Inventar ohne Leiste, Welt ohne Namen', async () => {
  const s = wire(v1());
  const [a, b] = Object.keys(s.actors).sort();
  s.actors[a].slot = 2;
  s.actors[b].slot = 1;                                  // Platz 1 ist die zweite Kennung
  s.clock.tick = tickAt(17, 20, 30);                     // 3. Sommer, abends
  s.records.energy = { [a]: { value: 12, max: 120 } };
  s.records.inventory[a] = { items: { 'block.plank': 2 } };   // ohne Leiste
  delete s.records.world;
  const delta = upgradeHof(s, { kit: KIT });       // ohne Patches braucht es kein getBlock
  assert.deepEqual(delta.blocks, []);
  const rec = (collection, id) => delta.records.find((r) => r.collection === collection && r.id === id)?.value;
  for (const c of ['calendar', 'farmday', 'tradeday']) assert.deepEqual(rec(c, 'main'), { day: 17 }, c);
  assert.deepEqual(rec('energy', a), { value: 120, max: 120 }, 'voll bis zum eigenen max');
  assert.deepEqual(rec('energy', b), { value: ENERGY_MAX, max: ENERGY_MAX });
  assert.deepEqual(rec('inventory', a), { items: { 'block.plank': 2, 'item.seed.carrot': 6, 'item.tool.can.wood': 1, 'item.tool.hoe.wood': 1 } }, 'Platz 2 ohne Leiste: nur each, keine Leiste');
  assert.equal(rec('inventory', b).items['block.bed'], 2, 'shared an Platz 1');
  assert.deepEqual(rec('world', 'info'), { name: 'Glimmertal', content: 2 });
  const next = validate(S.applyDelta(s, delta));
  assert.equal(S.worldName(next), 'Glimmertal');
  assert.equal(M.contentOf(next), 2);
  // Hofprobe-Welt mit Saat im Bestand: Saat addiert sich, Kapitel und Freischaltungen bleiben
  const probe = validate(hofprobeCheckpoint());
  const dp = upgradeHof(probe, { kit: KIT });
  const pa = dp.records.find((r) => r.collection === 'inventory' && r.id === 'a').value;
  assert.equal(pa.items['item.seed.carrot'], (probe.records.inventory.a.items['item.seed.carrot'] ?? 0) + 6);
  assert.ok(!dp.records.some((r) => ['story', 'ability', 'field', 'thread'].includes(r.collection)));
  const pn = S.applyDelta(probe, dp);
  assert.deepEqual(pn.records.story, probe.records.story);
  assert.deepEqual(pn.records.ability, probe.records.ability);
});

test('Ablehnungen: unbekannte Blöcke in from und to, falsche Zellen, unbekannte Gegenstände, fehlende Eingaben', async () => {
  const s = v1();
  const getBlock = (await worldOf(s)).getBlock;
  const cell = (more) => [{ id: 'x', cells: [{ pos: [17, 19, 0], from: 'block.grass', to: 'block.water' }, { pos: [17, 19, 1], from: 'block.grass', to: 'block.water', ...more }] }];
  assert.throws(() => upgradeHof(s, { patches: cell({ to: 'block.lava' }), kit: KIT, getBlock }), worldError('unknown_block', 'patches[0].cells[1].to'));
  assert.throws(() => upgradeHof(s, { patches: cell({ from: 'block.moos' }), kit: KIT, getBlock }), worldError('unknown_block', 'patches[0].cells[1].from'));
  assert.throws(() => upgradeHof(s, { patches: cell({ to: undefined }), kit: KIT, getBlock }), worldError('unknown_block', 'patches[0].cells[1].to'));
  assert.throws(() => upgradeHof(s, { patches: cell({ pos: [17, 19.5, 1] }), kit: KIT, getBlock }), worldError('bad_edit', 'patches[0].cells[1]'));
  assert.throws(() => upgradeHof(s, { patches: [{ id: 'x' }], kit: KIT, getBlock }), worldError('bad_edit', 'patches[0]'));
  // die Testpalette kennt kein Wasser: unbekannt in der übergebenen Blocktabelle
  const small = { list: blocks.list.slice(0, 4), index: Object.fromEntries(blocks.list.slice(0, 4).map((d, i) => [d.id, i])) };
  assert.throws(() => upgradeHof(s, { patches: cell({}), kit: { coins: 1 }, getBlock, blocks: small }), worldError('unknown_block', 'patches[0].cells[0].to'));
  assert.throws(() => upgradeHof(s, { kit: { ...KIT, each: { 'item.gibtsnicht': 1 } } }), worldError('unknown_item', 'kit.each.item.gibtsnicht'));
  assert.throws(() => upgradeHof(s, { kit: { ...KIT, shared: { 'block.air': 1 } } }), worldError('unknown_item', 'kit.shared.block.air'));
  assert.throws(() => upgradeHof(s, { kit: { ...KIT, each: { 'block.plank': 0 } } }), TypeError);
  assert.throws(() => upgradeHof(s, { kit: { ...KIT, coins: -1 } }), TypeError);
  assert.throws(() => upgradeHof(s, {}), TypeError, 'kit fehlt');
  assert.throws(() => upgradeHof(s, { patches: PATCHES, kit: KIT }), TypeError, 'getBlock fehlt');
  assert.throws(() => upgradeHof(null, { kit: KIT }), worldError('not_object'));
  const noFirst = wire(s);
  for (const a of Object.values(noFirst.actors)) a.slot = 2;
  assert.throws(() => upgradeHof(noFirst, { kit: KIT }), worldError('bad_actor', 'actors'));
  // außerhalb der Grenzen und from === to ändern nichts
  const quiet = [{ id: 'q', cells: [{ pos: [500, 19, 0], from: 'block.air', to: 'block.water' }, { pos: [17, 19, 0], from: 'block.grass', to: 'block.grass' }] }];
  assert.deepEqual(upgradeHof(s, { patches: quiet, kit: KIT, getBlock }).blocks, []);
  // abgelehnt heißt: nichts geändert
  assert.deepEqual(s, v1());
});

test('validateWorld: info.content 1 bis CONTENT, größer too_new, sonst bad_record; Gegenstände aus knownItem', async () => {
  const base = v1();
  const withContent = (c) => { const s = wire(base); s.records.world.info.content = c; return s; };
  assert.equal(validate(withContent(1)).records.world.info.content, 1);
  assert.equal(validate(withContent(2)).records.world.info.content, 2);
  assert.equal(validate(withContent(3)).records.world.info.content, 3);
  assert.throws(() => validate(withContent(M.CONTENT + 1)), worldError('too_new', 'records.world.info.content'));
  for (const bad of [0, -2, 1.5, '2', null, true]) assert.throws(() => validate(withContent(bad)), worldError('bad_record', 'records.world.info.content'), String(bad));
  assert.ok(C.WORLD_REASONS.includes('unknown_item'));
  // Datei und Import: ein Stand mit neuerem Inhaltsstand wird als zu neu erkannt
  assert.throws(() => C.decodeWorld(C.encodeWorld(withContent(M.CONTENT + 1)), { blocks, validatePlace }), worldError('too_new'));
  const lib = libFor(fakeDb(fakeData()));
  await assert.rejects(lib.importWorld(C.encodeWorld(withContent(M.CONTENT + 1))), (e) => e.code === 'invalid_file' && e.reason === 'too_new');
  await lib.close();

  // Inventare: jede Kennung aus ITEMS und jeder Block außer Luft, in Posten und Leiste
  const rich = wire(base);
  const [a, b] = Object.keys(rich.actors).sort();
  rich.records.inventory[a].items = Object.fromEntries([...ITEMS.map((i) => i.id), ...blocks.list.slice(1).map((d) => d.id)].map((id) => [id, 3]));
  rich.records.inventory[a].bar = [...ITEMS.slice(0, 5).map((i) => i.id), 'block.water', 'block.bed', null, null];
  assert.equal(Object.keys(validate(rich).records.inventory[a].items).length, ITEMS.length + blocks.list.length - 1);
  const unknown = (mutate, field) => { const s = wire(base); mutate(s.records.inventory[b]); assert.throws(() => validate(s), worldError('unknown_item', `records.inventory.${b}.${field}`)); };
  unknown((inv) => { inv.items['item.gibtsnicht'] = 1; }, 'items.item.gibtsnicht');
  unknown((inv) => { inv.items['block.air'] = 1; }, 'items.block.air');
  unknown((inv) => { inv.bar[8] = 'item.gibtsnicht'; }, 'bar[8]');
  // die Blocktabelle der Sitzung entscheidet: ohne Wasser in der Palette ist Wasser im Inventar unbekannt
  const small = { list: blocks.list.slice(0, 8), index: Object.fromEntries(blocks.list.slice(0, 8).map((d, i) => [d.id, i])) };
  const water = wire(base);
  water.records.inventory[a].items['block.water'] = 1;
  assert.throws(() => C.validateWorld(water, { blocks: small, validatePlace }), worldError('unknown_item'));
  assert.ok(validate(water));
});

test('Musterwelten der Phase 1 laden weiter und heben sich mit erwartetem Fingerabdruck (world-v1, backup-v1, Start der Hofprobe)', async () => {
  const state = v1();
  assert.equal(await S.hashState(state), v1Expect.hash, 'world-v1 wie eingefroren');
  const got = {};
  got['world-v1'] = state;
  const section = JSON.parse(saves(backupExpect.file));
  const check = await B.checkProfileBackup(section);
  assert.deepEqual(check.worlds.map((w) => w.hash), backupExpect.worlds.map((w) => w.hash), 'backup-v1 wie eingefroren');
  const db = fakeDb(fakeData());
  await B.restoreProfileBackup(section, { db });
  const lib = libFor(db);
  for (const w of backupExpect.worlds) {
    const store = await lib.open(w.worldId);
    got[`backup-v1/${w.worldId}`] = await store.exportState();
    assert.equal(await S.hashState(got[`backup-v1/${w.worldId}`]), w.hash, `${w.name}: library.open liefert den Stand wie gespeichert`);
  }
  await lib.close();
  got['hofprobe-v1/start'] = validate(hofprobeCheckpoint());
  assert.deepEqual(Object.keys(got).sort(), Object.keys(v2Expect.lift.worlds).sort());
  for (const [name, s] of Object.entries(got)) {
    const want = v2Expect.lift.worlds[name];
    assert.equal(M.contentOf(s), 1, name);
    const delta = await lift(s);
    assert.deepEqual([delta.rev, delta.blocks.length], [want.rev, want.blocks], name);
    const next = validate(S.applyDelta(s, delta));
    assert.equal(await S.hashState(next), want.hash, `${name}: Fingerabdruck nach dem Heben`);
    assert.equal(M.contentOf(next), 2, name);
  }
});

test('Weitere Weltdateien in fixtures/saves (z. B. eine abgeschlossene Hofprobe) laden und heben sich gültig', async () => {
  const files = fs.readdirSync(path.join(FIXTURES, 'saves')).filter((f) => f.endsWith('.glimmertal.world'));
  assert.ok(files.includes('world-v1.glimmertal.world') && files.includes('world-v2.glimmertal.world'));
  for (const file of files) {
    const s = C.decodeWorld(saves(file), { validate });
    const delta = await lift(s);
    const next = delta ? validate(S.applyDelta(s, delta)) : s;
    // Der Hofschritt hebt auf Inhaltsstand 2; spätere Musterwelten (z. B. lindhain-drei-gaben-0.9, Stand 4) bleiben, wie sie sind.
    assert.equal(M.contentOf(next), Math.max(2, M.contentOf(s)), file);
    assert.equal(await lift(next), null, file);
  }
});

test('Musterwelt world-v2: Inhaltsstand 2, erwarteter Fingerabdruck, bytegleich wieder geschrieben, nichts mehr zu heben', async () => {
  const text = saves(v2Expect.file);
  const s = C.decodeWorld(text, { validate });
  assert.equal(await S.hashState(s), v2Expect.hash);
  assert.equal(C.encodeWorld(s), text, 'bytegleich');
  assert.deepEqual([s.format, s.generator, s.worldId, s.rev, S.worldName(s), M.contentOf(s), s.blockEdits.length],
    [v2Expect.format, v2Expect.generator, v2Expect.worldId, v2Expect.rev, v2Expect.name, v2Expect.content, v2Expect.blockEdits]);
  assert.deepEqual(Object.keys(s.actors).sort(), v2Expect.actors);
  assert.deepEqual(Object.keys(s.records).sort(), v2Expect.records);
  assert.equal(await lift(s), null);
  assert.ok(s.blockEdits.some((e) => e.blockId === 'block.water') && s.blockEdits.some((e) => e.blockId === 'block.bed'), 'Blöcke der Phase 2 in den Änderungen');
  assert.ok(Object.values(s.records.inventory).some((inv) => inv.items['item.tool.hoe.wood']), 'Gegenstände der Phase 2 im Inventar');
  assert.equal(v2Expect.upgrade.hash, v2Expect.lift.worlds['world-v1'].hash);
});

test('Journal: die Änderung content.2 geht wie jede andere ins Journal, nach dem Öffnen gleicher Stand', async () => {
  const data = fakeData();
  const lib = libFor(fakeDb(data));
  const info = await lib.importWorld(saves('world-v1.glimmertal.world'));
  const store = await lib.open(info.worldId);
  const state = await store.exportState();
  const delta = await lift(state);
  store.append(wire(delta));
  await store.flush();
  const want = v2Expect.lift.worlds['world-v1'].hash;
  assert.equal(await store.hashAt(41), want);
  assert.deepEqual(await store.deltas(40, 41), [delta]);
  await lib.close();
  const lib2 = libFor(fakeDb(data));
  const again = await lib2.open(info.worldId);
  const loaded = await again.exportState();
  assert.equal(loaded.rev, 41);
  assert.equal(await S.hashState(loaded), want);
  assert.equal(M.contentOf(loaded), 2);
  assert.equal(await lift(loaded), null, 'nach dem Öffnen nichts mehr zu heben');
  // Export und Import als Datei tragen den Inhaltsstand mit
  const copy = await lib2.importWorld(await lib2.exportWorld(info.worldId), { replace: true });
  assert.equal(copy.head.hash, want);
  await lib2.close();
});

test('fableOS-Sicherung: Welten auf Inhaltsstand 2 sichern, prüfen und einspielen, unverändert und mit gleichem Fingerabdruck', async () => {
  const data = fakeData();
  const lib = libFor(fakeDb(data));
  // Welt 1: world-v2 als Datei; Welt 2: eine neue Welt, im Journal gehoben und mit Hofdaten weitergespielt
  const infoV2 = await lib.importWorld(saves(v2Expect.file));
  const fresh = S.newWorld({ seed: 99, generator: WORLD.generator, bounds: WORLD.bounds, places: worldPlaces(), startItems: { ...WORLD.startItems }, name: 'Neuer Hof', tick: 0, bar: startBar(), looks: DEFAULT_LOOKS });
  const actor = Object.keys(fresh.actors).find((id) => fresh.actors[id].slot === 1);
  const store = await lib.create(fresh, { actorId: actor });
  const up = upgradeHof(fresh, { patches: [], kit: WORLD.kit });
  store.append(up);
  const after = S.applyDelta(fresh, up);
  const play = { worldId: fresh.worldId, prevRev: 1, rev: 2, cause: { actorId: actor, actionId: 1 }, blocks: [],
    records: [{ collection: 'energy', id: actor, value: { value: 97, max: 100 } }, { collection: 'field', id: '-12,19,-1', value: { pos: [-12, 19, -1], tilled: 0 } }] };
  store.append(play);
  await store.flush();
  const end = S.applyDelta(after, play);
  await lib.close();

  const section = await B.exportProfileBackup({ db: fakeDb(data) });
  const plain = JSON.parse(JSON.stringify(section));
  const checked = await B.checkProfileBackup(plain);
  const byId = Object.fromEntries(checked.worlds.map((w) => [w.worldId, w]));
  assert.equal(byId[infoV2.worldId].hash, v2Expect.hash);
  assert.equal(byId[fresh.worldId].hash, await S.hashState(end));
  assert.equal(byId[fresh.worldId].rev, 2);
  // der Abschnitt trägt Stände und Journal unverändert
  const snap = plain.snapshots.find((x) => x.worldId === infoV2.worldId && x.state);
  assert.deepEqual(snap.state, C.decodeWorld(saves(v2Expect.file), { validate }));
  assert.deepEqual(plain.events.filter((e) => e.worldId === fresh.worldId).map((e) => e.delta), [up, play].map(wire));

  const target = fakeData();
  assert.deepEqual(await B.restoreProfileBackup(plain, { db: fakeDb(target) }), { worlds: 2, drafts: 0 });
  const lib2 = libFor(fakeDb(target));
  const a = await (await lib2.open(infoV2.worldId)).exportState();
  const b = await (await lib2.open(fresh.worldId)).exportState();
  assert.equal(await S.hashState(a), v2Expect.hash);
  assert.equal(await S.hashState(b), await S.hashState(end));
  assert.deepEqual([M.contentOf(a), M.contentOf(b)], [2, 2]);
  await lib2.close();
});

test('Echte Ausstattung WORLD.kit: jede ältere Musterwelt und eine Hofprobe-Welt wie openProbe heben sich gültig', async () => {
  const states = [v1(), validate(hofprobeCheckpoint())];
  const probe = chapterWorld(CHAPTERS.fadenprobe);
  states.push(S.newWorld({ seed: probe.seed, generator: WORLD.generator, bounds: WORLD.bounds, places: probe.places, startItems: probe.startItems,
    name: probe.name, bar: startBar(), looks: DEFAULT_LOOKS, records: probe.records }));
  for (const s of states) {
    const delta = upgradeHof(s, { patches: PATCHES, kit: WORLD.kit, getBlock: (await worldOf(s)).getBlock });
    const next = validate(S.applyDelta(s, delta));
    assert.equal(M.contentOf(next), 2, S.worldName(s));
    assert.equal(next.records.purse.main.coins, WORLD.kit.coins);
    if (s.records.story) assert.deepEqual(next.records.story, s.records.story, 'Kapitel bleibt');
  }
});

test('migrations.js und codec.js: nur Module aus glimmer/, rein (keine Wanduhr, kein Zufall, kein DOM)', () => {
  for (const file of ['save/migrations.js', 'save/codec.js']) {
    const src = fs.readFileSync(new URL(mod(`glimmer/${file}`)), 'utf8');
    const code = src.replace(/^\s*\/\/.*$/gm, '');
    for (const s of [...src.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1])) {
      assert.ok(s.startsWith('./') || s.startsWith('../'), `${file}: ${s}`);
      const url = new URL(s, mod(`glimmer/${file}`));
      assert.match(url.pathname, /\/store\/apps\/glimmer\/(versions|state)\.js$|\/store\/apps\/glimmer\/(save|sim|content|world)\//, `${file}: ${s}`);
    }
    assert.ok(!/Math\.random|Date\.now|new Date|performance\.now|document\.|window\.|import\(/.test(code), file);
  }
});
