// 0C-P · Editorablage — Prüftor im Browser:  node plan/glimmertal/tests/browser/0c-p.mjs
// Testseite browser/pages/0c-p.html lädt save/db.js und save/drafts.js; validatePlace ist dort ein kleiner Ersatz.
// Teil A (frischer Kontext): speichern, schließen, neu öffnen · ersetzen · Abbruch beim Ersetzen · ungültiger Ort ·
//   ungültig gewordener Entwurf · zwei Entwürfe, listDrafts, deleteDraft · Transaktionsregeln · Schema-Fassungen,
//   versionchange, blockierte Öffnung, fehlendes IndexedDB.
// Teil B (dauerhaftes Profil 0c-p): Browser wirklich schließen und wieder öffnen, der Entwurf ist noch da.
// Teil C (dasselbe Profil, zwei Seiten gleichzeitig): beide lesen denselben Stand, Schreiben der einen sieht die andere.

import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual as same } from 'node:util';
import { BASE, ROOT, WHERE, PLAN, assertServer, launch, openContext, openProfile, closeAll, runDir, tally } from '../lib.mjs';
import { edgePlace } from '../fixtures/index.mjs';

await assertServer();
const run = runDir('0c-p');
const t = tally();
const logs = [];
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/0c-p.html`;
const PROFILE = '0c-p';

const edge = edgePlace().place;
const clone = (v) => structuredClone(v);
// zweite Fassung desselben Orts: Steinzelle ergänzt, Eingang versetzt
const edge2 = clone(edge);
edge2.palette.push('block.stone');
edge2.cells.push([1, 1, 0, 2]);
edge2.anchors[0].pos = [2, 1, 0];
// dritte Fassung (soll beim Abbruch nie ankommen)
const edge3 = clone(edge2);
edge3.cells = edge3.cells.filter((c) => c[1] === 0);

async function openPage(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
}
const j = (v) => JSON.stringify(v);

// ---------- Teil A · frischer Kontext ----------
const browser = await launch();
try {
  const c = await openContext(browser, { tag: 'A: ' });
  await openPage(c.page);
  const page = c.page;

  // A1 · speichern, schließen, neu öffnen
  const a1 = await page.evaluate(async () => {
    const { openDb, createDrafts, validatePlace, blocks, edge, err } = T;
    const out = {};
    let db = await openDb();
    Object.assign(out, { name: db.name, version: db.version, stores: db.stores });
    let d = createDrafts({ db, validatePlace, blocks });
    out.before = await d.loadDraft(edge.id);
    out.put = await d.putDraft(edge);
    db.close();
    out.doubleClose = await err(Promise.resolve().then(() => db.close()));
    out.state = db.closed;
    out.txAfterClose = await err(db.tx('drafts', 'readonly', (t) => t.get('drafts', edge.id)));
    out.loadAfterClose = await err(d.loadDraft(edge.id));
    db = await openDb();
    d = createDrafts({ db, validatePlace, blocks });
    const a = await d.loadDraft(edge.id);
    out.loaded = structuredClone(a);
    a.cells.push([2, 1, 0, 1]);
    a.anchors[0].pos[0] = 99;
    out.reloaded = await d.loadDraft(edge.id);
    out.list = await d.listDrafts();
    db.close();
    return out;
  });
  t.check('A1 openDb: Datenbank fableos-glimmer, Fassung 1, Speicher drafts', a1.name === 'fableos-glimmer' && a1.version === 1 && same(a1.stores, ['drafts']), j([a1.name, a1.version, a1.stores]));
  t.check('A1 loadDraft ohne Entwurf → null', a1.before === null);
  t.check('A1 putDraft → { placeId, savedAt }', a1.put.placeId === edge.id && Number.isFinite(a1.put.savedAt), j(a1.put));
  t.check('A1 close() mehrfach aufrufbar', a1.doubleClose === null && a1.state === 'closed');
  t.check('A1 tx nach close → GlimmerDbError closed', a1.txAfterClose?.name === 'GlimmerDbError' && a1.txAfterClose.code === 'closed', a1.txAfterClose?.message);
  t.check('A1 loadDraft nach close → closed', a1.loadAfterClose?.code === 'closed');
  t.check('A1 neu geöffnet: Entwurf ist da und gleich', same(a1.loaded, edge));
  t.check('A1 loadDraft liefert eine unabhängige Kopie', same(a1.reloaded, edge));
  t.check('A1 listDrafts nennt Orts-ID und Speicherzeitpunkt', same(a1.list, [{ placeId: edge.id, savedAt: a1.put.savedAt }]), j(a1.list));

  // A2 · ersetzen durch eine geänderte Fassung
  const a2 = await page.evaluate(async (edge2) => {
    const { openDb, createDrafts, validatePlace, blocks, sleep } = T;
    const db = await openDb();
    const d = createDrafts({ db, validatePlace, blocks });
    const before = (await d.listDrafts())[0];
    await sleep(5);
    const put = await d.putDraft(edge2);
    const out = { before, put, loaded: await d.loadDraft(edge2.id), list: await d.listDrafts() };
    db.close();
    return out;
  }, edge2);
  t.check('A2 ersetzt: geänderte Fassung wird geladen', same(a2.loaded, edge2));
  t.check('A2 ersetzt unter derselben Orts-ID (ein Eintrag, neuer Zeitpunkt)', a2.list.length === 1 && a2.list[0].savedAt === a2.put.savedAt && a2.put.savedAt > a2.before.savedAt, j(a2.list));

  // A3 · Transaktionsabbruch beim Ersetzen: dreimal anders abbrechen, jedes Mal bleibt edge2 ladbar
  const a3 = await page.evaluate(async (edge3) => {
    const { openDb, createDrafts, validatePlace, blocks, err } = T;
    const db = await openDb();
    const real = createDrafts({ db, validatePlace, blocks });
    // db-Hülle: führt fn wie drafts.js aus, danach `after(t)` in derselben Transaktion
    const faulty = (after) => ({ tx: (s, m, fn, o) => db.tx(s, m, async (t) => { const r = await fn(t); await after(t); return r; }, o), close: () => db.close() });
    const out = { cases: [] };
    const listBefore = await real.listDrafts();
    const kinds = {
      'fn wirft nach dem Schreiben': async (t) => { out.seenInside = (await t.get('drafts', edge3.id))?.place; throw new Error('Absichtlicher Abbruch'); },
      't.abort() nach dem Schreiben': (t) => t.abort(),
      'gescheiterte Anfrage (add auf vorhandenen Schlüssel)': (t) => t.add('drafts', { placeId: edge3.id, savedAt: 0, place: null }),
    };
    for (const [kind, after] of Object.entries(kinds)) {
      const d = createDrafts({ db: faulty(after), validatePlace, blocks });
      const e = await err(d.putDraft(edge3));
      out.cases.push({ kind, e, loaded: await real.loadDraft(edge3.id) });
    }
    out.listAfter = await real.listDrafts();
    out.listBefore = listBefore;
    db.close();
    return out;
  }, edge3);
  t.check('A3 innerhalb der Transaktion war die neue Fassung geschrieben', same(a3.seenInside, edge3));
  for (const k of a3.cases) {
    t.check(`A3 Abbruch (${k.kind}): putDraft scheitert`, !!k.e, k.e ? `${k.e.name}/${k.e.code}${k.e.cause ? `/${k.e.cause}` : ''}: ${k.e.message}` : 'kein Fehler');
    t.check(`A3 Abbruch (${k.kind}): vorherige Fassung ladbar`, same(k.loaded, edge2));
  }
  t.check('A3 fn wirft → der Fehler von fn kommt an', a3.cases[0].e?.message === 'Absichtlicher Abbruch');
  t.check('A3 t.abort() → GlimmerDbError aborted', a3.cases[1].e?.code === 'aborted');
  t.check('A3 gescheiterte Anfrage → aborted mit ConstraintError', a3.cases[2].e?.code === 'aborted' && a3.cases[2].e.cause === 'ConstraintError');
  t.check('A3 Speicherzeitpunkt unverändert', same(a3.listAfter, a3.listBefore), j(a3.listAfter));

  // A4 · ungültiger Ort wird abgelehnt, der bisherige Entwurf bleibt
  const a4 = await page.evaluate(async (edge) => {
    const { openDb, createDrafts, validatePlace, blocks, err } = T;
    const db = await openDb();
    const d = createDrafts({ db, validatePlace, blocks });
    const bad = (patch) => Object.assign(structuredClone(edge), patch);
    const out = {
      palette: await err(d.putDraft(bad({ palette: ['block.air', 'block.glass'] }))),
      airFirst: await err(d.putDraft(bad({ palette: ['block.plank', 'block.air'] }))),
      format: await err(d.putDraft(bad({ format: 2 }))),
      id: await err(d.putDraft(bad({ id: 'Kein Ort' }))),
      nothing: await err(d.putDraft(null)),
    };
    out.loaded = await d.loadDraft(edge.id);
    out.list = await d.listDrafts();
    db.close();
    return out;
  }, edge);
  t.check('A4 unbekannter Block → invalid_place, field palette[1], reason unknown_block', a4.palette?.code === 'invalid_place' && a4.palette.field === 'palette[1]' && a4.palette.reason === 'unknown_block' && a4.palette.placeId === edge.id, a4.palette?.message);
  t.check('A4 Palette ohne Luft vorn → field palette', a4.airFirst?.code === 'invalid_place' && a4.airFirst.field === 'palette');
  t.check('A4 Format 2 → field format', a4.format?.code === 'invalid_place' && a4.format.field === 'format');
  t.check('A4 ungültige Orts-ID → field id', a4.id?.code === 'invalid_place' && a4.id.field === 'id');
  t.check('A4 kein Ort → invalid_place', a4.nothing?.code === 'invalid_place');
  t.check('A4 bisheriger Entwurf bleibt unverändert', same(a4.loaded, edge2) && a4.list.length === 1);

  // A5 · gespeicherter Entwurf, der die Prüfung nicht mehr besteht
  const a5 = await page.evaluate(async (edge) => {
    const { openDb, createDrafts, validatePlace, blocks, err } = T;
    const db = await openDb();
    const d = createDrafts({ db, validatePlace, blocks });
    const broken = { placeId: 'test.kaputt', savedAt: 1, place: { ...structuredClone(edge), id: 'test.kaputt', palette: ['block.air', 'block.glass'] } };
    const moved = { placeId: 'test.falsch', savedAt: 2, place: structuredClone(edge) };
    await db.tx('drafts', 'readwrite', async (t) => { await t.put('drafts', broken); await t.put('drafts', moved); });
    const out = { broken, moved };
    out.e1 = await err(d.loadDraft('test.kaputt'));
    out.e2 = await err(d.loadDraft('test.falsch'));
    out.raw = await db.tx('drafts', 'readonly', async (t) => [await t.get('drafts', 'test.kaputt'), await t.get('drafts', 'test.falsch')]);
    out.listed = (await d.listDrafts()).map((x) => x.placeId);
    out.del = [await d.deleteDraft('test.kaputt'), await d.deleteDraft('test.falsch')];
    db.close();
    return out;
  }, edge);
  t.check('A5 ungültig gewordener Entwurf → invalid_draft mit placeId, field, reason', a5.e1?.code === 'invalid_draft' && a5.e1.placeId === 'test.kaputt' && a5.e1.field === 'palette[1]' && a5.e1.reason === 'unknown_block', a5.e1?.message);
  t.check('A5 Entwurf unter fremder Orts-ID → invalid_draft, field id, reason mismatch', a5.e2?.code === 'invalid_draft' && a5.e2.field === 'id' && a5.e2.reason === 'mismatch', a5.e2?.message);
  t.check('A5 beide Datensätze bleiben unverändert liegen', same(a5.raw, [a5.broken, a5.moved]));
  t.check('A5 listDrafts nennt sie, deleteDraft räumt sie weg', same(a5.listed, ['test.edge', 'test.falsch', 'test.kaputt']) && same(a5.del, [true, true]), j(a5.listed));

  // A6 · zwei Entwürfe nebeneinander, listDrafts, deleteDraft
  const a6 = await page.evaluate(async (edge) => {
    const { openDb, createDrafts, validatePlace, blocks, err } = T;
    const db = await openDb();
    const d = createDrafts({ db, validatePlace, blocks });
    const zwei = { ...structuredClone(edge), id: 'test.zwei' };
    const out = { zwei };
    out.put = await d.putDraft(zwei);
    out.list2 = await d.listDrafts();
    out.both = [await d.loadDraft('test.edge'), await d.loadDraft('test.zwei')];
    out.del1 = await d.deleteDraft('test.zwei');
    out.del2 = await d.deleteDraft('test.zwei');
    out.gone = await d.loadDraft('test.zwei');
    out.list1 = await d.listDrafts();
    out.unknown = await d.loadDraft('test.unbekannt');
    out.badId = await err(d.loadDraft(''));
    out.badDel = await err(d.deleteDraft(7));
    db.close();
    return out;
  }, edge);
  t.check('A6 zwei Entwürfe: listDrafts nennt beide, nach Orts-ID sortiert', same(a6.list2.map((x) => x.placeId), ['test.edge', 'test.zwei']) && a6.list2[1].savedAt === a6.put.savedAt, j(a6.list2));
  t.check('A6 beide laden unabhängig voneinander', same(a6.both, [edge2, a6.zwei]));
  t.check('A6 deleteDraft → true, zweites Mal false, danach null', a6.del1 === true && a6.del2 === false && a6.gone === null);
  t.check('A6 der andere Entwurf bleibt', same(a6.list1.map((x) => x.placeId), ['test.edge']));
  t.check('A6 unbekannte Orts-ID → null', a6.unknown === null);
  t.check('A6 leere bzw. falsche Orts-ID → DraftError bad_id', a6.badId?.code === 'bad_id' && a6.badDel?.code === 'bad_id');

  // A7 · Transaktionsregeln von db.js direkt
  const a7 = await page.evaluate(async () => {
    const { openDb, err, sleep } = T;
    const db = await openDb();
    const rec = (id) => ({ placeId: id, savedAt: 0, place: null });
    const has = (ids) => db.tx('drafts', 'readonly', async (t) => Promise.all(ids.map(async (id) => (await t.count('drafts', id)) > 0)));
    const out = {};
    out.value = await db.tx('drafts', 'readwrite', async (t) => { await t.put('drafts', rec('x.a')); await t.put('drafts', rec('x.b')); return 42; });
    out.hasAB = await has(['x.a', 'x.b']);
    out.syncValue = await db.tx(['drafts'], 'readonly', () => 'ohne Anfrage');
    out.throwE = await err(db.tx('drafts', 'readwrite', async (t) => { await t.put('drafts', rec('x.c')); await t.put('drafts', rec('x.d')); throw new Error('nach zwei Schreibvorgängen'); }));
    out.syncThrowE = await err(db.tx('drafts', 'readwrite', (t) => { t.put('drafts', rec('x.e')); throw new Error('sofort'); }));
    out.swallowE = await err(db.tx('drafts', 'readwrite', async (t) => { await t.put('drafts', rec('x.f')); try { await t.put('drafts', { kein: 'Schlüssel' }); } catch { /* geschluckt */ } return 1; }));
    out.inactiveE = await err(db.tx('drafts', 'readwrite', async (t) => { await sleep(30); await t.put('drafts', rec('x.g')); }));
    out.storeE = await err(db.tx('gibtsnicht', 'readonly', (t) => t.get('gibtsnicht', 1)));
    out.readonlyE = await err(db.tx('drafts', 'readonly', (t) => t.put('drafts', rec('x.h'))));
    out.hasRest = await has(['x.c', 'x.d', 'x.e', 'x.f', 'x.g', 'x.h']);
    await db.tx('drafts', 'readwrite', async (t) => { for (const id of ['x.a', 'x.b']) await t.delete('drafts', id); });
    db.close();
    return out;
  });
  t.check('A7 tx liefert den Rückgabewert von fn nach complete', a7.value === 42 && same(a7.hasAB, [true, true]) && a7.syncValue === 'ohne Anfrage');
  t.check('A7 fn wirft nach zwei Schreibvorgängen → Fehler von fn', a7.throwE?.message === 'nach zwei Schreibvorgängen');
  t.check('A7 fn wirft synchron → Fehler von fn', a7.syncThrowE?.message === 'sofort');
  t.check('A7 ungültiger Schlüssel, von fn geschluckt → trotzdem bad_request und Abbruch', a7.swallowE?.code === 'bad_request' && a7.swallowE.cause === 'DataError', a7.swallowE?.message);
  t.check('A7 fn wartet auf Fremdes → tx_inactive', a7.inactiveE?.code === 'tx_inactive', a7.inactiveE?.message);
  t.check('A7 unbekannter Speicher → bad_request', a7.storeE?.code === 'bad_request' && a7.storeE.cause === 'NotFoundError');
  t.check('A7 Schreiben in readonly → bad_request', a7.readonlyE?.code === 'bad_request' && a7.readonlyE.cause === 'ReadOnlyError');
  t.check('A7 abgebrochene Transaktionen haben nichts übernommen', same(a7.hasRest, [false, false, false, false, false, false]), j(a7.hasRest));

  // A8 · Schema-Fassungen: Fassung 2 anhängen, zu neue Datenbank, gescheitertes Upgrade
  const a8 = await page.evaluate(async (edge) => {
    const { openDb, UPGRADES, UPGRADES_V2, createDrafts, validatePlace, blocks, err, drop } = T;
    const name = 'glimmer-test-fassung';
    await drop(name);
    const out = {};
    let db = await openDb({ name });
    await createDrafts({ db, validatePlace, blocks }).putDraft(edge);
    db.close();
    out.failE = await err(openDb({ name, upgrades: [...UPGRADES, (dbx) => { dbx.createObjectStore('worlds'); throw new Error('Testfehler im Upgrade'); }] }));
    db = await openDb({ name });
    out.afterFail = { version: db.version, stores: db.stores, draft: await createDrafts({ db, validatePlace, blocks }).loadDraft(edge.id) };
    db.close();
    db = await openDb({ name, upgrades: UPGRADES_V2 });
    out.v2 = { version: db.version, stores: db.stores, draft: await createDrafts({ db, validatePlace, blocks }).loadDraft(edge.id) };
    db.close();
    out.tooNewE = await err(openDb({ name }));
    out.badUpgrades = await err(openDb({ name, upgrades: [] }));
    await drop(name);
    return out;
  }, edge);
  t.check('A8 gescheitertes Upgrade → upgrade_failed', a8.failE?.code === 'upgrade_failed', a8.failE?.message);
  t.check('A8 nach gescheitertem Upgrade: Fassung 1 samt Entwurf unverändert', a8.afterFail.version === 1 && same(a8.afterFail.stores, ['drafts']) && same(a8.afterFail.draft, edge), j(a8.afterFail.stores));
  t.check('A8 Fassung 2 angehängt: worlds, snapshots, events neu, Entwurf aus Fassung 1 bleibt', a8.v2.version === 2 && same(a8.v2.stores, ['drafts', 'events', 'snapshots', 'worlds']) && same(a8.v2.draft, edge), j(a8.v2.stores));
  t.check('A8 Datenbank neuer als die App → too_new', a8.tooNewE?.code === 'too_new', a8.tooNewE?.message);
  t.check('A8 leere Upgrade-Liste → bad_request', a8.badUpgrades?.code === 'bad_request');

  // A9 · Versionswechsel durch ein anderes Fenster, blockierte Öffnung, fehlendes IndexedDB
  const a9 = await page.evaluate(async () => {
    const { openDb, UPGRADES_V2, err, sleep, drop } = T;
    const out = {};
    // versionchange: die alte Verbindung schließt sich selbst und meldet es
    let name = 'glimmer-test-wechsel';
    await drop(name);
    const calls = [];
    const old = await openDb({ name, onVersionChange: (e) => calls.push(e) });
    const neu = await openDb({ name, upgrades: UPGRADES_V2, blockedWait: 2000 });
    out.change = { calls, state: old.closed, txE: await err(old.tx('drafts', 'readonly', (t) => t.count('drafts'))), newVersion: neu.version };
    neu.close();
    await drop(name);
    // blockiert: eine fremde Verbindung ohne versionchange-Behandlung hält Fassung 1 offen
    name = 'glimmer-test-blockiert';
    await drop(name);
    (await openDb({ name })).close();
    const raw = await new Promise((res, rej) => { const r = indexedDB.open(name); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const t0 = performance.now();
    out.blockedE = await err(openDb({ name, upgrades: UPGRADES_V2, blockedWait: 300 }));
    out.waited = Math.round(performance.now() - t0);
    raw.close();
    await sleep(200);
    const later = await err(openDb({ name, upgrades: UPGRADES_V2, blockedWait: 0 }).then((db) => { out.laterVersion = db.version; db.close(); }));
    out.laterE = later;
    await drop(name);
    // fehlendes IndexedDB
    const desc = Object.getOwnPropertyDescriptor(window, 'indexedDB');
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true, writable: true });
    out.missingE = await err(openDb({ name: 'glimmer-test-fehlt' }));
    if (desc) Object.defineProperty(window, 'indexedDB', desc); else delete window.indexedDB;
    out.restored = typeof indexedDB?.open === 'function';
    return out;
  });
  t.check('A9 versionchange: alte Verbindung schließt sich, onVersionChange meldet 1 → 2', a9.change.state === 'version_change' && same(a9.change.calls, [{ oldVersion: 1, newVersion: 2 }]) && a9.change.newVersion === 2, j(a9.change.calls));
  t.check('A9 versionchange: tx der alten Verbindung → version_change', a9.change.txE?.code === 'version_change', a9.change.txE?.message);
  t.check('A9 blockierte Öffnung → blocked nach der Wartezeit', a9.blockedE?.code === 'blocked' && a9.waited >= 290, `${a9.waited} ms · ${a9.blockedE?.message}`);
  t.check('A9 nach Schließen der fremden Verbindung öffnet Fassung 2', a9.laterE === null && a9.laterVersion === 2, j(a9.laterE));
  t.check('A9 fehlendes IndexedDB → unavailable', a9.missingE?.code === 'unavailable' && a9.restored, a9.missingE?.message);

  logs.push(...c.logs);
  await c.close();
} finally {
  await closeAll(browser);
}

// ---------- Teil B · Browser wirklich schließen und wieder öffnen ----------
const profPlace = clone(edge2);
const profPlace2 = clone(edge2);
profPlace2.anchors.push({ id: 'spawn.1', kind: 'spawn', pos: [0, 1, 0] });
const profPlace3 = clone(profPlace2);
profPlace3.cells.push([2, 1, 0, 1]);
const profileDir = path.join(PLAN, '.lokal/profile', PROFILE);

let p = await openProfile(PROFILE, { fresh: true });
let saved;
try {
  await openPage(p.page);
  saved = await p.page.evaluate(async (place) => {
    const { openDb, createDrafts, validatePlace, blocks } = T;
    const db = await openDb();
    const r = await createDrafts({ db, validatePlace, blocks }).putDraft(place);
    db.close();
    return r;
  }, profPlace);
  t.check('B gesichert im dauerhaften Profil', saved?.placeId === profPlace.id, j(saved));
  logs.push(...p.logs);
} finally {
  await p.close();
}
t.check('B Browser geschlossen, Profilordner bleibt', fs.existsSync(profileDir), path.relative(ROOT, profileDir));

p = await openProfile(PROFILE);
try {
  await openPage(p.page);
  const b = await p.page.evaluate(async () => {
    const { openDb, createDrafts, validatePlace, blocks, edge } = T;
    const db = await openDb();
    const d = createDrafts({ db, validatePlace, blocks });
    const out = { loaded: await d.loadDraft(edge.id), list: await d.listDrafts() };
    db.close();
    return out;
  });
  t.check('B nach Neustart des Browsers: Entwurf ist da und gleich', same(b.loaded, profPlace));
  t.check('B nach Neustart: Speicherzeitpunkt erhalten', same(b.list, [{ placeId: profPlace.id, savedAt: saved.savedAt }]), j(b.list));

  // ---------- Teil C · zwei Seiten desselben Profils gleichzeitig ----------
  const page1 = p.page;
  const page2 = await p.ctx.newPage();
  page2.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`${PROFILE} #2: ${m.type()}: ${m.text()}`); });
  page2.on('pageerror', (e) => logs.push(`${PROFILE} #2: pageerror: ${e.message}`));
  await openPage(page2);
  const attach = (pg) => pg.evaluate(async () => {
    const { openDb, createDrafts, validatePlace, blocks } = T;
    window.db = await openDb();
    window.d = createDrafts({ db: window.db, validatePlace, blocks });
  });
  await attach(page1);
  await attach(page2);
  const load = (pg) => pg.evaluate(async (id) => ({ place: await window.d.loadDraft(id), list: await window.d.listDrafts() }), profPlace.id);
  const put = (pg, place) => pg.evaluate(async (pl) => window.d.putDraft(pl), place);

  const [c1, c2] = await Promise.all([load(page1), load(page2)]);
  t.check('C beide Seiten lesen denselben Stand', same(c1.place, profPlace) && same(c2.place, profPlace) && same(c1.list, c2.list));
  const w1 = await put(page1, profPlace2);
  const c3 = await load(page2);
  t.check('C Seite 1 schreibt → Seite 2 lädt beim nächsten Mal die neue Fassung', same(c3.place, profPlace2) && c3.list[0].savedAt === w1.savedAt, j(c3.list));
  const w2 = await put(page2, profPlace3);
  const c4 = await load(page1);
  t.check('C Seite 2 schreibt → Seite 1 lädt die neue Fassung', same(c4.place, profPlace3) && c4.list[0].savedAt === w2.savedAt);
  const states = await Promise.all([page1, page2].map((pg) => pg.evaluate(() => { const s = window.db.closed; window.db.close(); return s; })));
  t.check('C beide Verbindungen blieben dabei offen', same(states, [null, null]), j(states));
  logs.push(...p.logs);
} finally {
  await p.close();
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/0c-p.mjs\nTestseite: ${PAGE}\nProfil: ${path.relative(ROOT, profileDir)}\nNode ${process.version} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
