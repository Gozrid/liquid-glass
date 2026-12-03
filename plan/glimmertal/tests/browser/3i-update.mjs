// Glimmertal 3I · Echtes Store-Update 0.6 → 0.7 mit bestehender Koop-Welt.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';

const newRef = process.argv[2];
if (!newRef) throw new Error('Aufruf: node plan/glimmertal/tests/browser/3i-update.mjs <Commit der Version 0.7>');
const port = Number(process.env.GLIMMER_UPDATE_PORT || 8037);
if (!Number.isSafeInteger(port) || port < 1024 || port > 65535) throw new Error('Ungültiger GLIMMER_UPDATE_PORT');
process.env.GLIMMER_URL = `http://127.0.0.1:${port}`;

const { BASE, ROOT, WHERE, runDir, tally, openProfile, desktop, storeInstall, closeApp, inRegistry, sleep } = await import('../lib.mjs');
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
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await match.arrayBuffer()));
      if ([...hash].map((n) => n.toString(16).padStart(2, '0')).join('') !== expectedHash) failures.push(`falscher Inhalt: ${file}`);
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

async function update(profile) {
  let store = await openUpdates(profile);
  const before = await info(profile);
  check.note(`Store vor der Suche: ${JSON.stringify(before)}`);
  if (before.catalog !== '0.7') {
    const system = store.locator('.store-row.is-sys');
    const restart = system.getByRole('button', { name: 'Neu starten', exact: true });
    if (!(await restart.isVisible())) await system.getByRole('button', { name: 'Suchen', exact: true }).click();
    await restart.waitFor({ timeout: 30000 });
    await Promise.all([profile.page.waitForNavigation({ waitUntil: 'domcontentloaded' }), restart.click()]);
    await profile.page.waitForSelector('#dock .dock-item', { timeout: 20000 });
    store = await openUpdates(profile);
  }
  const installed = await info(profile);
  if (!check.check('Store lädt den Katalog 0.7, installierte Version bleibt bis zum App-Update 0.6',
    installed.catalog === '0.7' && installed.installed === '0.6', JSON.stringify(installed))) {
    throw new Error('Der Store hat den Katalogwechsel nicht übernommen');
  }
  const app = store.locator('.store-row').filter({ hasText: 'Glimmertal' });
  check.check('Store bietet installierter Version 0.6 das Update auf 0.7 an',
    (await app.textContent()).includes('Version 0.6 → 0.7'), JSON.stringify(installed));
  await app.getByRole('button', { name: 'Aktualisieren', exact: true }).click();
  await profile.page.waitForFunction(async () => {
    const { registry } = await import('/assets/js/os/registry.js');
    return registry.info('glimmer')?.v === '0.7';
  }, null, { timeout: 30000 });
}

async function backToStart(profile) {
  await profile.page.keyboard.press('Escape');
  await profile.page.locator(`${WIN} .glim-panel button[data-act="menu"]`).click();
  const atMenu = await stateIs(profile, 'menu');
  if (!atMenu) throw new Error('Wechsel aus der Partie ins Startmenü fehlgeschlagen');
  await ses(profile, (s) => s.settled());
}

