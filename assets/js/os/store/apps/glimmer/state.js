// state.js — Glimmertal: Zwischenstand einer Welt anlegen, kanonisch schreiben, mit Fingerabdruck versehen und flüchtig halten.
// Rein: keine Importe, läuft im Browser und in Node (braucht nur crypto.subtle). Eigentümer: Integration (I).
// Ab Phase 1 übernimmt save/codec.js das Dateiformat und save/world-store.js die Dauerhaltung; die Formen bleiben gleich.
//
// newWorld({ seed?, generator, bounds, places, startItems, tick?, name?, bar?, looks?, test?, records?, content? }) → Checkpoint
//                                            (technik.md 8.4 und 9.1), Revision 0, zwei Figuren an spawn.1/spawn.2. name, bar und
//                                            looks legen die Datensätze der Phase 1 an (Weltname, Leiste, Aussehen je Platz), tick
//                                            die Startzeit. content ist der Inhaltsstand in records.world.info (technik.md 11.10),
//                                            ohne Namen heißt die Welt dann 'Glimmertal'.
//                                            test: true kennzeichnet eine Testwelt des Baumeisters an ihrer Welt-ID.
// isTestWorld(worldId) → boolean             Testwelt des Baumeisters: je Gerät bleibt nur die jüngste
// worldName(checkpoint) → String             Name der Welt aus records.world.info, sonst 'Glimmertal'
// canonicalJson(value) → String              Objektschlüssel sortiert, Felder in gegebener Reihenfolge
// hashState(checkpoint) → Promise<String>    SHA-256 (hex) über canonicalJson
// headOf(checkpoint) → Promise<Head>         { worldId, rev, hash }
// applyDelta(checkpoint, delta) → Checkpoint  rein: der Stand eine Revision weiter (technik.md Abschnitt 2). Dieselbe Folge von
//                                            Deltas ergibt denselben Stand wie die Simulation (sim/actions.js) – Journal und
//                                            Abgleich spielen damit Änderungen ohne Welt und Regeln nach. Wirft bei einer Lücke.
// applyDeltas(checkpoint, deltas) → Checkpoint  dasselbe für eine lückenlose Folge; kopiert den Stand nur einmal
// createVolatileStore({ actorId? }) → Speicher für den Abgleich (technik.md 8.7), hält den Stand nur im Arbeitsspeicher:
//   { durable: false, head(), actorId(), bind(actorId), put(checkpoint) → Promise<Head>, exportState(), importState(checkpoint), hash(checkpoint), peek() }

const token = (prefix) => {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  let s = '';
  for (const b of bytes) s += b.toString(36).padStart(2, '0');
  return `${prefix}-${s.slice(0, 14)}`;
};

/** Legt eine neue Welt an. places = [{ origin, place }…]; der erste Ort mit spawn.1 und spawn.2 bestimmt die Startplätze. */
export function newWorld({ seed = crypto.getRandomValues(new Uint32Array(1))[0], generator, bounds, places, spawnPlace, startItems = {}, tick = 0, name = null, bar = null, looks = null, test = false, records: extra = null, content = null }) {
  const canSpawn = ({ place }) => ['spawn.1', 'spawn.2'].every((id) => place.anchors.some((a) => a.id === id));
  const home = places.find((p) => p.place.id === spawnPlace && canSpawn(p)) || places.find(canSpawn);
  if (!home) throw new Error('Kein Ort mit den Ankern spawn.1 und spawn.2');
  const spot = (id) => {
    const a = home.place.anchors.find((x) => x.id === id);
    return [home.origin[0] + a.pos[0] + 0.5, home.origin[1] + a.pos[1], home.origin[2] + a.pos[2] + 0.5];
  };
  const ids = [token('p'), token('p')];
  const actors = {};
  const inventory = {};
  const look = {};
  ids.forEach((id, i) => {
    actors[id] = { id, slot: i + 1, pos: spot(`spawn.${i + 1}`), yaw: 0, pitch: 0 };
    inventory[id] = bar ? { items: { ...startItems }, bar: [...bar] } : { items: { ...startItems } };
    if (looks?.[i + 1]) look[id] = { ...looks[i + 1] };
  });
  // extra: zusätzliche Sammlungen der neuen Welt (Kapitel, Freischaltungen), unverändert übernommen (technik.md 10.1)
  const records = { ...(extra ? JSON.parse(JSON.stringify(extra)) : {}), inventory };
  if (looks) records.look = look;
  if (name || content) records.world = { info: { name: String(name || 'Glimmertal'), ...(content ? { content } : {}) } };
  return {
    format: 1, generator, worldId: token(test ? 'wt' : 'w'), seed: seed >>> 0,
    bounds: { min: [...bounds.min], max: [...bounds.max] },
    rev: 0,
    places: places.map(({ origin, place }) => ({ origin: [...origin], place: JSON.parse(JSON.stringify(place)) })),
    blockEdits: [],
    actors,
    clock: { tick },
    records,
    lastActions: {},
  };
}

