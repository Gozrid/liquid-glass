// 1I · Prüftor „Systemsicherung“ — fableOS-Sicherung mit Glimmertal-Abschnitt über die echten Einstellungen:
//   GLIMMER_URL=http://127.0.0.1:8001 node plan/glimmertal/tests/browser/1i-sicherung.mjs
// Fünf dauerhafte Profile (A bis E) unter .lokal/profile/, Downloads unter .lokal/downloads/1i-sicherung/. Alles läuft über
// die Oberfläche einer Spielerin: Einstellungen → Allgemein → Sicherung „Exportieren“ (Download) und „Einspielen …“
// (Dateiauswahl, Dialog, Neustart), Glimmertal über Store, Startmenü, Lobby, Spielmenü und Baumeister.
// Schritte:
//   1 A und B spielen einen gemeinsamen Hof und sichern gemeinsam, A legt allein eine zweite Welt an und ändert im Baumeister
//   2 A exportiert · 3 frisches Profil C spielt die Sicherung vor dem ersten Spielstart ein
//   4 B eröffnet den gemeinsamen Hof, C tritt als die Figur von A bei, beide bauen, gemeinsam sichern
//   7 C spielt die Sicherung erneut ein, während Glimmertal mit offener Welt läuft
//   5 B spielt eine alte Sicherung ohne Glimmertal-Abschnitt ein · 6 beschädigte Abschnitte bei vorhandenem Hof (A)
//   8 D (nie Glimmertal geöffnet) exportiert, A spielt diese Sicherung ein · M D spielt die Mustersicherung mit Abschnitt ein
//   N frisches Profil E, in dem save/backup.js nicht geladen werden kann (wie offline vor dem ersten Laden): Export, Einspielen
// Prüfhaken wie in 0e.mjs: session, play.debug, editor.debug. „Bytegleich“ heißt: die Rohdaten aller Speicher der Datenbank
// fableos-glimmer (eigener Lesevorgang ohne save/*), der Dateibaum (vfs.dump) und die fableos.*-Schlüssel stimmen als Text überein.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, PLAN, WHERE, assertServer, openProfile, desktop, storeInstall, sysOpen, closeApp, inRegistry, runDir, tally, sleep } from '../lib.mjs';
import { FIXTURES } from '../fixtures/index.mjs';

await assertServer();
const run = runDir('1i-sicherung');
const t = tally();
const metrics = { base: BASE, when: new Date().toISOString() };
const DL = path.join(PLAN, '.lokal/downloads/1i-sicherung');
fs.rmSync(DL, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });
const FIX = {
  old: path.join(FIXTURES, 'backups/alt-ohne-abschnitt.json'),
  full: path.join(FIXTURES, 'backups/mit-abschnitt.json'),
  expect: JSON.parse(fs.readFileSync(path.join(FIXTURES, 'saves/backup-v1.expect.json'), 'utf8')),
};
const WIN = '.win[data-app="glimmer"]';
const SET = '.win[data-app="settings"]';
const J = JSON.stringify;
const P1 = [-2, 20, -4];
const P2 = [-1, 20, -4];
const P3 = [-3, 20, -4];

