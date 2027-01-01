// k30.mjs — Glimmertal, Korrekturen G2: zwei Profile spielen alle vier Rätsel mit echten Tasten (A Computer, B Tablet).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8130 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k30.mjs [pegel] [gatter] [irrlicht] [szene] [akkord]
//
// pegel: Schild am Rad, Pegel am anderen Ufer, auf beiden Geräten gleich · gatter: öffnet und schließt sich, die Halterin verliert die Verbindung
// irrlicht: nur eine sieht es, abwechselnd, Gastgeberwechsel mittendrin · szene: in S18 ruht es, danach ist es sofort wieder da
// akkord: einzeln zählt nicht, zusammen dreimal
// Jeder Teil beginnt in einer vorbereiteten Welt gleich vor dem Rätsel (szenen/welt.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, PLAN, answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { panel } from './2i-hof-hilfen.mjs';
import { agreeHere, closeJournal, node, openJournal, stride } from './6i-hilfen.mjs';
import { anchorCell, center, go } from './7q-hilfen.mjs';
import { puzzleTogether, wispAt } from './raetsel-hilfen.mjs';
import * as H from './szene-hilfen.mjs';
import { playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { KAMMGEBIRGE_GATE } = await import(mod('glimmer/content/places/kammgebirge.js'));
const { SPIEGELSEE_DIALS } = await import(mod('glimmer/content/places/spiegelsee.js'));
const { STORM_WALL_A } = await import(mod('glimmer/content/places/himmelsinseln.js'));
await assertServer();
const only = process.argv.slice(2), run = runDir('k30', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date())), t = tally(), logs = [], metrics = { address: BASE, checkout: WHERE };
const J = JSON.stringify, browser = await launch(), NAMES = { 1: 'Lena', 2: 'Tom' };
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}-${p.tag}.jpg`), type: 'jpeg', quality: 78 });
const text = (p, sel) => p.page.evaluate(([w, s]) => { const e = document.querySelector(`${w} ${s}`); return e?.getClientRects().length ? e.innerText : ''; }, [WIN, sel]);
const settle = async (read, good, ms = 6000) => { const end = Date.now() + ms; for (;;) { const now = await read(); if (good(now) || Date.now() > end) return now; await sleep(60); } };
const rec = (p, id) => dbg(p, (d, id) => d.records().story[id], id);
const cells = (p, list) => dbg(p, (d, list) => list.map((c) => d.block(...c)), list), from = (o, list) => list.map((c) => c.map((v, i) => v + o[i]));
const stepText = (p) => dbg(p, (d) => d.step()?.text ?? '');
/** Seite „Kapitel“ des Tagebuchs. */
const book = async (p) => { await openJournal(p, 'chapter'); const line = await node(p, '[data-view="journal"][data-open="true"] [data-puzzle]').innerText(); await closeJournal(p); return line; };

async function part(name, [chapter, after, at = null], fn) {
  if (only.length && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now(), pair = [];
  try {
    const world = playedWorld(chapter, after, { at, peaceful: true, day: 6, hour: 11, names: NAMES });
    for (const [i, size] of [{ width: 1280, height: 800 }, { width: 1180, height: 820, hasTouch: true }].entries()) {
      const p = await openContext(browser, { ...size, tag: `${'AB'[i]}: ` });
      p.tag = 'AB'[i];
      p.page.setDefaultTimeout(15000);
      pair.push(p);
      await devApp(p.page);
      await stateIs(p, 'menu');
    }
    const [A, B] = pair;
    await node(A, '[data-field="world-file"]').setInputFiles({ name: 'k30.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"] [data-act="open-world"]`).click();
    await answerFigure(A.page, 1);
    await B.page.click(way('join'));
    if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
    await loaded(A); await loaded(B);
    await fn(A, B, world.worldId);
    t.check(`${name}: beide Welten sind danach gleich`, !!await sameLive(A, B, 12000));
  } catch (err) {
    t.check(`${name}: ohne Abbruch`, false, err.stack);
    for (const p of pair) await shot(p, `abbruch-${name}`).catch(() => {});
  }
  metrics[`${name}Sekunden`] = Math.round((Date.now() - t0) / 1000);
  for (const p of pair) { logs.push(...p.logs); await p.close(); }
}

