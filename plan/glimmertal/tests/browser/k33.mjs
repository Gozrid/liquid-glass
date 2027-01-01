// k33.mjs — Glimmertal, Korrektur G9 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8133 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k33.mjs [fahrt] [handy] [erste] [ruhe] [szene] [dorf] [lichterabend] [s29] [allein]
//
// fahrt: spätere Fahrt an einem Regentag, bei B ist das Tagebuch offen. Blende, Ortsname und freie Sicht auf beiden Geräten, oben Sonne, unten Regen
// handy: dieselbe Fahrt, B am Handy hochkant und quer: Ortsname und Schrittkarte stehen nie übereinander
// erste: erste Fahrt, die Blende geht ohne Loch in S20 über
// ruhe:  Szenen aus, Regentag. Goldene Krone und klarer Himmel vor dem Abspann. A drückt am Herz „Zusehen“, bei B kommt er nach zwölf Sekunden Ruhe.
//        Dazwischen sagt die Schrittkarte beiden, auf wen gewartet wird
// szene: Szenen an, Regentag. Krone im Spiel und in S25 bei klarem Himmel, danach sofort der Abspann
// dorf:  Lindhain am Tag danach (Mittag und Abend) und am vierten Tag ohne Schmuck
// lichterabend: Abspann am Vortag. Bis der Faden trifft, brennt keine Laterne hell, auch nicht die vom Abspann, dann gehen alle an. Dazwischen laden beide neu
// s29: dasselbe im ersten Jahr, auf den Faden folgt die Szene S29, danach brennen alle
// allein: Abspann am Tag des Lichterabends, nur A ist im Dorf. Klarer Nachthimmel trotz Schnee, bis nach 22 Uhr bleibt alles gedämpft, am Tag danach brennt es
import fs from 'node:fs';
import path from 'node:path';
import { assertServer, closeAll, launch, mod, runDir, sleep, tally } from '../lib.mjs';
import { WIN, sameLive } from './1i-licht-mess.mjs';
import * as H from './szene-hilfen.mjs';
import { aimCell, closeJournal, command, confirmed, lookAt, node, openJournal, useAt } from './6i-hilfen.mjs';
import { anchorCell, clockTo } from './7q-hilfen.mjs';
import { contribute, lightLamp } from './dorf-hilfen.mjs';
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

