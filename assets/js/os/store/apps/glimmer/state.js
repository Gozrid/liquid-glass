// state.js — Glimmertal: Zwischenstand einer Welt anlegen, kanonisch schreiben, mit Fingerabdruck versehen und flüchtig halten.
// Rein: keine Importe, läuft im Browser und in Node (braucht nur crypto.subtle). Eigentümer: Integration (I).
// Ab Phase 1 übernimmt save/codec.js das Dateiformat und save/world-store.js die Dauerhaltung; die Formen bleiben gleich.
//
// newWorld({ seed?, generator, bounds, places, startItems }) → Checkpoint (technik.md 8.4), Revision 0, zwei Figuren an spawn.1/spawn.2
// canonicalJson(value) → String              Objektschlüssel sortiert, Felder in gegebener Reihenfolge
// hashState(checkpoint) → Promise<String>    SHA-256 (hex) über canonicalJson
// headOf(checkpoint) → Promise<Head>         { worldId, rev, hash }
// createVolatileStore({ actorId? }) → Speicher für den Abgleich (technik.md 8.7), hält den Stand nur im Arbeitsspeicher:
//   { head(), actorId(), bind(actorId), put(checkpoint) → Promise<Head>, exportState(), importState(checkpoint), hash(checkpoint), peek() }

const token = (prefix) => {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  let s = '';
  for (const b of bytes) s += b.toString(36).padStart(2, '0');
  return `${prefix}-${s.slice(0, 14)}`;
};

/** Legt eine neue Welt an. places = [{ origin, place }…]; der erste Ort mit spawn.1 und spawn.2 bestimmt die Startplätze. */
export function newWorld({ seed = crypto.getRandomValues(new Uint32Array(1))[0], generator, bounds, places, startItems = {} }) {
  const home = places.find(({ place }) => ['spawn.1', 'spawn.2'].every((id) => place.anchors.some((a) => a.id === id)));
  if (!home) throw new Error('Kein Ort mit den Ankern spawn.1 und spawn.2');
  const spot = (id) => {
    const a = home.place.anchors.find((x) => x.id === id);
    return [home.origin[0] + a.pos[0] + 0.5, home.origin[1] + a.pos[1], home.origin[2] + a.pos[2] + 0.5];
  };
  const ids = [token('p'), token('p')];
  const actors = {};
  const inventory = {};
  ids.forEach((id, i) => {
    actors[id] = { id, slot: i + 1, pos: spot(`spawn.${i + 1}`), yaw: 0, pitch: 0 };
    inventory[id] = { items: { ...startItems } };
  });
  return {
    format: 1, generator, worldId: token('w'), seed: seed >>> 0,
    bounds: { min: [...bounds.min], max: [...bounds.max] },
    rev: 0,
    places: places.map(({ origin, place }) => ({ origin: [...origin], place: JSON.parse(JSON.stringify(place)) })),
    blockEdits: [],
    actors,
    clock: { tick: 0 },
    records: { inventory },
    lastActions: {},
  };
}

export function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
}

export async function hashState(checkpoint) {
  const bytes = new TextEncoder().encode(canonicalJson(checkpoint));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  let hex = '';
  for (const b of digest) hex += b.toString(16).padStart(2, '0');
  return hex;
}

export const headOf = async (checkpoint) => ({ worldId: checkpoint.worldId, rev: checkpoint.rev, hash: await hashState(checkpoint) });

const REQUIRED = ['format', 'generator', 'worldId', 'seed', 'bounds', 'rev', 'places', 'blockEdits', 'actors', 'clock', 'records', 'lastActions'];

/** Grobe Formprüfung eines empfangenen Zwischenstands. Wirft mit dem ersten fehlenden oder falschen Feld. */
export function assertCheckpoint(cp) {
  if (!cp || typeof cp !== 'object') throw new Error('Zwischenstand fehlt');
  for (const key of REQUIRED) if (cp[key] === undefined) throw new Error(`Zwischenstand ohne Feld „${key}“`);
  if (!Number.isInteger(cp.rev) || cp.rev < 0) throw new Error('Zwischenstand mit ungültiger Revision');
  if (Object.keys(cp.actors).length !== 2) throw new Error('Zwischenstand braucht genau zwei Figuren');
  if (!Array.isArray(cp.places) || !Array.isArray(cp.blockEdits)) throw new Error('Zwischenstand mit ungültigen Listen');
  return cp;
}

export function createVolatileStore({ actorId = null } = {}) {
  let state = null;
  let head = null;
  let mine = actorId;
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const put = async (checkpoint) => {
    const next = clone(assertCheckpoint(checkpoint));
    const h = await headOf(next);
    state = next;
    head = h;
    return { ...h };
  };
  return {
    head: () => (head ? { ...head } : null),
    actorId: () => mine,
    bind(id) { mine = id; },
    put,
    exportState: async () => { if (!state) throw new Error('Kein Stand vorhanden'); return clone(state); },
    importState: put,
    hash: hashState,
    peek: () => (state ? clone(state) : null),
    clear() { state = null; head = null; },
  };
}
