# 1B · fableOS-Sicherung · Lauf 2026-12-02-01

[Auftragsplan](../../../arbeitspakete.md) · [Verträge, Abschnitt 9.12](../../../technik.md) · [Prüfumgebung](../../../tests/README.md) · [Grundlage: Bericht 1P](../../1p/2026-12-02-01/BERICHT.md)

## Ergebnis

`save/backup.js` nach technik.md 9.12 ist geliefert. Das Modul sichert den Glimmertal-Bestand eines Profils als Abschnitt `appData.glimmer`, prüft ihn ohne IndexedDB und spielt ihn in einer einzigen Schreibtransaktion ein. Es importiert nur Module aus `glimmer/` und braucht kein laufendes Spiel.

- Browserlauf `1b.mjs` auf echtem IndexedDB: **43 bestanden, 0 fehlgeschlagen**, Konsole ohne Meldungen. Alle acht Punkte des Prüftors und die Mustersicherung sind belegt.
- Reine Prüfungen `unit/1b.test.mjs`: **14 von 14 bestanden**.
- Alle reinen Prüfungen (`unit/`): **212 Tests, 211 bestanden**. Der eine Fehlschlag ist die erwartete `parts`-Prüfung in `unit/0a.test.mjs`. Ihr fehlt jetzt zusätzlich `glimmer/save/backup.js`.
- Wiederholung `1p.mjs`: **58 bestanden, 0 fehlgeschlagen**.

Bei einer Welt mit 20 000 Blockänderungen und 400 Deltas im Journal ist der Abschnitt 1,96 MB groß. Der Export dauert 13 ms, die Prüfung 59 ms und das Einspielen samt Prüfung 77 ms.

## Basisstand und Umgebung

- Basis-Commit `ab27800`, Branch `glimmer/1b`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/1b`.
- Server: `python3 -m http.server 8001 --bind 127.0.0.1 --directory <Arbeitskopie>`. Er wurde nach den Läufen beendet.
- Node 26.13.1. Playwright kommt aus `GLIMMER_PLAYWRIGHT` (Hauptarbeitskopie). Chromium lief headless und stumm, auf macOS.

## Dateien

| Datei | Art |
| --- | --- |
| `assets/js/os/store/apps/glimmer/save/backup.js` | neu |
| `plan/glimmertal/tests/unit/1b.test.mjs` | neu, 14 reine Prüfungen |
| `plan/glimmertal/tests/browser/1b.mjs`, `browser/pages/1b.html` | neu, Prüftor im Browser |
| `plan/glimmertal/tests/fixtures/fake-db.mjs` | neu: Ersatz-Datenbank für Node. Fassung aus `unit/1p.test.mjs`, ergänzt um `drafts`, `clear` und einen Störhaken. `1p.test.mjs` bleibt unverändert. |
| `plan/glimmertal/tests/fixtures/saves/backup-v1.json`, `backup-v1.expect.json` | neu: Mustersicherung mit erwarteten Fingerabdrücken |
| `plan/glimmertal/tests/fixtures/saves/backup-v1.make.mjs` | neu: Erzeuger der Mustersicherung. Er lief einmalig und schreibt nur in einen leeren Zielordner. |
| `plan/glimmertal/tests/README.md` | Zeilen zu `fake-db.mjs` und `saves/` im Aufbau |

**Neuer `parts`-Pfad:** `glimmer/save/backup.js`.

## Exporte

```text
save/backup.js   BACKUP_VERSION = 1
                 class BackupError extends Error { name: 'BackupError', code, message, field?, reason?, worldId?, placeId?, cause? }
                 exportProfileBackup({ db } = {})            → Promise<Section>
                 checkProfileBackup(section)                → Promise<{ worlds: [{ worldId, name, rev, hash, actorId }…], drafts: [placeId…] }>
                 restoreProfileBackup(section, { db } = {}) → Promise<{ worlds: Anzahl, drafts: Anzahl }>
