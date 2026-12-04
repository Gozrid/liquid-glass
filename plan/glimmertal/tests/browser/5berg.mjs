import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, openProfile, runDir } from '../lib.mjs';

await assertServer();
const run = runDir('5berg', '2026-12-03');
const profile = await openProfile(`5berg-${run.id}`, { fresh: true, headless: true });
const { page, logs } = profile;
const metrics = { address: BASE, node: process.version, platform: process.platform, arch: process.arch, chromium: profile.ctx.browser().version() };
const settled = () => page.waitForFunction(() => {
  const stats = window.mountainTest?.stage.stats();
  return stats && stats.pendingJobs === 0 && stats.queued === 0 && stats.triangles > 0;
}, null, { timeout: 25000 });
const observe = (point, yaw, pitch = 0) => page.evaluate(([cell, angle, tilt]) =>
  window.mountainTest.placeCamera(cell, angle, tilt), [point, yaw, pitch]);
const capture = async (label) => {
  await settled();
  const { png, central } = await page.evaluate(async () => {
    const blob = await window.mountainTest.stage.capture({ maxWidth: 960 });
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const central = [...ctx.getImageData(Math.floor(bitmap.width / 2), Math.floor(bitmap.height / 2), 1, 1).data];
    return { png: [...new Uint8Array(await blob.arrayBuffer())], central };
  });
  await fs.writeFile(path.join(run.dir, label + '.png'), Buffer.from(png));
  return central.slice(0, 3);
};

try {
  await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/5berg.html`);
  await settled();
  assert.equal(await page.evaluate(() => Boolean(window.mountainTest.stage.canvas.getContext('webgl2'))), true);
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.mountainTest.actor().pos[0] > 17.5);
  await page.keyboard.up('w');
  metrics.entranceWalk = await page.evaluate(() => window.mountainTest.actor().pos);

  await observe([8.5, 5, 15.5], -Math.PI / 2);
  metrics.mine = await capture('01-foerdergang');
  await observe([8.5, 5, 15.5], Math.PI / 2);
  metrics.wallRgb = await capture('02-erzader');
  const facts = await page.evaluate(() => {
    const { world, stage, checkpoint } = window.mountainTest;
    const pos = [21.5, 14.62, 31.5];
    return { wall: stage.raycast(pos, [-1, 0, 0], 5), tunnel: world.lightAt(22, 14, 32),
      rock: world.lightAt(18, 14, 32), fingerprintSource: { worldId: checkpoint.worldId, rev: checkpoint.rev } };
  });
  Object.assign(metrics, facts);
  assert.deepEqual(facts.wall.hit, [19, 14, 31]);
  assert.equal(facts.wall.blockId, 'block.ore_glimmer');
  assert.equal(facts.tunnel.sky, 0);
  assert.ok(facts.tunnel.local > 4);
  assert.deepEqual(facts.rock, { sky: 0, local: 0 });
  assert.ok(metrics.wallRgb.some((channel) => channel > 22));

  const compareLight = (blockId) => page.evaluate((id) => {
    const { world, stage } = window.mountainTest;
    stage.dirty(world.applyChanges([{ pos: [20, 15, 33], blockId: id }]));
    return world.lightAt(20, 14, 31);
  }, blockId);
  metrics.withoutNearestLamp = await compareLight('block.air');
  metrics.wallRgbWithoutNearestLamp = await capture('03-erzader-ohne-naechste-laterne');
  assert.ok(metrics.wallRgb.reduce((sum, n) => sum + n, 0)
    > metrics.wallRgbWithoutNearestLamp.reduce((sum, n) => sum + n, 0) + 10);
  metrics.withNearestLamp = await compareLight('block.lantern');
  assert.ok(metrics.withNearestLamp.local > metrics.withoutNearestLamp.local);

  await observe([16.5, 5, 18.5], Math.PI);
  metrics.closed = await capture('04-gatter');
  await page.locator('#gate').click();
  await page.locator('#mine canvas').focus();
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.mountainTest.actor().pos[2] > 38);
  await page.keyboard.up('w');
  await observe([16.5, 5, 22.5], Math.PI);
  metrics.hall = await capture('05-formerhalle');
  assert.ok(metrics.hall.some((channel) => channel > 22));
  assert.deepEqual(logs.filter((line) => /pageerror|error:/.test(line)), []);
  console.log('WebGL 2, Zugang, Felswand mit Glimmererz, Lichtfeld, Gatter und Formerhalle geprüft.');
} catch (error) {
  metrics.error = String(error.stack ?? error).replaceAll(ROOT, WHERE);
  throw error;
} finally {
  await fs.writeFile(path.join(run.dir, 'renderer.json'), JSON.stringify({ ...metrics, console: logs }, null, 2) + '\n');
  await profile.close();
}
