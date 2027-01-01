// Store-Abnahme 0.9: 0.8-Import, echter Koop, drei Kapitel, drei Gaben und Rollenwechsel.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { BASE, PLAN, WHERE, assertServer, desktop, inRegistry, mod, openProfile, runDir, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, handFree, sameLive, ses, stateIs, until, walkTo, way } from './1i-licht-mess.mjs';
import { face, openSaved, panel, records } from './2i-hof-hilfen.mjs';
import { agreeHere } from './6i-hilfen.mjs';
import { calmDown } from './waechter-hilfen.mjs';
import { deed, visit } from './dorf-hilfen.mjs';
import { go } from './7q-hilfen.mjs';
const { VERSIONS } = await import(mod('glimmer/versions.js'));

await assertServer();
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const run = runDir('5i-store', day);
const checks = tally();
const profiles = [];
const metrics = { address: BASE, checkout: WHERE, node: process.version, platform: process.platform, connections: [], walked: [], heads: [] };
const original = fs.readFileSync(path.join(PLAN, 'berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world'), 'utf8');
const former = JSON.parse(original).world;
const [lake, mine, moor] = await Promise.all(['spiegelsee', 'kammgebirge', 'daemmermoor']
  .map(async (id) => (await import(mod(`glimmer/content/chapters/${id}.js`))).default));
const chapters = [lake, mine, moor];
const node = (p, selector) => p.page.locator(`${WIN} ${selector}`);
const journal = '[data-view="journal"][data-open="true"]';
const command = (p, key) => node(p, `${journal} [data-key="${key}"]`);
const shot = (p, label) => p.shot(path.join(run.dir, label + '.png'));
const center = ([x, y, z]) => [x + 0.5, y, z + 0.5];
const portable = (text) => text.replaceAll(os.homedir(), '~');

async function setup(name) {
  const p = await openProfile(`5i-${run.id}-${name}`, { fresh: true, width: 1440, height: 900, headless: true });
  profiles.push(p);
  p.page.setDefaultTimeout(10000);
  await desktop(p.page);
  assert.ok(await storeInstall(p.page));
  assert.equal(await inRegistry(p.page, (r) => r.info('glimmer').v), VERSIONS.app);
  metrics.chromium = p.ctx.browser().version();
  return p;
}

async function pair(host, guest) {
  await guest.page.locator(way('join')).click();
  const result = await connect(host, guest);
  assert.ok(result.ok, 'Store-Profile spielen gemeinsam');
  metrics.connections.push(result.ms);
}

async function synchronized(a, b) {
  const result = await sameLive(a, b, 14000);
  assert.ok(result, 'Welt-ID, Revision und Hash stimmen auf beiden Profilen überein');
  metrics.heads.push(result);
  return result;
}

async function save(host, guest) {
  await handFree(host);
  await host.page.keyboard.press('Escape');
  await host.page.locator(panel('save')).click();
  await host.page.waitForFunction(() => document.querySelector('.glim')._glimmer.session.net?.saved === 'both');
  return synchronized(host, guest);
}

async function leave(p) {
  const menu = p.page.locator(panel('menu'));
  for (let attempt = 0; attempt < 3 && !await menu.isVisible(); attempt++) {
    if (await stateIs(p, 'playing', 300)) await p.page.keyboard.press('Escape');
    await menu.waitFor({ timeout: 500 }).catch(() => {});
  }
  await menu.click();
  assert.ok(await stateIs(p, 'menu'));
}

async function openChapter(p) {
  await p.page.keyboard.press('KeyJ');
  await node(p, journal).waitFor();
  await command(p, 'tab-chapter').click();
}

async function journalAction(p, key) {
  await openChapter(p);
  await confirmed(p, () => command(p, key).click());
  await command(p, 'close').click();
}

// Die Wahl einer Gabe legt sie in die Hand und schließt das Tagebuch selbst (play.js onGift, wie beim Formstab in 4i).
async function chooseGift(p, id) {
  await openChapter(p);
  await command(p, id).click();
  await node(p, journal).waitFor({ state: 'hidden' });
}

async function confirmed(p, input) {
  const previous = await dbg(p, (d) => d.lastResult()?.actionId ?? -1);
  await input();
  const got = await until(p, (d, previous) => {
    const next = d.lastResult();
    return next && next.actionId !== previous && !d.pending() ? next : null;
  }, previous);
  assert.ok(got?.accepted, `Aktion abgelehnt: ${JSON.stringify({ got, pos: await dbg(p, (d) => d.me().pos) })}`);
}

