# Integrierter Dorfstand auf Port 8000

Am 03.12.2026 liefen die Prüfungen unter macOS 27.2.1 auf arm64 mit Node 26.13.1, Playwright 1.65.1 und Chromium 159.0.8154.6. Spielstand war `0b6152d` mit dem anschließenden Prüfcommit `42f8fe4` für das Dorftor. Das lokale Projekt wurde per `python3 -m http.server 8000 --bind 127.0.0.1 --directory .` aus dem Hauptverzeichnis ausgeliefert.

| Aufruf aus dem Hauptverzeichnis | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/` | 469 bestanden. Ältere Weltdatei mit eigener Mauer im künftigen Dorf bleibt erhalten, die Bewohner finden ihre Standorte. [Node-Protokoll](node.txt) |
| `GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/2i-wasser.mjs` | 36 bestanden. 54 Hofquellen und das Dorfbecken, Graben, Bewässerung, Laden und Gastgeberwechsel geprüft. [Protokoll](wasser.txt) · [Messwerte und Bilder](../../2i-wasser/2026-12-03-01/messwerte.json) |
| `GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/3i-dorf.mjs` | Acht bestanden. Beide Profile sehen Heddas versetztes Haus, gemeinsamen Ruf und Rosweths Einkauf. Nach Neuladen und Rollenwechsel stimmen die Stände weiter überein. [Protokoll](dorf.txt) · [Bild von Heddas Tafel](../../3i-dorf/2026-12-03-04/04-hedda-gespraech.jpg) |

Der [Hofjahreslauf](../../3i-hof/2026-12-03-02/BERICHT.md) gehört zum selben produktiven Stand. Für die Schlussabnahme folgen Fest, Gemeinschaftstruhe und Store-Update.
