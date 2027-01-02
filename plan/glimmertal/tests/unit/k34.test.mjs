// k34 · Wünsche, vier Vorhaben und Fabius' Einzelstücke (Korrektur G25) — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/k34.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { mod } from '../lib.mjs';
import { partie, atStep } from '../fixtures/geschichte.mjs';
import { playedWorld, open } from '../szenen/welt.mjs';

const im = (file) => import(mod(`glimmer/${file}`));
const W = await im('content/people/wishes.js'), V = await im('sim/village.js'), T = await im('sim/trade.js'), R = await im('content/recipes.js'), F = await im('content/farm.js');
const { itemDef } = await im('content/items.js'), { PEOPLE, FABIUS_DAYS } = await im('content/people/index.js'), { VILLAGE_BUILDS, buildCells, buildDay, landmarks } = await im('content/people/builds.js');
const { festLight } = await im('content/people/festbeitrag.js');
const { dayNotes } = await im('sim/farm.js'), { tickAt } = await im('sim/clock.js'), U = await im('content/people/unlocks.js'), { blockTable } = await im('content/catalog.js');
const { pieceOfItem } = await im('content/looks.js'), { FEST_DECOR, festDecor } = await im('content/people/festschmuck.js'), { decodeWorld } = await im('save/codec.js'), { validatePlace } = await im('place-format.js');
const clone = (v) => JSON.parse(JSON.stringify(v)), blocks = blockTable();
const SEASONS = ['spring', 'summer', 'autumn', 'winter'], seasonOf = (day) => SEASONS[Math.floor((day - 1) / 14) % 4];
const quests = (n) => Object.fromEntries(PEOPLE.slice(0, n).map(({ id }) => [id, { stage: 'completed', day: 1 }]));
const apply = (records, out) => { for (const { collection, id, value } of out?.records ?? []) (records[collection] ??= {})[id] = clone(value); return records; };
/** Ein Morgen: Kalender weiter, dann das System. */
const morning = (records, day) => { records.calendar = { main: { day } }; return apply(records, V.wishSystem.run({ state: { records } })); };

// ---------- Wünsche ----------
test('WISHES: drei je Person, zusammen 36, jeder Satz nennt Person und Menge', () => {
  assert.equal(W.WISHES.length, 36);
  assert.equal(new Set(W.WISHES.map((w) => w.id)).size, 36);
  for (const { id, name } of PEOPLE) {
    const own = W.WISHES.filter((w) => w.personId === id);
    assert.equal(own.length, 3, id);
    for (const w of own) assert.ok(w.text.startsWith(name) && (w.count === 1 || w.text.includes(` ${w.count} `)), w.id);
  }
  assert.equal(W.wishDef('gerda.1').text, 'Gerda braucht 4 Zwiebeln für die Suppe am Sonntag.');
  const kinds = [/^item\.crop/, /^item\.food/, /^item\.cloth$/, /^item\.honey$/, /^block\.log$/, /^item\.ingot/];
  for (const re of kinds) assert.ok(W.WISHES.some((w) => re.test(w.itemId)), String(re));
  for (const w of W.WISHES) assert.ok(kinds.some((re) => re.test(w.itemId)) && (itemDef(w.itemId) || blocks.index[w.itemId]), w.id);
});

