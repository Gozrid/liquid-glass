// water.js — Glimmertal: Wasser aus Quellen, Fall und ebener Auslauf, abgeleitet und nie gespeichert.
// Eigentümer: Wasser (FW). Vertrag: technik.md 11.4 (dazu 6, 11.11 und 11.13).
//
// Rein: keine Importe, kein Zufall, keine Uhrzeit. Liest Blöcke nur über world.getBlock(x,y,z) und world.inBounds(x,y,z)
// sowie die Blocktabelle (solid). Läuft auf Gastgeberin und Gast, im Worker und in Node mit einer Ersatzwelt.
//
//   WATER_SOURCE = 8 · WATER_REACH = 7
//   createWater({ world, blocks, sources: [[x,y,z]…] }) → water
//     water.levelAt(x, y, z) → 0…8        nimmt auch levelAt([x,y,z]); 8: Quelle oder fallendes Wasser, 7…1: Auslauf, 0: trocken
//     water.near(pos, r = 3) → boolean     Wasser in einer Zelle mit |dx| ≤ r, |dz| ≤ r und |dy| ≤ 1
//     water.changed(cells oder null)       Zellen [x,y,z] (oder { pos }), deren Block sich geändert hat; null: alles neu aus den Quellen
//     water.step(budget = 256) → { done, chunks: [[cx,cy,cz]…] }   höchstens budget Zellen; Teilstücke mit geändertem Wasser
//                                          seit dem letzten step (auch aus settle), sortiert nach cy, cz, cx
//     water.settle(max = 500000) → boolean bis zum Ruhestand; false: nach max Zellen abgebrochen
//     water.cells([cx,cy,cz]) → [{ pos: [x,y,z], level }…]   alles Wasser des Teilstücks samt Quellen, sortiert nach y, z, x
//     water.hash() → String                Fingerabdruck des Wasserstands ('w<Zahl der Zellen>-<FNV-1a hex>')
//     water.stats() → { cells, sources, chunks, queued, work }   Zusatz: Zähler für Prüfungen und Messwerte
//   sourcesOf({ world, places = [], edits = [] }) → [[x,y,z]…]      Zusatz: alle Quellen einer Welt aus Ortsauflagen
//     ({ origin, place: PlaceV1 }) und Spieleränderungen ({ pos, blockId }), geprüft über getBlock, sortiert nach y, z, x.
//     Der Generator setzt kein Wasser. So finden Gastgeberin und Gast dieselben Quellen für createWater.
//
// Regeln (11.4). Eine Quelle ist eine Zelle mit block.water, die in `sources` stand oder über changed als Wasserblock gemeldet
// wurde; sie trägt immer Stufe 8. Ein Wasserblock, der keine gemeldete Quelle ist, gilt als Hindernis ohne Wasser. Wasser
// steht sonst nur in block.air innerhalb der Weltgrenzen. Eine Luftzelle unter einer Wasserzelle trägt 8 (Fall). Eine
// Wasserzelle der Stufe L, die auf einer festen Zelle oder auf einer Quelle ruht, gibt jeder waagrechten Nachbarzelle L − 1.
// Jede Zelle trägt das Höchste, was sie so erhält.
//
// Eindeutigkeit. Ob eine Zelle ruht, hängt nur an Blöcken, nie am Wasser. Jede Herleitung führt daher entweder nach oben
// (Fall) oder auf gleicher Höhe zu einer höheren Stufe. Es gibt keinen Kreis, der sich selbst trägt, und genau einen
// Ruhestand. Das Modul wertet Zellen aus einer Arbeitsschlange aus: Auswerten heißt, die Stufe allein aus den Nachbarn neu
// bestimmen (nie aus dem eigenen alten Wert). Ändert sie sich, kommen die abhängigen Zellen in die Schlange (darunter, und
// bei ruhender Zelle die vier waagrechten). Ist die Schlange leer, gilt die Regel überall, also steht der eine Ruhestand da,
// gleich in welcher Reihenfolge und Stückelung gearbeitet wurde. Zurückgehen ergibt sich daraus: Wasser, das sich nur noch
// gegenseitig stützt, gibt waagrecht immer nur eine kleinere Stufe weiter und sinkt so Runde um Runde, bis es trocken ist
// (Stufen 0 bis 8, also endet das). Verschließen kostet deshalb mehr Auswertungen als Öffnen (Messwerte im Bericht 2FW).
//
// Speicher. Gemerkt werden nur Zellen mit Wasser (Stufe je Zelle, dazu je Teilstück die Menge seiner Zellen), die Quellen,
// die Schlange offener Arbeit und die seit dem letzten step geänderten Teilstücke. Leere Teilstücke fallen heraus.
// Zellschlüssel sind Zahlen, deren Ordnung y, z, x folgt: x und z von −2^20 + 1 bis 2^20 − 2, y von −1023 bis 1022. Zellen
// außerhalb dieses Bereichs tragen nie Wasser.

