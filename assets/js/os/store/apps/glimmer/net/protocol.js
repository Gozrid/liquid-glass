// protocol.js — Glimmertal: Nachrichten des Datenkanals erkennen und prüfen. Rein: läuft im Browser und in Node. Eigentümer: N.
//
// Jede Nachricht ist ein JSON-Objekt mit `type` (technik.md Abschnitt 4 und 8.7). Öffentliche Schnittstelle:
//   CHANNEL                 { [type]: 'reliable' | 'fast' }    Kanalzuordnung je Nachrichtenart
//   TYPES                   alle bekannten Arten
//   SYNC_TYPES              Arten, die der Abgleich (net/sync.js) verbraucht
//   PART_BYTES              12288 – Startwert der Nutzdaten je syncPart (Bytes UTF-8)
//   channelOf(type)         → 'reliable' | 'fast' | null
//   check(message, channel?) → { ok: true, type, channel } | { ok: false, error, field }
//   hello({ actorId, head }, versions?) → hello-Nachricht mit den Fassungen aus ../versions.js
//   sameHead(a, b)          → boolean   gleiche Welt, Revision und Fingerabdruck
//   isHead(value)           → boolean   { worldId: String, rev: ganze Zahl ≥ 0, hash: String }
//   NetError, netError(code, message, extra) – benannte Fehler der Netzschicht (Feld `code`)
//
// Zusatz zu 8.7: `bye { reason, field?, mine?, theirs? }` (zuverlässig) – der Abgleich nennt der Gegenseite den Grund, bevor
// die Sitzung die Verbindung beendet (z. B. unverträgliche Fassung). Im Übergabebericht unter „Vertragsänderung“ gemeldet.

import { VERSIONS } from '../versions.js';

export const PART_BYTES = 12 * 1024;

export const CHANNEL = Object.freeze({
  hello: 'reliable', ready: 'reliable', bye: 'reliable',
  action: 'reliable', delta: 'reliable', result: 'reliable',
  history: 'reliable', request: 'reliable', syncBegin: 'reliable', syncPart: 'reliable', syncEnd: 'reliable',
  saveAt: 'reliable', saved: 'reliable',
  move: 'fast', pose: 'fast',
});
export const TYPES = Object.freeze(Object.keys(CHANNEL));
export const SYNC_TYPES = Object.freeze(['hello', 'ready', 'bye', 'history', 'request', 'syncBegin', 'syncPart', 'syncEnd']);
export const REQUEST_MODES = Object.freeze(['full', 'delta']);

export class NetError extends Error {
  constructor(code, message, extra = {}) { super(message); this.name = 'NetError'; this.code = code; Object.assign(this, extra); }
}
export const netError = (code, message, extra) => new NetError(code, message, extra);

export const channelOf = (type) => (Object.hasOwn(CHANNEL, type) ? CHANNEL[type] : null);

// ---------- Feldprüfung ----------
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
const isInt = (v, min = 0) => Number.isInteger(v) && v >= min;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const orNull = (fn) => (v) => v === null || fn(v);

export const isHead = (v) => isObj(v) && isStr(v.worldId) && isInt(v.rev) && isStr(v.hash);
export const sameHead = (a, b) => isHead(a) && isHead(b) && a.worldId === b.worldId && a.rev === b.rev && a.hash === b.hash;

const isPos = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n));
const isEdit = (v) => isObj(v) && isPos(v.pos) && isStr(v.blockId);
const isRecord = (v) => isObj(v) && isStr(v.collection) && isStr(v.id) && 'value' in v;
const isCause = (v) => isStr(v) || (isObj(v) && isStr(v.actorId) && isInt(v.actionId));

// Je Art: [Feld, Prüfung]. Zusätzliche Felder sind erlaubt (spätere Fassungen dürfen ergänzen).
const FIELDS = {
  hello: [['protocol', isInt], ['format', isInt], ['generator', isInt], ['actorId', orNull(isStr)], ['head', orNull(isHead)]],
  ready: [['head', isHead]],
  bye: [['reason', isStr]],
  action: [['actorId', isStr], ['actionId', isInt], ['kind', isStr], ['payload', isObj]],
  delta: [['worldId', isStr], ['prevRev', isInt], ['rev', (v) => isInt(v, 1)], ['cause', isCause],
    ['blocks', (v) => Array.isArray(v) && v.every(isEdit)], ['records', (v) => Array.isArray(v) && v.every(isRecord)]],
  result: [['actionId', isInt], ['accepted', (v) => typeof v === 'boolean'], ['rev', orNull(isInt)], ['reason', orNull(isStr)]],
  history: [['head', orNull(isHead)], ['ancestors', Array.isArray]],
  request: [['from', orNull(isInt)], ['to', orNull(isInt)], ['mode', (v) => REQUEST_MODES.includes(v)]],
  syncBegin: [['id', isStr], ['head', isHead], ['bytes', (v) => isInt(v, 1)], ['parts', (v) => isInt(v, 1)]],
  syncPart: [['id', isStr], ['index', isInt], ['data', (v) => typeof v === 'string']],
  syncEnd: [['id', isStr]],
  saveAt: [['head', isHead]],
  saved: [['head', isHead]],
  move: [['seq', isInt], ['axes', isObj], ['yaw', isNum], ['pitch', isNum]],
  pose: [['tick', isInt], ['actors', (v) => isObj(v) || Array.isArray(v)]],
};

/** Prüft Art und Pflichtfelder. Mit `channel` auch, ob die Nachricht auf diesem Kanal kommen darf. */
export function check(message, channel = null) {
  if (!isObj(message)) return { ok: false, error: 'not_object', field: null };
  const { type } = message;
  if (!isStr(type) || !Object.hasOwn(FIELDS, type)) return { ok: false, error: 'unknown_type', field: 'type' };
  if (channel != null && channel !== CHANNEL[type]) return { ok: false, error: 'wrong_channel', field: 'type' };
  for (const [field, test] of FIELDS[type]) {
    if (!(field in message) || !test(message[field])) return { ok: false, error: 'bad_field', field };
  }
  if (type === 'syncPart' && message.index >= 1e6) return { ok: false, error: 'bad_field', field: 'index' };
  return { ok: true, type, channel: CHANNEL[type] };
}

/** Begrüßung mit den eigenen Fassungen. versions = { VERSIONS } (Vorgabe: ../versions.js). */
export function hello({ actorId = null, head = null } = {}, versions = { VERSIONS }) {
  const v = versions.VERSIONS;
  return { type: 'hello', protocol: v.protocol, format: v.world, generator: v.generator, actorId, head };
}
