# Router-Tor: Codetausch und Aussetzer der Leitung

25.12.2026 · Paket k07 (N4) · Ergebnis: **grün, 28 von 28**, ohne Nachschub rot

```sh
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-router.mjs
```

Zwei nachgebildete Router ([router.mjs](../../../tests/router.mjs)), Chromium 159 und Firefox 159 auf einem Rechner. Der Codetausch mit 5, 20, 90 und 300 s Wartezeit bleibt in beiden Browsern grün.

## Ganze Partie, Gast am Tablet

| Ausfall | Ergebnis |
|---|---|
| 10 s | Tafel auf beiden Geräten nach 7,0 s, die Uhren stehen. 1,9 s nach dem Ende läuft die Partie ohne neue Codes weiter, mit gleichem Fingerabdruck. Was beide zu Beginn des Ausfalls taten, gilt. |
| 150 s | Nach 125 und 128 s stehen beide bei „Neue Einladung“ und „Erneut beitreten“. |

![Tafel während des Ausfalls](ausfall-tafel.png)

## Verbindungsschicht

Beide Seiten senden zehn Nachrichten je Sekunde. „Heilt“ heißt: Jede davon kommt der Reihe nach an.

| Ausfall | Chromium | Chromium ohne Nachschub | Firefox | Firefox ohne Nachschub |
|---|---|---|---|---|
| 5 s | heilt | heilt | heilt | heilt |
| 10 s | heilt | heilt | heilt | heilt |
| 20 s | heilt | bleibt auf `failed` | heilt | heilt |
| 30 s | heilt | bleibt auf `failed` | schließt nach 30 s | schließt nach 30 s |
| 60 s | heilt | bleibt auf `failed` | schließt nach 30 s | schließt nach 30 s |
| 100 s | heilt | bleibt auf `failed` | schließt nach 30 s | schließt nach 30 s |

Geheilt war die Verbindung jeweils nach höchstens 3,1 s. Messwerte: [grüner Lauf](messwerte.json) · [Gegenprobe ohne Nachschub](../2026-12-25-02/messwerte.json), nur Teil 3, 5 bestanden, 4 rot.

## Gibt Firefox auch in laufender Partie endgültig auf?

Ja, etwa 30 s nach Beginn des Ausfalls, und der Nachschub ändert daran nichts. Eine zusätzliche Reihe mit je vier Verbindungen (einmalige Messung, kein Teil des Tors):

| Ausfall | geheilt mit Nachschub | geheilt ohne Nachschub |
|---|---|---|
| 10, 15, 18, 20 und 22 s | je 4 von 4 | je 4 von 4 |
| 25 s | 1 von 4 | 1 von 4 |
| 28 s | 0 von 4 | 0 von 4 |

Firefox meldet dann `failed` und schließt im selben Moment die Kanäle. Glimmertal zeigt sofort die Tafel mit neuen Codes, niemand wartet die zwei Minuten ab. Nach einem geheilten Ausfall meldet Firefox `connected` erst einige Sekunden später, weit vor Ablauf der Nachfrist.

**Offen für die Geräteprobe 0T.** Safari, das gesperrte iPad und der Wechsel vom WLAN ins Mobilnetz.
