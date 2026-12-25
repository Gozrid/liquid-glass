// Glimmertal · Store-Update mit bestehender Koop-Welt. Zweiter Commit optional (Vorgabe 0.6).
// Danach der Tausch über den Service Worker auf einer nicht lokalen Adresse (3i-tausch-hilfen.mjs, Korrektur S7).
// GLIMMER_3I_NUR=tausch lässt den ersten Teil weg.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [newRef, oldRef = 'beebe47'] = process.argv.slice(2);
if (!newRef) throw new Error('Aufruf: node plan/glimmertal/tests/browser/3i-update.mjs <Zielcommit> [Ausgangscommit]');
const port = Number(process.env.GLIMMER_UPDATE_PORT || 8037);
if (!Number.isSafeInteger(port) || port < 1024 || port > 65535) throw new Error('Ungültiger GLIMMER_UPDATE_PORT');
process.env.GLIMMER_URL = `http://127.0.0.1:${port}`;

const { BASE, ROOT, WHERE, runDir, tally, openProfile, desktop, storeInstall, closeApp, inRegistry, sleep } = await import('../lib.mjs');
const { tausch } = await import('./3i-tausch-hilfen.mjs');
const { WIN, dbg, ses, until, loaded, connect, way, stateIs } = await import('./1i-licht-mess.mjs');
const run = runDir('3i-update');
const check = tally();
const snapshots = fs.mkdtempSync(path.join(os.tmpdir(), 'glimmer-3i-update-'));
const paths = ['assets', 'index.html', 'os.html', '404.html', 'manifest.webmanifest', 'sw.js'];
const appPath = 'assets/js/os/store/apps';
const blockAt = [-2, 20, -4];
const blockId = 'block.plank';
const worldName = 'Hof vor dem Store-Update';
const peers = ['3i-update-a', '3i-update-b'];
const logs = [];
const metrics = { node: process.version, url: BASE, old: null, updated: null, offline: null };
let active = [];
let server;