export const WATER_SOURCE = 8;
export const WATER_REACH = 7;

const AIR = 0, WATER = 1, SOLID = 2, OTHER = 3;
const XZ = 2 ** 20, XZ2 = 2 ** 21, Y_OFF = 1024, ZK = 2 ** 21, YK = 2 ** 42;
const C_OFF = 2 ** 16, CK = 2 ** 17, CYK = 2 ** 34, CY_OFF = 64;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Mit einer Zelle Abstand zum Rand des Schlüsselraums, damit auch die Nachbarn jeder Zelle eindeutige Schlüssel haben.
const packable = (x, y, z) => x > -XZ && x < XZ - 1 && z > -XZ && z < XZ - 1 && y > -Y_OFF && y < Y_OFF - 1;
const cellKey = (x, y, z) => (y + Y_OFF) * YK + (z + XZ) * ZK + (x + XZ);
const cellPos = (k) => [k % XZ2 - XZ, Math.floor(k / YK) - Y_OFF, Math.floor(k / ZK) % XZ2 - XZ];
const chunkKeyOf = (x, y, z) => ((y >> 4) + CY_OFF) * CYK + ((z >> 4) + C_OFF) * CK + ((x >> 4) + C_OFF);
const chunkPos = (k) => [k % CK - C_OFF, Math.floor(k / CYK) - CY_OFF, Math.floor(k / CK) % CK - C_OFF];
const isInt = (v) => Number.isInteger(v);

export function sourcesOf({ world, places = [], edits = [] }) {
  const seen = new Map();
  const take = (x, y, z) => {
    if (!isInt(x) || !isInt(y) || !isInt(z) || !packable(x, y, z) || !world.inBounds(x, y, z)) return;
    const k = cellKey(x, y, z);
    if (!seen.has(k) && world.getBlock(x, y, z) === 'block.water') seen.set(k, [x, y, z]);
  };
  for (const { origin, place } of places) {
    const pal = place?.palette ?? [];
    for (const [lx, ly, lz, i] of place?.cells ?? []) if (pal[i] === 'block.water') take(origin[0] + lx, origin[1] + ly, origin[2] + lz);
  }
  for (const e of edits) if (e?.blockId === 'block.water' && Array.isArray(e.pos)) take(...e.pos);
  return [...seen.keys()].sort((a, b) => a - b).map((k) => seen.get(k));
}