await part('handy', {}, () => world9('finale', 'aufstieg'), async () => {
  await sleep(1500);
  const look = (p) => p.page.evaluate((w) => {
    const q = (s) => document.querySelector(`${w} ${s}`), name = q('.glim-ride b'), card = q('.glim-hud-step'), a = name.getBoundingClientRect(), b = card.getBoundingClientRect();
    return { name: q('.glim-ride').hidden ? 0 : Number(getComputedStyle(name).opacity), karte: Number(getComputedStyle(card).opacity), ueber: a.width > 0 && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom };
  }, WIN);
  const high = await H.dbg(A, (d) => d.me().pos[1]) > 40, legs = high ? ['korb-inseln', 'korb-tal'] : ['korb-tal', 'korb-inseln'];
  for (const [i, format] of ['hoch', 'quer'].entries()) {
    await H.setFormat(B, format);
    await sleep(800);
    const c = await anchorCell(A, 'himmelsinseln', legs[i]), floor = [c[0], c[1] - 1, c[2]];
    await useAt(B, floor, 'story.travel');
    await aimCell(A, floor);
    await A.page.keyboard.press('KeyQ');
    await H.until(B, (d) => d.ride().phase === 'name', null, 15000);
    const during = await look(B);
    await shot(B, `handy-${format}-ortsname`);
    await H.until(B, (d) => d.ride().phase === '', null, 15000);
    await sleep(900);
    const after = await look(B);
    await shot(B, `handy-${format}-danach`);
    t.check(`Handy ${format}: Der Ortsname steht nicht über dem Text der Schrittkarte`, during.name > 0.9 && (!during.ueber || during.karte < 0.05), J(during));
    t.check(`Handy ${format}: Danach ist die Karte wieder da`, after.name === 0 && after.karte === 1, J(after));
  }
  await H.setFormat(B, 'tablet');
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
  await confirmed(A, () => node(A, `${CREDITS} [data-act="skip"]`).click());
  const line = (p) => p.page.evaluate((w) => { const r = document.querySelector(`${w} [data-glim-ready]`); return r && !r.hidden ? r.textContent : ''; }, WIN);
  await sleep(400);
  const said = await H.both(pair, line);
  await shot(A, 'ruhe-wartet-A');
  t.check('Ruhe · A ist fertig: Beide lesen, auf wen gewartet wird', J(said) === J(['Du bist bereit. Jetzt fehlt noch Tom.', 'Lena ist bereit und wartet auf dich.']), J(said));
  const moved = Date.now();
  await B.page.keyboard.down('KeyS'); await sleep(200); await B.page.keyboard.up('KeyS');
  const still = Date.now();
  await sleep(8500);
  t.check('Ruhe · B sieht acht Sekunden nach einem Schritt noch die Krone', !(await creditsOpen(B)), `${((Date.now() - moved) / 1000).toFixed(1)} s`);
  await node(B, CREDITS).waitFor({ timeout: 20000 });
  metrics.ruhe = (Date.now() - still) / 1000;
  t.check('Ruhe · Nach zwölf Sekunden Ruhe öffnet er sich bei B von selbst', metrics.ruhe >= 11.5 && metrics.ruhe < 20, `${metrics.ruhe} s`);
  await confirmed(B, () => node(B, `${CREDITS} [data-act="skip"]`).click());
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

/** Lichterabend (Tag 54) in den Feiertagen. main: Tag des Abspanns, far: B bleibt auf dem Hof, known: S29 ist schon bekannt und spielt nicht. */
const LIGHTS = 54;
const lanternEve = (main, { far = false, known = false } = {}) => () => {
  const s = world9('finale', 'abspann', { day: LIGHTS, hour: 17 }), w = open(s), m = w.anchor('lindhain', 'market');
  s.records.villagePace = { ...s.records.villagePace, main: { day: main } };
  if (known) s.records.sceneSeen = { ...s.records.sceneSeen, 'fest.winter': { day: main, how: 'alt' } };
  w.ids.forEach((id, i) => { s.actors[id].pos = far && i ? w.anchor('weidenhang', 'spawn.1').map((v, k) => v + (k === 1 ? 0 : 0.5)) : [m[0] - 1.5 + i * 2, m[1], m[2] + 3.5]; s.records.inventory[id] = { items: { 'block.lantern': 1 } }; });
  return s;
};
/** Laternen im Bild: die des Fests und die vom Abspann, wie viele davon hell brennen, dazu das stärkste Punktlicht der Feiertage und der Himmel. */
const lamps = (p) => H.dbg(p, (d) => {
  const x = d.scene().props.filter((q) => q.kind === 'laterne' || (q.kind === 'girlande' && q.mode === 'laternen')), cheer = (q) => String(q.id).startsWith('feier.'), { sky, lights, weather } = d.scene();
  return { zeit: d.time().label, fest: x.filter((q) => !cheer(q)).length, festHell: x.filter((q) => !cheer(q) && q.glow > 1).length, feier: x.filter(cheer).length, feierHell: x.filter((q) => cheer(q) && q.glow > 1).length,
    licht: Math.max(0, ...lights.filter((l) => l.radius === 9).map((l) => l.strength)), nacht: sky.stars > 0.95 && sky.light < 0.45 && !sky.sun, wetter: weather?.kind, echt: d.date().weather };
});
const dim = (x) => x.feier === 11 && x.feierHell === 0 && x.festHell === 0 && x.licht < 0.2, bright = (x) => x.feier === 11 && x.feierHell === 11 && x.licht > 0.6;
const again = async (name) => {
  for (const p of pair) await H.leave(p);                    // erst wenn gespeichert ist, sonst fehlt das Letzte
  await H.both(pair, (p) => p.page.reload());
  for (const p of pair) await H.stateIs(p, 'menu', 8000);
  await H.enter(A, B, `k33-${name}`);
  await sleep(1500);
};
await part('lichterabend', { scenes: false }, lanternEve(LIGHTS - 1, { known: true }), async () => {
  await sleep(2000);
  const first = await H.both(pair, lamps);
  metrics.lichterabend = { vorher: first };
  t.check('Lichterabend am Tag nach dem Abspann: dunkel, und keine Laterne brennt hell', first.every((x) => x.nacht && dim(x)), J(first));
  await H.dbg(A, (d) => d.look(0, 0.05)); await H.dbg(B, (d) => d.look(Math.PI / 2, 0.05)); await sleep(700);
  await shot(A, 'lichterabend-vorher-A');
  for (const format of ['hoch', 'quer']) { await H.setFormat(B, format); await sleep(700); await shot(B, `lichterabend-vorher-${format}`); }
  await H.setFormat(B, 'tablet');
  await contribute(A, { itemId: 'block.lantern' });
  await contribute(B, { itemId: 'block.lantern' });
  t.check('Lichterabend: Auch mit beiden Beiträgen bleibt es gedämpft', (await H.both(pair, lamps)).every(dim));
  await again('lichterabend');
  const back = await H.both(pair, lamps);
  const given = await H.both(pair, (p) => H.dbg(p, (d) => Object.keys(Object.values(d.records().villageFestival).find((v) => v.day === d.day())?.by ?? {}).length));
  t.check('Lichterabend: Neu geladen vor dem Faden, beide Beiträge sind da und alles bleibt gedämpft', back.every(dim) && given.every((n) => n === 2), J([given, back]));
  // jedes Bild bis nach dem Moment: vor dem Treffer nichts Helles, danach nacheinander
  await H.both(pair, (p) => H.dbg(p, (d) => {
    const s = window.__lights = { frueh: 0, bilder: 0, stufen: [] };
    (function look() {
      const shared = Object.values(d.records().villageFestival).some((v) => v.day === d.day() && Number.isSafeInteger(v.shared)), n = d.scene()?.props.filter((q) => String(q.id).startsWith('feier.') && q.mode !== 'wimpel' && q.glow > 1).length ?? 0;
      s.bilder += 1; if (!shared && n) s.frueh += 1; if (s.stufen.at(-1) !== n) s.stufen.push(n);
      s.raf = requestAnimationFrame(look);
    })();
  }));
  await lightLamp(B);
  await sleep(9000);
  const trail = await H.both(pair, (p) => H.dbg(p, () => { const { raf, ...s } = window.__lights; cancelAnimationFrame(raf); return s; })), lit = await H.both(pair, lamps);
  Object.assign(metrics.lichterabend, { spur: trail, nachher: lit });
  t.check('Lichterabend: Mit dem gemeinsamen Moment gehen sie nacheinander an, auf beiden Geräten', trail.every((s) => s.bilder > 60 && s.frueh === 0 && s.stufen[0] === 0 && s.stufen.at(-1) === 11 && s.stufen.length > 4), J(trail));
  t.check('Lichterabend: Danach brennen alle vor dunklem Himmel', lit.every((x) => x.nacht && bright(x) && x.festHell > 6), J(lit));
  await H.dbg(A, (d) => d.look(0, 0.05)); await H.dbg(B, (d) => d.look(Math.PI / 2, 0.05)); await sleep(700);
  await shot(A, 'lichterabend-nachher-A');
  for (const format of ['hoch', 'quer']) { await H.setFormat(B, format); await sleep(700); await shot(B, `lichterabend-nachher-${format}`); }
  await H.setFormat(B, 'tablet');
  await again('lichterabend');
  const still = await H.both(pair, lamps);
  t.check('Lichterabend: Neu geladen nach dem Moment, alle brennen sofort', still.every(bright), J(still));
  await clockTo(pair, A, LIGHTS, 22, 10);
  t.check('Lichterabend: Nach dem Ende um 22 Uhr brennen sie weiter', (await H.both(pair, lamps)).every(bright));
});

await part('s29', {}, lanternEve(LIGHTS - 2), async () => {
  await sleep(1500);
  await contribute(A, { itemId: 'block.lantern' });
  await contribute(B, { itemId: 'block.lantern' });
  t.check('S29 · Abspann zwei Tage davor: vor dem Faden brennt keine Laterne hell', (await H.both(pair, lamps)).every(dim));
  const [, live] = await Promise.all([lightLamp(B), H.both(pair, (p) => H.plays(p, 'fest.winter'))]);
  await H.both(pair, H.skip);
  const over = await H.both(pair, (p) => H.over(p, 60000));
  await sleep(8000);                                         // in der Szene steht die Spielzeit, danach gehen sie nacheinander an
  const lit = await H.both(pair, lamps);
  await H.dbg(A, (d) => d.look(0, 0.05)); await sleep(700); await shot(A, 's29-danach-A');
  t.check('S29 · Nach der Szene gehen alle Laternen an', live.every(Boolean) && over.every(Boolean) && lit.every(bright), J(lit));
});

await part('allein', { scenes: false }, lanternEve(LIGHTS, { far: true }), async () => {
  await sleep(2000);
  const first = await H.both(pair, lamps);
  metrics.allein = { vorher: first };
  t.check('Allein · Abspann und Lichterabend am selben Tag: klarer Nachthimmel trotz Schnee, auf dem Platz wie auf dem Hof', first.every((x) => x.nacht && x.wetter === 'sun' && x.echt !== 'sun'), J(first));
  t.check('Allein · Keine Laterne brennt hell', first.every(dim));
  await contribute(A, { itemId: 'block.lantern' });
  t.check('Allein · Ein einzelner Beitrag zündet nichts an', (await H.both(pair, lamps)).every(dim));
  await clockTo(pair, A, LIGHTS, 22, 10);
  const late = await H.both(pair, lamps);
  t.check('Allein · Ohne Faden bleibt es auch nach 22 Uhr gedämpft', late.every(dim), J(late));
  await clockTo(pair, A, LIGHTS + 1, 21, 15);
  const next = await H.both(pair, lamps);
  metrics.allein.danach = next;
  t.check('Allein · Am Abend danach brennen die Laternen vom Abspann wie sonst', next.every((x) => bright(x) && x.fest === 0), J(next));
});

const bad = t.done(pair.flatMap((p) => p.logs));
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), J(metrics, null, 2) + '\n');
console.log(`Bericht: ${run.dir.split('/plan/glimmertal/').pop()}`);
await closeAll(browser);
process.exit(bad ? 1 : 0);
