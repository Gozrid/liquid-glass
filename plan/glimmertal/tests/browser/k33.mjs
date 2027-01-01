// k33.mjs — Glimmertal, Korrektur G9 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8133 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k33.mjs [fahrt] [erste] [ruhe] [szene] [dorf]
//
// fahrt: spätere Fahrt an einem Regentag, bei B ist das Tagebuch offen. Blende, Ortsname und freie Sicht auf beiden Geräten, oben Sonne, unten Regen
// erste: erste Fahrt, die Blende geht ohne Loch in S20 über
// ruhe:  Szenen aus, Regentag. Goldene Krone und klarer Himmel vor dem Abspann. A drückt am Herz „Zusehen“, bei B kommt er nach zwölf Sekunden Ruhe
// szene: Szenen an, Regentag. Krone im Spiel und in S25 bei klarem Himmel, danach sofort der Abspann
// dorf:  Lindhain am Tag danach (Mittag und Abend) und am vierten Tag ohne Schmuck
import fs from 'node:fs';
import path from 'node:path';
import { assertServer, closeAll, launch, mod, runDir, sleep, tally } from '../lib.mjs';
import { WIN, sameLive } from './1i-licht-mess.mjs';
import * as H from './szene-hilfen.mjs';
import { aimCell, closeJournal, command, confirmed, lookAt, node, openJournal, useAt } from './6i-hilfen.mjs';
import { anchorCell, clockTo } from './7q-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { weatherOf } = await import(mod('glimmer/content/farm.js'));
await assertServer();
const only = process.argv.slice(2), run = runDir('k33', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, metrics = {}, NAMES = { 1: 'Lena', 2: 'Tom' }, SEED = 20261223;
const RAIN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find((d) => weatherOf(SEED, d) === 'rain' && weatherOf(SEED, d + 1) !== 'rain');
metrics.regentag = RAIN;
const browser = await launch();
const [A, B] = await Promise.all([H.profile(browser, 'A', 'computer'), H.profile(browser, 'B', 'tablet')]), pair = [A, B];
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 78 });
const CREDITS = '[data-view="credits"][data-open="true"]';
const creditsOpen = (p) => node(p, CREDITS).isVisible();
const world9 = (chapter, step, more = {}) => playedWorld(chapter, step, { day: RAIN, hour: 11, seed: SEED, names: NAMES, ...more });
const shownWeather = (p) => H.dbg(p, (d) => ({ bild: d.scene().weather?.kind ?? null, staerke: d.scene().weather?.strength ?? null, echt: d.date().weather, hoehe: Math.round(d.me().pos[1]) }));

