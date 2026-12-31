// building.js — Glimmertal: Regeln fürs Bauen und für Bauvorschläge, dazu die gemeinsamen Prüfhilfen aller Regeln. Eigentümer: S.
//
// Rein: importiert nur Nachbarn aus sim/ und (7G) die reine Tabelle content/recipes.js. Welt, Blocktabelle und Kollision kommen über ctx (technik.md 8.4).
// sim/actions.js übernimmt buildingRules in baseRules und reicht die Hilfen unter ihrem Vertragsnamen weiter.
// Jede Regel liefert { blocks?, records? } als eine Revision oder { reject: grund } und schreibt nie in actors oder clock.
//
// Hilfen für Regeln (technik.md 8.4, in actions.js weitergereicht)
//   AIR = 'block.air'
//   isCell(pos) → boolean                         ganzzahliges [x,y,z]
//   inReach(ctx, pos) → boolean                   Mitte der Zelle höchstens config.reach vom Auge der handelnden Figur
//   actorInCell(ctx, pos) → actorId oder null     Körperquader einer Figur schneidet die Zelle
//   checkTarget(ctx, pos) → 'out_of_bounds' | 'out_of_reach' | null
//   blockDef(ctx, blockId) → BlockDef oder null
//   hasFields(payload, required, optional = []) → boolean   schlichtes Objekt mit allen Pflichtfeldern und keinem weiteren
//
// Bauvorschläge (technik.md 9.8): records.ghost['x,y,z'] = { pos: [x,y,z], blockId, by: actorId }
//   GHOST_LIMIT = 64                              Vorschläge je Figur
//   ghostKey(pos) → 'x,y,z'
//   formRules = { 'form.place' }
//     form.place { from, to, blockId }   Linie oder ebene Fläche, inklusive beider Eckzellen, mit gemeinsamer Gabe
//   buildingRules = { 'block.set', 'block.remove', 'ghost.set', 'ghost.remove', 'ghost.accept', 'ghost.clear' }
//     block.set { pos, blockId }     wie 8.4; ein Vorschlag auf der Zelle verschwindet in derselben Revision
//     block.remove { pos }           wie 8.4; belegte Gemeinschaftstruhe: chest_not_empty. Auf die Leiste nach 9.7.
//                                    Korrekturen H1: danach no_tool, solange für ein gewachsenes Erz die Spitzhacke fehlt (oreNeed).
//                                    7G (technik.md 16.5): danach no_energy. Ein gewachsener Block aus DIG (content/recipes.js),
//                                    der nicht aus einer Spieleränderung stammt, kostet digCost mit dem besten Werkzeug aus dem
//                                    Inventar, mit Stärke 'stamina' die Hälfte. Der Energiedatensatz gehört in dieselbe Revision.
//                                    Selbst gesetzte Blöcke (world.edits(), auch über Gaben oder Blaupausen), Baustoffe und Möbel
//                                    bleiben frei. Ohne Kraft ändert sich nichts.
//                                    Korrekturen H7: Trog, Bienenstock und Hofgerät geben in derselben Revision her, was in ihnen
//                                    liegt (contentsOf), und ihr Datensatz entfällt.
//   contentsOf(ctx, pos, blockId) → { items: [[itemId, n]…], records }   Futter des Trogs, ein Honig aus dem vollen Stock, vom
//                                    Auftrag am Hofgerät das fertige Gericht oder vorher seine Zutaten. records löscht den Datensatz
//   digEnergy({ world, state }, actorId, pos) → Kraft, die block.remove dort kosten würde (7G, auch für Hinweise)
//   oreNeed({ world, state }, actorId, pos) → Spitzhacke (aus TOOLS), die dort noch fehlt, oder null. Selbst gesetztes Erz und alles
//                                    im Ort Kammgebirge (Ader der Geschichte) geht mit jedem Werkzeug
//     ghost.set { pos, blockId }     fester Block, Zelle in Grenzen, Reichweite und leer, kein Material nötig
//     ghost.remove { pos }           jede Figur darf jeden Vorschlag entfernen
//     ghost.accept { pos }           wie block.set mit dem Block des Vorschlags; Block, Material und Vorschlag in einer Revision
//     ghost.accept { all: true }     alle Vorschläge der anderen Figur ohne Reichweite; belegte Zellen verlieren nur den Vorschlag
//     ghost.clear {}                 entfernt die eigenen Vorschläge
//
// Freies Formen (technik.md 15.3): records.blueprint[id] = { id, name, size: [w, h, d], cells: [[dx, dy, dz, blockId]…], by, tick }
//   id 'bp' + Revision der Kopie · name 1 bis 24 Zeichen, ohne Steuerzeichen, Rand entfernt · by handelnde Figur · tick
//   laufende Uhr. size ist der umschließende Quader der gespeicherten Zellen: leere Randschichten der Auswahl entfallen,
//   die kleinste Ecke der Blöcke liegt bei [0, 0, 0]. cells ohne Luft und ohne ausgelassene Blöcke, Reihenfolge y, z, x.
//   BLUEPRINT_LIMIT = 12 je Welt · BLUEPRINT_EDGE = 16 Kantenlänge der Auswahl · BLUEPRINT_NAME = 24
//   BLUEPRINT_CELLS = 2048 Blöcke je Blaupause: Das Delta einer Platzierung bleibt so unter der Hälfte der größten
//   Nachricht des Datenkanals (256 KiB, net/invite.js). Messwerte im Bericht 6S.
//   blueprintSkips(blocks) → Set<blockId>       Blöcke, die eine Blaupause auslässt, abgeleitet aus der Blocktabelle:
//                                               Luft, jeder nicht feste oder nicht abbaubare Block (Beete, Saatgut, Quellen,
//                                               Lichtsaat, künftige Ortsblöcke) und die ortsgebundenen Blöcke aus
//                                               BLUEPRINT_BOUND (Truhe, Bett, Versandkiste, Trog, Bienenstock, Hofgeräte)
//   blueprintCells(blueprint, { turn = 0, mirror = null } = {}) → { size, cells }
//                                               mirror null | 'x' | 'z' spiegelt zuerst innerhalb von size, turn 0 bis 3
//                                               dreht danach in Vierteldrehungen um die Hochachse im Sinn von yaw (gegen den
//                                               Uhrzeigersinn von oben, [x, z] → [z, −x]). Ergebnis wieder ab [0, 0, 0], neue
//                                               size, Reihenfolge y, z, x. Die Blocktabelle kennt keine gerichteten Blöcke:
//                                               blockId bleibt. Falsche Blaupause oder Optionen: TypeError / RangeError.
//   blueprintNeed(blueprint) → { [itemId]: anzahl }               Materialbedarf, Schlüssel sortiert
//   blueprintMissing(blueprint, inv) → { [itemId]: fehlend }      Vergleich mit einem Inventar ({ items }), leer = genug
//   blueprintRules = { 'blueprint.copy', 'blueprint.place', 'blueprint.remove' }   alle nach ability.freiform
//     Feste Ablehnungsgründe in Prüfreihenfolge:
//     blueprint.copy { from, to, name }   invalid (Form, name) · locked · full (schon 12) · out_of_bounds (eine Ecke)
//                                         · invalid (Kante über 16) · out_of_reach (nächste Zelle der Auswahl)
//                                         · nothing_there (kein Block zum Kopieren) · too_many (über BLUEPRINT_CELLS)
//                                         → blueprint[id], die Welt bleibt
//     blueprint.place { id, origin, turn?, mirror? }   invalid (Form; turn fehlt = 0, mirror fehlt = null) · locked
//                                         · nothing_there (keine Blaupause id) · invalid (gespeicherte Blaupause unlesbar
//                                         oder mit nicht setzbarem Block) · out_of_bounds, out_of_reach (origin)
//                                         · je Zielzelle in Reihenfolge y, z, x: out_of_bounds, occupied, blocked_by_actor
//                                         · no_material (gesamter Bedarf) → Blöcke, inventory und Vorschläge auf den
//                                         Zielzellen in einer Revision
//     blueprint.remove { id }             invalid · locked · nothing_there → blueprint[id] entfällt; jede Figur darf

