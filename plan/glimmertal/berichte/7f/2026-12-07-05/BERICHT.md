# 7F · Pflanzen und Glimmerwesen — Bericht

Zweig `glimmer/7f`, Basis `2d6d5c7` (glimmer/int). `glimmer/int` wurde zweimal zusammengeführt, beide Male ohne Konflikte: zuerst `a26887c` (Merge `1322d16`), vor der Lieferung dann `48998d0` (Merge `c1d4208`; 7W, 6P, Fassung 0.95). Vertrag: technik.md 16.4, 11.3, 11.9. Lücken 3, 6 und 16 aus `berichte/2026-12-07-soll-ist.md`. Dieser Bericht liegt im letzten Lauf `2026-12-07-05`; die Läufe 01 bis 04 sind Zwischenstände (siehe unten).

## 1 · Neue Kennungen (für 7G)

24 neue Pflanzen hängen an `CROPS` (jetzt 40). Saat `item.seed.<n>` und Ernte `item.crop.<n>` hängen an `FARM_ITEMS` (91 Einträge; die ersten 42 sind unverändert).

| Art | Ernte (Kennung · Name) | Jahreszeit | Tage | nachwachsend | Stück | Saat | Verkauf |
|---|---|---|---|---|---|---|---|
| Gemüse | `item.crop.radish` · Radieschen | Frühling | 3 | – | 1 | 6 | 14 |
| Gemüse | `item.crop.pea` · Erbse | Frühling | 6 | 2 | 2 | 20 | 8 |
| Blume | `item.crop.tulip` · Tulpe | Frühling | 5 | – | 1 | 14 | 30 |
| Kraut | `item.crop.chamomile` · Kamille | Frühling, Sommer | 4 | 2 | 1 | 15 | 9 |
| Gemüse | `item.crop.rhubarb` · Rhabarber | Frühling | 7 | 3 | 1 | 25 | 20 |
| Gemüse | `item.crop.cucumber` · Gurke | Sommer | 6 | 2 | 1 | 25 | 14 |
| Gemüse | `item.crop.pepper` · Paprika | Sommer | 7 | 3 | 1 | 30 | 26 |
| Obst | `item.crop.blueberry` · Heidelbeere | Sommer | 7 | 3 | 2 | 35 | 12 |
| Obst | `item.crop.melon` · Melone | Sommer | 8 | – | 1 | 40 | 100 |
| Blume | `item.crop.lavender` · Lavendel | Sommer | 6 | – | 1 | 18 | 34 |
| Gemüse | `item.crop.onion` · Zwiebel | Herbst | 5 | – | 1 | 10 | 22 |
| Gemüse | `item.crop.parsnip` · Pastinake | Herbst | 6 | – | 1 | 14 | 30 |
| Blume | `item.crop.aster` · Aster | Herbst | 5 | – | 1 | 14 | 30 |
| Kraut | `item.crop.sage` · Salbei | Sommer, Herbst | 5 | 2 | 1 | 18 | 9 |
| Gemüse | `item.crop.spinach` · Spinat | Winter | 4 | – | 1 | 10 | 22 |
| Gemüse | `item.crop.brussels` · Rosenkohl | Winter | 7 | – | 2 | 22 | 26 |
| Blume | `item.crop.snowdrop` · Schneeglöckchen | Winter | 4 | – | 1 | 12 | 26 |
| Kraut | `item.crop.thyme` · Thymian | Herbst, Winter | 5 | 2 | 1 | 18 | 9 |
| Obstbaum | `item.crop.cherry` · Kirschen | trägt im Sommer | 18 bis ausgewachsen | 4 | 3 | Setzling 160 | 16 |
| Obstbaum | `item.crop.pear` · Birne | trägt im Sommer | 22 | 5 | 2 | Setzling 200 | 28 |
| Obstbaum | `item.crop.apple` · Apfel | trägt im Herbst | 20 | 4 | 3 | Setzling 180 | 18 |
| Glimmer | `item.crop.glimmerberry` · Glimmerbeere | ganzjährig | 6 | 3 | 1 | 60 | 45 |
| Glimmer | `item.crop.starlily` · Sternlilie | Frühling bis Herbst | 5 | – | 1 | 50 | 110 |
| Glimmer | `item.crop.moonherb` · Mondkraut | Herbst, Winter, Frühling | 4 | 2 | 1 | 45 | 22 |

