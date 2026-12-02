# 1P · Welt dauerhaft speichern · Lauf 2026-12-02-01

[Auftragsplan](../../../arbeitspakete.md) · [Verträge, Abschnitt 9.2](../../../technik.md) · [Prüfumgebung](../../../tests/README.md)

## Ergebnis

Der Weltspeicher aus technik.md 9.2 ist geliefert und besteht im Browser auf echtem IndexedDB alle Prüfungen: die Prüfreihe `store-contract.mjs` (9 von 9 Fällen), Neustart mit wirklich geschlossenem Browser, Abbruch und konkurrierendes Schreiben, Verdichtung, Datei-Rundlauf mit fremden Dateien, Upgrade von Fassung 1 mit Entwurf und die Musterwelt. Browserlauf `1p.mjs`: **58 bestanden, 0 fehlgeschlagen**, Konsole ohne Meldungen. Reine Prüfungen: **139 Tests, 138 bestanden**. Der eine Fehlschlag ist die erwartete `parts`-Prüfung in `unit/0a.test.mjs`. `0c-p.mjs`: **64 bestanden, 0 fehlgeschlagen**.

Einziger auffälliger Messwert: Eine Verdichtung nach 400 Deltas dauert bei 20 000 Blockänderungen rund 1,1 s. Die Zeit entsteht fast vollständig in `applyDeltas` aus `state.js` (siehe Offene Punkte, mit Vorschlag).

## Basisstand und Umgebung

