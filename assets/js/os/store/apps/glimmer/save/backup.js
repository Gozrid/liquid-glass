// backup.js — Glimmertal: Abschnitt `appData.glimmer` der fableOS-Sicherung schreiben, prüfen und einspielen (technik.md 5
// und 9.12). Eigentümer: P. Importiert nur Module aus glimmer/ und braucht kein laufendes Spiel: die Einstellungen von fableOS
// laden es mit import() und rufen es auch bei geschlossenem Spielfenster und im frischen Profil.
//
//   BACKUP_VERSION = 1
//   exportProfileBackup({ db? } = {})            → Promise<Section>
//       Ein einziger lesender Vorgang über worlds, snapshots, events und drafts. Ohne db öffnet und schließt das Modul die
//       Datenbank selbst. Gibt es sie nicht (indexedDB.databases()), entsteht ein leerer Abschnitt und nichts wird angelegt.
//       Eine Datenbank älterer Fassung wird in ihrer Fassung gelesen, nicht angehoben: der Export schreibt nie.
//   checkProfileBackup(section)                  → Promise<{ worlds: [{ worldId, name, rev, hash, actorId }…], drafts: [placeId…] }>
//       Rein (ohne IndexedDB, läuft in Node). rev ist die letzte Revision, hash der Fingerabdruck des Stands dort (so wie
//       library.open ihn lädt). Der erste Fehler bricht mit BackupError ab und nennt Welt oder Ort, Feld und Grund.
//   restoreProfileBackup(section, { db? } = {})  → Promise<{ worlds: Anzahl, drafts: Anzahl }>
//       Prüft wie checkProfileBackup, ersetzt dann den ganzen Bestand in einer Schreibtransaktion über alle vier Speicher und
//       löst erst nach deren Abschluss auf. stamp jeder eingespielten Welt liegt über dem bisherigen Wert derselben Welt: ein
//       offenes Spielfenster erhält beim nächsten Schreiben `conflict` (9.2). Ein leerer Abschnitt leert den Bestand. Scheitert
//       etwas, bleibt der bisherige Bestand unverändert.
//
// Section = { app: 'glimmer', version: 1, db: 2, date: ISO-Zeit, worlds: […], snapshots: […], events: […], drafts: […] }
//   Die Listen tragen die Datensätze der gleichnamigen Speicher unverändert (Ablage siehe world-store.js und drafts.js),
//   in Schlüsselreihenfolge. Alles ist JSON-fähig. Geprüft und geschrieben wird eine JSON-Kopie des übergebenen Abschnitts.
//
// Fehler: BackupError { name: 'BackupError', code, message, field?, reason?, worldId?, placeId?, cause? }. message ist ein
// Satz für die Nutzerin. field nennt die Stelle im Abschnitt (`worlds[0].head`, `snapshots[3].state.blockEdits[0].blockId`,
// `drafts[1].place.palette[0]`, beim Stand nach dem Journal `worlds[0].journal.<Feld>`), reason eine feste Kennung (eigene oder aus WorldError und PlaceError). code:
//   not_section  kein Glimmertal-Abschnitt oder Listen in falscher Form, doppelte Schlüssel
//   too_new      Abschnitt (version, db) oder vorhandene Datenbank stammen von einer neueren Fassung
//   bad_world    Weltdatensatz oder ein Stand besteht die Prüfung nicht (validateWorld)
//   bad_history  Stand am Kopf, am bestätigten Kopf oder am Journalbeginn fehlt, Fingerabdruck falsch, Journal lückenhaft
//                oder nicht anwendbar, Einträge ohne Welt
//   bad_actor    actorId ist weder null noch eine Figur der Welt
//   bad_place    ein Entwurf oder ein Ort in einer Welt besteht validatePlace nicht
//   conflict     ein anderes Fenster hält die Datenbank in einer anderen Fassung offen oder hebt sie gerade an
//   unavailable  kein IndexedDB oder die Datenbank lässt sich nicht öffnen
//   write        die Datenbank hat Lesen oder Schreiben abgelehnt; nichts wurde geändert

