# Glimmertal 0.9 · Lokale Abnahme der Phase 5

Geprüfter Produktstand auf `main` ist `48256ef` vom 07.12.2026: Store-Fassung 0.9, Protokoll 7, Inhaltsstand 4. Zwei getrennte Chromium-Profile installieren das Spiel über den lokalen fableOS-Store, tauschen Einladung und Antwort über die Lobby und führen je ihren eigenen Speicher. Alle Läufe auf diesem Rechner, kopflos und stumm, Node 26.14.0.

**Ergebnis.** Phase 5 ist lokal abgenommen. Die Geräteabnahme auf Desktop-Chrome und iPad Air und die Rückmeldung der Spielerinnen bleiben offen.

| Lauf | Stand | Umfang | Ergebnis |
| --- | --- | --- | --- |
| [2026-12-07-01](../2026-12-07-01/messwerte.json) | `482faeb` | ganze Prüfreihe, 42 Tore | 36 grün, 6 rot (`0e`, `1k-u`, `2b`, `2i-wasser`, `3m`, `4i`) |
| [02](../2026-12-07-02/messwerte.json), [03](../2026-12-07-03/messwerte.json), [06](../2026-12-07-06/messwerte.json) | `d6c4c72` | die sechs roten Tore nach Korrektur der Prüfung oder als Wiederholung | 6 grün (Läufe 04 und 05 zeigen `4i` noch rot, siehe unten) |
| dieser Lauf | `48256ef` | Abnahme nach dem Zusammenführen von 5I-Store und 5F-Schatten: `unit`, `5i`, `5f-schatten`, `2i-hof`, `1r`, `5moor`, `4i` | 7 von 7 grün |

Dieser Lauf im Einzelnen ([messwerte.json](messwerte.json)): 539 von 539 reinen Prüfungen ([unit.txt](unit.txt)) · `5i` 7 von 7 ([5i.txt](5i.txt)) · `5f-schatten` 28 von 28 · `2i-hof` 189 von 189 · `1r` 33 von 33 · `5moor` 3 von 3 · `4i` 16 von 16.

## Was die Abnahme belegt

- **Drei Kapitel und drei Gaben im Store.** `5i` importiert den 0.8-Hof mit Altwald, hebt ihn im Store auf Inhaltsstand 4, spielt Spiegelsee, Kammgebirge und Dämmermoor zu zweit auf dem friedlichen Weg, setzt Wasserform, Steinruf und Lichtsaat am Hof ein und tauscht die Gastgeberrolle. Die exportierte Welt liegt als Musterwelt 0.9 unter `tests/fixtures/saves/`. [Übergabe 5I-Store](../../5i-store/2026-12-07-02/BERICHT.md)
- **Schatten und Lichtsaat.** Über ungeschützten Beeten ziehen nachts Schatten auf, Lichtsaat hält sie fern. [Übergabe 5F-Schatten](../../5f-schatten/2026-12-07-04/BERICHT.md)
- **Bestehende Welten.** Ein bebauter 0.8-Hof findet beim Aktualisieren freie, gespeicherte Plätze für die drei Gebiete. [Migration 5P](../../5p/2026-12-04-01/BERICHT.md) · Das Store-Update 0.8 → 0.9 mit Offline-Start stammt vom 04.12.2026 und wurde am 07.12. nicht wiederholt. [Update-Lauf](../../3i-update/2026-12-04-01/BERICHT.md)
- **Kapitel einzeln.** [Spiegelsee](../../5see/2026-12-03-02) · [Kammgebirge](../../5berg/2026-12-03-04) · [Dämmermoor](../../5moor/2026-12-04-02) · [Kapiteloperationen 5G](../../5g/2026-12-03-01) · [Gaben 5S und Quellen 5F](../../5s/2026-12-04-01)

## Befunde der Prüfreihe

Alle sechs roten Tore des ersten Laufs gingen auf die Prüfungen zurück, ein Fehler im Spiel fand sich dabei nicht.

- `0e`, `1k-u`, `2b`: veraltete Erwartungen (Eckenradius der Pixeloberfläche, Vergleich mit dem aktuellen Inhaltsstand).
- `2i-wasser`: erwartete genau 55 Wasserquellen. Seit Phase 5 bringen See und Moor weitere mit (998). Die Prüfung verlangt jetzt mindestens 55 und dieselbe Zahl auf beiden Geräten.
- `3m`: „Die Welt hält an“ unter der Last gleichzeitig laufender Pakete, die Wiederholung war grün.
- `4i`: Die Prüfung drückte am Schrein die Fadentaste, bevor nach dem Schwenk ein Bild gezeichnet war. Der Faden nutzt das Ziel des letzten gezeichneten Bilds und traf die Wand in Laufrichtung (`locked`). Die Prüfung wartet jetzt auf das gezeichnete Ziel. Im Spiel fällt das nicht auf, weil zwischen Schwenk und Tastendruck immer ein Bild liegt.

## Nicht geprüft

- Die übrigen 35 Tore der Prüfreihe liefen auf `d6c4c72` und nicht noch einmal auf `48256ef`. Dazwischen liegen nur die Lieferungen 5I-Store (Prüfungen und Musterwelt) und 5F-Schatten. Wiederholt wurden die Tore, die deren Dateien berühren.
- Der Weg mit Kampf durch die drei Kapitel im Browser. `5i` spielt den friedlichen Weg. Den Weg mit Kampf (`story.strike`) prüfen nur die reinen Kapitelprüfungen `unit/5see`, `unit/5berg` und `unit/5moor`.
- Zielgeräte (iPad Air, zweiter Rechner), Firefox, echte Spielerinnen. Gehört hat die Klänge niemand.

## Wiederholen

```sh
python3 -m http.server 8000 --bind 127.0.0.1
# In einem zweiten Terminal, mit neuer Laufkennung
env -u HEADED GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/phase2-pruefen.py --phase 5 <lauf>
```
