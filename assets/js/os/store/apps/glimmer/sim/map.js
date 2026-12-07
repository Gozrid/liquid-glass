// map.js — Glimmertal: Karte des Tals und Leuchten der Steinhälften (technik.md 16.9). Eigentümer: Karte und Geschichte (7M).
// Rein: kein DOM, kein Zufall, keine Wanduhr. Läuft auf der Gastgeberin, im Gast und in Node.
//
// Gemeinsamer Zustand (Datensätze, reisen mit Delta, Spielstand und Export)
//   mapSeen.main = { cell: 8, ground: Bits, sky?: Bits, places?: true }
//     Besuchte Flächen in Kartenzellen von MAP_CELL × MAP_CELL Säulen (192 × 192 Blöcke → 24 × 24 = 576 Zellen, 72 Byte).
//     Bits: Base64url ohne Auffüllung, Zelle i = Spalte + Zeilen · Spaltenzahl, Bit i & 7 im Byte i >> 3. ground ist das Tal,
//     sky die Himmelsinseln (Zellen über SKY_PLACES). places: Pims Schatzkarte hat die Umgebung aller Orte schon eingetragen.
//   mapMark[id] = { id: 'm' + Revision, pos: [x, y, z], name, by, tick }   eigene Markierung, höchstens markLimit(records)
//
// Jedes Gerät selbst (abgeleitet, nie gespeichert): das Kartenbild aus Welt, besuchten Flächen und Freischaltungen.
//
// createMapSystem({ places }) → System { id: 'map', run(ctx) }   nur Gastgeberin, nach tradeSystem
//   Deckt um jede Figur MAP_REVEAL Blöcke auf (Ebene der Figur: sky über einem Himmelsort, sonst ground). Ohne Datensatz
//   (ältere Welt) zuerst die Saat aus mapSeedOf. Mit Pims Schatzkarte einmalig alle Ortsflächen. Eine Gruppe nur bei neuen Bits.
// mapRules = { 'map.mark', 'map.rename', 'map.unmark' }
//   map.mark { pos, name }     invalid (Felder, pos keine ganze Zelle, name leer, zu lang oder mit Steuerzeichen)
//                              · out_of_bounds · too_many (markLimit) → mapMark['m' + (rev + 1)]
//   map.rename { id, name }    invalid · nothing_there · not_needed (gleicher Name) → mapMark[id].name
//   map.unmark { id }          invalid · nothing_there → mapMark[id] entfällt
//   Keine Reichweite: Markierungen setzt man auf der Karte. Wiederholte Aktions-ID verwirft die Simulation (lastActions).
// mapMarks(records) → [{ …Markierung, n }]          nach Anlage sortiert, n = laufende Nummer ab 1
// cleanMarkName(name) → String | null               Rand entfernt, 1 bis MARK_NAME Zeichen, keine Steuerzeichen
// mapGrid(bounds, cell = MAP_CELL) → { x0, z0, w, d, cols, rows, cells, bytes, cell }   (andere Zellgrößen nur für Messungen)
// seenOf(records, grid) → { ground: Uint8Array, sky: Uint8Array, places }   fehlende Datensätze: alles verhüllt
// isSeen(bits, grid, x, z) → boolean · reveal(bits, grid, x, z, radius) → Anzahl neuer Zellen · revealBox(bits, grid, x0, z0, x1, z1)
// encodeBits(bytes) → String · decodeBits(text, bytes) → Uint8Array (falsche Länge: leer)
// skyBoxesOf(places) → [{ x0, z0, x1, z1, y }]      Himmelsflächen (x1, z1 ausschließlich), y: unterste Zelle der Inseln
// layerAt(skyBoxes, pos) → 'sky' | 'ground'
// mapSeedOf({ records, actors, places, edits, grid, skyBoxes }) → { ground, sky }   Saat für ältere Welten: Hof, Dorf und
//   Probestollen, jedes Gebiet mit begonnenem Kapitel, die Ballonwiese ab begonnenem Finale, die Inseln ab dem Aufstieg,
//   der Umkreis jeder Spieleränderung (4 Blöcke) und beider Figuren.
// createMapSurface(world, { places }) → Oberfläche je Säule für das Kartenbild
//   { w, d, x0, z0, tiles: [cols, rows] (TILE × TILE Säulen), ready: Uint8Array, fillTile(tx, tz), invalidate(blocks?),
//     top: Uint16Array (Laufzeitindex, 0 = nichts), topY: Int16Array, depth: Uint8Array (Wasser), skyTop, skyY }
// mapPixels(surface, seen, grid, { blocks, contours, out?, rows? }) → Uint8ClampedArray (w · d · 4, RGBA, Zeile = z)
//   out: vorhandener Puffer, rows: [z0, z1) nur diese Zeilen (Bild in Scheiben, ohne Ruckeln). Ein Pixel hängt von Nachbarn
//   bis zu zwei Säulen weit ab (Schattierung, Nebelrand, Inselschatten): nach einer neuen Kachel ihre Zeilen ± MAP_HALO.
//   Geländefarbe aus der Blocktabelle, Höhenstufen und Schattierung von Nordwest, Wassertiefe, Inseln mit dunklem Rand über
//   dem Tal, verhüllte Zellen in Nebelgrün mit gerastertem Rand, noch nicht gerechnete Kacheln heller. Gleiche Eingaben,
//   gleiche Bytes (nur Ganzzahl- und IEEE-Grundrechenarten).
// stoneGlow({ distance, story }) → 0…1               Leuchten einer Steinhälfte: 1 bis GLOW_NEAR Blöcke, fällt bis GLOW_FAR auf 0,
//   ohne Ort der Geschichte höchstens GLOW_PLAIN. Fällt nie mit kleinerem Abstand. storyPlace(placeId) → boolean (STORY_PLACES).

