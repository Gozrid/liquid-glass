// peer.js — Glimmertal: WebRTC-Verbindung zu genau einer Mitspielerin, zwei Datenkanäle. Eigentümer: N.
//
// createPeer({ iceServers = [], onMessage, onState, timeouts }) → peer
//   peer.createInvite()      → Promise<Einladungscode>     Gastgeberin; ersetzt einen früheren Versuch
//   peer.join(invite)        → Promise<Antwortcode>        Gast; ein falscher Code wirft, ohne den laufenden Versuch zu stören
//   peer.acceptAnswer(code)  → Promise<void>              Gastgeberin; erfüllt, sobald beide Kanäle offen sind
//   peer.send(channel, msg)  → boolean                    'reliable' (geordnet, zuverlässig) oder 'fast' (ungeordnet, ohne Wiederholung)
//   peer.close()                                          räumt alles ab, auch mehrfach; danach ist ein neuer Versuch möglich
//   peer.state                                            idle · inviting · joining · connecting · open · closed · failed
// Zusätze (im Übergabebericht genannt):
//   peer.info → { state, role, id, code, until, reach, step, failure }  laufender Versuch – eine neu aufgebaute Lobby zeigt damit den noch
//                                                          gültigen Code. until = Ablauf des eigenen Codes (Date.now()) oder null,
//                                                          reach = 'internet' | 'local' (nur im selben Netz) | null (ohne iceServers)
//   peer.failure → { step, code, message } oder null       erreichter Schritt beim letzten Scheitern
//   peer.watch(fn) → unwatch                               fn(state, info) wie onState, für die Lobby
//   peer.drain(channel = 'reliable') → Promise             erfüllt, wenn der Rückstau des Kanals abgebaut ist
//
// onMessage(channel, message) erhält geparste JSON-Objekte. onState(state, info): info bei 'failed' = failure, bei 'closed'
// = { reason: 'lost' | 'local' }. 'open' erst, wenn beide Kanäle offen sind. Verbindungsverlust → 'closed', gescheiterter Aufbau
// → 'failed' mit Schritt (offer, gather, answer, ice, channels). Zuverlässige Nachrichten warten bei Rückstau (bufferedAmount)
// in einer Schlange, schnelle werden bei Rückstau verworfen (send liefert false).
//
// Nachschub (feed): Zwischen Antwortcode und Einlösen vergehen Minuten, der Router der Gegenseite lässt solange nichts durch und der
// Browser gäbe nach 11 bis 15 s auf. Beide Seiten bieten ihm deshalb die Wege der Gegenseite alle T.feed ms neu an. So sucht er weiter,
// und der eigene Router bleibt offen. Vor dem Öffnen beenden den Versuch dann nur die Fristen: wait beim Gast, connect bei der Gastgeberin.
// Aussetzer: Verliert eine offene Verbindung ihren Weg, bleibt sie T.lost ms lang 'open', und der Nachschub weckt sie. Was zuverlässig
// gesendet wurde, kommt danach in seiner Reihenfolge an. Schließt ein Kanal, ist sofort Schluss.

import { decodeCode, encodeCode, newInviteId, matchAnswer } from './invite.js';
import { netError } from './protocol.js';

export const STEPS = Object.freeze({
  offer: 'Einladung vorbereiten', gather: 'Verbindungswege sammeln', answer: 'auf die Antwort warten',
  ice: 'Verbindung herstellen', channels: 'Datenkanäle öffnen', open: 'verbunden',
});
export const TIMEOUTS = Object.freeze({ gather: 3000, invite: 15 * 60000, wait: 15 * 60000, connect: 90000, lost: 120000, feed: 5000 });
const FAST_LIMIT = 64 * 1024;
const HIGH = 1024 * 1024;
const LOW = 256 * 1024;

