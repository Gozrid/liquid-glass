# Bericht 7W · Wildnis

Paket 7W (Rolle W), Branch `glimmer/7w`, Basis `d6c4c72` (Glimmertal 7I). `main` war bei der Abgabe unverändert auf `d6c4c72`; der Abgleich mit `main` war daher leer. Vertrag: technik.md 16.1, Auftrag `plan/glimmertal/auftraege/phase-7/7w.md`, Hinweis der Integration zu den Himmelsinseln (6FIN).

## Ergebnis in Kürze

Generator 2 erzeugt für neue Welten Wälder (Eiche, Tanne), Wiesen mit Blumen und Kräutern als Blöcke, Hügel und Berge, Seen mit flach auslaufendem Ufer, Höhlen mit Erznestern (Kupfer und Eisen in erreichbarer Tiefe, Glimmererz tiefer) und Ruinen der Former mit Schatzkiste und Inschriftstein. Die Ortsflächen bleiben Spalte für Spalte Generator 1. Generator 0 und 1 sind unverändert (Fingerabdruck vor der ersten Änderung). Die Regeln `cache.open` und `lore.read` stehen in `sim/wild.js`, 14 Inschriften in `content/lore.js`.

## Dateien (`parts`-Pfade)

Neu:
- `glimmer/world/features.js`: Generator 2 (rein, importiert nur `world/coords.js`)
- `glimmer/sim/wild.js`: Regeln und reine Hilfen für Kiste und Inschrift
- `glimmer/content/lore.js`: Inschriften und Beutetabelle

Geändert:
- `glimmer/world/terrain.js`: `GENERATORS = [0, 1, 2]`, Verteilung auf Generator 2, neue Ausgänge (siehe unten)
- `glimmer/world/chunks.js`: Glimmererz aus Generator 2 als Leuchtquelle für den schnellen Lichtweg (`emitterNear`)
- `glimmer/content/blocks.js`: nur angehängt, ein zusammenhängender Block „7W“ (10 Blöcke)
- `glimmer/render/atlas.js`: nur angehängt, ein zusammenhängender Block „7W“ (Maler und Stile der 10 Blöcke)

Prüfungen und Belege: `plan/glimmertal/tests/unit/7w.test.mjs`, `plan/glimmertal/tests/browser/7w.mjs`, Prüfseite `plan/glimmertal/tests/browser/pages/7w.html` und `7w.js`, Läufe unter `plan/glimmertal/berichte/7w/`.

## Neue Blöcke (angehängt nach `block.lichtsaat`)

| Kennung | Name | solid | transparent | lightThrough | breakable |
|---|---|---|---|---|---|
| `block.former_stone` | Formerstein | ja | nein | nein | ja |
| `block.former_cache` | Schatzkiste der Former | ja | nein | nein | **nein** |
| `block.former_cache_open` | Geöffnete Schatzkiste | ja | nein | nein | **nein** |
| `block.inscription` | Inschriftstein | ja | nein | nein | **nein** |
| `block.wild_poppy` / `wild_bluebell` / `wild_daisy` / `wild_thyme` / `wild_sorrel` / `wild_fern` | Mohn, Glockenblume, Margerite, Thymian, Sauerampfer, Farn | nein | ja | ja | ja |

`style` ist jeweils die Kennung ohne `block.`. Die Blöcke setzen keine festen Indizes voraus: 6FIN hängt 38–44 an, 7W folgt danach. Spielstände speichern Blockkennungen als Text (`blockEdits`, Ortspaletten), Laufzeitindizes stehen nirgends im Speicher, und der Atlas würfelt seine Kacheln aus einer Mischung der Kennung. Die Reihenfolge der Anhänge zwischen Paketen ist daher für Speicherstände und Bilder gleichgültig, nur nicht innerhalb einer laufenden Partie (Gastgeberin und Gast müssen dieselbe Fassung haben, das sichert schon `protocol`).

## Signaturen

