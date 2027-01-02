// migrations.js — Glimmertal: Weltdokumente älterer Formatfassungen auf die aktuelle heben, ältere Inhaltsstände nachrüsten.
// Eigentümer: P. Vertrag: technik.md 5, 9.2, 11.10, 13, 14, 15.6 und 18.
// Rein: kann die Blockwelt lesen, kein DOM. Läuft im Browser, im Worker und
// in Node. Keine Zufallszahlen, keine Wanduhr: dieselben Eingaben ergeben auf jedem Gerät dieselbe Änderung.
//
// Formatfassung (Aufbau des Weltdokuments)
//   migrateWorld(state, target = VERSIONS.world, migrations = MIGRATIONS) → unabhängige Kopie in der Zielfassung
//       Das Original bleibt unverändert. Gleiche Fassung: nur die Kopie. Danach prüft codec.js den Stand mit validateWorld.
//   MIGRATIONS[v](state) → Stand  hebt Format v auf v+1. Bekommt eine eigene Kopie und darf sie ändern. Nur anhängen,
//       bestehende Schritte nie ändern. Für Format 1 gibt es noch keinen Schritt.
//   WorldError { name: 'WorldError', field, reason, code (= reason), theirs?, blockId?, itemId? }   auch über codec.js exportiert
//
// Inhaltsstand (technik.md 11.10)
//   CONTENT = 6 · contentOf(state) liest die Fassung, ohne Angabe 1.
//   Stand 2 Hof · 3 Bruchlandung und Altwald (prolog, altwald) · 4 Spiegelsee, Kammgebirge, Dämmermoor (je ein gleichnamiges
//   Kapitel) · 5 Himmelsinseln mit den Kapiteln finale und folgejahr · 6 Korrekturen der Stufen 3 und 4, ohne neues Gebiet: die
//   Schritte aus content-6/index.js. CONTENT_STEPS nennt Gebiete und Kapitel der Stände ab 4.
//   storyPlacement(state, { initialize = false }) → { origin, anchors } oder null für Sonderwelten oder fehlenden Platz.
//       Nur für Generator 1 bis 3 mit dem Hof Weidenhang, nie für Generator 0 oder die Hofprobe.
//       origin ist der Weltursprung von Altwald. anchors enthält freie Ersatzmarken unter
//       'placeId/anchorId'. Den Resolver je Öffnen vor dem ersten Simulationstick aufrufen.
//       initialize prüft einen frischen Baumeisterstand auf Inhalt 3 vor dem Eintragen seiner Kapitel.
//   regionPlacements(state, woodland, { target = CONTENT } = {}) → [{ origin, place }…] in der Reihenfolge von CONTENT_STEPS.
//       Ohne woodland (storyPlacement) leer. Je Inhaltsstand werden seine Gebiete gemeinsam platziert: ein gespeicherter
//       Ursprung (records.storyPlace[id].origin) gilt fest, sonst sucht findOrigin die nächste freie Box. Es zählen die Maße, die
//       ein Gebiet schon immer hatte (REGIONS[].low), seine volle Höhe bekommt es danach, wenn darüber frei ist. Belegt sind alle
//       spielbaren Orte, der Altwald, die schon platzierten Gebiete, jede Spieleränderung (auch Luft) und die Figuren.
//       Findet ein Stand nicht für alle seine Gebiete Platz, endet die Liste vor ihm: ohne Platz für die Himmelsinseln
//       bleiben die drei Gebiete von Stand 4, ohne Platz für diese bleibt die Liste leer. Die Himmelsinseln behalten ihre
//       Höhe (die Wiese liegt auf Talhöhe, die Inseln darüber) und weichen nur waagrecht aus. Gastgeberin und Gast leiten
//       aus demselben Spielstand dieselbe Liste ab, auch bevor die Inhaltsrevision geschrieben ist.
//   contentFor(placement, regions, target = CONTENT) → Inhaltsstand, den diese Platzierung trägt: 2 ohne Altwald, sonst 3 und je
//       vollständig platziertem Stand aus CONTENT_STEPS dessen Nummer, höchstens target. Stand 6 folgt damit immer auf 5.
//   storyStartRecords(state, placement, regions = []) → Sammlungen story und storyPlace für frische, geeignete Hofentwürfe
//       und für upgradeContent. Kapitelstarts { step: erster Schritt, done: [] } für prolog, altwald und die Kapitel jedes
//       vollständig platzierten Stands, storyPlace[id] = { origin } je Gebiet. Vorhandene Einträge bleiben unangetastet.
//   upgradeContent(state, { patches, kit, getBlock, blocks?, placement = storyPlacement(state), regions?, target = CONTENT, name = null })
//       → genau ein Delta oder null. 1 → 2 ergänzt Ausstattung, Hofpatches und Tagesdaten.
//       2 → 3 ergänzt Ortsdatensatz und Kapitelstarts, 3 → 4 die drei Gebiete samt Kapiteln, 4 → 5 storyPlace.himmelsinseln
//       sowie story.finale und story.folgejahr. Alle offenen Schritte teilen sich eine Revision (cause 'content.<Stand>').
//       regions (wie aus regionPlacements) wird auf target gekürzt. Die vorhandenen Orte, Figuren, Spieleränderungen und
//       Datensätze bleiben erhalten. Ohne Platz bleibt es beim höchsten Stand, der passt (2, 3 oder 4).
//       5 → 6 läuft über die Schritte in content-6/index.js, jeder für sich. Welche gelaufen sind, steht in world.info.patched. Ein
//       Schritt wartet auf seine Orte: Ohne Platz für die Himmelsinseln bleibt die Welt auf Stand 4 und bekommt trotzdem alles, was
//       nicht an ihnen hängt, genau einmal. Kommen die Inseln später, folgt nur noch der Rest.
//       Wirft ein Schritt oder verstößt er gegen seinen Vertrag, wirft upgradeContent, und es gibt kein Delta.
//       name: neuer Name der Welt in derselben Revision, sonst behält sie ihren.
//       target = 2 reproduziert den gespeicherten Stand des früheren Hofaufstiegs, target = 4 den der Fassung 0.9, target = 5 den
//       der Fassungen 0.95 bis 1.1.
//   openSteps(state, steps = CONTENT_6) → Schritte, die in dieser Welt noch ausstehen, ohne Blick auf ihre Orte. Eine neue Welt
//       beginnt auf Stand 6 ohne patched, dort steht nichts aus.
//   liftDue(state) → boolean   lohnt sich der Aufruf von upgradeContent?
//
// Gründe beim Heben: not_object (kein Objekt) · unsupported_format (unbekannte Fassung oder kein Weg zur Zielfassung) ·
//   too_new (neuer als die Zielfassung, diese App ist zu alt) · bad_migration (ein Schritt lieferte nicht die nächste Fassung)