import { eyeOf, bodyOverlapsCell } from './movement.js';
import { dayOf } from './clock.js';                                   // H7: Ist der Auftrag am Hofgerät fertig?
import { FEED, HONEY } from '../content/farm.js';
import { recipeOf, stationOf } from '../content/recipes.js';
import { inventoryOf, countOf, take, give, toBar, inventoryRecord } from './inventory.js';
import { spend } from './clock.js';                                   // 7G: Kraft fürs Abbauen
import { buffOf, digCost, oreTool } from '../content/recipes.js';              // 7G: Tabelle und Stärke, reine Daten

export const AIR = 'block.air';
export const GHOST_LIMIT = 64;

// ---------------------------------------------------------------------------
// Hilfen für Regeln
// ---------------------------------------------------------------------------
export const isCell = (pos) => Array.isArray(pos) && pos.length === 3 && Number.isSafeInteger(pos[0])
  && Number.isSafeInteger(pos[1]) && Number.isSafeInteger(pos[2]);

export function inReach(ctx, pos) {
  const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY);
  const d = Math.hypot(pos[0] + 0.5 - eye[0], pos[1] + 0.5 - eye[1], pos[2] + 0.5 - eye[2]);
  return d <= ctx.config.reach;
}

/** Kennung einer Figur, deren Körperquader die Zelle schneidet (auch der handelnden), sonst null. */
export function actorInCell(ctx, pos) {
  for (const id of Object.keys(ctx.state.actors).sort()) {
    if (bodyOverlapsCell(ctx.state.actors[id].pos, pos, ctx.physics.BODY)) return id;
  }
  return null;
}

