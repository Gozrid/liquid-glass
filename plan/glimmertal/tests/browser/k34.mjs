// k34.mjs — Glimmertal, Korrektur G25 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8134 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k34.mjs [wuensche] [vorhaben] [einzelstueck]
//
// wuensche:      Welt mit acht Aufträgen ohne Wünsche. Am nächsten Morgen hängen zwei aus, die Morgenkarte und das Tagebuch nennen sie. Erfüllen mit Sachen aus
//                beiden Taschen, einzahlen in Schritten und über den Betrag hinaus. Nach dem dritten Wunsch stehen am Morgen darauf sechs Laternen
// vorhaben:      Laternen und Beete stehen. Mit den letzten Münzen sind Pavillon und Bild zugleich beisammen, beide stehen am nächsten Morgen, am Abend beginnt S75
// einzelstueck:  Fabius' Stück des Tages mit seinem Satz, einmal gekauft ist es auf beiden Geräten weg. Die vier Möbel im Bild
import fs from 'node:fs';
import path from 'node:path';
import { assertServer, closeAll, launch, mod, runDir, sleep, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import { face } from './2i-hof-hilfen.mjs';
import * as H from './szene-hilfen.mjs';
import { anchorCell, go, standNear } from './7q-hilfen.mjs';
import { closeJournal, confirmed } from './6i-hilfen.mjs';
import { talkTo, village } from './dorf-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { PEOPLE } = await import(mod('glimmer/content/people/index.js'));
const { VILLAGE_BUILDS } = await import(mod('glimmer/content/people/builds.js'));
const { FUNDS, WISHES, wishDef, wishReward } = await import(mod('glimmer/content/people/wishes.js'));
await assertServer();
const only = process.argv.slice(2), run = runDir('k34', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, metrics = {}, NAMES = { 1: 'Lena', 2: 'Tom' }, logs = [];
const browser = await launch();
const [A, B] = await Promise.all([H.profile(browser, 'A', 'computer'), H.profile(browser, 'B', 'tablet')]), pair = [A, B];
await H.setFormat(B, 'tablet');
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 78 });
const rec = (p) => H.dbg(p, (d) => { const r = d.records(); return { purse: r.purse.main?.coins ?? 0, wish: r.villageWish.main ?? null, fund: r.villageFund.main ?? null, built: Object.keys(r.villageBuild), rare: r.rareSold, bags: Object.fromEntries(Object.entries(r.inventory).map(([k, v]) => [k, v.items])) }; });
const closeVillage = async (p) => { await H.node(p, `${village} [data-act="close"]`).click(); await H.node(p, village).waitFor({ state: 'hidden' }); };
const add = (a, b) => a.map((v, i) => v + b[i]);
/** Uhr beider Geräte stellen. clockTo aus 7q-hilfen schlösse die Morgenkarten selbst, hier werden sie gelesen. */
async function clock(day, hour) {
  const tick = tickAt(day, hour);
  await H.dbg(A, (d, tick) => d.setClock(tick), tick);
  if (!await H.until(B, (d, tick) => d.tick() >= tick, tick, 15000)) throw new Error(`Tag ${day} ${hour} Uhr fehlt auf B`);
}
/** Zeilen der Morgenkarte dieses Tages auf beiden Geräten, danach sind die Karten zu. */
const cards = (day, name = null) => H.both(pair, async (p) => {
  const el = H.node(p, `[data-glim-summary][data-day="${day}"]`);
  await el.waitFor({ timeout: 20000 });
  const lines = await el.locator('[data-part="notes"] p').allTextContents();
  if (name && p === A) { await sleep(600); await shot(p, name); }
  await el.locator('[data-act="close"]').click();
  await el.waitFor({ state: 'detached' });
  return lines.join(' | ');
});
const dawn = async (day, name) => { await clock(day, 8); return cards(day, name); };
async function part(name, build, fn) {
  if (only.length && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now();
  try {
    const world = build();
    world.worldId = `k34-${name}`;
    await H.play(A, B, world);
    await fn(world);
    t.check(`${name}: beide Welten sind danach gleich`, !!await sameLive(A, B, 14000));
  } catch (err) {
    t.check(`${name}: ohne Abbruch`, false, err.stack);
    for (const p of pair) { await shot(p, `abbruch-${name}-${p.tag}`).catch(() => {}); t.note(`${p.tag}: ${J(await H.dbg(p, (d) => ({ pos: d.me().pos, use: d.use(), result: d.lastResult(), time: d.time(), film: d.film() })).catch(() => null))}`); }
  }
  metrics[`${name}Sekunden`] = Math.round((Date.now() - t0) / 1000);
  await H.both(pair, (p) => H.leave(p).catch(async () => { await p.page.reload(); await H.stateIs(p, 'menu', 5000); }));
}
function place(state, day, hour, [placeId, anchor, offs], coins = 0) {
  const w = open(state), at = w.anchor(placeId, anchor);
  state.clock.tick = tickAt(day, hour);
  for (const k of ['calendar', 'farmday', 'tradeday']) state.records[k] = { main: { day } };
  w.ids.forEach((id, i) => { const [x, y, z] = add(at, offs[i]); state.actors[id].pos = [x + 0.5, y, z + 0.5]; });
  state.records.purse = { main: { coins } };
  return w;
}
const HALL = ['lindhain', 'door.hedda', [[-1, 0, -4], [1, 0, -4]]];
/** Blick von einer Stelle, ohne Figur und Anzeige im Weg. */
async function view(p, from, at, name) {
  await H.dbg(p, (d) => d.stage.camera.setMode('first'));
  // Steht dort ein Baum oder ein Stand, dann auf der nächsten freien Zelle
  let way = null;
  for (const spot of [from, ...(await standNear(p, from.map(Math.floor), { min: 1, max: 2 })).slice(0, 5)]) if ((way = await go(p, spot, { near: 0.8 }).catch(() => null))) break;
  if (!way) throw new Error(`kein Blickpunkt bei ${from}`);
  await face(p, at);
  await H.until(p, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0; }, null, 20000);
  await sleep(600);
  await shot(p, name);
}