async function step(profiles, id, key) {
  for (const p of profiles) {
    assert.ok(await until(p, (d, [id, key]) => d.records().story?.[id]?.step === key, [id, key]),
      `${id} erwartet ${key}: ${JSON.stringify((await records(p)).story)}`);
  }
}

async function point(p, placeId, anchorId) {
  const at = await dbg(p, (d, [placeId, anchorId]) => d.world.anchors().find((a) => a.placeId === placeId && a.id === anchorId)?.pos,
    [placeId, anchorId]);
  assert.ok(at, `Weltanker ${placeId}/${anchorId}`);
  return center(at);
}

// Auf ebenen Bodenflächen ermittelt die Prüfung Wegpunkte aus den echten Weltzellen. Die W-Taste bewegt die Figur.
async function walk(p, target) {
  const route = await dbg(p, (d, [tx, y, tz]) => {
    const start = [Math.floor(d.me().pos[0]), Math.floor(d.me().pos[2])];
    const end = [Math.floor(tx), Math.floor(tz)];
    const queue = [start];
    const byCell = new Map([[start.join(), null]]);
    const passable = (x, z) => d.world.inBounds(x, y, z) && Math.hypot(x - tx, z - tz) < 70
      && d.blocks.list[d.world.getIndex(x, y - 1, z)]?.solid
      && d.block(x, y, z) === 'block.air' && d.block(x, y + 1, z) === 'block.air';
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      if (current.join() === end.join()) break;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = [current[0] + dx, current[1] + dz];
        if (byCell.has(next.join()) || !passable(...next)) continue;
        byCell.set(next.join(), current);
        queue.push(next);
      }
    }
    if (!byCell.has(end.join())) return null;
    const cells = [];
    for (let current = end; current; current = byCell.get(current.join())) cells.unshift(current);
    const turns = [];
    let prior;
    for (let i = 1; i < cells.length; i++) {
      const diff = cells[i].map((n, axis) => n - cells[i - 1][axis]).join();
      if (prior && prior !== diff) turns.push([cells[i - 1][0] + .5, y, cells[i - 1][1] + .5]);
      prior = diff;
    }
    return [...turns, [tx, y, tz]];
  }, target);
  assert.ok(route, `Kein ebener Weg von ${await dbg(p, (d) => d.me().pos)} nach ${target}`);
  if (await direct(p, ...route) === 'versetzt') await walk(p, target);
}

async function direct(p, ...points) {
  const guest = await dbg(p, (d) => d.role === 'guest');
  for (const target of points) {
    const moved = await walkTo(p, target, { guest, tol: .3, timeout: 24000 });
    if (moved.moved) return 'versetzt';                       // eine Szene hat die Figur umgestellt: von dort neu suchen
    assert.ok(moved.ok, `Weg zu ${target} endet bei ${moved.pos}`);
    assert.ok(Math.abs(moved.pos[1] - target[1]) < 0.8, `Füße bei ${moved.pos}, Zielhöhe ${target[1]}`);
    metrics.walked.push({ role: guest ? 'guest' : 'host', target, ...moved });
  }
}

async function actTogether(pair, action) {
  for (const p of pair) await (action === 'agree' ? agreeHere(p) : journalAction(p, action));      // Rätsel weiter im Tagebuch, Zustimmen mit Q (G1)
}

async function attend(pair, mark) {
  const target = await point(pair[0], mark.placeId, mark.anchorId);
  await Promise.all(pair.map((p) => walk(p, target)));
  return target;
}

async function verifyBlock(pair, pos, wanted) {
  for (const p of pair) {
    assert.ok(await until(p, (d, [at, id]) => d.block(...at) === id, [pos, wanted]), `${pos} erwartet ${wanted}`);
  }
}

async function mineOre(pair) {
  const [a, b] = pair;
  const [x, y, z] = await point(a, mine.id, 'erzader');
  // Die Treppe beginnt am hölzernen Sturz und fällt bis zum Fördergang ab.
  await Promise.all(pair.map(async (p) => {
    await walk(p, [x, y + 7, z - 9]);
    await direct(p, [x, y, z - .8], [x, y, z]);
  }));
  const ore = [Math.floor(x) - 2, y + 1, Math.floor(z)];
  await verifyBlock(pair, ore, 'block.ore_glimmer');
  await face(a, [ore[0] + .9, ore[1] + .5, ore[2] + .5]);
  assert.ok(await until(a, (d, at) => d.target()?.hit?.join() === at.join(), ore));
  await confirmed(a, () => node(a, '.glim-play canvas').click());
  await verifyBlock(pair, ore, 'block.air');
  await actTogether([a, b], 'agree');
  await step(pair, mine.id, 'winde');
}

