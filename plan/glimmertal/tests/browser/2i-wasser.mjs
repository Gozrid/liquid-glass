// 2I · Prüftor Wasserprobe am Hof mit zwei stummen Browserprofilen.
// GLIMMER_URL=http://127.0.0.1:8012 node plan/glimmertal/tests/browser/2i-wasser.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, assertServer, openProfile, desktop, storeInstall, runDir, tally, sleep, mod } from '../lib.mjs';
import { WIN, dbg, until, way, stateIs, newWorld, connect, loaded, liveHead, sameLive, sameHead } from './1i-licht-mess.mjs';
import { air, block, go, look, press, dig, plug, use, end, save, openWorld } from './2i-wasser-hilfen.mjs';

const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const started = performance.now();
await assertServer();
const run = runDir('2i-wasser');
const t = tally();
const upper = [11, 10, 9, 8].map((z) => [-10, 19, z]);
const fall = [-10, 18, 8];
const channel = Array.from({ length: 9 }, (_, i) => [-11 - i, 18, 8]);
const lips = channel.map(([x, , z]) => [x, 19, z]);
const arm = [[-9, 19, 9], [-8, 19, 9]];
const cells = [...upper, fall, ...channel, ...lips, ...arm];
const flat = [7, 6, 5, 4];
const zeros = (n) => Array(n).fill(0);
const levels = (high, low, long, side) => [...high, low, ...long, ...zeros(lips.length), ...side];
const full = levels(flat, 8, [7, 6, 5, 4, 3, 2, 1, 0, 0], [0, 0]);
const withArm = [...full.slice(0, -2), 4, 3];
const near = [-13, 19, 7];
const far = [-10, 19, 0];
const source = [-10, 19, 12];
const metrics = { address: BASE, workspace: WHERE, node: process.version, cells, stages: {} };
const j = JSON.stringify;
const profiles = {};
const logs = [];
const shot = (p, file) => p.page.locator(`${WIN} .glim-play canvas`).first()
  .screenshot({ path: path.join(run.dir, file + '.jpg'), type: 'jpeg', quality: 78 });
const read = (p, edited) => dbg(p, (d, { cells, edited }) => ({
  water: d.water(), levels: cells.map((c) => d.waterAt(...c)), edited: edited.map(([c, id]) => d.block(...c) === id),
  mesh: d.stats().water, sound: { count: d.audio().sounds.played.water, loop: d.audio().sounds.loops.water }, pos: d.me().pos,
}), { cells, edited });

async function dryOrWet(p, edited) {
  const deadline = performance.now() + 10000;
  for (;;) {
    const s = await read(p, edited);
    if (s?.water.queued === 0 && s.edited.every(Boolean)) return s;
    if (performance.now() > deadline) throw new Error(`Wasser oder Blockänderungen nicht angekommen: ${j(s)}`);
    await sleep(40);
  }
}
async function stage(name, expected, edited = [], clickAt = null) {
  const [a, b] = await Promise.all([
    dryOrWet(profiles.A, edited),
    dryOrWet(profiles.B, edited).then((s) => ({ ...s, elapsed: clickAt === null ? null : Math.round(performance.now() - clickAt) })),
  ]);
  const head = await sameLive(profiles.A, profiles.B, 10000);
  const state = { a, b, head, expected };
  metrics.stages[name] = state;
  t.check(`${name}: erwartete Wasserstufen auf beiden Geräten`, j(a.levels) === j(expected) && j(b.levels) === j(expected),
    `erwartet ${j(expected)} / A ${j(a.levels)} / B ${j(b.levels)}`);
  t.check(`${name}: Wasserhash und laufender Fingerabdruck gleich`, a.water.hash === b.water.hash && !!head,
    `${a.water.hash} / ${b.water.hash} · ${head?.hash ?? 'kein gleicher Stand'}`);
  return a.water.hash;
}
async function atBrook(p) {
  await go(p, -5.1, 1.5);
  await go(p, -6.5, 5.7);
  await go(p, -8.6, 10.1);
  await go(p, -8.5, 10.3, 0.21);
}
async function viewPair(name) {
  await Promise.all([
    look(profiles.A, [-11.2, 19.1, 9]),
    look(profiles.B, [-11.25, 19.1, 8.6]),
  ]);
  await Promise.all([shot(profiles.A, `${name}-A`), shot(profiles.B, `${name}-B`)]);
}
async function sow(p, c) {
  await press(p, 'Digit5');
  await use(p, c, 'farm.till');
  assert(await until(p, (d, c) => d.block(...c) === 'block.soil', c), `Ackerboden fehlt bei ${c}`);
  await press(p, 'Digit7');
  await use(p, c, 'farm.sow');
  assert(await until(p, (d, c) => d.block(...c) === 'block.soil_sown', c), `Saat fehlt bei ${c}`);
}
async function toHouse(p, bedZ) {
  await go(p, -6.5, 10.6);
  await go(p, -6.5, 8.6);
  await go(p, -6.5, 5.7);
  await go(p, -5.1, 1.3);
  await go(p, -1.5, -4.4);
  await go(p, -1.5, -8.4, 0.14);
  await go(p, -3.2, bedZ, 0.22);
}
const field = (p) => dbg(p, (d, positions) => {
  const r = d.records();
  return positions.map((c) => r.field[c.join()] ?? null);
}, [near, far]);

