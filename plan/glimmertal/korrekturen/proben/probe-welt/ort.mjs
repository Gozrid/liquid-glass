// Zusätzliche Auflage als Ort: cells [[x,y,z,blockId]…] in Weltkoordinaten
export function overlay(id, cells) { const mn = [0,1,2].map((i) => Math.min(...cells.map((c) => c[i]))), mx = [0,1,2].map((i) => Math.max(...cells.map((c) => c[i]))); const palette = ['block.air', ...new Set(cells.map((c) => c[3]).filter((b) => b !== 'block.air'))];
  return { origin: mn, place: { id, name: id, size: mx.map((v, i) => v - mn[i] + 1), palette, cells: cells.map((c) => [c[0]-mn[0], c[1]-mn[1], c[2]-mn[2], palette.indexOf(c[3])]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]||a[0]-b[0]), anchors: [] } }; }
export const ledge = () => { const c = []; for (let z = 47; z <= 58; z++) for (const x of [-8, 8]) for (let y = 14; y <= 18; y++) c.push([x, y, z, 'block.cobble']); return overlay('sims', c); };
