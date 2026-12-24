// 1B · fableOS-Sicherung — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/1b.test.mjs
// save/backup.js: Abschnittsformat, checkProfileBackup (gültig, leer, zu neu, kein Abschnitt, falscher Fingerabdruck,
// Lücke im Journal, fehlender Stand am Kopf und am bestätigten Kopf, unbekannte Figur, ungültiger Ort, JSON-Rundlauf),
// Mustersicherung fixtures/saves/backup-v1.json, dazu Export und Einspielen gegen die Ersatz-Datenbank fixtures/fake-db.mjs.
// Maßgeblich für Export und Einspielen bleibt der Browserlauf browser/1b.mjs auf IndexedDB.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mod } from '../lib.mjs';
import { FIXTURES } from '../fixtures/index.mjs';
import { fakeData, fakeDb, dump } from '../fixtures/fake-db.mjs';
import { sampleDeltas } from '../fixtures/store-contract.mjs';

const S = await import(mod('glimmer/state.js'));
const { WORLD, PLACES, worldPlaces, blockTable } = await import(mod('glimmer/content/catalog.js'));
const L = await import(mod('glimmer/content/looks.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const C = await import(mod('glimmer/save/codec.js'));
const { UPGRADES } = await import(mod('glimmer/save/db.js'));
const { createWorldLibrary } = await import(mod('glimmer/save/world-store.js'));
const { createDrafts } = await import(mod('glimmer/save/drafts.js'));
const B = await import(mod('glimmer/save/backup.js'));

const blocks = blockTable();
const validate = (cp) => C.validateWorld(cp, { blocks, validatePlace });
const fresh = (name) => S.newWorld({ seed: 7, generator: WORLD.generator, bounds: WORLD.bounds, places: worldPlaces(), startItems: { 'block.plank': 100 }, name,
  bar: ['block.plank', null, null, null, null, null, null, null, null], looks: L.DEFAULT_LOOKS });
const libFor = (db) => createWorldLibrary({ db, applyDeltas: S.applyDeltas, hashState: S.hashState, validate, flushEvery: 60000 });
const expectFix = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'saves/backup-v1.expect.json'), 'utf8'));
const fixture = () => JSON.parse(fs.readFileSync(path.join(FIXTURES, 'saves', expectFix.file), 'utf8'));

/** Profil mit zwei Welten und einem Entwurf auf der Ersatz-Datenbank. → { data, db, want } */
async function profile() {
  const data = fakeData();
  const db = fakeDb(data);
  const lib = libFor(db);
  const a = fresh('Journalhof');
  const da = sampleDeltas(a, 30);
  const sa = await lib.create(a, { actorId: null });
  for (const d of da) sa.append(d);
  await sa.flush();
  const b = fresh('Bestätigter Hof');
  const db2 = sampleDeltas(b, 15);
  const actorB = Object.keys(b.actors)[1];
  const sb = await lib.create(b, { actorId: actorB });
  for (const d of db2.slice(0, 10)) sb.append(d);
  await sb.put(S.applyDeltas(b, db2.slice(0, 10)));
  await sb.confirm(sb.head());
  for (const d of db2.slice(10)) sb.append(d);
  await sb.flush();
  const place = { ...structuredClone(PLACES.stollen), id: 'test.entwurf' };
  await createDrafts({ db, validatePlace, blocks }).putDraft(place);
  const want = new Map([
    [a.worldId, { rev: 30, hash: await S.hashState(S.applyDeltas(a, da)), actorId: null, name: 'Journalhof' }],
    [b.worldId, { rev: 15, hash: await S.hashState(S.applyDeltas(b, db2)), actorId: actorB, name: 'Bestätigter Hof' }],
  ]);
  await lib.close();
  return { data, db, want, a, b, actorB };
}

