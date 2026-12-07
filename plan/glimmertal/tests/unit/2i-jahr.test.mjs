// 2I · Prüftor Hofjahr mit den echten Systemen und zwei Geräten.
//   node --test plan/glimmertal/tests/unit/2i-jahr.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mod } from '../lib.mjs';
import { FIXTURES } from '../fixtures/index.mjs';
import { Hofpaar, startWorld, groundAround, nearBlock, catalog, clock, codec, codecOptions, crops, itemDef, migration } from '../fixtures/jahr.mjs';

const { dateOf } = await import(mod('glimmer/hof.js'));
const { ANIMALS, FEED, HONEY, weatherOf } = crops;
// Das Hofjahr pflanzt die 16 Pflanzen aus 11.3. Die von 7F angehängten (Bäume, Glimmerpflanzen) prüft unit/7f.test.mjs.
const CROPS = crops.CROPS.slice(0, 16);
const { calendarOf, dayOf, energyOf } = clock;
const crop = (id) => crops.cropById(`crop.${id}`);
const key = (pos) => pos.join(',');
const below = ([x, y, z]) => [x, y - 1, z];
const above = ([x, y, z]) => [x, y + 1, z];
const sum = (items, price) => Object.entries(items).reduce((total, [id, n]) => total + n * itemDef(id)[price], 0);
const add = (bag, id, n) => { bag[id] = (bag[id] ?? 0) + n; };

function places(pair) {
  const bedCells = [];
  for (const id of ['bed.1', 'bed.2']) {
    const near = pair.anchor(id);
    if (near) bedCells.push(nearBlock(pair, 'block.bed', near));
  }
  const spawn = pair.anchor('spawn.1');
  return {
    beds: bedCells,
    crate: pair.placeBlocks('block.crate')[0],
    trough: pair.placeBlocks('block.trough')[0],
    bench: pair.placeBlocks('block.workbench')[0],
    source: pair.placeBlocks('block.water').length ? nearBlock(pair, 'block.water', pair.anchor('brook') ?? spawn) : null,
    spawn,
  };
}

