# 5I · Erster Store-Lauf am 04.12.2026

Zwei frische Chromium-Profile installierten die Store-Fassung 0.9 und verbanden sich in der importierten 0.8-Musterwelt. Der Lauf brach bei der Abfrage des Kapitelstands ab. Die Prüfung las nach dem Lobbyübergang den Zustand vor der ersten Inhaltsrevision. Das Prüftor wartet nun auf die neuen Kapitel-Datensätze auf beiden Profilen. Die Verbindung dauerte 382 ms. Die Browser meldeten keine unerwarteten Konsoleneinträge.

Aufruf für diesen Lauf und die Wiederholungen:

```sh
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/5i.mjs
```

Der Aufruf lief aus dem Paketworktree mit `GLIMMER_ROOT` auf der Hauptarbeitskopie für Serververgleich, Playwright und Eingabedatei. Node v26.13.1, Playwright 1.65.1, Chromium 159.0.8154.6, macOS. Beide Profile waren privat und headless.

[Protokoll](protokoll.txt) · [Messwerte](messwerte.json)
