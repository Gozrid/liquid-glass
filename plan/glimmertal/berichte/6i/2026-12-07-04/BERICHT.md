# Glimmertal 0.95 · Lokale Abnahme der Phase 6

Geprüfter Produktstand ist `68fb482` vom 07.12.2026 auf `glimmer/int`: Store-Fassung 0.95, Protokoll 8, Inhaltsstand 5, neue Geschichtswelten mit Generator 2 (Wildnis). Zwei getrennte Chromium-Profile installieren das Spiel über den lokalen fableOS-Store, tauschen Einladung und Antwort über die Lobby und führen je ihren eigenen Speicher. Alle Läufe auf diesem Rechner, kopflos und stumm, Node 26.14.0.

**Ergebnis.** Phase 6 ist lokal abgenommen. Die Geräteabnahme auf Desktop-Chrome und iPad Air und die Rückmeldung der Spielerinnen bleiben offen.

| Lauf | Stand | Umfang | Ergebnis |
| --- | --- | --- | --- |
| [2026-12-07-01](../2026-12-07-01/messwerte.json) | `75f78d6` | Prüfreihe ohne das Store-Tor, 48 Tore | 46 grün, 2 rot (`0b-u`, `1i-licht`) |
| [02](../2026-12-07-02/messwerte.json) | `adb2c6b` | die beiden roten Tore nach der Korrektur | 2 grün |
| [03](../2026-12-07-03/messwerte.json) | `4858b48` | reine Prüfungen und Store-Tor `6i` nach dem Zusammenführen von 6I-Store, dazu das Offline-Update | 637 von 637, `6i` 13 von 13, Update 26 von 26 |
| dieser Lauf | `68fb482` | ganze Prüfreihe, 49 Tore, dazu das Offline-Update 0.9 → 0.95 | 49 von 49 grün, Update 26 von 26 |

Dieser Lauf im Einzelnen ([messwerte.json](messwerte.json)): 637 von 637 reinen Prüfungen ([unit.txt](unit.txt)) und 48 Browser-Tore in 37 Minuten. 45 dieser Tore weisen ihre Prüfpunkte aus, zusammen 2203. Das Offline-Update lief direkt danach auf demselben Stand ([Protokoll](../../3i-update/2026-12-07-int-02/protokoll.txt)).

## Was die Abnahme belegt

- **Finale auf beiden Wegen.** Das Store-Tor `6i` hebt die 0.9-Musterwelt mit drei Gaben im Store auf Inhaltsstand 5 und spielt das Finale zu zweit einmal friedlich und einmal im Kampf: Ballon reparieren, Fahrt zu den Himmelsinseln, Harfen, Wächter, Krone, Herz, Abspann. Beide Wege enden mit denselben Fortschrittskennungen. [Protokoll](../../6i-store/2026-12-07-int-02/protokoll.txt) · [Bilder](../../6i-store/2026-12-07-int-02/)
- **Freies Formen.** Ein Bauwerk wird kopiert, als Blaupause gespeichert und gedreht und gespiegelt gesetzt. Zellen und Material stimmen auf beiden Geräten, Löschen fragt nach.
- **Nach dem Abspann.** Die Gastgeberrolle wechselt mit gleichem Fingerabdruck auf beiden Geräten. Beide besuchen den Hof, fahren mit dem Ballon zu den Himmelsinseln und zurück, feiern das Blütenfest des Folgejahrs mit gemeinsamer Gabe und bringen Heddas Nebengeschichte einen Schritt weiter. Die Musik wechselt zum Fest.
- **Musterwelt 0.95.** Der Export aus dem Startmenü liegt als `lindhain-nach-dem-abspann-0.95.glimmertal.world` unter `tests/fixtures/saves/`. Die reine Prüfung `unit/6i-store` lädt sie mit Welt-ID, Revision und Fingerabdruck.
- **Neue Welt.** Eine neue Geschichtswelt entsteht mit Generator 2 auf Inhaltsstand 5. Beide öffnen eine Schatzkiste der Wildnis und lesen eine Inschrift. Kiste, Beute und Inschrift bleiben nach Sichern und erneutem Öffnen. Die reine Prüfung `unit/6i` belegt für sechs Saatwerte, dass die Wildnis jede Kapitelmarke frei lässt.
- **Bestehende Welten.** Das Store-Update 0.9 → 0.95 hält alle 91 Paketdateien in beiden Profilen bytegenau im Offline-Cache. Die 0.9-Welt öffnet danach ohne Server zu zweit, steht auf Inhaltsstand 5 und behält Saatwert, gespeicherte Orte und die gesetzte Planke. [Migration 6P](../../6p/2026-12-07-03/BERICHT.md)
- **Pakete einzeln.** [Himmelsinseln und Finale 6FIN](../../6fin/2026-12-07-03) · [Folgejahr 6D](../../6d) · [Freies Formen 6S](../../6s/2026-12-07-01) · [Bedienung 6U](../../6u) · [Wildnis 7W](../../7w/2026-12-07-02/BERICHT.md) · [Klang und Musik je Ort 7T](../../7t/2026-12-07-01)

