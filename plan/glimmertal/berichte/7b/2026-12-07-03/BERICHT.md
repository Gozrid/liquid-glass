# 7B · Baustoffe und Möbel – Laufbericht 2026-12-07-03

## Basisstand

- Branch `glimmer/7b`, angefangen auf `affdb63` (`glimmer/int`).
- Vor der Lieferung zusammengeführt:
  - `glimmer/int` auf `48998d0` (6U, 7T, 7W, 6P, Fassung 0.95, Protokoll 8)
  - `main` auf `29f4d13` (Abnahme Phase 5, nur Plan und Belege)
- Die Blocktabelle des Basis-Commits hatte 44 Einträge (Index 0 bis 43, `block.crown_glow` auf Index 43). Der Auftrag nennt fälschlich Index 44.
- 7W liegt auf den Indizes 44 bis 53.
- 7B hängt ab Index 54 an, bis Index 126. Insgesamt sind es 127 Blöcke.

## Geänderte und neue Dateien

Die `parts`-Pfade sind relativ zu `store/apps/`. Es gibt keine neue ausgelieferte Datei, `parts` bleibt also unverändert.

**Spielcode**

| Datei | Änderung |
| --- | --- |
| `glimmer/content/blocks.js` | 73 Einträge, zusammenhängend und mit „7B“ kommentiert, hinter `block.wild_fern`. Am Dateiende ein 7B-Block: `decor`, `DYES`, `COLOR_FAMILIES`, `dyedBlock`, `BLOCK_GROUPS`, `groupOf`, `groupIds`, `CLOCK_BLOCK`, `isClock`, `clockReading`. |
| `glimmer/content/recipes.js` | Ein Einhänger `...decorRecipes()` in RECIPES hinter der Truhe, dazu ein 7B-Block am Dateiende (73 Rezepte). |
| `glimmer/render/atlas.js` | 7B-Block am Dateiende: Maler, `FACES`, `SINGLE`, `STYLES` und `DYE_SUFFIXES`. |
| `glimmer/render/mesh.js` | `CUT_STYLES` (Zaun, Laub und 14 Ausschnitt-Stile von 7B). Der Ausschnitt gilt für `CUT_STYLES` oder `wild_*` (7W). |

`content/items.js` und `ui/item-icons.js` bleiben unverändert. Die Begründung steht unter „Abweichungen“.

**Prüfungen**

| Datei | Änderung |
| --- | --- |
| `plan/glimmertal/tests/unit/7b.test.mjs` | neu, 14 Prüfungen |
| `plan/glimmertal/tests/browser/7b.mjs` | neu |
| `plan/glimmertal/tests/browser/pages/7b.html` | neu |
| `plan/glimmertal/tests/unit/1i-basis.test.mjs` | Abgleich, siehe unten |
| `plan/glimmertal/tests/unit/6s.test.mjs` | Fassung der Integration übernommen, ohne eigene Änderung |

**Belege**

- `berichte/7b/2026-12-07-01`, `-02`, `-03`
- `berichte/2r/2026-12-07-7b-01`, `-7b-02` (fremdes Tor, nach der Regel benannt)

## Neue Blockkennungen nach Gruppe (`block.` + …)

- **Natur (4):** clay, moss, pebbles, mulch
- **Baustoff (17):** plank_dark, plank_light, parquet, beam, timber, slate, copper_roof, stone_brick, paving, flagstone, sandstone, tiles, casement, glass_lead, stained, lattice, cobble_moss
- **Farbe (30):** wool, plaster und shingle, jeweils als Grundstoff und mit `_yellow`, `_orange`, `_red`, `_pink`, `_purple`, `_blue`, `_mint`, `_green`, `_brown`
- **Möbel (14):** chair, stool, settle, armchair, shelf, cupboard, dresser, clock, painting, tapestry, mirror, flowerpot, planter, tiled_stove (Licht 6)
- **Licht (8):** candle 8, lampion 10, torch 11, floor_lamp 12, star 12, fireplace 13, chandelier 14, lamp_post 15

Die Formen der Blöcke:

- Undurchsichtig sind Wände, Schränke, Kamin und Kachelofen.
- `glass` (durchsichtig, lässt Licht durch): casement, glass_lead, stained.
- `cut` (Ausschnitt wie beim Zaun, lässt Licht durch): Stühle, Hocker, Bank, Sessel, Topfpflanze, Blumenkasten, alle Lampen außer dem Kamin, und das Rankgitter.

## Signaturen und Datensätze

### Färben

```js
DYES = [{ id, name, source }…]
```

| Farbe | Farbstoff (`source`) |
| --- | --- |
| yellow | item.crop.sunflower |
| orange | item.crop.marigold |
| red | item.crop.tomato |
| pink | item.crop.strawberry |
| purple | item.crop.beet |
| blue | block.ore_copper |
| mint | item.crop.mint |
| green | item.crop.kale |
| brown | block.dirt |

