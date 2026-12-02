// 1B · fableOS-Sicherung — Prüftor im Browser:  node plan/glimmertal/tests/browser/1b.mjs
// Testseite browser/pages/1b.html lädt save/backup.js und zum Anlegen und Nachlesen die Produktionsmodule aus 1P. Jeder
// Kontext ist ein eigenes Profil mit echtem IndexedDB; geprüft wird die echte Datenbank fableos-glimmer.
//   1 Ursprung (Kontext O): zwei Welten (Journal hinter dem Kopf · bestätigter Kopf mit Figurenzuordnung) und ein Entwurf,
//     Export ohne übergebene Datenbank, Abschnitt als JSON-Text zurück nach Node
//   3 frisches Profil (Kontext E): Export ohne Datenbank → leerer Abschnitt, keine Datenbank angelegt
//   2 frisches Profil (Kontext R): Einspielen, danach über createWorldLibrary und createDrafts lesen: Fingerabdrücke, rev,
//     bestätigter Kopf, actorId, Entwurf, hashAt und deltas wie im Ursprung · M Mustersicherung backup-v1 einspielen
//   4 beschädigte Abschnitte bei vorhandenem Hof (O): BackupError, Bestand bytegleich · 5 Abbruch mitten im Schreiben
//   6 Konflikt mit offenem Speicher · 7 leerer Abschnitt leert · 8 Messwerte mit 20 000 Blockänderungen

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, closeAll, runDir, tally } from '../lib.mjs';
import { FIXTURES } from '../fixtures/index.mjs';