test('Fertig 1 · Jeder Wunsch ist in seiner Jahreszeit erfüllbar: alles darin wird heute gesät noch reif, die Saat ist dann zu kaufen, kein Rezept ist gesperrt', () => {
  const gifts = new Set([...U.RECIPE_GIFTS, ...U.FRIEND_UNLOCKS].flatMap((u) => u.recipes ?? [])), made = new Map(R.RECIPES.flatMap((r) => Object.keys(r.out).map((id) => [id, r])));
  const roots = new Set(['item.honey', 'item.egg', 'item.milk.goat', 'item.milk.cow', 'item.wool', 'block.log', 'block.ore_iron', 'block.ore_copper']);
  const sold = (itemId, day) => R.CATALOG.includes(itemId) || Object.values(R.SHOPS).some((s) => s.buy.some((o) => o.itemId === itemId && o.requiredReputation <= W.seedReputation(itemId) && F.offerOpen(o, {}, day)));
  for (const w of W.WISHES) {
    const crops = W.wishCrops(w), days = Array.from({ length: 56 }, (_, i) => i + 1).filter((d) => W.wishOpen(w, d));
    assert.ok(days.length >= 6, `${w.id}: nur ${days.length} Tage`);
    for (const day of days) for (const crop of crops) {
      assert.ok(!crop.tree && !crop.glimmer && crop.seasons.includes(seasonOf(day)) && crop.seasons.includes(seasonOf(day + crop.days)), `${w.id} Tag ${day}`);
      assert.equal(seasonOf(day + crop.days) === seasonOf(day) || crop.seasons.length > 1, true);
      assert.ok(sold(crop.seed, day), `${w.id}: ${crop.seed} an Tag ${day}`);
    }
    // bis zu den Rohstoffen hinunter
    const walk = (id) => {
      if (id.startsWith('item.crop.')) { assert.ok(crops.some((c) => c.produce === id), `${w.id}: ${id} fehlt in wishCrops`); return; }
      const r = made.get(id);
      if (!r || roots.has(id)) { assert.ok(roots.has(id) || R.CATALOG.includes(id) || ['block.sand', 'block.dirt', 'block.stone'].includes(id), `${w.id}: woher kommt ${id}?`); return; }
      assert.ok(!gifts.has(r.id), `${w.id}: ${r.id} ist erst freizuschalten`);
      Object.keys(r.in).forEach(walk);
    };
    walk(w.itemId);
  }
});

test('Lohn: das 1,25-Fache des Verkaufswerts, nie über dem Ladenpreis, Holz nach Jorins Preis', () => {
  for (const w of W.WISHES) {
    const { sell } = itemDef(w.itemId) ?? {}, full = Math.floor(1.25 * sell * w.count);
    if (w.itemId === 'block.log') assert.equal(W.wishReward(w), 8 * w.count);
    else if (w.itemId === 'item.cloth') assert.equal(W.wishReward(w), 210);
    else assert.equal(W.wishReward(w), full, w.id);
  }
});

test('Aushang: ab acht Aufträgen, erst am nächsten Morgen, zwei zugleich, erfüllte am nächsten Morgen ersetzt, ein Jahr lang nie leer', () => {
  const seven = morning({ villageQuest: quests(7) }, 5);
  assert.equal(seven.villageWish, undefined);
  const r = morning({ villageQuest: quests(8) }, 5);          // ebenso eine bestehende Welt mit acht Aufträgen
  assert.deepEqual(r.villageWish.main.open, []);
  assert.equal(V.wishSystem.run({ state: { records: r } }), null, 'einmal je Tag');
  morning(r, 6);
  assert.equal(r.villageWish.main.open.length, 2);
  assert.match(V.wishNote(6, r), /Wünsche/);
  assert.ok(dayNotes(6, r, { village: true }).some((s) => /Am Rathaus hängen/.test(s)));
  // Ohne Ruf bei Rosweth keine Saat, ohne Saat kein Wunsch danach
  const poor = clone(r), rare = W.WISHES.filter((w) => W.wishCrops(w).some((c) => W.seedReputation(c.seed) > 0)).map((w) => w.id);
  assert.ok(rare.length > 3);
  for (let day = 7; day < 63; day += 1) { poor.villageWish.main.open = []; morning(poor, day); assert.ok(poor.villageWish.main.open.length === 2 && poor.villageWish.main.open.every(({ id }) => !rare.includes(id))); }
  r.villageReputation = { rosweth: { value: 20 } };
  const seen = new Set();
  for (let day = 7; day <= 6 + 56 * 2; day += 1) {
    const { open: list } = r.villageWish.main;
    assert.equal(list.length, 2, `Tag ${day - 1}`);
    assert.notEqual(W.wishDef(list[0].id).personId, W.wishDef(list[1].id).personId);
    assert.ok(list.some(({ id }) => !W.wishCrops(W.wishDef(id)).length), `Tag ${day - 1}: einer geht immer`);
    for (const { id } of list) { seen.add(id); assert.ok(W.wishInSeason(W.wishDef(id), day - 1), id); }
    if (day % 3) { r.villageWish.main.open.splice(day % 2, 1); r.villageWish.main.done += 1; }        // nicht jeden Tag einer
    morning(r, day);
  }
  assert.equal(seen.size, 36, 'über zwei Jahre kommt jeder dran');
  // Heddas dritte Stufe
  r.villageReputation.hedda = { value: 20 };
  morning(r, 200);
  assert.equal(V.wishLimit(r), 3);
  assert.equal(r.villageWish.main.open.length, 3);
});

