import assert from 'node:assert/strict';
import path from 'node:path';
import { BASE, assertServer, openProfile, runDir } from '../lib.mjs';

await assertServer();
const { dir, id } = runDir('5see');
const profile = await openProfile('5see', { fresh: true, headless: true });
const { page, logs } = profile;
const step = () => page.locator('#step').getAttribute('data-step');
const action = (slot, name) => page.locator(`[data-slot="${slot}"] [data-action="${name}"]`).click();
async function walk(slot, x, z) {
  await page.selectOption('#slot', String(slot));
  const map = page.locator('#map');
  const box = await map.boundingBox();
  await map.click({ position: { x: (x + 12.5) * box.width / 25, y: (z - 15.5) * box.height / 29 } });
  assert.equal(await page.locator('#result').textContent(), `Figur ${slot} steht bei ${x}, ${z}.`);
}

try {
  assert.equal((await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/5see.html`)).status(), 200);
  await page.waitForSelector('[data-step="start"]');
  await walk(1, 0, 19);
  await walk(2, 1, 19);
  await action(1, 'start');
  await action(2, 'start');
  assert.equal(await step(), 'schleuse');
  await walk(1, -6, 19);
  await walk(1, -6, 28);
  await walk(2, 6, 19);
  await walk(2, 6, 28);
  await action(1, 'partnerMark');
  assert.match(await page.locator('#result').textContent(), /out_of_reach/);
  // Zwei Pegel (G2): das Westrad zweimal, das Ostrad einmal
  await action(1, 'mark');
  await action(1, 'mark');
  assert.equal(await step(), 'schleuse');
  await profile.shot(path.join(dir, 'beide-ufer.png'));
  await action(2, 'partnerMark');
  assert.equal(await step(), 'waechter');
  for (const [slot, x] of [[1, -6], [2, 6]]) {
    await walk(slot, x, 19);
    await walk(slot, 0, 19);
    await walk(slot, 0, slot === 1 ? 38 : 37);
  }
  await page.locator('#peaceful').check();
  await action(1, 'wasser-ableiten');
  await action(2, 'wasser-ableiten');
  assert.equal(await step(), 'waechter');
  await page.evaluate(() => window.waechter.calm());
  assert.equal(await step(), 'gabe');
  await action(1, 'step');
  await action(2, 'step');
  await page.click('#resume');
  assert.equal(await step(), 'probe');       // weiter am Hof mit der Wasserform (G5)
  await profile.shot(path.join(dir, 'wasserform.png'));
  assert.deepEqual(logs, []);
  console.log(`${id} · 2 Figuren, 2 Räder mit Pegeln, 1 friedliches Rätsel, Gabe nach Neuaufbau sichtbar · 0 Konsolenfehler`);
} finally {
  await profile.close();
}
