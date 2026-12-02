// memory-store.mjs — Speicherersatz mit der Schnittstelle von save/world-store.js (technik.md 9.2). Hält alles im
// Arbeitsspeicher eines „Profils“ und dient 1N als Gegenstück, solange 1P nicht integriert ist. Dieselbe Prüfreihe
// (store-contract.mjs) läuft gegen diesen Ersatz und gegen den echten Speicher.
//
// createMemoryProfile() → profile                 ein Profil = ein Browserprofil; überlebt „Neustarts“ der Bibliothek
// createMemoryLibrary({ profile, applyDeltas, hashState, now? }) → library     Schnittstelle: technik.md 9.2
// StoreError { code }                              dieselben Kennungen wie save/world-store.js

const clone = (v) => JSON.parse(JSON.stringify(v));

export class StoreError extends Error {
  constructor(code, message) { super(message); this.name = 'StoreError'; this.code = code; }
}

export const createMemoryProfile = () => ({ worlds: new Map(), serial: 0 });

export function createMemoryLibrary({ profile, applyDeltas, hashState, now = () => Date.now() }) {
  if (!profile || typeof applyDeltas !== 'function' || typeof hashState !== 'function') throw new TypeError('createMemoryLibrary: profile, applyDeltas und hashState sind nötig');
  const nameOf = (state) => state?.records?.world?.info?.name || 'Glimmertal';
  let closed = false;
  const alive = () => { if (closed) throw new StoreError('closed', 'Die Bibliothek ist geschlossen.'); };
  const headOf = async (state) => ({ worldId: state.worldId, rev: state.rev, hash: await hashState(state) });

  // Weltdatensatz: { worldId, actorId, state (letzter Schnappschuss), head, snaps: [{ rev, hash }…] neueste zuerst,
  //                  states: Map(rev → Stand) aller Schnappschüsse, journal: Map(rev → delta), confirmed, savedAt }
  async function record(checkpoint, { actorId = null } = {}) {
    const state = clone(checkpoint);
    const head = await headOf(state);
    return { worldId: state.worldId, actorId, state, head, snaps: [{ rev: head.rev, hash: head.hash }], states: new Map([[state.rev, state]]), journal: new Map(), confirmed: null, savedAt: now() };
  }
  const lastRev = (w) => Math.max(w.head.rev, ...w.journal.keys());
  /** Stand an der letzten vorgemerkten Revision: Schnappschuss plus lückenloses Journal. */
  function latest(w, upTo = Infinity) {
    const run = [];
    for (let rev = w.state.rev + 1; rev <= upTo && w.journal.has(rev); rev++) run.push(w.journal.get(rev));
    return applyDeltas(w.state, run);
  }
  /** Schnappschuss an der letzten Revision ablegen (nach Neustart oder vor einer Übertragung). */
  async function settle(w) {
    const state = latest(w);
    if (state.rev === w.head.rev) return;
    w.state = state;
    w.states.set(state.rev, state);
    w.head = await headOf(state);
    w.snaps.unshift({ rev: w.head.rev, hash: w.head.hash });
    w.savedAt = now();
  }
  /** Stand an einer früheren Revision: vom nächstälteren Schnappschuss lückenlos über das Journal, sonst null. */
  function stateAt(w, rev) {
    let base = null;
    for (const r of w.states.keys()) if (r <= rev && (base === null || r > base)) base = r;
    if (base === null) return null;
    const run = [];
    for (let r = base + 1; r <= rev; r++) { const d = w.journal.get(r); if (!d) return null; run.push(d); }
    return applyDeltas(w.states.get(base), run);
  }
  const infoOf = (w) => ({ worldId: w.worldId, name: nameOf(w.state), head: { ...w.head }, rev: lastRev(w), confirmed: w.confirmed ? { ...w.confirmed } : null, savedAt: w.savedAt, actorId: w.actorId });
  /** Unabhängige Kopie unter neuer Welt-ID. */
  async function copyOf(src, name) {
    const state = latest(src);
    profile.serial += 1;
    state.worldId = `${src.worldId}-k${profile.serial}`;
    state.records = { ...state.records, world: { ...state.records?.world, info: { ...state.records?.world?.info, name: name || `${nameOf(src.state)} (Kopie)` } } };
    const w = await record(state, { actorId: src.actorId });
    profile.worlds.set(w.worldId, w);
    return infoOf(w);
  }

  function storeFor(initial) {
    let w = initial;                              // null beim Gast ohne Welt
    let mine = initial?.actorId ?? null;
    const need = () => { alive(); if (!w) throw new StoreError('no_world', 'Kein Stand vorhanden.'); return w; };
    async function install(checkpoint, ancestors) {
      const fresh = await record(checkpoint, { actorId: mine });
      const old = profile.worlds.get(fresh.worldId);
      if (old && mine === null) { mine = old.actorId; fresh.actorId = mine; }
      for (const a of ancestors) if (!fresh.snaps.some((s) => s.rev === a.rev && s.hash === a.hash)) fresh.snaps.push({ rev: a.rev, hash: a.hash });
      fresh.snaps.sort((a, b) => b.rev - a.rev);
      if (old?.confirmed && fresh.snaps.some((s) => s.rev === old.confirmed.rev && s.hash === old.confirmed.hash)) fresh.confirmed = old.confirmed;
      profile.worlds.set(fresh.worldId, fresh);
      w = fresh;
      return { ...w.head };
    }
    return {
      head: () => (w ? { ...w.head } : null),
      actorId: () => mine,
      bind(id) { mine = id; if (w) w.actorId = id; },
      hash: hashState,
      peek: () => (w ? clone(w.state) : null),
      async use(worldId) {
        alive();
        if (w) throw new StoreError('in_use', 'Dieser Speicher hält schon eine Welt.');
        const found = profile.worlds.get(worldId);
        if (!found) return null;
        await settle(found);
        w = found;
        if (mine === null) mine = found.actorId; else found.actorId = mine;
        return { ...w.head };
      },
      /**
       * Schnappschuss des eigenen Spiels ablegen. Liegt er am Ende des Journals, bleibt der Verlauf lückenlos. Liegt er dahinter,
       * entsteht eine Lücke (das Journal beginnt neu, die Vorgänger bleiben). Liegt er davor, beginnt der Verlauf mit ihm neu.
       */
      async put(checkpoint) {
        alive();
        if (!w || checkpoint.worldId !== w.worldId) return install(checkpoint, []);
        const state = clone(checkpoint);
        const head = await headOf(state);
        const last = lastRev(w);
        if (state.rev < last) { w.journal.clear(); w.snaps = []; w.states.clear(); w.confirmed = null; } else if (state.rev > last) w.journal.clear();
        w.state = state;
        w.states.set(state.rev, state);
        w.head = head;
        if (!w.snaps.some((s) => s.rev === head.rev && s.hash === head.hash)) w.snaps.unshift({ rev: head.rev, hash: head.hash });
        w.savedAt = now();
        return { ...head };
      },
      /**
       * Vollständig empfangenen Stand übernehmen. ancestors = Vorgängerbelege der Absenderin: sie werden zum Verlauf dieser
       * Welt, das Journal beginnt neu. Ein gemeinsam bestätigter Kopf bleibt, wenn er zu diesen Vorgängern gehört.
       */
      async importState(checkpoint, { ancestors = [] } = {}) { alive(); return install(checkpoint, ancestors); },
      async exportState() { return clone(need().state); },
      append(delta) {
        const cur = need();
        if (delta.worldId !== cur.worldId) throw new StoreError('wrong_world', 'Delta gehört zu einer anderen Welt.');
        if (delta.prevRev !== lastRev(cur) || delta.rev !== delta.prevRev + 1) throw new StoreError('gap', `Delta ${delta.prevRev} → ${delta.rev} schließt nicht an Revision ${lastRev(cur)} an.`);
        cur.journal.set(delta.rev, clone(delta));
      },
      async flush() { need().savedAt = now(); },
      /** Lückenlose Deltas einspielen und an ihrem Ende einen Schnappschuss ablegen. */
      async importDeltas(deltas) {
        const cur = need();
        let rev = lastRev(cur);
        for (const d of deltas) {
          if (d.worldId !== cur.worldId) throw new StoreError('wrong_world', 'Delta gehört zu einer anderen Welt.');
          if (d.prevRev !== rev || d.rev !== rev + 1) throw new StoreError('gap', `Delta ${d.prevRev} → ${d.rev} schließt nicht an Revision ${rev} an.`);
          rev = d.rev;
        }
        for (const d of deltas) cur.journal.set(d.rev, clone(d));
        await settle(cur);
        return { ...cur.head };
      },
      async ancestors(limit = 32) { return need().snaps.slice(0, limit).map((s) => ({ ...s })); },
      /** Fingerabdruck dieses Verlaufs an einer Revision, soweit er sich aus Schnappschuss und Journal bilden lässt, sonst null. */
      async hashAt(rev) {
        const cur = need();
        const known = cur.snaps.find((s) => s.rev === rev);
        if (known) return known.hash;
        if (!Number.isInteger(rev) || rev > lastRev(cur)) return null;
        const state = stateAt(cur, rev);
        return state ? hashState(state) : null;
      },
      /** Den eigenen Stand als unabhängige Welt mit neuer Kennung bewahren (vor dem Übernehmen eines abweichenden Stands). */
      async fork({ name } = {}) { return copyOf(need(), name); },
      async deltas(fromRev, toRev) {
        const cur = need();
        if (!(fromRev <= toRev)) return null;
        const out = [];
        for (let rev = fromRev + 1; rev <= toRev; rev++) { const d = cur.journal.get(rev); if (!d) return null; out.push(clone(d)); }
        return out;
      },
      async confirm(head) {
        const cur = need();
        if (!cur.snaps.some((s) => s.rev === head.rev && s.hash === head.hash)) throw new StoreError('unknown_head', 'Dieser Kopf ist hier nicht belegt.');
        cur.confirmed = { worldId: cur.worldId, rev: head.rev, hash: head.hash };
      },
      confirmed: () => (w?.confirmed ? { ...w.confirmed } : null),
      status: () => ({ worldId: w?.worldId ?? null, rev: w ? lastRev(w) : null, pending: 0, error: null }),
      close() {},
    };
  }

  return {
    async list() { alive(); return [...profile.worlds.values()].map(infoOf).sort((a, b) => b.savedAt - a.savedAt || a.worldId.localeCompare(b.worldId)); },
    async create(checkpoint, { actorId = null } = {}) {
      alive();
      if (profile.worlds.has(checkpoint.worldId)) throw new StoreError('exists', 'Diese Welt gibt es hier schon.');
      const w = await record(checkpoint, { actorId });
      profile.worlds.set(w.worldId, w);
      return storeFor(w);
    },
    async open(worldId) {
      alive();
      const w = profile.worlds.get(worldId);
      if (!w) return null;
      await settle(w);
      return storeFor(w);
    },
    guest() { alive(); return storeFor(null); },
    async remove(worldId) { alive(); return profile.worlds.delete(worldId); },
    /** Unabhängige Kopie unter neuer Welt-ID. */
    async copy(worldId, { name } = {}) {
      alive();
      const src = profile.worlds.get(worldId);
      if (!src) throw new StoreError('no_world', 'Diese Welt gibt es hier nicht.');
      return copyOf(src, name);
    },
    async exportWorld(worldId) {
      alive();
      const w = profile.worlds.get(worldId);
      if (!w) throw new StoreError('no_world', 'Diese Welt gibt es hier nicht.');
      return JSON.stringify(latest(w));
    },
    async importWorld(text, { replace = false } = {}) {
      alive();
      let state;
      try { state = JSON.parse(text); } catch { throw new StoreError('invalid_file', 'Die Datei ist keine Glimmertal-Welt.'); }
      if (!state || typeof state.worldId !== 'string' || !Number.isInteger(state.rev)) throw new StoreError('invalid_file', 'Die Datei ist keine Glimmertal-Welt.');
      if (profile.worlds.has(state.worldId) && !replace) throw new StoreError('exists', 'Diese Welt gibt es hier schon.');
      const w = await record(state, { actorId: profile.worlds.get(state.worldId)?.actorId ?? null });
      profile.worlds.set(w.worldId, w);
      return infoOf(w);
    },
    close() { closed = true; },
  };
}