test('Aushang: keine Frist, erst das Ende der Jahreszeit nimmt eine Ernte ab, und nicht, wenn ihr sie schon habt', () => {
  const start = () => ({ villageWish: { main: { n: 2, open: [{ n: 1, id: 'pim.1' }, { n: 2, id: 'rosweth.3' }], done: 0, day: 12, last: {} } }, inventory: { a: { items: {} }, b: { items: {} } } });
  const ids = (r) => r.villageWish.main.open.map((o) => o.id);
  assert.deepEqual(ids(morning(start(), 14)), ['pim.1', 'rosweth.3'], 'Möhren wachsen bis Tag 14');
  assert.ok(!ids(morning(start(), 15)).includes('pim.1'));
  const has = start();
  has.inventory = { a: { items: { 'item.crop.carrot': 1 } }, b: { items: { 'item.crop.carrot': 3 } } };
  assert.ok(ids(morning(has, 15)).includes('pim.1'));
});

/** Partie mit offenem Aushang, beide bei Hedda. */
function town({ wishes = ['anselm.3', 'rosweth.3'], done = 0, coins = 0, fund, items = {}, beside = 'hedda' } = {}) {
  const g = partie({ records: { story: atStep('altwald', 'auftakt'), villageQuest: quests(12), purse: { main: { coins } },
    villageWish: { main: { n: wishes.length, open: wishes.map((id, i) => ({ n: i + 1, id })), done, day: 30, last: {} } }, ...(fund ? { villageFund: { main: fund } } : {}) } });
  g.edit((s) => { s.records.calendar = { main: { day: 30 } }; g.ids.forEach((id, i) => { s.records.inventory[id] = { items: { ...(items[i] ?? {}) } }; }); });
  g.tick(tickAt(30, 9));
  g.beside(beside);
  g.rec = () => g.st().records;
  return g;
}

test('village.wish: nimmt aus beiden Taschen, zahlt in die gemeinsame Kasse, zählt und lässt sich nicht wiederholen', () => {
  const g = town({ coins: 5, items: [{ 'item.crop.thyme': 1 }, { 'item.crop.thyme': 5 }] }), [a, b] = g.ids;
  for (const payload of [{}, { n: '1' }, { n: 1, x: 1 }, { n: 1.5 }]) assert.equal(g.act(a, 'village.wish', payload), 'invalid');
  assert.equal(g.act(a, 'village.wish', { n: 9 }), 'not_needed');
  assert.equal(g.act(a, 'village.wish', { n: 2 }), 'no_material');
  const rep = clone(g.rec().villageReputation ?? {});
  assert.equal(g.act(a, 'village.wish', { n: 1 }), 'ok');
  assert.deepEqual([a, b].map((id) => g.rec().inventory[id].items['item.crop.thyme'] ?? 0), [0, 1]);
  assert.equal(g.rec().purse.main.coins, 5 + W.wishReward(W.wishDef('anselm.3')));
  assert.deepEqual([g.rec().villageWish.main.done, g.rec().villageWish.main.open], [1, [{ n: 2, id: 'rosweth.3' }]]);
  assert.equal(g.act(b, 'village.wish', { n: 1 }), 'not_needed', 'zweimal gibt nichts doppelt');
  assert.deepEqual(g.rec().villageReputation ?? {}, rep, 'kein Ruf: Das Jahr aus G23 bleibt');
  assert.equal(g.said(a), W.WISH_THANKS.hall);
  // bei der Person selbst, sonst nirgends
  const own = town({ items: [{ 'item.crop.thyme': 5 }], beside: 'anselm' });
  assert.equal(own.act(own.ids[0], 'village.wish', { n: 1 }), 'ok');
  assert.equal(own.said(own.ids[0]), W.WISH_THANKS.anselm);
  const far = town({ items: [{ 'item.crop.thyme': 5 }], beside: 'lotte' });
  assert.equal(far.act(far.ids[0], 'village.wish', { n: 1 }), 'out_of_reach');
});

// ---------- Vorhaben ----------
test('FUNDS: vier Vorhaben, zusammen 4.500 Münzen, Zeilen wie im Plan', () => {
  assert.deepEqual(W.FUNDS.map((f) => [f.name, f.price, f.wishes]), [['Licht für den Heimweg', 500, 3], ['Ein Platz zum Blühen', 1000, 7], ['Der Pavillon', 3000, 12], ['Ein Bild von euch', 0, 20]]);
  assert.equal(W.FUNDS[3].text, 'Das Dorf hat abgestimmt. Zwölf zu null. Pim hat zweimal die Hand gehoben.');
  const g = town({ done: 10, fund: { coins: 1850, done: { heimweg: 20, bluehen: 25 } } });
  assert.equal(V.fundLine(V.villageWishes(g.st()).fund), 'Pavillon: 1.850 von 3.000 Münzen, noch 2 Wünsche');
});

