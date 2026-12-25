// sw.js — Service Worker von fableOS: macht die Seite offline nutzbar und hält sie aktuell.
//
// · Beim Installieren folgt er von den Einstiegsseiten aus allen <script>/<link>-Verweisen und
//   import-Anweisungen und legt alles in den Cache – ohne Dateiliste, die jemand pflegen müsste.
// · Danach antwortet er aus dem Cache und prüft im Hintergrund, ob sich etwas geändert hat. Wenn ja,
//   lädt er alles neu und meldet der Seite „Update bereit“ (Systemeinstellungen → Softwareupdate).
// · Store-Apps liegen in einem eigenen Cache, den die Seite beim Installieren einer App füllt.
// · Ein Update kommt ganz oder gar nicht: Kern und Apps sammeln sich vollständig in `fableos-next`, zuletzt kommt die
//   Fertigmarke dazu. Bricht das Laden ab, bleibt der Bestand.
// · Der Tausch legt beim nächsten Seitenaufruf nur eine Marke um: Ab dann kommt jede Datei aus `fableos-next`. Fenster, die
//   schon vorher offen waren, lesen weiter den alten Bestand. Ist keines mehr davon übrig, zieht das Update in die beiden
//   festen Caches um. Reißt der Umzug ab oder fehlt ihm Platz, gilt weiter `fableos-next`, und er wird später wiederholt.

const CORE = 'fableos-core-v1';
const APPS = 'fableos-apps';
const NEXT = 'fableos-next';   // das nächste Update, vom Laden bis zum Umzug in die beiden festen Caches
const SCOPE = self.registration.scope;
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);
const ENTRIES = ['./', 'index.html', 'os.html', '404.html', 'manifest.webmanifest',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png', 'assets/icons/apple-touch-icon.png',
  'assets/js/core/forge.js', 'assets/js/core/patch.js'];
const START = new URL('os.html', SCOPE).href;
const READY = new URL('fertig', SCOPE).href;       // Marke in NEXT: alles da, { gone: weggefallene Adressen }
const SWAP = new URL('tausch', SCOPE).href;        // Marke in NEXT: Das Update gilt, { gone, old: Kennungen der Fenster und Worker, die noch die alte Fassung nutzen }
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
 * Lädt alles, was von `start` aus erreichbar ist, frisch in einen Cache und lässt aus, was schon in `seen` steht.
 * → { missing: Adressen, die es nicht gibt (404), named: Adressen, auf die eine geladene Datei verweist }
 * strict: jeder andere Fehler bricht ab. Sonst zählt der Rest trotzdem (erste Installation).
 */
async function crawl(cache, start, { strict = false, seen = new Set() } = {}) {
  const missing = [];
  const named = new Set();
  let queue = [...start];
  while (queue.length) {
    const batch = [...new Set(queue)].filter((u) => !seen.has(u)).slice(0, 8);
    queue = queue.filter((u) => !batch.includes(u) && !seen.has(u));
    await Promise.all(batch.map(async (url) => {
      seen.add(url);
      try {
        const res = await fetch(url, { cache: 'no-cache' });
        if (res.status === 404) { missing.push(url); return; }
        if (!res.ok || res.redirected && !res.url.startsWith(SCOPE)) throw new Error(`${url}: ${res.status}`);
        await cache.put(url, res.clone());
        const type = res.headers.get('content-type') || '';
        if (/html|javascript/.test(type)) for (const ref of links(await res.text(), url, type, isApp(url))) { named.add(ref); queue.push(ref); }
      } catch (err) {
        if (strict) throw err;
      }
    }));
  }
  return { missing, named };
}

