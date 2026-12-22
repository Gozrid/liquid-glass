// vollbild.mjs — Glimmertal: Vollbild der App, zwei frische Store-Profile mit echter Verbindung.
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8045 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/vollbild.mjs
//
// Geprüft: Knopf im Startmenü, Menüleiste, Spielmenü und Baumeister · die App-Fläche füllt den Bildschirm · Beschriftung folgt,
// auch wenn der Browser das Vollbild selbst beendet · Esc in der Partie (Menü, Zeiger frei, Tafel schließt) · Ende beim Wechsel
// zu einer Fläche des Systems und beim Schließen des Fensters · Ablehnung und fehlende Unterstützung · Bedienung mit Touch.
//
// Grenze: Playwright reicht Esc direkt an die Seite weiter, am Browser vorbei. Ob Chrome bei Tastatursperre erst nach langem
// Druck endet, lässt sich so nicht prüfen. Geprüft ist nur, dass das Spiel die Sperre für Esc anfordert und wieder löst.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, assertServer, closeAll, desktop, launch, openContext, runDir, sleep, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, newWorld, stateIs, way } from './1i-licht-mess.mjs';

await assertServer();
const run = runDir('vollbild', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally();
const logs = [];
const J = JSON.stringify;
const browser = await launch();
/** Merkt sich, was das Spiel von der Tastatursperre verlangt. */
const SPY = () => {
  window.__sperre = [];
  const k = navigator.keyboard;
  if (!k?.lock) return;
  const { lock, unlock } = k;
  k.lock = (codes) => { window.__sperre.push(codes); return lock.call(k, codes); };
  k.unlock = () => { window.__sperre.push(null); return unlock.call(k); };
};
const full = (p) => p.page.evaluate(() => {
  const el = document.querySelector('.win[data-app="glimmer"] .glim');
  const r = el?.getBoundingClientRect();
  return { on: !!el && document.fullscreenElement === el, any: !!document.fullscreenElement, fills: !!r && r.width === innerWidth && r.height === innerHeight && r.left === 0 && r.top === 0, w: r?.width, h: r?.height };
});
const goes = (p, on) => p.page.waitForFunction((want) => (document.fullscreenElement?.classList.contains('glim') ?? false) === want, on, { timeout: 5000 }).then(() => sleep(250)).then(() => true, () => false);
const button = (p, view = '') => p.page.locator(`${WIN} ${view} [data-act="fullscreen"]`);
const label = (p, view) => button(p, view).textContent();
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 80 });
const gameMenu = async (p) => { await p.page.keyboard.press('Escape'); await p.page.waitForSelector(`${WIN} .glim-panel`, { timeout: 4000 }); };

async function open(tag, opt = {}) {
  const p = await openContext(browser, { tag, init: SPY, ...opt });
  await desktop(p.page);
  await storeInstall(p.page);
  await stateIs(p, 'menu');
  p.page.setDefaultTimeout(8000);
  return p;
}

/** Ein Teil mit eigenen Profilen. Die drei Teile hängen nicht voneinander ab und laufen gleichzeitig. */
async function part(name, fn) {
  const pages = {};
  try { await fn(pages); } catch (err) {
    t.check(`${name}: Durchlauf ohne Abbruch`, false, err.stack);
    for (const [k, p] of Object.entries(pages)) await shot(p, `abbruch-${k}`).catch(() => {});
  }
  for (const p of Object.values(pages)) logs.push(...p.logs);
}

const menus = part('Menüs', async (pages) => {
  const A = pages.menue = await open('Menü: ');
  // 1 Startmenü
  t.check('Knopf heißt „Vollbild“', await label(A) === 'Vollbild');
  await shot(A, '1-startmenue-fenster');
  await button(A).click();
  t.check('Klick schaltet das Vollbild ein', await goes(A, true));
  t.check('die App-Fläche füllt den Bildschirm', (await full(A)).fills, J(await full(A)));
  t.check('Knopf heißt „Vollbild beenden“', await label(A) === 'Vollbild beenden');
  t.check('Esc ist beim Browser angefordert', J(await A.page.evaluate(() => window.__sperre)) === J([['Escape']]), J(await A.page.evaluate(() => window.__sperre)));
  await shot(A, '1-startmenue-vollbild');
  await button(A).click();
  t.check('zweiter Klick beendet es', await goes(A, false));
  t.check('Sperre gelöst, Beschriftung zurück', (await A.page.evaluate(() => window.__sperre.at(-1))) === null && await label(A) === 'Vollbild');
  await button(A).click();
  await goes(A, true);
  await A.page.evaluate(() => document.exitFullscreen());
  await goes(A, false);
  t.check('endet das Vollbild ohne den Knopf, folgt die Beschriftung', await label(A) === 'Vollbild');

  // 2 Menüleiste und System
  const viaBar = async () => {
    await A.page.locator('#menubar, .menubar, body').first().locator('button', { hasText: /^Spiel$/ }).first().click();
    await A.page.getByText('Vollbild', { exact: true }).locator('visible=true').first().click();
  };
  // Der gleichnamige Knopf im Startmenü steht im Fenster: für diesen Schritt den Baumeister öffnen, der keinen hat.
  await A.page.locator(way('build')).click();
  await sleep(500);
  await A.page.locator(`${WIN} .glim-over button`).first().click().catch(() => {});
  t.check('Baumeister ist offen', await stateIs(A, 'builder', 15000));
  await viaBar();
  t.check('Menü „Spiel“ → „Vollbild“ wirkt im Baumeister', await goes(A, true) && (await full(A)).fills);
  await sleep(1500);
  t.check('und bleibt an', (await full(A)).on);
  await shot(A, '2-baumeister-vollbild');
  await A.page.keyboard.press('Control+k');
  t.check('die Suche des Systems beendet das Vollbild und ist sichtbar', await goes(A, false)
    && await A.page.locator('input:visible').evaluateAll((all) => all.some((i) => !i.closest('.win'))));
  await shot(A, '2-suche');
});