test('Fertig 2 · Einzahlen über den Betrag hinaus nimmt nur den Rest', () => {
  const g = town({ coins: 900, fund: { coins: 380, done: {} } }), [a, b] = g.ids, state = () => [g.rec().purse.main.coins, g.rec().villageFund.main.coins];
  for (const amount of [0, -5, 1.5, '10', null]) assert.equal(g.act(a, 'village.fund', { amount }), 'invalid');
  assert.equal(g.act(a, 'village.fund', { amount: 20 }), 'ok');
  assert.deepEqual(state(), [880, 400]);
  assert.equal(g.act(b, 'village.fund', { amount: 5000 }), 'ok');
  assert.deepEqual(state(), [780, 500], 'nur die fehlenden 100');
  assert.equal(g.act(a, 'village.fund', { amount: 1 }), 'not_needed', 'es fehlen nur noch Wünsche');
  assert.deepEqual(state(), [780, 500]);
  const poor = town({ coins: 30 });
  assert.equal(poor.act(poor.ids[0], 'village.fund', { amount: 31 }), 'no_coins');
  assert.equal(poor.act(poor.ids[0], 'village.fund', { amount: 30 }), 'ok');
  assert.equal(poor.rec().purse.main.coins, 0);
  const early = town(); early.edit((s) => { delete s.records.villageWish; });
  assert.equal(early.act(early.ids[0], 'village.fund', { amount: 1 }), 'locked');
  const away = town({ coins: 30, beside: 'anselm' });
  assert.equal(away.act(away.ids[0], 'village.fund', { amount: 30 }), 'out_of_reach');
});

test('Ein Vorhaben ist mit Geld und Wünschen fertig, egal was zuletzt kommt', () => {
  const pay = town({ coins: 600, done: 3 });
  assert.equal(pay.act(pay.ids[0], 'village.fund', { amount: 600 }), 'ok');
  assert.deepEqual(pay.rec().villageFund.main, { coins: 0, done: { heimweg: 30 } });
  assert.deepEqual([pay.rec().purse.main.coins, pay.said(pay.ids[0])], [100, W.FUNDS[0].ready]);
  assert.deepEqual(VILLAGE_BUILDS.filter((b) => b.when.fund).map((b) => buildDay(b, pay.rec())), [30, null, null, null]);
  const wish = town({ coins: 0, done: 2, fund: { coins: 500, done: {} }, items: [{ 'item.crop.thyme': 5 }] });
  assert.equal(wish.act(wish.ids[0], 'village.wish', { n: 1 }), 'ok');
  assert.deepEqual(wish.rec().villageFund.main, { coins: 0, done: { heimweg: 30 } });
  // Das letzte kostet nichts: Mit dem Pavillon ist es im selben Moment beisammen, beide stehen am nächsten Morgen
  const last = town({ coins: 3000, done: 20, fund: { coins: 0, done: { heimweg: 10, bluehen: 15 } } });
  assert.equal(last.act(last.ids[0], 'village.fund', { amount: 3000 }), 'ok');
  assert.deepEqual(last.rec().villageFund.main, { coins: 0, done: { heimweg: 10, bluehen: 15, pavillon: 30, bild: 30 } });
  assert.equal(last.said(last.ids[0]), `${W.FUNDS[2].ready} ${W.FUNDS[3].ready}`);
  const r = morning(clone(last.rec()), 31);
  assert.equal(V.wishNote(31, r), `Am Ende des Marktwegs steht der Pavillon. ${W.FUNDS[3].note}`);
  assert.ok(dayNotes(31, r, { village: true }).length <= 3);
  assert.equal(V.villageWishes({ records: r }).fund.id, null);
  const later = { ...r, villageBuild: { pavillon: { day: 32 }, bild: { day: 32 } }, scene: { meta: { run: 0, known: [] } } };
  assert.equal(V.wishNote(33, later), 'Abends ab 18 Uhr warten alle im Pavillon auf euch.');
  assert.equal(V.wishNote(33, { ...later, sceneSeen: { 'dorf.bild': { day: 32, how: 'gespielt' } } }), '');
});