export const PEER_MESSAGES = Object.freeze({
  noWebrtc: 'Dieser Browser kann keine direkten Verbindungen aufbauen (WebRTC fehlt).',
  noRoute: 'Dein Gerät hat keinen Weg für eine direkte Verbindung gefunden. Prüfe die Netzverbindung und versuche es noch einmal.',
  badOffer: 'Mit dieser Einladung lässt sich keine Verbindung aufbauen. Bitte um eine neue Einladung.',
  badAnswer: 'Mit dieser Antwort lässt sich keine Verbindung aufbauen. Erstelle eine neue Einladung.',
  full: 'Ihr seid schon zu zweit verbunden. Glimmertal verbindet genau zwei Geräte – ein drittes kann nicht dazukommen.',
  noInvite: 'Zu dieser Antwort gibt es keine offene Einladung mehr. Erstelle eine neue Einladung.',
  busy: 'Eine andere Antwort ist schon eingelöst, die Verbindung wird gerade aufgebaut. Einen Moment, bitte.',
  preparing: 'Die Einladung wird noch vorbereitet. Einen Moment, bitte.',
  expired: 'Die Einladung ist abgelaufen. Erstelle eine neue Einladung.',
  wait: 'Die Gastgeberin hat deine Antwort nicht eingelöst. Vielleicht ist die Einladung schon vergeben – Glimmertal verbindet genau zwei Geräte. Bitte um eine neue Einladung.',
  aborted: 'Dieser Versuch wurde beendet.',
  closed: 'Die Verbindung wurde beendet.',
});
/** Allgemeine Meldung zum erreichten Schritt. Einladen kann nur die Gastgeberin, der Gast liest deshalb, was er selbst tun kann. */
const failedError = (step, role) => netError('failed', `Die Verbindung kam nicht zustande (Schritt: ${STEPS[step] || step}). ${role === 'guest'
  ? 'Bitte um eine neue Einladung und füge sie hier ein.' : 'Erstelle eine neue Einladung und versucht es noch einmal.'}`, { step });

/** Wartet, bis der Browser seine Verbindungswege gesammelt hat – höchstens `ms` (ohne Netz kommt nie ein „fertig“). */
const gathered = (pc, ms) => new Promise((resolve) => {
  if (pc.iceGatheringState === 'complete') { resolve(); return; }
  const done = () => { clearTimeout(t); pc.removeEventListener('icegatheringstatechange', check); resolve(); };
  const check = () => { if (pc.iceGatheringState === 'complete') done(); };
  const t = setTimeout(done, globalThis.navigator?.onLine === false ? Math.min(ms, 600) : ms);
  pc.addEventListener('icegatheringstatechange', check);
});
const hasWay = (pc) => /^a=candidate:/m.test(pc.localDescription?.sdp || '');
/** IPv4-Bereiche, die nur im eigenen Netz, im Netz des Anbieters oder in einem VPN gelten. */
const INNER = /^(?:0|10|127|169\.254|172\.(?:1[6-9]|2\d|3[01])|192\.168|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])|198\.1[89])\./;
/** Führt ein Weg im eigenen Code ins Internet? Entweder hat der STUN-Dienst einen gemeldet, oder das Gerät hat selbst eine öffentliche Adresse. */
export function hasWayOut(pc) {
  return (pc.localDescription?.sdp || '').split(/\r?\n/).filter((l) => l.startsWith('a=candidate:')).some((l) => {
    const f = l.split(' ');
    return f[7] === 'srflx' || f[7] === 'relay' || /^[23][0-9a-f]{3}:/i.test(f[4]) || (/^\d+\.\d+\.\d+\.\d+$/.test(f[4]) && !INNER.test(f[4]));
  });
}

