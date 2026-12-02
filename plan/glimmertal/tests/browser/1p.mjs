// 1P · Welt dauerhaft speichern — Prüftor im Browser:  node plan/glimmertal/tests/browser/1p.mjs
// Testseite browser/pages/1p.html lädt die Produktionsmodule save/*.js, state.js, die echte Blocktabelle und validatePlace.
// Teil A (frischer Kontext, echtes IndexedDB):
//   A1 Prüfreihe store-contract.mjs (jedes Profil eine eigene Datenbank, Neustart = Verbindung schließen und neu öffnen)
//   A2 Upgrade von Fassung 1 mit Entwurf · A3 abgebrochene Schreibtransaktion · A4 konkurrierende zweite Verbindung
//   A5 Verdichtung und Aufbewahrung · A6 Datei-Rundlauf, fremde Dateien, Musterwelt · A7 Messwerte mit 20 000 Blockänderungen
// Teil B (dauerhaftes Profil 1p): Welt anlegen, Deltas schreiben, Browser wirklich schließen, neu öffnen: gleicher Fingerabdruck.
// Teil C (dasselbe Profil, zwei Seiten): die zweite Seite schreibt nach der ersten → conflict, der Stand der ersten bleibt.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, PLAN, assertServer, launch, openContext, openProfile, closeAll, runDir, tally } from '../lib.mjs';
import { FIXTURES } from '../fixtures/index.mjs';

