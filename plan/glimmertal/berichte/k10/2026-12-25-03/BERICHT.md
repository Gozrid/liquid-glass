# K10 · Bedienung lernen, Figur, Fotos, Morgenkarte (2026-12-25-03)

Geprüft: Arbeitskopie k10 nach dem Hineinmergen von `glimmer/korrekturen` (Stand mit k05, k07, k12, k16), über http://127.0.0.1:8110. Aufruf und Teile stehen im Kopf von `tests/browser/k10.mjs`, alle Einzelprüfungen in `protokoll.txt`.

Am Stand, der k05, k07, k12 und k16 enthält:

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 919 von 919 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k10.mjs` (neu, alle Teile) | 65 bestanden, 0 fehlgeschlagen, Konsole sauber |
| `k02.mjs` | 162 / 0 |
| `k12.mjs` | 31 / 0 |
| `k16-partie.mjs` | 38 / 0 |
| `k04-tafeln.mjs` | 91 / 0 |
| `2u.mjs` | 155 / 0 |

Am Stand davor (mit k07, ohne k05, k12 und k16): k04-partie 94 / 0, `7a 7b 7g 7m 7f` 71 / 0, 1k-u 104 / 0, 0b-u 75 / 0, 2i-hof 187 / 1, 7a im Gesamtlauf 28 / 1.

Vor k07, alle ohne Fehler: 1k 82, cs-system 39, cs-prolog 32, vollbild 27, 7n 49, 7k 8, 4i 16, 1u 130, 7u-editor 155, 4u 38, 3u.

Die zwei Fehlschläge sind auch am unveränderten Ziel rot (Gegenläufe von k17 in einer eigenen Arbeitskopie des Ziels):

- `2i-hof`, „Regen … als Dauerschleife“: Auf einem Gerät ist die Lautstärke der Schleife 0.
- `7a`, Szene `7n-dorf`: Das Spielmenü öffnet sich nach dem Laden der Dorfwelt nicht innerhalb von fünf Sekunden. Der Lauf bricht dort ab, die folgenden Szenen 7b, 7g, 7m und 7f liefen deshalb getrennt. Der Rest von `7n-dorf` ist damit am zusammengeführten Stand nicht geprüft.

Ein Gesamtlauf der reinen Prüfungen brach unter hoher Last einmal bei „Hofjahr“ am Zeitlimit ab (57 s). Einzeln und im nächsten Gesamtlauf war die Prüfung grün.

## Bilder

- `b4-Computer-laufen.jpg`, `b4-Tablet-bauen.jpg`: Hinweiskasten beim ersten Spielen
- `b4-seite-tablet.jpg`, `b4-seite-hoch.jpg`, `b4-seite-umschalter.jpg`: Seite „Steuerung“
- `b4-altwald.jpg`: Bedienung neben dem Schritt
- `b10-computer.jpg`: Figuren-Editor beim ersten Betreten
- `b12-menue-tablet.jpg`, `b12-foto.png`: „Foto aufnehmen“ und das Foto
- `b7-karte.jpg`: Morgenkarte

## Offen

- Echte Geräte (0T): iPad und Handy, besonders ein Tablet mit Tastatur.
