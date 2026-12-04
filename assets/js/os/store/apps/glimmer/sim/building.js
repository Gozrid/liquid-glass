// building.js — Glimmertal: Regeln fürs Bauen und für Bauvorschläge, dazu die gemeinsamen Prüfhilfen aller Regeln. Eigentümer: S.
//
// Rein: importiert nur Nachbarn aus sim/. Welt, Blocktabelle und Kollision kommen über ctx (technik.md 8.4).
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
//     ghost.set { pos, blockId }     fester Block, Zelle in Grenzen, Reichweite und leer, kein Material nötig
//     ghost.remove { pos }           jede Figur darf jeden Vorschlag entfernen
//     ghost.accept { pos }           wie block.set mit dem Block des Vorschlags; Block, Material und Vorschlag in einer Revision
//     ghost.accept { all: true }     alle Vorschläge der anderen Figur ohne Reichweite; belegte Zellen verlieren nur den Vorschlag
//     ghost.clear {}                 entfernt die eigenen Vorschläge

import { eyeOf, bodyOverlapsCell } from './movement.js';
import { inventoryOf, take, give, toBar, inventoryRecord } from './inventory.js';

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
    return {
      blocks: [{ pos: [...pos], blockId: AIR }],
      records: [inventoryRecord(actorId, toBar(give(inventoryOf(ctx.state, actorId), id, 1), id))],
    };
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