// ---------- Glimmertal bedienen (wie 0e.mjs) ----------
const stateIs = (p, want, timeout = 20000) => p.page.waitForFunction(([w, s]) => s.includes(document.querySelector(`${w} .glim`)?.dataset.state), [WIN, [].concat(want)], { timeout }).then(() => true, () => false);
const dbg = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const d = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.play?.debug;
  return d ? new Function('d', 'arg', `return (${src})(d, arg)`)(d, a) : null;
}, [fn.toString(), arg]);
const ses = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const s = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session;
  return s ? new Function('s', 'arg', `return (${src})(s, arg)`)(s, a) : null;
}, [fn.toString(), arg]);
const ed = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const d = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.editor?.debug;
  return d ? new Function('d', 'arg', `return (${src})(d, arg)`)(d, a) : null;
}, [fn.toString(), arg]);
async function until(p, fn, arg, timeout = 8000) {
  const end = Date.now() + timeout;
  for (;;) {
    const v = await dbg(p, fn, arg).catch(() => null);
    if (v || Date.now() > end) return v;
    await sleep(50);
  }
}
const frames = (p, n = 3) => p.page.evaluate((k) => new Promise((r) => { const step = () => (k-- > 0 ? requestAnimationFrame(step) : r()); step(); }), n);
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const btn = (a) => `${WIN} .glim-lobby button[data-act="${a}"]`;
const way = (w) => `${WIN} [data-way="${w}"]`;
const panelBtn = (a) => `${WIN} .glim-panel button[data-act="${a}"]`;
async function newWorld(p, name) {
  await p.page.click(way('open'));
  await p.page.fill(`${WIN} [data-field="world-name"]`, name);
  await p.page.click(`${WIN} [data-act="create"]`);
}
async function code(p, f) {
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area(f), { timeout: 20000 });
  return p.page.inputValue(area(f));
}
async function connect(host, guest) {
  const invite = await code(host, 'invite');
  const t0 = Date.now();
  await guest.page.fill(area('invite'), invite);
  await guest.page.click(btn('join'));
  const answer = await code(guest, 'answer');
  await host.page.fill(area('answer'), answer);
  await host.page.click(btn('connect'));
  const ok = (await Promise.all([stateIs(host, 'playing'), stateIs(guest, 'playing')])).every(Boolean);
  return { ok, ms: Date.now() - t0 };
}
const head = (p) => ses(p, (s) => s.net?.head || null);
const sameHead = (a, b) => !!a && !!b && a.worldId === b.worldId && a.rev === b.rev && a.hash === b.hash;
const loaded = (p) => until(p, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0 && s.chunks > 100 ? s : null; }, null, 20000);
const hudStatus = (p) => p.page.evaluate((w) => { const el = document.querySelector(`${w} .glim-hud-status.is-on`); return el ? el.textContent : ''; }, WIN);
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, name), type: 'jpeg', quality: 72 }).catch(() => {});
const shotEl = (p, sel, name) => p.page.locator(sel).first().screenshot({ path: path.join(run.dir, name), type: 'jpeg', quality: 80 }).catch(() => shot(p, name));
/** Ich, Figur, Aussehen, Inventar der laufenden Partie. */
const who = (p) => dbg(p, (d) => { const s = d.sim.readState(); return { role: d.role, me: d.actorId, other: d.otherId, look: s.records.look?.[d.actorId] ?? null, inv: s.records.inventory?.[d.actorId] ?? null }; });
/** Gastgeberin: Esc → „Gemeinsam sichern“ → Meldung „Auf beiden Geräten gesichert.“ abwarten. */
async function saveTogether(hostP) {
  await hostP.page.keyboard.press('Escape');
  await hostP.page.waitForSelector(panelBtn('save'), { timeout: 5000 });
  const t0 = Date.now();
  await hostP.page.click(panelBtn('save'));
  const ok = await hostP.page.waitForFunction((w) => /beiden Geräten gesichert/.test(document.querySelector(`${w} .glim-hud-status.is-on`)?.textContent || ''), WIN, { timeout: 20000 }).then(() => true, () => false);
  return { ok, ms: Date.now() - t0, text: await hudStatus(hostP) };
}
/** Esc → „Zum Startmenü“ (Gastgeberin) bzw. aus der Pause „Zum Startmenü“. */
async function toMenu(p) {
  if ((await stateIs(p, 'playing', 300))) {
    await p.page.keyboard.press('Escape');
    await p.page.waitForSelector(panelBtn('menu'), { timeout: 5000 });
  } else await stateIs(p, 'paused', 15000);
  await p.page.click(panelBtn('menu'));
  return stateIs(p, 'menu');
}
/** Zeilen der Weltliste im Startmenü. */
async function rows(p) {
  await p.page.waitForFunction((w) => document.querySelector(`${w} .glim-worlds`)?.dataset.count !== '', WIN, { timeout: 15000 }).catch(() => {});
  return p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-world[data-world]`)].map((el) => ({
    worldId: el.dataset.world, name: el.querySelector('b')?.textContent, where: el.querySelector('[data-where]')?.dataset.where,
  })).sort((a, b) => a.name.localeCompare(b.name)), WIN);
}
/** Je Welt des Profils: Listeneintrag und der geladene Stand (Fingerabdruck an rev, Figur, Aussehen, Inventar). */
const facts = (p) => ses(p, async (s) => {
  const { hashState } = await import(new URL('assets/js/os/store/apps/glimmer/state.js', document.baseURI).href);
  const lib = await s.library();
  const out = [];
  for (const w of await lib.list()) {
    const st = await lib.open(w.worldId);
    const cp = await st.exportState();
    const a = st.actorId();
    out.push({ worldId: w.worldId, name: w.name, head: w.head, rev: w.rev, confirmed: w.confirmed, actorId: w.actorId, hash: await hashState(cp), stateRev: cp.rev,
      look: cp.records.look?.[a] ?? null, inv: cp.records.inventory?.[a] ?? null, actors: Object.keys(cp.actors).sort() });
    await st.close?.();
  }
  return out.sort((x, y) => x.name.localeCompare(y.name));
});
const pick = (list, keys) => list.map((w) => Object.fromEntries(keys.map((k) => [k, w[k]])));

// ---------- Baumeister ----------
const ED = `${WIN} .glim-play[data-view="builder"]`;
const edReady = (p) => p.page.waitForSelector(`${ED}[data-state="ready"]`, { timeout: 20000 }).then(() => true, () => false);
const edState = (p) => p.page.evaluate((sel) => { const e = document.querySelector(`${sel} .glim-ed-state`); return e ? { state: e.dataset.state, text: e.textContent } : null; }, ED);
async function edAim(p, cell, off = [0.3, 4, 2.5]) {
  await ed(p, (d, [c, o]) => {
    const pose = d.pose();
    const eyeUp = pose.eye[1] - pose.pos[1];
    const eye = [c[0] + 0.5 + o[0], c[1] + 0.5 + o[1], c[2] + 0.5 + o[2]];
    const v = [c[0] + 0.5 - eye[0], c[1] + 0.5 - eye[1], c[2] + 0.5 - eye[2]];
    d.setPose({ pos: [eye[0], eye[1] - eyeUp, eye[2]], yaw: Math.atan2(-v[0], -v[2]), pitch: Math.asin(v[1] / Math.hypot(v[0], v[1], v[2])) });
  }, [cell, off]);
  await frames(p, 3);
  return ed(p, (d) => d.target());
}
const FROM = [14, 0, 12];                 // Wegstück des Hofwegs im Ort weidenhang (lokal)

// ---------- fableOS: Einstellungen, Speicher, Mitteilungen ----------
/** Rohdaten der Datenbank fableos-glimmer ohne save/*: null, wenn es sie nicht gibt (öffnet sie dann auch nicht). */
const rawDb = (p) => p.page.evaluate(async () => {
  const found = (await indexedDB.databases()).find((d) => d.name === 'fableos-glimmer');
  if (!found) return null;
  const db = await new Promise((res, rej) => { const r = indexedDB.open('fableos-glimmer'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const names = [...db.objectStoreNames].sort();
  const tx = db.transaction(names, 'readonly');
  const stores = {};
  for (const n of names) stores[n] = await new Promise((res, rej) => { const r = tx.objectStore(n).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  db.close();
  return JSON.stringify({ version: db.version, stores });
});
const dbNames = (p) => p.page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name).sort());
const fsDump = (p) => p.page.evaluate(async () => JSON.stringify((await import(new URL('assets/js/os/vfs.js', document.baseURI).href)).vfs.dump()));
/** fableos.*-Schlüssel ohne Mitteilungsverlauf, Fenstersitzung und Arbeitsflächen (die schreibt das System im Betrieb). */
const keys = (p) => p.page.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('fableos.') && !['fableos.notes', 'fableos.session', 'fableos.spaces'].includes(k)).sort().map((k) => [k, localStorage.getItem(k)]))));
const snapshot = async (p) => ({ db: await rawDb(p), fs: await fsDump(p), keys: await keys(p) });
const sameSnap = (a, b) => a.db === b.db && a.fs === b.fs && a.keys === b.keys;
const diffSnap = (a, b) => ['db', 'fs', 'keys'].filter((k) => a[k] !== b[k]).join(', ') || 'nichts';
const installed = (p) => inRegistry(p.page, (r) => r.isInstalled('glimmer'));
const openWins = (p) => p.page.evaluate(() => [...document.querySelectorAll('.win[data-app]')].map((w) => w.dataset.app).sort());

async function openSettings(p) {
  await sysOpen(p.page, 'settings');
  await p.page.waitForSelector(`${SET} .set-panel`, { timeout: 10000 });
  await p.page.click(`${SET} .set-side button:has(span:text-is("Allgemein"))`);
  await p.page.waitForSelector(`${SET} button:text-is("Exportieren")`, { timeout: 5000 });
}
const clearNotes = (p) => p.page.evaluate(() => { for (const n of document.querySelectorAll('#notes .note')) n.remove(); });
const notes = (p) => p.page.evaluate(() => [...document.querySelectorAll('#notes .note:not(.out)')].map((n) => ({ title: n.querySelector('.note-txt b')?.textContent || '', body: n.querySelector('.note-txt span')?.textContent || '' })));
/** „Exportieren“ → Download in DL/<file>. → { ms, bytes, name, data, toast, notes } */
async function exportVia(p, file) {
  await openSettings(p);
  await clearNotes(p);
  const t0 = Date.now();
  const [dl] = await Promise.all([p.page.waitForEvent('download', { timeout: 30000 }), p.page.click(`${SET} button:text-is("Exportieren")`)]);
  const target = path.join(DL, file);
  await dl.saveAs(target);
  const ms = Date.now() - t0;
  const toast = await p.page.waitForSelector(`${SET} .kit-toast`, { timeout: 3000 }).then((e) => e.textContent(), () => '');
  await sleep(300);
  const text = fs.readFileSync(target, 'utf8');
  return { ms, bytes: Buffer.byteLength(text), name: dl.suggestedFilename(), data: JSON.parse(text), toast, notes: await notes(p), file: target };
}
/** „Einspielen …“ → Datei wählen. → { kind: 'sheet' | 'note' | 'nichts', ms, title, text, notes } – der Dialog bleibt offen. */
async function chooseBackup(p, file) {
  await openSettings(p);
  await clearNotes(p);
  const t0 = Date.now();
  const [chooser] = await Promise.all([p.page.waitForEvent('filechooser', { timeout: 10000 }), p.page.click(`${SET} button:text-is("Einspielen …")`)]);
  await chooser.setFiles(file);
  const kind = await Promise.race([
    p.page.waitForSelector(`${SET} .kit-sheet`, { timeout: 20000 }).then(() => 'sheet'),
    p.page.waitForSelector('#notes .note:not(.out)', { timeout: 20000 }).then(() => 'note'),
  ]).catch(() => 'nichts');
  const ms = Date.now() - t0;
  await sleep(250);                                     // eine Mitteilung käme nicht mehr hinterher
  const sheet = await p.page.evaluate((s) => {
    const el = document.querySelector(`${s} .kit-sheet`);
    return el ? { title: el.querySelector('.kit-sheet-title')?.textContent || '', text: el.querySelector('.kit-sheet-text')?.textContent || '', buttons: [...el.querySelectorAll('.kit-sheet-btns button')].map((b) => b.textContent) } : null;
  }, SET);
  return { kind: sheet ? 'sheet' : kind, ms, ...(sheet || { title: '', text: '', buttons: [] }), notes: await notes(p) };
}
/** Im offenen Dialog „Einspielen“ drücken und den Neustart abwarten. → Dauer in ms bis zum Dock */
async function confirmRestore(p) {
  const t0 = Date.now();
  await Promise.all([p.page.waitForEvent('load', { timeout: 30000 }), p.page.click(`${SET} .kit-sheet-btns button:text-is("Einspielen")`)]);
  await p.page.waitForSelector('#dock .dock-item', { timeout: 20000 });
  const ms = Date.now() - t0;
  // Entsperren, danach (420 ms später) stellt startSession die Fenster der Sitzung wieder her
  await p.page.waitForFunction(() => document.body.classList.contains('is-on'), null, { timeout: 15000 });
  await sleep(1200);
  return ms;
}
const cancelRestore = (p) => p.page.click(`${SET} .kit-sheet-btns button:text-is("Abbrechen")`);

// ---------- Profile ----------
let A = await openProfile('1i-sicherung-a', { fresh: true, tag: 'A: ' });
let B = await openProfile('1i-sicherung-b', { fresh: true, tag: 'B: ' });
let C = null;
let D = null;
let E = null;
const logs = [];
const expected = [];                    // Konsolenmeldungen, die ein Schritt ausdrücklich erwartet (mit Grund)
const keep = (p) => { if (p) { logs.push(...p.logs); p.logs.length = 0; } };
/** Holt die erwarteten Meldungen eines Schritts aus dem Protokoll eines Profils. → die Meldungen */
function takeExpected(p, re, step) {
  const hit = p.logs.filter((l) => re.test(l));
  p.logs.splice(0, p.logs.length, ...p.logs.filter((l) => !re.test(l)));
  for (const l of hit) expected.push(`${step} ${l.split('\n')[0]}`);
  return hit;
}

const want = {};                        // Stand von A zum Zeitpunkt der Sicherung
try {
  // ====================================================================
  // 1 · Vorbereiten: gemeinsamer Hof (A eröffnet, B tritt bei), zweite Welt von A, Entwurf im Baumeister
  // ====================================================================
  console.log('\n== 1 Vorbereiten');
  await Promise.all([desktop(A.page), desktop(B.page)]);
  await storeInstall(A.page);
  await storeInstall(B.page);
  await newWorld(A, 'Gemeinsamer Hof');
  await B.page.click(way('join'));
  const c1 = await connect(A, B);
  t.check('1 A eröffnet „Gemeinsamer Hof“, B tritt über die Lobby bei', c1.ok, `${c1.ms} ms`);
  await Promise.all([loaded(A), loaded(B)]);
  await dbg(A, (d, pos) => d.request('block.set', { pos, blockId: 'block.plank' }), P1);
  await dbg(B, (d, pos) => d.request('block.set', { pos, blockId: 'block.stone' }), P2);
  const built1 = await until(A, (d, [a, b]) => d.block(...a) === 'block.plank' && d.block(...b) === 'block.stone', [P1, P2]) && await until(B, (d, [a, b]) => d.block(...a) === 'block.plank' && d.block(...b) === 'block.stone', [P1, P2]);
  t.check('1 beide bauen: A setzt eine Planke, B einen Stein, beide sehen beides', !!built1);
  const s1 = await saveTogether(A);
  await sleep(400);
  const conf1 = { a: await ses(A, (s) => s.net.store.confirmed()), b: await ses(B, (s) => s.net.store.confirmed()) };
  t.check('1 „Gemeinsam sichern“ im Spielmenü gelingt, beide haben denselben bestätigten Kopf', s1.ok && sameHead(conf1.a, conf1.b), `${s1.ms} ms · „${s1.text}“ · rev ${conf1.a?.rev}`);
  metrics.saveTogether1Ms = s1.ms;
  want.whoA = await who(A);
  want.whoB = await who(B);
  await shot(A, '1-gemeinsam-gesichert-A.jpg');
  t.check('1 A und B spielen verschiedene Figuren', want.whoA.me === want.whoB.other && want.whoA.other === want.whoB.me && want.whoA.me !== want.whoB.me, `${want.whoA.me} / ${want.whoB.me}`);
  const menuA = await toMenu(A);
  const menuB = await toMenu(B);
  t.check('1 beide verlassen die Welt über „Zum Startmenü“', menuA && menuB);

  await newWorld(A, 'Eigene Wiese');
  const lobbyA = await stateIs(A, 'lobby');
  await A.page.click(btn('back'));
  t.check('1 A legt allein „Eigene Wiese“ an (Lobby) und kehrt ins Startmenü zurück', lobbyA && await stateIs(A, 'menu'));

  await A.page.click(way('build'));

  await A.page.click('.glim-panel [data-act="weidenhang"]');
  const edOk = await stateIs(A, 'builder') && await edReady(A);
  const origin = await ed(A, (d) => d.origin);
  const W = (l) => [origin[0] + l[0], origin[1] + l[1], origin[2] + l[2]];
  const tg = await edAim(A, W(FROM));
  const broke = tg?.hit?.join() === W(FROM).join() && await ed(A, (d) => d.act('break'));
  await A.page.click(`${ED} [data-act="save"]`);
  const savedPill = await A.page.waitForSelector(`${ED} .glim-ed-state[data-state="saved"]`, { timeout: 10000 }).then(() => true, () => false);
  want.draft = await ed(A, (d) => JSON.stringify(d.draft.toPlace()));
  want.draftCell = await ed(A, (d, c) => d.cell(...c), FROM);
  t.check('1 A ändert im Baumeister den Hofweg (Wegstück abgebaut) und sichert den Entwurf', edOk && !!broke && savedPill && want.draftCell === null, `Zelle ${J(FROM)}: ${want.draftCell}`);
  await A.page.click(`${ED} [data-act="back"]`);
  await stateIs(A, 'menu');

  want.facts = await facts(A);
  want.rows = await rows(A);
  const factsB1 = await facts(B);
  const hof = want.facts.find((w) => w.name === 'Gemeinsamer Hof');
  const wiese = want.facts.find((w) => w.name === 'Eigene Wiese');
  want.hof = hof;
  t.check('1 A hat zwei Welten, der Hof gehört der Figur von A, die Wiese der ersten Figur', want.facts.length === 2 && hof?.actorId === want.whoA.me && !!wiese?.actorId,
    want.facts.map((w) => `${w.name}: rev ${w.rev}, Kopf ${w.head.rev}, bestätigt ${w.confirmed?.rev ?? '–'}, ${w.hash.slice(0, 10)}`).join(' · '));
  const hofB = factsB1.find((w) => w.worldId === hof?.worldId);
  t.check('1 B hat den Hof mit der eigenen Figur und demselben bestätigten Kopf', hofB?.actorId === want.whoB.me && sameHead(hofB?.confirmed, hof?.confirmed), `B: rev ${hofB?.rev} ${hofB?.hash.slice(0, 10)} · A: rev ${hof?.rev} ${hof?.hash.slice(0, 10)}`);
  t.note(`Weltliste A: ${want.rows.map((r) => `${r.name} (${r.where})`).join(', ')}`);
  // Nach „Gemeinsam sichern“ überführt schon das Verlassen Uhr und Figuren in eine Revision: dann „gemeinsam gesichert, danach hier weitergespielt“ (data-where="later").
  const hofRow = want.rows.find((r) => r.name === 'Gemeinsamer Hof');
  t.check('1 Weltliste von A: der gemeinsame Hof gilt als gemeinsam gesichert, die Wiese als „nur auf diesem Gerät“', ['both', 'later'].includes(hofRow?.where)
    && (hofRow.where === 'both') === sameHead(hof?.confirmed, hof?.head) && want.rows.find((r) => r.name === 'Eigene Wiese')?.where === 'local', J(want.rows));
  await shot(A, '1-weltliste-A.jpg');
  await closeApp(A.page);
  await closeApp(B.page);
  keep(A); keep(B);

  // ====================================================================
  // 2 · Exportieren über die Einstellungen von A
  // ====================================================================
  console.log('\n== 2 Exportieren');
  const exA = await exportVia(A, 'A-sicherung.json');
  metrics.exportA = { ms: exA.ms, bytes: exA.bytes, glimmerBytes: Buffer.byteLength(JSON.stringify(exA.data.appData?.glimmer ?? null)), fsBytes: Buffer.byteLength(JSON.stringify(exA.data.fs)), file: exA.name };
  const g = exA.data.appData?.glimmer;
  t.check('2 „Exportieren“ lädt eine Datei, Meldung „Sicherung wurde geladen“, keine Warnung', /^fableOS-Sicherung-\d{4}-\d\d-\d\d\.json$/.test(exA.name) && exA.toast === 'Sicherung wurde geladen' && !exA.notes.length, `${exA.name} · ${exA.bytes} Bytes · ${exA.ms} ms · ${J(exA.notes)}`);
  t.check('2 Datei enthält wie bisher Dateibaum und Einstellungen (fableos.settings, fableos.apps mit Glimmertal)', exA.data.app === 'fableOS' && exA.data.fs?.t === 'd' && !!exA.data.local?.['fableos.settings'] && !!JSON.parse(exA.data.local['fableos.apps'] || '{}').installed?.glimmer);
  const secWorlds = (g?.worlds || []).map((w) => ({ worldId: w.worldId, name: w.name, head: w.head, rev: w.rev, confirmed: w.confirmed, actorId: w.actorId })).sort((a, b) => a.name.localeCompare(b.name));
  t.check('2 appData.glimmer: Fassung 1, beide Welten mit Kopf, rev, bestätigtem Kopf und Figur wie bei A', g?.app === 'glimmer' && g.version === 1 && J(secWorlds) === J(pick(want.facts, ['worldId', 'name', 'head', 'rev', 'confirmed', 'actorId'])),
    `${g?.worlds.length} Welten, ${g?.snapshots.length} Stände, ${g?.events.length} Journaleinträge, ${g?.drafts.length} Entwürfe`);
  t.check('2 appData.glimmer: der Entwurf weidenhang wie im Baumeister gesichert', g?.drafts.length === 1 && g.drafts[0].placeId === 'weidenhang' && J(g.drafts[0].place) === want.draft);
  want.backupLocal = exA.data.local;

  // ====================================================================
  // 3 · Frisches Profil C: vor dem ersten Spielstart einspielen
  // ====================================================================
  console.log('\n== 3 Frisches Profil C');
  C = await openProfile('1i-sicherung-c', { fresh: true, tag: 'C: ' });
  await desktop(C.page);
  const before3 = { installed: await installed(C), dbs: await dbNames(C) };
  t.check('3 C hat Glimmertal nie geöffnet: nicht installiert, keine Datenbank fableos-glimmer', !before3.installed && !before3.dbs.includes('fableos-glimmer'), J(before3));
  await sysOpen(C.page, 'notes');                          // Fenster der jetzigen Sitzung, das die Sicherung nicht kennt
  await C.page.waitForSelector('.win[data-app="notes"]', { timeout: 10000 });
  const pick3 = await chooseBackup(C, exA.file);
  metrics.checkC = { ms: pick3.ms };
  t.check('3 „Einspielen …“ → Dialog „Sicherung einspielen?“ mit „Einspielen“ und „Abbrechen“', pick3.kind === 'sheet' && pick3.title === 'Sicherung einspielen?' && J(pick3.buttons) === J(['Abbrechen', 'Einspielen']), `${pick3.ms} ms bis zum Dialog`);
  t.note(`Dialog: „${pick3.text}“`);
  t.check('3 der Dialog nennt beide Welten und den Entwurf, auf C wird nichts ersetzt', /Aus der Sicherung kommen 2 Welten/.test(pick3.text) && pick3.text.includes('Gemeinsamer Hof') && pick3.text.includes('Eigene Wiese') && /1 Baumeister-Entwurf/.test(pick3.text) && !/ersetzen auf diesem Gerät/.test(pick3.text));
  await shotEl(C, `${SET} .kit-sheet`, '3-dialog-einspielen.jpg');
  await shot(C, '3-dialog-einspielen-ganz.jpg');
  const ms3 = await confirmRestore(C);
  metrics.restoreC = { ms: ms3 };
  const after3 = { installed: await installed(C), wins: await openWins(C), keys: await keys(C), fs: await fsDump(C) };
  const wantKeys = JSON.stringify(Object.fromEntries(Object.entries(want.backupLocal).filter(([k]) => !['fableos.notes', 'fableos.session', 'fableos.spaces'].includes(k)).sort(([a], [b]) => (a < b ? -1 : 1))));
  t.check('3 nach dem Neustart: Einstellungen und Apps wie in der Sicherung, Glimmertal ist installiert', after3.installed && after3.keys === wantKeys, `${ms3} ms vom Bestätigen bis zum Dock`);
  t.check('3 Dateibaum wie in der Sicherung', after3.fs === JSON.stringify(exA.data.fs));
  const sessionApps = JSON.parse(want.backupLocal['fableos.session'] || '[]').map((s) => s.app).sort();
  t.check('3 es öffnen sich die Fenster aus der Sicherung, nicht die der verworfenen Sitzung (Notizen)', !after3.wins.includes('notes') && J(after3.wins) === J(sessionApps), `offen: ${J(after3.wins)}, Sicherung: ${J(sessionApps)}`);
  const fresh3 = await storeInstall(C.page);
  t.check('3 Glimmertal öffnet ohne erneutes Laden im Store (Installation reist mit)', fresh3 === false);
  const rowsC = await rows(C);
  t.check('3 Weltliste von C: beide Welten, gleiche Kennzeichnung „gemeinsam gesichert“ wie bei A', J(rowsC) === J(want.rows), rowsC.map((r) => `${r.name} (${r.where})`).join(', '));
  await shot(C, '3-weltliste-C.jpg');
  const factsC = await facts(C);
  const keysF = ['worldId', 'name', 'head', 'rev', 'confirmed', 'actorId', 'hash', 'look', 'inv'];
  t.check('3 gleiche Fingerabdrücke, Revisionen, bestätigte Köpfe, Figurenzuordnung, Aussehen und Inventar wie bei A', J(pick(factsC, keysF)) === J(pick(want.facts, keysF)),
    factsC.map((w) => `${w.name} rev ${w.rev} ${w.hash.slice(0, 10)}`).join(' · '));
  await C.page.click(way('build'));
  await C.page.click('.glim-panel [data-act="weidenhang"]');
  const ed3 = await stateIs(C, 'builder') && await edReady(C);
  const draftC = await ed(C, (d) => JSON.stringify(d.draft.toPlace()));
  const cellC = await ed(C, (d, c) => d.cell(...c), FROM);
  const pillC = await edState(C);
  t.check('3 der Baumeister öffnet den Entwurf mit der Änderung (Wegstück fehlt, „Gesichert“)', ed3 && draftC === want.draft && cellC === null && pillC?.state === 'saved', J(pillC));
  await frames(C, 3);
  await shot(C, '3-baumeister-C.jpg');
  await C.page.click(`${ED} [data-act="back"]`);
  await stateIs(C, 'menu');
  keep(C);

  // ====================================================================
  // 4 · Als dieselbe Figur weiterspielen, Rollen vertauscht: B eröffnet, C tritt bei
  // ====================================================================
  console.log('\n== 4 Rollen vertauscht');
  await storeInstall(B.page);
  await B.page.click(`${WIN} .glim-world[data-world="${hof.worldId}"] [data-act="open-world"]`);
  await C.page.click(way('join'));
  const c4 = await connect(B, C);
  t.check('4 B eröffnet den gemeinsamen Hof, C tritt bei', c4.ok, `${c4.ms} ms`);
  const how = { b: await ses(B, (s) => s.net.sync?.status.how), c: await ses(C, (s) => s.net.sync?.status.how) };
  const h4 = { b: await head(B), c: await head(C) };
  t.check('4 Abgleich: gleicher Kopf oder nur Fehlendes übertragen (how same oder delta, kein full)', ['same', 'delta'].includes(how.b) && how.b === how.c && sameHead(h4.b, h4.c), `how ${how.b}/${how.c} · rev ${h4.b?.rev}`);
  metrics.syncHow = how;
  await Promise.all([loaded(B), loaded(C)]);
  const whoC = await who(C);
  const whoB4 = await who(B);
  t.check('4 Rollen vertauscht: B ist Gastgeberin mit der eigenen Figur, C Gast', whoB4.role === 'host' && whoB4.me === want.whoB.me && whoC.role === 'guest', `${whoB4.role}/${whoC.role}`);
  t.check('4 C spielt die Figur von A: gleiche actorId, gleiches Aussehen, gleiches Inventar', whoC.me === want.whoA.me && J(whoC.look) === J(hof.look) && J(whoC.inv) === J(hof.inv),
    `${whoC.me} · ${J(whoC.inv?.items)}`);
  const sawOld = await dbg(C, (d, [a, b]) => [d.block(...a), d.block(...b)], [P1, P2]);
  t.check('4 C sieht Planke und Stein aus Schritt 1', sawOld.join() === 'block.plank,block.stone', sawOld.join());
  await dbg(C, (d, pos) => d.request('block.set', { pos, blockId: 'block.plank' }), P3);
  await dbg(B, (d, pos) => d.request('block.remove', { pos }), P2);
  const built4 = await until(B, (d, [a, b]) => d.block(...a) === 'block.plank' && d.block(...b) === 'block.air', [P3, P2]) && await until(C, (d, [a, b]) => d.block(...a) === 'block.plank' && d.block(...b) === 'block.air', [P3, P2]);
  t.check('4 beide bauen weiter: C setzt eine Planke, B baut den Stein ab, beide sehen es', !!built4);
  const s4 = await saveTogether(B);
  await sleep(400);
  const f4 = { b: await head(B), c: await head(C), cb: await ses(B, (s) => s.net.store.confirmed()), cc: await ses(C, (s) => s.net.store.confirmed()) };
  t.check('4 B sichert gemeinsam: gelingt, Köpfe und bestätigte Köpfe gleich', s4.ok && sameHead(f4.b, f4.c) && sameHead(f4.cb, f4.cc) && sameHead(f4.cb, f4.b), `${s4.ms} ms · rev ${f4.b?.rev} ${f4.b?.hash.slice(0, 10)}`);
  metrics.saveTogether4Ms = s4.ms;
  await frames(C, 4);
  await shot(C, '4-weiterspielen-C.jpg');
  keep(B); keep(C);

  // ====================================================================
  // 7 · Offenes Spielfenster: C spielt die Sicherung von A erneut ein, während der Hof läuft
  // ====================================================================
  console.log('\n== 7 Offenes Spielfenster');
  const live7 = await head(C);
  await dbg(B, (d, pos) => d.request('block.set', { pos, blockId: 'block.stone' }), P1.map((v, i) => (i === 1 ? v + 1 : v)));
  await until(C, (d, pos) => d.block(...pos) === 'block.stone', P1.map((v, i) => (i === 1 ? v + 1 : v)));
  const live7b = await dbg(C, (d) => d.rev());
  const pick7 = await chooseBackup(C, exA.file);
  t.check('7 mit laufendem Spiel: Dialog nennt, was aus der Sicherung kommt und was es auf C ersetzt', pick7.kind === 'sheet' && /Aus der Sicherung kommen 2 Welten/.test(pick7.text) && /Sie ersetzen auf diesem Gerät: 2 Welten/.test(pick7.text));
  t.note(`Dialog bei offenem Spiel: „${pick7.text}“`);
  await shotEl(C, `${SET} .kit-sheet`, '7-dialog-bei-offenem-spiel.jpg');
  // Das alte Spielfenster versucht zu schreiben, sobald das Einspielen festgeschrieben ist und bevor die Seite neu lädt
  // (300 ms). Der Testtreiber hält die Seite sichtbar, das Schreiben beim Verbergen läuft hier also nicht von selbst.
  // Ergebnis in sessionStorage, das den Neustart übersteht.
  await C.page.evaluate((id) => {
    const s = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session;
    const store = s.net.store;
    const out = { pendingBefore: store.status().pending };
    const rec = () => sessionStorage.setItem('glim-1i-7', JSON.stringify(out));
    rec();
    (async () => {
      const db = await new Promise((res, rej) => { const r = indexedDB.open('fableos-glimmer'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const stampOf = () => new Promise((res) => { const r = db.transaction('worlds').objectStore('worlds').get(id); r.onsuccess = () => res(r.result?.stamp ?? null); r.onerror = () => res(null); });
      const s0 = await stampOf();
      for (let i = 0; i < 2000; i++) {
        const st = await stampOf();
        if (st !== s0) {
          out.stamps = [s0, st];
          out.pendingAtRestore = store.status().pending;
          try { await store.flush(); out.flush = 'ok'; } catch (e) { out.flush = e?.code || String(e?.message || e); }
          try { await store.put(s.play.snapshot({ broadcast: false })); out.put = 'ok'; } catch (e) { out.put = e?.code || String(e?.message || e); }
          rec();
          db.close();
          return;
        }
        await new Promise((r) => setTimeout(r, 10));
      }
    })();
  }, hof.worldId);
  const ms7 = await confirmRestore(C);
  metrics.restoreWithOpenGameMs = ms7;
  const late7 = await C.page.evaluate(() => JSON.parse(sessionStorage.getItem('glim-1i-7') || 'null'));
  t.check('7 das alte Fenster schreibt nach dem Einspielen noch: flush und put → conflict', late7?.flush === 'conflict' && late7?.put === 'conflict' && late7.stamps?.[1] > late7.stamps?.[0], J(late7));
  const wins7 = await openWins(C);
  t.check('7 der Neustart schließt das Spiel (Fenster wie in der Sicherung)', !wins7.includes('glimmer'), J(wins7));
  await storeInstall(C.page);
  const facts7 = await facts(C);
  t.check('7 danach gilt der eingespielte Stand: Fingerabdrücke und Revisionen wie bei A, nicht der laufende Stand', J(pick(facts7, keysF)) === J(pick(want.facts, keysF)),
    `Spiel lief auf rev ${live7b} (${live7?.hash.slice(0, 10)} …), jetzt ${facts7.find((w) => w.name === 'Gemeinsamer Hof')?.rev}`);
  const c7 = takeExpected(C, /\[glimmer\]/, '7');
  t.note(`Meldungen des alten Fensters beim Neustart: ${c7.length ? c7.map((l) => l.split('\n')[0].slice(0, 140)).join(' | ') : 'keine'}`);
  const paused7 = await stateIs(B, 'paused', 15000);
  t.check('7 B bemerkt den Abbruch und hält an', paused7);
  keep(B); keep(C);

  // ====================================================================
  // 5 · Alte Sicherung ohne Abschnitt in ein Profil mit Hof (B)
  // ====================================================================
  console.log('\n== 5 Alte Sicherung ohne Abschnitt');
  await toMenu(B);
  await closeApp(B.page);
  await sleep(500);
  const before5 = await snapshot(B);
  const pick5 = await chooseBackup(B, FIX.old);
  t.note(`Dialog: „${pick5.text}“`);
  t.check('5 Dialog weist darauf hin: keine Glimmertal-Daten, der Hof bleibt, Glimmertal danach aus dem Store laden', pick5.kind === 'sheet' && /keine Glimmertal-Daten/.test(pick5.text) && /bleibt erhalten: 1 Welt \(Gemeinsamer Hof\)/.test(pick5.text) && /App Store/.test(pick5.text) && !/0 Baumeister/.test(pick5.text));
  await shotEl(B, `${SET} .kit-sheet`, '5-dialog-ohne-abschnitt.jpg');
  const ms5 = await confirmRestore(B);
  const after5 = await snapshot(B);
  const old = JSON.parse(fs.readFileSync(FIX.old, 'utf8'));
  const set5 = JSON.parse(after5.keys)['fableos.settings'];
  t.check('5 Systemdaten ersetzt: Dateibaum und Einstellungen aus der alten Sicherung', after5.fs.includes('Aus-alter-Sicherung.txt') && JSON.parse(set5 || '{}').user === 'Alte Sicherung' && after5.fs !== before5.fs, `${ms5} ms`);
  t.check('5 Glimmertal-Bestand bytegleich (Rohdaten der Datenbank)', !!before5.db && after5.db === before5.db, `${before5.db?.length} Zeichen`);
  const inst5 = await installed(B);
  t.note(`Glimmertal nach dem Einspielen installiert: ${inst5} (die alte Sicherung stammt von vor Glimmertal)`);
  const re5 = await storeInstall(B.page);
  const facts5 = await facts(B);
  t.check('5 nach erneutem Laden im Store: der Hof ist da, Stand wie vor dem Einspielen', facts5.some((w) => w.worldId === hof.worldId) && re5 === !inst5, facts5.map((w) => `${w.name} rev ${w.rev}`).join(', '));
  await shot(B, '5-nach-alter-sicherung-B.jpg');
  await closeApp(B.page);
  keep(B);

  // ====================================================================
  // 6 · Beschädigter Abschnitt bei vorhandenem Hof (A)
  // ====================================================================
  console.log('\n== 6 Beschädigte Abschnitte');
  const base = JSON.parse(fs.readFileSync(FIX.full, 'utf8'));
  const damage = {
    'falscher Fingerabdruck': { f: (d) => { d.appData.glimmer.snapshots.find((x) => x.worldId === 'w-musterwiese0b' && x.rev === 10).state.clock.tick += 1; }, title: /Sicherung nicht eingespielt/, body: /^Die Glimmertal-Daten darin sind beschädigt\. Es wurde nichts geändert\. .*Fingerabdruck/ },
    'fehlender Stand am Kopf': { f: (d) => { d.appData.glimmer.snapshots.find((x) => x.worldId === 'w-musterwiese0b' && x.rev === 10).state = null; }, title: /Sicherung nicht eingespielt/, body: /^Die Glimmertal-Daten darin sind beschädigt\. Es wurde nichts geändert\. .*fehlt/ },
    'kein Glimmertal-Abschnitt (app)': { f: (d) => { d.appData.glimmer.app = 'notizen'; }, title: /Sicherung nicht eingespielt/, body: /^Die Glimmertal-Daten darin sind beschädigt\. Es wurde nichts geändert\. .*gehört nicht zu Glimmertal/ },
    'Abschnitt ist null': { f: (d) => { d.appData.glimmer = null; }, title: /Sicherung nicht eingespielt/, body: /^Die Glimmertal-Daten darin sind beschädigt\. Es wurde nichts geändert\. .*fehlt oder ist kein Objekt/ },
    'neuere Fassung (version 2)': { f: (d) => { d.appData.glimmer.version = 2; }, title: /Sicherung nicht eingespielt/, body: /^Es wurde nichts geändert\. Die Sicherung stammt von einer neueren Glimmertal-Fassung.*aktualisieren/ },
    'neuere Speicherfassung (db 3)': { f: (d) => { d.appData.glimmer.db = 3; }, title: /Sicherung nicht eingespielt/, body: /^Es wurde nichts geändert\. .*Speicherfassung 3/ },
    'unbekannte Figur': { f: (d) => { d.appData.glimmer.worlds[0].actorId = 'p-fremdefigur01'; }, title: /Sicherung nicht eingespielt/, body: /^Die Glimmertal-Daten darin sind beschädigt\. Es wurde nichts geändert\. .*Figur/ },
    'ungültiger Entwurf': { f: (d) => { d.appData.glimmer.drafts[0].place.palette[0] = 'block.stone'; }, title: /Sicherung nicht eingespielt/, body: /^Die Glimmertal-Daten darin sind beschädigt\. Es wurde nichts geändert\. .*Entwurf/ },
    'keine fableOS-Sicherung': { f: (d) => { d.app = 'notizen'; }, title: /Keine fableOS-Sicherung/, body: /lässt sich nicht einspielen\. Es wurde nichts geändert/ },
    'kein JSON': { text: '{ das ist keine Sicherung', title: /Keine fableOS-Sicherung/, body: /lässt sich nicht einspielen\. Es wurde nichts geändert/ },
  };
  await desktop(A.page);
  const before6 = await snapshot(A);
  t.check('6 Ausgangslage A: Hof, Wiese und Entwurf vorhanden', !!before6.db && before6.db.includes('Gemeinsamer Hof') && before6.db.includes('weidenhang'));
  let n6 = 0;
  for (const [kind, c] of Object.entries(damage)) {
    const file = path.join(DL, `beschaedigt-${++n6}.json`);
    if (c.text) fs.writeFileSync(file, c.text);
    else { const d = structuredClone(base); c.f(d); fs.writeFileSync(file, JSON.stringify(d)); }
    const r = await chooseBackup(A, file);
    const note = r.notes[0] || { title: '', body: '' };
    const same = sameSnap(await snapshot(A), before6);
    t.check(`6 ${kind}: kein Dialog, Meldung „${note.title}“, nichts geändert`, r.kind === 'note' && !r.buttons.length && c.title.test(note.title) && c.body.test(note.body) && same, `„${note.body}“${same ? '' : ` · geändert: ${diffSnap(await snapshot(A), before6)}`}`);
    if (kind === 'falscher Fingerabdruck') await shotEl(A, '#notes .note:not(.out)', '6-meldung-beschaedigt.jpg');
    if (kind === 'neuere Fassung (version 2)') await shotEl(A, '#notes .note:not(.out)', '6-meldung-neuer.jpg');
    if (kind === 'keine fableOS-Sicherung') await shotEl(A, '#notes .note:not(.out)', '6-meldung-keine-sicherung.jpg');
  }
  const ctl = await chooseBackup(A, FIX.full);
  t.note(`Dialog der unbeschädigten Mustersicherung: „${ctl.text}“`);
  t.check('6 Gegenprobe: die unbeschädigte Mustersicherung öffnet den Dialog mit Musterhof und Musterwiese', ctl.kind === 'sheet' && ctl.text.includes('Musterhof') && ctl.text.includes('Musterwiese'));
  await cancelRestore(A);
  await sleep(400);
  t.check('6 „Abbrechen“ im Dialog ändert nichts', sameSnap(await snapshot(A), before6), diffSnap(await snapshot(A), before6));
  const trace6 = takeExpected(A, /\[Sicherung\] glimmer:/, '6');
  t.check('6 je abgelehntem Abschnitt eine Zeile mit Code, Feld und Grund in der Konsole', trace6.length === 8, trace6.slice(0, 2).join(' | '));
  keep(A);

  // ====================================================================
  // 8 · Export ohne Glimmertal-Daten (D) und dieses Einspielen in ein Profil mit Hof (A)
  // ====================================================================
  console.log('\n== 8 Export ohne Glimmertal-Daten');
  D = await openProfile('1i-sicherung-d', { fresh: true, tag: 'D: ' });
  await desktop(D.page);
  const dbs8 = await dbNames(D);
  const exD = await exportVia(D, 'D-sicherung.json');
  const dbs8b = await dbNames(D);
  metrics.exportD = { ms: exD.ms, bytes: exD.bytes };
  const gD = exD.data.appData?.glimmer;
  t.check('8 D (nie Glimmertal geöffnet): Sicherung entsteht ohne Warnung', exD.toast === 'Sicherung wurde geladen' && !exD.notes.length && exD.data.fs?.t === 'd', `${exD.bytes} Bytes · ${exD.ms} ms`);
  t.check('8 Abschnitt glimmer ist leer (keine Welten, Stände, Einträge, Entwürfe)', gD?.app === 'glimmer' && ['worlds', 'snapshots', 'events', 'drafts'].every((k) => Array.isArray(gD[k]) && !gD[k].length), J({ ...gD, date: '…' }));
  t.check('8 keine leere Datenbank angelegt', !dbs8.includes('fableos-glimmer') && !dbs8b.includes('fableos-glimmer'), J(dbs8b));
  const own8 = await chooseBackup(D, exD.file);
  t.note(`Dialog in D (ohne Glimmertal): „${own8.text}“`);
  t.check('8 D spielt die eigene Sicherung ein: der Dialog erwähnt Glimmertal nicht', own8.kind === 'sheet' && !/Glimmertal/.test(own8.text));
  await cancelRestore(D);
  t.check('8 auch das Prüfen beim Einspielen legt keine Datenbank an', !(await dbNames(D)).includes('fableos-glimmer'));
  const pick8 = await chooseBackup(A, exD.file);
  t.note(`Dialog: „${pick8.text}“`);
  t.check('8 A: Dialog kündigt an, dass die Welten und der Entwurf dieses Geräts gelöscht werden', pick8.kind === 'sheet' && /gelöscht: 2 Welten \(.*\) und 1 Baumeister-Entwurf/.test(pick8.text));
  await shotEl(A, `${SET} .kit-sheet`, '8-dialog-leerer-abschnitt.jpg');
  const ms8 = await confirmRestore(A);
  const after8 = await snapshot(A);
  const st8 = after8.db && JSON.parse(after8.db).stores;
  t.check('8 nach dem Neustart wie angekündigt: Glimmertal-Bestand leer, Dateibaum aus der Sicherung von D', !!st8 && ['worlds', 'snapshots', 'events', 'drafts'].every((k) => st8[k].length === 0) && after8.fs === JSON.stringify(exD.data.fs), `${ms8} ms`);
  const inst8 = await installed(A);
  const re8 = await storeInstall(A.page);
  const rows8 = await rows(A);
  t.check('8 Glimmertal danach (D hatte es nicht installiert, also neu aus dem Store): leere Weltliste', inst8 === false && re8 === true && rows8.length === 0, `installiert nach Neustart: ${inst8}`);
  await shot(A, '8-leere-weltliste-A.jpg');
  keep(A);

  // ---------- M · Mustersicherung mit Abschnitt in D ----------
  console.log('\n== M Mustersicherung');
  const pickM = await chooseBackup(D, FIX.full);
  const msM = pickM.kind === 'sheet' ? await confirmRestore(D) : 0;
  metrics.restoreFixture = { ms: msM, bytes: fs.statSync(FIX.full).size };
  const reM = await storeInstall(D.page);
  const factsM = await facts(D);
  const wantM = FIX.expect.worlds.map((w) => ({ worldId: w.worldId, name: w.name, rev: w.rev, hash: w.hash, actorId: w.actorId })).sort((a, b) => a.name.localeCompare(b.name));
  t.check('M Mustersicherung über die Einstellungen in D: Glimmertal kommt installiert mit, Fingerabdrücke wie erwartet', pickM.kind === 'sheet' && reM === false && J(pick(factsM, ['worldId', 'name', 'rev', 'hash', 'actorId'])) === J(wantM),
    factsM.map((w) => `${w.name} rev ${w.rev} ${w.hash.slice(0, 10)}`).join(' · '));
  const dbM = JSON.parse((await rawDb(D)) || '{"stores":{}}').stores;
  t.check('M der Entwurf muster.stollen ist da', J((dbM.drafts || []).map((d) => d.placeId)) === J(FIX.expect.drafts));
  keep(D);

  // ---------- N · Glimmertal-Modul nicht erreichbar (etwa offline, nie geladen): frisches Profil E ----------
  console.log('\n== N Modul nicht erreichbar');
  E = await openProfile('1i-sicherung-e', { fresh: true, tag: 'E: ' });
  await E.ctx.route('**/store/apps/glimmer/save/backup.js', (r) => r.abort());
  await desktop(E.page);
  const exE = await exportVia(E, 'E-sicherung.json');
  t.check('N E ohne Glimmertal: Sicherung entsteht ohne Warnung und ohne Glimmertal-Abschnitt', exE.toast === 'Sicherung wurde geladen' && !exE.notes.length && !exE.data.appData?.glimmer, J(exE.notes));
  const beforeN = await snapshot(E);
  const pickN = await chooseBackup(E, FIX.full);
  const noteN = pickN.notes[0] || { title: '', body: '' };
  t.check('N Sicherung mit Abschnitt, Modul nicht erreichbar: kein Dialog, Meldung, nichts geändert', pickN.kind === 'note' && noteN.title === 'Sicherung nicht eingespielt' && /nicht prüfen/.test(noteN.body) && sameSnap(await snapshot(E), beforeN), `„${noteN.body}“`);
  await inRegistry(E.page, (r) => { r.state.installed.glimmer = { v: '0.4', at: Date.now() }; });   // nur im Speicher: als sei Glimmertal installiert
  const exE2 = await exportVia(E, 'E-sicherung-2.json');
  t.check('N ist Glimmertal installiert, aber nicht erreichbar: Sicherung entsteht, Warnung „Sicherung unvollständig“', exE2.notes[0]?.title === 'Sicherung unvollständig' && /Glimmertal-Daten sind nicht enthalten/.test(exE2.notes[0]?.body) && !exE2.data.appData?.glimmer, J(exE2.notes));
  takeExpected(E, /backup\.js|ERR_FAILED|Failed to fetch dynamically imported module/, 'N');
  keep(E);
} catch (err) {
  t.check(`Lauf ohne Abbruch: ${String(err?.message || err).split('\n')[0]}`, false, (err?.stack || '').split('\n').slice(1, 3).join(' | '));
  for (const [k, p] of Object.entries({ A, B, C, D, E })) if (p) await shot(p, `abbruch-${k}.jpg`);
} finally {
  for (const p of [A, B, C, D, E]) { keep(p); if (p) await p.close(); }
}

if (expected.length) t.note(`erwartete Konsolenmeldungen (Schritte 6, 7, N; einzeln im Protokoll): ${expected.length}`);
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/1i-sicherung.mjs\nNode ${process.version} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n${expected.length ? `\nErwartete Konsolenmeldungen:\n${expected.join('\n')}\n` : ''}`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
