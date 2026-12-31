// world-store.js — Glimmertal: die Welten eines Profils dauerhaft halten. Schnappschüsse, Journal der Deltas, Vorgängerbelege,
// gemeinsam bestätigter Kopf, Figurenzuordnung, Datei-Export und -Import (technik.md 5 und 9.2). Eigentümer: P.
// Speicher aus db.js (Fassung 2). Importiert codec.js und worldName aus state.js; Nachspielen, Fingerabdruck und die Prüfung
// fremder Stände kommen als Parameter. Kennt weder Oberfläche noch Netz.
//
// createWorldLibrary({ db, applyDeltas, hashState, validate, locks?, now?, flushEvery = 2000, compactAfter = 400, keepRevs = 2000 })
//   db           Objekt aus openLasting (save/db.js)  applyDeltas, hashState  aus state.js
//   validate     Prüfung eines fremden Stands, die Sitzung übergibt (cp) => validateWorld(cp, { blocks, validatePlace })
//   locks        navigator.locks oder Gleiches (request mit ifAvailable), siehe „Ein Fenster je Welt“; ohne gilt allein stamp
//   now          Uhr für savedAt (ms)                 flushEvery  Abstand der Journal-Transaktionen nach append (ms)
//   compactAfter Deltas seit dem letzten Schnappschuss, ab denen der Speicher selbst einen anlegt
//   keepRevs     so viele Revisionen bleiben für hashAt und deltas abrufbar; Älteres darf wegfallen
//
// library.list() → [{ worldId, name, head, rev, confirmed, savedAt, actorId, stamp }…]   zuletzt gesicherte zuerst
// library.create(checkpoint, { actorId }) → store · open(worldId) → store oder null (Kopf an der letzten Revision)
// library.guest() → leerer store · remove(worldId, { seen? }) → boolean · copy(worldId, { name? }) → Listeneintrag
// library.exportWorld(worldId) → Text (encodeWorld, ohne Figurenbindung) · importWorld(text, { replace, copy, seen? }) → Listeneintrag
//   replace: ersetzt die vorhandene Welt und behält ihre Figur · copy: legt den Stand unter neuer Welt-ID ab, mit derselben Figur
//   seen (auch bei remove): Listeneintrag, den die Frage gezeigt hat. Die Schreibtransaktion vergleicht ihn mit der Platte. Gilt er
//   nicht mehr, folgt changed und nichts ist geändert
// library.inspect(text) → { worldId, name, rev, day, here }   prüft eine Datei, ohne etwas zu schreiben. day = Spieltag oder null,
//   here = Listeneintrag der vorhandenen Welt samt day oder null
// library.close() → Promise   schließt alle Speicher dieser Bibliothek (Vorgemerktes wird noch geschrieben), nicht db
//
// store.durable (immer true) · savedAt() → ms oder null (zuletzt gesichert, bloßes Öffnen zählt nicht) · head() · actorId() · bind(actorId) · hash(cp) · peek() · use(worldId) · put(cp) · importState(cp, { ancestors })
// store.exportState() · append(delta) · flush() · importDeltas(deltas) · ancestors(limit = 32) · hashAt(rev) · deltas(from, to)
// store.backup() → Listeneintrag   Kopie des letzten Stands, bevor die Welt auf einen neuen Inhaltsstand gehoben wird (technik.md 18).
//   Eigene Welt mit gleicher Figur, bleibt beim alten Stand. Ihr Name endet auf „(vor dem Update)“ und ist in der Liste einmalig, die
//   nächste heißt „(vor dem Update 2)“. Ihre Welt-ID folgt aus dem Fingerabdruck: Derselbe Stand ergibt keine zweite Kopie, auch nach
//   einem Abbruch
// store.liftedName() → String oder null   Name, den die Welt mit der Umstellung bekommt, wenn sie selbst eine solche Kopie ist:
//   „(weitergespielt)“, ebenfalls einmalig. null: Sie behält ihren Namen
// store.confirm(head) · confirmed() · fork({ name? }) · status() → { worldId, rev, pending, error } · watch(fn) → abmelden
// store.aside() → Listeneintrag oder null   Kopie, die importState vor dem Überschreiben eines anderen Stands angelegt hat (siehe
//   „Nichts geht still verloren“). Meldet jede nur einmal
// store.close() → Promise   schreibt Vorgemerktes noch, danach wirft jeder Aufruf `closed`
//   Bedeutung wie in technik.md 9.2 und der Prüfreihe tests/fixtures/store-contract.mjs. status().error ist null oder
//   { code, message } des letzten gescheiterten Schreibvorgangs; der nächste gelungene löscht es. watch(fn) ruft fn(status())
//   bei jeder Änderung. importState, importWorld und importDeltas prüfen den neuen Stand mit validate, bevor sie schreiben.
//
// Ablage (alle Datensätze schlichte Objekte, eine Welt = ihr Weltdatensatz und alle Einträge mit ihrer worldId):
//   worlds     Schlüssel worldId    { worldId, name, actorId, head, rev, from, kept, confirmed, savedAt, stamp }
//              head      letzter Schnappschuss { worldId, rev, hash }     rev   letzte dauerhaft geschriebene Revision
//              from      Beginn des Journals, dort liegt immer ein vollständiger Schnappschuss
//              kept      [{ rev, hash }…] Schnappschüsse, deren Stand noch gespeichert ist (aufsteigend)
//              confirmed gemeinsam bestätigter Kopf oder null; sein Stand bleibt gespeichert
//              stamp     zählt jeden Schreibvorgang; jede Schreibtransaktion vergleicht ihn (Gleichzeitige Fenster)
//   snapshots  Schlüssel [worldId, rev, hash]   { worldId, rev, hash, state: Checkpoint oder null }
//              Jeder Eintrag ist ein Vorgängerbeleg; state null heißt: nur noch Beleg (verdichtet oder empfangen).
//   events     Schlüssel [worldId, rev]         { worldId, rev, delta }   lückenlos von from+1 bis rev
//   Bereich einer Welt in snapshots und events: IDBKeyRange.bound([worldId], [worldId, []]).
//   Die Sicherung (1B) liest worlds, snapshots, events und drafts in einer Lesetransaktion und ersetzt sie in einer
//   Schreibtransaktion; die Figurenzuordnung steht in worlds.actorId.
//
// put gilt für den Augenblick des Aufrufs: Liegt der Stand dann am Ende des Verlaufs, bleiben Journal, Belege und bestätigter
// Kopf, auch wenn während des Schreibens weitere Deltas eintreffen. Die stehen dahinter oder bleiben vorgemerkt.
//
// Ein Fenster je Welt (S4): Wer eine Welt anlegt, öffnet, empfängt, ersetzt oder löscht, hält die Sperre `fableos-glimmer:welt:<worldId>`,
// der Speicher vom ersten Lesen oder Schreiben bis zum Ende von close(). Hält sie ein anderes Fenster, folgt open_elsewhere, bevor
// etwas geschrieben ist. Der Browser gibt sie auch nach Absturz oder Schließen frei. Dieselbe Bibliothek teilt sich ihre Sperre und
// wartet, solange eine eigene gerade frei wird. list, copy und exportWorld lesen nur und brauchen keine.
//
// Nichts geht still verloren: Bringt importState eine Welt, die dieser Speicher noch nicht hält, kann auf dem Gerät ein Stand liegen, den
// niemand verglichen hat (Abgleich ohne Verlauf mit einem Gerät ohne Speicher). Enthält der neue Stand ihn erkennbar nicht (losesWork),
// kommt er vorher als Kopie in die Liste. Gelingt die Kopie nicht, bleibt alles, wie es war.
//
// Schreiben: append merkt vor und plant nach flushEvery eine Transaktion. Jede Schreibtransaktion liest zuerst den
// Weltdatensatz und schreibt nur, wenn stamp noch der erwartete ist, sonst StoreError conflict. Journal, Schnappschuss
// und Kopf wechseln gemeinsam; scheitert die Transaktion, bleibt der letzte vollständige Stand ladbar und das Vorgemerkte
// bleibt für den nächsten Versuch liegen. Nach compactAfter Deltas seit dem letzten Schnappschuss legt flush einen an und
// verdichtet: Schnappschüsse vor dem jüngsten, der mindestens keepRevs zurückliegt, und Zwischenstände dichter als
// compactAfter werden zu Belegen, Deltas davor entfallen. Der bestätigte Stand und alle Belege bleiben.
//
// Fehler: StoreError { name: 'StoreError', code, message, cause?, field?, reason? }. code:
//   exists        Welt gibt es hier schon           no_world      keine Welt (unbekannt, leerer Gastspeicher, unvollständig)
//   in_use        Speicher hält schon eine Welt     gap           Delta schließt nicht an die letzte Revision an
//   wrong_world   Delta einer anderen Welt          unknown_head  confirm mit einem hier nicht belegten Kopf
//   conflict      ein anderes Fenster hat inzwischen geschrieben, hier wurde nichts geschrieben (reason 'gone': die Welt ist weg)
//   changed       remove oder importWorld mit seen: Der gezeigte Stand gilt nicht mehr, nichts wurde geändert
//   open_elsewhere  ein anderes Fenster hält diese Welt offen, nichts wurde gelesen oder geschrieben
//   invalid_file  fremder Stand, Datei oder Belege bestehen die Prüfung nicht (field, reason aus WorldError)
//   write         die Datenbank hat Lesen oder Schreiben abgelehnt (cause: GlimmerDbError)
//   full          das Gerät hat keinen Platz mehr (QuotaExceededError in der Kette der cause), nichts wurde geschrieben
//   closed        Bibliothek oder Speicher geschlossen, oder die Datenbank ist getrennt und lässt sich nicht öffnen
//                 (cause: GlimmerDbError nennt den Grund). Der nächste Zugriff versucht es wieder, Vorgemerktes bleibt liegen

