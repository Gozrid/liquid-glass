// P2 · Stamm und Wurzeln des Leuchtbaums in bestehenden Welten (korrekturen.md, Paket k26). Vertrag: index.js in diesem Ordner.
// Der Ort himmelsinseln kommt aus dem Code. Hier nur, was er allein nicht kann:
// 1. Platz lassen. Zellen des Stamms werden zu Luft, wenn sie über dem Gelände neben einer eigenen Änderung der Welt liegen (y bis 45)
//    oder unter einem Dach daraus, und überall neben einer Figur. So steckt kein Haus und niemand im Holz. Der Herzblock aus G17
//    weicht nur einer Figur, die in seiner Zelle steht.
// 2. Leuchten. Nach `vereint` steht alles, was am Baum neu ist und schliefe (Adern, die Zelle über dem Herz), als block.crown_glow da,
//    wie es der Kapitelschritt in neuen Welten selbst tut.

import { CROWN_LEAVES, TRUNK } from '../../content/places/himmelsinseln.js';
import { terrainHeight } from '../../world/terrain.js';

const TOP = 45;                 // bis hierher zählen eigene Bauten, darüber beginnt die Krone
const ROOF = 8;                 // so weit unter einer eigenen Änderung gilt eine Zelle als Innenraum
const HEART = 'block.crown_heart';
const near = (a, b) => a.every((n, i) => Math.abs(n - b[i]) < 2);

function run(ctx) {
  const { origin, place } = ctx.placeOf('himmelsinseln');
  const heart = place.anchors.find(({ id }) => id === 'herz').pos.map((n, i) => n + origin[i]);
  const cellOf = (offset) => offset.map((n, i) => n + heart[i]);
  const own = ctx.state.blockEdits.map(({ pos }) => pos).filter(([, y]) => y <= TOP);
  const roof = new Map();       // 'x,z' → Höhen eigener Änderungen
  for (const [x, y, z] of own) roof.set(`${x},${z}`, [...(roof.get(`${x},${z}`) ?? []), y]);
  const built = (pos) => own.some((edit) => near(pos, edit)) || (roof.get(`${pos[0]},${pos[2]}`) ?? []).some((y) => y > pos[1] && y - pos[1] <= ROOF);
  /** Abstand zu den Zellen einer Figur unter pad + 1 Blöcken? */
  const touched = (pos, pad) => ctx.figures.some(({ min, max }) => pos.every((n, i) => n >= min[i] - pad && n < max[i] + pad));
  const ground = (x, z) => terrainHeight(ctx.state, x, z) ?? -Infinity;
  const lit = ctx.state.records.story?.finale?.done?.includes('vereint') === true;

  const blocks = [];
  for (const offset of TRUNK) {
    const pos = cellOf(offset), now = ctx.getBlock(...pos);
    if (ctx.edited(...pos) || now === 'block.air') continue;
    const above = pos[1] > ground(pos[0], pos[2]);
    if (touched(pos, 0) || (above && (touched(pos, 1) || built(pos)))) blocks.push({ pos, blockId: 'block.air' });
  }
  const cleared = new Set(blocks.map(({ pos }) => String(pos)));
  if (lit) {
    for (const pos of CROWN_LEAVES.map(cellOf)) if (!ctx.edited(...pos) && !cleared.has(String(pos)) && ctx.getBlock(...pos) === 'block.crown_dim') blocks.push({ pos, blockId: 'block.crown_glow' });
  }
  if (!ctx.edited(...heart) && ctx.getBlock(...heart) === HEART && touched(heart, 0)) blocks.push({ pos: heart, blockId: 'block.air' });
  return blocks.length ? { blocks } : null;
}

export default Object.freeze({ id: 'p2', needs: Object.freeze(['himmelsinseln']), run });