import { VERSIONS, STORY_GENERATORS } from '../versions.js';
import { worldName } from '../state.js';
import { createBlocks } from '../content/blocks.js';
import { knownItem } from '../content/items.js';
import { inventoryOf, give, toBar } from '../sim/inventory.js';
import prolog from '../content/chapters/prolog.js';
import altwaldChapter from '../content/chapters/altwald.js';
import altwald, { ALTWALD_ORIGIN } from '../content/places/altwald.js';
import { playablePlaces, REGIONS, STORY_CHAPTERS } from '../content/catalog.js';
import { createWorld } from '../world/chunks.js';
import { BODY } from '../world/collision.js';
import { dayOf, energyOf } from '../sim/clock.js';
import { SIM_ONLY } from '../sim/actions.js';
import { CONTENT_6 } from './content-6/index.js';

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

/** Aktueller Inhaltsstand: 2 = Hof, 3 = Bruchlandung und Altwald, 4 = drei Gebiete, 5 = Himmelsinseln, Finale, Folgejahr, 6 = Korrekturen. */
export const CONTENT = 6;

/**
 * Inhaltsstände ab 4: Gebiete aus REGIONS (nach Orts-ID), die gemeinsam platziert werden, und Kapitel aus STORY_CHAPTERS,
 * die mit ihnen beginnen. Nur anhängen. Ein Gebiet in REGIONS ohne Stand hier kommt nicht in bestehende Welten.
 */
