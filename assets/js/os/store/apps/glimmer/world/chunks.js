// chunks.js — Glimmertal: Blockwelt aus Generator, Ortsauflagen und Spieleränderungen mit Licht (Paket W, technik.md 3, 8.3, 9.3)
//
// Rein: importiert nur coords.js, terrain.js und light.js. Läuft im Browser, im Worker und in Node.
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
//   world.applyChanges(edits) → [[cx,cy,cz]…]      prüft alle Einträge vor dem Anwenden; genau die Teilstücke, deren
//                                                  Mesh-Feld (mit Rand) einen geänderten Block oder ein geändertes Licht enthält
//   world.setPlaces(places) → [[cx,cy,cz]…]        ersetzt alle Ortsauflagen; betroffene Teilstücke wie applyChanges
//   world.edits()           → [{ pos, blockId }…]  letzte Änderung je Position, sortiert nach y, z, x
//   world.anchors()         → [{ placeId, id, kind, pos }…]   Weltkoordinaten, in Platzierungsreihenfolge
//   world.inPlace(id,x,y,z) → boolean              Zelle liegt im Quader (origin, size) der Ortsauflage id
//   world.meshInput([cx,cy,cz], jobId) → { chunkPos, jobId, blocks: Uint16Array(5832), light: Uint8Array(5832) }
//   world.lightAt(x,y,z)    → { sky: 0…15, local: 0…15 }
//   world.skyTop(x,z)       → oberste lichtundurchlässige Zelle der Spalte oder null
//   world.stats()           → { cached, generated, cache, edits, placeCells }
//   world.meta, world.blocks, world.bounds
//
// Abfragereihenfolge je Zelle: Spieleränderung → Ort (spätere vor früheren) → Generator. Eine ausdrückliche
// Luftzelle im Ort räumt den Untergrund frei, eine fehlende Zelle lässt ihn stehen. Änderungen und Orte liegen
// dauerhaft als Auflagen je Teilstück vor. Nur das zusammengesetzte Ergebnis wird verdrängt und bei Bedarf neu gebaut.
//
// Licht (technik.md 9.3, Verfahren in light.js): Jedes Feld wird aus den Blöcken im Umkreis von RANGE und den
// Spaltenhöhen neu bestimmt, nie aus früheren Feldern. Ladereihenfolge, Verdrängung und Reihenfolge der Änderungen
// ändern es daher nicht, und der Rand eines Felds gleicht dem Inneren des Nachbarn. Die Spaltenhöhen bleiben im
// Speicher (2 Byte je Spalte), leuchtende Blöcke aus Orten und Änderungen stehen in einem Verzeichnis je Teilstück,
// damit der schnelle Weg (keine verdeckte durchlässige Zelle, keine Quelle in Reichweite) ohne Suche entscheidet.
// Generator 0 und 1 erzeugen keine leuchtenden Blöcke. Generator 2 und 3 (7W) legen Glimmererz in Höhlen: terrain.generatedGlow nennt
// je Teilstück die möglichen Stellen samt Reichweite, ohne das Teilstück zu erzeugen; emitterNear fragt sie zusätzlich ab
// (zu oft wahr ist erlaubt, etwa wenn eine Spieleränderung das Erz abgebaut hat). Außerhalb der Grenzen liegt Luft mit
// Himmelslicht 15.
// Änderungen: Blöcke und Spaltenhöhen vorher merken, ändern, dann das Licht im Umkreis RANGE um jede geänderte Zelle
// und jeden Spaltenabschnitt mit verändertem Himmelszugang vorher und nachher rechnen und Zelle für Zelle vergleichen.

import { CHUNK, MESH, MESH_CELLS, chunkOf, chunkRange, localIndex } from './coords.js';
import { generateChunk, generatedGlow, isWild } from './terrain.js';
import { RANGE, NO_TOP, createLight, lightTables } from './light.js';

const NONE = NO_TOP;       // Spalte ohne lichtundurchlässige Zelle
const UNKNOWN = 32767;     // Spaltenwert noch nicht berechnet
const PIECE = 48;          // größte Kantenlänge eines Vergleichsquaders (begrenzt den Arbeitsspeicher)

