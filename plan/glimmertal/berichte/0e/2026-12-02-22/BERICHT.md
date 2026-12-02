# Korrektur nach der Abnahme von 1K · Figur des Gastgeräts nach erneutem Beitritt · 2026-12-02-22

**Anlass:** Bei der Verdrahtung von Phase 2 fiel auf, dass `resync()` in `play.js` die Zähler der Gegenstelle nicht zurücksetzt. **Ergebnis:** Der Fehler steckte auch im abgenommenen Hauptstand (Fassung 0.5). Er ist behoben und mit einer neuen Einzelprüfung abgesichert.

## Befund

Lädt nur das Gastgerät neu (Fenster geschlossen, Browser neu gestartet) und tritt wieder bei, behält die Gastgeberin ihre laufende Partie. Die neue Partie des Gastgeräts zählt ihre Bewegungsmeldungen wieder ab 1. Die Gastgeberin nahm nur Meldungen an, deren Zähler über dem letzten der alten Partie lag. Die Figur des Gastgeräts blieb deshalb so lange stehen, wie die vorige Sitzung gedauert hatte: Das Gastgerät sendet 30 Meldungen je Sekunde, auch im Stand. Bauen und Benutzen gingen weiter, nur das Laufen nicht.

Dasselbe galt umgekehrt für die Stände der Figuren, wenn die Gastgeberin neu startet und ihre Uhr ein paar Sekunden hinter dem liegt, was das Gastgerät zuletzt sah.

Die bisherigen Prüfungen bemerkten es nicht: Nach dem erneuten Beitritt prüften sie Blöcke und Stände, liefen aber nicht mit dem Gastgerät.

## Versuch

Zwei Profile über den Store auf Port 8000: A eröffnet, B tritt bei und läuft vier Sekunden. B schließt den Browser, öffnet neu und tritt wieder bei, dann 2,5 Sekunden vorwärts.

| Stand | Weg von B bei A nach dem erneuten Beitritt |
| --- | --- |
| vor der Korrektur (`3ce9969`) | 0 Blöcke |
| nach der Korrektur | 11 Blöcke |

## Korrektur

`play.js`, `resync()`: Nach jedem erneuten Abgleich beginnen der Bewegungszähler der Gegenstelle (`remote.seq`), der letzte gesehene Stand (`poseTick`) und der Puffer der Stände neu.

Neue Einzelprüfung in `browser/0e.mjs`: „nach dem Wiederbeitritt läuft B sofort wieder, die Gastgeberin rechnet die Bewegung“.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/        # 283 von 283
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/<prüfung>.mjs
```

| Prüfung | Ergebnis | Lauf |
| --- | --- | --- |
| `browser/0e.mjs` | 76 von 76 | [Protokoll](protokoll.txt) |
| `browser/1k.mjs` | 76 von 76 | [1k/2026-12-02-02](../../1k/2026-12-02-02/protokoll.txt) |
| `browser/1i-abnahme.mjs` | 92 von 92 | [1i-abnahme/2026-12-02-04](../../1i-abnahme/2026-12-02-04/protokoll.txt) |
| `browser/1i-licht.mjs` | 79 von 79 | [1i-licht/2026-12-02-04](../../1i-licht/2026-12-02-04/protokoll.txt) |
| `browser/1n.mjs` | 27 von 27 | [1n/2026-12-02-07](../../1n/2026-12-02-07/protokoll.txt) |

## Offen

Das Prüftor der Phase 2 (`browser/2i-hof.mjs`) wiederholt den Fall mit Hof: Das Gastgerät lädt mitten am Tag neu, tritt bei und läuft.
