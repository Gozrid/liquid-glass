// 0E · Offline-Start mit Worker — Glimmertal laden, Server beenden, Browser neu starten, zu zweit spielen:
//   node plan/glimmertal/tests/browser/0e-offline.mjs            (Port: GLIMMER_OFFLINE_PORT, Vorgabe 8019)
// Die Prüfung startet ihren eigenen, kurzlebigen Server auf einem freien Port und beendet ihn vor dem zweiten Start.
// Warum nicht die Netzsperre des Testbrowsers (setOffline): Sie sperrt auch die Direktverbindung zwischen den beiden
// Profilen, der Verbindungsaufbau scheitert dann im Schritt „Verbindung herstellen“. Ein beendeter Server ist der echte
// Fall – die Seite kommt nur noch aus dem Cache, die beiden Browser erreichen einander weiter.

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.GLIMMER_OFFLINE_PORT || 8019);
process.env.GLIMMER_URL = `http://127.0.0.1:${PORT}`;
const { BASE, ROOT, WHERE, assertServer, openProfile, desktop, storeInstall, closeApp, runDir, tally, sleep, shippedParts } = await import('../lib.mjs');

const answers = () => fetch(`${BASE}/os.html`, { cache: 'no-store' }).then(() => true, () => false);
if (await answers()) {
  console.error(`Unter ${BASE} antwortet schon ein Server. Die Prüfung braucht einen freien Port (GLIMMER_OFFLINE_PORT).`);
  process.exit(2);
}
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
const stopServer = () => new Promise((done) => {
  if (server.exitCode !== null || server.signalCode) { done(); return; }
  server.once('exit', done);
  server.kill('SIGTERM');
});
process.on('exit', () => { try { server.kill('SIGKILL'); } catch { /* schon beendet */ } });
for (let i = 0; i < 50 && !(await answers()); i++) await sleep(100);
await assertServer();

const run = runDir('0e');
const t = tally();
const metrics = { base: BASE, when: new Date().toISOString() };
const WIN = '.win[data-app="glimmer"]';
const P1 = [-2, 20, -4];

