# K25 · Nachbesserung zu W5 und W6 (2026-12-31-02)

Geprüft: Zweig `glimmer/k25` auf 876277cc. Anlass waren zwei Mängel aus der Prüfung des PR. Die Werte ersetzen die Zeile zum Kupferschwert im [Bericht vom 28.12.](../2026-12-28-01/BERICHT.md).

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1084 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k25` | 34 / 0 |
| `7k` | 8 / 0 |
| `7q` | 60 / 0 |

## Kupferschwert (W5)

Das Schwert reicht 2,8 statt 2,4 Blöcke. Berührungen je Nacht zu zweit, ungeübt (0,7 s Reaktion, 65 % Treffer), Mittel über 20 Würfe, `tests/kampf.mjs mittel`:

| Waffe | Startwert 20261207 | 5 | 77 |
| --- | --- | --- | --- |
| Hand | 13,8 | 10,8 | 13,8 |
| Wanderstab (3,2 Blöcke) | 3,0 | 1,8 | 3,6 |
| Kupferschwert, vorher 2,4 | 8,0 | 4,5 | 8,1 |
| **Kupferschwert, jetzt 2,8** | **3,3** | **2,6** | **4,9** |
| Schleuder | 0,0 | 0,0 | 0,2 |
| Glimmerlaterne | 2,5 | 1,4 | 2,0 |

Geübt gespielt bleibt es mit jeder Waffe bei 0 Berührungen, mit der bloßen Hand in Welt 77 bei einer.

## Ecken (W6)

Steinraum mit Dach, ohne die vier Ecksäulen, ein Schatten kommt schräg von außen: 60 Anläufe aus vier Richtungen.

| Stand | Anläufe mit Berührung |
| --- | --- |
| vorher (a96a5f74) | 17 |
| jetzt | 0 |

Gegenprobe auf Hängenbleiben: je 204 s Nacht an 48 Plätzen, im Gelände und zwischen dicht gestreuten Säulen, mit 488 Schatten. Vorher und jetzt gleich sind Zahl der Schatten, Berührungen (432 gezählt) und vergebliche Wegstücke (641). Kein Wesen war unter der Welt, keines blieb länger als 98 s.
