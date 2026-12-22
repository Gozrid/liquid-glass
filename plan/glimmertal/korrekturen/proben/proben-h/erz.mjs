import { mod } from '../../../tests/lib.mjs';
const im = (p) => import(mod('glimmer/' + p));
const cat = await im('content/catalog.js'), { createWorld } = await im('world/chunks.js'), CB = await im('content/blocks.js');
const blocks = CB.createBlocks();
const sw = cat.storyWorld(), b = { min: [-96, 0, -96], max: [96, 64, 96] };
for (const seed of [20261203, 7, 99]) for (const gen of [2]) {
  const regs = cat.REGIONS.map((r) => ({ origin: [...r.origin], place: r.place }));
  const w = createWorld({ meta: { seed, generator: gen, bounds: b }, places: [...sw.places, ...regs], blocks });
  const n = {}, frei = {}, air = (x, y, z) => w.getBlock(x, y, z) === 'block.air';
  for (let y = 0; y < 64; y++) for (let z = b.min[2]; z < b.max[2]; z++) for (let x = b.min[0]; x < b.max[0]; x++) { const id = w.getBlock(x, y, z); if (/ore_|block\.log$/.test(id)) { n[id] = (n[id] ?? 0) + 1; if ([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].some(([a, c, d]) => air(x + a, y + c, z + d))) frei[id] = (frei[id] ?? 0) + 1; } }
  console.log(seed, gen, 'gesamt', n, 'offen liegend', frei);
}
