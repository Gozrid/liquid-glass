// terrain.js — Glimmertal: deterministisches Grundgelände je Generatorfassung (Paket W, technik.md 3 und 8.3)
//
// Rein: importiert nur coords.js und features.js. Läuft im Browser, im Worker und in Node.
//
//   generateChunk(meta, [cx,cy,cz], blocks) → Uint16Array(4096)   Laufzeitindizes, Index x + 16·(z + 16·y)
//   terrainHeight(meta, x, z)              → oberste feste Zelle des Grundgeländes oder null (keine)
//   PLATEAU = { y: 19, radius: 28, blend: 44 }
//   GENERATORS = [0, 1, 2, 3]
//   generatedGlow(meta, [cx,cy,cz])        → [[x,y,z,reach]…]   mögliche Leuchtblöcke des Generators mit Mitte in diesem Teilstück
//                                            (Generator 0 und 1: keine). Für world/chunks.js (schneller Lichtweg).
//   generatedWater(meta)                   → [[x,y,z]…]         Wasserzellen des Generators in den Grenzen (Generator 0 und 1: keine)
//   isWild(generator)                      → erzeugt diese Fassung eine Wildnis? (2 und 3)
//   wildSites(meta)                        → Seen, Ruinen, Höhlen von Generator 2 und 3 in den Grenzen (Prüfungen, Testseite, Messung)
//   wildRuinAt(meta, [x,y,z])              → Ruine, zu deren Kiste oder Inschrift die Zelle gehört, sonst null
//
// meta = { seed: uint32, generator: 0 | 1 | 2 | 3, bounds: { min, max } }. Zellen außerhalb der Grenzen bleiben Luft.
// Generator 0: leere Prüfwelt, nur Luft.
// Generator 1: Tal. Hügel aus drei Lagen Wertrauschen (Zellen 64, 32, 16), nach außen leicht ansteigend,
//   oberste feste Zelle y = 12…40, Gras oben, Stein darunter bis zur Untergrenze. Hofplateau: für jede Spalte mit
//   x² + z² < 29² liegt die oberste feste Zelle bei y = 19 (Figur steht auf 20), bis Umkreis 44 lineare Angleichung.
//
// Generator 2 (7W, technik.md 16.1): Wildnis aus world/features.js. In den Ortsflächen der Standardwelt Zelle für Zelle wie
//   Generator 1, davor zwölf Blöcke Angleichung, außerhalb Wälder, Wiesen, Berge, Seen, Höhlen mit Erz und Ruinen der Former.
// Generator 3 (Korrekturen W4, W8): dieselbe Wildnis mit offenem Spiegelsee, ganzen Höhlen, ohne schwebende Kronen und mit mehr Ruinen.
//
// Gleiches Ergebnis auf jedem Gerät: nur 32-Bit-Ganzzahlmischung (Math.imul, Schiebungen) und exakte ganzzahlige
// Grundrechenarten, keine Winkel- oder Potenzfunktionen, kein Math.random. Jede Spalte hängt allein von Startwert,
// Fassung und ihren absoluten Koordinaten ab, nie von der Ladereihenfolge. Eine einmal ausgelieferte Fassung
// bleibt unverändert, neue Landschaften bekommen eine neue Generatornummer.

import { CHUNK, CHUNK_CELLS } from './coords.js';
import { createWildGenerator } from './features.js';

export const GENERATORS = Object.freeze([0, 1, 2, 3]);
export const PLATEAU = Object.freeze({ y: 19, radius: 28, blend: 44 });
const LOW = 12, HIGH = 40;

/** 32-Bit-Mischung einer Gitterecke (Murmur3-Abschluss) → 0…255. */
function corner(seed, ix, iz) {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iz, 0x165667b1) ^ seed;
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h & 255;
}