## Befunde

- **`0b-u`, Fehler im Spiel, behoben.** Die Anzeige ließ beim Abbauen zwei Lauscher der Knöpfe fürs Freie Formen zurück (seit 6U). `ui/hud.js` entfernt sie jetzt in `dispose()` (`adb2c6b`).
- **`1i-licht`, Fehler der Prüfung.** Das leuchtende Schrittziel des Prologs liegt über allem und stand vor der Haustür genau auf einem Messpunkt der Wiese. Der Punkt war nachts so hell wie der Schein, nicht wie der Boden. Die Prüfung behandelt Schrittziele jetzt wie Figuren als verdeckend (`17db3af`).
- **Offline-Update, Fehler der Prüfung (nachgetragen am Abend des 07.12.2026).** Im ersten Update-Lauf des Subagents ([6i-01](../../3i-update/2026-12-07-6i-01/protokoll.txt), 25 von 26) lag in Profil B direkt nach dem Update eine abweichende `glimmer/audio/music.js` im Cache. Die Abweichung ließ sich wiederholen ([7i-01](../../3i-update/2026-12-07-7i-01/protokoll.txt)): Es war der Inhalt von 0.9. Ursache war die Prüfung selbst. Sie wartete nicht auf das Ende des Updates, weil `waitForFunction` eine asynchrone Bedingung nicht abwartet, und las den Cache von Profil B, während der Store noch lud. Die alphabetisch ersten geänderten Dateien (`audio/music.js`, `audio/sounds.js`) waren dann noch die alten. Die Spur zeigt, dass der Store den neuen Inhalt lädt und schreibt ([7i-02](../../3i-update/2026-12-07-7i-02/protokoll.txt), [7i-03](../../3i-update/2026-12-07-7i-03/protokoll.txt)). Die Prüfung fragt jetzt ab, bis der Store die neue Fassung einträgt, und vergleicht nach dem Offline-Neustart beide Profile. Damit liefen drei Läufe in Folge 26 von 26 ([7i-04](../../3i-update/2026-12-07-7i-04/protokoll.txt)). Am Spiel und am Store war nichts zu ändern.
- Bei der Arbeit am Store-Tor fielen keine weiteren Fehler im Spiel auf. Alle Änderungen von 6I-Store liegen in den Prüfungen.

## Nicht geprüft

- Ein durchgehender Lauf von der Bruchlandung bis zum Leuchtbaum in einer einzigen Partie. Belegt ist die Geschichte in Etappen: Prolog und Altwald (`4i`), Spiegelsee, Kammgebirge und Dämmermoor (`5i`), Finale und Folgejahr (`6i`), jeweils auf der Musterwelt der Vorstufe. Der durchgehende Lauf gehört zur Abnahme 7Q.
- Der Weg mit Kampf durch Spiegelsee, Kammgebirge und Dämmermoor im Browser, wie schon bei [Phase 5](../../5i/2026-12-07-07/BERICHT.md). Im Finale ist der Kampfweg im Browser gespielt.
- Die übrigen Feste und Nebengeschichten des Folgejahrs im Store-Lauf. `6i` spielt das Blütenfest und einen Schritt bei Hedda. Das Tor `6d` spielt Lottes und Selmas Nebengeschichte bis zur Belohnung, aber auf einer Prüfseite und nicht in der Store-Partie. Die anderen Nebengeschichten und die Feste von Sommer, Herbst und Winter decken nur die reinen Prüfungen ab.
- Zielgeräte (iPad Air, zweiter Rechner), Firefox, echte Spielerinnen. Gehört hat die Klänge niemand.
- Der Subagent für 6I-Store wurde vor seiner Übergabe gestoppt. Einen eigenen Übergabebericht gibt es deshalb nicht, sein Nachweis sind die [Laufprotokolle](../../6i-store/).

## Wiederholen

```sh
python3 -m http.server 8040 --bind 127.0.0.1
# In einem zweiten Terminal, mit neuer Laufkennung
env -u HEADED GLIMMER_URL=http://127.0.0.1:8040 python3 plan/glimmertal/tests/phase2-pruefen.py --phase 6 <lauf>
env -u HEADED GLIMMER_UPDATE_PORT=8038 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/3i-update.mjs <0.95-Commit> 48256ef
```
