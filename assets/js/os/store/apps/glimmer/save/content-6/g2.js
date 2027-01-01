// G2 · Figuren dort, wo jetzt Räder und Pegel der Rätsel stehen (korrekturen.md, Paket k30). Vertrag: index.js in diesem Ordner.
// Die Steine kommen mit den Orten aus dem Code. Stand beim Sichern jemand an der Stelle, steckte die Figur nach dem Update fest: Ihre Zellen
// werden Luft. Räder und Pegelsteine setzt das Rätsel wieder ein, sobald die Stelle frei ist (sim/puzzles.js).

import { KAMMGEBIRGE_BOXES } from '../../content/places/kammgebirge.js';
import { SPIEGELSEE_BOXES } from '../../content/places/spiegelsee.js';

export default Object.freeze({
  id: 'g2',
  needs: Object.freeze([]),                // jeder Ort für sich: Fehlt einer, steht dort auch niemand im Stein
  run(ctx) {
    const cells = new Map();
    for (const [placeId, boxes] of [['spiegelsee', SPIEGELSEE_BOXES], ['kammgebirge', KAMMGEBIRGE_BOXES]]) {
      const origin = ctx.placeOf(placeId)?.origin;
      if (!origin) continue;
      for (const { min, max } of ctx.figures) for (const [from, to] of boxes) {
        const lo = min.map((n, i) => Math.max(n, from[i] + origin[i])), hi = max.map((n, i) => Math.min(n, to[i] + origin[i] + 1));
        for (let y = lo[1]; y < hi[1]; y++) for (let z = lo[2]; z < hi[2]; z++) for (let x = lo[0]; x < hi[0]; x++) {
          if (!ctx.edited(x, y, z) && ctx.blocks.list[ctx.blocks.index[ctx.getBlock(x, y, z)]].solid) cells.set(`${x},${y},${z}`, { pos: [x, y, z], blockId: 'block.air' });
        }
      }
    }
    return cells.size ? { blocks: [...cells.values()] } : null;
  },
});