async function year(state, { fileDay, swapDay } = {}) {
  const pair = new Hofpaar(state);
  const { a, b } = pair;
  const { beds, crate, trough, bench, source } = places(pair);
  assert.equal(new Set(beds.map(key)).size, 2);
  const brook = below(pair.anchor('brook'));
  const allGround = groundAround(pair, brook, 17);
  const wet = allGround.filter((pos) => pair.water.near(pos, 3));
  const dry = allGround.filter((pos) => !pair.water.near(pos, 3));
  const dirt = allGround.filter((pos) => pair.block(pos) === 'block.dirt').slice(-8);
  assert.equal(dirt.length, 8);
  const claimed = new Set(dirt.map(key));
  const reports = {};
  const picked = {};
  const products = {};
  let yieldCount = 0, spent = 0, earned = 0, toolResult, barrelDay;
  let dryCarrot, wetCarrot;
  let delivery = {};
  const balance = () => pair.records.purse.main.coins;
  const inventory = (actor, id) => pair.count(actor, id);
  const ledger = () => pair.records.ledger?.main;
  const field = (pos) => pair.records.field?.[key(pos)];
  const bag = (name) => pair.records[name]?.main?.items ?? {};
  const use = (actor, kind, opts) => pair.use(actor, kind, opts);
  const stock = (who, kind, itemId, count) => pair.at(who, kind, crate, { itemId, count });
  const craft = (recipeId, pos, count = 1, who = a) => pos
    ? pair.at(who, 'craft.make', pos, { recipeId: 'recipe.' + recipeId, count })
    : pair.act(who, 'craft.make', { recipeId: 'recipe.' + recipeId, count });
  const order = (id, count = 1, who = a) => {
    if (Object.keys(delivery).length) assert.equal(delivery.who, who);
    else delivery = { who, items: {} };
    stock(who, 'order.place', id, count);
    spent += itemDef(id).buy * count;
    add(delivery.items, id, count);
  };
  const buyCrop = (name, count, who = a) => order(crop(name).seed, count, who);
  const sell = (who, id, keep = 0) => {
    const count = inventory(who, id) - keep;
    if (count > 0) stock(who, 'ship.put', id, count);
  };
  const pickGround = (list) => {
    const pos = list.find((pos) => !claimed.has(key(pos)));
    assert.ok(pos, 'Beetfläche frei');
    claimed.add(key(pos));
    return pos;
  };
  const openField = (who, pos) => {
    claimed.add(key(pos));
    return use(who, 'farm.till', { pos });
  };
  const sow = (who, name, count, list = wet) => {
    for (let i = 0; i < count; i++) {
      const pos = [...list].find((cell) => pair.block(cell) === 'block.soil' && !field(cell)?.crop)
        ?? pickGround(list);
      if (pair.block(pos) !== 'block.soil') openField(who, pos);
      use(who, 'farm.sow', { pos, seed: crop(name).seed });
    }
  };
  const water = (who, pos) => {
    if (!(pair.records.can?.[who]?.water > 0)) use(who, 'can.fill', { waterCell: source });
    use(who, 'farm.water', { pos });
  };
  const remove = (pos) => pair.at(a, 'block.remove', pos);
  const set = (pos, blockId) => pair.at(a, 'block.set', pos, { blockId });
  const station = (id) => {
    craft(id, bench);
    const pos = above(pickGround(groundAround(pair, below(bench), 6)));
    set(pos, `block.${id}`);
    return pos;
  };

  let oven, stove, barrel, loom, hive;
  await pair.compare();
  for (let day = 1; day <= 56; day++) {
    const season = calendarOf(day).season;
    const report = reports[season] ??= { nights: 0, orders: 0, earned: 0, harvests: 0, animalUnits: 0 };
    const previousSpent = spent;
    const beforeWork = pair.actions;
    assert.equal(dayOf(pair.state), day);
    if (day > 1) {
      assert.equal(ledger().day, day);
      if (delivery.who) {
        const { who, items } = delivery;
        assert.deepEqual(bag('delivery'), items);
        assert.deepEqual(bag('order'), {});
        const before = Object.fromEntries(Object.keys(items).map((id) => [id, inventory(who, id)]));
        pair.at(who, 'order.collect', crate);
        for (const [id, n] of Object.entries(items)) assert.equal(inventory(who, id), before[id] + n);
        assert.deepEqual(bag('delivery'), {});
        delivery = {};
      }
    }

    if (day === 1) {
      // Das Ufer mit zwei Steinen markiert die Grabenzelle neben dem Bach.
      const gate = wet.find(([x, y, z]) => pair.block([x - 1, y, z]) === 'block.cobble'
        && pair.block([x + 1, y, z]) === 'block.cobble' && pair.block([x, y, z + 1]) === 'block.water');
      assert.ok(gate, 'markierte Grabenstelle');
      const [x, y, z] = gate;
      const outlet = [x, y, z - 1];
      const fieldSide = [x, y, z - 2];
      openField(a, fieldSide);
      const originalHash = pair.water.hash();
      const original = [gate, outlet].map((pos) => pair.block(pos));
      assert.equal(pair.water.levelAt(...outlet), 0);
      remove(outlet);
      assert.equal(pair.water.levelAt(...outlet), 0);
      remove(gate);
      assert.ok(pair.water.levelAt(...outlet) > 0);
      assert.equal(pair.water.hash(), pair.guest.water.hash());
      set(gate, original[0]);
      assert.equal(pair.water.levelAt(...outlet), 0);
      set(outlet, original[1]);
      assert.equal(pair.water.hash(), originalHash);

      // Eine Figur verbraucht alle 100 Energie: 33-mal hacken und einmal gießen.
      sow(b, 'carrot', 1, dry);
      dryCarrot = Object.values(pair.records.field).find((f) => f.crop?.by === b).pos;
      assert.equal(pair.water.near(dryCarrot, 3), false);
      water(b, dryCarrot);
      sow(b, 'carrot', 5);
      wetCarrot = Object.values(pair.records.field).find((f) => f.crop?.by === b && key(f.pos) !== key(dryCarrot) && pair.water.near(f.pos, 3)).pos;
      for (let i = 0; i < 28; i++) openField(b, pickGround(dry));
      assert.equal(energyOf(pair.state, b).value, 0);
      use(b, 'farm.till', { pos: pickGround(dry), reason: 'no_energy' });
      sow(a, 'carrot', 6);
      buyCrop('lettuce', 1);
      buyCrop('potato', 1);
      buyCrop('strawberry', 1);
      buyCrop('marigold', 1);
      buyCrop('mint', 1);
    }
    if (day === 2) {
      for (const name of ['lettuce', 'potato', 'strawberry', 'marigold', 'mint']) sow(a, name, 1);
    }

    if (day === 3) {
      craft('cobble', bench, 20);
      oven = station('oven');
      loom = station('loom');
      for (const pos of pair.placeBlocks('block.ore_copper')) remove(pos);
      const copper = pair.count(a, 'block.ore_copper');
      craft('ingot.copper', oven, Math.floor(copper / 2));
      const beforeWood = energyOf(pair.state, a).value;
      openField(a, pickGround(dry));
      const woodCost = beforeWood - energyOf(pair.state, a).value;
      for (const pos of dirt) remove(pos);
      craft('brick', oven, 4);
      const forge = station('forge');
      craft('tool.hoe.copper', forge);
      const beforeCopper = energyOf(pair.state, a).value;
      openField(a, pickGround(dry));
      toolResult = [woodCost, beforeCopper - energyOf(pair.state, a).value];
      assert.deepEqual(toolResult, [3, 2]);
      barrel = station('barrel');
      stove = station('stove');
    }

    if (day === 7) {
      buyCrop('lettuce', 1, b);
    }
    if (day === 8) sow(b, 'lettuce', 1);
    if (day === 10) {
      order(ANIMALS[0].item);
      order(FEED, 1);
    }
    if (day === 14) {
      buyCrop('tomato', 1);
      buyCrop('corn', 3);
      buyCrop('wheat', 4);
      buyCrop('sunflower', 1);
      buyCrop('marigold', 3);
    }
    if (day === 15) {
      for (const [name, count] of [['tomato', 1], ['corn', 2], ['wheat', 4], ['sunflower', 1]]) sow(a, name, count);
    }
    if (day === 20) {
      craft('thatch', null, 2);
      craft('hive', bench);
      const hiveGround = pickGround(wet);
      hive = above(hiveGround);
      set(hive, 'block.hive');
      sow(a, 'marigold', 3, wet.filter((pos) => pos.every((value, i) => Math.abs(value - hive[i]) <= 5)));
    }
    if (day === 28) {
      buyCrop('pumpkin', Math.min(20, Math.floor((balance() - 115) / 40)));
      for (const [name, count] of [['beet', 1], ['leek', 1], ['cabbage', 2]]) buyCrop(name, count);
    }
    if (day === 29) {
      const emptyField = dry.find((pos) => pair.block(pos) === 'block.soil' && !field(pos)?.crop);
      const seed = crop('corn').seed;
      assert.equal(inventory(a, seed), 1);
      use(a, 'farm.sow', { pos: emptyField, seed, reason: 'wrong_season' });
      assert.equal(inventory(a, seed), 1);
      for (const [name, count] of [['pumpkin', inventory(a, crop('pumpkin').seed)], ['beet', 1], ['leek', 1], ['cabbage', 2]]) sow(a, name, count);
    }
    if (day === 42) {
      buyCrop('lambs_lettuce', 1);
      buyCrop('kale', 1);
    }
    if (day === 43) {
      sow(a, 'lambs_lettuce', 1);
      sow(a, 'kale', 1);
    }

    // Tiere wandern nach der Uhr. Streicheln und Einsammeln gehen über Benutzen.
    for (const def of ANIMALS) {
      if (inventory(a, def.item)) use(a, 'animal.place', { pos: trough, held: def.item });
    }
    for (const animal of Object.values(pair.records.animal ?? {})) {
      if (animal.ready) {
        const { product } = crops.animalById(animal.kind);
        const before = inventory(a, product);
        use(a, 'animal.collect', { animal });
        const n = inventory(a, product) - before;
        assert.equal(n, animal.mood === 5 ? 2 : 1);
        report.animalUnits += n;
        add(products, product, n);
      }
      const updated = pair.records.animal[animal.id];
      if (updated.petted !== day) {
        use(a, 'animal.pet', { animal: updated });
        assert.equal(pair.records.animal[animal.id].petted, day);
      }
    }
    if (inventory(a, FEED) && (pair.records.trough?.[key(trough)]?.feed ?? 0) < 10) use(a, 'animal.feed', { pos: trough });
    if (day === 13) {
      assert.equal(pair.records.trough[key(trough)].feed, 0);
      assert.equal(Object.values(pair.records.animal)[0].fed, 12);
    }
    if (hive && pair.records.hive?.[key(hive)]?.ready) {
      const before = inventory(a, HONEY);
      use(a, 'hive.collect', { pos: hive });
      const n = inventory(a, HONEY) - before;
      assert.equal(n, 1);
      report.honey = (report.honey ?? 0) + n;
      add(products, HONEY, n);
    }

    for (const { crop: planted, pos } of Object.values(pair.records.field ?? {})) {
      if (!planted) continue;
      const def = crops.cropById(planted.id);
      if (planted.dead) {
        assert.ok(!def.seasons.includes(season));
        use(a, 'farm.harvest', { pos });
        assert.equal(field(pos).crop, undefined);
      } else if (planted.ripe) {
        if (def.id === 'crop.marigold' && day >= 20 && day <= 27) continue;
        const before = inventory(planted.by, def.produce);
        use(planted.by, 'farm.harvest', { pos });
        const n = inventory(planted.by, def.produce) - before;
        assert.equal(n, def.yield);
        add(picked, def.id, 1);
        report.harvests++;
        yieldCount += n;
      } else if (!pair.water.near(pos, 3) && field(pos).wet !== day && planted.id === 'crop.carrot' && !crops.wetsFields(weatherOf(state.seed, day))) {
        water(planted.by, pos);
      }
    }

    if (day === 12) {
      craft('food.spring_salad', null);
      craft('food.spring_salad', null, 1, b);
      // 7G (technik.md 16.5): Der Bonus gilt nur am selben Tisch. Beide essen am Esstisch im Hofhaus statt am Startplatz.
      const table = nearBlock(pair, 'block.table', pair.anchor('spawn.1'));
      const together = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => [table[0] + dx, table[1], table[2] + dz])
        .find((pos) => pair.block(pos) === 'block.air' && pair.block([pos[0], pos[1] + 1, pos[2]]) === 'block.air'
          && pair.block([pos[0], pos[1] - 1, pos[2]]) !== 'block.air');
      assert.ok(together, 'freier Platz am Tisch');
      for (const who of [a, b]) {
        while (energyOf(pair.state, who).value > 70) openField(who, pickGround(dry));
        pair.route(who, (pos) => Math.hypot(pos[0] - together[0] - 0.5, pos[2] - together[2] - 0.5) < 0.6 && Math.abs(pos[1] - together[1]) < 0.05);
      }
      const beforeMeal = [a, b].map((who) => energyOf(pair.state, who).value);
      const salad = 'item.food.spring_salad';
      use(a, 'food.eat', { held: salad });
      assert.equal(energyOf(pair.state, a).value - beforeMeal[0], itemDef(salad).energy);
      use(b, 'food.eat', { held: salad });
      for (const [i, who] of [a, b].entries()) {
        assert.equal(pair.records.meal[who].shared, day);
        assert.equal(energyOf(pair.state, who).value - beforeMeal[i], itemDef(salad).energy + 5);
      }
      craft('food.carrot_soup', stove);
      sell(a, 'item.food.carrot_soup');
    }
    if (day === 23) {
      craft('food.corn_bread', oven);
      sell(a, 'item.food.corn_bread');
    }
    if (day === 36) {
      pair.at(a, 'craft.start', barrel, { recipeId: 'recipe.food.sauerkraut' });
      barrelDay = day + 3;
      pair.at(a, 'craft.collect', barrel, {}, 'not_ready');
    }
    if (day === barrelDay) {
      pair.at(a, 'craft.collect', barrel);
      sell(a, 'item.food.sauerkraut');
    }

    // Erlöse finanzieren die nächste Bestellung. Zutaten für die späteren Küchenaktionen liegen bereit.
    for (const who of [a, b]) for (const def of CROPS) {
      const keep = def.id === 'crop.carrot' && day < 12 ? (who === a ? 3 : 1)
        : def.id === 'crop.lettuce' && day < 12 ? 1
        : def.id === 'crop.wheat' && day < 20 ? 4
        : def.id === 'crop.corn' && day < 23 ? 2
        : def.id === 'crop.cabbage' && day < 36 ? 2 : 0;
      sell(who, def.produce, keep);
    }
    sell(a, 'item.egg', day < 23 ? 1 : 0);
    for (const id of ['item.milk.goat', 'item.milk.cow', HONEY]) sell(a, id);
    if (inventory(a, 'item.wool') >= 2) {
      craft('cloth', loom);
      sell(a, 'item.cloth');
    }

    for (const def of ANIMALS.slice(1)) {
      const exists = Object.values(pair.records.animal ?? {}).some((animal) => animal.kind === def.id);
      if (day > 14 && day < 50 && !exists && !bag('order')[def.item] && balance() >= itemDef(def.item).buy + 100) {
        order(def.item);
      }
    }
    if (day >= 18 && day < 55 && (pair.records.trough?.[key(trough)]?.feed ?? 0) < 8 && !inventory(a, FEED) && balance() > 225) order(FEED, 15);

    if (pair.actions === beforeWork) openField(a, pickGround(dry));
    const shipping = bag('shipping');
    const before = balance();
    const rainy = crops.wetsFields(weatherOf(state.seed, day));
    if (day < 5) {
      assert.equal(field(wetCarrot).wet, undefined, 'Bachbeet ohne Kanne');
      if (!rainy) assert.equal(field(dryCarrot).wet, day, 'trockenes Beet mit Kanne');
    }
    await pair.night(day, beds, { empty: day === 1, awake: day === 4, late: day === 5 });
    if (day < 5) {
      assert.equal(field(wetCarrot).crop.days, day, 'Bachbeet wächst ohne Kanne');
      assert.equal(field(dryCarrot).crop.days, day, 'Kannenbeet wächst');
    }
    const nextDay = day + 1;
    const seasonStarts = { 15: 'summer', 29: 'autumn', 43: 'winter', 57: 'spring' };
    const seenDate = dateOf({ day: nextDay, seed: state.seed });
    assert.equal(seenDate.weather, weatherOf(state.seed, nextDay));
    if (seasonStarts[nextDay]) {
      assert.deepEqual(seenDate, { day: nextDay, year: nextDay === 57 ? 2 : 1, season: seasonStarts[nextDay],
        dayOfSeason: 1, weather: weatherOf(state.seed, nextDay) });
    }
    assert.deepEqual(ledger(), { day: day + 1, sold: shipping, earned: sum(shipping, 'sell') });
    earned += ledger().earned;
    report.earned += ledger().earned;
    report.orders += spent - previousSpent;
    report.nights++;
    assert.equal(balance(), before + ledger().earned);
    assert.equal(balance(), catalog.WORLD.kit.coins + earned - spent);
    const again = pair.step();
    assert.deepEqual(again.deltas, [], 'zweiter Schritt am Morgen ohne erneute Abrechnung');
    assert.equal(balance(), before + ledger().earned);
    // Auf dem zweiten Morgenschritt halten beide Figuren vor Neustart und Rollenwechsel still.
    if (day === 28 || day === 39) await pair.compare();
    if (day + 1 === fileDay) await pair.resume('Datei');
    if (day + 1 === swapDay) await pair.resume('Wechsel');
  }
  assert.deepEqual(calendarOf(dayOf(pair.state)), { year: 2, season: 'spring', seasonIndex: 0, dayOfSeason: 1, dayOfYear: 1 });
  for (const def of CROPS) assert.ok(picked[def.id] >= 1, `Ernte ${def.name}`);
  assert.ok(picked['crop.strawberry'] >= 2);
  for (const def of ANIMALS) assert.ok(products[def.product] > 0, `Tierprodukt ${def.name}`);
  assert.ok(products[HONEY] > 0);
  const end = await pair.compare();
  assert.equal(pair.state.rev, pair.revisions);
  return { ...end, reports, picked, products, yieldCount, spent, earned, finalCoins: balance(), revisions: pair.revisions,
    bytes: pair.bytes, largest: pair.largest, actions: pair.actions, rejections: pair.rejections, toolResult };

}

