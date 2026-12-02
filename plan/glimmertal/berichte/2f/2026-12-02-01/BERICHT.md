# 2F · Hofleben · Bericht

Lauf 2026-12-02-01 · Branch `glimmer/2f` · Basis `07f567d` · Vertrag technik.md 11.3 (dazu 11.1, 11.2, 11.11 bis 11.13)

## Dateien

| Datei | `parts`-Pfad | Art |
| --- | --- | --- |
| `assets/js/os/store/apps/glimmer/content/farm.js` | `glimmer/content/farm.js` | geändert (steht schon in `parts`) |
| `assets/js/os/store/apps/glimmer/sim/farm.js` | `glimmer/sim/farm.js` | geändert (steht schon in `parts`) |
| `plan/glimmertal/tests/unit/2f.test.mjs` | – | neu |
| `plan/glimmertal/tests/fixtures/hofprobe-v1.json` | – | ein Eintrag unter `locked`, Satz in `about` |
| `plan/glimmertal/tests/unit/1k-f.test.mjs`, `1k-i`, `1k-g`, `1k-s` | – | angepasst (siehe unten) |

Keine neuen Dateien in der App, keine neuen Importe außerhalb von `sim/` und `content/`. `sim/farm.js` importiert zusätzlich `./clock.js` (`spend`, `dayOf`, `calendarOf`), `./movement.js` (`eyeOf`) und `../content/recipes.js` (`toolOf`).

## Signaturen und Datensätze

`content/farm.js` (rein, keine Importe)

```text
CROPS[i] = { id, name, seed, produce, kind, seasons, days, regrow?, yield }   16 Pflanzen, Reihenfolge wie 11.3, crop.carrot zuerst
cropOfSeed(itemId) · cropById(id) → Pflanze oder null
STAGES = 4 · stageOf(crop oder cropId, days) → 0…3      3 ab days ≥ crop.days, davor floor(days·3/crop.days) bis 2; days fehlt: 0
SEED_SOURCES unverändert
ANIMALS[i] = { id, name, item, product, every, eats, roam }   chicken 1/1/3 · goat 2/1/4 · cow 1/2/4 · sheep 4/1/4
animalById(id) · animalOfItem(itemId) → Tier oder null
FEED = 'item.feed' · HONEY = 'item.honey' · TROUGH_MAX 20 · TROUGH_ANIMALS 4 · HIVE_EVERY 4 · HIVE_FLOWERS 3 · HIVE_RADIUS 5
MOOD_MAX 5 · MOOD_START 3
WEATHER · WEATHER_ODDS · weatherOf(seed, day) → Wetter      day keine ganze Zahl ≥ 1: RangeError
POSE_SEGMENT 400 · POSE_STEP 20 · animalPose(animal, tick) → { pos, yaw }
FARM_ITEMS = 16 Saaten (buy) · 16 Ernten (sell) · egg, milk.goat, milk.cow, wool, honey (sell) · feed (buy 5) · 4 Tiere (buy)
```

| Pflanze | Jahreszeit | Tage | erneut | Stück | Saat | Ernte |
| --- | --- | --- | --- | --- | --- | --- |
| carrot Möhre | Frühling | 4 | – | 1 | 10 | 20 |
| lettuce Salat | Frühling | 3 | – | 1 | 8 | 15 |
| potato Kartoffel | Frühling | 6 | – | 2 | 15 | 16 |
| strawberry Erdbeere | Frühling | 7 | 3 | 1 | 30 | 26 |
| marigold Ringelblume (Blume) | Frühling, Sommer | 5 | – | 1 | 12 | 26 |
| tomato Tomate | Sommer | 8 | 3 | 1 | 35 | 30 |
| corn Mais | Sommer | 7 | – | 1 | 20 | 44 |
| wheat Weizen (Getreide) | Sommer | 4 | – | 2 | 5 | 6 |
| sunflower Sonnenblume (Blume) | Sommer | 6 | – | 1 | 15 | 34 |
| pumpkin Kürbis | Herbst | 8 | – | 1 | 40 | 95 |
| beet Rübe | Herbst | 5 | – | 1 | 10 | 22 |
| leek Lauch | Herbst | 6 | – | 1 | 15 | 32 |
| cabbage Kohl | Herbst | 7 | – | 1 | 20 | 44 |
| lambs_lettuce Feldsalat | Winter | 4 | – | 1 | 12 | 25 |
| kale Grünkohl | Winter | 6 | – | 1 | 18 | 38 |
| mint Minze (Kraut) | Frühling bis Herbst | 5 | 2 | 1 | 20 | 10 |