```

Importe: `./db.js` (`openDb`, `DB_NAME`, `UPGRADES`), `./codec.js` (`validateWorld`), `../state.js` (`applyDeltas`, `hashState`), `../place-format.js` (`validatePlace`), `../content/blocks.js` (`createBlocks`). Die Prüfung nutzt immer die echte Blocktabelle.

## Format des Abschnitts

```json
{ "app": "glimmer", "version": 1, "db": 2, "date": "2026-12-02T12:01:00.000Z",
  "worlds": [ { "worldId", "name", "actorId", "head", "rev", "from", "kept", "confirmed", "savedAt", "stamp" } … ],
  "snapshots": [ { "worldId", "rev", "hash", "state" } … ],
  "events": [ { "worldId", "rev", "delta" } … ],
  "drafts": [ { "placeId", "savedAt", "place" } … ] }
```

- Die vier Listen tragen die Datensätze der gleichnamigen Speicher unverändert in Schlüsselreihenfolge (`getAll`). Die Ablage ist im 1P-Bericht beschrieben.
- `db` ist immer `UPGRADES.length` (2), auch wenn eine Datenbank der Fassung 1 gelesen wurde. Die Weltlisten sind dann leer.
- Leerer Abschnitt: dieselbe Form mit vier leeren Listen.
- Größen: 2 Welten mit 3 vollständigen Ständen, 45 Deltas und 1 Entwurf ergeben 61 KB. Ein vollständiger Stand mit 20 000 Blockänderungen kostet etwa 0,9 MB.

## Verhalten und Entscheidungen

- **Export ohne `db`.** Das Modul fragt zuerst `indexedDB.databases()`:
  - Gibt es `fableos-glimmer` nicht, liefert es einen leeren Abschnitt und öffnet nichts.
  - Ist die Datenbank älter (Fassung 1), öffnet es sie mit `UPGRADES.slice(0, Fassung)` und liest nur `drafts`. Der Export hebt also nie an und schreibt nie.
  - Ist sie neuer, wirft es `too_new`.
  - Ohne `databases()` öffnet es mit `openDb()`. Dabei kann eine leere Datenbank entstehen.
- **Ein Lesevorgang.** Eine `readonly`-Transaktion liest alle vorhandenen der vier Speicher mit `getAll`. Die selbst geöffnete Verbindung wird im `finally` geschlossen.
- **Prüfen.** Die Prüfung arbeitet auf einer JSON-Kopie des Abschnitts. Genau diese Kopie schreibt `restoreProfileBackup` danach. Die Reihenfolge der Prüfungen, jeweils bis zum ersten Fehler:
  1. Abschnitt: Objekt, `app`, `version` und `db` (zu neu → `too_new`, das hat Vorrang vor Formfehlern), genau die acht Felder, `date` als Text, vier Listen.
  2. Form jedes Datensatzes: genau die Felder der Ablage, doppelte Schlüssel → `not_section`, Stände und Journaleinträge ohne Welt → `bad_history`/`orphan`, Delta passend zu Welt und Revision.
  3. Je Welt:
     - Jeder vollständige Stand: `state.worldId` und `state.rev` passen zum Schlüssel, `validateWorld` besteht, `hashState` ergibt den Schlüssel-Hash.
     - Vollständige Stände liegen vor am Kopf, am bestätigten Kopf, für jeden Eintrag in `kept` und am Journalbeginn `from`.
     - Das Journal ist lückenlos von `from + 1` bis `rev`, und kein Eintrag liegt hinter `rev`.
     - Das Journal wird zweimal nachgespielt: vom Stand bei `from` aus (Grundlage für `hashAt` und `deltas`) und vom Kopf aus, so wie `library.open` lädt. Beide Ergebnisse bestehen `validateWorld`.
     - `actorId` ist `null` oder eine Figur im geladenen Stand.
  4. Jeder Entwurf besteht `validatePlace`, und `place.id` gleicht `placeId`.
- **Ergebnis der Prüfung.** `hash` ist der Fingerabdruck an `rev`, also des Stands, den `library.open` lädt, und nicht der Kopf-Hash. Damit vergleicht man den Stand direkt mit dem Ursprung.
- **Zwischenstände werden nicht gegen das Journal verglichen.** Ein Schnappschuss mitten im Journal (`put` am Ende des Journals) wird nicht mit dem nachgespielten Stand verglichen. Der Speicher verlangt das nicht, und `put` darf einen Stand schreiben, den das Journal nicht genau ergibt. Geprüft werden Fingerabdruck und Gültigkeit jedes Stands.
- **Einspielen.** Ablauf:
  1. Prüfen.
  2. Eine `readwrite`-Transaktion über alle vier Speicher: bisherige Weltdatensätze lesen, alles leeren, alles schreiben, auf alle Anfragen warten. `db.tx` löst erst nach `complete` auf.
  3. `stamp` je Welt wird `max(stamp im Abschnitt, bisheriger stamp + 1)`. Eine Welt, die vorher nicht da war, behält ihren `stamp`.
  4. Gelöschte Welten haben keinen Datensatz mehr. Ein offener Speicher erhält dann beim nächsten Schreiben `conflict` mit dem Hinweis „gelöscht“.
- **Leerer Abschnitt im frischen Profil.** Gibt es keine Datenbank, legt das Einspielen eines leeren Abschnitts auch keine an.
- **Fehler.** Jeder `BackupError` trägt eine `message`, die sich der Nutzerin direkt zeigen lässt. Fehler aus `db.js` werden übersetzt:
  - `too_new` bleibt `too_new` (`field: 'db'`).
  - `blocked` und `version_change` werden `conflict`.
  - `unavailable`, `open_failed` und `upgrade_failed` werden `unavailable`.
  - Alles andere wird `write`. `reason` nennt den ursprünglichen Code, `cause` den Fehler.

## Vertragsänderungen

technik.md, `state.js`, `world-store.js`, `db.js` und `codec.js` sind unverändert. Die folgenden Punkte füllen Lücken des Vertrags aus. Sie sind rückwärtsverträglich, und ich schlage vor, sie in 9.12 aufzunehmen.

1. **Bedeutung von `conflict` und `too_new` in `BackupError`.**
   - Anlass: 9.12 nennt beide Codes, sagt aber nicht, wann sie entstehen.
   - `conflict`: Ein anderes Fenster hält die Datenbank in alter Fassung offen (`blocked`) oder hebt sie während des Vorgangs an (`version_change`).
   - `too_new`: Gilt auch, wenn die Datenbank im Browser neuer ist als die App.
   - Beispiel: `{ code: 'conflict', reason: 'blocked', message: 'Glimmertal ist in einem anderen Fenster mit einer anderen Fassung geöffnet …' }`.
2. **`checkProfileBackup(…).worlds[i].hash` ist der Fingerabdruck an `rev`**, nicht am Kopf. Anlass: Beim Journal hinter dem Kopf unterscheiden sich beide. Beispiel Musterhof: Kopf `8cd0669b…` an 40, `hash` `ee41fb7e…` an 52.
3. **`bad_place` gilt auch für Orte in einem Weltstand**, mit `worldId` und `field` wie `snapshots[0].state.places[0].place.palette[1]`. Für Entwürfe kommt `placeId` dazu. Alle anderen Fehler aus `validateWorld` werden `bad_world`. Anlass: Der Vertrag nennt „Ortsformate“ ohne Zuordnung.
4. **`field` ist ein Pfad im Abschnitt**, zum Beispiel `worlds[1].head`, `events[45]` oder `drafts[0].place.palette[0]`. Für den nachgespielten Stand lautet er `worlds[i].journal.<Feld>`. `reason` hat feste Kennungen:
   - eigene: `not_object`, `not_json`, `not_glimmer`, `bad_version`, `missing_field`, `unknown_field`, `bad_date`, `not_list`, `duplicate_key`, `bad_id`, `bad_name`, `bad_head`, `bad_rev`, `bad_kept`, `bad_time`, `bad_stamp`, `bad_actor`, `unknown_actor`, `bad_snapshot`, `bad_event`, `orphan`, `wrong_state`, `hash_mismatch`, `missing_state`, `gap`, `beyond_rev`, `bad_journal`, `bad_draft`, `mismatch`, `too_new`
   - übernommene: die Gründe aus `WorldError` und `PlaceError`
5. **Export ohne IndexedDB wirft `unavailable`** und liefert keinen leeren Abschnitt. Anlass: Ein leerer Abschnitt würde beim Einspielen auf einem anderen Gerät dessen Bestand leeren. Die Einstellungen sollen den Abschnitt dann weglassen (siehe unten).
6. **Unbekannte Felder werden abgelehnt.** Das gilt für Abschnitt, Weltdatensatz, Stand, Journaleintrag und Entwurfsdatensatz. Anlass: So hat jeder angenommene Datensatz genau die Form, die der Speicher kennt. Eine künftige Ablage mit neuen Feldern hebt `db` an und erhält dann `too_new`.
7. **Journaleinträge vor `from`** werden geduldet und mitgeschrieben. Der Speicher liest sie nicht. Einträge hinter `rev` werden abgelehnt (`beyond_rev`), denn `library.open` würde sie nachspielen.

**Vorschlag für P bzw. I (`world-store.js`, nicht geändert):** `store.confirm(head)` nimmt jeden belegten Kopf an, also auch einen bloßen Vorgängerbeleg ohne gespeicherten Stand. Dann fehlt der vollständige Stand am bestätigten Kopf, und eine Sicherung dieses Profils scheitert beim Einspielen mit `bad_history`/`missing_state`. Im Ablauf aus 9.9 kommt das nicht vor, denn bestätigt wird immer der eben geschriebene Kopf. Vorschlag: `confirm` verlangt einen Kopf aus `kept`, also mit Stand, sonst `unknown_head`. Beispiel: `store.confirm({ rev: 5, hash: <Beleg aus importState> })` → `unknown_head`.

## Prüfaufrufe und Ergebnisse

Vom Wurzelverzeichnis der Arbeitskopie:

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8001 GLIMMER_PLAYWRIGHT=<Hauptarbeitskopie>/plan/glimmertal/tests/node_modules/playwright
node --test plan/glimmertal/tests/unit/1b.test.mjs     # 14 bestanden
node --test plan/glimmertal/tests/unit/                # 212 Tests, 211 bestanden, 1 erwartet fehlgeschlagen (0a parts)
node plan/glimmertal/tests/browser/1b.mjs              # 43 bestanden, 0 fehlgeschlagen
node plan/glimmertal/tests/browser/1p.mjs              # 58 bestanden, 0 fehlgeschlagen
```