- Basis-Commit `632239e`, Branch `glimmer/1p`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/1p`
- Server `python3 -m http.server 8001 --bind 127.0.0.1 --directory <Arbeitskopie>`, nach dem Lauf beendet
- Node 26.13.1, Playwright aus `GLIMMER_PLAYWRIGHT` (Hauptarbeitskopie), Chromium headless und stumm, macOS

## Dateien

| Datei | Art |
| --- | --- |
| `assets/js/os/store/apps/glimmer/save/db.js` | erweitert: `UPGRADES[1]` (Fassung 2), Kopfkommentar |
| `assets/js/os/store/apps/glimmer/save/codec.js` | neu |
| `assets/js/os/store/apps/glimmer/save/migrations.js` | neu |
| `assets/js/os/store/apps/glimmer/save/world-store.js` | neu |
| `plan/glimmertal/tests/unit/1p.test.mjs` | neu, 23 reine Prüfungen |
| `plan/glimmertal/tests/browser/1p.mjs`, `browser/pages/1p.html` | neu, Prüftor im Browser |
| `plan/glimmertal/tests/fixtures/saves/world-v1.glimmertal.world`, `world-v1.expect.json` | neu, Musterwelt mit erwartetem Fingerabdruck |
| `plan/glimmertal/tests/unit/0c-p.test.mjs`, `browser/pages/0c-p.html` | angepasst, siehe Vertragsänderung 1 |

`save/drafts.js` ist unverändert.

**Neue `parts`-Pfade:** `glimmer/save/codec.js`, `glimmer/save/migrations.js`, `glimmer/save/world-store.js`.

## Exporte

```text
save/db.js          UPGRADES (jetzt 2 Schritte), sonst unverändert
save/codec.js       encodeWorld, decodeWorld, validateWorld, WORLD_FILE, WorldError, WORLD_REASONS
save/migrations.js  migrateWorld, MIGRATIONS (leer, eingefroren), WorldError
save/world-store.js createWorldLibrary, StoreError
```

## Ablage in IndexedDB (Fassung 2), Grundlage für 1B

Datenbank `fableos-glimmer`, Fassung 2. `drafts` bleibt unverändert, keine Indizes.

| Speicher | Schlüssel | Datensatz |
| --- | --- | --- |
| `worlds` | `worldId` | `{ worldId, name, actorId, head, rev, from, kept, confirmed, savedAt, stamp }` |
| `snapshots` | `[worldId, rev, hash]` | `{ worldId, rev, hash, state }` (Checkpoint oder `null`) |
| `events` | `[worldId, rev]` | `{ worldId, rev, delta }` |
| `drafts` | `placeId` | wie bisher |

- `head` ist der letzte Schnappschuss `{ worldId, rev, hash }`, `rev` die letzte dauerhaft geschriebene Revision. Ab `from` ist das Journal lückenlos, bei `from` liegt immer ein vollständiger Stand.
- `kept` listet die Schnappschüsse, deren Stand noch gespeichert ist. `confirmed` ist der gemeinsam bestätigte Kopf, sein Stand bleibt immer erhalten.
- `actorId` ist die Figurenzuordnung dieses Profils. Sie steht nur hier, nie im Weltdokument.
- `stamp` zählt die Schreibvorgänge einer Welt und dient der Konfliktprüfung.
- Jeder Eintrag in `snapshots` ist ein Vorgängerbeleg. `state: null` heißt: verdichtet oder als Beleg einer Absenderin empfangen.
- Eine Welt besteht genau aus ihrem `worlds`-Datensatz und allen Einträgen mit ihrer `worldId`. Bereich einer Welt in `snapshots` und `events`: `IDBKeyRange.bound([worldId], [worldId, []])`.

**Für 1B:** Lesen: `db.tx(['worlds', 'snapshots', 'events', 'drafts'], 'readonly', …)` mit `getAll` je Speicher. Einspielen: dieselben vier in einer `readwrite`-Transaktion, `clear` und `put`. Dabei wird `stamp` je Welt mindestens um 1 über den vorhandenen Wert gesetzt, oder die Datensätze werden ersetzt. Ein offenes Spielfenster erhält dann beim nächsten Schreiben `conflict` und überschreibt nichts. Die Datensätze sind schlichte Objekte, also JSON-fähig. `state` enthält keine Typen außerhalb von JSON.

## Verhalten und Entscheidungen

- **Konflikterkennung.** Jede Schreibtransaktion liest zuerst den Weltdatensatz und vergleicht `stamp` mit dem Stand dieses Fensters. Das ist strenger als ein reiner Vergleich der Revision. Ein anderes Fenster kann den Verlauf mit `put` vor dem Ende neu beginnen und danach dieselbe Revision erreichen. Ein bloßer Vergleich der Revision würde das übersehen.
- **Öffnen schreibt, wenn der Kopf hinter dem Journal liegt.** `open` und `use` legen dann einen Schnappschuss an der letzten Revision an (Vertrag: „Kopf liegt danach an der letzten gesicherten Revision“). Ein zweites Fenster, das eine Welt mit offenem Journal öffnet, macht deshalb das erste zum Unterlegenen. Dessen nächster Schreibvorgang meldet `conflict`. Bei sauber geschlossener Welt (Kopf am Ende) schreibt `open` nichts.
- **Schreiben.** `append` merkt vor und plant nach `flushEvery` eine Transaktion. Alle Schreibvorgänge eines Speichers laufen nacheinander. Scheitert einer, bleibt das Vorgemerkte liegen, `status().error = { code, message }` meldet es, `watch` ebenfalls, und der nächste gelungene Vorgang löscht den Fehler.
- **Verdichtung.** Hat `flush` mindestens `compactAfter` Deltas seit dem letzten Schnappschuss, legt es einen an. Dann gilt:
  - Neuer Journalbeginn ist der jüngste Schnappschuss, der mindestens `keepRevs` zurückliegt. Davor fallen die Deltas weg.
  - Vollständig bleiben der Journalbeginn, danach Stände im Abstand von mindestens `compactAfter`, der Kopf und der bestätigte Stand. Alle anderen werden zu Belegen.
  - `hashAt` und `deltas` gelingen damit für alle Revisionen ab `rev − keepRevs`.
- **Fremde Stände.** `importState`, `importWorld` und zusätzlich `importDeltas` prüfen mit `validate`, bevor sie schreiben. Das Ergebnis ist `StoreError invalid_file` mit `field` und `reason` aus `WorldError`. Vorgängerbelege müssen `{ rev, hash }` mit 64 Hex-Zeichen sein. Der eigene `put` und `create` werden nicht geprüft.
- **Kopien.** `copy` und `fork` erzeugen `w-` plus 14 Zeichen wie `state.js`. Der Name lautet „… (Kopie)“ und wird auf 40 Zeichen gekürzt, damit die Kopie `validateWorld` besteht.
- **Datei.** `encodeWorld` schreibt die Hülle in einer Zeile mit sortierten Schlüsseln. Gleicher Stand ergibt gleichen Text. `decodeWorld` verlangt die Hülle (kein bloßer Checkpoint), hebt ältere Fassungen mit `migrateWorld` und prüft dann.
- **`importWorld` mit `replace`** behält wie der Speicherersatz die `actorId` des Profils. Den bestätigten Kopf behält es nur, wenn er dem importierten Kopf gleicht.
- **Strenge von `validateWorld`.** Die Prüfung verlangt genau die Felder aus 8.4. Figuren haben genau `id, slot, pos, yaw, pitch`, die Uhr genau `tick`, `lastActions` genau vier Felder. Unbekannte Felder werden abgelehnt, nicht stillschweigend entfernt. So behält jeder angenommene Stand seinen Fingerabdruck. Bei `records` prüft sie die allgemeine Form (Sammlung → ID → Wert ungleich `null`), dazu `inventory` (9.7) und `world.info.name` (1 bis 40 Zeichen). `look`, `gesture` und `ghost` prüfen deren Regeln.

## Vertragsänderungen

Alle sind rückwärtsverträglich, technik.md ist unverändert.

1. **0C-P-Prüfungen auf Fassung 1 festgelegt.** `unit/0c-p.test.mjs` verlangte `UPGRADES.length === 1`. `browser/pages/0c-p.html` öffnete mit `openDb()` und erwartete Fassung 1. Mit dem Auftrag „UPGRADES um Fassung 2“ müssen beide scheitern.
   - Unit-Test: verlangt jetzt `UPGRADES.length >= 1`. Fassung 2 prüft `1p.test.mjs`.
   - Testseite: öffnet ausdrücklich `UPGRADES.slice(0, 1)`. Die Upgrade-Prüfungen A8 und A9 heben jetzt mit dem echten Schritt `UPGRADES.slice(0, 2)` statt mit dem bisherigen Platzhalter.
   - `0c-p.mjs` selbst ist unverändert. Anlass: zwingende Folge von Fassung 2. Betrifft nur P.
2. **`decodeWorld(text, { validate })`.** Neben `{ blocks, validatePlace }` nimmt `decodeWorld` eine fertige Prüffunktion. Beispiel: `decodeWorld(text, { validate: (cp) => validateWorld(cp, { blocks, validatePlace }) })`. Anlass: Die Bibliothek bekommt nur `validate`. Betrifft niemanden sonst.
3. **`library.close()` und `store.close()` liefern ein Promise.** Es löst auf, wenn Vorgemerktes noch geschrieben ist. Beide sind mehrfach aufrufbar. Beispiel: `await store.close(); db.close();`. Anlass: Eine Sitzung, die danach die Datenbank schließt, verliert sonst den letzten Schreibvorgang. Betrifft I (`session.js`).
4. **`status().error`** ist `null` oder `{ code, message }`. `watch(fn)` ruft `fn(status())` bei jeder Änderung. Anlass: Der Vertrag nennt nur „nennt den Grund“. Betrifft U und I (`setSave('error')`).
5. **Fehlerangaben.**
   - `StoreError invalid_file` trägt `field` und `reason` des `WorldError`.
   - `write` steht auch für gescheitertes Lesen der Datenbank.
   - `closed` gilt auch nach `version_change` und `connection_lost` der Verbindung.
   - `WorldError` trägt zusätzlich `code` (= `reason`) und bei Bedarf `theirs` bzw. `blockId`. `WORLD_REASONS` listet die Gründe.
6. **`importDeltas` prüft den entstehenden Stand mit `validate`**, also mehr als im Vertrag verlangt. Ein ungültiger Stand ergibt `invalid_file`, nichts wird vorgemerkt. Betrifft N.

## Prüfaufrufe und Ergebnisse

Vom Wurzelverzeichnis der Arbeitskopie:

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8001 GLIMMER_PLAYWRIGHT=<Hauptarbeitskopie>/plan/glimmertal/tests/node_modules/playwright
node --test plan/glimmertal/tests/unit/1p.test.mjs     # 23 bestanden
node --test plan/glimmertal/tests/unit/                # 139 Tests, 138 bestanden, 1 erwartet fehlgeschlagen (0a parts)
node plan/glimmertal/tests/browser/1p.mjs              # 58 bestanden, 0 fehlgeschlagen
node plan/glimmertal/tests/browser/0c-p.mjs            # 64 bestanden, 0 fehlgeschlagen
```

