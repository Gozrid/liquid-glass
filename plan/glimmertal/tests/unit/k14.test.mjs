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
  assert.deepEqual(itemInfo('item.seed.carrot'), { text: '', state: null }, 'ohne Tag kein Satz');
});
