# 0C-P · Editorablage · Lauf 2026-12-02-02

**Paket:** 0C-P (P) · **Basis:** `glimmer/0c-p` bei `ed95f76` · **Arbeitskopie:** `plan/glimmertal/.lokal/worktrees/0c-p` · **Server:** `http://127.0.0.1:8006` · **Ergebnis:** Ortsentwürfe lassen sich in der eigenen IndexedDB `fableos-glimmer` atomar unter ihrer Orts-ID ersetzen, lesen, auflisten und löschen. Das Prüftor besteht mit 64 von 64 Browserprüfungen und 5 von 5 reinen Prüfungen.

## Geänderte und neue Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/save/db.js` | Datenbank öffnen, Schema-Fassungen, abgeschlossene Transaktionen, benannte Fehler. Keine Importe. |
| `assets/js/os/store/apps/glimmer/save/drafts.js` | Entwürfe des Baumeisters über `db.tx`. Keine Importe, `validatePlace` und `blocks` kommen als Parameter. |
| `plan/glimmertal/tests/browser/0c-p.mjs` | Prüftor im Browser (Teile A, B, C, siehe unten). |
| `plan/glimmertal/tests/browser/pages/0c-p.html` | Testseite. Lädt beide Module über relative Pfade, enthält den Ersatz für `validatePlace`. |
| `plan/glimmertal/tests/unit/0c-p.test.mjs` | Reine Prüfungen in Node: Laden ohne DOM, `drafts.js` gegen eine Ersatz-Datenbank. |
| `plan/glimmertal/berichte/0c-p/2026-12-02-01/`, `…-02/` | Laufprotokolle und dieser Bericht. |

**`parts`-Pfade** (relativ zu `store/apps/`): `glimmer/save/db.js`, `glimmer/save/drafts.js`.

## Exporte

```text
save/db.js
  DB_NAME = 'fableos-glimmer'
  UPGRADES                    eingefrorene Liste; UPGRADES[v](db, upgradeTx) hebt Fassung v auf v+1. Nur anhängen.
  class GlimmerDbError extends Error { name: 'GlimmerDbError', code, message, cause }
  openDb({ name = 'fableos-glimmer', upgrades = UPGRADES, blockedWait = 3000, onVersionChange = null } = {})
    → Promise<{ name, version, stores: [String…], closed: null | code, tx(stores, mode, fn, { durability = 'strict' } = {}) → Promise, close() }>

  tx(stores, mode, fn)        stores: Name oder Liste · mode: 'readonly' | 'readwrite'
    fn(t) mit t = { get, getAll, getAllKeys, count, put, add, delete, clear }   je (store, …Argumente wie IDBObjectStore) → Promise
              t.store(name) → IDBObjectStore · t.abort() · t.raw (IDBTransaction)
    löst nach `complete` mit dem Rückgabewert von fn (fn darf async sein)
    fn wirft / lehnt ab          → Abbruch, Promise scheitert mit genau diesem Fehler
    Anfrage scheitert            → Abbruch, GlimmerDbError 'aborted' (cause = DOMException, z. B. ConstraintError, QuotaExceededError)
    t.abort()                    → GlimmerDbError 'aborted'
    unzulässiger Aufruf          → GlimmerDbError 'bad_request' und Abbruch, auch wenn fn den Fehler schluckt
    fn wartet auf Fremdes        → GlimmerDbError 'tx_inactive'

save/drafts.js
  class DraftError extends Error { name: 'DraftError', code, placeId, field, reason, cause }
  createDrafts({ db, validatePlace, blocks }) → {
    putDraft(place)      → Promise<{ placeId, savedAt }>     erst validatePlace, dann put in einer Transaktion; löst nach complete
    loadDraft(placeId)   → Promise<PlaceV1 | null>           geprüfte, unabhängige Kopie
    listDrafts()         → Promise<[{ placeId, savedAt }…]>   nach placeId sortiert, ohne Prüfung der Inhalte
    deleteDraft(placeId) → Promise<boolean>                  true, wenn etwas entfernt wurde; löscht auch ungültige Entwürfe
  }
```

