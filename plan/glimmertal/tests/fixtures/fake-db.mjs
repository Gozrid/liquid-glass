// fake-db.mjs — Ersatz-Datenbank für Node mit der tx-Schnittstelle aus save/db.js, Fassung 2 (worlds, snapshots, events,
// drafts). Schlüsselvergleich wie IndexedDB (Zahl < Text < Liste, Listen elementweise), IDBKeyRange.bound, Transaktionen
// laufen nacheinander auf einer Kopie und gelten nur bei Erfolg. Zwei fakeDb(data) auf denselben Daten sind zwei Verbindungen.
// Fassung von unit/1p.test.mjs, ergänzt um drafts, clear und einen Störhaken für Abbruchprüfungen (1B).
//
//   const data = fakeData();  const db = fakeDb(data, { fail? })
//   fail(store, op) → true lässt diese Anfrage scheitern; die Transaktion wird verworfen (GlimmerDbError 'aborted').

const rank = (v) => (Array.isArray(v) ? 3 : typeof v === 'string' ? 2 : 1);
export function cmp(a, b) {
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (Array.isArray(a)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; }
    return a.length - b.length;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}
globalThis.IDBKeyRange ??= { bound: (lower, upper) => ({ lower, upper }) };
export const isRange = (q) => q && typeof q === 'object' && !Array.isArray(q) && 'lower' in q;
export const KEYS = { worlds: 'worldId', snapshots: ['worldId', 'rev', 'hash'], events: ['worldId', 'rev'], drafts: 'placeId' };
export const keyOf = (store, v) => (Array.isArray(KEYS[store]) ? KEYS[store].map((k) => v[k]) : v[KEYS[store]]);
const dbError = (code, message) => Object.assign(new Error(message), { name: 'GlimmerDbError', code });

export const fakeData = () => ({ stores: Object.fromEntries(Object.keys(KEYS).map((s) => [s, new Map()])), lock: Promise.resolve() });

/** Alle Datensätze in Schlüsselreihenfolge, als Text: zum Vergleich „bytegleich“. */
export const dump = (data) => JSON.stringify(Object.fromEntries(Object.entries(data.stores).map(([s, m]) => [s, [...m.values()].sort((a, b) => cmp(keyOf(s, a), keyOf(s, b)))])));

export function fakeDb(data, { fail = () => false } = {}) {
  return {
    version: 2,
    stores: Object.keys(KEYS).sort(),
    tx(stores, mode, fn) {
      const run = async () => {
        const work = Object.fromEntries(Object.entries(data.stores).map(([s, m]) => [s, new Map(m)]));
        let aborted = false;
        const match = (s, q) => [...work[s].values()]
          .filter((v) => q === undefined || (isRange(q) ? cmp(q.lower, keyOf(s, v)) <= 0 && cmp(keyOf(s, v), q.upper) <= 0 : cmp(q, keyOf(s, v)) === 0))
          .sort((a, b) => cmp(keyOf(s, a), keyOf(s, b)));
        const writable = () => { if (mode !== 'readwrite') throw dbError('bad_request', 'readonly'); };
        const check = (s, op) => { if (fail(s, op)) { aborted = true; throw dbError('aborted', `${op} auf „${s}“ gescheitert, Transaktion abgebrochen, nichts übernommen`); } };
        const t = {
          get: async (s, k) => { check(s, 'get'); return structuredClone(work[s].get(JSON.stringify(k))); },
          getAll: async (s, q) => { check(s, 'getAll'); return structuredClone(match(s, q)); },
          getAllKeys: async (s, q) => match(s, q).map((v) => keyOf(s, v)),
          count: async (s, q) => match(s, q).length,
          put: async (s, v) => { writable(); check(s, 'put'); work[s].set(JSON.stringify(keyOf(s, v)), structuredClone(v)); },
          delete: async (s, q) => { writable(); for (const v of match(s, q)) work[s].delete(JSON.stringify(keyOf(s, v))); },
          clear: async (s) => { writable(); check(s, 'clear'); work[s].clear(); },
          abort: () => { aborted = true; },
        };
        const out = await fn(t);
        if (aborted) throw dbError('aborted', 'Transaktion abgebrochen, nichts übernommen');
        if (mode === 'readwrite') Object.assign(data.stores, work);
        return out;
      };
      const p = data.lock.then(run);
      data.lock = p.catch(() => {});
      return p;
    },
    close() {},
  };
}
