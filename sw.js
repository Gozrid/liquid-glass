// sw.js — Service Worker von fableOS: macht die Seite offline nutzbar und hält sie aktuell.
//
// · Beim Installieren folgt er von den Einstiegsseiten aus allen <script>/<link>-Verweisen und
//   import-Anweisungen und legt alles in den Cache – ohne Dateiliste, die jemand pflegen müsste.
// · Danach antwortet er aus dem Cache und prüft im Hintergrund, ob sich etwas geändert hat. Wenn ja,
//   lädt er alles neu und meldet der Seite „Update bereit“ (Systemeinstellungen → Softwareupdate).
// · Store-Apps liegen in einem eigenen Cache, den die Seite beim Installieren einer App füllt.
// · Ein Update kommt ganz oder gar nicht: Kern und Apps sammeln sich vollständig in `fableos-next`, zuletzt kommt die
//   Fertigmarke dazu. Erst der nächste Seitenaufruf tauscht alles gemeinsam ein. Bricht das Laden ab, bleibt der Bestand.

const CORE = 'fableos-core-v1';
const APPS = 'fableos-apps';
const NEXT = 'fableos-next';   // das nächste Update, bis es vollständig ist und eingetauscht wird
const SCOPE = self.registration.scope;
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);
const ENTRIES = ['./', 'index.html', 'os.html', '404.html', 'manifest.webmanifest',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png', 'assets/icons/apple-touch-icon.png',
  'assets/js/core/forge.js', 'assets/js/core/patch.js'];
const START = new URL('os.html', SCOPE).href;
const READY = new URL('fertig', SCOPE).href;       // Marke in NEXT: alles da, { gone: weggefallene Adressen }
const SWAP = new URL('tausch', SCOPE).href;        // Marke in NEXT: der Tausch hat begonnen
const OPEN = new URL('pruefung', SCOPE).href;      // Marke in CORE: Der Bestand stammt von einem früheren Worker, eine volle Suche steht aus
const isApp = (url) => url.includes('/store/apps/');
/** Zu welcher Store-App eine Adresse gehört: …/store/apps/<id>.js und …/store/apps/<id>/… → <id> */
const appOf = (url) => url.split('/store/apps/')[1]?.split('/')[0].replace(/\.js$/, '');

/**
 * Verweise auf weitere eigene Dateien in HTML bzw. JavaScript finden. withApps lässt auch Adressen von Store-Apps zu:
 * nur für Dateien, die selbst zu einer App gehören, sonst lüde der Kern jede App mit.
 */