Fehlerkennungen. `GlimmerDbError.code`: `unavailable` (kein IndexedDB), `blocked` (ein anderes Fenster hält die alte Fassung länger als `blockedWait` offen), `too_new` (Datenbank neuer als die App), `upgrade_failed` (ein Upgrade-Schritt warf, der alte Stand bleibt), `open_failed`, `closed` (nach `close()`), `version_change` (ein anderes Fenster hat die Fassung angehoben, die eigene Verbindung hat sich geschlossen), `connection_lost` (der Browser hat die Verbindung beendet), `aborted`, `tx_inactive`, `bad_request`. `DraftError.code`: `invalid_place` (putDraft, bisheriger Entwurf bleibt), `invalid_draft` (loadDraft, Datensatz bleibt unverändert liegen), `bad_id`. Die Meldungstexte sind deutsch und für die Oberfläche lesbar. `field` und `reason` stammen unverändert aus dem Fehler von `validatePlace`.

Zusätze zu technik.md 8.8 (Namen und Formen dort bleiben gültig): die Optionen `upgrades`, `blockedWait`, `onVersionChange`, das vierte Argument von `tx`, die Felder `name`, `version`, `stores`, `closed` sowie die Exporte `DB_NAME`, `UPGRADES`, `GlimmerDbError`, `DraftError`.

## Schema der Datenbank `fableos-glimmer`

| Fassung | Speicher | Schlüssel | Datensatz |
| --- | --- | --- | --- |
| 1 (0C-P) | `drafts` | `keyPath: 'placeId'` | `{ placeId, savedAt: ms seit 1970, place: PlaceV1 }`. `place` ist die normalisierte Kopie aus `validatePlace`. |
| 2 (vorgesehen für 1P) | `worlds`, `snapshots`, `events` | Sache von 1P | 1P hängt `UPGRADES[1]` an. Fassung 1 bleibt unberührt. |

Das Upgrade läuft von `oldVersion` bis `upgrades.length` schrittweise. Ein frisches Profil durchläuft alle Schritte, ein Profil mit Fassung 1 nur die neuen. Die Prüfung A8 hängt testweise eine Fassung 2 mit genau diesen drei Speichern an. Der Entwurf aus Fassung 1 bleibt dabei ladbar. Ein werfender Upgrade-Schritt bricht die Versionsumstellung ab, die Datenbank bleibt auf der alten Fassung. Schreibende Transaktionen laufen mit `durability: 'strict'`. „Gesichert“ bedeutet damit: auf den Datenträger geschrieben.

## Prüfungen

Umgebung: macOS (Darwin 27.2.0), Node 26.13.1, Playwright 1.65.1 mit Chromium-Build 1255, ohne Fenster, stumm (`lib.mjs`). Der Server für die Arbeitskopie lief bereits und wurde nicht angefasst.

```sh
cd plan/glimmertal/.lokal/worktrees/0c-p
export GLIMMER_ROOT=$PWD GLIMMER_URL=http://127.0.0.1:8006
node --test plan/glimmertal/tests/unit/0c-p.test.mjs
node plan/glimmertal/tests/browser/0c-p.mjs
```

| Prüfung | Ergebnis |
| --- | --- |
| `unit/0c-p.test.mjs` | 5 von 5 bestanden. [Ausgabe](unit.txt) |
| `browser/0c-p.mjs` | 64 von 64 bestanden, keine unerwarteten Konsolenmeldungen. [Protokoll](protokoll.txt) |
| `unit/0a.test.mjs` | 5 von 6. Der `parts`-Vergleich schlägt wie angekündigt fehl, weil die zwei neuen Dateien noch nicht im Katalog stehen. |

Inhalt des Browserlaufs. Der Ersatz für `validatePlace` auf der Testseite prüft Format, Orts-ID und Palette, liefert `structuredClone` und wirft mit `field` und `reason`.

