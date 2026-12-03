# Gemeinschaftstruhe · 3M · 03.12.2026

Ausgangsstand `42f8fe4` (Dorf-Prüfung auf Integration `0b6152d`), Branch `glimmer/3m`. Phase 3 erhält die in 11.13 vorgesehene Truhe.

Die Werkbank baut eine Gemeinschaftstruhe aus sechs Planken. Sobald der gemeinsame Ruf bei Hedda mindestens 3 beträgt oder ihr Auftrag „Ein Platz für die Ernte“ abgeschlossen ist, steht der Bauplan beiden Figuren zur Verfügung. Der Auftrag und das gesperrte Rezept zeigen die Bedingung. Die Blockpalette erhält `block.chest` am Ende, auf Index 34. Das Rezept `recipe.chest` wird ebenfalls angehängt. Eine eigene Kachel mit Eisenbändern und Verschluss macht die Truhe im Spiel erkennbar.

Die Gastgeberin prüft bei `chest.put` und `chest.take` die Reichweite, die gesetzte Truhe, den Gegenstand und die Menge. Die Revision aktualisiert Inventar und Fach gemeinsam. Das Fach gehört der Blockzelle und liegt in `records.chest['x,y,z'] = { items }`. Ein leeres Fach hinterlässt keinen Datensatz. Eine belegte Truhe kann nicht abgebaut oder durch Bauvorschläge überschrieben werden. Alte Stände benötigen für dieses Fach keine Migration. Die Versandkiste behält ihre alten Sammlungen und Regeln. `chestRules` wird aus dem bestehenden Handelsmodul exportiert. Es sind keine neuen Store-Module zu registrieren.

## Läufe

Darwin 27.2.0 arm64, Node v26.13.1. Chromium 159.0.8154.6 über Playwright 1.65.1. Der Browserlauf verwendet die Prüf-Arbeitskopie auf Port 8001 und zwei dauerhafte Profile.

```sh
node --test plan/glimmertal/tests/unit/3m.test.mjs
node --test plan/glimmertal/tests/unit
python3 -m http.server 8001 --bind 127.0.0.1 --directory .
GLIMMER_URL=http://127.0.0.1:8001 node plan/glimmertal/tests/browser/3m.mjs
```

Der lokale Prüfbranch verwendet die Playwright-Installation der Hauptarbeitskopie per `GLIMMER_PLAYWRIGHT=../../../../../plan/glimmertal/tests/node_modules/playwright`. Der Browserlauf stellt die Uhr auf den Abend vor und richtet den Blick über vorhandene Prüfhaken aus. Gehen, Herstellen, Platzieren, Abbauen, Ein- und Auslagern sowie Sichern laufen über Spieleingaben und die sichtbaren Tafeln.

- [Node-Lauf 01](2026-12-03-unit/node.txt) prüfte die Kombination aus 3M, 3B, 3D, 3K, 2K, 0B-S und 2U. Die Prüfung zur Reihenfolge der HUD-Gründe setzte das alte Tabellenende voraus. Die Phase-2-Prüfungen prüfen jetzt ihre historischen Indizes und Kennungen weiterhin an derselben Stelle.
- [Erste Vollsuite](2026-12-03-unit-alt/node.txt) fand drei weitere historische Tabellenprüfungen, die eine unveränderliche Gesamtlänge voraussetzten. Die Prüfungen sichern weiterhin die vollständigen Phase-2-Abschnitte.
- [Node-Lauf 02](2026-12-03-unit-02/node.txt) bestand alle 471 Prüfungen.
- [Node-Lauf 03](2026-12-03-unit-03/node.txt) bestand alle 472 Prüfungen, einschließlich einer gespeicherten überholten Bauvorschlagszelle und eines Überlaufs an der Ganzzahlgrenze.
- [Browserlauf 01](2026-12-03-01/protokoll.txt) erreichte die Werkbank mit gesperrtem Rezept. Der direkte Fußweg zu Hedda endete am Laternenzaun.
- [Browserlauf 02](2026-12-03-02/protokoll.txt) umging den Zaun über den Markt und bestand alle sechs Prüfungen ohne unerwartete Konsolenmeldungen. Nach dem Rollenwechsel blieben die Mengen, beide getrennten Fächer und der Bauplan korrekt erhalten. [Messwerte](2026-12-03-02/messwerte.json) · [Werkbank vor Freischaltung](2026-12-03-02/01-bauplan-gesperrt.jpg) · [Heddas Belohnung](2026-12-03-02/02-auftrag-bauplan.jpg) · [Gast entnimmt aus der Truhe](2026-12-03-02/03-gast-entnimmt.jpg)