`world/terrain.js`
- `GENERATORS = [0, 1, 2]`
- `terrainHeight(meta, x, z)` und `generateChunk(meta, chunkPos, blocks)` wie bisher, jetzt auch für `generator: 2`
- `generatedGlow(meta, [cx,cy,cz]) → [[x,y,z,reach]…]` Glimmernester, deren Mitte im Teilstück liegt (leer für 0 und 1)
- `generatedWater(meta) → [[x,y,z]…]` alle erzeugten Seezellen in den Grenzen, sortiert nach y, z, x (leer für 0 und 1)
- `wildSites(meta) → { lakes, ruins, caves, home } | null` Orte in den Grenzen (Prüfungen, Messung, Testseite)
- `wildRuinAt(meta, [x,y,z]) → { x, z, f, home, cell, cache, inscription } | null`
- `freshWild()` neue, ungeteilte Instanz (nur Prüfungen)

`world/features.js`
- `createWildGenerator({ noise, layerSeed, valleyHeight, isqrt }) → { chunk, height, glow, water, sites, ruinAt }`
- `WILD = { blend: 12, keep: KEEP, home: HOME, top: 47 }`, `keepDistance(x, z)`

`sim/wild.js`
- `wildRules = { 'cache.open', 'lore.read' }` (eingefroren), Nutzdaten jeweils genau `{ pos }`
- `cache.open`: Ablehnung `invalid` · `out_of_bounds` · `out_of_reach` · `cache_open` (Datensatz da oder Block schon offen) · `nothing_there`; sonst Block → `block.former_cache_open`, Beute ins Inventar der handelnden Figur (neue Posten auf die Leiste), `records.cache['x,y,z'] = { by, tick }`, `flush: true`
- `lore.read`: Ablehnung `invalid` · `out_of_bounds` · `out_of_reach` · `nothing_there`; sonst `records.lore[loreId] = { by, tick }` mit `flush: true`; schon gelesen: angenommen ohne Datensatz
- `WILD_REASONS = ['cache_open']`, `REASON_TEXT = { cache_open: 'Diese Schatzkiste ist schon offen.' }`
- `CACHE_BLOCK`, `CACHE_OPEN_BLOCK`, `INSCRIPTION_BLOCK`
- `cacheLoot(seed, pos) → [[itemId, n]…]`
- `loreAt(seed, pos, generator = 2) → loreId` (Hofruine: `inschrift.01`; andere Ruinen nach Rasterzelle verteilt)
- `loreText(id) → { id, order, title, text } | null`
- `wildUse({ state, blockId, pos })` → Benutzen-Vorschlag wie `hof.js useOf` oder `null`:
  - Kiste zu: `{ kind: 'cache.open', payload: { pos }, verb: 'Öffnen', what: 'Schatzkiste der Former' }`
  - Kiste offen: `{ none: true, verb: 'Leer', what: 'Geöffnete Schatzkiste' }`
  - Inschrift: `{ kind: 'lore.read', payload: { pos }, verb: 'Lesen', what: <Titel>, lore: { id, order, title, text, read } }`
- `lootText(items, nameOf) → 'Kupferbarren ×2 · Erdbeersaat ×3'`
- `loreJournal(state) → [{ id, order, title, text, by, tick }…]` gelesene Inschriften in Erzählreihenfolge

`content/lore.js`
- `LORE` 14 Einträge `inschrift.01` … `inschrift.14` `{ id, order, title, text }`, `LORE_TITLE_MAX = 32`, `LORE_TEXT_MAX = 160`, `loreDef(id)`
- `LOOT` 10 Einträge aus vorhandenen Gegenständen und Blöcken

Datensatzbeispiel nach Kiste und Inschrift:
```
records.cache['0,20,-80'] = { by: 'a1', tick: 1234 }
records.lore['inschrift.01'] = { by: 'a2', tick: 1301 }
```

## Aufbau von Generator 2