try {
  for (const key of ['A', 'B']) profiles[key] = await openProfile(`2i-wasser-${key.toLowerCase()}`, { fresh: true, tag: key + ': ' });
  const { A, B } = profiles;
  await Promise.all([desktop(A.page), desktop(B.page)]);
  const installed = await Promise.all([storeInstall(A.page), storeInstall(B.page)]);
  t.check('Beide Profile laden Glimmertal im Store', installed.every(Boolean));
  await newWorld(A, 'Wasserprobe');
  await B.page.click(way('join'));
  const connected = await connect(A, B);
  assert(connected.ok, 'Verbindung über Codes fehlgeschlagen');
  t.check('A eröffnet, B tritt über Codes bei', connected.ok, `${connected.ms} ms`);
  assert((await Promise.all([loaded(A), loaded(B)])).every(Boolean), 'Hof nicht fertig gezeichnet');
  const world = (await liveHead(A)).worldId;
  await Promise.all([atBrook(A), atBrook(B)]);
  for (const p of [A, B]) {
    await go(p, -8.5, 11.35, 0.24);
    await look(p, [-9.5, 19.5, 12.5]);
  }
  const bank = await stage('Bach', zeros(cells.length));
  const baseline = metrics.stages.Bach;
  const sourceStages = await Promise.all([A, B].map((p) => dbg(p, (d, c) => d.waterAt(...c), source)));
  // 54 Hofquellen und das Dorfbecken sind der Grundstock. Seit Phase 5 kommen die Quellen von Spiegelsee und
  // Dämmermoor hinzu, deshalb zählt hier die gleiche Zahl auf beiden Geräten und nicht mehr genau 55.
  t.check('Hofquellen, Dorfbecken und Gebietsgewässer, Wasserflächen und Bachklang in beiden Profilen',
    [baseline.a, baseline.b].every((s) => s.water.sources >= 55 && s.mesh.quads > 0 && s.sound.count > 0 && s.sound.loop > 0)
    && baseline.a.water.sources === baseline.b.water.sources && j(sourceStages) === j([8, 8]), j([baseline.a, baseline.b].map(({ water, mesh, sound }) => ({ water, mesh, sound }))));
  await Promise.all([shot(A, '01-bach-A'), shot(B, '01-bach-B')]);
  await go(A, -8.5, 10.15, 0.22);

  for (const c of upper) await dig(A, c);
  await stage('Ebener Anfang', levels(flat, 0, zeros(channel.length), [0, 0]), upper.map((c) => [c, air]));
  await go(A, -8.5, 8.4, 0.2);
  await dig(A, fall);
  await stage('Gefälle', levels(flat, 8, zeros(channel.length), [0, 0]), [[fall, air]]);
  // Zuerst das trockene Ende freilegen, zuletzt die Verbindung am Fuß des Gefälles.
  await go(A, -8.5, 7.5, 0.18);
  let finalClick = null;
  for (let i = channel.length - 1; i >= 0; i--) {
    await go(A, channel[i][0] + 0.5, 7.55, 0.2);
    await dig(A, lips[i]);
    await dig(A, channel[i], () => { if (i === 0) finalClick = performance.now(); });
  }
  const firstHash = await stage('Langer Auslauf', full, [...channel, ...lips].map((c) => [c, air]), finalClick);
  const observed = metrics.stages['Langer Auslauf'];
  t.check('Letzte nasse Zelle bei −17, danach zwei frei ausgegrabene trockene Zellen',
    [observed.a, observed.b].every((s) => s.levels[11] === 1 && s.levels[12] === 0 && s.levels[13] === 0),
    `Gastgerät nach letztem Mausklick in ${observed.b.elapsed} ms im Ruhestand`);
  await viewPair('03-auslauf');

  await go(B, -7.5, 10.2, 0.22);
  for (const c of arm) await dig(B, c);
  const openHash = await stage('Seitenarm des Gasts', withArm, arm.map((c) => [c, air]));
  t.check('Seitenarm hat den Wasserfingerabdruck geändert', openHash !== firstHash);
  await go(A, -13.1, 7.55, 0.22);
  await sow(A, near);
  await go(A, -13.2, 0.5);
  await sow(A, far);
  const before = await field(A);
  t.check('Beide Felder besät und ohne Kanne, zu Beginn gleich weit', before.every((f) => f?.crop && !f.wet && (f.crop.days ?? 0) === 0), j(before));

  await go(A, -13.3, 6.5);
  await go(A, -11.6, 6.6);
  await go(A, -6.55, 7.65);
  await go(A, -6.55, 10.65);
  await go(A, -8.5, 10.65, 0.23);
  await viewPair('05-offen');
  await plug(A, upper[0]);
  const closed = await stage('Verschlossen', zeros(cells.length), [[upper[0], 'block.grass']]);
  t.check('Verschließen stellt den ursprünglichen Bachhash wieder her', closed === bank, `${closed} / ${bank}`);
  await viewPair('06-verschlossen');
  await dig(A, upper[0]);
  const reopened = await stage('Wieder offen', withArm, [[upper[0], air]]);
  t.check('Erneutes Öffnen stellt Hauptgraben samt Seitenarm wieder her', reopened === openHash);

  t.check('Gemeinsam gesichert vor Neuladen', await save(A));
  await B.page.reload();
  await storeInstall(B.page);
  assert(await stateIs(A, ['paused', 'pause']), 'Gast fehlt, Gastgeberin zeigt keine Pause');
  await A.page.click(`${WIN} [data-act="again"]`);
  await B.page.click(way('join'));
  const rejoined = await connect(A, B);
  assert(rejoined.ok, 'B konnte nach Neuladen nicht beitreten');
  const reloadHash = await stage('Nach Neuladen', withArm);
  t.check('Neuladen bewahrt das Wasser', reloadHash === openHash, `${rejoined.ms} ms Verbindungszeit`);
  const pos = await dbg(B, (d) => d.me().pos);
  await look(B, [pos[0] + 4, pos[1] + 1.62, pos[2]]);
  await B.page.keyboard.down('KeyW');
  try {
    t.check('Gast kann unmittelbar nach dem Beitritt laufen',
      !!await until(B, (d, from) => Math.hypot(d.me().pos[0] - from[0], d.me().pos[2] - from[2]) > 0.12, pos, 2000));
  } finally { await B.page.keyboard.up('KeyW'); }

  await Promise.all([toHouse(A, -10.6), toHouse(B, -8.65)]);
  const evening = tickAt(1, 22);
  await dbg(A, (d, tick) => d.setClock(tick), evening);
  assert((await Promise.all([A, B].map((p) => until(p, (d, tick) => d.tick() >= tick, evening)))).every(Boolean), 'Abend fehlt');
  await use(A, [-5, 20, -11], 'rest.start');
  assert(await until(A, (d) => !!d.records().rest[d.actorId]), 'A liegt nicht im Bett');
  await use(B, [-5, 20, -9], 'rest.start');
  const morning = `${WIN} [data-glim-summary][data-day="2"]`;
  await Promise.all([A, B].map((p) => p.page.waitForSelector(morning, { timeout: 10000 })));
  t.check('Beide schlafen, beide sehen die Morgenkarte von Tag 2',
    (await Promise.all([A, B].map((p) => dbg(p, (d) => d.day())))).every((day) => day === 2));
  await B.page.locator(morning).screenshot({ path: path.join(run.dir, '08-morgen-B.jpg'), type: 'jpeg' });
  await Promise.all([A, B].map((p) => p.page.locator(morning + ' button').click()));
  const after = await Promise.all([field(A), field(B)]);
  metrics.fields = { before, after };
  t.check('Der Graben bewässert über Nacht nur das nahe Feld',
    after.every(([n, f]) => n?.crop?.days === 1 && (f?.crop?.days ?? 0) === 0 && !n.wet && !f.wet), j(after));
  t.check('Tag 2 gemeinsam gesichert', await save(A));
  await end(B);
  await end(A);
  await openWorld(B, world);
  await A.page.click(way('join'));
  const swapped = await connect(B, A);
  assert(swapped.ok, 'B konnte eigene Weltkopie nicht eröffnen');
  t.check('B eröffnet ihre Weltkopie, A tritt bei', (await dbg(B, (d) => d.role)) === 'host'
    && (await dbg(A, (d) => d.role)) === 'guest', `${swapped.ms} ms`);
  const finalHash = await stage('Andere Gastgeberin an Tag 2', withArm);
  t.check('Nach Gastgeberwechsel ist das Wasser bis zum selben Block erhalten',
    finalHash === openHash && (await Promise.all([A, B].map((p) => dbg(p, (d) => d.day())))).every((day) => day === 2));
  await Promise.all([A, B].map(async (p) => {
    await go(p, -1.5, -8.3, 0.15);
    await go(p, -1.5, -4.4, 0.18);
    await go(p, -5.1, 1.5);
    await go(p, -6.5, 5.7);
    await go(p, -6.5, 10.6);
    await go(p, -8.5, 10.6);
  }));
  await viewPair('08-gastgeberwechsel');
  t.check('Beide laufenden Stände am Ende gleich', sameHead(await liveHead(A), await liveHead(B)) || !!await sameLive(A, B));
} catch (error) {
  t.check('Ablauf vollständig', false, String(error.stack ?? error).replaceAll(process.env.GLIMMER_ROOT || process.cwd(), WHERE));
} finally {
  for (const p of Object.values(profiles)) logs.push(...p.logs);
  await Promise.all(Object.values(profiles).map((p) => p.close()));
  metrics.runtimeMs = Math.round(performance.now() - started);
  t.check('Lauf unter sechs Minuten', metrics.runtimeMs < 360000, `${(metrics.runtimeMs / 1000).toFixed(1)} s`);
  process.exitCode = t.done(logs) ? 1 : 0;
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n') + '\n');
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
}
