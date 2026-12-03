# 4U · Erster Wiederholungslauf auf dem 4I-Integrationsstand

Geprüft am 03.12.2026 auf `main` bei `37b01df` mit dem laufenden 4I-Integrationsdiff. Lokaler Server `http://127.0.0.1:8000`, Chromium `159.0.8154.6`, Node `v26.13.1`, macOS arm64, headless.

```sh
env -u HEADED GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/4u.mjs
```

Sechs Desktop-Prüfungen bestanden, darunter die Karte mit versetztem Story-Stein und die Abmessungen von Tagebuchknopf und Dialog. Danach wartete der Test 30 Sekunden vergeblich auf die Antworten zum friedlichen Rätsel. Sein Fixture setzt `data.peaceful` und reicht diesen Wert in den Optionen an `storyView` weiter. Der integrierte Story-Interpreter liest die Einstellung inzwischen aus `records.storySettings.main.peaceful`. Das Fixture lieferte daher weiterhin den Kampfzustand. Die Tablet-Prüfungen wurden in diesem Lauf wegen des Abbruchs nicht erreicht. [Protokoll](browser.log) · [Messwerte](messwerte.json)