/** Gemeinsamer Anfang jeder Zielprüfung: out_of_bounds, dann out_of_reach, sonst null. */
export function checkTarget(ctx, pos) {
  if (!isCell(pos) || !ctx.world.inBounds(...pos)) return 'out_of_bounds';
  if (!inReach(ctx, pos)) return 'out_of_reach';
  return null;
}

export function blockDef(ctx, blockId) {
  const i = Object.hasOwn(ctx.blocks.index, blockId) ? ctx.blocks.index[blockId] : -1;
  return i >= 0 ? ctx.blocks.list[i] : null;
}

export function hasFields(payload, required, optional = []) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return false;
  return required.every((k) => Object.hasOwn(payload, k))
    && Object.keys(payload).every((k) => required.includes(k) || optional.includes(k));
}

// ---------------------------------------------------------------------------
// Bauvorschläge
// ---------------------------------------------------------------------------
export const ghostKey = (pos) => pos.join(',');
const ghostsOf = (ctx) => ctx.state.records.ghost ?? {};
const byCell = (a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0];
const INVALID = { reject: 'invalid' };
const drop = (key) => ({ collection: 'ghost', id: key, value: null });

/** Vorschläge, die test erfüllen, in Zellreihenfolge (y, z, x): unabhängig von der Reihenfolge des Einfügens. */
function ghostsBy(ctx, test) {
  const all = ghostsOf(ctx);
  return Object.keys(all).map((key) => ({ key, ...all[key] })).filter(test).sort(byCell);
}

/** Alle Vorschläge der anderen Figur in einer Revision. Die Prüfung schaut erst alle Zellen an, dann das Material. */
function acceptAll(ctx, actorId) {
  const list = ghostsBy(ctx, (g) => g.by !== actorId);
  if (!list.length) return { reject: 'no_ghost' };
  const place = list.filter((g) => ctx.world.getBlock(...g.pos) === AIR);
  if (place.some((g) => actorInCell(ctx, g.pos))) return { reject: 'blocked_by_actor' };
  let inv = inventoryOf(ctx.state, actorId);
  for (const g of place) {
    inv = take(inv, g.blockId, 1);
    if (!inv) return { reject: 'no_material' };
  }
  return {
    blocks: place.map((g) => ({ pos: [...g.pos], blockId: g.blockId })),
    records: [...(place.length ? [inventoryRecord(actorId, inv)] : []), ...list.map((g) => drop(g.key))],
  };
}

/** Gemeinsame Zielprüfung für das Setzen eines Blocks. */
function placementRejection(ctx, pos) {
  const why = checkTarget(ctx, pos);
  if (why) return why;
  if (ctx.world.getBlock(...pos) !== AIR) return 'occupied';
  if (actorInCell(ctx, pos)) return 'blocked_by_actor';
  return null;
}

