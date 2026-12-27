// k14 · Korrekturen H3, H15, H10, H21 und B14: die reinen Teile.
//   node --test plan/glimmertal/tests/unit/k14.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const F = await import(mod('glimmer/content/farm.js'));
const { farmRules, farmSystem } = await import(mod('glimmer/sim/farm.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { itemInfo } = await import(mod('glimmer/ui/item-info.js'));

const DONE = { finale: { done: ['abspann'] } };
const POS = [3, 19, 4], KEY = POS.join(',');

// ---------- H3 ----------
/** Ein Feld mit echter Regel farm.sow und echter Tagesabrechnung, täglich gegossen. */
function field(day, seed, story = {}) {
  const records = { story, calendar: { main: { day } }, farmday: { main: { day } }, inventory: { a: { items: { [seed]: 1 } } }, field: { [KEY]: { pos: POS, tilled: 0 } } };
  const tick = tickAt(day, 12);
  let ground = 'block.soil';
  const world = { getBlock: (x, y, z) => ([x, y, z].join() === KEY ? ground : 'block.air'), inBounds: () => true, edits: () => [] };
  const actor = { pos: [3.5, 20, 5.5] };
  const ctx = { state: { seed: 7, rev: 1, records, actors: { a: actor }, clock: { tick } }, actor, world, config: { reach: 6 }, physics: { BODY: { eye: 1.6 } } };
  const apply = (out) => {
    for (const r of out?.records ?? []) { records[r.collection] ??= {}; if (r.value === null) delete records[r.collection][r.id]; else records[r.collection][r.id] = r.value; }
    for (const b of out?.blocks ?? []) if (b.pos.join() === KEY) ground = b.blockId;
    return out;
  };
  return {
    records,
    sow: () => apply(farmRules['farm.sow'](ctx, { actorId: 'a', payload: { pos: POS, itemId: seed } })),
    morning() {
      const d = records.calendar.main.day;
      records.field[KEY] = { ...records.field[KEY], wet: d };
      records.calendar.main.day = d + 1;
      apply(farmSystem.run(ctx));
      return records.field[KEY].crop;
    },
  };
}

test('H3 · 40 Pflanzen an jedem Tag des Jahres: ok ist säbar und wird reif, late und off nicht', () => {
  assert.equal(F.CROPS.length, 40);
  const seen = { ok: 0, late: 0, off: 0 };
  for (const story of [{}, DONE]) for (const crop of F.CROPS) for (let day = 1; day <= 56; day++) {
    const { state, text } = itemInfo(crop.seed, { day, records: { story } });
    const at = `${crop.id} Tag ${day}: ${text}`;
    seen[state]++;
    assert.ok(text, at);
    const f = field(day, crop.seed, story);
    const out = f.sow();
    assert.equal(!out.reject, state !== 'off', `${at} · ${out.reject}`);
    if (state === 'off') continue;
    let c, n = 0;
    // Einjährige sind nach genau days Morgen reif. Bäume ruhen im Winter und tragen in ihrer Erntezeit, das dauert länger.
    const limit = crop.tree ? 120 : crop.days;
    do { c = f.morning(); n++; } while (n < limit && !c.dead && !c.ripe);
    assert.equal(!!c.ripe && !c.dead, state === 'ok', `${at} · nach ${n} Tagen ${JSON.stringify(c)}`);
    if (state === 'ok' && !crop.tree) assert.equal(n, crop.days, at);
  }
  assert.ok(seen.ok > 500 && seen.late > 100 && seen.off > 1000, JSON.stringify(seen));
});

test('H3 · Wortlaut für Saat, Baum, Glimmersaat und Gericht', () => {
  const says = (id, day, records = {}) => itemInfo(id, { day, records }).text;
  assert.equal(says('item.seed.carrot', 1), 'Frühling · reif nach 4 Tagen');
  assert.equal(says('item.seed.tomato', 15), 'Sommer · reif nach 8 Tagen, dann alle 3 Tage');
  assert.equal(says('item.seed.potato', 12), 'Frühling · reif nach 6 Tagen. Dafür ist es zu spät, sie würde nicht mehr reif.');
  assert.equal(says('item.seed.pumpkin', 1), 'Wächst im Herbst, nicht jetzt.');
  assert.equal(says('item.seed.mint', 50), 'Wächst von Frühling bis Herbst, nicht jetzt.');
  assert.equal(says('item.seed.cherry', 1), 'Pflanzen von Frühling bis Herbst · trägt im Sommer, zum ersten Mal nach 18 gegossenen Tagen');
  assert.equal(says('item.seed.glimmerberry', 1), 'Keimt erst, wenn das Tal wieder leuchtet.');
  assert.equal(says('item.seed.glimmerberry', 1, { story: DONE }), 'Das ganze Jahr · reif nach 6 Tagen, dann alle 3 Tage');
  assert.equal(says('item.food.mint_tea', 1), '+17 Energie · Flinke Füße für 2 Minuten');
  assert.equal(says('item.food.carrot_juice', 1), '+21 Energie · Flinke Füße für 2½ Minuten');
  assert.match(says('item.food.carrot_soup', 1), /^\+\d+ Energie$/);
  assert.deepEqual(itemInfo('item.seed.carrot'), { text: '', state: null, use: '' }, 'ohne Tag kein Satz');
});

// ---------- H15 ----------
const { useOf, hintOf } = await import(mod('glimmer/hof.js'));
const { BLOCKS } = await import(mod('glimmer/content/blocks.js'));
const { troughsOf, troughSites } = await import(mod('glimmer/sim/farm.js'));
const at = (blockId) => ({ hit: POS, adjacent: [3, 20, 4], blockId });
const living = (n, home = POS) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${home}#${i}`, { id: `${home}#${i}`, kind: 'animal.chicken', home }]));

test('H15 · mit jedem Tier in der Hand bleibt jeder Boden heil', () => {
  const inventory = { items: { 'item.tool.can.wood': 1, 'item.seed.carrot': 3 } };
  const keep = new Set();
  for (const { item } of F.ANIMALS) for (const block of [null, ...BLOCKS.map((b) => b.id)]) for (const water of [0, 5]) {
    const u = useOf({ target: block && at(block), held: item, seed: 'item.seed.carrot', inventory, records: { can: { a: { water } } }, actorId: 'a', today: 5, stalls: 2 });
    assert.ok(u, `${item} auf ${block}`);
    assert.ok(!['farm.till', 'farm.sow', 'farm.water'].includes(u.kind), `${item} auf ${block}: ${u.kind}`);
    if (u.none) assert.equal(u.hint, 'Zum Futtertrog bringen', block); else keep.add(u.kind ?? u.panel);
  }
  for (const k of ['rest.start', 'chest', 'crate', 'animal.place']) assert.ok(keep.has(k), k);
  assert.equal(hintOf(useOf({ held: 'item.animal.cow', stalls: 0 })), 'Alle Tröge sind voll. Stell noch einen auf.');
  assert.equal(useOf({ target: at('block.soil_sown'), held: 'item.animal.cow', records: { field: { [KEY]: { pos: POS, crop: { id: 'crop.carrot', ripe: true } } } } }).kind, 'farm.harvest');
});

test('H15 · am Trog: freie Plätze, beim fünften Tier keine Aktion', () => {
  const use = (n) => useOf({ target: at('block.trough'), held: 'item.animal.sheep', records: { animal: living(n) } });
  assert.equal(hintOf(use(2)), 'Einsetzen · Schaf · noch 2 Plätze frei');
  assert.equal(hintOf(use(3)), 'Einsetzen · Schaf · noch 1 Platz frei');
  assert.deepEqual(use(4), { none: true, hint: 'Hier ist kein Platz mehr frei. Je Trog leben vier Tiere.' });
});

test('H15 · freeStalls und troughsOf: alle stehenden Tröge aus Vorlage, Änderungen und Datensätzen, je einmal', () => {
  const other = [9, 19, 9], gone = [1, 1, 1];
  assert.equal(F.freeStalls({ animal: { ...living(4), ...living(1, other) } }, [POS, other]), 3);
  assert.equal(F.freeStalls({}, []), 0);
  const world = { getBlock: (...c) => ([POS, other].some((p) => p.join() === c.join()) ? 'block.trough' : 'block.air'),
    edits: () => [{ pos: other, blockId: 'block.trough' }, { pos: gone, blockId: 'block.air' }] };
  const sites = troughSites([{ origin: [1, 19, 1], place: { palette: ['block.air', 'block.trough'], cells: [[2, 0, 3, 1], [0, 0, 0, 0]] } }]);
  assert.deepEqual(sites, [POS]);
  assert.deepEqual(troughsOf({ world, sites, records: { trough: { a: { pos: other }, b: { pos: gone } } } }), [POS, other]);
  assert.equal(itemInfo('item.animal.cow', { stalls: 2 }).text, 'Wohnt am Futtertrog. Bei euch sind noch 2 Plätze frei.');
  assert.deepEqual(itemInfo('item.animal.cow', { stalls: 0 }), { text: 'Bei euch ist kein Platz frei. Baut zuerst einen zweiten Trog.', state: 'full', use: '' });
});

// ---------- B14 ----------
const { infoLine, searchHit } = await import(mod('glimmer/ui/item-info.js'));
const { ITEMS } = await import(mod('glimmer/content/items.js'));
const { RECIPES } = await import(mod('glimmer/content/recipes.js'));

test('B14 · Wozu: Zutat und Verkauf aus Tabellen, ab vier Rezepten gekürzt, hinter dem Text aus H3', () => {
  const uses = (id) => RECIPES.filter((r) => Object.hasOwn(r.in, id)).map((r) => r.name);
  const seen = new Set();
  for (const id of [...ITEMS, ...BLOCKS].map((x) => x.id)) {
    const names = uses(id), { use } = itemInfo(id);
    seen.add(Math.min(4, names.length));
    if (names.length > 3) assert.ok(use.startsWith(`Zutat für ${names[0]}, ${names[1]} und ${names.length - 2} weitere`), use);
    else for (const n of names) assert.ok(use.includes(n), `${id}: ${use}`);
    assert.equal(use.includes('Zutat für'), names.length > 0, id);
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4]);
  assert.match(infoLine('item.crop.carrot', { day: 1 }), /Verkauf: \d+ Münzen$/);
  const seed = infoLine('item.seed.carrot', { day: 1 });
  assert.ok(seed.startsWith(itemInfo('item.seed.carrot', { day: 1 }).text) && seed.length > 10, seed);
});

test('B14 · leer bleibt nur, was wirklich zu nichts weiter dient', () => {
  const stand = { day: 1, records: {}, stalls: 3 };
  const things = [...ITEMS, ...BLOCKS.filter((b) => b.breakable !== false && b.id !== 'block.air')];
  const empty = things.filter((x) => !infoLine(x.id, stand)).map((x) => x.id);
  const items = empty.filter((id) => id.startsWith('item.'));
  console.log(`${things.length} geprüft, ohne Satz ${empty.length}, davon Gegenstände ${items.length}: ${items.join(' ')}`);
  for (const id of empty) {
    assert.ok(!RECIPES.some((r) => Object.hasOwn(r.in, id)), id);
    const d = ITEMS.find((x) => x.id === id);
    assert.ok(!d?.sell && !['seed', 'food', 'animal'].includes(d?.kind), id);
  }
});

test('B14 · Suche ohne Groß- und Kleinschreibung und Umlaute, jedes Wort muss treffen', () => {
  for (const q of ['mohre', 'MÖHRE', 'moehre', 'Mo\u0308hre', 'ren', '', ' ']) assert.ok(searchHit(q, ['Möhren']), q);
  for (const q of ['strasse', 'straße']) assert.ok(searchHit(q, ['Straße']), q);
  assert.ok(searchHit('tisch planken', ['Tisch', 'Holzplanken']));
  assert.ok(!searchHit('tisch glas', ['Tisch', 'Holzplanken']));
});

// ---------- H10 ----------
const { friendshipSystem } = await import(mod('glimmer/sim/village.js'));
test('H10 · Heddas Saat wird an jedem Tag aus vier Jahren noch reif, vor und nach dem Finale', () => {
  for (const story of [{}, DONE]) {
    const seen = new Set();
    let gifts = 0, feed = 0, unripe = 0;
    for (let day = 2; day <= 224; day++) {
      const records = { calendar: { main: { day } }, friendHelp: { main: { day: day - 1 } }, villageReputation: { hedda: { value: 8 } }, delivery: { main: { items: {} } }, story };
      const out = friendshipSystem.run({ state: { seed: 1, records }, world: { getBlock: () => 'block.air' } })?.records ?? [];
      for (const [id, n] of Object.entries(out.find((r) => r.collection === 'delivery')?.value.items ?? {})) {
        gifts++;
        assert.equal(n, 3);
        if (id === F.FEED) { feed++; assert.ok(!F.CROPS.some((c) => !c.tree && !c.glimmer && F.ripensFrom(c, day)), `Tag ${day}: Futter nur, wenn nichts mehr reif wird`); continue; }
        const crop = F.cropOfSeed(id);
        assert.ok(!crop.tree, id);
        if (!F.ripensFrom(crop, day) || (crop.glimmer && !F.finaleDone(records))) unripe++;
        seen.add(id);
      }
    }
    console.log(`${gifts} Geschenke, ${feed} mal Futter, ${seen.size} Sorten, davon nicht säbar ${unripe}`);
    assert.equal(gifts, 56);
    assert.equal(unripe, 0);
    assert.ok(seen.size >= 8, `${seen.size}`);
    assert.equal([...seen].some((id) => F.cropOfSeed(id).glimmer), story === DONE);
  }
});

// ---------- H21 ----------
const { canLevel } = await import(mod('glimmer/hof.js'));
test('H21 · Gießen sagt, wie oft es noch geht, leer führt der Hinweis zum Wasser, jede Kanne nennt ihre Größe', () => {
  const can = { items: { 'item.tool.can.glimmer': 1, 'item.tool.can.wood': 1 } };
  const use = (water, more = {}) => useOf({ target: at('block.soil_sown'), inventory: can, records: { can: { a: { water } } }, actorId: 'a', today: 5, ...more });
  assert.equal(hintOf(use(7)), 'Gießen · noch 7 Mal');
  assert.equal(use(0).kind, 'farm.water', 'die Taste fragt weiter die Regel');
  assert.equal(hintOf(use(0)), 'Kanne leer · am Wasser füllen');
  assert.equal(hintOf(useOf({ target: at('block.soil'), records: {} })), 'Gießen', 'ohne Kanne wie bisher');
  assert.deepEqual(use(0, { held: 'item.animal.cow', stalls: 2 }), { none: true, hint: 'Zum Futtertrog bringen' });
  assert.deepEqual(canLevel(can, { can: { a: { water: 35 } } }, 'a'), { water: 35, power: 80 });
  assert.deepEqual(canLevel(can, {}, 'a'), { water: 0, power: 80 });
  assert.equal(canLevel({ items: {} }, {}, 'a'), null);
  assert.deepEqual(['wood', 'copper', 'iron', 'glimmer'].map((x) => itemInfo(`item.tool.can.${x}`).text), [10, 20, 40, 80].map((n) => `Fasst ${n} Mal Gießen.`));
});