Ein gepflegtes Beet von 12 Feldern bringt je Jahreszeit das 1,7- bis 2,6-Fache der Saatkosten (Diagnose in `unit-2f.txt`). Tiere: Huhn 150, Ziege 300, Kuh 600, Schaf 400. Ei 10, Ziegenmilch 28, Kuhmilch 30, Wolle 75, Honig 45.

`sim/farm.js`

```text
farmRules = { seed.take, farm.till, farm.sow, farm.water, can.fill, farm.harvest, farm.clear,
              animal.place, animal.feed, animal.pet, animal.collect, hive.collect }      eingefroren, Prüfreihenfolge wie 11.3
farmSystem = { id: 'farm', run(ctx) → { records } oder null }                           eingefroren
records.field · can · animal · trough · hive · farmday   wie 11.3 (Ausnahme crop.days, siehe Abweichungen)
```

Gruppen: `farm.till` → Block, `field`, `energy`. `farm.sow` → Block, `field`, `inventory` (ohne Kraft). `farm.water` → `field`, `can`, `energy`. `can.fill` → `can` (ohne Kraft). `farm.harvest` reif → [Block], `field`, `inventory`, `energy`; tot → Block, `field`. `farm.clear` → Block `block.grass`, `field` null. `animal.place` → `animal`, `inventory`. `animal.feed` → `trough`, `inventory`. `animal.pet`, `animal.collect`, `hive.collect` ohne Kraft. `farmSystem` liefert Datensätze in der Reihenfolge field, animal, trough, hive (je nach Kennung), zuletzt `farmday`.

## Aufrufe und Ergebnisse

```sh
node --test plan/glimmertal/tests/unit/2f.test.mjs        # 21 Prüfungen, 21 bestanden (unit-2f.txt)
node --test plan/glimmertal/tests/unit/                   # 310 Prüfungen, 310 bestanden (unit-gesamt.txt)
HOF_BIS=7 GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8002 GLIMMER_PLAYWRIGHT=… node plan/glimmertal/tests/browser/1k.mjs
                                                          # 65 bestanden, 1 fehlgeschlagen (1k-teil1-7-protokoll.txt)
```

- Der eine Fehlschlag in `browser/1k.mjs` Teil 1 („Codes getauscht (Präfix GLIM3-), beide spielen“) kommt nicht aus 2F: Mit `HOF_BIS=1` zweimal wiederholt, einmal davon mit `sim/farm.js` und `content/farm.js` des Basis-Commits, jedes Mal derselbe Fehlschlag (`1k-teil1-basis-protokoll.txt`). Die Verbindung selbst kommt zustande, alle folgenden Teile laufen.
- Teile 2 bis 7 der Hofprobe laufen mit den neuen Regeln in der echten App durch (Bild `1k-4-abschluss-A.jpg`: sechs besäte Felder, Abschluss). Teil 8 lief nicht: Er erwartet `locked` für `farm.till` in einer gewöhnlichen Welt und passt laut 11.11 die Integration an.
- Das Testjahr (Wetter `.nnrr.nr.rr.r. | n..Gr...nr.Grr | n.r.r.rrnrGr.n | n*n..**....*.*` für seed 20261202): jede Pflanze reift in jeder ihrer Jahreszeiten und stirbt genau beim Wechsel aus der letzten (15, 29, 43, 57), Regen lässt das ungegossene Feld vier Tage wachsen, das Feld am Wasser reift am Morgen 5, Tiere geben 91 Eier, 23 Ziegenmilch, 46 Kuhmilch und 11 Wolle, in der Hungerzeit nichts, die Bienen geben 5 Honig. Vier Saisonwechsel, 772 Revisionen, zweimal gespielt mit denselben Deltas und demselben Fingerabdruck.

## Geänderte Prüfungen

- `fixtures/hofprobe-v1.json`: `locked[2]` heißt jetzt „Hacken ohne Freischaltung: ab Phase 2 frei (technik.md 11.3)“ und erwartet `accepted: true`, `rev: 2`, Block `1,0,1` `block.soil`, `field` `{ pos, tilled: 0 }`. Der Eintrag für den Faden bleibt. `about` nennt das in einem Satz. Die Folge `steps` ist unverändert.
- `1k-f`: Möhre als erster Eintrag statt der ganzen Tabelle, Regelliste um die neuen Regeln ergänzt, Gruppe von `farm.till` mit `energy`, der Test der gesperrten Welt prüft nun das Hacken ohne Freischaltung und die Reihenfolge ohne `locked`.
- `1k-i`: „Reguläre Welt“ erwartet das gehackte Feld.
- `1k-g`: Die Ersatzregeln `farm.till` und `farm.sow` prüfen keine Freischaltung mehr.
- `1k-s`: Die Ersatzregel `farm.till` nimmt Gras an wie die echte Regel. Sie liest `fix.locked` ebenfalls, deshalb hier mit angepasst.