function placements(ctx, actorId, cells, blockId) {
  const left = blockId !== AIR && blockDef(ctx, blockId) ? take(inventoryOf(ctx.state, actorId), blockId, cells.length) : null;
  if (!left) return { reject: 'no_material' };
  const keys = cells.map(ghostKey).filter((key) => Object.hasOwn(ghostsOf(ctx), key));
  return {
    blocks: cells.map((pos) => ({ pos: [...pos], blockId })),
    records: [inventoryRecord(actorId, left), ...keys.map(drop)],
  };
}

export const formRules = Object.freeze({
  'form.place'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['from', 'to', 'blockId']) || !isCell(payload.from) || !isCell(payload.to)
      || typeof payload.blockId !== 'string') return INVALID;
    if (!ctx.state.records.ability?.formstab) return { reject: 'locked' };
    const { from, to, blockId } = payload;
    const dimensions = from.filter((value, i) => value !== to[i]).length;
    if (dimensions > 2) return INVALID;

    // Die Eckprüfung begrenzt die Arbeit auf die Baureichweite, bevor das Raster entsteht.
    const corners = checkTarget(ctx, from) ?? checkTarget(ctx, to);
    if (corners) return { reject: corners };
    const lo = from.map((value, i) => Math.min(value, to[i]));
    const hi = from.map((value, i) => Math.max(value, to[i]));
    const cells = [];
    // Zähler sind relative Versätze, damit auch sehr große gültige Weltkoordinaten sicher bleiben.
    for (let dy = 0; dy <= hi[1] - lo[1]; dy++) {
      for (let dz = 0; dz <= hi[2] - lo[2]; dz++) {
        for (let dx = 0; dx <= hi[0] - lo[0]; dx++) {
          const pos = [lo[0] + dx, lo[1] + dy, lo[2] + dz];
          const why = placementRejection(ctx, pos);
          if (why) return { reject: why };
          cells.push(pos);
        }
      }
    }
    return placements(ctx, actorId, cells, blockId);
  },

});

const TERRAIN = new Set(['block.grass', 'block.dirt', 'block.stone', 'block.sand', 'block.gravel']);
const LIGHT_SEED = 'block.lichtsaat';

/** Eine Gabe verändert genau eine Zelle. Auch ein dort liegender Bauvorschlag wird zusammen mit der Änderung bestätigt. */
function giftEdit(ctx, pos, blockId) {
  const key = ghostKey(pos);
  return { flush: true, blocks: [{ pos: [...pos], blockId }], records: ghostsOf(ctx)[key] ? [drop(key)] : [] };
}

function giftAction(ability, modes, change) {
  return (ctx, { payload }) => {
    if (!hasFields(payload, ['pos', 'mode']) || !isCell(payload.pos) || !modes.includes(payload.mode)) return INVALID;
    if (!ctx.state.records.ability?.[ability]) return { reject: 'locked' };
    const { pos, mode } = payload;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    return change(ctx, pos, mode, ctx.world.getBlock(...pos));
  };
}

export const giftRules = Object.freeze({
  'gift.water': giftAction('wasserform', ['source', 'stop'], (ctx, pos, mode, before) => {
    if (mode === 'stop') return before === 'block.water' ? giftEdit(ctx, pos, AIR) : { reject: 'no_water' };
    const why = placementRejection(ctx, pos);
    return why ? { reject: why } : giftEdit(ctx, pos, 'block.water');
  }),
  'gift.stone': giftAction('steinruf', ['raise', 'lower'], (ctx, pos, mode, before) => {
    if (!TERRAIN.has(before)) return { reject: 'not_tillable' };
    const above = [pos[0], pos[1] + 1, pos[2]];
    if (!ctx.world.inBounds(...above)) return { reject: 'out_of_bounds' };
    if (ctx.world.getBlock(...above) !== AIR) return { reject: 'occupied' };
    if (mode === 'lower') return giftEdit(ctx, pos, AIR);
    const why = placementRejection(ctx, above);
    return why ? { reject: why } : giftEdit(ctx, above, before);
  }),
  'gift.light': giftAction('lichtsaat', ['plant', 'lift'], (ctx, pos, mode, before) => {
    if (mode === 'lift') return before === LIGHT_SEED ? giftEdit(ctx, pos, AIR) : { reject: 'nothing_there' };
    const why = placementRejection(ctx, pos);
    if (why) return { reject: why };
    const ground = ctx.world.getBlock(pos[0], pos[1] - 1, pos[2]);
    if (ground !== 'block.grass' && ground !== 'block.dirt') return { reject: 'not_tillable' };
    return giftEdit(ctx, pos, LIGHT_SEED);
  }),
});