Protokolle in diesem Ordner: [`protokoll.txt`](protokoll.txt) (1p.mjs), [`messwerte.json`](messwerte.json), [`unit-protokoll.txt`](unit-protokoll.txt), [`0c-p-protokoll.txt`](0c-p-protokoll.txt). Der 0C-P-Lauf legte seinen Ordner unter `berichte/0c-p/` an. Sein Protokoll liegt hier, der Ordner ist entfernt. Bilder gibt es keine, die Lieferung hat keine Oberfläche.

| Prüftor | Beleg (1p.mjs) |
| --- | --- |
| 1 Prüfreihe auf IndexedDB | A1: 9 Fälle, jedes Profil eine eigene Datenbank, Neustart = Bibliothek und Verbindung schließen, neue öffnen. `store-contract.mjs` wird unverändert vom Testserver geladen. |
| 2 echter Neustart | B: dauerhaftes Profil `1p`, Welt mit 30 Deltas, Browser geschlossen, neu geöffnet: gleicher Fingerabdruck, Liste, Figurenzuordnung |
| 3 Abbruch und Konkurrenz | A3: `fn` wirft, `t.abort()`, gescheiterte Anfrage, je bei `flush` und `put`. Das Ergebnis ist `write`, der Stand bleibt ladbar, der nächste Versuch gelingt. A4: zwei Verbindungen schreiben gleichzeitig, die zweite erhält `conflict`, auch bei `put` und `confirm`. C: zwei Seiten desselben Profils, die zweite erhält `conflict`, Neuladen zeigt den Stand der ersten. |
| 4 Verdichtung | A5 mit `compactAfter` 10 und `keepRevs` 25, 95 Deltas: Köpfe bei 14, 28, …, 95. `hashAt` stimmt für 70 bis 95, `deltas(70, 95)` ebenso, 25 Deltas im Journal. Vollständig bleiben nur 0 (bestätigt), 70, 84 und 95. Alle 8 Belege bleiben. |
| 5 Datei | A6: Rundlauf zwischen zwei Profilen. Fremde Dateien: kaputtes JSON, Ortsdatei, Fassung 2, Generator 7, unbekannter Block, ungültiger Ort, drei Figuren. Jede ergibt `invalid_file` mit Feld und Grund, nichts wird geschrieben. |
| 6 Upgrade | A2: Datenbank der Fassung 1 mit Entwurf → Fassung 2. Der Entwurf bleibt gleich samt `savedAt`, eine Welt kommt hinzu, eine App der Fassung 1 meldet danach `too_new`. |
| 7 Musterwelt | `tests/fixtures/saves/world-v1.glimmertal.world` mit `world-v1.expect.json` (Fingerabdruck `8cd0669b…2162`). Rein geprüft in `1p.test.mjs`, im Browser in A6 importiert. Inhalt: Hof Weidenhang, kleine Hütte, Laterne, abgebauter Grasblock, Bauvorschlag, Geste, Aussehen, Leiste, abgelehnte Aktion, 40 Revisionen. |