Protokolle in diesem Ordner:

- [`protokoll.txt`](protokoll.txt) (`1b.mjs`) und [`messwerte.json`](messwerte.json)
- [`unit-1b-protokoll.txt`](unit-1b-protokoll.txt) und [`unit-protokoll.txt`](unit-protokoll.txt)
- [`1p-protokoll.txt`](1p-protokoll.txt). Der 1P-Lauf legte seinen Ordner unter `berichte/1p/` an. Sein Protokoll liegt hier, der Ordner ist entfernt.

Bilder gibt es keine, denn die Lieferung hat keine Oberfläche.

| Prüftor | Beleg (1b.mjs) |
| --- | --- |
| 1 Sichern | Kontext O, echte Datenbank `fableos-glimmer`. Welt A: Kopf 0, Journal bis 30, ohne Figur. Welt B: 10 Deltas, `put`, `confirm`, 5 weitere Deltas, Figur auf Platz 2. Dazu Entwurf `test.entwurf`. Export ohne `db`: 2 Welten, 3 Stände, 45 Deltas, 1 Entwurf. Der Bestand ist vor und nach dem Export gleich. Der JSON-Rundlauf ist textgleich. |
| 2 Frisches Profil | Kontext R, Datenbank vorher nicht vorhanden. Einspielen ergibt `{ worlds: 2, drafts: 1 }`. Dann über `createWorldLibrary` und `createDrafts` gelesen: Weltliste gleich (Name, Kopf, `rev`, bestätigter Kopf, `savedAt`, `actorId`), Fingerabdruck an `rev` je Welt gleich, `hashAt(0…rev)` und `deltas(0, rev)` gleich, Entwurf gleich. Ein erneuter Export ergibt denselben Abschnitt bis auf `date`. |
| 3 Export ohne Datenbank | Kontext E: leerer Abschnitt, `indexedDB.databases()` vorher und nachher leer |
| 4 Beschädigter Abschnitt | Bestand aus 1 plus eine eigene Welt. 12 Schäden, jeder ergibt den erwarteten `BackupError` (`not_section`, `too_new`, `bad_history`, `bad_actor`, `bad_place`, `bad_world`) mit Feld und Grund. Der Bestand bleibt jedes Mal bytegleich (alle vier Speicher als Text verglichen). Danach sind drei Welten ladbar. |
| 5 Abbruch beim Schreiben | Eine echte Verbindung mit gestörter Schreibtransaktion: `add` auf einen eben geschriebenen Schlüssel (ConstraintError bei der 20. Anfrage), `fn` wirft nach dem Schreiben, `t.abort()`. Alle drei ergeben `write`, der Bestand ist bytegleich. |
| 6 Konflikt | Offene Speicher für Welt B und für die eigene Welt, daneben Einspielen über eine eigene Verbindung. `stamp` steigt von 5 auf 6. Beim offenen Speicher ergeben `flush`, `put` und `confirm` jeweils `conflict`, und `status().error` nennt es. Die entfernte Welt ergibt `conflict` mit „gelöscht“. Der Bestand ist nach den Versuchen unverändert, B lädt mit dem Fingerabdruck des Abschnitts. |
| 7 Leerer Abschnitt | Einspielen ergibt `{ worlds: 0, drafts: 0 }`, alle vier Speicher sind leer |
| 8 Messwerte | siehe unten |
| Mustersicherung | `fixtures/saves/backup-v1.json`. Rein geprüft in `1b.test.mjs`. Im Browser (R) geprüft, eingespielt und geöffnet: Musterhof `rev` 52 `ee41fb7e…`, Musterwiese `rev` 15 `46ec571d…` mit bestätigtem Kopf 10, `hashAt` 0/5/12, Entwurf `muster.stollen` mit 335 Zellen. |

