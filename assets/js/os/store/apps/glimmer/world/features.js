// features.js — Glimmertal: Generator 2 und 3, die Wildnis (Paket 7W, technik.md 16.1, Korrekturen W4 und W8)
//
// Rein: importiert nur coords.js. Läuft im Browser, im Worker und in Node. Die Zahlenhilfen von Generator 1 (Wertrauschen,
// Lagenstartwert, Talhöhe) bekommt das Modul von terrain.js übergeben, damit beide dieselben Funktionen benutzen.
//
//   createWildGenerator({ noise, layerSeed, valleyHeight, isqrt, version = 2 }) → wild      version: 2 oder 3
//     wild.chunk(meta, [cx,cy,cz], blocks) → Uint16Array(4096)   Laufzeitindizes wie terrain.generateChunk
//     wild.height(seed, x, z)       → oberste feste Zelle des Geländes (nach Seen, Ruinen, Angleichung; ohne Höhlen und Bäume)
//     wild.glow(seed, [cx,cy,cz])   → [[x,y,z,reach]…]   mögliche Leuchtblöcke (Glimmererz), deren Mitte in diesem Teilstück liegt.
//                                     Eine Zelle im Umkreis reach − light (Tschebyschow) kann mit light leuchten.
//     wild.water(meta)              → [[x,y,z]…]          alle erzeugten Wasserzellen in den Grenzen, sortiert nach y, z, x
//     wild.sites(seed, bounds)      → { lakes, ruins, caves, home }   erzeugte Orte in den Grenzen (Prüfungen, Messung, Testseite)
//     wild.ruinAt(seed, [x,y,z])    → Ruine, zu deren Kiste oder Inschrift die Zelle gehört, sonst null
//   WILD = { blend, keep, home, top }   feste Größen der Fassung 2 (unveränderlich, sobald ausgeliefert)
//
// Fassung 3 unterscheidet sich von 2 nur in V3 und den Stellen, die danach fragen. Fassung 2 bleibt Zelle für Zelle, wie sie ist:
//   Spiegelsee und Kammgebirge haben eine höchste Geländezelle (CAPS), ringsum steigt das Gelände höchstens einen Block je Schritt ·
//   Bäume stehen mindestens 2 Blöcke vom Weltrand · Höhlen enden 8 Blöcke davor und halten 4 Abstand zur Hofhöhle ·
//   mehr Ruinen und Höhlen (Schwellen in V2 und V3).
//
// Aufbau einer Spalte (x,z), allein aus Startwert und Koordinaten:
//   Abstand d zu den Ortsflächen KEEP (achtseitig gemessen). d = 0: Generator 1 Zelle für Zelle (Gras auf Stein).
//   Sonst freies Gelände: drei Lagen Hügel, darüber großflächig Rauheit, Feuchte (Wald oder Wiese) und Gebirge, zum Rand
//   steigend. Seen (mit flach auslaufendem Ufer) und Ruinen verändern nur Spalten ihrer eigenen Rasterzelle. Für 0 < d < blend gleicht sich die Höhe linear
//   an Generator 1 an. Oberfläche: Gras über zwei bis drei Lagen Erde, Fels an steilen Hängen und ab y 40, Sand am Ufer,
//   Sand oder Kies am Seegrund.
// Auflagen in fester Vorrangfolge, jede Zelle unabhängig von der Ladereihenfolge:
//   Gelände → Höhlen (Kugeln um Wegpunkte, nur Gelände wird Luft) → Erz (nur in Stein, der nicht ausgehöhlt ist) →
//   Stämme → Laub (nur in Luft) → Pflanzen (Luft über Gras, Boden nicht ausgehöhlt) → Ruinen (überschreiben ihre Fläche).
//   Jeder Ort (See, Ruine, Höhle, Baum) wird aus seiner Rasterzelle und einer festen Nachbarschaft entschieden, nie aus dem
//   Teilstück, das gerade entsteht. Daher ergibt eine Auflage über einer Teilstückgrenze auf beiden Seiten dieselbe Zelle.
// Nur 32-Bit-Ganzzahlmischung und exakte ganzzahlige Grundrechenarten (Math.floor ganzzahliger Quotienten), keine Winkel-
// oder Potenzfunktionen, kein Math.random. Zwischenspeicher halten nur Ergebnisse reiner Funktionen.

import { CHUNK, CHUNK_CELLS } from './coords.js';

const BLEND = 12;
/**
 * Ortsflächen der Standardwelt [x0, z0, x1, z1, höchste Geländezelle?] einschließlich (content/catalog.js: WORLD.places,
 * ALTWALD_ORIGIN, REGIONS). Innerhalb: Generator 1, höchstens bis zur angegebenen Zelle.
 */
const KEEP = Object.freeze([
  [-16, -16, 31, 31],   // weidenhang (mit stollen)
  [-21, -51, 21, -15],  // lindhain
  [-42, -11, -17, 11],  // altwald
  [-12, 32, 12, 60],    // spiegelsee
  [13, 32, 38, 59],     // kammgebirge
  [-36, 16, -17, 35],   // daemmermoor
  [22, -60, 69, -17, 33], // himmelsinseln (6FIN): Inseln ab y 34, Gelände darunter
].map(Object.freeze));
/** Fassung 3: höchste Geländezelle weiterer Ortsflächen [x0, z0, x1, z1, Zelle]. */
const CAPS = Object.freeze([
  [-12, 32, 12, 60, 19],   // spiegelsee: kein Hügel über dem Wasser
  [13, 32, 38, 59, 25],    // kammgebirge
].map(Object.freeze));
/** Rand der Standardwelt (content/catalog.js · WORLD.bounds), erste und letzte Spalte beider Achsen. */
const EDGE = Object.freeze([-96, 95]);
/** Was die Fassungen unterscheidet. ruin, cave: so viele von 256 Rasterzellen versuchen es. */
const V2 = Object.freeze({ keep: KEEP, caps: null, treeEdge: 0, caveEdge: 0, ruin: 100, cave: 128 });
const V3 = Object.freeze({ keep: Object.freeze([...KEEP, ...CAPS]), caps: CAPS, treeEdge: 2, caveEdge: 8, ruin: 200, cave: 190 });
const HOME_CAVE_GAP = 4;   // Fassung 3: Abstand anderer Höhlen zur Sperrfläche der Hofhöhle
/** Feste Vorkommen in Laufweite des Hofs (Startwert verschiebt sie um bis zu drei Blöcke). */
const HOME = Object.freeze({
  cave: Object.freeze([60, 6]), lake: Object.freeze([-72, -30, 8]), ruin: Object.freeze([0, -78]),
  grove: Object.freeze([-74, 44, 26]), meadow: Object.freeze([66, 60, 20]),
});
const TOP = 47;            // nichts Erzeugtes ragt über diese Zelle (Platz für die Himmelsinseln)
const HIGH = 44, ROCK = 41, FLOOR = 6;
export const WILD = Object.freeze({ blend: BLEND, keep: KEEP, home: HOME, top: TOP });

