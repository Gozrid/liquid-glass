// 3I · Prüftor Hof: ein gerafftes Spieljahr zu zweit über den Store, mit Tierkauf in Lindhain.
// GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8013 node plan/glimmertal/tests/browser/2i-hof.mjs
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { BASE, PLAN, ROOT, WHERE, assertServer, desktop, storeInstall, openProfile, runDir, sleep, tally, mod, catalogEntry } from '../lib.mjs';
import { WIN, dbg, until, frames, way, stateIs, newWorld, connect, probe } from './1i-licht-mess.mjs';
import { aim, face, go, slot, rev, records, audio, items, hud, invoke, change, toMenu, openSaved, shared, panel, click, board, tab, select } from './2i-hof-hilfen.mjs';

await assertServer();
const run = runDir('3i-hof');
const t = tally();
const started = performance.now();
const { tickAt, timeOf } = await import(mod('glimmer/sim/clock.js'));
const { VERSIONS } = await import(mod('glimmer/versions.js'));
const { CONTENT } = await import(mod('glimmer/save/migrations.js'));
const { itemDef } = await import(mod('glimmer/content/items.js'));
const { animalPose, weatherOf } = await import(mod('glimmer/content/farm.js'));
const seed = 'item.seed.carrot';
const carrot = 'item.crop.carrot';
const hen = 'item.animal.chicken';
const feed = 'item.feed';
const summerSeed = 'item.seed.wheat';
const field = [-9, 19, 0];
const spare = [-8, 19, 9];
const riverFields = [-12, -11, -10, -9, -8].map((x) => [x, 19, 9]);
const brook = [-8, 19, 12];
const crate = [-4, 20, -5];
const beds = [[-5, 20, -11], [-5, 20, -9]];
const trough = [13, 20, -11];
const stove = [1, 20, -11];
const workbench = [3, 20, -11];
const metrics = { abschnitte: {}, verbindungen: {}, bilder: {} };
const j = JSON.stringify;
let A, B, host, guest, worldId;