- Ortsflächen `KEEP` (einschließlich): Weidenhang mit Stollen, Lindhain, Altwald, Spiegelsee, Kammgebirge, Dämmermoor und die Grundfläche der Himmelsinseln `[22, −60, 69, −17]` mit Höhendeckel 33. Darin gilt Generator 1 Spalte für Spalte (unter den Inseln höchstens bis y 33). Zwischen 0 und 12 Blöcken Abstand gleicht sich die Höhe linear an Generator 1 an. Berge blenden erst ab 24 Blöcken Abstand ein, so steht vor keinem Ort eine Felswand.
- Feste Vorkommen in Laufweite des Hofs (Startwert verschiebt um ±3): Höhle bei (60, 6) mit festem Plan nach Osten und Süden (Kupfer, Eisen, Kupfer, Eisen, Glimmer, dazu zwei Glimmernester in der Endkammer), See bei (−72, −30) mit r 8, Ruine bei (0, −78), Hain bei (−74, 44), Wiese bei (66, 60).
- Zufällige Orte je Rasterzelle: Seen (64er Raster, r 4–10, Spiegel aus dem tiefsten von acht Randpunkten, Ufer läuft bis r + 10 auf den Spiegel aus), Ruinen (48er Raster, 9 × 9, vier Drehungen), Höhlen (48er Raster, bis 22 tief), Bäume (6er Raster, Dichte aus der Feuchte), Erzbrocken (8er Raster, nur in Stein).
- Vorrang je Zelle: Gelände → Höhlen → Erz → Stämme → Laub (nur in Luft) → Pflanzen → Ruinen. Jeder Ort wird aus seiner Rasterzelle und einer festen Nachbarschaft entschieden, nie aus dem Teilstück, das gerade entsteht.
- Nichts Erzeugtes ragt über y 47. Nur 32-Bit-Ganzzahlrechnung (Mischfunktion, Wertrauschen und `isqrt` aus Generator 1).

## Aufrufe und Ergebnisse

Umgebung: macOS (Darwin 27.2, arm64), Node v26.14.0, Chromium aus dem Playwright-Zwischenspeicher, kopflos und stumm (`lib.mjs`), unter der gemeinsamen Browsersperre.

```
node --test plan/glimmertal/tests/unit/7w.test.mjs        → 14/14 grün
node --test plan/glimmertal/tests/unit/                   → 543/544, einziger Fehler siehe unten
python3 -m http.server 8028 --bind 127.0.0.1 --directory <Arbeitskopie>
GLIMMER_URL=http://127.0.0.1:8028 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright \
  python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7w.mjs   → grün, Lauf `2026-12-07-02`
```

Der eine rote Fall ist erwartet: `0a.test.mjs` „Katalog: Eintrag unter Spiele, parts nennt genau die ausgelieferten Dateien“. Er verlangt die drei neuen Dateien in `assets/js/os/store/catalog/spiele.js`, die der Integration gehört (offener Punkt 1).

Was `7w.test.mjs` prüft (14 Fälle):
1. Generator 0 und 1: Fingerabdruck über eine feste Menge Teilstücke und Höhen, vor der ersten Änderung aufgenommen (g0: 882513541/1871117765; g1 Startwert 20261202: 958323551/3559790137; 4275878552: 3142824517/2788694058; 7: 445021555/1017888250), gleich geblieben.
2. Ladereihenfolge vorwärts, rückwärts, vermischt, jedes Teilstück allein und über einen kleinen Zwischenspeicher: gleiche Welt.
3. Baumkronen und Höhlengänge über Teilstückgrenzen auf beiden Seiten vollständig.
4. Himmelsinseln: Grundfläche in `KEEP`, Gelände unter y 34, sonst Generator 1, nichts Erzeugtes darin.
5. Ortsflächen gleichen Generator 1 Spalte für Spalte, auch mit den Orten darüber.
6. Ortsrand: drei Blöcke um jede Ortsfläche frei von Baum, Wasser, Höhle, Ruine und Erz.
7. Mindestvorkommen über 12 Startwerte: Wald, Blumen, Kräuter, Farn, See, Ruine mit Kiste und Inschrift, Höhle; Weg zu Fuß (Breitensuche mit Sprunghöhe 1, Körper 0,3 × 1,8) vom Hofweg zu Höhle, See und Ruine und vom Höhleneingang zu Kupfer, Eisen und Glimmer (Glimmer mindestens 8 unter dem Eingang).
8. Licht: schneller Lichtweg gleich erzwungenem langsamem Weg, Höhlenkammer ohne Himmelslicht, Glimmererz leuchtet.
9. Wasser: Gastgeberin und Gast gleich, unabhängig von der Ladereihenfolge; gegrabener Kanal füllt sich.
10. Schatzkiste genau einmal Beute (wiederholt, andere Figur, nach dem Laden), Kiste und Inschrift nicht abbaubar.
11. Inschrift einmal vermerkt, zweite Figur und nach dem Laden ändern nichts; `wildUse`, `loreJournal`.
12. 14 Inschriften in den Längengrenzen, Ruinen verteilen sie, Beute nur aus vorhandenen Gegenständen.
13. Alle Musterwelten tragen Generator 1 und laden unverändert.
14. Blockeigenschaften, nichts Erzeugtes über y 47.

