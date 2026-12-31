// finds.js — Glimmertal: Alle vier Tage liegt irgendwo im Tal eine Kiste der Former (Korrektur W8, technik.md 16.1).
//
// Rein: importiert nur content/lore.js. Kein Zufall, keine Wanduhr. Läuft auf Gastgeberin, Gast und in Node.
//
// Datensatz
//   records.find.main = { n, pos }     n = laufende Nummer des Funds ab 1, pos = Zelle der Kiste oder null (diesmal kein guter Platz).
//   Ob sie offen ist, steht wie bei jeder Kiste in records.cache['x,y,z'] (sim/wild.js).
//
// findNumber(day) → n am Tag 2, 6, 10 … (1, 2, 3 …), sonst 0
// findSpot({ world, seed, n, center: [x,z], boxes, edits, opened, actors }) → [x,y,z] oder null      reine Platzwahl
//   Bis zu FIND_TRIES Versuche aus Startwert, Nummer und Versuch. Gut ist die oberste Zelle einer Spalte, FIND_NEAR bis FIND_FAR Blöcke
//   vom Hof: Gras, zwei Zellen Luft darüber, alle vier Nachbarspalten höchstens einen Block höher oder tiefer. Sie liegt in keiner Fläche
//   aus boxes [{ x0, z0, x1, z1 }] (x1, z1 ausschließlich), hat FIND_CLEAR Blöcke im Umkreis weder eine Änderung der Welt noch eine
//   Figur, und dort stand noch nie eine geöffnete Kiste.
// createFindSystem({ places }) → System { id: 'find', run(ctx) }   nur Gastgeberin, zwischen farmSystem und tradeSystem: Die Morgenkarte
//   (play.js · morning) entsteht mit der Abrechnung und liest find schon. Eine Gruppe je Fund: alte Kiste zu Luft, neue Kiste, Datensatz.
//   Die Nummer im Datensatz hält fest, dass der Fund dieses Tags schon liegt, auch nach Laden und Gastgeberwechsel. Nur in Welten der
//   Geschichte: Ohne Tagebuch gibt es keine Karte, die ihn zeigt.
//
// Für Regeln und Anzeige
//   findOf(records) → { n, pos } solange eine ungeöffnete Kiste liegt, sonst null
//   findLoot(records, pos) → Beute der Kiste an dieser Stelle oder null (keine Fundkiste). Bleibt nach dem Öffnen gleich
//   findCircle(records, seed, exact?) → { pos: [x,y,z], radius } oder null     Kreis für die Karte, die Kiste liegt sicher darin, nie genau in der
//                                      Mitte. exact (Selma, G23): genau die Kiste, ohne radius
//   findNote(day, records) → Satz für die Morgenkarte des Fundtags oder ''

import { FIND_LOOT } from '../content/lore.js';

export const FIND_FIRST = 2;
export const FIND_EVERY = 4;
export const FIND_NEAR = 35;
export const FIND_FAR = 85;
export const FIND_CLEAR = 6;
export const FIND_TRIES = 40;
export const FIND_RADIUS = 12;
const SHIFT = 7;             // so weit rückt die Kreismitte je Achse höchstens von der Kiste ab
const CHEST = 'block.former_cache', OPEN = 'block.former_cache_open', AIR = 'block.air', GRASS = 'block.grass';

function mix32(seed, n, k) {
  let h = (seed | 0) ^ Math.imul(n, 0x27d4eb2d) ^ Math.imul(k + 1, 0x9e3779b9);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}
const keyOf = (pos) => pos.join(',');
const isPos = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isSafeInteger);

export function findNumber(day) {
  const since = day - FIND_FIRST;
  return Number.isSafeInteger(day) && since >= 0 && since % FIND_EVERY === 0 ? since / FIND_EVERY + 1 : 0;
}

