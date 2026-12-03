# Gästemenü nach dem Sichern

Am 03.12.2026 wurde der Lauf auf Port 8000 mit demselben Chromium- und Node-Stand wie in [Lauf 02](../2026-12-03-02/BERICHT.md) wiederholt. Im ersten Versuch auf Port 8001 hatte Escape das erwartete Menü nicht geöffnet. Das Dorf-Prüftor stellt die Uhr über einen Tageswechsel und wartet jetzt auf das Ende der Morgenkarte, die eine Taste zum Schließen verbraucht. Im Anschluss öffnet der Gast das Spielmenü und setzt die Partie über „Weiter“ fort.

`GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/3i-dorf.mjs` bestand alle neun Prüfschritte, einschließlich gemeinsamer Sicherung, Wiederöffnung und Gastgeberwechsel. [Protokoll](dorf.txt) · [Messwerte](../../3i-dorf/2026-12-03-05/messwerte.json)