async function shot(p, name) {
  await p.page.screenshot({ path: path.join(run.dir, name + '.jpg'), type: 'jpeg', quality: 74, animations: 'disabled' });
  metrics.bilder[name] = await dbg(p, (d) => d.stats().frameMs);
}
async function pair(label, energies = false) {
  const h = await shared(host, guest);
  t.check(label + ' · gleicher Stand', !!h, j(h));
  if (!h) return;
  await Promise.all([host, guest].map((p) => until(p, (d) => {
    const value = (name) => d.el.querySelector('[data-glim-' + name + ']')?.dataset;
    const date = d.date(), view = value('date');
    return Number(value('energy')?.value) === d.energy().value &&
      Number(value('coins')?.value) === d.coins() && view?.weather === date.weather &&
      view?.season === date.season && Number(view.day) === date.dayOfSeason && Number(view.year) === date.year;
  })));
  const [a, b] = await Promise.all([host, guest].map(async (p) => ({
    date: await hud(p, 'date'), coins: await hud(p, 'coins'), energy: await hud(p, 'energy'),
    expected: await dbg(p, (d) => d.energy().value),
  })));
  t.check(label + ' · Datum, Wetter, Münzen und Kraft im HUD',
    !!a.date && j(a.date) === j(b.date) && !!a.coins && j(a.coins) === j(b.coins) &&
    Number(a.energy?.value) === a.expected && Number(b.energy?.value) === b.expected && (!energies || a.expected === b.expected), j([a, b]));
  metrics.abschnitte[label] = h.rev;
}
async function join(label, startGuest = true) {
  if (startGuest) await guest.page.click(way('join'));
  const r = await connect(host, guest);
  t.check(label, r.ok, r.ms + ' ms');
  if (!r.ok) throw new Error(label + ': kein gemeinsames Spiel');
  metrics.verbindungen[label] = r.ms;
}
async function clock(day, hour) {
  const tick = tickAt(day, hour);
  const current = await dbg(host, d => d.tick());
  // Die Regenprobe kann denselben Mittag wie die Saisonprobe treffen.
  if (current >= tick && timeOf(current).day === day) return;
  await dbg(host, (d, next) => d.setClock(next), tick);
  if (!await until(host, (d, next) => d.tick() >= next, tick)) throw new Error('Uhr blieb stehen');
}
async function action(p, cell, kind, hint, sound) {
  const counts = sound ? await Promise.all([A, B].map((q) => audio(q, sound))) : null;
  const result = await invoke(p, cell, kind);
  t.check(kind + ' · Eingabe und Hinweis', result.accepted && (!hint || result.hint?.includes(hint)), j(result));
  if (sound && result.accepted) {
    await shared(host, guest);
    const after = await Promise.all([A, B].map((q) => audio(q, sound)));
    t.check(kind + ' · Klang auf beiden einmal', after.every((n, i) => n === counts[i] + 1), j({ counts, after, sound }));
  }
  return result;
}
async function reject(p, cell, kind, reason, text) {
  const other = p === A ? B : A;
  const before = await Promise.all([p, other].map((q) => audio(q, 'reject')));
  const result = await invoke(p, cell, kind);
  const message = await p.page.locator(WIN + ' .glim-hud-status').textContent();
  const after = await Promise.all([p, other].map((q) => audio(q, 'reject')));
  t.check('Ablehnung ' + reason + ' mit lesbarem Hinweis und lokalem Klang',
    !result.accepted && result.reason === reason && text.test(message) &&
    after[0] === before[0] + 1 && after[1] === before[1], j({ result, message, before, after }));
}
async function farmProps() {
  await Promise.all([A, B].map((p) => frames(p, 2)));
  const values = await Promise.all([A, B].map((p) => dbg(p, (d) => d.scene()?.props.filter((x) => x.kind !== 'animal'))));
  t.check('Felder und Pflanzen auf beiden Geräten gleich gezeichnet', j(values[0]) === j(values[1]) && values[0]?.some((p) => p.kind === 'field'), j(values[0]));
  return values[0];
}
async function tomorrow(day) {
  const ready = await until(guest, (d, n) => {
    const r = d.sim.readState().records;
    return r.calendar?.main?.day === n && r.farmday?.main?.day === n && r.tradeday?.main?.day === n;
  }, day, 16000);
  if (!ready) {
    const current = await dbg(guest, (d) => {
      const { calendar, farmday, tradeday } = d.sim.readState().records;
      return { Uhr: d.time(), calendar, farmday, tradeday };
    });
    throw new Error('Morgen ' + day + ' nicht abgerechnet: ' + j(current));
  }
}
const closeBoard = (p, view = 'crate') => click(p, board(view, 'done'));
async function dismiss(p) {
  const box = p.page.locator(WIN + ' [data-glim-summary] [data-act="close"]');
  if (await box.isVisible()) await box.click({ timeout: 5000 });
}
async function order(p, id) {
  await tab(p, 'order');
  await select(p, 'crate', 'order', id);
  return change(p, () => click(p, board('crate', 'order')));
}
async function craft(p, id) {
  await select(p, 'craft', 'recipe', 'recipe.' + id);
  const before = await Promise.all([A, B].map((q) => audio(q, 'craft.make')));
  const result = await change(p, () => click(p, board('craft', 'make')));
  await shared(host, guest);
  const after = await Promise.all([A, B].map((q) => audio(q, 'craft.make')));
  const confirmed = after.every((n, i) => n === before[i] + 1);
  t.check((confirmed ? '' : 'BEFUND · ') + id + ' · Herstellklang auf beiden einmal', confirmed, j({ before, after }));
  return result;
}
async function sleepBoth(day, detail = false) {
  await clock(day, 18);
  const sounds = await Promise.all([A, B].map((p) => audio(p, 'morning')));
  await action(A, beds[0], 'rest.start', 'Schlafen', 'rest');
  if (detail) {
    await shared(host, guest);
    const waiting = B.page.locator(WIN + ' .glim-hud-wait');
    await Promise.all([
      A.page.locator(WIN + ' [data-glim-rest][data-self="true"][data-other="false"]').waitFor({ timeout: 5000 }),
      waiting.waitFor({ timeout: 5000 }),
    ]);
    const a = await hud(A, 'rest');
    const b = await waiting.textContent();
    t.check('beide sehen liegt und noch wach', a?.self === 'true' && a.other === 'false' && /liegt/.test(b), j([a, b]));
    await shot(B, '02-noch-wach');
    const before = await rev(A);
    await change(A, () => click(A, '[data-glim-ui] [data-act="wake"], [data-glim-ui][data-act="wake"]'));
    await A.page.locator(WIN + ' [data-glim-rest]').waitFor({ state: 'hidden', timeout: 5000 });
    t.check('Aufstehen erzeugt eine Revision', await rev(A) === before + 1 && !await hud(A, 'rest'));
    await action(A, beds[0], 'rest.start', 'Schlafen', 'rest');
  }
  const last = await rev(host);
  const second = await invoke(B, beds[1], 'rest.start');
  t.check('zweites Bett stellt die Uhr in derselben Revision vor', second.accepted && second.rev === last + 1, j(second));
  await tomorrow(day + 1);
  const after = await Promise.all([A, B].map((p) => audio(p, 'morning')));
  t.check('ein Morgenklang auf beiden Geräten', after.every((n, i) => n === sounds[i] + 1), j(after));
  const summaries = await Promise.all([A, B].map((p) => hud(p, 'summary')));
  t.check('beide Morgenkarten zeigen Tag, Wetter, Erlös und volle Kraft',
    summaries.every((s) => Number(s?.day) === day + 1 && s?.weather && Number(s.energy) === 100) &&
    summaries[0]?.earned === summaries[1]?.earned, j(summaries));
  return summaries;
}
async function enterHouse(p, destination) {
  await go(p, [-1.5, -4.25], [-1.5, -7.5], destination);
}
async function leaveHouse(p) {
  await go(p, [-1.5, -7.5], [-1.5, -4.15]);
}

