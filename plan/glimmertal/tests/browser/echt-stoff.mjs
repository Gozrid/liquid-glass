// Zwei Stoff für den Ballon verdienen, mit echter Bedienung (Korrektur P1, belegt H2 und GES-04). Langlauf, rund eine Stunde, nur auf eigenen Aufruf:
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-stoff.mjs
// Die Gastgeberin spielt mit Maus und Tasten, der Gast am Tablet nur mit Fingern. Beginn ist die Musterwelt lindhain-drei-gaben-0.9 (Tag 1, 100 Münzen,
// alle Kapitel bis zum Moor fertig, kein Stoff). Am ersten Tag sprechen sie Hedda an, damit beginnt das Finale, erledigen Jorins Auftrag und kaufen
// Saat. Danach ackern, gießen, ernten und verkaufen sie, bis Fabius zwei Stoff hergibt, und flicken damit den Ballon.
// Die Uhr stellt niemand: Jeder Tag vergeht durch Spielen und endet, wenn beide im Bett liegen (ab 12 Uhr, H17). Jeden Abend stehen Tag, Münzen und Stoff
// in messwerte.json. Nach LAST_DAY ist der Lauf rot: Zwei Wochen müssen reichen.

import fs from 'node:fs';
import path from 'node:path';
import { assertServer, closeAll, launch, mod, runDir, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import { WIN, aim, button, choose, finish, free, fromStore, goal, hit, key$, player, read, scenes, seen, sleep, together, tries, turn, use, view, visit, walk } from './echt.mjs';

const { weatherOf } = await import(mod('glimmer/content/farm.js'));
const { FABIUS_DAYS } = await import(mod('glimmer/content/people/index.js'));
const SAVE = new URL('../fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world', import.meta.url), WORLD = 'w-3m3g641k1d466g';
const LAST_DAY = 14, NOON = 720, CLOTH = 'item.cloth', CLOTH_PRICE = 210;
const CARROT = 'item.seed.carrot', POTATO = 'item.seed.potato', RADISH = 'item.seed.radish', MARIGOLD = 'item.seed.marigold';
const crop = (seed) => seed.replace('.seed.', '.crop.');
/** Ein Beet je Spielerin auf der Wiese am Bach: Stand, Zellen (Boden) und Saat. Jede erreicht alles von ihrem Stand aus. */
const block = (x0, x1) => { const out = []; for (let z = 6; z <= 8; z++) for (let x = x0; x <= x1; x++) out.push([x, 19, z]); return out; };
const BEDS = {
  A: { stand: [-16, 20, 9], cells: block(-17, -15), seeds: [...Array(6).fill(CARROT), ...Array(3).fill(POTATO)], brook: [-15, 20, 11], water: [-15, 19, 12], bed: [-5, 20, -11] },
  B: { stand: [-12, 20, 9], cells: block(-13, -11), seeds: [...Array(6).fill(CARROT), MARIGOLD, MARIGOLD, RADISH], brook: [-12, 20, 11], water: [-12, 19, 12], bed: [-5, 20, -9] },
};
await assertServer();
const run = runDir('echt-stoff');
const t = tally(), J = JSON.stringify, logs = [], metrics = { abende: [] };
const key = (c) => c.join(',');
const now = (p) => read(p, (d) => ({ day: d.day(), minute: d.time().minute, coins: d.coins(), energy: d.energy().value }));
const shared = async (id) => (await Promise.all(both.map((p) => read(p, (d, id) => d.items()[id] ?? 0, id)))).reduce((a, b) => a + b, 0);

// ---------- Beet ----------
const fieldOf = (p, cell) => read(p, (d, [cell, id]) => ({ block: d.block(...cell), field: d.records().field?.[id] ?? null, day: d.day() }), [cell, key(cell)]);
async function onField(p, name, cell, kind, done) {
  await tries(`${p.name}: ${name} bei ${key(cell)}`, async () => {
    if (await done()) return;
    await aim(p, cell, [cell[0] + 0.5, cell[1] + 0.94, cell[2] + 0.5]);
    await use(p, kind, done);
  });
}
async function fill(p) {
  const { brook, water } = BEDS[p.name];
  const level = () => read(p, (d) => d.records().can?.[d.actorId]?.water ?? null);
  await walk(p, brook);
  await tries(`${p.name}: Kanne füllen`, async () => {
    await turn(p, [water[0] + 0.5, water[1] + 0.8, water[2] + 0.5]);
    const before = await level();
    if (!await seen(p, (d) => d.use()?.kind === 'can.fill', null, 1500)) { if (before !== 0) return; throw new Error(`kein Wasser im Blick: ${J(await read(p, (d) => d.use()))}`); }
    await use(p, 'can.fill', () => read(p, (d) => d.use()?.kind !== 'can.fill'));
  });
}
/** Ackern und säen, was an Saat vorgesehen und noch da ist. */
async function plant(p) {
  const { stand, cells, seeds } = BEDS[p.name];
  await walk(p, stand);
  await choose(p, 'item.tool.hoe.wood');
  for (const cell of cells) await onField(p, 'Hacken', cell, 'farm.till', () => read(p, (d, c) => /^block\.soil/.test(d.block(...c)), cell));
  for (const [i, cell] of cells.entries()) {
    if ((await fieldOf(p, cell)).field?.crop || !await read(p, (d, id) => d.items()[id] ?? 0, seeds[i])) continue;
    await choose(p, seeds[i]);
    await onField(p, 'Säen', cell, 'farm.sow', () => read(p, (d, c) => !!d.records().field?.[c.join(',')]?.crop, cell));
  }
}
async function water(p) {
  const { stand, cells } = BEDS[p.name], day = (await now(p)).day;
  if (['rain', 'storm'].includes(weatherOf(seed, day))) return;
  const dry = [];
  for (const cell of cells) { const f = (await fieldOf(p, cell)).field; if (f?.crop && !f.crop.ripe && f.wet !== day) dry.push(cell); }
  if (!dry.length) return;
  await fill(p);
  await walk(p, stand);
  await choose(p, 'item.tool.can.wood');
  for (const cell of dry) await onField(p, 'Gießen', cell, 'farm.water', () => read(p, (d, c) => d.records().field?.[c.join(',')]?.wet === d.day(), cell));
}
async function harvest(p) {
  const { stand, cells } = BEDS[p.name], ripe = [];
  for (const cell of cells) if ((await fieldOf(p, cell)).field?.crop?.ripe) ripe.push(cell);
  if (!ripe.length) return 0;
  await walk(p, stand);
  for (const cell of ripe) await onField(p, 'Ernten', cell, 'farm.harvest', () => read(p, (d, c) => !d.records().field?.[c.join(',')]?.crop, cell));
  return ripe.length;
}

// ---------- Dorf ----------
/** Kauft oder verkauft im offenen Laden. count null: alles, was geht. */
async function trade(p, how, id, count = null) {
  const have = () => read(p, (d, id) => d.items()[id] ?? 0, id), before = await have(), want = how === 'buy' ? before + count : before - (count ?? before);
  await hit(p, key$(how));
  await hit(p, key$(`shop.${how}:${id}`));
  const box = `${WIN} [data-view="village"] .glim-village-pick`;
  if (count === null && before > 1) await hit(p, `${box} [data-act="max"]`);
  for (let i = 1; i < (count ?? 1); i++) await hit(p, `${box} [data-act="more"]`);
  await hit(p, `${box} [data-act="trade"]`);
  if (!await seen(p, (d, [id, want]) => (d.items()[id] ?? 0) === want && !d.pending(), [id, want], 6000)) throw new Error(`${p.name}: Handel mit ${id} gelingt nicht: ${await have()} statt ${want}`);
}
/** Verkauft die ganze Ernte bei Rosweth. keep behält je Ware so viele. */
async function sell(p, keep = {}) {
  const goods = Object.entries(await read(p, (d) => d.items())).filter(([id, n]) => id.startsWith('item.crop.') && n > (keep[id] ?? 0));
  if (!goods.length) return 0;
  const before = (await now(p)).coins;
  await visit(p, 'rosweth');
  for (const [id, n] of goods) await trade(p, 'sell', id, keep[id] ? n - keep[id] : null);
  await free(p);
  return (await now(p)).coins - before;
}

// ---------- Abend ----------
/** Beide gehen ins Bett, sobald es sie nimmt, und lesen am Morgen die Karte. */
async function night() {
  const today = await now(A);
  metrics.abende.push({ tag: today.day, muenzen: today.coins, stoff: await shared(CLOTH), kraft: [today.energy, (await now(B)).energy] });
  console.log(`   Tag ${today.day}: ${today.coins} Münzen, ${metrics.abende.at(-1).stoff} Stoff`);
  await Promise.all(both.map((p) => walk(p, [BEDS[p.name].bed[0] + 1, 20, BEDS[p.name].bed[2]])));
  while ((await now(A)).minute < NOON + 1) await sleep(1000);
  await Promise.all(both.map((p) => tries(`${p.name}: ins Bett`, async () => {
    const lies = () => read(p, (d, day) => d.day() > day || !!d.records().rest?.[d.actorId], today.day);
    if (await lies()) return;
    const { bed } = BEDS[p.name];
    await aim(p, bed, [bed[0] + 0.7, bed[1] + 0.5, bed[2] + 0.5]);
    await use(p, 'rest.start', lies);
  })));
  const woke = await Promise.all(both.map((p) => seen(p, (d, day) => d.day() > day, today.day, 20000)));
  if (!woke.every(Boolean)) throw new Error(`Nach Tag ${today.day} wird es nicht Morgen`);
  const cards = await Promise.all(both.map((p) => view(p, 'summary', 8000)));
  await Promise.all(both.map(free));
  const left = await Promise.all(both.map((p) => view(p, 'summary')));
  metrics.abende.at(-1).karte = cards;
  if (left.some(Boolean)) throw new Error('Die Morgenkarte bleibt offen');
}
const text = fs.readFileSync(SAVE, 'utf8'), { seed } = JSON.parse(text).world;
const browser = await launch();
const A = await player(browser, { name: 'A' }), B = await player(browser, { name: 'B', touch: true });
const both = [A, B], t0 = Date.now();
try {
  await Promise.all(both.map(fromStore));
  await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles(SAVE.pathname);
  await A.page.locator(`${WIN} .glim-world[data-world="${WORLD}"]`).waitFor();
  await together(A, B, { worldId: WORLD, figure: 1 });
  const start = await now(A);
  t.check('Beginn: Tag 1, 100 Münzen, kein Stoff', start.day === 1 && start.coins === 100 && await shared(CLOTH) === 0, J(start));

  // Tag 1: Hedda, Auftrag, Saat, Beete
  await visit(A, 'hedda');
  await button(A, 'village.talk:', () => read(A, (d) => (d.records().story.finale?.done ?? []).includes('auftakt')));
  await free(A);
  await scenes(both, 6000);
  t.check('Hedda beginnt das Finale', await read(A, (d) => d.records().story.finale?.step) === 'start');
  await Promise.all([
    (async () => {
      await visit(A, 'jorin');
      const planks = await read(A, (d) => d.items()['block.plank']);
      await button(A, 'village.quest.accept:', () => read(A, (d) => d.records().villageQuest?.jorin?.stage === 'accepted'));
      await button(A, 'village.quest.complete:', () => read(A, (d) => d.records().villageQuest?.jorin?.stage === 'completed'));
      const end = await read(A, (d) => [d.items()['block.plank'], d.items()['item.food.potato_pancake'] ?? 0]);
      t.check('Jorins Auftrag: zwei Planken gegen seinen Proviant', end[0] === planks - 2 && end[1] === 1, J(end));
      await free(A);
    })(),
    (async () => {
      await visit(B, 'rosweth');
      await trade(B, 'buy', MARIGOLD, 2);
      await trade(B, 'buy', RADISH, 1);
      await free(B);
    })(),
  ]);
  await Promise.all(both.map(async (p) => { await plant(p); await water(p); }));
  await A.shot(path.join(run.dir, '1-beete.png'));
  const sown = await read(A, (d, keys) => keys.filter((k) => d.records().field?.[k]?.crop).length, both.flatMap((p) => BEDS[p.name].cells.map(key)));
  t.check('18 Beete gehackt, gesät und gegossen', sown === 18, `${sown}`);

  let gift = false, bought = null;
  for (;;) {
    await night();
    const { day } = await now(A);
    if (day > LAST_DAY) throw new Error(`Nach ${LAST_DAY} Tagen reicht es noch nicht`);
    const got = await Promise.all(both.map(async (p) => { const n = await harvest(p); await water(p); return n; }));
    if (got.some(Boolean)) await Promise.all(both.map((p) => sell(p, gift ? {} : { [crop(MARIGOLD)]: 1 })));
    if (!gift && await read(B, (d, id) => d.items()[id] ?? 0, crop(MARIGOLD))) {
      const before = await read(B, (d) => d.records().villageReputation?.hedda?.value ?? 0);
      await visit(B, 'hedda');
      await button(B, `village.gift:${crop(MARIGOLD)}`, () => read(B, (d, was) => (d.records().villageReputation?.hedda?.value ?? 0) > was, before));
      gift = true;
      t.check('Hedda bekommt eine eigene Ringelblume geschenkt, der Ruf steigt', true, `Tag ${day}`);
      await B.shot(path.join(run.dir, '2-geschenk.png'));
      await free(B);
    }
    if (FABIUS_DAYS.includes(day) && (await now(A)).coins >= 2 * CLOTH_PRICE) {
      await visit(A, 'fabius');
      await trade(A, 'buy', CLOTH, 2);
      await A.shot(path.join(run.dir, '3-fabius.png'));
      await free(A);
      bought = day;
      break;
    }
  }
  t.check(`Zwei Stoff aus eigener Ernte gekauft, spätestens an Tag ${LAST_DAY}`, bought !== null && bought <= LAST_DAY, `Tag ${bought}, danach ${(await now(A)).coins} Münzen`);
  t.check('Unterwegs ein Geschenk überreicht', gift);

  await goal(both, 'finale', 'start');
  await scenes(both, 6000);
  await Promise.all(both.map(free));
  const planks = await shared('block.plank');
  await goal(both, 'finale', 'ballon');
  await scenes(both, 6000);
  const end = await read(A, (d) => d.records().story.finale);
  t.check('Der Ballon nimmt den Stoff an: „Flicken für Hülle und Korb“ ist erledigt', end.done.includes('ballon') && await shared(CLOTH) === 0 && await shared('block.plank') === planks - 6, J({ ...end, planken: [planks, await shared('block.plank')] }));
  await Promise.all(both.map(free));
  await A.shot(path.join(run.dir, '4-ballon.png'));
  metrics.gekauft = bought;
  metrics.ende = await now(A);
  t.check('Beide Welten sind am Ende gleich', !!await sameLive(A, B, 15000));
} catch (err) {
  t.check('Durchlauf ohne Abbruch', false, err.stack || String(err));
  for (const p of both) await p.shot(path.join(run.dir, `abbruch-${p.name}.png`)).catch(() => {});
}
metrics.minuten = Math.round((Date.now() - t0) / 60000);
t.note(`Dauer ${metrics.minuten} Minuten. Abende: ${metrics.abende.map((e) => `Tag ${e.tag}: ${e.muenzen} Münzen`).join(', ')}`);
logs.push(...both.flatMap((p) => p.logs));
await closeAll(browser);
process.exit(await finish(t, run, metrics, logs, 'node plan/glimmertal/tests/browser/echt-stoff.mjs') ? 1 : 0);
