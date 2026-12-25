# K10 · Bedienung lernen, Figur, Fotos, Morgenkarte (2026-12-25-02)

Geprüft: Arbeitskopie k10 nach dem Hineinmergen von `glimmer/korrekturen` (Stand mit k07), über http://127.0.0.1:8110. Aufruf und Teile stehen im Kopf von `tests/browser/k10.mjs`, alle Einzelprüfungen in `protokoll.txt`.

Am zusammengeführten Stand:

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 907 von 907 |
| `pruefen.mjs alle` | in Ordnung |
| `k10.mjs` (neu, alle Teile) | 62 bestanden, 0 fehlgeschlagen, Konsole sauber |
| `k02.mjs` | 162 / 0 |
| `k04-partie.mjs` | 94 / 0 |
| `2i-hof.mjs` | 187 / 1, siehe unten |
| `7a.mjs` | 28 / 1, siehe unten |
| `7a.mjs 7b 7g 7m 7f` | 71 / 0 |
| `k10.mjs b4` mit neuer Prüfung für den Umschalter „Tastatur“/„Touch“ | 34 / 0 |
| `2u.mjs`, `1k-u.mjs`, `0b-u.mjs` | 155 / 0, 104 / 0, 75 / 0 |

Vor dem Hineinmergen des Ziels, alle ohne Fehler: 1k 82, cs-system 39, cs-prolog 32, vollbild 27, 7n 49, 7k 8, 4i 16, 1u 130, k04-tafeln 91, 7u-editor 155, 4u 38, 3u.

Zwei Fehlschläge sind auch am unveränderten Ziel rot (Gegenläufe von k17 in einer eigenen Arbeitskopie des Ziels):

- `2i-hof`, „Regen … als Dauerschleife“: Auf einem Gerät ist die Lautstärke der Schleife 0.
- `7a`, Szene `7n-dorf`: Das Spielmenü öffnet sich nach dem Laden der Dorfwelt nicht innerhalb von fünf Sekunden. Der Lauf bricht dort ab, die Szenen 7b, 7g, 7m und 7f laufen deshalb getrennt.

## Bilder

- `b4-Computer-laufen.jpg`, `b4-Tablet-bauen.jpg`: Hinweiskasten beim ersten Spielen
- `b4-seite-tablet.jpg`, `b4-seite-hoch.jpg`: Seite „Steuerung“
- `b4-altwald.jpg`: Bedienung neben dem Schritt
- `b10-computer.jpg`: Figuren-Editor beim ersten Betreten
- `b12-menue-tablet.jpg`, `b12-foto.png`: „Foto aufnehmen“ und das Foto
- `b7-karte.jpg`: Morgenkarte

## Offen

- Echte Geräte (0T): iPad und Handy, besonders ein Tablet mit Tastatur.
