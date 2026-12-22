import { mod } from '../../../tests/lib.mjs';
const R = await import(mod('glimmer/content/recipes.js')), I = await import(mod('glimmer/content/items.js')); const sell = (id) => I.itemDef(id)?.sell ?? 0;
for (const r of R.RECIPES) { const o = Object.keys(r.out)[0]; if (!o.startsWith('item.food')) continue; const v = Object.entries(r.in).reduce((s, [k, n]) => s + n * sell(k), 0), f = sell(o) / v; if (f < 1.3 || f > 1.5) console.log(r.name.padEnd(24), JSON.stringify(r.in), 'Zutaten', v, 'heute', sell(o), 'x' + f.toFixed(2), '→', 5 * Math.round(1.4 * v / 5)); }
