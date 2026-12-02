// migrations.js — Glimmertal: Weltdokumente älterer Formatfassungen auf die aktuelle heben, ältere Inhaltsstände nachrüsten.
// Eigentümer: P. Vertrag: technik.md 5, 9.2 und 11.10.
// Rein: importiert versions.js, state.js und reine Module aus sim/ und content/, kein DOM. Läuft im Browser, im Worker und
// in Node. Keine Zufallszahlen, keine Wanduhr: dieselben Eingaben ergeben auf jedem Gerät dieselbe Änderung.
//
// Formatfassung (Aufbau des Weltdokuments)
//   migrateWorld(state, target = VERSIONS.world, migrations = MIGRATIONS) → unabhängige Kopie in der Zielfassung
//       Das Original bleibt unverändert. Gleiche Fassung: nur die Kopie. Danach prüft codec.js den Stand mit validateWorld.
//   MIGRATIONS[v](state) → Stand  hebt Format v auf v+1. Bekommt eine eigene Kopie und darf sie ändern. Nur anhängen,
//       bestehende Schritte nie ändern. Für Format 1 gibt es noch keinen Schritt.
//   WorldError { name: 'WorldError', field, reason, code (= reason), theirs?, blockId?, itemId? }   auch über codec.js exportiert
//
// Inhaltsstand (was eine Welt vom Spiel mitbekommen hat, technik.md 11.10)
//   CONTENT = 2                   aktueller Inhaltsstand. Steht in records.world.info.content.
//   contentOf(state) → Zahl       records.world.info.content, ohne (gültige) Angabe 1
//   upgradeContent(state, { patches = [], kit, getBlock, blocks? }) → Delta oder null
//       Rein und deterministisch. null: nichts zu tun (Inhaltsstand ≥ CONTENT). Sonst genau eine Änderung im Format Delta
//       (technik.md 2) mit prevRev: rev, rev: rev + 1, cause: 'content.2'. applyDelta aus state.js bildet daraus den neuen
//       Stand, die Sitzung schreibt sie ins Journal wie jede andere Revision. Inhalt:
//         records  inventory je Figur: kit.each, für die Figur auf Platz 1 zusätzlich kit.shared, je Posten give und toBar
//                  (sim/inventory.js) in der Reihenfolge des kit-Objekts, erst each, dann shared
//                  purse.main = { coins: kit.coins } · energy je Figur voll ({ value: max, max }, energyOf aus sim/clock.js)
//                  calendar.main, farmday.main, tradeday.main = { day: heute } (dayOf aus sim/clock.js)
//                  world.info = { …bisherige Angaben, content: 2 }; ohne Weltnamen gilt worldName (state.js)
//         blocks   jede Zelle aus patches, an der der Block der Welt noch `from` ist, wird `to`. Die Patches gelten der Reihe
//                  nach: ein späterer sieht die Zellen der früheren schon geändert. Zellen außerhalb der Weltgrenzen und
//                  Zellen mit from === to ändern nichts.
//       Kanonisch: Blockänderungen nach y, z, x (wie world.edits()), Datensätze nach Sammlung und Kennung. Zwei Geräte, die
//       denselben Stand mit denselben Eingaben heben, erhalten dieselbe Änderung und denselben Fingerabdruck.
//       patches  = [{ id, cells: [{ pos: [x,y,z] Welt, from: blockId, to: blockId }…] }…]   HOF_PATCHES (technik.md 11.7)
//       kit      = { each: { [itemId]: n }, shared: { [itemId]: n }, coins }               WORLD.kit (content/catalog.js)
//       getBlock = (x, y, z) → blockId      Block der Welt dieses Stands (world/chunks.js), nur nötig, wenn patches Zellen haben
//       blocks   = Laufzeitpalette (createBlocks), wahlfrei; Vorgabe ist die ausgelieferte Blocktabelle
//       Wirft WorldError: unknown_block (Block in from oder to unbekannt), bad_edit (Zelle in falscher Form),
//       unknown_item (Gegenstand im kit unbekannt, knownItem), bad_actor (keine Figur auf Platz 1). TypeError bei falscher
//       Form von kit oder fehlendem getBlock.
//
// Gründe beim Heben: not_object (kein Objekt) · unsupported_format (unbekannte Fassung oder kein Weg zur Zielfassung) ·
//   too_new (neuer als die Zielfassung, diese App ist zu alt) · bad_migration (ein Schritt lieferte nicht die nächste Fassung)