const LAKE_CELL = 64, RUIN_CELL = 48, CAVE_CELL = 48, TREE_CELL = 6, ORE_CELL = 8;
const LAKE_SHORE = 10, LAKE_SHORE_HOME = 16;   // Ufer laufen bis r + 10 (am Hofsee r + 16) auf den Spiegel aus
// Oberflächenarten einer Spalte
const T_KEEP = 0, T_GRASS = 1, T_SAND = 2, T_STONE = 3, T_GRAVEL = 4;
// Erzarten
const ORE_COPPER = 1, ORE_IRON = 2, ORE_GLIMMER = 3;
// Richtungen im Uhrzeigersinn ab Osten
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1];

/** 32-Bit-Mischung von drei ganzen Zahlen → 0…2^32−1. */
function hash3(s, a, b, c) {
  let h = s ^ Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1) ^ Math.imul(c, 0x2f0b3a49);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}
const fdiv = (a, b) => Math.floor(a / b);
const inBox = ([x0, z0, x1, z1], x, z, m) => x >= x0 - m && x <= x1 + m && z >= z0 - m && z <= z1 + m;

/** Achtseitiger Abstand zur nächsten Ortsfläche, 0 innerhalb. */
export function keepDistance(x, z) {
  let best = 1 << 20;
  for (const [x0, z0, x1, z1] of KEEP) {
    const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
    const d = Math.max(dx, dz) + (Math.min(dx, dz) >> 1);
    if (d < best) best = d;
  }
  return best;
}
/** Höchste Geländezelle einer Ortsfläche an (x,z) oder null. */
function keepCap(keep, x, z) {
  let cap = null;
  for (const [x0, z0, x1, z1, top] of keep) {
    if (top !== undefined && x >= x0 && x <= x1 && z >= z0 && z <= z1) cap = cap === null ? top : Math.min(cap, top);
  }
  return cap;
}
/** Höchste Geländezelle an (x,z) neben den Flächen aus caps: der Deckel, dazu ein Block je Schritt Abstand. */
function slopeCap(caps, x, z) {
  let cap = Infinity;
  for (const [x0, z0, x1, z1, top] of caps) cap = Math.min(cap, top + Math.max(x0 - x, 0, x - x1, z0 - z, z - z1));
  return cap;
}
/** Mindestens m Spalten vom Weltrand entfernt? */
const inland = (x, z, m) => Math.min(x, z) >= EDGE[0] + m && Math.max(x, z) <= EDGE[1] - m;

