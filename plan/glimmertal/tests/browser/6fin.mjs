// 6fin.mjs — Glimmertal 6FIN: Paketszene des Finales im Browser, beide Spielweisen bis frei, Fahrten und Rollentausch.
//   GLIMMER_URL=http://127.0.0.1:8023 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/6fin.mjs
// Seite: browser/pages/6fin.html. Bilder je Spielweise: wiese, landeplatz, raetsel, krone, rueckkehr.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, assertServer, launch, openContext, runDir, tally } from '../lib.mjs';

await assertServer();
const run = runDir('6fin');
const checks = tally();
const logs = [];
let failure;
const browser = await launch({ headless: true });
const url = BASE + '/plan/glimmertal/tests/browser/pages/6fin.html';

async function play(mode) {
  const profile = await openContext(browser, { tag: mode + ' · ', width: 1100, height: 1000 });
  const { page } = profile;
  const click = (slot, action) => page.locator(`[data-slot="${slot}"] [data-action="${action}"]`).click();
  const state = () => page.evaluate(() => window.fin.state());
  const step = () => page.locator('#step').getAttribute('data-step');
  const block = (pos) => page.evaluate((p) => window.fin.block(p), pos);
  const screenshot = async (label, view) => {
    await page.evaluate((name) => window.fin.view(name), view);
    await page.waitForFunction(() => {
      const stats = window.fin?.stats();
      return stats?.triangles > 0 && !stats.queued && !stats.pendingJobs && !stats.inFlight;
    }, null, { timeout: 60000 });
    await page.waitForTimeout(400);
    await page.locator('#stage').screenshot({ path: join(run.dir, mode + '-' + label + '.png') });
    await page.evaluate(() => window.fin.view(null));
  };
  async function accept(slot, action) {
    await click(slot, action);
    const feedback = page.locator('#result');
    assert.equal(await feedback.getAttribute('data-accepted'), 'true', await feedback.textContent());
  }
  async function refuse(slot, action, reason) {
    await click(slot, action);
    assert.equal(await page.locator('#result').getAttribute('data-reason'), reason);
  }
  async function go(where, second = where) {
    await click(1, 'goto-' + where);
    await click(2, 'goto-' + second);
  }
  const synced = () => page.evaluate(() => window.fin.synced());
  const near = (pos, anchor) => Math.abs(pos[0] - anchor[0] - 0.5) <= 1.01 && pos[1] === anchor[1] && Math.abs(pos[2] - anchor[2] - 0.5) <= 1.01;

  try {
    await page.goto(url);
    await page.waitForFunction(() => window.fin);
    const stations = await page.evaluate(() => window.fin.stations);
    await page.selectOption('#mode', mode);
    await page.click('#restart');
    assert.equal(await step(), 'start');
    await screenshot('wiese', 'wiese');

    await go('story-stein');
    await accept(1, 'agree');
    await accept(2, 'agree');
    assert.equal(await step(), 'ballon');

    await go('korb-tal');
    await refuse(1, 'use', 'nothing');                                 // Ballon noch nicht geflickt: nichts zu tun
    await accept(1, 'agree');
    await accept(2, 'agree');
    assert.equal(await step(), 'aufstieg');
    assert.equal(await block([stations['korb-tal'][0] - 2, stations['korb-tal'][1], stations['korb-tal'][2]]), 'block.plank');

    // Aufstieg über „Benutzen“ am Korb, mit Rollentausch nach der ersten Zustimmung
    await accept(1, 'use');
    assert.equal(await page.evaluate(() => window.fin.lastUse().kind), 'story.agree');
    await page.click('#swap');
    assert.equal(await page.evaluate(() => window.fin.hostSlot()), 2);
    await accept(2, 'use');
    assert.equal(await step(), 'inseln');
    const up = await state();
    assert.ok(Object.values(up.actors).every((a) => near(a.pos, stations['korb-inseln'])), 'beide im Landekorb');
    await screenshot('landeplatz', 'landeplatz');

    await go('harfe-nord', 'harfe-sued');
    await accept(1, 'mark');
    await refuse(2, 'mark', 'out_of_reach');
    await accept(2, 'partnerMark');
    for (let n = 0; n < 2; n++) {                                      // drei Akkorde (G2)
      assert.equal(await step(), 'inseln');
      await accept(1, 'mark');
      await accept(2, 'partnerMark');
    }
    assert.equal(await step(), 'krone');
    assert.equal(await block([54, 47, -40]), 'block.air', 'Sturmwand A offen');
    await screenshot('raetsel', 'raetsel');

    await go('waechter');
    if (mode === 'peaceful') {
      await accept(1, 'vorauseilen');
      await accept(2, 'zusammenstehen');
      assert.equal(await step(), 'krone');
      await page.click('#swap');
      await accept(1, 'zusammenstehen');
      assert.equal(await step(), 'krone');
      await page.evaluate(() => window.waechter.calm());
    } else {
      await refuse(1, 'strike', 'not_ready');
      await page.evaluate(() => window.waechter.fight(2));
      assert.equal(await step(), 'krone');
      await page.click('#swap');
      await page.evaluate(() => window.waechter.fight());
    }
    assert.equal(await step(), 'vereint');
    assert.equal(await block([62, 49, -45]), 'block.air', 'Sturmwand B offen');

    await go('kronenplatz');
    await refuse(1, 'agree', 'locked');
    await accept(2, 'thread');
    await accept(1, 'agree');
    await accept(2, 'agree');
    assert.equal(await step(), 'gabe');
    const leaf = await page.evaluate(() => window.fin.leaf);
    assert.equal(await block(leaf), 'block.crown_glow', 'Krone leuchtet');
    await screenshot('krone', 'krone');
    await accept(1, 'agree');
    await accept(2, 'agree');
    assert.equal(await step(), 'abspann');
    await accept(2, 'agree');
    await accept(1, 'agree');
    assert.equal(await step(), 'frei');

    // Zurück ins Tal, erneut hinauf und wieder hinunter
    await go('korb-inseln');
    await accept(1, 'use');
    assert.equal(await page.evaluate(() => window.fin.lastUse().payload.to), 'tal');
    assert.ok(Object.values((await state()).actors).every((a) => near(a.pos, stations['korb-inseln'])), 'W7: Die Frage allein bewegt niemanden');
    await accept(2, 'use');
    assert.ok(Object.values((await state()).actors).every((a) => near(a.pos, stations['korb-tal'])), 'beide im Korb im Tal');
    await screenshot('rueckkehr', 'rueckkehr');
    await accept(2, 'use');
    await accept(1, 'use');
    assert.ok(Object.values((await state()).actors).every((a) => near(a.pos, stations['korb-inseln'])), 'wieder oben');
    await accept(2, 'use');
    await accept(1, 'use');

    // Mit vertauschten Rollen neu laden: Kapitelstand und Aufenthaltsort beider Figuren bleiben
    const before = await state();
    await page.click('#swap');
    const after = await state();
    assert.deepEqual(after.records.story.finale, before.records.story.finale);
    assert.deepEqual(Object.values(after.actors).map((a) => a.pos), Object.values(before.actors).map((a) => a.pos));
    assert.deepEqual(await page.evaluate(() => window.fin.guest()), after);
    assert.equal(await synced(), true, 'Gast und Gastgeberin blieben gleich');
    const { records } = after;
    checks.check(mode + ' · Ballon, Aufstieg, Harfen, Wächter, Krone, Abspann, Fahrten und Rollentausch', true);
    return { story: records.story.finale, ability: records.ability.freiform, lit: await block(await page.evaluate(() => window.fin.leaf)) };
  } finally {
    logs.push(...profile.logs);
    await profile.close();
  }
}

try {
  const regular = await play('regular');
  const peaceful = await play('peaceful');
  assert.deepEqual(regular, peaceful);
  checks.check('Identischer Abschluss beider Spielweisen', true);
  writeFileSync(join(run.dir, 'messwerte.json'), JSON.stringify({ regular, peaceful }, null, 2) + '\n');
} catch (error) {
  failure = error;
  throw error;
} finally {
  await browser.close();
  const failures = checks.done(logs);
  writeFileSync(join(run.dir, 'browser.txt'), [
    'GLIMMER_URL=' + BASE + ' node plan/glimmertal/tests/browser/6fin.mjs',
    'Node ' + process.version + ' · Chromium ' + browser.version() + ' · Headless · je ein frischer Browserkontext',
    ...checks.lines, ...logs, ...(failure ? [failure.message.slice(0, 1000)] : []), '',
  ].join('\n'));
  if (failures) process.exitCode = 1;
}