const match = part('Partie', async (pages) => {
  const [A, B] = await Promise.all([open('A: '), open('B: ', { width: 1180, height: 820, hasTouch: true })]);
  Object.assign(pages, { a: A, b: B });
  // 3 Partie zu zweit
  await newWorld(A, 'Vollbildprobe');
  await B.page.locator(way('join')).click();
  t.check('beide spielen', (await connect(A, B)).ok);
  await loaded(A);
  await gameMenu(A);
  t.check('Spielmenü bietet „Vollbild“', await label(A, '.glim-panel') === 'Vollbild');
  await shot(A, '3-spielmenue');
  await button(A, '.glim-panel').click();
  t.check('Partie im Vollbild, Menü zu', await goes(A, true) && (await full(A)).fills && await A.page.locator(`${WIN} .glim-panel`).count() === 0);
  const canvas = await A.page.evaluate(() => { const r = document.querySelector('.glim-play canvas').getBoundingClientRect(); return [r.width, r.height, innerWidth, innerHeight]; });
  t.check('die Zeichenfläche wächst mit', canvas[0] === canvas[2] && canvas[1] === canvas[3], J(canvas));
  await sleep(800);
  await shot(A, '3-partie-vollbild');
  await A.page.mouse.click(640, 300);
  const caught = await A.page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 3000 }).then(() => true, () => false);
  t.check('Klick fängt den Zeiger im Vollbild ein', caught);
  await gameMenu(A);
  t.check('Esc öffnet das Menü einmal, gibt den Zeiger frei und lässt das Vollbild an',
    await A.page.locator(`${WIN} .glim-panel`).count() === 1 && !(await A.page.evaluate(() => !!document.pointerLockElement)) && (await full(A)).on);
  t.check('Spielmenü bietet „Vollbild beenden“', await label(A, '.glim-panel') === 'Vollbild beenden');
  await A.page.click(`${WIN} .glim-panel [data-act="resume"]`);
  await sleep(500);
  await A.page.keyboard.press('KeyE');
  await sleep(500);
  const bag = () => A.page.evaluate(() => { const el = document.querySelector('.glim-inv'); if (!el || el.hidden) return false; const r = el.getBoundingClientRect(); return r.width > 0 && getComputedStyle(el).display !== 'none' && document.fullscreenElement.contains(el); });
  t.check('Inventar erscheint im Vollbild', await bag());
  await shot(A, '3-inventar-vollbild');
  await A.page.keyboard.press('Escape');
  await sleep(500);
  t.check('Esc schließt das Inventar, das Vollbild bleibt', !(await bag()) && (await full(A)).on && await A.page.locator(`${WIN} .glim-panel`).count() === 0);
  const from = await dbg(A, (d) => d.me().pos);
  await A.page.keyboard.down('KeyS'); await sleep(700); await A.page.keyboard.up('KeyS');
  const to = await dbg(A, (d) => d.me().pos);
  t.check('die Figur läuft im Vollbild', Math.hypot(to[0] - from[0], to[2] - from[2]) > 0.5, J([from, to]));

  // 4 Touch
  await B.page.touchscreen.tap(590, 300);
  await sleep(300);
  await B.page.locator(`${WIN} .glim-touch-btn[data-act="menu"]`).tap();
  await button(B, '.glim-panel').tap();
  t.check('Vollbild über das Touch-Menü', await goes(B, true) && (await full(B)).fills);
  await sleep(500);
  await shot(B, '4-touch-vollbild');
  t.check('beide spielen weiter', await stateIs(A, 'playing', 1000) && await stateIs(B, 'playing', 1000));

  // 5 Schließen
  await A.page.evaluate(() => document.querySelector('.win[data-app="glimmer"] .wc.close').click());
  t.check('Fenster schließen beendet das Vollbild', await A.page.waitForFunction(() => !document.fullscreenElement && !document.querySelector('.win[data-app="glimmer"]'), null, { timeout: 6000 }).then(() => true, () => false));
});

const refused = part('Ablehnung', async (pages) => {
  // 6 Ablehnung, fehlende Unterstützung
  const C = pages.ablehnung = await open('C: ');
  await C.page.evaluate(() => { Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('Prüfung')); });
  await button(C).click();
  await sleep(200);
  t.check('Ablehnung steht im Startmenü', (await C.page.textContent(`${WIN} .glim-start-note`)).includes('Vollbild abgelehnt'));
  await shot(C, '6-ablehnung');
  const D = pages.ohne = await open('D: ', { init: () => Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false }) });
  t.check('ohne Unterstützung fehlt der Knopf', await button(D).count() === 0);
  C.logs.splice(0, C.logs.length, ...C.logs.filter((l) => !l.includes('[glimmer] Vollbild')));      // die Warnung zur Ablehnung ist gewollt
});

await Promise.all([menus, match, refused]);
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Adresse ${BASE} · ${WHERE} · Node ${process.version} · Chromium ${browser.version()} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n`);
await closeAll(browser);
console.log(`Belege: berichte/vollbild/${run.id}/`);
process.exit(failed ? 1 : 0);