```js
COLOR_FAMILIES = [{ id: 'wool', base: 'block.wool', station: 'loom' },
                  { id: 'plaster', base: 'block.plaster', station: 'workbench' },
                  { id: 'shingle', base: 'block.shingle', station: 'workbench' }]
dyedBlock(base, dyeId) → `${base}_${dyeId}` | null
```

Regel: 4 Grundstoff + 1 Farbstoff ergeben 4 gefärbte Blöcke an der Station der Familie. Das Rezept heißt `recipe.<familie>.<farbe>`.

### Gruppen der Leiste

```js
BLOCK_GROUPS = [{ id: 'nature', name: 'Natur' }, { id: 'build', name: 'Baustoff' }, { id: 'color', name: 'Farbe' },
                { id: 'furniture', name: 'Möbel' }, { id: 'light', name: 'Licht' }]
groupOf(defOrId) → 'nature' | 'build' | 'color' | 'furniture' | 'light'
groupIds(ids, blocks?) → [{ id, name, ids }…]
```

- `groupOf` prüft in dieser Reihenfolge:
  1. `def.group`
  2. eine feste Zuordnung der Blöcke vor 7B
  3. `light > 0` ergibt 'light'
  4. sonst 'nature'
- Die zehn 7W-Blöcke landen deshalb in 'nature'.
- `groupIds` gibt die Gruppen in der Reihenfolge von `BLOCK_GROUPS` aus. Leere Gruppen entfallen.

### Uhr

```js
isClock(blockId)
clockReading({ ...timeOf(tick), ...calendarOf(timeOf(tick).day) }) → { time, part, day, season, dayOfSeason, year, text }
```

Beispieltext: `'14:20 Uhr, Nachmittag · Tag 3 · 3. Frühling, Jahr 1'`

### Rezepte

- RECIPES hat jetzt 119 Einträge, davon 73 von 7B.
- An der Werkbank stehen 67 Rezepte.
- Kein Rezept braucht Eisen, Glimmererz, Laub oder Kies. Alle sind aus den Startrohstoffen erreichbar (Tor 2K).

## Aufrufe und Ergebnisse

Die Aufrufe laufen in der Arbeitskopie `~/Projekte/Privat/Fable5_2Test/plan/glimmertal/.lokal/worktrees/7b`.

**Reine Prüfungen:** `node --test plan/glimmertal/tests/unit/`

| Stand | Prüfungen | grün | rot |
| --- | --- | --- | --- |
| vor dem Zusammenführen | 585 | 580 | 5 |
| nach dem Zusammenführen und dem Holzbalken-Abgleich | 648 | 648 | 0 |

Die 5 roten Prüfungen vor dem Zusammenführen waren die bekannten 6P-Fehler aus 5p und 5i. Sie sind mit dem Integrationsstand behoben.

Davon `unit/7b`: 14 von 14 grün.

**Browser** (Server `python3 -m http.server 8033 --bind 127.0.0.1 --directory <arbeitskopie>`, über `sperre.py`, ohne Fenster, stumm, ANGLE Metal auf Apple M4 Pro):

- `browser/7b.mjs`
  - Lauf -01: 20 von 21. Die Messung der Lichtbahnen war wegen zu schmaler Bahnen und zu hellem Himmel unbrauchbar und wurde überarbeitet.
  - Lauf -02: 22 von 22.
  - **Lauf -03 (dieser, Endstand): 22 von 22.**
- `browser/2r.mjs`
  - Lauf `2r/2026-12-07-7b-01`: 38 von 39. `beam` lag zu nah an `soil_sown` (5,8) und `plank_dark` (6,0).
  - Holzbalken auf [66, 46, 32] abgedunkelt.
  - Lauf `2r/2026-12-07-7b-02`: 39 von 39. Alle 125 sichtbaren Blöcke sind paarweise unterscheidbar, der kleinste Abstand ist 6,5 (lattice/stool, Grenze 6).

**Messwerte des Atlas** (Chromium, Median):

| Palette | Blöcke | Ebenen | Größe | Aufbau | Renderer bis zum ersten Bild |
| --- | --- | --- | --- | --- | --- |
| Basis | 44 | 78 | 79 872 B | 2,2 ms | 16,5 ms |
| vor 7B (mit 7W) | 54 | 100 | 102 400 B | 2,4 ms | 11,7 ms |
| mit 7B | 127 | 195 | 199 680 B | 5,6 ms | 14,5 ms |

- `MAX_ARRAY_TEXTURE_LAYERS` ist hier 2048. Der WebGL-2-Mindestwert ist 256, es bleiben also 61 Ebenen Luft.
- In Node baut sich der Atlas in 2,4 ms (vorher) und 6,2 ms (nachher) auf.

**Musterwand**

- Alle 73 Arten sind bei Tag und nachts sichtbar.
- Kleinster Farbabstand (ΔE) je Familie:

| Familie | Tag | Nacht im Laternenlicht |
| --- | --- | --- |
| Wolle | 19,3 | 15,6 |
| Putz | 12,8 | 13,9 |
| Schindeln | 13,6 | 15,4 |