await assertServer();
const run = runDir('1b');
const t = tally();
const logs = [];
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/1b.html`;
const j = (v) => JSON.stringify(v);
const metrics = {};
const fixExpect = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'saves/backup-v1.expect.json'), 'utf8'));
const fixText = fs.readFileSync(path.join(FIXTURES, 'saves', fixExpect.file), 'utf8');

async function openPage(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
}

const browser = await launch();
try {
  const O = await openContext(browser, { tag: 'O: ' });
  await openPage(O.page);

  // ---------- 1 · Ursprung: zwei Welten und ein Entwurf sichern ----------
  const origin = await O.page.evaluate(async () => {
    const { B, library, drafts, fresh, sampleDeltas, applyDeltas, hashState, PLACES, dbNames, DB_NAME } = T;
    const out = { namesBefore: await dbNames() };
    const { db, lib } = await library();
    const a = fresh('Journalhof');
    const da = sampleDeltas(a, 30);
    const sa = await lib.create(a, { actorId: null });
    for (const d of da) sa.append(d);
    await sa.flush();
    const b = fresh('Bestätigter Hof');
    const dbb = sampleDeltas(b, 15);
    const actorB = Object.keys(b.actors)[1];
    const sb = await lib.create(b, { actorId: actorB });
    for (const d of dbb.slice(0, 10)) sb.append(d);
    await sb.put(applyDeltas(b, dbb.slice(0, 10)));
    await sb.confirm(sb.head());
    for (const d of dbb.slice(10)) sb.append(d);
    await sb.flush();
    const place = { ...structuredClone(PLACES.stollen), id: 'test.entwurf' };
    await drafts(db).putDraft(place);
    const want = {};
    for (const [cp, deltas, store] of [[a, da, sa], [b, dbb, sb]]) {
      const ref = [];
      for (let r = 0; r <= deltas.length; r++) ref.push(await hashState(applyDeltas(cp, deltas.slice(0, r))));
      const at = [];
      for (let r = 0; r <= deltas.length; r++) at.push(await store.hashAt(r));
      want[cp.worldId] = { rev: deltas.length, hash: ref[deltas.length], ref, hashAt: at, deltas: JSON.stringify(await store.deltas(0, deltas.length)), head: store.head(), confirmed: store.confirmed(), actorId: store.actorId() };
    }
    out.list = await lib.list();
    out.draft = JSON.stringify(await drafts(db).loadDraft('test.entwurf'));
    out.dump = await T.dumpDb(db);
    await lib.close();
    db.close();
    const t0 = performance.now();
    const section = await B.exportProfileBackup();
    out.exportMs = Math.round((performance.now() - t0) * 10) / 10;
    out.text = JSON.stringify(section);
    out.want = want;
    out.ids = { a: a.worldId, b: b.worldId, actorB };
    out.namesAfter = await dbNames();
    out.dbName = DB_NAME;
    const again = await library();
    out.dumpAfter = await T.dumpDb(again.db);
    again.db.close();
    return out;
  });
  const { ids, want } = origin;
  const section = JSON.parse(origin.text);
  t.check('1 Ursprung: hashAt des Speichers stimmt für jede Revision mit dem nachgerechneten Stand', Object.values(want).every((w) => j(w.hashAt) === j(w.ref)));
  t.check('1 Ursprung: Welt A Journal hinter dem Kopf (Kopf 0, rev 30), Welt B Kopf 10 bestätigt, rev 15, Figur gebunden',
    want[ids.a].head.rev === 0 && want[ids.a].rev === 30 && want[ids.b].head.rev === 10 && want[ids.b].confirmed?.rev === 10 && want[ids.b].actorId === ids.actorB);
  t.check('1 Export ohne übergebene Datenbank: Abschnitt glimmer, Fassung 1, db 2, 2 Welten, 3 Stände, 45 Deltas, 1 Entwurf',
    section.app === 'glimmer' && section.version === 1 && section.db === 2 && section.worlds.length === 2 && section.snapshots.length === 3 && section.events.length === 45 && section.drafts.length === 1,
    `${origin.text.length} Bytes, ${origin.exportMs} ms`);
  t.check('1 Export liest, ohne zu schreiben (Bestand davor und danach gleich)', origin.dump === origin.dumpAfter);
  t.check('1 Abschnitt übersteht JSON.stringify/JSON.parse', j(JSON.parse(origin.text)) === origin.text);

  // ---------- 3 · Export im frischen Profil ohne Datenbank ----------
  const E = await openContext(browser, { tag: 'E: ' });
  await openPage(E.page);
  const e3 = await E.page.evaluate(async () => {
    const before = await T.dbNames();
    const s = await T.B.exportProfileBackup();
    const after = await T.dbNames();
    const check = await T.B.checkProfileBackup(s);
    return { before, after, s: { ...s, date: typeof s.date }, check };
  });
  t.check('3 frisches Profil: Export liefert einen leeren Abschnitt', j(e3.s) === j({ app: 'glimmer', version: 1, db: 2, date: 'string', worlds: [], snapshots: [], events: [], drafts: [] }) && j(e3.check) === j({ worlds: [], drafts: [] }), j(e3.s));
  t.check('3 frisches Profil: keine Datenbank angelegt', !e3.before.includes(origin.dbName) && !e3.after.includes(origin.dbName), j(e3.after));
  logs.push(...E.logs);
  await E.close();

  // ---------- 2 · Einspielen im frischen Profil ----------
  const R = await openContext(browser, { tag: 'R: ' });
  await openPage(R.page);
  const r2 = await R.page.evaluate(async ({ text, ids, want }) => {
    const { B, library, drafts, hashState, dbNames, DB_NAME } = T;
    const out = { namesBefore: await dbNames() };
    const t0 = performance.now();
    out.counts = await B.restoreProfileBackup(JSON.parse(text));
    out.restoreMs = Math.round((performance.now() - t0) * 10) / 10;
    out.namesAfter = await dbNames();
    const again = await B.exportProfileBackup();
    out.reexport = JSON.stringify({ ...again, date: null }) === JSON.stringify({ ...JSON.parse(text), date: null });
    const { db, lib } = await library();
    out.list = await lib.list();
    out.draft = JSON.stringify(await drafts(db).loadDraft('test.entwurf'));
    out.worlds = {};
    for (const id of [ids.a, ids.b]) {
      const s = await lib.open(id);
      const w = want[id];
      const at = [];
      for (let r = 0; r <= w.rev; r++) at.push(await s.hashAt(r));
      out.worlds[id] = { hash: await hashState(await s.exportState()), head: s.head(), rev: s.status().rev, confirmed: s.confirmed(), actorId: s.actorId(), hashAt: at, deltas: JSON.stringify(await s.deltas(0, w.rev)) };
    }
    await lib.close();
    db.close();
    out.dbName = DB_NAME;
    return out;
  }, { text: origin.text, ids, want });
  t.check('2 frisches Profil: vorher keine Datenbank, Einspielen meldet 2 Welten und 1 Entwurf', !r2.namesBefore.includes(r2.dbName) && j(r2.counts) === j({ worlds: 2, drafts: 1 }) && r2.namesAfter.includes(r2.dbName), `${r2.restoreMs} ms`);
  const strip = (l) => l.map(({ worldId, name, head, rev, confirmed, savedAt, actorId }) => ({ worldId, name, head, rev, confirmed, savedAt, actorId }));
  t.check('2 Weltliste gleich: Name, Kopf, rev, bestätigter Kopf, Speicherzeit, actorId', j(strip(r2.list)) === j(strip(origin.list)), j(r2.list.map((w) => [w.name, w.rev, w.head.rev, w.confirmed?.rev ?? null, w.actorId])));
  for (const [k, id] of [['A', ids.a], ['B', ids.b]]) {
    const got = r2.worlds[id];
    const w = want[id];
    t.check(`2 Welt ${k}: Fingerabdruck an rev ${w.rev} wie im Ursprung`, got.hash === w.hash && got.head.hash === w.hash && got.rev === w.rev, got.hash.slice(0, 12));
    t.check(`2 Welt ${k}: bestätigter Kopf und actorId wie im Ursprung`, j(got.confirmed) === j(w.confirmed) && got.actorId === w.actorId, `${j(got.confirmed)} · ${got.actorId}`);
    t.check(`2 Welt ${k}: hashAt(0…${w.rev}) und deltas(0, ${w.rev}) wie im Ursprung`, j(got.hashAt) === j(w.hashAt) && got.deltas === w.deltas);
  }
  t.check('2 Entwurf gleich (loadDraft)', r2.draft === origin.draft);
  t.check('2 erneuter Export vor dem Öffnen ergibt denselben Abschnitt (bis auf date)', r2.reexport);

  // ---------- M · Mustersicherung backup-v1 ----------
  const m = await R.page.evaluate(async ({ text, hashAtB, idB }) => {
    const { B, library, drafts, hashState } = T;
    const check = await B.checkProfileBackup(JSON.parse(text));
    const counts = await B.restoreProfileBackup(JSON.parse(text));
    const { db, lib } = await library();
    const list = await lib.list();
    const worlds = [];
    for (const w of list) {
      const s = await lib.open(w.worldId);
      worlds.push({ worldId: w.worldId, name: w.name, rev: s.status().rev, hash: await hashState(await s.exportState()), actorId: s.actorId(), confirmed: s.confirmed() });
      if (w.worldId === idB) { worlds.at(-1).hashAt = {}; for (const r of Object.keys(hashAtB)) worlds.at(-1).hashAt[r] = await s.hashAt(Number(r)); }
    }
    const d = await drafts(db).listDrafts();
    const place = await drafts(db).loadDraft(d[0].placeId);
    await lib.close();
    db.close();
    return { check, counts, worlds, drafts: d, cells: place.cells.length };
  }, { text: fixText, hashAtB: fixExpect.hashAt['w-musterwiese0b'], idB: 'w-musterwiese0b' });
  const fixWorlds = fixExpect.worlds.map(({ worldId, name, rev, hash, actorId }) => ({ worldId, name, rev, hash, actorId }));
  t.check('M Mustersicherung backup-v1: Prüfung nennt die erwarteten Fingerabdrücke', j(m.check.worlds) === j(fixWorlds) && j(m.check.drafts) === j(fixExpect.drafts));
  const byId = Object.fromEntries(m.worlds.map((w) => [w.worldId, w]));
  t.check('M Mustersicherung eingespielt und geöffnet: Fingerabdruck, rev, actorId, bestätigter Kopf je Welt',
    fixExpect.worlds.every((w) => byId[w.worldId]?.hash === w.hash && byId[w.worldId].rev === w.rev && byId[w.worldId].actorId === w.actorId && j(byId[w.worldId].confirmed && { rev: byId[w.worldId].confirmed.rev, hash: byId[w.worldId].confirmed.hash }) === j(w.confirmed)),
    j(m.worlds.map((w) => [w.name, w.rev, w.hash.slice(0, 12)])));
  t.check('M Mustersicherung: hashAt der Welt B an 0, 5, 12 und der Entwurf', j(byId['w-musterwiese0b'].hashAt) === j(fixExpect.hashAt['w-musterwiese0b']) && j(m.drafts.map((d) => d.placeId)) === j(fixExpect.drafts) && m.cells === fixExpect.draftCells);
  logs.push(...R.logs);
  await R.close();

  // ---------- 4 · beschädigte Abschnitte bei vorhandenem Hof ----------
  const r4 = await O.page.evaluate(async ({ text, ids, want }) => {
    const { B, library, err, dumpDb, hashState, openDb } = T;
    const damage = {
      'kein Abschnitt (app)': (s) => { s.app = 'notizen'; },
      'zu neu (version 2)': (s) => { s.version = 2; },
      'zu neu (db 3)': (s) => { s.db = 3; },
      'Liste fehlt': (s) => { delete s.events; },
      'falscher Fingerabdruck': (s) => { s.snapshots.find((x) => x.worldId === ids.b && x.rev === 10).state.clock.tick += 1; },
      'Lücke im Journal': (s) => { s.events = s.events.filter((e) => !(e.worldId === ids.a && e.rev === 17)); },
      'fehlender Stand am Kopf': (s) => { s.snapshots.find((x) => x.worldId === ids.b && x.rev === 10).state = null; },
      'Journal über die Revision hinaus': (s) => { const e = structuredClone(s.events.find((x) => x.worldId === ids.a && x.rev === 30)); e.rev = 31; e.delta.prevRev = 30; e.delta.rev = 31; s.events.push(e); },
      'unbekannte Figur': (s) => { s.worlds.find((w) => w.worldId === ids.b).actorId = 'p-fremdefigur01'; },
      'ungültiger Entwurf': (s) => { s.drafts[0].place.palette[0] = 'block.stone'; },
      'unbekannter Block in einem Stand': (s) => { s.snapshots.find((x) => x.worldId === ids.a).state.blockEdits.push({ pos: [0, 30, 0], blockId: 'block.glas' }); },
      'Weltdatensatz ohne stamp': (s) => { delete s.worlds[0].stamp; },
    };
    // Vorhandener Hof: zusätzlich eine eigene Welt, die es im Abschnitt nicht gibt
    const own = await library();
    const extra = T.fresh('Eigener Hof');
    await own.lib.create(extra);
    await own.lib.close();
    const before = await dumpDb(own.db);
    own.db.close();
    const out = { cases: [] };
    for (const [kind, f] of Object.entries(damage)) {
      const s = JSON.parse(text);
      f(s);
      const e = await err(B.restoreProfileBackup(s));
      const conn = await openDb();
      const after = await dumpDb(conn);
      conn.close();
      out.cases.push({ kind, e, same: after === before });
    }
    const { db, lib } = await library();
    out.list = (await lib.list()).map((w) => w.name).sort();
    const s = await lib.open(ids.b);
    out.hashB = await hashState(await s.exportState());
    out.wantB = want[ids.b].hash;
    await lib.close();
    db.close();
    return out;
  }, { text: origin.text, ids, want });
  const codes = {
    'kein Abschnitt (app)': 'not_section', 'zu neu (version 2)': 'too_new', 'zu neu (db 3)': 'too_new', 'Liste fehlt': 'not_section',
    'falscher Fingerabdruck': 'bad_history', 'Lücke im Journal': 'bad_history', 'fehlender Stand am Kopf': 'bad_history', 'Journal über die Revision hinaus': 'bad_history',
    'unbekannte Figur': 'bad_actor', 'ungültiger Entwurf': 'bad_place', 'unbekannter Block in einem Stand': 'bad_world', 'Weltdatensatz ohne stamp': 'bad_world',
  };
  for (const c of r4.cases) {
    t.check(`4 beschädigt (${c.kind}) → BackupError ${codes[c.kind]}, Bestand bytegleich`, c.e?.name === 'BackupError' && c.e.code === codes[c.kind] && c.same, c.e ? `${c.e.code} · ${c.e.field}: ${c.e.reason} · „${c.e.message}“` : 'kein Fehler');
  }
  t.check('4 danach ladbar: drei Welten, Welt B mit dem Fingerabdruck des Ursprungs', j(r4.list) === j(['Bestätigter Hof', 'Eigener Hof', 'Journalhof']) && r4.hashB === r4.wantB, j(r4.list));

  // ---------- 5 · Abbruch mitten im Schreiben ----------
  const r5 = await O.page.evaluate(async ({ text, ids, want }) => {
    const { B, openDb, err, dumpDb, library, hashState } = T;
    const real = await openDb();
    const before = await dumpDb(real);
    /** Verbindung, deren Schreibtransaktion gestört wird: Anfrage scheitert mitten im Schreiben, fn wirft, t.abort(). */
    const faulty = (mode) => ({
      ...real,
      stores: real.stores,
      tx: (stores, m, fn, o) => real.tx(stores, m, async (tx) => {
        if (m !== 'readwrite') return fn(tx);
        let n = 0;
        const api = { ...tx, put: (s, v) => { n += 1; if (mode === 'request' && n === 20) { tx.put(s, v); return tx.add(s, v); } return tx.put(s, v); } };
        const r = await fn(api);
        if (mode === 'throw') throw new Error('Absichtlicher Abbruch nach dem Schreiben');
        if (mode === 'abort') tx.abort();
        return r;
      }, o),
    });
    const out = { cases: [] };
    for (const mode of ['request', 'throw', 'abort']) {
      const e = await err(B.restoreProfileBackup(JSON.parse(text), { db: faulty(mode) }));
      out.cases.push({ mode, e, same: (await dumpDb(real)) === before });
    }
    real.close();
    const { db, lib } = await library();
    const s = await lib.open(ids.a);
    out.hashA = await hashState(await s.exportState());
    out.wantA = want[ids.a].hash;
    await lib.close();
    db.close();
    return out;
  }, { text: origin.text, ids, want });
  for (const c of r5.cases) t.check(`5 Abbruch (${c.mode}) → BackupError write, alter Bestand bleibt`, c.e?.code === 'write' && c.same, c.e ? `${c.e.code} · ${c.e.cause} · „${c.e.message}“` : 'kein Fehler');
  t.check('5 danach ladbar mit dem Fingerabdruck des Ursprungs', r5.hashA === r5.wantA);

  // ---------- 6 · Konflikt mit einem offenen Spielfenster ----------
  const r6 = await O.page.evaluate(async ({ text, ids, want }) => {
    const { B, library, err, dumpDb, sampleDeltas, hashState, openDb } = T;
    const game = await library();
    const sb = await game.lib.open(ids.b);                         // offenes Fenster mit einer Welt aus dem Abschnitt
    const own = (await game.lib.list()).find((w) => w.name === 'Eigener Hof');
    const sx = await game.lib.open(own.worldId);                   // offenes Fenster mit einer Welt, die das Einspielen entfernt
    const stampBefore = await game.db.tx('worlds', 'readonly', (t) => t.get('worlds', ids.b));
    const out = { restore: await err(B.restoreProfileBackup(JSON.parse(text))) };
    const conn = await openDb();
    const afterRestore = await dumpDb(conn);
    const stampAfter = await conn.tx('worlds', 'readonly', (t) => t.get('worlds', ids.b));
    out.stamps = [stampBefore.stamp, stampAfter.stamp];
    const cp = await sb.exportState();
    for (const d of sampleDeltas(cp, 2)) sb.append(d);
    out.flush = await err(sb.flush());
    out.status = sb.status();
    out.put = await err(sb.put(cp));
    out.confirm = await err(sb.confirm(sb.head()));
    out.removed = await err(sx.put(await sx.exportState()));
    out.same = (await dumpDb(conn)) === afterRestore;
    conn.close();
    await game.lib.close();
    game.db.close();
    const { db, lib } = await library();
    out.list = (await lib.list()).map((w) => w.name).sort();
    const s = await lib.open(ids.b);
    out.hashB = await hashState(await s.exportState());
    out.wantB = want[ids.b].hash;
    await lib.close();
    db.close();
    return out;
  }, { text: origin.text, ids, want });
  t.check('6 Einspielen neben offenem Speicher gelingt, stamp der Welt steigt', r6.restore === null && r6.stamps[1] > r6.stamps[0], `stamp ${r6.stamps.join(' → ')}`);
  t.check('6 nächstes flush des offenen Speichers → conflict, status().error nennt es', r6.flush?.code === 'conflict' && r6.status.error?.code === 'conflict', r6.flush?.message);
  t.check('6 auch put und confirm → conflict; die entfernte Welt → conflict', r6.put?.code === 'conflict' && r6.confirm?.code === 'conflict' && r6.removed?.code === 'conflict', `${r6.put?.code} · ${r6.confirm?.code} · ${r6.removed?.message}`);
  t.check('6 der offene Speicher hat nichts überschrieben, Stand des Abschnitts ladbar', r6.same && j(r6.list) === j(['Bestätigter Hof', 'Journalhof']) && r6.hashB === r6.wantB);

  // ---------- 7 · leerer Abschnitt leert ----------
  const r7 = await O.page.evaluate(async () => {
    const { B, library, drafts, dumpDb } = T;
    const empty = { app: 'glimmer', version: 1, db: 2, date: new Date().toISOString(), worlds: [], snapshots: [], events: [], drafts: [] };
    const counts = await B.restoreProfileBackup(empty);
    const { db, lib } = await library();
    const out = { counts, list: await lib.list(), drafts: await drafts(db).listDrafts(), dump: await dumpDb(db) };
    await lib.close();
    db.close();
    return out;
  });
  t.check('7 leerer Abschnitt leert den Bestand (Welten, Stände, Journal, Entwürfe)', j(r7.counts) === j({ worlds: 0, drafts: 0 }) && r7.list.length === 0 && r7.drafts.length === 0 && r7.dump === '[[],[],[],[]]', r7.dump);

  // ---------- 8 · Messwerte mit 20 000 Blockänderungen ----------
  const r8 = await O.page.evaluate(async () => {
    const { B, library, fresh, applyDeltas, hashState, drop, openDb } = T;
    const names = ['glimmer-1b-messen-a', 'glimmer-1b-messen-b'];
    for (const n of names) await drop(n);
    const ms = async (fn) => { const t0 = performance.now(); const r = await fn(); return [performance.now() - t0, r]; };
    const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return Math.round(s[Math.floor(s.length / 2)] * 10) / 10; };
    const ids = ['block.plank', 'block.stone', 'block.grass', 'block.lantern'];
    let cur = fresh('Großer Hof');
    for (let i = 0; cur.blockEdits.length < 20000; i += 1) cur.blockEdits.push({ pos: [-96 + (i % 192), 30, -96 + Math.floor(i / 192)], blockId: ids[i % 4] });
    const actor = Object.keys(cur.actors)[0];
    let n = 0;
    const delta = (from) => {
      n += 1;
      const rev = from + 1;
      return { worldId: cur.worldId, prevRev: from, rev, cause: { actorId: actor, actionId: rev }, blocks: [{ pos: [-90 + (n % 150), 40 + (n % 20), -90 + ((n * 7) % 150)], blockId: ids[n % 4] }],
        records: [{ collection: 'lastActions', id: actor, value: { actionId: rev, accepted: true, reason: null, rev } }] };
    };
    const A = await library(names[0]);
    const store = await A.lib.create(cur, { actorId: actor });
    await store.confirm(store.head());
    const batch = [];
    for (let i = 0; i < 300; i++) { const d = delta(cur.rev + i); batch.push(d); store.append(d); }
    await store.flush();
    cur = applyDeltas(cur, batch);
    await store.put(cur);
    const tail = [];
    for (let i = 0; i < 100; i++) { const d = delta(cur.rev + i); tail.push(d); store.append(d); }
    await store.flush();
    const end = applyDeltas(cur, tail);
    await A.lib.close();
    const out = { edits: end.blockEdits.length, rev: end.rev };
    const ex = [];
    let section;
    for (let k = 0; k < 3; k++) { const [t, s] = await ms(() => B.exportProfileBackup({ db: A.db })); ex.push(t); section = s; }
    out.export = med(ex);
    const [strMs, text] = await ms(() => JSON.stringify(section));
    out.stringify = Math.round(strMs * 10) / 10;
    out.bytes = new TextEncoder().encode(text).length;
    out.records = { worlds: section.worlds.length, snapshots: section.snapshots.length, full: section.snapshots.filter((s) => s.state).length, events: section.events.length };
    const parsed = JSON.parse(text);
    const ck = [];
    let summary;
    for (let k = 0; k < 3; k++) { const [t, r] = await ms(() => B.checkProfileBackup(parsed)); ck.push(t); summary = r; }
    out.check = med(ck);
    out.hashOk = summary.worlds[0].hash === await hashState(end);
    const Bdb = await openDb({ name: names[1] });
    const rs = [];
    for (let k = 0; k < 3; k++) rs.push((await ms(() => B.restoreProfileBackup(parsed, { db: Bdb })))[0]);
    out.restore = med(rs);
    const lib2 = T.createWorldLibrary({ db: Bdb, applyDeltas, hashState, validate: T.validate, flushEvery: 60000 });
    const s2 = await lib2.open(end.worldId);
    out.restoredOk = (await hashState(await s2.exportState())) === (await hashState(end)) && s2.confirmed()?.rev === 0;
    await lib2.close();
    Bdb.close();
    A.db.close();
    for (const nm of names) await drop(nm);
    return out;
  });
  Object.assign(metrics, { origin: { exportMs: origin.exportMs, bytes: origin.text.length }, restoreFreshMs: r2.restoreMs, big: r8 });
  t.check('8 Welt mit 20 000 Blockänderungen gesichert, geprüft, eingespielt, Fingerabdruck gleich', r8.edits >= 20000 && r8.hashOk && r8.restoredOk, j(r8.records));
  t.note(`Messwerte (Median aus 3, ms): Export ${r8.export} · JSON.stringify ${r8.stringify} · Prüfung ${r8.check} · Einspielen (mit Prüfung) ${r8.restore} · Abschnitt ${r8.bytes} Bytes`);
  t.note(`Kleiner Abschnitt (2 Welten, 1 Entwurf): Export ${origin.exportMs} ms, Einspielen im frischen Profil ${r2.restoreMs} ms, ${origin.text.length} Bytes`);

  logs.push(...O.logs);
  await O.close();
} finally {
  await closeAll(browser);
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/1b.mjs\nTestseite: ${PAGE}\nNode ${process.version} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