export const CONTENT_STEPS = Object.freeze([
  Object.freeze({ content: 4, regions: Object.freeze(['spiegelsee', 'kammgebirge', 'daemmermoor']), chapters: Object.freeze(['spiegelsee', 'kammgebirge', 'daemmermoor']) }),
  Object.freeze({ content: 5, regions: Object.freeze(['himmelsinseln']), chapters: Object.freeze(['finale', 'folgejahr']) }),
  Object.freeze({ content: 6, regions: Object.freeze([]), chapters: Object.freeze([]) }),
]);
/** Gebiete, die beim Ausweichen ihre Höhe behalten. */
const KEEP_HEIGHT = new Set(['himmelsinseln']);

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
  const playerEdits = new Set((state.blockEdits ?? []).map(({ pos }) => pos.join(',')));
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
      if (playerEdits.has(key)) return;
      const current = now.has(key) ? now.get(key).blockId : getBlock(pos[0], pos[1], pos[2]);
      if (current !== cell.from) return;
      now.set(key, { pos, blockId: cell.to });
      changed.add(key);
    });
  });
  return [...changed].map((key) => now.get(key)).sort((a, b) => comparePos(a.pos, b.pos));
}

const chapters = [prolog, altwaldChapter];
const placedBox = ({ origin, place }) => ({ min: origin, max: origin.map((n, i) => n + place.size[i]) });
const fits = (box, bounds) => box.min.every((n, i) => n >= bounds.min[i] && box.max[i] <= bounds.max[i]);
const intersects = (a, b) => a.min.every((n, i) => n < b.max[i] && b.min[i] < a.max[i]);
const atCell = (pos) => ({ min: pos, max: pos.map((n) => n + 1) });
const isCell = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isSafeInteger);
/** Zellen, die eine Figur belegt: { min, max } mit max ausgeschlossen. */
const figureBox = ({ pos: [x, y, z] }) => ({
  min: [Math.floor(x - BODY.radius), Math.floor(y), Math.floor(z - BODY.radius)],
  max: [Math.ceil(x + BODY.radius), Math.ceil(y + BODY.height), Math.ceil(z + BODY.radius)],
});
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

/**
 * Findet die nächstgelegene freie Ortsbox. Ein Wechsel der Höhe kommt nach allen freien Lagen auf der bevorzugten Höhe.
 * keepHeight: nur die bevorzugte Höhe, und nur wenn die Box dort in die Weltgrenzen passt.
 */
function findOrigin(state, places, place = altwald, preferredOrigin = ALTWALD_ORIGIN, { keepHeight = false } = {}) {
  const blockers = [
    ...places.map(placedBox),
    ...state.blockEdits.map(({ pos }) => atCell(pos)),
    ...Object.values(state.actors).map(figureBox),
  ];
  const { bounds } = state;
  const max = bounds.max.map((n, i) => n - place.size[i]);
  if (max.some((n, i) => n < bounds.min[i])) return null;
  const preferred = preferredOrigin.map((n, i) => clamp(n, bounds.min[i], max[i]));
  if (keepHeight && preferred[1] !== preferredOrigin[1]) return null;
  const available = (origin) => {
    const box = placedBox({ origin, place });
    return !blockers.some((blocker) => intersects(box, blocker));
  };
  if (available(preferred)) return preferred;

  // Die nächstgelegene freie Box berührt pro abweichender Achse eine Grenze oder den Rand eines Hindernisses.
  // Deshalb genügen dessen beide Randpositionen und der bevorzugte Wert je Achse.
  const axes = preferred.map((p, i) => [...new Set([p, ...blockers.flatMap((b) => [b.min[i] - place.size[i], b.max[i]])])]
    .filter((n) => n >= bounds.min[i] && n <= max[i])
    .sort((a, b) => Math.abs(a - p) - Math.abs(b - p) || a - b));
  for (const y of keepHeight ? [preferred[1]] : axes[1]) {
    let best = null;
    let distance = Infinity;
    for (const z of axes[2]) {
      const dz = Math.abs(z - preferred[2]);
      if (dz >= distance) break;
      for (const x of axes[0]) {
        const d = dz + Math.abs(x - preferred[0]);
        if (d >= distance) break;
        if (available([x, y, z])) {
          best = [x, y, z];
          distance = d;
          break;
        }
      }
    }
    if (best) return best;
  }
  return null;
}