import { VERSIONS } from '../versions.js';
import { worldName } from '../state.js';
import { createBlocks } from '../content/blocks.js';
import { knownItem } from '../content/items.js';
import { inventoryOf, give, toBar } from '../sim/inventory.js';
import { dayOf, energyOf } from '../sim/clock.js';

/** Fehler eines Weltdokuments: `field` nennt die Stelle (`format`, `blockEdits[3].blockId`), `reason` eine feste Kennung. */
export class WorldError extends Error {
  constructor(field, reason, text, extra) {
    super(`Welt ungültig · ${field}: ${text}`);
    this.name = 'WorldError';
    this.field = field;
    this.reason = reason;
    this.code = reason;
    if (extra) Object.assign(this, extra);
  }
}

/** Schritte je Ausgangsfassung: MIGRATIONS[v] hebt v auf v+1. */
export const MIGRATIONS = Object.freeze([]);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function migrateWorld(state, target = VERSIONS.world, migrations = MIGRATIONS) {
  if (!Number.isInteger(target) || target < 1) throw new TypeError(`migrateWorld: ungültige Zielfassung ${JSON.stringify(target)}`);
  if (!isObj(state)) throw new WorldError('world', 'not_object', 'kein Objekt');
  const from = state.format;
  if (!Number.isInteger(from) || from < 1) {
    throw new WorldError('format', 'unsupported_format', `Fassung ${JSON.stringify(from ?? null)} ist unbekannt`, { theirs: from ?? null });
  }
  if (from > target) {
    throw new WorldError('format', 'too_new', `Fassung ${from} ist neuer als ${target}. Bitte Glimmertal aktualisieren.`, { theirs: from });
  }
  let next = JSON.parse(JSON.stringify(state));
  for (let v = from; v < target; v += 1) {
    const step = migrations[v];
    if (typeof step !== 'function') {
      throw new WorldError('format', 'unsupported_format', `Fassung ${from} lässt sich nicht auf ${target} heben (kein Schritt ${v} → ${v + 1})`, { theirs: from });
    }
    next = step(next);
    if (!isObj(next) || next.format !== v + 1) {
      throw new WorldError('format', 'bad_migration', `der Schritt ${v} → ${v + 1} lieferte Fassung ${JSON.stringify(next?.format ?? null)}`, { theirs: from });
    }
  }
  return next;
}

// ---------------------------------------------------------------------------
// Inhaltsstand (technik.md 11.10)
// ---------------------------------------------------------------------------

/** Aktueller Inhaltsstand: 2 = Hof (Phase 2). */
export const CONTENT = 2;

/** Inhaltsstand eines Stands. Ohne gültige Angabe 1 (alle Welten vor Phase 2). */
export function contentOf(state) {
  const c = state?.records?.world?.info?.content;
  return Number.isInteger(c) && c >= 1 ? c : 1;
}

