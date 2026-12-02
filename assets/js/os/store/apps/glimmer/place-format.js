// place-format.js — Glimmertal: Ortsformat PlaceV1 prüfen, normalisieren, als Datei schreiben und lesen.
//
// Rein: importiert nur versions.js, kein DOM. Läuft im Browser, im Worker und in Node. Eigentümer: Baumeister (B).
// Dieselbe Prüfung gilt für Editor, Datei-Import, Entwurfsablage und Generator (technik.md 2 und 8.8).
//
//   PlaceV1 = { format: 1, id, size: [sx,sy,sz], palette: ['block.air',…], cells: [[x,y,z,p]…], anchors: [{ id, kind, pos }…] }
//
// Öffentlich:
//   validatePlace(value, blocks) → PlaceV1     unabhängige, normalisierte Kopie, sonst PlaceError { field, reason }
//   encodePlace(place) → String                versionierte JSON-Datei (Hülle PLACE_FILE) für den Export
//   decodePlace(text, blocks) → PlaceV1        Import mit derselben Prüfung; kaputtes JSON und fremde Fassungen benannt
//   PlaceError, PLACE_FORMAT, PLACE_FILE, ANCHOR_KINDS, MAX_EXTENT
//   comparePos, posKey, inSize, placeToWorld, worldToPlace, placeCells, placeAnchors
//
// Fehler: `field` nennt den Ort im Dokument (`palette[3]`, `cells[12]`, `anchors[0].pos`), `reason` eine feste Kennung
// (siehe REASONS). Eine unbekannte Blockkennung steht im Text und in `error.blockId`.
//
// Normalform: Felder in fester Reihenfolge, Zellen nach y, z, x sortiert, Anker nach ID. Die Palette behält ihre
// Reihenfolge (Indizes der Zellen bleiben gültig). Unbekannte Zusatzfelder fallen weg.

import { VERSIONS, SUPPORTED } from './versions.js';

/** Ortsformat, das diese Fassung schreibt (VERSIONS.place); lesbar sind SUPPORTED.place. */
export const PLACE_FORMAT = VERSIONS.place;
/** Kennung der Exportdatei. */
export const PLACE_FILE = 'glimmertal.place';
/** Ankerarten der Phase 0 (technik.md 8.3). Spätere Pakete hängen hier an. */
export const ANCHOR_KINDS = Object.freeze(['spawn', 'door', 'path']);
/** Größte Kantenlänge eines Orts je Achse. */
export const MAX_EXTENT = 256;

/** Feste Ablehnungsgründe. */
export const REASONS = Object.freeze([
  'bad_json', 'not_place_file', 'not_object', 'unsupported_format', 'bad_id', 'bad_size', 'bad_change',
  'bad_palette', 'air_first', 'unknown_block', 'duplicate_block',
  'bad_cell', 'out_of_size', 'bad_palette_index', 'duplicate_pos',
  'bad_anchor', 'duplicate_anchor', 'unknown_kind',
]);

const ID = /^[a-z0-9][a-z0-9_-]*(\.[a-z0-9_-]+)*$/;
const MAX_ID = 64;

export class PlaceError extends Error {
  constructor(field, reason, text, extra) {
    super(`Ort ungültig · ${field}: ${text}`);
    this.name = 'PlaceError';
    this.field = field;
    this.reason = reason;
    if (extra) Object.assign(this, extra);
  }
}
const fail = (field, reason, text, extra) => { throw new PlaceError(field, reason, text, extra); };

// ---------------------------------------------------------------------------
// Kleine Helfer
// ---------------------------------------------------------------------------
const isInt = (v) => Number.isInteger(v);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export const isId = (v) => typeof v === 'string' && v.length <= MAX_ID && ID.test(v);

/** Sortierung räumlicher Einträge: y, dann z, dann x (wie world.edits()). */
export const comparePos = (a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0];
/** Schlüssel einer Position: 'x,y,z'. */
export const posKey = (p) => `${p[0]},${p[1]},${p[2]}`;
/** Liegt die lokale Position `p` innerhalb von `size`? */
export const inSize = (size, p) => p[0] >= 0 && p[1] >= 0 && p[2] >= 0 && p[0] < size[0] && p[1] < size[1] && p[2] < size[2];
/** Ortszelle → Weltposition über den Ursprung. */
export const placeToWorld = (origin, p) => [origin[0] + p[0], origin[1] + p[1], origin[2] + p[2]];
/** Weltposition → Ortszelle. Ob sie im Ort liegt, sagt inSize(place.size, …). */
export const worldToPlace = (origin, p) => [p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]];

