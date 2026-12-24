import { mod } from '../../../tests/lib.mjs';
const R = await import(mod('glimmer/content/recipes.js')), I = await import(mod('glimmer/content/items.js')); const sell = (id) => I.itemDef(id)?.sell ?? 0;
const d = R.RECIPES.filter((r) => Object.keys(r.out)[0].startsWith('item.food')).map((r) => ({ n: r.name, e: I.itemDef(Object.keys(r.out)[0]).energy, v: Object.entries(r.in).reduce((s, [k, n]) => s + n * sell(k), 0) }));
let bad = 0; for (const a of d) for (const b of d) if (a.v >= 1.25 * b.v && a.e <= b.e) { bad++; console.log(a, 'gegen', b); } console.log(d.length, 'Gerichte, Verstöße', bad);
