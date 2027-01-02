// Ein Tag im Dorf mit echter Bedienung: Wunsch, Vorhaben und Einzelstück (Korrekturen P1 und G25):
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-dorf.mjs
// Die Gastgeberin spielt mit Maus und Tasten, der Gast am Tablet nur mit Fingern. Die Welt steht nach dem Finale am dritten Frühlingstag: Zwei Wünsche sind
// erfüllt, Pim braucht acht Stämme, für die Laternen am Heimweg fehlen noch Münzen und ein Wunsch, und Fabius ist da. Der Gast kauft die Stämme bei Jorin,
// die Gastgeberin gibt sie bei Hedda ab und zahlt den Rest ein. Der Gast kauft Fabius' Einzelstück, danach liegt es für niemanden mehr da. Beide schlafen
// auf dem Hof, am Morgen nennt die Karte die Laternen, sie stehen auf beiden Geräten, und am Rathaus hängt ein neuer Wunsch.

import path from 'node:path';
import { assertServer, closeAll, launch, mod, runDir, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import { WIN, button, finish, free, fromStore, hit, key$, player, read, scenes, seen, sleepTillMorning, together, trade, visit } from './echt.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { FUNDS, wishDef, wishReward } = await import(mod('glimmer/content/people/wishes.js'));
const { PEOPLE } = await import(mod('glimmer/content/people/index.js'));
const { rareToday } = await import(mod('glimmer/sim/trade.js'));
const LOG = 'block.log', DAY = 3, WISH = { n: 4, id: 'pim.3' }, [FUND] = FUNDS, RARE = rareToday({}, DAY);
await assertServer();
const run = runDir('echt-dorf');
const t = tally(), J = JSON.stringify, logs = [];

/** Welt am Vormittag von Fabius' Besuchstag, beide auf dem Marktplatz. */
function before() {
  const world = playedWorld('finale', 'abspann', { day: DAY, hour: 9, names: { 1: 'Lena', 2: 'Tom' } }), w = open(world), at = w.anchor('lindhain', 'market');
  w.ids.forEach((id, i) => { world.actors[id].pos = [at[0] + i * 2 - 0.5, at[1], at[2] + 2.5]; });
  const r = world.records;
  r.purse = { main: { coins: 1000 } };
  r.villageQuest = Object.fromEntries(PEOPLE.slice(0, 8).map(({ id }) => [id, { stage: 'completed', day: 1 }]));
  r.villageWish = { main: { n: 4, open: [{ n: 3, id: 'hedda.1' }, WISH], done: FUND.wishes - 1, day: DAY, last: { 'hedda.1': 3, 'pim.3': 4 } } };
  r.villageFund = { main: { coins: FUND.price - 130, done: {} } };
  world.worldId = 'w-echtdorf';
  return world;
}

const browser = await launch();
const A = await player(browser, { name: 'A' }), B = await player(browser, { name: 'B', touch: true }), both = [A, B];
const state = (p) => read(p, (d) => { const r = d.records(); return { coins: d.coins(), wish: r.villageWish?.main ?? null, fund: r.villageFund?.main ?? null, build: r.villageBuild ?? {} }; });
const items = (p, id) => read(p, (d, id) => d.items()[id] ?? 0, id);
try {
  const world = before(), wish = wishDef(WISH.id);
  await Promise.all(both.map(fromStore));
  await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'dorf.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
  await A.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"]`).waitFor();
  await together(A, B, { worldId: world.worldId, figure: 1 });
  await scenes(both);

  await visit(B, 'jorin');
  const logsBefore = await items(B, LOG), start = await state(A);
  await trade(B, 'buy', LOG, wish.count);
  await free(B);
  t.check(`Der Gast kauft ${wish.count} Stämme bei Jorin`, await items(B, LOG) === logsBefore + wish.count, J([start.coins, (await state(B)).coins]));

  await visit(A, 'hedda');
  const had = await state(A);
  await button(A, `village.wish:${WISH.n}`, async () => (await state(A)).wish.done === FUND.wishes);
  const paid = await state(A);
  t.check('Die Gastgeberin erfüllt Pims Wunsch bei Hedda aus der Tasche der anderen, der Lohn kommt in die gemeinsame Kasse', paid.coins === had.coins + wishReward(wish) && await items(B, LOG) === logsBefore, J([had.coins, paid.coins]));
  await A.shot(path.join(run.dir, '1-hedda.png'));
  await button(A, 'village.fund:all', async () => (await state(A)).fund.done[FUND.id] === DAY);
  const filled = await state(A);
  t.check('Sie zahlt genau den Rest ein, „Licht für den Heimweg“ ist beisammen', filled.coins === paid.coins - 130 && filled.fund.coins === 0, J(filled.fund));
  await free(A);

  await visit(B, 'fabius');
  await trade(B, 'buy', RARE, 1);
  await B.shot(path.join(run.dir, '2-fabius.png'));
  await free(B);
  await visit(A, 'fabius');
  await hit(A, key$('buy'));
  t.check('Fabius verkauft sein Einzelstück an den Gast, danach sieht es auch die Gastgeberin nicht mehr', await items(B, RARE) === 1 && await A.page.locator(key$(`shop.buy:${RARE}`)).count() === 0, RARE);
  await free(A);

  const notes = [];
  await sleepTillMorning(both, async (p) => { notes.push(await p.page.locator(`${WIN} [data-glim-summary] [data-part="notes"] p`).allTextContents()); if (p === A) await p.shot(path.join(run.dir, '3-morgen.png')); });
  t.check('Die Morgenkarte nennt auf beiden Geräten die Laternen', notes.length === 2 && notes.every((n) => n.includes(FUND.note)), J(notes));
  const cells = await seen(A, (d, id) => d.records().villageBuild?.[id]?.cells ?? null, FUND.id);
  const lit = await Promise.all(both.map((p) => read(p, (d, cells) => cells.filter((c) => d.block(...c) === 'block.lantern').length, cells)));
  t.check('Am Morgen stehen auf beiden Geräten sechs Laternen am Heimweg', lit.every((n) => n === 6), J(lit));
  const next = (await state(A)).wish;
  t.check('Am Rathaus hängt ein neuer Wunsch, Heddas alter bleibt', next.open.length === 2 && next.n === 5 && next.open.some((o) => o.n === 3), J(next.open));
  await scenes(both);
  await Promise.all(both.map(free));
  t.check('Beide Welten sind danach gleich', !!await sameLive(A, B));
} catch (err) {
  t.check('Durchlauf ohne Abbruch', false, err.stack || String(err));
  for (const p of both) await p.shot(path.join(run.dir, `abbruch-${p.name}.png`)).catch(() => {});
}
logs.push(...both.flatMap((p) => p.logs));
await closeAll(browser);
process.exit(await finish(t, run, {}, logs, 'node plan/glimmertal/tests/browser/echt-dorf.mjs') ? 1 : 0);