// ---------------------------------------------------------------------------
// Freies Formen: Blaupausen (technik.md 15.3)
// ---------------------------------------------------------------------------
export const BLUEPRINT_LIMIT = 12;
export const BLUEPRINT_EDGE = 16;
export const BLUEPRINT_NAME = 24;
export const BLUEPRINT_CELLS = 2048;
/**
 * Abbaubare Blöcke mit eigenem Zustand oder Ortsbindung. Ihre Regeln hängen Datensätze oder Bedeutung an die Zelle:
 * Truhe (records.chest), Bett (rest.start), Versandkiste (sim/trade.js), Trog und Bienenstock (records.trough, hive),
 * Hofgeräte als Stationen (records.station, STATIONS in content/recipes.js). Nicht abbaubare Blöcke fallen ohnehin weg.
 */
export const BLUEPRINT_BOUND = Object.freeze(['block.chest', 'block.bed', 'block.crate', 'block.trough', 'block.hive',
  'block.workbench', 'block.oven', 'block.stove', 'block.forge', 'block.loom', 'block.barrel']);
const MIRRORS = [null, 'x', 'z'];
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

/** Blöcke, die eine Blaupause nicht speichert: Luft, nicht fest, nicht abbaubar oder ortsgebunden. */
export function blueprintSkips(blocks) {
  return new Set(blocks.list.filter((def) => !def.solid || !def.breakable || BLUEPRINT_BOUND.includes(def.id)).map((def) => def.id));
}

const edgeOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= BLUEPRINT_EDGE;
const offsetOk = (n, edge) => Number.isSafeInteger(n) && n >= 0 && n < edge;

/** Gespeicherte Blaupause lesbar? Prüft size und jede Zelle, nicht die Blocktabelle. */
function readable(bp) {
  if (!bp || typeof bp !== 'object' || !Array.isArray(bp.size) || bp.size.length !== 3 || !bp.size.every(edgeOk)) return false;
  return Array.isArray(bp.cells) && bp.cells.every((c) => Array.isArray(c) && c.length === 4 && typeof c[3] === 'string'
    && offsetOk(c[0], bp.size[0]) && offsetOk(c[1], bp.size[1]) && offsetOk(c[2], bp.size[2]));
}

const byOffset = (a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0];

export function blueprintCells(blueprint, { turn = 0, mirror = null } = {}) {
  if (!readable(blueprint)) throw new TypeError('blueprintCells: Blaupause mit size und cells erwartet');
  if (![0, 1, 2, 3].includes(turn)) throw new RangeError(`blueprintCells: turn ${turn} (0 bis 3)`);
  if (!MIRRORS.includes(mirror)) throw new RangeError(`blueprintCells: mirror ${mirror} (null, 'x' oder 'z')`);
  const [w, h, d] = blueprint.size;
  const cells = blueprint.cells.map(([dx, dy, dz, blockId]) => {
    let x = mirror === 'x' ? w - 1 - dx : dx;
    let z = mirror === 'z' ? d - 1 - dz : dz;
    // Je Vierteldrehung [x, z] → [z, w − 1 − x] im Rahmen der Breite w und Tiefe d, danach tauschen beide.
    let width = w, depth = d;
    for (let i = 0; i < turn; i++) {
      [x, z] = [z, width - 1 - x];
      [width, depth] = [depth, width];
    }
    return [x, dy, z, blockId];
  }).sort(byOffset);
  return { size: turn % 2 ? [d, h, w] : [w, h, d], cells };
}

export function blueprintNeed(blueprint) {
  const count = {};
  for (const c of blueprint?.cells ?? []) count[c[3]] = (count[c[3]] ?? 0) + 1;
  return Object.fromEntries(Object.keys(count).sort().map((id) => [id, count[id]]));
}

export function blueprintMissing(blueprint, inv) {
  const need = blueprintNeed(blueprint);
  const out = {};
  for (const id of Object.keys(need)) {
    const short = need[id] - countOf(inv, id);
    if (short > 0) out[id] = short;
  }
  return out;
}

const blueprintsOf = (ctx) => ctx.state.records.blueprint ?? {};
const freiform = (ctx) => !!ctx.state.records.ability?.freiform;

