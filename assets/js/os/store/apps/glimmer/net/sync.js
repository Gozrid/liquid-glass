// sync.js — Glimmertal: Begrüßung und Abgleich des Spielstands nach dem Verbinden (Phase 0: vollständiger Zwischenstand). Eigentümer: N.
//
// createSync({ peer, store, versions, onReady, onPause, partBytes = 12288, retries = 2 }) → sync
//   sync.begin(role)                 role 'host' | 'guest'. Startet einen neuen Durchlauf und sendet `hello`.
//   sync.receive(channel, message)   → true, wenn die Nachricht zum Abgleich gehört (verbraucht), sonst false
//   sync.dispose()                   beendet alles, auch mehrfach
// Zusätze (im Übergabebericht genannt):
//   sync.connection(state)           die Sitzung reicht Zustände des Peers weiter; 'closed'/'failed' beendet den Durchlauf mit onPause
//   sync.status → { run, role, phase, transfers }   phase: idle · hello · transfer · confirm · ready · paused
//
// store  = { head(), actorId(), exportState(), importState(checkpoint), hash(checkpoint) } (technik.md 8.7)
// versions = { VERSIONS, compatible } wie ../versions.js (Vorgabe). onReady({ role, head, actorId }), onPause({ reason, … }).
//
// Ablauf: beide senden `hello`. Unverträgliche Fassung → `bye { reason: 'version' }` und onPause({ reason: 'version', field,
// mine, theirs, update: 'self' | 'other' }). Der Gast vergleicht seinen Kopf mit dem der Gastgeberin: gleich → `ready`; sonst
// `request { from, to, mode: 'full' }`. Die Gastgeberin antwortet mit syncBegin/syncPart…/syncEnd (UTF-8-Teile ≤ partBytes,
// Rückstau über peer.drain). Der Gast prüft Vollständigkeit, Länge und Fingerabdruck (store.hash), installiert mit
// store.importState und sendet `ready { head }`. Die Gastgeberin bestätigt gleichen Kopf mit `ready` und meldet onReady,
// der Gast meldet onReady beim Eingang dieser Bestätigung. Figuren: die Gastgeberin spielt die Figur aus ihrem hello, der Gast
// behält seine, sofern sie im Stand existiert und frei ist, sonst die andere Figur.
// Phase 1 ergänzt vor `request` den Vergleich über `history` und beantwortet `request` mit mode 'delta' aus dem Journal.
// Gründe für onPause: closed, version, no_world, transfer, mismatch, store sowie Gründe aus einem empfangenen `bye`.

import * as VERSIONS_MODULE from '../versions.js';
import { PART_BYTES, SYNC_TYPES, check, channelOf, hello, sameHead } from './protocol.js';

/** Länge in Bytes UTF-8 (JSON.stringify liefert keine einzelnen Ersatzzeichen). */
export function utf8Length(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) { n += 4; i += 1; } else n += 3;
  }
  return n;
}
/** Zerlegt Text an Zeichengrenzen in Stücke mit höchstens `max` Bytes UTF-8. */
export function splitUtf8(s, max) {
  const out = [];
  let start = 0;
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const pair = c >= 0xd800 && c <= 0xdbff && i + 1 < s.length;
    const w = c < 0x80 ? 1 : c < 0x800 ? 2 : pair ? 4 : 3;
    if (n + w > max && i > start) { out.push(s.slice(start, i)); start = i; n = 0; }
    n += w;
    if (pair) i += 1;
  }
  if (start < s.length || !out.length) out.push(s.slice(start));
  return out;
}
/** Figurenzuordnung: Gastgeberin aus ihrem hello, Gast behält seine freie Figur, sonst die andere. */
export function assignActors(actors, hostWants, guestWants) {
  const ids = Object.values(actors || {}).sort((x, y) => (x.slot - y.slot) || String(x.id).localeCompare(String(y.id))).map((x) => x.id);
  const host = ids.includes(hostWants) ? hostWants : ids[0] ?? null;
  const guest = ids.includes(guestWants) && guestWants !== host ? guestWants : ids.find((id) => id !== host) ?? null;
  return { host, guest };
}
const flip = (u) => (u === 'self' ? 'other' : u === 'other' ? 'self' : u);
const needUpdate = (v) => (typeof v.theirs === 'number' && v.mine.length && v.theirs > Math.max(...v.mine) ? 'self' : 'other');

