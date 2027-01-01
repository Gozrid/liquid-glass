// W3 · Figuren, die beim Sichern dort standen, wo jetzt ein Stein mit Inschrift steht (korrekturen.md, Paket k31). Vertrag: index.js in
// diesem Ordner.
// Die Steine kommen mit den vier Orten aus dem Code. Steckte eine Figur darin, fällt dieser eine Stein in dieser Welt weg: elf Steine
// tragen neun Inschriften, zwei dürfen fehlen, und es gibt nur zwei Figuren.

const REGIONS = Object.freeze(['spiegelsee', 'kammgebirge', 'daemmermoor', 'himmelsinseln']);

export default Object.freeze({
  id: 'w3',
  needs: Object.freeze([]),          // Orte, die erst später Platz finden, weichen den Figuren von selbst aus
  run(ctx) {
    const blocks = [];
    for (const id of REGIONS) {
      const at = ctx.placeOf(id);
      if (!at) continue;
      const { origin, place } = at, stone = place.palette.indexOf('block.inscription');
      for (const cell of place.cells) {
        if (cell[3] !== stone) continue;
        const [x, y, z] = origin.map((n, i) => n + cell[i]);
        if (!ctx.figures.some(({ min, max }) => x >= min[0] && x < max[0] && z >= min[2] && z < max[2] && y - 1 < max[1] && y >= min[1])) continue;
        for (const pos of [[x, y - 1, z], [x, y, z]]) if (!ctx.edited(...pos)) blocks.push({ pos, blockId: 'block.air' });
      }
    }
    return blocks.length ? { blocks } : null;
  },
});