/** Startwert einer Rauschlage aus dem Weltstartwert. */
function layerSeed(seed, n) {
  let h = Math.imul(seed ^ Math.imul(n + 1, 0x9e3779b9), 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  return h ^ (h >>> 16);
}

/**
 * Wertrauschen mit Zellgröße 2^shift, geglättet mit f·f·(3S − 2f) (ganzzahliges Smoothstep), Ergebnis 0…255.
 * Zwischenwerte bleiben unter 2^53, die Division durch eine Zweierpotenz ist exakt.
 */
function noise(seed, x, z, shift) {
  const size = 1 << shift, mask = size - 1, full = size * size * size;
  const ix = x >> shift, iz = z >> shift, fx = x & mask, fz = z & mask;
  const sx = fx * fx * (3 * size - 2 * fx), sz = fz * fz * (3 * size - 2 * fz);
  const a = corner(seed, ix, iz) * (full - sx) + corner(seed, ix + 1, iz) * sx;
  const b = corner(seed, ix, iz + 1) * (full - sx) + corner(seed, ix + 1, iz + 1) * sx;
  return Math.floor((a * (full - sz) + b * sz) / (full * full));
}

/** Ganzzahlige Quadratwurzel (abgerundet) für 0 ≤ n < 2^31. */
function isqrt(n) {
  let r = 0, bit = 1 << 30;
  while (bit > n) bit >>>= 2;
  while (bit) {
    if (n >= r + bit) { n -= r + bit; r = (r >>> 1) + bit; } else r >>>= 1;
    bit >>>= 2;
  }
  return r;
}

/** Oberste feste Zelle von Generator 1 in Spalte (x,z). */
function valleyHeight(seed, x, z) {
  const ax = Math.min(Math.abs(x), 16384), az = Math.min(Math.abs(z), 16384);
  const r = isqrt(ax * ax + az * az);
  if (r <= PLATEAU.radius) return PLATEAU.y;
  const n = noise(layerSeed(seed, 0), x, z, 6) * 4 + noise(layerSeed(seed, 1), x, z, 5) * 2 + noise(layerSeed(seed, 2), x, z, 4);
  const hills = (n * 23) >> 11;                                   // 0…20
  const lift = Math.min(8, Math.max(0, r - PLATEAU.blend) >> 3);  // Talhänge steigen nach außen
  const wild = Math.min(HIGH, LOW + hills + lift);
  if (r >= PLATEAU.blend) return wild;
  return PLATEAU.y + (((wild - PLATEAU.y) * (r - PLATEAU.radius)) >> 4);  // Angleichung über 16 Blöcke
}

// 7W: Die Wildnis benutzt dieselben Zahlenhilfen wie Generator 1. Je Fassung eine eigene Instanz, Zwischenspeicher mischen sich nie.
const wildOf = (version) => createWildGenerator({ noise, layerSeed, valleyHeight, isqrt, version });
const WILDS = Object.freeze({ 2: wildOf(2), 3: wildOf(3) });
/** Erzeugt diese Fassung eine Wildnis (Seen, Ruinen, Höhlen, Bäume)? */
export const isWild = (generator) => generator === 2 || generator === 3;
const wild = (meta) => (isWild(meta.generator) ? WILDS[meta.generator] : null);

export function terrainHeight(meta, x, z) {
  if (meta.generator === 0) return null;
  if (meta.generator === 1) return valleyHeight(meta.seed | 0, x, z);
  if (isWild(meta.generator)) return wild(meta).height(meta.seed | 0, x, z);
  throw new Error(`Unbekannte Generatorfassung ${meta.generator}`);
}

export function generateChunk(meta, chunkPos, blocks) {
  const out = new Uint16Array(CHUNK_CELLS);
  if (meta.generator === 0) return out;
  if (isWild(meta.generator)) return wild(meta).chunk(meta, chunkPos, blocks);
  if (meta.generator !== 1) throw new Error(`Unbekannte Generatorfassung ${meta.generator}`);
  const grass = blocks.index['block.grass'], stone = blocks.index['block.stone'];
  if (grass === undefined || stone === undefined) throw new Error('Generator 1 braucht block.grass und block.stone');
  const { min, max } = meta.bounds;
  const seed = meta.seed | 0;
  const x0 = chunkPos[0] * CHUNK, y0 = chunkPos[1] * CHUNK, z0 = chunkPos[2] * CHUNK;
  const yLo = Math.max(y0, min[1]), yHi = Math.min(y0 + CHUNK, max[1]);
  if (yLo >= yHi) return out;
  for (let lz = 0; lz < CHUNK; lz++) {
    const z = z0 + lz;
    if (z < min[2] || z >= max[2]) continue;
    for (let lx = 0; lx < CHUNK; lx++) {
      const x = x0 + lx;
      if (x < min[0] || x >= max[0]) continue;
      const top = valleyHeight(seed, x, z);
      const end = Math.min(yHi, top + 1);
      for (let y = yLo; y < end; y++) out[lx + CHUNK * (lz + CHUNK * (y - y0))] = y === top ? grass : stone;
    }
  }
  return out;
}

// 7W · Zusatzabfragen für Generator 2 und 3 (technik.md 16.1)
const NONE = Object.freeze([]);
export const generatedGlow = (meta, chunkPos) => wild(meta)?.glow(meta.seed | 0, chunkPos) ?? NONE;
export const generatedWater = (meta) => wild(meta)?.water(meta) ?? [];
export const wildSites = (meta) => wild(meta)?.sites(meta.seed | 0, meta.bounds) ?? null;
/** Neue, unabhängige Instanz ohne gemeinsame Zwischenspeicher (Prüfungen der Ladereihenfolge). */
export const freshWild = (version = 2) => wildOf(version);
export const wildRuinAt = (meta, pos) => wild(meta)?.ruinAt(meta.seed | 0, pos) ?? null;
