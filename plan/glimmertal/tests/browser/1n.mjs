// 1N · Dauerhafte Wiederaufnahme — Prüftor im Browser:  node plan/glimmertal/tests/browser/1n.mjs
// Zwei getrennte Browserkontexte je Fall, echte WebRTC-Verbindung über Einladungs- und Antwortcode der Lobby (iceServers: []).
// Jeder Kontext ist ein Profil mit dem Speicherersatz (fixtures/memory-store.mjs). Fälle: das ältere Profil eröffnet und
// erhält den neueren Stand; großer Stand (≥ 1 MiB) mit Unterbrechung und Neuanfang, Dauer und Zahl der Teile; auseinander-
// gelaufene Stände über mountChoice; gemeinsames Sichern samt Bitte des Gastgeräts; Verbindungsverlust, den der Herzschlag
// erkennt (Hauptfaden der Gegenseite blockiert), und eigener Aussetzer ohne Pause. Belege und Messwerte landen im Berichtsordner des Laufs.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, runDir, tally, closeAll, sleep } from '../lib.mjs';
import { checkpointFor } from '../fixtures/index.mjs';

await assertServer();
const run = runDir('1n');
const t = tally();
const logs = [];
const metrics = {};
const REAL = process.env.GLIMMER_STORE === 'idb';    // gegen den echten Weltspeicher statt des Speicherersatzes
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/1n.html${REAL ? '?store=idb' : ''}`;
const shot = (p, name) => p.shot(path.join(run.dir, name));

function world(id, big = 0) {
  const cp = checkpointFor();
  cp.worldId = id;
  cp.records.world = { info: { name: 'Unser Hof' } };
  if (big) {
    cp.records.probe = {};
    for (let i = 0; Buffer.byteLength(JSON.stringify(cp)) < big; i++) cp.records.probe[`p${i}`] = { text: `Glimmerstein Nr. ${i} – Grüße aus dem Tal ✨🌾 `.repeat(20) };
  }
  return cp;
}

const browser = await launch();
const opened = [];
async function player(tag) {
  const p = await openContext(browser, { width: 520, height: 820, tag: `${tag}: ` });
  opened.push(p);
  p.tag = tag;
  await p.page.goto(PAGE);
  await p.page.waitForSelector('body[data-ready="1"]');
  return p;
}
const lab = (p, fn, arg) => p.page.evaluate(fn, arg);
const start = (p, opts) => lab(p, (o) => window.lab.start(o), opts);
const st = (p) => lab(p, () => window.lab.status());
const until = (p, src, arg, timeout = 30000) => p.page.waitForFunction(src, arg, { timeout });
const area = (field) => `.glim-lobby textarea[data-field="${field}"]`;
const btn = (act) => `.glim-lobby button[data-act="${act}"]`;
async function readCode(p, field) {
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area(field), { timeout: 15000 });
  return p.page.inputValue(area(field));
}
async function enter(p, field, code, act) {
  await p.page.fill(area(field), code);
  await p.page.click(btn(act));
}
/** Codes über die Lobby tauschen: host lädt ein, guest antwortet. → Zeit bis „open“ bei der Gastgeberin */
async function connect(host, guest) {
  await enter(guest, 'invite', await readCode(host, 'invite'), 'join');
  await enter(host, 'answer', await readCode(guest, 'answer'), 'connect');
}
const readyOn = (p, n = 1, timeout = 60000) => until(p, (k) => window.lab.status().ready?.length >= k, n, timeout);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

try {
  // ---------- 1 · Das Profil mit dem älteren Stand eröffnet und erhält den neueren ----------
  const cp1 = world('w-1n-alt');
  const A = await player('A');
  const B = await player('B');
  const headA0 = await lab(A, (o) => window.lab.seed(o), { checkpoint: cp1, common: 4, actorId: 'a' });
  const headB0 = await lab(B, (o) => window.lab.seed(o), { checkpoint: cp1, common: 12, actorId: 'b' });
  await start(A, { role: 'host', worldId: cp1.worldId });
  await start(B, { role: 'guest' });
  await connect(A, B);
  await readyOn(A); await readyOn(B);
  const a1 = await st(A);
  const b1 = await st(B);
  t.check('älteres Profil eröffnet: A (Revision 4) ist Gastgeberin, B hat Revision 12', headA0.rev === 4 && headB0.rev === 12);
  t.check('A erhält den neueren Stand als Deltas und bleibt Gastgeberin', a1.ready[0].role === 'host' && a1.ready[0].how === 'delta' && a1.ready[0].received === true, JSON.stringify(a1.ready[0]));
  t.check('B überträgt und übernimmt nichts', b1.ready[0].role === 'guest' && b1.ready[0].how === 'delta' && b1.ready[0].received === false);
  t.check('beide stehen auf demselben Kopf (Revision 12)', same(a1.head, b1.head) && a1.head.rev === 12 && a1.head.hash === headB0.hash, a1.head?.hash.slice(0, 12));
  t.check('Figuren bleiben: A spielt a, B spielt b', a1.ready[0].actorId === 'a' && b1.ready[0].actorId === 'b');
  metrics.olderHost = { openToReadyMs: a1.marks.ready - a1.marks.open, transfer: a1.sync.transfer };
  t.note(`älteres Profil: open → bereit ${metrics.olderHost.openToReadyMs} ms, ${a1.sync.transfer.parts} Teil(e), ${a1.sync.transfer.bytes} Bytes Deltas`);

  // ---------- 2 · Gemeinsam sichern, auch auf Bitte des Gastgeräts ----------
  const save = await lab(A, () => window.lab.save());
  await until(B, () => window.lab.status().saved?.length >= 1, null, 15000);
  const a2 = await st(A);
  const b2 = await st(B);
  t.check('gemeinsam sichern: save() der Gastgeberin löst mit ihrem Kopf auf', save.ok && same(save.head, a2.head), JSON.stringify(save));
  t.check('gemeinsam sichern: das Gastgerät meldet onSaved für denselben Kopf', same(b2.saved[0], save.head));
  t.check('gemeinsam sichern: beide haben den Kopf bestätigt (store.confirm)', same(a2.confirmed, b2.confirmed) && a2.confirmed?.rev === save.head.rev);
  metrics.save = { ms: save.ms };
  t.note(`gemeinsam sichern über WebRTC: ${save.ms} ms bis zu beiden Quittungen`);
  const asked = await lab(B, () => window.lab.askSave());
  await until(B, () => window.lab.status().saved?.length >= 2, null, 15000);
  const a3 = await st(A);
  t.check('das Gastgerät bittet (saveAsk), die Gastgeberin sichert, beide quittieren', asked === true && a3.asks === 1 && a3.saved.length === 2);
  t.check('askSave auf der Gastgeberin bewirkt nichts', (await lab(A, () => window.lab.askSave())) === false);

  // ---------- 3 · Großer Stand: Teilübertragung unterbrochen, Neuanfang nach dem Wiederverbinden ----------
  const cp2 = world('w-1n-gross', 1024 * 1024 + 8192);
  const C = await player('C');
  const D = await player('D');
  await lab(C, (o) => window.lab.seed(o), { checkpoint: cp2, common: 2, actorId: 'a' });
  await start(C, { role: 'host', worldId: cp2.worldId });
  await start(D, { role: 'guest', cutAt: 30 });
  await connect(C, D);
  await until(C, () => window.lab.status().pauses?.length > 0, null, 30000);
  await until(D, () => window.lab.status().pauses?.length > 0, null, 30000);
  const c3 = await st(C);
  const d3 = await st(D);
  t.check('Unterbrechung: D trennt nach 30 Teilen, beide melden closed', d3.cut >= 30 && d3.cut < d3.sync.transfer.parts && c3.pauses[0].reason === 'closed' && d3.pauses[0].reason === 'closed', `nach ${d3.cut} von ${d3.sync.transfer.parts} Teilen`);
  t.check('Unterbrechung: nichts installiert, die Bibliothek von D ist leer', d3.head === null && (await lab(D, () => window.lab.list())).length === 0);
  await start(C, { role: 'host', worldId: cp2.worldId });
  await start(D, { role: 'guest' });
  await connect(C, D);
  await readyOn(C); await readyOn(D);
  const c4 = await st(C);
  const d4 = await st(D);
  const big = d4.sync.transfer;
  t.check('Neuanfang: vollständiger Stand ≥ 1 MiB kommt in allen Teilen an', big.mode === 'full' && big.bytes >= 1024 * 1024 && big.done === big.parts && big.parts >= 86, `${big.bytes} Bytes, ${big.parts} Teile`);
  t.check('Neuanfang: gleicher Kopf, D übernimmt (how full)', same(c4.head, d4.head) && d4.ready[0].how === 'full' && d4.ready[0].received === true);
  t.check('Neuanfang: die Welt steht danach in der Bibliothek von D', (await lab(D, () => window.lab.list())).some((w) => w.worldId === cp2.worldId));
  metrics.big = { bytes: big.bytes, parts: big.parts, receiveMs: big.ms, openToReadyMs: c4.marks.ready - c4.marks.open, cutAfterParts: d3.cut, mibPerS: Number((big.bytes / 1048576 / (big.ms / 1000)).toFixed(2)) };
  t.note(`großer Stand: ${big.bytes} Bytes in ${big.parts} Teilen, Empfang ${big.ms} ms (${metrics.big.mibPerS} MiB/s), open → bereit ${metrics.big.openToReadyMs} ms`);
  await lab(C, () => window.lab.stop());
  await lab(D, () => window.lab.stop());

  // ---------- 4 · Auseinandergelaufene Stände über mountChoice ----------
  const cp3 = world('w-1n-zweig');
  const E = await player('E');
  const F = await player('F');
  const headE = await lab(E, (o) => window.lab.seed(o), { checkpoint: cp3, common: 3, fork: 3, actorId: 'a' });   // Zweig ab Revision 3
  const headF = await lab(F, (o) => window.lab.seed(o), { checkpoint: cp3, common: 5, actorId: 'b' });
  const [infoE, infoF] = [{ savedAt: new Date(2026, 11, 22, 20, 14).getTime(), day: 12, chapter: 'daemmermoor' }, { savedAt: new Date(2026, 11, 24, 9, 5).getTime(), day: 8, chapter: null }];
  await start(E, { role: 'host', worldId: cp3.worldId, info: infoE });
  await start(F, { role: 'guest', info: infoF });
  await connect(E, F);
  const choice = '.glim-lobby[data-view="choice"]';
  await E.page.waitForSelector(choice, { timeout: 30000 });
  await F.page.waitForSelector(choice, { timeout: 30000 });
  const e4 = await st(E);
  const f4 = await st(F);
  t.check('beide sehen die Wahl (data-state="choice"), niemand ist bereit', e4.choice?.state === 'choice' && f4.choice?.state === 'choice' && !e4.ready.length && !f4.ready.length);
  const cardOf = (s, side) => s.choice.cards.find((c) => c.side === side);
  t.check('die Karten nennen, wessen Stand es ist', cardOf(f4, 'guest').title === 'Dein Stand (Gast)' && cardOf(f4, 'host').title === 'Stand der Gastgeberin' && cardOf(e4, 'host').title !== cardOf(f4, 'host').title);
  const wantE = ['„Unser Hof“ · 12. Frühling, Jahr 1', 'Kapitel: Nebel über dem Moor', 'Gesichert 22.12.2026, 20:14'];
  const wantF = ['„Unser Hof“ · 8. Frühling, Jahr 1', 'Gesichert 24.12.2026, 09:05'];
  t.check('beide Geräte zeigen auf beiden Karten dieselben Angaben: Spieltag, Kapitel und Speicherzeit', [e4, f4].every((s) => JSON.stringify([cardOf(s, 'host').detail, cardOf(s, 'guest').detail]) === JSON.stringify([wantE, wantF])), JSON.stringify(f4.choice.cards.map((c) => c.detail)));
  t.check('„Hier wurde mehr gespielt“ steht beim Stand mit der höheren Revision, nicht bei der späteren Uhrzeit', headE.rev > headF.rev && [e4, f4].every((s) => cardOf(s, 'host').more && !cardOf(s, 'guest').more));
  await E.page.click(`${choice} button[data-act="pick-host"]`);
  await F.page.click(`${choice} button[data-act="pick-guest"]`);
  await until(E, () => window.lab.status().choice?.theirPick === 'guest');
  await until(F, () => window.lab.status().choice?.theirPick === 'host');
  const e5 = await st(E);
  const f5 = await st(F);
  t.check('verschiedene Wahl bleibt sichtbar, nichts wird übertragen', e5.choice.picked === 'host' && f5.choice.picked === 'guest' && /verschiedene Stände/.test(f5.choice.status) && !e5.ready.length && !f5.ready.length, f5.choice.status);
  await shot(F, '1-wahl-verschieden-gast.png');
  await F.page.click(`${choice} button[data-act="pick-host"]`);
  await readyOn(E); await readyOn(F);
  const e6 = await st(E);
  const f6 = await st(F);
  const libF = await lab(F, () => window.lab.list());
  const copy = libF.find((w) => w.worldId !== cp3.worldId);
  t.check('Einigung auf den Stand der Gastgeberin: F übernimmt ihn (how chosen)', same(e6.head, f6.head) && same(f6.head, headE) && f6.ready[0].how === 'chosen' && f6.ready[0].received && e6.ready[0].how === 'chosen' && !e6.ready[0].received);
  t.check('der bisherige Stand von F bleibt als Kopie in seiner Bibliothek', libF.length === 2 && copy?.head.rev === headF.rev && /Kopie/.test(copy?.name), JSON.stringify(copy));
  t.check('die Wahlfläche verschwindet nach dem Abgleich', !(await F.page.$(choice)) && !(await E.page.$(choice)));
  metrics.choice = { hostRev: headE.rev, guestRev: headF.rev, copy: copy?.name };

  // Zweite Runde: beide wählen den Stand des Gasts, die Gastgeberin unterliegt
  const cp4 = world('w-1n-zweig2');
  await lab(E, (o) => window.lab.seed(o), { checkpoint: cp4, common: 2, fork: 2, actorId: 'a' });
  await lab(F, (o) => window.lab.seed(o), { checkpoint: cp4, common: 6, actorId: 'b' });
  await start(E, { role: 'host', worldId: cp4.worldId, info: infoE });
  await start(F, { role: 'guest' });                                                                                 // wie 1.0.1: ohne info
  await connect(E, F);
  await E.page.waitForSelector(choice, { timeout: 30000 });
  await F.page.waitForSelector(choice, { timeout: 30000 });
  await F.page.click(`${choice} button[data-act="pick-guest"]`);
  await until(E, () => window.lab.status().choice?.theirPick === 'guest');
  const e6b = await st(E);
  t.check('fehlt die Beschreibung, steht dort „Stand ohne nähere Angaben“', JSON.stringify(cardOf(e6b, 'guest').detail) === '["Stand ohne nähere Angaben"]' && cardOf(e6b, 'host').detail.length === 3, JSON.stringify(e6b.choice.cards.map((c) => c.detail)));
  t.check('die Gastgeberin liest, dass ihre Mitspielerin gewählt hat', /Mitspielerin hat gewählt/.test(e6b.choice.status), e6b.choice.status);
  await shot(E, '2-wahl-gastgeberin.png');
  await E.page.click(`${choice} button[data-act="pick-guest"]`);
  await readyOn(E); await readyOn(F);
  const e7 = await st(E);
  const libE = await lab(E, () => window.lab.list());
  t.check('Einigung auf den Gaststand: die Gastgeberin übernimmt ihn, bleibt Gastgeberin und behält ihren als Kopie', e7.ready[0].role === 'host' && e7.ready[0].received && e7.head.rev === 6 && libE.filter((w) => /Kopie/.test(w.name)).length === 1);

  // ---------- 5 · Herzschlag: die Gegenseite steht still ----------
  // Der Hauptfaden von B wird blockiert (wie ein angehaltener Tab): keine Zeitgeber, keine Nachrichten, keine Antworten. Die
  // Verbindung selbst bleibt bestehen. Page.setWebLifecycleState('frozen') hält im kopflosen Testbrowser die Zeitgeber nicht an.
  const stall = (p, ms) => p.page.evaluate((n) => { const end = Date.now() + n; while (Date.now() < end); return n; }, ms);
  await stall(B, 3000);                                                  // kurzer Aussetzer: niemand pausiert
  await sleep(2500);
  t.check('kurzer Aussetzer von B (3 s): keine Pause', !(await st(A)).pauses.length && !(await st(B)).pauses.length);
  const tFreeze = Date.now();
  const stalled = stall(B, 11000);                                       // langer Aussetzer: A erkennt die Stille
  await until(A, () => window.lab.status().pauses?.length > 0, null, 20000).catch(() => {});
  const a5 = await st(A);
  const silentMs = (a5.marks.silent || Date.now()) - tFreeze;
  await stalled;
  await sleep(2500);
  const b5 = await st(B);
  t.check('Herzschlag: A meldet closed mit silent nach rund 7 s Stille', a5.pauses[0]?.reason === 'closed' && a5.pauses[0]?.silent === true && silentMs >= 4500 && silentMs < 9500, `${silentMs} ms ab Beginn des Stillstands (die Frist zählt ab der letzten Nachricht von B)`);
  t.check('Herzschlag: der Peer selbst hatte den Verlust noch nicht bemerkt', a5.peer === 'open');
  t.check('eigener Aussetzer: B stand 11 s still und meldet danach keine Stille', !b5.pauses.length, JSON.stringify(b5.pauses));
  metrics.heartbeat = { silentDetectMs: silentMs, stallMs: 11000, heartbeat: 2000, silence: 7000 };
  t.note(`Herzschlag: Stille ${silentMs} ms nach Beginn des Stillstands erkannt (Frist 7000 ms ab der letzten Nachricht, Takt 2000 ms)`);
} catch (err) {
  t.check('Ablauf ohne Ausnahme', false, String(err?.stack || err).split('\n').slice(0, 4).join(' | '));
} finally {
  for (const p of opened) logs.push(...p.logs);
  for (const p of opened) await p.close();
  await closeAll(browser);
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} ${REAL ? 'GLIMMER_STORE=idb ' : ''}node plan/glimmertal/tests/browser/1n.mjs\nSpeicher: ${REAL ? 'Weltspeicher auf IndexedDB (save/world-store.js)' : 'Speicherersatz (fixtures/memory-store.mjs)'}\nNode ${process.version}\n\n${t.lines.join('\n')}\n\nMesswerte: ${JSON.stringify(metrics)}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
