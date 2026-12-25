# k16 · Nachbesserung: Bildtafel und weite Szenen auf dem Handy · 25.12.2026

**Anlass.** Prüfrunde zu PR #13 mit drei Mängeln zu [D9](../../../korrekturen.md#d9) und [D8](../../../korrekturen.md#d8). Der erste Lauf steht in [2026-12-24-01](../2026-12-24-01/BERICHT.md).

**Geprüfter Stand.** Zweig `glimmer/k16` nach dem Zusammenführen mit k02 (N2, N3, N5, N8, B8), k18, k04 (B11, B2, B20, B5) und k07 (N4), [`tests/browser/k16-partie.mjs`](../../../tests/browser/k16-partie.mjs), Port 8116, B als Handy mit 390 × 844. [protokoll.txt](protokoll.txt): 38 von 38. Zahlen in [messwerte.json](messwerte.json).

- **Mauszeiger.** Mit gefangenem Zeiger gibt die Tafel ihn frei, ein echter Mausklick erreicht „Seite neu laden“. Ohne die Korrektur sind beide Prüfungen rot.
- **Tafel und Pause.** Die Bildtafel liegt in jeder Reihenfolge [über der Pause](bild-weg-in-der-pause.jpg). Was darunter liegt, nimmt weder Fokus noch Tab an.
- **Tafel, Spielmenü und Flächen.** Ein offenes Spielmenü geht zu, wenn die Tafel kommt. Tab, Pfeile und W erreichen nichts darunter, auch nicht über dem Tagebuch oder wenn unter der Tafel eine Szene beginnt. Der erste Lauf fand hier einen Fehler: Die Szene nahm Fokus und Tasten an sich.
- **Sichtweite im Menü.** Der Knopf steht [hinter den Stimmen](handy-menue.jpg), behält beim Umstellen den Fokus und wirkt ohne Neuladen.
- **Weite Szenen.** Alle 49 Szenen je Abschnitt zweimal mit Sichtweite 6 und 4 verglichen, quer und hoch. Betroffen waren neben S20 und S25 auch S04 („Dann liegt ein Tal unter euch“) und S35 (Pims Inseln). [Vergleich](weite-szenen-handy-6-und-4.jpg), links 6, rechts 4. Diese vier tragen jetzt `wide: true`, [auf dem Handy](handy-das-tal-leuchtet.jpg) sind Dorf und Adern zu sehen.
- **Rückkehr zum Gerätewert.** Nach Überspringen, Abbruch, weichem Ende und Verbindungsabbruch gelten wieder 4 Teilstücke. Gewechselt wird bei geschlossener Blende, beim weichen Ende gleitet der Dunst.

**Offen (0T).** Bildrate dieser vier Szenen auf einem echten Handy, echter Grafikverlust.