await part('wuensche', () => {
  const s = playedWorld('altwald', 'auftakt', { day: 2, hour: 9, names: NAMES }), w = place(s, 2, 9, HALL, 600);
  s.records.villageQuest = Object.fromEntries(PEOPLE.slice(0, 8).map(({ id }) => [id, { stage: 'completed', day: 1 }]));
  // alles, was sich jemand wünschen kann, je zur Hälfte in beiden Taschen
  const all = {};
  for (const x of WISHES) all[x.itemId] = Math.max(all[x.itemId] ?? 0, x.count);
  w.ids.forEach((id, i) => { s.records.inventory[id] = { items: Object.fromEntries(Object.entries(all).map(([k, n]) => [k, (i ? Math.floor(n / 2) : Math.ceil(n / 2)) * 3]).filter(([, n]) => n)) }; });
  return s;
}, async () => {
  const first = await H.until(A, (d) => d.records().villageWish.main ?? null, null, 8000);
  t.check('Bestehende Welt mit acht Aufträgen: heute noch kein Wunsch', first?.open.length === 0, J(first));
  const texts = await dawn(3, 'morgenkarte'), r1 = await rec(A);
  t.check('Am nächsten Morgen hängen zwei Wünsche aus', r1.wish.open.length === 2, J(r1.wish));
  t.check('Die Morgenkarte sagt es beiden', texts.every((x) => /Am Rathaus hängen die ersten Wünsche aus/.test(x)), J(texts));
  await H.openJournal(B, 'village');
  const page = await H.node(B, '[data-view="journal"]').innerText();
  t.check('Die Dorfseite zeigt Wünsche, Lohn und Dorfkasse', r1.wish.open.every(({ id }) => page.includes(`${wishDef(id).text} Lohn: ${wishReward(wishDef(id))} Münzen`)) && /Licht für den Heimweg: 0 von 500 Münzen, noch 3 Wünsche/.test(page));
  await shot(B, 'wuensche-tagebuch');
  await closeJournal(B);
  await talkTo(A, 'hedda'); await talkTo(B, 'hedda');
  await H.node(A, `${village} [data-id="wishes"]`).scrollIntoViewIfNeeded();
  await shot(A, 'wuensche-hedda'); await shot(B, 'wuensche-hedda-tablet');
  const press = (p, key) => confirmed(p, () => H.node(p, `${village} [data-key="${key}"]`).click());
  const [one, two] = r1.wish.open;
  await press(A, `village.wish:${one.n}`);
  const r2 = await rec(A), w1 = wishDef(one.id), sum = (r) => Object.values(r.bags).reduce((n, b) => n + (b[w1.itemId] ?? 0), 0);
  t.check('Ein Wunsch nimmt die Sachen und zahlt den Lohn in die gemeinsame Kasse', r2.purse === r1.purse + wishReward(w1) && sum(r1) - sum(r2) === w1.count && r2.wish.done === 1, J([w1.id, r1.purse, r2.purse]));
  t.check('Der Zettel ist auf dem anderen Gerät weg', !!await H.until(B, (d, n) => d.records().villageWish.main.open.length === 1 && !document.querySelector(`[data-key="village.wish:${n}"]`), one.n, 5000));
  await press(B, `village.wish:${two.n}`);
  await press(A, 'village.fund:10'); await press(B, 'village.fund:100');
  const r3 = await rec(A);
  t.check('Einzahlen in Schritten, von beiden Geräten', r3.fund.coins === 110, J(r3.fund));
  const label = await H.node(A, `${village} [data-key="village.fund:all"]`).innerText();
  await H.node(A, `${village} [data-id="fund"]`).scrollIntoViewIfNeeded();
  await shot(A, 'dorfkasse');
  const over = await confirmed(A, () => H.dbg(A, (d) => d.request('village.fund', { amount: 100000 })));
  const r4 = await rec(B);
  t.check('Über den Betrag hinaus nimmt Hedda nur den Rest', r4.fund.coins === 500 && r4.purse === r3.purse - 390 && /390 Münzen · der ganze Rest/.test(label), J([label, r3.purse, r4, over]));
  const line = await H.node(A, `${village} [data-fund="line"]`).textContent();
  t.check('Danach fehlen nur noch Wünsche', line === 'Licht für den Heimweg: 500 von 500 Münzen, noch 1 Wunsch', line);
  await closeVillage(A); await closeVillage(B);
  await dawn(4);
  const r5 = await rec(A);
  t.check('Erfüllte Wünsche sind am Morgen ersetzt', r5.wish.open.length === 2 && r5.wish.open.every(({ n }) => n > two.n), J(r5.wish.open));
  await talkTo(B, 'hedda');
  await press(B, `village.wish:${r5.wish.open[0].n}`);
  const r6 = await rec(A), said = await H.node(B, `${village} [data-talk="hedda"]`).textContent();
  t.check('Mit dem dritten Wunsch ist das erste Vorhaben beisammen, gebaut ist es noch nicht', r6.fund.done.heimweg === 4 && r6.fund.coins === 0 && !r6.built.includes('heimweg') && said === FUNDS[0].ready, J([r6.fund, said]));
  await shot(B, 'vorhaben-beisammen');
  await closeVillage(B);
  const morning = await dawn(5), lamps = VILLAGE_BUILDS.find((b) => b.id === 'heimweg'), spawn = await anchorCell(A, 'lindhain', 'spawn.1');
  await H.until(A, (d) => !!d.records().villageBuild.heimweg, null, 8000);
  const cells = lamps.cells.map((c) => [add(spawn, c), c[3]]), stand = await H.both(pair, (p) => H.until(p, (d, list) => list.every(([pos, id]) => d.block(...pos) === id), cells, 8000));
  t.check('Am Morgen danach stehen die sechs Laternen auf beiden Geräten', stand.every(Boolean) && morning.every((x) => x.includes(FUNDS[0].note)), J(morning));
  await clock(5, 21);
  await view(A, [6.5, 20, -14.5], [6.5, 21, -22], 'heimweg-abends');
});

