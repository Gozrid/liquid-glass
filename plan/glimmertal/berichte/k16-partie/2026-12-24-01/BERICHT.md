# k16 · Grafikverlust und Sichtweite in der Partie · 24.12.2026

**Anlass.** Korrekturen [D9](../../../korrekturen.md#d9) und [D8](../../../korrekturen.md#d8). Vertrag: [technik.md 16.15](../../../technik.md).

**Geprüfter Stand.** Zweig `glimmer/k16` nach dem Zusammenführen mit `glimmer/korrekturen`, [`tests/browser/k16-partie.mjs`](../../../tests/browser/k16-partie.mjs), Port 8116, zwei Profile, B als Handy mit 390 × 844. [protokoll.txt](protokoll.txt): 22 von 22. Zahlen in [messwerte.json](messwerte.json).

- **D8.** Das Handy startet mit 4 Teilstücken (288 geladen), der Computer mit 6 (480). Umschalten im [Spielmenü](handy-menue.jpg) wirkt sofort: mittel 396, weit 480, nah 288. Die Wahl gilt nach dem Neustart weiter.
- **D9.** Kehrt das Bild nach 1 s zurück, erscheint nichts. Bleibt es weg, kommt [die Tafel](bild-weg.jpg) nach 3,0 s, bei gescheitertem Neuaufbau sofort. Im Hintergrund zählt die Zeit nicht. Kommt das Bild doch zurück, schließt sich die Tafel. „Seite neu laden“ sichert vorher: Revision 265 vor dem Knopf, 266 nach dem Laden.
- Ein Foto während des Verlusts endet mit einer Meldung, das nächste nach der Rückkehr gelingt.

**Nachgestellt, nicht echt.** Verlust und Rückkehr über `WEBGL_lose_context`, der gescheiterte Neuaufbau über einen abgelehnten Shader, der Hintergrund über `visibilityState`.

**Offen.** Echter Grafikverlust auf dem iPad nach langem Hintergrund (0T).