async function part(name, { scenes = true } = {}, build, fn) {
  if (only.length && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now();
  try {
    await H.both(pair, (p) => p.page.evaluate((on) => (on ? localStorage.removeItem('glimmer.scenes') : localStorage.setItem('glimmer.scenes', JSON.stringify('aus'))), scenes));
    const world = build();
    world.worldId = `k33-${name}`;
    await H.play(A, B, world);
    await fn();
    t.check(`${name}: beide Welten sind danach gleich`, !!await sameLive(A, B, 14000));
  } catch (err) {
    t.check(`${name}: ohne Abbruch`, false, err.stack);
    for (const p of pair) { await shot(p, `abbruch-${name}-${p.tag}`).catch(() => {}); t.note(`${p.tag}: ${J(await H.dbg(p, (d) => ({ pos: d.me().pos, use: d.use(), ride: d.ride(), step: d.step()?.id, result: d.lastResult() })).catch(() => null))}`); }
  }
  metrics[`${name}Sekunden`] = Math.round((Date.now() - t0) / 1000);
  await H.both(pair, (p) => H.leave(p).catch(async () => { await p.page.reload(); await H.stateIs(p, 'menu', 5000); }));
}
/** Schreibt je Bild Blende, Ort und offene Tafeln mit. */
const trace = (p) => H.dbg(p, (d) => {
  window.__k33 = { on: true, list: [] };
  const f = () => {
    const v = document.querySelector('[data-glim-ride]'), live = d.film().live, view = d.view();
    window.__k33.list.push({ t: performance.now(), phase: d.ride().phase, black: d.ride().black, shown: v.hidden ? 0 : Number(getComputedStyle(v.firstChild).opacity), name: v.hidden ? '' : v.lastChild.textContent,
      y: d.me().pos[1], eye: view?.eye[1] ?? null, journal: !!document.querySelector('[data-view="journal"][data-open="true"]'), film: live ? live.black : null, plays: live?.phase === 'spielt' });
    if (window.__k33.on) requestAnimationFrame(f);
  };
  f();
});
const traced = (p) => p.page.evaluate(() => { window.__k33.on = false; return window.__k33.list; });
/** Beide an den Korb stellen: Die Prüfwelt beginnt schon dort. A stimmt zu, B hat danach das Tagebuch offen … */
async function ride(from, to, { journal = false, name }) {
  const c = await anchorCell(A, 'himmelsinseln', from), floor = [c[0], c[1] - 1, c[2]], goal = await anchorCell(A, 'himmelsinseln', to);
  await useAt(B, floor, 'story.travel');
  if (journal) await openJournal(B);
  await aimCell(A, floor);
  await H.both(pair, trace);
  await A.page.keyboard.press('KeyQ');
  await Promise.all(pair.map(async (p) => {
    if (!await H.until(p, (d) => d.ride().phase === 'auf' && d.ride().black < 0.75, null, 15000)) throw new Error(`${p.tag}: keine Blende`);
    await shot(p, `fahrt-${to}-${p.tag}-blende`);
  }));
  await H.both(pair, (p) => H.until(p, (d) => d.ride().phase === '', null, 15000));
  for (const p of pair) {
    const list = await traced(p), i = list.findIndex((s) => s.phase === 'zu'), black = list.findIndex((s) => s.shown >= 0.999), openAt = list.findIndex((s, k) => k > black && s.phase === 'auf'), clear = list.findIndex((s, k) => k > openAt && s.shown === 0);
    const jumped = list.findIndex((s) => s.eye !== null && Math.abs(s.eye - goal[1]) < 12), ms = (a, b) => Math.round(list[b].t - list[a].t);
    const times = { zu: ms(i, black), schwarz: ms(black, openAt), auf: ms(openAt, clear) };
    (metrics.fahrten ??= []).push({ nach: to, geraet: p.tag, ...times });
    t.check(`Fahrt nach ${to} · ${p.tag}: schließt und öffnet je in etwa einer halben Sekunde`, i > 0 && times.zu >= 400 && times.zu < 900 && times.auf >= 400 && times.auf < 900, J(times));
    t.check(`Fahrt nach ${to} · ${p.tag}: Der Sprung liegt im Schwarzen`, jumped >= black && list[jumped].shown >= 0.999, J(list[jumped]));
    t.check(`Fahrt nach ${to} · ${p.tag}: Der Ortsname „${name}“ steht da`, list.slice(i, clear).every((s) => s.name === name), list[black].name);
    if (journal && p === B) t.check('Fahrt nach korb-inseln · B: Das Tagebuch war offen und ist mit dem ersten Bild der Blende zu', list[0].journal && list.slice(i).every((s) => !s.journal));
  }
  const at = await H.both(pair, (p) => H.dbg(p, (d) => d.me().pos));
  t.check(`Fahrt nach ${to}: Beide stehen am Korb`, at.every((q) => Math.hypot(q[0] - goal[0] - 0.5, q[1] - goal[1], q[2] - goal[2] - 0.5) < 4), J(at));
}

await part('fahrt', {}, () => world9('finale', 'aufstieg'), async () => {
  await sleep(1500);
  const start = await H.dbg(A, (d) => d.me().pos[1]), [down, up] = [['korb-inseln', 'korb-tal', 'Ballonwiese am Hof'], ['korb-tal', 'korb-inseln', 'Himmelsinseln']];
  for (const [from, to, name] of start > 40 ? [down, up] : [up, down]) {
    await ride(from, to, { name, journal: to === 'korb-inseln' });
    await sleep(500);
    const now = await H.both(pair, shownWeather), above = to === 'korb-inseln';
    (metrics.wetter ??= []).push(now[0]);
    t.check(`Wetter · ${name}: ${above ? 'Sonne über den Wolken' : 'im Tal regnet es'}, das echte Wetter bleibt Regen`, now.every((w) => w.echt === 'rain' && w.bild === (above ? 'sun' : 'rain')), J(now));
    t.check(`Wetter · ${name}: Die Anzeige oben nennt das echte Wetter`, /Regen/.test(await A.page.evaluate((w) => document.querySelector(`${w} .glim-hud`).innerHTML, WIN)));
    for (const p of pair) await shot(p, `fahrt-${to}-${p.tag}-danach`);
    const before = await H.dbg(A, (d) => d.me().pos);
    await A.page.keyboard.down('KeyW'); await sleep(350); await A.page.keyboard.up('KeyW');
    const walked = await H.dbg(A, (d, q) => Math.hypot(d.me().pos[0] - q[0], d.me().pos[2] - q[2]), before);
    t.check(`Fahrt nach ${to}: Danach läuft die Figur wieder`, walked > 0.3, walked.toFixed(2));
    await A.page.keyboard.down('KeyS'); await sleep(350); await A.page.keyboard.up('KeyS');
  }
});

await part('erste', {}, () => world9('finale', 'ballon'), async () => {
  await sleep(1500);
  const c = await anchorCell(A, 'himmelsinseln', 'korb-tal'), floor = [c[0], c[1] - 1, c[2]];
  await useAt(B, floor, 'story.agree');
  await openJournal(B);
  await aimCell(A, floor);
  await H.both(pair, trace);
  await A.page.keyboard.press('KeyQ');
  const live = await H.both(pair, (p) => H.plays(p, 'finale.ballonfahrt'));
  t.check('Erste Fahrt: S20 beginnt auf beiden Geräten', live.every(Boolean));
  for (const p of pair) {
    const list = await traced(p), plays = list.findIndex((s) => s.plays), from = list.findIndex((s) => s.phase === 'zu');
    const bare = list.slice(from, plays).filter((s) => s.eye > 40 && s.shown < 0.999 && !(s.film >= 0.999));
    t.check(`Erste Fahrt · ${p.tag}: Das Bild schließt sich ohne Loch bis zur Szene, kein Blick auf die Inseln`, from > 0 && plays > from && !bare.length, J({ bilder: plays - from, loch: bare.slice(0, 3) }));
    t.check(`Erste Fahrt · ${p.tag}: kein Ortsname vor der Szene, Blende abgelöst`, list.slice(from).every((s) => !s.name) && list.at(-1).phase === '');
  }
  await H.both(pair, H.skip);
  await H.both(pair, (p) => H.plays(p, 'himmelsinseln.ankunft'));
  t.check('Erste Fahrt: danach läuft das Spiel', (await H.both(pair, (p) => H.over(p))).every(Boolean));
});

/** Blick von der Herzseite nach oben in die Krone, am Rand der Himmel. */
const gazeCrown = async (p) => { const h = await anchorCell(p, 'himmelsinseln', 'herz'); await lookAt(p, [h[0] + 0.5, h[1] + 1.6, h[2] + 0.5]); await sleep(500); };
await part('ruhe', { scenes: false }, () => world9('finale', 'vereint'), async () => {
  await sleep(1500);
  t.check('Ruhe · Vor der Gabe ist schon klarer Himmel', (await H.both(pair, shownWeather)).every((w) => w.echt === 'rain' && w.bild === 'sun'));
  await openJournal(A);
  await confirmed(A, () => command(A, 'agree').click());
  await openJournal(B);
  await command(B, 'agree').click();
  const since = Date.now();
  await H.both(pair, (p) => H.until(p, (d) => d.step()?.id === 'abspann', null, 8000));
  await sleep(300);
  t.check('Ruhe · Mit dem Schritt abspann gehen die Tagebücher zu, der Abspann wartet', !(await node(A, '[data-view="journal"][data-open="true"]').isVisible()) && !(await node(B, '[data-view="journal"][data-open="true"]').isVisible()) && !(await creditsOpen(A)) && !(await creditsOpen(B)));
  await H.both(pair, gazeCrown);
  const sky = await H.both(pair, shownWeather), text = await H.dbg(A, (d) => d.step().text);
  t.check('Ruhe · Goldene Krone, klarer Himmel an einem Regentag', sky.every((w) => w.echt === 'rain' && w.bild === 'sun' && w.staerke === 0), J(sky));
  t.check('Ruhe · Der Schritt ist zu lesen', /Seht hinunter ins Tal/.test(J(text)), J(text));
  for (const p of pair) await shot(p, `ruhe-krone-${p.tag}`);
  const heart = await anchorCell(A, 'himmelsinseln', 'herz');
  await aimCell(A, heart);
  const use = await H.until(A, (d) => (d.use()?.verb === 'Zusehen' ? d.use() : null), null, 3000);
  t.check('Ruhe · Am Herz steht „Zusehen · Herz der Krone“', use?.what === 'Herz der Krone', J(use));
  await A.page.keyboard.press('KeyQ');
  await node(A, CREDITS).waitFor({ timeout: 3000 });
  metrics.zusehen = (Date.now() - since) / 1000;
  t.check('Ruhe · „Zusehen“ öffnet den Abspann sofort, niemand hat dadurch zugestimmt', !(await creditsOpen(B)) && !Object.keys(await H.dbg(A, (d) => d.records().story.finale.votes?.step ?? {})).length, `${metrics.zusehen} s`);
  const moved = Date.now();
  await B.page.keyboard.down('KeyS'); await sleep(200); await B.page.keyboard.up('KeyS');
  const still = Date.now();
  await sleep(8500);
  t.check('Ruhe · B sieht acht Sekunden nach einem Schritt noch die Krone', !(await creditsOpen(B)), `${((Date.now() - moved) / 1000).toFixed(1)} s`);
  await node(B, CREDITS).waitFor({ timeout: 20000 });
  metrics.ruhe = (Date.now() - still) / 1000;
  t.check('Ruhe · Nach zwölf Sekunden Ruhe öffnet er sich bei B von selbst', metrics.ruhe >= 11.5 && metrics.ruhe < 20, `${metrics.ruhe} s`);
  for (const p of pair) await confirmed(p, () => node(p, `${CREDITS} [data-act="skip"]`).click());
  t.check('Ruhe · Beide gesehen: Das Folgejahr beginnt', !!await H.until(A, (d) => d.records().story.folgejahr, null, 8000));
  await sleep(1200);
  t.check('Ruhe · Der Abspann öffnet sich kein zweites Mal', !(await creditsOpen(A)) && !(await creditsOpen(B)));
  const day = await H.dbg(A, (d) => [d.records().villagePace.main.day, d.day()]);
  t.check('Ruhe · Am selben Tag bleibt es klar', day[0] === RAIN && (await shownWeather(A)).bild === 'sun', J(day));
});

await part('szene', {}, () => world9('finale', 'vereint'), async () => {
  await sleep(1500);
  await H.both(pair, gazeCrown);
  t.check('Szene · Goldene Krone im Spiel bei klarem Himmel', (await H.both(pair, shownWeather)).every((w) => w.echt === 'rain' && w.bild === 'sun'));
  for (const p of pair) await shot(p, `szene-krone-${p.tag}`);
  await openJournal(A);
  await confirmed(A, () => command(A, 'agree').click());
  await openJournal(B);
  await command(B, 'agree').click();
  await H.both(pair, (p) => H.plays(p, 'finale.gabe'));
  await H.both(pair, H.skip);
  await H.both(pair, (p) => H.plays(p, 'finale.tal'));
  await H.until(A, (d) => d.film().live?.beat === 0 && d.film().live.t > 1.6, null, 8000);
  for (const p of pair) await shot(p, `szene-s25-${p.tag}`);
  t.check('Szene · S25 zeigt keinen Regen', (await H.both(pair, (p) => H.dbg(p, (d) => d.scene().weather?.kind))).every((k) => k === 'sun'));
  t.check('Szene · Solange S25 läuft, kein Abspann', !(await creditsOpen(A)) && !(await creditsOpen(B)));
  await H.both(pair, H.skip);
  const t0 = Date.now();
  for (const p of pair) await node(p, CREDITS).waitFor({ timeout: 9000 });
  metrics.nachS25 = (Date.now() - t0) / 1000;
  t.check('Szene · Nach S25 folgt der Abspann ohne zwölf Sekunden Warten', metrics.nachS25 < 8, `${metrics.nachS25} s`);
  for (const p of pair) await confirmed(p, () => node(p, `${CREDITS} [data-act="skip"]`).click());
});

await part('dorf', { scenes: false }, () => {
  const s = world9('finale', 'abspann', { day: RAIN + 1, hour: 12 }), w = open(s), m = w.anchor('lindhain', 'market');
  s.records.villagePace = { ...s.records.villagePace, main: { day: RAIN } };
  w.ids.forEach((id, i) => { s.actors[id].pos = [m[0] - 1.5 + i * 2, m[1], m[2] + 1.5]; });
  return s;
}, async () => {
  await sleep(2500);
  const hung = (p) => H.dbg(p, (d) => { const list = d.scene().props.filter((x) => String(x.id).startsWith('feier.')); return { n: list.length, wimpel: list.filter((x) => x.mode === 'wimpel').length, laternen: list.filter((x) => x.mode !== 'wimpel').length }; });
  const m = await anchorCell(A, 'lindhain', 'market');
  const day1 = await H.both(pair, hung);
  metrics.schmuck = day1[0];
  t.check('Dorf · Am Tag nach dem Abspann hängen Laternen und Wimpel, auf beiden Geräten gleich', day1[0].wimpel >= 3 && day1[0].laternen >= 8 && J(day1[0]) === J(day1[1]), J(day1));
  const views = async (when) => {
    await H.dbg(A, (d) => d.look(0, 0.06)); await H.dbg(B, (d) => d.look(Math.PI / 2, 0.06)); await sleep(700);
    for (const p of pair) await shot(p, `dorf-${when}-${p.tag}-1`);
    await H.dbg(A, (d) => d.look(-Math.PI / 2, 0.06)); await H.dbg(B, (d) => d.look(Math.PI, 0.06)); await sleep(700);
    for (const p of pair) await shot(p, `dorf-${when}-${p.tag}-2`);
  };
  await views('mittag');
  await clockTo(pair, A, RAIN + 1, 21, 15);
  await views('abend');
  const hook = [m[0] - 8, m[1] + 3, m[2] - 3];
  t.check('Dorf · Nur im Bild: an der Traufe ist kein Block dazugekommen', await H.dbg(A, (d, c) => d.block(c[0], c[1] - 1, c[2]), hook) === 'block.air');
  await clockTo(pair, A, RAIN + 2, 12);
  t.check('Dorf · Am zweiten Tag danach hängt alles noch', (await H.both(pair, hung)).every((x) => x.n === day1[0].n));
  await clockTo(pair, A, RAIN + 3, 12);
  t.check('Dorf · Am dritten Tag danach ist es abgehängt', (await H.both(pair, hung)).every((x) => x.n === 0));
});

const bad = t.done(pair.flatMap((p) => p.logs));
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), J(metrics, null, 2) + '\n');
console.log(`Bericht: ${run.dir.split('/plan/glimmertal/').pop()}`);
await closeAll(browser);
process.exit(bad ? 1 : 0);