Browser (`7w.mjs`, Startwert 20261202, Welt 192 × 64 × 192, Sicht 6 Teilstücke): zehn Bilder (Hofrand, Wald, See, Höhleneingang, Erzader ohne und mit Laterne, Glimmerkammer, Ruine, Überblick, Kanal) und `messwerte.json`. Zwei Profile laden dieselbe Welt: gleicher Wasserstand vor und nach dem Kanal. Die Laterne hellt die Erzader messbar auf.

Messwerte aus `2026-12-07-02/messwerte.json` (Chromium 159, kopflos, Apple Silicon):
- Erstes vollständiges Bild nach 3,3 s, Weltaufbau auf der Seite 28 ms, 576 Teilstücke, 2 Seen, 1 Ruine, 3 Höhlen in 192².
- Wasser: Hash vor dem Kanal `w911-217bba56`, danach `w1036-e8e50d4b`, auf beiden Seiten gleich. Kanalstufen 7, 5, 3, 1.
- Rundgang zu Fuß (4,3 Blöcke/s, 10,2 s, 613 Bilder): Median 16,7 ms, höchstens 16,8 ms, kein Bild über 50 ms. Die Warteschlange stand zu Beginn bei 177 Teilstücken, weil der Rundgang direkt nach den Bildern startet.
- Schnell (12 Blöcke/s, 46,8 s, 2807 Bilder): Median 16,7 ms, p99 16,8 ms, höchstens 16,8 ms, kein Bild über 50 ms, höchstens 45 Teilstücke in der Warteschlange.
- Im ersten Lauf (`2026-12-07-01`, vor der Uferänderung) gab es im schnellen Rundgang zwei Bilder über 50 ms (höchstens 83,3 ms). Die Ruckler kamen also beim Nachladen vor, nicht dauerhaft.

Ich habe mir die Bilder angesehen. Wald, Hain mit Farn, Höhleneingang zwischen Bäumen, die Ruine mit Kiste und Inschrift und der Blick auf den Hof wirken wie eine Landschaft, in der man sich umsehen will. Im ersten Lauf (`2026-12-07-01`) zeigte das Seebild nur eine Sandkante: Die Kamera stand hinter dem Uferwall, und am Hofsee fiel das Gelände an der Westseite 13 Blöcke senkrecht ins Becken. Seit Lauf `2026-12-07-02` läuft das Ufer jedes Sees bis r + 10 (am Hofsee bis r + 16) linear auf den Spiegel aus, und das Bild steht am Ufer: ein klarer See mit sanft ansteigendem, terrassiertem Ufer. Am Wasserrand stehen vereinzelt einzelne Sandblöcke eine Stufe hoch (Rand auf Spiegelhöhe + 1 trägt Sand). Das ist nur eine Kleinigkeit im Aussehen und lässt sich bei Bedarf mit `h <= L.w` statt `h <= L.w + 1` in `columnRaw` glätten. Der Rand bleibt dabei überall mindestens auf Spiegelhöhe. Erst laufen alle Ufer aus, danach werden Becken und Ränder gesetzt, so senkt kein Ufer den Rand eines anderen Sees.

## Messung in Node und Vorschlag für die Grenzen

Erzeugung aller Teilstücke einer Welt (ein Durchgang, erste Instanz, Apple Silicon, Node 26):

| Welt | Teilstücke | Generator 1 | Generator 2 | Seen / Ruinen / Höhlen |
|---|---|---|---|---|
| 192 × 64 × 192 | 576 | 11 ms (0,02 ms je Teilstück) | 83 ms (0,14 ms) | 2 / 1 / 5 |
| 384 × 64 × 384 | 2304 | 38 ms (0,02 ms) | 504 ms (0,22 ms) | 11 / 22 / 21 |
| 512 × 64 × 512 | 4096 | 59 ms (0,02 ms) | 842 ms (0,21 ms) | 28 / 34 / 33 |

