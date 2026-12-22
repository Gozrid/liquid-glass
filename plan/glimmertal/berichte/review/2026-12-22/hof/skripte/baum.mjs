// Ausgewachsener Baum außerhalb der Erntezeit: Gießen angeboten, kostet Wasser und Kraft, wirkt nicht. Rosweths Hilfe gießt ihn zuerst.
import { start, C, F, HOF, V, blocks } from './welt.mjs';
const extra = [[9, 2, 9, 'block.soil_sown'], [10, 2, 9, 'block.soil_sown'], [11, 2, 9, 'block.soil_sown'], [12, 2, 9, 'block.soil_sown'], [13, 2, 9, 'block.soil_sown'], [14, 2, 9, 'block.soil_sown']];
const baum = (x) => [`${x},2,9`, { pos: [x, 2, 9], tilled: 0, crop: { id: 'crop.apple', sown: 0, by: 'a', days: F.cropById('crop.apple').days } }];
const moehre = (x) => [`${x},2,9`, { pos: [x, 2, 9], tilled: 0, crop: { id: 'crop.carrot', sown: 0, by: 'a', days: 0 } }];
for (const tag of [1, 2, 3, 4, 5, 6]) {
  if (F.wetsFields(F.weatherOf(7, tag))) continue;
  const g = start({ tick: C.tickAt(tag, 8), extra, records: { can: { a: { water: 5 } }, inventory: { a: { items: { 'item.tool.can.wood': 1 }, bar: Array(9).fill(null) } }, field: Object.fromEntries([baum(9), baum(10), baum(11), baum(12), moehre(13), moehre(14)]) } });
  const use = HOF.useOf({ target: { blockId: 'block.soil_sown', hit: [10, 2, 9] }, held: 'item.tool.can.wood', records: g.st().records, actorId: 'a', tick: g.st().clock.tick, blocks });
  console.log(`Tag ${tag} (${F.weatherOf(7, tag)}): Angebot am Apfelbaum im Frühling:`, JSON.stringify(use), '· gießen:', g.act('a', 'farm.water', { pos: [10, 2, 9] }), JSON.stringify(g.st().records.can.a), JSON.stringify(g.st().records.energy.a));
  break;
}
