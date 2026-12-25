# B6 · Ungesicherte Entwürfe im Baumeister · 25.12.2026

**Anlass.** Korrektur [B6](../../../korrekturen.md#b6): „Testwelt“ und das Schließen des Fensters verwarfen ungesicherte Änderungen ohne Rückfrage.

**Ergebnis.** „Testwelt“ [fragt](frage-testwelt.jpg), ob gesichert werden soll. Beim Schließen des Fensters sichert der Baumeister still. [Scheitert das Sichern](sichern-scheitert.jpg), bleibt er offen und sagt es.

**Geprüfter Stand.** `954b68f1` (mit k01, k03, k06), [`tests/browser/b6-entwurf.mjs`](../../../tests/browser/b6-entwurf.mjs), Chromium ohne Fenster und stumm. [protokoll.txt](protokoll.txt): 12 von 12, Konsole ohne Unerwartetes.

**Nachgestellt.** Den Umbau setzt ein Prüfhaken statt einer Eingabe, den vollen Speicher meldet eine ersetzte Datenbankfunktion.

**Grenze.** Schließt jemand den Browser-Tab oder lädt die Seite neu, sichert weiter nichts.