Die reinen Prüfungen decken ab:

- Form des Abschnitts
- gültiger und leerer Abschnitt, `db: 1` lesbar
- zu neu (`version`, `db`, Vorrang vor Formfehlern)
- 16 Formen von „kein Abschnitt“, einschließlich zyklischer Objekte
- falscher Fingerabdruck
- Lücke, Journal über `rev` hinaus, unpassendes Delta, Eintrag ohne Welt, nicht nachspielbares Delta, unbekannter Block im Journal
- fehlender Stand am Kopf, am bestätigten Kopf und am Journalbeginn
- unbekannte und ungültige Figurenzuordnung
- ungültiger Ort in Entwurf und Welt, falsche Orts-ID, unbekanntes Feld, fehlender `stamp`, falscher Kopf
- JSON-Rundlauf, Mustersicherung
- Einspielen und Abbruch gegen die Ersatz-Datenbank
- Importe nur aus `glimmer/`

## Messwerte

Chromium headless auf diesem Rechner, Median aus 3 Läufen. Die Welt hat 20 000 Blockänderungen plus 300 aus dem Journal. Bestätigter Kopf 0, Kopf 300, Journal 1 bis 400 (2 vollständige Stände, 400 Deltas):

| Vorgang | Dauer |
| --- | --- |
| `exportProfileBackup({ db })` | 12,8 ms |
| `JSON.stringify` des Abschnitts | 1,7 ms |
| `checkProfileBackup` | 58,7 ms |
| `restoreProfileBackup` samt Prüfung, Bestand ersetzt | 77 ms |