export function createWorld({ meta, places = [], blocks, edits = [], cache = 1024 }) {
  const { min, max } = meta.bounds;
  const [minX, minY, minZ] = min, [maxX, maxY, maxZ] = max;
  const [gx0, gy0, gz0] = chunkOf(minX, minY, minZ);
  const [gx1, gy1, gz1] = chunkOf(maxX - 1, maxY - 1, maxZ - 1);
  const nx = gx1 - gx0 + 1, ny = gy1 - gy0 + 1, nz = gz1 - gz0 + 1;
  if (!(nx > 0 && ny > 0 && nz > 0)) throw new Error('Weltgrenzen leer');
  const limit = Math.max(1, cache | 0);
  const list = blocks.list;
  const { pass: PASS, glow: GLOW } = lightTables(blocks);
  const W = maxX - minX, D = maxZ - minZ;

  const slotOf = (cx, cy, cz) => {
    const ix = cx - gx0, iy = cy - gy0, iz = cz - gz0;
    return ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz ? -1 : ix + nx * (iz + nz * iy);
  };
  const posOfSlot = (slot) => [gx0 + (slot % nx), gy0 + Math.floor(slot / (nx * nz)), gz0 + (Math.floor(slot / nx) % nz)];
  const inside = (x, y, z) => x >= minX && x < maxX && y >= minY && y < maxY && z >= minZ && z < maxZ;
  const cellKey = (x, y, z) => (x - minX) + W * ((z - minZ) + D * (y - minY));
  const colKey = (x, z) => (x - minX) + W * (z - minZ);

  // Auflagen je Teilstück: Map(slot → Map(lokaler Index → Laufzeitindex)).
  let placeLayer = new Map();
  const editLayer = new Map();
  let placed = [];          // Anker in Weltkoordinaten, beim Platzieren festgehalten
  let boxes = [];           // Quader der Orte: { id, origin, size }
  // Wirksame leuchtende Blöcke aus Orten und Änderungen: Map(slot → Map(lokaler Index → Leuchtstärke)).
  let glowLayer = new Map();

  // Zusammengesetzte Teilstücke mit Verdrängung (Map hält die Benutzungsreihenfolge).
  const composed = new Array(nx * ny * nz).fill(null);
  const lru = new Map();
  let lastSlot = -1, lastArr = null, generated = 0;

  // Spaltenhöhen für das Himmelslicht, je Teilstückspalte 16×16 Werte.
  const tops = new Array(nx * nz).fill(null);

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

  /**
   * Blöcke eines Quaders nach out[off + x + ox·(z + oz·y)] kopieren, je Teilstück ein Zugriff. Außerhalb der
   * Teilstücke bleibt out unberührt (Aufrufer füllt mit Luft vor); Zellen außerhalb der Grenzen sind im Teilstück Luft.
   */
  function readBox(x0, y0, z0, sx, sy, sz, out, ox = sx, oz = sz, off = 0) {
    const x1 = x0 + sx - 1, y1 = y0 + sy - 1, z1 = z0 + sz - 1;
    for (let cy = y0 >> 4; cy <= y1 >> 4; cy++) for (let cz = z0 >> 4; cz <= z1 >> 4; cz++) for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) {
      const slot = slotOf(cx, cy, cz);
      if (slot < 0) continue;
      const arr = chunkAt(slot);
      const ax0 = Math.max(x0, cx * CHUNK), ax1 = Math.min(x1, cx * CHUNK + 15);
      const ay0 = Math.max(y0, cy * CHUNK), ay1 = Math.min(y1, cy * CHUNK + 15);
      const az0 = Math.max(z0, cz * CHUNK), az1 = Math.min(z1, cz * CHUNK + 15);
      const len = ax1 - ax0 + 1;
      for (let y = ay0; y <= ay1; y++) for (let z = az0; z <= az1; z++) {
        const s = (ax0 & 15) + CHUNK * ((z & 15) + CHUNK * (y & 15));
        const d = off + (ax0 - x0) + ox * ((z - z0) + oz * (y - y0));
        for (let k = 0; k < len; k++) out[d + k] = arr[s + k];
      }
    }
  }

  function columnTops(x, z) {
    const c = ((x >> 4) - gx0) + nx * ((z >> 4) - gz0);
    return tops[c] || (tops[c] = new Int16Array(CHUNK * CHUNK).fill(UNKNOWN));
  }

  /** Oberste lichtundurchlässige Zelle oder NONE; außerhalb der Grenzen NONE. */
  function top(x, z) {
    if (x < minX || x >= maxX || z < minZ || z >= maxZ) return NONE;
    const t = columnTops(x, z), i = (x & 15) + CHUNK * (z & 15);
    if (t[i] !== UNKNOWN) return t[i];
    let y = maxY - 1;
    while (y >= minY && PASS[getIndex(x, y, z)]) y--;
    return (t[i] = y >= minY ? y : NONE);
  }

  // 7W: mögliche Leuchtblöcke des Generators je Teilstück (reine Abfrage, beliebig oft neu berechenbar)
  const genGlow = isWild(meta.generator) ? new Map() : null;
  function generatorNear(x0, y0, z0, x1, y1, z1) {
    for (let cy = (y0 - RANGE) >> 4; cy <= (y1 + RANGE) >> 4; cy++) for (let cz = (z0 - RANGE) >> 4; cz <= (z1 + RANGE) >> 4; cz++) {
      for (let cx = (x0 - RANGE) >> 4; cx <= (x1 + RANGE) >> 4; cx++) {
        const slot = slotOf(cx, cy, cz);
        if (slot < 0) continue;
        let spots = genGlow.get(slot);
        if (!spots) { spots = generatedGlow(meta, [cx, cy, cz]); genGlow.set(slot, spots); }
        for (const [x, y, z, g] of spots) if (Math.max(x0 - x, x - x1, y0 - y, y - y1, z0 - z, z - z1) < g) return true;
      }
    }
    return false;
  }

  /** Liegt ein leuchtender Block aus Orten, Änderungen oder dem Generator so nah, dass er den Quader erreicht? */
  function emitterNear(x0, y0, z0, x1, y1, z1) {
    if (genGlow && generatorNear(x0, y0, z0, x1, y1, z1)) return true;
    if (!glowLayer.size) return false;
    for (let cy = (y0 - RANGE) >> 4; cy <= (y1 + RANGE) >> 4; cy++) for (let cz = (z0 - RANGE) >> 4; cz <= (z1 + RANGE) >> 4; cz++) {
      for (let cx = (x0 - RANGE) >> 4; cx <= (x1 + RANGE) >> 4; cx++) {
        const m = glowLayer.get(slotOf(cx, cy, cz));
        if (!m) continue;
        for (const [li, g] of m) {
          const x = cx * CHUNK + (li & 15), y = cy * CHUNK + (li >> 8), z = cz * CHUNK + ((li >> 4) & 15);
          if (Math.max(x0 - x, x - x1, y0 - y, y - y1, z0 - z, z - z1) < g) return true;
        }
      }
    }
    return false;
  }

  const now = { readBox, top, emitterNear };
  const solver = createLight(blocks, minY);

  function setGlow(slot, li, idx) {
    const g = GLOW[idx];
    let m = glowLayer.get(slot);
    if (g) {
      if (!m) glowLayer.set(slot, (m = new Map()));
      m.set(li, g);
    } else if (m) {
      m.delete(li);
      if (!m.size) glowLayer.delete(slot);
    }
  }

  /** Verzeichnis der Leuchtblöcke aus den Auflagen neu aufbauen (Änderung vor Ort). */
  function rebuildGlow() {
    glowLayer = new Map();
    for (const [slot, m] of placeLayer) {
      const e = editLayer.get(slot);
      for (const [li, v] of m) if (GLOW[v] && !e?.has(li)) setGlow(slot, li, v);
    }
    for (const [slot, m] of editLayer) for (const [li, v] of m) if (GLOW[v]) setGlow(slot, li, v);
  }

  function resolvePlaces(list) {
    const layer = new Map();
    const cells = [];
    const kept = [];
    const spans = [];
    for (let n = 0; n < list.length; n++) {
      const { origin, place } = list[n];
      if (!Array.isArray(origin) || origin.length !== 3 || !origin.every(Number.isInteger)) throw new Error(`places[${n}].origin ungültig`);
      if (place.size) spans.push({ id: place.id, origin: [...origin], size: [...place.size] });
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
    return { layer, cells, kept, spans };
  }

  /** Quader [x0,y0,z0, x1,y1,z1] (einschließlich) in Stücke von höchstens PIECE Zellen je Achse teilen. */
  function* pieces([x0, y0, z0, x1, y1, z1]) {
    for (let y = y0; y <= y1; y += PIECE) for (let z = z0; z <= z1; z += PIECE) for (let x = x0; x <= x1; x += PIECE) {
      yield [x, y, z, Math.min(x1, x + PIECE - 1), Math.min(y1, y + PIECE - 1), Math.min(z1, z + PIECE - 1)];
    }
  }

  /** Überlappende oder anstoßende Quader zusammenfassen, bis keine mehr überlappen. */
  function merge(boxes) {
    const out = [...boxes];
    for (let again = true; again;) {
      again = false;
      for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length; j++) {
        const a = out[i], b = out[j];
        if (a[0] > b[3] + 1 || b[0] > a[3] + 1 || a[1] > b[4] + 1 || b[1] > a[4] + 1 || a[2] > b[5] + 1 || b[2] > a[5] + 1) continue;
        out[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3]), Math.max(a[4], b[4]), Math.max(a[5], b[5])];
        out.splice(j, 1);
        again = true;
        break;
      }
    }
    return out;
  }

  /**
   * Gemeinsamer Ablauf für Änderungen an den Zellen `cells` (Kandidaten, Doppelte erlaubt): Blöcke und Spaltenhöhen
   * vorher merken, ändern, Licht im Umkreis vorher und nachher vergleichen (siehe Kopfkommentar).
   * Betroffen sind genau die Teilstücke, deren Mesh-Feld eine geänderte Zelle oder geändertes Licht enthält.
   */
  function mutate(cells, change) {
    const old = new Map();
    const cols = new Map();
    for (const [x, y, z] of cells) {
      const k = cellKey(x, y, z);
      if (old.has(k)) continue;
      old.set(k, [x, y, z, getIndex(x, y, z)]);
      const c = colKey(x, z);
      if (!cols.has(c)) cols.set(c, [x, z, top(x, z)]);
    }
    change();
    for (const [x, z] of cols.values()) columnTops(x, z)[(x & 15) + CHUNK * (z & 15)] = UNKNOWN;

    const hit = new Set();
    const touch = (x, y, z) => {
      const [ax, bx] = chunkRange(x, x), [ay, by] = chunkRange(y, y), [az, bz] = chunkRange(z, z);
      for (let cy = ay; cy <= by; cy++) for (let cz = az; cz <= bz; cz++) for (let cx = ax; cx <= bx; cx++) {
        const slot = slotOf(cx, cy, cz);
        if (slot >= 0) hit.add(slot);
      }
    };
    // Keime je Teilstück als umfassender Quader: geänderte Zellen und Spaltenabschnitte mit neuem Himmelszugang.
    const seeds = new Map();
    const seed = (x0, y0, z0, x1, y1, z1) => {
      const s = slotOf(x0 >> 4, y0 >> 4, z0 >> 4), b = seeds.get(s);
      if (!b) { seeds.set(s, [x0, y0, z0, x1, y1, z1]); return; }
      b[0] = Math.min(b[0], x0); b[1] = Math.min(b[1], y0); b[2] = Math.min(b[2], z0);
      b[3] = Math.max(b[3], x1); b[4] = Math.max(b[4], y1); b[5] = Math.max(b[5], z1);
    };
    const undo = [];
    for (const entry of old.values()) {
      const [x, y, z, was] = entry;
      if (getIndex(x, y, z) === was) continue;
      undo.push(entry);
      touch(x, y, z);
      seed(x, y, z, x, y, z);
    }
    if (!undo.length) return [];
    const before = new Map();
    for (const [c, [x, z, was]] of cols) {
      const is = top(x, z);
      if (is === was) continue;
      before.set(c, was);
      seed(x, Math.max(Math.min(was, is) + 1, minY), z, x, Math.max(was, is), z);
    }

    // Sicht auf den Stand vor der Änderung: alte Blöcke, alte Spaltenhöhen, alte Lichtquellen zusätzlich.
    const lamps = undo.filter((u) => GLOW[u[3]]);
    const then = {
      readBox(x0, y0, z0, sx, sy, sz, out, ox = sx, oz = sz, off = 0) {
        readBox(x0, y0, z0, sx, sy, sz, out, ox, oz, off);
        for (const [x, y, z, was] of undo) {
          const dx = x - x0, dy = y - y0, dz = z - z0;
          if (dx >= 0 && dy >= 0 && dz >= 0 && dx < sx && dy < sy && dz < sz) out[off + dx + ox * (dz + oz * dy)] = was;
        }
      },
      top(x, z) {
        if (x < minX || x >= maxX || z < minZ || z >= maxZ) return NONE;
        const was = before.get(colKey(x, z));
        return was === undefined ? top(x, z) : was;
      },
      emitterNear(x0, y0, z0, x1, y1, z1) {
        if (emitterNear(x0, y0, z0, x1, y1, z1)) return true;
        for (const [x, y, z, was] of lamps) if (Math.max(x0 - x, x - x1, y0 - y, y - y1, z0 - z, z - z1) < GLOW[was]) return true;
        return false;
      },
    };

    const grown = [...seeds.values()].map((b) => [b[0] - RANGE, b[1] - RANGE, b[2] - RANGE, b[3] + RANGE, b[4] + RANGE, b[5] + RANGE]);
    for (const area of merge(grown)) {
      for (const [x0, y0, z0, x1, y1, z1] of pieces(area)) {
        const sx = x1 - x0 + 1, sy = y1 - y0 + 1, sz = z1 - z0 + 1;
        const a = solver.box(then, x0, y0, z0, sx, sy, sz);
        const b = solver.box(now, x0, y0, z0, sx, sy, sz);
        for (let i = 0; i < a.length; i++) {
          if (a[i] === b[i]) continue;
          const x = i % sx, z = Math.floor(i / sx) % sz, y = Math.floor(i / (sx * sz));
          touch(x0 + x, y0 + y, z0 + z);
        }
      }
    }
    return [...hit].sort((p, q) => p - q).map(posOfSlot);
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
      setGlow(slot, li, idx);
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
      boxes = resolved.spans;
      rebuildGlow();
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
  const inPlace = (id, ...pos) => boxes.some((b) => b.id === id && pos.every((v, i) => v >= b.origin[i] && v < b.origin[i] + b.size[i]));

  function meshInput(chunkPos, jobId) {
    const [cx, cy, cz] = chunkPos;
    const x0 = cx * CHUNK - 1, y0 = cy * CHUNK - 1, z0 = cz * CHUNK - 1;
    const out = new Uint16Array(MESH_CELLS);
    readBox(x0, y0, z0, MESH, MESH, MESH, out);
    const light = solver.box(now, x0, y0, z0, MESH, MESH, MESH, out);
    return { chunkPos: [cx, cy, cz], jobId, blocks: out, light };
  }

  function lightAt(x, y, z) {
    const v = solver.box(now, x, y, z, 1, 1, 1)[0];
    return { sky: v >> 4, local: v & 15 };
  }

  // Anfangsstand: Orte und Änderungen aus dem Zwischenstand, ohne Rückgabe betroffener Teilstücke.
  {
    const resolved = resolvePlaces(places);
    placeLayer = resolved.layer;
    placed = resolved.kept;
    boxes = resolved.spans;
    writeEdits(checkEdits(edits));
    rebuildGlow();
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
    inPlace,
    meshInput,
    lightAt,
    skyTop: (x, z) => { const t = top(x, z); return t === NONE ? null : t; },
    stats: () => ({ cached: lru.size, generated, cache: limit, edits: [...editLayer.values()].reduce((n, m) => n + m.size, 0), placeCells: [...placeLayer.values()].reduce((n, m) => n + m.size, 0) }),
  };
}
