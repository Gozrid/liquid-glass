// sync.js — Glimmertal: Begrüßung, Abgleich über den Verlauf, Wahl bei auseinandergelaufenen Ständen, gemeinsames Sichern und
// Herzschlag (technik.md 8.7 und 9.9). Eigentümer: N.
//
// createSync({ peer, store, versions, onReady, onPause, onQuiet, onChoice, onSaveAt, onSaved, onSaveAsk, describe,
//              partBytes = 12288, retries = 2, heartbeat = 2000, silence = 7000, saveTimeout = 10000, clock }) → sync
//   sync.begin(role)                 role 'host' | 'guest'. Startet einen neuen Durchlauf und sendet `hello`.
//   sync.receive(channel, message)   → true, wenn die Nachricht zum Abgleich gehört (verbraucht), sonst false
//   sync.connection(state)           Zustände des Peers; 'closed'/'failed' beendet den Durchlauf mit onPause({ reason: 'closed' })
//   sync.choose(pick) → boolean      'host' | 'guest': Wahl dieses Geräts bei auseinandergelaufenen Ständen
//   sync.save(head) → Promise<Head>  nach dem eigenen Schreiben: sendet saveAt und saved, löst auf, sobald die Gegenseite
//                                    denselben Kopf quittiert. Fehler (NetError.code): save_timeout (nach saveTimeout ms),
//                                    save_mismatch (anderer Kopf), save_failed (Gegenseite konnte nicht schreiben, Feld
//                                    remote), save_closed (nicht bereit oder Verbindung weg), save_busy (eine Sicherung für
//                                    einen anderen Kopf läuft noch; derselbe Kopf liefert dasselbe Versprechen)
//   sync.askSave() → boolean         Gastgerät: bittet die Gastgeberin um eine gemeinsame Sicherung (saveAsk). Auf der
//                                    Gastgeberin, vor ready oder ohne Verbindung: false, es passiert nichts.
//   sync.leave(reason) → boolean     bye { reason } an die Gegenseite, bevor die Sitzung selbst die Verbindung beendet (left,
//                                    start_failed). Gilt auch nach ready, die Gegenseite meldet dann onPause mit remote: true
//   sync.status → { run, role, phase, transfers, how, transfer }
//                                    phase: idle · hello · history · transfer · choice · confirm · ready · paused
//                                    transfer: letzte Übertragung { dir: 'in' | 'out', mode, bytes, parts, done, ms }
//   sync.dispose()                   beendet alles, auch mehrfach; eine laufende Sicherung endet mit save_closed
//
// Rückrufe: onReady({ role, head, actorId, how: 'same' | 'delta' | 'full' | 'chosen', received, lasting }) · onPause({ reason, … })
//     lasting: false, wenn die Gegenseite im hello durable: false nannte (kein dauerhafter Speicher, S3), sonst true
//   onQuiet(quiet)                   true nach `silence` ms ohne Nachricht, false mit der nächsten. Fehlt er, führt Stille zu onPause
//   onChoice({ role, mine, theirs, picked: { mine, theirs }, agreed }) bei jeder Änderung der Wahl (agreed: beide gleich)
//   mineInfo, theirsInfo: { savedAt, day, chapter } oder null, was beide über ihren Stand gesagt haben
//   onSaveAt(head) → Promise<Head>   die Gegenseite fordert die Sicherung: die Sitzung schreibt und liefert ihren Kopf
//   onSaved({ head })                beide Quittungen für denselben Kopf liegen vor (Gerät, das nicht save() gerufen hat)
//   onSaveAsk()                      Gastgeberin: das Gastgerät bittet um eine gemeinsame Sicherung
//   describe() → { savedAt, day, chapter }   beschreibt den eigenen Stand, geht als info mit history hinaus (jeder Wert darf null sein)
// Gründe für onPause: closed (ohne onQuiet bei Stille mit silent: true), version, no_world, transfer, mismatch, store (code: Kennung des Speicherfehlers), diverged sowie
// Gründe aus einem empfangenen `bye` (dann mit remote: true).
// clock = { now() → ms, set(fn, ms) → Kennung, clear(Kennung) } macht die Zeit in Prüfungen steuerbar (Vorgabe: Uhr des Systems).
//
// store: Speicher aus technik.md 9.2. Hat er use, ancestors, hashAt, deltas, importDeltas und fork, kündigt hello das mit
// `history: true` an. Nur wenn beide Seiten das tun, läuft der Abgleich über den Verlauf; sonst wie in Phase 0 (der flüchtige
// Speicher aus state.js: head, actorId, exportState, importState, hash): die Gastgeberin überträgt bei ungleichen Köpfen
// den vollständigen Stand, auseinandergelaufene Stände erkennt dieser Weg nicht.
//
// Nachrichtenfolge (G = Gastgeberin, A = Gastgerät; jede Seite arbeitet die Nachrichten eines Durchlaufs der Reihe nach ab):
//   1. G und A senden hello. Unverträgliche Fassung → bye { reason: 'version' } und onPause. Hat G keine Welt → bye no_world.
//   2. Phase 0 (ein Speicher ohne Verlauf): A vergleicht die Köpfe: gleich → ready, sonst request { mode: 'full' } (weiter bei 5).
//   3. Verlauf: A bindet einen leeren Speicher mit store.use(Welt der G). Dann senden beide history { head, ancestors, actorId, info? }.
//   4. Urteil, sobald beide history vorliegen. Gleiche Köpfe: „same“, A sendet ready (weiter bei 6). Sonst führt jede Seite nur
//      den eigenen Nachweis: sie liegt vorn, wenn ihr Kopf der anderen Welt gehört, die Revision der anderen niedriger ist und
//      store.hashAt(andere.rev) oder die eigene gesendete Vorgängerliste deren Fingerabdruck belegt (ohne Kopf der anderen
//      oder bei fremder Welt liegt G vorn). Wer nicht vorn liegt, sendet request { from, to, mode: 'delta' | 'full' }.
//      Wer vorn liegt, sendet nichts und wartet auf diese Anforderung. Erhält eine Seite ein request, obwohl sie selbst eines
//      gesendet hat, liegt keine vorn: auseinandergelaufen (beide kommen so zum selben Urteil).
//   5. Die vordere Seite beantwortet request: mode 'delta' und store.deltas(from, kopf) lückenlos → syncBegin { mode: 'delta',
//      from } mit der JSON-Liste der Deltas, sonst syncBegin { mode: 'full', ancestors } mit dem Zwischenstand. Danach
//      syncPart… (UTF-8-Teile ≤ partBytes, Rückstau über peer.drain) und syncEnd. Die Empfängerin prüft Teile und Länge, beim
//      vollständigen Stand den Fingerabdruck vor store.importState(cp, { ancestors }), bei Deltas den Kopf nach
//      store.importDeltas. Passt er nicht, fordert sie einmal request { mode: 'full' } an, danach mismatch. Eine
//      unterbrochene Übertragung verfällt mit ihrem Durchlauf; nach dem Wiederverbinden beginnt alles bei 1.
//   6. Die Seite, die einen Stand übernommen hat (bei „same“ A), sendet ready { head }. Die andere vergleicht mit ihrem Kopf,
//      bestätigt mit ready und meldet onReady; die erste meldet onReady beim Eingang dieser Bestätigung. Passt der Kopf
//      nicht, überträgt die sendende Seite bis zu `retries`-mal neu, sonst mismatch.
//   7. Auseinandergelaufen: beide erhalten onChoice. Jede Wahl geht als choose { pick, n, seen } hinaus (n zählt die eigenen
//      Wahlen, seen ist das n der zuletzt erhaltenen Wahl). Auf eine neue Wahl der Gegenseite antwortet eine Seite, die schon
//      gewählt hat, mit ihrer Wahl und dem neuen seen. Haben beide dasselbe gewählt, ist die Wahl gesperrt. Einig ist eine
//      Seite, wenn eine erhaltene Wahl gleich der eigenen ist und deren seen die eigene letzte Wahl nennt. Dann bewahrt das
//      unterlegene Gerät seinen Stand mit store.fork() und sendet request { mode: 'full' }, weiter bei 5 (how 'chosen').
//      Ohne onChoice: bye { reason: 'diverged' } und onPause({ reason: 'diverged' }).
//   8. Bereit: alle `heartbeat` ms ping { t } über den schnellen Kanal, die Gegenseite antwortet pong { t }. Jede eingehende
//      Nachricht zählt als Lebenszeichen. Nach `silence` ms ohne eines → onQuiet(true), der Herzschlag läuft weiter, und die nächste
//      Nachricht meldet onQuiet(false), bevor sie wirkt. Ohne onQuiet: onPause({ reason: 'closed', silent: true }). Kommt der
//      eigene Zeitgeber um mehr als `heartbeat` ms zu spät (angehaltener Tab), beginnt die Frist neu.
//   9. Gemeinsam sichern (nur bereit): save(head) sendet saveAt { head } und saved { head }. Die Gegenseite ruft onSaveAt,
//      sendet saved { head: ihr Kopf } bzw. saved { head, error } und meldet onSaved, wenn beide Köpfe gleich sind. Das
//      Gastgerät kann mit saveAsk {} darum bitten (onSaveAsk auf der Gastgeberin). store.confirm ruft die Sitzung selbst.
// Figuren: die Gastgeberin spielt die Figur aus ihrem hello/history, der Gast behält seine, sofern sie im Stand existiert und
// frei ist, sonst die andere Figur.

