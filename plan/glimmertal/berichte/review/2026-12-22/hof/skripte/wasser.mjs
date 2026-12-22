// Wasser: nach zufälligen Blockänderungen muss der fortgeschriebene Stand dem frisch erzeugten gleichen (Hash).
import { mod } from '../../../../../tests/lib.mjs';
import { start, blocks } from './welt.mjs';
const { createWater } = await import(mod('glimmer/sim/water.js'));
let s = 11; const rnd = (n) => (s = (s * 1103515245 + 12345) & 0x7fffffff, (s >> 8) % n);
let vergleiche = 0, falsch = 0, maxWork = 0, maxZellen = 0;
for (let lauf = 0; lauf < 60; lauf++) {
  const grid = new Map(), k = (x, y, z) => `${x},${y},${z}`, N = 14, H = 10;
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) for (let y = 0; y < 3; y++) grid.set(k(x, y, z), 'block.stone');
  const world = { getBlock: (x, y, z) => grid.get(k(x, y, z)) ?? 'block.air', inBounds: (x, y, z) => x >= 0 && z >= 0 && y >= 0 && x < N && z < N && y < H };
  const w = createWater({ world, blocks, sources: [] }); w.settle();
  for (let i = 0; i < 300; i++) {
    const cells = [];
    for (let j = 0; j <= rnd(3); j++) { const p = [rnd(N), rnd(H), rnd(N)], art = ['block.air', 'block.air', 'block.stone', 'block.stone', 'block.water', 'block.torch'][rnd(6)]; if (art === 'block.air') grid.delete(k(...p)); else grid.set(k(...p), art); cells.push(p); }
    w.changed(cells); if (rnd(2)) w.step(rnd(40)); if (rnd(3)) continue;            // auch halbfertig weiterändern
    const vor = w.stats().work; w.settle(); maxWork = Math.max(maxWork, w.stats().work - vor); maxZellen = Math.max(maxZellen, w.stats().cells);
    const src = [...grid].filter(([, b]) => b === 'block.water').map(([q]) => q.split(',').map(Number));
    const f = createWater({ world, blocks, sources: src }); f.settle(); vergleiche++; if (f.hash() !== w.hash()) falsch++;
  }
}
console.log(`Vergleiche: ${vergleiche} · Abweichungen: ${falsch} · größte Nacharbeit: ${maxWork} Zellen · größter Stand: ${maxZellen} Zellen`);