function checkout(ref) {
  const sha = execFileSync('git', ['rev-parse', '--verify', `${ref}^{commit}`], { cwd: ROOT, encoding: 'utf-8' }).trim();
  const dir = fs.mkdtempSync(path.join(snapshots, 'stand-'));
  const archive = execFileSync('git', ['archive', sha, '--', ...paths], { cwd: ROOT, maxBuffer: 32 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-'], { cwd: dir, input: archive });
  return { sha, dir };
}

const answers = () => fetch(`${BASE}/os.html`, { cache: 'no-store' }).then((res) => res.ok, () => false);
async function serve(snapshot) {
  if (await answers()) throw new Error(`Unter ${BASE} läuft bereits ein Server`);
  // Der HTTP-Cache muss beim Wechsel von zwei lokalen Snapshots erneut beim Server anfragen.
  // Cache Storage des echten Store- und Service-Worker-Laufs bleibt davon unabhängig.
  const source = `
import http.server, os, sys
class Snapshot(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()
os.chdir(sys.argv[2])
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), Snapshot).serve_forever()
`;
  server = spawn('python3', ['-c', source, String(port), snapshot.dir], { stdio: 'ignore' });
  for (let i = 0; i < 50 && !(await answers()) && server.exitCode === null; i++) await sleep(100);
  if (!(await answers())) throw new Error(`Prüfserver konnte nicht starten (${snapshot.sha})`);
}
async function stop() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  await new Promise((resolve) => {
    server.once('exit', resolve);
    server.kill('SIGTERM');
  });
  server = null;
}
process.on('exit', () => server?.kill('SIGKILL'));

async function openProfiles(fresh = false) {
  for (const [i, name] of peers.entries()) active.push(await openProfile(name, { fresh, tag: `${i ? 'B' : 'A'}: ` }));
  await Promise.all(active.map((profile) => desktop(profile.page)));
}
async function closeProfiles(offline = false) {
  const refused = /net::ERR_CONNECTION_REFUSED|net::ERR_INTERNET_DISCONNECTED|net::ERR_FAILED/;
  for (const profile of active) {
    await profile.close();
    logs.push(...profile.logs.filter((entry) => !offline || !refused.test(entry)));
  }
  active = [];
}
const info = (profile) => inRegistry(profile.page, (r) => ({ installed: r.info('glimmer')?.v, catalog: r.entry('glimmer')?.version }));

function packageFiles(snapshot) {
  const apps = path.join(snapshot.dir, appPath);
  const files = ['glimmer.js', ...fs.readdirSync(path.join(apps, 'glimmer'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile()).map((entry) => path.relative(apps, path.join(entry.parentPath, entry.name)))];
  return files.sort().map((file) => [file, createHash('sha256').update(fs.readFileSync(path.join(apps, file))).digest('hex')]);
}

async function cacheStatus(profile, expected) {
  const catalog = await inRegistry(profile.page, (r) => r.files('glimmer').map((url) => new URL(url).pathname.split('/store/apps/')[1]).sort());
  const failures = await profile.page.evaluate(async ([root, files]) => {
    const cache = await caches.open('fableos-apps');
    const failures = [];
    for (const [file, expectedHash] of files) {
      const match = await cache.match(`${root}/${file}`);
      if (!match) { failures.push(`fehlt: ${file}`); continue; }
      const body = await match.arrayBuffer();
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].map((n) => n.toString(16).padStart(2, '0')).join('');
      // Abweichender Inhalt mit Fingerabdruck und Länge, damit sich ein alter Stand von einem abgebrochenen Schreiben unterscheiden lässt
      if (hash !== expectedHash) failures.push(`falscher Inhalt: ${file} (sha256 ${hash.slice(0, 12)}, ${body.byteLength} Byte)`);
    }
    return failures;
  }, [`${BASE}/${appPath}`, expected]);
  return { files: expected.length, catalogMatches: JSON.stringify(catalog) === JSON.stringify(expected.map(([file]) => file)), failures };
}

async function openUpdates(profile) {
  const store = profile.page.locator('.win[data-app="store"]');
  if (!(await profile.page.locator('.win[data-app="store"].is-focused').isVisible())) {
    await profile.page.locator('#dock .dock-item[data-app="store"]').click();
  }
  await store.getByRole('button', { name: /^Updates/ }).click();
  return store;
}

async function update(profile, from, to) {
  let store = await openUpdates(profile);
  const before = await info(profile);
  check.note(`Store vor der Suche: ${JSON.stringify(before)}`);
  if (before.catalog !== to) {
    const system = store.locator('.store-row.is-sys');
    const restart = system.getByRole('button', { name: 'Neu starten', exact: true });
    if (!(await restart.isVisible())) await system.getByRole('button', { name: 'Suchen', exact: true }).click();
    await restart.waitFor({ timeout: 30000 });
    await Promise.all([profile.page.waitForNavigation({ waitUntil: 'domcontentloaded' }), restart.click()]);
    await profile.page.waitForSelector('#dock .dock-item', { timeout: 20000 });
    store = await openUpdates(profile);
  }
  const installed = await info(profile);
  if (!check.check(`Store lädt Katalog ${to}, installierte Fassung bleibt bis zum Update ${from}`,
    installed.catalog === to && installed.installed === from, JSON.stringify(installed))) {
    throw new Error('Der Store hat den Katalogwechsel nicht übernommen');
  }
  const app = store.locator('.store-row').filter({ hasText: 'Glimmertal' });
  check.check(`Store bietet installierter Version ${from} das Update auf ${to} an`,
    (await app.textContent()).includes(`Version ${from} → ${to}`), JSON.stringify(installed));
  await app.getByRole('button', { name: 'Aktualisieren', exact: true }).click();
  // Von hier aus abfragen: waitForFunction wartet eine asynchrone Bedingung nicht ab (ihr Versprechen gilt sofort als wahr).
  // Der Store trägt die neue Fassung erst ein, wenn alle Dateien geladen und in den Offline-Cache geschrieben sind.
  const deadline = Date.now() + 30000;
  while ((await inRegistry(profile.page, (r) => r.info('glimmer')?.v ?? null)) !== to) {
    if (Date.now() > deadline) throw new Error(`Das Update auf ${to} wurde nicht abgeschlossen`);
    await sleep(50);
  }
}

async function backToStart(profile) {
  await profile.page.keyboard.press('Escape');
  await profile.page.locator(`${WIN} .glim-panel button[data-act="menu"]`).click();
  const atMenu = await stateIs(profile, 'menu');
  if (!atMenu) throw new Error('Wechsel aus der Partie ins Startmenü fehlgeschlagen');
  await ses(profile, (s) => s.settled());
}

let offline = false;
async function koop(old, next) {
  const fromSnapshot = (snapshot, file) => import(pathToFileURL(path.join(snapshot.dir, appPath, 'glimmer', file)).href);
  const oldVersion = await fromSnapshot(old, 'versions.js');
  const nextVersion = await fromSnapshot(next, 'versions.js');
  const from = oldVersion.VERSIONS.app, to = nextVersion.VERSIONS.app;
  const oldCatalog = await fromSnapshot(old, 'content/catalog.js');
  const nextCatalog = await fromSnapshot(next, 'content/catalog.js');
  const expectedRegions = (nextCatalog.REGIONS ?? []).map(({ place }) => place.id);
  // Ab 0.95 trägt nicht jedes Gebiet ein gleichnamiges Kapitel (Himmelsinseln: finale, folgejahr). Erwartet werden alle Kapitel
  // des Katalogs, die Gebiete werden über Anker und Ursprung geprüft.
  const expectedChapters = Object.keys(nextCatalog.STORY_CHAPTERS ?? {});
  metrics.old = { sha: old.sha, version: from, content: oldCatalog.WORLD.content };
  metrics.updated = { sha: next.sha, version: to, content: nextCatalog.WORLD.content, expectedRegions, expectedChapters };
  await serve(old);
  await openProfiles(true);
  for (const profile of active) {
    check.check(`Version ${from} im leeren Profil aus dem lokalen Store installiert`,
      await storeInstall(profile.page) && (await info(profile)).installed === from);
  }
  let [a, b] = active;
  const oldCache = await cacheStatus(a, packageFiles(old));
  metrics.old.cache = oldCache;
  check.check(`${from}: Store-Dateiliste und alle Cache-Inhalte stimmen mit dem Ausgangsstand überein`,
    oldCache.catalogMatches && !oldCache.failures.length, JSON.stringify(oldCache));
  await a.page.click(way('open'));
  await a.page.fill(`${WIN} [data-field="world-name"]`, worldName);
  await a.page.click(`${WIN} [data-act="create"]`);
  await b.page.click(way('join'));
  const initialLink = await connect(a, b);
  check.check(`${from}: neue Welt über die Lobby zu zweit eröffnet`, initialLink.ok);
  await Promise.all([loaded(a), loaded(b)]);
  await dbg(b, (d, [pos, id]) => d.request('block.set', { pos, blockId: id }), [blockAt, blockId]);
  const edited = await until(a, (d, [pos, id]) => d.block(...pos) === id && d.sim.readState(), [blockAt, blockId]);
  if (!edited) throw new Error(`${from}: gesetzte Planke wurde nicht übernommen`);
  const content = edited.records.world?.info?.content;
  metrics.old.world = { id: edited.worldId, rev: edited.rev, blockAt, blockId, content, placeKeys: edited.places.map((p) => p.place.id) };
  check.check(`${from}: neue Welt hat den Inhaltsstand des Ausgangspakets`, content === metrics.old.content);
  check.check(`${from}: erzeugte Welt enthält die bestätigte Änderung`, edited.blockEdits.some((e) => e.blockId === blockId && e.pos.join() === blockAt.join()));
  await a.shot(path.join(run.dir, `01-welt-in-${from}.png`));
  await backToStart(b);
  await backToStart(a);
  for (const profile of active) await closeApp(profile.page);
  await closeProfiles();

  await stop();
  await serve(next);
  await openProfiles();
  for (const profile of active) await update(profile, from, to);
  [a, b] = active;
  const expected = packageFiles(next);
  metrics.updated.caches = await Promise.all(active.map((p) => cacheStatus(p, expected)));
  check.check(`${to}: alle Paketdateien sind in beiden Profilen offline bytegenau vorhanden`,
    metrics.updated.caches.every((x) => x.catalogMatches && !x.failures.length), JSON.stringify(metrics.updated.caches));
  await a.shot(path.join(run.dir, '02-store-aktualisiert.png'));
  await closeProfiles();

  await stop();
  offline = true;
  check.check('Server ist vor dem Neustart vollständig beendet', !(await answers()));
  await openProfiles();
  [a, b] = active;
  for (const profile of active) {
    check.check(`${to}: offline aus installiertem Store-Eintrag gestartet`,
      !(await storeInstall(profile.page)) && (await info(profile)).installed === to);
  }
  const offlineCaches = await Promise.all(active.map((p) => cacheStatus(p, expected)));
  metrics.updated.offlineCaches = offlineCaches;
  check.check(`${to}: vollständiger und bytegenauer Cache bleibt in beiden Profilen über den Offline-Neustart erhalten`,
    offlineCaches.every((x) => x.catalogMatches && !x.failures.length), JSON.stringify(offlineCaches));
  const saved = a.page.locator(`${WIN} .glim-world[data-world="${edited.worldId}"]`);
  check.check(`${to}: Welt mit identischer Kennung und Name in der Weltliste`, (await saved.locator('b').textContent()) === worldName);
  await saved.locator('[data-act="open-world"]').click();
  await b.page.click(way('join'));
  const offlineLink = await connect(a, b);
  check.check(`${to}: bereits gespeicherte Welt ohne Server zu zweit eröffnet`, offlineLink.ok);
  const render = await Promise.all([loaded(a), loaded(b)]);
  metrics.offline = { link: offlineLink, render, worlds: [] };
  check.check(`${to}: beide Renderer laden den Mesh-Worker ohne Server`,
    render.every((r) => r?.mode === 'worker' && r.triangles > 1000));
  for (const profile of active) {
    const world = await until(profile, (d, [pos, content]) => {
      const st = d.sim.readState();
      if (st.records.world?.info?.content !== content) return null;
      const anchors = d.world.anchors();
      return {
        id: st.worldId, rev: st.rev, seed: st.seed, content, block: d.block(...pos),
        savedPlaces: st.places.map(({ place }) => place.id),
        villageAnchors: anchors.filter((anchor) => anchor.placeId === 'lindhain').map((anchor) => anchor.id),
        anchoredPlaces: [...new Set(anchors.map(({ placeId }) => placeId))].sort(),
        chapters: Object.keys(st.records.story ?? {}),
        storyPlace: st.records.storyPlace ?? {},
      };
    }, [blockAt, metrics.updated.content]);
    metrics.offline.worlds.push(world);
    check.check(`${to}: alte Welt auf Inhaltsstand ${metrics.updated.content} gebracht`, world?.content === metrics.updated.content);
    if (expectedRegions.length) {
      check.check(`${to}: alle neuen Kapitel, Anker und Ortsursprünge liegen in der Offline-Partie vor`,
        expectedChapters.every((id) => world?.chapters.includes(id))
        && expectedRegions.every((id) => world?.anchoredPlaces.includes(id) && Array.isArray(world.storyPlace[id]?.origin)), JSON.stringify(world?.chapters));
    }
    check.check(`${to}: alte Welt samt Saatwert und bestätigter Blockänderung erhalten`,
      world?.id === edited.worldId && world.seed === edited.seed && world.rev >= edited.rev && world.block === blockId, JSON.stringify(world));
    check.check(`${to}: Dorf erscheint in der Spielwelt und die gespeicherten Orte bleiben erhalten`,
      world?.villageAnchors.includes('door.hedda') && JSON.stringify(world.savedPlaces) === JSON.stringify(metrics.old.world.placeKeys));
  }
  await a.shot(path.join(run.dir, `03-welt-in-${to}-offline.png`));
}
try {
  const old = checkout(oldRef);
  const next = checkout(newRef);
  metrics.old = { sha: old.sha };
  metrics.updated = { sha: next.sha };
  if (process.env.GLIMMER_3I_NUR !== 'tausch') await koop(old, next);
  const swap = await tausch({ old, next, check, shot: (page, name) => page.screenshot({ path: path.join(run.dir, name) }) });
  metrics.tausch = swap.metrics;
  logs.push(...swap.logs);
} catch (err) {
  check.check('Prüfung ohne Abbruch', false, err.stack || String(err));
  for (const [i, profile] of active.entries()) await profile.shot(path.join(run.dir, `abbruch-${i}.png`));
} finally {
  await closeProfiles(offline);
  await stop();
  fs.rmSync(snapshots, { recursive: true, force: true });
}
const failures = check.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'),
  `GLIMMER_UPDATE_PORT=${port} node plan/glimmertal/tests/browser/3i-update.mjs ${metrics.updated?.sha || newRef} ${metrics.old?.sha || oldRef}\nArbeitskopie: ${WHERE}\n${check.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exitCode = failures ? 1 : 0;