import { hasFields, isCell } from './building.js';
import { markLimit, friendHelps } from './village.js';

export const MAP_CELL = 8;
export const MAP_REVEAL = 10;
export const MARK_NAME = 24;
export const TILE = 16;
export const MAP_HALO = 2;
/** Orte mit Inseln über dem Tal: Abstand der untersten Inselzelle zum Ursprung des Orts (himmelsinseln: Inseln ab y 34). */
export const SKY_PLACES = Object.freeze({ himmelsinseln: 21 });
/** Orte der Geschichte für das Leuchten der Steinhälften. */
export const STORY_PLACES = Object.freeze(['altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'himmelsinseln', 'stollen']);
export const GLOW_NEAR = 3;
export const GLOW_FAR = 24;
export const GLOW_PLAIN = 0.6;
const HOME_PLACES = ['weidenhang', 'lindhain', 'stollen'];
const EDIT_REVEAL = 4;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

// ---------------------------------------------------------------------------
// Bits
// ---------------------------------------------------------------------------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64_INDEX = Object.fromEntries([...B64].map((c, i) => [c, i]));

export function encodeBits(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const chars = i + 2 < bytes.length ? 4 : i + 1 < bytes.length ? 3 : 2;
    for (let k = 0; k < chars; k++) out += B64[(n >> (18 - 6 * k)) & 63];
  }
  return out;
}

export function decodeBits(text, bytes) {
  const out = new Uint8Array(bytes);
  if (typeof text !== 'string' || text.length !== Math.ceil(bytes * 4 / 3)) return out;
  for (let i = 0, o = 0; i < text.length; i += 4) {
    let n = 0;
    for (let k = 0; k < 4; k++) {
      const v = i + k < text.length ? B64_INDEX[text[i + k]] : 0;
      if (v === undefined) return new Uint8Array(bytes);
      n = (n << 6) | v;
    }
    for (let k = 0; k < 3 && o < bytes; k++) out[o++] = (n >> (16 - 8 * k)) & 255;
  }
  return out;
}

export function mapGrid(bounds, cell = MAP_CELL) {
  const [x0, , z0] = bounds.min;
  const [x1, , z1] = bounds.max;
  const w = x1 - x0, d = z1 - z0;
  const cols = Math.ceil(w / cell), rows = Math.ceil(d / cell);
  return Object.freeze({ x0, z0, w, d, cols, rows, cells: cols * rows, bytes: Math.ceil(cols * rows / 8), cell });
}

const cellOf = (grid, x, z) => {
  const cx = Math.floor((x - grid.x0) / grid.cell), cz = Math.floor((z - grid.z0) / grid.cell);
  return cx < 0 || cz < 0 || cx >= grid.cols || cz >= grid.rows ? -1 : cx + cz * grid.cols;
};
const getBit = (bits, i) => i >= 0 && (bits[i >> 3] >> (i & 7)) & 1;
const setBit = (bits, i) => {
  if (i < 0 || getBit(bits, i)) return 0;
  bits[i >> 3] |= 1 << (i & 7);
  return 1;
};

export const isSeen = (bits, grid, x, z) => Boolean(getBit(bits, cellOf(grid, Math.floor(x), Math.floor(z))));

/** Alle Zellen, deren nächster Punkt höchstens radius Blöcke von (x, z) entfernt liegt. */
export function reveal(bits, grid, x, z, radius) {
  let added = 0;
  const cx0 = Math.max(0, Math.floor((x - radius - grid.x0) / grid.cell)), cx1 = Math.min(grid.cols - 1, Math.floor((x + radius - grid.x0) / grid.cell));
  const cz0 = Math.max(0, Math.floor((z - radius - grid.z0) / grid.cell)), cz1 = Math.min(grid.rows - 1, Math.floor((z + radius - grid.z0) / grid.cell));
  for (let cz = cz0; cz <= cz1; cz++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const lx = grid.x0 + cx * grid.cell, lz = grid.z0 + cz * grid.cell;
      const dx = Math.max(lx - x, 0, x - (lx + grid.cell)), dz = Math.max(lz - z, 0, z - (lz + grid.cell));
      if (dx * dx + dz * dz <= radius * radius) added += setBit(bits, cx + cz * grid.cols);
    }
  }
  return added;
}