/** Oberste Zelle einer Spalte, die nicht Luft ist, oder null (leer oder außerhalb). */
function topOf(world, x, z) {
  const { min, max } = world.bounds;
  if (x < min[0] || x >= max[0] || z < min[2] || z >= max[2]) return null;
  for (let y = max[1] - 1; y >= min[1]; y--) if (world.getBlock(x, y, z) !== AIR) return y;
  return null;
}

export function findSpot({ world, seed, n, center, boxes = [], edits = [], opened = {}, actors = [] }) {
  const busy = [...edits.map(({ pos }) => pos), ...actors.map(({ pos }) => pos.map(Math.floor))];
  const span = 2 * FIND_FAR + 1;
  for (let k = 0; k < FIND_TRIES; k++) {
    const h = mix32(seed, n, k);
    const dx = (h & 0xffff) % span - FIND_FAR, dz = (h >>> 16) % span - FIND_FAR, d2 = dx * dx + dz * dz;
    if (d2 < FIND_NEAR * FIND_NEAR || d2 > FIND_FAR * FIND_FAR) continue;
    const x = Math.floor(center[0]) + dx, z = Math.floor(center[1]) + dz;
    if (boxes.some((b) => x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1)) continue;
    const y = topOf(world, x, z);
    if (y === null || y + 2 >= world.bounds.max[1] || world.getBlock(x, y, z) !== GRASS) continue;
    const level = ([ax, az]) => { const t = topOf(world, x + ax, z + az); return t !== null && Math.abs(t - y) <= 1; };
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].every(level)) continue;
    const pos = [x, y + 1, z];
    if (opened[keyOf(pos)] || busy.some((p) => p.every((v, i) => Math.abs(v - pos[i]) <= FIND_CLEAR))) continue;
    return pos;
  }
  return null;
}

export function createFindSystem({ places = [] } = {}) {
  const boxes = places.map(({ origin: [x, , z], place: { size } }) => ({ x0: x, z0: z, x1: x + size[0], z1: z + size[2] }));
  const farm = boxes[places.findIndex(({ place }) => place.id === 'weidenhang')];
  return Object.freeze({
    id: 'find',
    run({ world, state }) {
      const { records } = state;
      const n = findNumber(records.calendar?.main?.day);
      if (!n || !farm || !records.story?.prolog || records.find?.main?.n === n) return null;
      const old = records.find?.main?.pos;
      const blocks = isPos(old) && [CHEST, OPEN].includes(world.getBlock(...old)) ? [{ pos: [...old], blockId: AIR }] : [];
      const pos = findSpot({
        world, seed: state.seed, n, center: [(farm.x0 + farm.x1) / 2, (farm.z0 + farm.z1) / 2], boxes, edits: world.edits(),
        opened: records.cache, actors: Object.values(state.actors),
      });
      if (pos) blocks.push({ pos, blockId: CHEST });
      return { blocks, records: [{ collection: 'find', id: 'main', value: { n, pos } }] };
    },
  });
}

export function findOf(records) {
  const find = records?.find?.main;
  return find && isPos(find.pos) && !records.cache?.[keyOf(find.pos)] ? find : null;
}

export function findLoot(records, pos) {
  const find = records?.find?.main;
  return find && isPos(find.pos) && keyOf(find.pos) === keyOf(pos) ? FIND_LOOT[(find.n - 1) % FIND_LOOT.length] : null;
}

export function findCircle(records, seed, exact = false) {
  const find = findOf(records);
  if (!find) return null;
  if (exact) return { pos: [...find.pos] };
  const h = mix32(seed, find.n, FIND_TRIES), [x, y, z] = find.pos;
  // je Achse 2 bis SHIFT Blöcke, in eine der vier Richtungen
  const off = (bits, sign) => (2 + bits % (SHIFT - 1)) * (sign & 1 ? 1 : -1);
  return { pos: [x + off(h & 0xff, h >>> 8), y, z + off((h >>> 9) & 0xff, h >>> 17)], radius: FIND_RADIUS };
}

export const findNote = (day, records) => (findNumber(day) && findOf(records)?.n === findNumber(day) ? 'In der Ferne hat etwas gefunkelt. Schaut auf die Karte.' : '');
