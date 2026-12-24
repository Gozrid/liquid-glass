// db.js — Glimmertal: eigene IndexedDB `fableos-glimmer` öffnen, Schema anheben, abgeschlossene Transaktionen. Eigentümer: P.
// Kennt keine Fachdaten (die liegen in drafts.js, ab Phase 1 in world-store.js). Keine Importe, nur Browser-IndexedDB.
//
// openDb({ name = 'fableos-glimmer', upgrades = UPGRADES, blockedWait = 3000, onVersionChange } = {})
//   → Promise<{ name, version, stores, closed, tx(stores, mode, fn, { durability }) → Promise, close() }>
//   Schemafassung = upgrades.length. UPGRADES[v] hebt von Fassung v auf v+1 an – nur anhängen, nie ändern.
//   Fassung 1: `drafts` (Schlüssel placeId).
//   Fassung 2: `worlds` (Schlüssel worldId), `snapshots` (Schlüssel [worldId, rev, hash]), `events` (Schlüssel
//   [worldId, rev]), ohne Indizes. Datensätze und Bereiche je Welt beschreibt world-store.js.
//
// openLasting({ …wie openDb }) → Promise<Objekt mit derselben Schnittstelle>
//   Wartet auf das erste openDb und wirft dessen Fehler. Trennt danach der Browser die Verbindung oder hebt ein anderes Fenster
//   die Fassung an, öffnet der nächste tx einmal neu und wiederholt den Vorgang einmal: Bei `connection_lost` und
//   `version_change` hat die Transaktion nicht begonnen, doppelt geschrieben wird also nie. Gleichzeitige Aufrufe teilen sich
//   das Öffnen. Scheitert es, geht sein Fehler hinaus, der nächste tx versucht es wieder. Nach close() öffnet nichts mehr neu.
//
// tx(stores, mode, fn): fn(t) läuft in einer Transaktion über stores (Name oder Liste), mode 'readonly' | 'readwrite'.
//   Löst erst nach `complete` auf, mit dem Rückgabewert von fn. Wirft fn, scheitert eine Anfrage oder ruft fn t.abort(),
//   wird nichts übernommen und das Promise scheitert (mit dem Fehler von fn bzw. GlimmerDbError 'aborted').
//   t = { get, getAll, getAllKeys, count, put, add, delete, clear }  je (store, …Argumente wie IDBObjectStore) → Promise
//       t.store(name) → IDBObjectStore · t.abort() · t.raw (IDBTransaction)
//   fn darf async sein, aber nur auf Anfragen dieser Transaktion warten. Wer auf Fremdes wartet (Zeitgeber, Netz), findet
//   die Transaktion beendet vor: Fehler 'tx_inactive'. Schreibende Transaktionen laufen mit durability 'strict'.
//
// close() ist mehrfach aufrufbar. Öffnet ein anderes Fenster eine neuere Fassung, schließt sich die Verbindung selbst
// (onVersionChange({ oldVersion, newVersion }) meldet es), weitere tx scheitern mit 'version_change'.
//
// Fehler: GlimmerDbError { name: 'GlimmerDbError', code, message, cause }. code:
//   unavailable     kein IndexedDB (gesperrt, privater Modus)      blocked       ein anderes Fenster hält die alte Fassung offen
//   too_new         die Datenbank ist neuer als diese App          upgrade_failed  ein Upgrade-Schritt ist gescheitert
//   open_failed     sonstiger Fehler beim Öffnen                   closed        close() wurde aufgerufen
//   version_change  anderes Fenster hebt die Fassung an            connection_lost  Browser hat die Verbindung beendet
//   aborted         Transaktion abgebrochen, nichts übernommen     tx_inactive   fn hat auf Fremdes gewartet
//   bad_request     unzulässiger Aufruf (Speichername, Modus, Schlüssel)

export const DB_NAME = 'fableos-glimmer';

/** Schema-Schritte: Index v hebt von Fassung v auf v+1. (db, upgradeTransaction) – bestehende Schritte nie ändern. */
export const UPGRADES = Object.freeze([
  // Fassung 1 · Editorablage (0C-P)
  (db) => { db.createObjectStore('drafts', { keyPath: 'placeId' }); },
  // Fassung 2 · Weltspeicher (1P)
  (db) => {
    db.createObjectStore('worlds', { keyPath: 'worldId' });
    db.createObjectStore('snapshots', { keyPath: ['worldId', 'rev', 'hash'] });
    db.createObjectStore('events', { keyPath: ['worldId', 'rev'] });
  },
]);

export class GlimmerDbError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'GlimmerDbError';
    this.code = code;
  }
}

