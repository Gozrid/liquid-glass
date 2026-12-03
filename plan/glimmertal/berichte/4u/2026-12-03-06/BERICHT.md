# 4U · Prüffixture auf dem eigenständigen Zweig

Geprüft am 03.12.2026 auf `glimmer/4u` bei `b2765f1` mit der Fixture-Korrektur. HTTP-Server unter `http://127.0.0.1:8015`, Node `v26.13.1`, Playwright `1.65.1`, Chromium `159.0.8154.6`, macOS arm64, headless.

```sh
env -u HEADED GLIMMER_URL=http://127.0.0.1:8015 node plan/glimmertal/tests/browser/4u.mjs
```

Alle 38 Browserprüfungen bestanden. Das Fixture speichert den Zustand unter `records.storySettings.main.peaceful` und leitet ihn im eigenständigen Zweig zusätzlich an die frühere `storyView`-Schnittstelle weiter. [Protokoll](browser.log) · [Messwerte](messwerte.json)
