// Gefüllte Einrichtung abbauen: Trog mit Futter und Tieren, Fass mit Auftrag, voller Bienenstock. Dazu: Baum und Saat wieder loswerden.
import { start, F, C } from './welt.mjs';
const W = (p) => p;
const t = [11, 3, 12], f = [9, 3, 12], h = [10, 3, 13];
const g = start({ extra: [[...t, 'block.trough'], [...f, 'block.barrel'], [...h, 'block.hive']], records: {
  inventory: { a: { items: { 'item.feed': 20, 'item.animal.cow': 1, 'item.milk.goat': 2, 'item.seed.apple': 1, 'item.seed.carrot': 1, 'item.tool.hoe.wood': 1 } } }, hive: { '10,3,13': { pos: h, since: 4, ready: true } } } });
console.log('Kuh einsetzen', g.act('a', 'animal.place', { pos: t, itemId: 'item.animal.cow' }), '· füttern', g.act('a', 'animal.feed', { pos: t }), '· Ziegenkäse ansetzen', g.act('a', 'craft.start', { pos: f, recipeId: 'recipe.food.goat_cheese' }));
console.log('Abbauen: Trog', g.act('a', 'block.remove', { pos: t }), '· Fass', g.act('a', 'block.remove', { pos: f }), '· Bienenstock', g.act('a', 'block.remove', { pos: h }));
console.log('Tasche danach', g.inv('a'));
console.log('Trog einen Block weiter:', g.act('a', 'block.set', { pos: [12, 3, 13], blockId: 'block.trough' }), '· Fass einen Block weiter:', g.act('a', 'block.set', { pos: [9, 3, 13], blockId: 'block.barrel' }));
g.morgen(5);
const r = g.st().records;
console.log('nach 5 Morgen: trough', r.trough, '\n animal', r.animal, '\n hive', r.hive, '\n station', r.station);
console.log('Käse am neuen Fass abholen:', g.act('a', 'craft.collect', { pos: [9, 3, 13] }), '· Kuh zurücknehmen: keine Regel vorhanden');
// Baum und falsch gesetzte Saat
const b = [10, 2, 9], m = [11, 2, 9];
for (const p of [b, m]) g.act('a', 'farm.till', { pos: p });
console.log('Apfelbaum setzen', g.act('a', 'farm.sow', { pos: b, itemId: 'item.seed.apple' }), '· Möhre säen', g.act('a', 'farm.sow', { pos: m, itemId: 'item.seed.carrot' }));
for (const [n, p] of [['Baum', b], ['Möhre', m]]) console.log(n, 'loswerden: ernten', g.act('a', 'farm.harvest', { pos: p }), '· einebnen', g.act('a', 'farm.clear', { pos: p }), '· abbauen', g.act('a', 'block.remove', { pos: p }));
g.morgen(56); console.log('nach einem Jahr:', g.st().records.field);
console.log('Baum: ernten', g.act('a', 'farm.harvest', { pos: b }), '· abbauen', g.act('a', 'block.remove', { pos: b }));