const noop = () => {};
const what = (err) => (err ? `${err.name}${err.message ? `: ${err.message}` : ''}` : 'ohne Angabe');

const STATE = {
  closed: 'Die Datenbank ist geschlossen.',
  version_change: 'Ein anderes Fenster hat die Glimmertal-Datenbank auf eine neuere Fassung umgestellt. Bitte Glimmertal neu öffnen.',
  connection_lost: 'Der Browser hat die Verbindung zur Glimmertal-Datenbank beendet (Speicher gelöscht oder nicht verfügbar).',
};

export function openDb({ name = DB_NAME, upgrades = UPGRADES, blockedWait = 3000, onVersionChange = null } = {}) {
  return new Promise((resolve, reject) => {
    const idb = globalThis.indexedDB;
    if (!idb) {
      reject(new GlimmerDbError('unavailable', 'IndexedDB steht hier nicht zur Verfügung (gesperrt oder privater Modus). Entwürfe und Welten lassen sich nicht sichern.'));
      return;
    }
    if (!Array.isArray(upgrades) || !upgrades.length || !upgrades.every((f) => typeof f === 'function')) {
      reject(new GlimmerDbError('bad_request', 'upgrades muss eine nicht leere Liste von Funktionen sein.'));
      return;
    }
    const version = upgrades.length;
    let req;
    try { req = idb.open(name, version); } catch (err) {
      reject(new GlimmerDbError('unavailable', `IndexedDB lässt sich nicht öffnen (${what(err)}).`, { cause: err }));
      return;
    }
    let gaveUp = false;
    let timer = null;
    let upgradeErr = null;
    req.onupgradeneeded = (e) => {
      const db = req.result;
      const t = req.transaction;
      try {
        for (let v = e.oldVersion; v < version; v += 1) upgrades[v](db, t);
      } catch (err) {
        upgradeErr = err;
        try { t.abort(); } catch { /* schon beendet */ }
      }
    };
    // Ein anderes Fenster hält die alte Fassung offen. Kurz warten – es schließt sich meist auf `versionchange` hin.
    req.onblocked = () => {
      if (timer !== null || gaveUp) return;
      timer = setTimeout(() => {
        gaveUp = true;
        reject(new GlimmerDbError('blocked', 'Glimmertal ist in einem anderen Fenster noch mit einer älteren Fassung geöffnet. Bitte dort schließen und erneut versuchen.'));
      }, Math.max(0, blockedWait));
    };
    req.onsuccess = () => {
      clearTimeout(timer);
      const db = req.result;
      if (gaveUp) { db.close(); return; } // spät doch geöffnet: niemand wartet mehr darauf
      resolve(wrap(db, name, onVersionChange));
    };
    req.onerror = (e) => {
      clearTimeout(timer);
      e.preventDefault();
      if (gaveUp) return;
      const err = req.error;
      if (upgradeErr) reject(new GlimmerDbError('upgrade_failed', `Die Glimmertal-Datenbank ließ sich nicht auf Fassung ${version} anheben (${what(upgradeErr)}). Der bisherige Stand bleibt erhalten.`, { cause: upgradeErr }));
      else if (err?.name === 'VersionError') reject(new GlimmerDbError('too_new', `Die gespeicherten Glimmertal-Daten stammen von einer neueren Fassung (diese App kennt Fassung ${version}). Bitte Glimmertal aktualisieren.`, { cause: err }));
      else reject(new GlimmerDbError('open_failed', `Die Glimmertal-Datenbank ließ sich nicht öffnen (${what(err)}).`, { cause: err }));
    };
  });
}

/** Fehler, bei denen die Transaktion nicht begonnen hat und eine neue Verbindung hilft. */
const LOST = ['connection_lost', 'version_change'];

export async function openLasting(options = {}) {
  let db = await openDb(options);
  let opening = null;            // laufendes Öffnen, das sich alle Wartenden teilen
  let ended = false;             // eigenes close()
  const over = () => new GlimmerDbError('closed', STATE.closed);
  /** Ersetzt die getrennte Verbindung `old`. Hat das inzwischen ein anderer Aufruf getan, gilt dessen Verbindung. */
  function renew(old) {
    if (db !== old) return null;
    opening ??= openDb(options).then((next) => {
      if (ended) { next.close(); throw over(); }
      db = next;
    }).finally(() => { opening = null; });
    return opening;
  }
  return {
    name: db.name,
    get version() { return db.version; },
    get stores() { return db.stores; },
    get closed() { return ended ? 'closed' : db.closed; },
    async tx(...args) {
      if (ended) throw over();
      const used = db;
      try { return await used.tx(...args); } catch (err) {
        if (ended || !(err instanceof GlimmerDbError) || !LOST.includes(err.code)) throw err;
      }
      await renew(used);
      return db.tx(...args);
    },
    close() { ended = true; db.close(); },
  };
}