/** Fehler mit Code (und Grund, Feld) erwarten. */
async function rejects(p, code, { reason, field, worldId, placeId } = {}) {
  await assert.rejects(p, (e) => {
    assert.equal(e.name, 'BackupError', e.stack);
    assert.equal(e.code, code, `${e.code} (${e.reason}): ${e.message}`);
    if (reason !== undefined) assert.equal(e.reason, reason, e.message);
    if (field !== undefined) assert.equal(e.field, field, e.message);
    if (worldId !== undefined) assert.equal(e.worldId, worldId);
    if (placeId !== undefined) assert.equal(e.placeId, placeId);
    assert.ok(typeof e.message === 'string' && e.message.length > 10);
    return true;
  });
}
const sectionOf = async () => { const p = await profile(); return { ...p, section: await B.exportProfileBackup({ db: p.db }) }; };
const idxOf = (list, f) => { const i = list.findIndex(f); assert.ok(i >= 0, 'Eintrag gefunden'); return i; };

test('Abschnitt: Form, Fassungen, Datensätze unverändert, JSON-fähig', async () => {
  const { section, data, a, b } = await sectionOf();
  assert.equal(B.BACKUP_VERSION, 1);
  assert.deepEqual(Object.keys(section), ['app', 'version', 'db', 'date', 'worlds', 'snapshots', 'events', 'drafts']);
  assert.equal(section.app, 'glimmer');
  assert.equal(section.version, 1);
  assert.equal(section.db, UPGRADES.length);
  assert.ok(!Number.isNaN(Date.parse(section.date)));
  assert.deepEqual(section.worlds.map((w) => w.worldId).sort(), [a.worldId, b.worldId].sort());
  assert.equal(section.events.length, 30 + 15, 'Journal: Welt A 1–30 hinter dem Kopf, Welt B 1–15 ab Journalbeginn 0');
  assert.equal(JSON.stringify(JSON.parse(JSON.stringify(section))), JSON.stringify(section), 'JSON-Rundlauf verlustfrei (−0 in Deltas wird 0, wie in jedem JSON)');
  // Export liest genau die Datensätze der Datenbank
  const raw = JSON.parse(dump(data));
  for (const s of ['worlds', 'snapshots', 'events', 'drafts']) assert.equal(JSON.stringify(section[s]), JSON.stringify(raw[s]), s);
});

test('check: gültiger Abschnitt nennt Welten mit Fingerabdruck an der letzten Revision und Entwürfe', async () => {
  const { section, want } = await sectionOf();
  const before = JSON.stringify(section);
  const r = await B.checkProfileBackup(section);
  assert.equal(JSON.stringify(section), before, 'Prüfung ändert den Abschnitt nicht');
  assert.equal(r.worlds.length, 2);
  for (const w of r.worlds) {
    const x = want.get(w.worldId);
    assert.deepEqual({ rev: w.rev, hash: w.hash, actorId: w.actorId, name: w.name }, x);
  }
  assert.deepEqual(r.drafts, ['test.entwurf']);
  const trip = await B.checkProfileBackup(JSON.parse(JSON.stringify(section)));
  assert.deepEqual(trip, r, 'JSON-Rundlauf ergibt dasselbe Ergebnis');
});

test('check: leerer Abschnitt', async () => {
  const data = fakeData();
  const section = await B.exportProfileBackup({ db: fakeDb(data) });
  assert.deepEqual({ ...section, date: null }, { app: 'glimmer', version: 1, db: 2, date: null, worlds: [], snapshots: [], events: [], drafts: [] });
  assert.deepEqual(await B.checkProfileBackup(section), { worlds: [], drafts: [] });
  const old = { ...section, db: 1 };
  assert.deepEqual(await B.checkProfileBackup(old), { worlds: [], drafts: [] }, 'ältere Speicherfassung ist lesbar');
});

test('check: zu neu', async () => {
  const { section } = await sectionOf();
  await rejects(B.checkProfileBackup({ ...section, version: 2 }), 'too_new', { field: 'version' });
  await rejects(B.checkProfileBackup({ ...section, db: UPGRADES.length + 1 }), 'too_new', { field: 'db' });
  await rejects(B.checkProfileBackup({ ...section, version: 9, worlds: 'egal' }), 'too_new', { field: 'version' });
});