/** Zellen, die das Rechteck [x0, x1) × [z0, z1) berühren. */
export function revealBox(bits, grid, x0, z0, x1, z1) {
  let added = 0;
  const cx0 = Math.max(0, Math.floor((x0 - grid.x0) / grid.cell)), cx1 = Math.min(grid.cols - 1, Math.floor((x1 - 1 - grid.x0) / grid.cell));
  const cz0 = Math.max(0, Math.floor((z0 - grid.z0) / grid.cell)), cz1 = Math.min(grid.rows - 1, Math.floor((z1 - 1 - grid.z0) / grid.cell));
  for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) added += setBit(bits, cx + cz * grid.cols);
  return added;
}

export function seenOf(records, grid) {
  const saved = records?.mapSeen?.main;
  const ok = saved && saved.cell === MAP_CELL;
  return {
    ground: decodeBits(ok ? saved.ground : null, grid.bytes),
    sky: decodeBits(ok ? saved.sky : null, grid.bytes),
    places: Boolean(ok && saved.places),
  };
}

const anyBit = (bits) => bits.some((b) => b !== 0);
function seenRecord(seen) {
  const value = { cell: MAP_CELL, ground: encodeBits(seen.ground) };
  if (seen.places) value.places = true;
  if (anyBit(seen.sky)) value.sky = encodeBits(seen.sky);
  return { collection: 'mapSeen', id: 'main', value };
}

// ---------------------------------------------------------------------------
// Ebenen und Saat
// ---------------------------------------------------------------------------
export function skyBoxesOf(places) {
  return (places ?? []).flatMap(({ origin, place }) => (Object.hasOwn(SKY_PLACES, place?.id) && Array.isArray(origin)
    ? [{ x0: origin[0], z0: origin[2], x1: origin[0] + place.size[0], z1: origin[2] + place.size[2], y: origin[1] + SKY_PLACES[place.id] }] : []));
}

