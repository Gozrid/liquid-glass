# 3I · Freie Platzmitte beim Blütenfest

Lauf vom 03.12.2026 auf Darwin arm64, Node.js v26.13.1, Chromium 159.0.8154.6 über Playwright 1.65.1. Die Arbeitskopie lief isoliert auf Port 8002. Sieben Modulprüfungen und neun Browser-Prüfpunkte bestanden. Die Konsole blieb frei von unerwarteten Meldungen. [Modulprüfung](unit.txt) · [Browserprotokoll](protokoll.txt) · [Messwerte](messwerte.json)

```sh
node --test plan/glimmertal/tests/unit/3d.test.mjs
python3 -m http.server 8002 --bind 127.0.0.1 --directory "$PWD"
GLIMMER_URL=http://127.0.0.1:8002 node plan/glimmertal/tests/browser/3i-fest.mjs
```

Der Browserlauf nutzte die Playwright-Installation der Hauptarbeitskopie über `GLIMMER_PLAYWRIGHT`. Beide Profile liefen vom Hof zum Platz. Von der freien Gasse aus konnten sie die Mitte der Bodenplatte direkt anvisieren. Fabius und Hedda ließen sich von unterschiedlichen Punkten aus ansprechen. Die gemeinsame Teilnahme und die anschließende Auftragsübergabe bestanden erneut. [Gruppe am Marktplatz](01-marktplatz.jpg) · [Festtafel](02-festtafel.jpg) · [Heddas Auftrag](03-hedda-auftrag.jpg)

Die vier Feste verteilen die zwölf Personen in Lindhain auf erreichbare Standplätze mit mindestens einer freien Zelle zwischen zwei Gästen. Rund um die Mitte bleibt ein Ring frei. Wenn ein Bauentwurf zu wenig erreichbare Fläche bietet, rücken Gäste auf den nächsten freien Standplatz zusammen. Ist kein Feststand erreichbar, wartet die Figur am Ausgangspunkt ihres Tagesablaufs.

Rosweths Gärtnerei zeigt Heu als Mulch. Die Modulprüfung baut eine neue Hofprobe auf und findet genau ein einsammelbares Saatgutbündel, an seiner ursprünglichen Stelle in der Kapitelauflage.