function links(text, base, type, withApps = false) {
  const out = [];
  const add = (ref, only = () => true) => {
    try {
      const url = new URL(ref, base);
      url.hash = '';
      url.search = '';
      if (url.href.startsWith(SCOPE) && (withApps || !isApp(url.href)) && only(url.href)) out.push(url.href);
    } catch { /* keine Adresse */ }
  };
  if (type.includes('html')) for (const m of text.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"#?]+)"/g)) add(m[1]);
  else if (type.includes('javascript')) for (const m of text.matchAll(/(?:^|[\s;])(?:import|export)\b[^'"`;]*?['"](\.{1,2}\/[^'"]+)['"]/g)) add(m[1]);
  // Worker einer App hängen an new URL('./…', import.meta.url). Verweise auf andere Apps zählen dabei nicht.
  if (withApps) for (const m of text.matchAll(/\bnew URL\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*,\s*import\.meta\.url/g)) add(m[1], (url) => appOf(url) === appOf(base));
  return out;
}

/**
 * Lädt alles, was von `start` aus erreichbar ist, frisch in einen Cache. → Adressen, die es nicht mehr gibt (404)
 * strict: jeder andere Fehler bricht ab. Sonst zählt der Rest trotzdem (erste Installation).
 */
async function crawl(cache, start, strict = false) {
  const seen = new Set();
  const gone = [];
  let queue = [...start];
  while (queue.length) {
    const batch = [...new Set(queue)].filter((u) => !seen.has(u)).slice(0, 8);
    queue = queue.filter((u) => !batch.includes(u) && !seen.has(u));
    await Promise.all(batch.map(async (url) => {
      seen.add(url);
      try {
        const res = await fetch(url, { cache: 'no-cache' });
        if (res.status === 404) { gone.push(url); return; }
        if (!res.ok || res.redirected && !res.url.startsWith(SCOPE)) throw new Error(`${url}: ${res.status}`);
        await cache.put(url, res.clone());
        const type = res.headers.get('content-type') || '';
        if (/html|javascript/.test(type)) queue.push(...links(await res.text(), url, type, isApp(url)));
      } catch (err) {
        if (strict) throw err;
      }
    }));
  }
  return gone;
}

const tell = async (msg) => { for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(msg); };
const keyOf = (url) => { const u = new URL(url); u.search = ''; u.hash = ''; return u.href; };
const body = async (res) => new Uint8Array(await res.clone().arrayBuffer());
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
/** Der gültige Bestand: Kern oder Apps, nie das unfertige Update. */
const stockOf = (key) => caches.open(isApp(key) ? APPS : CORE);
const stock = async (key) => (await stockOf(key)).match(key);
const entries = () => ENTRIES.map((u) => new URL(u, SCOPE).href);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    // Löst dieser Worker einen anderen ab, bleibt dessen Bestand unberührt: Neues kommt nur über Suche und Tausch hinein.
    // Der frühere Worker kann ein Update halb eingespielt haben, deshalb folgt beim nächsten Seitenaufruf eine volle Suche.
    const core = await caches.open(CORE);
    if (!self.registration.active || !(await core.match(START))) await crawl(core, entries());
    else if (!LOCAL) await core.put(OPEN, new Response(''));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (![CORE, APPS, NEXT].includes(name)) await caches.delete(name);
    await self.clients.claim();
    await tell({ type: 'offline-ready' });
  })());
});

// ---------- Aktualität ----------
let checking = null;
let swapping = null;
const checked = new Map();     // Adresse → Zeitpunkt der letzten Prüfung

/** Das fertig geladene Update (Cache mit Marke) oder null. */
async function prepared(mark = READY) {
  if (!(await caches.has(NEXT))) return null;
  const next = await caches.open(NEXT);
  return (await next.match(mark)) ? next : null;
}

/** Tauscht ein fertiges Update ein. Reißt der Tausch ab, steht die Marke noch, und der nächste Aufruf wiederholt ihn. */
function swap() {
  swapping ||= (async () => {
    const next = await prepared();
    if (!next) return;
    await next.put(SWAP, new Response(''));
    const { gone } = await (await next.match(READY)).json();
    const apps = new Set((await (await caches.open(APPS)).keys()).map((req) => req.url));
    const fresh = (await next.keys()).map((req) => req.url).filter((url) => url !== READY && url !== SWAP);
    // Wurde eine App seit der Suche entfernt, kommt sie nicht über das Update zurück
    const removed = new Set(fresh.filter((url) => url.endsWith(`/store/apps/${appOf(url)}.js`) && !apps.has(url)).map(appOf));
    await Promise.all(fresh.filter((url) => !isApp(url) || !removed.has(appOf(url)))
      .map(async (url) => (await stockOf(url)).put(url, await next.match(url))));
    for (const url of gone) await (await stockOf(url)).delete(url);
    await caches.delete(NEXT);
  })().finally(() => { swapping = null; });
  return swapping;
}

/**
 * Lädt Kern und Apps vollständig nach NEXT und vergleicht sie mit dem Bestand, ohne ihn anzufassen.
 * → 'update-ready' (liegt zum Tausch bereit) · 'up-to-date' · 'check-failed' (abgebrochen, der Bestand bleibt)
 */