- Größe des Abschnitts: 1 963 487 Bytes (UTF-8).
- Kleiner Abschnitt aus Prüftor 1: Export mit eigenem Öffnen 1,3 ms, Einspielen im frischen Profil 8,4 ms, 61 016 Bytes.

## Offene Punkte für die Integration

1. **`parts` eintragen:** `glimmer/save/backup.js`. Bis dahin scheitert `unit/0a.test.mjs`.
2. **Anschluss in `assets/js/os/apps/settings.js`.** Das Modul liegt dort unter `../store/apps/glimmer/save/backup.js`. Laden mit `const G = await import('../store/apps/glimmer/save/backup.js')`, immer ohne `db`.
   - **Export:** `exportBackup` wird `async`, dann `data.appData = { glimmer: await G.exportProfileBackup() }`.
     - Scheitert das mit `BackupError`, den Abschnitt weglassen, die übrige Sicherung trotzdem laden und einen Hinweis zeigen: „Glimmertal-Daten sind nicht enthalten: “ + `err.message`. Das gilt für `unavailable`, `too_new`, `conflict` und `write`.
     - Ein Abschnitt mit leeren Listen ist ein gültiger leerer Bestand und gehört in die Sicherung.
   - **Einspielen, Reihenfolge:**
     1. Datei lesen. Gibt es `data.appData?.glimmer`, zuerst `const info = await G.checkProfileBackup(data.appData.glimmer)` rufen, noch vor dem Bestätigungsdialog und vor jeder Änderung an `localStorage` oder `vfs`.
     2. Scheitert die Prüfung, abbrechen, nichts ändern und `err.message` zeigen.
     3. Im Dialog nennen, was kommt: zum Beispiel „Glimmertal: 2 Welten (Musterhof, Musterwiese), 1 Entwurf“ aus `info`. Bei leeren Listen: „Vorhandene Glimmertal-Welten und -Entwürfe werden entfernt.“
     4. Nach „Einspielen“ zuerst `await G.restoreProfileBackup(section)` rufen. Erst bei Erfolg `localStorage` und `vfs.restore` und danach den Neustart.
     5. Scheitert `restoreProfileBackup` (`conflict` oder `write`), ist noch nichts geändert. Meldung zeigen und abbrechen.
   - **Fehlt der Abschnitt** (ältere Sicherung), `restoreProfileBackup` nicht rufen und im Dialog darauf hinweisen: „Diese Sicherung enthält keine Glimmertal-Daten. Vorhandene Welten und Entwürfe bleiben erhalten.“
   - **Meldungen an die Nutzerin:** `err.message` ist immer ein ganzer deutscher Satz. Vorschläge für Überschriften:

     | `code` | Überschrift |
     | --- | --- |
     | `not_section`, `bad_world`, `bad_history`, `bad_actor`, `bad_place` | „Glimmertal-Daten in der Sicherung sind beschädigt“ |
     | `too_new` | „Sicherung ist neuer als Glimmertal“ |
     | `conflict` | „Glimmertal ist in einem anderen Fenster geöffnet“ |
     | `unavailable` | „Speicher nicht erreichbar“ |
     | `write` | „Einspielen gescheitert, nichts geändert“ |

     Für die Fehlersuche zusätzlich `field`, `reason`, `worldId` und `placeId` in die Konsole schreiben.