const skyBoxAt = (boxes, x, z) => boxes.find((b) => x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1) ?? null;
export function layerAt(boxes, pos) {
  const box = skyBoxAt(boxes, Math.floor(pos[0]), Math.floor(pos[2]));
  return box && pos[1] >= box.y ? 'sky' : 'ground';
}

const doneOf = (records, id) => (Array.isArray(records?.story?.[id]?.done) ? records.story[id].done : []);

export function mapSeedOf({ records = {}, actors = {}, places = [], edits = [], grid, skyBoxes = skyBoxesOf(places) }) {
  const seen = { ground: new Uint8Array(grid.bytes), sky: new Uint8Array(grid.bytes) };
  for (const { origin, place } of places) {
    const id = place?.id;
    const box = [origin[0], origin[2], origin[0] + place.size[0], origin[2] + place.size[2]];
    if (HOME_PLACES.includes(id) || (id !== 'himmelsinseln' && doneOf(records, id).length)) revealBox(seen.ground, grid, ...box);
    if (id === 'himmelsinseln') {
      if (doneOf(records, 'finale').length) revealBox(seen.ground, grid, ...box);
      if (doneOf(records, 'finale').includes('aufstieg')) revealBox(seen.sky, grid, ...box);
    }
  }
  for (const { pos } of edits) reveal(seen[layerAt(skyBoxes, pos)], grid, pos[0] + 0.5, pos[2] + 0.5, EDIT_REVEAL);
  for (const id of Object.keys(actors).sort()) {
    const pos = actors[id]?.pos;
    if (Array.isArray(pos)) reveal(seen[layerAt(skyBoxes, pos)], grid, pos[0], pos[2], MAP_REVEAL);
  }
  return seen;
}

/** Besuchte Flächen auf der Gastgeberin fortschreiben. Merkt sich den letzten Stand, damit ein Schritt ohne Neues billig bleibt. */
export function createMapSystem({ places = [] } = {}) {
  const skyBoxes = skyBoxesOf(places);
  let memo = { text: null, seen: null, key: '' };
  return Object.freeze({
    id: 'map',
    run(ctx) {
      const { world, state } = ctx;
      const grid = mapGrid(world.bounds);
      const records = state.records ?? {};
      const saved = records.mapSeen?.main ?? null;
      const text = saved ? JSON.stringify(saved) : null;
      const actors = Object.keys(state.actors ?? {}).sort().map((id) => state.actors[id].pos);
      const reveals = friendHelps(records, 'reveal').length > 0;
      const key = `${text}|${reveals}|${actors.map((p) => `${layerAt(skyBoxes, p)}:${cellOf(grid, Math.floor(p[0]), Math.floor(p[2]))}`).join('|')}`;
      if (saved && key === memo.key) return null;
      let seen;
      let added = 0;
      if (saved && saved.cell === MAP_CELL) {
        seen = memo.text === text ? { ground: memo.seen.ground.slice(), sky: memo.seen.sky.slice(), places: memo.seen.places } : seenOf(records, grid);
      } else {
        seen = { ...mapSeedOf({ records, actors: state.actors, places, edits: world.edits(), grid, skyBoxes }), places: false };
        added = 1;
      }
      if (reveals && !seen.places) {
        for (const { origin, place } of places) {
          const box = [origin[0], origin[2], origin[0] + place.size[0], origin[2] + place.size[2]];
          revealBox(seen.ground, grid, ...box);
          if (Object.hasOwn(SKY_PLACES, place.id)) revealBox(seen.sky, grid, ...box);
        }
        seen.places = true;
        added += 1;
      }
      for (const pos of actors) added += reveal(seen[layerAt(skyBoxes, pos)], grid, pos[0], pos[2], MAP_REVEAL);
      memo = { text, seen, key };
      if (!added) return null;
      const out = seenRecord(seen);
      memo = { text: JSON.stringify(out.value), seen, key: '' };
      return { records: [out] };
    },
  });
}