try {
  A = await openProfile('3i-hof-a', { fresh: true });
  B = await openProfile('3i-hof-b', { fresh: true });
  host = A;
  guest = B;
  await Promise.all([A, B].map((p) => desktop(p.page)));
  const installs = await Promise.all([A, B].map((p) => storeInstall(p.page)));
  t.check('beide Profile laden die App aus dem Store', installs.every(Boolean));
  await newWorld(A, 'Hofjahr im Prüftor');
  await join('neue Welt über Lobbycodes verbunden');
  t.check(`Store und Netz verwenden Fassung ${VERSIONS.app} und Protokoll ${VERSIONS.protocol}`,
    (await catalogEntry())?.version === VERSIONS.app);
  const h = await shared(host, guest);
  worldId = h.worldId;
  await Promise.all([A, B].map((p) => until(p, (d) => d.scene() && d.stats().chunks > 0, null, 25000)));
  for (const p of [A, B]) {
    const kit = await dbg(p, (d) => ({ items: d.items(), bar: d.bar() }));
    t.check('Hacke, Kanne und sechs Möhrensaat in Inventar und Leiste', ['item.tool.hoe.wood', 'item.tool.can.wood', seed].every((id) => kit.bar.includes(id)) && kit.items[seed] === 6, j(kit));
  }
  await pair('Start', true);
  await A.page.keyboard.press('KeyV');
  await enterHouse(A, [-3.6, -8.65]);
  await reject(A, beds[1], 'rest.start', 'too_early', /ab 12 Uhr/);
  await leaveHouse(A);
  await go(A, [-7.3, 0.4]);
  await slot(A, 'item.tool.hoe.wood');
  await action(A, field, 'farm.till', 'Hacken', 'farm.till');
  t.check('Hacken kostet drei Kraft', (await dbg(A, (d) => d.energy().value)) === 97);
  await action(A, field, 'farm.sow', 'Säen', 'farm.sow');
  await reject(A, field, 'farm.water', 'no_water', /Wasser|leer/i);
  await go(A, [-7.3, 10.4]);
  await action(A, brook, 'can.fill', 'Kanne füllen', 'can.fill');
  const p1 = await dbg(A, (d) => d.actorId);
  t.check('Kanne nimmt zehn Einheiten auf', (await records(A)).can[p1]?.water === 10);
  await go(A, [-7.3, 0.4]);
  await action(A, field, 'farm.water', 'Gießen', 'farm.water');
  t.check('Gießen verbraucht eine Einheit', (await records(A)).can[p1]?.water === 9);
  await pair('Erster Tag');
  await farmProps();
  await shot(A, '01-feld');

  // Der Erlös für das erste Huhn fehlt noch. Beide kaufen zunächst Saat und Futter.
  await go(A, [-3.55, -3.2]);
  await go(B, [-4.7, -3.65]);
  await invoke(A, crate, 'crate');
  await invoke(B, crate, 'crate');
  const costs = [summerSeed, feed].map((id) => itemDef(id).buy);
  const revisions = await Promise.all([order(A, feed), order(B, summerSeed)]);
  await shared(host, guest);
  t.check('beide Bestellungen werden genau einmal übernommen', (await records(A)).order?.main?.items[feed] === 1 && (await records(A)).order?.main?.items[summerSeed] === 1, j(revisions));
  const coin = await dbg(A, (d) => d.coins());
  const boardCoins = await Promise.all([A, B].map((p) => p.page.locator(WIN + ' [data-view="crate"][data-open="true"] .glim-pan-purse').getAttribute('data-coins')));
  t.check('beide offenen Tafeln zeigen den unmittelbar abgebuchten Betrag', coin === 100 - costs[0] - costs[1] && boardCoins.every((v) => Number(v) === coin), j(boardCoins));
  await shot(B, '03-bestellung');
  await closeBoard(A);
  await closeBoard(B);
  await pair('Versandkiste und Bestellung');

  await enterHouse(A, [-3.5, -10.65]);
  await enterHouse(B, [-3.3, -8.6]);
  await sleepBoth(1, true);
  await shot(A, '04-morgenkarte');
  await Promise.all([A, B].map(dismiss));
  await leaveHouse(A);
  await go(A, [-3.55, -3.2]);
  await invoke(A, crate, 'crate');
  await tab(A, 'collect');
  t.check('Morgenlieferung wird genau einmal abgeholt', await change(A, () => click(A, board('crate', 'pickup'))) === 1 &&
    await items(A, feed) === 1 && await items(A, summerSeed) === 1 && !(await records(A)).delivery?.main?.items[feed]);
  await closeBoard(A);
  await go(A, [-8, 7.6]);
  await action(A, spare, 'farm.till', 'Hacken', 'farm.till');
  await slot(A, summerSeed);
  await reject(A, spare, 'farm.sow', 'wrong_season', /Jahreszeit|Sommer|sät/i);
  await slot(A, seed);
  await action(A, spare, 'farm.sow', 'Säen', 'farm.sow');
  for (const cell of riverFields.slice(0, -1)) {
    await go(A, [cell[0] + 0.5, 7.6]);
    await action(A, cell, 'farm.till', 'Hacken');
    await action(A, cell, 'farm.sow', 'Säen');
  }
  await pair('Schlaf, Lieferung und falsche Jahreszeit');

  // Ein Feld braucht die Kanne. Die übrigen fünf profitieren von der Nähe zum Bach.
  const worldSeed = await dbg(A, (d) => d.sim.readState().seed);
  const rainDay = Array.from({ length: 4 }, (_, i) => i + 11).find((day) => weatherOf(worldSeed, day) === 'rain') ??
    Array.from({ length: 14 }, (_, i) => i + 15).find((day) => weatherOf(worldSeed, day) === 'rain');
  for (let day = 3; day <= 6; day++) {
    await clock(day, 9);
    await tomorrow(day);
    await Promise.all([A, B].map(dismiss));
    await go(A, [-7.3, 0.4]);
    const crop = (await records(A)).field[field.join()].crop;
    if (!crop.ripe && !['rain', 'storm'].includes(weatherOf(worldSeed, day))) {
      await action(A, field, 'farm.water', 'Gießen');
    }
    await go(A, [-9.4, 7.6]);
    const props = await farmProps();
    t.check('Wachstumsstufe am Bach · Tag ' + day, props?.find((p) => p.kind === 'crop' && p.pos.join() === spare.join())?.stage === Math.floor((day - 2) * 3 / 4));
    if (day === 4 || day === 6) {
      await aim(A, spare);
      await shot(A, '05-pflanzen-tag-' + day);
    }
    if (day % 2 === 0) await pair('Wachstum am Tag ' + day);
  }
  for (const cell of riverFields) {
    await go(A, [cell[0] + 0.5, 7.6]);
    await action(A, cell, 'farm.harvest', 'Ernten', 'farm.harvest');
  }
  await go(A, [-7.3, 0.4]);
  const firstCrop = (await records(A)).field[field.join()].crop;
  if (!firstCrop.ripe) {
    await clock(7, 9);
    await tomorrow(7);
    await Promise.all([A, B].map(dismiss));
  }
  await action(A, field, 'farm.harvest', 'Ernten', 'farm.harvest');
  t.check('sechs Möhren im Inventar', await items(A, carrot) === 6);
  await go(A, [-3.55, -3.2]);
  await invoke(A, crate, 'crate');
  await select(A, 'crate', 'sell', carrot);
  await click(A, board('crate', 'more'));
  await click(A, board('crate', 'more'));
  await click(A, board('crate', 'more'));
  t.check('vier Möhren in die Kiste legen', await change(A, () => click(A, board('crate', 'put'))) === 1 &&
    (await records(A)).shipping?.main?.items[carrot] === 4);
  await select(A, 'crate', 'crate', carrot);
  t.check('eine Möhre zurücknehmen', await change(A, () => click(A, board('crate', 'take'))) === 1 &&
    (await records(A)).shipping?.main?.items[carrot] === 3);
  await select(A, 'crate', 'sell', carrot);
  t.check('eine Möhre wieder hineinlegen', await change(A, () => click(A, board('crate', 'put'))) === 1 &&
    (await records(A)).shipping?.main?.items[carrot] === 4);
  await closeBoard(A);
  const tradeDay = await dbg(A, (d) => d.day());
  await enterHouse(A, [-3.5, -10.65]);
  const coinsBefore = await dbg(A, (d) => d.coins());
  const coinSounds = await Promise.all([A, B].map((p) => audio(p, 'coins')));
  const summaries = await sleepBoth(tradeDay);
  const earned = 4 * itemDef(carrot).sell;
  t.check('Morgenkarte und Kasse buchen den Erlös genau einmal', summaries.every((s) => Number(s?.earned) === earned) &&
    await dbg(A, (d) => d.coins()) === coinsBefore + earned &&
    (await Promise.all([A, B].map((p) => audio(p, 'coins')))).every((n, i) => n === coinSounds[i] + 1));
  await shot(A, '06-erloes');
  await pair('Ernte und Erlös', true);
  await Promise.all([A, B].map(dismiss));

  await go(A, [-1.4, -10.65]);
  await invoke(A, stove, 'craft');
  await craft(A, 'food.carrot_soup');
  const soup = 'item.food.carrot_soup';
  t.check('Möhrensuppe am Kochherd hergestellt', await items(A, soup) === 1);
  await shot(A, '07-kochherd');
  await closeBoard(A, 'craft');
  await leaveHouse(A);
  await go(A, [-7.3, 0.4]);
  await go(A, [-7.3, 1.5]);
  await slot(A, 'item.tool.hoe.wood');
  await action(A, [-9, 19, 2], 'farm.till', 'Hacken');
  await A.page.keyboard.press('KeyE');
  await click(A, '[data-view="inventory"] [data-act="item"][data-item="' + soup + '"]');
  const energyBefore = await dbg(A, (d) => d.energy().value);
  await change(A, () => click(A, '[data-view="inventory"] [data-act="use"]'));
  t.check('Möhrensuppe essen gibt Kraft', await items(A, soup) === 0 && await dbg(A, (d) => d.energy().value) > energyBefore);
  if (await A.page.locator(WIN + ' ' + board('inventory', 'done')).isVisible()) await closeBoard(A, 'inventory');

  await face(A, [-7.3, 32, 1.5]);
  await frames(A, 2);
  await A.page.keyboard.press('KeyC');
  await until(A, (d) => d.panel()?.kind === 'craft');
  t.check('von Hand eine Werkbank herstellen', await craft(A, 'workbench') === 1 && await items(A, 'block.workbench') === 1);
  await closeBoard(A, 'craft');
  await go(A, [7.5, -4.1, 0.1], [7.5, -10.5, 0.1], [5.4, -10.5, 0.12]);
  await invoke(A, workbench, 'craft');
  t.check('an der Werkbank Zaun herstellen', await craft(A, 'fence') === 1 && await items(A, 'block.fence') === 2);
  await closeBoard(A, 'craft');
  await pair('Hand, Werkbank, Kochherd und Essen');

  await go(A, [7.5, -10.5, 0.1], [7.5, -4.0, 0.1], [-3.55, -3.2]);
  await invoke(A, crate, 'crate');
  const reserve = await dbg(A, (d) => d.coins());
  await order(A, seed);
  t.check('Möhrensaat an der Kiste bezahlt', await dbg(A, (d) => d.coins()) === reserve - itemDef(seed).buy);
  await closeBoard(A);
  const animalDay = await dbg(A, (d) => d.day());
  await clock(animalDay, 10);
  // Durch das Südtor und über den Marktplatz zu Oles Anleger.
  const farmExit = [7.5, -4.1, 0.12];
  const barnPass = [7.5, -17.5, 0.12];
  const gate = [6.5, -21.5, 0.18];
  const crossing = [6.5, -32.5, 0.18];
  await go(A, farmExit, barnPass, gate, crossing, [6.5, -35.5], [-13.5, -35.5], [-14.25, -32.5]);    // um den Brunnen herum (G17)
  await face(A, [-15.5, 21, -33.5]);
  await frames(A, 2);
  const handle = A.page.locator(WIN + ' [data-view="village"] [role="dialog"]');
  await A.page.keyboard.press('KeyQ');
  await handle.waitFor({ timeout: 5000 });
  t.check('Oles Laden zu Fuß über den Dorf-Dialog erreicht', /Oles Anleger/.test(await handle.textContent()));
  await shot(A, '07-oles-anleger');
  await click(A, '[data-view="village"] [data-key="shop.buy:' + hen + '"]');
  await change(A, () => click(A, '[data-view="village"] [data-act="trade"]'));
  const purchase = await shared(host, guest);
  const spent = reserve - itemDef(hen).buy - itemDef(seed).buy;
  t.check('Huhn im Laden gekauft und sofort im Inventar, Kasse bei beiden gleich', purchase &&
    await items(A, hen) === 1 && await items(B, hen) === 0 &&
    (await records(A)).purse.main.coins === spent && (await records(B)).purse.main.coins === spent &&
    !(await records(A)).order?.main?.items[hen]);
  await click(A, '[data-view="village"] [data-act="close"]');
  await go(A, [-13.5, -35.5], [6.5, -35.5], crossing, gate, barnPass, farmExit);
  await enterHouse(A, [-3.5, -10.65]);
  await sleepBoth(animalDay);
  await Promise.all([A, B].map(dismiss));
  await leaveHouse(A);
  await go(A, [-3.55, -3.2]);
  await invoke(A, crate, 'crate');
  await tab(A, 'collect');
  await change(A, () => click(A, board('crate', 'pickup')));
  t.check('Möhrensaat am Morgen abgeholt, Huhn weiterhin im Inventar', await items(A, hen) === 1 && await items(A, seed) === 1);
  await closeBoard(A);

  await go(A, [13.5, -4.6, 0.12], [13.5, -7.5, 0.12], [13.5, -9]);
  await slot(A, hen);
  await action(A, trough, 'animal.place', 'Einsetzen', 'animal.chicken');
  await slot(A, 'item.tool.hoe.wood');
  await action(A, trough, 'animal.feed', 'Füttern', 'animal.feed');
  const animal = Object.values((await records(A)).animal)[0];
  const aimAnimal = async (p) => {
    const look = async () => {
      const tick = await dbg(p, (d) => d.tick());
      const pos = animalPose(animal, tick).pos;
      await face(p, [pos[0], pos[1] + 0.45, pos[2]]);
      await frames(p, 2);
      return { pos, seen: await dbg(p, (d) => d.sight().animal) === animal.id };
    };
    let target = await look();
    if (target.seen) return;
    // Zur Tierseite um den massiven Trog laufen, auch wenn das Huhn hinter ihm steht.
    const side = target.pos[0] < 13.5 ? 11.8 : 15.2;
    for (const z of [-8.8, -10.5, -12.2]) {
      await go(p, [side, z]);
      target = await look();
      if (target.seen) return;
    }
    throw new Error('Huhn am Trog außer Sicht: ' + j(target.pos));
  };
  // Das Huhn läuft umher, dicht vor den Füßen ist es in einem Augenblick aus dem Bild: Der Blick folgt ihm, bis die Taste gewirkt hat
  const atAnimal = async (p, kind, hint, sound) => {
    await aimAnimal(p);
    let busy = true;
    const follow = (async () => { while (busy) { const { pos } = animalPose(animal, await dbg(p, (d) => d.tick())); await face(p, [pos[0], pos[1] + 0.45, pos[2]]); await sleep(30); } })();
    try { return await action(p, null, kind, hint, sound); } finally { busy = false; await follow; }
  };
  await atAnimal(A, 'animal.pet', 'Streicheln', 'animal.chicken');
  const [aAnimal, bAnimal] = await Promise.all([A, B].map((p) => dbg(p, (d) => d.scene().props.find((q) => q.kind === 'animal'))));
  t.check('beide Geräte zeichnen dasselbe Tier am Trog', aAnimal?.key === animal.id && bAnimal?.key === animal.id &&
    Math.hypot(...aAnimal.pos.map((v, i) => v - bAnimal.pos[i])) < 0.5, j([aAnimal, bAnimal]));
  await shot(A, '08-huhn');
  await pair('Huhn im Stall');

  await clock(animalDay + 1, 18);
  await action(B, beds[1], 'rest.start', 'Schlafen', 'rest');
  await clock(animalDay + 2, 9);
  await tomorrow(animalDay + 2);
  const awake = await hud(A, 'summary');
  const rested = await hud(B, 'summary');
  t.check('wach durch die Nacht · 60 Kraft und eigener Hinweis', Number(awake?.energy) === 60 && awake?.note === 'awake' && Number(rested?.energy) === 100, j({ awake, rested }));
  await shot(A, '09-wach-am-morgen');
  await Promise.all([A, B].map(dismiss));
  await atAnimal(A, 'animal.collect', 'Einsammeln', 'animal.chicken');
  t.check('Ei im Inventar', await items(A, 'item.egg') >= 1);
  await go(A, [13.5, -7.5], [13.5, -4.8], [-7.3, 0.4]);
  await slot(A, seed);
  await action(A, field, 'farm.sow', 'Säen', 'farm.sow');

  async function checkRain() {
    await clock(rainDay, 12);
    await tomorrow(rainDay);
    await Promise.all([A, B].map(dismiss));
    await aim(A, field);
    const target = await until(A, (d, key) => d.target()?.hit.join() === key &&
      d.use()?.kind !== 'farm.water', field.join());
    const hint = await hud(A, 'hint');
    t.check('nasser Acker im Fadenkreuz bietet kein Gießen an', !!target && !/Gießen/.test(hint?.text || ''), j(hint));
    // Seit D11 stellt das Spiel den Regenklang nur alle 20 Bilder nach dem Licht am Kopf. Bild und Musikszene sind schneller.
    await Promise.all([A, B].map((p) => until(p, (d) => d.audio().sounds.loops.rain > 0)));
    const rain = await Promise.all([A, B].map((p) => dbg(p, (d, key) => {
      const scene = d.scene();
      return { wet: scene.props.find((q) => q.kind === 'field' && q.pos.join() === key)?.wet,
        weather: scene.weather, particles: d.stats().particles, loop: d.audio().sounds.loops.rain, music: d.audio().music.scene };
    }, field.join())));
    t.check('Regen im Bild und in der Musikszene sowie als Dauerschleife', rain[0].particles > 0 && rain.every((r) =>
      r.weather?.kind === 'rain' && r.weather.strength > 0 && r.loop > 0 && r.music?.weather === 'rain'), j(rain));
    const wet = rain.every((r) => r.wet);
    t.check((wet ? '' : 'BEFUND · ') + 'Regen macht das Feld ohne Kanne nass', wet, j(rain));
    await shot(A, '10-regen');
    await pair('Regen');
  }
  if (rainDay < 15) await checkRain();
  await clock(14, 12);
  await tomorrow(14);
  await Promise.all([A, B].map(dismiss));
  await face(A, [-3.5, 20.8, -1.5]);
  const spring = await dbg(A, (d) => ({ season: d.scene().season, music: d.audio().music.scene }));
  const landscapePoint = { weide: [-3.5, 20.02, -1.5] };
  const springColor = (await probe(A, landscapePoint)).points.weide?.rgb;
  await shot(A, '11-fruehling');
  await clock(15, 12);
  await tomorrow(15);
  await Promise.all([A, B].map(dismiss));
  const summer = await dbg(A, (d) => ({ season: d.scene().season, music: d.audio().music.scene }));
  const summerColor = (await probe(A, landscapePoint)).points.weide?.rgb;
  t.check('Bildprobe registriert einen anderen Landschaftston im Sommer', !!springColor && !!summerColor && j(springColor) !== j(summerColor), j({ springColor, summerColor }));
  t.check('15. Tag ist 1. Sommer und Musikszene wechselt', (await hud(A, 'date'))?.day === '1' &&
    spring.season === 'spring' && spring.music?.season === 'spring' && summer.season === 'summer' && summer.music?.season === 'summer',
    j({ spring: spring.music, summer: summer.music }));
  await shot(A, '12-sommer');
  t.check('Frühlingsmöhre stirbt im Sommer', (await records(A)).field[field.join()]?.crop?.dead === true);
  await farmProps();
  if (rainDay >= 15) await checkRain();
  await action(A, field, 'farm.harvest', 'Abräumen', 'farm.harvest');
  t.check('Abräumen lässt leeren Acker zurück', !(await records(A)).field[field.join()]?.crop);
  await pair('Sommer');

  for (const [day, season, year] of [[29, 'autumn', 1], [43, 'winter', 1], [57, 'spring', 2]]) {
    await clock(day, 12);
    await tomorrow(day);
    await Promise.all([A, B].map(dismiss));
    const date = await hud(A, 'date');
    t.check('Jahresgrenze · Tag ' + day, date?.season === season && date.day === '1' && Number(date.year) === year, j(date));
    await pair('Jahreszeit ' + season + ' ' + year, true);
    await shot(A, '13-jahreszeit-' + day);
  }

  // B lädt den Schreibtisch neu, A wartet auf der Pausenfläche der Sitzung.
  const volume = async () => dbg(B, (d) => d.audio().volume.sound);
  const previousVolume = await volume();
  await B.page.keyboard.press('Escape');
  await B.page.locator(panel('sound')).click();
  const changedVolume = await volume();
  t.check('Lautstärke im Spielmenü geändert', changedVolume !== previousVolume, j({ previousVolume, changedVolume }));
  await B.page.locator(panel('resume')).click();
  await leaveHouse(B);
  await go(B, [-4.7, -3.65]);
  await invoke(B, crate, 'crate');
  await B.page.reload();
  t.check('Gast-Neuladen hält die Partie auf A an', await stateIs(A, 'paused', 18000));
  await A.page.locator(panel('again')).click();
  await storeInstall(B.page);
  await join('Gast nach Neuladen wieder verbunden');
  t.check('Lautstärke nach Neuladen wiedergefunden', await volume() === changedVolume);
  t.check('nach dem Neuladen blockiert keine alte Tafel die Eingabe', !await dbg(B, (d) => d.panel()));
  await invoke(B, crate, 'crate');
  const reopenedCoins = await B.page.locator(WIN + ' [data-view="crate"][data-open="true"] .glim-pan-purse').getAttribute('data-coins');
  t.check('erneut geöffnete Tafel zeigt die gemeinsame Kasse', Number(reopenedCoins) === await dbg(A, (d) => d.coins()));
  await closeBoard(B);
  const beforeMove = await dbg(A, (d) => d.other().pos);
  await face(B, [-6.5, 20, -2.25]);
  await B.page.keyboard.down('KeyW');
  try {
    t.check('Bewegung des wieder beigetretenen Gasts erreicht A', !!await until(A, (d, pos) =>
      Math.hypot(d.other().pos[0] - pos[0], d.other().pos[2] - pos[2]) > 0.3, beforeMove, 4000));
  } finally { await B.page.keyboard.up('KeyW'); }
  await pair('Gast-Neuladen');

  await go(A, [-3.55, -3.2]);
  await invoke(A, crate, 'crate');
  await order(A, summerSeed);
  await closeBoard(A);
  await clock(58, 9);
  await tomorrow(58);
  await Promise.all([A, B].map(dismiss));
  await invoke(A, crate, 'crate');
  await tab(A, 'sell');
  await select(A, 'crate', 'sell', 'item.egg');
  await change(A, () => click(A, board('crate', 'put')));
  await closeBoard(A);
  await pair('Versand und Lieferung vor Gastgeberwechsel');
  await A.page.keyboard.press('Escape');
  await A.page.locator(panel('save')).click();
  const saved = WIN + ' .glim-hud-save[data-state="both"]';
  await Promise.all([A, B].map((p) => p.page.locator(saved).waitFor({ timeout: 15000 })));
  const stateBefore = await records(A);
  const stable = (r) => ['calendar', 'field', 'animal', 'purse', 'shipping', 'order', 'delivery'].map((key) => r[key]);
  t.check('beide Geräte bestätigen gemeinsames Sichern', true);
  await A.page.reload();
  t.check('Neuladen der Gastgeberin hält den Gast an', await stateIs(B, 'paused', 18000));
  await storeInstall(A.page);
  await openSaved(A, worldId);
  await B.page.locator(panel('again')).click();
  await join('Gastgeberin nach Neuladen aus ihrer Sicherung verbunden', false);
  await pair('Gastgeber-Neuladen');

  await toMenu(B);
  await toMenu(A);
  host = B;
  guest = A;
  await openSaved(B, worldId);
  await join('B eröffnet ihre eigene Kopie');
  t.check('Datum, Felder, Tiere, Kasse, Kiste und Lieferung beim Wechsel erhalten', isDeepStrictEqual(stable(await records(B)), stable(stateBefore)));
  const day = await dbg(B, (d) => d.day());
  await clock(day + 1, 9);
  await tomorrow(day + 1);
  const switched = await records(B);
  t.check('neue Gastgeberin verkauft das Ei einmal und bewahrt die Lieferung', switched.ledger?.main?.day === day + 1 &&
    switched.ledger.main.earned === itemDef('item.egg').sell && switched.ledger.main.sold['item.egg'] === 1 &&
    switched.purse.main.coins === stateBefore.purse.main.coins + itemDef('item.egg').sell &&
    switched.delivery?.main?.items[summerSeed] === 1);
  await pair('Gastgeberwechsel');

  await Promise.all([A, B].map(dismiss));
  await toMenu(A);
  await toMenu(B);
  host = A;
  guest = B;
  // Fassung 1 hat keine Betten im Haus. Sie liefert die Betten beim Heben im Inventar.
  const sample = JSON.parse(fs.readFileSync(path.join(PLAN, 'tests/fixtures/saves/world-v1.expect.json'), 'utf8'));
  await A.page.locator(WIN + ' [data-field="world-file"]').setInputFiles(path.join(PLAN, 'tests/fixtures/saves', sample.file));
  await openSaved(A, sample.worldId);
  await join('Musterwelt über Weltdatei geöffnet');
  const content = await until(A, (d, c) => d.sim.readState().records.world.info.content === c && c, CONTENT);
  const lift = await shared(host, guest);
  // Ursachen der Revisionen seit dem Laden aus dem Journal der Gastgeberin. 7A: Neben der Hebung (sys.content) schreiben die
  // Systeme der Phase 7 schon in den ersten Schritten (sys.map vermerkt besuchte Flächen, sys.creature, sys.friendship).
  // Gehoben wird genau einmal, und zwar in der ersten Revision nach dem Laden.
  const causes = lift ? await A.page.evaluate(async ([w, from, to]) => {
    const store = document.querySelector(`${w} .glim`)._glimmer.session.net?.store;
    const list = await store?.deltas(from, to);
    return list ? list.map((x) => (typeof x.cause === 'string' ? x.cause : x.cause?.kind ?? 'aktion')) : null;
  }, [WIN, sample.rev, lift.rev]) : null;
  const LATER = ['sys.map', 'sys.creature', 'sys.friendship'];
  t.check(`ältere Welt einmal auf Inhalt ${CONTENT} gehoben, mit Bach und Hofausstattung`, content === CONTENT &&
    causes?.[0] === 'sys.content' && causes.slice(1).every((c) => LATER.includes(c)) &&
    await dbg(A, (d, cell) => d.block(...cell), brook) === 'block.water' &&
    await items(A, 'item.tool.hoe.wood') > 0 && await items(B, 'item.tool.can.wood') > 0, j({ lift, content, causes }));
  await pair('Musterwelt gehoben');
  const importedKit = await dbg(A, (d) => d.items());
  await toMenu(B);
  await toMenu(A);
  await openSaved(A, sample.worldId);
  await join('gehobene Musterwelt erneut geöffnet');
  const reopened = await shared(host, guest);
  t.check('zweites Öffnen lässt Inhalt, Startausstattung und Kasse der Musterwelt intakt',
    !!reopened && await dbg(A, (d) => d.sim.readState().records.world.info.content) === CONTENT &&
    isDeepStrictEqual(await dbg(A, (d) => d.items()), importedKit) && await dbg(A, (d) => d.coins()) === 100,
    j({ erst: lift, wieder: reopened }));
  await pair('Musterwelt erneut geöffnet');
  await go(A, [-5.4, -0.5]);
  await slot(A, 'item.tool.hoe.wood');
  await action(A, [-6, 19, -1], 'farm.till', 'Hacken');
  await action(A, [-6, 19, -1], 'farm.sow', 'Säen');
  await go(A, [-2.35, -0.6]);
  const migrationBeds = [[-3, 20, 0], [-4, 20, 0]];
  await slot(A, 'block.bed');
  for (const [x, y, z] of migrationBeds) {
    await aim(A, [x, y - 1, z]);
    await frames(A, 2);
    const box = await A.page.locator(WIN + ' .glim-play canvas').first().boundingBox();
    await change(A, () => A.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' }));
    t.check('mitgeliefertes Bett aufgestellt', await dbg(A, (d, cell) => d.block(...cell), [x, y, z]) === 'block.bed');
  }
  await go(B, [-4.3, -1.6]);
  const importedDay = await dbg(A, (d) => d.day());
  await clock(importedDay, 18);
  await action(A, migrationBeds[0], 'rest.start', 'Schlafen', 'rest');
  await action(B, migrationBeds[1], 'rest.start', 'Schlafen', 'rest');
  await tomorrow(importedDay + 1);
  await pair('Tag mit Feld und Schlaf in älterer Welt', true);
  await shot(A, '14-musterwelt');



} catch (e) {
  t.check('Lauf ohne Abbruch', false, String(e.message).split('\n')[0]);
  t.note(String(e.stack).replaceAll(ROOT, '.').split('\n').slice(-5).join('\n'));
  if (A) await shot(A, 'abbruch-a').catch(() => {});
  if (B) await shot(B, 'abbruch-b').catch(() => {});
} finally {
  await Promise.all([A?.close(), B?.close()]);
}

const failed = t.done([...(A?.logs || []), ...(B?.logs || [])]);
metrics.laufzeitMs = Math.round(performance.now() - started);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), j(metrics, null, 2) + '\n');
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
  'Aufruf: GLIMMER_ROOT=' + WHERE + ' GLIMMER_URL=' + BASE + ' node plan/glimmertal/tests/browser/2i-hof.mjs',
  'Node ' + process.version + ' · ' + process.platform + ' ' + process.arch + ' · ' + new Date().toISOString(),
  ...t.lines, ''
].join('\n'));
console.log(path.relative(ROOT, run.dir));
process.exitCode = failed ? 1 : 0;
