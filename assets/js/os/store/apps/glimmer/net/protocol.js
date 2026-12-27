// protocol.js — Glimmertal: Nachrichten des Datenkanals erkennen und prüfen. Rein: läuft im Browser und in Node. Eigentümer: N.
//
// Jede Nachricht ist ein JSON-Objekt mit `type` (technik.md Abschnitt 4, 8.7 und 9.9). Öffentliche Schnittstelle:
//   CHANNEL                 { [type]: 'reliable' | 'fast' }    Kanalzuordnung je Nachrichtenart
//   TYPES                   alle bekannten Arten
//   SYNC_TYPES              Arten, die der Abgleich (net/sync.js) verbraucht
//   REQUEST_MODES           'full' | 'delta' – Art einer Anforderung und einer Übertragung (request.mode, syncBegin.mode)
//   PICKS                   'host' | 'guest' – Wahl bei auseinandergelaufenen Ständen (choose.pick)
//   PART_BYTES              12288 – Startwert der Nutzdaten je syncPart (Bytes UTF-8)
//   channelOf(type)         → 'reliable' | 'fast' | null
//   check(message, channel?) → { ok: true, type, channel } | { ok: false, error, field }
//   hello({ actorId, head, history, durable }, versions?) → hello-Nachricht mit den Fassungen aus ../versions.js
//   sameHead(a, b)          → boolean   gleiche Welt, Revision und Fingerabdruck
//   isHead(value)           → boolean   { worldId: String, rev: ganze Zahl ≥ 0, hash: String }
//   NetError, netError(code, message, extra) – benannte Fehler der Netzschicht (Feld `code`)
//
// Zusatz zu 8.7: `bye { reason, field?, mine?, theirs? }` (zuverlässig) – der Abgleich nennt der Gegenseite den Grund, bevor
// die Sitzung die Verbindung beendet (z. B. unverträgliche Fassung oder auseinandergelaufene Stände ohne Wahl).
//
// Dazu, nach dem Abgleich: `left` (die Gegenseite geht) und `start_failed` (ihre Welt startet nicht).
//
// `away { away }` (zuverlässig): Die Seite der Absenderin ist verdeckt (true) oder wieder da (false). Die Sitzung hält damit beide
// Partien an, die Verbindung bleibt offen. Ältere Fassungen übergehen die Art.
//
// Nachrichten des Abgleichs ab Phase 1 (9.9). Felder mit ? sind wahlfrei; ältere Gegenstellen senden sie nicht.
//   hello     { protocol, format, generator, actorId, head, history?, durable? }   history: true = der Speicher kann Verlauf (9.2),
//                                                                      durable: false = dieses Gerät kann nichts speichern (S3)
//   history   { head, ancestors: [{ rev, hash }…], actorId? }          eigener Kopf, belegte Vorgänger, Figur nach store.use
//   request   { from, to, mode }                                       „ich liege nicht vorn“: from = eigene Revision dieser
//                                                                      Welt oder null, to = Revision der anderen
//   syncBegin { id, head, bytes, parts, mode?, from?, ancestors? }     mode 'full' (Zwischenstand, dazu ancestors) oder
//                                                                      'delta' (JSON-Liste der Deltas from+1 … head.rev)
//   syncPart  { id, index, data } · syncEnd { id }
//   ready     { head }                                                 Empfängerin zuerst, die andere Seite bestätigt
//   choose    { pick, n, seen }                                        Wahl, n = eigener Zähler, seen = zuletzt gesehener der
//                                                                      Gegenseite (Einigung siehe net/sync.js)
//   saveAt    { head } · saved { head, error? } · saveAsk {}           gemeinsam sichern; saveAsk = Bitte des Gastgeräts
//   ping      { t } · pong { t }                                       Herzschlag über den schnellen Kanal

import { VERSIONS } from '../versions.js';

export const PART_BYTES = 12 * 1024;

export const CHANNEL = Object.freeze({
  hello: 'reliable', ready: 'reliable', bye: 'reliable',
  action: 'reliable', delta: 'reliable', result: 'reliable', away: 'reliable',
  history: 'reliable', request: 'reliable', syncBegin: 'reliable', syncPart: 'reliable', syncEnd: 'reliable',
  saveAt: 'reliable', saved: 'reliable', saveAsk: 'reliable', choose: 'reliable',
  move: 'fast', pose: 'fast', ping: 'fast', pong: 'fast',
});
export const TYPES = Object.freeze(Object.keys(CHANNEL));
export const SYNC_TYPES = Object.freeze(['hello', 'ready', 'bye', 'history', 'request', 'syncBegin', 'syncPart', 'syncEnd',
  'choose', 'saveAt', 'saved', 'saveAsk', 'ping', 'pong']);