- **Setzlinge:** `item.seed.cherry` (Kirschsetzling), `item.seed.pear` (Birnensetzling), `item.seed.apple` (Apfelsetzling). Sie werden von Frühling bis Herbst gesetzt (`crop.plant`).
- **Dünger:** `item.fertilizer` „Dünger“ ist eine Ware am Ende von `GOODS` (buy 12, kind `material`). Rezept `recipe.fertilizer` ohne Station: 2 `block.dirt` + 1 `item.feed` → 2 Dünger.
- **Glimmerwesen:** `pet.fox` Funkelfuchs (angelockt von der Glimmerbeere), `pet.moth` Lichtfalter (Sternlilie, fliegt), `pet.hedgehog` Moosigel (Mondkraut).
- **Mögliche Zutaten für 7G:** Kirschen, Apfel, Birne, Heidelbeere, Melone, Kamille, Lavendel, Salbei und Thymian.
- **Nebenwirkung:** Die neuen Blumen (`kind: 'flower'`) zählen wie die bisherigen für den Bienenstock.

## 2 · Geänderte und neue Dateien

| Datei | Änderung |
|---|---|
| `content/farm.js` | 24 Zeilen angehängt (`MORE_ROWS`), `cropRow` um `tree`, `plant`, `glimmer`. Neu: `sowSeasons`, `stageOf` für Bäume, `FERTILIZER`, `GLIMMER_FRUIT`, `finaleDone`, `PETS`, `petById`, `petOfCrop`, `PET_MOOD_START` 3, `PET_MOOD_MIN` 1, `offerOpen`, `petPose`, `wildPose`, `petGift`. |
| `sim/farm.js` | `farm.sow` (`locked`, `sowSeasons`) und `farm.harvest` (Baum bleibt stehen, Dünger verbraucht) erweitert. Neue Ausfuhr `farmExtraRules` mit `farm.fertilize`, `pet.adopt`, `pet.pet`, `pet.collect`. `farmSystem` rechnet zusätzlich Bäume, Dünger und Wesen ab. Hilfen: `isNight`, `petProps`, `wildPetProps`, `petAt`, `farmUseOf`; Konstanten `NIGHT_FROM`, `PET_REACH`, `WILD_MAX`, `PET_RADIUS`. |
| `render/actors.js` | `CROP_LOOK_7F` (eigene Tafel, `CROP_LOOK` bleibt bei 16), `lookOf`, 16 neue Wuchsformen (`FORMS_7F`). `PET_LOOK`, `petParts`, `propParts` kennt `'pet'`. `drawProps` führt Wesen weich nach (wie Tiere). |
| `content/recipes.js` | 7F-Blöcke: Import, Ware Dünger am Ende von `GOODS`, Rezept am Ende von `RECIPES`, `SEED_OFFERS_7F` vor `SHOPS`, je ein Spread in `rosweth.buy` und `fabius.buy`. |
| `ui/item-icons.js` | Angehängt: Umrisse für Kirschen, Apfel, Birne, die drei Glimmerfrüchte und den Dünger. |
| `tests/unit/7f.test.mjs` | neu, 18 Prüfungen |
| `tests/browser/7f.mjs`, `tests/browser/pages/7f.html` | neu |
| `tests/unit/2f.test.mjs`, `tests/unit/2i-jahr.test.mjs` | Aufzählungen angepasst (Abschnitt 6) |

## 3 · Regeln und Datensätze

```
records.field[k].crop  + fertilized?: true   gedüngt bis zur nächsten Ernte
                       + picked?: day        Baum: Tag der letzten Ernte
records.pet[actorId] = { kind: 'pet.fox'|'pet.moth'|'pet.hedgehog', mood: 1…5, since: day, petted?: day, gift?: { itemId, count } }
```

### Säen und Ernten
- **farm.sow:** `… · not_soil · locked` (Glimmerpflanze vor dem Finale) `· wrong_season` (`sowSeasons`; Bäume: `plant` = Frühling bis Herbst) `· …`
- **farm.harvest:**
  - Ein Baum bleibt stehen: `ripe` und `fertilized` entfallen, `picked` wird auf heute gesetzt.
  - Bei nachwachsenden Pflanzen entfällt `fertilized`.

### Düngen
- **farm.fertilize { pos }** prüft in dieser Reihenfolge:
  - `invalid`
  - `checkTarget`
  - `not_soil` (kein Feld mit Pflanze)
  - `not_needed` (tot, reif, schon gedüngt oder Baum ausgewachsen)
  - `no_material`
- Ergebnis: `crop.fertilized = true`, ein Dünger weniger.
- **Wirkung am Morgen:**
  - Einjährige wachsen `1 + Lichtsaat + Dünger` Tage, höchstens bis `days`. Dünger und Lichtsaat zusammen geben also +3, aber nie über die Reife hinaus.
  - Bäume wachsen nur gegossen und nicht im Winter, ebenfalls mit +1 für Lichtsaat und +1 für Dünger. Bei der Reife entfällt der Dünger.