await part('pegel', ['spiegelsee', 'start'], async (A, B) => {
  const west = await anchorCell(A, 'spiegelsee', 'schleuse-west'), gauge = (p, key) => cells(p, from(west, SPIEGELSEE_DIALS.gauges[key])).then((l) => l.findIndex((b) => b === 'block.former_light'));
  const out = await puzzleTogether([A, B], { go, look: async (what) => {
    if (what === 'bereit') {
      t.check('G2 · am Anfang stehen beide Pegel unten', J([await gauge(A, 'mark'), await gauge(B, 'partnerMark')]) === '[0,0]');
      await agreeHere(A, 'mark');
      const now = await settle(async () => [await gauge(A, 'mark'), await gauge(B, 'mark'), await gauge(B, 'partnerMark')], (x) => J(x) === '[1,1,0]');
      t.check('G2 · A dreht, der Pegel an Bs Ufer steigt auf beiden Geräten, der eigene bleibt', J(now) === '[1,1,0]', J(now));
      const hints = [await settle(() => text(A, '[data-glim-hint]'), (x) => /Pegel/.test(x)), await dbg(A, (d) => d.step().puzzle.notes)];
      t.check('G2 · am Rad steht der Pegel des eigenen Ufers', /Dein Pegel steht auf 1 von 4, die Kerbe ist bei 2/.test(hints[0]), J(hints));
      await shot(A, 'pegel-rad');
    }
    if (what === 'halb') {
      t.check('G2 · das Tagebuch nennt den Stand des Rätsels', (await book(B)) === 'Ein Pegel stimmt, der andere noch nicht.', await book(B));
      for (const p of [A, B]) { const c = p === A ? from(west, [[-2, 1, -2]])[0] : from(west, [[14, 2, -2]])[0]; await dbg(p, (d, q) => { const m = d.me().pos; d.look(Math.atan2(-(q[0] + 0.5 - m[0]), -(q[2] + 0.5 - m[2])), Math.atan2(q[1] - m[1] - 1.1, 3)); }, c); await sleep(300); await shot(p, 'pegel-ufer'); }
    }
  } });
  t.check('G2 · zu zweit gelöst, der Wächter ist der nächste Schritt', (await rec(B, 'spiegelsee')).step === 'waechter', J(out));
});

await part('gatter', ['kammgebirge', 'erzader'], async (A, B) => {
  const gate = from(await anchorCell(A, 'kammgebirge', 'winde'), KAMMGEBIRGE_GATE), gates = (want) => settle(async () => [...await cells(A, gate), ...await cells(B, gate)], (l) => l.every((b) => b === want)).then((l) => l.every((b) => b === want));
  t.check('G2 · das Gatter ist zu', await gates('block.log'));
  // B hält, geht weg: Es fällt zu. Danach hält B noch einmal und verliert dabei die Verbindung
  const winde = center(await anchorCell(B, 'kammgebirge', 'winde'));
  await go(B, winde);
  await agreeHere(B, 'mark');
  t.check('G2 · B hält die Winde, das Gatter ist auf beiden Geräten offen', await gates('block.air'));
  t.check('G2 · jede liest, was sie jetzt tut', /^Du hältst das Gatter offen/.test(await settle(() => stepText(B), (x) => /^Du hältst/.test(x))) && /^Tom hält das Gatter offen\. Geh hindurch/.test(await stepText(A)), J([await stepText(A), await stepText(B)]));
  await stride(B, [winde[0] - 3, winde[1], winde[2]], { near: 0.5 });
  t.check('G2 · lässt B los, schließt es sich wieder', await gates('block.log'));
  const out = await puzzleTogether([B, A], { go, look: async (what) => {
    if (what !== 'halb') return;
    await shot(A, 'gatter-halle');
    await shot(B, 'gatter-winde');
    await H.leave(B);
    t.check('G2 · die Halterin verliert die Verbindung, die Welt hält an', !!await stateIs(A, 'paused', 20000));
    await A.page.locator(panel('again')).click();
    await B.page.locator(way('join')).click();
    t.check('G2 · sie kommt zurück', (await connect(A, B)).ok);
    await loaded(B);
    t.check('G2 · und hält die Winde noch', await gates('block.air') && await dbg(B, (d) => d.step()?.puzzle?.holding === true), J(await rec(B, 'kammgebirge')));
  } });
  t.check('G2 · A löst dahinter das Gegengewicht, das Gatter bleibt offen', (await rec(B, 'kammgebirge')).step === 'waechter' && await gates('block.air'), J(out));
});