export function createWildGenerator({ noise, layerSeed, valleyHeight, isqrt, version = 2 }) {
  if (version !== 2 && version !== 3) throw new Error(`Unbekannte Wildnisfassung ${version}`);
  const V = version === 3 ? V3 : V2;
  const contexts = new Map();

  /** Alles, was zu einem Startwert gehört: Lagenstartwerte und Zwischenspeicher reiner Ergebnisse. */
  function ctxOf(seed) {
    seed |= 0;
    let c = contexts.get(seed);
    if (c) return c;
    const ls = (n) => layerSeed(seed, n);
    c = {
      seed, l0: ls(10), l1: ls(11), l2: ls(12), wet: ls(13), rough: ls(14), mtn: ls(15), crag: ls(16), patch: ls(17),
      lake: ls(20), ruin: ls(21), cave: ls(22), tree: ls(23), flower: ls(24), ore: ls(25), dirt: ls(26), home: ls(27),
      lakes: new Map(), ruins: new Map(), caves: new Map(), trees: new Map(), cols: new Map(), home$: null,
    };
    if (contexts.size >= 4) contexts.delete(contexts.keys().next().value);
    contexts.set(seed, c);
    return c;
  }

  // ---------------------------------------------------------------- Grundhöhe und feste Orte
  /** Freies Gelände ohne Seen, Ruinen und Angleichung. */
  function baseHeight(C, x, z) {
    const n = noise(C.l0, x, z, 6) * 4 + noise(C.l1, x, z, 5) * 2 + noise(C.l2, x, z, 4);   // 0…1785
    const amp = 6 + ((noise(C.rough, x, z, 7) * 14) >> 8);                                   // 6…19
    let h = 14 + ((n * amp) >> 11);
    // Gebirge erst ab 12 Blöcken hinter der Angleichung, über 32 Blöcke einblenden: keine Felswände vor den Orten
    const m = noise(C.mtn, x, z, 7) - 150;
    const fade = Math.min(32, Math.max(0, keepDistance(x, z) - 2 * BLEND));
    if (m > 0 && fade) h += ((Math.min(22, (m * m) >> 7) + ((noise(C.crag, x, z, 3) * m) >> 11)) * fade) >> 5;
    const ax = Math.min(Math.abs(x), 16384), az = Math.min(Math.abs(z), 16384);
    const r = isqrt(ax * ax + az * az);
    h += Math.min(10, Math.max(0, r - 72) >> 2);
    return Math.max(FLOOR + 4, Math.min(HIGH, h));
  }

  function homeOf(C) {
    if (C.home$) return C.home$;
    const j = (n) => (hash3(C.home, n, 0, 0) % 7) - 3;
    const lake = makeLake(C, HOME.lake[0] + j(1), HOME.lake[1] + j(2), HOME.lake[2], true, HOME.lake[2] + LAKE_SHORE_HOME);
    const ruin = makeRuin(C, HOME.ruin[0] + j(3), HOME.ruin[1] + j(4), 0, true);
    const cx = HOME.cave[0] + j(9), cz = HOME.cave[1] + j(10);
    // Feste Sperrfläche des Hofhöhlenwegs (Plan in makeCave: nach Osten, 20 nach Süden), unabhängig davon, ob der Weg schon berechnet ist
    const caveBox = [cx - 6, cz - 6, cx + 30, cz + 26];
    C.home$ = { lake, ruin, cave: null, caveAt: [cx, cz], caveBox, grove: [HOME.grove[0] + j(5), HOME.grove[1] + j(6), HOME.grove[2]], meadow: [HOME.meadow[0] + j(7), HOME.meadow[1] + j(8), HOME.meadow[2]] };
    C.home$.cave = makeCave(C, cx, cz, hash3(C.home, 11, 0, 0), true);
    return C.home$;
  }

  // ---------------------------------------------------------------- Seen
  /**
   * See um (x,z) mit Radius r und Wasserspiegel w. out: bis zu diesem Abstand (ausschließlich) läuft höheres Gelände ab r
   * linear auf den Spiegel aus, damit das Ufer flach ansteigt statt als Wand. Ein See des Rasters bleibt damit in seiner Zelle.
   */
  function makeLake(C, x, z, r, home, out) {
    const k = fdiv((r + 1) * 7, 10);
    const ring = [[r + 1, 0], [-r - 1, 0], [0, r + 1], [0, -r - 1], [k, k], [-k, k], [k, -k], [-k, -k]];
    let lo = 1 << 20, hi = -(1 << 20);
    for (const [dx, dz] of ring) { const h = baseHeight(C, x + dx, z + dz); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (!home && hi - lo > 6) return null;
    return { x, z, r, w: lo, out, home: !!home };
  }
  /** See der Rasterzelle (ix,iz) oder null. Ein See bleibt ganz in seiner Zelle. */
  function lakeCell(C, ix, iz) {
    const key = ix * 65536 + iz;
    if (C.lakes.has(key)) return C.lakes.get(key);
    C.lakes.set(key, null);
    const h = hash3(C.lake, ix, iz, 0);
    let out = null;
    if ((h & 255) < 110) {
      const r = 4 + ((h >>> 8) % 7);
      const x = ix * LAKE_CELL + 14 + ((h >>> 12) % 36), z = iz * LAKE_CELL + 14 + ((h >>> 18) % 36);
      const home = homeOf(C);
      const far = (px, pz, d) => (px - x) * (px - x) + (pz - z) * (pz - z) > d * d;
      if (keepDistance(x, z) > BLEND + r + 4 && far(home.lake.x, home.lake.z, home.lake.r + r + 12)
          && far(home.ruin.x, home.ruin.z, r + 16) && !inBox(home.caveBox, x, z, r + 8)) {
        const ox = x - ix * LAKE_CELL, oz = z - iz * LAKE_CELL;
        const edge = Math.min(ox, LAKE_CELL - 1 - ox, oz, LAKE_CELL - 1 - oz);
        out = makeLake(C, x, z, r, false, Math.min(r + LAKE_SHORE, edge + 1));
      }
    }
    C.lakes.set(key, out);
    return out;
  }
  /** Seen, die Spalte (x,z) erreichen können. */
  function lakesAt(C, x, z) {
    const out = [];
    const own = lakeCell(C, fdiv(x, LAKE_CELL), fdiv(z, LAKE_CELL));
    if (own) out.push(own);
    const home = homeOf(C).lake;
    if (Math.abs(x - home.x) < home.out && Math.abs(z - home.z) < home.out) out.push(home);
    return out;
  }

  // ---------------------------------------------------------------- Ruinen
  function makeRuin(C, x, z, rot, home) {
    let lo = 1 << 20, hi = -(1 << 20);
    for (const [dx, dz] of [[0, 0], [4, 4], [-4, 4], [4, -4], [-4, -4]]) {
      const h = baseHeight(C, x + dx, z + dz); lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    if (!home && hi - lo > 4) return null;
    const f = Math.min(HIGH - 6, baseHeight(C, x, z));
    const h = hash3(C.ruin, x, z, 7);
    const turn = home ? (h & 3) : rot;
    const at = (lx, lz) => turn === 0 ? [x + lx, z + lz] : turn === 1 ? [x - lz, z + lx] : turn === 2 ? [x - lx, z - lz] : [x + lz, z - lx];
    const cache = at(0, -2), stone = at(-2, 1);
    return { x, z, f, turn, home: !!home, at, cache: [cache[0], f + 1, cache[1]], inscription: [stone[0], f + 2, stone[1]] };
  }
  function ruinCell(C, ix, iz) {
    const key = ix * 65536 + iz;
    if (C.ruins.has(key)) return C.ruins.get(key);
    C.ruins.set(key, null);
    const h = hash3(C.ruin, ix, iz, 1);
    let out = null;
    if ((h & 255) < V.ruin) {
      const x = ix * RUIN_CELL + 10 + ((h >>> 8) % 28), z = iz * RUIN_CELL + 10 + ((h >>> 14) % 28);
      const home = homeOf(C);
      const far = (px, pz, d) => (px - x) * (px - x) + (pz - z) * (pz - z) > d * d;
      let ok = keepDistance(x, z) > BLEND + 8 && far(home.ruin.x, home.ruin.z, 24) && far(home.lake.x, home.lake.z, home.lake.r + 12)
        && !inBox(home.caveBox, x, z, 12);
      if (ok) {
        for (let lx = fdiv(x - 22, LAKE_CELL); lx <= fdiv(x + 22, LAKE_CELL) && ok; lx++) for (let lz = fdiv(z - 22, LAKE_CELL); lz <= fdiv(z + 22, LAKE_CELL); lz++) {
          const l = lakeCell(C, lx, lz);
          if (l && !far(l.x, l.z, l.r + 12)) { ok = false; break; }
        }
      }
      if (ok) out = makeRuin(C, x, z, (h >>> 20) & 3, false);
    }
    C.ruins.set(key, out);
    return out;
  }
  function ruinsAt(C, x, z) {
    const out = [];
    const own = ruinCell(C, fdiv(x, RUIN_CELL), fdiv(z, RUIN_CELL));
    if (own) out.push(own);
    const home = homeOf(C).ruin;
    if (Math.abs(x - home.x) <= 8 && Math.abs(z - home.z) <= 8) out.push(home);
    return out;
  }
  /** Ruinen, die das Rechteck berühren können (Fläche bis 7 um die Mitte). */
  function ruinsIn(C, x0, z0, x1, z1) {
    const out = [];
    for (let ix = fdiv(x0 - 8, RUIN_CELL); ix <= fdiv(x1 + 8, RUIN_CELL); ix++) for (let iz = fdiv(z0 - 8, RUIN_CELL); iz <= fdiv(z1 + 8, RUIN_CELL); iz++) {
      const r = ruinCell(C, ix, iz);
      if (r) out.push(r);
    }
    const home = homeOf(C).ruin;
    if (home.x + 8 >= x0 && home.x - 8 <= x1 && home.z + 8 >= z0 && home.z - 8 <= z1) out.push(home);
    return out;
  }

  // ---------------------------------------------------------------- Spalten
  /** Höhe, Oberfläche und Wasserspiegel einer Spalte, ohne Hangfels (der braucht die Nachbarn). */
  function columnRaw(C, x, z) {
    const d = keepDistance(x, z);
    if (d === 0) {
      const cap = keepCap(V.keep, x, z), g = valleyHeight(C.seed, x, z);
      return { h: cap === null ? g : Math.min(g, cap), top: T_KEEP, w: -1, d };
    }
    let h = baseHeight(C, x, z), top = T_GRASS, w = -1;
    const lakes = lakesAt(C, x, z);
    // Erst alle Ufer auslaufen lassen, dann Becken und Ränder: so senkt kein Ufer den Rand eines anderen Sees unter dessen Spiegel
    for (const L of lakes) {
      const dx = x - L.x, dz = z - L.z, q = dx * dx + dz * dz, a = L.r;
      if (h > L.w && q >= a * a && q < L.out * L.out) h = L.w + fdiv((h - L.w) * (isqrt(q) - a), L.out - a);
    }
    for (const L of lakes) {
      const dx = x - L.x, dz = z - L.z, q = dx * dx + dz * dz, r2 = L.r * L.r;
      if (q < r2) {
        h = Math.min(h, L.w - 1 - fdiv((r2 - q) * 3, r2));
        top = (hash3(C.dirt, x, z, 3) & 3) === 0 ? T_GRAVEL : T_SAND;
        w = L.w;
      } else if (q <= (L.r + 2) * (L.r + 2)) {
        h = Math.max(h, L.w);
        if (h <= L.w + 1) top = T_SAND;
      }
    }
    for (const R of ruinsAt(C, x, z)) {
      const dc = Math.max(Math.abs(x - R.x), Math.abs(z - R.z));
      if (dc <= 4) h = R.f;
      else if (dc <= 7) h += fdiv((R.f - h) * (8 - dc), 4);
    }
    if (d < BLEND) {
      const g = valleyHeight(C.seed, x, z);
      h = g + fdiv((h - g) * d, BLEND);
      if (V.caps) h = Math.min(h, slopeCap(V.caps, x, z));
    }
    if (h >= ROCK && top === T_GRASS) top = T_STONE;
    return { h, top, w, d };
  }

  /** Spaltenblock 18×18 um das Teilstück (cx,cz): H, TOP, W, D, DIRT. Nur das Innere trägt den Hangfels. */
  function columns(C, cx, cz) {
    const key = cx * 65536 + cz;
    let e = C.cols.get(key);
    if (e) { C.cols.delete(key); C.cols.set(key, e); return e; }
    const N = 18, x0 = cx * CHUNK - 1, z0 = cz * CHUNK - 1;
    e = { H: new Int16Array(N * N), TOP: new Uint8Array(N * N), W: new Int16Array(N * N), D: new Int16Array(N * N), DIRT: new Uint8Array(N * N) };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const c = columnRaw(C, x0 + i, z0 + j), k = i + N * j;
      e.H[k] = c.h; e.TOP[k] = c.top; e.W[k] = c.w; e.D[k] = Math.min(c.d, 32000);
      e.DIRT[k] = 2 + (hash3(C.dirt, x0 + i, z0 + j, 1) & 1);
    }
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = i + N * j;
      if (e.TOP[k] !== T_GRASS) continue;
      const h = e.H[k];
      const steep = Math.max(Math.abs(e.H[k - 1] - h), Math.abs(e.H[k + 1] - h), Math.abs(e.H[k - N] - h), Math.abs(e.H[k + N] - h));
      if (steep >= 3) e.TOP[k] = T_STONE;
    }
    C.cols.set(key, e);
    if (C.cols.size > 512) C.cols.delete(C.cols.keys().next().value);
    return e;
  }
  /** Spalte (x,z) mit Hangfels: { h, top, w, d }. */
  function colAt(C, x, z) {
    const cx = x >> 4, cz = z >> 4, e = columns(C, cx, cz);
    const k = ((x & 15) + 1) + 18 * ((z & 15) + 1);
    return { h: e.H[k], top: e.TOP[k], w: e.W[k], d: e.D[k] };
  }

  // ---------------------------------------------------------------- Höhlen
  /** Liegt ein Wegpunkt waagrecht höchstens dist (Tschebyschow) von (x,z) und mindestens auf Höhe yMin? */
  function nearPoints(points, x, z, dist, yMin) {
    if (!points) return false;
    for (const p of points) if (Math.abs(p[0] - x) <= dist && Math.abs(p[2] - z) <= dist && p[1] >= yMin) return true;
    return false;
  }
  /** Höhle ab Eingang (ex,ez): Wegpunkte [x,y,z,r²] und Erznester [x,y,z,r²,art]. home: fester Weg nach Osten. */
  function makeCave(C, ex, ez, h, home) {
    const y0 = colAt(C, ex, ez).h;
    const points = [], ores = [];
    let x = ex, y = y0 + 1, z = ez, dir, step = 0;
    const deep = Math.max(FLOOR, y0 - 22);
    const plan = [];
    if (home) {
      const side = 2;   // nach Süden: nördlich liegt die Fläche der Himmelsinseln
      plan.push([0, 8], [side, 10], [0, 8], [side, 10], [0, 4]);
    } else {
      dir = h & 7;
      const n = 4 + ((h >>> 3) & 1);
      for (let s = 0; s < n; s++) {
        const k = hash3(C.cave, ex, ez, 100 + s);
        if (s) dir = (dir + (k % 3) - 1) & 7;
        plan.push([dir, 6 + ((k >>> 4) % 5)]);
      }
    }
    const lakes = (px, pz) => {
      for (const L of lakesAt(C, px, pz)) if (Math.abs(px - L.x) <= L.r + 6 && Math.abs(pz - L.z) <= L.r + 6) return true;
      const own = lakeCell(C, fdiv(px, LAKE_CELL), fdiv(pz, LAKE_CELL));
      if (own && Math.abs(px - own.x) <= own.r + 6 && Math.abs(pz - own.z) <= own.r + 6) return true;
      for (let lx = fdiv(px - 16, LAKE_CELL); lx <= fdiv(px + 16, LAKE_CELL); lx++) for (let lz = fdiv(pz - 16, LAKE_CELL); lz <= fdiv(pz + 16, LAKE_CELL); lz++) {
        const l = lakeCell(C, lx, lz);
        if (l && Math.abs(px - l.x) <= l.r + 6 && Math.abs(pz - l.z) <= l.r + 6) return true;
      }
      const hl = homeOf(C).lake;
      return Math.abs(px - hl.x) <= hl.r + 6 && Math.abs(pz - hl.z) <= hl.r + 6;
    };
    const blocked = (px, pz) => keepDistance(px, pz) < 8 || (V.caveEdge && (!inland(px, pz, V.caveEdge) || inBox(homeOf(C).caveBox, px, pz, HOME_CAVE_GAP))) || lakes(px, pz)
      || ruinsIn(C, px - 10, pz - 10, px + 10, pz + 10).some((R) => Math.abs(px - R.x) <= 10 && Math.abs(pz - R.z) <= 10);
    points.push([x, y, z, 2]);
    let stop = false;
    for (let s = 0; s < plan.length && !stop; s++) {
      const [d, len] = plan[s];
      for (let i = 0; i < len; i++) {
        const nx = x + DX[d], nz = z + DZ[d];
        if (home ? keepDistance(nx, nz) < 8 : blocked(nx, nz)) { stop = true; break; }
        x = nx; z = nz; step++;
        if ((step & 1) === 0 && y > deep) y--;
        points.push([x, y, z, 2]);
      }
      if (stop) break;
      // Erznest an jedem Knick seitlich in der Wand
      const k = hash3(C.cave, ex, ez, 200 + s);
      const pd = (d + ((k & 1) ? 2 : 6)) & 7, off = (pd & 1) ? 2 : 3;
      const depth = y0 - y;
      let kind = depth < 10 ? ((k >>> 1) & 1 ? ORE_COPPER : ORE_IRON) : ((k >>> 2) % 5 < 3 ? ORE_GLIMMER : ORE_IRON);
      if (home) kind = [ORE_COPPER, ORE_IRON, ORE_COPPER, ORE_IRON, ORE_GLIMMER][s];
      ores.push([x + DX[pd] * off, y, z + DZ[pd] * off, 2, kind]);
    }
    if (points.length < 6) return null;
    // Kammer am Ende, in der Tiefe mit Glimmer
    const end = points[points.length - 1];
    end[3] = 10;
    if (y0 - end[1] >= 10) {
      ores.push([end[0] + 3, end[1], end[2] + 2, 2, ORE_GLIMMER], [end[0] - 2, end[1] - 1, end[2] - 3, 2, ORE_GLIMMER]);
    }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, ya = 1e9, yb = -1e9;
    for (const p of [...points, ...ores]) {
      x0 = Math.min(x0, p[0] - 4); x1 = Math.max(x1, p[0] + 4); z0 = Math.min(z0, p[2] - 4); z1 = Math.max(z1, p[2] + 4);
      ya = Math.min(ya, p[1] - 4); yb = Math.max(yb, p[1] + 4);
    }
    return { x: ex, z: ez, y0, home: !!home, points, ores, box: [x0, ya, z0, x1, yb, z1] };
  }
  function caveCell(C, ix, iz) {
    const key = ix * 65536 + iz;
    if (C.caves.has(key)) return C.caves.get(key);
    C.caves.set(key, null);
    const h = hash3(C.cave, ix, iz, 1);
    let out = null;
    if ((h & 255) < V.cave) {
      const x = ix * CAVE_CELL + 6 + ((h >>> 8) % 36), z = iz * CAVE_CELL + 6 + ((h >>> 14) % 36);
      const home = homeOf(C);
      const far = (px, pz, d) => (px - x) * (px - x) + (pz - z) * (pz - z) > d * d;
      const col = colAt(C, x, z);
      if (keepDistance(x, z) > BLEND + 6 && col.w < 0 && col.top === T_GRASS && far(home.caveAt[0], home.caveAt[1], 20)
          && far(home.lake.x, home.lake.z, home.lake.r + 10) && far(home.ruin.x, home.ruin.z, 24)
          && !ruinsIn(C, x - 14, z - 14, x + 14, z + 14).some((R) => !far(R.x, R.z, 14))) {
        out = makeCave(C, x, z, hash3(C.cave, ix, iz, 2), false);
      }
    }
    C.caves.set(key, out);
    return out;
  }
  /** Höhlen, deren Bereich das Rechteck berühren kann (Höhlen reichen höchstens eine Rasterzelle weit). */
  function cavesIn(C, x0, z0, x1, z1) {
    const out = [];
    for (let ix = fdiv(x0, CAVE_CELL) - 1; ix <= fdiv(x1, CAVE_CELL) + 1; ix++) for (let iz = fdiv(z0, CAVE_CELL) - 1; iz <= fdiv(z1, CAVE_CELL) + 1; iz++) {
      const c = caveCell(C, ix, iz);
      if (c && c.box[0] <= x1 && c.box[3] >= x0 && c.box[2] <= z1 && c.box[5] >= z0) out.push(c);
    }
    const home = homeOf(C).cave;
    if (home && home.box[0] <= x1 && home.box[3] >= x0 && home.box[2] <= z1 && home.box[5] >= z0) out.push(home);
    return out;
  }
  const carvedBy = (caves, x, y, z) => {
    if (y <= 0) return false;
    for (const c of caves) for (const p of c.points) {
      const dx = x - p[0], dy = y - p[1], dz = z - p[2];
      if (dx * dx + dy * dy + dz * dz <= p[3]) return true;
    }
    return false;
  };

  // ---------------------------------------------------------------- Bäume
  /** Baum der Rasterzelle (ix,iz): { x, z, h, th, fir } oder null. */
  function treeCell(C, ix, iz) {
    const key = ix * 65536 + iz;
    if (C.trees.has(key)) return C.trees.get(key);
    const k = hash3(C.tree, ix, iz, 0);
    const x = ix * TREE_CELL + 1 + (k & 3), z = iz * TREE_CELL + 1 + ((k >>> 2) & 3);
    let out = null;
    const wet = noise(C.wet, x, z, 7);
    let p = wet > 160 ? 150 + (wet - 160) : wet > 130 ? (wet - 130) * 3 : 4;
    const home = homeOf(C);
    const g = home.grove, dgx = x - g[0], dgz = z - g[1];
    if (dgx * dgx + dgz * dgz < g[2] * g[2]) p = Math.max(p, 200);
    if (((k >>> 8) & 255) < p && (!V.treeEdge || inland(x, z, V.treeEdge)) && keepDistance(x, z) > BLEND + 3) {
      const col = colAt(C, x, z);
      const th = 4 + ((k >>> 16) % 3);
      const fir = col.h >= 30 || ((k >>> 20) & 3) === 0;
      const size = th + (fir ? 1 : 0);
      if (col.top === T_GRASS && col.w < 0 && col.h + size + 1 <= TOP
          && !ruinsIn(C, x - 8, z - 8, x + 8, z + 8).some((R) => Math.abs(x - R.x) <= 8 && Math.abs(z - R.z) <= 8)
          && !cavesIn(C, x - 4, z - 4, x + 4, z + 4).some((c) => nearPoints(c.points, x, z, 4, col.h - 5))
          && !lakesNear(C, x, z, 3)) {
        out = { x, z, h: col.h, th: size, fir };
      }
    }
    C.trees.set(key, out);
    if (C.trees.size > 65536) C.trees.delete(C.trees.keys().next().value);
    return out;
  }
  function lakesNear(C, x, z, m) {
    for (let lx = fdiv(x - 16, LAKE_CELL); lx <= fdiv(x + 16, LAKE_CELL); lx++) for (let lz = fdiv(z - 16, LAKE_CELL); lz <= fdiv(z + 16, LAKE_CELL); lz++) {
      const l = lakeCell(C, lx, lz);
      if (l && Math.abs(x - l.x) <= l.r + 2 + m && Math.abs(z - l.z) <= l.r + 2 + m) return true;
    }
    const hl = homeOf(C).lake;
    return Math.abs(x - hl.x) <= hl.r + 2 + m && Math.abs(z - hl.z) <= hl.r + 2 + m;
  }
  /** Zellen eines Baums: fn(x, y, z, log). */
  function treeCells(t, fn) {
    const { x, z, h, th, fir } = t;
    for (let y = h + 1; y <= h + th; y++) fn(x, y, z, true);
    const leaf = (dx, dy, dz) => fn(x + dx, h + dy, z + dz, false);
    if (fir) {
      leaf(0, th + 1, 0);
      for (const [dy, kind] of [[th, 1], [th - 1, 2], [th - 2, 3], [th - 3, 4]]) {
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
          const a = Math.abs(dx), b = Math.abs(dz);
          const inside = kind === 1 ? a + b <= 1 : kind === 2 ? a <= 1 && b <= 1 : kind === 3 ? a + b <= 2 : a + b <= 3 && !(a === 2 && b === 2);
          if (inside && (dx || dz)) leaf(dx, dy, dz);
        }
      }
    } else {
      for (const dy of [th - 1, th]) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        if ((Math.abs(dx) === 2 && Math.abs(dz) === 2) || (!dx && !dz)) continue;
        leaf(dx, dy, dz);
      }
      if (th >= 5) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dz) leaf(dx, th - 2, dz);
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) leaf(dx, th + 1, dz);
    }
  }

  // ---------------------------------------------------------------- Erz in Stein
  /** Kleines Erznest der 8³-Rasterzelle oder null: [x,y,z,r²,art]. Nur Kupfer und Eisen, kein Leuchten. */
  function oreBlob(C, gx, gy, gz) {
    const k = hash3(C.ore ^ Math.imul(gy, 0x632be5ab), gx, gy, gz);
    if ((k & 255) >= 16) return null;
    return [gx * ORE_CELL + 1 + ((k >>> 8) % 6), gy * ORE_CELL + 1 + ((k >>> 11) % 6), gz * ORE_CELL + 1 + ((k >>> 14) % 6),
      (k >>> 17) & 1 ? 2 : 1, (k >>> 18) & 1 ? ORE_COPPER : ORE_IRON];
  }

  // ---------------------------------------------------------------- Teilstück
  function chunk(meta, chunkPos, blocks) {
    const out = new Uint16Array(CHUNK_CELLS);
    const B = (id) => {
      const i = blocks.index[id];
      if (i === undefined) throw new Error(`Generator ${version} braucht ${id}`);
      return i;
    };
    const AIR = 0, GRASS = B('block.grass'), STONE = B('block.stone'), DIRT = B('block.dirt'), SAND = B('block.sand'),
      GRAVEL = B('block.gravel'), WATER = B('block.water'), LOG = B('block.log'), LEAVES = B('block.leaves'),
      COPPER = B('block.ore_copper'), IRON = B('block.ore_iron'), GLIMMER = B('block.ore_glimmer'),
      FSTONE = B('block.former_stone'), COBBLE = B('block.cobble'), CACHE = B('block.former_cache'), INSCR = B('block.inscription');
    const FLORA = ['block.wild_poppy', 'block.wild_bluebell', 'block.wild_daisy', 'block.wild_thyme', 'block.wild_sorrel', 'block.wild_fern'].map(B);
    const ORE = [0, COPPER, IRON, GLIMMER];
    const TOPS = [GRASS, GRASS, SAND, STONE, GRAVEL];

    const { min, max } = meta.bounds;
    const C = ctxOf(meta.seed);
    const [cx, cy, cz] = chunkPos;
    const x0 = cx * CHUNK, y0 = cy * CHUNK, z0 = cz * CHUNK, x1 = x0 + 15, y1 = y0 + 15, z1 = z0 + 15;
    const yLo = Math.max(y0, min[1]), yHi = Math.min(y0 + CHUNK, max[1]);
    if (yLo >= yHi) return out;
    const xLo = Math.max(x0, min[0]), xHi = Math.min(x0 + CHUNK, max[0]), zLo = Math.max(z0, min[2]), zHi = Math.min(z0 + CHUNK, max[2]);
    if (xLo >= xHi || zLo >= zHi) return out;
    const idx = (x, y, z) => (x - x0) + CHUNK * ((z - z0) + CHUNK * (y - y0));
    const inside = (x, y, z) => x >= xLo && x < xHi && y >= yLo && y < yHi && z >= zLo && z < zHi;
    const E = columns(C, cx, cz);
    const K = (x, z) => (x - x0 + 1) + 18 * (z - z0 + 1);

    // Gelände
    let maxTop = -1;
    for (let z = zLo; z < zHi; z++) for (let x = xLo; x < xHi; x++) {
      const k = K(x, z), h = E.H[k], top = E.TOP[k], w = E.W[k];
      maxTop = Math.max(maxTop, h, w);
      const under = top === T_SAND ? SAND : top === T_GRAVEL ? GRAVEL : top === T_STONE || top === T_KEEP ? STONE : DIRT;
      const soft = top === T_KEEP || top === T_STONE ? 0 : E.DIRT[k];
      for (let y = yLo; y < yHi; y++) {
        let v = AIR;
        if (y === h) v = TOPS[top];
        else if (y < h) v = y >= h - soft ? under : STONE;
        else if (y <= w) v = WATER;
        if (v) out[idx(x, y, z)] = v;
      }
    }
    // Höhlen und ihre Erznester
    const caves = cavesIn(C, x0 - 4, z0 - 4, x1 + 4, z1 + 4).filter((c) => c.box[1] <= y1 && c.box[4] >= y0);
    for (const c of caves) for (const [px, py, pz, r2] of c.points) {
      const r = r2 >= 10 ? 3 : 1;
      for (let y = Math.max(yLo, py - r, 1); y <= Math.min(yHi - 1, py + r); y++) for (let z = Math.max(zLo, pz - r); z <= Math.min(zHi - 1, pz + r); z++) {
        for (let x = Math.max(xLo, px - r); x <= Math.min(xHi - 1, px + r); x++) {
          const dx = x - px, dy = y - py, dz = z - pz;
          if (dx * dx + dy * dy + dz * dz > r2) continue;
          const i = idx(x, y, z);
          if (out[i] !== AIR && out[i] !== WATER) out[i] = AIR;
        }
      }
    }
    const nests = [];
    for (const c of caves) nests.push(...c.ores);
    for (let gy = (y0 - 2) >> 3; gy <= (y1 + 2) >> 3; gy++) for (let gz = (z0 - 2) >> 3; gz <= (z1 + 2) >> 3; gz++) for (let gx = (x0 - 2) >> 3; gx <= (x1 + 2) >> 3; gx++) {
      const b = oreBlob(C, gx, gy, gz);
      if (b) nests.push(b);
    }
    for (const [px, py, pz, r2, kind] of nests) {
      for (let y = Math.max(yLo, py - 1); y <= Math.min(yHi - 1, py + 1); y++) for (let z = Math.max(zLo, pz - 1); z <= Math.min(zHi - 1, pz + 1); z++) {
        for (let x = Math.max(xLo, px - 1); x <= Math.min(xHi - 1, px + 1); x++) {
          const dx = x - px, dy = y - py, dz = z - pz;
          if (dx * dx + dy * dy + dz * dz > r2 || E.D[K(x, z)] < 4) continue;
          const i = idx(x, y, z);
          if (out[i] === STONE) out[i] = ORE[kind];
        }
      }
    }
    // Bäume: erst Stämme, dann Laub, beide nur in Luft
    if (y1 >= 8) {
      const trees = [];
      for (let ix = fdiv(x0 - 3, TREE_CELL); ix <= fdiv(x1 + 3, TREE_CELL); ix++) for (let iz = fdiv(z0 - 3, TREE_CELL); iz <= fdiv(z1 + 3, TREE_CELL); iz++) {
        const t = treeCell(C, ix, iz);
        if (t && t.h + t.th + 2 >= y0 && t.h + 1 <= y1) trees.push(t);
      }
      for (const pass of [true, false]) for (const t of trees) treeCells(t, (x, y, z, log) => {
        if (log !== pass || !inside(x, y, z)) return;
        const i = idx(x, y, z);
        if (out[i] === AIR) out[i] = log ? LOG : LEAVES;
      });
    }
    // Pflanzen auf Gras
    if (maxTop + 1 >= y0) {
      const home = homeOf(C), meadow = home.meadow, grove = home.grove;
      for (let z = zLo; z < zHi; z++) for (let x = xLo; x < xHi; x++) {
        const k = K(x, z), h = E.H[k], y = h + 1;
        if (y < yLo || y >= yHi || E.TOP[k] !== T_GRASS || E.D[k] < 3 || out[idx(x, y, z)] !== AIR) continue;
        const f = hash3(C.flower, x, z, 0), roll = f & 1023;
        const wet = noise(C.wet, x, z, 7), patch = noise(C.patch, x, z, 4);
        const dmx = x - meadow[0], dmz = z - meadow[1], inMeadow = dmx * dmx + dmz * dmz < meadow[2] * meadow[2];
        let kind = -1;
        const dgx = x - grove[0], dgz = z - grove[1], inGrove = dgx * dgx + dgz * dgz < grove[2] * grove[2];
        if ((wet > 160 || inGrove) && !inMeadow) { if (roll < 40) kind = 5; }
        else {
          const chance = (inMeadow ? 90 : patch > 150 ? 70 : 14);
          if (roll < chance) {
            const pick = (f >>> 10) % 10;
            kind = pick < 3 ? 0 : pick < 5 ? 1 : pick < 7 ? 2 : (wet < 100 ? 3 : 4);
            if (inMeadow && pick >= 8) kind = pick === 8 ? 3 : 4;
          }
        }
        if (kind < 0) continue;
        const below = cavesIn(C, x, z, x, z);
        if (carvedBy(below, x, h, z)) continue;
        out[idx(x, y, z)] = FLORA[kind];
      }
    }
    // Ruinen überschreiben ihre Fläche
    for (const R of ruinsIn(C, x0, z0, x1, z1)) {
      const wallOf = (lx, lz) => {
        const k = hash3(C.ruin, R.x + lx, R.z + lz, 9);
        if (Math.abs(lx) === 3 && Math.abs(lz) === 3) return 3 + (k & 1);
        if (lz === 3 && Math.abs(lx) <= 1) return 0;
        return k % 4;
      };
      for (let lz = -4; lz <= 4; lz++) for (let lx = -4; lx <= 4; lx++) {
        const [x, z] = R.at(lx, lz);
        if (x < xLo || x >= xHi || z < zLo || z >= zHi) continue;
        const ring = Math.max(Math.abs(lx), Math.abs(lz));
        for (let y = Math.max(yLo, R.f); y <= Math.min(yHi - 1, R.f + 6); y++) {
          const dy = y - R.f, i = idx(x, y, z);
          let v = dy === 0 ? out[i] : AIR;
          if (dy === 0 && ring <= 3 && (hash3(C.ruin, x, z, 5) & 7) > 1) v = FSTONE;
          if (ring === 3 && dy >= 1 && dy <= wallOf(lx, lz)) v = (hash3(C.ruin, x, y, z) & 3) === 0 ? COBBLE : FSTONE;
          out[i] = v;
        }
      }
      const put = (p, v) => { if (inside(p[0], p[1], p[2])) out[idx(p[0], p[1], p[2])] = v; };
      put(R.cache, CACHE);
      put([R.inscription[0], R.f + 1, R.inscription[2]], FSTONE);
      put(R.inscription, INSCR);
    }
    return out;
  }

  // ---------------------------------------------------------------- Abfragen
  function height(seed, x, z) { return colAt(ctxOf(seed), x, z).h; }

  function glow(seed, [cx, cy, cz]) {
    const C = ctxOf(seed);
    const x0 = cx * CHUNK, y0 = cy * CHUNK, z0 = cz * CHUNK;
    const out = [];
    for (const c of cavesIn(C, x0, z0, x0 + 15, z0 + 15)) for (const [x, y, z, , kind] of c.ores) {
      if (kind === ORE_GLIMMER && x >> 4 === cx && y >> 4 === cy && z >> 4 === cz) out.push([x, y, z, 5 + 1]);
    }
    return out.sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  }

  function sites(seed, bounds) {
    const C = ctxOf(seed), { min, max } = bounds;
    const inB = (x, z) => x >= min[0] && x < max[0] && z >= min[2] && z < max[2];
    const home = homeOf(C);
    const lakes = [home.lake], ruins = [home.ruin], caves = [home.cave].filter(Boolean);
    for (let ix = fdiv(min[0], LAKE_CELL); ix <= fdiv(max[0] - 1, LAKE_CELL); ix++) for (let iz = fdiv(min[2], LAKE_CELL); iz <= fdiv(max[2] - 1, LAKE_CELL); iz++) {
      const l = lakeCell(C, ix, iz); if (l && inB(l.x, l.z)) lakes.push(l);
    }
    for (let ix = fdiv(min[0], RUIN_CELL); ix <= fdiv(max[0] - 1, RUIN_CELL); ix++) for (let iz = fdiv(min[2], RUIN_CELL); iz <= fdiv(max[2] - 1, RUIN_CELL); iz++) {
      const r = ruinCell(C, ix, iz); if (r && inB(r.x, r.z)) ruins.push(r);
      const c = caveCell(C, ix, iz); if (c && inB(c.x, c.z)) caves.push(c);
    }
    const plain = (o) => { const { at, ...rest } = o; return rest; };
    return { lakes: lakes.filter((l) => inB(l.x, l.z)), ruins: ruins.filter((r) => inB(r.x, r.z)).map(plain), caves: caves.filter((c) => inB(c.x, c.z)),
      home: { lake: home.lake, ruin: plain(home.ruin), cave: home.cave, grove: home.grove, meadow: home.meadow } };
  }

  function water(meta) {
    const C = ctxOf(meta.seed), { min, max } = meta.bounds;
    const cells = [];
    for (const L of sites(meta.seed, meta.bounds).lakes) {
      for (let z = L.z - L.r; z <= L.z + L.r; z++) for (let x = L.x - L.r; x <= L.x + L.r; x++) {
        if (x < min[0] || x >= max[0] || z < min[2] || z >= max[2]) continue;
        const c = colAt(C, x, z);
        for (let y = Math.max(c.h + 1, min[1]); y <= Math.min(c.w, max[1] - 1); y++) cells.push([x, y, z]);
      }
    }
    const seen = new Set();
    return cells.filter((p) => { const k = p.join(','); if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  }

  function ruinAt(seed, pos) {
    const C = ctxOf(seed);
    for (const R of ruinsAt(C, pos[0], pos[2])) {
      const hit = (p) => p[0] === pos[0] && p[1] === pos[1] && p[2] === pos[2];
      if (hit(R.cache) || hit(R.inscription)) {
        return { x: R.x, z: R.z, f: R.f, home: R.home, cell: [fdiv(R.x, RUIN_CELL), fdiv(R.z, RUIN_CELL)], cache: R.cache, inscription: R.inscription };
      }
    }
    return null;
  }

  return { chunk, height, glow, water, sites, ruinAt };
}