## Messwerte

Chromium headless auf diesem Rechner. Welt mit 20 000 Blockänderungen, Median aus 5 bzw. 3 Läufen:

| Vorgang | Dauer |
| --- | --- |
| `flush` von 50 Deltas (eine Transaktion, `durability: 'strict'`) | 0,8 ms |
| `put` (Schnappschuss samt Fingerabdruck) | 24 ms |
| `create` | 24 ms |
| Verdichtung beim `flush` nach 400 Deltas | 1079 ms |
| `open` nach Neustart, Kopf am Ende | 5,5 ms |
| `open` nach Neustart mit 50 Deltas im Journal | 168 ms |
| `hashState` / `validateWorld` / `encodeWorld` | 7,8 / 6,8 / 8,3 ms |

Größe: Weltdatei 902 223 Bytes. IndexedDB belegte nach dem Lauf 749 568 Bytes, mit 3 vollständigen Ständen und 700 Deltas (Chromium komprimiert).

## Offene Punkte für die Integration

1. **`parts` eintragen:** `glimmer/save/codec.js`, `glimmer/save/migrations.js`, `glimmer/save/world-store.js`. Bis dahin scheitert `unit/0a.test.mjs`.
2. **`applyDeltas` in `state.js` beschleunigen.** Die Funktion baut je Delta mit Blöcken die ganze Positionstabelle neu auf und sortiert sie. Bei 20 000 Blockänderungen kostet das rund 2,8 ms je Delta: 400 Deltas 1018 ms, 50 Deltas 125 ms (Node).
   - Vorschlag: die Tabelle einmal je Folge aufbauen und einmal am Ende sortieren, sonst unverändert. Gemessen 7 ms für 400 Deltas, Ergebnis byte-gleich (gleicher Fingerabdruck, gleiches JSON).
   - Davon profitieren Verdichtung, Öffnen mit Journal, `hashAt` tief im Fenster, `importDeltas` und die Simulation.
   - Bis dahin sollte die Sitzung bei Pause und Verlassen `put` rufen (24 ms), damit die Verdichtung selten greift.
