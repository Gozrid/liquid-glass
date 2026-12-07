// 2u-symbole.mjs — Glimmertal: 70 Symbole auf zwei Hintergründen sowie die eingebauten Ansichten.
// Eigentümer: Bedienung (U) · Vertrag: technik.md 11.8 und 11.14.
// GLIMMER_URL=http://127.0.0.1:8014 node plan/glimmertal/tests/browser/2u-symbole.mjs
import fs from 'node:fs';
import path from 'node:path';
import { BASE, assertServer, launch, openContext, closeAll, runDir, tally, mod } from '../lib.mjs';
// 7G: Die Zahl folgt dem Gegenstandskatalog (70 bis Phase 6, mit 7G 103), damit Anhänge die Prüfung nicht brechen.
const { ITEMS } = await import(mod('glimmer/content/items.js'));

await assertServer();
const run = runDir('2u-symbole');
const checks = tally();
const logs = [];
const browser = await launch();
const url = BASE + '/plan/glimmertal/tests/browser/pages/2u-symbole.html';

async function inView(options, check) {
  const profile = await openContext(browser, options);
  try {
    await profile.page.goto(url);
    await profile.page.waitForFunction(() => !!window.showView);
    await check(profile.page);
  } finally {
    logs.push(...profile.logs);
    await profile.close();
  }
}

async function shot(page, file, options = {}) {
  // Nach dem Wechsel zur Tafel auch die zweite Ausgabe des Compositors abwarten.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.screenshot({ path: path.join(run.dir, file + '.jpg'), quality: 85, animations: 'disabled', ...options });
}

try {
  await inView({ width: 1400, height: 900 }, async (page) => {
    const items = page.locator('#blatt figure');
    checks.check(`${ITEMS.length} Gegenstände, jeweils in drei Größen auf heller und dunkler Fläche`,
      await items.count() === ITEMS.length && await items.locator('svg').count() === 6 * ITEMS.length);
    await shot(page, 'uebersicht', { fullPage: true });
  });

  for (const [width, height] of [[1180, 820], [820, 1180], [390, 844]]) {
    await inView({ width, height, hasTouch: width < 1000, tag: width + ' px: ' }, async (page) => {
      for (const [view, scope] of [['hud', '.glim-hud-bar'], ['inventory', '.glim-inv'], ['craft', '.glim-pan'], ['crate', '.glim-pan'], ['summary', '.glim-sum']]) {
        await page.evaluate((name) => window.showView(name), view);
        if (view === 'craft') await page.locator('[data-act="recipe"]').first().click();
        const svg = page.locator(scope + ' svg[viewBox="0 0 24 24"] path[fill-rule="evenodd"]').first();
        checks.check(width + ' px · ' + view + ' zeigt Gegenstandssymbole', await svg.isVisible());
        if (view === 'craft') checks.check('Zutat mit kleinem Symbol', await page.locator('.glim-pan-sw.sm svg').first().isVisible());
        if (view === 'hud') {
          const slots = page.locator('.glim-hud-slot');
          checks.check('Gras als Block, daneben verschiedene Werkzeuge',
            await slots.nth(0).locator('svg').count() === 0 &&
            await slots.nth(1).locator('path').first().getAttribute('d') !== await slots.nth(2).locator('path').first().getAttribute('d'));
          const bar = await page.locator(scope).boundingBox();
          checks.check('Schnellleiste mit neun Plätzen passt vollständig ins Fenster',
            await slots.count() === 9 && !!bar && bar.x >= 0 && bar.y >= 0 && bar.x + bar.width <= width && bar.y + bar.height <= height);
          await page.locator(scope).screenshot({ path: path.join(run.dir, width + '-hud.jpg'), quality: 92, animations: 'disabled' });
        } else {
          await shot(page, width + '-' + view);
        }
      }
    });
  }
} finally {
  await closeAll(browser);
}

const failed = checks.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'),
  'Aufruf: GLIMMER_URL=' + BASE + ' node plan/glimmertal/tests/browser/2u-symbole.mjs\nNode ' + process.version + '\n' + checks.lines.join('\n') + '\n');
process.exitCode = failed ? 1 : 0;