async function leaveMine(pair) {
  const [x, y, z] = await point(pair[0], mine.id, 'erzader');
  await Promise.all(pair.map(async (p) => {
    await walk(p, [x, y, z]);
    // Der Eingabehelfer springt bei einer festen Stufe. Die Blickrichtung bleibt am Treppenweg.
    await direct(p, [x, y + 7, z - 9]);
  }));
}

async function explore(pair, chapter) {
  const start = chapter.steps.find((s) => s.id === 'start');
  const stations = chapter.steps.find((s) => s.agree === 'stations');
  const fight = chapter.steps.find((s) => s.agree === 'encounter');
  const gift = chapter.steps.find((s) => s.then?.some(({ op }) => op === 'grant')).then[0].abilityId;
  await visit(pair, chapter.id, 'auftakt');
  const stone = await point(pair[0], start.mark.placeId, start.mark.anchorId);
  await Promise.all(pair.map((p) => go(p, stone, { near: 1.5 })));
  await attend(pair, start.mark);
  await actTogether(pair, 'agree');
  await step(pair, chapter.id, start.next);
  if (chapter === mine) await mineOre(pair);

  const west = await point(pair[0], stations.mark.placeId, stations.mark.anchorId);
  const east = await point(pair[1], stations.partnerMark.placeId, stations.partnerMark.anchorId);
  await Promise.all([walk(pair[0], west), walk(pair[1], east)]);
  const gate = stations.then[0].offsets.map((offset) => offset.map((n, i) => n + Math.floor(west[i])));
  await verifyBlock(pair, gate[0], stations.then[0].blockId);
  await agreeHere(pair[0], 'mark');
  await step(pair, chapter.id, stations.id);
  await agreeHere(pair[1], 'partnerMark');
  await step(pair, chapter.id, fight.id);
  for (const pos of gate) await verifyBlock(pair, pos, 'block.air');
  await attend(pair, fight.mark);
  await actTogether(pair, `riddle-${fight.encounter.answer}`);
  await calmDown(pair, chapter.id);
  await step(pair, chapter.id, fight.next);
  await actTogether(pair, 'agree');
  await step(pair, chapter.id, 'probe');
  for (const p of pair) assert.deepEqual((await records(p)).ability[gift], { from: chapter.id });
  await shot(pair[0], chapter.id);
  checks.check(`${chapter.id} · beide Stationen, Gatter, friedlicher Wächter und gemeinsame Gabe`, true);
  if (chapter === mine) await leaveMine(pair);
  await deed(pair, chapter.id, 'probe');
  await visit(pair, chapter.id, 'heimkehr', { by: pair[1] });
  checks.check(`${chapter.id} · beginnt und endet bei einem Menschen aus Lindhain`, true);
}

async function useGift(pair, profile, { id, pos, stand, after }) {
  await walk(profile, center(stand));
  await chooseGift(profile, id);
  await face(profile, [pos[0] + .5, pos[1] - .01, pos[2] + .5]);
  assert.ok(await until(profile, (d, [pos, id]) => {
    const target = d.target();
    return (id === 'steinruf' ? target?.hit?.join() === [pos[0], pos[1] - 1, pos[2]].join() : target?.adjacent?.join() === pos.join());
  }, [pos, id]), `Hofziel ${id} bei ${pos}`);
  await confirmed(profile, () => node(profile, '.glim-play canvas').click({ button: 'right' }));
  await verifyBlock(pair, pos, after);
}

async function farmPlots(p, count) {
  const plots = await dbg(p, (d, count) => {
    const found = [];
    for (let z = 12; z >= 6; z--) for (let x = -10; x < 11; x++) {
      const row = { pos: [x, 20, z], stand: [x, 20, z + 2] };
      if (found.some(({ pos }) => Math.hypot(pos[0] - x, pos[2] - z) < 3)) continue;
      if ([row.pos, row.stand].some(([x, y, z]) => d.block(x, y - 1, z) !== 'block.grass'
        || d.block(x, y, z) !== 'block.air' || d.block(x, y + 1, z) !== 'block.air')) continue;
      found.push(row);
      if (found.length === count) return found;
    }
    return found;
  }, count);
  assert.equal(plots.length, count, 'Freie Hofzellen für die Gaben');
  return plots;
}

