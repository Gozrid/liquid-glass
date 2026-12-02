// actions.js — Glimmertal: Aktionen ordnen, prüfen und einmalig anwenden, Deltas erzeugen und einspielen. Eigentümer: S.
//
// Rein: importiert nur Nachbarn aus sim/. Welt, Blocktabelle und Kollision kommen als Parameter (technik.md 8.4).
// Die Gastgeberin berechnet alle Änderungen einer Aktion vollständig, bevor sie etwas anwendet. Block, Materialbestand
// und lastActions teilen eine Revision. Das Gastgerät spielt dieselben Deltas über denselben Weg ein; nach derselben
// Folge liefern beide Seiten denselben readState().
//
// createSimulation({ world, state, rules = baseRules, config, physics, blocks = world.blocks })
//   → { step, submitAction, applyDelta, flush, readState }
//   world   Schnittstelle aus 8.3 (getBlock, getIndex, inBounds, applyChanges, edits); spiegelt state.blockEdits schon wider
//   state   Checkpoint (8.4), wird kopiert · config = { reach: 5, tickRate: 20 } · physics = { moveBody, BODY }
//   blocks  Blocktabelle { list, index } (8.2) – Zusatz zu 8.4, ersatzweise world.blocks
// step(dt, inputs) → { tick, actors }               bewegt die Figuren (laufender Stand), erzeugt keine Revision
// submitAction(action) → { result, delta, chunks }  delta null bei Wiederholung, überholter ID oder unbekannter Figur
// applyDelta(delta) → { applied, gap, chunks }      nur prevRev === lokale Revision wirkt; Lücke ändert nichts
// flush() → delta oder null                         Uhr und Figurenstände als Revision (cause 'sim.flush')
// readState() → Checkpoint                          bestätigter Stand: unabhängige Kopie, Schlüssel sortiert
//
// rules = { [kind]: (ctx, action) → { blocks?, records? } | { reject: grund } }
// ctx   = { world, blocks, state (nur lesen, Figuren und Uhr im laufenden Stand), actor, config, physics }
// Hilfen für Regeln: isCell, inReach, actorInCell, checkTarget, blockDef, AIR, REASONS, baseRules

import { eyeOf, bodyOverlapsCell, stepActor, MAX_DT } from './movement.js';
import { inventoryOf, take, give, inventoryRecord } from './inventory.js';

export const AIR = 'block.air';
/** Feste Ablehnungsgründe in Prüfreihenfolge (technik.md 8.4). Spätere Regeln dürfen eigene Kennungen ergänzen. */
export const REASONS = Object.freeze(['unknown_actor', 'unknown_kind', 'stale_action', 'out_of_bounds', 'out_of_reach',
  'occupied', 'blocked_by_actor', 'no_material', 'nothing_there', 'not_breakable']);
const DEFAULTS = { reach: 5, tickRate: 20 };
const FIELDS = ['actors', 'lastActions'];        // Sammlungen, die gleichnamige Felder des Zwischenstands ersetzen

// ---------------------------------------------------------------------------
// Kanonische Kopie: Objektschlüssel sortiert, undefined entfällt, Felder in Reihenfolge, −0 wird 0
// ---------------------------------------------------------------------------
function canon(v) {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v).sort()) if (v[k] !== undefined) out[k] = canon(v[k]);
    return out;
  }
  return Object.is(v, -0) ? 0 : v;                // −0 überlebt JSON nicht; beide Seiten sollen gleich sein
}
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

// ---------------------------------------------------------------------------
// Hilfen für Regeln
// ---------------------------------------------------------------------------
/** Ganzzahliges [x,y,z]. */
export const isCell = (pos) => Array.isArray(pos) && pos.length === 3 && pos.every(Number.isSafeInteger);

/** Mitte der Zielzelle höchstens config.reach vom Auge der handelnden Figur entfernt. */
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