import { encodeWorld, decodeWorld } from './codec.js';
import { worldName } from '../state.js';

const STORES = ['worlds', 'snapshots', 'events'];
const NAME_MAX = 40;
const COPY = ' (Kopie)';
const BACKUP = 'vor dem Update';
const PLAYED = 'weitergespielt';
const BACKUP_NAME = /^(.*) \(vor dem Update(?: \d+)?\)$/su;
const LOCK = 'fableos-glimmer:welt:';
const HASH = /^[0-9a-f]{64}$/;

export class StoreError extends Error {
  constructor(code, message, { cause, field, reason } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'StoreError';
    this.code = code;
    if (field !== undefined) this.field = field;
    if (reason !== undefined) this.reason = reason;
  }
}

const clone = (v) => structuredClone(v);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const headOf = (worldId, rev, hash) => ({ worldId, rev, hash });
/** Name ohne den Zusatz einer Kopie vor dem Update, null ohne solchen Zusatz. */
const backupBase = (name) => { const m = BACKUP_NAME.exec(name); return m && (m[1].trim() || 'Glimmertal'); };
/** „base (word)“, sonst „base (word 2)“ und so weiter: der erste Name, den taken nicht enthält. Höchstens NAME_MAX Zeichen. */
function freeName(base, word, taken) {
  for (let n = 1; ; n += 1) {
    const end = n === 1 ? ` (${word})` : ` (${word} ${n})`;
    const name = base.slice(0, NAME_MAX - end.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + end;
    if (!taken.has(name)) return name;
  }
}
const proof = (p) => ({ rev: p.rev, hash: p.hash });
const sameHead = (a, b) => !!a && !!b && a.rev === b.rev && a.hash === b.hash;
/** Liegt noch genau der Stand auf der Platte, den ein Listeneintrag nennt? savedAt trennt eine gelöschte und neu geladene Welt. */
const sameStand = (rec, seen) => !!rec && rec.stamp === seen.stamp && rec.savedAt === seen.savedAt && sameHead(rec.head, seen.head);
const dayIn = (state) => state.records.calendar?.main?.day ?? null;
const byRev = (a, b) => a.rev - b.rev;
const allOf = (worldId) => IDBKeyRange.bound([worldId], [worldId, []]);
const revs = (worldId, lo, hi) => IDBKeyRange.bound([worldId, lo], [worldId, hi]);

/**
 * Ginge mit next etwas aus old verloren? Entlang eines Verlaufs wachsen Revision, Uhr und die Aktionszähler beider Figuren nur. Ist etwas
 * davon in old weiter, kommt next nicht danach. Der Umkehrschluss gilt nicht: Ein in allem weiterer Stand kann trotzdem abgezweigt sein.
 */
function losesWork(old, next) {
  const count = (state, id) => state.lastActions?.[id]?.actionId ?? 0;
  return old.rev >= next.rev || (old.clock?.tick ?? 0) > (next.clock?.tick ?? 0) || Object.keys(old.lastActions ?? {}).some((id) => count(old, id) > count(next, id));
}

/** Belege ohne Doppelte, der Kopf zuerst, danach neueste zuerst. */
function ordered(list, head) {
  const out = [];
  for (const p of [head, ...[...list].sort((a, b) => b.rev - a.rev)]) if (p && !out.some((q) => sameHead(q, p))) out.push(proof(p));
  return out;
}

/** Fehler aus db.js, nach denen es gerade keine offene Datenbank gibt (getrennt oder erneutes Öffnen gescheitert). */
const NO_DB = ['closed', 'version_change', 'connection_lost', 'unavailable', 'blocked', 'too_new', 'open_failed', 'upgrade_failed'];

function wrap(err, verb) {
  if (err instanceof StoreError) return err;
  for (let e = err; e; e = e.cause) {
    if (e.name === 'QuotaExceededError') return new StoreError('full', `${verb} gescheitert, der Speicher dieses Geräts ist voll. Der letzte gesicherte Stand bleibt erhalten.`, { cause: err });
  }
  if (err?.name === 'GlimmerDbError' && NO_DB.includes(err.code)) {
    return new StoreError('closed', `Die Glimmertal-Datenbank ist nicht offen (${err.message})`, { cause: err });
  }
  return new StoreError('write', `${verb} gescheitert, der letzte gesicherte Stand bleibt erhalten (${err?.message ?? err}).`, { cause: err });
}

function newWorldId() {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  let s = '';
  for (const b of bytes) s += b.toString(36).padStart(2, '0');
  return `w-${s.slice(0, 14)}`;
}

function checkState(cp, what) {
  if (!isObj(cp) || typeof cp.worldId !== 'string' || !cp.worldId || !Number.isInteger(cp.rev) || cp.rev < 0) throw new TypeError(`${what}: Zwischenstand mit worldId und rev fehlt`);
}

/** Vorgängerbelege einer Absenderin prüfen. → [{ rev, hash }…] */
function checkAncestors(list) {
  if (!Array.isArray(list)) throw new StoreError('invalid_file', 'Die Vorgängerbelege sind keine Liste.', { field: 'ancestors', reason: 'bad_ancestors' });
  return list.map((a, i) => {
    if (!isObj(a) || !Number.isInteger(a.rev) || a.rev < 0 || typeof a.hash !== 'string' || !HASH.test(a.hash)) {
      throw new StoreError('invalid_file', `Vorgängerbeleg ${i} ist ungültig.`, { field: `ancestors[${i}]`, reason: 'bad_ancestors' });
    }
    return proof(a);
  });
}

/** Fremden Stand prüfen lassen. → geprüfte Kopie, sonst StoreError invalid_file mit field und reason */
function checked(fn, what) {
  try {
    return fn();
  } catch (err) {
    throw new StoreError('invalid_file', `${what} ist keine gültige Glimmertal-Welt (${err?.field ?? '?'}: ${err?.reason ?? err?.message ?? err}).`, { cause: err, field: err?.field ?? null, reason: err?.reason ?? null });
  }
}

export function createWorldLibrary({ db, applyDeltas, hashState, validate, locks = null, now = () => Date.now(), flushEvery = 2000, compactAfter = 400, keepRevs = 2000 } = {}) {
  if (!db || typeof db.tx !== 'function') throw new TypeError('createWorldLibrary: db mit tx() fehlt');
  if (typeof applyDeltas !== 'function' || typeof hashState !== 'function') throw new TypeError('createWorldLibrary: applyDeltas und hashState sind nötig');
  if (typeof validate !== 'function') throw new TypeError('createWorldLibrary: validate fehlt');
  if (!(compactAfter >= 1) || !(keepRevs >= 0) || !(flushEvery >= 0)) throw new TypeError('createWorldLibrary: flushEvery, compactAfter oder keepRevs ungültig');

  let closed = false;
  let shut = null;
  const live = new Set();                         // offene Speicher (intern)
  const alive = () => { if (closed) throw new StoreError('closed', 'Die Weltbibliothek ist geschlossen.'); };
  const headFor = async (state) => headOf(state.worldId, state.rev, await hashState(state));

  // ---------- Ein Fenster je Welt ----------
  const held = new Map();                         // worldId → { users, ready, letGo, freed } eigene Sperren
  /** Sperre einer Welt nehmen. → release() → Promise, sobald sie frei ist. StoreError open_elsewhere, wenn ein anderes Fenster sie hält. */
  async function hold(worldId) {
    if (!locks) return async () => {};
    while (held.get(worldId)?.users === 0) await held.get(worldId).freed;       // eine eigene wird gerade frei
    let lock = held.get(worldId);
    if (!lock) {
      lock = { users: 0, ready: null, letGo: null, freed: null };
      const mine = lock;
      const open = new Promise((resolve) => { mine.letGo = resolve; });
      mine.ready = new Promise((resolve) => {
        const asked = (async () => locks.request(LOCK + worldId, { ifAvailable: true }, (got) => { resolve(!!got); return got ? open : undefined; }))();
        // Verweigert der Browser die Schnittstelle selbst, bleibt es wie ohne sie bei der Prüfung über stamp.
        mine.freed = asked.catch(() => { resolve(true); return open; }).then(() => { if (held.get(worldId) === mine) held.delete(worldId); });
      });
      held.set(worldId, mine);
    }
    lock.users += 1;
    if (!await lock.ready) throw new StoreError('open_elsewhere', 'Diese Welt ist in einem anderen Fenster offen.');
    let given = false;
    return () => {
      if (!given) { given = true; lock.users -= 1; if (!lock.users) lock.letGo(); }
      return lock.users ? Promise.resolve() : lock.freed;
    };
  }
  /** Arbeit an einer Welt, die gerade kein Speicher hält (Löschen, Ersetzen). */
  async function holding(worldId, fn) {
    const release = await hold(worldId);
    try { return await fn(); } finally { await release(); }
  }

  async function run(stores, mode, fn, verb) {
    try { return await db.tx(stores, mode, fn); } catch (err) { throw wrap(err, verb); }
  }

  /** Weltdatensatz, Stand am Kopf, Journal dahinter und alle Belege in einer Lesetransaktion. → null oder { rec, state, tail, proofs } */
  async function read(worldId) {
    const got = await run(STORES, 'readonly', async (t) => {
      const rec = await t.get('worlds', worldId);
      if (!rec) return null;
      const [snap, events, keys] = await Promise.all([
        t.get('snapshots', [worldId, rec.head.rev, rec.head.hash]),
        t.getAll('events', revs(worldId, rec.head.rev + 1, Infinity)),
        t.getAllKeys('snapshots', allOf(worldId)),
      ]);
      return { rec, snap, events, keys };
    }, 'Lesen');
    if (!got) return null;
    if (!got.snap?.state) throw new StoreError('no_world', `Der gespeicherte Stand der Welt „${worldId}“ ist unvollständig.`);
    const tail = [];
    for (const e of got.events) { if (e.rev !== got.rec.head.rev + tail.length + 1) break; tail.push(e.delta); }
    const rec = { ...got.rec, rev: got.rec.head.rev + tail.length };
    return { rec, state: got.snap.state, tail, proofs: ordered(got.keys.map(([, rev, hash]) => ({ rev, hash })), rec.head) };
  }

  /** Stand an der letzten gesicherten Revision. → { rec, state } oder StoreError no_world */
  async function latest(worldId) {
    const got = await read(worldId);
    if (!got) throw new StoreError('no_world', 'Diese Welt gibt es hier nicht.');
    return { rec: got.rec, state: got.tail.length ? applyDeltas(got.state, got.tail) : got.state };
  }

  function infoOf(rec) {
    let rev = rec.rev;
    for (const s of live) if (s.worldId() === rec.worldId) rev = Math.max(rev, s.lastRev());
    return { worldId: rec.worldId, name: rec.name, head: { ...rec.head }, rev, confirmed: rec.confirmed ? { ...rec.confirmed } : null, savedAt: rec.savedAt, actorId: rec.actorId, stamp: rec.stamp };
  }

  /**
   * Verdichten innerhalb einer Schreibtransaktion: ändert rec.from und rec.kept. Behält den jüngsten Schnappschuss, der
   * mindestens keepRevs zurückliegt (neuer Journalbeginn), danach nur Stände im Abstand von compactAfter, den Kopf und den
   * bestätigten Stand. Die übrigen werden zu Belegen, Deltas bis zum neuen Journalbeginn entfallen.
   */
  function prune(t, rec) {
    const id = rec.worldId;
    const strip = (k) => t.put('snapshots', { worldId: id, rev: k.rev, hash: k.hash, state: null });
    const chain = rec.kept.filter((k) => k.rev >= rec.from).sort(byRev);
    let base = 0;
    chain.forEach((k, i) => { if (k.rev <= rec.rev - keepRevs) base = i; });
    const kept = [];
    let last = -Infinity;
    chain.forEach((k, i) => {
      if (i === base || (i > base && (k.rev - last >= compactAfter || sameHead(k, rec.head)))) { kept.push(k); last = k.rev; } else if (sameHead(k, rec.confirmed)) kept.push(k); else strip(k);
    });
    for (const k of rec.kept) if (k.rev < rec.from) { if (sameHead(k, rec.confirmed)) kept.push(k); else strip(k); }
    const from = chain[base].rev;
    if (from > rec.from) t.delete('events', revs(id, -Infinity, from));
    rec.from = from;
    rec.kept = kept.sort(byRev);
  }

  /**
   * Eine Welt neu schreiben (anlegen, empfangen, Datei, Kopie): bisherige Einträge weg, Stand und Belege dazu. Der bestätigte
   * Kopf bleibt samt Stand, wenn er zu den neuen Belegen gehört. → neuer Weltdatensatz (noch nicht geschrieben)
   */
  async function fill(t, old, state, head, actorId, ancestors) {
    const id = state.worldId;
    const extra = ordered(ancestors, head).slice(1);
    const confirmed = old?.confirmed && (sameHead(old.confirmed, head) || extra.some((p) => sameHead(p, old.confirmed))) ? old.confirmed : null;
    const confSnap = confirmed && !sameHead(confirmed, head) && old.kept.some((k) => sameHead(k, confirmed)) ? await t.get('snapshots', [id, confirmed.rev, confirmed.hash]) : null;
    if (old) { t.delete('events', allOf(id)); t.delete('snapshots', allOf(id)); }
    t.put('snapshots', { worldId: id, rev: head.rev, hash: head.hash, state });
    for (const p of extra) t.put('snapshots', confSnap && sameHead(p, confirmed) ? confSnap : { worldId: id, rev: p.rev, hash: p.hash, state: null });
    const kept = [proof(head)];
    if (confSnap?.state) kept.push(proof(confirmed));
    return { worldId: id, name: worldName(state), actorId, head, rev: head.rev, from: head.rev, kept: kept.sort(byRev), confirmed, savedAt: now(), stamp: (old?.stamp ?? 0) + 1 };
  }

  /** Welt schreiben. expect: Weltdatensatz, dessen stamp noch gelten muss (sonst conflict); replace: vorhandene ersetzen; seen: gezeigter Stand (sonst changed). */
  async function writeWorld(state, { actorId = () => null, ancestors = [], replace = false, expect = null, seen = null } = {}) {
    const head = await headFor(state);
    return run(STORES, 'readwrite', async (t) => {
      const old = (await t.get('worlds', state.worldId)) ?? null;
      if (expect && old?.stamp !== expect.stamp) throw conflict(expect, old);
      if (seen && !sameStand(old, seen)) throw changed();
      if (old && !replace && !expect) throw new StoreError('exists', 'Diese Welt gibt es hier schon.');
      const rec = await fill(t, old, state, head, actorId(old), ancestors);
      await t.put('worlds', rec);
      return rec;
    }, 'Schreiben');
  }

  const changed = () => new StoreError('changed', 'Die Welt hat auf diesem Gerät inzwischen einen anderen Stand als den gezeigten. Hier wurde nichts geändert.');

  function conflict(mine, cur) {
    return new StoreError('conflict', cur
      ? `Ein anderes Fenster hat die Welt „${cur.name}“ inzwischen gespeichert (Revision ${cur.rev}, hier ${mine.rev}). Hier wurde nichts geschrieben, bitte die Welt neu öffnen.`
      : 'Die Welt gibt es auf diesem Gerät nicht mehr. Hier wurde nichts geschrieben.', cur ? {} : { reason: 'gone' });
  }

  /** Unabhängige Kopie unter neuer Welt-ID, Name mit „(Kopie)“, gleiche Figur. → Listeneintrag */
  async function copyOf(state, actorId, name) {
    const next = clone(state);
    next.worldId = newWorldId();
    const title = (name ? String(name) : `${worldName(state).slice(0, NAME_MAX - COPY.length)}${COPY}`).slice(0, NAME_MAX);
    next.records = { ...next.records, world: { ...next.records?.world, info: { ...next.records?.world?.info, name: title } } };
    return infoOf(await writeWorld(next, { actorId: () => actorId }));
  }

  /** Namen aller Welten dieses Geräts, ohne die Welt but. */
  const namesHere = async (but = null) => new Set((await run('worlds', 'readonly', (t) => t.getAll('worlds'), 'Lesen')).filter((r) => r.worldId !== but).map((r) => r.name));

  /** Kopie vor einer Umstellung. Liegt genau diese Kopie noch unverändert da, gilt sie. → Listeneintrag */
  async function backupOf(state, actorId) {
    const worldId = `v-${(await hashState(state)).slice(0, 20)}`;
    const named = (name) => ({ ...clone(state), worldId, records: { ...clone(state.records), world: { ...state.records?.world, info: { ...state.records?.world?.info, name } } } });
    const old = await run('worlds', 'readonly', (t) => t.get('worlds', worldId), 'Lesen');
    if (old) {
      const same = named(old.name);
      if (old.rev === same.rev && sameHead(old.head, await headFor(same))) return infoOf(old);
    }
    const name = freeName(backupBase(worldName(state)) ?? worldName(state), BACKUP, await namesHere());
    if (old) return copyOf(state, actorId, name);                    // jemand hat die Kopie weitergespielt
    try { return infoOf(await writeWorld(named(name), { actorId: () => actorId })); } catch (err) {
      if (err?.code !== 'exists') throw err;
      return backupOf(state, actorId);                               // ein anderes Fenster war gerade schneller
    }
  }

  /** release: Sperre der Welt in got, sie gehört ab jetzt diesem Speicher. */
  function makeStore(got, release = null) {
    let w = null;                // Weltdatensatz, wie zuletzt geschrieben oder gelesen
    let snap = null;             // Stand am Kopf
    let tail = [];               // dauerhaft geschriebene Deltas nach dem Kopf
    let pending = [];            // vorgemerkte Deltas
    let proofs = [];             // Belege, Kopf zuerst
    let mine = null;
    let error = null;
    let timer = null;
    let queue = Promise.resolve();
    let line = 0;                // zählt jeden Neubeginn des Verlaufs (anderer Stand, andere Welt, Lücke, Rückschritt)
    let done = false;
    let closing = null;
    let copied = null;           // Listeneintrag der Kopie, die install angelegt hat
    const watchers = new Set();
    const take = (next) => { const old = release; release = next; old?.(); };

    const lastRev = () => (pending.length ? pending[pending.length - 1].rev : w.rev);
    const status = () => ({ worldId: w?.worldId ?? null, rev: w ? lastRev() : null, pending: pending.length, error: error && { code: error.code, message: error.message, ...(error.reason ? { reason: error.reason } : {}) } });
    const notify = () => { const s = status(); for (const fn of watchers) { try { fn(s); } catch { /* Anzeige ist Sache der Oberfläche */ } } };
    const usable = () => { alive(); if (done) throw new StoreError('closed', 'Dieser Speicher ist geschlossen.'); };
    const need = () => { usable(); if (!w) throw new StoreError('no_world', 'Kein Stand vorhanden.'); return w; };
    const adopt = (g) => { line += 1; w = g.rec; snap = g.state; tail = g.tail; proofs = g.proofs; pending = []; };
    const addProof = (head) => { proofs = ordered(proofs, head); };
    /** Arbeit nacheinander ausführen; ein Fehler hält die Folge nicht an. */
    const enqueue = (job) => { const p = queue.then(job); queue = p.catch(() => {}); return p; };
    /** Schreibvorgang mit Fehlerstand: Erfolg löscht status().error, ein Fehler setzt es. */
    async function track(work) {
      try { const r = await work; error = null; return r; } catch (err) { error = err; notify(); throw err; }
    }
    /** Schreibtransaktion auf die eigene Welt, nur wenn stamp noch gilt. build(t, rec) ändert rec. */
    const commit = (build) => track(run(STORES, 'readwrite', async (t) => {
      const cur = await t.get('worlds', w.worldId);
      if (cur?.stamp !== w.stamp) throw conflict(w, cur);
      const rec = { ...w, actorId: mine };
      build(t, rec);
      rec.stamp = w.stamp + 1;
      await t.put('worlds', rec);
      return rec;
    }, 'Schreiben'));
    const putSnap = (t, head, state) => t.put('snapshots', { worldId: head.worldId, rev: head.rev, hash: head.hash, state });

    function schedule() {
      if (timer !== null || done) return;
      timer = setTimeout(() => { timer = null; enqueue(() => save()).catch(() => {}); }, flushEvery);
    }

    /**
     * Vorgemerktes schreiben, bei Bedarf mit Schnappschuss am Ende (snapshot: true oder compactAfter erreicht).
     * prepared = schon berechneter Stand am Ende des Vorgemerkten samt Kopf. Schreibt auch eine geänderte Figurenzuordnung.
     * Übernimmt das Vorgemerkte vor dem ersten await; was danach dazukommt, bleibt für den nächsten Durchgang.
     */
    async function save({ snapshot = false, prepared = null } = {}) {
      const batch = pending.slice();
      const after = tail.concat(batch);
      let next = prepared;
      if (!next && after.length && (snapshot || after.length >= compactAfter)) {
        const state = applyDeltas(snap, after);
        next = { state, head: await headFor(state) };
      }
      if (!batch.length && !next && mine === w.actorId) return;
      const at = now();
      w = await commit((t, rec) => {
        for (const d of batch) t.put('events', { worldId: rec.worldId, rev: d.rev, delta: d });
        if (batch.length) { rec.rev = batch[batch.length - 1].rev; rec.savedAt = at; }
        if (next) {
          putSnap(t, next.head, next.state);
          Object.assign(rec, { head: next.head, name: worldName(next.state), kept: [...rec.kept.filter((k) => !sameHead(k, next.head)), proof(next.head)] });
          prune(t, rec);
        }
      });
      pending.splice(0, batch.length);
      if (next) { snap = next.state; tail = []; addProof(next.head); } else tail.push(...batch);
      if (pending.length) schedule();
      notify();
    }

    /**
     * Schnappschuss auf dem eigenen Verlauf: schreibt das Vorgemerkte bis state.rev mit. Späteres bleibt vorgemerkt oder, wenn
     * ein eingereihter Durchgang es schon geschrieben hat, im Journal. Hat der den Kopf hinter state.rev verdichtet, kommt der
     * Stand nur als Schnappschuss und Beleg dazu, der Kopf geht nicht zurück.
     */
    async function extend(state, head) {
      const batch = pending.filter((d) => d.rev <= state.rev);
      const behind = w.head.rev > state.rev;
      w = await commit((t, rec) => {
        for (const d of batch) t.put('events', { worldId: rec.worldId, rev: d.rev, delta: d });
        rec.kept = [...rec.kept.filter((k) => !sameHead(k, head)), proof(head)].sort(byRev);
        putSnap(t, head, state);
        if (behind) return;
        Object.assign(rec, { head, name: worldName(state), savedAt: now(), rev: Math.max(rec.rev, state.rev) });
        prune(t, rec);
      });
      pending.splice(0, batch.length);
      if (behind) proofs = ordered([...proofs, head], w.head);
      else {
        snap = state;
        tail = tail.filter((d) => d.rev > state.rev);
        addProof(head);
      }
      if (pending.length) schedule();
      notify();
      return { ...head };
    }

    /** Liegt von dieser Welt ein Stand auf dem Gerät, der mit state verloren ginge, wird er zur Kopie. → dessen Weltdatensatz oder null */
    async function setAside(state, ancestors) {
      let old;
      try { old = await latest(state.worldId); } catch (err) { if (err?.code === 'no_world') return null; throw err; }
      const hash = await hashState(old.state);
      const known = [await headFor(state), ...ancestors].some((p) => sameHead(p, { rev: old.state.rev, hash }));
      if (!known && losesWork(old.state, state)) copied = await copyOf(old.state, old.rec.actorId);
      return old.rec;
    }

    /** Vollständigen Stand übernehmen (empfangen oder eine andere Welt): Verlauf = Kopf und Belege, Journal neu. */
    async function install(state, ancestors) {
      if (w && w.worldId !== state.worldId && pending.length) await save();
      const same = w?.worldId === state.worldId;
      const next = same ? null : await hold(state.worldId);
      let rec;
      try {
        const old = same ? null : await setAside(state, ancestors);
        rec = await track(writeWorld(state, { actorId: (was) => mine ?? was?.actorId ?? null, ancestors, replace: true, expect: same ? w : old }));
      } catch (err) { await next?.(); throw err; }
      if (next) take(next);
      adopt({ rec, state, tail: [], proofs: ordered(ancestors, rec.head) });
      mine = rec.actorId;
      notify();
      return { ...rec.head };
    }

    /** Ein gelesenes Weltpaket übernehmen und den Kopf an die letzte Revision legen. */
    async function settle(g) {
      adopt(g);
      if (mine === null) mine = g.rec.actorId;
      await save({ snapshot: true });
    }

    /** Stand an einer Revision dieses Verlaufs: vom nächstälteren gespeicherten Stand über das Journal, sonst null. */
    async function stateAt(rev) {
      if (rev >= w.head.rev) return applyDeltas(snap, tail.concat(pending).slice(0, rev - w.head.rev));
      const base = w.kept.filter((k) => k.rev >= w.from && k.rev <= rev).sort(byRev).pop();
      if (!base) return null;
      const id = w.worldId;
      const [rec, events] = await run(['snapshots', 'events'], 'readonly', (t) => Promise.all([
        t.get('snapshots', [id, base.rev, base.hash]),
        t.getAll('events', revs(id, base.rev + 1, rev)),
      ]), 'Lesen');
      if (!rec?.state || events.length !== rev - base.rev) return null;
      return applyDeltas(rec.state, events.map((e) => e.delta));
    }

    const api = {
      durable: true,
      head: () => (w ? { ...w.head } : null),
      actorId: () => mine,
      bind(actorId) {
        usable();
        mine = actorId;
        if (w) enqueue(() => save()).catch(() => {});
      },
      hash: (checkpoint) => hashState(checkpoint),
      peek: () => (snap ? clone(snap) : null),
      savedAt: () => w?.savedAt ?? null,

      async use(worldId) {
        usable();
        if (w) throw new StoreError('in_use', 'Dieser Speicher hält schon eine Welt.');
        return enqueue(async () => {
          const next = await hold(worldId);
          try {
            const g = await read(worldId);
            if (!g) { await next(); return null; }
            await settle(g);
          } catch (err) { if (w) take(next); else await next(); throw err; }
          take(next);
          return { ...w.head };
        });
      },

      async put(checkpoint) {
        usable();
        checkState(checkpoint, 'put');
        const state = clone(checkpoint);
        // Beim Aufruf entscheiden: Bis der Stand an der Reihe und sein Fingerabdruck gerechnet ist, kann Späteres eintreffen.
        const current = w && state.worldId === w.worldId && state.rev === lastRev();
        const since = line;
        return enqueue(async () => {
          if (!w || state.worldId !== w.worldId) return install(state, []);
          const head = await headFor(state);
          const last = lastRev();
          if (state.rev === last || (current && since === line)) return extend(state, head);
          w = await commit((t, rec) => {
            Object.assign(rec, { head, name: worldName(state), savedAt: now(), rev: state.rev });
            if (state.rev > last) {                                  // dahinter: Journal neu, Belege bleiben
              t.delete('events', allOf(rec.worldId));
              Object.assign(rec, { from: state.rev, kept: [...rec.kept, proof(head)] });
            } else {                                                 // davor: der ganze Verlauf beginnt neu
              t.delete('events', allOf(rec.worldId));
              t.delete('snapshots', allOf(rec.worldId));
              Object.assign(rec, { from: state.rev, kept: [proof(head)], confirmed: null });
            }
            putSnap(t, head, state);
            prune(t, rec);
          });
          if (state.rev < last) proofs = [];
          line += 1;
          pending = [];
          snap = state;
          tail = [];
          addProof(head);
          notify();
          return { ...head };
        });
      },

      async importState(checkpoint, { ancestors = [] } = {}) {
        usable();
        const state = checked(() => validate(checkpoint), 'Der empfangene Stand');
        const list = checkAncestors(ancestors);
        return enqueue(() => install(state, list));
      },

      aside() { const info = copied; copied = null; return info; },

      async exportState() { need(); return clone(snap); },

      append(delta) {
        const cur = need();
        if (!isObj(delta) || delta.worldId !== cur.worldId) throw new StoreError('wrong_world', 'Delta gehört zu einer anderen Welt.');
        const last = lastRev();
        if (delta.prevRev !== last || delta.rev !== last + 1) throw new StoreError('gap', `Delta ${delta.prevRev} → ${delta.rev} schließt nicht an Revision ${last} an.`);
        pending.push(clone(delta));
        schedule();
        notify();
      },

      flush() {
        try { need(); } catch (err) { return Promise.reject(err); }
        clearTimeout(timer);
        timer = null;
        return enqueue(() => save());
      },

      async importDeltas(deltas) {
        need();
        if (!Array.isArray(deltas)) throw new TypeError('importDeltas: Liste von Deltas erwartet');
        return enqueue(async () => {
          const from = lastRev();
          let rev = from;
          for (const d of deltas) {
            if (!isObj(d) || d.worldId !== w.worldId) throw new StoreError('wrong_world', 'Delta gehört zu einer anderen Welt.');
            if (d.prevRev !== rev || d.rev !== rev + 1) throw new StoreError('gap', `Delta ${d.prevRev} → ${d.rev} schließt nicht an Revision ${rev} an.`);
            rev = d.rev;
          }
          const copies = deltas.map(clone);
          const state = checked(() => validate(applyDeltas(snap, tail.concat(pending, copies))), 'Der Stand nach den empfangenen Deltas');
          const head = await headFor(state);
          if (lastRev() !== from) throw new StoreError('gap', 'Während des Einspielens wurde ein weiteres Delta vorgemerkt.');
          clearTimeout(timer);
          timer = null;
          pending.push(...copies);
          await save({ prepared: { state, head } });
          return { ...w.head };
        });
      },

      async ancestors(limit = 32) { need(); return proofs.slice(0, limit).map(proof); },

      async hashAt(rev) {
        const cur = need();
        if (!Number.isInteger(rev) || rev < 0 || rev > lastRev()) return null;
        const known = proofs.find((p) => p.rev === rev);
        if (known) return known.hash;
        if (rev < cur.from) return null;
        const state = await stateAt(rev);
        return state ? hashState(state) : null;
      },

      async deltas(from, to) {
        const cur = need();
        if (!Number.isInteger(from) || !Number.isInteger(to) || from < cur.from || from > to || to > lastRev()) return null;
        const start = cur.head.rev;
        let out;
        if (from >= start) {
          out = tail.concat(pending).slice(from - start, to - start);
        } else {
          const hi = Math.min(to, cur.rev);
          const events = await run('events', 'readonly', (t) => t.getAll('events', revs(cur.worldId, from + 1, hi)), 'Lesen');
          out = events.map((e) => e.delta).concat(pending.filter((d) => d.rev > hi && d.rev <= to));
        }
        if (out.length !== to - from || out.some((d, i) => d.rev !== from + 1 + i)) return null;
        return clone(out);
      },

      async confirm(head) {
        need();
        if (!proofs.some((p) => sameHead(p, head))) throw new StoreError('unknown_head', 'Dieser Kopf ist hier nicht belegt.');
        return enqueue(async () => {
          const confirmed = headOf(w.worldId, head.rev, head.hash);
          // Hat ein Durchgang den Stand seit dem put schon zum Beleg verdichtet, kommt er zurück: Er bleibt ab jetzt gespeichert.
          const state = w.kept.some((k) => sameHead(k, head)) ? null : await stateAt(head.rev);
          w = await commit((t, rec) => {
            rec.confirmed = confirmed;
            if (state) { putSnap(t, confirmed, state); rec.kept = [...rec.kept, proof(confirmed)].sort(byRev); }
          });
          notify();
        });
      },
      confirmed: () => (w?.confirmed ? { ...w.confirmed } : null),

      async backup() {
        need();
        return enqueue(async () => {
          await save();
          return backupOf(tail.length ? applyDeltas(snap, tail) : snap, mine);
        });
      },

      async liftedName() {
        const { worldId } = need();
        const base = backupBase(worldName(snap));
        return base === null ? null : freeName(base, PLAYED, await namesHere(worldId));
      },

      async fork({ name } = {}) {
        need();
        return enqueue(async () => {
          await save();
          return copyOf(tail.length ? applyDeltas(snap, tail) : snap, mine, name);
        });
      },

      status,
      watch(fn) { watchers.add(fn); return () => { watchers.delete(fn); }; },

      close() {
        if (closing) return closing;
        clearTimeout(timer);
        timer = null;
        const last = w && pending.length ? enqueue(() => save()) : queue;
        done = true;
        live.delete(self);
        closing = last.then(() => {}, () => {}).then(() => release?.());
        return closing;
      },
    };
    const self = { api, worldId: () => w?.worldId ?? null, lastRev: () => (w ? lastRev() : -1), close: () => api.close() };
    live.add(self);
    if (got) { adopt(got); mine = got.rec.actorId; }
    return { api, settle };
  }

  return {
    async list() {
      alive();
      const recs = await run('worlds', 'readonly', (t) => t.getAll('worlds'), 'Lesen');
      return recs.map(infoOf).sort((a, b) => b.savedAt - a.savedAt || (a.worldId < b.worldId ? -1 : a.worldId > b.worldId ? 1 : 0));
    },

    async create(checkpoint, { actorId = null } = {}) {
      alive();
      checkState(checkpoint, 'create');
      const state = clone(checkpoint);
      const release = await hold(state.worldId);
      let rec;
      try { rec = await writeWorld(state, { actorId: () => actorId }); } catch (err) { await release(); throw err; }
      return makeStore({ rec, state, tail: [], proofs: [proof(rec.head)] }, release).api;
    },

    async open(worldId) {
      alive();
      for (let attempt = 0; ; attempt += 1) {
        const release = await hold(worldId);
        let got;
        try { got = await read(worldId); } catch (err) { await release(); throw err; }
        if (!got) { await release(); return null; }
        const s = makeStore(null, release);
        try {
          await s.settle(got);
          return s.api;
        } catch (err) {
          await s.api.close();
          if (err?.code !== 'conflict' || attempt) throw err;        // ein anderes Fenster hat den Kopf gerade selbst nachgezogen
        }
      }
    },

    guest() { alive(); return makeStore(null).api; },

    async remove(worldId, { seen = null } = {}) {
      alive();
      return holding(worldId, () => run(STORES, 'readwrite', async (t) => {
        const old = await t.get('worlds', worldId);
        if (!old) return false;
        if (seen && !sameStand(old, seen)) throw changed();
        t.delete('worlds', worldId);
        t.delete('snapshots', allOf(worldId));
        t.delete('events', allOf(worldId));
        return true;
      }, 'Löschen'));
    },

    async copy(worldId, { name } = {}) {
      alive();
      const { rec, state } = await latest(worldId);
      return copyOf(state, rec.actorId, name);
    },

    async exportWorld(worldId) {
      alive();
      return encodeWorld((await latest(worldId)).state);
    },

    async inspect(text) {
      alive();
      const state = checked(() => decodeWorld(text, { validate }), 'Die Datei');
      const rec = await run('worlds', 'readonly', (t) => t.get('worlds', state.worldId), 'Lesen');
      let here = null;
      if (rec) {
        here = { ...infoOf(rec), day: null };
        // Eine Welt mit unvollständigem Stand lässt sich trotzdem ersetzen, nur ihr Tag fehlt dann.
        try { here.day = dayIn((await latest(state.worldId)).state); } catch (err) { if (err?.code !== 'no_world') throw err; }
      }
      return { worldId: state.worldId, name: worldName(state), rev: state.rev, day: dayIn(state), here };
    },

    async importWorld(text, { replace = false, copy = false, seen = null } = {}) {
      alive();
      const state = checked(() => decodeWorld(text, { validate }), 'Die Datei');
      if (copy) return copyOf(state, (await run('worlds', 'readonly', (t) => t.get('worlds', state.worldId), 'Lesen'))?.actorId ?? null);
      return infoOf(await holding(state.worldId, () => writeWorld(state, { actorId: (old) => old?.actorId ?? null, replace, seen })));
    },

    close() {
      closed = true;
      shut ??= Promise.all([...live].map((s) => s.close())).then(() => {});
      return shut;
    },
  };
}