function wrap(db, name, onVersionChange) {
  let state = null; // null = offen, sonst Schlüssel aus STATE
  const shut = (code) => {
    if (state) return;
    state = code;
    try { db.close(); } catch { /* schon zu */ }
  };
  db.onversionchange = (e) => {
    shut('version_change');
    try { onVersionChange?.({ oldVersion: e.oldVersion, newVersion: e.newVersion }); } catch { /* Meldung ist Sache der Oberfläche */ }
  };
  db.onclose = () => shut('connection_lost');

  const lost = () => Promise.reject(new GlimmerDbError(state, STATE[state]));
  function tx(stores, mode, fn, { durability = 'strict' } = {}) {
    if (state) return lost();
    if (typeof fn !== 'function') return Promise.reject(new GlimmerDbError('bad_request', 'tx braucht eine Funktion.'));
    let t;
    try {
      t = mode === 'readwrite' ? db.transaction(stores, mode, { durability }) : db.transaction(stores, mode);
    } catch (err) {
      if (err?.name === 'InvalidStateError') { shut('connection_lost'); return lost(); }   // getrennt, ohne dass `close` ankam
      return Promise.reject(new GlimmerDbError('bad_request', `Transaktion über ${JSON.stringify(stores)} (${mode}) ist nicht möglich (${what(err)}).`, { cause: err }));
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      let ended = false;     // complete oder abort ist eingetreten
      let failure = null;    // erster Fehler: aus fn oder aus einer Anfrage
      let result;
      let returned = false;  // fn hat erfolgreich geliefert
      const settle = (err, value) => {
        if (settled) return;
        settled = true;
        if (err) reject(err); else resolve(value);
      };
      const fail = (err) => {
        failure ??= err;
        if (!ended) { try { t.abort(); } catch { /* schon beendet */ } }
      };
      t.oncomplete = () => {
        ended = true;
        if (returned) settle(null, result);
        else settle(new GlimmerDbError('tx_inactive', 'Die Transaktion wurde beendet, bevor fn fertig war: fn hat auf etwas außerhalb der Transaktion gewartet. Bis dahin gestellte Anfragen sind übernommen.'));
      };
      t.onabort = () => {
        ended = true;
        // Am vollen Speicher scheitern offene Anfragen vorab mit AbortError. Den Grund nennt erst die Transaktion.
        const first = t.error?.name === 'QuotaExceededError' ? null : failure;
        settle(first || new GlimmerDbError('aborted', `Transaktion abgebrochen, nichts übernommen (${t.error ? what(t.error) : 'auf Wunsch'}).`, { cause: t.error || undefined }));
      };

      const request = (store, op, args) => {
        let r;
        try { r = t.objectStore(store)[op](...args); } catch (err) {
          const code = err?.name === 'TransactionInactiveError' ? 'tx_inactive' : 'bad_request';
          const e = new GlimmerDbError(code, `${op} auf „${store}“ ist nicht möglich (${what(err)}).`, { cause: err });
          if (code === 'bad_request') fail(e); // die ganze Transaktion verwerfen, auch wenn fn den Fehler schluckt
          const p = Promise.reject(e);
          p.catch(noop);
          return p;
        }
        const p = new Promise((res, rej) => {
          r.onsuccess = () => res(r.result);
          r.onerror = () => {
            const e = new GlimmerDbError('aborted', `${op} auf „${store}“ gescheitert, Transaktion abgebrochen, nichts übernommen (${what(r.error)}).`, { cause: r.error });
            failure ??= e;
            rej(e);
          };
        });
        p.catch(noop); // eine nicht abgewartete Anfrage soll keine unbehandelte Ablehnung erzeugen
        return p;
      };
      const op = (name) => (store, ...args) => request(store, name, args);
      const api = {
        get: op('get'), getAll: op('getAll'), getAllKeys: op('getAllKeys'), count: op('count'),
        put: op('put'), add: op('add'), delete: op('delete'), clear: op('clear'),
        store: (s) => t.objectStore(s),
        abort: () => { if (!ended) { try { t.abort(); } catch { /* schon beendet */ } } },
        raw: t,
      };

      let out;
      try { out = fn(api); } catch (err) { fail(err); return; }
      Promise.resolve(out).then(
        (value) => { result = value; returned = true; },
        (err) => { if (ended) settle(err); else fail(err); },
      );
    });
  }

  return {
    name,
    version: db.version,
    stores: [...db.objectStoreNames],
    get closed() { return state; },
    tx,
    close() { shut('closed'); },
  };
}
