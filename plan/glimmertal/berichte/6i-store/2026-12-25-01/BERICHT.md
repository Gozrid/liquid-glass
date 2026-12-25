# S13 · „Entfernen“ im App Store · 25.12.2026

**Anlass.** Korrektur [S13](../../../korrekturen.md#s13): Der App Store versprach beim Entfernen das Löschen aller Daten, die Welten blieben aber liegen.

**Ergebnis.** Bei Glimmertal sagt der [Dialog](entfernen.jpg), dass Welten und Baumeister-Entwürfe auf dem Gerät bleiben. Alle anderen Apps zeigen den bisherigen Text. Nach dem erneuten Laden [stehen alle Welten wieder da](wieder-da.jpg).

**Geprüfter Stand.** `954b68f1` (mit k01, k03, k06), ganzer Lauf von [`tests/browser/6i.mjs`](../../../tests/browser/6i.mjs), neu ist Station 9 „Entfernen“ (einzeln mit `GLIMMER_6I_AB=9`). [protokoll.txt](protokoll.txt): 16 von 16, Konsole ohne Unerwartetes.