const state = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim`)?.dataset.state || null, WIN);
const stateIs = (p, want, timeout = 20000) => p.page.waitForFunction(([w, s]) => s.includes(document.querySelector(`${w} .glim`)?.dataset.state), [WIN, [].concat(want)], { timeout }).then(() => true, () => false);
const dbg = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const d = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.play?.debug;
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
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const btn = (a) => `${WIN} .glim-lobby button[data-act="${a}"]`;
const way = (w) => `${WIN} [data-way="${w}"]`;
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
const loaded = (p) => until(p, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0 && s.chunks > 100 ? s : null; }, null, 20000);
/** Adressen im Paketcache der Registry, relativ zu store/apps/. */
const cachedParts = (p) => p.page.evaluate(async () => {
  const keys = await (await caches.open('fableos-apps')).keys();
  return keys.map((k) => new URL(k.url).pathname.split('/store/apps/')[1]).filter(Boolean);
});
/** Läuft in diesem Fenster schon eine Partie (und damit ein Renderer samt Worker)? */
const hasPlay = (p) => p.page.evaluate((w) => !!document.querySelector(`${w} .glim`)?._glimmer?.session?.play, WIN);
const quiet = /ERR_CONNECTION_REFUSED|ERR_INTERNET_DISCONNECTED|Failed to load resource|net::ERR_FAILED/;

const logs = [];
let A = await openProfile('0e-off-a', { fresh: true, tag: 'A: ' });
let B = await openProfile('0e-off-b', { fresh: true, tag: 'B: ' });
let live = true;

try {
  // ---------- 1 · Mit Server: laden, einmal öffnen, schließen ----------
  await Promise.all([desktop(A.page), desktop(B.page)]);
  const freshA = await storeInstall(A.page);
  const freshB = await storeInstall(B.page);
  t.check('mit Server: A und B laden Glimmertal im frischen Profil aus dem Store', freshA && freshB && (await state(A)) === 'menu' && (await state(B)) === 'menu');
  const shipped = shippedParts();
  const inCache = await cachedParts(A);
  const missing = shipped.filter((f) => !inCache.includes(f));
  t.check('Paketcache enthält jede ausgelieferte Datei des Spiels', missing.length === 0, `${shipped.length} Dateien${missing.length ? `, es fehlen: ${missing.join(', ')}` : ''}`);
  t.check('darunter beide Worker-Skripte', ['glimmer/render/mesh-worker.js', 'glimmer/audio/tone-worker.js'].every((f) => inCache.includes(f)));
  t.check('bis hierher lief keine Partie: der Worker wurde mit Server nie gestartet', !(await hasPlay(A)) && !(await hasPlay(B)));
  const controlled = await A.page.evaluate(() => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller));
  t.check('Service Worker ist aktiv und führt die Seite', controlled);
  await closeApp(A.page);
  await closeApp(B.page);
  logs.push(...A.logs, ...B.logs);
  await A.close();
  await B.close();
  live = false;

  // ---------- 2 · Server beenden ----------
  await stopServer();
  for (let i = 0; i < 30 && (await answers()); i++) await sleep(100);
  t.check('Server beendet: unter der Adresse antwortet nichts mehr', !(await answers()), BASE);

  // ---------- 3 · Ohne Server: Browser neu starten, öffnen, verbinden, spielen ----------
  A = await openProfile('0e-off-a', { tag: 'A: ' });
  B = await openProfile('0e-off-b', { tag: 'B: ' });
  live = true;
  const t0 = Date.now();
  const offA = await desktop(A.page).then(() => true, () => false);
  const offB = await desktop(B.page).then(() => true, () => false);
  metrics.shellMs = Date.now() - t0;
  t.check('ohne Server: fableOS startet in beiden Profilen aus dem Cache', offA && offB, `${metrics.shellMs} ms für beide`);
  const netGone = await A.page.evaluate((u) => fetch(`${u}/README.md?probe=${Date.now()}`, { cache: 'no-store' }).then((r) => !r.ok, () => true), BASE);
  t.check('ohne Server: ein Abruf außerhalb des Caches scheitert in der Seite', netGone);
  const againA = await storeInstall(A.page);
  const againB = await storeInstall(B.page);
  t.check('ohne Server: Glimmertal ist installiert und öffnet sich über den Store', againA === false && againB === false && (await state(A)) === 'menu' && (await state(B)) === 'menu');
  await A.page.click(way('open'));
  await A.page.fill(`${WIN} [data-field="world-name"]`, 'Ohne Netz');
  await A.page.click(`${WIN} [data-act="create"]`);
  await B.page.click(way('join'));
  const link = await connect(A, B);
  metrics.connect = link;
  t.check('ohne Server: Einladung, Antwort und Abgleich gelingen', link.ok, `${link.ms} ms`);
  const [sA, sB] = [await loaded(A), await loaded(B)];
  metrics.statsA = sA;
  metrics.statsB = sB;
  t.check('ohne Server: A baut die Welt auf, der Mesh-Worker startet aus dem Cache', !!sA && sA.mode === 'worker' && sA.triangles > 1000, sA ? `${sA.mode}, ${sA.chunks} Teilstücke, ${sA.triangles} Dreiecke` : 'nicht fertig');
  t.check('ohne Server: B baut die Welt auf, der Mesh-Worker startet aus dem Cache', !!sB && sB.mode === 'worker' && sB.triangles > 1000, sB ? `${sB.mode}, ${sB.chunks} Teilstücke, ${sB.triangles} Dreiecke` : 'nicht fertig');
  await A.page.keyboard.press('Digit2');
  const ton = await until(A, (d) => { const a = d.audio(); return a.music.scheduled > 0 && a.sounds.ready > 20 ? { ...a.tones, music: a.music.scheduled } : null; }, null, 20000);
  metrics.ton = ton;
  t.check('ohne Server: Der Ton-Worker startet aus dem Cache und rechnet Musik und Klänge', ton?.mode === 'worker' && ton.slices === 0 && ton.errors === 0, JSON.stringify(ton));
  await dbg(B, (d, pos) => d.request('block.set', { pos, blockId: 'block.plank' }), P1);
  const seen = await until(A, (d, pos) => d.block(...pos) === 'block.plank', P1);
  t.check('ohne Server: B setzt eine Planke, A sieht sie', !!seen);
  await A.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await A.shot(path.join(run.dir, 'offline-A.png'));
  await B.shot(path.join(run.dir, 'offline-B.png'));
  // Ohne Server meldet der Browser die gescheiterten Abrufe des Service Workers (erst Netz, dann Cache); sie gehören zur Prüfung.
  const all = [...A.logs, ...B.logs];
  metrics.refusedFetches = all.filter((l) => quiet.test(l)).length;
  logs.push(...all.filter((l) => !quiet.test(l)));
} catch (err) {
  t.check(`Lauf ohne Abbruch: ${String(err?.message || err).split('\n')[0]}`, false, (err?.stack || '').split('\n').slice(1, 3).join(' | '));
  if (live) { await A.shot(path.join(run.dir, 'abbruch-A.png')); await B.shot(path.join(run.dir, 'abbruch-B.png')); }
} finally {
  if (live) { await A.close(); await B.close(); }
  await stopServer();
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: node plan/glimmertal/tests/browser/0e-offline.mjs   (eigener Server auf ${BASE}, vor dem zweiten Start beendet)\nArbeitskopie: ${WHERE}\nNode ${process.version}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