function checkAll() {
  checking ||= (async () => {
    try {
      await swapping;
      if (await prepared(SWAP)) await swap();          // ein abgerissener Tausch wird erst zu Ende gebracht
    } catch { return 'check-failed'; }
    try {
      await caches.delete(NEXT);                       // samt Marke: Ab jetzt tauscht niemand mehr etwas Halbes ein
      const next = await caches.open(NEXT);
      const known = (await (await caches.open(APPS)).keys()).map((req) => req.url);
      const missing = await crawl(next, [...entries(), ...known], true);
      if (missing.includes(START)) throw new Error('Unter der Adresse liegt kein fableOS.');
      const gone = [];
      for (const url of missing) if (await stock(url)) gone.push(url);
      let changed = gone.length > 0;
      for (const { url } of await next.keys()) {
        if (changed) break;
        const [neu, alt] = await Promise.all([next.match(url), stock(url)]);
        changed = !alt || !same(await body(neu), await body(alt));
      }
      if (changed) {
        await next.put(READY, new Response(JSON.stringify({ gone })));
        if (!(await prepared())) throw new Error('Der Zwischenspeicher wurde geleert.');
      } else await caches.delete(NEXT);
      await (await caches.open(CORE)).delete(OPEN);
      if (!changed) return 'up-to-date';
      return 'update-ready';
    } catch (err) {
      console.warn('Update abgebrochen, der bisherige Stand bleibt.', err);
      await caches.delete(NEXT).catch(() => {});
      return 'check-failed';
    }
  })().finally(() => { checking = null; });
  return checking;
}

/** Volle Suche ohne Zutun: Die Seite erfährt nur, was sich ändert. */
async function lookout() {
  const type = await checkAll();
  if (type !== 'up-to-date') await tell({ type });
}

/** Prüft eine einzelne Datei im Hintergrund (höchstens einmal pro Minute). */
async function revalidate(key) {
  if (checking || Date.now() - (checked.get(key) || 0) < 60000) return;
  checked.set(key, Date.now());
  try {
    const cached = await stock(key);
    const res = await fetch(key, { cache: 'no-cache' });
    if (!cached || !res.ok) return;
    const now = await body(res);
    if (same(now, await body(cached))) return;
    const waiting = await (await prepared())?.match(key);
    if (waiting && same(now, await body(waiting))) return;       // liegt schon zum Tausch bereit
    await lookout();
  } catch {
    checked.delete(key);        // offline – beim nächsten Abruf wieder versuchen
  }
}

async function respond(e) {
  const key = keyOf(e.request.url);
  // Ein eingebetteter Rahmen ist kein Neustart: Er darf einer laufenden App nicht die Dateien wechseln.
  if (e.request.mode === 'navigate' && e.request.destination !== 'iframe' && !checking) {
    await swap().catch((err) => console.warn('Der Tausch wird beim nächsten Aufruf wiederholt.', err));
    if (await stock(OPEN)) e.waitUntil(lookout());
  }
  if (LOCAL) {
    // Entwicklung: immer frisch vom Server, der Cache springt nur ohne Server ein
    try {
      const res = await fetch(e.request);
      if (res.ok) (await stockOf(key)).put(key, res.clone());
      return res;
    } catch {
      return (await stock(key)) || Response.error();
    }
  }
  const hit = await stock(key);
  if (hit) {
    e.waitUntil(revalidate(key));
    return hit;
  }
  try {
    const res = await fetch(e.request);
    if (res.ok && res.type === 'basic') (await stockOf(key)).put(key, res.clone());
    return res;
  } catch {
    if (e.request.mode === 'navigate') return (await stock(START)) || Response.error();
    return Response.error();
  }
}

self.addEventListener('fetch', (e) => {
  const url = e.request.url;
  if (e.request.method !== 'GET' || !url.startsWith(SCOPE) || e.request.headers.has('range')) return;
  e.respondWith(respond(e));
});

self.addEventListener('message', (e) => {
  if (e.data?.type !== 'check') return;
  e.waitUntil(checkAll().then((type) => tell({ type })));
});

// Klick auf eine System-Mitteilung holt fableOS nach vorn
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (list.length) return list[0].focus();
    return self.clients.openWindow(new URL('os.html', SCOPE).href);
  })());
});
