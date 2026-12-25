# S7 · Tausch ohne Mischung · 25.12.2026

**Anlass.** Prüfung von PR #15: War beim Tausch der Speicher voll, startete dauerhaft eine Mischung aus alten und neuen Modulen.

**Ergebnis.** Der Tausch legt nur noch eine Marke um. Bis zum Umzug in die festen Caches kommt jede Datei aus `fableos-next`. In keinem der geprüften Fälle startete eine Mischung.

**Geprüfter Stand.** `00cc3160` gegen `origin/main`, [`tests/browser/3i-update.mjs`](../../../tests/browser/3i-update.mjs), stumm. [protokoll.txt](protokoll.txt): 62 von 62. Danach änderte `a5798e6e` nur die Prüfung zum Umzug bei 50 KB, der Tauschteil lief damit dreimal 36 von 36.

**Grenzen.** Bei 50 KB freiem Speicher blieb der Umzug in einem früheren Lauf stecken, weil Chromium gelöschten Platz verzögert freigibt. Es startet dann weiter die ganze neue Fassung, eine neue Suche gelingt aber erst nach dem Umzug. Safari ist nicht geprüft.