- **Beispiel aus unit/7f:** Möhre (4 Tage) mit beidem: 3 → 4, reif. Ein Salat (3 Tage) mit beidem ist am ersten Morgen genau reif, nicht darüber. Ein Kirschbaum mit beidem ist nach 6 statt 18 Morgen ausgewachsen.

### Obstbäume
- Ein ausgewachsener Baum ist in seiner Erntezeit am Morgen reif, wenn er noch nie geerntet wurde oder `heute − picked ≥ regrow`.
- Außerhalb der Erntezeit fallen die Früchte ab (`ripe` entfällt). Bäume sterben nie.
- **Belegt am Tag 1 gesetzt (unit/7f):**
  - Kirsche reif an 19, 23, 27 und im 2. Jahr an 71, 75, 79, 83.
  - Birne im 1. Jahr reif am 23. Sie bleibt ungeerntet, die Früchte fallen am 29. ab; im 2. Jahr reif an 71, 76, 81.
  - Apfel reif an 29, 33, 37, 41 und an 85, 89, 93, 97.

### Glimmerwesen
- **pet.adopt { pos }** prüft in dieser Reihenfolge:
  - `invalid`
  - `checkTarget`
  - `locked` (Finale offen)
  - `not_now` (vor 21:00)
  - `nothing_there` (an pos keine reife, lebende Glimmerpflanze)
  - `not_needed` (die Figur hat schon ein Wesen)
  - `no_material` (keine Glimmerbeere)
- Ergebnis: `pet[actorId] = { kind, mood: 3, since: heute }`, eine Glimmerbeere weniger. Die Art hängt von der Pflanze an pos ab.
- **pet.pet { owner }** prüft:
  - `invalid`
  - `nothing_there`
  - `out_of_reach` (nur bei fremden Wesen: Auge weiter als `reach + PET_REACH` von der Besitzerfigur)
  - `not_needed` (heute schon gestreichelt, gleich von wem)
- Ergebnis von pet.pet: mood + 1 (höchstens 5), `petted` = heute.
- **pet.collect {}** prüft `invalid · nothing_there · not_ready`. Ergebnis: Das Mitbringsel geht ins Inventar, `gift` entfällt.
- **Morgen in farmSystem (nur Gastgeberin):**
  - Ohne Streicheln am Vortag sinkt mood um 1, nicht unter 1 und nicht am Tag nach dem Gewinnen.
  - Liegt kein Mitbringsel, gilt `petGift(seed, Tag, actorId, pet)`.
  - Die Chance ist 2/4 bei mood ≥ 4, 1/4 bei mood ≥ 2, sonst 0.
  - `'seed'` steht für Saat der Jahreszeit (ohne Bäume und Glimmerpflanzen).
- Reihenfolge der Datensätze: field, animal, trough, hive, pet, farmday.
- **Mitbringsel je Art:**
  - Funkelfuchs: Saat ×2, Ei, Kupfererz, Dünger, Glimmerbeersaat
  - Lichtfalter: Saat ×2, Honig, Dünger, Sternliliensaat
  - Moosigel: Dünger ×2, Saat ×3, Futter ×3, Mondkrautsaat

## 4 · Für I: Anschluss in play.js und hof.js (genaue Signaturen)

1. **Regeln:** `import { farmExtraRules, petProps, wildPetProps, petAt, farmUseOf } from './sim/farm.js'`. `RULES` erhält `...farmExtraRules`. `farmSystem` bleibt, wie es ist.
2. **Spiegeln:** In `MIRRORED` (play.js) `'pet'` aufnehmen, damit das Gastgerät `records.pet` bekommt.
3. **Bild** (jedes Bild, reine Anzeige, kein Datensatz je Schritt). An die props anhängen:
   - `petProps({ records, actors, tick })` mit `actors` = Figuren mit `{ id, pos, yaw, rest? }`, Liste oder Abbildung.
   - `wildPetProps({ records, tick })`.
   - Ergebnis je Eintrag: `{ kind: 'pet', id, key, owner, pos, yaw, mood, gift, sleep, night }`. Wilde haben `key: 'wild:<feld>'`, `wild: true` und `field`.
   - Der Renderer führt Ort und Drehung weich nach `key`.
   - Ruht die Figur (`rest.bed`), schläft das Wesen am Fußende.
