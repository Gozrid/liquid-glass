// Viele Bienenstöcke teilen sich dieselben drei Blumen.
import { start, F, C, I } from './welt.mjs';
for (const n of [1, 10, 60]) {
  const extra = [[13, 2, 13, 'block.water']]; const hives = [];
  for (let y = 3; y < 8 && hives.length < n; y++) for (let x = 9; x < 16 && hives.length < n; x++) for (const z of [14, 15]) if (hives.length < n) { hives.push([x, y, z]); extra.push([x, y, z, 'block.hive']); }
  const g = start({ extra, config: { reach: 30, hives }, records: { inventory: { a: { items: { 'item.seed.marigold': 3 } } } } });
  for (const x of [11, 12, 14]) { g.act('a', 'farm.till', { pos: [x, 2, 12] }); g.act('a', 'farm.sow', { pos: [x, 2, 12], itemId: 'item.seed.marigold' }); }
  let honig = 0; for (let d = 0; d < 14; d++) { g.morgen(); for (const pos of hives) if (g.act('a', 'hive.collect', { pos }) === 'ok') honig++; }
  console.log(`${n} Stöcke, 3 Ringelblumen, 14 Tage: ${honig} Honig = ${honig * 45} Münzen, Energie ${JSON.stringify(g.st().records.energy?.a ?? 'voll')}`);
}
