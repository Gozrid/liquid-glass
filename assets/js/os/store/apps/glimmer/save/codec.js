// codec.js — Glimmertal: Weltdokument (Zwischenstand, technik.md 8.4 und 9.1) prüfen, als Datei schreiben und lesen.
// Rein: importiert versions.js, state.js, migrations.js und content/items.js, kein DOM. Läuft im Browser, im Worker und in
// Node. Eigentümer: P. Vertrag: technik.md 9.2 und 11.10.
// Dieselbe Hülle gilt für den Datei-Export und den vollständigen Abgleich (technik.md 9.2). Die Figurenzuordnung eines
// Profils gehört nie hinein, sie steht im Weltdatensatz von world-store.js.
//
//   encodeWorld(checkpoint) → Text      { "type": "glimmertal.world", "format": 1, "world": Checkpoint } in einer Zeile,
//                                       Schlüssel sortiert (canonicalJson aus state.js), Zeilenumbruch am Ende. Gleicher Stand,
//                                       gleicher Text.
//   decodeWorld(text, { blocks, validatePlace } oder { validate }) → Checkpoint
//                                       Hülle lesen, ältere Fassung über migrateWorld heben, dann prüfen: mit `validate`
//                                       (z. B. der Prüfung der Sitzung), sonst mit validateWorld(…, { blocks, validatePlace })
//   validateWorld(value, { blocks, validatePlace }) → Checkpoint
//                                       geprüfte, unabhängige Kopie in kanonischer Form: blockEdits nach y, z, x sortiert,
//                                       −0 in Positionen als 0, Orte in der Normalform von validatePlace, alle übrigen Werte
//                                       unverändert in ihrer Reihenfolge. Ein schon kanonischer Stand behält seinen
//                                       Fingerabdruck (hashState aus state.js).
//   WORLD_FILE = 'glimmertal.world' · WorldError { field, reason, code, theirs?, blockId? } · WORLD_REASONS
//
// Geprüft wird: Format und Generator (SUPPORTED aus versions.js), genau die Felder aus 8.4, Welt-ID, Startwert, Grenzen,
// Revision, Orte (validatePlace; Feld `places[i].place.<Feld des Orts>`, Grund aus PlaceError), Blockänderungen (ganze
// Zahlen in den Grenzen, bekannte Blockkennung, jede Position einmal), genau zwei Figuren mit Platz 1 und 2, Uhr,
// Grenzen zwischen −512 und 512 bei höchstens 128 Höhe (ausgeliefert werden 192 × 64 × 192), Datensätze (Sammlung → ID →
// Objekt, keine Namen aus Object.prototype; Zähler calendar, farmday, tradeday, purse und energy; inventory und world.info in der
// Form aus 9.1 und 9.7), lastActions.
// Inventare (Posten und Leiste) tragen nur Kennungen, die knownItem (content/items.js) mit der übergebenen Blocktabelle
// kennt, sonst unknown_item; es gibt keine feste Liste im Codec. world.info.content ist wahlfrei, eine ganze Zahl von 1 bis
// CONTENT (migrations.js), größer ergibt too_new (diese App kennt den Inhaltsstand nicht), alles andere bad_record.
// world.info.patched ist wahlfrei, eine Liste von Schrittkennungen (technik.md 18). Unbekannte Kennungen bleiben erhalten.
// Die übrigen Sammlungen (look, gesture, ghost, die Hofdaten der Phase 2, scene) prüfen ihre Regeln beim Lesen und nehmen bei
// Unsinn den Anfangswert. Hier gilt für sie nur die allgemeine Form: Ein volles Schema müsste mit jeder Fassung mitwachsen und
// könnte gute Welten abweisen.

import { VERSIONS, SUPPORTED } from '../versions.js';
import { canonicalJson } from '../state.js';
import { WorldError, migrateWorld, CONTENT } from './migrations.js';
import { knownItem } from '../content/items.js';

export { WorldError };

/** Kennung der Datei- und Abgleichshülle. */
export const WORLD_FILE = 'glimmertal.world';

