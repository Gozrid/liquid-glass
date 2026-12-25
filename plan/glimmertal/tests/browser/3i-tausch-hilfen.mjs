// 3i-tausch-hilfen.mjs — Update über den Service Worker auf einer Adresse, die nicht als „lokal“ gilt: Nur dort antwortet
// er aus dem Bestand und tauscht ein Update erst beim nächsten Seitenaufruf ein (Korrektur S7). Teil von 3i-update.mjs.
// Eigener Server auf einem freien Port unter glimmer.test → 127.0.0.1, eigener Browserkontext, stumm.
//
// Stationen: Übergang vom ausgelieferten alten Worker (glatt und mit Netzabriss) · Netzabriss bei den Apps und im Kern ·
// gestörter Server (503) · genannte Datei fehlt (404) · vollständige Suche samt zusätzlichem Modul · weggefallene Datei ·
// Tausch: kein Platz für die Marke, voller Speicher beim Umzug, abgerissener Umzug, Worker mittendrin beendet, zweites Fenster.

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

/**
 * Für den Tausch: Jedes Modul trägt seine Fassung und verlangt sie von dem ersten Modul, das es einbindet.
 * Eine Mischung startet so nicht, und `versions` im Bestand zeigt sie auch dann.
 */
function bind(rel, text, v) {
  if (!rel.endsWith('.js') || rel === 'sw.js') return text;
  if (rel.includes('/scenes/')) return `${text}\n//fassung${v}\n`;      // ihre Exporte sind Szenen
  const first = text.match(/^import [^'"`;]*?['"](\.{1,2}\/[^'"]+)['"]/m)?.[1];
  const ask = first && !first.includes('scenes/') ? `import { FASSUNG${v} as __f } from '${first}';\n` : '';
  return `${ask}${text}\nexport const FASSUNG${v} = 1;\n//fassung${v}\n`;
}
/** Ein Worker mit einem Modul, wie der Netzbau: Er meldet, aus welcher Fassung beide stammen. */
const PROBE = { [`${APP}/probe-worker.js`]: (v) => `import { V } from './probe-teil.js';\npostMessage([${v}, V]);\n`, [`${APP}/probe-teil.js`]: (v) => `export const V = ${v};\n` };

/** Ein Server, der Fassungen wechselt und mitten im Laden abreißt. serve = { dir, v, apps, all, status, fest: Module fest verbunden (bind), fehlt: diese Datei gibt 404 } */
async function shop() {
  const serve = { dir: null, v: 1, apps: Infinity, all: Infinity, status: 0, fest: false, fehlt: null };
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
    if (rel === serve.fehlt) data = null;
    else if (serve.fest && PROBE[rel]) data = PROBE[rel](serve.v);
    else if (rel === EXTRA && serve.v === 2) data = "export const ZUSATZ = 'da';\n";
    else if (file.startsWith(serve.dir) && fs.existsSync(file) && fs.statSync(file).isFile()) data = fs.readFileSync(file);
    if (data === null) { r.writeHead(404); r.end(); return; }
    const ext = path.extname(rel);
    if (ext === '.js' && !(serve.fest && PROBE[rel])) data = serve.fest ? bind(rel, String(data), serve.v) : change(rel, String(data), serve.v);
    r.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'no-cache' });
    r.end(data);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return {
    serve, base: `http://glimmer.test:${server.address().port}`,
    set: (next) => Object.assign(serve, { apps: Infinity, all: Infinity, status: 0, fest: false, fehlt: null }, next),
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
    const visit = async (snapshot, form = {}) => {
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
      set({ dir: snapshot.dir, v: 1, ...form });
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
      /** Wartet, bis das getauschte Update in die festen Caches umgezogen ist. */
      const settled = async (ms = 15000) => { for (let i = 0; i < ms / 100 && await page.evaluate(() => caches.has('fableos-next')); i += 1) await sleep(100); return stock(); };
      return { ...c, start, load, stock, search, rest, settled };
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
      const waits = (await v.settled()).wartet;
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
      ['Netz weg mitten in den App-Dateien', { apps: 25 }],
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
    // Was die neue Fassung selbst nennt, ist nicht „weggefallen“: im Kern, über den Store-Katalog und als Hauptdatei einer App
    for (const fehlt of ['assets/js/os/bus.js', `${APP}/save/backup.js`, `${APP}.js`]) {
      await v.start();
      set({ v: 2, fehlt });
      const found = await v.search();
      const after = await v.stock();
      set({ v: 2, all: 0 });
      await v.start();
      const run = await v.load();
      check.check(`404 für ${path.basename(fehlt)}, die noch gebraucht wird: kein Update, die alte Fassung startet ohne Netz`,
        found.ergebnis === 'error' && equal(before, after) && !after.wartet && run.startet && !run.app && !run.kern, J({ found, run }));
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
    const now = await v.settled();
    check.check('der nächste Seitenaufruf tauscht Kern und Apps gemeinsam, samt zusätzlichem Modul und ohne Netz',
      swapped.startet && swapped.app?.NEU === 2 && swapped.app?.ZUSATZ === 'da' && swapped.kern === 2 && !now.wartet && !!now.files[`/${EXTRA}`], J(swapped));
    set({ v: 2 });
    await v.start();
    check.check('danach ist nichts mehr offen', (await v.search()).ergebnis === 'current');

    // Eine Datei fällt weg
    set({ v: 3 });
    const third = await v.search();
    set({ v: 3, all: 0 });
    await v.start();
    const done = await v.load();
    const last = await v.settled();
    check.check('eine weggefallene Datei verschwindet mit dem Update aus dem Bestand',
      third.ergebnis === 'update' && done.startet && done.app?.NEU === 3 && done.kern === 3 && !last.files[`/${EXTRA}`] && !last.wartet, J({ third, done }));

    // Zwischen Suche und Neustart entfernt
    set({ v: 2 });
    await v.start();
    const again = await v.search();
    await inRegistry(v.page, (r) => r.uninstall('glimmer'));
    await sleep(500);
    await v.start();
    const rest = Object.keys((await v.settled()).files).filter((p) => p.includes('/glimmer'));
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
    metrics.mischung = await mix({ visit, next, set, base, check });
    return { metrics, logs };
  } finally {
    if (browser) await closeAll(browser);
    await shopped.close();
  }
}

/** Der Tausch unter Störungen. Alle Module hängen fest an ihrer Fassung (bind): Eine Mischung startet nicht. */
async function mix({ visit, next, set, base, check }) {
  const J = JSON.stringify;
  const out = {};
  const visitor = async () => {
    const v = await visit(next, { fest: true });
    const cdp = await v.ctx.newCDPSession(v.page);
    /** Freier Speicher: so viele Bytes über der Belegung, null hebt die Grenze auf */
    v.room = async (extra) => {
      const { usage } = await cdp.send('Storage.getUsageAndQuota', { origin: base });
      await cdp.send('Storage.overrideQuotaForOrigin', { origin: base, ...(extra === null ? {} : { quotaSize: usage + extra }) });
    };
    /** Wie viele Module je Fassung in jedem Cache liegen */
    v.versions = (page = v.page) => page.evaluate(async () => {
      const res = {};
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        res[name] = {};
        for (const req of await cache.keys()) {
          const f = req.url.endsWith('.js') && (await (await cache.match(req)).text()).match(/\/\/fassung(\d)\n$/)?.[1];
          if (f) res[name][f] = (res[name][f] || 0) + 1;
        }
      }
      return res;
    });
    /** Startet fableOS samt Glimmertal vollständig, und in welcher Fassung? Eine Mischung → null */
    v.runs = async (page = v.page) => {
      try {
        await page.waitForSelector('#dock .dock-item', { timeout: 15000 });
        const ok = await inRegistry(page, (r) => Promise.race([r.load('glimmer', true), new Promise((no) => { setTimeout(() => no(false), 15000); })]));
        const got = await page.evaluate(async (app) => {
          const seen = new Set();
          const files = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.endsWith('.js') && !n.endsWith('/sw.js') && !n.includes('/probe-'));
          for (const url of files) seen.add((await (await fetch(url)).text()).match(/\/\/fassung(\d)\n$/)?.[1]);
          const probe = await new Promise((yes) => {
            const w = new Worker(`${app}/probe-worker.js`, { type: 'module' });
            w.onmessage = (e) => { w.terminate(); yes(e.data); };
            w.onerror = () => yes(null);
          });
          return { files: files.length, seen: [...seen], probe };
        }, APP);
        return ok && got.files > 100 && got.seen.length === 1 && got.probe?.every((n) => String(n) === got.seen[0]) ? Number(got.seen[0]) : (console.log(J({ ok, ...got }), v.logs.slice(-3)), null);
      } catch (err) { console.log(err.message.split('\n')[0]); return null; }
    };
    // Chromium bricht bei schnellen Neustarts selten einzelne Modulanfragen ab (ERR_ABORTED), auch mit dem Worker aus 1.0
    // (4 von 450 Starts). Nur dann zählt ein zweiter Versuch, und er steht in den Messwerten. Eine Mischung bricht nichts ab.
    const aborted = [];
    v.page.on('requestfailed', (q) => { if (q.failure()?.errorText === 'net::ERR_ABORTED' && q.url().endsWith('.js')) aborted.push(q.url()); });
    v.boot = async () => {
      for (let again = false; ; again = true) {
        await v.page.goto('about:blank').catch(() => {});
        aborted.length = 0;
        await v.page.goto(`${base}/os.html?auto=1`).catch(() => {});
        const got = await v.runs();
        if (got !== null || again || !aborted.length) return got;
        out.abgebrocheneStarts = (out.abgebrocheneStarts || 0) + 1;
      }
    };
    // Die Prüfdateien gehören zum Bestand wie jedes andere Modul
    await v.page.evaluate(async (list) => { const c = await caches.open('fableos-apps'); for (const [url, text] of list) await c.put(url, new Response(text, { headers: { 'content-type': 'text/javascript' } })); },
      Object.entries(PROBE).map(([url, text]) => [url, text(1)]));
    return v;
  };
  const only = (found, v) => Object.keys(found).length === 2 && Object.values(found).every((x) => J(Object.keys(x)) === J([String(v)]));

  // ---------- Voller Speicher ----------
  let v = await visitor();
  set({ v: 2, fest: true });
  let found = await v.search();
  await v.room(-1000);
  set({ v: 2, fest: true, all: 0 });
  out.keineMarke = [await v.boot(), await v.boot()];
  check.check('Speicher ganz voll, die Marke passt nicht mehr: Zweimal startet ohne Netz vollständig die alte Fassung', found.ergebnis === 'update' && J(out.keineMarke) === '[1,1]', J(out.keineMarke));
  await v.room(50e3);
  out.voll = [await v.boot(), await v.boot()];
  // Gelöschtes gibt der Browser verzögert frei. Reicht der Platz nicht, versucht es der Worker nach seinem nächsten Start wieder.
  for (let i = 0; i < 4 && (await v.settled(8000)).wartet; i += 1) { await Promise.race([v.rest(), sleep(3000)]); out.voll.push(await v.boot()); }
  // Zugesagt ist der Umzug erst mit freiem Platz. Ob er schon bei 50 KB gelang, steht in den Messwerten.
  out.umzugBei50KB = !(await v.stock()).wartet;
  await v.room(null);
  if (!out.umzugBei50KB) { await Promise.race([v.rest(), sleep(3000)]); out.voll.push(await v.boot()); await v.settled(); }
  out.vollBestand = await v.versions();
  check.check('50 KB frei beim Tausch: Jedes Mal startet ohne Netz vollständig die neue Fassung', out.voll.length >= 2 && out.voll.every((x) => x === 2), J(out.voll));
  check.check('der Umzug kommt ans Ziel, spätestens mit freiem Platz: Nur die neue Fassung liegt da', only(out.vollBestand, 2), J([out.voll.length, out.umzugBei50KB, out.vollBestand]));

  // ---------- Umzug abgerissen, dazu ohne Platz ----------
  set({ v: 3, fest: true });
  const other = await v.ctx.newPage();
  await other.goto(`${base}/404.html`);                  // schon vor dem Tausch offen: hält den Umzug auf
  found = await v.search();
  set({ v: 3, fest: true, all: 0 });
  out.vorUmzug = await v.boot();
  await v.page.evaluate(async () => {
    const next = await caches.open('fableos-next');
    for (const name of ['fableos-core-v1', 'fableos-apps']) {
      const cache = await caches.open(name);
      for (const [i, req] of (await cache.keys()).entries()) {
        if (i % 3 === 0 && !/\/store\/apps\/[^/]+$/.test(req.url)) await cache.delete(req);      // wie moveIn: Hauptdateien bleiben
        else if (i % 3 < 2 && await next.match(req)) await cache.put(req, await next.match(req));
      }
    }
  });
  out.zerrissen = await v.versions();
  await v.rest();
  out.nachAbriss = await v.boot();
  check.check('Umzug mittendrin abgerissen, die festen Caches sind gemischt: Es startet ohne Netz vollständig die neue Fassung',
    found.ergebnis === 'update' && out.vorUmzug === 3 && out.zerrissen['fableos-core-v1'][2] > 0 && out.zerrissen['fableos-core-v1'][3] > 0 && out.nachAbriss === 3, J([out.vorUmzug, out.zerrissen, out.nachAbriss]));
  out.aufgehalten = (await v.search()).ergebnis;
  check.check('solange das alte Fenster offen ist, nennt die Suche es als Grund', out.aufgehalten === 'held', out.aufgehalten);
  await other.close();
  out.danach = await v.boot();
  await v.settled();
  out.fertig = await v.versions();
  check.check('der nächste Aufruf bringt den Umzug zu Ende', out.danach === 3 && !('fableos-next' in out.fertig) && J(Object.keys(out.fertig['fableos-core-v1'])) === '["3"]', J(out.fertig));
  set({ v: 3, fest: true });
  check.check('danach findet die Suche nichts Neues', (await v.search()).ergebnis === 'current');
  await v.close();

  // ---------- Worker beendet, während getauscht und umgezogen wird ----------
  v = await visitor();
  out.beendet = [];
  let at = 1;
  for (const ms of [10, 80, 300, 1200, 1600, 2000, 2500]) {
    at = at % 9 + 1;
    set({ v: at, fest: true });
    await v.start();
    found = await v.search();
    set({ v: at, fest: true, all: 0 });
    const side = await v.ctx.newPage();
    const kill = await v.ctx.newCDPSession(side);
    await kill.send('ServiceWorker.enable');
    const nav = v.page.goto(`${base}/os.html?auto=1`).catch(() => {});
    await sleep(ms);
    await Promise.race([kill.send('ServiceWorker.stopAllWorkers'), sleep(1500)]);
    await Promise.race([nav, sleep(5000)]);
    const mid = Object.keys(await v.versions(v.page).catch(() => ({})));
    await side.close();
    const runs = await v.boot();
    await v.settled();
    out.beendet.push({ ms, soll: at, ist: runs, suche: found.ergebnis, umzugOffen: mid.includes('fableos-next'), bestand: await v.versions() });
  }
  check.check(`Worker zu ${out.beendet.length} Zeitpunkten nach dem Neustart beendet: Danach startet jedes Mal vollständig die neue Fassung`,
    out.beendet.every((x) => x.suche === 'update' && x.ist === x.soll && only(x.bestand, x.soll)), J(out.beendet.map((x) => [x.ms, x.soll, x.ist, x.umzugOffen])));
  await v.close();

  // ---------- Zwei Fenster ----------
  v = await visitor();
  const late = await v.ctx.newPage();
  await late.goto(`${base}/os.html?auto=1`);
  await late.waitForSelector('#dock .dock-item');
  set({ v: 2, fest: true });
  found = await v.search();
  set({ v: 2, fest: true, all: 0 });
  out.fenster = { neu: await v.boot(), alt: await v.runs(late), neuWieder: await v.boot() };
  check.check('ein zweites Fenster war beim Tausch offen: Es lädt weiter vollständig die alte Fassung samt Worker, das neu gestartete die neue',
    out.fenster.neu === 2 && out.fenster.alt === 1 && out.fenster.neuWieder === 2, J(out.fenster));
  await late.close();
  out.fenster.danach = await v.boot();
  await v.settled();
  out.fenster.bestand = await v.versions();
  check.check('ist das alte Fenster zu, zieht das Update um', out.fenster.danach === 2 && only(out.fenster.bestand, 2), J(out.fenster.bestand));
  await v.close();
  return out;
}
