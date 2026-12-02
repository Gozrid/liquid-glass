# 02.12.2026 · Glimmertal 2U-N · Gegenstandssymbole

Basis `0ca6f39`. Alle 70 Gegenstände erhalten ein SVG-Symbol aus [ui/item-icons.js](../../../../../assets/js/os/store/apps/glimmer/ui/item-icons.js). `itemIcon(def)` liefert das SVG-Innere für eine 24 × 24 Zeichenfläche oder `null`. `itemSvg(def)` liefert den dekorativen SVG-Rahmen. [HUD, Schnellleiste, Inventar und Morgenkarte](../../../../../assets/js/os/store/apps/glimmer/ui/hud.js) sowie [Herstelltafel, Zutaten und Versandkiste](../../../../../assets/js/os/store/apps/glimmer/ui/panels.js) verwenden dieselbe Formquelle. Der Store-Teilekatalog enthält das Modul. Klassen sowie Daten- und Bedienungsattribute bleiben verfügbar.

Die Formen unterscheiden Saat, Ernte, Tierprodukte, Futter, Tiere, Werkzeuge, Material und Gerichte. Das sichtbare Korn im Tütchen übernimmt die Erntefarbe, das Tütchen behält die Saatfarbe. Hacke und Kanne haben getrennte Umrisse und verwenden die jeweilige Werkzeugfarbe. Alle vier Tiere sind einzeln gezeichnet. Helle Kanten sorgen auf dunklen Flächen für Kontrast. Gras und andere Blöcke bleiben quadratisch.

## Sichtprüfung

- [Alle 70 Symbole](uebersicht.jpg), je 18, 30 und 44 px auf hellem und dunklem Grund.
- Die Leiste mit neun Plätzen bei [1180 px](1180-hud.jpg), [820 px](820-hud.jpg) und [390 px](390-hud.jpg). Auch in der schmalen Leiste sind Hacke, Kanne und Saatgut ohne Namen unterscheidbar.
- Auf dem Telefon [Inventar](390-inventory.jpg), [Herd mit 18-px-Zutat](390-craft.jpg), [Versandkiste](390-crate.jpg) und [Morgenkarte](390-summary.jpg).

## Aufrufe und Ergebnisse

Node 26.13.1 auf macOS arm64, Playwright 1.65.1 mit Chromium 159.0.8154.6, getrennte stumme und kopflose Browserkontexte.

```sh
node --test plan/glimmertal/tests/unit/
python3 -m http.server 8014 --bind 127.0.0.1 --directory "$PWD"
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8014
export GLIMMER_PLAYWRIGHT="$PWD/../../../tests/node_modules/playwright"
node plan/glimmertal/tests/browser/2u-symbole.mjs
node plan/glimmertal/tests/browser/2u.mjs
node plan/glimmertal/tests/browser/1u.mjs
node plan/glimmertal/tests/browser/1k-u.mjs
```

Node-Gesamtlauf 449 von 449. Das [Symbolprüftor](protokoll.txt) besteht 25 von 25. Die [Browserregressionen](regressionen.txt) bestehen 154 von 154 für `2u`, 130 von 130 für `1u` und 104 von 104 für `1k-u`. Keine unerwarteten Konsolenmeldungen.

Die erste Fotoaufnahme fing einen noch laufenden Bildwechsel beim Ändern der Fenstergröße ein. Das fertige Prüftor benutzt getrennte Kontexte und nimmt die Leiste direkt auf. Keine offenen Abweichungen.