export function createSync({ peer, store, versions = VERSIONS_MODULE, onReady = null, onPause = null, partBytes = PART_BYTES, retries = 2 } = {}) {
  const tag = Math.random().toString(36).slice(2, 8);
  let run = 0;
  let seq = 0;
  let cur = null;               // laufender Durchlauf
  let early = [];               // Nachrichten eines neuen Durchlaufs, die vor begin() eintreffen (beginnt immer mit hello)
  let disposed = false;
  let transfers = 0;

  const call = (fn, arg) => { try { fn?.(arg); } catch (err) { console.error('[glimmer/sync]', err); } };
  const stale = (me) => disposed || cur !== me || me.paused;

  function send(me, msg) {
    if (stale(me)) return false;
    if (peer.send(channelOf(msg.type), msg) === false) { pause(me, { reason: 'closed' }); return false; }
    return true;
  }
  function pause(me, info) {
    if (me.paused || disposed) return;
    me.paused = true;
    me.phase = 'paused';
    me.inbound = null;
    me.outbound = null;
    call(onPause, info);
  }

  async function actorsOf(me) {
    if (!me.actors) me.actors = (await store.exportState())?.actors || {};
    return me.actors;
  }
  async function myActor(me) {
    const actors = await actorsOf(me);
    const [h, g] = me.role === 'host' ? [me.mine, me.theirs] : [me.theirs, me.mine];
    const pick = assignActors(actors, h.actorId, g.actorId);
    return me.role === 'host' ? pick.host : pick.guest;
  }

  // ---------- Gastgeberin: vollständigen Zwischenstand senden ----------
  async function sendFull(me) {
    const id = `${tag}-${run}-${++seq}`;
    me.outbound = id;
    me.phase = 'transfer';
    const gone = () => stale(me) || me.outbound !== id;
    let cp;
    let hash;
    try {
      cp = await store.exportState();
      if (gone()) return;
      hash = await store.hash(cp);
    } catch (err) { if (!gone()) pause(me, { reason: 'store', error: String(err?.message || err) }); return; }
    if (gone()) return;
    me.actors = cp.actors || {};
    const text = JSON.stringify(cp);
    const parts = splitUtf8(text, partBytes);
    transfers += 1;
    if (!send(me, { type: 'syncBegin', id, head: { worldId: cp.worldId, rev: cp.rev, hash }, bytes: utf8Length(text), parts: parts.length })) return;
    for (let index = 0; index < parts.length; index++) {
      if (peer.drain) await peer.drain('reliable'); else await null;
      if (gone()) return;
      if (!send(me, { type: 'syncPart', id, index, data: parts[index] })) return;
    }
    if (!gone() && send(me, { type: 'syncEnd', id })) me.phase = 'confirm';
  }

  // ---------- Gast: anfordern, empfangen, prüfen, installieren ----------
  function request(me) {
    me.phase = 'transfer';
    const local = store.head();
    send(me, { type: 'request', from: local && local.worldId === me.theirs.head.worldId ? local.rev : null, to: me.theirs.head.rev, mode: 'full' });
  }
  function corrupt(me, why) {
    me.inbound = null;
    if (me.attempts < retries) { me.attempts += 1; request(me); } else pause(me, { reason: 'transfer', detail: why });
  }
  async function finish(me, inb) {
    if (inb.count !== inb.parts) { corrupt(me, 'parts'); return; }
    const text = inb.got.join('');
    if (utf8Length(text) !== inb.bytes) { corrupt(me, 'bytes'); return; }
    let cp;
    try { cp = JSON.parse(text); } catch { corrupt(me, 'json'); return; }
    if (!cp || cp.worldId !== inb.head.worldId || cp.rev !== inb.head.rev) { corrupt(me, 'head'); return; }
    let hash;
    try { hash = await store.hash(cp); } catch (err) { if (!stale(me)) pause(me, { reason: 'store', error: String(err?.message || err) }); return; }
    if (stale(me) || me.inbound !== inb) return;
    if (hash !== inb.head.hash) { corrupt(me, 'hash'); return; }
    me.inbound = null;
    let head;
    try { head = await store.importState(cp); } catch (err) { if (!stale(me)) pause(me, { reason: 'store', error: String(err?.message || err) }); return; }
    if (stale(me)) return;                           // ein neuer Durchlauf vergleicht die Köpfe erneut
    me.actors = cp.actors || {};
    confirm(me, head);
  }
  async function confirm(me, head) {
    me.phase = 'confirm';
    try { me.actorId = await myActor(me); } catch (err) { if (!stale(me)) pause(me, { reason: 'store', error: String(err?.message || err) }); return; }
    if (stale(me)) return;
    me.readySent = head;
    send(me, { type: 'ready', head });
  }
  function done(me, head) {
    me.done = true;
    me.phase = 'ready';
    call(onReady, { role: me.role, head, actorId: me.actorId });
  }

  // ---------- Nachrichten eines Durchlaufs ----------
  async function handle(me, m) {
    if (stale(me) || me.done) return;
    switch (m.type) {
      case 'hello': {
        me.theirs = m;
        const v = versions.compatible(m);
        if (!v.ok) {
          const update = needUpdate(v);
          send(me, { type: 'bye', reason: 'version', field: v.field, mine: v.mine, theirs: v.theirs, update });
          pause(me, { reason: 'version', field: v.field, mine: v.mine, theirs: v.theirs, update });
          return;
        }
        const hostHead = me.role === 'host' ? store.head() : m.head;
        if (!hostHead) {
          send(me, { type: 'bye', reason: 'no_world' });
          pause(me, { reason: 'no_world' });
          return;
        }
        if (me.role === 'guest') {
          const local = store.head();
          if (sameHead(local, hostHead)) confirm(me, local);
          else request(me);
        }
        return;
      }
      case 'bye': {
        const { type, ...why } = m;                           // Sicht der Gegenseite umdrehen
        pause(me, { ...why, remote: true, mine: m.theirs, theirs: m.mine, update: flip(m.update) });
        return;
      }
      case 'request':
        if (me.role === 'host' && me.theirs) sendFull(me);      // Phase 0: jede Anforderung erhält den vollständigen Stand
        return;
      case 'history':
        return;                                                // Phase 1
      case 'syncBegin':
        if (me.role === 'guest') me.inbound = { id: m.id, head: m.head, bytes: m.bytes, parts: m.parts, got: new Array(m.parts), count: 0 };
        return;
      case 'syncPart': {
        const inb = me.inbound;
        if (!inb || inb.id !== m.id || m.index >= inb.parts) return;   // verworfene oder fremde Übertragung
        if (inb.got[m.index] === undefined) inb.count += 1;
        inb.got[m.index] = m.data;
        return;
      }
      case 'syncEnd':
        if (me.inbound && me.inbound.id === m.id) finish(me, me.inbound);
        return;
      case 'ready': {
        if (!me.theirs) return;
        if (me.role === 'host') {
          const head = store.head();
          if (!sameHead(m.head, head)) {
            if (me.attempts < retries) { me.attempts += 1; sendFull(me); } else pause(me, { reason: 'mismatch' });
            return;
          }
          me.phase = 'confirm';
          try { me.actorId = await myActor(me); } catch (err) { if (!stale(me)) pause(me, { reason: 'store', error: String(err?.message || err) }); return; }
          if (stale(me) || me.done) return;
          if (send(me, { type: 'ready', head })) done(me, head);
        } else if (me.readySent) {
          if (sameHead(m.head, me.readySent)) done(me, me.readySent);
          else pause(me, { reason: 'mismatch' });
        }
        return;
      }
      default:
    }
  }

  return {
    begin(role) {
      if (disposed) return;
      if (role !== 'host' && role !== 'guest') throw new TypeError(`Rolle: host oder guest, nicht ${role}`);
      run += 1;
      const me = { run, role, phase: 'hello', mine: null, theirs: null, inbound: null, outbound: null, readySent: null, actors: null, actorId: null, attempts: 0, done: false, paused: false };
      cur = me;
      me.mine = hello({ actorId: store.actorId(), head: store.head() }, versions);
      const queued = early;
      early = [];
      if (!send(me, me.mine)) return;
      for (const m of queued) handle(me, m);
    },
    receive(channel, message) {
      if (disposed || !message || !SYNC_TYPES.includes(message.type)) return false;
      if (!check(message, channel).ok) return true;            // kaputte Abgleichnachricht: verbraucht, ohne Wirkung
      const me = cur;
      const accepting = me && !me.paused && !me.done && !early.length && !(message.type === 'hello' && me.theirs);
      if (accepting) handle(me, message);
      else if (message.type === 'hello') early = [message];  // neuer Durchlauf der Gegenseite, bevor begin() kam
      else if (early.length) early.push(message);
      return true;
    },
    connection(state) {
      if (state !== 'closed' && state !== 'failed') return;
      const me = cur;
      early = [];
      if (me && !me.paused) pause(me, { reason: 'closed' });
      cur = null;
    },
    get status() { return { run, role: cur?.role ?? null, phase: cur?.phase ?? 'idle', transfers }; },
    dispose() {
      disposed = true;
      cur = null;
      early = [];
    },
  };
}