export const REQUEST_MODES = Object.freeze(['full', 'delta']);
export const PICKS = Object.freeze(['host', 'guest']);
/** Höchstzahl der Vorgängerbelege in einer Nachricht. */
export const MAX_ANCESTORS = 256;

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
/** Name eines Datensatzes. `__proto__`, `constructor` und die übrigen Namen aus Object.prototype sind verboten. */
const isName = (v) => isStr(v) && !(v in Object.prototype);
const isRecord = (v) => isObj(v) && isName(v.collection) && isName(v.id) && 'value' in v;
const isCause = (v) => isStr(v) || (isObj(v) && isStr(v.actorId) && isInt(v.actionId));
const isAncestors = (v) => Array.isArray(v) && v.length <= MAX_ANCESTORS && v.every((a) => isObj(a) && isInt(a.rev) && isStr(a.hash));
/** Beschreibung eines Stands für die Wahl (S10): Speicherzeit, Spieltag, Kapitel. Fehlendes und null heißen: nicht bekannt. */
const isInfo = (v) => isObj(v) && [['savedAt', isNum], ['day', (n) => isInt(n, 1)], ['chapter', isStr]].every(([k, test]) => v[k] == null || test(v[k]));
const isMode = (v) => REQUEST_MODES.includes(v);

// Je Art: [Feld, Prüfung, wahlfrei]. Zusätzliche Felder sind erlaubt (spätere Fassungen dürfen ergänzen).
const FIELDS = {
  hello: [['protocol', isInt], ['format', isInt], ['generator', isInt], ['actorId', orNull(isStr)], ['head', orNull(isHead)],
    ['history', (v) => typeof v === 'boolean', true], ['durable', (v) => typeof v === 'boolean', true]],
  ready: [['head', isHead]],
  bye: [['reason', isStr]],
  action: [['actorId', isStr], ['actionId', isInt], ['kind', isStr], ['payload', isObj]],
  delta: [['worldId', isStr], ['prevRev', isInt], ['rev', (v) => isInt(v, 1)], ['cause', isCause], ['kind', isStr, true],
    ['blocks', (v) => Array.isArray(v) && v.every(isEdit)], ['records', (v) => Array.isArray(v) && v.every(isRecord)]],
  result: [['actionId', isInt], ['accepted', (v) => typeof v === 'boolean'], ['rev', orNull(isInt)], ['reason', orNull(isStr)]],
  away: [['away', (v) => typeof v === 'boolean']],
  history: [['head', orNull(isHead)], ['ancestors', isAncestors], ['actorId', orNull(isStr), true], ['info', isInfo, true]],
  request: [['from', orNull(isInt)], ['to', orNull(isInt)], ['mode', isMode]],
  syncBegin: [['id', isStr], ['head', isHead], ['bytes', (v) => isInt(v, 1)], ['parts', (v) => isInt(v, 1)],
    ['mode', isMode, true], ['from', isInt, true], ['ancestors', isAncestors, true]],
  syncPart: [['id', isStr], ['index', isInt], ['data', (v) => typeof v === 'string']],
  syncEnd: [['id', isStr]],
  choose: [['pick', (v) => PICKS.includes(v)], ['n', (v) => isInt(v, 1)], ['seen', isInt]],
  saveAt: [['head', isHead]],
  saved: [['head', isHead], ['error', isStr, true]],
  saveAsk: [],
  move: [['seq', isInt], ['axes', isObj], ['yaw', isNum], ['pitch', isNum]],
  pose: [['tick', isInt], ['actors', (v) => isObj(v) || Array.isArray(v)], ['ack', isInt, true]],   // ack: letzte verarbeitete seq aus move
  ping: [['t', isNum]],
  pong: [['t', isNum]],
};

/** Prüft Art und Pflichtfelder. Mit `channel` auch, ob die Nachricht auf diesem Kanal kommen darf. */
export function check(message, channel = null) {
  if (!isObj(message)) return { ok: false, error: 'not_object', field: null };
  const { type } = message;
  if (!isStr(type) || !Object.hasOwn(FIELDS, type)) return { ok: false, error: 'unknown_type', field: 'type' };
  if (channel != null && channel !== CHANNEL[type]) return { ok: false, error: 'wrong_channel', field: 'type' };
  for (const [field, test, optional] of FIELDS[type]) {
    if (optional && message[field] === undefined) continue;
    if (!(field in message) || !test(message[field])) return { ok: false, error: 'bad_field', field };
  }
  if (type === 'syncPart' && message.index >= 1e6) return { ok: false, error: 'bad_field', field: 'index' };
  return { ok: true, type, channel: CHANNEL[type] };
}

/**
 * Begrüßung mit den eigenen Fassungen. versions = { VERSIONS } (Vorgabe: ../versions.js). history: true kündigt den Abgleich
 * über den Verlauf an; ohne diese Angabe gleicht die Gegenseite wie in Phase 0 ab. durable: false sagt, dass dieses Gerät nichts speichern kann.
 */
export function hello({ actorId = null, head = null, history = false, durable = true } = {}, versions = { VERSIONS }) {
  const v = versions.VERSIONS;
  const msg = { type: 'hello', protocol: v.protocol, format: v.world, generator: v.generator, actorId, head };
  if (history) msg.history = true;
  if (!durable) msg.durable = false;
  return msg;
}