import { openDb, DB_NAME, UPGRADES } from './db.js';
import { validateWorld } from './codec.js';
import { applyDeltas, hashState } from '../state.js';
import { validatePlace } from '../place-format.js';
import { createBlocks } from '../content/blocks.js';

export const BACKUP_VERSION = 1;
const DB_VERSION = UPGRADES.length;
const STORES = ['worlds', 'snapshots', 'events', 'drafts'];
const SECTION_FIELDS = ['app', 'version', 'db', 'date', ...STORES];
const WORLD_FIELDS = ['worldId', 'name', 'actorId', 'head', 'rev', 'from', 'kept', 'confirmed', 'savedAt', 'stamp'];
const SNAP_FIELDS = ['worldId', 'rev', 'hash', 'state'];
const EVENT_FIELDS = ['worldId', 'rev', 'delta'];
const DRAFT_FIELDS = ['placeId', 'savedAt', 'place'];
const HASH = /^[0-9a-f]{64}$/;
const WORLD_ID = /^[A-Za-z0-9_-]{1,64}$/;

export class BackupError extends Error {
  constructor(code, message, { field, reason, worldId, placeId, cause } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'BackupError';
    this.code = code;
    if (field !== undefined) this.field = field;
    if (reason !== undefined) this.reason = reason;
    if (worldId !== undefined) this.worldId = worldId;
    if (placeId !== undefined) this.placeId = placeId;
  }
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isInt = (v) => Number.isInteger(v);
const isRev = (v) => isInt(v) && v >= 0;
const exactKeys = (obj, keys) => Object.keys(obj).length === keys.length && keys.every((k) => Object.hasOwn(obj, k));
const sameHead = (a, b) => !!a && !!b && a.rev === b.rev && a.hash === b.hash;
const isHead = (h, worldId) => isObj(h) && exactKeys(h, ['worldId', 'rev', 'hash']) && h.worldId === worldId && isRev(h.rev) && typeof h.hash === 'string' && HASH.test(h.hash);
const isProof = (p) => isObj(p) && exactKeys(p, ['rev', 'hash']) && isRev(p.rev) && typeof p.hash === 'string' && HASH.test(p.hash);
const short = (h) => `${h.slice(0, 8)}…`;

let blockCache = null;
const blocks = () => (blockCache ??= createBlocks());

function emptySection() {
  return { app: 'glimmer', version: BACKUP_VERSION, db: DB_VERSION, date: new Date().toISOString(), worlds: [], snapshots: [], events: [], drafts: [] };
}

// ---------------------------------------------------------------------------
// Datenbank
// ---------------------------------------------------------------------------

/** Fehler aus db.js in BackupError übersetzen. */
function fromDb(err, verb) {
  if (err instanceof BackupError) return err;
  const code = err?.name === 'GlimmerDbError' ? err.code : null;
  if (code === 'too_new') return new BackupError('too_new', 'Die Glimmertal-Daten in diesem Browser stammen von einer neueren Fassung. Bitte fableOS und Glimmertal aktualisieren.', { field: 'db', reason: 'too_new', cause: err });
  if (code === 'blocked' || code === 'version_change') return new BackupError('conflict', 'Glimmertal ist in einem anderen Fenster mit einer anderen Fassung geöffnet. Bitte dort schließen und erneut versuchen. Es wurde nichts geändert.', { reason: code, cause: err });
  if (code === 'unavailable' || code === 'open_failed' || code === 'upgrade_failed') return new BackupError('unavailable', `Der Speicher von Glimmertal ist in diesem Browser nicht erreichbar (${err.message})`, { reason: code, cause: err });
  return new BackupError('write', `${verb} der Glimmertal-Daten ist gescheitert, es wurde nichts geändert (${err?.message ?? err}).`, { reason: code ?? 'failed', cause: err });
}

/** Fassung der vorhandenen Datenbank: 0 = gibt es nicht, undefined = unbekannt (Browser ohne indexedDB.databases()). */
async function existing() {
  const idb = globalThis.indexedDB;
  if (!idb) throw new BackupError('unavailable', 'IndexedDB steht in diesem Browser nicht zur Verfügung (gesperrt oder privater Modus). Glimmertal-Daten lassen sich hier weder sichern noch einspielen.', { reason: 'unavailable' });
  if (typeof idb.databases !== 'function') return undefined;
  try {
    const found = (await idb.databases()).find((d) => d.name === DB_NAME);
    return found ? found.version : 0;
  } catch {
    return undefined;
  }
}

async function open(upgrades = UPGRADES) {
  try { return await openDb({ upgrades }); } catch (err) { throw fromDb(err, 'Öffnen'); }
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export async function exportProfileBackup({ db } = {}) {
  if (db) return readAll(db);
  const version = await existing();
  if (version === 0) return emptySection();
  if (version > DB_VERSION) throw fromDb({ name: 'GlimmerDbError', code: 'too_new' }, 'Lesen');
  // Ältere Fassung so öffnen, wie sie ist: der Export hebt nichts an und legt nichts an.
  const own = await open(version ? UPGRADES.slice(0, version) : UPGRADES);
  try { return await readAll(own); } finally { own.close(); }
}

async function readAll(db) {
  const present = Array.isArray(db.stores) ? STORES.filter((s) => db.stores.includes(s)) : STORES;
  const section = emptySection();
  if (!present.length) return section;
  let got;
  try {
    got = await db.tx(present, 'readonly', (t) => Promise.all(present.map((s) => t.getAll(s))));
  } catch (err) {
    throw fromDb(err, 'Lesen');
  }
  present.forEach((s, i) => { section[s] = got[i]; });
  return section;
}

// ---------------------------------------------------------------------------
// Prüfen
// ---------------------------------------------------------------------------

export async function checkProfileBackup(section) {
  return (await inspect(section)).summary;
}

/** Prüft eine JSON-Kopie des Abschnitts. → { summary, data } mit data = die geprüfte Kopie (wird so geschrieben). */
async function inspect(section) {
  const notSection = (message, field, reason) => new BackupError('not_section', message, { field, reason });
  if (!isObj(section)) throw notSection('Der Glimmertal-Abschnitt der Sicherung fehlt oder ist kein Objekt.', 'section', 'not_object');
  let data;
  try { data = JSON.parse(JSON.stringify(section)); } catch (err) {
    throw new BackupError('not_section', `Der Glimmertal-Abschnitt lässt sich nicht als JSON darstellen (${err.message}).`, { field: 'section', reason: 'not_json', cause: err });
  }
  if (data.app !== 'glimmer') throw notSection(`Der Abschnitt gehört nicht zu Glimmertal (app ${JSON.stringify(data.app ?? null)}).`, 'app', 'not_glimmer');
  if (isInt(data.version) && data.version > BACKUP_VERSION) {
    throw new BackupError('too_new', `Die Sicherung stammt von einer neueren Glimmertal-Fassung (Abschnitt ${data.version}, lesbar bis ${BACKUP_VERSION}). Bitte zuerst Glimmertal aktualisieren.`, { field: 'version', reason: 'too_new' });
  }
  if (isInt(data.db) && data.db > DB_VERSION) {
    throw new BackupError('too_new', `Die Sicherung stammt von einer neueren Glimmertal-Fassung (Speicherfassung ${data.db}, lesbar bis ${DB_VERSION}). Bitte zuerst Glimmertal aktualisieren.`, { field: 'db', reason: 'too_new' });
  }
  if (data.version !== BACKUP_VERSION) throw notSection(`Unbekannte Fassung des Glimmertal-Abschnitts (${JSON.stringify(data.version ?? null)}).`, 'version', 'bad_version');
  if (!isInt(data.db) || data.db < 1) throw notSection(`Unbekannte Speicherfassung im Glimmertal-Abschnitt (${JSON.stringify(data.db ?? null)}).`, 'db', 'bad_version');
  for (const key of SECTION_FIELDS) if (data[key] === undefined) throw notSection(`Dem Glimmertal-Abschnitt fehlt das Feld „${key}“.`, key, 'missing_field');
  for (const key of Object.keys(data)) if (!SECTION_FIELDS.includes(key)) throw notSection(`Der Glimmertal-Abschnitt enthält das unbekannte Feld „${key}“.`, key, 'unknown_field');
  if (typeof data.date !== 'string') throw notSection('Der Glimmertal-Abschnitt nennt kein Datum.', 'date', 'bad_date');
  for (const s of STORES) if (!Array.isArray(data[s])) throw notSection(`Die Liste „${s}“ im Glimmertal-Abschnitt fehlt.`, s, 'not_list');

  const worlds = shapeWorlds(data.worlds);
  shapeSnapshots(data.snapshots, worlds);
  shapeEvents(data.events, worlds);
  const drafts = shapeDrafts(data.drafts);

  const out = [];
  for (const w of worlds.values()) out.push(await checkWorld(w));
  for (const d of drafts) checkDraft(d);
  return { summary: { worlds: out, drafts: drafts.map((d) => d.rec.placeId) }, data };
}

const badWorld = (worldId, field, reason, message) => new BackupError('bad_world', message, { worldId, field, reason });
const badHistory = (worldId, field, reason, message) => new BackupError('bad_history', message, { worldId, field, reason });

/** Weltdatensätze in Form prüfen. → Map worldId → { i, rec, snaps: Map, events: Map } */
function shapeWorlds(list) {
  const worlds = new Map();
  list.forEach((rec, i) => {
    const f = `worlds[${i}]`;
    const id = isObj(rec) && typeof rec.worldId === 'string' ? rec.worldId : undefined;
    const bad = (field, reason, text) => badWorld(id, field, reason, `Weltdatensatz ${id ? `„${id}“` : i + 1} der Sicherung ist ungültig: ${text}`);
    if (!isObj(rec)) throw bad(f, 'not_object', 'kein Objekt.');
    if (!id || !WORLD_ID.test(id)) throw bad(`${f}.worldId`, 'bad_id', 'Welt-ID fehlt oder ist ungültig.');
    if (worlds.has(id)) throw new BackupError('not_section', `Die Welt „${id}“ steht doppelt in der Sicherung.`, { worldId: id, field: `${f}.worldId`, reason: 'duplicate_key' });
    for (const key of WORLD_FIELDS) if (rec[key] === undefined) throw bad(`${f}.${key}`, 'missing_field', `Feld „${key}“ fehlt.`);
    for (const key of Object.keys(rec)) if (!WORLD_FIELDS.includes(key)) throw bad(`${f}.${key}`, 'unknown_field', `unbekanntes Feld „${key}“.`);
    if (typeof rec.name !== 'string' || !rec.name) throw bad(`${f}.name`, 'bad_name', 'Name fehlt.');
    if (rec.actorId !== null && typeof rec.actorId !== 'string') throw new BackupError('bad_actor', `Die Figurenzuordnung der Welt „${rec.name}“ ist ungültig.`, { worldId: id, field: `${f}.actorId`, reason: 'bad_actor' });
    if (!isHead(rec.head, id)) throw bad(`${f}.head`, 'bad_head', 'Kopf muss { worldId, rev, hash } dieser Welt sein.');
    if (!isRev(rec.rev) || rec.rev < rec.head.rev) throw bad(`${f}.rev`, 'bad_rev', 'Revision fehlt oder liegt vor dem Kopf.');
    if (!isRev(rec.from) || rec.from > rec.head.rev) throw bad(`${f}.from`, 'bad_rev', 'Journalbeginn fehlt oder liegt hinter dem Kopf.');
    if (!Array.isArray(rec.kept) || !rec.kept.every(isProof)) throw bad(`${f}.kept`, 'bad_kept', 'Liste der gespeicherten Stände muss [{ rev, hash }…] sein.');
    if (rec.confirmed !== null && !isHead(rec.confirmed, id)) throw bad(`${f}.confirmed`, 'bad_head', 'Bestätigter Kopf muss null oder { worldId, rev, hash } dieser Welt sein.');
    if (typeof rec.savedAt !== 'number' || !Number.isFinite(rec.savedAt)) throw bad(`${f}.savedAt`, 'bad_time', 'Speicherzeitpunkt fehlt.');
    if (!isInt(rec.stamp) || rec.stamp < 0) throw bad(`${f}.stamp`, 'bad_stamp', 'Schreibzähler fehlt.');
    worlds.set(id, { i, rec, snaps: new Map(), events: new Map() });
  });
  return worlds;
}

function shapeSnapshots(list, worlds) {
  list.forEach((s, i) => {
    const f = `snapshots[${i}]`;
    const id = isObj(s) && typeof s.worldId === 'string' ? s.worldId : undefined;
    const bad = (field, reason, text) => badHistory(id, field, reason, `Ein gespeicherter Stand der Sicherung ist ungültig: ${text}`);
    if (!isObj(s) || !exactKeys(s, SNAP_FIELDS)) throw bad(f, 'bad_snapshot', `Eintrag ${i + 1} muss genau { ${SNAP_FIELDS.join(', ')} } sein.`);
    const w = worlds.get(id);
    if (!w) throw bad(`${f}.worldId`, 'orphan', `Eintrag ${i + 1} gehört zu keiner Welt der Sicherung.`);
    if (!isRev(s.rev) || typeof s.hash !== 'string' || !HASH.test(s.hash)) throw bad(f, 'bad_snapshot', `Eintrag ${i + 1} braucht Revision und Fingerabdruck.`);
    if (s.state !== null && !isObj(s.state)) throw bad(`${f}.state`, 'bad_snapshot', `Eintrag ${i + 1} trägt keinen Stand.`);
    const key = `${s.rev}|${s.hash}`;
    if (w.snaps.has(key)) throw new BackupError('not_section', `Ein gespeicherter Stand der Welt „${w.rec.name}“ steht doppelt in der Sicherung.`, { worldId: id, field: f, reason: 'duplicate_key' });
    w.snaps.set(key, { i, s });
  });
}

function shapeEvents(list, worlds) {
  list.forEach((e, i) => {
    const f = `events[${i}]`;
    const id = isObj(e) && typeof e.worldId === 'string' ? e.worldId : undefined;
    const bad = (field, reason, text) => badHistory(id, field, reason, `Ein Journaleintrag der Sicherung ist ungültig: ${text}`);
    if (!isObj(e) || !exactKeys(e, EVENT_FIELDS)) throw bad(f, 'bad_event', `Eintrag ${i + 1} muss genau { ${EVENT_FIELDS.join(', ')} } sein.`);
    const w = worlds.get(id);
    if (!w) throw bad(`${f}.worldId`, 'orphan', `Eintrag ${i + 1} gehört zu keiner Welt der Sicherung.`);
    if (!isRev(e.rev) || !isObj(e.delta) || e.delta.worldId !== id || e.delta.rev !== e.rev || e.delta.prevRev !== e.rev - 1) {
      throw bad(`${f}.delta`, 'bad_event', `Eintrag ${i + 1} passt nicht zu Welt und Revision ${e.rev}.`);
    }
    if (w.events.has(e.rev)) throw new BackupError('not_section', `Revision ${e.rev} der Welt „${w.rec.name}“ steht doppelt im Journal.`, { worldId: id, field: f, reason: 'duplicate_key' });
    w.events.set(e.rev, { i, e });
  });
}

function shapeDrafts(list) {
  const seen = new Set();
  return list.map((rec, i) => {
    const f = `drafts[${i}]`;
    const placeId = isObj(rec) && typeof rec.placeId === 'string' ? rec.placeId : undefined;
    const bad = (field, reason, text) => new BackupError('bad_place', `Ein Entwurf des Baumeisters in der Sicherung ist ungültig: ${text}`, { placeId, field, reason });
    if (!isObj(rec) || !exactKeys(rec, DRAFT_FIELDS)) throw bad(f, 'bad_draft', `Eintrag ${i + 1} muss genau { ${DRAFT_FIELDS.join(', ')} } sein.`);
    if (!placeId) throw bad(`${f}.placeId`, 'bad_id', `Eintrag ${i + 1} hat keine Orts-ID.`);
    if (typeof rec.savedAt !== 'number' || !Number.isFinite(rec.savedAt)) throw bad(`${f}.savedAt`, 'bad_time', `„${placeId}“ hat keinen Speicherzeitpunkt.`);
    if (seen.has(placeId)) throw new BackupError('not_section', `Der Entwurf „${placeId}“ steht doppelt in der Sicherung.`, { placeId, field: f, reason: 'duplicate_key' });
    seen.add(placeId);
    return { i, rec };
  });
}

/** Ein Stand besteht validateWorld; Fehler an Orten werden bad_place, alle übrigen bad_world. */
function validState(state, w, field, what) {
  try {
    return validateWorld(state, { blocks: blocks(), validatePlace });
  } catch (err) {
    if (err?.name !== 'WorldError') throw err;
    const place = typeof err.field === 'string' && err.field.startsWith('places[');
    throw new BackupError(place ? 'bad_place' : 'bad_world', `${what} der Welt „${w.rec.name}“ ist ungültig (${err.field}: ${err.reason}).`, { worldId: w.rec.worldId, field: `${field}.${err.field}`, reason: err.reason, cause: err });
  }
}

async function checkWorld(w) {
  const { rec } = w;
  const id = rec.worldId;
  const f = `worlds[${w.i}]`;
  const hist = (field, reason, text) => badHistory(id, field, reason, `Der Verlauf der Welt „${rec.name}“ ist beschädigt: ${text}`);

  // Jeder vollständige Stand: passt zu Schlüssel und Fingerabdruck, besteht validateWorld.
  for (const { i, s } of w.snaps.values()) {
    if (s.state === null) continue;
    const sf = `snapshots[${i}]`;
    if (s.state.worldId !== id || s.state.rev !== s.rev) throw hist(`${sf}.state`, 'wrong_state', `Der Stand bei Revision ${s.rev} gehört nicht an diese Stelle.`);
    validState(s.state, w, `${sf}.state`, `Der Stand bei Revision ${s.rev}`);
    const hash = await hashState(s.state);
    if (hash !== s.hash) throw hist(`${sf}.hash`, 'hash_mismatch', `Der Stand bei Revision ${s.rev} hat einen anderen Fingerabdruck (${short(hash)} statt ${short(s.hash)}).`);
  }
  const full = (head, field, what) => {
    const got = w.snaps.get(`${head.rev}|${head.hash}`);
    if (!got?.s.state) throw hist(field, 'missing_state', `Der vollständige Stand ${what} (Revision ${head.rev}) fehlt.`);
    return got.s.state;
  };
  const headState = full(rec.head, `${f}.head`, 'am Kopf');
  if (rec.confirmed) full(rec.confirmed, `${f}.confirmed`, 'am gemeinsam bestätigten Kopf');
  rec.kept.forEach((k, i) => full(k, `${f}.kept[${i}]`, 'aus der Liste der gespeicherten Stände'));
  const startProof = rec.kept.find((k) => k.rev === rec.from) ?? (rec.from === rec.head.rev ? rec.head : null);
  if (!startProof) throw hist(`${f}.from`, 'missing_state', `Am Journalbeginn (Revision ${rec.from}) liegt kein vollständiger Stand.`);
  const start = full(startProof, `${f}.from`, 'am Journalbeginn');

  // Journal: lückenlos von from + 1 bis rev, nichts dahinter.
  const journal = [];
  for (let r = rec.from + 1; r <= rec.rev; r += 1) {
    const got = w.events.get(r);
    if (!got) throw hist(`${f}.rev`, 'gap', `Im Journal fehlt Revision ${r} (Journal ${rec.from + 1} bis ${rec.rev}).`);
    journal.push(got.e.delta);
  }
  for (const { i, e } of w.events.values()) {
    if (e.rev > rec.rev) throw hist(`events[${i}]`, 'beyond_rev', `Das Journal reicht über die letzte Revision ${rec.rev} hinaus (${e.rev}).`);
  }
  const replay = (base, deltas, field) => {
    try { return applyDeltas(base, deltas); } catch (err) {
      throw new BackupError('bad_history', `Das Journal der Welt „${rec.name}“ lässt sich nicht nachspielen (${err?.message ?? err}).`, { worldId: id, field, reason: 'bad_journal', cause: err });
    }
  };
  const fromStart = replay(start, journal, `${f}.from`);
  validState(fromStart, w, `${f}.journal`, `Der Stand nach dem Journal (Revision ${rec.rev})`);
  // So lädt library.open die Welt: Stand am Kopf und das Journal dahinter.
  const tail = journal.slice(rec.head.rev - rec.from);
  const loaded = rec.head.rev === rec.from ? fromStart : replay(headState, tail, `${f}.head`);
  if (loaded !== fromStart) validState(loaded, w, `${f}.journal`, `Der Stand nach dem Journal (Revision ${rec.rev})`);

  if (rec.actorId !== null && !Object.hasOwn(loaded.actors, rec.actorId)) {
    throw new BackupError('bad_actor', `Die Figurenzuordnung der Welt „${rec.name}“ nennt eine Figur, die es in der Welt nicht gibt („${rec.actorId}“).`, { worldId: id, field: `${f}.actorId`, reason: 'unknown_actor' });
  }
  const hash = tail.length ? await hashState(loaded) : rec.head.hash;
  return { worldId: id, name: rec.name, rev: rec.rev, hash, actorId: rec.actorId };
}

function checkDraft({ i, rec }) {
  const f = `drafts[${i}]`;
  let place;
  try {
    place = validatePlace(rec.place, blocks());
  } catch (err) {
    if (err?.name !== 'PlaceError') throw err;
    throw new BackupError('bad_place', `Der Entwurf „${rec.placeId}“ ist ungültig (${err.field}: ${err.reason}).`, { placeId: rec.placeId, field: `${f}.place.${err.field}`, reason: err.reason, cause: err });
  }
  if (place.id !== rec.placeId) throw new BackupError('bad_place', `Der Entwurf unter „${rec.placeId}“ trägt die Orts-ID „${place.id}“.`, { placeId: rec.placeId, field: `${f}.place.id`, reason: 'mismatch' });
}

// ---------------------------------------------------------------------------
// Einspielen
// ---------------------------------------------------------------------------

export async function restoreProfileBackup(section, { db } = {}) {
  const { data } = await inspect(section);
  const counts = { worlds: data.worlds.length, drafts: data.drafts.length };
  const empty = STORES.every((s) => !data[s].length);
  let conn = db;
  if (!conn) {
    const version = await existing();
    if (empty && version === 0) return counts;            // frisches Profil, nichts einzuspielen: nichts anlegen
    if (version > DB_VERSION) throw fromDb({ name: 'GlimmerDbError', code: 'too_new' }, 'Einspielen');
    conn = await open();
  }
  try {
    await conn.tx(STORES, 'readwrite', async (t) => {
      const before = new Map((await t.getAll('worlds')).map((r) => [r.worldId, r.stamp]));
      const jobs = STORES.map((s) => t.clear(s));
      for (const rec of data.worlds) {
        const old = before.get(rec.worldId);
        // Über dem bisherigen Wert: ein offenes Spielfenster dieser Welt erhält beim nächsten Schreiben conflict.
        const stamp = Number.isFinite(old) ? Math.max(rec.stamp, Math.floor(old) + 1) : rec.stamp;
        jobs.push(t.put('worlds', { ...rec, stamp }));
      }
      for (const s of ['snapshots', 'events', 'drafts']) for (const rec of data[s]) jobs.push(t.put(s, rec));
      await Promise.all(jobs);
    });
  } catch (err) {
    throw fromDb(err, 'Einspielen');
  } finally {
    if (conn !== db) conn.close();
  }
  return counts;
}