await part('vorhaben', () => {
  const s = playedWorld('spiegelsee', 'auftakt', { day: 20, hour: 9, names: NAMES });
  place(s, 20, 9, HALL, 50);
  s.records.villageQuest = Object.fromEntries(PEOPLE.map(({ id }) => [id, { stage: 'completed', day: 5 }]));
  s.records.villageWish = { main: { n: 20, open: [], done: 20, day: 19, last: {} } };
  s.records.villageFund = { main: { coins: 0, done: { heimweg: 12, bluehen: 15 } } };
  s.records.villageFund.main.coins = 2990;
  return s;
}, async () => {
  const ids = ['heimweg', 'bluehen', 'pavillon', 'bild'];
  await H.until(A, (d) => !!d.records().villageBuild.bluehen, null, 15000);
  await talkTo(A, 'hedda');
  await confirmed(A, () => H.node(A, `${village} [data-key="village.fund:all"]`).click());
  const closed = await rec(B), said = await H.node(A, `${village} [data-talk="hedda"]`).textContent();
  t.check('Pavillon und Bild sind im selben Moment beisammen, Hedda sagt beides, gebaut ist noch nichts', closed.fund.done.pavillon === 20 && closed.fund.done.bild === 20 && !closed.built.includes('pavillon') && said === `${FUNDS[2].ready} ${FUNDS[3].ready}`, J([closed.fund, closed.built, said]));
  await shot(A, 'pavillon-beisammen');
  await closeVillage(A);
  const txt = await dawn(21, 'morgenkarte-bild');
  // Höchstens drei Sätze in einem Eintrag: vom Pavillon der erste, vom Bild alle
  const firstOf = FUNDS[2].note.match(/^.*?[.!?](?=\s|$)/)[0];
  t.check('Die Morgenkarte nennt beide in drei Sätzen und lädt zum Abend ein', txt.every((x) => x.includes(`${firstOf} ${FUNDS[3].note}`) && !x.includes(FUNDS[2].note)), J(txt));
  t.check('Alle vier Bauten stehen auf beiden Geräten', (await H.both(pair, (p) => H.until(p, (d, ids) => ids.every((id) => d.records().villageBuild[id]), ids, 15000))).every(Boolean));
  const built = await H.dbg(A, (d) => Object.fromEntries(Object.entries(d.records().villageBuild).map(([k, v]) => [k, v.cells.length])));
  t.check('mit allen Zellen', ids.every((id) => built[id] === VILLAGE_BUILDS.find((b) => b.id === id).cells.length), J(built));
  const m = [-1, 20, -33];
  await view(A, [m[0] + 1.5, 20, m[2] + 2.5], [m[0] - 0.5, 21.6, m[2] + 13], 'pavillon-tag');
  await view(B, [m[0] + 1.5, 20, m[2] + 6.5], [m[0] - 0.5, 21.4, m[2] + 13], 'pavillon-nah');
  await view(B, [m[0] - 2.5, 20, m[2] + 2.5], [m[0] - 8, 20.4, m[2] + 4.6], 'beete');
  await view(A, [-15.5, 20, -33.5], [-15.5, 24.5, -28.5], 'gemaelde');
  const kinds = await H.both(pair, (p) => H.dbg(p, (d) => d.scene().props.filter((x) => x.kind === 'portraet').length));
  t.check('Das Bild von euch hängt über der Rathaustür', kinds.every((n) => n === 1), J(kinds));
  t.check('Am Tag beginnt die Szene noch nicht', !(await H.film(A)).main);
  for (const [i, p] of pair.entries()) await go(p, [m[0] + i + 0.5, 20, m[2] + 3.5], { near: 1 });
  const { day } = await H.dbg(A, (d) => d.time());
  const seen = H.both(pair, (p) => H.plays(p, 'dorf.bild', 60000));
  await clock(day, 18);
  t.check('S75 · Am Abend beginnt die Szene im Pavillon auf beiden Geräten', (await seen).every(Boolean));
});