let shipped = null;
const shippedBlocks = () => (shipped ??= createBlocks());
const isInt = (v) => Number.isInteger(v);
const comparePos = (a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0];
const byCollectionAndId = (a, b) => (a.collection < b.collection ? -1 : a.collection > b.collection ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Posten eines kit-Teils prüfen: { [itemId]: ganze Zahl > 0 }, jede Kennung bekannt. → [[itemId, n]…] in Objektreihenfolge */
function kitPart(part, name, blocks) {
  if (part === undefined) return [];
  if (!isObj(part)) throw new TypeError(`upgradeContent: kit.${name} muss ein Objekt { Kennung: Anzahl } sein`);
  return Object.entries(part).map(([itemId, n]) => {
    if (!Number.isSafeInteger(n) || n < 1) throw new TypeError(`upgradeContent: kit.${name}.${itemId} muss eine ganze Zahl > 0 sein`);
    if (!knownItem(blocks, itemId)) throw new WorldError(`kit.${name}.${itemId}`, 'unknown_item', `unbekannter Gegenstand ${JSON.stringify(itemId)}`, { itemId });
    return [itemId, n];
  });
}

/** Blockänderungen aus patches: nur wo die Welt (samt früherer Patches) noch `from` trägt. → [BlockEdit…] nach y, z, x */
function patchEdits(state, patches, getBlock, blocks) {
  if (!Array.isArray(patches)) throw new TypeError('upgradeContent: patches muss eine Liste sein');
  const known = (id) => typeof id === 'string' && Object.hasOwn(blocks.index, id);
  const { min, max } = state.bounds;
  const inBounds = (p) => p.every((n, i) => n >= min[i] && n < max[i]);
  const now = new Map();                                 // 'x,y,z' → { pos, blockId } nach den bisherigen Patches
  const changed = new Set();
  patches.forEach((patch, i) => {
    if (!isObj(patch) || !Array.isArray(patch.cells)) throw new WorldError(`patches[${i}]`, 'bad_edit', 'Patch muss { id, cells: [...] } sein');
    patch.cells.forEach((cell, j) => {
      const field = `patches[${i}].cells[${j}]`;
      if (!isObj(cell) || !Array.isArray(cell.pos) || cell.pos.length !== 3 || !cell.pos.every(isInt)) {
        throw new WorldError(field, 'bad_edit', 'Zelle muss { pos: [x,y,z] aus ganzen Zahlen, from, to } sein');
      }
      for (const key of ['from', 'to']) {
        if (!known(cell[key])) throw new WorldError(`${field}.${key}`, 'unknown_block', `unbekannte Blockkennung ${JSON.stringify(cell[key] ?? null)}`, { blockId: cell[key] });
      }
      const pos = cell.pos.map((n) => n + 0);           // aus −0 wird 0
      if (!inBounds(pos) || cell.from === cell.to) return;
      if (typeof getBlock !== 'function') throw new TypeError('upgradeContent: getBlock fehlt');
      const key = pos.join(',');
      const current = now.has(key) ? now.get(key).blockId : getBlock(pos[0], pos[1], pos[2]);
      if (current !== cell.from) return;
      now.set(key, { pos, blockId: cell.to });
      changed.add(key);
    });
  });
  return [...changed].map((key) => now.get(key)).sort((a, b) => comparePos(a.pos, b.pos));
}

export function upgradeContent(state, { patches = [], kit, getBlock, blocks = shippedBlocks() } = {}) {
  if (!isObj(state) || !isObj(state.actors) || !isObj(state.records) || !isObj(state.bounds)) throw new WorldError('world', 'not_object', 'kein Zwischenstand');
  if (contentOf(state) >= CONTENT) return null;
  if (!blocks || !isObj(blocks.index)) throw new TypeError('upgradeContent: blocks.index fehlt');
  if (!isObj(kit)) throw new TypeError('upgradeContent: kit fehlt');
  if (!Number.isSafeInteger(kit.coins) || kit.coins < 0) throw new TypeError('upgradeContent: kit.coins muss eine ganze Zahl ≥ 0 sein');
  const each = kitPart(kit.each, 'each', blocks);
  const shared = kitPart(kit.shared, 'shared', blocks);
  const edits = patchEdits(state, patches, getBlock, blocks);

  const actorIds = Object.keys(state.actors).sort();
  const first = actorIds.find((id) => state.actors[id]?.slot === 1);
  if (shared.length && !first) throw new WorldError('actors', 'bad_actor', 'keine Figur auf Platz 1 für die gemeinsame Ausstattung');
  const day = dayOf(state);
  const records = [];
  for (const id of actorIds) {
    let inv = inventoryOf(state, id);
    for (const [itemId, n] of id === first ? [...each, ...shared] : each) inv = toBar(give(inv, itemId, n), itemId);
    records.push({ collection: 'inventory', id, value: inv });
    const { max } = energyOf(state, id);
    records.push({ collection: 'energy', id, value: { value: max, max } });
  }
  records.push({ collection: 'purse', id: 'main', value: { coins: kit.coins } });
  for (const collection of ['calendar', 'farmday', 'tradeday']) records.push({ collection, id: 'main', value: { day } });
  const info = isObj(state.records.world?.info) ? state.records.world.info : {};
  records.push({ collection: 'world', id: 'info', value: { ...JSON.parse(JSON.stringify(info)), name: worldName(state), content: CONTENT } });
  records.sort(byCollectionAndId);

  return { worldId: state.worldId, prevRev: state.rev, rev: state.rev + 1, cause: `content.${CONTENT}`, blocks: edits, records };
}
