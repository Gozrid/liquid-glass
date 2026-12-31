# K28 · Dorf und Geschichte: G8, G4, G11, G19 (2026-12-28-02)

Geprüft: Zweig `glimmer/k28` mit den Ständen von `glimmer/k20` (295cc375) und `glimmer/k21` (9f2299b6). Aufruf und Teile stehen im Kopf von `tests/browser/k28.mjs`. Bilder und Messwerte sind vom 28.12.2026, die letzten Läufe vom 31.12.2026.

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1074 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k28` (neu, vier Teile) | 35 / 0 |
| Szenentor S42 bis S45 | 72 / 0 |
| Szenentor `altwald.ankunft`, `kammgebirge.ankunft`, `neben.brannik`, `finale.ballonfahrt` | 62 / 0 |
| `cs-spiegelsee` | 52 / 0 |
| `cs-system` | 45 / 0 |
| `cs-abnahme --weg friedlich`, vom Absturz bis zu den Festen | 349 / 2, alle 53 Szenen von selbst und in der richtigen Reihenfolge. Danach brach der Lauf im Teil wiedersehen ab, weil die Zeitgrenze der eigenen Hintergrundaufgabe den Browser beendete. Rot sind deshalb zwei Punkte: der Abbruch selbst und die Schlussprüfung „keine Szene wurde übersprungen“, die keine Daten mehr bekam. Für 52 der 53 Szenen ist einzeln belegt, dass sie als gespielt vermerkt sind |
| `cs-abnahme --weg friedlich --ab wiedersehen`, wiederholt am Stand dieses Laufs | 6 / 0 |
| `cs-abnahme --weg alt` | 27 / 0 |
| `cs-abnahme --weg kampf` | nicht gelaufen |
| `7q` | 64 / 0 |
| `k21` | 19 / 0 |
| `7a` · `7n` · `4g` | 101 / 0 · 50 / 0 · 44 / 0 |
| `4i` · `4p` · `5i` · `5moor` | 18 / 0 · 5 / 0 · 10 / 0 · 3 / 0 |
| `6i` · `6p` · `6fin` | 16 / 0 · 4 / 0 · 3 / 0 |
| `3i-dorf` · `3i-fest` · `k11` Teil g7 | 9 / 0 · 9 / 0 · 15 / 0 |
| `5see` | ohne Fehler beendet, das Tor zählt nicht |

`k11` lief davor mit den Teilen g7, b1 und g24: 24 / 1. Der eine Punkt erwartete auf der Kapitelkarte noch den Spiegelsee statt Ole. Er ist angepasst, danach lief nur g7.

## Jahresskript

`skripte/jahr.mjs` aus dem Review: Kein Satz außerhalb der Feste kommt in 56 Tagen öfter als fünfmal vor, erlaubt sind acht. Je Person sind es 19 bis 21 verschiedene Antworten, bei Fabius 12 in 12 Gesprächen.

## Szenen

S42 bis S45 sind in allen vier Formaten im Bilderbogen angesehen. Bei S45 stand die Kamera im ersten Abschnitt zu nah, die Runenzeile war abgeschnitten. Das ist behoben.

## Was an älteren Toren veraltet war

- **`szene.mjs`:** Im Format quer verdeckte „Bitte hochkant“ (B15) das Tagebuch. Das Tor tippt jetzt „Trotzdem weiter“.
- **`cs-system.mjs`:** Die Musterwelten 1.1 aus k21 bringen gesehene Szenen mit. Das Tor verlangt jetzt, dass diese unverändert bleiben, und weiter, dass nichts nachträglich beginnt.
- Tore, die Kapitel spielen, gehen über Auftakt und Heimkehr (`tests/browser/dorf-hilfen.mjs`).

## Bilder

- `ole-geredet-A.jpg`, `ole-geredet-hoch.jpg`: Satz des Tages, danach „Heute schon geredet“ (G8)
- `brannik-geben-A.jpg`: „Geben · Glimmererz“ an der Esse (G4)
- `karte-uebermorgen-A.jpg`: Fest auf der Morgenkarte (G11)
- `dorfseite-hoch.jpg`: nächstes Fest und Fabius' Tage (G11)
- `fest-jahr-1.jpg`, `fest-jahr-2.jpg`: dasselbe Fest im ersten und zweiten Jahr (G19)
