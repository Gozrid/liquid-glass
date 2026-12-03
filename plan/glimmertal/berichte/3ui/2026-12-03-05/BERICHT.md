# 3UI · Store-Regression auf dem 4I-Integrationsstand

Geprüft am 03.12.2026 auf `main` bei `37b01df` mit dem laufenden 4I-Integrationsdiff, direkt aus der Hauptarbeitskopie. Der lokale Server lief unter `http://127.0.0.1:8000`. Frische Profile mit Chromium `159.0.8154.6`, Node `v26.13.1`, macOS arm64, headless. Desktop mit 1440 × 900 und simuliertes Tablet mit 1180 × 820. Der lokale Store installierte Glimmertal 0.8.

```sh
env -u HEADED GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/3ui.mjs
```

29 Prüfungen bestanden. Beide Profile traten dem gespeicherten Hof bei. Der Auftrag von Hedda und beide Truhen blieben erhalten. Inventar, Schnellleiste, Werkbank, Figurenansicht und Dorfgespräch waren bedienbar. [Protokoll](protokoll.txt) · [Messwerte](messwerte.json)

In beiden Partieaufnahmen steht das Tagebuch oben links direkt unter Datum, Energie und Münzen. Darunter zeigt das HUD „Schritt 1 von 4“ und den vollständigen Text zu „Eine ungeplante Landung“. Die beiden Elemente überdecken sich nicht. Am Desktop zeigt der Knopf das Kürzel J. Am Tablet steht dort der Textknopf ohne Kürzel. Das Menü rechts oben sowie die Touch-Flächen und die Schnellleiste im unteren Bereich bleiben von beiden Elementen frei. [Desktop-Partie](desktop-partie.png) · [Tablet-Partie](tablet-partie.png)