// ---------------------------------------------------------------------------
// Markierungen
// ---------------------------------------------------------------------------
export function cleanMarkName(name) {
  if (typeof name !== 'string' || CONTROL.test(name)) return null;
  const out = name.trim();
  return out.length >= 1 && [...out].length <= MARK_NAME ? out : null;
}

const marksOf = (records) => (records?.mapMark && typeof records.mapMark === 'object' ? records.mapMark : {});
const markNumber = (id) => Number(String(id).slice(1)) || 0;

export function mapMarks(records) {
  return Object.values(marksOf(records)).filter((m) => m && Array.isArray(m.pos))
    .sort((a, b) => markNumber(a.id) - markNumber(b.id) || (a.id < b.id ? -1 : 1))
    .map((m, i) => ({ ...m, pos: [...m.pos], n: i + 1 }));
}

const INVALID = Object.freeze({ reject: 'invalid' });
const markRecord = (id, value) => ({ collection: 'mapMark', id, value });

export const mapRules = Object.freeze({
  'map.mark'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['pos', 'name']) || !isCell(payload.pos)) return INVALID;
    const name = cleanMarkName(payload.name);
    if (!name) return INVALID;
    if (!ctx.world.inBounds(...payload.pos)) return { reject: 'out_of_bounds' };
    if (Object.keys(marksOf(ctx.state.records)).length >= markLimit(ctx.state.records)) return { reject: 'too_many' };
    const id = `m${ctx.state.rev + 1}`;
    return { records: [markRecord(id, { id, pos: [...payload.pos], name, by: actorId, tick: ctx.state.clock.tick })] };
  },
  'map.rename'(ctx, { payload }) {
    if (!hasFields(payload, ['id', 'name']) || typeof payload.id !== 'string') return INVALID;
    const name = cleanMarkName(payload.name);
    if (!name) return INVALID;
    const marks = marksOf(ctx.state.records);
    if (!Object.hasOwn(marks, payload.id)) return { reject: 'nothing_there' };
    if (marks[payload.id].name === name) return { reject: 'not_needed' };
    return { records: [markRecord(payload.id, { ...marks[payload.id], name })] };
  },
  'map.unmark'(ctx, { payload }) {
    if (!hasFields(payload, ['id']) || typeof payload.id !== 'string') return INVALID;
    if (!Object.hasOwn(marksOf(ctx.state.records), payload.id)) return { reject: 'nothing_there' };
    return { records: [markRecord(payload.id, null)] };
  },
});

