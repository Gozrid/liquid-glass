// 7W · Wildnis im echten Renderer (technik.md 16.1). Aufruf vom Wurzelverzeichnis der Arbeitskopie, unter der Browsersperre:
//   GLIMMER_URL=http://127.0.0.1:8028 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7w.mjs
// Prüfseite pages/7w.html: neue Welt mit Generator 2 und den Orten der Standardwelt, Wasser aus sim/water.js mit den erzeugten
// Seen als Quellen. Bilder: Hofrand, Wald, See, Höhleneingang, Erzader ohne und mit Laterne, Ruine, Überblick, Kanal am See.
// Rundgang zu Fuß (4,3 Blöcke/s) und schnell (12 Blöcke/s) mit Bildzeiten und Nachladerucklern. Zweite Seite mit demselben
// Startwert: gleicher Wasserstand vor und nach dem Kanal. Alles ohne Fenster und stumm (lib.mjs).

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, openProfile, runDir, sleep } from '../lib.mjs';

await assertServer();
const run = runDir('7w');
const A = await openProfile(`7w-a-${run.id}`, { fresh: true, headless: true });
const B = await openProfile(`7w-b-${run.id}`, { fresh: true, headless: true });
const metrics = { address: BASE, node: process.version, platform: process.platform, arch: process.arch, chromium: A.ctx.browser().version(), shots: {} };
const URL = `${BASE}/plan/glimmertal/tests/browser/pages/7w.html?seed=20261202`;

const settled = (page) => page.waitForFunction(() => {
  const s = window.wildTest?.stage.stats();
  return s && s.pendingJobs === 0 && s.queued === 0 && s.triangles > 0;
}, null, { timeout: 60000 });
async function shot(page, label, pos, yaw, pitch = 0) {
  await page.evaluate(([p, y, t]) => window.wildTest.place(p, y, t), [pos, yaw, pitch]);
  await sleep(150);
  await settled(page);
  await sleep(200);
  const { png, mean } = await page.evaluate(async () => {
    const blob = await window.wildTest.stage.capture({ maxWidth: 960 });
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const d = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
    const n = d.length / 4;
    return { png: [...new Uint8Array(await blob.arrayBuffer())], mean: sum.map((v) => Math.round(v / n)) };
  });
  await fs.writeFile(path.join(run.dir, `${label}.png`), Buffer.from(png));
  metrics.shots[label] = { pos, yaw: Math.round(yaw * 100) / 100, pitch, mean };
  return mean;
}
const face = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[2] - from[2]));
const stats = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  const q = (p) => Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))] * 10) / 10;
  return { frames: s.length, median: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1), over50: s.filter((v) => v > 50).length, over100: s.filter((v) => v > 100).length };
};