Welt mit Orten (`createWorld`) und `meshInput` samt Licht für jedes Teilstück:
- 192²: Aufbau 7 ms, 599 Seequellen, Wasser setzen 14 ms, alle Mesh-Eingaben 152 ms (0,26 ms je Teilstück)
- 384²: Aufbau 7 ms, 5127 Seequellen, Wasser 54 ms, alle Mesh-Eingaben 493 ms (0,21 ms je Teilstück)
- Speicher jeweils um 60 MiB Heap

Vorschlag: **neue Welten mit Generator 2 bleiben vorerst bei 192 × 64 × 192.** Begründung:
- Alle festen Vorkommen liegen im Umkreis von 96 Blöcken um den Hof, die Prüfung zu Fuß bestätigt sie bei jedem Startwert. Die Welt hat damit schon alles, was der Spielplan verspricht, und der Weg zu jedem Vorkommen bleibt kurz für zwei Personen.
- Die Ortsflächen nehmen in 192² einen großen Teil ein; Wildnis gibt es vor allem im Ring von 40 bis 96 Blöcken. Das reicht für mehrere Abende Erkunden, ohne dass man sich verliert.
- Rechnerisch ginge 384 × 64 × 384 (Erzeugung etwa 0,2 ms je Teilstück, Wasser 54 ms beim Laden). Davon hängen aber Dinge ab, die nicht in meinem Paket liegen: `sim/water.js` setzt alle Quellen beim Laden (5127 statt 599), Karte und Wege der Bewohner sind für 192 ausgelegt, und das Laden nach einer langen Pause rechnet mehr Teilstücke. Wenn ihr vergrößern wollt, dann auf 320 × 64 × 320 oder 384 × 64 × 384, aber erst nach einem Lauf mit echter Partie und zwei Geräten.
- Die Höhe 64 genügt: Gelände höchstens y 44, Bäume höchstens y 47, Himmelsinseln von y 34 bis 63.

## Abweichungen vom Vertrag (rückwärtsverträglich)

1. **Zusätzliche Ausgänge** in `terrain.js` (`generatedGlow`, `generatedWater`, `wildSites`, `wildRuinAt`, `freshWild`) und ein eigener Block `block.former_cache_open` für die geöffnete Kiste. Die geöffnete Kiste ist ein eigener Block, damit beide Geräte sie ohne Datensatzabfrage richtig zeichnen. Der Datensatz `cache` bleibt die Wahrheit.
2. **Pflanzen** sind durchsichtige, nicht feste Blöcke. `render/mesh.js` schneidet nur die Stile `fence` und `leaves` aus. Die Pflanzen laufen deshalb durch den durchsichtigen Durchgang; Texel mit Alpha 0 werden verworfen, sie sehen also richtig aus. Vorschlag an R: die Pflanzenstile in den Ausschnitt-Durchgang aufnehmen (eine Zeile in `mesh.js`), dann entfällt die Sortierung.
3. **`KEEP` steht fest in Generator 2.** Die Ortsflächen der Standardwelt einschließlich der Himmelsinseln sind als Zahlen eingetragen, nicht aus `content/catalog.js` gelesen. Grund: Generator 2 darf nach der Auslieferung nicht mehr wandern, auch wenn ein Ort später verschoben wird. Eine Prüfung stellt sicher, dass jeder Ort der Standardwelt in `KEEP` liegt.
4. **Himmelsinseln:** Unter ihrer Grundfläche ist das Gelände auf y 33 gedeckelt (Generator 1 erreicht dort bei manchen Startwerten y 34). Das betrifft nur Generator 2.
5. Die Hofhöhle biegt immer nach Süden ab, damit sie nicht unter die Fläche der Himmelsinseln läuft.

## Offene Punkte für die Integration