// ---------------------------------------------------------------------------
// Grundregeln der Phase 0
// ---------------------------------------------------------------------------
export const baseRules = Object.freeze({
  /** Setzen: Ziel leer und frei von Figuren, ein Stück des Blocks wird verbraucht. */
  'block.set'(ctx, { actorId, payload }) {
    const pos = payload?.pos, blockId = payload?.blockId;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    if (ctx.world.getBlock(...pos) !== AIR) return { reject: 'occupied' };
    if (actorInCell(ctx, pos)) return { reject: 'blocked_by_actor' };
    const left = blockId !== AIR && blockDef(ctx, blockId) ? take(inventoryOf(ctx.state, actorId), blockId, 1) : null;
    if (!left) return { reject: 'no_material' };
    return { blocks: [{ pos: [...pos], blockId }], records: [inventoryRecord(actorId, left)] };
  },
  /** Abbauen: Ziel nicht Luft und abbaubar, der Block wird gutgeschrieben. */
  'block.remove'(ctx, { actorId, payload }) {
    const pos = payload?.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const id = ctx.world.getBlock(...pos);
    if (id === AIR) return { reject: 'nothing_there' };
    if (!blockDef(ctx, id)?.breakable) return { reject: 'not_breakable' };
    return {
      blocks: [{ pos: [...pos], blockId: AIR }],
      records: [inventoryRecord(actorId, give(inventoryOf(ctx.state, actorId), id, 1))],
    };
  },
});

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------
export function createSimulation({ world, state, rules = baseRules, config = {}, physics, blocks = world?.blocks } = {}) {
  if (!world || !state) throw new TypeError('createSimulation: world und state sind nötig');
  if (typeof physics?.moveBody !== 'function' || !physics.BODY) throw new TypeError('createSimulation: physics = { moveBody, BODY } fehlt');
  if (!blocks?.list || !blocks?.index) throw new TypeError('createSimulation: Blocktabelle fehlt (blocks oder world.blocks)');
  const cfg = Object.freeze({ ...DEFAULTS, ...config });

  // Bestätigter Stand (nur Deltas ändern ihn). blockEdits liest readState() aus der Welt.
  const S = canon(state);
  delete S.blockEdits;
  S.rev ??= 0;
  S.actors ??= {};
  S.clock ??= { tick: 0 };
  S.records ??= {};
  S.lastActions ??= {};
  // Laufender Stand der Gastgeberin: Figuren und Uhr zwischen zwei Revisionen, dazu flüchtige Geschwindigkeiten.
  const live = { tick: S.clock.tick, actors: canon(S.actors) };
  const motion = {};
  const motionOf = (id) => (motion[id] ??= { vel: [0, 0, 0], onGround: false });

  // ---- Prüfen und Einspielen (gemeinsamer Weg für Gastgeberin und Gast) ----
  function checkBlocks(list) {
    if (!Array.isArray(list)) throw new TypeError('Delta: blocks muss eine Liste sein');
    for (const e of list) {
      if (!isCell(e?.pos) || !world.inBounds(...e.pos)) throw new RangeError(`Blockänderung außerhalb der Welt: ${JSON.stringify(e?.pos)}`);
      if (!Object.hasOwn(blocks.index, e.blockId)) throw new RangeError(`unbekannter Block ${e.blockId}`);
    }
  }
  function checkRecords(list, fromRule) {
    if (!Array.isArray(list)) throw new TypeError('Delta: records muss eine Liste sein');
    for (const r of list) {
      if (typeof r?.collection !== 'string' || !r.collection || typeof r.id !== 'string') throw new TypeError('Datensatz ohne collection oder id');
      if (r.value !== null && (typeof r.value !== 'object' || Array.isArray(r.value))) throw new TypeError(`Datensatz ${r.collection}/${r.id}: value muss Objekt oder null sein`);
      if (fromRule && r.collection === 'lastActions') throw new Error('lastActions schreibt allein die Simulation');
      if (r.collection === 'clock' && (r.id !== 'world' || !Number.isSafeInteger(r.value?.tick))) throw new Error('clock braucht id "world" und eine ganze tick-Zahl');
    }
  }

  function put(collection, id, value) {
    const v = value === null ? null : canon(value);
    if (collection === 'clock') { S.clock = v; live.tick = v.tick; return; }
    if (FIELDS.includes(collection)) {
      if (v === null) delete S[collection][id]; else S[collection][id] = v;
      if (collection === 'actors') {
        if (v === null) { delete live.actors[id]; delete motion[id]; }
        else if (!same(live.actors[id], v)) { live.actors[id] = canon(v); delete motion[id]; }   // versetzt: neu ansetzen
      }
      return;
    }
    const map = (S.records[collection] ??= {});
    if (v === null) delete map[id]; else map[id] = v;
    if (!Object.keys(map).length) delete S.records[collection];
  }

  /** Ein bereits geprüftes Delta anwenden: erst die Welt, dann die Datensätze, dann die Revision. */
  function commit(delta) {
    const edits = delta.blocks.map((e) => ({ pos: [...e.pos], blockId: e.blockId }));
    const chunks = edits.length ? world.applyChanges(edits) ?? [] : [];
    for (const r of delta.records) put(r.collection, r.id, r.value);
    S.rev = delta.rev;
    return chunks.map((c) => [...c]);
  }

  function newDelta(cause, blockList, records) {
    return { worldId: S.worldId, prevRev: S.rev, rev: S.rev + 1, cause, blocks: blockList, records };
  }

  // ---- Gastgeberin: Aktionen ----
  function submitAction(action) {
    const { actorId, actionId, kind, payload } = action ?? {};
    const none = (reason) => ({ result: { actorId, actionId, accepted: false, reason, rev: null }, delta: null, chunks: [] });
    if (typeof actorId !== 'string' || !Object.hasOwn(live.actors, actorId)) return none('unknown_actor');

    const last = S.lastActions[actorId];
    if (last && actionId === last.actionId) return { result: { actorId, ...canon(last) }, delta: null, chunks: [] };
    const fresh = Number.isSafeInteger(actionId) && actionId >= 0 && (!last || actionId > last.actionId);

    // Ergebnis festhalten: Blöcke, Datensätze und lastActions in einer Revision.
    const record = (accepted, reason, blockList = [], records = []) => {
      const entry = { actionId, accepted, reason, rev: S.rev + 1 };
      const delta = canon(newDelta({ actorId, actionId }, blockList,
        [...records, { collection: 'lastActions', id: actorId, value: entry }]));
      const chunks = commit(delta);
      return { result: { actorId, ...entry }, delta: canon(delta), chunks };
    };
    // Nur eine neue ID wird verbucht; eine ältere darf den Zähler nicht zurückdrehen.
    const reject = (reason) => (fresh ? record(false, reason) : none(reason));

    const rule = Object.hasOwn(rules, kind) ? rules[kind] : null;
    if (typeof rule !== 'function') return reject('unknown_kind');
    if (!fresh) return none('stale_action');

    const ctx = {
      world, blocks, config: cfg, physics,
      state: { ...S, actors: live.actors, clock: { ...S.clock, tick: live.tick } },
      actor: live.actors[actorId],
    };
    const out = rule(ctx, { actorId, actionId, kind, payload: payload ?? {} }) ?? {};
    if (out.reject) return reject(String(out.reject));
    const blockList = out.blocks ?? [], records = out.records ?? [];
    checkBlocks(blockList);
    checkRecords(records, true);
    return record(true, null, blockList, records);
  }

  // ---- Gast: bestätigte Änderungen einspielen ----
  function applyDelta(delta) {
    if (!delta || delta.worldId !== S.worldId) throw new Error(`applyDelta: Delta gehört nicht zur Welt ${S.worldId}`);
    if (!(delta.rev > S.rev)) return { applied: false, gap: false, chunks: [] };
    if (delta.prevRev !== S.rev || delta.rev !== S.rev + 1) return { applied: false, gap: true, chunks: [] };
    checkBlocks(delta.blocks);
    checkRecords(delta.records, false);
    return { applied: true, gap: false, chunks: commit(canon(delta)) };
  }

  // ---- Gastgeberin: Bewegung im festen Zeitschritt ----
  function step(dt, inputs = {}) {
    const h = Number.isFinite(dt) && dt > 0 ? Math.min(dt, MAX_DT) : 1 / cfg.tickRate;
    for (const id of Object.keys(live.actors).sort()) {
      const input = inputs && Object.hasOwn(inputs, id) ? inputs[id] : null;
      const next = stepActor(world, physics, live.actors[id], motionOf(id), input, h);
      live.actors[id] = next.actor;
      motion[id] = next.motion;
    }
    live.tick += 1;
    return { tick: live.tick, actors: canon(live.actors) };
  }

  function flush() {
    const records = [];
    if (live.tick !== S.clock.tick) records.push({ collection: 'clock', id: 'world', value: { ...S.clock, tick: live.tick } });
    for (const id of Object.keys(live.actors).sort()) {
      if (!same(live.actors[id], S.actors[id])) records.push({ collection: 'actors', id, value: live.actors[id] });
    }
    if (!records.length) return null;
    const delta = canon(newDelta('sim.flush', [], records));
    commit(delta);
    return canon(delta);
  }

  const readState = () => canon({ ...S, blockEdits: world.edits() });

  return { step, submitAction, applyDelta, flush, readState };
}