import * as VERSIONS_MODULE from '../versions.js';
import { MAX_ANCESTORS, PART_BYTES, SYNC_TYPES, check, channelOf, hello, isHead, netError, sameHead } from './protocol.js';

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
/** Kann dieser Speicher über den Verlauf abgleichen (technik.md 9.2)? */
export const hasHistory = (store) => ['use', 'ancestors', 'hashAt', 'deltas', 'importDeltas', 'fork'].every((k) => typeof store?.[k] === 'function');

const flip = (u) => (u === 'self' ? 'other' : u === 'other' ? 'self' : u);
const needUpdate = (v) => (typeof v.theirs === 'number' && v.mine.length && v.theirs > Math.max(...v.mine) ? 'self' : 'other');
const SAVE_TYPES = ['saveAt', 'saved', 'saveAsk'];
/** Uhr des Systems. Zeitgeber halten Node nicht am Leben (Prüfungen enden, ohne dispose zu rufen). */
const SYSTEM_CLOCK = {
  now: () => performance.now(),
  set(fn, ms) { const t = setTimeout(fn, ms); t?.unref?.(); return t; },
  clear: (t) => clearTimeout(t),
};

export function createSync({
  peer, store, versions = VERSIONS_MODULE, onReady = null, onPause = null, onQuiet = null, onChoice = null, onSaveAt = null, onSaved = null, onSaveAsk = null, describe = null,
  partBytes = PART_BYTES, retries = 2, heartbeat = 2000, silence = 7000, saveTimeout = 10000, clock = SYSTEM_CLOCK,
} = {}) {
  const tag = Math.random().toString(36).slice(2, 8);
  const withHistory = hasHistory(store);
  let run = 0;
  let seq = 0;
  let cur = null;               // laufender Durchlauf
  let early = [];               // Nachrichten eines neuen Durchlaufs, die vor begin() eintreffen (beginnt immer mit hello)
  let disposed = false;
  let transfers = 0;
  let transfer = null;          // letzte Übertragung für status

  const call = (fn, arg) => { try { fn?.(arg); } catch (err) { console.error('[glimmer/sync]', err); } };
  const stale = (me) => disposed || cur !== me || me.paused;
  const fail = (me, err) => { if (!stale(me)) pause(me, { reason: 'store', error: String(err?.message || err), ...(err?.code ? { code: err.code } : {}) }); };

  function send(me, msg) {
    if (stale(me)) return false;
    if (peer.send(channelOf(msg.type), msg) === false) { pause(me, { reason: 'closed' }); return false; }
    return true;
  }
  /** Beendet Herzschlag und laufende Sicherung eines Durchlaufs. */
  function halt(me) {
    if (me.beat != null) clock.clear(me.beat);
    me.beat = null;
    if (me.saving) settleSave(me, me.saving, netError('save_closed', 'Die Verbindung ist getrennt. Die Sicherung wurde nicht von beiden Geräten bestätigt.'));
    me.peerSave = null;
  }
  function pause(me, info) {
    if (me.paused || disposed) return;
    me.paused = true;
    me.phase = 'paused';
    me.inbound = null;
    me.outbound = null;
    halt(me);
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

  // ---------- Senden: vollständiger Stand oder Deltas in Teilen ----------
  const newId = () => `${tag}-${run}-${++seq}`;
  async function stream(me, id, mode, text, head, extra) {
    const gone = () => stale(me) || me.outbound !== id;
    const parts = splitUtf8(text, partBytes);
    const started = clock.now();
    const t = { dir: 'out', mode, bytes: utf8Length(text), parts: parts.length, done: 0, ms: null };
    transfer = t;
    transfers += 1;
    me.sentMode = mode;
    if (!send(me, { type: 'syncBegin', id, head, bytes: t.bytes, parts: t.parts, mode, ...extra })) return;
    for (let index = 0; index < parts.length; index++) {
      if (peer.drain) await peer.drain('reliable'); else await null;
      if (gone()) return;
      if (!send(me, { type: 'syncPart', id, index, data: parts[index] })) return;
      t.done = index + 1;
    }
    if (!gone() && send(me, { type: 'syncEnd', id })) { me.phase = 'confirm'; t.ms = Math.round(clock.now() - started); }
  }
  async function sendFull(me) {
    const id = newId();
    me.outbound = id;
    me.phase = 'transfer';
    const gone = () => stale(me) || me.outbound !== id;
    let cp;
    let hash;
    let ancestors = null;
    try {
      cp = await store.exportState();
      if (gone()) return;
      hash = await store.hash(cp);
      if (gone()) return;
      if (typeof store.ancestors === 'function') ancestors = (await store.ancestors()).slice(0, MAX_ANCESTORS).map(({ rev, hash: h }) => ({ rev, hash: h }));
    } catch (err) { if (!gone()) fail(me, err); return; }
    if (gone()) return;
    me.actors = cp.actors || {};
    await stream(me, id, 'full', JSON.stringify(cp), { worldId: cp.worldId, rev: cp.rev, hash }, ancestors ? { ancestors } : {});
  }
  /** Anforderung beantworten: Deltas, wenn erbeten und lückenlos vorhanden, sonst der vollständige Stand. */
  async function answer(me, req) {
    const head = store.head();
    const theirs = me.theirHead;
    if (me.history && req.mode === 'delta' && head && theirs && theirs.worldId === head.worldId && Number.isInteger(req.from) && req.from < head.rev) {
      const id = newId();
      me.outbound = id;
      me.phase = 'transfer';
      let deltas = null;
      try { deltas = await store.deltas(req.from, head.rev); } catch { deltas = null; }
      if (stale(me) || me.outbound !== id) return;
      if (deltas?.length) { await stream(me, id, 'delta', JSON.stringify(deltas), head, { from: req.from }); return; }
    }
    await sendFull(me);
  }

  // ---------- Empfangen: anfordern, prüfen, installieren ----------
  function ask(me, mode) {
    me.phase = 'transfer';
    const local = store.head();
    const theirs = me.theirHead;
    send(me, { type: 'request', from: local && theirs && local.worldId === theirs.worldId ? local.rev : null, to: theirs ? theirs.rev : null, mode });
  }
  function corrupt(me, why) {
    me.inbound = null;
    if (me.attempts < retries) { me.attempts += 1; ask(me, 'full'); } else pause(me, { reason: 'transfer', detail: why });
  }
  /** Der Kopf passt nach Deltas nicht: einmal den vollständigen Stand anfordern, danach mismatch. */
  function refetch(me) {
    if (me.fullAsked) { pause(me, { reason: 'mismatch' }); return; }
    me.fullAsked = true;
    ask(me, 'full');
  }
  const receiving = (me) => (me.history ? me.verdict === 'follow' : me.role === 'guest');

  async function finish(me, inb) {
    if (inb.count !== inb.parts) { corrupt(me, 'parts'); return; }
    const text = inb.got.join('');
    if (utf8Length(text) !== inb.bytes) { corrupt(me, 'bytes'); return; }
    let data;
    try { data = JSON.parse(text); } catch { corrupt(me, 'json'); return; }
    if (inb.mode === 'delta') { await installDeltas(me, inb, data); return; }
    const cp = data;
    if (!cp || cp.worldId !== inb.head.worldId || cp.rev !== inb.head.rev) { corrupt(me, 'head'); return; }
    let hash;
    try { hash = await store.hash(cp); } catch (err) { fail(me, err); return; }
    if (stale(me) || me.inbound !== inb) return;
    if (hash !== inb.head.hash) { corrupt(me, 'hash'); return; }
    me.inbound = null;
    let head;
    try { head = await store.importState(cp, { ancestors: inb.ancestors || [] }); } catch (err) { fail(me, err); return; }
    if (stale(me)) return;                           // ein neuer Durchlauf vergleicht die Köpfe erneut
    inb.transfer.ms = Math.round(clock.now() - inb.started);
    me.actors = cp.actors || {};
    me.received = 'full';
    await confirm(me, head);
  }
  async function installDeltas(me, inb, list) {
    if (!Array.isArray(list) || !list.length) { corrupt(me, 'json'); return; }
    me.inbound = null;
    let head;
    try { head = await store.importDeltas(list); } catch (err) {
      if (stale(me)) return;
      if (err?.code === 'gap' || err?.code === 'wrong_world') refetch(me); else fail(me, err);
      return;
    }
    if (stale(me)) return;
    me.actors = null;
    if (!sameHead(head, inb.head)) { refetch(me); return; }
    inb.transfer.ms = Math.round(clock.now() - inb.started);
    me.received = 'delta';
    await confirm(me, head);
  }
  async function confirm(me, head) {
    me.phase = 'confirm';
    try { me.actorId = await myActor(me); } catch (err) { fail(me, err); return; }
    if (stale(me)) return;
    me.readySent = head;
    send(me, { type: 'ready', head });
  }
  function done(me, head) {
    me.done = true;
    me.phase = 'ready';
    me.how = me.chosen ? 'chosen' : me.received || me.sentMode || 'same';
    me.heard = clock.now();
    plan(me, heartbeat);
    call(onReady, { role: me.role, head, actorId: me.actorId, how: me.how, received: !!me.received, lasting: me.theirs?.durable !== false });
  }

  // ---------- Verlauf vergleichen ----------
  async function sendHistory(me) {
    const head = store.head();
    let ancestors = [];
    try { if (head) ancestors = (await store.ancestors()).slice(0, MAX_ANCESTORS).map(({ rev, hash }) => ({ rev, hash })); } catch (err) { fail(me, err); return; }
    if (stale(me)) return;
    me.mine = { ...me.mine, actorId: store.actorId() };
    let info = null;
    try { info = head && describe ? describe() : null; } catch (err) { console.warn('[glimmer/sync] Beschreibung', err); }
    me.myHist = { head, ancestors, info };
    me.phase = 'history';
    if (!send(me, { type: 'history', head, ancestors, actorId: me.mine.actorId, ...(info ? { info } : {}) })) return;
    if (me.theirHist) await judge(me);
  }
  /** Urteil aus beiden Köpfen und dem eigenen Nachweis (Ablauf, Punkt 4). */
  async function judge(me) {
    const mine = me.myHist.head;
    const theirs = me.theirHist.head;
    if (sameHead(mine, theirs)) {
      me.verdict = 'same';
      if (me.role === 'guest') await confirm(me, mine); else me.phase = 'confirm';
      return;
    }
    const sameWorld = !!(mine && theirs && mine.worldId === theirs.worldId);
    let lead;
    if (!sameWorld) lead = me.role === 'host' && !!mine;
    else if (theirs.rev >= mine.rev) lead = false;
    else if (me.myHist.ancestors.some((a) => a.rev === theirs.rev && a.hash === theirs.hash)) lead = true;
    else {
      try { lead = (await store.hashAt(theirs.rev)) === theirs.hash; } catch (err) { fail(me, err); return; }
      if (stale(me)) return;
    }
    me.verdict = lead ? 'lead' : 'follow';
    if (lead) me.phase = 'transfer'; else ask(me, sameWorld ? 'delta' : 'full');
  }

  // ---------- Wahl bei auseinandergelaufenen Ständen ----------
  function choiceInfo(me) {
    const c = me.choice;
    return { role: me.role, mine: me.myHist.head, theirs: me.theirHist.head, mineInfo: me.myHist.info, theirsInfo: me.theirHist.info, picked: { mine: c.mine.pick, theirs: c.theirs.pick }, agreed: c.agreed };
  }
  function diverged(me) {
    me.verdict = 'diverged';
    me.phase = 'choice';
    if (!onChoice) {
      send(me, { type: 'bye', reason: 'diverged' });
      pause(me, { reason: 'diverged' });
      return;
    }
    call(onChoice, choiceInfo(me));
  }
  async function onChoose(me, m) {
    const c = me.choice;
    const fresh = m.n > c.theirs.n;
    if (!fresh && !(m.n === c.theirs.n && m.seen > c.theirs.seen)) return;
    c.theirs = { pick: m.pick, n: m.n, seen: m.seen };
    if (me.verdict !== 'diverged' || c.agreed) return;
    if (fresh && c.mine.pick && !send(me, { type: 'choose', pick: c.mine.pick, n: c.mine.n, seen: c.theirs.n })) return;
    c.agreed = !!c.mine.pick && c.mine.pick === c.theirs.pick && c.theirs.seen === c.mine.n;
    call(onChoice, choiceInfo(me));
    if (!c.agreed || stale(me)) return;
    me.chosen = true;
    me.phase = 'transfer';
    if (c.mine.pick === me.role) { me.verdict = 'lead'; return; }   // wartet auf die Anforderung der anderen
    me.verdict = 'follow';
    try { await store.fork(); } catch (err) { fail(me, err); return; }
    if (stale(me)) return;
    ask(me, 'full');
  }

  // ---------- Herzschlag ----------
  function plan(me, ms) {
    me.due = clock.now() + ms;
    me.beat = clock.set(() => beat(me), ms);
  }
  function beat(me) {
    me.beat = null;
    if (stale(me)) return;
    const now = clock.now();
    if (now - me.due > heartbeat) me.heard = now;              // eigener Aussetzer: die Frist beginnt neu
    const quiet = now - me.heard;
    if (quiet >= silence && !onQuiet) { pause(me, { reason: 'closed', silent: true }); return; }
    if (quiet >= silence) hush(me, true);
    if (stale(me)) return;
    peer.send('fast', { type: 'ping', t: Math.round(now) });  // bei Rückstau verworfen – die Frist deckt das ab
    plan(me, me.quiet ? heartbeat : Math.min(heartbeat, silence - quiet));
  }
  function hush(me, quiet) {
    if (me.quiet === quiet) return;
    me.quiet = quiet;
    call(onQuiet, quiet);
  }

  // ---------- Gemeinsam sichern ----------
  function settleSave(me, s, err, head) {
    if (me.saving !== s) return;
    me.saving = null;
    clock.clear(s.timer);
    if (err) s.reject(err); else s.resolve(head);
  }
  function save(head) {
    const me = cur;
    if (!me || stale(me) || !me.done) return Promise.reject(netError('save_closed', 'Gemeinsam sichern geht nur, solange beide Geräte verbunden und abgeglichen sind.'));
    if (!isHead(head)) return Promise.reject(new TypeError('save(head): Kopf { worldId, rev, hash } erwartet'));
    if (me.saving) return sameHead(me.saving.head, head) ? me.saving.promise : Promise.reject(netError('save_busy', 'Eine gemeinsame Sicherung läuft noch.', { head: me.saving.head }));
    const s = { head: { ...head } };
    s.promise = new Promise((resolve, reject) => { s.resolve = resolve; s.reject = reject; });
    me.saving = s;
    s.timer = clock.set(() => settleSave(me, s, netError('save_timeout', 'Das andere Gerät hat die Sicherung nicht rechtzeitig bestätigt.')), saveTimeout);
    if (send(me, { type: 'saveAt', head: s.head })) send(me, { type: 'saved', head: s.head });
    return s.promise;
  }
  async function onSaveAtMsg(me, m) {
    const p = { mine: null, theirs: null };
    me.peerSave = p;
    let head = null;
    let error = null;
    if (!onSaveAt) error = 'unsupported';
    else {
      try { head = await onSaveAt({ ...m.head }); if (!isHead(head)) error = 'write'; } catch (err) { error = String(err?.code || 'write'); }
    }
    if (stale(me) || me.peerSave !== p) return;
    if (error) { me.peerSave = null; send(me, { type: 'saved', head: m.head, error }); return; }
    p.mine = { ...head };
    if (send(me, { type: 'saved', head: p.mine })) checkPeerSave(me);
  }
  function onSavedMsg(me, m) {
    const s = me.saving;
    if (s) {
      if (m.error) settleSave(me, s, netError('save_failed', 'Das andere Gerät konnte nicht sichern.', { remote: m.error }));
      else if (sameHead(m.head, s.head)) settleSave(me, s, null, { ...s.head });
      else settleSave(me, s, netError('save_mismatch', 'Das andere Gerät hat einen anderen Stand gesichert.', { theirs: m.head }));
      return;
    }
    if (me.peerSave && !m.error) { me.peerSave.theirs = m.head; checkPeerSave(me); }
  }
  function checkPeerSave(me) {
    const p = me.peerSave;
    if (!p?.mine || !p.theirs) return;
    me.peerSave = null;
    if (sameHead(p.mine, p.theirs)) call(onSaved, { head: { ...p.mine } });
  }
  function onSaveMessage(me, m) {
    if (m.type === 'saveAt') onSaveAtMsg(me, m);
    else if (m.type === 'saved') onSavedMsg(me, m);
    else if (me.role === 'host') call(onSaveAsk);
  }

  // ---------- Nachrichten eines Durchlaufs (der Reihe nach) ----------
  async function handle(me, m) {
    if (stale(me) || (me.done && m.type !== 'bye')) return;     // Abschied gilt auch in der laufenden Partie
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
        me.history = withHistory && m.history === true;
        me.theirHead = m.head;
        if (!me.history) {                                     // Phase 0
          if (me.role === 'guest') {
            const local = store.head();
            if (sameHead(local, hostHead)) await confirm(me, local); else ask(me, 'full');
          }
          return;
        }
        if (me.role === 'guest' && !store.head()) {
          try { await store.use(hostHead.worldId); } catch (err) { fail(me, err); return; }
          if (stale(me)) return;
        }
        await sendHistory(me);
        return;
      }
      case 'bye': {
        const { type, ...why } = m;                           // Sicht der Gegenseite umdrehen
        pause(me, { ...why, remote: true, mine: m.theirs, theirs: m.mine, update: flip(m.update) });
        return;
      }
      case 'history':
        if (!me.history || me.theirHist) return;
        me.theirHist = { head: m.head, ancestors: m.ancestors, info: m.info ?? null };
        me.theirHead = m.head;
        if (m.actorId !== undefined) me.theirs = { ...me.theirs, actorId: m.actorId };
        if (me.myHist) await judge(me);
        return;
      case 'request':
        if (!me.history) { if (me.role === 'host' && me.theirs) answer(me, m); return; }   // Phase 0: immer vollständig
        if (me.verdict === 'lead') answer(me, m);
        else if (me.verdict === 'follow' && !me.chosen) diverged(me);
        return;
      case 'choose':
        await onChoose(me, m);
        return;
      case 'syncBegin':
        if (receiving(me)) {
          const t = { dir: 'in', mode: m.mode || 'full', bytes: m.bytes, parts: m.parts, done: 0, ms: null };
          transfer = t;
          me.inbound = { id: m.id, head: m.head, bytes: m.bytes, parts: m.parts, mode: t.mode, ancestors: m.ancestors, got: new Array(m.parts), count: 0, transfer: t, started: clock.now() };
        }
        return;
      case 'syncPart': {
        const inb = me.inbound;
        if (!inb || inb.id !== m.id || m.index >= inb.parts) return;   // verworfene oder fremde Übertragung
        if (inb.got[m.index] === undefined) inb.count += 1;
        inb.got[m.index] = m.data;
        inb.transfer.done = inb.count;
        return;
      }
      case 'syncEnd':
        if (me.inbound && me.inbound.id === m.id) await finish(me, me.inbound);
        return;
      case 'ready': {
        if (!me.theirs) return;
        if (me.readySent) {
          if (sameHead(m.head, me.readySent)) done(me, me.readySent); else pause(me, { reason: 'mismatch' });
          return;
        }
        if (me.history ? !me.verdict : me.role !== 'host') return;
        const head = store.head();
        if (!sameHead(m.head, head)) {
          const sender = me.history ? me.verdict === 'lead' : true;
          if (sender && me.attempts < retries) { me.attempts += 1; sendFull(me); } else pause(me, { reason: 'mismatch' });
          return;
        }
        me.phase = 'confirm';
        try { me.actorId = await myActor(me); } catch (err) { fail(me, err); return; }
        if (stale(me) || me.done) return;
        if (send(me, { type: 'ready', head })) done(me, head);
        return;
      }
      default:
    }
  }
  function enqueue(me, m) {
    me.chain = me.chain.then(() => handle(me, m)).catch((err) => { console.error('[glimmer/sync]', err); fail(me, err); });
  }

  return {
    begin(role) {
      if (disposed) return;
      if (role !== 'host' && role !== 'guest') throw new TypeError(`Rolle: host oder guest, nicht ${role}`);
      if (cur) halt(cur);
      run += 1;
      const me = {
        run, role, phase: 'hello', mine: null, theirs: null, theirHead: null, history: false, myHist: null, theirHist: null, verdict: null,
        choice: { mine: { pick: null, n: 0 }, theirs: { pick: null, n: 0, seen: 0 }, agreed: false }, chosen: false,
        inbound: null, outbound: null, readySent: null, actors: null, actorId: null, attempts: 0, fullAsked: false,
        sentMode: null, received: null, how: null, done: false, paused: false, chain: Promise.resolve(),
        beat: null, due: 0, heard: 0, quiet: false, saving: null, peerSave: null,
      };
      cur = me;
      me.mine = hello({ actorId: store.actorId(), head: store.head(), history: withHistory, durable: store.durable !== false }, versions);
      const queued = early;
      early = [];
      if (!send(me, me.mine)) return;
      for (const m of queued) enqueue(me, m);
    },
    receive(channel, message) {
      if (disposed || !message) return false;
      const me = cur;
      if (me && !me.paused) { me.heard = clock.now(); hush(me, false); }      // jede Nachricht ist ein Lebenszeichen
      if (!SYNC_TYPES.includes(message.type)) return false;
      if (!check(message, channel).ok) return true;            // kaputte Abgleichnachricht: verbraucht, ohne Wirkung
      if (message.type === 'ping') { peer.send('fast', { type: 'pong', t: message.t }); return true; }
      if (message.type === 'pong') return true;
      if (SAVE_TYPES.includes(message.type)) {
        if (me && me.done && !stale(me)) onSaveMessage(me, message);
        return true;
      }
      const accepting = me && !me.paused && (!me.done || message.type === 'bye') && !early.length && !(message.type === 'hello' && me.theirs);
      if (accepting) enqueue(me, message);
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
    choose(pick) {
      if (pick !== 'host' && pick !== 'guest') throw new TypeError(`Wahl: host oder guest, nicht ${pick}`);
      const me = cur;
      if (!me || stale(me) || me.verdict !== 'diverged') return false;
      const c = me.choice;
      if (c.agreed || pick === c.mine.pick || (c.mine.pick && c.mine.pick === c.theirs.pick)) return false;
      c.mine = { pick, n: c.mine.n + 1 };
      if (!send(me, { type: 'choose', pick, n: c.mine.n, seen: c.theirs.n })) return false;
      call(onChoice, choiceInfo(me));
      return true;
    },
    /** Der Gegenseite sagen, warum diese Seite gleich die Verbindung beendet. → gesendet? */
    leave(reason) {
      const me = cur;
      if (!me || stale(me)) return false;
      return peer.send('reliable', { type: 'bye', reason }) !== false;
    },
    save,
    askSave() {
      const me = cur;
      if (!me || stale(me) || !me.done || me.role !== 'guest') return false;
      return send(me, { type: 'saveAsk' });
    },
    get status() { return { run, role: cur?.role ?? null, phase: cur?.phase ?? 'idle', transfers, how: cur?.how ?? null, transfer: transfer && { ...transfer } }; },
    dispose() {
      if (disposed) return;
      if (cur) halt(cur);
      disposed = true;
      cur = null;
      early = [];
    },
  };
}