/** Feste Gründe in WorldError.reason (dazu die Gründe aus PlaceError für Orte). */
export const WORLD_REASONS = Object.freeze([
  'bad_json', 'not_world_file', 'not_object', 'format_mismatch', 'unsupported_format', 'too_new', 'bad_migration',
  'unsupported_generator', 'missing_field', 'unknown_field', 'bad_id', 'bad_seed', 'bad_bounds', 'bad_rev',
  'bad_place', 'duplicate_place', 'bad_edit', 'out_of_bounds', 'unknown_block', 'duplicate_pos',
  'actor_count', 'bad_actor', 'bad_clock', 'bad_records', 'bad_record', 'bad_last_action', 'unknown_item',
]);

const FIELDS = ['format', 'generator', 'worldId', 'seed', 'bounds', 'rev', 'places', 'blockEdits', 'actors', 'clock', 'records', 'lastActions'];
const ACTOR_FIELDS = ['id', 'slot', 'pos', 'yaw', 'pitch'];
const LAST_FIELDS = ['actionId', 'accepted', 'reason', 'rev'];
const WORLD_ID = /^[A-Za-z0-9_-]{1,64}$/;
const NAME_MAX = 40;
/** Kennung eines Schritts aus save/content-6. */
const STEP_ID = /^[a-z0-9-]{1,32}$/;
const BAR_SLOTS = 9;
/** Weiteste Koordinate und größte Höhe einer Welt. */
const REACH = 512;
const HEIGHT = 128;

