# 1I · Lieferung 1B zusammengeführt · 2026-12-02-09

**Anlass:** Lieferung 1B (fableOS-Sicherung, Teil der Rolle P) prüfen und in den Hauptstand nehmen. **Ergebnis:** bestanden, zusammengeführt. Der Anschluss in den Systemeinstellungen folgt mit 1I.

Geprüfte Lieferung: Commit `264b0c1` auf `glimmer/1b` (Basis `ab27800`), [Bericht des Pakets](../../1b/2026-12-02-01/BERICHT.md). Integrationsadresse `http://127.0.0.1:8000`.

## Prüfung der Lieferung

- Neu ist `save/backup.js`. Es importiert nur Module aus `glimmer/` und braucht kein laufendes Spiel. Dazu Prüfungen, Testseite, eine Ersatz-Datenbank für Node, eine Mustersicherung mit erwarteten Fingerabdrücken und der Bericht. Kein bestehendes Modul ist geändert.
- Der Abschnitt trägt die Datensätze der vier Speicher unverändert. Die Prüfung läuft ohne IndexedDB und rechnet jeden Fingerabdruck nach. Das Einspielen ersetzt den Bestand in einer Transaktion.
- Im Browser auf echtem IndexedDB belegt: frisches Profil mit gleichen Welthashes, Figurenzuordnung und Entwurf, zwölf Arten beschädigter Abschnitte ohne Änderung am Bestand, Abbruch mitten im Schreiben, Konflikt für ein offenes Spielfenster, leerer Abschnitt.

## Vertrag

Die Lieferung hält 9.12 ein und füllt Lücken. Übernommen in [technik.md 9.12](../../../technik.md):

- Der Export ohne IndexedDB wirft `unavailable`, statt einen leeren Abschnitt zu liefern. Ein leerer Abschnitt würde auf einem anderen Gerät dessen Bestand leeren.
- `conflict` heißt: Ein anderes Fenster hält die Datenbank in einer anderen Fassung offen. `too_new` gilt auch für eine Datenbank, die neuer ist als die App.
- `hash` im Prüfergebnis ist der Fingerabdruck an `rev`, also des Stands, den `library.open` lädt.
- Unbekannte Felder werden abgelehnt. `field` nennt die Stelle im Abschnitt, `message` ist ein ganzer Satz für die Nutzerin.
- Der Export schreibt nie, auch eine Datenbank älterer Fassung hebt er nicht an.

## Zusammenführung

`parts` nennt jetzt `glimmer/save/backup.js` (48 Dateien).

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                          # 226 von 226
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/1b.mjs      # 43 von 43, Lauf 1b/2026-12-02-02
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/1p.mjs      # 58 von 58, Lauf 1p/2026-12-02-03
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0c-p.mjs    # 64 von 64, Lauf 0c-p/2026-12-02-05
```

Protokolle: [Sicherung](../../1b/2026-12-02-02/protokoll.txt) mit [Messwerten](../../1b/2026-12-02-02/messwerte.json), [Weltspeicher](../../1p/2026-12-02-03/protokoll.txt), [Editorablage](../../0c-p/2026-12-02-05/protokoll.txt).

Messwerte der Wiederholung für eine Welt mit 20 300 Blockänderungen und 400 Deltas im Journal: Export 12,4 ms, Prüfung 63,1 ms, Einspielen samt Prüfung 80,3 ms, Abschnitt 1 963 487 Bytes.

## Offen

- Anschluss in `assets/js/os/apps/settings.js` und das Prüftor Systemsicherung (in 1I).
- Scheitert nach dem Glimmertal-Teil das Einspielen der Systemdaten, ist Glimmertal schon ersetzt. Die Reihenfolge prüft deshalb alles, bevor sie etwas ändert.
- Entwürfe haben keinen Konfliktschutz: Ein offener Baumeister in einem anderen Fenster kann einen eingespielten Entwurf wieder überschreiben.
- Vorschlag für den Weltspeicher: `store.confirm` soll nur einen Kopf mit gespeichertem Stand annehmen. Im Ablauf des gemeinsamen Sicherns kommt der andere Fall nicht vor.
- Nicht geprüft: Firefox und Safari, der Weg ohne `indexedDB.databases()`, Sicherungen mit sehr vielen Welten.