/** Zellen eines geprüften Orts als [{ pos, blockId }…], optional in Weltkoordinaten. */
export function placeCells(place, origin = [0, 0, 0]) {
  return place.cells.map(([x, y, z, p]) => ({ pos: placeToWorld(origin, [x, y, z]), blockId: place.palette[p] }));
}
/** Anker eines geprüften Orts in Weltkoordinaten, Form wie world.anchors(): [{ placeId, id, kind, pos }…]. */
export function placeAnchors(place, origin = [0, 0, 0]) {
  return place.anchors.map((a) => ({ placeId: place.id, id: a.id, kind: a.kind, pos: placeToWorld(origin, a.pos) }));
}

function intTriple(v, field, reason, what) {
  if (!Array.isArray(v) || v.length !== 3 || !v.every(isInt)) fail(field, reason, `${what} muss [x,y,z] aus ganzen Zahlen sein`);
  return [v[0], v[1], v[2]];
}

// ---------------------------------------------------------------------------
// Prüfen und normalisieren
// ---------------------------------------------------------------------------
/**
 * Prüft ein Ortsdokument gegen die Blocktabelle `blocks = { index: { [blockId]: n } }`.
 * → unabhängige, normalisierte Kopie (PlaceV1). Wirft PlaceError mit field und reason.
 */
export function validatePlace(value, blocks) {
  if (!blocks || !isObj(blocks.index)) throw new TypeError('validatePlace: blocks.index fehlt');
  if (!isObj(value)) fail('place', 'not_object', 'kein Objekt');
  if (!SUPPORTED.place.includes(value.format)) {
    fail('format', 'unsupported_format', `Fassung ${JSON.stringify(value.format ?? null)} wird nicht unterstützt (lesbar: ${SUPPORTED.place.join(', ')})`, { theirs: value.format ?? null });
  }
  if (!isId(value.id)) fail('id', 'bad_id', 'Orts-ID fehlt oder ist ungültig (klein, Ziffern, . _ -)');

  const size = value.size;
  if (!Array.isArray(size) || size.length !== 3 || !size.every((n) => isInt(n) && n > 0 && n <= MAX_EXTENT)) {
    fail('size', 'bad_size', `Größe muss [sx,sy,sz] aus ganzen Zahlen 1…${MAX_EXTENT} sein`);
  }

  const pal = value.palette;
  if (!Array.isArray(pal) || pal.length === 0) fail('palette', 'bad_palette', 'Palette fehlt oder ist leer');
  if (pal[0] !== 'block.air') fail('palette[0]', 'air_first', 'Palette muss mit block.air beginnen');
  const seenBlock = new Set();
  pal.forEach((id, i) => {
    const field = `palette[${i}]`;
    if (typeof id !== 'string') fail(field, 'bad_palette', 'Blockkennung muss ein String sein');
    if (!Object.hasOwn(blocks.index, id)) fail(field, 'unknown_block', `unbekannte Blockkennung „${id}“`, { blockId: id });
    if (seenBlock.has(id)) fail(field, 'duplicate_block', `„${id}“ steht doppelt in der Palette`, { blockId: id });
    seenBlock.add(id);
  });

  if (!Array.isArray(value.cells)) fail('cells', 'bad_cell', 'Zellenliste fehlt');
  const seenPos = new Set();
  const cells = value.cells.map((c, i) => {
    const field = `cells[${i}]`;
    if (!Array.isArray(c) || c.length !== 4 || !c.every(isInt)) fail(field, 'bad_cell', 'Zelle muss [x,y,z,paletteIndex] aus ganzen Zahlen sein');
    if (!inSize(size, c)) fail(field, 'out_of_size', `Position ${posKey(c)} liegt außerhalb der Größe ${size.join('×')}`);
    if (c[3] < 0 || c[3] >= pal.length) fail(field, 'bad_palette_index', `Palettenindex ${c[3]} gibt es nicht (Palette hat ${pal.length})`);
    const key = posKey(c);
    if (seenPos.has(key)) fail(field, 'duplicate_pos', `Position ${key} ist doppelt belegt`);
    seenPos.add(key);
    return [c[0], c[1], c[2], c[3]];
  });
  cells.sort(comparePos);

  if (!Array.isArray(value.anchors)) fail('anchors', 'bad_anchor', 'Ankerliste fehlt');
  const seenAnchor = new Set();
  const anchors = value.anchors.map((a, i) => {
    const field = `anchors[${i}]`;
    if (!isObj(a)) fail(field, 'bad_anchor', 'Anker muss ein Objekt { id, kind, pos } sein');
    if (!isId(a.id)) fail(`${field}.id`, 'bad_anchor', 'Anker-ID fehlt oder ist ungültig');
    if (seenAnchor.has(a.id)) fail(`${field}.id`, 'duplicate_anchor', `Anker „${a.id}“ gibt es doppelt`);
    seenAnchor.add(a.id);
    if (!ANCHOR_KINDS.includes(a.kind)) fail(`${field}.kind`, 'unknown_kind', `unbekannte Ankerart ${JSON.stringify(a.kind ?? null)} (bekannt: ${ANCHOR_KINDS.join(', ')})`);
    const pos = intTriple(a.pos, `${field}.pos`, 'bad_anchor', 'Ankerposition');
    if (!inSize(size, pos)) fail(`${field}.pos`, 'out_of_size', `Anker „${a.id}“ bei ${posKey(pos)} liegt außerhalb der Größe ${size.join('×')}`);
    return { id: a.id, kind: a.kind, pos };
  });
  anchors.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  return { format: value.format, id: value.id, size: [size[0], size[1], size[2]], palette: [...pal], cells, anchors };
}