const tell = async (msg) => { for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(msg); };
const keyOf = (url) => { const u = new URL(url); u.search = ''; u.hash = ''; return u.href; };
/** Liest die Antwort ganz aus, ohne Kopie: Eine ungelesene hält gelöschte Einträge und damit deren Platz fest. */
const body = async (res) => new Uint8Array(await res.arrayBuffer());
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const urlsIn = async (name) => (await (await caches.open(name)).keys()).map((req) => req.url);
/** Der feste Cache einer Adresse: Kern oder Apps. */
const stockOf = (key) => caches.open(isApp(key) ? APPS : CORE);
/** Die umgelegte Marke { gone, old }, solange das Update aus NEXT gilt, sonst null. Legt NEXT nicht an. */
const turned = async () => (await caches.match(SWAP, { cacheName: NEXT }))?.json() ?? null;
/** Eine Datei aus dem gültigen Bestand. Mit `turn` aus dem Update, das noch in NEXT liegt, sonst aus den festen Caches. */
async function stock(key, turn = null) {
  if (turn) {
    const hit = await caches.match(key, { cacheName: NEXT });
    if (hit || turn.gone.includes(key)) return hit;
  }
  return (await stockOf(key)).match(key);
}
const entries = () => ENTRIES.map((u) => new URL(u, SCOPE).href);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    // Löst dieser Worker einen anderen ab, bleibt dessen Bestand unberührt: Neues kommt nur über Suche und Tausch hinein.
    // Der frühere Worker kann ein Update halb eingespielt haben, deshalb folgt beim nächsten Seitenaufruf eine volle Suche.
    const core = await caches.open(CORE);
    if (!self.registration.active || !(await stock(START, await turned()))) await crawl(core, entries());
    else if (!LOCAL) await core.put(OPEN, new Response('')).catch(() => {});      // kein Platz: Dann stößt eine geänderte Datei die Suche an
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
let turning = null;
let due = true;                // Umzug noch zu versuchen. Fehlt der Platz, erst wieder mit dem nächsten Start des Workers
let last = 0;                  // Zeitpunkt der letzten Anfrage
const checked = new Map();     // Adresse → Zeitpunkt der letzten Prüfung
const before = new Map();      // Fenster und Worker, die mit dem alten Bestand begannen: Kennung → solange ein Fenster noch entsteht, der Zeitpunkt, sonst 0
/** Suche, Tausch und Umzug laufen nie gleichzeitig, auch nicht in zwei Workern, die sich gerade ablösen. */
const alone = (fn, opts = {}) => navigator.locks.request('fableos-bestand', opts, fn);
const everyone = async () => (await self.clients.matchAll({ type: 'all', includeUncontrolled: true })).map((c) => c.id);

/** Wartet, bis eine Sekunde lang nichts geladen wurde: Viele Änderungen am Cache lassen in Chromium sonst einzelne Module scheitern. */
const calm = async () => { while (Date.now() - last < 1000) await new Promise((ok) => { setTimeout(ok, 200); }); };

/** Das fertig geladene Update (Cache mit Marke) oder null. */
async function prepared() {
  if (!(await caches.has(NEXT))) return null;
  const next = await caches.open(NEXT);
  return (await next.match(READY)) ? next : null;
}

/** Der Tausch: Ein einziger Eintrag macht das fertige Update gültig. Scheitert er, gilt der alte Bestand ganz weiter. */
function turnOver() {
  turning ||= alone(async (free) => {
    const next = free && await prepared();
    if (!next || await turned()) return;
    const { gone } = await (await next.match(READY)).json();
    const old = [...new Set([...await everyone(), ...before.keys()])];
    await next.put(SWAP, new Response(JSON.stringify({ gone, old })));
  }, { ifAvailable: true })
    .catch((err) => console.warn('Der Tausch wird beim nächsten Aufruf wiederholt.', err))
    .finally(() => { turning = null; });
  return turning;
}

/**
 * Bringt das gültige Update aus NEXT in die festen Caches und löscht NEXT. Bis dahin liest niemand die festen Caches,
 * ein Abbruch schadet also nicht. Nur unter `alone` aufrufen. → false: Ein Fenster nutzt noch die alte Fassung
 */
