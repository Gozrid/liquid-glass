// Update über den Service Worker auf einer Adresse, die nicht als „lokal“ gilt (glimmer.test → 127.0.0.1), mit eigenem Server.
// Fassung 2 ändert zwei zusammengehörige Module. Das Netz bricht ab, während der Service Worker die App-Dateien nachlädt.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { ROOT, launch, sleep } from '../../../../tests/lib.mjs';
const PORT = 8052, HOST = `http://glimmer.test:${PORT}`; let v2 = false, budget = Infinity, served = 0;
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const change = (rel, text) => { if (!v2) return text;
  if (rel.endsWith('glimmer/net/sync.js')) return `${text}\nexport const NEU = 2;\n`;
  if (rel.endsWith('glimmer/session.js')) return text.replace("import { createSync } from './net/sync.js';", "import { createSync, NEU } from './net/sync.js';\nglobalThis.__glimNeu = NEU;");
  return text; };
const server = http.createServer((q, r) => { const rel = decodeURIComponent(new URL(q.url, HOST).pathname).replace(/\/$/, '/index.html'); const f = path.join(ROOT, rel);
  if (rel.includes('/store/apps/') && (budget -= 1) < 0 || budget === -Infinity) { q.socket.destroy(); return; } served += 1;
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  const ext = path.extname(f); let body = fs.readFileSync(f); if (ext === '.js') body = change(rel, body.toString()); r.writeHead(200, { 'content-type': types[ext] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(body); });
await new Promise((ok) => server.listen(PORT, '127.0.0.1', ok));
const b = await launch({ args: ['--host-resolver-rules=MAP glimmer.test 127.0.0.1', `--unsafely-treat-insecure-origin-as-secure=${HOST}`] });
const ctx = await b.newContext({ viewport: { width: 1000, height: 700 } }); await ctx.addInitScript(() => { try { if (!localStorage.getItem('fableos.settings')) localStorage.setItem('fableos.settings', JSON.stringify({ firstRun: false, saverAfter: 0 })); sessionStorage.setItem('fableos.booted', '1'); } catch { /* egal */ } });
const page = await ctx.newPage(); const logs = []; page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 260)); });
const start = async () => { await page.goto(`${HOST}/os.html?auto=1`); await page.waitForSelector('#dock .dock-item', { timeout: 20000 }); await sleep(800); };
const reg = (fn) => page.evaluate(async (s) => { const { registry } = await import(new URL('assets/js/os/registry.js', document.baseURI).href); return new Function('registry', `return (${s})(registry)`)(registry); }, fn.toString());
const open = async () => { const ok = await reg((r) => r.load('glimmer')); return { startet: ok, neu: await page.evaluate(() => globalThis.__glimNeu ?? null) }; };
const state = () => page.evaluate(async () => { const c = await caches.open('fableos-apps'); const t = async (e) => { for (const r of await c.keys()) if (r.url.endsWith(e)) return (await (await c.match(r)).text()).includes('NEU'); return null; }; return { dateien: (await c.keys()).length, syncNeu: await t('glimmer/net/sync.js'), sessionNeu: await t('glimmer/session.js') }; });
const check = () => page.evaluate(() => new Promise((ok) => { const t = setTimeout(() => ok('keine Antwort'), 40000); navigator.serviceWorker.addEventListener('message', (e) => { if (/update-ready|up-to-date/.test(e.data?.type)) { clearTimeout(t); ok(e.data.type); } }); navigator.serviceWorker.controller.postMessage({ type: 'check' }); }));
const say = (k, v) => console.log(`${k}: ${JSON.stringify(v)}`);
await start(); await page.evaluate(() => navigator.serviceWorker.ready); await sleep(3000); await reg((r) => r.install('glimmer')); await sleep(1500); await start(); say('Fassung 1', { ...(await state()), ...(await open()) });
await start(); v2 = true;
// Reihenfolge im Zwischenspeicher: so viele App-Dateien liefern, dass genau eines der beiden Module neu ist
const order = await page.evaluate(async () => (await (await caches.open('fableos-apps')).keys()).map((r) => r.url.split('/store/apps/')[1]).map((u, i) => [u, i]).filter(([u]) => /glimmer\/(net\/sync|session)\.js$/.test(u))); say('Reihenfolge', order);
const cut = Number(process.argv[2]) || Math.min(...order.map((x) => x[1])) + 1; budget = cut; say(`Update, Netz weg nach ${cut} App-Dateien`, await check()); say('Zwischenspeicher', await state());
budget = -Infinity; logs.length = 0; await start(); say('Neustart ohne Netz', await open()); say('Konsole', logs.filter((l) => /glimmer|export/.test(l)).slice(0, 2));
budget = Infinity; logs.length = 0; await start(); say('Neustart mit Netz', await open()); say('erneute Suche', await check()); say('Zwischenspeicher', await state()); await start(); say('nächster Neustart', await open());
await b.close(); server.close(); process.exit(0);
