import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, assertServer, launch, openContext, runDir, tally } from '../lib.mjs';
import { gateCells, wisps } from './pages/5moor-fixture.mjs';

await assertServer();
const run = runDir('5moor');
const checks = tally();
const logs = [];
let failure;
const browser = await launch({ headless: true });
const url = BASE + '/plan/glimmertal/tests/browser/pages/5moor.html';

async function play(mode) {
  const profile = await openContext(browser, { tag: mode + ' · ', width: 1100, height: 900 });
  const { page } = profile;
  const click = (slot, action) => page.locator(`[data-slot="${slot}"] [data-action="${action}"]`).click();
  const state = () => page.evaluate(() => window.moor.state());
  const step = () => page.locator('#step').getAttribute('data-step');
  const screenshot = async (label) => {
    await page.waitForFunction(() => {
      const stats = window.moor?.stats();
      return stats?.triangles > 0 && !stats.queued && !stats.pendingJobs && !stats.inFlight;
    });
    await page.screenshot({ path: join(run.dir, mode + '-' + label + '.png') });
  };
  async function accept(slot, action) {
    await click(slot, action);
    const feedback = page.locator('#result');
    assert.equal(await feedback.getAttribute('data-accepted'), 'true', await feedback.textContent());
  }
  async function arrive(action = 'arrive') {
    await click(1, action);
    await click(2, action);
  }

  try {
    await page.goto(url);
    await page.waitForFunction(() => window.moor);
    await page.selectOption('#mode', mode);
    await page.click('#restart');
    assert.equal(await step(), 'start');
    await screenshot('nebel');
    assert.equal(await page.evaluate(() => window.moor.stats().weather), 'fog');
    await arrive();
    await accept(1, 'act');
    await accept(2, 'act');

    assert.equal(await step(), 'moorlichter');
    await arrive();
    // Das Irrlicht führen (G2): Ein Faden allein bewegt es nicht
    for (let n = 0; n < wisps; n++) {
      await accept(1, 'thread');
      await accept(1, 'thread');
      assert.equal((await state()).records.story.daemmermoor.puzzle?.n ?? 0, n);
      assert.equal(await page.evaluate((pos) => window.moor.block(pos), gateCells[0]), 'block.fence');
      await accept(2, 'thread');
    }
    assert.equal(await step(), 'waechterin');
    assert.ok(await page.evaluate((cells) => cells.every((pos) => window.moor.block(pos) === 'block.air'), gateCells));
    await arrive();
    await screenshot('waechterin');
    assert.notEqual(await page.evaluate(() => window.moor.stats().weather), 'fog');

    if (mode === 'peaceful') {
      await accept(1, 'heimleuchten');
      await accept(2, 'verbergen');
    } else {
      await click(1, 'act');
      assert.equal(await page.locator('#result').getAttribute('data-accepted'), 'false', 'Schlag vor der offenen Phase');
      await page.evaluate(() => window.waechter.fight(1));
    }
    assert.equal(await step(), 'waechterin');
    const before = await state();
    await page.click('#resume');
    assert.deepEqual(await state(), before);
    if (mode === 'peaceful') {
      await accept(2, 'heimleuchten');
      assert.equal(await step(), 'waechterin');
      await page.evaluate(() => window.waechter.calm());
    } else await page.evaluate(() => window.waechter.fight());
    assert.equal(await step(), 'gabe');
    await accept(1, 'act');
    assert.equal((await state()).records.ability.lichtsaat, undefined);
    await accept(2, 'act');
    assert.equal(await step(), 'probe');       // weiter am Hof mit der Lichtsaat (G5)
    await page.click('#resume');
    const { records } = await state();
    checks.check(mode + ' · Nebelansicht, Irrlicht mit zwei Fäden, Gatter, Wächterin, Wiederaufnahme und Lichtsaat', true);
    return { story: records.story.daemmermoor, ability: records.ability.lichtsaat };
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
    'GLIMMER_URL=' + BASE + ' node plan/glimmertal/tests/browser/5moor.mjs',
    'Node ' + process.version + ' · Chromium ' + browser.version() + ' · Headless · je ein frischer Browserkontext',
    ...checks.lines, ...logs, ...(failure ? [failure.message.slice(0, 1000)] : []), '',
  ].join('\n'));
  if (failures) process.exitCode = 1;
}