- **A1 Speichern, schließen, neu öffnen.** Fassung 1 mit `drafts`. `loadDraft` gibt ohne Entwurf `null` zurück. `putDraft(test.edge)`, danach `close()` zweimal. `tx` und `loadDraft` scheitern danach mit `closed`. Nach dem Neuöffnen ist der Entwurf gleich dem Prüfort. Eine veränderte geladene Kopie wirkt nicht auf den nächsten Ladevorgang. `listDrafts` nennt Orts-ID und Zeitpunkt.
- **A2 Ersetzen.** Die geänderte Fassung (Steinzelle, versetzter Eingang) wird geladen. Es gibt weiterhin einen Eintrag, jetzt mit neuerem Zeitpunkt.
- **A3 Abbruch beim Ersetzen.** Eine db-Hülle führt dieselbe Transaktion von `putDraft` aus und bricht nach dem Schreiben ab. Das geschieht auf drei Arten: `fn` wirft, `t.abort()` oder eine gescheiterte Anfrage (`add` auf einen vorhandenen Schlüssel ergibt `ConstraintError`). Innerhalb der Transaktion war die neue Fassung sichtbar. In allen drei Fällen scheitert `putDraft`, die vorherige Fassung ist ladbar und der Zeitpunkt ist unverändert.
- **A4 Ungültiger Ort.** Diese Fälle werden mit `invalid_place` samt `field` und `reason` abgelehnt: ein unbekannter Block, eine Palette ohne Luft vorn, Format 2, eine ungültige Orts-ID und `null`. Der bisherige Entwurf bleibt.
- **A5 Ungültig gewordener Entwurf.** Ein Datensatz mit unbekanntem Block und ein Datensatz unter fremder Orts-ID ergeben beim Laden `invalid_draft`. Beide liegen danach unverändert in der Datenbank. `listDrafts` nennt sie, `deleteDraft` entfernt sie.
- **A6 Zwei Entwürfe.** Beide werden gelistet (nach Orts-ID sortiert) und unabhängig geladen. `deleteDraft` liefert `true`, beim zweiten Mal `false`, danach `null`. Der andere Entwurf bleibt. Eine unbekannte ID ergibt `null`, eine leere oder falsche ID `bad_id`.
- **A7 Transaktionsregeln.** Geprüft sind Rückgabewert nach `complete`, `fn` wirft asynchron oder synchron, ein ungültiger Schlüssel, den `fn` schluckt (die Transaktion wird trotzdem verworfen), Warten auf einen Zeitgeber (`tx_inactive`), ein unbekannter Speicher und Schreiben in `readonly`. Keine der abgebrochenen Transaktionen hat etwas übernommen.
- **A8 Schema.** Nach einem gescheiterten Upgrade bleibt Fassung 1 samt Entwurf erhalten. Fassung 2 wird angehängt. Danach meldet die alte App `too_new`. Eine leere Upgrade-Liste ergibt `bad_request`.
- **A9 Fremde Fenster.** `versionchange`: Die alte Verbindung schließt sich selbst, `onVersionChange` meldet `{ oldVersion: 1, newVersion: 2 }`, und ihr `tx` ergibt `version_change`. Hält eine fremde Verbindung die Fassung offen, endet das Öffnen nach 300 ms Wartezeit mit `blocked`. Nach deren Schließen öffnet Fassung 2 regulär. Ohne IndexedDB ergibt sich `unavailable`.
- **B Neustart.** Das dauerhafte Profil `.lokal/profile/0c-p` wurde frisch angelegt, der Entwurf gesichert und der Browser geschlossen (Prozessende). Nach dem erneuten Öffnen desselben Profils ist der Entwurf gleich und hat denselben Zeitpunkt.
- **C Zwei Seiten im selben Profil.** Beide Seiten halten eine offene Verbindung und lesen denselben Stand. Seite 1 schreibt, Seite 2 lädt danach die neue Fassung mit dem Zeitpunkt von Seite 1. Dasselbe gilt umgekehrt. Beide Verbindungen bleiben dabei offen.