// ---------------------------------------------------------------------------
// Datei
// ---------------------------------------------------------------------------
const sortAnchors = (list) => [...list].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/**
 * Exportdatei eines (geprüften) Orts: { type: 'glimmertal.place', format: 1, place }.
 * Kanonische Reihenfolge, eine Zelle bzw. ein Anker je Zeile, abschließender Zeilenumbruch.
 */
export function encodePlace(place) {
  const doc = {
    type: PLACE_FILE,
    format: PLACE_FORMAT,
    place: {
      format: place.format, id: place.id, size: [...place.size], palette: [...place.palette],
      cells: place.cells.map((c) => [...c]).sort(comparePos),
      anchors: sortAnchors(place.anchors).map((a) => ({ id: a.id, kind: a.kind, pos: [...a.pos] })),
    },
  };
  // Kurze Zahlenreihen ([x,y,z,p], [sx,sy,sz]) auf eine Zeile ziehen, Anker auf eine Zeile.
  return JSON.stringify(doc, null, 2)
    .replace(/\[\s+(-?\d+(?:,\s+-?\d+)*)\s+\]/g, (_, nums) => `[${nums.split(/,\s+/).join(',')}]`)
    .replace(/\{\s+("id": "[^"]*"),\s+("kind": "[^"]*"),\s+("pos": \[[^\]]*\])\s+\}/g, '{ $1, $2, $3 }') + '\n';
}

/**
 * Liest eine Exportdatei (oder ein bloßes PlaceV1-Dokument) und prüft sie mit validatePlace.
 * Fehler: field 'file' (kaputtes JSON), 'type' (keine Ortsdatei), 'format' (fremde Fassung) oder aus validatePlace.
 */
export function decodePlace(text, blocks) {
  let doc;
  try {
    doc = JSON.parse(typeof text === 'string' ? text : String(text));
  } catch (e) {
    fail('file', 'bad_json', `keine lesbare JSON-Datei (${e.message})`);
  }
  if (!isObj(doc)) fail('file', 'not_place_file', 'die Datei enthält kein Objekt');
  if (doc.type === undefined && Array.isArray(doc.cells)) return validatePlace(doc, blocks);
  if (doc.type !== PLACE_FILE) fail('type', 'not_place_file', `keine Glimmertal-Ortsdatei (type ${JSON.stringify(doc.type ?? null)})`);
  if (doc.format !== PLACE_FORMAT) {
    fail('format', 'unsupported_format', `Dateifassung ${JSON.stringify(doc.format ?? null)} wird nicht unterstützt (lesbar: ${PLACE_FORMAT})`, { theirs: doc.format ?? null });
  }
  return validatePlace(doc.place, blocks);
}
