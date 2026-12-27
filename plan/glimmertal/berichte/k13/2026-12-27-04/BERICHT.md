# K13 · Nachbesserung nach der zweiten Prüfrunde (2026-12-27-04)

Geprüft: Zweig `glimmer/k13`, über http://127.0.0.1:8113. Alle Einzelprüfungen von `k13.mjs` stehen in `protokoll.txt`, die Lage von Zeile, Schritt und Flächen in `messwerte.json` unter `schritt`.

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1003 / 0 |
| `szenen/pruefen.mjs alle` | alles in Ordnung |
| `k13` · `k19` | 418 / 0 · 82 / 0 |
| `1u` · `2u` · `6u` | 130 / 0 · 155 / 0 · 139 / 0 |
| `echt-touch` | 24 / 0 |

Neuer Teil `schritt` in `k13.mjs`: Touch-Gerät hochkant, keine Einladung, Schritt „Die Lichtsaat“ mit drei Sätzen, eine wartet schon. Alle fünf Gaben, Freies Formen auch mit einem Bauwerk in der Hand, je mit und ohne lange Meldung und Hinweis am Fadenkreuz.

Gegenprobe: Der Teil `schritt` mit `ui/hud.js` von `767e8701` ergibt 119 / 104, bei 390 × 844 rot für alle Gaben.

## Was am Handy zu sehen ist

| Größe | mit Gabe in der Hand |
| --- | --- |
| 390 × 844, 430 × 932 | Name, „bereit“ und Richtung, bei Platz auch „Schritt 4 von 5“. Nichts verdeckt |
| 375 × 812 | Name und „bereit“. Die Richtung entfällt, wo die Höhe nicht reicht. Nichts verdeckt |
| 360 × 640, 320 × 568 | Der Schritt entfällt ganz, dafür ist kein Platz. Die Zeile der Gabe liegt dort weiter auf Flächen |

## Offen

- Kleine Handys (360 × 640, 320 × 568): Flächen und Anzeigen haben zusammen keinen Platz, auch ohne Gabe. Die Zeile der Gabe liegt bei 360 × 640 auf „Faden“ und „Vorschlag“, mit langer Meldung auf bis zu sechs Flächen.
- Ohne Gabe liegt ein so langer Schritt bei 390 × 844 mit 14 px auf „Geste“ und 5 px auf „Benutzen“. Der Teil `schritt` misst das nur.
- Echte Geräte (0T).
