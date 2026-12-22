// Saat zur falschen Jahreszeit: Kauf ohne Hinweis, Säen abgelehnt, Rückverkauf unmöglich. Dazu die Wahl der bestellbaren Saat je Jahreszeit.
import { start, C, F, R, I } from './welt.mjs';
const g = start({ extra: [[9, 3, 9, 'block.crate'], [10, 2, 9, 'block.dirt']] }), kiste = [9, 3, 9];
console.log('Tag 1, 2 Kürbissaat bestellen:', g.act('a', 'order.place', { pos: kiste, itemId: 'item.seed.pumpkin', count: 2 }), '· Kasse', g.st().records.purse.main.coins);
g.morgen(1); console.log('Tag 2 abholen:', g.act('a', 'order.collect', { pos: kiste }), JSON.stringify(g.inv('a')));
console.log('hacken:', g.act('a', 'farm.till', { pos: [10, 2, 9] }), '· säen:', g.act('a', 'farm.sow', { pos: [10, 2, 9], itemId: 'item.seed.pumpkin' }), '· zurück in die Kiste:', g.act('a', 'ship.put', { pos: kiste, itemId: 'item.seed.pumpkin', count: 2 }));
for (const s of C.SEASONS) console.log(s, 'säbar aus dem Katalog:', R.CATALOG.filter((id) => F.cropOfSeed(id)).filter((id) => F.sowSeasons(F.cropOfSeed(id)).includes(s)).length, 'von', R.CATALOG.filter((id) => F.cropOfSeed(id)).length);