- Alle Lampen leuchten nachts selbst.

**Lichtbahnen**

- Das Lichtfeld hat vor jeder Lampe den Wert L − Abstand.
- Im Bild reicht jede Lampe genau L − 2 Felder weit, wie die Laterne (14 → 12).

**Zimmer**

- Nachts ist das Zimmer mit Leuchten 2,76-mal so hell wie ohne.
- Die Uhranzeige stimmt mit `clockReading` überein.

**Symbole**

- 73 neue Blöcke und die 10 Blöcke von 7W haben je ein Würfelsymbol aus dem Atlas. Alle 83 Symbole sind verschieden.

**Musterwelten:** Alle 5 Speicherstände laden bytegleich. Blöcke und Licht in `meshInput` sind mit der alten und der neuen Palette gleich (`unit/7b`).

**Bildurteil aus Sicht einer Spielerin** (Lauf -03):

- Die Palette wirkt warm und stimmig.
- Wolle ist kräftig, Putz pastellig, Schindeln sind gedeckt.
- Möbel sind erkennbar: Regal, Schrank, Kommode, Pendeluhr, Gemälde, Wandteppich, Spiegel, Kachelofen, Sessel.
- Stuhl und Sitzbank sahen in Lauf -01 wie Tische aus. Seit Lauf -02 haben sie seitlich eine Lehne und den Sitz in halber Höhe.
- Nachts bleiben alle Farben im Laternenlicht unterscheidbar.
- Schwächster Punkt: Ausschnitt-Blöcke vor gleichem Hintergrund liegen nachts in der Mittelfarbe nah beieinander (lattice/stool 3,1). Ihre Form unterscheidet sie im Bild klar.

## Abgeglichene bestehende Prüfungen

- **`unit/1i-basis`:** Die Liste der Lichtquellen ist auf die Blöcke bis `block.crown_glow` beschränkt. Neue Lampen prüft `unit/7b`.
- **`unit/6s`:** Die längste kopierbare Kennung wird aus der Tabelle gelesen. Ich habe die Fassung der Integration übernommen.

## Abweichungen vom Vertrag

1. **Zwei Stellen statt einem Block.** In `blocks.js` und `recipes.js` gibt es je einen Einhänger im Literal und einen 7B-Block am Dateiende. Die Tabelle ist ein Literal, deshalb geht es nicht anders.
2. **`mesh.js` geändert:** `CUT_STYLES`. Die Ausschnitte für Möbel und Lampen brauchen es.
3. **Keine eigenen Farbstoff-Gegenstände.** Ernte und Erz sind direkt der Farbstoff. `items.js` und `item-icons.js` bleiben deshalb unverändert. Die Symbole der Blöcke, auch der zehn 7W-Blöcke, entstehen schon aus dem Atlas, eigene Symbole waren nicht nötig.
4. **Sitzmöbel sind volle Würfel mit Ausschnitt.** Lehne und Sitz sind auf die Kachel gemalt. Von oben sieht man die Sitzfläche auf Blockhöhe.
5. **`block.beam` ist dunkler** als im ersten Commit, für Tor 2R.

## Offene Punkte für die Integration

- **hof.js (Benutzen):** `if (isClock(id)) return { panel: 'clock', pos, verb: 'Uhr ablesen' };`
- **play.js:** `const t = timeOf(tick); hud.setStatus(clockReading({ ...t, ...calendarOf(t.day) }).text);`
- **Bedienung (U):**
  - Inventar, Leiste und Baumeister-Palette mit `groupIds(ids, blocks)` gliedern.
  - Die Werkbank hat 67 Rezepte und braucht Gliederung (etwa nach `groupOf` des Ergebnisses) oder Scrollen.
- **Atlas:** 195 von mindestens 256 Ebenen. Für 7F und weitere Pakete bleiben 61.
- **Wünsche an 7W:**
  - Wiesenblumen als Farbstoff, etwa `wild_bluebell` für Blau statt Kupfererz und `wild_poppy` für Rot. Dafür muss die Erreichbarkeitsprüfung 2K die Wildnispflanzen als Startrohstoff kennen. Erst dann kann 7B die Quellen in `DYES` umstellen.
  - Stammholzarten für Dielen.
  - Laubarten für Hecken.
- **Weitere Wünsche:**
  - Eine Glimmerlampe erst mit Glimmerbarren aus 7G.
  - Türen brauchen Zustand und fehlen deshalb.

## Nicht geprüft

- Uhr bei „Benutzen“ im echten Spielablauf: hof.js und play.js gehören der Integration. Geprüft sind nur `clockReading` und die Anzeige auf der Testseite.
- Gliederung der Leiste in der echten Bedienung.
- Herstellen der neuen Rezepte im laufenden Spiel. Geprüft sind nur die Daten und die Erreichbarkeit.
- Koop-Abgleich neuer Blöcke zwischen zwei Browsern.
- Andere Browser-Tore außer 2R und 7B.
- Leistung auf schwächerer Grafik.
