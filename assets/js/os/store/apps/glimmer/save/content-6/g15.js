// G15 · Brunnen auf dem Marktplatz bestehender Welten (korrekturen.md, Paket k26). Vertrag: index.js in diesem Ordner.
// Ganz oder gar nicht: Trägt nur eine Zelle nicht mehr den alten Block oder ist sie selbst bebaut, entfällt der Brunnen. Welten ohne
// gespeichertes Dorf bekommen ihn schon mit dem Ort aus dem Code, dort ist hier nichts zu tun. Dasselbe gilt, wenn eine Figur auf der
// Fläche steht oder ein umgebautes Dorf dort einen Weg braucht: Niemand soll im Stein stecken.
// Den Anker lindhain/brunnen leitet scene/setting.js aus den Blöcken ab.

import { WELL_CELLS, WELL_FROM_MARKET } from '../../content/places/lindhain.js';

function run(ctx) {
  const { origin, place } = ctx.placeOf('lindhain');
  const anchors = place.anchors.map(({ id, pos }) => ({ id, pos: pos.map((n, i) => n + origin[i]) }));
  const market = anchors.find(({ id }) => id === 'market')?.pos;
  if (!market || anchors.some(({ id }) => id === 'brunnen')) return null;
  const middle = market.map((n, i) => n + WELL_FROM_MARKET[i]);
  const blocks = WELL_CELLS.map(([x, y, z, blockId]) => ({ pos: [middle[0] + x, middle[1] + y, middle[2] + z], blockId }));
  const solid = (pos) => ctx.blocks.list[ctx.blocks.index[ctx.getBlock(...pos)]]?.solid === true;
  const free = ({ pos }) => !ctx.edited(...pos) && ctx.getBlock(...pos) === 'block.air'
    && (pos[1] !== middle[1] || solid([pos[0], pos[1] - 1, pos[2]]))
    && !anchors.some((a) => String(a.pos) === String(pos))
    && !ctx.figures.some(({ min, max }) => pos.every((n, i) => n >= min[i] && n < max[i]));
  return blocks.every(free) ? { blocks } : null;
}

export default Object.freeze({ id: 'g15', needs: Object.freeze(['lindhain']), run });