export function createWater({ world, blocks, sources = [] }) {
  if (!world || typeof world.getBlock !== 'function' || typeof world.inBounds !== 'function') throw new Error('Wasser: Welt fehlt');
  if (!blocks || !Array.isArray(blocks.list)) throw new Error('Wasser: Blocktabelle fehlt');

  const kinds = new Map();
  for (const def of blocks.list) {
    kinds.set(def.id, def.id === 'block.air' ? AIR : def.id === 'block.water' ? WATER : def.solid ? SOLID : OTHER);
  }
  const kindAt = (x, y, z) => kinds.get(world.getBlock(x, y, z)) ?? OTHER;
  const inside = (x, y, z) => packable(x, y, z) && world.inBounds(x, y, z);

  const level = new Map();        // Zellschlüssel → 1…8, nur Zellen mit Wasser
  const byChunk = new Map();      // Teilstückschlüssel → Set der Zellschlüssel mit Wasser
  const springs = new Set();      // Zellschlüssel der gemeldeten Quellen (Block wird bei jeder Auswertung geprüft)
  const dirty = new Set();        // Teilstückschlüssel mit geändertem Wasser seit dem letzten step
  let queue = [], head = 0;
  const queued = new Set();
  let work = 0;

  function push(x, y, z) {
    if (!inside(x, y, z)) return;
    const k = cellKey(x, y, z);
    if (queued.has(k)) return;
    queued.add(k);
    queue.push(k);
  }

  /** Ruht die Zelle auf einer festen Zelle oder einer Quelle? Hängt nur an Blöcken. */
  function rests(x, y, z) {
    if (!inside(x, y - 1, z)) return false;
    const below = kindAt(x, y - 1, z);
    return below === SOLID || (below === WATER && springs.has(cellKey(x, y - 1, z)));
  }

  /** Stufe einer Zelle allein aus Blöcken und den Stufen der Nachbarn. */
  function evaluate(x, y, z) {
    if (!inside(x, y, z)) return 0;
    const kind = kindAt(x, y, z);
    if (kind === WATER) return springs.has(cellKey(x, y, z)) ? WATER_SOURCE : 0;
    if (kind !== AIR) return 0;
    if (level.has(cellKey(x, y + 1, z))) return WATER_SOURCE;
    let best = 0;
    for (const [dx, dz] of DIRS) {
      const nx = x + dx, nz = z + dz;
      const l = level.get(cellKey(nx, y, nz));
      if (l === undefined || l - 1 <= best) continue;
      if (rests(nx, y, nz)) best = l - 1;
    }
    return best;
  }

  function store(k, x, y, z, l) {
    const ck = chunkKeyOf(x, y, z);
    let set = byChunk.get(ck);
    if (l > 0) {
      level.set(k, l);
      if (!set) byChunk.set(ck, (set = new Set()));
      set.add(k);
    } else {
      level.delete(k);
      if (set) { set.delete(k); if (set.size === 0) byChunk.delete(ck); }
    }
    dirty.add(ck);
  }

  function process(k) {
    const [x, y, z] = cellPos(k);
    const next = evaluate(x, y, z);
    const was = level.get(k) ?? 0;
    if (next === was) return;
    store(k, x, y, z, next);
    if (!inside(x, y - 1, z)) return;
    const below = kindAt(x, y - 1, z);
    if (below === AIR) push(x, y - 1, z);
    if (below === SOLID || (below === WATER && springs.has(cellKey(x, y - 1, z)))) for (const [dx, dz] of DIRS) push(x + dx, y, z + dz);
  }

  function reset() {
    for (const ck of byChunk.keys()) dirty.add(ck);
    level.clear();
    byChunk.clear();
    queue = []; head = 0;
    queued.clear();
    for (const k of [...springs].sort((a, b) => a - b)) {
      const [x, y, z] = cellPos(k);
      if (inside(x, y, z) && kindAt(x, y, z) === WATER) push(x, y, z);
      else springs.delete(k);
    }
  }

  function changed(cells) {
    if (cells == null) { reset(); return; }
    for (const entry of cells) {
      const pos = Array.isArray(entry) ? entry : entry?.pos;
      if (!Array.isArray(pos) || !pos.slice(0, 3).every(isInt)) continue;
      const [x, y, z] = pos;
      if (!inside(x, y, z)) continue;
      const k = cellKey(x, y, z);
      if (kindAt(x, y, z) === WATER) springs.add(k); else springs.delete(k);
      push(x, y, z);
      // Der Block unter der Zelle darüber hat sich geändert: ihr Auslauf zur Seite muss neu bewertet werden.
      for (const [dx, dz] of DIRS) push(x + dx, y + 1, z + dz);
    }
  }

  function step(budget = 256) {
    const limit = budget > 0 ? budget : 0;
    let n = 0;
    while (n < limit && head < queue.length) {
      const k = queue[head++];
      queued.delete(k);
      process(k);
      n++;
    }
    if (head >= queue.length) { queue = []; head = 0; }
    else if (head > 4096 && head * 2 > queue.length) { queue = queue.slice(head); head = 0; }
    work += n;
    const chunks = [...dirty].sort((a, b) => a - b).map(chunkPos);
    dirty.clear();
    return { done: head >= queue.length, chunks };
  }

  function settle(max = 500000) {
    let n = 0;
    while (head < queue.length && n < max) {
      const k = queue[head++];
      queued.delete(k);
      process(k);
      n++;
    }
    work += n;
    if (head >= queue.length) { queue = []; head = 0; return true; }
    queue = queue.slice(head); head = 0;
    return false;
  }

  function levelAt(x, y, z) {
    if (Array.isArray(x)) [x, y, z] = x;
    if (!isInt(x) || !isInt(y) || !isInt(z) || !packable(x, y, z)) return 0;
    return level.get(cellKey(x, y, z)) ?? 0;
  }

  function near(pos, r = 3) {
    if (!Array.isArray(pos)) return false;
    const [px, py, pz] = pos.map(Math.floor);
    const rr = Math.max(0, Math.floor(r));
    if (level.size <= (2 * rr + 1) * (2 * rr + 1) * 3) {
      for (const k of level.keys()) {
        const [x, y, z] = cellPos(k);
        if (Math.abs(x - px) <= rr && Math.abs(z - pz) <= rr && Math.abs(y - py) <= 1) return true;
      }
      return false;
    }
    for (let y = py - 1; y <= py + 1; y++) for (let z = pz - rr; z <= pz + rr; z++) for (let x = px - rr; x <= px + rr; x++) {
      if (packable(x, y, z) && level.has(cellKey(x, y, z))) return true;
    }
    return false;
  }

  function cells(chunk) {
    if (!Array.isArray(chunk) || !chunk.slice(0, 3).every(isInt)) return [];
    const [cx, cy, cz] = chunk;
    if (!packable(cx * 16, cy * 16, cz * 16)) return [];
    const set = byChunk.get(chunkKeyOf(cx * 16, cy * 16, cz * 16));
    if (!set) return [];
    return [...set].sort((a, b) => a - b).map((k) => ({ pos: cellPos(k), level: level.get(k) }));
  }

  function hash() {
    let h = 0x811c9dc5;
    const mix = (v) => {
      for (let i = 0; i < 4; i++) { h ^= (v >>> (8 * i)) & 255; h = Math.imul(h, 0x01000193); }
    };
    for (const k of [...level.keys()].sort((a, b) => a - b)) {
      const [x, y, z] = cellPos(k);
      mix(x); mix(y); mix(z); mix(level.get(k));
    }
    return `w${level.size}-${(h >>> 0).toString(16).padStart(8, '0')}`;
  }

  const stats = () => ({ cells: level.size, sources: springs.size, chunks: byChunk.size, queued: queue.length - head, work });

  for (const pos of sources) {
    const p = Array.isArray(pos) ? pos : pos?.pos;
    if (!Array.isArray(p) || !p.slice(0, 3).every(isInt)) continue;
    const [x, y, z] = p;
    if (inside(x, y, z)) springs.add(cellKey(x, y, z));
  }
  reset();

  return Object.freeze({ levelAt, near, changed, step, settle, cells, hash, stats });
}