test('Zwei Vorhaben am selben Tag: Beide stehen am nächsten Morgen, und die Morgenkarte nennt beide', () => {
  const g = town({ coins: 1700, done: 20 }), [a, b] = g.ids;
  assert.equal(g.act(a, 'village.fund', { amount: 500 }), 'ok');
  assert.equal(g.act(b, 'village.fund', { amount: 1000 }), 'ok');
  assert.deepEqual(g.rec().villageFund.main, { coins: 0, done: { heimweg: 30, bluehen: 30 } });
  assert.equal(g.said(b), W.FUNDS[1].ready);
  const s = playedWorld('finale', 'abspann'), w = open(s, { scenes: [] }), sys = V.createBuildSystem({ anchor: w.anchor }), records = { ...s.records, villageFund: g.rec().villageFund, calendar: { main: { day: 31 } } };
  const built = [];
  for (let n = 0; n < 9; n += 1) { const out = sys.run({ state: { records, actors: {} }, blocks, world: w.world }); if (!out) break; built.push(out.records[0].id); apply(records, out); }
  assert.deepEqual(built.filter((id) => W.fundDef(id)), ['heimweg', 'bluehen']);
  assert.equal(records.villageBuild.bluehen.day, 31);
  assert.equal(V.wishNote(31, records), `${W.FUNDS[0].note} ${W.FUNDS[1].note}`);
  assert.equal(V.wishNote(32, records), '');
  // Nie mehr als drei Sätze in einem Eintrag, auch wenn alle vier an einem Morgen stünden
  for (let n = 1; n <= 4; n += 1) for (let i = 0; i + n <= 4; i += 1) {
    const done = Object.fromEntries(W.FUNDS.slice(0, i + n).map((f, k) => [f.id, k < i ? 20 : 30])), note = V.wishNote(31, { ...records, villageFund: { main: { coins: 0, done } }, villageBuild: {} });
    assert.ok(note.match(/\./g).length <= 3, `${i}, ${n}: ${note}`);
    // Ist das Bild dabei, lädt die Karte noch am selben Morgen für 18 Uhr ein
    assert.equal(note.includes('Heute Abend um 18 Uhr warten alle im Pavillon.'), i + n === 4, `${i}, ${n}: ${note}`);
    if (i + n === 4 && n > 2) assert.equal(note, 'Heute Abend um 18 Uhr warten alle im Pavillon. Rund um den Marktplatz blüht es. Am Ende des Marktwegs steht der Pavillon.');
  }
});

test('Der Zettel sagt, bis wann er hängt: bis zum Ende der letzten Jahreszeit, in der alles darin wächst', () => {
  const g = town({ wishes: ['anselm.3', 'rosweth.3'] }), until = (id, day) => V.villageWishes({ records: { ...g.rec(), calendar: { main: { day } }, villageWish: { main: { n: 1, open: [{ n: 1, id }], done: 0 } } } }).open[0].until;
  const names = ['Frühling', 'Sommer', 'Herbst', 'Winter'];
  for (const w of W.WISHES) for (const day of [1, 15, 29, 43].filter((d) => W.wishInSeason(w, d))) {
    const text = until(w.id, day);
    if (!W.wishCrops(w).length || [1, 15, 29, 43].every((d) => W.wishInSeason(w, d))) { assert.equal(text, '', w.id); continue; }
    const last = names.findIndex((n) => text === `Gilt, solange ${n} ist.`);
    assert.ok(last >= 0 && W.wishInSeason(w, last * 14 + 1) && !W.wishInSeason(w, ((last + 1) % 4) * 14 + 1), `${w.id} ${day}: ${text}`);
  }
  assert.equal(until('pim.1', 12), 'Gilt, solange Frühling ist.');
});