export function createPeer({ iceServers = [], onMessage = null, onState = null, timeouts = {} } = {}) {
  const T = { ...TIMEOUTS, ...timeouts };
  const watchers = new Set();
  let state = 'idle';
  let failure = null;
  let a = null;                                  // laufender Versuch

  const call = (fn, ...args) => { try { fn?.(...args); } catch (err) { console.error('[glimmer/peer]', err); } };
  function set(next, info) {
    state = next;
    call(onState, next, info);
    for (const fn of [...watchers]) call(fn, next, info);
  }
  const alive = (at) => { if (a !== at) throw netError('aborted', PEER_MESSAGES.aborted); };
  function timer(at, name, ms, fn) {
    clearTimeout(at.timers[name]);
    at.timers[name] = setTimeout(() => { if (a === at) fn(); }, ms);
  }
  const untime = (at, name) => { clearTimeout(at.timers[name]); delete at.timers[name]; };

  // Seite wird verlassen: Kanäle sauber schließen, damit die Gegenseite den Abbruch sofort bemerkt.
  const onHide = () => close();
  function teardown(at) {
    globalThis.removeEventListener?.('pagehide', onHide);
    for (const t of Object.values(at.timers)) clearTimeout(t);
    at.timers = {};
    at.pc.onconnectionstatechange = null;
    for (const ch of Object.values(at.ch)) { ch.onopen = ch.onclose = ch.onmessage = ch.onbufferedamountlow = null; try { ch.close(); } catch { /* schon zu */ } }
    at.queue.length = 0;
    for (const d of at.drainers.splice(0)) d();
    // Kanäle zuerst schließen (das schickt noch Ausstehendes), die Verbindung kurz danach.
    setTimeout(() => { try { at.pc.close(); } catch { /* schon zu */ } }, 250);
  }
  function fail(at, step, err) {
    if (a !== at) return;
    a = null;
    teardown(at);
    const e = err?.code ? err : failedError(step, at.role);
    failure = { step, code: e.code, message: e.message };
    for (const w of at.waiters.splice(0)) w.rej(e);
    set('failed', failure);
  }
  function lost(at) {
    if (a !== at) return;
    if (state !== 'open') { fail(at, at.step, null); return; }
    a = null;
    teardown(at);
    set('closed', { reason: 'lost' });
  }
  /** Wege der Gegenseite immer wieder neu anbieten. Unveränderte Kandidaten übergeht Chromium, darum je Runde andere Kennung und Priorität. */
  function feed(at, sdp) {
    const list = sdp.split(/\r?\n/).filter((l) => l.startsWith('a=candidate:')).map((l) => l.slice(2).split(' '));
    const usernameFragment = /^a=ice-ufrag:(\S+)/m.exec(sdp)?.[1];
    let n = 0;
    const round = () => {
      timer(at, 'feed', T.feed, round);
      if (at.pc.connectionState === 'connected') return;
      n += 1;
      for (const [, component, protocol, priority, ...rest] of list) {
        const candidate = [`candidate:${1000 + n}`, component, protocol, Math.max(1, Number(priority) - n * 256), ...rest].join(' ');
        at.pc.addIceCandidate({ candidate, sdpMid: '0', sdpMLineIndex: 0, usernameFragment }).catch(() => {});
      }
    };
    timer(at, 'feed', T.feed, round);
  }
  function channelOpen(at) {
    if (a !== at || state === 'open') return;
    if (Object.values(at.ch).some((ch) => ch.readyState !== 'open')) { at.step = 'channels'; return; }
    for (const name of ['invite', 'wait', 'connect']) untime(at, name);
    at.step = 'open';
    failure = null;
    set('open');
    for (const w of at.waiters.splice(0)) w.res();
  }
  function flush(at) {
    const ch = at.ch.reliable;
    while (at.queue.length && ch.readyState === 'open' && ch.bufferedAmount <= HIGH) {
      try { ch.send(at.queue.shift()); } catch { lost(at); return; }
    }
    if (!at.queue.length && ch.bufferedAmount <= LOW) for (const d of at.drainers.splice(0)) d();
  }

  function attempt(role) {
    if (typeof RTCPeerConnection !== 'function') throw netError('no_webrtc', PEER_MESSAGES.noWebrtc);
    if (a) { const old = a; a = null; teardown(old); for (const w of old.waiters.splice(0)) w.rej(netError('aborted', PEER_MESSAGES.aborted)); }
    const pc = new RTCPeerConnection({ iceServers });
    const at = { role, pc, id: null, code: '', step: 'offer', ch: {}, timers: {}, waiters: [], drainers: [], queue: [], answer: null, until: null, reach: null };
    // Beide Seiten legen dieselben Kanäle fest an (negotiated) – kein Warten auf ondatachannel.
    const specs = [['reliable', { negotiated: true, id: 0, ordered: true }], ['fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }]];
    for (const [name, init] of specs) {
      const ch = pc.createDataChannel(name, init);
      at.ch[name] = ch;
      ch.onopen = () => channelOpen(at);
      ch.onclose = () => lost(at);
      ch.onmessage = (e) => {
        if (a !== at || typeof e.data !== 'string') return;
        let msg;
        try { msg = JSON.parse(e.data); } catch { return; }
        if (msg && typeof msg === 'object' && !Array.isArray(msg)) call(onMessage, name, msg);
      };
    }
    at.ch.reliable.bufferedAmountLowThreshold = LOW;
    at.ch.reliable.onbufferedamountlow = () => { if (a === at) flush(at); };
    pc.onconnectionstatechange = () => {
      if (a !== at) return;
      const s = pc.connectionState;
      if (s === 'connected') {
        untime(at, 'lost');
        if (state !== 'open') { at.step = 'channels'; if (state === 'joining') set('connecting'); channelOpen(at); }
      } else if (state === 'open' && (s === 'disconnected' || s === 'failed')) {
        if (!at.timers.lost) timer(at, 'lost', T.lost, () => lost(at));
      } else if (s === 'failed' && at.timers.feed) {
        // kein Ende: der nächste Nachschub weckt die Suche wieder
      } else if (s === 'failed' || s === 'closed') {
        if (state === 'open') lost(at); else fail(at, at.step === 'answer' ? 'ice' : at.step, null);
      }
    };
    a = at;
    failure = null;
    globalThis.addEventListener?.('pagehide', onHide);
    return at;
  }
  function crash(at, err, fallback) {
    if (a === at) fail(at, at.step, err?.code && err.code !== 'aborted' ? err : fallback);
    return err?.code ? err : fallback;
  }

  async function createInvite() {
    const at = attempt('host');
    at.id = newInviteId();
    set('inviting');
    try {
      await at.pc.setLocalDescription(await at.pc.createOffer());
      alive(at);
      at.step = 'gather';
      await gathered(at.pc, T.gather);
      alive(at);
      if (!hasWay(at.pc)) throw netError('no_route', PEER_MESSAGES.noRoute);
      at.reach = !iceServers.length ? null : hasWayOut(at.pc) ? 'internet' : 'local';
      const code = await encodeCode({ kind: 'invite', id: at.id, sdp: at.pc.localDescription.sdp });
      alive(at);
      at.code = code;
      at.step = 'answer';
      at.until = Date.now() + T.invite;
      timer(at, 'invite', T.invite, () => fail(at, 'answer', netError('expired', PEER_MESSAGES.expired, { step: 'answer' })));
      return code;
    } catch (err) {
      throw crash(at, err, failedError(at.step, at.role));
    }
  }

  async function join(code) {
    const inv = await decodeCode(code, { expect: 'invite' });      // Codefehler stören keinen laufenden Versuch
    const at = attempt('guest');
    at.id = inv.id;
    set('joining');
    try {
      try { await at.pc.setRemoteDescription({ type: 'offer', sdp: inv.sdp }); } catch { throw netError('bad_offer', PEER_MESSAGES.badOffer, { step: 'offer' }); }
      alive(at);
      feed(at, inv.sdp);
      await at.pc.setLocalDescription(await at.pc.createAnswer());
      alive(at);
      at.step = 'gather';
      await gathered(at.pc, T.gather);
      alive(at);
      if (!hasWay(at.pc)) throw netError('no_route', PEER_MESSAGES.noRoute);
      at.reach = !iceServers.length ? null : hasWayOut(at.pc) ? 'internet' : 'local';
      const answer = await encodeCode({ kind: 'answer', id: inv.id, sdp: at.pc.localDescription.sdp });
      alive(at);
      at.code = answer;
      if (state === 'joining') {
        at.step = 'answer';
        at.until = Date.now() + T.wait;
        timer(at, 'wait', T.wait, () => fail(at, 'answer', netError('timeout', PEER_MESSAGES.wait, { step: 'answer' })));
      }
      return answer;
    } catch (err) {
      throw crash(at, err, failedError(at.step, at.role));
    }
  }

  async function acceptAnswer(code) {
    const ans = await decodeCode(code, { expect: 'answer' });
    const at = a;
    if (state === 'open') throw netError('full', PEER_MESSAGES.full);
    if (at?.answer) {                                             // derselbe Code noch einmal: auf den laufenden Aufbau warten
      if (at.answer === ans.sdp) return new Promise((res, rej) => at.waiters.push({ res, rej }));
      throw netError('busy', PEER_MESSAGES.busy);
    }
    if (!at || at.role !== 'host') throw netError('no_invite', PEER_MESSAGES.noInvite);
    if (!at.code) throw netError('busy', PEER_MESSAGES.preparing);
    matchAnswer(ans, at.id);                                      // falsche Einladung: der Versuch bleibt gültig
    at.answer = ans.sdp;
    untime(at, 'invite');
    at.until = null;
    at.step = 'ice';
    set('connecting');
    timer(at, 'connect', T.connect, () => fail(at, at.step, null));
    const done = new Promise((res, rej) => at.waiters.push({ res, rej }));
    try {
      await at.pc.setRemoteDescription({ type: 'answer', sdp: ans.sdp });
      if (a === at) feed(at, ans.sdp);
    } catch {
      fail(at, 'ice', netError('bad_answer', PEER_MESSAGES.badAnswer, { step: 'ice' }));
    }
    return done;
  }

  function send(channel, message) {
    const at = a;
    if (state !== 'open' || !at) return false;
    const ch = at.ch[channel];
    if (!ch) throw new TypeError(`unbekannter Kanal: ${channel}`);
    if (ch.readyState !== 'open') return false;
    let data;
    try { data = JSON.stringify(message); } catch { return false; }
    if (channel === 'fast') {
      if (ch.bufferedAmount > FAST_LIMIT) return false;
      try { ch.send(data); return true; } catch { return false; }
    }
    if (at.queue.length || ch.bufferedAmount > HIGH) { at.queue.push(data); return true; }
    try { ch.send(data); return true; } catch { lost(at); return false; }
  }

  function drain(channel = 'reliable') {
    const at = a;
    const ch = at?.ch[channel];
    if (!ch || ch.readyState !== 'open') return Promise.resolve();
    if (channel === 'fast' || (!at.queue.length && ch.bufferedAmount <= LOW)) return Promise.resolve();
    return new Promise((res) => at.drainers.push(res));
  }

  function close() {
    const at = a;
    if (at) {
      a = null;
      teardown(at);
      for (const w of at.waiters.splice(0)) w.rej(netError('closed', PEER_MESSAGES.closed));
    }
    if (state !== 'closed' && state !== 'idle') set('closed', { reason: 'local' });
    else state = 'closed';
  }

  return {
    createInvite, join, acceptAnswer, send, close, drain,
    get state() { return state; },
    get failure() { return failure; },
    get info() { return { state, role: a?.role ?? null, id: a?.id ?? null, code: a?.code ?? '', until: a?.until ?? null, reach: a?.reach ?? null, step: a?.step ?? null, failure }; },
    watch(fn) { watchers.add(fn); return () => watchers.delete(fn); },
  };
}
