// Gemeinsame Basis der Weltprüfungen: Geschichtswelt (Generator 2) samt Gebieten als flaches Feld, Gehwege mit echter Sprunghöhe.
import { blockTable, REGIONS, storyWorld, WORLD } from '../../../../../../assets/js/os/store/apps/glimmer/content/catalog.js';
import { createWorld } from '../../../../../../assets/js/os/store/apps/glimmer/world/chunks.js';
import * as T from '../../../../../../assets/js/os/store/apps/glimmer/world/terrain.js';
export const blocks = blockTable();
export const S = 192, H = 64, OFF = 96;
export const places = [...storyWorld().places, ...REGIONS.map(({ origin, place }) => ({ origin: [...origin], place }))];
export const metaOf = (seed, generator = 2) => ({ seed, generator, bounds: WORLD.bounds });
export const at = (x, y, z) => (x + OFF) + S * ((z + OFF) + S * y);
export function build(seed, { withPlaces = true, generator = 2 } = {}) {
  const meta = metaOf(seed, generator);
  const world = createWorld({ meta, places: withPlaces ? places : [], blocks, cache: 2048 });
  const ids = new Uint16Array(S * S * H), solid = new Uint8Array(S * S * H);
  for (let y = 0; y < H; y++) for (let z = -OFF; z < OFF; z++) for (let x = -OFF; x < OFF; x++) {
    const i = at(x, y, z), v = world.getIndex(x, y, z); ids[i] = v; solid[i] = blocks.list[v].solid ? 1 : 0;
  }
  return { meta, world, ids, solid, sites: T.wildSites(meta), T };
}
/** Kürzeste Gehzeit (s) von start zu jeder Standzelle. Stufe hinauf 1 (Kopf frei), hinab beliebig, Wasser begehbar, schräg nur ohne Ecke.
 *  back: umgekehrte Kanten (von welchen Zellen kommt man nach start zurück). */
export function walkFrom(w, start, { back = false } = {}) {
  const { solid } = w, N = S * S * H, dist = new Float32Array(N).fill(Infinity);
  const sol = (x, y, z) => x < -OFF || x >= OFF || z < -OFF || z >= OFF || y < 0 ? 1 : y >= H ? 0 : solid[at(x, y, z)];
  const stand = (x, y, z) => y >= 1 && y < H - 1 && !sol(x, y, z) && !sol(x, y + 1, z) && sol(x, y - 1, z);
  const step = (x, y, z, dx, dz) => {             // Zielhöhe oder -1
    const nx = x + dx, nz = z + dz;
    if (nx < -OFF || nx >= OFF || nz < -OFF || nz >= OFF) return -1;
    if (dx && dz) { for (const [ax, az] of [[x + dx, z], [x, z + dz]]) if (sol(ax, y, az) || sol(ax, y + 1, az)) return -1; }
    if (!sol(nx, y, nz) && !sol(nx, y + 1, nz)) { let ny = y; while (ny > 0 && !sol(nx, ny - 1, nz)) ny--; return ny; }
    if (!(dx && dz) && sol(nx, y, nz) && !sol(nx, y + 1, nz) && !sol(nx, y + 2, nz) && !sol(x, y + 2, z)) return y + 1;
    return -1;
  };
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const buckets = []; const push = (d, i) => { const b = Math.round(d * 10); (buckets[b] ??= []).push(i); };
  const s = at(...start); dist[s] = 0; push(0, s);
  let rev = null;
  if (back) {                                      // Rückwärtskanten einmal sammeln
    rev = new Map();
    for (let y = 1; y < H - 1; y++) for (let z = -OFF; z < OFF; z++) for (let x = -OFF; x < OFF; x++) {
      if (!stand(x, y, z)) continue;
      for (const [dx, dz] of DIRS) { const ny = step(x, y, z, dx, dz); if (ny < 1) continue; const t = at(x + dx, ny, z + dz); let l = rev.get(t); if (!l) rev.set(t, (l = [])); l.push(at(x, y, z)); }
    }
  }
  for (let b = 0; b < buckets.length; b++) { const list = buckets[b]; if (!list) continue; for (let k = 0; k < list.length; k++) {
    const i = list[k]; if (Math.round(dist[i] * 10) !== b) continue;
    if (back) { for (const j of rev.get(i) ?? []) { const d = dist[i] + 1 / 4.3; if (d < dist[j] - 1e-4) { dist[j] = d; push(d, j); } } continue; }
    const y = Math.floor(i / (S * S)), r = i - y * S * S, z = Math.floor(r / S) - OFF, x = (r % S) - OFF;
    for (const [dx, dz] of DIRS) {
      const ny = step(x, y, z, dx, dz); if (ny < 1) continue;
      const j = at(x + dx, ny, z + dz), d = dist[i] + (dx && dz ? Math.SQRT2 : 1) / 4.3 + (ny > y ? 0.1 : ny < y ? Math.sqrt(2 * (y - ny) / 28) * 0.5 : 0);
      if (d < dist[j] - 1e-4) { dist[j] = d; push(d, j); }
    }
  } }
  return dist;
}
export const cellOf = (i) => { const y = Math.floor(i / (S * S)), r = i - y * S * S; return [(r % S) - OFF, y, Math.floor(r / S) - OFF]; };
/** Kleinste Zeit im Umkreis (waagrecht rad, senkrecht 3). */
export const near = (dist, [x, y, z], rad = 1, dy = 2) => { let m = Infinity; for (let b = -dy; b <= dy; b++) for (let c = -rad; c <= rad; c++) for (let a = -rad; a <= rad; a++) { if (x + a < -OFF || x + a >= OFF || z + c < -OFF || z + c >= OFF || y + b < 0 || y + b >= H) continue; m = Math.min(m, dist[at(x + a, y + b, z + c)]); } return m; };
export const quant = (v, qs = [0, .1, .5, .9, 1]) => { const s = [...v].sort((a, b) => a - b); return qs.map((q) => s[Math.min(s.length - 1, Math.floor(q * s.length))]); };
export const SEEDS = (n) => Array.from({ length: n }, (_, i) => (Math.imul(i + 1, 0x9e3779b1) ^ 0x5bd1e995) >>> 0);
