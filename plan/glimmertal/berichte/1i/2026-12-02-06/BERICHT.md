# 1I · Lieferung 1N zusammengeführt · 2026-12-02-06

**Anlass:** Lieferung 1N (dauerhafte Wiederaufnahme) prüfen und in den Hauptstand nehmen. **Ergebnis:** bestanden, zusammengeführt. Das Protokoll steht jetzt auf Fassung 2.

Geprüfte Lieferung: Commit `bf23c97` auf `glimmer/1n` (Basis `632239e`), [Bericht des Pakets](../../1n/2026-12-02-01/BERICHT.md) mit zwei Bildern. Integrationsadresse `http://127.0.0.1:8000`.

## Prüfung der Lieferung

- Geändert sind `net/sync.js`, `net/protocol.js` und `ui/lobby.js`, dazu Prüfungen, Testseite und Bericht. Neue ausgelieferte Dateien gibt es nicht, `parts` bleibt bei 42 Dateien.
- Der Abgleich läuft mit dem flüchtigen Speicher der Phase 0 unverändert: Die Sitzung des Hauptstands besteht den Koop-Lauf über den Store ohne Anpassung.
- Mit einem Speicher nach [technik.md 9.2](../../../technik.md) gleicht er über den Verlauf ab. Geprüft gegen den Speicherersatz: älteres Profil eröffnet und bleibt Gastgeberin, auseinandergelaufene Stände mit Wahl, Übertragung von 1 MiB mit Unterbrechung, gemeinsames Sichern, Herzschlag.

## Vertrag

Ergänzungen des Pakets, alle rückwärtsverträglich, übernommen in [technik.md 9.9](../../../technik.md): `hello.history`, Urteil über `request`, `syncBegin.mode`, Zähler der Wahl (`choose { pick, n, seen }`, `agreed`), Fehlerkennungen des gemeinsamen Sicherns, steuerbare Zeit in Prüfungen.

## Zusammenführung

- `VERSIONS.protocol` und `SUPPORTED.protocol` stehen auf 2. Einladungs- und Antwortcodes beginnen mit `GLIM2-`.
- Drei reine Prüfungen und der Browserlauf der Verbindung nahmen Protokoll 2 fest als „neuere Fassung“ an. Sie rechnen jetzt von der ausgelieferten Fassung aus (`VERSIONS.protocol + 1`). Die Testseite der Verbindung nennt dafür die eigene Fassung in `lab.versions`.
- Der Browserlauf der Verbindung schrieb den Ordner der Arbeitskopie ausgeschrieben ins Protokoll. Er nutzt jetzt `WHERE` wie die anderen Läufe.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                          # 175 von 175
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/1n.mjs      # 27 von 27, Lauf 1n/2026-12-02-02
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0d-n.mjs    # 54 von 54, Lauf 0d-n/2026-12-02-04
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs      # 75 von 75, Lauf 0e/2026-12-02-12
```

Protokolle: [Wiederaufnahme](../../1n/2026-12-02-02/protokoll.txt), [Verbindung](../../0d-n/2026-12-02-04/protokoll.txt), [Koop über den Store](../../0e/2026-12-02-12/protokoll.txt). Die Bilder dieser Wiederholungen sind nicht abgelegt, die Bilder der Lieferung liegen im Bericht des Pakets.

Der erste Lauf der Verbindung fiel in Schritt 6 (unverträgliche Fassung): Der Gast mit „Protokoll 2“ war nach der Anhebung nicht mehr neuer. Nach der Anpassung besteht der Lauf vollständig.

Messwerte der Wiederholung: Stille nach 6 671 ms erkannt (Frist 7 000 ms ab der letzten Nachricht), der eigene Aussetzer von 11 s löst keine Pause aus.

## Offen

- Wiederholung des Laufs `browser/1n.mjs` gegen den echten Weltspeicher aus 1P (in 1I).
- Anschluss in der Sitzung: Bibliothek, Wahl, gemeinsames Sichern, Bitte des Gastgeräts (in 1I).
- Wahlfläche auf dem iPad (0T): geprüft ist nur 520 px Fensterbreite im Testbrowser.