/** Name: Text ohne Steuerzeichen, ohne Rand 1 bis BLUEPRINT_NAME Zeichen. → bereinigter Name oder null */
function nameOf(name) {
  if (typeof name !== 'string' || CONTROL.test(name)) return null;
  const clean = name.trim();
  const length = [...clean].length;
  return length >= 1 && length <= BLUEPRINT_NAME ? clean : null;
}

/** Nächste Zelle des Quaders lo…hi zum Auge der handelnden Figur. */
function nearestCell(ctx, lo, hi) {
  const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY);
  return lo.map((value, i) => Math.min(Math.max(Math.floor(eye[i]), value), hi[i]));
}

function copyBlueprint(ctx, actorId, payload) {
  if (!hasFields(payload, ['from', 'to', 'name']) || !isCell(payload.from) || !isCell(payload.to)) return INVALID;
  const name = nameOf(payload.name);
  if (name === null) return INVALID;
  if (!freiform(ctx)) return { reject: 'locked' };
  if (Object.keys(blueprintsOf(ctx)).length >= BLUEPRINT_LIMIT) return { reject: 'full' };
  const { from, to } = payload;
  if (!ctx.world.inBounds(...from) || !ctx.world.inBounds(...to)) return { reject: 'out_of_bounds' };
  const lo = from.map((value, i) => Math.min(value, to[i]));
  const hi = from.map((value, i) => Math.max(value, to[i]));
  if (hi.some((value, i) => value - lo[i] >= BLUEPRINT_EDGE)) return INVALID;
  if (!inReach(ctx, nearestCell(ctx, lo, hi))) return { reject: 'out_of_reach' };

  const skip = blueprintSkips(ctx.blocks);
  const found = [];
  for (let dy = 0; dy <= hi[1] - lo[1]; dy++) {
    for (let dz = 0; dz <= hi[2] - lo[2]; dz++) {
      for (let dx = 0; dx <= hi[0] - lo[0]; dx++) {
        const blockId = ctx.world.getBlock(lo[0] + dx, lo[1] + dy, lo[2] + dz);
        if (!skip.has(blockId)) found.push([dx, dy, dz, blockId]);
      }
    }
  }
  if (!found.length) return { reject: 'nothing_there' };
  if (found.length > BLUEPRINT_CELLS) return { reject: 'too_many' };
  // Auf die belegten Zellen zuschneiden: die kleinste Ecke der Blöcke wird [0, 0, 0].
  const min = [0, 1, 2].map((i) => Math.min(...found.map((c) => c[i])));
  const max = [0, 1, 2].map((i) => Math.max(...found.map((c) => c[i])));
  const id = `bp${ctx.state.rev + 1}`;
  const value = {
    id, name, size: max.map((value, i) => value - min[i] + 1),
    cells: found.map(([dx, dy, dz, blockId]) => [dx - min[0], dy - min[1], dz - min[2], blockId]),
    by: actorId, tick: ctx.state.clock.tick,
  };
  return { records: [{ collection: 'blueprint', id, value }] };
}

function placeBlueprint(ctx, actorId, payload) {
  if (!hasFields(payload, ['id', 'origin'], ['turn', 'mirror']) || typeof payload.id !== 'string' || !isCell(payload.origin)) return INVALID;
  const turn = payload.turn ?? 0, mirror = payload.mirror ?? null;
  if (![0, 1, 2, 3].includes(turn) || !MIRRORS.includes(mirror)) return INVALID;
  if (!freiform(ctx)) return { reject: 'locked' };
  const stored = blueprintsOf(ctx);
  if (!Object.hasOwn(stored, payload.id)) return { reject: 'nothing_there' };
  const bp = stored[payload.id];
  const skip = blueprintSkips(ctx.blocks);
  if (!readable(bp) || !bp.cells.length || bp.cells.some((c) => skip.has(c[3]) || !blockDef(ctx, c[3]))) return INVALID;
  const origin = payload.origin;
  const at = checkTarget(ctx, origin);
  if (at) return { reject: at };

  const { cells } = blueprintCells(bp, { turn, mirror });
  const ghosts = ghostsOf(ctx);
  const blocks = [];
  const keys = [];
  for (const [dx, dy, dz, blockId] of cells) {
    const pos = [origin[0] + dx, origin[1] + dy, origin[2] + dz];
    if (!ctx.world.inBounds(...pos)) return { reject: 'out_of_bounds' };
    if (ctx.world.getBlock(...pos) !== AIR) return { reject: 'occupied' };
    if (actorInCell(ctx, pos)) return { reject: 'blocked_by_actor' };
    blocks.push({ pos, blockId });
    const key = ghostKey(pos);
    if (Object.hasOwn(ghosts, key)) keys.push(key);
  }
  let inv = inventoryOf(ctx.state, actorId);
  const need = blueprintNeed(bp);
  for (const id of Object.keys(need)) {
    inv = take(inv, id, need[id]);
    if (!inv) return { reject: 'no_material' };
  }
  return { blocks, records: [inventoryRecord(actorId, inv), ...keys.map(drop)] };
}

