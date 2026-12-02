// chunks.js — Glimmertal: Blockwelt aus Generator, Ortsauflagen und Spieleränderungen (Paket W, technik.md 3 und 8.3)
//
// Rein: importiert nur coords.js und terrain.js. Läuft im Browser, im Worker und in Node.
//
//   createWorld({ meta, places = [], blocks, edits = [], cache = 1024 }) → world
//     meta   = { seed, generator, bounds: { min, max } }      halboffene Weltgrenzen
//     places = [{ origin: [x,y,z], place: PlaceV1 }…]         Platzierungsreihenfolge, spätere überdecken frühere
//     edits  = [{ pos, blockId }…]                            Spieleränderungen aus dem Zwischenstand
//     cache  = höchstens so viele zusammengesetzte Teilstücke im RAM (je 8 KiB), ältest benutzte zuerst verdrängt
//
//   world.getBlock(x,y,z)   → blockId              außerhalb der Grenzen 'block.air'
//   world.getIndex(x,y,z)   → Laufzeitindex        ganze Zahlen; für heiße Schleifen
//   world.inBounds(x,y,z)   → boolean
//   world.applyChanges(edits) → [[cx,cy,cz]…]      prüft alle Einträge vor dem Anwenden; betroffene Teilstücke samt Rand- und Lichtnachbarn
//   world.setPlaces(places) → [[cx,cy,cz]…]        ersetzt alle Ortsauflagen; betroffene Teilstücke
//   world.edits()           → [{ pos, blockId }…]  letzte Änderung je Position, sortiert nach y, z, x
//   world.anchors()         → [{ placeId, id, kind, pos }…]   Weltkoordinaten, in Platzierungsreihenfolge
//   world.meshInput([cx,cy,cz], jobId) → { chunkPos, jobId, blocks: Uint16Array(5832), light: Uint8Array(5832) }
//   world.skyTop(x,z)       → oberste lichtundurchlässige Zelle der Spalte oder null
//   world.stats()           → { cached, generated, cache, edits, placeCells }
//   world.meta, world.blocks, world.bounds
//
// Abfragereihenfolge je Zelle: Spieleränderung → Ort (spätere vor früheren) → Generator. Eine ausdrückliche
// Luftzelle im Ort räumt den Untergrund frei, eine fehlende Zelle lässt ihn stehen. Änderungen und Orte liegen
// dauerhaft als Auflagen je Teilstück vor. Nur das zusammengesetzte Ergebnis wird verdrängt und bei Bedarf neu gebaut.
// Licht der Phase 0: spaltenweise Himmelslicht 15 oberhalb der obersten lichtundurchlässigen Zelle, sonst 0,
// lokales Licht 0. Teilstücke außerhalb der Grenzen gibt es nicht; das Mesh-Feld liest dort Luft mit Himmelslicht.

import { CHUNK, MESH, MESH_CELLS, chunkOf, chunkRange, localIndex } from './coords.js';
import { generateChunk } from './terrain.js';

const NONE = -32768;       // Spalte ohne lichtundurchlässige Zelle
const UNKNOWN = 32767;     // Spaltenwert noch nicht berechnet
const SKY = 15 << 4;       // oberes Halbbyte: Himmelslicht

