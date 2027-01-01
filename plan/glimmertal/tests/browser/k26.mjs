// k26 · Leuchtbaum (P2), Herz der Krone (G17), Brunnen und Festschmuck (G15), Bauten der Bewohner (G14).
//   GLIMMER_URL=http://127.0.0.1:<port> python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k26.mjs [--bilder]
// 1 Bilder aus der Prüfseite pages/k26.html: Leuchtbaum vom Hofplateau am Tag und nachts, der Marktplatz an allen vier Festen, der
//   Brunnen in einer gehobenen 1.1-Welt, Tafel und Bank am Rathaus. --bilder hört danach auf (ein Profil, kurz, ohne Sperre erlaubt).
// 2 Zwei Profile, Welt mit erledigten Aufträgen und Geschichten: Die Bauten stehen am Morgen auf beiden Geräten, am Fadenkreuz stehen
//   beide Namen, Pims Drache steht am Himmel. Ein eigener Block an ihrer Stelle bleibt.
// 3 Blütenfest: Schmuck auf beiden Geräten im Bild, in der Welt kein Block mehr als vorher.
// 4 tal-frueh-1.1: Nach dem Heben stehen Brunnen und Stamm auf beiden Geräten, im Brunnen steht Wasser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, PLAN, assertServer, closeAll, desktop, launch, mod, openContext, runDir, sleep, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { openSaved } from './2i-hof-hilfen.mjs';
import { playedWorld, open } from '../szenen/welt.mjs';

await assertServer();
const load = (file) => import(mod(`glimmer/${file}`));
const { decodeWorld, encodeWorld, validateWorld } = await load('save/codec.js');
const { rehearseLift } = await load('save/lift.js');
const { blockTable } = await load('content/catalog.js');
const { validatePlace } = await load('place-format.js');
const { tickAt } = await load('sim/clock.js');
const { weatherOf } = await load('content/farm.js');
const { festivalToday } = await load('sim/village.js');
const { VILLAGE_BUILDS } = await load('content/people/builds.js');
const { PEOPLE } = await load('content/people/index.js');
const { FEST_DECOR } = await load('content/people/festschmuck.js');
const { WELL_CELLS } = await load('content/places/lindhain.js');
const codec = { blocks: blockTable(), validatePlace };
const OLD = 'tal-frueh-1.1.glimmertal.world', oldText = fs.readFileSync(path.join(PLAN, 'tests/fixtures/saves', OLD), 'utf8'), old = decodeWorld(oldText, codec);