async function moveIn() {
  const turn = await turned();
  if (!turn) return true;
  const here = new Set(await everyone());
  if (turn.old.some((id) => here.has(id)) || [...before].some(([id, since]) => here.has(id) || Date.now() - since < 30000)) return false;
  const next = await caches.open(NEXT);
  const apps = await caches.open(APPS);
  const fresh = (await urlsIn(NEXT)).filter((url) => url !== READY && url !== SWAP);
  const mainOf = (url) => new URL(`assets/js/os/store/apps/${appOf(url)}.js`, SCOPE).href;
  const mains = new Set(fresh.filter((url) => isApp(url) && url === mainOf(url)));
  // Wurde eine App seit der Suche entfernt, kommt sie nicht über das Update zurück
  const removed = async (url) => isApp(url) && mains.has(mainOf(url)) && !(await apps.keys(mainOf(url))).length;
  // Erst alles Alte löschen, damit der Platz auch bei vollem Speicher reicht. Hauptdateien bleiben: An ihnen hängt, was installiert ist.
  // Auch schon Umgezogenes geht noch einmal: Chromium rechnet die Belegung eines Caches nur neu, wenn sich darin etwas ändert.
  const parts = fresh.filter((url) => !mains.has(url));
  for (const url of [...turn.gone, ...parts]) {
    await calm();
    await (await stockOf(url)).delete(url);
  }
  for (const url of [...mains, ...parts]) {
    await calm();
    if (!(await removed(url))) await (await stockOf(url)).put(url, await next.match(url));
  }
  await caches.delete(NEXT);
  return true;
}

/** Ist noch ein Fenster offen, das mit der alten Fassung begann? Sonst wartet der Umzug nur auf eines, das gerade entsteht. */
async function heldUp() {
  const here = new Set(await everyone());
  return ((await turned())?.old ?? []).some((id) => here.has(id));
}

/** Fehlt eine Datei (404), die der neue Store-Katalog noch nennt? */
async function listed(next, url) {
  if (!isApp(url)) return false;
  const rel = url.split('/store/apps/')[1];
  const id = appOf(url);
  const quoted = (text) => new RegExp(`['"]${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`);
  const pattern = rel === `${id}.js` ? new RegExp(`\\bid:\\s*${quoted(id).source}`) : quoted(rel);
  for (const req of await next.keys()) if (req.url.includes('/store/catalog') && pattern.test(await (await next.match(req)).text())) return true;
  return false;
}

/**
 * Lädt Kern und Apps vollständig nach NEXT und vergleicht sie mit dem Bestand, ohne ihn anzufassen.
 * → 'update-ready' (liegt zum Tausch bereit) · 'up-to-date' · 'check-failed' (abgebrochen, der Bestand bleibt)
 *   · 'check-held' (ein noch offenes Fenster der alten Fassung hält das letzte Update auf)
 */
function checkAll() {
  checking ||= alone(async () => {
    try {
      if (!(await moveIn())) return await heldUp() ? 'check-held' : 'check-failed';    // NEXT gilt noch und wird gebraucht
    } catch (err) {
      console.warn('Das letzte Update ist noch nicht umgezogen.', err);
      return 'check-failed';
    }
    try {
      await caches.delete(NEXT);                       // samt Marke: Ab jetzt tauscht niemand mehr etwas Halbes ein
      const next = await caches.open(NEXT);
      const seen = new Set();
      const main = await crawl(next, [...entries(), ...await urlsIn(APPS)], { strict: true, seen });
      // Was die neue Fassung selbst nennt, muss da sein. Sonst ist sie noch nicht vollständig veröffentlicht.
      for (const url of main.missing) {
        if (main.named.has(url) || entries().includes(url) || await listed(next, url)) throw new Error(`${url} fehlt auf dem Server.`);
      }
      // Kerndateien, die erst im Betrieb dazukamen, gehören auch zur Fassung
      const rest = await crawl(next, (await urlsIn(CORE)).filter((url) => url !== OPEN), { strict: true, seen });
      const gone = [];
      for (const url of [...main.missing, ...rest.missing]) if (await stock(url)) gone.push(url);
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
      return changed ? 'update-ready' : 'up-to-date';
    } catch (err) {
      console.warn('Update abgebrochen, der bisherige Stand bleibt.', err);
      await caches.delete(NEXT).catch(() => {});
      return 'check-failed';
    }
  }).finally(() => { checking = null; });
  return checking;
}