export function createWorld({ meta, places = [], blocks, edits = [], cache = 1024 }) {
  const { min, max } = meta.bounds;
  const [minX, minY, minZ] = min, [maxX, maxY, maxZ] = max;
  const [gx0, gy0, gz0] = chunkOf(minX, minY, minZ);
  const [gx1, gy1, gz1] = chunkOf(maxX - 1, maxY - 1, maxZ - 1);
  const nx = gx1 - gx0 + 1, ny = gy1 - gy0 + 1, nz = gz1 - gz0 + 1;
  if (!(nx > 0 && ny > 0 && nz > 0)) throw new Error('Weltgrenzen leer');
  const limit = Math.max(1, cache | 0);
  const list = blocks.list;
  const opaque = Uint8Array.from(list, (b) => (b.lightThrough ? 0 : 1));

  const slotOf = (cx, cy, cz) => {
    const ix = cx - gx0, iy = cy - gy0, iz = cz - gz0;
    return ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz ? -1 : ix + nx * (iz + nz * iy);
  };
  const posOfSlot = (slot) => [gx0 + (slot % nx), gy0 + Math.floor(slot / (nx * nz)), gz0 + (Math.floor(slot / nx) % nz)];
  const inside = (x, y, z) => x >= minX && x < maxX && y >= minY && y < maxY && z >= minZ && z < maxZ;

  // Auflagen je Teilstück: Map(slot → Map(lokaler Index → Laufzeitindex)).
  let placeLayer = new Map();
  const editLayer = new Map();
  let placed = [];          // Anker in Weltkoordinaten, beim Platzieren festgehalten

  // Zusammengesetzte Teilstücke mit Verdrängung (Map hält die Benutzungsreihenfolge).
  const composed = new Array(nx * ny * nz).fill(null);
  const lru = new Map();
  let lastSlot = -1, lastArr = null, generated = 0;

  // Spaltenhöhen für das Himmelslicht, je Teilstückspalte 16×16 Werte.
  const tops = new Map();

  function compose(slot) {
    const arr = generateChunk(meta, posOfSlot(slot), blocks);
    generated++;
    const p = placeLayer.get(slot);
    if (p) for (const [li, v] of p) arr[li] = v;
    const e = editLayer.get(slot);
    if (e) for (const [li, v] of e) arr[li] = v;
    composed[slot] = arr;
    lru.set(slot, true);
    if (lru.size > limit) {
      const old = lru.keys().next().value;
      lru.delete(old);
      composed[old] = null;
      if (old === lastSlot) { lastSlot = -1; lastArr = null; }
    }
    return arr;
  }

  function chunkAt(slot) {
    let arr = composed[slot];
    if (arr) { lru.delete(slot); lru.set(slot, true); } else arr = compose(slot);
    lastSlot = slot; lastArr = arr;
    return arr;
  }

  function drop(slot) {
    if (!composed[slot]) return;
    composed[slot] = null;
    lru.delete(slot);
    if (slot === lastSlot) { lastSlot = -1; lastArr = null; }
  }

  function getIndex(x, y, z) {
    if (x < minX || x >= maxX || y < minY || y >= maxY || z < minZ || z >= maxZ) return 0;
    const slot = ((x >> 4) - gx0) + nx * (((z >> 4) - gz0) + nz * ((y >> 4) - gy0));
    const arr = slot === lastSlot ? lastArr : chunkAt(slot);
    return arr[(x & 15) + CHUNK * ((z & 15) + CHUNK * (y & 15))];
  }

  function columnTops(x, z) {
    const key = (x >> 4) + ',' + (z >> 4);
    let t = tops.get(key);
    if (!t) { t = new Int16Array(CHUNK * CHUNK).fill(UNKNOWN); tops.set(key, t); }
    return t;
  }

  /** Oberste lichtundurchlässige Zelle oder NONE; außerhalb der Grenzen NONE. */
  function top(x, z) {
    if (x < minX || x >= maxX || z < minZ || z >= maxZ) return NONE;
    const t = columnTops(x, z), i = (x & 15) + CHUNK * (z & 15);
    if (t[i] !== UNKNOWN) return t[i];
    let y = maxY - 1;
    while (y >= minY && !opaque[getIndex(x, y, z)]) y--;
    return (t[i] = y >= minY ? y : NONE);
  }

  function resolvePlaces(list) {
    const layer = new Map();
    const cells = [];
    const kept = [];
    for (let n = 0; n < list.length; n++) {
      const { origin, place } = list[n];
      if (!Array.isArray(origin) || origin.length !== 3 || !origin.every(Number.isInteger)) throw new Error(`places[${n}].origin ungültig`);
      const pal = place.palette.map((id) => {
        const i = blocks.index[id];
        if (i === undefined) throw new Error(`places[${n}] (${place.id}): unbekannter Block ${id}`);
        return i;
      });
      for (const [lx, ly, lz, p] of place.cells) {
        const x = origin[0] + lx, y = origin[1] + ly, z = origin[2] + lz;
        if (!inside(x, y, z)) continue;
        if (pal[p] === undefined) throw new Error(`places[${n}] (${place.id}): Palettenindex ${p}`);
        const slot = slotOf(x >> 4, y >> 4, z >> 4);
        let m = layer.get(slot);
        if (!m) layer.set(slot, (m = new Map()));
        m.set(localIndex(x, y, z), pal[p]);
        cells.push([x, y, z]);
      }
      for (const a of place.anchors ?? []) {
        kept.push({ placeId: place.id, id: a.id, kind: a.kind, pos: [origin[0] + a.pos[0], origin[1] + a.pos[1], origin[2] + a.pos[2]] });
      }
    }
    return { layer, cells, kept };
  }

  /**
   * Gemeinsamer Ablauf für Änderungen: Spaltenhöhen vorher merken, ändern, nachher vergleichen.
   * Betroffen sind alle Teilstücke, deren Mesh-Feld eine geänderte Zelle oder geändertes Licht enthält.
   */
  function mutate(cells, change) {
    const cols = new Map();
    for (const [x, , z] of cells) {
      const key = x + ',' + z;
      if (!cols.has(key)) cols.set(key, [x, z, top(x, z)]);
    }
    change();
    for (const [x, z] of cols.values()) columnTops(x, z)[(x & 15) + CHUNK * (z & 15)] = UNKNOWN;
    const hit = new Set();
    const add = (xr, yr, zr) => {
      for (let cy = yr[0]; cy <= yr[1]; cy++) for (let cz = zr[0]; cz <= zr[1]; cz++) for (let cx = xr[0]; cx <= xr[1]; cx++) {
        const slot = slotOf(cx, cy, cz);
        if (slot >= 0) hit.add(slot);
      }
    };
    for (const [x, y, z] of cells) add(chunkRange(x, x), chunkRange(y, y), chunkRange(z, z));
    for (const [x, z, before] of cols.values()) {
      const after = top(x, z);
      if (after === before) continue;
      const lo = Math.max(Math.min(before, after) + 1, minY - 1), hi = Math.max(before, after);
      add(chunkRange(x, x), chunkRange(lo, hi), chunkRange(z, z));
    }
    return [...hit].sort((a, b) => a - b).map(posOfSlot);
  }

  /** Prüft alle Einträge, bevor einer wirkt → [[x,y,z,index]…]. */
  function checkEdits(changes) {
    return changes.map(({ pos, blockId }, n) => {
      if (!Array.isArray(pos) || pos.length !== 3 || !pos.every(Number.isInteger)) throw new Error(`edits[${n}].pos ungültig`);
      if (!inside(pos[0], pos[1], pos[2])) throw new RangeError(`edits[${n}]: ${pos} außerhalb der Weltgrenzen`);
      const idx = blocks.index[blockId];
      if (idx === undefined) throw new Error(`edits[${n}]: unbekannter Block ${blockId}`);
      return [pos[0], pos[1], pos[2], idx];
    });
  }

  function writeEdits(todo) {
    for (const [x, y, z, idx] of todo) {
      const slot = slotOf(x >> 4, y >> 4, z >> 4), li = localIndex(x, y, z);
      let m = editLayer.get(slot);
      if (!m) editLayer.set(slot, (m = new Map()));
      m.set(li, idx);
      if (composed[slot]) composed[slot][li] = idx;
    }
  }

  function applyChanges(changes) {
    const todo = checkEdits(changes);
    return mutate(todo, () => writeEdits(todo));
  }

  function setPlaces(next) {
    const resolved = resolvePlaces(next);
    const old = [];
    for (const [slot, m] of placeLayer) {
      const [cx, cy, cz] = posOfSlot(slot);
      for (const li of m.keys()) old.push([cx * CHUNK + (li & 15), cy * CHUNK + (li >> 8), cz * CHUNK + ((li >> 4) & 15)]);
    }
    return mutate(old.concat(resolved.cells), () => {
      for (const slot of placeLayer.keys()) drop(slot);
      for (const slot of resolved.layer.keys()) drop(slot);
      placeLayer = resolved.layer;
      placed = resolved.kept;
    });
  }

  function editList() {
    const out = [];
    for (const [slot, m] of editLayer) {
      const [cx, cy, cz] = posOfSlot(slot);
      for (const [li, idx] of m) out.push({ pos: [cx * CHUNK + (li & 15), cy * CHUNK + (li >> 8), cz * CHUNK + ((li >> 4) & 15)], blockId: list[idx].id });
    }
    return out.sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  }

  const anchors = () => placed.map((a) => ({ ...a, pos: [...a.pos] }));

  function meshInput(chunkPos, jobId) {
    const [cx, cy, cz] = chunkPos;
    const out = new Uint16Array(MESH_CELLS), light = new Uint8Array(MESH_CELLS);
    const x0 = cx * CHUNK - 1, y0 = cy * CHUNK - 1, z0 = cz * CHUNK - 1;
    const colTop = new Int32Array(MESH * MESH);
    for (let z = 0; z < MESH; z++) for (let x = 0; x < MESH; x++) colTop[x + MESH * z] = top(x0 + x, z0 + z);
    let i = 0;
    for (let y = 0; y < MESH; y++) {
      const wy = y0 + y;
      for (let z = 0; z < MESH; z++) {
        const wz = z0 + z;
        for (let x = 0; x < MESH; x++, i++) {
          out[i] = getIndex(x0 + x, wy, wz);
          light[i] = wy > colTop[x + MESH * z] ? SKY : 0;
        }
      }
    }
    return { chunkPos: [cx, cy, cz], jobId, blocks: out, light };
  }

  // Anfangsstand: Orte und Änderungen aus dem Zwischenstand, ohne Rückgabe betroffener Teilstücke.
  {
    const resolved = resolvePlaces(places);
    placeLayer = resolved.layer;
    placed = resolved.kept;
    writeEdits(checkEdits(edits));
  }

  return {
    meta, blocks, bounds: meta.bounds,
    getIndex,
    getBlock: (x, y, z) => list[getIndex(x, y, z)].id,
    inBounds: inside,
    applyChanges,
    setPlaces,
    edits: editList,
    anchors,
    meshInput,
    skyTop: (x, z) => { const t = top(x, z); return t === NONE ? null : t; },
    stats: () => ({ cached: lru.size, generated, cache: limit, edits: [...editLayer.values()].reduce((n, m) => n + m.size, 0), placeCells: [...placeLayer.values()].reduce((n, m) => n + m.size, 0) }),
  };
}
