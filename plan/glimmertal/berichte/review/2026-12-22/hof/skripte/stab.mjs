// HOF-01 nachgestellt: Stämme bei Jorin kaufen, an der Werkbank Planken und Wanderstäbe, nachts über die Versandkiste verkaufen.
import { start } from './welt.mjs';
const village = { personAt: (id) => (id === 'jorin' ? { id, pos: [11.5, 3, 12.5] } : null) };
const g = start({ extra: [[10, 3, 12, 'block.crate'], [12, 3, 12, 'block.workbench']], config: { village } });
const kiste = [10, 3, 12], bank = [12, 3, 12];
const coins = () => g.st().records.purse.main.coins;
const ok = (r, was) => { if (r !== 'ok') throw new Error(`${was}: ${r}`); };
let gekauft = 0;
for (let tag = 1; tag <= 8; tag++) {
  const vorher = coins();
  let n = Math.min(300, Math.floor(vorher / 8)); n -= n % 1; gekauft += n;
  ok(g.act('a', 'shop.buy', { personId: 'jorin', itemId: 'block.log', count: n }), 'kaufen');
  for (let l = n; l > 0; l -= 20) ok(g.act('a', 'craft.make', { recipeId: 'recipe.plank.workbench', pos: bank, count: Math.min(20, l) }), 'Planken');
  let staebe = Math.floor(g.inv('a')['block.plank'] / 3), s = staebe;
  for (; s > 0; s -= 20) ok(g.act('a', 'craft.make', { recipeId: 'recipe.weapon.staff', pos: bank, count: Math.min(20, s) }), 'Stab');
  ok(g.act('a', 'ship.put', { pos: kiste, itemId: 'item.weapon.staff', count: staebe }), 'Kiste');
  g.morgen();
  console.log(`Tag ${tag}: ${vorher} Münzen → ${n} Stämme → ${staebe} Stäbe → am Morgen ${coins()} Münzen, Energie a ${JSON.stringify(g.st().records.energy?.a)}`);
}
