import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BASE, ROOT, WHERE, assertServer, desktop, mod, openProfile, runDir, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, sameLive, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { openSaved } from './2i-hof-hilfen.mjs';
import { lindhain07, load, legacyFarm } from '../fixtures/saves/4p-hof.mjs';

await assertServer();
const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { storyPlacement } = await import(mod('glimmer/save/migrations.js'));
const run = runDir('4p');
const checks = tally();
const logs = [];
const metrics = {};
const fixtures = [
  { id: 'lindhain', text: lindhain07 },
  { id: 'stall', text: encodeWorld(legacyFarm()) },
];

async function toMenu(profile) {
  await profile.page.keyboard.press('Escape');
  await profile.page.locator(`${WIN} .glim-panel button[data-act="menu"]`).click();
  assert.ok(await stateIs(profile, 'menu'));
  await ses(profile, (s) => s.settled());
}

async function sample(profile, source) {
  return dbg(profile, (d, positions) => ({
    state: d.sim.readState(),
    anchors: d.world.anchors().filter(({ placeId }) => placeId === 'altwald'),
    blocks: positions.map((pos) => d.block(...pos)),
  }), source.blockEdits.map(({ pos }) => pos));
}

async function play({ id, text }, host, guest) {
  const source = load(text);
  await host.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({
    name: id + '.glimmertal.world', mimeType: 'application/json', buffer: Buffer.from(text),
  });
  const expectedPlacement = storyPlacement(source);
  const closePair = async () => {
    await toMenu(guest);
    await toMenu(host);
  };
  async function round() {
    await openSaved(host, source.worldId);
    await guest.page.click(way('join'));
    assert.ok((await connect(host, guest)).ok, id + ' · Koop verbunden');
    await Promise.all([host, guest].map(async (p) => {
      const loaded = await until(p, (d) => d.records().world?.info?.content === 3);
      assert.ok(loaded, 'Inhalt 3 auf beiden Profilen');
    }));
    const head = await sameLive(host, guest);
    assert.ok(head, id + ' · gleicher bestätigter Fingerabdruck');
    const [a, b] = await Promise.all([host, guest].map((p) => sample(p, source)));
    for (const { state, anchors, blocks } of [a, b]) {
      assert.deepEqual(state.places, source.places, id + ' · gespeicherte Baupläne erhalten');
      assert.deepEqual(state.blockEdits, source.blockEdits, id + ' · Spieleränderungen und Luft erhalten');
      assert.deepEqual(blocks, source.blockEdits.map(({ blockId }) => blockId), id + ' · gerenderte Blockwelt enthält Spieleränderungen');
      for (const [collection, values] of Object.entries(source.records)) {
        if (collection !== 'world') assert.deepEqual(state.records[collection], values, id + ' · ' + collection);
      }
      assert.deepEqual(state.records.storyPlace.altwald, expectedPlacement);
      assert.equal(state.records.story.prolog.step, 'bruchlandung');
      assert.ok(anchors.some(({ id }) => id === 'story-stein'));
    }
    assert.deepEqual(a.anchors, b.anchors);
    return { placements: a.state.records.storyPlace, content: a.state.records.world.info.content, head, anchors: a.anchors };
  }

  const first = await round();
  assert.equal(first.head.rev, source.rev + 1, id + ' · einmalige Inhaltsrevision');
  checks.check(id + ' · gleicher Altwald auf beiden Profilen, Hofbestände erhalten', true);
  await host.shot(path.join(run.dir, id + '-erstes-oeffnen.png'));
  await closePair();
  const second = await round();
  assert.equal(second.head.rev, first.head.rev, id + ' · keine zweite Inhaltsrevision');
  assert.deepEqual(second.placements, first.placements);
  assert.deepEqual(second.anchors, first.anchors);
  checks.check(id + ' · erneutes Öffnen findet gespeicherten Altwald ohne zweite Inhaltsrevision', true);
  metrics[id] = { originalRevision: source.rev, first, second };
  await closePair();
}

const profiles = [];
let engine;
try {
  for (const name of ['4p-a', '4p-b']) {
    const profile = await openProfile(name, { fresh: true, headless: true });
    profiles.push(profile);
    await desktop(profile.page);
    assert.ok(await storeInstall(profile.page));
    engine = profile.ctx.browser()?.version() ?? '1255 (Playwright Chromium)';
  }
  for (const fixture of fixtures) await play(fixture, ...profiles);
} catch (error) {
  checks.check('Migration in der App', false, error.stack);
} finally {
  for (const profile of profiles) {
    logs.push(...profile.logs);
    await profile.close();
  }
}
const failed = checks.done(logs);
const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
  'Aufruf: GLIMMER_URL=' + BASE + ' node plan/glimmertal/tests/browser/4p.mjs',
  'Arbeitskopie ' + WHERE + ' · HEAD ' + commit,
  'Node ' + process.version + ' · ' + os.platform() + ' ' + os.arch() + ' · Chromium ' + engine + ' headless',
  ...checks.lines,
  '',
].join('\n'));
process.exitCode = failed ? 1 : 0;