test('check: kein Abschnitt', async () => {
  const { section } = await sectionOf();
  const bad = [
    [undefined, 'section', 'not_object'], [null, 'section', 'not_object'], [[], 'section', 'not_object'], ['glimmer', 'section', 'not_object'],
    [{ ...section, app: 'notizen' }, 'app', 'not_glimmer'],
    [{ ...section, version: 0 }, 'version', 'bad_version'], [{ ...section, version: '1' }, 'version', 'bad_version'],
    [{ ...section, db: 0 }, 'db', 'bad_version'],
    [(({ events, ...rest }) => rest)(section), 'events', 'missing_field'],
    [{ ...section, extra: 1 }, 'extra', 'unknown_field'],
    [{ ...section, date: 5 }, 'date', 'bad_date'],
    [{ ...section, drafts: {} }, 'drafts', 'not_list'],
    [{ ...section, worlds: [...section.worlds, section.worlds[0]] }, `worlds[${section.worlds.length}].worldId`, 'duplicate_key'],
    [{ ...section, events: [...section.events, section.events[0]] }, `events[${section.events.length}]`, 'duplicate_key'],
    [{ ...section, drafts: [...section.drafts, section.drafts[0]] }, 'drafts[1]', 'duplicate_key'],
  ];
  for (const [s, field, reason] of bad) await rejects(B.checkProfileBackup(s), 'not_section', { field, reason });
  const cyclic = { ...section };
  cyclic.self = cyclic;
  await rejects(B.checkProfileBackup(cyclic), 'not_section', { reason: 'not_json' });
});

test('check: falscher Fingerabdruck', async () => {
  const { section, b } = await sectionOf();
  const s = structuredClone(section);
  const i = idxOf(s.snapshots, (x) => x.worldId === b.worldId && x.rev === 10);
  s.snapshots[i].state.clock.tick += 1;
  await rejects(B.checkProfileBackup(s), 'bad_history', { reason: 'hash_mismatch', field: `snapshots[${i}].hash`, worldId: b.worldId });
  const t = structuredClone(section);
  t.snapshots[i].hash = '0'.repeat(64);
  await rejects(B.checkProfileBackup(t), 'bad_history', { worldId: b.worldId });   // Kopf zeigt auf einen Stand, den es nicht mehr gibt
  const u = structuredClone(section);
  u.snapshots[i].state.rev = 11;
  await rejects(B.checkProfileBackup(u), 'bad_history', { reason: 'wrong_state' });
});

test('check: Lücke im Journal, Journal über die Revision hinaus, nicht anwendbares Delta', async () => {
  const { section, a } = await sectionOf();
  const gap = structuredClone(section);
  gap.events.splice(idxOf(gap.events, (e) => e.worldId === a.worldId && e.rev === 17), 1);
  await rejects(B.checkProfileBackup(gap), 'bad_history', { reason: 'gap', worldId: a.worldId });
  const beyond = structuredClone(section);
  const last = beyond.events.find((e) => e.worldId === a.worldId && e.rev === 30);
  beyond.events.push({ worldId: a.worldId, rev: 31, delta: { ...structuredClone(last.delta), prevRev: 30, rev: 31 } });
  await rejects(B.checkProfileBackup(beyond), 'bad_history', { reason: 'beyond_rev', worldId: a.worldId });
  const wrong = structuredClone(section);
  wrong.events[idxOf(wrong.events, (e) => e.worldId === a.worldId && e.rev === 5)].delta.rev = 6;
  await rejects(B.checkProfileBackup(wrong), 'bad_history', { reason: 'bad_event' });
  const orphan = structuredClone(section);
  orphan.events.push({ worldId: 'w-unbekannt', rev: 1, delta: { worldId: 'w-unbekannt', prevRev: 0, rev: 1 } });
  await rejects(B.checkProfileBackup(orphan), 'bad_history', { reason: 'orphan' });
  const broken = structuredClone(section);
  broken.events[idxOf(broken.events, (e) => e.worldId === a.worldId && e.rev === 4)].delta.blocks = [{ pos: 'kaputt', blockId: 'block.stone' }];
  await rejects(B.checkProfileBackup(broken), 'bad_history', { reason: 'bad_journal' });
  const unknownBlock = structuredClone(section);
  unknownBlock.events[idxOf(unknownBlock.events, (e) => e.worldId === a.worldId && e.rev === 4)].delta.blocks = [{ pos: [1, 21, 0], blockId: 'block.glas' }];
  await rejects(B.checkProfileBackup(unknownBlock), 'bad_world', { reason: 'unknown_block', worldId: a.worldId });
});