await part('einzelstueck', () => {
  const s = playedWorld('altwald', 'auftakt', { day: 8, hour: 10, names: NAMES }), w = place(s, 8, 10, ['lindhain', 'work.fabius', [[1, 0, 1], [1, 0, 2]]], 2000);
  const m = w.anchor('lindhain', 'market'), four = ['music_box', 'mosaic_table', 'painted_cupboard', 'sky_globe'];
  s.blockEdits = [...s.blockEdits, ...four.map((id, i) => ({ pos: [m[0] - 3 + i * 2, m[1], m[2] + 7], blockId: `block.${id}` }))].sort((x, y) => x.pos[1] - y.pos[1] || x.pos[2] - y.pos[2] || x.pos[0] - y.pos[0]);
  return s;
}, async () => {
  for (const p of pair) await talkTo(p, 'fabius');
  const offer = `${village} [data-key="shop.buy:block.music_box"]`;
  const text = await H.node(A, offer).innerText();
  t.check('Im Wagen liegt ein Einzelstück mit Fabius’ Satz', text.includes('Davon gibt es genau eins. Also bis heute Abend.') && await H.node(A, `${village} [data-rare]`).count() === 1, text);
  await H.node(A, offer).click();
  await H.node(A, offer).scrollIntoViewIfNeeded();
  await shot(A, 'einzelstueck');
  await confirmed(A, () => H.node(A, `${village} [data-act="trade"]`).click());
  const gone = await H.both(pair, (p) => H.until(p, () => document.querySelectorAll('[data-rare]').length === 0, null, 5000)), r = await rec(B), a = await H.dbg(A, (d) => d.actorId);
  t.check('Verkauft ist verkauft, auf beiden Geräten', gone.every(Boolean) && r.purse === 1100 && r.bags[a]['block.music_box'] === 1 && r.rare['block.music_box'].day === 8, J([r.purse, r.rare]));
  for (const p of pair) await closeVillage(p);
  await view(A, [-0.5, 20, -29.5], [-0.5, 20.3, -25.5], 'moebel');
});

for (const p of pair) logs.push(...p.logs);
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), J(metrics, null, 2) + '\n');
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
