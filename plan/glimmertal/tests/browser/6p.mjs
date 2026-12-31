// 6P · Bestandshöfe im Store auf Inhaltsstand 5 heben (technik.md 15.6), zwei Profile über WebRTC.
//   GLIMMER_URL=http://127.0.0.1:<port> python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/6p.mjs
// Je Hof: A importiert und lädt ein, B tritt bei. Beide Geräte tragen danach Inhaltsstand 5 und dieselben Inselanker, der
// Gast hat sie aus dem Stand vor der Inhaltsrevision abgeleitet. Nach gemeinsamem Sichern öffnet B als Gastgeberin, A tritt
// bei: keine neue Inhaltsrevision, gleicher Ort. Höfe: die Musterwelt 0.9 (Inseln am Standardplatz) und dieselbe Welt mit
// einem Turm im Quader (Ersatzplatz). Die gehobene Musterwelt landet als Musterwelt des neuen Stands im Laufordner.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BASE, PLAN, ROOT, WHERE, assertServer, desktop, inRegistry, mod, openProfile, runDir, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, sameLive, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { openSaved, panel } from './2i-hof-hilfen.mjs';

await assertServer();
const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { liftOf } = await import(mod('glimmer/save/lift.js'));
const { CONTENT, regionPlacements, storyPlacement } = await import(mod('glimmer/save/migrations.js'));
const { applyDelta, hashState } = await import(mod('glimmer/state.js'));
const { HIMMELSINSELN_ORIGIN } = await import(mod('glimmer/content/places/himmelsinseln.js'));

const codec = { blocks: blockTable(), validatePlace };
const load = (text) => decodeWorld(text, codec);
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const run = runDir('6p', day);
const checks = tally();
const profiles = [];
const portable = (text) => String(text).replaceAll(os.homedir(), '~');
const metrics = { address: BASE, checkout: WHERE, node: process.version, platform: `${os.platform()} ${os.arch()}`, worlds: {} };
const shot = (p, label) => p.shot(path.join(run.dir, label + '.png'));

const sample = fs.readFileSync(path.join(PLAN, 'tests/fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world'), 'utf8');
const towered = (() => {
  const state = load(sample);
  state.worldId = 'w-6pturm00000001';
  state.records.world.info.name = '6P – Turm am Ballonplatz';
  for (let i = 0; i < 24; i++) state.blockEdits.push({ pos: [45, 20 + i, -40], blockId: 'block.plank' });
  return encodeWorld(state);
})();
const fixtures = [
  { id: 'drei-gaben', text: sample, file: 'lindhain-drei-gaben-0.9.glimmertal.world', keep: true },
  { id: 'turm', text: towered, file: '6p-turm.glimmertal.world' },
];

async function setup(name) {
  const p = await openProfile(`6p-${run.id}-${name}`, { fresh: true, width: 1280, height: 800, headless: true });
  profiles.push(p);
  p.page.setDefaultTimeout(12000);
  await desktop(p.page);
  assert.ok(await storeInstall(p.page));
  metrics.store = await inRegistry(p.page, (r) => r.info('glimmer').v);
  metrics.chromium = p.ctx.browser()?.version() ?? 'Playwright Chromium';
  return p;
}

async function save(host, guest) {
  await host.page.keyboard.press('Escape');
  await host.page.locator(panel('save')).click();
  await host.page.waitForFunction(() => document.querySelector('.glim')._glimmer.session.net?.saved === 'both');
  return sameLive(host, guest, 14000);
}

async function leave(p) {
  const menu = p.page.locator(panel('menu'));
  for (let attempt = 0; attempt < 3 && !await menu.isVisible(); attempt++) {
    if (await stateIs(p, 'playing', 300)) await p.page.keyboard.press('Escape');
    await menu.waitFor({ timeout: 500 }).catch(() => {});
  }
  await menu.click();
  assert.ok(await stateIs(p, 'menu'));
  await ses(p, (s) => s.settled?.());
}

/** Was ein Gerät von den Inseln weiß: gespeicherter Ort, Inselanker der laufenden Welt, Inhaltsstand, Kapitel. */
const sight = (p) => dbg(p, (d) => {
  const { records, rev } = d.sim.readState();
  return {
    role: d.role,
    rev,
    content: records.world?.info?.content ?? null,
    origin: records.storyPlace?.himmelsinseln?.origin ?? null,
    regions: Object.fromEntries(Object.entries(records.storyPlace ?? {}).filter(([id]) => id !== 'altwald').map(([id, v]) => [id, v.origin])),
    story: Object.fromEntries(Object.entries(records.story ?? {}).map(([id, v]) => [id, v.step])),
    anchors: d.world.anchors().filter(({ placeId }) => placeId === 'himmelsinseln').map(({ id, pos }) => [id, pos])
      .sort((a, b) => (a[0] < b[0] ? -1 : 1)),
    basket: (() => {
      const a = d.world.anchors().find(({ placeId, id }) => placeId === 'himmelsinseln' && id === 'korb-tal');
      return a ? [d.block(a.pos[0], a.pos[1] - 1, a.pos[2]), d.block(...a.pos)] : null;
    })(),
  };
});