test('Zwei Figuren spielen das Hofjahr zweimal und nach Dateiunterbrechung sowie Gastgeberwechsel gleich', { timeout: 57000 }, async (t) => {
  const base = startWorld(t.mock);
  const first = await year(base);
  const second = await year(startWorld(t.mock));
  const resumed = await year(base, { fileDay: 29 });
  const switched = await year(base, { swapDay: 40 });
  assert.deepEqual(second, first);
  assert.deepEqual(resumed, first);
  assert.deepEqual(switched, first);
  t.diagnostic(JSON.stringify(first));
});

const saveDirectory = join(FIXTURES, 'saves');
for (const filename of readdirSync(saveDirectory).filter((name) => name.endsWith('.glimmertal.world'))) {
  const state = codec.decodeWorld(readFileSync(join(saveDirectory, filename), 'utf8'), codecOptions);
  if (migration.contentOf(state) !== 1) continue;

  test(`Ältere Musterwelt ${filename} heben und drei Tage weiterspielen`, async (t) => {
    const pair = new Hofpaar(state, { lift: true });
    const first = pair.step().deltas;
    assert.equal(first.length, 1);
    const { delta } = first[0];
    assert.deepEqual([delta.prevRev, delta.rev, delta.cause], [state.rev, state.rev + 1, 'sys.content']);
    assert.equal(migration.contentOf(pair.state), 2);
    const compatibility = await pair.compare();

    const { a } = pair;
    const floor = below(pair.anchor('spawn.1'));
    const ground = groundAround(pair, floor, 9);
    const [field, doorSide, bedSide, crateSide] = ground.filter((pos) => pos.every((value, i) => i === 1 || Math.abs(value - floor[i]) < 6)
      && Object.values(pair.actors).every((actor) => Math.hypot(actor.pos[0] - pos[0] - 0.5, actor.pos[2] - pos[2] - 0.5) > 1));
    const beds = [above(doorSide), above(bedSide)];
    const crate = above(crateSide);
    for (const pos of beds) pair.at(a, 'block.set', pos, { blockId: 'block.bed' });
    pair.at(a, 'block.set', crate, { blockId: 'block.crate' });
    const firstDay = dayOf(pair.state);
    pair.use(a, 'farm.till', { pos: field });
    pair.use(a, 'farm.sow', { pos: field, seed: crop('carrot').seed });
    const plant = () => pair.records.field?.[key(field)]?.crop;
    assert.equal(plant().id, 'crop.carrot');
    pair.at(a, 'order.place', crate, { itemId: crop('carrot').seed, count: 1 });
    assert.equal(pair.records.purse.main.coins, catalog.WORLD.kit.coins - itemDef(crop('carrot').seed).buy);
    for (let day = firstDay; day < firstDay + 3; day++) {
      if (day > firstDay) assert.deepEqual(pair.records.ledger.main, { day, sold: {}, earned: 0 });
      if (day === firstDay + 1) {
        assert.equal(pair.records.delivery.main.items[crop('carrot').seed], 1);
        pair.at(a, 'order.collect', crate);
        assert.equal(pair.records.delivery, undefined);
      }
      await pair.night(day, beds);
    }
    assert.equal(dayOf(pair.state), firstDay + 3);
    assert.equal(plant().id, 'crop.carrot');
    t.diagnostic(JSON.stringify({ lift: compatibility.hash, end: (await pair.compare()).hash,
      revisions: pair.revisions, patchedBlocks: delta.blocks.length }));
  });
}