3. **`session.js` anschließen** (9.11): `createWorldLibrary({ db, applyDeltas, hashState, validate: (cp) => validateWorld(cp, { blocks, validatePlace }) })` mit derselben Verbindung wie die Entwürfe. Beim Verlassen `await store.close()`, erst danach `db.close()`.
4. **Zweites Fenster.** Ein Fenster mit älterem Code hält Fassung 1 offen. Ein neues Fenster wartet dann bis `blockedWait` (3 s) und meldet `blocked`, das alte schließt sich auf `versionchange` hin selbst. Das Verhalten stammt aus 0C-P und ist unverändert, beim Store-Test mit zwei Fenstern beachten.
5. **Strenge Prüfung der Figuren.** Fügt S einer Figur im Zwischenstand ein Feld hinzu, lehnt `validateWorld` fremde Stände damit ab (`bad_actor`). Dann `ACTOR_FIELDS` in `codec.js` anhängen und die Musterwelt weiter laden. Dasselbe gilt für neue Felder der obersten Ebene, die eine neue Formatfassung samt Migration bekommen.
6. **`validate` der Sitzung** kann `look`-Datensätze zusätzlich mit `validateLook` prüfen, `codec.js` kennt `content/` nicht.
7. **1B** baut auf der Ablage oben auf. `save/backup.js` gehört nicht zu diesem Auftrag.
8. **Langzeittest der Schreiblast** (technik.md 5) steht aus. Hier sind nur Einzelvorgänge gemessen.
