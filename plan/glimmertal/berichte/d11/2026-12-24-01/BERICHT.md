# D11 · Regen unter dem Dach und Donner · 24.12.2026

**Anlass.** Korrektur [D11](../../../korrekturen.md#d11) zu BILD-09 und BILD-15: Regen klang im Stollen wie im Freien, und zum Blitz fehlte der Donner.

**Geprüfter Stand.** Zweig `glimmer/k18`, Aufruf aus dem Kopf von [`tests/browser/d11.mjs`](../../../tests/browser/d11.mjs), Port 8118, Musterwelt an ihrem ersten Gewittertag, stumm. [protokoll.txt](protokoll.txt): 11 von 11, keine unerwarteten Konsolenmeldungen.

| Ort | Himmelslicht am Kopf | Regen | Donner |
| --- | --- | --- | --- |
| im Freien | 15 | 0,8 | zu jedem Blitz einer, nach 1,0 bis 2,1 s, Pegel 0,5 |
| [im Haus](haus.jpg) | 7 | 0,10 | Pegel 0,20 |
| im Stollen | 0 | 0 | zu jedem Blitz einer, Pegel 0,15 |
| Pause | | 0 | keiner in 20 s |

In der Szene „Versöhnung im Sturm“ regnet und donnert es auch an einem Sonnentag, danach ist es wieder still. Die Pegel des Donners sind aus dem Dachfaktor gerechnet, geprüft in `unit/d11`.

**Offen.** Den Donner hat noch niemand gehört, Hörprobe wie bei [D2](../../d2/2026-12-24-01/BERICHT.md).
