// 3i-tausch-hilfen.mjs — Update über den Service Worker auf einer Adresse, die nicht als „lokal“ gilt: Nur dort antwortet
// er aus dem Bestand und tauscht ein Update erst beim nächsten Seitenaufruf ein (Korrektur S7). Teil von 3i-update.mjs.
// Eigener Server auf einem freien Port unter glimmer.test → 127.0.0.1, eigener Browserkontext, stumm.
//
// Stationen: Übergang vom ausgelieferten alten Worker (glatt und mit Netzabriss) · Netzabriss bei den Apps und im Kern ·
// gestörter Server (503) · vollständige Suche samt zusätzlichem Modul · weggefallene Datei · abgerissener Tausch.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { closeAll, inRegistry, launch, openContext, sleep } from '../lib.mjs';

const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const APP = 'assets/js/os/store/apps/glimmer';
const EXTRA = `${APP}/net/zusatz.js`;
const SYNC = "import { createSync } from './net/sync.js';";

/** Fassung 2: zwei zusammengehörige Module, ein zusätzliches Modul und eine Datei im Kern. Fassung 3 lässt das Modul wieder weg. */
function change(rel, text, v) {
  if (v < 2) return text;
  if (rel === `${APP}/net/sync.js`) return `${text}\nexport const NEU = ${v};\n`;
  if (rel === `${APP}/session.js`) {
    if (!text.includes(SYNC)) throw new Error('session.js bindet sync.js anders ein, die Prüfung braucht eine neue Stelle');
    return text.replace(SYNC, `import { createSync, NEU } from './net/sync.js';\n${v === 2 ? "import { ZUSATZ } from './net/zusatz.js';\n" : 'const ZUSATZ = null;\n'}globalThis.__glimNeu = { NEU, ZUSATZ };`);
  }
  if (rel === 'assets/js/os/bus.js') return `${text}\nglobalThis.__kernNeu = ${v};\n`;
  return text;
}

/** Ein Server, der Fassungen wechselt und mitten im Laden abreißt. serve = { dir, v, apps, all, status } */
async function shop() {
  const serve = { dir: null, v: 1, apps: Infinity, all: Infinity, status: 0 };
  const server = http.createServer((q, r) => {
    const rel = decodeURIComponent(new URL(q.url, 'http://glimmer.test').pathname).slice(1).replace(/^$|\/$/, 'index.html');
    if (serve.all <= 0 || (rel.includes('/store/apps/') && serve.apps <= 0)) {
      if (!serve.status) { q.socket.destroy(); return; }
      r.writeHead(serve.status); r.end(); return;
    }
    serve.all -= 1;
    if (rel.includes('/store/apps/')) serve.apps -= 1;
    const file = path.join(serve.dir, rel);
    let data = null;
    if (rel === EXTRA && serve.v === 2) data = "export const ZUSATZ = 'da';\n";
    else if (file.startsWith(serve.dir) && fs.existsSync(file) && fs.statSync(file).isFile()) data = fs.readFileSync(file);
    if (data === null) { r.writeHead(404); r.end(); return; }
    const ext = path.extname(rel);
    if (ext === '.js') data = change(rel, String(data), serve.v);
    r.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'no-cache' });
    r.end(data);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return {
    serve, base: `http://glimmer.test:${server.address().port}`,
    set: (next) => Object.assign(serve, { apps: Infinity, all: Infinity, status: 0 }, next),
    close: () => { server.closeAllConnections(); return new Promise((ok) => server.close(ok)); },
  };
}