await part('irrlicht', ['daemmermoor', 'start'], async (A, B, worldId) => {
  const seers = [];
  const look = async (what) => {
    if (!what.startsWith('irrlicht')) return;
    const n = Number(what.slice(-1));
    if (n !== 0 && n !== 2) return;
    const { seer, blind } = await wispAt([A, B]);
    seers.push(seer.tag);
    t.check(`G2 · Stelle ${n + 1}: ${seer.tag} sieht es und liest das, ${blind.tag} soll fragen`, /^Nur du siehst das Irrlicht/.test(await stepText(seer)) && /sieht das Irrlicht\. Fragt euch/.test(await stepText(blind)), J([await stepText(seer), await stepText(blind)]));
    const ways = [await text(seer, '[data-glim-way]'), await text(blind, '[data-glim-way]')];
    t.check(`G2 · Stelle ${n + 1}: kein Wegweiser für die andere`, ways[1] === '', J(ways));
    await dbg(blind, (d, c) => { const m = d.me().pos; d.look(Math.atan2(-(c[0] + 0.5 - m[0]), -(c[2] + 0.5 - m[2])), Math.atan2(c[1] + 0.5 - m[1] - 1.62, Math.hypot(c[0] - m[0], c[2] - m[2]))); }, (await wispAt([A, B])).cell);
    await sleep(400);
    for (const p of [A, B]) await shot(p, `irrlicht-${n + 1}-${p === seer ? 'sieht' : 'sieht-nicht'}`);
  };
  await puzzleTogether([A, B], { go, look, stop: 2 });
  const before = await rec(A, 'daemmermoor');
  t.check('G2 · zwei Stellen geschafft', before.puzzle?.n === 2, J(before));
  await sameLive(A, B, 12000);
  await H.leave(A); await H.leave(B);
  await H.enter(B, A, worldId);
  await loaded(A); await loaded(B);
  t.check('G2 · Gastgeberwechsel mitten im Rätsel: B führt, der Stand ist derselbe', await dbg(B, (d) => d.role) === 'host' && J(await rec(A, 'daemmermoor')) === J(before), J(await rec(A, 'daemmermoor')));
  await puzzleTogether([A, B], { go, look });
  t.check('G2 · das Tor ist offen, die Wächterin wartet', (await rec(A, 'daemmermoor')).step === 'waechterin', J(seers));
});