let offline = false;
try {
  const old = checkout('beebe47');
  const next = checkout(newRef);
  metrics.old = { sha: old.sha };
  metrics.updated = { sha: next.sha };
  await serve(old);
  await openProfiles(true);
  for (const profile of active) {
    check.check('Version 0.6 im leeren Profil aus dem lokalen Store installiert',
      await storeInstall(profile.page) && (await info(profile)).installed === '0.6');
  }
  let [a, b] = active;
  const oldCache = await cacheStatus(a, packageFiles(old));
  metrics.old.cache = oldCache;
  check.check('0.6: Store-Dateiliste und alle Cache-Inhalte stimmen mit dem Ausgangsstand überein',
    oldCache.catalogMatches && !oldCache.failures.length, JSON.stringify(oldCache));
  await a.page.click(way('open'));
  await a.page.fill(`${WIN} [data-field="world-name"]`, worldName);
  await a.page.click(`${WIN} [data-act="create"]`);
  await b.page.click(way('join'));
  const initialLink = await connect(a, b);
  check.check('0.6: neue Welt über die Lobby zu zweit eröffnet', initialLink.ok);
  await Promise.all([loaded(a), loaded(b)]);
  await dbg(b, (d, [pos, id]) => d.request('block.set', { pos, blockId: id }), [blockAt, blockId]);
  const edited = await until(a, (d, [pos, id]) => d.block(...pos) === id && d.sim.readState(), [blockAt, blockId]);
  if (!edited) throw new Error('0.6: gesetzte Planke wurde nicht übernommen');
  metrics.old.world = { id: edited.worldId, rev: edited.rev, blockAt, blockId, placeKeys: edited.places.map((p) => p.place.id) };
  check.check('0.6: erzeugte Welt enthält die bestätigte Änderung', edited.blockEdits.some((e) => e.blockId === blockId && e.pos.join() === blockAt.join()));
  await a.shot(path.join(run.dir, '01-welt-in-0.6.png'));
  await backToStart(b);
  await backToStart(a);
  for (const profile of active) await closeApp(profile.page);
  await closeProfiles();

  await stop();
  await serve(next);
  await openProfiles();
  for (const profile of active) await update(profile);
  [a, b] = active;
  const expected = packageFiles(next);
  metrics.updated.caches = await Promise.all(active.map((p) => cacheStatus(p, expected)));
  check.check('0.7: alle Paketdateien sind in beiden Profilen offline bytegenau vorhanden',
    metrics.updated.caches.every((x) => x.catalogMatches && !x.failures.length), JSON.stringify(metrics.updated.caches));
  await a.shot(path.join(run.dir, '02-store-aktualisiert.png'));
  await closeProfiles();

  await stop();
  offline = true;
  check.check('Server ist vor dem Neustart vollständig beendet', !(await answers()));
  await openProfiles();
  [a, b] = active;
  for (const profile of active) {
    check.check('0.7: offline aus installiertem Store-Eintrag gestartet',
      !(await storeInstall(profile.page)) && (await info(profile)).installed === '0.7');
  }
  const offlineCache = await cacheStatus(a, expected);
  check.check('0.7: vollständiger und bytegenauer Cache bleibt über den Offline-Neustart erhalten',
    offlineCache.catalogMatches && !offlineCache.failures.length, JSON.stringify(offlineCache));
  const saved = a.page.locator(`${WIN} .glim-world[data-world="${edited.worldId}"]`);
  check.check('0.7: Welt mit identischer Kennung und Name in der Weltliste', (await saved.locator('b').textContent()) === worldName);
  await saved.locator('[data-act="open-world"]').click();
  await b.page.click(way('join'));
  const offlineLink = await connect(a, b);
  check.check('0.7: bereits gespeicherte Welt ohne Server zu zweit eröffnet', offlineLink.ok);
  const render = await Promise.all([loaded(a), loaded(b)]);
  metrics.offline = { link: offlineLink, render, worlds: [] };
  check.check('0.7: beide Renderer laden den Mesh-Worker ohne Server',
    render.every((r) => r?.mode === 'worker' && r.triangles > 1000));
  for (const profile of active) {
    const world = await dbg(profile, (d, pos) => {
      const st = d.sim.readState();
      return {
        id: st.worldId, rev: st.rev, seed: st.seed, block: d.block(...pos),
        savedPlaces: st.places.map(({ place }) => place.id),
        villageAnchors: d.world.anchors().filter((anchor) => anchor.placeId === 'lindhain').map((anchor) => anchor.id),
      };
    }, blockAt);
    metrics.offline.worlds.push(world);
    check.check('0.7: alte Welt samt Saatwert und bestätigter Blockänderung erhalten',
      world?.id === edited.worldId && world.seed === edited.seed && world.rev >= edited.rev && world.block === blockId, JSON.stringify(world));
    check.check('0.7: Dorf erscheint in der Spielwelt und die gespeicherten Orte bleiben erhalten',
      world?.villageAnchors.includes('door.hedda') && JSON.stringify(world.savedPlaces) === JSON.stringify(metrics.old.world.placeKeys));
  }
  await a.shot(path.join(run.dir, '03-welt-in-0.7-offline.png'));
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
  `GLIMMER_UPDATE_PORT=${port} node plan/glimmertal/tests/browser/3i-update.mjs ${metrics.updated?.sha || newRef}\nArbeitskopie: ${WHERE}\n${check.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exitCode = failures ? 1 : 0;