// ---------------------------------------------------------------------------
// Oberfläche und Kartenbild (je Gerät abgeleitet)
// ---------------------------------------------------------------------------
export function createMapSurface(world, { places = [] } = {}) {
  const { min, max } = world.bounds;
  const x0 = min[0], z0 = min[2], w = max[0] - min[0], d = max[2] - min[2];
  const minY = min[1], maxY = max[1];
  const n = w * d;
  const tiles = [Math.ceil(w / TILE), Math.ceil(d / TILE)];
  const boxes = skyBoxesOf(places);
  const water = world.blocks.index['block.water'] ?? -1;
  const surface = {
    w, d, x0, z0, tiles,
    ready: new Uint8Array(tiles[0] * tiles[1]),
    top: new Uint16Array(n), topY: new Int16Array(n).fill(-1), depth: new Uint8Array(n),
    skyTop: new Uint16Array(n), skyY: new Int16Array(n).fill(-1),
  };
  /** Erste nicht leere Zelle von yFrom abwärts bis yTo (einschließlich) → [Index, y, Wassertiefe] oder null. */
  function scan(x, z, yFrom, yTo) {
    for (let y = yFrom; y >= yTo; y--) {
      const idx = world.getIndex(x, y, z);
      if (!idx) continue;
      if (idx !== water) return [idx, y, 0];
      let depth = 1;
      while (y - depth >= yTo && world.getIndex(x, y - depth, z) === water) depth++;
      return [idx, y, Math.min(255, depth)];
    }
    return null;
  }
  surface.fillTile = (tx, tz) => {
    for (let lz = 0; lz < TILE; lz++) {
      const z = z0 + tz * TILE + lz;
      if (z >= z0 + d) break;
      for (let lx = 0; lx < TILE; lx++) {
        const x = x0 + tx * TILE + lx;
        if (x >= x0 + w) break;
        const i = (x - x0) + (z - z0) * w;
        const box = skyBoxAt(boxes, x, z);
        const ground = scan(x, z, (box ? box.y : maxY) - 1, minY);
        surface.top[i] = ground ? ground[0] : 0;
        surface.topY[i] = ground ? ground[1] : -1;
        surface.depth[i] = ground ? ground[2] : 0;
        const sky = box ? scan(x, z, maxY - 1, box.y) : null;
        surface.skyTop[i] = sky ? sky[0] : 0;
        surface.skyY[i] = sky ? sky[1] : -1;
      }
    }
    surface.ready[tx + tz * tiles[0]] = 1;
  };
  /** Kacheln mit geänderten Blöcken (oder alle) gelten wieder als ungerechnet. → Kachelnummern */
  surface.invalidate = (blocks = null) => {
    if (!blocks) { surface.ready.fill(0); return [...surface.ready.keys()]; }
    const hit = new Set();
    for (const { pos } of blocks) {
      const tx = Math.floor((pos[0] - x0) / TILE), tz = Math.floor((pos[2] - z0) / TILE);
      if (tx >= 0 && tz >= 0 && tx < tiles[0] && tz < tiles[1]) hit.add(tx + tz * tiles[0]);
    }
    for (const t of hit) surface.ready[t] = 0;
    return [...hit];
  };
  return surface;
}

/** Kacheln, die eine besuchte Zelle enthalten (in Lesereihenfolge). */
export function tilesToFill(surface, seen, grid) {
  const out = [];
  const per = TILE / grid.cell;
  for (let tz = 0; tz < surface.tiles[1]; tz++) {
    for (let tx = 0; tx < surface.tiles[0]; tx++) {
      if (surface.ready[tx + tz * surface.tiles[0]]) continue;
      let any = false;
      for (let cz = tz * per; cz < (tz + 1) * per && !any; cz++) {
        for (let cx = tx * per; cx < (tx + 1) * per && !any; cx++) {
          if (cx < grid.cols && cz < grid.rows) any = getBit(seen.ground, cx + cz * grid.cols) || getBit(seen.sky, cx + cz * grid.cols);
        }
      }
      if (any) out.push([tx, tz]);
    }
  }
  return out;
}

