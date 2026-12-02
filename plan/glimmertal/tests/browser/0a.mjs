// 0A · Store und Prüfbasis — Prüftor im Browser:  node plan/glimmertal/tests/browser/0a.mjs
// Frisches Profil: Glimmertal im lokalen Store unter „Spiele“ finden, laden, öffnen, schließen, erneut öffnen.
// registry.files('glimmer') entspricht allen ausgelieferten App-Dateien; alle liegen im Offline-Cache.
// Danach das Profil wirklich schließen und wieder öffnen: die App ist noch installiert und startet.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, openProfile, desktop, storeInstall, closeApp, inApp, inRegistry, shippedParts, runDir, tally } from '../lib.mjs';

await assertServer();
const run = runDir('0a');
const t = tally();
const logs = [];
const PROFILE = '0a-frisch';

let p = await openProfile(PROFILE, { fresh: true });
try {
  await desktop(p.page);
  t.check('frisches Profil: Glimmertal ist nicht installiert', !(await inRegistry(p.page, (r) => r.isInstalled('glimmer'))));

  const loaded = await storeInstall(p.page, 'glimmer');
  t.check('im Store unter „Spiele“ gefunden, über „Laden“ installiert und mit „Öffnen“ gestartet', loaded);
  await p.shot(path.join(run.dir, '1-startmenue.png'));

  const first = await inApp(p.page, (x) => ({ state: x?.session.state, ways: [...document.querySelectorAll('.glim-start-list button')].map((b) => [b.dataset.way, b.disabled]) }));
  t.check('Startmenü ist offen (Zustand menu)', first.state === 'menu', JSON.stringify(first));
  t.check('Startmenü zeigt die vier Wege (seit 1K mit der Hofprobe)', first.ways.map((w) => w[0]).join() === 'open,probe,join,build');
  const title = await p.page.textContent('.win[data-app="glimmer"] .glim-start h1');
  t.check('Titel „Glimmertal“', title.trim() === 'Glimmertal');

  // Paketbestand: registry.files gegen die Dateien der Arbeitskopie
  const files = await inRegistry(p.page, (r) => r.files('glimmer'));
  const prefix = `${BASE}/assets/js/os/store/apps/`;
  const rel = files.map((u) => u.replace(prefix, '')).sort();
  const want = ['glimmer.js', ...shippedParts()].sort();
  t.check('registry.files(\'glimmer\') entspricht allen ausgelieferten App-Dateien', JSON.stringify(rel) === JSON.stringify(want), `${rel.length} Dateien`);
  const cached = await p.page.evaluate(async (urls) => {
    const cache = await caches.open('fableos-apps');
    const out = [];
    for (const u of urls) if (!(await cache.match(u))) out.push(u);
    return out;
  }, files);
  t.check('alle App-Dateien liegen im Offline-Cache', cached.length === 0, cached.join(', '));
  const info = await inRegistry(p.page, (r) => ({ info: r.info('glimmer'), version: r.entry('glimmer').version }));
  t.check('installierte Version entspricht dem Katalog', info.info?.v === info.version, `${info.info?.v}`);
  const bytes = want.reduce((sum, f) => sum + fs.statSync(path.join(ROOT, 'assets/js/os/store/apps', f)).size, 0);
  t.check('Größe im Store ist die Summe aller Dateien', info.info?.size === bytes, `${info.info?.size} / ${bytes} Bytes`);

  // schließen: die Sitzung endet, nichts bleibt hängen
  await p.page.evaluate(() => { window.__glimFirst = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session; });
  await closeApp(p.page, 'glimmer');
  const afterClose = await p.page.evaluate(() => ({ state: window.__glimFirst.state, left: document.querySelectorAll('.glim, .glim-start').length }));
  t.check('nach dem Schließen: Sitzung beendet (closed)', afterClose.state === 'closed', afterClose.state);
  t.check('nach dem Schließen: keine Ansicht bleibt im Dokument', afterClose.left === 0, String(afterClose.left));

  // erneut öffnen (über den Store: „Öffnen“)
  const again = await storeInstall(p.page, 'glimmer');
  t.check('erneut geöffnet, ohne neu zu laden', again === false);
  const second = await inApp(p.page, (x) => ({ state: x?.session.state, same: x?.session === window.__glimFirst, wins: document.querySelectorAll('.win[data-app="glimmer"]').length }));
  t.check('zweites Öffnen: neue Sitzung im Zustand menu', second.state === 'menu' && !second.same, JSON.stringify(second));
  // singleton: ein zweiter Aufruf holt dasselbe Fenster nach vorn
  await storeInstall(p.page, 'glimmer');
  t.check('singleton: es gibt genau ein Fenster', (await p.page.$$('.win[data-app="glimmer"]')).length === 1);
  await closeApp(p.page, 'glimmer');
  logs.push(...p.logs);
} finally {
  await p.close();
}

// Profil wieder öffnen: installiert geblieben, startet erneut
p = await openProfile(PROFILE);
try {
  await desktop(p.page);
  t.check('nach Neustart des Profils: Glimmertal ist noch installiert', await inRegistry(p.page, (r) => r.isInstalled('glimmer')));
  const reloaded = await storeInstall(p.page, 'glimmer');
  t.check('nach Neustart: über „Öffnen“ gestartet', reloaded === false);
  const st = await inApp(p.page, (x) => x?.session.state);
  t.check('nach Neustart: Startmenü offen', st === 'menu', String(st));
  await p.shot(path.join(run.dir, '2-nach-neustart.png'));
  await closeApp(p.page, 'glimmer');
  logs.push(...p.logs);
} finally {
  await p.close();
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/0a.mjs\nArbeitskopie: ${WHERE}\nNode ${process.version}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