const run = runDir('k26'), t = tally(), only = process.argv.includes('--bilder'), browser = await launch(), logs = [];
const add = (a, b) => a.map((v, i) => v + b[i]);
const save = (name, url) => fs.writeFileSync(path.join(run.dir, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'));

async function pictures() {
  const ctx = await openContext(browser, { width: 960, height: 600, tag: 'Bild: ' }), { page } = ctx;
  await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/k26.html`);
  await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
  const world = (state) => page.evaluate((text) => window.T.load(text), encodeWorld(state));
  const shot = async (name, view) => save(name, await page.evaluate((v) => window.T.shot(v), view));
  const YARD = { eye: [14, 22.6, 2], at: [62, 40, -54] };
  await world(playedWorld('finale', 'krone'));
  await shot('leuchtbaum-tag-vorher', { ...YARD, minute: 720 });
  await world(playedWorld('finale', 'abspann'));
  await shot('leuchtbaum-tag', { ...YARD, minute: 720 });
  await shot('leuchtbaum-nacht', { ...YARD, minute: 30 });
  const MARKET = { from: 'lindhain/market', eye: [-1.5, 3.4, 7], at: [2.2, 0.8, -0.5] };
  await shot('fest-bluete', { ...MARKET, season: 'spring', fest: 'danach' });
  await shot('fest-bluete-vor-dem-finale', { ...MARKET, season: 'spring', fest: true });
  await shot('fest-sommer', { from: 'lindhain/market', eye: [-1.5, 3.6, 4], at: [-7, 0.5, -1], season: 'summer', fest: true });
  await shot('fest-ernte', { from: 'lindhain/market', eye: [-3, 3, 3.6], at: [-7.5, 0.6, -1], season: 'autumn', fest: true });
  await shot('fest-lichter', { ...MARKET, season: 'winter', fest: true, minute: 1230 });
  const lifted = rehearseLift(old, { validate: (state) => validateWorld(state, codec) }).state;
  await world(lifted);
  await shot('alte-welt-brunnen', { ...MARKET, season: 'summer' });
  const built = structuredClone(playedWorld('finale', 'abspann')), door = open(built, { scenes: [] }).anchor('lindhain', 'door.hedda');
  const [bench, board] = ['bank', 'tafel'].map((id) => VILLAGE_BUILDS.find((x) => x.id === id).cells.map((c) => ({ pos: add(door, c), blockId: c[3] })));
  built.blockEdits = [...built.blockEdits, ...bench, ...board].sort((x, y) => x.pos[1] - y.pos[1] || x.pos[2] - y.pos[2] || x.pos[0] - y.pos[0]);
  built.records.villageBuild = { tafel: { day: 5, cells: board.map((x) => x.pos) } };
  await world(built);
  await shot('tafel-und-bank', { from: 'lindhain/door.hedda', eye: [-0.6, 1.9, -5], at: [-1, 1.3, -1] });
  t.check('zehn Bilder aus der Prüfseite', fs.readdirSync(run.dir).filter((f) => f.endsWith('.png')).length === 10);
  logs.push(...ctx.logs);
  await ctx.ctx.close();
}

async function player(tag) {
  const p = await openContext(browser, { width: 1280, height: 800, tag: `${tag}: ` });
  p.page.setDefaultTimeout(12000);
  await desktop(p.page);
  assert.ok(await storeInstall(p.page));
  p.tag = tag;
  return p;
}
const both = (pair, fn) => Promise.all(pair.map(fn));
/** Morgenkarte schließen und aus den Augen der Figur sehen, damit nichts vor dem Bild steht. */
async function clear(p) {
  const card = p.page.locator(`${WIN} [data-glim-summary]`);
  await card.waitFor({ timeout: 6000 }).catch(() => {});
  if (await card.isVisible()) await card.locator('[data-act="close"]').click();
  await card.waitFor({ state: 'hidden' });
  await dbg(p, (d) => { d.stage.camera.setMode('first'); });
}
const picture = (p, name) => p.page.locator(`${WIN} .glim-play`).screenshot({ path: path.join(run.dir, `${name}.png`) });
async function begin([a, b], worldId, text) {
  for (const p of [a, b]) if (!await stateIs(p, 'menu', 200)) { await desktop(p.page); await storeInstall(p.page); }
  await a.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k26.world', mimeType: 'application/json', buffer: Buffer.from(text) });
  await a.page.locator(`${WIN} .glim-world[data-world="${worldId}"]`).waitFor();
  await openSaved(a, worldId);
  await b.page.locator(way('join')).click();
  assert.ok((await connect(a, b)).ok, 'verbunden');
}
const settled = (p) => until(p, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0; }, null, 25000);
const hint = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim-hud`)?.innerText ?? '', WIN);
const blocksOf = (p, cells) => dbg(p, (d, list) => list.map((pos) => d.block(...pos)), cells);
/** Stand nach dem Abspann, beide an den genannten Stellen. */
function world(day, hour, places, id) {
  const state = structuredClone(playedWorld('finale', 'abspann')), w = open(state, { scenes: [] });
  state.worldId = id;
  state.clock = { ...state.clock, tick: tickAt(day, hour) };
  state.records.calendar = { ...state.records.calendar, main: { ...state.records.calendar?.main, day } };
  Object.values(state.actors).sort((x, y) => x.slot - y.slot).forEach((actor, i) => { const [place, anchor, off] = places[i]; actor.pos = add(w.anchor(place, anchor), off); });
  return { state, w };
}

try {
  await pictures();
  if (!only) {
    const pair = await both(['A', 'B'], player), [a, b] = pair;

    // 2 · Bauten
    let day = 8;
    const seed = playedWorld('finale', 'abspann').seed;
    while (weatherOf(seed, day) !== 'sun' || festivalToday(tickAt(day, 10), {})) day += 1;
    const { state, w } = world(day, 10, [['lindhain', 'door.hedda', [-1, 0, -3.2]], ['lindhain', 'work.pim', [-2.5, 0, 4.5]]], 'k26-bauten');
    const actor = Object.keys(state.actors)[0];
    state.records.villageQuest = Object.fromEntries(PEOPLE.map(({ id }) => [id, { stage: 'completed', day: 3 }]));
    state.records.sideStory = Object.fromEntries(PEOPLE.map(({ id }) => [id, { step: 'frei', done: [], reward: { itemId: 'item.honey', count: 1, by: actor, day: 4 } }]));
    const own = add(w.anchor('altwald', 'eingang'), [0, 0, 2]);
    state.blockEdits = [...state.blockEdits, { pos: own, blockId: 'block.glass' }].sort((x, y) => x.pos[1] - y.pos[1] || x.pos[2] - y.pos[2] || x.pos[0] - y.pos[0]);
    await begin(pair, state.worldId, encodeWorld(state));
    const want = VILLAGE_BUILDS.filter((x) => x.id !== 'linden.hof' && !x.when.fund);
    const all = await both(pair, (p) => until(p, (d, n) => Object.keys(d.records().villageBuild).length === n, want.length, 15000));
    const cells = want.flatMap((x) => x.cells.map((c) => [add(w.anchor(x.place, x.anchor), c), c[3]])).map(([pos, id]) => [pos, String(pos) === String(own) ? 'block.glass' : id]);
    const got = await both(pair, (p) => blocksOf(p, cells.map(([pos]) => pos)));
    t.check(`alle ${want.length} Bauten stehen auf beiden Geräten, der eigene Block bleibt`, all.every(Boolean) && got.every((list) => list.every((id, i) => id === cells[i][1])), JSON.stringify(got[0].filter((id, i) => id !== cells[i][1])));
    await both(pair, settled);
    await both(pair, clear);
    await dbg(a, (d) => d.look(Math.PI, -0.12));
    await dbg(b, (d) => d.look(-Math.atan2(7.5, 7.5), 0.72));
    await sleep(900);
    const read = await hint(a);
    t.check('Fadenkreuz: Tafel mit beiden Namen', /Tafel · Für \S+ und \S+, die das Licht heimgebracht haben\. Lindhain/.test(read), read.match(/Tafel[^\n]*/)?.[0] ?? read.slice(0, 200));
    const kinds = await both(pair, (p) => dbg(p, (d) => d.scene().props.filter((x) => String(x.id).startsWith('dorf.')).map((x) => x.kind).sort()));
    t.check('Glocke, Tafel und Drache auf beiden Geräten im Bild', kinds.every((k) => k.join() === 'drachen,glocke,tafel'), JSON.stringify(kinds));
    await picture(a, 'tafel-mit-namen');
    await picture(b, 'pims-drache');
    t.check('beide Geräte gleich', !!await sameLive(a, b, 14000));

    // 3 · Blütenfest
    await both(pair, (p) => p.page.reload());
    let fest = 1;
    while (festivalToday(tickAt(fest, 12), {})?.season !== 'spring') fest += 1;
    const spring = world(fest, 12, [['lindhain', 'market', [-0.4, 0, 3.4]], ['lindhain', 'market', [-1.8, 0, 4.4]]], 'k26-bluete');
    await begin(pair, spring.state.worldId, encodeWorld(spring.state));
    await both(pair, settled);
    await both(pair, clear);
    for (const p of pair) await dbg(p, (d) => d.look(-0.79, -0.25));
    await sleep(900);
    const market = spring.w.anchor('lindhain', 'market'), blooms = FEST_DECOR.spring.cells.map(([x, y, z]) => add(market, [x, y, z]));
    const shown = await both(pair, (p) => dbg(p, (d) => d.scene().props.filter((x) => x.kind === 'blumen' && x.mode === 'leuchten').length));
    const real = await both(pair, (p) => blocksOf(p, blooms));
    t.check('Blütenfest: Das Beet am Brunnen leuchtet auf beiden Geräten, in der Welt steht keine Blüte', shown.every((n) => n === 1) && real.every((list) => list.every((id) => !/wild_/.test(id))), JSON.stringify(shown));
    await picture(a, 'bluetenfest-partie');
    t.check('beide Geräte gleich', !!await sameLive(a, b, 14000));

    // 4 · Alte Welt
    await both(pair, (p) => p.page.reload());
    await begin(pair, old.worldId, oldText);
    const patched = await both(pair, (p) => until(p, (d) => { const x = d.sim.readState().records.world.info.patched; return x?.includes('p2') && x.includes('g15'); }, null, 15000));
    const lifted = open(rehearseLift(old, { validate: (s) => validateWorld(s, codec) }).state, { scenes: [] }), well = lifted.anchor('lindhain', 'brunnen');
    const list = WELL_CELLS.map(([x, y, z, id]) => [add(well, [x, y, z]), id]), there = await both(pair, (p) => blocksOf(p, list.map(([pos]) => pos)));
    t.check('alte Welt: Brunnen auf beiden Geräten', patched.every(Boolean) && there.every((x) => x.every((id, i) => id === list[i][1])));
    const level = await both(pair, (p) => until(p, (d, pos) => d.waterAt(...pos) > 0, well, 8000));
    t.check('alte Welt: Im Brunnen steht Wasser', level.every(Boolean));
    const trunk = await both(pair, (p) => blocksOf(p, [[62, 20, -54], [62, 35, -54], [62, 50, -54]]));
    t.check('alte Welt: Der Leuchtbaum steht', trunk.every((x) => x.every((id) => id === 'block.log')), JSON.stringify(trunk[0]));
    t.check('beide Geräte gleich', !!await sameLive(a, b, 14000));
    logs.push(...a.logs, ...b.logs);
  }
} catch (err) {
  t.check('Lauf ohne Abbruch', false, String(err?.stack ?? err).split('\n').slice(0, 6).join(' | '));
} finally {
  const failed = t.done(logs);
  fs.writeFileSync(path.join(run.dir, 'messwerte.txt'), `${t.lines.join('\n')}\n`);
  await closeAll(browser);
  process.exit(failed ? 1 : 0);
}