export const worldName = (checkpoint) => checkpoint?.records?.world?.info?.name || 'Glimmertal';

export const isTestWorld = (worldId) => typeof worldId === 'string' && worldId.startsWith('wt-');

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

const FIELDS = ['actors', 'lastActions'];      // Sammlungen, die gleichnamige Felder des Zwischenstands ersetzen
const plain = (v) => JSON.parse(JSON.stringify(v));

/**
 * Wendet ein Delta auf `next` an und verändert es. Prüft Welt und Anschluss der Revision. Blockänderungen landen in der
 * Positionstabelle aus `table()`. Namen aus Object.prototype (`__proto__`, `constructor` …) lehnt es ab, sonst veränderte ein
 * fremdes Journal die ganze Seite. Der Aufrufer schreibt sie am Ende der Folge sortiert nach next.blockEdits zurück.
 */
function fold(next, delta, table) {
  if (!delta || delta.worldId !== next.worldId) throw new Error('Delta gehört zu einer anderen Welt');
  if (delta.prevRev !== next.rev || delta.rev !== next.rev + 1) throw new Error(`Delta ${delta.prevRev} → ${delta.rev} passt nicht auf Revision ${next.rev}`);
  if (delta.blocks?.length) {
    const byPos = table();
    for (const e of delta.blocks) { const pos = e.pos.map((n) => n + 0); byPos.set(pos.join(','), { pos, blockId: e.blockId }); }   // n + 0: aus −0 wird 0
  }
  for (const r of delta.records || []) {
    if (r.collection in Object.prototype || r.id in Object.prototype) throw new Error(`Datensatz mit verbotenem Namen ${r.collection}/${r.id}`);
    const value = r.value === null ? null : plain(r.value);
    if (r.collection === 'clock') { next.clock = value; continue; }
    const map = FIELDS.includes(r.collection) ? next[r.collection] : (next.records[r.collection] ??= {});
    if (value === null) delete map[r.id]; else map[r.id] = value;
    if (!FIELDS.includes(r.collection) && !Object.keys(map).length) delete next.records[r.collection];
  }
  next.rev = delta.rev;
}

/**
 * Wendet eine lückenlose Folge von Deltas auf einen Zwischenstand an und liefert den neuen Stand als unabhängige Kopie.
 * blockEdits hält die letzte Änderung je Position, sortiert nach y, z, x. `clock` (ID world) ersetzt die Uhr,
 * `actors` und `lastActions` die gleichnamigen Felder, jede andere Sammlung landet in records[collection][id].
 * value null entfernt den Datensatz, eine leere Sammlung entfällt. Wirft bei fremder Welt oder einer Lücke.
 * Die Positionstabelle entsteht einmal je Folge und wird einmal sortiert: auch lange Journale großer Welten bleiben schnell.
 */
export function applyDeltas(checkpoint, deltas) {
  const next = plain(checkpoint);
  let byPos = null;
  const table = () => (byPos ??= new Map(next.blockEdits.map((e) => [e.pos.join(','), e])));
  for (const delta of deltas) fold(next, delta, table);
  if (byPos) next.blockEdits = [...byPos.values()].sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  return next;
}

export const applyDelta = (checkpoint, delta) => applyDeltas(checkpoint, [delta]);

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
    durable: false,                      // übersteht das Schließen nicht (S3)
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