test('check: fehlender Stand am Kopf, am bestätigten Kopf und am Journalbeginn', async () => {
  const { section, a, b } = await sectionOf();
  const head = structuredClone(section);
  head.snapshots[idxOf(head.snapshots, (x) => x.worldId === a.worldId && x.rev === 0)].state = null;
  await rejects(B.checkProfileBackup(head), 'bad_history', { reason: 'missing_state', worldId: a.worldId, field: `worlds[${idxOf(section.worlds, (w) => w.worldId === a.worldId)}].head` });
  // Welt B: Kopf an 10 ist zugleich der bestätigte. Bestätigten Kopf auf Revision 0 legen und diesen Stand entfernen.
  const wi = idxOf(section.worlds, (w) => w.worldId === b.worldId);
  const conf = structuredClone(section);
  const s0 = conf.snapshots.find((x) => x.worldId === b.worldId && x.rev === 0);
  conf.worlds[wi].confirmed = { worldId: b.worldId, rev: 0, hash: s0.hash };
  assert.deepEqual((await B.checkProfileBackup(conf)).worlds.length, 2, 'bestätigter Kopf mit Stand ist gültig');
  conf.worlds[wi].from = 10;
  conf.worlds[wi].kept = conf.worlds[wi].kept.filter((k) => k.rev === 10);
  conf.events = conf.events.filter((e) => e.worldId !== b.worldId || e.rev > 10);
  s0.state = null;
  await rejects(B.checkProfileBackup(conf), 'bad_history', { reason: 'missing_state', worldId: b.worldId, field: `worlds[${wi}].confirmed` });
  const gone = structuredClone(section);
  gone.snapshots = gone.snapshots.filter((x) => !(x.worldId === b.worldId && x.rev === 10));
  await rejects(B.checkProfileBackup(gone), 'bad_history', { reason: 'missing_state', worldId: b.worldId, field: `worlds[${wi}].head` });
  const start = structuredClone(section);
  start.snapshots.find((x) => x.worldId === b.worldId && x.rev === 0).state = null;
  await rejects(B.checkProfileBackup(start), 'bad_history', { reason: 'missing_state', worldId: b.worldId });
});

test('check: unbekannte Figur, ungültige Figurenzuordnung', async () => {
  const { section, b } = await sectionOf();
  const wi = idxOf(section.worlds, (w) => w.worldId === b.worldId);
  const s = structuredClone(section);
  s.worlds[wi].actorId = 'p-fremdefigur01';
  await rejects(B.checkProfileBackup(s), 'bad_actor', { reason: 'unknown_actor', worldId: b.worldId, field: `worlds[${wi}].actorId` });
  const t = structuredClone(section);
  t.worlds[wi].actorId = 7;
  await rejects(B.checkProfileBackup(t), 'bad_actor', { reason: 'bad_actor' });
});

