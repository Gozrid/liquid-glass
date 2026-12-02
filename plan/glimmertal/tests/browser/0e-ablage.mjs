// 0E · Teilschritt „Hofentwurf sichern und öffnen“ (Daten) — echte Ortsprüfung, echter Entwurf, echte Ablage:
//   node plan/glimmertal/tests/browser/0e-ablage.mjs
// Hof Weidenhang sichern, den Hofweg im Entwurf um einen Block versetzen, sichern, Profil wirklich schließen und wieder
// öffnen. Export und Import in ein zweites Profil erhalten den Eingang. Eine unbekannte Blockkennung wird benannt, der
// bisherige Entwurf bleibt ladbar.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, openProfile, runDir, tally } from '../lib.mjs';

await assertServer();
const run = runDir('0e');
const t = tally();
const logs = [];
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/0e-ablage.html`;
const ready = async (p) => { await p.page.goto(PAGE); await p.page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 }); };

let moved = null;
let exported = null;

let a = await openProfile('0e-ablage-a', { fresh: true, tag: 'A: ' });
try {
  await ready(a);
  const src = await a.page.evaluate(() => T.blockSource);
  t.note(`Blocktabelle aus ${src}`);
  const first = await a.page.evaluate(async () => {
    await T.open();
    const before = await T.drafts.loadDraft('weidenhang');
    const norm = T.format.validatePlace(T.weidenhang, T.blocks);
    const saved = await T.drafts.putDraft(T.weidenhang);
    const loaded = await T.drafts.loadDraft('weidenhang');
    return {
      before, saved, equal: T.same(loaded, norm), idem: T.same(T.format.validatePlace(loaded, T.blocks), loaded),
      anchors: loaded.anchors.map((x) => x.id), cells: loaded.cells.length, list: await T.drafts.listDrafts(),
    };
  });
  t.check('frisches Profil: kein Entwurf vorhanden', first.before === null);
  t.check('Weidenhang gesichert und gleich wieder geladen', first.equal && first.saved.placeId === 'weidenhang', `${first.cells} Zellen`);
  t.check('gespeicherte Form ist normalisiert (erneute Prüfung ändert nichts)', first.idem);
  t.check('alle zehn Anker des Hofs bleiben im Entwurf erhalten', first.anchors.join() === 'bed.1,bed.2,brook,crate,door,path.end,path.start,spawn.1,spawn.2,trough', first.anchors.join());
  t.check('listDrafts nennt den Hof', first.list.length === 1 && first.list[0].placeId === 'weidenhang');

  // Hofweg um einen Block versetzen: das zweite Wegstück wandert eine Zelle nach Osten
  const edit = await a.page.evaluate(async () => {
    const loaded = await T.drafts.loadDraft('weidenhang');
    const draft = T.createDraft(loaded, T.blocks);
    const from = [14, 0, 12];
    const to = [15, 0, 12];
    const was = { from: draft.blockAt(from), to: draft.blockAt(to) };
    const r = draft.apply({ cells: [{ pos: from, blockId: null }, { pos: to, blockId: 'block.stone' }] });
    const afterApply = T.plain(draft.toPlace());
    const u = draft.undo();
    const afterUndo = T.same(draft.toPlace(), loaded);
    const re = draft.redo();
    const afterRedo = T.same(draft.toPlace(), afterApply);
    const dirtyBefore = draft.dirty;
    await T.drafts.putDraft(draft.toPlace());
    draft.markSaved();
    return {
      was, changed: r.changed, cells: r.cells.length, undo: u.changed, afterUndo, redo: re.changed, afterRedo, dirtyBefore, dirtyAfter: draft.dirty,
      canUndo: draft.canUndo, canRedo: draft.canRedo, place: afterApply,
    };
  });
  t.check('Ausgangslage: Wegstück liegt bei [14,0,12], daneben ist Wiese', edit.was.from === 'block.stone' && edit.was.to === null, JSON.stringify(edit.was));
  t.check('Hofweg versetzt (zwei Zellen geändert)', edit.changed && edit.cells === 2);
  t.check('zurückgenommen: Bauplan wie zuvor', edit.undo && edit.afterUndo);
  t.check('wiederholt: Bauplan wie nach dem Versetzen', edit.redo && edit.afterRedo);
  t.check('„geändert“-Merker: vor dem Sichern gesetzt, danach gelöscht', edit.dirtyBefore === true && edit.dirtyAfter === false);
  moved = edit.place;
  exported = await a.page.evaluate((place) => T.format.encodePlace(place), moved);
  await a.page.evaluate(() => T.close());
  logs.push(...a.logs);
} finally {
  await a.close();
}

// Profil A wirklich neu öffnen: der versetzte Weg liegt an der gespeicherten Stelle
a = await openProfile('0e-ablage-a', { tag: 'A2: ' });
try {
  await ready(a);
  const again = await a.page.evaluate(async (want) => {
    await T.open();
    const loaded = await T.drafts.loadDraft('weidenhang');
    const draft = T.createDraft(loaded, T.blocks);
    const bad = T.plain(loaded);
    bad.palette.push('block.glimmerstein');
    bad.cells.push([0, 0, 0, bad.palette.length - 1]);
    const importErr = await T.err(() => T.format.decodePlace(JSON.stringify(bad), T.blocks));
    const putErr = await T.err(T.drafts.putDraft(bad));
    const still = await T.drafts.loadDraft('weidenhang');
    return { equal: T.same(loaded, want), from: draft.blockAt([14, 0, 12]), to: draft.blockAt([15, 0, 12]), importErr, putErr, still: T.same(still, want) };
  }, moved);
  t.check('nach Neustart des Profils: der gesicherte Entwurf ist da und gleich', again.equal);
  t.check('nach Neustart: der Weg liegt an der versetzten Stelle', again.from === null && again.to === 'block.stone', JSON.stringify([again.from, again.to]));
  t.check('Import mit unbekanntem Block wird abgelehnt und nennt die Kennung', !!again.importErr && /block\.glimmerstein/.test(`${again.importErr.message} ${again.importErr.blockId}`), again.importErr?.message);
  t.check('Sichern eines ungültigen Orts wird abgelehnt (invalid_place)', again.putErr?.code === 'invalid_place', JSON.stringify(again.putErr));
  t.check('der bisherige Entwurf bleibt danach ladbar und unverändert', again.still);
  await a.page.evaluate(() => T.close());
  logs.push(...a.logs);
} finally {
  await a.close();
}

// Zweites Profil: Bauplan importieren, Eingang vergleichen
const b = await openProfile('0e-ablage-b', { fresh: true, tag: 'B: ' });
try {
  await ready(b);
  const imp = await b.page.evaluate(async ([text, want]) => {
    await T.open();
    const empty = await T.drafts.loadDraft('weidenhang');
    const place = T.format.decodePlace(text, T.blocks);
    await T.drafts.putDraft(place);
    const loaded = await T.drafts.loadDraft('weidenhang');
    const door = (p) => p.anchors.find((x) => x.id === 'door');
    const air = (p) => p.cells.filter((c) => c[3] === 0).length;
    T.close();
    return { empty, equal: T.same(loaded, want), door: T.same(door(loaded), door(want)), air: air(loaded), airWant: air(want) };
  }, [exported, moved]);
  t.check('zweites Profil beginnt ohne Entwurf', imp.empty === null);
  t.check('Export aus A, Import in B: derselbe Bauplan', imp.equal);
  t.check('Eingang (Anker door) stimmt überein', imp.door);
  t.check('ausdrückliche Luftzellen bleiben erhalten', imp.air > 0 && imp.air === imp.airWant, `${imp.air}`);
  logs.push(...b.logs);
} finally {
  await b.close();
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'ablage-protokoll.txt'), `Aufruf: GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/0e-ablage.mjs\nArbeitskopie: ${WHERE}\nNode ${process.version}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