/** Blick vom Standort der Figur zum Landekorb der Inseln, für ein Bild der Inseln über dem Tal. */
async function lookAtIslands(p) {
  await dbg(p, (d) => {
    const target = d.world.anchors().find(({ placeId, id }) => placeId === 'himmelsinseln' && id === 'korb-inseln').pos;
    const me = d.me().pos;
    const dx = target[0] + 0.5 - me[0];
    const dz = target[2] + 0.5 - me[2];
    const dy = target[1] - (me[1] + 1.6);
    d.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
  });
  await p.page.waitForTimeout(1500);
}

async function round(fixture, host, guest, label) {
  await openSaved(host, fixture.worldId);
  assert.ok(await stateIs(host, 'lobby'), `${fixture.id}: Lobby`);
  const beforePlay = await ses(host, async (s) => {
    const state = await s.net.store.exportState();
    return { rev: state.rev, content: state.records.world?.info?.content ?? null, origin: state.records.storyPlace?.himmelsinseln?.origin ?? null,
      state: JSON.parse(JSON.stringify(state)) };
  });
  const stored = beforePlay.state;
  delete beforePlay.state;
  await guest.page.click(way('join'));
  const joined = await connect(host, guest);
  assert.ok(joined.ok, `${fixture.id}: Koop verbunden`);
  for (const p of [host, guest]) {
    assert.ok(await until(p, (d, want) => d.sim.readState().records.world?.info?.content === want, CONTENT, 15000),
      `${fixture.id}: Inhaltsstand ${CONTENT} auf ${label}`);
  }
  const head = await sameLive(host, guest, 14000);
  assert.ok(head, `${fixture.id}: gleicher Fingerabdruck`);
  const [h, g] = await Promise.all([sight(host), sight(guest)]);
  assert.deepEqual(g.anchors, h.anchors, `${fixture.id}: dieselben Inselanker auf beiden Geräten`);
  assert.deepEqual(g.origin, h.origin);
  assert.deepEqual(h.origin, fixture.expected.origin, `${fixture.id}: Ort wie in Node berechnet`);
  assert.deepEqual(h.regions, fixture.expected.regions);
  assert.deepEqual(h.basket, ['block.basket', 'block.air'], `${fixture.id}: Korb im Tal steht`);
  assert.equal(h.story.finale, 'auftakt');
  assert.equal(h.story.folgejahr, 'jahr');
  for (const id of ['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor']) assert.equal(h.story[id], 'frei', id);
  const blocks = await dbg(host, (d, edits) => edits.map(({ pos }) => d.block(...pos)), fixture.source.blockEdits);
  assert.deepEqual(blocks, fixture.source.blockEdits.map(({ blockId }) => blockId), `${fixture.id}: eigene Bauten in der Welt`);
  // Welche Datensätze haben die Revisionen seit dem Öffnen geändert? (Inhaltsrevision: world.info, story, storyPlace)
  const now = await dbg(host, (d) => d.sim.readState());
  const changed = [];
  for (const [collection, values] of Object.entries(now.records)) {
    for (const [id, value] of Object.entries(values)) {
      if (JSON.stringify(value) !== JSON.stringify(stored.records[collection]?.[id])) changed.push(collection + '.' + id);
    }
  }
  if (JSON.stringify(now.actors) !== JSON.stringify(stored.actors)) changed.push('actors');
  if (now.blockEdits.length !== stored.blockEdits.length) changed.push('blockEdits');
  // Ursachen der Revisionen seit dem Öffnen aus dem Journal der Gastgeberin (null, falls nicht mehr abrufbar).
  const causes = await ses(host, async (s, [from, to]) => (await s.net.store.deltas(from, to))?.map((d) => d.cause) ?? null,
    [beforePlay.rev, head.rev]);
  return { beforePlay, head, host: h, guest: g, connectMs: joined.ms, changed, causes };
}