export const blueprintRules = Object.freeze({
  'blueprint.copy'(ctx, { actorId, payload }) { return copyBlueprint(ctx, actorId, payload); },
  'blueprint.place'(ctx, { actorId, payload }) { return placeBlueprint(ctx, actorId, payload); },
  'blueprint.remove'(ctx, { payload }) {
    if (!hasFields(payload, ['id']) || typeof payload.id !== 'string') return INVALID;
    if (!freiform(ctx)) return { reject: 'locked' };
    return Object.hasOwn(blueprintsOf(ctx), payload.id) ? { records: [{ collection: 'blueprint', id: payload.id, value: null }] } : { reject: 'nothing_there' };
  },
});

const NOTHING = Object.freeze({ items: Object.freeze([]), records: Object.freeze([]) });
/** H7: Was in einem Trog, Bienenstock oder Hofgerät liegt und beim Abbauen mitkommt. Alte Datensätze unter anderen Blöcken bleiben unberührt. */
export function contentsOf(ctx, pos, blockId) {
  const collection = blockId === 'block.trough' ? 'trough' : blockId === 'block.hive' ? 'hive' : stationOf(blockId) ? 'station' : null;
  const id = ghostKey(pos), value = collection && ctx.state.records[collection]?.[id];
  if (!value) return NOTHING;
  let items = [];
  if (collection === 'trough') items = value.feed > 0 ? [[FEED, value.feed]] : [];
  else if (collection === 'hive') items = value.ready ? [[HONEY, 1]] : [];
  else {
    const recipe = recipeOf(value.recipeId);
    if (!recipe) return NOTHING;
    items = Object.entries(dayOf(ctx.state) >= value.ready ? recipe.out : recipe.in).sort(([a], [b]) => (a < b ? -1 : 1));
  }
  return { items, records: [{ collection, id, value: null }] };
}

/** 7G: Stammt der Block an pos aus einer Spieleränderung (block.set, Bauvorschlag, Gabe, Blaupause)? Ohne edits(): nein. */
function placedCell(world, pos) {
  if (typeof world.edits !== 'function') return false;
  const [x, y, z] = pos;
  return world.edits().some(({ pos: p }) => p[0] === x && p[1] === y && p[2] === z);
}

/**
 * 7G: Kraft, die block.remove an pos für actorId kostet. 0 für Luft, Baustoffe, Möbel und selbst gesetzte Blöcke.
 * ctx = { world, state } genügt (auch für Hinweise in der Bedienung). Uhr für die Stärke: state.clock.tick.
 */
export function digEnergy({ world, state }, actorId, pos) {
  const id = world.getBlock(...pos);
  const stamina = buffOf(state.records, actorId, state.clock.tick)?.kind === 'stamina';
  const cost = digCost(id, inventoryOf(state, actorId), stamina);
  return cost > 0 && !placedCell(world, pos) ? cost : 0;
}

/** Orte, in denen jedes Erz mit jedem Werkzeug bricht: Die Geschichte darf nie an einer Spitzhacke hängen (Korrekturen H1). */
const FREE_ORE = 'kammgebirge';
/** Die Welt fragen, nicht state.places: Dort fehlen die Gebiete der Geschichte, ihr Ursprung steht in records.storyPlace. */
const inFreePlace = (world, pos) => typeof world.inPlace === 'function' && world.inPlace(FREE_ORE, ...pos);

export function oreNeed({ world, state }, actorId, pos) {
  const need = oreTool(world.getBlock(...pos), inventoryOf(state, actorId));
  return need && !inFreePlace(world, pos) && !placedCell(world, pos) ? need : null;
}