export async function tausch({ old, next, check, shot }) {
  const shopped = await shop();
  const { serve, base, set } = shopped;
  let browser = null;
  const metrics = {};
  const J = JSON.stringify;
  try {
    browser = await launch({ args: ['--host-resolver-rules=MAP glimmer.test 127.0.0.1', `--unsafely-treat-insecure-origin-as-secure=${base}`] });
    /** Frischer Kontext mit installiertem Glimmertal aus `snapshot`. */
    const visit = async (snapshot) => {
      const c = await openContext(browser, { width: 1000, height: 760, tag: 'Tausch: ' });
      const { page } = c;
      const start = async () => { await page.goto(`${base}/os.html?auto=1`); await page.waitForSelector('#dock .dock-item', { timeout: 30000 }); await sleep(500); };
      const load = async () => ({
        startet: await inRegistry(page, (r) => r.load('glimmer', true)),
        ...(await page.evaluate(() => ({ app: globalThis.__glimNeu ?? null, kern: globalThis.__kernNeu ?? null }))),
      });
      /** Fingerabdruck des gültigen Bestands und des wartenden Updates */
      const stock = () => page.evaluate(async () => {
        const hex = (b) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('');
        const out = {};
        for (const name of ['fableos-core-v1', 'fableos-apps']) {
          const cache = await caches.open(name);
          for (const req of await cache.keys()) out[new URL(req.url).pathname] = hex(await crypto.subtle.digest('SHA-256', await (await cache.match(req)).arrayBuffer()));
        }
        return { files: out, wartet: await caches.has('fableos-next') };
      });
      const search = () => page.evaluate(async () => {
        const { sys } = await import(new URL('assets/js/os/sys.js', document.baseURI).href);
        return { ergebnis: await sys.pwa.check(), bereit: sys.pwa.state.updateReady, hinweise: [...document.querySelectorAll('.toast, .note, .notif')].map((n) => n.textContent).filter((x) => x.includes('Update bereit')).length };
      });
      set({ dir: snapshot.dir, v: 1 });
      await start();
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
      await inRegistry(page, (r) => r.install('glimmer'));
      await start();
      // Die vorinstallierten Apps kommen erst kurz nach dem Start in den Bestand
      for (let i = 0; i < 100; i += 1) {
        if (await inRegistry(page, async (r) => {
          const have = new Set((await (await caches.open('fableos-apps')).keys()).map((q) => q.url));
          return Object.keys(r.state.installed).flatMap((id) => r.files(id)).every((u) => have.has(u));
        })) break;
        if (i === 99) throw new Error('Die Apps kamen nicht vollständig in den Bestand');
        await sleep(100);
      }
      /** Beendet den laufenden Worker wie der Browser nach einer Pause: Er merkt sich sonst eine Minute lang, was er geprüft hat. */
      const rest = async () => {
        const cdp = await c.ctx.newCDPSession(page);
        await cdp.send('ServiceWorker.enable');
        await cdp.send('ServiceWorker.stopAllWorkers');
        await cdp.detach();
      };
      return { ...c, start, load, stock, search, rest };
    };
    const equal = (a, b) => { const x = Object.entries(a.files), n = Object.keys(b.files).length; return x.length === n && x.every(([k, v]) => b.files[k] === v); };
    /** Welche Dateien des Bestands weichen vom ausgelieferten Stand ab? */
    const differing = (files, dir) => Object.entries(files).filter(([p, hash]) => {
      const file = path.join(dir, p.slice(1) || 'index.html');
      return !fs.existsSync(file) || createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== hash;
    }).map(([p]) => p);

    // ---------- Übergang: Bestand und Worker der alten Fassung, dann erscheint die neue ----------
    for (const cut of [null, 40]) {
      const name = cut === null ? 'Übergang' : `Übergang mit Netzabriss nach ${cut} App-Dateien`;
      const v = await visit(old);
      const alt = await v.load();
      await v.rest();
      set({ dir: next.dir, v: 1, ...(cut === null ? {} : { apps: cut }) });
      const seen = [];
      let left = null;
      for (let i = 0; i < 4 && left !== 0; i += 1) {
        if (i === 1) set({});
        if (i) await v.rest();
        await v.page.goto(`${base}/os.html?auto=1`);
        await sleep(9000);
        left = differing((await v.stock()).files, next.dir).length;
        seen.push(left);
      }
      const worker = await v.page.evaluate(async () => (await (await fetch('sw.js')).text()).includes('fableos-next') && navigator.serviceWorker.controller?.state);
      await v.start();
      const neu = await v.load();
      const waits = (await v.stock()).wartet;
      metrics[name] = { alt, abweichendJeAufruf: seen, worker, neu, waits };
      check.check(`${name}: Die bestehende Installation kommt von selbst auf die neue Fassung und startet`,
        alt.startet && left === 0 && neu.startet && worker === 'activated' && !waits, J(metrics[name]));
      // ohne Netz
      set({ all: 0 });
      await v.start();
      check.check(`${name}: danach startet sie ohne Netz`, (await v.load()).startet);
      await v.close();
    }

    // ---------- Fassung 2 ----------
    const v = await visit(next);
    const before = await v.stock();
    check.check('Tausch: Fassung 1 startet, eine Suche findet nichts Neues',
      (await v.load()).startet && (await v.search()).ergebnis === 'current' && !(await v.stock()).wartet);
    const count = Object.keys(before.files).filter((p) => p.includes('/store/apps/')).length;
    const cuts = [
      ['Netz weg zwischen den beiden geänderten Modulen', { apps: 25 }],
      ['Netz weg nach der vorletzten App-Datei', { apps: count - 1 }],
      ['Netz weg im Kern', { all: 12 }],
      ['Server antwortet mit 503', { apps: 30, status: 503 }],
    ];
    for (const [name, cut] of cuts) {
      await v.start();
      set({ v: 2, ...cut });
      const found = await v.search();
      const after = await v.stock();
      check.check(`${name}: Die Suche meldet „nicht möglich“ und kein Update`, found.ergebnis === 'error' && !found.bereit && !found.hinweise, J(found));
      check.check(`${name}: Der alte Bestand liegt unverändert da, kein halbes Update wartet`, equal(before, after) && !after.wartet);
      set({ v: 2, all: 0 });
      await v.start();
      const run = await v.load();
      check.check(`${name}: Neustart ohne Netz öffnet die alte Fassung`, run.startet && !run.app && !run.kern, J(run));
      set({ v: 1 });
    }

    // Vollständig: Die laufende Seite behält ihre Fassung bis zum Neustart
    await v.start();
    set({ v: 2 });
    const found = await v.search();
    const held = await v.stock();
    check.check('vollständige Suche meldet das Update, der laufende Bestand bleibt bis zum Neustart',
      found.ergebnis === 'update' && found.bereit && equal(before, held) && held.wartet, J(found));
    const running = await v.page.evaluate(async (rel) => {
      const text = await (await fetch(rel)).text();
      const frame = document.createElement('iframe');
      await new Promise((ok) => { frame.onload = ok; frame.src = '404.html'; document.body.append(frame); });
      frame.remove();
      return { neu: text.includes('NEU'), wartet: await caches.has('fableos-next') };
    }, `${APP}/net/sync.js`);
    check.check('eine laufende Partie lädt weiter die alten Module, ein eingebetteter Rahmen löst keinen Tausch aus', !running.neu && running.wartet, J(running));
    await shot(v.page, '04-update-bereit.png');
    set({ v: 2, all: 0 });
    await v.start();
    const swapped = await v.load();
    const now = await v.stock();
    check.check('der nächste Seitenaufruf tauscht Kern und Apps gemeinsam, samt zusätzlichem Modul und ohne Netz',
      swapped.startet && swapped.app?.NEU === 2 && swapped.app?.ZUSATZ === 'da' && swapped.kern === 2 && !now.wartet && !!now.files[`/${EXTRA}`], J(swapped));
    set({ v: 2 });
    await v.start();
    check.check('danach ist nichts mehr offen', (await v.search()).ergebnis === 'current');

    // Eine Datei fällt weg, und der Tausch reißt ab
    set({ v: 3 });
    const third = await v.search();
    await v.page.evaluate(async (rel) => {
      const next = await caches.open('fableos-next');
      await next.put('tausch', new Response(''));
      await (await caches.open('fableos-apps')).put(rel, await next.match(rel));       // nur eines der beiden Module kam an
    }, `${APP}/net/sync.js`);
    set({ v: 3, all: 0 });
    await v.start();
    const done = await v.load();
    const last = await v.stock();
    check.check('ein abgerissener Tausch wird beim nächsten Aufruf zu Ende gebracht, die weggefallene Datei verschwindet',
      third.ergebnis === 'update' && done.startet && done.app?.NEU === 3 && done.kern === 3 && !last.files[`/${EXTRA}`] && !last.wartet, J({ third, done }));

    // Zwischen Suche und Neustart entfernt
    set({ v: 2 });
    await v.start();
    const again = await v.search();
    await inRegistry(v.page, (r) => r.uninstall('glimmer'));
    await sleep(500);
    await v.start();
    const rest = Object.keys((await v.stock()).files).filter((p) => p.includes('/glimmer'));
    check.check('eine nach der Suche entfernte App kommt über das Update nicht zurück', again.ergebnis === 'update' && !rest.length, J(rest.slice(0, 3)));

    // Verweise in anderen Apps dürfen keinen Unterschied vortäuschen
    const ids = await inRegistry(v.page, async (r) => { for (const e of r.catalog) await r.install(e.id); return r.catalog.map((e) => e.id); });
    await v.start();
    const all = await v.search();
    check.check(`mit allen ${ids.length} Store-Apps findet die Suche nichts Neues`, all.ergebnis === 'current', J(all));
    metrics.stand = { kern: Object.keys(last.files).length - count, apps: count };
    // Nur der Netzabriss selbst darf in der Konsole stehen
    const logs = v.logs.filter((l) => !/net::ERR_|Failed to load resource/.test(l));
    await v.close();
    return { metrics, logs };
  } finally {
    if (browser) await closeAll(browser);
    await shopped.close();
  }
}