try {
  for (const f of fixtures) {
    f.source = load(f.text);
    f.worldId = f.source.worldId;
    const regions = regionPlacements(f.source, storyPlacement(f.source));
    f.expected = { origin: regions.at(-1).origin, regions: Object.fromEntries(regions.map(({ place, origin }) => [place.id, origin])) };
  }
  assert.deepEqual(fixtures[0].expected.origin, [...HIMMELSINSELN_ORIGIN]);
  assert.notDeepEqual(fixtures[1].expected.origin, [...HIMMELSINSELN_ORIGIN]);
  const a = await setup('a');
  const b = await setup('b');
  for (const f of fixtures) {
    await a.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: f.file, mimeType: 'application/json', buffer: Buffer.from(f.text) });
    const first = await round(f, a, b, 'A als Gastgeberin');
    assert.equal(first.beforePlay.content, 4, `${f.id}: gespeichert noch Stand 4`);
    assert.equal(first.head.rev >= f.source.rev + 1, true);
    assert.ok(['world.info', 'story.finale', 'story.folgejahr'].every((key) => first.changed.includes(key)), String(first.changed));
    if (first.causes) assert.equal(first.causes.filter((c) => c === 'sys.content').length, 1, `${f.id}: genau eine Inhaltsrevision: ${first.causes}`);
    checks.check(`${f.id} · erster Start mit A als Gastgeberin: Stand ${CONTENT}, Inseln bei ${first.host.origin} auf beiden Geräten, Gast aus Stand 4 abgeleitet (Revision ${first.beforePlay.rev} → ${first.head.rev}: ${first.causes ?? '?'}, geändert: ${first.changed.join(', ')})`, true);
    await lookAtIslands(a);
    await shot(a, `${f.id}-1-gastgeberin-a`);
    await lookAtIslands(b);
    await shot(b, `${f.id}-1-gast-b`);
    const saved = await save(a, b);
    assert.ok(saved, `${f.id}: gemeinsam gesichert`);
    await leave(b);
    await leave(a);

    const second = await round(f, b, a, 'B als Gastgeberin');
    assert.equal(second.beforePlay.content, CONTENT, `${f.id}: Stand ${CONTENT} vor dem zweiten Start gespeichert`);
    assert.deepEqual(second.beforePlay.origin, first.host.origin);
    metrics.worlds[f.id] = { first, second };
    assert.ok(!second.changed.some((key) => /^(world\.info|story\.|storyPlace\.)/.test(key)),
      `${f.id}: der Start mit vertauschten Rollen schreibt keine Inhaltsrevision: ${second.changed}`);
    if (second.causes) assert.ok(!second.causes.includes('sys.content'), String(second.causes));
    assert.deepEqual(second.host.anchors, first.host.anchors);
    checks.check(`${f.id} · Rollentausch (B Gastgeberin): gespeicherter Ort, keine neue Inhaltsrevision (Revision ${second.beforePlay.rev} → ${second.head.rev}: ${second.causes ?? '?'}, geändert: ${second.changed.join(', ') || 'nichts'})`, true);
    await lookAtIslands(b);
    await shot(b, `${f.id}-2-gastgeberin-b`);
    const pack = await ses(b, async (s) => {
      const state = await s.net.store.exportState();
      const { encodeWorld } = await import('/assets/js/os/store/apps/glimmer/save/codec.js');
      return { hash: await s.net.store.hash(state), text: encodeWorld(state) };
    });
    fs.writeFileSync(path.join(run.dir, f.id + '-inhalt5.glimmertal.world'), pack.text);
    metrics.worlds[f.id] = { sourceRev: f.source.rev, expected: f.expected, first, second, exported: { hash: pack.hash } };
    if (f.keep) {
      const state = load(pack.text);
      const pure = applyDelta(f.source, liftOf(f.source));
      const expect = {
        file: 'lindhain-drei-gaben-inhalt5.glimmertal.world',
        from: 'lindhain-drei-gaben-0.9.glimmertal.world',
        made: `browser/6p.mjs, Lauf ${run.id}: im Store (Fassung ${metrics.store}, Inhaltsstand ${CONTENT}) mit A gehoben, gemeinsam gesichert, mit B als Gastgeberin geöffnet und exportiert`,
        worldId: state.worldId,
        rev: state.rev,
        hash: await hashState(state),
        content: state.records.world.info.content,
        storyPlace: { himmelsinseln: state.records.storyPlace.himmelsinseln },
        chapters: Object.keys(state.records.story),
        liftedHash: await hashState(pure),
      };
      assert.equal(expect.hash, pack.hash);
      fs.writeFileSync(path.join(run.dir, 'lindhain-drei-gaben-inhalt5.expect.json'), JSON.stringify(expect, null, 2) + '\n');
    }
    await save(b, a);
    await leave(a);
    await leave(b);
  }
} catch (error) {
  metrics.error = portable(error.stack ?? error.message);
  checks.check(portable(error.message), false);
  for (const [i, p] of profiles.entries()) await shot(p, `fehler-${i}`).catch(() => {});
} finally {
  const logs = profiles.flatMap((p) => p.logs).map(portable);
  const failures = checks.done(logs);
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
    'Aufruf: GLIMMER_URL=' + BASE + ' python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/6p.mjs',
    'Arbeitskopie ' + WHERE + ' · HEAD ' + commit + ' (mit ungesicherten Änderungen möglich)',
    'Node ' + process.version + ' · ' + metrics.platform + ' · Chromium ' + metrics.chromium + ' headless, stumm',
    ...checks.lines.map(portable),
    '',
  ].join('\n'));
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
  for (const p of profiles) await p.close();
  process.exitCode = failures ? 1 : 0;
}