4. **Blick und Benutzen** vor `hof.js · useOf`:
   - `const pet = petAt({ eye, dir, limit: reach, pets: [...petProps(...), ...wildPetProps(...)] })` (dir normiert).
   - `const use = farmUseOf({ target, pet, held, records, actorId, tick })` liefert einen Use `{ kind, payload, verb, what }`, `{ none: true }` oder `null`; bei `null` gilt `useOf`.
   - Reihenfolge: eigenes Wesen (Mitbringsel nehmen, sonst Streicheln), fremdes Wesen (Streicheln), wildes Wesen mit Glimmerbeere in der Hand (Anbieten), Feld mit Dünger in der Hand (Düngen), Feld mit reifer Glimmerpflanze und Glimmerbeere (Anbieten).
5. **Hinweise (U):**
   - `REASONS` braucht einen Text für `not_now` (etwa „Erst in der Nacht“).
   - Der bisherige Text für `locked` nennt die Hofprobe; für Glimmerpflanzen und Wesen passt etwa „Erst nach dem Finale“.
6. **Klang (7T oder I):** In `KIND_SOUND` fehlen die vier neuen Arten.
7. **seedInHand:** Die Funktion in play.js bevorzugt Saat nach `crop.seasons`. Bei Setzlingen ist das die Erntezeit, nicht die Pflanzzeit, deshalb besser `sowSeasons(crop)` aus `content/farm.js`. Glimmersaat sollte vor dem Finale nicht vorgeschlagen werden (`finaleDone(records)`).
8. **Läden (trade.js gehört 7G):**
   - Die neuen Angebote tragen `seasons` bzw. `finale: true`, und `offerOpen(offer, records, day)` aus `content/farm.js` wertet sie aus.
   - In `shopOffers` müsste ein Filter `offerOpen(o, ctx.state.records, dayOf(ctx.state))` stehen; ausgeblendete Angebote führen zu `not_for_sale`.
   - Bis dahin sind die neuen Saaten jederzeit kaufbar, und Glimmersaat ist auch vor dem Finale kaufbar. Säen bleibt trotzdem durch `locked` gesperrt.

## 5 · Läden

- **Rosweth:** 18 neue Saaten, jeweils mit `seasons` = Pflanzzeit. Der Ruf hängt am Saatpreis: bis 15 → 0, bis 25 → 2, sonst 3. Dazu der Dünger (Ruf 0).
- **Fabius:** drei Setzlinge (Ruf 3, Frühling bis Herbst) und drei Glimmersaaten (Ruf 0, `finale: true`).
- Die bisherigen Angebote stehen unverändert vorn. `CATALOG` ist unverändert.

## 6 · Abweichungen vom Vertrag und angepasste Prüfungen

- **Neue Regeln als eigene Ausfuhr.** Die Regeln stehen in `farmExtraRules` statt in `farmRules`. Grund: 1k-f, 2f und 2t zählen die Schlüssel von `farmRules` auf (2t verlangt je Art einen Klang). So bleiben sie unverändert.
- **Dünger nicht in FARM_ITEMS.** Der Dünger liegt in `GOODS`, nicht in `FARM_ITEMS`. Grund: 2k lässt als Rezeptzutat bzw. -ergebnis nur bekannte Waren zu.
- **Angepasste Aufzählungen:**
  - `unit/2f.test.mjs`: `CROPS` = erste 16, `FARM_ITEMS` = erste 42.
  - `unit/2i-jahr.test.mjs`: `CROPS` = erste 16.
  - Beide mit Kommentar; die angehängten Einträge prüft `unit/7f.test.mjs`.
- **Ladenfilter fehlt.** Die Filterung nach Jahreszeit und Finale fehlt noch in `trade.js` (siehe 4.8).
- **Hof nur nachts.** Der additive Hof der Wesen erscheint nur nachts (`night` aus `petProps`). Am Tag wirkte er wie ein Glaskasten.

## 7 · Aufrufe und Ergebnisse

**Umgebung:** macOS, Node v26.14.0, Chromium aus Playwright ohne Fenster und stumm, ANGLE Metal (Apple M4 Pro). Server: `python3 -m http.server 8030 --bind 127.0.0.1 --directory <Arbeitskopie>`.

- `node --test plan/glimmertal/tests/unit/7f.test.mjs` → 18/18.
- `node --test plan/glimmertal/tests/unit/` am Lieferstand (nach dem Merge von `48998d0`) → **652 von 652** (634 aus glimmer/int und 18 aus 7F).
  - Zwischenstände: Basis 548/548; vor dem ersten Merge 566/566.
  - Nach dem Merge von `a26887c` gab es 611/616: Die 5 Fehler in 5i und 5p lagen damals auch auf glimmer/int selbst und sind mit `48998d0` behoben.