test('Die Vorhaben lassen jedes Fest, wie es war: Schmuck, Gästewege, Brunnen und Platzmitte, vor und nach dem Finale, mit allen Dorfbauten', () => {
  const isSolid = (id) => blocks.list[blocks.index[id]]?.solid === true;
  for (const seed of [20261223, 7]) {
    const s = clone(playedWorld('finale', 'abspann', { seed })), plain = open(s, { scenes: [] }), market = plain.village.marketAt();
    const with_ = (list) => open({ ...s, blockEdits: [...s.blockEdits, ...list.flatMap((b) => buildCells(b, { origin: plain.anchor(b.place, b.anchor), getBlock: plain.world.getBlock, isSolid }))].sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]) }, { scenes: [] });
    const built = with_(VILLAGE_BUILDS), before = with_(VILLAGE_BUILDS.filter((b) => !b.when.fund));
    assert.deepEqual([...built.village.festivalWays()].sort(), [...before.village.festivalWays()].sort());
    for (const season of SEASONS) for (const after of [false, true]) {
      const decor = (w) => festDecor({ season, after, market, getBlock: w.world.getBlock, isSolid, ways: w.village.festivalWays() });
      assert.deepEqual(decor(built), decor(plain), `${season}${after ? ' nach dem Finale' : ''}`);
      if (season === 'summer') assert.equal(decor(built).props.filter((p) => p.kind === 'festtafel').length, 2);
    }
    // Feierschmuck nach dem Abspann (G9): dieselben Girlanden und Laternen, und keine Zelle der Vorhaben ragt hinein. Alles hängt unter
    // der Traufe, das Bild über der Rathaustür (y 4) darüber
    const feast = (w) => festDecor({ season: 'finale', name: 'feier', market, getBlock: w.world.getBlock, isSolid });
    assert.deepEqual(feast(built), feast(plain), 'Feierschmuck');
    assert.equal(feast(built).props.length, FEST_DECOR.finale.props.length, 'Feierschmuck vollständig');
    for (const { hooks } of FEST_DECOR.finale.props) {
      const a = hooks[0], b = hooks.at(-1);
      for (let x = a[0]; x <= b[0]; x += 1) for (let z = a[2]; z <= b[2]; z += 1) for (let y = 1; y <= a[1]; y += 1) { const at = [market[0] + x, market[1] + y, market[2] + z]; assert.equal(built.world.getBlock(...at), plain.world.getBlock(...at), `Feierschmuck ${at}`); }
    }
    // Beitrag am Brunnen und große Laterne: ringsum und darüber bleibt alles, wie es war
    for (let x = -3; x <= 6; x += 1) for (let z = -3; z <= 3; z += 1) for (let y = 0; y <= 6; y += 1) { const at = [market[0] + x, market[1] + y, market[2] + z]; assert.equal(built.world.getBlock(...at), plain.world.getBlock(...at), at.join()); }
  }
});

test('Auch in alten Welten ist auf den Bauplätzen Platz, auf festem Boden, und der Zaun öffnet sich nur, wo er noch steht', () => {
  const isSolid = (id) => blocks.list[blocks.index[id]]?.solid === true, dir = new URL('../fixtures/saves/', import.meta.url);
  let worlds = 0;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.world'))) {
    let s;
    try { s = decodeWorld(readFileSync(new URL(file, dir), 'utf8'), { blocks, validatePlace }); } catch { continue; }
    const w = open(s, { scenes: [] });
    if (!w.anchor('lindhain', 'market')) continue;
    worlds += 1;
    const own = new Set(s.blockEdits.map((e) => e.pos.join()));
    for (const b of VILLAGE_BUILDS.filter((x) => x.when.fund)) {
      const origin = w.anchor(b.place, b.anchor), got = new Set(buildCells(b, { origin, getBlock: w.world.getBlock, isSolid }).map((c) => c.pos.join()));
      for (const c of b.cells) {
        const at = c.slice(0, 3).map((v, i) => v + origin[i]);
        // Die große Laterne hängt über dem Brunnen. Fehlt er, steht sie auf der Platzmitte, und auch dort bleibt ringsum frei (Fadenweite 2,2)
        for (const well of [true, false]) { const light = festLight({ market: w.anchor('lindhain', 'market'), well }); assert.ok(Math.hypot(at[0] + 0.5 - light[0], at[2] + 0.5 - light[2]) > 4, `${file} ${b.id}: ${c.join()} steht an der großen Laterne`); }
        assert.ok(got.has(at.join()) || own.has(at.join()), `${file} ${b.id}: ${c.join()} ist belegt (${w.world.getBlock(...at)})`);
        if (c[1] === 0) assert.ok(isSolid(w.world.getBlock(at[0], at[1] - 1, at[2])) || own.has([at[0], at[1] - 1, at[2]].join()), `${file} ${b.id}: kein Boden unter ${c.join()}`);
      }
    }
  }
  assert.ok(worlds >= 5, `${worlds} Welten mit Lindhain`);
  const b = VILLAGE_BUILDS.find((x) => x.id === 'pavillon'), gate = b.cells.filter((c) => c[3] === 'block.air'), at = (kind) => buildCells(b, { origin: [0, 0, 0], getBlock: (x, y, z) => (gate.some((c) => c[0] === x && c[1] === y && c[2] === z) ? kind : 'block.air'), isSolid }).filter((c) => c.blockId === 'block.air').length;
  assert.deepEqual([at('block.fence'), at('block.air'), at('block.plank')], [3, 0, 0], 'nur der Zaun weicht, nichts anderes');
});