const FOG = [38, 57, 47];
const FOG_EDGE = [58, 80, 64];
const PENDING = [74, 96, 80];
const VOID = [26, 34, 52];
const MAP_TINT = Object.freeze({
  'block.grass': [104, 164, 84], 'block.leaves': [52, 112, 58], 'block.water': [62, 118, 186], 'block.stone': [128, 132, 136],
});
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function mapPixels(surface, seen, grid, { blocks, contours = false, out = null, rows = null } = {}) {
  const { w, d } = surface;
  out ??= new Uint8ClampedArray(w * d * 4);
  const zFrom = rows ? Math.max(0, rows[0]) : 0, zTo = rows ? Math.min(d, rows[1]) : d;
  const colorOf = (idx) => {
    const def = blocks.list[idx];
    return MAP_TINT[def?.id] ?? def?.color ?? [150, 150, 150];
  };
  const tileReady = (x, z) => surface.ready[Math.floor(x / TILE) + Math.floor(z / TILE) * surface.tiles[0]] === 1;
  const cellAt = (x, z) => Math.floor(x / grid.cell) + Math.floor(z / grid.cell) * grid.cols;
  const seenAt = (bits, x, z) => x >= 0 && z >= 0 && x < w && z < d && getBit(bits, cellAt(x, z));
  const yAt = (x, z, fallback) => (x >= 0 && z >= 0 && x < w && z < d && surface.topY[x + z * w] >= 0 ? surface.topY[x + z * w] : fallback);
  const skyAt = (x, z) => x >= 0 && z >= 0 && x < w && z < d && seenAt(seen.sky, x, z) && surface.skyY[x + z * w] >= 0;
  const put = (o, c, f) => { out[o] = clamp(Math.round(c[0] * f), 0, 255); out[o + 1] = clamp(Math.round(c[1] * f), 0, 255); out[o + 2] = clamp(Math.round(c[2] * f), 0, 255); out[o + 3] = 255; };
  for (let z = zFrom; z < zTo; z++) {
    for (let x = 0; x < w; x++) {
      const i = x + z * w, o = i * 4;
      const ground = seenAt(seen.ground, x, z), sky = skyAt(x, z);
      if (!ground && !sky) {
        // Nebel: gerasterter Rand neben besuchten Zellen, sonst ruhiges Feld mit leichtem Schachmuster
        const near = [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1]].some(([dx, dz]) => seenAt(seen.ground, x + dx, z + dz) || seenAt(seen.sky, x + dx, z + dz));
        put(o, near && (x + z) % 2 === 0 ? FOG_EDGE : FOG, (Math.floor(x / 2) + Math.floor(z / 2)) % 2 ? 1 : 0.94);
        continue;
      }
      if (!tileReady(x, z)) { put(o, PENDING, (x + z) % 2 ? 1 : 0.95); continue; }
      if (sky) {
        const c = colorOf(surface.skyTop[i]);
        const edge = !skyAt(x - 1, z) || !skyAt(x + 1, z) || !skyAt(x, z - 1) || !skyAt(x, z + 1);
        put(o, edge ? [60, 72, 104] : c, edge ? 1 : 1.04 + 0.01 * ((surface.skyY[i] % 3)));
        continue;
      }
      const idx = surface.top[i];
      if (!idx) { put(o, VOID, 1); continue; }
      const y = surface.topY[i];
      let f = clamp(0.78 + y * 0.011, 0.7, 1.25);
      const depth = surface.depth[i];
      if (depth) f *= 1 - Math.min(depth, 6) * 0.07;
      else {
        const dh = clamp(y - yAt(x - 1, z - 1, y), -3, 3);
        f *= 1 + dh * 0.07;
        if (contours && (Math.floor(y / 4) !== Math.floor(yAt(x + 1, z, y) / 4) || Math.floor(y / 4) !== Math.floor(yAt(x, z + 1, y) / 4))) f *= 0.72;
      }
      // Schatten der Inseln: ein Block südöstlich jeder besuchten Inselsäule dunkelt das Tal ab
      if (skyAt(x - 2, z - 2)) f *= 0.8;
      put(o, colorOf(idx), f);
    }
  }
  return out;
}

/** Ein schlichter Fingerabdruck über die Pixel (FNV-1a), für Prüfungen und Messungen. */
export function pixelHash(pixels) {
  let h = 0x811c9dc5;
  for (let i = 0; i < pixels.length; i++) { h ^= pixels[i]; h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// ---------------------------------------------------------------------------
// Steinhälften
// ---------------------------------------------------------------------------
export const storyPlace = (placeId) => STORY_PLACES.includes(placeId);

export function stoneGlow({ distance, story = false } = {}) {
  if (!Number.isFinite(distance)) return 0;
  const d = Math.max(0, distance);
  const t = d <= GLOW_NEAR ? 1 : d >= GLOW_FAR ? 0 : (GLOW_FAR - d) / (GLOW_FAR - GLOW_NEAR);
  return (story ? 1 : GLOW_PLAIN) * t * t;
}