await assertServer();
const run = runDir('1p');
const t = tally();
const logs = [];
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/1p.html`;
const PROFILE = '1p';
const j = (v) => JSON.stringify(v);
const metrics = {};
const expect = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'saves/world-v1.expect.json'), 'utf8'));
const sampleText = fs.readFileSync(path.join(FIXTURES, 'saves', expect.file), 'utf8');

async function openPage(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
}

// ---------- Teil A · frischer Kontext ----------
const browser = await launch();
try {
  const c = await openContext(browser, { tag: 'A: ' });
  await openPage(c.page);
  const page = c.page;

  // A1 · Prüfreihe des Speichervertrags auf IndexedDB
  const a1 = await page.evaluate(() => T.contract('a1'));
  for (const r of a1) t.check(`A1 Speichervertrag (IndexedDB): ${r.name}`, r.ok, r.ok ? `${r.ms} ms` : r.error);
  t.check('A1 alle Fälle der Prüfreihe gelaufen', a1.length === 9, `${a1.length} Fälle`);

  // A2 · Upgrade einer Datenbank der Fassung 1 mit gesichertem Entwurf
  const a2 = await page.evaluate(async () => {
    const { openDb, UPGRADES, createDrafts, validatePlace, blocks, PLACES, library, fresh, drop, err } = T;
    const name = 'glimmer-1p-upgrade';
    await drop(name);
    const place = { ...structuredClone(PLACES.weidenhang), id: 'test.entwurf' };
    let db = await openDb({ name, upgrades: UPGRADES.slice(0, 1) });
    const out = { v1: { version: db.version, stores: db.stores } };
    out.put = await createDrafts({ db, validatePlace, blocks }).putDraft(place);
    db.close();
    const { db: db2, lib } = await library(name);
    out.v2 = { version: db2.version, stores: db2.stores };
    const drafts = createDrafts({ db: db2, validatePlace, blocks });
    out.same = JSON.stringify(await drafts.loadDraft('test.entwurf')) === JSON.stringify(place);
    out.list = await drafts.listDrafts();
    const cp = fresh('Nach dem Upgrade');
    await lib.create(cp);
    out.worlds = (await lib.list()).map((w) => w.name);
    out.after = JSON.stringify(await drafts.loadDraft('test.entwurf')) === JSON.stringify(place);
    out.tooNew = await err(openDb({ name, upgrades: UPGRADES.slice(0, 1) }));
    await lib.close();
    db2.close();
    await drop(name);
    return out;
  });
  t.check('A2 Fassung 1: nur drafts', a2.v1.version === 1 && j(a2.v1.stores) === j(['drafts']), j(a2.v1));
  t.check('A2 Upgrade auf Fassung 2: drafts, events, snapshots, worlds', a2.v2.version === 2 && j(a2.v2.stores) === j(['drafts', 'events', 'snapshots', 'worlds']), j(a2.v2));
  t.check('A2 Entwurf aus Fassung 1 bleibt lesbar und gleich, Speicherzeitpunkt erhalten', a2.same && a2.list.length === 1 && a2.list[0].savedAt === a2.put.savedAt, j(a2.list));
  t.check('A2 neue Welt neben dem Entwurf, Entwurf danach weiter lesbar', j(a2.worlds) === j(['Nach dem Upgrade']) && a2.after);
  t.check('A2 Fassung-1-App vor Fassung-2-Datenbank → too_new', a2.tooNew?.code === 'too_new', a2.tooNew?.message);

  // A3 · abgebrochene Schreibtransaktion: dreimal anders, der letzte Stand bleibt ladbar, der nächste Versuch gelingt
  const a3 = await page.evaluate(async () => {
    const { library, fresh, sampleDeltas, applyDeltas, hashState, drop, err } = T;
    const name = 'glimmer-1p-abbruch';
    await drop(name);
    let after = null;    // (t) => … läuft nach dem Schreiben in derselben Transaktion
    const faulty = (db) => ({ ...db, tx: (s, m, fn, o) => db.tx(s, m, async (t) => { const r = await fn(t); if (m === 'readwrite' && after) await after(t); return r; }, o) });
    const { db, lib } = await library(name, { flushEvery: 60000 }, faulty);
    const cp = fresh('Abbruch');
    const deltas = sampleDeltas(cp, 12);
    const store = await lib.create(cp);
    for (const d of deltas.slice(0, 4)) store.append(d);
    await store.flush();
    await store.put(applyDeltas(cp, deltas.slice(0, 4)));   // Kopf am Ende: Öffnen in einer zweiten Verbindung schreibt nichts
    const good = { head: store.head(), hash: await hashState(applyDeltas(cp, deltas.slice(0, 4))) };
    const out = { cases: [] };
    const kinds = {
      'fn wirft nach dem Schreiben': () => { throw new Error('Absichtlicher Abbruch'); },
      't.abort() nach dem Schreiben': (t) => t.abort(),
      'gescheiterte Anfrage (add auf vorhandenen Schlüssel)': (t) => t.add('worlds', { worldId: cp.worldId }),
    };
    let i = 4;
    for (const [kind, fn] of Object.entries(kinds)) {
      after = fn;
      store.append(deltas[i]);
      const flushE = await err(store.flush());
      const putE = await err(store.put(applyDeltas(cp, deltas.slice(0, i + 1))));
      const status = store.status();
      const other = await library(name);
      const again = await other.lib.open(cp.worldId);
      out.cases.push({ kind, flushE, putE, status, head: again.head(), hash: await hashState(await again.exportState()) });
      await other.lib.close();
      other.db.close();
      i += 1;
    }
    after = null;
    await store.flush();
    out.recovered = { status: store.status(), rev: store.head().rev };
    const other = await library(name);
    const again = await other.lib.open(cp.worldId);
    out.final = { hash: await hashState(await again.exportState()), want: await hashState(applyDeltas(cp, deltas.slice(0, 7))), rev: again.head().rev };
    await other.lib.close();
    other.db.close();
    out.good = good;
    await lib.close();
    db.close();
    await drop(name);
    return out;
  });
  for (const k of a3.cases) {
    t.check(`A3 Abbruch (${k.kind}): flush und put scheitern mit write`, k.flushE?.code === 'write' && k.putE?.code === 'write', `${k.flushE?.code}/${k.flushE?.cause} · ${k.putE?.code}`);
    t.check(`A3 Abbruch (${k.kind}): status().error nennt es, Vorgemerktes bleibt`, k.status.error?.code === 'write' && k.status.pending > 0, j(k.status));
    t.check(`A3 Abbruch (${k.kind}): der letzte vollständige Stand bleibt ladbar`, k.head.hash === a3.good.head.hash && k.hash === a3.good.hash, `rev ${k.head.rev}`);
  }
  t.check('A3 nächster Versuch ohne Störung schreibt alles Vorgemerkte, Fehler gelöscht', a3.recovered.status.error === null && a3.recovered.status.pending === 0 && a3.final.hash === a3.final.want && a3.final.rev === 7, j(a3.recovered));

  // A4 · konkurrierender Schreibvorgang aus einer zweiten Verbindung
  const a4 = await page.evaluate(async () => {
    const { library, fresh, sampleDeltas, applyDeltas, hashState, drop, err } = T;
    const name = 'glimmer-1p-zwei';
    await drop(name);
    const A = await library(name, { flushEvery: 60000 });
    const B = await library(name, { flushEvery: 60000 });
    const cp = fresh('Zwei Fenster');
    const deltas = sampleDeltas(cp, 10);
    const sa = await A.lib.create(cp, { actorId: Object.keys(cp.actors)[0] });
    const sb = await B.lib.open(cp.worldId);
    const out = { seen: [] };
    sb.watch((s) => out.seen.push(s.error?.code ?? null));
    for (const d of deltas.slice(0, 3)) sa.append(d);
    for (const d of deltas.slice(0, 2)) sb.append(d);
    // beide schreiben gleichzeitig: IndexedDB reiht die Transaktionen, die zweite findet einen fremden Stand
    const [ea, eb] = await Promise.all([err(sa.flush()), err(sb.flush())]);
    out.first = { ea, eb };
    out.bStatus = sb.status();
    out.bPut = await err(sb.put(applyDeltas(cp, deltas.slice(0, 2))));
    out.bConfirm = await err(sb.confirm(sb.head()));
    for (const d of deltas.slice(3, 6)) sa.append(d);
    out.aFlush = await err(sa.flush());
    const C = await library(name);
    const again = await C.lib.open(cp.worldId);
    out.loaded = { rev: again.head().rev, hash: again.head().hash, want: await hashState(applyDeltas(cp, deltas.slice(0, 6))), state: await hashState(await again.exportState()) };
    out.list = (await C.lib.list()).map((w) => [w.rev, w.actorId]);
    for (const x of [A, B, C]) { await x.lib.close(); x.db.close(); }
    await drop(name);
    out.actor = Object.keys(cp.actors)[0];
    return out;
  });
  t.check('A4 gleichzeitiges flush: die eine Verbindung gewinnt, die andere erhält conflict', !a4.first.ea && a4.first.eb?.code === 'conflict', j(a4.first));
  t.check('A4 status().error der unterlegenen nennt conflict, watch meldet es', a4.bStatus.error?.code === 'conflict' && a4.seen.includes('conflict') && a4.bStatus.pending === 2, j(a4.bStatus));
  t.check('A4 die unterlegene kann auch mit put und confirm nichts überschreiben', a4.bPut?.code === 'conflict' && a4.bConfirm?.code === 'conflict', `${a4.bPut?.code} · ${a4.bConfirm?.code}`);
  t.check('A4 die gewinnende schreibt weiter', a4.aFlush === null, j(a4.aFlush));
  t.check('A4 neu geöffnet: Stand der gewinnenden, ladbar und vollständig', a4.loaded.rev === 6 && a4.loaded.hash === a4.loaded.want && a4.loaded.state === a4.loaded.want && j(a4.list) === j([[6, a4.actor]]), j(a4.loaded));

  // A5 · Verdichtung und Aufbewahrung (compactAfter 10, keepRevs 25)
  const a5 = await page.evaluate(async () => {
    const { library, fresh, sampleDeltas, applyDeltas, hashState, drop } = T;
    const name = 'glimmer-1p-verdichten';
    await drop(name);
    const cfg = { compactAfter: 10, keepRevs: 25, flushEvery: 60000 };
    const { db, lib } = await library(name, cfg);
    const cp = fresh('Lang');
    const deltas = sampleDeltas(cp, 95);
    const store = await lib.create(cp);
    await store.confirm(store.head());
    const heads = [];
    for (const [i, d] of deltas.entries()) { store.append(d); if (i % 7 === 6) { await store.flush(); heads.push(store.head().rev); } }
    await store.flush();
    heads.push(store.head().rev);
    const L = 95;
    const out = { heads, bad: [] };
    for (let rev = L - 25; rev <= L; rev += 1) if (await store.hashAt(rev) !== await hashState(applyDeltas(cp, deltas.slice(0, rev)))) out.bad.push(rev);
    out.deltasOk = JSON.stringify(await store.deltas(L - 25, L)) === JSON.stringify(deltas.slice(L - 25, L));
    out.old = { deltas: await store.deltas(0, 5), hashAt5: await store.hashAt(5), hashAt0: (await store.hashAt(0)) === (await hashState(cp)) };
    out.raw = await db.tx(['events', 'snapshots'], 'readonly', async (t) => ({
      events: (await t.getAll('events')).map((e) => e.rev),
      snaps: (await t.getAll('snapshots')).map((s) => ({ rev: s.rev, full: !!s.state })),
    }));
    out.ancestors = (await store.ancestors(1000)).map((a) => a.rev);
    out.confirmed = store.confirmed();
    out.head = store.head();
    await lib.close();
    db.close();
    const again = await library(name, cfg);
    const s2 = await again.lib.open(cp.worldId);
    out.reopen = { head: s2.head(), want: await hashState(applyDeltas(cp, deltas)), hashAt75: (await s2.hashAt(75)) === (await hashState(applyDeltas(cp, deltas.slice(0, 75)))), confirmed: s2.confirmed() };
    await again.lib.close();
    again.db.close();
    await drop(name);
    return out;
  });
  t.check('A5 nach mehr als compactAfter Deltas liegt ein neuer Schnappschuss vor', a5.head.rev === 95 && a5.heads.some((r) => r > 0 && r < 95), `Köpfe ${a5.heads.join(', ')}`);
  t.check('A5 hashAt stimmt für alle Revisionen der letzten keepRevs', a5.bad.length === 0, a5.bad.join(', '));
  t.check('A5 deltas(70, 95) stimmt', a5.deltasOk);
  t.check('A5 Journal verdichtet: nur Deltas nach dem jüngsten Schnappschuss vor dem Fenster', a5.raw.events.length <= 45 && Math.min(...a5.raw.events) > 0, `${a5.raw.events.length} Deltas ab ${Math.min(...a5.raw.events)}`);
  t.check('A5 Älteres als keepRevs darf fehlen (deltas(0, 5) und hashAt(5) → null)', a5.old.deltas === null && a5.old.hashAt5 === null);
  const fulls = a5.raw.snaps.filter((s) => s.full).map((s) => s.rev);
  t.check('A5 wenige vollständige Stände, der gemeinsam bestätigte (0) bleibt vollständig', fulls.includes(0) && fulls.length <= 6, `vollständig: ${fulls.join(', ')}`);
  t.check('A5 jeder Schnappschuss bleibt als Vorgängerbeleg, bestätigter Kopf unverändert', a5.ancestors.length === a5.raw.snaps.length && a5.ancestors.includes(0) && a5.confirmed?.rev === 0 && a5.old.hashAt0, `Belege ${a5.ancestors.join(', ')}`);
  t.check('A5 neu geöffnet: Kopf, hashAt im Fenster und bestätigter Kopf', a5.reopen.head.hash === a5.reopen.want && a5.reopen.hashAt75 && a5.reopen.confirmed?.rev === 0);

  // A6 · Datei-Rundlauf, fremde Dateien, Musterwelt
  const a6 = await page.evaluate(async (sample) => {
    const { library, fresh, sampleDeltas, applyDeltas, hashState, codec, drop, err } = T;
    const names = ['glimmer-1p-datei-a', 'glimmer-1p-datei-b'];
    for (const n of names) await drop(n);
    const A = await library(names[0]);
    const B = await library(names[1]);
    const cp = fresh('Reisehof');
    const deltas = sampleDeltas(cp, 20);
    const store = await A.lib.create(cp, { actorId: Object.keys(cp.actors)[1] });
    for (const d of deltas) store.append(d);
    await store.flush();
    const text = await A.lib.exportWorld(cp.worldId);
    const out = { size: text.length, hull: text.slice(0, 48), actorInFile: text.includes('actorId') };
    const info = await B.lib.importWorld(text);
    out.trip = { head: info.head.hash, want: await hashState(applyDeltas(cp, deltas)), actorId: info.actorId, name: info.name };
    const file = (world) => JSON.stringify({ type: 'glimmertal.world', format: world.format, world });
    const base = applyDeltas(cp, deltas);
    const bad = {
      kaputt: '{"type":"glimmertal.world","format":1,"world":{',
      ortsdatei: JSON.stringify({ type: 'glimmertal.place', format: 1, place: {} }),
      fassung: file({ ...base, worldId: 'w-fremdefassung', format: 2 }),
      generator: file({ ...base, worldId: 'w-fremdergen', generator: 7 }),
      block: file({ ...base, worldId: 'w-fremderblock', blockEdits: [{ pos: [0, 30, 0], blockId: 'block.glas' }] }),
      ort: file({ ...base, worldId: 'w-fremderort', places: [{ origin: [0, 0, 0], place: { ...base.places[0].place, palette: ['block.stone'] } }] }),
      figuren: file({ ...base, worldId: 'w-dreifiguren', actors: { ...base.actors, p3: { id: 'p3', slot: 2, pos: [0, 0, 0], yaw: 0, pitch: 0 } } }),
    };
    out.bad = {};
    for (const [k, v] of Object.entries(bad)) out.bad[k] = await err(B.lib.importWorld(v));
    out.listAfterBad = (await B.lib.list()).length;
    const imported = await B.lib.importWorld(sample);
    const opened = await B.lib.open(imported.worldId);
    out.sample = { head: imported.head, state: await hashState(await opened.exportState()), name: imported.name, reencoded: codec.encodeWorld(await opened.exportState()) === sample };
    for (const x of [A, B]) { await x.lib.close(); x.db.close(); }
    for (const n of names) await drop(n);
    return out;
  }, sampleText);
  t.check('A6 Export: Hülle glimmertal.world, ohne Figurenbindung', a6.hull.startsWith('{"type":"glimmertal.world","format":1,"world":{') && !a6.actorInFile, a6.hull);
  t.check('A6 Import in ein zweites Profil: gleicher Fingerabdruck, Name, actorId null', a6.trip.head === a6.trip.want && a6.trip.actorId === null && a6.trip.name === 'Reisehof', `${a6.size} Bytes`);
  const badWant = {
    kaputt: ['file', 'bad_json'], ortsdatei: ['type', 'not_world_file'], fassung: ['format', 'too_new'], generator: ['generator', 'unsupported_generator'],
    block: ['blockEdits[0].blockId', 'unknown_block'], ort: ['places[0].place.palette[0]', 'air_first'], figuren: ['actors', 'actor_count'],
  };
  for (const [k, [field, reason]] of Object.entries(badWant)) {
    const e = a6.bad[k];
    t.check(`A6 fremde Datei (${k}) → invalid_file, ${field}: ${reason}`, e?.code === 'invalid_file' && e.field === field && e.reason === reason, e ? `${e.code} · ${e.field}: ${e.reason}` : 'kein Fehler');
  }
  t.check('A6 abgelehnte Dateien ändern nichts', a6.listAfterBad === 1);
  t.check('A6 Musterwelt world-v1 lädt mit dem erwarteten Fingerabdruck', a6.sample.head.hash === expect.hash && a6.sample.state === expect.hash && a6.sample.name === expect.name && a6.sample.reencoded, a6.sample.head.hash);

  // A7 · Messwerte: Welt mit 20 000 Blockänderungen
  const a7 = await page.evaluate(async () => {
    const { library, fresh, applyDeltas, hashState, validate, codec, drop } = T;
    const name = 'glimmer-1p-messen';
    await drop(name);
    const est = async () => (await navigator.storage.estimate()).usage;
    const usage0 = await est();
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
    const out = { edits: cur.blockEdits.length };
    const [encodeMs, text] = await ms(() => codec.encodeWorld(cur));
    out.encode = Math.round(encodeMs * 10) / 10;
    out.bytes = new TextEncoder().encode(text).length;
    const hs = [];
    for (let i = 0; i < 5; i++) hs.push((await ms(() => hashState(cur)))[0]);
    out.hash = med(hs);
    const vs = [];
    for (let i = 0; i < 5; i++) vs.push((await ms(() => validate(cur)))[0]);
    out.validate = med(vs);

    let { db, lib } = await library(name, { flushEvery: 60000 });
    const [createMs, store] = await ms(() => lib.create(cur));
    out.create = Math.round(createMs);
    const flushes = [];
    const puts = [];
    for (let k = 0; k < 5; k++) {
      const batch = [];
      for (let i = 0; i < 50; i++) { const d = delta(cur.rev + i); batch.push(d); store.append(d); }
      flushes.push((await ms(() => store.flush()))[0]);
      cur = applyDeltas(cur, batch);
      puts.push((await ms(() => store.put(cur)))[0]);
    }
    out.flush50 = med(flushes);
    out.put = med(puts);
    // Verdichtung: 400 Deltas seit dem Schnappschuss, flush legt selbst einen an
    const big = [];
    for (let i = 0; i < 400; i++) { const d = delta(cur.rev + i); big.push(d); store.append(d); }
    out.compact = Math.round((await ms(() => store.flush()))[0]);
    out.compactHead = store.head().rev;
    cur = applyDeltas(cur, big);
    // Öffnen nach Neustart: sauber (Kopf am Ende) und mit 50 Deltas im Journal
    const opens = [];
    for (let k = 0; k < 3; k++) {
      await lib.close(); db.close();
      ({ db, lib } = await library(name, { flushEvery: 60000 }));
      opens.push((await ms(() => lib.open(cur.worldId)))[0]);
    }
    out.open = med(opens);
    const s2 = await lib.open(cur.worldId);
    for (let i = 0; i < 50; i++) s2.append(delta(cur.rev + i));
    await s2.flush();
    await lib.close(); db.close();
    ({ db, lib } = await library(name, { flushEvery: 60000 }));
    const [openJ, s3] = await ms(() => lib.open(cur.worldId));
    out.openJournal = Math.round(openJ);
    out.headOk = s3.head().rev === cur.rev + 50;
    out.raw = await db.tx(['snapshots', 'events'], 'readonly', async (t) => ({ snaps: (await t.getAll('snapshots')).filter((s) => s.state).length, events: await t.count('events') }));
    out.usage = (await est()) - usage0;
    await lib.close(); db.close();
    await drop(name);
    return out;
  });
  Object.assign(metrics, a7);
  t.check('A7 Welt mit 20 000 Blockänderungen angelegt, verdichtet, wieder geöffnet', a7.edits === 20000 && a7.compactHead === 650 && a7.headOk, j({ compactHead: a7.compactHead, raw: a7.raw }));
  t.note(`Messwerte (Median, ms): flush 50 Deltas ${a7.flush50} · put (Schnappschuss) ${a7.put} · anlegen ${a7.create} · Verdichtung 400 Deltas ${a7.compact} · öffnen ${a7.open} · öffnen mit 50 Deltas im Journal ${a7.openJournal} · hashState ${a7.hash} · validateWorld ${a7.validate} · encodeWorld ${a7.encode}`);
  t.note(`Größe: Weltdatei ${a7.bytes} Bytes · IndexedDB-Belegung nach dem Lauf ${a7.usage} Bytes (${a7.raw.snaps} vollständige Stände, ${a7.raw.events} Deltas)`);

  logs.push(...c.logs);
  await c.close();
} finally {
  await closeAll(browser);
}

// ---------- Teil B · Browser wirklich schließen und wieder öffnen ----------
const profileDir = path.join(PLAN, '.lokal/profile', PROFILE);
let p = await openProfile(PROFILE, { fresh: true });
let saved;
try {
  await openPage(p.page);
  saved = await p.page.evaluate(async () => {
    const { library, fresh, sampleDeltas, applyDeltas, hashState } = T;
    const { db, lib } = await library('fableos-glimmer');
    const cp = fresh('Neustarthof');
    const deltas = sampleDeltas(cp, 30);
    const store = await lib.create(cp, { actorId: Object.keys(cp.actors)[1] });
    for (const d of deltas) store.append(d);
    await store.flush();
    const out = { worldId: cp.worldId, actorId: Object.keys(cp.actors)[1], status: store.status(), want: await hashState(applyDeltas(cp, deltas)), version: db.version };
    await lib.close();
    db.close();
    return out;
  });
  t.check('B Welt angelegt, 30 Deltas dauerhaft geschrieben', saved.status.rev === 30 && saved.status.pending === 0 && saved.version === 2, j(saved.status));
  logs.push(...p.logs);
} finally {
  await p.close();
}
t.check('B Browser geschlossen, Profilordner bleibt', fs.existsSync(profileDir), path.relative(ROOT, profileDir));

p = await openProfile(PROFILE);
try {
  await openPage(p.page);
  const b = await p.page.evaluate(async (worldId) => {
    const { library, hashState } = T;
    const { db, lib } = await library('fableos-glimmer');
    const list = await lib.list();
    const store = await lib.open(worldId);
    const out = { list: list.map((w) => [w.worldId, w.name, w.rev, w.head.rev]), head: store.head(), state: await hashState(await store.exportState()), actorId: store.actorId() };
    await lib.close();
    db.close();
    return out;
  }, saved.worldId);
  t.check('B nach Neustart des Browsers: identischer Fingerabdruck', b.head.rev === 30 && b.head.hash === saved.want && b.state === saved.want, b.head.hash);
  t.check('B nach Neustart: Liste und Figurenzuordnung', j(b.list) === j([[saved.worldId, 'Neustarthof', 30, 0]]) && b.actorId === saved.actorId, j(b.list));

  // ---------- Teil C · zwei Seiten desselben Profils ----------
  const page1 = p.page;
  const page2 = await p.ctx.newPage();
  page2.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`${PROFILE} #2: ${m.type()}: ${m.text()}`); });
  page2.on('pageerror', (e) => logs.push(`${PROFILE} #2: pageerror: ${e.message}`));
  await openPage(page2);
  const attach = (pg) => pg.evaluate(async (worldId) => {
    const x = await T.library('fableos-glimmer', { flushEvery: 60000 });
    window.X = { ...x, store: await x.lib.open(worldId) };
    return window.X.store.head();
  }, saved.worldId);
  const [h1, h2] = [await attach(page1), await attach(page2)];
  t.check('C beide Seiten öffnen denselben Stand', h1.hash === h2.hash && h1.hash === saved.want);
  const write = (pg, from, n) => pg.evaluate(async ([from, n]) => {
    const { store } = window.X;
    const cp = await store.exportState();
    for (const d of T.sampleDeltas(cp, n, from)) store.append(d);
    const e = await T.err(store.flush());
    return { e, status: store.status() };
  }, [from, n]);
  const w1 = await write(page1, 30, 5);
  const w2 = await write(page2, 30, 3);
  t.check('C Seite 1 schreibt', w1.e === null && w1.status.rev === 35, j(w1));
  t.check('C Seite 2 schreibt danach auf dem alten Stand → conflict, status().error nennt es', w2.e?.code === 'conflict' && w2.status.error?.code === 'conflict', j(w2.e));
  const c3 = await page2.evaluate(async (worldId) => {
    const x = await T.library('fableos-glimmer');
    const s = await x.lib.open(worldId);
    const out = { rev: s.head().rev, state: await T.hashState(await s.exportState()), head: s.head().hash };
    await x.lib.close();
    x.db.close();
    return out;
  }, saved.worldId);
  t.check('C neu geladen auf Seite 2: Stand von Seite 1, vollständig', c3.rev === 35 && c3.state === c3.head);
  await Promise.all([page1, page2].map((pg) => pg.evaluate(async () => { await window.X.lib.close(); window.X.db.close(); })));
  logs.push(...p.logs);
} finally {
  await p.close();
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/1p.mjs\nTestseite: ${PAGE}\nProfil: ${path.relative(ROOT, profileDir)}\nNode ${process.version} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
