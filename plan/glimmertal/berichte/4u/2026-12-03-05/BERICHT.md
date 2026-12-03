# 4U · Erfolgreicher Wiederholungslauf auf dem 4I-Integrationsstand

Geprüft am 03.12.2026 auf `main` bei `37b01df` mit dem laufenden 4I-Integrationsdiff. Lokaler Server `http://127.0.0.1:8000`, Chromium `159.0.8154.6`, Node `v26.13.1`, Playwright `1.65.1`, macOS arm64, headless. Der korrigierte Browserprüflauf aus dem 4U-Zweig lief aus der Hauptwurzel mit `GLIMMER_ROOT` und `GLIMMER_URL` auf der Hauptarbeitskopie.

```sh
env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8000 \
  GLIMMER_PLAYWRIGHT="$PWD/plan/glimmertal/tests/node_modules/playwright" \
  node plan/glimmertal/.lokal/worktrees/4u/plan/glimmertal/tests/browser/4u.mjs
```

Alle 38 Browserprüfungen in Desktop-, Touch-Hoch- und Touch-Querformat bestanden. Der Tagebuchknopf ist 44 Pixel hoch und 108 beziehungsweise 93 Pixel breit. Die Dialoge liegen innerhalb der verfügbaren Fläche und haben keinen horizontalen Überlauf. Die Desktop-Rätselansicht zeigt „Trennen“ und „Verbinden“ als getrennte Antworten der Figuren. In der Touch-Karte bleibt die Ortsliste mit Figuren, Stein und Rufziel sichtbar. Die reine 4U-Suite bestand zusätzlich mit drei Prüfungen. [Protokoll](browser.log) · [Messwerte](messwerte.json) · [Desktop-Rätsel](raetsel-desktop.png) · [Touch-Karte](karte-touch.png)

Das Prüftor benutzt die ausgelieferten Glimmertal-Module mit kontrolliertem Weltstand. Die sichtbare Anordnung von Tagebuchknopf und Schrittanzeige in der tatsächlichen Store-Partie ist im [3UI-Lauf](../../3ui/2026-12-03-05/BERICHT.md) belegt.