test('Fertig 3 · Alle Bauplätze sind in einer frischen Welt frei und versperren keinen Tagesweg, auch nicht den der beiden zum Hof', () => {
  const funds = VILLAGE_BUILDS.filter((b) => b.when.fund), isSolid = (id) => blocks.list[blocks.index[id]]?.solid === true, add = (a, b) => a.map((v, i) => v + b[i]);
  const ways = (w, records) => {
    const out = new Map();
    for (let day = 1; day <= 56; day += 1) for (let hour = 6; hour < 23; hour += 1) for (const p of w.village.peopleAt(tickAt(day, hour, 20), records)) out.set(`${p.id} ${day} ${hour}`, `${p.pos.map((v) => v.toFixed(2))} ${p.activity}`);
    return out;
  };
  const blockedWays = (w, records, cells) => {
    const hit = [];
    for (const day of [1, 3, 12, 20, 26, 40, 54]) for (let t = tickAt(day, 6); t < tickAt(day, 23); t += 10) for (const p of w.village.peopleAt(t, records)) if (cells.has(`${Math.floor(p.pos[0])},${Math.floor(p.pos[2])}`)) hit.push(`${p.id} ${day}`);
    return [...new Set(hit)];
  };
  /** Kürzester Weg zwischen zwei Zellen, mit Stufen von einem Block. */
  const route = (w, from, to) => {
    const solid = (x, y, z) => isSolid(w.world.getBlock(x, y, z)), seen = new Set([from.join()]);
    let edge = [from];
    for (let n = 0; edge.length && n < 400; n += 1) {
      const next = [];
      for (const [x, y, z] of edge) {
        if (Math.abs(x - to[0]) + Math.abs(z - to[2]) <= 1) return n;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) {
          const c = [x + dx, y + dy, z + dz];
          if (Math.abs(c[0]) > 40 || Math.abs(c[2]) > 50 || seen.has(c.join()) || !solid(c[0], c[1] - 1, c[2]) || solid(...c) || solid(c[0], c[1] + 1, c[2]) || w.world.getBlock(...c) === 'block.water') continue;
          seen.add(c.join()); next.push(c);
        }
      }
      edge = next;
    }
    return Infinity;
  };
  const old = clone(playedWorld('finale', 'abspann').records), early = clone(old);
  delete early.story.finale;
  for (const seed of [20261223, 1, 7, 99991, 0xffffffff]) {
    const fresh = playedWorld('prolog', 'lindhain', { seed }), plain = open(fresh, { scenes: [] }), state = clone(fresh), cells = new Set(), edits = [];
    for (const b of funds) {
      const origin = plain.anchor(b.place, b.anchor), got = buildCells(b, { origin, getBlock: plain.world.getBlock, isSolid });
      assert.deepEqual(got.map(({ pos, blockId }) => [...pos, blockId]), b.cells.map((c) => [...add(origin, c), c[3]]), `${b.id} bei Saat ${seed}: jeder Platz ist frei`);
      for (const { pos, blockId } of got) { edits.push({ pos, blockId }); if (pos[1] - origin[1] < 2 && isSolid(blockId)) cells.add(`${pos[0]},${pos[2]}`); }
    }
    assert.equal(new Set(edits.map((e) => e.pos.join())).size, edits.length, 'keine zwei teilen sich eine Zelle');
    state.blockEdits = [...state.blockEdits, ...edits].sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
    const built = open(state, { scenes: [] });
    for (const records of [early, old]) {
      assert.deepEqual(blockedWays(plain, records, cells), [], `Saat ${seed}`);
      assert.deepEqual([...ways(built, records)], [...ways(plain, records)], 'alle zwölf gehen dieselben Wege zur selben Zeit');
    }
    const home = plain.anchor('weidenhang', 'path.start'), market = plain.anchor('lindhain', 'market'), before = route(plain, home, market), after = route(built, home, market);
    assert.ok(Number.isFinite(before) && after <= before + 2, `vom Hof zum Markt: ${before} → ${after} Schritte`);
    for (const b of ['door.hedda', 'work.lotte', 'work.gerda', 'work.fabius']) assert.ok(Number.isFinite(route(built, market, plain.anchor('lindhain', b))), b);
  }
});

