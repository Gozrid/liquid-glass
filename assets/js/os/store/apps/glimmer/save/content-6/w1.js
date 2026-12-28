// W1 · Figuren auf den neuen Simsen im Spiegelsee (korrekturen.md, Paket k24). Vertrag: index.js in diesem Ordner.
// Die Simse kommen mit dem Ort aus dem Code. Stand beim Sichern jemand dort im Wasser, steckte die Figur nach dem Update im Stein.
// Ihre Zellen und alles vom Sims darüber werden Luft, das Wasser des Beckens läuft hinein, und sie schwimmt nach oben heraus. Zur Seite
// genügt nicht: Am Grund stehen Fundamente im Weg.

import { SPIEGELSEE_LEDGES } from '../../content/places/spiegelsee.js';

export default Object.freeze({
  id: 'w1',
  needs: Object.freeze(['spiegelsee']),
  run(ctx) {
    const { origin } = ctx.placeOf('spiegelsee');
    const cells = new Map();
    for (const { min, max } of ctx.figures) for (const [from, to] of SPIEGELSEE_LEDGES) {
      const lo = min.map((n, i) => Math.max(n, from[i] + origin[i])), hi = max.map((n, i) => (i === 1 ? to[1] + origin[1] + 1 : Math.min(n, to[i] + origin[i] + 1)));
      for (let y = lo[1]; y < hi[1]; y++) for (let z = lo[2]; z < hi[2]; z++) for (let x = lo[0]; x < hi[0]; x++) {
        if (!ctx.edited(x, y, z) && ctx.blocks.list[ctx.blocks.index[ctx.getBlock(x, y, z)]].solid) cells.set(`${x},${y},${z}`, { pos: [x, y, z], blockId: 'block.air' });
      }
    }
    return cells.size ? { blocks: [...cells.values()] } : null;
  },
});