export const buildingRules = Object.freeze({
  /** Setzen: Ziel leer und frei von Figuren, ein Stück des Blocks wird verbraucht, ein Vorschlag dort verschwindet. */
  'block.set'(ctx, { actorId, payload }) {
    const pos = payload?.pos, blockId = payload?.blockId;
    const why = placementRejection(ctx, pos);
    return why ? { reject: why } : placements(ctx, actorId, [pos], blockId);
  },
  /** Abbauen: Ziel nicht Luft und abbaubar, der Block wird gutgeschrieben und liegt danach auf der Leiste, falls es eine gibt. */
  'block.remove'(ctx, { actorId, payload }) {
    const pos = payload?.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const id = ctx.world.getBlock(...pos);
    if (id === AIR) return { reject: 'nothing_there' };
    if (!blockDef(ctx, id)?.breakable) return { reject: 'not_breakable' };
    if (id === 'block.chest' && Object.keys(ctx.state.records.chest?.[ghostKey(pos)]?.items ?? {}).length) {
      return { reject: 'chest_not_empty' };
    }
    if (oreNeed(ctx, actorId, pos)) return { reject: 'no_tool' };
    const records = [inventoryRecord(actorId, toBar(give(inventoryOf(ctx.state, actorId), id, 1), id))];
    // 7G · Graben kostet Kraft: nur gewachsene Blöcke, die keine Figur gesetzt hat
    const cost = digEnergy(ctx, actorId, pos);
    if (cost > 0) {
      const energy = spend(ctx.state, actorId, cost);
      if (!energy) return { reject: 'no_energy' };
      records.push(energy);
    }
    const inside = contentsOf(ctx, pos, id);
    if (inside.items.length) records[0] = inventoryRecord(actorId, inside.items.reduce((inv, [itemId, n]) => toBar(give(inv, itemId, n), itemId), records[0].value));
    records.push(...inside.records);
    return { blocks: [{ pos: [...pos], blockId: AIR }], records };
  },
  'ghost.set'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['pos', 'blockId']) || !isCell(payload.pos) || !blockDef(ctx, payload.blockId)?.solid) return INVALID;
    const { pos, blockId } = payload;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    if (ctx.world.getBlock(...pos) !== AIR) return { reject: 'occupied' };
    const key = ghostKey(pos);
    const here = ghostsOf(ctx)[key];
    if (here && here.by !== actorId) return { reject: 'occupied' };
    if (!here && ghostsBy(ctx, (g) => g.by === actorId).length >= GHOST_LIMIT) return { reject: 'too_many' };
    return { records: [{ collection: 'ghost', id: key, value: { pos: [...pos], blockId, by: actorId } }] };
  },
  'ghost.remove'(ctx, { payload }) {
    if (!hasFields(payload, ['pos']) || !isCell(payload.pos)) return INVALID;
    const key = ghostKey(payload.pos);
    return Object.hasOwn(ghostsOf(ctx), key) ? { records: [drop(key)] } : { reject: 'no_ghost' };
  },
  'ghost.accept'(ctx, { actorId, payload }) {
    if (hasFields(payload, ['all'])) return payload.all === true ? acceptAll(ctx, actorId) : INVALID;
    if (!hasFields(payload, ['pos']) || !isCell(payload.pos)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const key = ghostKey(pos);
    const ghost = ghostsOf(ctx)[key];
    if (!ghost) return { reject: 'no_ghost' };
    if (ctx.world.getBlock(...pos) !== AIR) return { reject: 'occupied' };
    if (actorInCell(ctx, pos)) return { reject: 'blocked_by_actor' };
    const left = take(inventoryOf(ctx.state, actorId), ghost.blockId, 1);
    if (!left) return { reject: 'no_material' };
    return { blocks: [{ pos: [...pos], blockId: ghost.blockId }], records: [inventoryRecord(actorId, left), drop(key)] };
  },
  'ghost.clear'(ctx, { actorId, payload }) {
    if (!hasFields(payload, [])) return INVALID;
    const mine = ghostsBy(ctx, (g) => g.by === actorId);
    return mine.length ? { records: mine.map((g) => drop(g.key)) } : { reject: 'no_ghost' };
  },
});
