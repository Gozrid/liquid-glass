// coords.js — Glimmertal: Teilstücke, lokale Indizes und Weltgrenzen (Paket W, technik.md 3 und 8.3)
//
// Rein: keine Importe. Läuft im Browser, im Worker und in Node. Koordinaten sind ganze Zahlen, Y zeigt nach oben.
//
//   CHUNK = 16, MESH = 18                    Kantenlänge eines Teilstücks bzw. eines Mesh-Felds mit Nachbarrand
//   chunkOf(x,y,z)        → [cx,cy,cz]       floor(n/16), auch westlich des Ursprungs
//   localIndex(x,y,z)     → 0…4095           x + 16·(z + 16·y); nimmt lokale oder Weltkoordinaten (nur die unteren 4 Bit zählen)
//   meshIndex(x,y,z)      → 0…5831           (x+1) + 18·((z+1) + 18·(y+1)) für lokale x,y,z von −1 bis 16
//   chunksIn(bounds)      → [[cx,cy,cz]…]    alle Teilstücke, die halboffene Grenzen {min,max} berühren, sortiert nach y, z, x
//   inBounds(bounds,x,y,z) → boolean         min einschließlich, max ausschließlich
//   chunkKey(cx,cy,cz)    → 'cx,cy,cz'       Schlüssel für Maps außerhalb heißer Schleifen
//   chunkRange(lo,hi)     → [c0,c1]          Teilstücke einer Achse, deren Mesh-Feld (mit Rand) den Bereich lo…hi enthält

export const CHUNK = 16;
export const CHUNK_CELLS = CHUNK * CHUNK * CHUNK;
export const MESH = CHUNK + 2;
export const MESH_CELLS = MESH * MESH * MESH;

export const chunkOf = (x, y, z) => [Math.floor(x / CHUNK), Math.floor(y / CHUNK), Math.floor(z / CHUNK)];
export const localIndex = (x, y, z) => (x & 15) + CHUNK * ((z & 15) + CHUNK * (y & 15));
export const meshIndex = (x, y, z) => (x + 1) + MESH * ((z + 1) + MESH * (y + 1));
export const chunkKey = (cx, cy, cz) => `${cx},${cy},${cz}`;

export const inBounds = (b, x, y, z) =>
  x >= b.min[0] && x < b.max[0] && y >= b.min[1] && y < b.max[1] && z >= b.min[2] && z < b.max[2];

/** Achsenbereich der Teilstücke, deren Feld mit Nachbarrand (−1…16) eine Zelle zwischen lo und hi enthält. */
export const chunkRange = (lo, hi) => [Math.floor((lo - 1) / CHUNK), Math.floor((hi + 1) / CHUNK)];

export function chunksIn(bounds) {
  const [x0, y0, z0] = chunkOf(...bounds.min);
  const [x1, y1, z1] = chunkOf(bounds.max[0] - 1, bounds.max[1] - 1, bounds.max[2] - 1);
  const out = [];
  for (let cy = y0; cy <= y1; cy++) for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) out.push([cx, cy, cz]);
  return out;
}