test('Ein Bild von euch: Das Gemälde zeigt beide Figuren in ihren Farben, sobald es hängt', () => {
  const s = playedWorld('finale', 'abspann'), w = open(s, { scenes: [] }), b = VILLAGE_BUILDS.find((x) => x.id === 'bild'), pos = b.cells[0].slice(0, 3).map((v, i) => v + w.anchor('lindhain', 'door.hedda')[i]);
  const see = (records, block) => landmarks({ records, anchor: w.anchor, getBlock: (...c) => (c.join() === pos.join() ? block : w.world.getBlock(...c)), minute: 720, weather: 'sun' }).find((p) => p.kind === 'portraet');
  const hung = { ...s.records, villageBuild: { bild: { day: 3, cells: [pos] } } };
  assert.equal(see(s.records, 'block.air'), undefined);
  assert.equal(see(hung, 'block.air'), undefined, 'abgebaut: kein Bild in der Luft');
  const { figures } = see(hung, 'block.painting');
  assert.equal(figures.length, 2);
  assert.ok(figures.every((f) => ['skin', 'hair', 'top'].every((k) => f[k].length === 3 && f[k].every((v) => v >= 0 && v <= 1))));
  assert.notDeepEqual(figures[0], figures[1]);
});

// ---------- Einzelstücke ----------
const RARE = R.SHOPS.fabius.buy.filter((o) => o.rare);
test('Einzelstücke: acht, zwischen 600 und 1.200 Münzen, nirgends sonst zu haben', () => {
  assert.equal(RARE.length, 8);
  for (const { itemId, price } of RARE) {
    assert.ok(price >= 600 && price <= 1200, itemId);
    assert.ok(pieceOfItem(itemId) || blocks.list[blocks.index[itemId]], itemId);
    assert.ok(!R.CATALOG.includes(itemId) && !R.RECIPES.some((r) => r.out[itemId]) && !itemDef(itemId)?.sell, itemId);
    assert.equal(Object.values(R.SHOPS).flatMap((s) => s.buy).filter((o) => o.itemId === itemId).length, 1);
  }
  assert.equal(RARE.filter(({ itemId }) => pieceOfItem(itemId)).length, 4, 'vier Farben, vier Möbel');
});

test('Einzelstücke: reihum eines je Besuch, verkauft kommt es nicht wieder, am selben Tag liegt kein zweites da', () => {
  const visits = Array.from({ length: 56 * 2 }, (_, i) => i + 1).filter((d) => FABIUS_DAYS.includes((d - 1) % 14 + 1));
  assert.equal(T.rareToday({}, 4), null, 'ohne Fabius nichts');
  assert.deepEqual(visits.slice(0, 8).map((d) => T.rareToday({}, d)), RARE.map((o) => o.itemId));
  const sold = {}, got = [];
  for (const day of visits) {
    const id = T.rareToday({ rareSold: sold }, day);
    if (!id) continue;
    assert.ok(!sold[id]); got.push(id); sold[id] = { day, by: 'a' };
    assert.equal(T.rareToday({ rareSold: sold }, day), null);
  }
  assert.equal(new Set(got).size, 8);
  assert.equal(T.rareToday({ rareSold: sold }, 3 + 56 * 3), null, 'irgendwann ist die Lade leer');
});

test('Einzelstücke: kaufen geht einmal und einzeln, danach ist es weg', () => {
  const g = partie({ records: { purse: { main: { coins: 2000 } } } }), [a, b] = g.ids;
  g.tick(tickAt(3, 11)); g.beside('fabius');
  const { itemId, price } = RARE[0], buy = (id, x = itemId, count = 1) => g.act(id, 'shop.buy', { personId: 'fabius', itemId: x, count });
  assert.equal(buy(a, RARE[1].itemId), 'not_for_sale', 'heute nicht im Wagen');
  assert.equal(buy(a, itemId, 2), 'invalid');
  assert.equal(buy(a), 'ok');
  assert.equal(g.st().records.purse.main.coins, 2000 - price);
  assert.deepEqual(g.st().records.rareSold[itemId], { day: 3, by: a });
  assert.equal(buy(b), 'not_for_sale');
});