test('check: ungültiger Ort im Entwurf und in der Welt, ungültiger Weltdatensatz und Stand', async () => {
  const { section, a } = await sectionOf();
  const d = structuredClone(section);
  d.drafts[0].place.palette[0] = 'block.stone';
  await rejects(B.checkProfileBackup(d), 'bad_place', { placeId: 'test.entwurf', field: 'drafts[0].place.palette[0]', reason: 'air_first' });
  const m = structuredClone(section);
  m.drafts[0].placeId = 'anderer.ort';
  await rejects(B.checkProfileBackup(m), 'bad_place', { reason: 'mismatch' });
  const k = structuredClone(section);
  k.drafts[0].place.anchors[0].kind = 'tor';
  await rejects(B.checkProfileBackup(k), 'bad_place', { reason: 'unknown_kind' });
  const w = structuredClone(section);
  const si = idxOf(w.snapshots, (x) => x.worldId === a.worldId && x.rev === 0);
  w.snapshots[si].state.places[0].place.palette[1] = 'block.glas';
  await rejects(B.checkProfileBackup(w), 'bad_place', { worldId: a.worldId, field: `snapshots[${si}].state.places[0].place.palette[1]`, reason: 'unknown_block' });
  const extra = structuredClone(section);
  extra.snapshots[si].state.geheim = 1;
  await rejects(B.checkProfileBackup(extra), 'bad_world', { reason: 'unknown_field', field: `snapshots[${si}].state.geheim` });
  const rec = structuredClone(section);
  delete rec.worlds[0].stamp;
  await rejects(B.checkProfileBackup(rec), 'bad_world', { reason: 'missing_field', field: 'worlds[0].stamp' });
  const head = structuredClone(section);
  head.worlds[0].head.worldId = 'w-anders';
  await rejects(B.checkProfileBackup(head), 'bad_world', { reason: 'bad_head' });
});

test('check: Journal mit verbotenem Namen wird abgelehnt und verändert die Seite nicht (S11)', async () => {
  const { section, a } = await sectionOf();
  for (const [collection, id] of [['__proto__', 'verseucht'], ['mark', '__proto__'], ['constructor', 'x']]) {
    const bad = structuredClone(section);
    bad.events[idxOf(bad.events, (e) => e.worldId === a.worldId && e.rev === 30)].delta.records.push({ collection, id, value: 'ja' });
    await rejects(B.checkProfileBackup(bad), 'bad_history', { reason: 'bad_journal', worldId: a.worldId });
    assert.equal({}.verseucht, undefined);
  }
  const poor = structuredClone(section);
  poor.events[idxOf(poor.events, (e) => e.worldId === a.worldId && e.rev === 30)].delta.records.push({ collection: 'purse', id: 'main', value: { coins: -1 } });
  await rejects(B.checkProfileBackup(poor), 'bad_world', { reason: 'bad_record', worldId: a.worldId });
});

test('Sicherungen aus fixtures/backups bestehen die Prüfung', async () => {
  let n = 0;
  for (const file of fs.readdirSync(path.join(FIXTURES, 'backups')).filter((f) => f.endsWith('.json'))) {
    const section = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'backups', file), 'utf8')).appData?.glimmer;
    if (!section) continue;
    assert.equal((await B.checkProfileBackup(section)).worlds.length, section.worlds.length, file);
    n += 1;
  }
  assert.ok(n >= 1, 'mindestens eine Sicherung mit Abschnitt');
});

test('Mustersicherung backup-v1: besteht die Prüfung mit den erwarteten Fingerabdrücken', async () => {
  const section = fixture();
  assert.equal(section.version, expectFix.version);
  assert.equal(section.date, expectFix.date);
  for (const s of ['worlds', 'snapshots', 'events', 'drafts']) assert.equal(section[s].length, expectFix.counts[s], s);
  const r = await B.checkProfileBackup(section);
  assert.deepEqual(r.worlds, expectFix.worlds.map(({ worldId, name, rev, hash, actorId }) => ({ worldId, name, rev, hash, actorId })));
  assert.deepEqual(r.drafts, expectFix.drafts);
  for (const w of expectFix.worlds) {
    const rec = section.worlds.find((x) => x.worldId === w.worldId);
    assert.deepEqual({ rev: rec.head.rev, hash: rec.head.hash }, w.head);
    assert.deepEqual(rec.confirmed && { rev: rec.confirmed.rev, hash: rec.confirmed.hash }, w.confirmed);
    assert.equal(rec.from, w.from);
  }
});

