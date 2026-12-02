// thread.js — Glimmertal: Maße und reine Prüffunktionen des Glimmerfadens. Rein, in Node ladbar.
// Eigentümer: Integration (I). Vertrag: technik.md 10.1 und 10.3. Sim, Darstellung und Bedienung fragen dieselben Funktionen.
//
// Datensatz thread[actorId] = { target: [x,y,z], pos: [x,y,z], tick }   target: Zielpunkt des Lichts, pos: Fußpunkt beim Halten
//
// THREAD_RANGE             größter Abstand vom Auge zum Zielpunkt beim Halten
// THREAD_SLACK             so weit darf sich die Halterin vom gespeicherten Fußpunkt entfernen, ohne dass der Faden erlischt
// THREAD_GLOW              Zellen, deren Mitte höchstens so weit vom Zielpunkt liegt, gelten als beleuchtet
// SIGHT_SLACK              die Sichtlinie endet so weit vor dem Zielpunkt (das Ziel liegt meist auf einer Blockfläche)
// THREAD_LIGHT             Punktlicht am Ziel für die Darstellung
// threadActive(record, pos) → boolean          pos = aktueller Fußpunkt der Halterin
// litCells(target) → [[x,y,z]…]                beleuchtete Zellen, sortiert nach y, z, x
// lightsCell(record, pos, cell) → boolean      der Faden ist aktiv und beleuchtet die Zelle
// lightersOf(records, actors, cell) → [actorId…]   sortiert: Figuren, deren aktiver Faden die Zelle beleuchtet

export const THREAD_RANGE = 16;
export const THREAD_SLACK = 1;
export const THREAD_GLOW = 2.5;
export const SIGHT_SLACK = 0.5;
export const THREAD_LIGHT = Object.freeze({ radius: 6, strength: 1 });

const point = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const inGlow = (target, cell) => dist(target, [cell[0] + 0.5, cell[1] + 0.5, cell[2] + 0.5]) <= THREAD_GLOW;

export function threadActive(record, pos) {
  return !!record && point(record.target) && point(record.pos) && point(pos) && dist(record.pos, pos) <= THREAD_SLACK;
}

export function litCells(target) {
  if (!point(target)) return [];
  const out = [];
  const lo = target.map((v) => Math.floor(v - THREAD_GLOW - 0.5));
  const hi = target.map((v) => Math.ceil(v + THREAD_GLOW));
  for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) for (let x = lo[0]; x <= hi[0]; x++) {
    if (inGlow(target, [x, y, z])) out.push([x, y, z]);
  }
  return out;
}

export function lightsCell(record, pos, cell) {
  return threadActive(record, pos) && Array.isArray(cell) && cell.length === 3 && cell.every(Number.isInteger) && inGlow(record.target, cell);
}

export function lightersOf(records, actors, cell) {
  const threads = records?.thread || {};
  return Object.keys(threads).sort().filter((id) => lightsCell(threads[id], actors?.[id]?.pos, cell));
}
