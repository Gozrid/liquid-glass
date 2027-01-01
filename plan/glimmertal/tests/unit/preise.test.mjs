// Preise im Ganzen (Korrekturen H1 und H6) — reine Prüfung in Node:  node --test plan/glimmertal/tests/unit/preise.test.mjs
// Billigster Einkauf jeder Ware über Läden, Versandkiste und alle Rezepte. Erde, Sand und Stein gräbt man umsonst. Nichts darf mehr
// einbringen, als es so kostet. Gesperrte Rezepte, Jahreszeiten und Besuchstage zählen als offen: Das ist die strengste Annahme.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { CATALOG, RECIPES, SHOPS } = await import(mod('glimmer/content/recipes.js'));
const { ITEMS, itemDef } = await import(mod('glimmer/content/items.js'));
const { WISHES, wishReward } = await import(mod('glimmer/content/people/wishes.js'));

const FREE = ['block.dirt', 'block.sand', 'block.stone'];
const listed = { ...Object.fromEntries(ITEMS.map((i) => [i.id, i.sell ?? 0])) };
/** Bester Verkaufspreis: Versandkiste oder ein Laden mit eigenem Preis. */
for (const { sell } of Object.values(SHOPS)) for (const o of sell) listed[o.itemId] = Math.max(listed[o.itemId] ?? 0, o.price ?? 0);

/** Günstigster Weg zu jeder Ware bei höchstens diesem Ruf → Map(Ware → { cost, via }) */
function cheapest(reputation) {
  const best = new Map(FREE.map((id) => [id, { cost: 0, via: 'gegraben' }]));
  const offer = (id, cost, via) => {
    if (!Number.isFinite(cost) || !(cost < (best.get(id)?.cost ?? Infinity) - 1e-9)) return false;
    best.set(id, { cost, via });
    return true;
  };
  for (const id of CATALOG) offer(id, itemDef(id).buy, 'Versandkiste');
  for (const [who, shop] of Object.entries(SHOPS)) for (const o of shop.buy) if (o.requiredReputation <= reputation) offer(o.itemId, o.price ?? itemDef(o.itemId)?.buy, who);
  for (let more = true; more;) {
    more = false;
    for (const r of RECIPES) {
      const cost = Object.entries(r.in).reduce((sum, [id, n]) => sum + n * (best.get(id)?.cost ?? Infinity), 0);
      for (const [id, n] of Object.entries(r.out)) if (offer(id, cost / n, r.id)) more = true;
    }
  }
  return best;
}
const chains = (reputation, sell = listed) => [...cheapest(reputation)].filter(([id, { cost }]) => (sell[id] ?? 0) > cost + 1e-9)
  .map(([id, { cost, via }]) => `${id}: ${cost.toFixed(1)} → ${sell[id]} (${via})`);

for (const [name, reputation] of [['ohne Ruf', 0], ['mit vollem Ruf', Infinity]]) {
  test(`Keine Ware bringt mehr ein, als sie im Einkauf kostet (${name})`, () => {
    const known = cheapest(reputation);
    assert.ok(known.size > 100 && [...known.values()].every(({ cost }) => cost >= 0), 'die Suche erreicht den Bestand');
    assert.deepEqual(chains(reputation), []);
  });
}

test('G25 · Kein Wunsch zahlt mehr, als die Sache im Einkauf kostet, und die Suche fände einen, der es täte', () => {
  const pay = (factor) => { const out = { ...listed }; for (const w of WISHES) out[w.itemId] = Math.max(out[w.itemId] ?? 0, factor(w)); return out; };
  for (const reputation of [0, Infinity]) assert.deepEqual(chains(reputation, pay((w) => wishReward(w) / w.count)), []);
  assert.ok(chains(0, pay((w) => 1.25 * (itemDef(w.itemId)?.sell ?? 0))).some((line) => line.startsWith('item.cloth')), 'ohne Deckel wäre Stoff von Fabius eine Kette');
});

test('Die Suche findet die alten Ketten: Waffen aus Planken und ein zu billiges Maisbrot', () => {
  const old = { ...listed, 'item.weapon.staff': 20, 'item.weapon.sword.copper': 70, 'item.weapon.sling': 25, 'item.weapon.lantern': 140 };
  assert.ok(chains(0, old).some((line) => line.startsWith('item.weapon.staff')));
  assert.ok(chains(0, { ...listed, 'item.food.corn_bread': 161 }).some((line) => line.includes('(lotte)')));
});

test('H6 · jedes Gericht bringt das 1,25- bis 1,75-Fache seiner Zutaten, kein Gericht sticht alle aus', () => {
  const dishes = RECIPES.filter((r) => Object.keys(r.out)[0].startsWith('item.food.'));
  for (const r of dishes) {
    const value = Object.entries(r.in).reduce((sum, [id, n]) => sum + n * itemDef(id).sell, 0);
    const factor = itemDef(Object.keys(r.out)[0]).sell / value;
    assert.ok(factor >= 1.25 && factor <= 1.75, `${r.name}: ${factor.toFixed(2)}`);
  }
  assert.equal(new Set(dishes.map((r) => Object.keys(r.out)[0])).size, dishes.length);
  // Weizen als Brot gerechnet: vier Weizen (zwei Mehl) je Laib, so viel wie eine Reihe anderer Gerichte je Zutat
  assert.equal(itemDef('item.flour').sell, 18);
  assert.equal(itemDef('item.food.bread').sell, 60);
});