// Das Irrlicht des Spiels ruht, solange S18 läuft: Dort steigt es erst im fünften Abschnitt auf. Danach ist es sofort da
await part('szene', ['daemmermoor', 'start'], async (A, B) => {
  const RUFE = 'daemmermoor.rufe', rufe = (await import(mod('glimmer/content/scenes/daemmermoor-rufe.js'))).default, { seer, blind, cell } = await wispAt([A, B]), pair = [A, B];
  const glow = (p) => dbg(p, (d, c) => (d.scene()?.props ?? []).filter((x) => x.kind === 'teilchen' && x.count === 18 && x.pos.every((v, i) => v === c[i] + 0.5)).length, cell);
  // Je Bild festhalten, ob das Irrlicht des Spiels gezeichnet wird, und ob gerade eine Szene läuft
  const record = (p) => dbg(p, (d, c) => { const seen = []; window.__irrlicht = { seen, on: true }; const look = () => { if (!window.__irrlicht.on) return; const l = d.film().live, s = d.scene(); if (s) seen.push([l ? l.phase : '', l ? l.beat : -1, s.props.some((x) => x.kind === 'teilchen' && x.count === 18 && x.pos.every((v, i) => v === c[i] + 0.5)) ? 1 : 0]); requestAnimationFrame(look); }; look(); }, cell);
  const stop = (p) => p.page.evaluate(() => { window.__irrlicht.on = false; return window.__irrlicht.seen; });
  t.check('G2 · vor der Szene sieht es nur die eine', await glow(seer) === 1 && await glow(blind) === 0);
  for (const how of ['durchgespielt', 'übersprungen']) {
    await record(seer);
    await dbg(A, (d, id) => d.startScene(id), RUFE);
    t.check(`G2 · S18 ${how}: beide sehen sie`, (await H.both(pair, (p) => H.plays(p, RUFE))).every(Boolean));
    await shot(seer, `szene-${how === 'durchgespielt' ? 1 : 2}`);
    if (how === 'durchgespielt') await H.through(pair, rufe); else { await sleep(1000); await H.skip(A); await until(B, (d) => d.film().main?.skip.length === 1, null, 4000); await H.skip(B); }
    t.check(`G2 · S18 ${how}: beide sind zurück`, (await H.both(pair, (p) => H.over(p))).every(Boolean));
    await sleep(200);
    const frames = await stop(seer), during = frames.filter(([phase]) => phase === 'spielt'), after = frames.slice(frames.findLastIndex(([phase]) => phase) + 1);
    t.check(`G2 · S18 ${how}: das Irrlicht des Spiels ist in keinem Bild der Szene zu sehen`, during.length > 20 && during.every((f) => !f[2]), `${during.filter((f) => f[2]).length} von ${during.length} Bildern`);
    t.check(`G2 · S18 ${how}: danach schwebt es vom ersten Bild an wieder`, after.length > 0 && after.every((f) => f[2]), `${after.filter((f) => f[2]).length} von ${after.length} Bildern`);
  }
});

await part('akkord', ['finale', 'aufstieg', ['himmelsinseln', 'korb-inseln']], async (A, B) => {
  const north = await anchorCell(A, 'himmelsinseln', 'harfe-nord'), wall = from(north, STORM_WALL_A), left = async (p) => (await cells(p, wall)).filter((b) => b === 'block.storm').length, all = await left(A), counts = [];
  const out = await puzzleTogether([A, B], { go, look: async (what) => {
    if (what === 'bereit') {
      await agreeHere(A, 'mark');
      await sleep(2200);
      await agreeHere(B, 'partnerMark');
      await sleep(400);
      t.check('G2 · zu spät gespielt ist kein Akkord', (await rec(B, 'finale')).puzzle.n === 0 && await left(A) === all, J(await rec(B, 'finale')));
      await sleep(2000);
    }
    if (what === 'halb') { counts.push(await left(A), await left(B)); await shot(A, 'akkord-zwei'); await shot(B, 'akkord-zwei'); }
  } });
  t.check('G2 · zwei Akkorde lösen zwei Reihen auf beiden Geräten', counts.length === 2 && counts.every((n) => n === all / 3), J([all, counts]));
  t.check('G2 · drei Akkorde vertreiben den Sturm', (await rec(B, 'finale')).step === 'krone' && await left(B) === 0, J(out));
});

const bad = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${t.lines.join('\n').replaceAll(process.env.HOME, '~')}\n`);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J(metrics, null, 2)}\n`);
console.log(`Bericht: ${path.relative(PLAN, run.dir)}`);
await closeAll(browser);
process.exit(bad ? 1 : 0);