- `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8030 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7f.mjs` → Lauf 05 am Lieferstand: **17 von 17**, Konsole ohne Unerwartetes.
- Derselbe Aufruf mit `browser/2r.mjs` (Rückfallprüfung der Darstellung) → **39 von 39** am Lieferstand: Die bisherigen Aufrufer ergeben dasselbe Bild wie der Basisstand (0,0 % verschieden), die Dreieckszahl ist gleich. Der Lauf liegt nach der Regel für fremde Tore unter `berichte/2r/2026-12-07-7f-01`.

**Läufe:**
- **01:** Kamera zu weit, Prüfschwellen aus dem Basisbild. 11 bestanden, 6 fehlgeschlagen.
- **02:** nach dem Zusammenführen. Die Figuren schauten zur Kamera, der Fuchs war verdeckt, die Leerbilder hatten die falsche Jahreszeit.
- **03:** Gurke deutlicher, Wesen nachts. 16 bestanden, 1 fehlgeschlagen: Die Prüfung verglich mit der Figurfläche, in der der Fuchs selbst stand.
- **04:** 17 von 17 vor dem zweiten Merge.
- **05:** 17 von 17 am Lieferstand.

**Zeichenzeit (Lauf 05):** volles Feld mit 200 Feldern und Pflanzen auf dem Hügelgelände (12 × 3 × 12 Teilstücke), 150 Bilder, Mittel ohne die ersten 20 Bilder. CPU ist die Zeit von `draw()`, GPU die Zeit bis zum Abschluss auf der Grafikkarte.

| Szene | CPU ⌀ | GPU ⌀ | instanzierte Aufrufe und Quader |
|---|---|---|---|
| bisher: 16 Arten | 0,382 ms | 3,46 ms | 2 Aufrufe, 1822 Quader |
| neu: 24 Arten | 0,330 ms | 3,12 ms | 2 Aufrufe, 2163 Quader |
| neu: 24 Arten und drei Wesen | 0,342 ms | 2,72 ms | 3 Aufrufe, 2240 Quader |
| bisher (Wiederholung) | 0,325 ms | 2,74 ms | 2 Aufrufe, 1822 Quader |

Es gibt keinen messbaren Mehraufwand. Die Pflanzen bleiben instanziert und haben rund 19 % mehr Quader.

**Augenschein (Bilder im Lauf):**
- **Bildtafel:**
  - Alle Arten sind unterscheidbar. Erbse und Gurke waren in Lauf 01/02 zu ähnlich; die Gurke hat jetzt große Blätter.
  - Keimlinge und Setzlinge sind absichtlich klein.
- **Obstbaum-Jahr:**
  - Setzling → Jungbaum → ausgewachsen.
  - Kirschen und Äpfel sind als rote Früchte deutlich zu sehen, die Birne ist gelblich und etwas zurückhaltender.
  - Im Winter steht der Baum ohne Früchte.
- **Wesen:** freundlich.
  - Große dunkle Augen mit Glanzpunkt und rosige Wangen.
  - Die drei Arten unterscheiden sich klar in Form und Farbe: oranger Fuchs, lila-blauer Falter, grüner Moosigel mit Leuchtpilzen.
  - Nachts leuchten Ohrspitzen, Schwanz, Flügel und Pilze.

## 8 · Offene Punkte für I

1. Anschluss nach Abschnitt 4 (play.js, hof.js, MIRRORED, REASONS, KIND_SOUND).
2. Ladenfilter in trade.js (7G oder I).
3. Glimmersaat ist bis dahin vor dem Finale kaufbar, aber nicht säbar.
4. Mögliche Zusammenführungsstellen mit 7G in `content/recipes.js`: Ende von `GOODS` und `RECIPES`, Zeilen von `rosweth.buy` und `fabius.buy`. Alle 7F-Teile sind mit „7F“ markiert.

## 9 · Nicht geprüft

- Anschluss in der echten Partie mit zwei Geräten: Benutzen, Hinweise, Spiegeln von `pet` über die Leitung, Klang. play.js und hof.js gehören I.
- Ladenfilter nach Jahreszeit und Finale in `shopOffers`: nur `offerOpen` ist rein geprüft.
- Das echte Finale (6FIN) setzt `story.finale.done` selbst. Meine Prüfungen setzen den Datensatz von Hand nach Vertrag 15.2.
- Wesen auf Treppen, im Wasser oder in Gebäuden: `petPose` folgt nur Ort und Blickrichtung, ohne Kollision.
- Darstellung auf Mobilgeräten und die Zeichenzeit auf schwächerer Grafik.