test('Einspielen (Ersatz-Datenbank): ersetzt den Bestand, Bibliothek und Entwürfe lesen dasselbe, stamp steigt', async () => {
  const { section, want, b, actorB } = await sectionOf();
  const data = fakeData();
  const db = fakeDb(data);
  // vorhandener Bestand: dieselbe Welt B mit höherem stamp und eine weitere Welt, die verschwinden muss
  const lib0 = libFor(db);
  const sb = await lib0.create(b);
  for (let i = 0; i < 6; i++) await sb.put({ ...b, clock: { tick: i } });
  const other = await lib0.create(fresh('Verschwindet'));
  const oldStamp = (await db.tx('worlds', 'readonly', (t) => t.get('worlds', b.worldId))).stamp;
  await createDrafts({ db, validatePlace, blocks }).putDraft({ ...structuredClone(PLACES.stollen), id: 'alt.entwurf' });
  const n = await B.restoreProfileBackup(JSON.parse(JSON.stringify(section)), { db });
  assert.deepEqual(n, { worlds: 2, drafts: 1 });
  const lib = libFor(db);
  const list = await lib.list();
  assert.equal(list.length, 2);
  for (const w of list) {
    assert.equal(w.rev, want.get(w.worldId).rev);
    assert.equal(w.actorId, want.get(w.worldId).actorId);
  }
  assert.equal(list.find((w) => w.worldId === b.worldId).confirmed.rev, 10);
  const rb = await db.tx('worlds', 'readonly', (t) => t.get('worlds', b.worldId));
  assert.ok(rb.stamp > oldStamp, `stamp ${rb.stamp} über ${oldStamp}`);
  const s = await lib.open(b.worldId);
  assert.equal(await S.hashState(await s.exportState()), want.get(b.worldId).hash);
  assert.equal(s.actorId(), actorB);
  assert.deepEqual((await createDrafts({ db, validatePlace, blocks }).listDrafts()).map((d) => d.placeId), ['test.entwurf']);
  // das offene Fenster mit der alten Welt B schreibt nichts mehr
  await assert.rejects(sb.put({ ...b, clock: { tick: 99 } }), (e) => e.code === 'conflict');
  await assert.rejects(other.put({ ...(await other.exportState()) }), (e) => e.code === 'conflict');
  await lib.close();
  await lib0.close();
});

test('Einspielen (Ersatz-Datenbank): beschädigter Abschnitt und gescheiterte Transaktion ändern nichts, leerer Abschnitt leert', async () => {
  const { section } = await sectionOf();
  const { data } = await profile();
  const before = dump(data);
  const broken = structuredClone(section);
  broken.events.pop();
  await rejects(B.restoreProfileBackup(broken, { db: fakeDb(data) }), 'bad_history');
  assert.equal(dump(data), before, 'Prüffehler: nichts geschrieben');
  let puts = 0;
  const faulty = fakeDb(data, { fail: (s, op) => op === 'put' && s === 'events' && ++puts === 7 });
  await rejects(B.restoreProfileBackup(section, { db: faulty }), 'write');
  assert.equal(dump(data), before, 'Abbruch mitten im Schreiben: nichts übernommen');
  const empty = await B.exportProfileBackup({ db: fakeDb(fakeData()) });
  assert.deepEqual(await B.restoreProfileBackup(empty, { db: fakeDb(data) }), { worlds: 0, drafts: 0 });
  assert.equal(dump(data), dump(fakeData()), 'leerer Abschnitt leert den Bestand');
});

test('backup.js importiert nur Module aus glimmer/', () => {
  const src = fs.readFileSync(new URL(mod('glimmer/save/backup.js')), 'utf8');
  const specs = [...src.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]);
  assert.ok(specs.length > 0);
  for (const s of specs) {
    assert.ok(s.startsWith('./') || s.startsWith('../'), s);
    const url = new URL(s, mod('glimmer/save/backup.js'));
    assert.ok(url.pathname.includes('/store/apps/glimmer/'), s);
  }
  assert.ok(!/import\(/.test(src.replace(/^\s*\/\/.*$/gm, '')), 'keine dynamischen Importe');
});