## Abweichungen vom Vertrag

1. **`farm.sow` schreibt `crop = { id, sown, by }` ohne `days: 0`.** Ein fehlendes `days` gilt als 0. `farmSystem` schreibt `days` beim ersten Wachstumstag, `stageOf` nimmt fehlendes `days` als 0. Grund: Die Folge der Hofprobe (`steps`, Einträge „a sät“) und die Ersatzregeln in `1k-g` erwarten genau `{ id, sown, by }`. Gespeicherte Hofprobe-Welten aus 1K tragen ebenfalls kein `days`. Jede lesende Stelle muss den Fall also ohnehin können. Wer `days: 0` will, ändert eine Zeile in `sim/farm.js`, den Eintrag „a sät“ der Prüfdaten und die Ersatzregel in `1k-g`.
2. Ergänzungen, wo der Vertrag offen ist:
   - `farm.water` gießt auch ein Feld ohne Pflanze (`block.soil`). Die Kraft ist `can.energy` (= 1).
   - Eine reife Pflanze wächst nicht weiter. Beim Saisonwechsel stirbt auch sie, `ripe` entfällt.
   - `farm.harvest` räumt eine unbekannte Pflanze wie eine tote ab.
   - `can.fill` nimmt auch bei voller Kanne an.
   - Ein Tier frisst am Morgen von `d` und erhält `fed = d`. `since` zählt weiter, solange `ready` steht.
   - „Reihenfolge der Kennung“ ist die Zeichenfolge (`a10` vor `a9`).
   - `heute` im System ist `calendar.main.day`, ohne Kalender `dayOf(state)`.
   - Bienen: Der Umkreis ist ein Würfel (`|dx|`, `|dy|`, `|dz|` ≤ 5). Blumen zählen im Stand des Vortags. Ein neuer Stock wird schon in seiner ersten Abrechnung bewertet.
   - `animalPose`: `yaw` ist ein Vielfaches von π/4, erst schräg, dann gerade, ein Block je 20 Schritte, Abschnitte von 400 Schritten.
3. Weitere Exporte über den Vertrag hinaus: `cropById`, `animalById`, `animalOfItem`, `FEED`, `HONEY`, `MOOD_MAX`, `MOOD_START`, `WEATHER_ODDS`, `POSE_SEGMENT`, `POSE_STEP`.

## Offene Punkte für die Integration

- **S:** `REASONS` braucht `no_energy`, `no_tool`, `no_water`, `not_needed`, `not_ripe`, `wrong_season`, `no_room`, `full` (11.2). `createSimulation` muss `water` in das ctx der Regeln geben, sonst füllt `can.fill` nur an `block.water`.
- **I, `play.js`:** `off` und `usable` sperren `use` noch ohne `ability.farm`. Sonst Q-Zuordnung nach 11.11, `farmSystem` in die Systeme. `browser/1k.mjs` Teil 8 anpassen.
- **Bienenstöcke aus Orten:** `farmSystem` findet neue Stöcke nur in `world.edits()`. Setzt B einen `block.hive` in Hof Fassung 2, braucht er einen Datensatz von P oder I, oder `farmSystem` muss die Orte durchsuchen.
- **Vorhandener Fehlschlag** in `browser/1k.mjs` Teil 1 (Präfix des Einladungscodes), auch am Basisstand.
- **U:** `reasonText` für die neuen Gründe. **R:** `stageOf(crop.id, crop.days)` mit fehlendem `days`. **K:** `item.feed` aus `item.crop.wheat`.

## Nicht geprüft

- Das echte `sim/water.js` (FW): Wasser hat ein Ersatzstück mit `levelAt`, `near` und `settle` vertreten.
- Das echte `daySystem` und der Systemlauf in `createSimulation` (S): Die Prüfung ruft `farmSystem.run` selbst und schreibt Tageswechsel und Energie als Ersatz.
- `play.js` mit den neuen Regeln (Q-Zuordnung, HUD), Darstellung und Klang.
- `browser/1k.mjs` Teil 8.
- Keine eigene Browserprüfung, weil F nichts zeichnet.
