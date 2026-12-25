# B3 · Fenster beim Drehen · 24.12.2026

**Anlass.** Korrektur [B3](../../../korrekturen.md#b3): Nach dem Drehen ragten Fenster über den Rand, und die alte Größe war danach verloren.

**Ergebnis.** `wm.js` passt Fenster in die neue Fläche ein und merkt sich die gewünschte Größe. Auf kleiner Fläche (schmaler als 720 oder niedriger als 500) vergrößert es sie von selbst und gibt auf großer Fläche die alte Lage zurück.

**Geprüfter Stand.** `954b68f1` (mit k01, k03, k06), [`tests/browser/fenster.mjs`](../../../tests/browser/fenster.mjs), Chromium ohne Fenster und stumm. [protokoll.txt](protokoll.txt): 20 von 20, Konsole ohne Unerwartetes.

| Fläche | Glimmertal-Fenster | Touch-Flächen frei im Bild |
| --- | --- | --- |
| quer | 1100 × 688 | 21 von 21 |
| [hochkant](partie-hochkant.jpg), 820 × 1180 | 804 × 720 | 21 von 21 |
| zurückgedreht | 1100 × 688 | 21 von 21 |

Notizen (740 × 500) bleiben dabei unverändert, siehe [Schreibtisch hochkant](hochkant.jpg).

**Offen.** Drehen auf einem echten iPad und Handy. Hier ändert die Prüfung nur die Größe der Browserfläche.