function fallbackAnchors(state, places, origin) {
  const marks = prolog.steps.flatMap((step) => step.mark ? [step.mark] : []);
  const anchorKey = (placeId, anchorId) => placeId + '/' + anchorId;
  const available = new Map(places.flatMap(({ origin, place }) =>
    place.anchors.map(({ id, pos }) => [anchorKey(place.id, id), pos.map((n, i) => n + origin[i])])));
  const missing = marks.filter(({ placeId, anchorId }) => {
    const pos = available.get(anchorKey(placeId, anchorId));
    return !pos || !fits(atCell(pos), state.bounds);
  });
  if (!missing.length) return {};

  const world = createWorld({ meta: state, places, blocks: shippedBlocks(), edits: state.blockEdits });
  const solid = (pos) => shippedBlocks().list[world.getIndex(...pos)].solid;
  const open = ([x, y, z]) => world.inBounds(x, y - 1, z) && world.inBounds(x, y + 1, z) &&
    solid([x, y - 1, z]) && world.getIndex(x, y, z) === 0 && world.getIndex(x, y + 1, z) === 0;
  const first = Object.values(state.actors).find((actor) => actor.slot === 1);
  const entry = altwald.anchors.find((a) => a.id === 'eingang').pos.map((n, i) => n + origin[i]);
  const offsets = [0, -1, 1, -2, 2, -3, 3, -4, 4];
  return Object.fromEntries(missing.map(({ placeId, anchorId }) => {
    const nearby = places.find(({ place }) => place.id === placeId);
    const start = available.get(anchorKey(placeId, 'spawn.1')) ??
      (nearby && nearby.place.anchors.length ? available.get(anchorKey(placeId, nearby.place.anchors[0].id)) : null) ??
      first.pos.map(Math.floor);
    for (const dy of offsets) for (const dz of offsets) for (const dx of offsets) {
      const pos = [start[0] + dx, start[1] + dy, start[2] + dz];
      if (open(pos)) return [anchorKey(placeId, anchorId), pos];
    }
    return [anchorKey(placeId, anchorId), entry];
  }));
}

export function storyPlacement(state, { initialize = false } = {}) {
  if (!STORY_GENERATORS.includes(state.generator) || state.records.story?.fadenprobe ||
      !state.places.some(({ place }) => place.id === 'weidenhang')) return null;
  const places = playablePlaces(state);
  const installed = places.find(({ place }) => place.id === altwald.id);
  const saved = state.records.storyPlace?.altwald;
  if (contentOf(state) >= 3 && isCell(saved?.origin) && isObj(saved.anchors) &&
      Object.values(saved.anchors).every((pos) => isCell(pos) && fits(atCell(pos), state.bounds)) && fits(placedBox({ origin: saved.origin, place: altwald }), state.bounds)) {
    return structuredClone(saved);
  }
  if (contentOf(state) >= 3 && !installed && !initialize) return null;
  const origin = installed ? [...installed.origin] : findOrigin(state, places);
  if (!origin) return null;
  return { origin, anchors: fallbackAnchors(state, places, origin) };
}