try {
  const a = await setup('a');
  const b = await setup('b');
  await node(a, '[data-field="world-file"]').setInputFiles({
    name: 'lindhain-altwald-0.8.glimmertal.world', mimeType: 'application/json', buffer: Buffer.from(original),
  });
  await openSaved(a, former.worldId);
  await pair(a, b);
  metrics.imported = await Promise.all([a, b].map((p) => dbg(p, (d) => {
    const { places, records, rev } = d.sim.readState();
    return { role: d.role, rev, content: records.world?.info?.content, story: records.story,
      placements: places.map(({ origin, place }) => ({ id: place.id, origin })) };
  })));
  for (const chapter of chapters) await step([a, b], chapter.id, 'auftakt');
  for (const p of [a, b]) {
    const actual = await records(p);
    for (const id of ['prolog', 'altwald']) assert.deepEqual(actual.story[id], former.records.story[id]);
    for (const id of ['thread', 'formstab']) assert.deepEqual(actual.ability[id], former.records.ability[id]);
  }
  assert.ok(await synchronized(a, b));
  checks.check('0.8-Hof migriert im Store; alter Prolog, Altwald und Gaben sind auf beiden Profilen erhalten', true);
  if (!(await records(a)).storySettings?.main?.peaceful) await journalAction(a, 'peaceful');
  for (const chapter of chapters) await explore([a, b], chapter);
  await Promise.all([a, b].map((p, i) => go(p, [i + 0.5, 20, 14.5], { near: 3 })));
  const plots = await farmPlots(a, 6);
  const gifts = [
    { id: 'wasserform', after: 'block.water' },
    { id: 'steinruf', after: 'block.grass' },
    { id: 'lichtsaat', after: 'block.lichtsaat' },
  ].map((gift, i) => ({ ...gift, ...plots[i] }));
  for (let i = 0; i < gifts.length; i++) await useGift([a, b], i === 1 ? b : a, gifts[i]);
  await shot(a, 'hof-gaben');
  checks.check('Wasserform, Steinruf und Lichtsaat verändern je eine Hofzelle auf beiden Profilen', true);

  const binding = await Promise.all([a, b].map((p) => dbg(p, (d) => d.actorId)));
  const head = await save(a, b);
  await leave(a);
  await leave(b);
  await openSaved(b, former.worldId);
  await pair(b, a);
  assert.equal(await dbg(b, (d) => d.role), 'host');
  assert.deepEqual(await Promise.all([a, b].map((p) => dbg(p, (d) => d.actorId))), binding);
  const resumed = await synchronized(b, a);
  assert.equal(resumed.worldId, head.worldId);
  assert.ok(resumed.rev >= head.rev);
  for (const gift of gifts) await verifyBlock([a, b], gift.pos, gift.after);
  for (const chapter of chapters) await step([a, b], chapter.id, 'frei');
  checks.check('Rollenwechsel, Kapitelfortschritt und Hofänderungen bleiben erhalten', true);
  const resumedGifts = gifts.map(({ id, after }, i) => ({ id, after, ...plots[i + gifts.length] }));
  for (let i = 0; i < resumedGifts.length; i++) await useGift([b, a], i === 1 ? a : b, resumedGifts[i]);
  checks.check('Wasserform, Steinruf und Lichtsaat wirken nach Rollenwechsel erneut auf je einer Hofzelle', true);
  const final = await save(b, a);
  const pack = await ses(b, async (s) => {
    const state = await s.net.store.exportState();
    const { encodeWorld } = await import('/assets/js/os/store/apps/glimmer/save/codec.js');
    return { state, hash: await s.net.store.hash(state), text: encodeWorld(state) };
  });
  assert.equal(pack.state.rev, final.rev);
  assert.equal(pack.hash, final.hash);
  assert.equal(pack.state.worldId, final.worldId);
  fs.writeFileSync(path.join(run.dir, 'lindhain-drei-gaben-1.0.glimmertal.world'), pack.text);
  metrics.fixture = { ...final, story: pack.state.records.story, ability: pack.state.records.ability, gifts, resumedGifts };
  await shot(b, '05-rollentausch');
} catch (error) {
  metrics.error = portable(error.stack ?? error.message);
  checks.check(portable(error.message), false);
  for (const [i, p] of profiles.entries()) await shot(p, `fehler-${i}`);
} finally {
  const logs = profiles.flatMap((p) => p.logs).map(portable);
  const failures = checks.done(logs);
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), checks.lines.join('\n') + '\n');
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
  for (const p of profiles) await p.close();
  process.exitCode = failures ? 1 : 0;
}