try {
  const t0 = Date.now();
  await A.page.goto(URL);
  await settled(A.page);
  metrics.firstSettledMs = Date.now() - t0;
  assert.equal(await A.page.evaluate(() => Boolean(window.wildTest.stage.canvas.getContext('webgl2'))), true);
  const info = await A.page.evaluate(() => {
    const { sites, setupMs, world } = window.wildTest;
    return { home: sites.home, lakes: sites.lakes.length, ruins: sites.ruins.length, caves: sites.caves.length, setupMs, stats: world.stats() };
  });
  metrics.world = { setupMs: Math.round(info.setupMs), lakes: info.lakes, ruins: info.ruins, caves: info.caves, stats: info.stats };
  const { cave, lake, ruin, grove } = info.home;
  const G = (x, z) => A.page.evaluate(([a, b]) => window.wildTest.ground(a, b), [x, z]);

  // Hofrand: vom Ende des Hofwegs nach Osten in die Wildnis
  await shot(A.page, '01-hofrand', [15.5, 20, 1.5], -Math.PI / 2, -0.05);
  // Wald: im Hain am Hof
  const gx = grove[0] + 0.5, gz = grove[1] + 0.5;
  await shot(A.page, '02-wald', [gx, await G(gx, gz), gz], 0.6, 0.05);
  // See: vom Ufer über das Wasser
  const lx = lake.x + lake.r + 2.5, lz = lake.z + 0.5;
  await shot(A.page, '03-see', [lx, await G(lx, lz) + 1, lz], face([lx, 0, lz], [lake.x, 0, lake.z]), -0.3);
  // Höhleneingang: einige Blöcke davor, Blick zum Eingang
  const p0 = cave.points[0], p3 = cave.points[3];
  const ex = p0[0] - (p3[0] - p0[0]) * 2 + 0.5, ez = p0[2] - (p3[2] - p0[2]) * 2 + 0.5;
  await shot(A.page, '04-hoehleneingang', [ex, await G(ex, ez), ez], face([ex, 0, ez], [p0[0] + 0.5, 0, p0[2] + 0.5]), -0.2);
  // Erzader: im Gang am ersten Kupfernest, erst ohne, dann mit Laterne
  const nest = cave.ores.find((o) => o[4] === 1) ?? cave.ores[0];
  let near = cave.points[0], best = Infinity;
  for (const p of cave.points) { const d = Math.hypot(p[0] - nest[0], p[1] - nest[1], p[2] - nest[2]); if (d < best) { best = d; near = p; } }
  const stand = [near[0] + 0.5, near[1] - 1, near[2] + 0.5];
  const yawOre = face(stand, [nest[0] + 0.5, 0, nest[2] + 0.5]);
  const dark = await shot(A.page, '05-erzader-ohne-laterne', stand, yawOre, -0.1);
  const lamp = await A.page.evaluate(([p, o]) => {
    const { world, edit } = window.wildTest;
    const dx = Math.sign(o[0] - p[0]), dz = Math.sign(o[2] - p[2]);
    let cell = [p[0], p[1] - 1, p[2]];
    for (let k = 1; k < 4; k++) {
      const next = [p[0] + dx * k, p[1] - 1, p[2] + dz * k];
      if (world.getBlock(...next) !== 'block.air') break;
      cell = next;
    }
    const before = world.lightAt(o[0], o[1], o[2]);
    edit([{ pos: cell, blockId: 'block.lantern' }]);
    const facing = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]].map(([a, b, c]) => [o[0] + a, o[1] + b, o[2] + c])
      .filter((c) => world.getBlock(...c) === 'block.air').map((c) => world.lightAt(...c).local);
    return { cell, before, ore: world.getBlock(o[0], o[1], o[2]), lightNextToOre: Math.max(0, ...facing) };
  }, [near, nest]);
  metrics.lantern = lamp;
  const lit = await shot(A.page, '06-erzader-mit-laterne', stand, yawOre, -0.1);
  assert.ok(lit.reduce((a, b) => a + b) > dark.reduce((a, b) => a + b) + 6, `Laterne hellt auf: ${dark} → ${lit}`);
  // Glimmerkammer am Ende des Gangs (eigenes Leuchten)
  const end = cave.points.at(-1), prev = cave.points.at(-4);
  const glim = cave.ores.filter((o) => o[4] === 3).at(-1);
  await shot(A.page, '07-glimmerkammer', [prev[0] + 0.5, prev[1] - 1, prev[2] + 0.5], face([prev[0], 0, prev[2]], glim ?? end), -0.15);
  // Ruine: aus der Türöffnung auf Kiste und Inschrift
  const rx = ruin.x + 0.5, rz = ruin.z + 0.5;
  const fromDoor = [[0, 6], [-6, 0], [0, -6], [6, 0]][ruin.turn];
  const door = [rx + fromDoor[0], await G(rx + fromDoor[0], rz + fromDoor[1]), rz + fromDoor[1]];
  await shot(A.page, '08-ruine', door, face(door, [rx, 0, rz]), -0.25);
  // Überblick über das Tal nach Süden
  await shot(A.page, '09-ueberblick', [0.5, 58, -88], Math.PI, -0.45);

  // Kanal am See auf beiden Seiten, gleicher Wasserstand
  await B.page.goto(URL);
  await settled(B.page);
  const hashA0 = await A.page.evaluate(() => window.wildTest.waterHash());
  const hashB0 = await B.page.evaluate(() => window.wildTest.waterHash());
  assert.equal(hashA0, hashB0, 'gleicher Wasserstand auf beiden Seiten');
  const dig = await A.page.evaluate((L) => {
    const { world } = window.wildTest;
    const out = [];
    for (let x = L.x + L.r - 1; x <= L.x + L.r + 7; x++) {
      if (world.getBlock(x, L.w, L.z) === 'block.water') continue;
      for (let y = L.w; y <= L.w + 6; y++) if (world.getBlock(x, y, L.z) !== 'block.air') out.push({ pos: [x, y, L.z], blockId: 'block.air' });
      const below = world.getBlock(x, L.w - 1, L.z);
      if (below === 'block.air') out.push({ pos: [x, L.w - 1, L.z], blockId: 'block.stone' });
    }
    return out;
  }, lake);
  for (const P of [A, B]) await P.page.evaluate((e) => window.wildTest.edit(e), dig);
  const hashA1 = await A.page.evaluate(() => window.wildTest.waterHash());
  const hashB1 = await B.page.evaluate(() => window.wildTest.waterHash());
  assert.equal(hashA1, hashB1, 'gleicher Wasserstand nach dem Kanal');
  assert.notEqual(hashA1, hashA0, 'Kanal führt Wasser');
  const channel = await A.page.evaluate((L) => [0, 2, 4, 6].map((k) => window.wildTest.water.levelAt(L.x + L.r + k, L.w, L.z)), lake);
  metrics.water = { before: hashA0, after: hashA1, channelLevels: channel, dug: dig.length };
  assert.ok(channel[0] >= 6 && channel[2] >= 2, `Kanalstufen ${channel}`);
  const cx = lake.x + lake.r + 9.5, cz = lake.z + 3.5;
  await shot(A.page, '10-kanal', [cx, await G(cx, cz), cz], face([cx, 0, cz], [lake.x + lake.r + 1, 0, lake.z + 0.5]), -0.35);

  // Rundgang: zu Fuß vom Hofweg zur Höhle, dann schnell einmal um die Orte herum
  const foot = [[15.5, 1.5], [40, 4], [cave.x - 3, cave.z]];
  const loop = [[cave.x, cave.z], [72, 40], [60, 80], [0, 82], [-60, 72], [grove[0], grove[1]], [-80, 0], [lake.x, lake.z - 14], [-64, -70], [ruin.x, ruin.z - 6], [40, -84], [84, -60], [82, 0]];
  await A.page.evaluate(([x, z]) => window.wildTest.place([x, window.wildTest.ground(x, z), z], 0, 0), foot[0]);
  await settled(A.page);
  const walkRun = await A.page.evaluate((pts) => window.wildTest.tour(pts, 4.3), foot);
  const fastRun = await A.page.evaluate((pts) => window.wildTest.tour(pts, 12), loop);
  metrics.tour = {
    walk: { speed: 4.3, seconds: Math.round(walkRun.ms / 100) / 10, ...stats(walkRun.frames), maxQueued: Math.max(...walkRun.queued) },
    fast: { speed: 12, seconds: Math.round(fastRun.ms / 100) / 10, ...stats(fastRun.frames), maxQueued: Math.max(...fastRun.queued) },
  };
  metrics.renderer = await A.page.evaluate(() => window.wildTest.stage.stats());
  metrics.worldAfter = await A.page.evaluate(() => window.wildTest.world.stats());
  for (const P of [A, B]) assert.deepEqual(P.logs.filter((line) => /pageerror|error:/i.test(line)), []);
  console.log(`7W: Bilder ${Object.keys(metrics.shots).length}, Wasser gleich (${hashA1}), Rundgang zu Fuß ${JSON.stringify(metrics.tour.walk)}, schnell ${JSON.stringify(metrics.tour.fast)}`);
} catch (error) {
  metrics.error = String(error.stack ?? error).replaceAll(ROOT, WHERE);
  throw error;
} finally {
  await fs.writeFile(path.join(run.dir, 'messwerte.json'), JSON.stringify({ ...metrics, console: [...A.logs, ...B.logs].map((l) => l.replaceAll(ROOT, WHERE)) }, null, 2) + '\n');
  await A.close();
  await B.close();
}