1. `assets/js/os/store/catalog/spiele.js`: unter `parts` ergänzen: `'glimmer/world/features.js'`, `'glimmer/sim/wild.js'`, `'glimmer/content/lore.js'`. Danach ist `0a.test.mjs` wieder grün.
2. `versions.js`:
   - `SUPPORTED.generator` auf `[0, 1, 2]` setzen; der Codec prüft das beim Laden.
   - `VERSIONS.generator` auf `2` setzen.
   - Achtung: `hello` schickt heute `VERSIONS.generator` und nicht den Generator der Welt. Ein älteres Gerät lehnt damit jede neue Fassung ab, auch in einer Welt mit Generator 1. Besser wäre es, den Generator der geladenen Welt zu schicken. Sonst greift der Schutz über `protocol`.
3. `content/catalog.js`:
   - Für neue Geschichtswelten `WORLD.generator = 2` setzen.
   - `playablePlaces` vergleicht heute `generator !== WORLD.generator`. Es muss 1 und 2 annehmen, zum Beispiel mit `![1, 2].includes(generator)`, sonst verlieren bestehende Welten ihre Orte.
   - In `session.js` nutzen Kapitelwelten, Editor und Prüfwelten ebenfalls `WORLD.generator`. Diese sollten bei 1 bleiben, etwa über ein eigenes `WORLD.storyGenerator = 2` nur in `createWorld` und `openVolatile` (session.js, Geschichtswelt ohne Überschreibungen).
4. `save/migrations.js:232`: `storyPlacement` bricht bei `state.generator !== 1` ab. Für Welten mit Generator 2 muss es ebenfalls laufen (`![1, 2].includes(state.generator)`), sonst fehlen dort die Inhaltsstufen.
5. `play.js`:
   - Regeln: `wildRules` aus `sim/wild.js` in die Regelsammlung aufnehmen.
   - Wasserquellen beim Laden: `[...sourcesOf({ world, places }), ...generatedWater(meta).filter((p) => world.getBlock(...p) === 'block.water')]`. Der Filter lässt Seezellen aus, die eine Figur schon ausgegraben oder überbaut hat.
6. „Benutzen“ (`hof.js useOf` oder `play.js`):
   - Vorher `wildUse({ state, blockId, pos })` fragen, Beispiel: `const wild = wildUse({ state, blockId, pos }); if (wild) return wild;`.
   - Bei `lore.read` den Text aus `wild.lore` anzeigen (Titel höchstens 32, Text höchstens 160 Zeichen).
   - Bei `cache.open` nach der Annahme `lootText(cacheLoot(state.seed, pos), itemName)` als Meldung zeigen.
   - Tagebuch: `loreJournal(state)`.
7. `ui/hud.js`: `REASON_TEXT.cache_open` in die Ablehnungssätze aufnehmen.
8. Rezept Stamm zu Planken: Es gibt `recipe('plank', …, { 'block.log': 1 })` schon. Kein Bedarf an 7G.
9. Gegenstandsbilder für die neuen Blöcke im Inventar, falls die Leiste eigene Symbole braucht. Blumen und Farn sind abbaubar und landen als Block im Inventar.
10. Blumen bleiben auch im Winter stehen. Falls die Jahreszeiten sie ausblenden sollen, gehört das in die Darstellung.

## Nicht geprüft

- Kein Lauf mit zwei Profilen durch das echte `play.js` und `session.js`: Regeln, Benutzen und Anzeige sind dort noch nicht angeschlossen. Gastgeberin und Gast sind in Node über `createSimulation` geprüft.
- Kein Gang mit Figurenphysik im Browser. Der Rundgang bewegt die Kamera; die Begehbarkeit prüft die Breitensuche in Node.
- Die Bildzeiten stammen aus einem kopflosen Chromium und sind nur ein Anhaltspunkt für echte Geräte.
- Laterne an der Erzader: `messwerte.json` meldet in der Mitte des ersten Kupfernests `block.dirt`. Das Nest liegt nahe am Eingang zum Teil in der Erdschicht, und Erz entsteht nur im Steinanteil (Bild 05/06). Geprüft ist die Aufhellung über die Bildhelligkeit, nicht der Lichtwert an einer Erzzelle. Den Lichtweg prüft Node.
- Die Himmelsinseln (6FIN) waren nicht zusammen mit der Welt geladen. Geprüft ist nur, dass ihre Grundfläche frei bleibt und das Gelände unter y 34 liegt.