/** Gebiete je Inhaltsstand gemeinsam platzieren. Gespeicherte Ursprünge bleiben auch nach späteren Umbauten fest. */
export function regionPlacements(state, woodland, { target = CONTENT } = {}) {
  if (!woodland) return [];
  let occupied = [...playablePlaces(state)];
  if (!occupied.some(({ place }) => place.id === altwald.id)) occupied.push({ place: altwald, origin: woodland.origin });
  const result = [];
  // Gesucht wird mit den Maßen, die ein Gebiet schon immer hatte (low): So bleibt es in jeder älteren Welt, wo es war. Danach bekommt es
  // seine volle Höhe, außer die Weltdecke oder ein anderer Ort liegt darüber (W4, Spiegelsee).
  const grown = () => result.map((entry) => {
    const region = REGIONS.find(({ low }) => low && low === entry.place);
    if (!region) return entry;
    const box = placedBox({ place: region.place, origin: entry.origin });
    const others = [...occupied, ...result].filter(({ place }) => place.id !== entry.place.id).map(placedBox);
    return fits(box, state.bounds) && !others.some((other) => intersects(box, other)) ? { place: region.place, origin: entry.origin } : entry;
  });
  for (const step of CONTENT_STEPS) {
    if (step.content > target) break;
    const trial = [...occupied];
    const group = [];
    for (const id of step.regions) {
      const region = REGIONS.find(({ place }) => place.id === id);
      if (!region) return grown();
      const { origin: preferred } = region, place = region.low ?? region.place;
      const installed = trial.find((entry) => entry.place.id === place.id);
      const saved = state.records.storyPlace?.[place.id]?.origin;
      let origin = installed?.origin;
      if (!origin && isCell(saved) && fits(placedBox({ place, origin: saved }), state.bounds)) origin = saved;
      if (!origin) origin = findOrigin(state, trial, place, preferred, { keepHeight: KEEP_HEIGHT.has(place.id) });
      if (!origin) return grown();
      const entry = installed ?? { place, origin: [...origin] };
      if (!installed) trial.push(entry);
      group.push(entry);
    }
    occupied = trial;
    result.push(...group);
  }
  return grown();
}

/** Vollständig platzierte Stände aus CONTENT_STEPS, in Reihenfolge und ohne Lücke. */
function placedSteps(regions) {
  const ids = new Set(regions.map(({ place }) => place.id));
  const steps = [];
  for (const step of CONTENT_STEPS) {
    if (!step.regions.every((id) => ids.has(id))) break;
    steps.push(step);
  }
  return steps;
}

export function contentFor(placement, regions = [], target = CONTENT) {
  if (!placement) return Math.min(2, target);
  return placedSteps(regions).filter((step) => step.content <= target).at(-1)?.content ?? Math.min(3, target);
}

export function storyStartRecords(state, placement, regions = []) {
  const steps = placedSteps(regions);
  const placed = new Set(steps.flatMap((step) => step.regions));
  const story = { ...state.records.story };
  const storyPlace = { ...state.records.storyPlace, [altwald.id]: placement };
  for (const { place, origin } of regions) if (placed.has(place.id)) storyPlace[place.id] ??= { origin: [...origin] };
  const started = [...chapters, ...steps.flatMap((step) => step.chapters.map((id) => STORY_CHAPTERS[id]))].filter(Boolean);
  for (const chapter of started) story[chapter.id] ??= { step: chapter.steps[0].id, done: [] };
  return { story, storyPlace };
}

function addFarm(state, { patches, kit, getBlock, blocks }) {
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
  return { edits, records };
}

// ---------------------------------------------------------------------------
// Inhaltsstand 6: die Schritte aus content-6/index.js (technik.md 18)
// ---------------------------------------------------------------------------

const patchedOf = (state) => { const list = state.records?.world?.info?.patched; return Array.isArray(list) ? list : null; };

export function openSteps(state, steps = CONTENT_6) {
  const done = patchedOf(state);
  if (!done && contentOf(state) >= 6) return [];
  return steps.filter(({ id, run }) => typeof run === 'function' && !done?.includes(id));
}

export const liftDue = (state) => contentOf(state) < CONTENT || openSteps(state).length > 0;

const keyOf = (pos) => pos.join(',');
const recordKey = ({ collection, id }) => `${collection}/${id}`;
const withRecords = (records, changes) => {
  const next = { ...records };
  for (const { collection, id, value } of changes) next[collection] = { ...next[collection], [id]: value };
  return next;
};

/** Tief einfrieren. Nur für eigene Kopien. */
function freeze(value) {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); for (const v of Object.values(value)) freeze(v); }
  return value;
}
const frozenCopy = (value) => freeze(structuredClone(value));
/** Übersteht der Wert JSON unverändert? Sonst stünde nach dem Senden und Speichern etwas anderes da als bei der Gastgeberin. */
function isData(v) {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return Array.from(v).every(isData);
  return typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v)) && Object.values(v).every(isData);
}