const fail = (field, reason, text, extra) => { throw new WorldError(field, reason, text, extra); };
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isInt = (v) => Number.isInteger(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const triple = (v, test) => Array.isArray(v) && v.length === 3 && v.every(test);
const day = (v) => isInt(v.day) && v.day >= 1;
/** Zähler, an denen Tage, Geld und Kraft hängen: Sammlung → Prüfung und Satz dazu. */
const COUNTERS = {
  calendar: [day, 'Tag muss eine ganze Zahl ab 1 sein'],
  farmday: [day, 'Tag muss eine ganze Zahl ab 1 sein'],
  tradeday: [day, 'Tag muss eine ganze Zahl ab 1 sein'],
  purse: [(v) => isInt(v.coins) && v.coins >= 0, 'Münzen müssen eine ganze Zahl ab 0 sein'],
  energy: [(v) => isNum(v.value) && v.value >= 0 && isNum(v.max) && v.max > 0, 'Energie braucht value ab 0 und max über 0'],
};
/** Genau diese Schlüssel, in beliebiger Reihenfolge. */
const exactKeys = (obj, keys) => Object.keys(obj).length === keys.length && keys.every((k) => Object.hasOwn(obj, k));
const comparePos = (a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0];

export function encodeWorld(checkpoint) {
  if (!isObj(checkpoint)) throw new TypeError('encodeWorld: Zwischenstand fehlt');
  return `{"type":${JSON.stringify(WORLD_FILE)},"format":${canonicalJson(checkpoint.format)},"world":${canonicalJson(checkpoint)}}\n`;
}

export function decodeWorld(text, options = {}) {
  let doc;
  try {
    doc = JSON.parse(typeof text === 'string' ? text : String(text));
  } catch (e) {
    fail('file', 'bad_json', `keine lesbare JSON-Datei (${e.message})`);
  }
  if (!isObj(doc)) fail('file', 'not_world_file', 'die Datei enthält kein Objekt');
  if (doc.type !== WORLD_FILE) fail('type', 'not_world_file', `keine Glimmertal-Weltdatei (type ${JSON.stringify(doc.type ?? null)})`, { theirs: doc.type ?? null });
  if (!isObj(doc.world)) fail('world', 'not_object', 'die Hülle enthält keine Welt');
  if (doc.format !== doc.world.format) {
    fail('format', 'format_mismatch', `Hülle (${JSON.stringify(doc.format ?? null)}) und Welt (${JSON.stringify(doc.world.format ?? null)}) nennen verschiedene Fassungen`, { theirs: doc.format ?? null });
  }
  const world = migrateWorld(doc.world, VERSIONS.world);
  return typeof options.validate === 'function' ? options.validate(world) : validateWorld(world, options);
}

export function validateWorld(value, { blocks, validatePlace } = {}) {
  if (!blocks || !isObj(blocks.index)) throw new TypeError('validateWorld: blocks.index fehlt');
  if (typeof validatePlace !== 'function') throw new TypeError('validateWorld: validatePlace fehlt');
  if (!isObj(value)) fail('world', 'not_object', 'kein Objekt');
  let cp;
  try { cp = JSON.parse(JSON.stringify(value)); } catch (e) { fail('world', 'not_object', `nicht als JSON darstellbar (${e.message})`); }

  if (!SUPPORTED.world.includes(cp.format)) {
    const newer = isInt(cp.format) && cp.format > Math.max(...SUPPORTED.world);
    fail('format', newer ? 'too_new' : 'unsupported_format', `Fassung ${JSON.stringify(cp.format ?? null)} wird nicht unterstützt (lesbar: ${SUPPORTED.world.join(', ')})`, { theirs: cp.format ?? null });
  }
  for (const key of FIELDS) if (cp[key] === undefined) fail(key, 'missing_field', 'Feld fehlt');
  for (const key of Object.keys(cp)) if (!FIELDS.includes(key)) fail(key, 'unknown_field', 'Feld gehört nicht zum Weltformat');
  if (!SUPPORTED.generator.includes(cp.generator)) {
    fail('generator', 'unsupported_generator', `Generator ${JSON.stringify(cp.generator)} wird nicht unterstützt (bekannt: ${SUPPORTED.generator.join(', ')})`, { theirs: cp.generator });
  }
  if (typeof cp.worldId !== 'string' || !WORLD_ID.test(cp.worldId)) fail('worldId', 'bad_id', 'Welt-ID fehlt oder ist ungültig');
  if (!isInt(cp.seed) || cp.seed < 0 || cp.seed > 0xffffffff) fail('seed', 'bad_seed', 'Startwert muss eine ganze Zahl 0…2³²−1 sein');

  const { bounds } = cp;
  if (!isObj(bounds) || !exactKeys(bounds, ['min', 'max']) || !triple(bounds.min, isInt) || !triple(bounds.max, isInt) || !bounds.min.every((n, i) => n < bounds.max[i])) {
    fail('bounds', 'bad_bounds', 'Grenzen müssen { min, max } aus ganzen Zahlen mit min < max sein');
  }
  if (![...bounds.min, ...bounds.max].every((n) => Math.abs(n) <= REACH) || bounds.max[1] - bounds.min[1] > HEIGHT) {
    fail('bounds', 'bad_bounds', `Grenzen müssen zwischen −${REACH} und ${REACH} liegen, bei höchstens ${HEIGHT} Höhe`);
  }
  const inBounds = (p) => p.every((n, i) => n >= bounds.min[i] && n < bounds.max[i]);
  if (!isInt(cp.rev) || cp.rev < 0) fail('rev', 'bad_rev', 'Revision muss eine ganze Zahl ≥ 0 sein');

  if (!Array.isArray(cp.places)) fail('places', 'bad_place', 'Ortsliste fehlt');
  const placeIds = new Set();
  cp.places.forEach((entry, i) => {
    const field = `places[${i}]`;
    if (!isObj(entry) || !exactKeys(entry, ['origin', 'place'])) fail(field, 'bad_place', 'Eintrag muss { origin, place } sein');
    if (!triple(entry.origin, isInt)) fail(`${field}.origin`, 'bad_place', 'Ursprung muss [x,y,z] aus ganzen Zahlen sein');
    try {
      entry.place = validatePlace(entry.place, blocks);
    } catch (err) {
      fail(`${field}.place${err?.field ? `.${err.field}` : ''}`, err?.reason ?? 'bad_place', err?.message ?? String(err), err?.blockId ? { blockId: err.blockId } : undefined);
    }
    if (placeIds.has(entry.place.id)) fail(`${field}.place.id`, 'duplicate_place', `Ort „${entry.place.id}“ steht doppelt in der Welt`);
    placeIds.add(entry.place.id);
  });

  if (!Array.isArray(cp.blockEdits)) fail('blockEdits', 'bad_edit', 'Liste der Blockänderungen fehlt');
  const seen = new Set();
  cp.blockEdits.forEach((e, i) => {
    const field = `blockEdits[${i}]`;
    if (!isObj(e) || !exactKeys(e, ['pos', 'blockId']) || !triple(e.pos, isInt)) fail(field, 'bad_edit', 'Eintrag muss { pos: [x,y,z], blockId } aus ganzen Zahlen sein');
    e.pos = e.pos.map((n) => n + 0);
    if (!inBounds(e.pos)) fail(`${field}.pos`, 'out_of_bounds', `Position ${e.pos.join(',')} liegt außerhalb der Weltgrenzen`);
    if (typeof e.blockId !== 'string' || !Object.hasOwn(blocks.index, e.blockId)) fail(`${field}.blockId`, 'unknown_block', `unbekannte Blockkennung ${JSON.stringify(e.blockId)}`, { blockId: e.blockId });
    const key = e.pos.join(',');
    if (seen.has(key)) fail(`${field}.pos`, 'duplicate_pos', `Position ${key} ist doppelt geändert`);
    seen.add(key);
  });
  cp.blockEdits.sort((a, b) => comparePos(a.pos, b.pos));

  if (!isObj(cp.actors)) fail('actors', 'actor_count', 'Figuren fehlen');
  const actorIds = Object.keys(cp.actors);
  if (actorIds.length !== 2) fail('actors', 'actor_count', `genau zwei Figuren nötig, gefunden ${actorIds.length}`);
  const slots = new Set();
  for (const id of actorIds) {
    const a = cp.actors[id];
    const field = `actors.${id}`;
    if (!isObj(a) || !exactKeys(a, ACTOR_FIELDS)) fail(field, 'bad_actor', `Figur muss genau { ${ACTOR_FIELDS.join(', ')} } sein`);
    if (a.id !== id || !WORLD_ID.test(id) || id in Object.prototype) fail(`${field}.id`, 'bad_actor', 'Figuren-ID fehlt, ist ungültig oder passt nicht zum Schlüssel');
    if (a.slot !== 1 && a.slot !== 2) fail(`${field}.slot`, 'bad_actor', 'Platz muss 1 oder 2 sein');
    if (slots.has(a.slot)) fail(`${field}.slot`, 'bad_actor', `Platz ${a.slot} ist doppelt vergeben`);
    slots.add(a.slot);
    if (!triple(a.pos, isNum)) fail(`${field}.pos`, 'bad_actor', 'Position muss [x,y,z] aus endlichen Zahlen sein');
    if (!isNum(a.yaw) || !isNum(a.pitch)) fail(`${field}.yaw`, 'bad_actor', 'Blickrichtung muss aus endlichen Zahlen bestehen');
  }

  if (!isObj(cp.clock) || !exactKeys(cp.clock, ['tick']) || !isInt(cp.clock.tick) || cp.clock.tick < 0) fail('clock', 'bad_clock', 'Uhr muss { tick } mit ganzer Zahl ≥ 0 sein');

  if (!isObj(cp.records)) fail('records', 'bad_records', 'Datensätze müssen ein Objekt { Sammlung: { ID: Wert } } sein');
  for (const [name, coll] of Object.entries(cp.records)) {
    if (name in Object.prototype) fail(`records.${name}`, 'bad_records', 'verbotener Name einer Sammlung');
    if (!isObj(coll)) fail(`records.${name}`, 'bad_records', 'Sammlung muss ein Objekt { ID: Wert } sein');
    const counter = Object.hasOwn(COUNTERS, name) ? COUNTERS[name] : null;
    for (const [id, v] of Object.entries(coll)) {
      const field = `records.${name}.${id}`;
      if (id in Object.prototype) fail(field, 'bad_record', 'verbotener Name eines Datensatzes');
      if (!isObj(v)) fail(field, 'bad_record', 'Datensatz muss ein Objekt sein');
      if (counter && !counter[0](v)) fail(field, 'bad_record', counter[1]);
    }
  }
  for (const [id, inv] of Object.entries(cp.records.inventory ?? {})) checkInventory(inv, `records.inventory.${id}`, blocks);
  if (cp.records.world?.info !== undefined) {
    const { info } = cp.records.world;
    if (!isObj(info) || typeof info.name !== 'string' || info.name.length < 1 || info.name.length > NAME_MAX) {
      fail('records.world.info', 'bad_record', `Weltname muss 1 bis ${NAME_MAX} Zeichen lang sein`);
    }
    if (info.content !== undefined) {
      const c = info.content;
      if (isInt(c) && c > CONTENT) fail('records.world.info.content', 'too_new', `Inhaltsstand ${c} ist neuer als ${CONTENT}. Bitte Glimmertal aktualisieren.`, { theirs: c });
      if (!isInt(c) || c < 1) fail('records.world.info.content', 'bad_record', `Inhaltsstand muss eine ganze Zahl von 1 bis ${CONTENT} sein`);
    }
    if (info.patched !== undefined && !(Array.isArray(info.patched) && info.patched.every((id) => typeof id === 'string' && STEP_ID.test(id)))) {
      fail('records.world.info.patched', 'bad_record', 'patched muss eine Liste von Schrittkennungen sein');
    }
  }

  if (!isObj(cp.lastActions)) fail('lastActions', 'bad_last_action', 'lastActions muss ein Objekt { Figuren-ID: Ergebnis } sein');
  for (const [id, r] of Object.entries(cp.lastActions)) {
    const field = `lastActions.${id}`;
    if (!actorIds.includes(id)) fail(field, 'bad_last_action', 'gehört zu keiner Figur dieser Welt');
    if (!isObj(r) || !exactKeys(r, LAST_FIELDS) || !isInt(r.actionId) || r.actionId < 0 || typeof r.accepted !== 'boolean'
      || !(r.reason === null || typeof r.reason === 'string') || !(r.rev === null || (isInt(r.rev) && r.rev >= 0))) {
      fail(field, 'bad_last_action', 'Ergebnis muss { actionId, accepted, reason, rev } sein');
    }
  }
  return cp;
}

/** Inventar aus 9.7: { items: { [itemId]: anzahl ≥ 0 }, bar?: [itemId oder null × 9] }, Kennungen aus knownItem. */
function checkInventory(inv, field, blocks) {
  if (!isObj(inv) || !isObj(inv.items) || !Object.keys(inv).every((k) => k === 'items' || k === 'bar')) fail(field, 'bad_record', 'Inventar muss { items, bar? } sein');
  const unknown = (f, id) => fail(f, 'unknown_item', `unbekannter Gegenstand ${JSON.stringify(id)}`, { itemId: id });
  for (const [item, n] of Object.entries(inv.items)) {
    if (!isInt(n) || n < 0) fail(`${field}.items.${item}`, 'bad_record', 'Anzahl muss eine ganze Zahl ≥ 0 sein');
    if (!knownItem(blocks, item)) unknown(`${field}.items.${item}`, item);
  }
  if (inv.bar !== undefined && (!Array.isArray(inv.bar) || inv.bar.length !== BAR_SLOTS || !inv.bar.every((b) => b === null || typeof b === 'string'))) {
    fail(`${field}.bar`, 'bad_record', `Leiste muss ${BAR_SLOTS} Plätze aus Kennung oder null haben`);
  }
  inv.bar?.forEach((b, i) => { if (b !== null && !knownItem(blocks, b)) unknown(`${field}.bar[${i}]`, b); });
}