Der Vorlauf `2026-12-02-01` hatte dieselben 64 bestandenen Prüfungen. Er zählte aber zwei unerwartete Konsolenmeldungen, beide ein 404 für `favicon.ico` der Testseite. Die Testseite trägt seitdem ein leeres Symbol. [Protokoll des Vorlaufs](../2026-12-02-01/protokoll.txt)

## Offen für die Integration

- **Zusammenschluss mit dem echten `validatePlace` (0C-B).** `drafts.js` verlässt sich auf vier Eigenschaften. (1) Bei Fehlern wird geworfen, mit `field` und `reason`. (2) Die Rückgabe ist eine unabhängige Kopie mit `id`. (3) `blocks` wird unverändert durchgereicht. (4) Die Normalisierung ist idempotent, denn gespeichert wird die normalisierte Form, und sie wird beim Laden erneut geprüft. Fällig ist der Lauf von A1 bis A6 mit `place-format.js` statt Ersatz. Dafür in der Testseite den Import tauschen, ein `content/blocks.js`-`createBlocks()` übergeben und auch einen Ort mit Zellen außerhalb von `size` ablehnen lassen.
- **Anschluss in `session.js` (I).** Je Fenster einmal `openDb()` aufrufen, `createDrafts({ db, validatePlace, blocks })` an den Baumeister geben und in `onClose()` `db.close()` aufrufen. `onVersionChange` sollte einen Hinweis „Glimmertal neu öffnen“ zeigen. `blocked`, `too_new` und `unavailable` haben fertige Meldungstexte. Ein einzelnes Fenster ist ohnehin `singleton`. Zwei fableOS-Tabs im selben Profil verhalten sich wie Teil C.
- **„Gesichert“-Anzeige (B).** Erst nach dem aufgelösten `putDraft` anzeigen. Bei `DraftError` `field` und `reason` zeigen, bei `GlimmerDbError` die Meldung.
- **Für 1P.** `UPGRADES` um Fassung 2 erweitern (`worlds`, `snapshots`, `events`), nie den ersten Schritt ändern. Häufige kurze Delta-Transaktionen dürfen `tx(…, { durability: 'relaxed' })` verwenden. Der Kopfvergleich von `saveWorld` gehört in dieselbe `tx` wie das Schreiben. `fn` darf dabei nur auf Anfragen der Transaktion warten, Hashing also vorher erledigen.
- **Für 1B.** Alle Entwürfe lassen sich in einem Lesevorgang über `db.tx(['drafts', …], 'readonly', (t) => t.getAll('drafts'))` lesen, zusammen mit den Weltspeichern.
- **Grenzfälle.** Ein `blocked`-Abbruch lässt die Öffnungsanfrage im Browser stehen. Wird sie später doch erfüllt, schließt `db.js` diese Verbindung sofort, das Upgrade ist dann aber schon geschehen. Bei `tx_inactive` (Fehlbedienung: Warten auf Fremdes) sind die bis dahin gestellten Anfragen übernommen. Atomar bleibt nur, wer ausschließlich Anfragen der Transaktion abwartet. `drafts.js` hält das ein.

## Vertragsänderung

Keine nötig. Zur Präzisierung von technik.md 8.8 wird vorgeschlagen, die Form von `fn` festzuhalten, weil 1P und 1B darauf aufbauen.

```text
tx(stores, mode, fn, { durability = 'strict' } = {}) → Promise<Rückgabe von fn>, nach complete
fn(t)  t = { get, getAll, getAllKeys, count, put, add, delete, clear } (store, …) → Promise · store(name) · abort() · raw
listDrafts() → [{ placeId, savedAt }…]  nach placeId sortiert;  deleteDraft(placeId) → boolean
```

Beispiel: `await db.tx('drafts', 'readwrite', (t) => t.put('drafts', { placeId: 'test.edge', savedAt: 1796212498601, place }))`. Anlass ist, dass 8.8 nur `tx(stores, mode, fn)` nennt, nicht aber das Argument von `fn`. Betroffen sind 1P (`world-store.js`), 1B (`backup.js`) und I (`session.js`).
