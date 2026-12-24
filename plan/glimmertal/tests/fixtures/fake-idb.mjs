// fake-idb.mjs — Ersatz für `indexedDB` in Node, gerade so viel, wie save/db.js benutzt. Damit läuft das echte db.js (openDb,
// openLasting, tx) über den Daten aus fake-db.mjs, und eine Prüfung kann die Verbindung trennen. Maßgeblich bleibt der Browser.
//
//   const idb = fakeIdb(data);  globalThis.indexedDB = idb;
//   idb.opens            so oft wurde geöffnet            idb.failOpen = 'UnknownError'   jedes Öffnen scheitert mit diesem Namen
//   idb.connections      offene Verbindungen
//   idb.lose()           der Browser trennt alle Verbindungen und feuert `close`
//   idb.lose({ silent }) getrennt, ohne dass `close` ankam: transaction() wirft InvalidStateError
//   idb.upgradeElsewhere() ein anderes Fenster hebt an: `versionchange` auf allen Verbindungen
//   idb.failCommit = 'QuotaExceededError'   jede Schreibtransaktion bricht beim Abschluss mit diesem Fehler ab

import { KEYS, cmp, isRange, keyOf } from './fake-db.mjs';

const named = (name) => Object.assign(new Error(`Ersatz: ${name}`), { name });
const later = () => new Promise((r) => { setImmediate(r); });

export function fakeIdb(data) {
  const live = new Set();

  function transaction(stores, mode) {
    const work = {};
    const jobs = [];
    let over = false;
    const t = {
      error: null, oncomplete: null, onabort: null,
      objectStore: (s) => Object.fromEntries(['get', 'getAll', 'getAllKeys', 'count', 'put', 'delete', 'clear'].map((op) => [op, (arg) => {
        if (over) throw named('TransactionInactiveError');
        const r = { result: undefined, error: null, onsuccess: null, onerror: null };
        jobs.push(() => { r.result = run(s, op, arg); r.onsuccess?.(); });
        return r;
      }])),
      abort: () => finish(null),
    };
    const rows = (s, q) => [...work[s].values()]
      .filter((v) => q === undefined || (isRange(q) ? cmp(q.lower, keyOf(s, v)) <= 0 && cmp(keyOf(s, v), q.upper) <= 0 : cmp(q, keyOf(s, v)) === 0))
      .sort((a, b) => cmp(keyOf(s, a), keyOf(s, b)));
    function run(s, op, arg) {
      if (op === 'get') return structuredClone(rows(s, arg)[0]);
      if (op === 'getAll') return structuredClone(rows(s, arg));
      if (op === 'getAllKeys') return rows(s, arg).map((v) => keyOf(s, v));
      if (op === 'count') return rows(s, arg).length;
      if (op === 'put') work[s].set(JSON.stringify(keyOf(s, arg)), structuredClone(arg));
      if (op === 'delete') for (const v of rows(s, arg)) work[s].delete(JSON.stringify(keyOf(s, v)));
      if (op === 'clear') work[s].clear();
      return undefined;
    }
    function finish(error, done = false) {
      if (over) return;
      over = true;
      t.error = error;
      setImmediate(() => (done ? t.oncomplete?.() : t.onabort?.()));
    }
    // Transaktionen laufen nacheinander, jede auf einer Kopie, und gelten nur mit `complete`.
    data.lock = data.lock.then(async () => {
      for (const s of [].concat(stores)) work[s] = new Map(data.stores[s]);
      await later();
      while (!over && jobs.length) { jobs.shift()(); await later(); }
      if (over) return;
      if (mode === 'readwrite' && idb.failCommit) { finish(named(idb.failCommit)); return; }
      if (mode === 'readwrite') Object.assign(data.stores, work);
      finish(null, true);
    });
    return t;
  }

  const idb = {
    opens: 0,
    failOpen: null,
    failCommit: null,
    open(name, version) {
      idb.opens += 1;
      const req = { result: null, error: null, onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null };
      setImmediate(() => {
        if (idb.failOpen) { req.error = named(idb.failOpen); req.onerror?.({ preventDefault() {} }); return; }
        const db = {
          name, version, objectStoreNames: Object.keys(KEYS).sort(), gone: false, onclose: null, onversionchange: null,
          transaction(stores, mode) { if (db.gone) throw named('InvalidStateError'); return transaction(stores, mode); },
          close() { db.gone = true; live.delete(db); },
        };
        live.add(db);
        req.result = db;
        req.onsuccess?.();
      });
      return req;
    },
    get connections() { return live.size; },
    lose({ silent = false } = {}) { for (const db of [...live]) { db.gone = true; live.delete(db); if (!silent) db.onclose?.(); } },
    upgradeElsewhere() { for (const db of [...live]) db.onversionchange?.({ oldVersion: db.version, newVersion: db.version + 1 }); },
  };
  return idb;
}