/** Volle Suche ohne Zutun: Die Seite erfährt nur, was sich ändert. */
async function lookout() {
  const type = await checkAll();
  if (type !== 'up-to-date') await tell({ type });
}

/** Prüft eine einzelne Datei im Hintergrund (höchstens einmal pro Minute). */
async function revalidate(key, turn) {
  if (checking || Date.now() - (checked.get(key) || 0) < 60000) return;
  checked.set(key, Date.now());
  try {
    const res = await fetch(key, { cache: 'no-cache' });
    const cached = res.ok && await stock(key, turn);      // erst jetzt: Ohne Netz bliebe die Antwort ungelesen (siehe body)
    if (!cached) return;
    const now = await body(res);
    if (same(now, await body(cached))) return;
    const waiting = await (await prepared())?.match(key);
    if (waiting && same(now, await body(waiting))) return;       // liegt schon zum Tausch bereit
    await lookout();
  } catch {
    checked.delete(key);        // offline – beim nächsten Abruf wieder versuchen
  }
}

/**
 * Welche Fassung bekommt diese Anfrage? → die Marke (Update aus NEXT) oder null (feste Caches)
 * Wer vor dem Tausch geladen wurde, bleibt samt später gestarteten Workern bei der alten.
 */
async function sideOf(e) {
  const nav = e.request.mode === 'navigate';
  const born = e.resultingClientId;      // das neue Fenster, der neue Rahmen oder Worker hinter dieser Anfrage
  // Ein eingebetteter Rahmen ist kein Neustart: Er darf einer laufenden App nicht die Dateien wechseln.
  const top = nav && e.request.destination !== 'iframe';
  if (top) await turnOver();
  if (!nav && before.has(e.clientId)) before.set(e.clientId, 0);
  if (born) before.set(born, top ? Date.now() : 0);
  let turn = await turned();
  if (turn && (turn.old.includes(nav ? born : e.clientId) || !nav && before.has(e.clientId))) turn = null;
  if (turn && born) before.delete(born);
  if (turn && !nav && due) {
    due = false;
    e.waitUntil(alone(moveIn).then(() => { due = true; }).catch((err) => console.warn('Das Update zieht später um.', err)));
  }
  return turn;
}

async function respond(e) {
  const key = keyOf(e.request.url);
  const nav = e.request.mode === 'navigate';
  last = Date.now();
  const turn = await sideOf(e);
  if (nav && e.request.destination !== 'iframe' && !checking && await stock(OPEN)) e.waitUntil(lookout());
  if (LOCAL) {
    // Entwicklung: immer frisch vom Server, der Cache springt nur ohne Server ein
    try {
      const res = await fetch(e.request);
      if (res.ok) {
        (await stockOf(key)).put(key, res.clone());
        if (turn && await caches.has(NEXT)) (await caches.open(NEXT)).put(key, res.clone());
      }
      return res;
    } catch {
      return (await stock(key, turn)) || Response.error();
    }
  }
  const hit = await stock(key, turn);
  if (hit) {
    e.waitUntil(revalidate(key, turn));
    return hit;
  }
  try {
    const res = await fetch(e.request);
    if (res.ok && res.type === 'basic') (await stockOf(key)).put(key, res.clone());
    return res;
  } catch {
    if (nav) return (await stock(START, turn)) || Response.error();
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
