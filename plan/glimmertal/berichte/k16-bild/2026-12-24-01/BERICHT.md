# k16 · Bild und Grafik, Prüfseite · 24.12.2026

**Anlass.** Korrekturen [D3](../../../korrekturen.md#d3), [D4](../../../korrekturen.md#d4), [D7](../../../korrekturen.md#d7), [D8](../../../korrekturen.md#d8), [D10](../../../korrekturen.md#d10), [D12](../../../korrekturen.md#d12). Vertrag: [technik.md 16.15](../../../technik.md). D9 und die Partie zu D8 stehen im [Bericht k16-partie](../../k16-partie/2026-12-24-01/BERICHT.md).

**Geprüfter Stand.** Zweig `glimmer/k16` nach dem Zusammenführen mit `glimmer/korrekturen`, [`tests/browser/k16-bild.mjs`](../../../tests/browser/k16-bild.mjs), Port 8116, ohne Fenster und stumm. [protokoll.txt](protokoll.txt): 19 von 19. „Vorher“ ist der Stand 0e5c4680, mit `K16_APP` auf derselben Seite gemessen.

| | vorher | nachher |
| --- | --- | --- |
| D3 dunkelste Bildmitte beim Ziehen des Fensters (0 = schwarz) | 0 | 104 |
| D3 Zeichenfläche nach Pixeldichte 1 → 2 | bleibt 860 × 626 | 1720 × 1252 im ersten Bild |
| D7 Kantenmaß am fernen Hang: Regen, Gewitter, Schnee | 10,17 · 10,12 · 11,71 | 0,94 · 0,86 · 2,8 |
| D4 Kontrast des Bodens in 3 und in 14 Blöcken | 54,6 · 54,6 | 35,3 · 1,7 |
| D10 Zeichenaufrufe für 14 Figuren auf dem Dorfplatz, ganzes Bild | 335 · 429 | 5 · 99 |
| D10 dieselben Figuren hinter der Kamera | 335 | 0 |
| D8 Teilstücke bei Sichtweite 4, 5, 6 | fest 6 | 324 · 484 · 576 |
| D12 Worker verstummt | nach 20 s noch beim Worker, Teilstücke fehlen | Hauptfaden nach 6 s, alle da |

**Gleiche Figuren (D10).** Vier Anordnungen, einzeln gegen gebündelt gezeichnet: kein abweichender Bildpunkt, größter Farbunterschied 1 von 255.

**Rechenzeit im Dorf.** Mac, Last 19,9 durch andere Prüfläufe, je 5 Runden zu 180 Bildern: Median 0,5 ms je Bild vorher, 0,4 ms nachher.

**Bilder.** Links vorher, rechts nachher: [Regen](regen-vorher-nachher.jpg), [unter Wasser](unter-wasser-vorher-nachher.jpg). [Dorfplatz](dorfplatz.jpg). Die Szene [Oles Nachricht](oles-nachricht-unter-wasser.jpg) blickt ins versunkene Dorf, dort gilt jetzt das Bild unter Wasser.

**Offen.** Bildrate auf echtem Handy und iPad (0T).