/** Beitrag eines Schritts gegen den Vertrag prüfen. wrote: was frühere Schritte dieser Umstellung geschrieben haben. */
function checkStep(step, out, { state, blocks, own, wrote }) {
  const bad = (what, text) => { throw new WorldError(`content.6.${step.id}`, 'bad_step', `Schritt ${step.id} ${text}`, { what }); };
  if (!isObj(out) || Object.getPrototypeOf(out) !== Object.prototype || Object.keys(out).some((key) => key !== 'blocks' && key !== 'records')) bad('shape', 'muss { blocks?, records? } oder null liefern');
  const { blocks: cells = [], records = [] } = out;
  if (!Array.isArray(cells) || !Array.isArray(records)) bad('shape', 'muss Listen liefern');
  const { min, max } = state.bounds;
  for (const cell of cells) {
    if (!isObj(cell) || !isCell(cell.pos) || !cell.pos.every((n, i) => n >= min[i] && n < max[i])) bad('cell', `nennt die ungültige Zelle ${JSON.stringify(cell?.pos ?? null)}`);
    if (typeof cell.blockId !== 'string' || !Object.hasOwn(blocks.index, cell.blockId)) bad('block', `setzt den unbekannten Block ${JSON.stringify(cell.blockId ?? null)}`);
    const key = keyOf(cell.pos);
    if (own.has(key)) bad('own_build', `überschreibt die eigene Änderung der Welt bei ${key}`);
    if (wrote.has(key)) bad('twice', `schreibt die Zelle ${key} noch einmal`);
    wrote.add(key);
  }
  for (const record of records) {
    if (!isObj(record) || typeof record.collection !== 'string' || typeof record.id !== 'string' || !isObj(record.value) || !record.collection || !record.id
      || record.collection in Object.prototype || record.id in Object.prototype || !isData(record.value)) bad('record', 'liefert einen Datensatz ohne { collection, id, value } aus reinen Daten');
    const key = recordKey(record);
    if (SIM_ONLY.includes(record.collection)) bad('reserved', `darf ${record.collection} nicht schreiben, das tut allein die Simulation`);
    if (key === 'world/info') bad('reserved', 'darf world.info nicht schreiben');
    if (wrote.has(key)) bad('twice', `schreibt den Datensatz ${key} noch einmal`);
    wrote.add(key);
  }
  return { cells: cells.map(({ pos, blockId }) => ({ pos: pos.map((n) => n + 0), blockId })), records: records.map(({ collection, id, value }) => ({ collection, id, value: freeze(JSON.parse(JSON.stringify(value))) })) };
}

/** Offene Schritte der Reihe nach rechnen. Schreibt nichts. → { edits, records, done: Kennungen, auch solcher ohne Wirkung } */
function runSteps(state, { steps, getBlock, blocks, places }) {
  const own = new Set(state.blockEdits.map(({ pos }) => keyOf(pos)));
  const here = new Set(places.map(({ place }) => place.id));
  const placed = new Map();
  const wrote = new Set();
  const edits = [], records = [], done = [];
  const open = openSteps(state, steps);
  if (!open.length) return { edits, records, done };
  // Schritte bekommen nur eingefrorene Kopien: Ein direkter Schreibzugriff wirft und bricht die Umstellung schon in der Probe ab
  let now = frozenCopy(state);
  const table = frozenCopy(blocks);
  const spots = new Map();
  const placeOf = (id) => {
    if (!spots.has(id)) spots.set(id, frozenCopy(places.find(({ place }) => place.id === id) ?? null));
    return spots.get(id);
  };
  for (const step of open) {
    if (!step.needs.every((id) => here.has(id))) continue;
    const ctx = freeze({
      state: now, blocks: table,
      getBlock(x, y, z) {
        if (typeof getBlock !== 'function') throw new TypeError('upgradeContent: getBlock fehlt');
        return placed.get(`${x},${y},${z}`) ?? getBlock(x, y, z);
      },
      edited: (x, y, z) => own.has(`${x},${y},${z}`),
      placeOf,
      figures: Object.values(state.actors).map(figureBox),
    });
    const out = step.run(ctx);
    if (out?.later === true && Object.keys(out).length === 1) continue;
    if (out !== null && out !== undefined) {
      const add = checkStep(step, out, { state, blocks, own, wrote });
      for (const cell of add.cells) { placed.set(keyOf(cell.pos), cell.blockId); edits.push(cell); }
      records.push(...add.records);
      now = freeze({ ...now, records: withRecords(now.records, add.records) });
    }
    done.push(step.id);
  }
  return { edits, records, done };
}

