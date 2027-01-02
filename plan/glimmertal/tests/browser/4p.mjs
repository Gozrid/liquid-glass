import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BASE, ROOT, WHERE, assertServer, desktop, mod, openProfile, runDir, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, sameLive, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { go, openSaved } from './2i-hof-hilfen.mjs';
import { go as walk } from './7q-hilfen.mjs';
import { deed } from './dorf-hilfen.mjs';
import { lindhain07, load, legacyFarm } from '../fixtures/saves/4p-hof.mjs';
const { CONTENT } = await import(mod('glimmer/save/migrations.js'));
const { liftOf } = await import(mod('glimmer/save/lift.js'));
const { applyDelta } = await import(mod('glimmer/state.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { settingOf } = await import(mod('glimmer/scene/setting.js'));
const { createFindSystem } = await import(mod('glimmer/sim/finds.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { WELL_CELLS } = await import(mod('glimmer/content/places/lindhain.js'));

await assertServer();
const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { storyPlacement } = await import(mod('glimmer/save/migrations.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const run = runDir('4p');
const checks = tally();
const logs = [];
const metrics = {};
const fixtures = [
  // find: Am zweiten Tag legt sys.find gleich nach dem Öffnen die Fundkiste ins Tal (W8).
  // added: was die Schritte von Inhaltsstand 6 (save/content-6) dazustellen. Den Brunnen (G15) bekommt nur, wer das Dorf schon gespeichert hat.
  { id: 'lindhain', text: lindhain07, added: WELL_CELLS.map((cell) => cell[3]), find: false },
  { id: 'stall', text: encodeWorld(legacyFarm()), added: [], find: true },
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

async function request(profile, kind, payload) {
  const previous = await dbg(profile, (d) => d.lastResult()?.actionId ?? 0);
  await dbg(profile, (d, [kind, payload]) => d.request(kind, payload), [kind, payload]);
  const result = await until(profile, (d, previous) => {
    const next = d.lastResult();
    return next && next.actionId !== previous ? next : null;
  }, previous);
  assert.ok(result?.accepted, kind + ' · ' + JSON.stringify({ payload, result, pos: await dbg(profile, (d) => d.me().pos) }));
}

async function finishProlog(host, guest, source) {
  const profiles = [host, guest];
  const agree = async (stepId, purpose, next) => {
    for (const profile of profiles) await request(profile, 'story.agree', { chapterId: 'prolog', stepId, purpose });
    const target = await until(guest, (d, step) => d.sim.readState().records.story.prolog.step === step, next);
    assert.ok(target, 'Prolog auf beiden Profilen bei ' + next);
    assert.ok(await sameLive(host, guest));
  };
  await go(guest, [-3.5, .5], [-3.5, -2.5]);
  await agree('bruchlandung', 'start', 'saat');
  await deed(profiles, 'prolog', 'saat');
  await Promise.all(profiles.map((profile) => walk(profile, [-.5, 20, -4.5], { near: .3 })));

  const market = [[3.5, -4.5], [3.5, -8.5], [5.5, -8.5], [5.5, -21.5], [-.5, -21.5], [-.5, -31.5]];
  await Promise.all(profiles.map((profile) => go(profile, ...market)));
  await dbg(host, (d, tick) => d.setClock(tick), tickAt(2, 19, 30));
  await go(host, [-16.5, -31.5], [-16.5, -29.5]);
  await request(host, 'village.quest.accept', { personId: 'hedda' });
  await request(host, 'village.quest.complete', { personId: 'hedda' });
  await go(host, [-16.5, -31.5], [-.5, -31.5]);
  await agree('ankunft', 'step', 'glimmerfaden');
  // Am Abend (G6): Es ist schon nach 18 Uhr, also gleich zurück auf den Hofweg
  await Promise.all(profiles.map((profile) => walk(profile, [-.5, 20, -4.5], { near: .3 })));
  await agree('glimmerfaden', 'step', 'frei');
  assert.ok(await dbg(guest, (d) => d.sim.readState().records.ability.thread));

  const result = await sample(host, source);
  assert.deepEqual(result.state.records.story.altwald, { step: 'auftakt', done: [] });
  assert.equal(result.state.records.villageQuest.hedda.stage, 'completed');
  assert.deepEqual(result.state.records.figureNames, source.records.figureNames);
  assert.deepEqual(result.blocks, source.blockEdits.map(({ blockId }) => blockId));
  checks.check('stall · vollständiger Prolog mit Dorfauftrag schaltet Altwald frei, Stall und Figurennamen bleiben', true);
  await host.shot(path.join(run.dir, 'stall-prolog-abgeschlossen.png'));
  return { story: result.state.records.story, quest: result.state.records.villageQuest.hedda, revision: result.state.rev };
}

async function play({ id, text, added, find }, host, guest) {
  const source = load(text);
  // Erwartet sind die eigenen Änderungen, genau die Zellen der Umstellung (keine davon auf einer eigenen) und die eine Fundkiste
  const lift = liftOf(source), own = new Set(source.blockEdits.map(({ pos }) => pos.join()));
  assert.deepEqual(lift.blocks.map(({ blockId }) => blockId).sort(), [...added].sort(), id + ' · die Umstellung stellt nur den Brunnen dazu');
  assert.ok(lift.blocks.every(({ pos }) => !own.has(pos.join())), id + ' · die Umstellung lässt eigene Änderungen stehen');
  const lifted = applyDelta(source, lift), { places } = settingOf(lifted);
  const world = createWorld({ meta: lifted, places, blocks: blockTable(), edits: lifted.blockEdits });
  const found = createFindSystem({ places }).run({ world, state: lifted });
  assert.deepEqual(found?.blocks.map(({ blockId }) => blockId) ?? [], find ? ['block.former_cache'] : [], id + ' · Fundkiste nur am Fundtag');
  const wanted = found ? applyDelta(lifted, { ...found, worldId: lifted.worldId, prevRev: lifted.rev, rev: lifted.rev + 1 }) : lifted;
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
    assert.ok(await stateIs(host, 'lobby'));
    const beforePlay = await ses(host, async (s) => {
      const state = await s.net.store.exportState();
      return { revision: state.rev, content: state.records.world.info.content, placement: state.records.storyPlace?.altwald };
    });
    await guest.page.click(way('join'));
    assert.ok((await connect(host, guest)).ok, id + ' · Koop verbunden');
    await Promise.all([host, guest].map(async (p) => {
      const loaded = await until(p, (d, c) => d.sim.readState().records.world?.info?.content === c, CONTENT);
      assert.ok(loaded, `Inhalt ${CONTENT} auf beiden Profilen`);
      if (find) assert.ok(await until(p, (d, n) => d.sim.readState().records.find?.main?.n === n, found.records[0].value.n), id + ' · Fundkiste auf beiden Profilen');
    }));
    const head = await sameLive(host, guest);
    assert.ok(head, id + ' · gleicher bestätigter Fingerabdruck');
    const [a, b] = await Promise.all([host, guest].map((p) => sample(p, wanted)));
    for (const { state, anchors, blocks } of [a, b]) {
      assert.deepEqual(state.places, source.places, id + ' · gespeicherte Baupläne erhalten');
      assert.deepEqual(state.blockEdits, wanted.blockEdits, id + ' · Spieleränderungen und Luft erhalten, dazu nur Umstellung und Fundkiste');
      assert.deepEqual(blocks, wanted.blockEdits.map(({ blockId }) => blockId), id + ' · gerenderte Blockwelt enthält Spieleränderungen, Umstellung und Fundkiste');
      for (const [collection, values] of Object.entries(source.records)) {
        if (collection !== 'world') assert.deepEqual(state.records[collection], values, id + ' · ' + collection);
      }
      assert.deepEqual(state.records.storyPlace.altwald, expectedPlacement);
      assert.equal(state.records.story.prolog.step, 'bruchlandung');
      assert.ok(anchors.some(({ id }) => id === 'story-stein'));
    }
    assert.deepEqual(a.anchors, b.anchors);
    return { beforePlay, placements: a.state.records.storyPlace, content: a.state.records.world.info.content, head, anchors: a.anchors };
  }

  // 7A: Neben der Hebung (sys.content) schreiben die Systeme der Phase 7 schon in den ersten Schritten (sys.map vermerkt
  // besuchte Flächen, sys.creature, sys.friendship), seit G22 auch sys.pace (still gemerkte Nebengeschichten). Die Ursachen aller Revisionen stehen im Journal der Gastgeberin.
  const LATER = ['sys.map', 'sys.creature', 'sys.friendship', 'sys.pace', ...(find ? ['sys.find'] : [])];
  const causesOf = (from, to) => ses(host, async (s, [a, b]) => (await s.net.store.deltas(a, b))?.map((x) => (typeof x.cause === 'string' ? x.cause : x.cause?.kind ?? 'aktion')) ?? null, [from, to]);
  const first = await round();
  const firstCauses = await causesOf(source.rev, first.head.rev);
  assert.ok(firstCauses?.[0] === 'sys.content' && firstCauses.slice(1).every((c) => LATER.includes(c)), id + ' · einmalige Inhaltsrevision ' + JSON.stringify(firstCauses));
  checks.check(id + ' · gleicher Altwald auf beiden Profilen, Hofbestände erhalten', true);
  await host.shot(path.join(run.dir, id + '-erstes-oeffnen.png'));
  await closePair();
  const second = await round();
  assert.equal(second.beforePlay.content, CONTENT, id + ' · Inhalt bereits vor dem neuen Start gespeichert');
  assert.deepEqual(second.beforePlay.placement, expectedPlacement);
  const secondCauses = await causesOf(second.beforePlay.revision, second.head.rev);
  assert.ok(Array.isArray(secondCauses) && secondCauses.every((c) => LATER.includes(c)), id + ' · der neue Spielstart erzeugt keine Inhaltsrevision ' + JSON.stringify(secondCauses));
  assert.deepEqual(second.placements, first.placements);
  assert.deepEqual(second.anchors, first.anchors);
  checks.check(id + ' · erneutes Öffnen findet gespeicherten Altwald ohne zweite Inhaltsrevision', true);
  metrics[id] = { originalRevision: source.rev, first, second, firstCauses, secondCauses };
  if (id === 'stall') metrics[id].afterProlog = await finishProlog(host, guest, source);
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