3. **Nicht über beide Teile atomar.** `restoreProfileBackup` ist in sich atomar. Scheitert danach `vfs.restore`, ist Glimmertal schon ersetzt. Das ist die einzige verbleibende Lücke der Reihenfolge oben. Sie lässt sich nur mit einem Zwischenstand der Systemdaten schließen, und das ist Sache der Einstellungen.
4. **Offenes Spielfenster.** Die Weltspeicher erhalten `conflict` beim nächsten Schreiben, das prüft Tor 6. Entwürfe haben keine Konfliktprüfung: Ein offener Baumeister kann nach dem Einspielen einen Entwurf mit `putDraft` wieder überschreiben. Die Einstellungen laden ohnehin neu. Für Glimmertal in einem anderen Tab sollten sie vor dem Einspielen bitten, Glimmertal zu schließen.
5. **−0 wird 0.** Deltas mit `-0` in Positionen kommen nach dem JSON-Rundlauf als `0` zurück. Fingerabdrücke ändern sich dadurch nicht, denn `canonicalJson` und `applyDeltas` behandeln beide gleich.
6. **Nicht geprüft:**
   - Firefox und Safari. `indexedDB.databases()` gibt es dort erst in neueren Fassungen. Ohne sie legt der Export eine leere Datenbank an.
   - Der Weg ohne `databases()`, `blocked` und `too_new` der Datenbank im Browser. Die Übersetzung dieser Fehler ist nur im Code nachvollzogen.
   - Der Anschluss in `settings.js` selbst.
   - Sicherungen mit sehr vielen Welten. Gemessen ist eine große Welt.