export function upgradeContent(state, { patches = [], kit, getBlock, blocks = shippedBlocks(), placement, regions, target = CONTENT, steps = CONTENT_6, name = null } = {}) {
  if (!isObj(state) || !isObj(state.actors) || !isObj(state.records) || !isObj(state.bounds)) throw new WorldError('world', 'not_object', 'kein Zwischenstand');
  const current = contentOf(state);
  const due = target >= 6 && openSteps(state, steps).length > 0;
  if (current >= target && !due) return null;
  const story = target >= 3 ? (placement === undefined ? storyPlacement(state) : placement) : null;
  const allowed = new Set(CONTENT_STEPS.filter((step) => step.content <= target).flatMap((step) => step.regions));
  const additions = story && target >= 4 ? (regions ?? regionPlacements(state, story, { target })).filter(({ place }) => allowed.has(place.id)) : [];
  const next = Math.max(current, contentFor(story, additions, target));
  if (current >= next && !(due && story)) return null;

  const { edits, records } = current < 2 ? addFarm(state, { patches, kit, getBlock, blocks }) : { edits: [], records: [] };
  if (story && current < next) {
    const newRecords = storyStartRecords(state, story, additions);
    if (current >= 3 && !state.records.storyPlace?.altwald && state.places.some(({ place }) => place.id === altwald.id)) {
      delete newRecords.storyPlace.altwald; // Der gespeicherte Altwald-Bauplan enthält seinen eigenen Ursprung.
    }
    for (const [collection, values] of Object.entries(newRecords)) {
      for (const [id, value] of Object.entries(values)) {
        if (state.records[collection]?.[id] !== value) records.push({ collection, id, value });
      }
    }
  }
  const info = isObj(state.records.world?.info) ? JSON.parse(JSON.stringify(state.records.world.info)) : {};
  let blockList = edits;
  let recordList = records;
  if (story && target >= 6) {
    // Die Schritte sehen den Stand nach allem, was oben dazukam. Bei gleicher Zelle oder gleichem Datensatz gilt ihr Wert.
    const base = new Map(edits.map(({ pos, blockId }) => [keyOf(pos), blockId]));
    const sofar = { ...state, records: withRecords(state.records, records) };
    const spots = [...playablePlaces(state)];
    for (const entry of [{ place: altwald, origin: story.origin }, ...additions]) if (!spots.some(({ place }) => place.id === entry.place.id)) spots.push(entry);
    const more = runSteps(sofar, { steps, blocks, places: spots,
      getBlock: typeof getBlock === 'function' ? (x, y, z) => base.get(`${x},${y},${z}`) ?? getBlock(x, y, z) : null });
    if (current >= next && !more.done.length) return null;             // was noch offen ist, wartet weiter auf seinen Ort
    blockList = [...new Map([...edits, ...more.edits].map((cell) => [keyOf(cell.pos), cell])).values()].sort((a, b) => comparePos(a.pos, b.pos));
    recordList = [...new Map([...records, ...more.records].map((record) => [recordKey(record), record])).values()];
    const patched = [...new Set([...(patchedOf(state) ?? []), ...more.done])].sort();
    if (next >= 6 || patched.length) info.patched = patched;
  }
  recordList.push({ collection: 'world', id: 'info', value: { ...info, name: name ?? worldName(state), content: next } });
  recordList.sort(byCollectionAndId);
  return { worldId: state.worldId, prevRev: state.rev, rev: state.rev + 1, cause: `content.${next > current ? next : 6}`, blocks: blockList, records: recordList };
}
