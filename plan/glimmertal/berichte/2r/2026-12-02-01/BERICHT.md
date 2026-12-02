# 2R · Darstellung des Hofs · Lauf 2026-12-02-01

Basisstand `07f567d`, Branch `glimmer/2r`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/2r/`, Testserver `http://127.0.0.1:8009`. Vertrag: [technik.md 11.9](../../../technik.md), dazu 11.1, 11.4 und 11.11 bis 11.13.

## Ergebnis

Das Prüftor ist bestanden. Geliefert sind:

- Stile für die 26 neuen Blöcke. Mehrseitige Blöcke haben eigene Kacheln oben, seitlich und unten.
- `block.water` erzeugt im Blocknetz keine Flächen. Wasser kommt nur noch über `renderer.setWater`.
- Hof über `props`: Felder, 16 Pflanzenarten in vier Stufen, tote Pflanzen, vier Tierarten, Arbeit an Stationen.
- Wetter und Jahreszeiten.
- Ruhende Figur auf dem Bett, Hacke und Kanne in der Hand.

Bisherige Aufrufer sehen pixelgleich dasselbe Bild wie mit dem Basisstand. Das gilt auch für `weather: { kind: 'sun' }`. `render/camera.js` mit `CLEAR = 0.3` ist unverändert.

| Prüfung | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/2r.test.mjs` | 14 von 14 ([unit-2r.txt](unit-2r.txt)) |
| `node --test plan/glimmertal/tests/unit/` | 303 von 303: die bisherigen 289 und 14 neue ([unit-alle.txt](unit-alle.txt)) |
| `node plan/glimmertal/tests/browser/2r.mjs` | 39 von 39, Konsole sauber ([protokoll.txt](protokoll.txt), [messwerte.json](messwerte.json)) |
| `node plan/glimmertal/tests/browser/1r.mjs` | 33 von 33 ([fremd-1r.txt](fremd-1r.txt)) |
| `node plan/glimmertal/tests/browser/1k-r.mjs` | 30 von 30 ([fremd-1k-r.txt](fremd-1k-r.txt)) |
| `node plan/glimmertal/tests/browser/0b-r.mjs` | 36 von 36 ([fremd-0b-r.txt](fremd-0b-r.txt)) |

Aufrufe vom Wurzelverzeichnis der Arbeitskopie:

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8009 GLIMMER_PLAYWRIGHT=<Hauptstand>/plan/glimmertal/tests/node_modules/playwright
python3 -m http.server 8009 --bind 127.0.0.1 --directory "$PWD"     # im Hintergrund
node --test plan/glimmertal/tests/unit/
node plan/glimmertal/tests/browser/2r.mjs      # danach 1r.mjs, 1k-r.mjs, 0b-r.mjs, nacheinander
```

`2r.mjs` holt den Renderer des Basisstands mit `git show 07f567d:…` nach `plan/glimmertal/.lokal/base-render-2r/` (von Git ignoriert). Daraus kommen der Bildvergleich und der Zeitvergleich. Die Berichtsordner der fremden Prüfungen sind nicht eingebucht, ihre Ausgabe liegt als `fremd-*.txt` hier.

### Messwerte (11.9 „Maß“)

Gemessen auf dem Hügelgelände aus 1R und 1K-R mit 432 Teilstücken, je 150 Bilder. Der Rechner war durch parallele Pakete belastet.

| Szene | draw() CPU ⌀ / p95 | mit GPU-Abschluss ⌀ / p95 | Dreiecke |
| --- | --- | --- | --- |
| Basisstand, bisherige Szene | 0,311 / 0,400 ms | 2,655 / 3,600 ms | 100 203 |
| neu, bisherige Szene | 0,300 / 0,400 ms | 2,636 / 3,500 ms | 100 203 |
| neu, Hof: 200 Pflanzen mit Feldern, 12 laufende Tiere, 600 Wasserzellen | 0,505 / 0,600 ms | 2,722 / 3,400 ms | 128 623 (Wasser 1 784 Vierecke) |
| dasselbe mit Regen und Jahreszeit | 0,559 / 0,700 ms | 2,699 / 3,700 ms | 139 423 |
| Basisstand, Wiederholung | 0,278 / 0,400 ms | 2,136 / 2,700 ms | 100 203 |

Mit dem ganzen Hof kostet draw() etwa 0,2 ms CPU mehr, der GPU-Abschluss liegt im Rauschen der Basisläufe.

Weitere Zahlen:

- 80 Pflanzen und 40 Felder brauchen 2 instanzierte Aufrufe mit 758 Quadern.
- Über 400 Bilder mit Wetterwechsel, Jahreszeiten, laufenden Tieren und Stufenwechsel entstehen keine neuen GPU-Objekte (47 Puffer, 41 VAOs, 5 Programme, 709 248 Bytes). Nach `dispose` ist alles 0.
- Beim Kontextverlust stimmen die GPU-Objekte nach zwei Bildern wieder mit dem Stand vorher überein, das Wasser ist wieder da, das Bild weicht um 0,0 % ab.

### Bildschirmfotos

Diese Bilder habe ich mir angesehen:

| Bild | Inhalt |
| --- | --- |
| [7-hof-sommer.jpg](7-hof-sommer.jpg) | Hof im Sommer |
| [13-hof-herbst.jpg](13-hof-herbst.jpg) | Herbst: goldene Wiese, buntes Laub |
| [12-hof-winter.jpg](12-hof-winter.jpg) | Winter mit Schnee |
| [8-hof-regen.jpg](8-hof-regen.jpg) | Frühling mit Blüten und Regen |
| [9-hof-nebel.jpg](9-hof-nebel.jpg) | Nebel |
| [10-hof-gewitter.jpg](10-hof-gewitter.jpg) | Gewitter beim Aufhellen |
| [11-hof-abend.jpg](11-hof-abend.jpg) | Abend |
| [1-stile-0.jpg](1-stile-0.jpg) … [1-stile-3.jpg](1-stile-3.jpg) | alle Blöcke |
| [2-pflanzen-alle.jpg](2-pflanzen-alle.jpg), [3-pflanzen-nah.jpg](3-pflanzen-nah.jpg) | Stufen 0 bis 3 und tot je Art |
| [4-tiere.jpg](4-tiere.jpg) | Tiere |
| [5-wasser.jpg](5-wasser.jpg), [6-wasser-becken.jpg](6-wasser-becken.jpg) | Becken, Fall, Bach mit Figur und Planke unter Wasser |
| [14-schlafen.jpg](14-schlafen.jpg), [15-werkzeug.jpg](15-werkzeug.jpg) | ruhende Figuren, Werkzeug |

Der Hof wirkt freundlich und lesbar. Zwei Stellen habe ich nach dem Ansehen nachgestellt: Das Herbstgras war zu gelb, und der Nebel verschluckte den Hof schon nach 20 Blöcken.

## Geänderte Dateien (`parts` unverändert, keine neuen Dateien unter `render/`)

| Datei | Inhalt |
| --- | --- |
| `glimmer/render/atlas.js` | `STYLES` um 21 Stile erweitert. Neue Maler, `FACES` für mehrseitige Blöcke. Neu: `seasonOf(blocks)` → Uint8Array (1 Gras, 2 Laub, sonst 0). Die Zaunkacheln haben Lücken mit Deckkraft 0. |
| `glimmer/render/mesh.js` | `materialsFrom(blocks)` → `{ count, clear, skip, cut }`: `skip` steht für Wasser und zeichnet nichts. `cut` steht für Zaun und Laub, beide landen als Ausschnitt im undurchsichtigen Teilnetz. Neu: `buildWater(cells, chunkPos, { levelOf, lightOf })` → `{ data: Uint8Array(16·V), quads, faces: { top, side }, cells }`, außerdem `waterHeight(level) = 0,06 + 0,105·level` und `WATER_STRIDE = 16`. |
| `glimmer/render/sky.js` | Neu: `WEATHER_KINDS`, `flashAt(t)`, `weatherLook(weather, { time, fogFar })` → `{ kind, strength, grey, dim, far, near, fogMax, flash, rain, snow }`, `weatherColor(c, look)`. |
| `glimmer/render/actors.js` | `actorParts` mit `rest: { bed }`, Werkzeug in `held`. Neu: `toolKind`, `CROP_LOOK` (16 Arten), `cropColor`, `cropParts`, `fieldParts`, `animalKind`, `animalParts(prop, { walk, phase, time })`, `jobParts`, `propParts`, `INSTANCE_FLOATS = 24`, `packParts`. `createBoxLayer` hat neu `drawProps(props, frame, now)` → `{ tris, soft, glow }` und `drawInstances(…)`. |
| `glimmer/render/renderer.js` | `draw({ …, props, weather, season, skyOpen })`, `setWater(chunkPos, cells \| null)`. `stats()` meldet zusätzlich `water: { chunks, meshes, cells, quads }`, `props`, `particles` und `weather`. Neu exportiert: `SEASONS`, `packMesh(…, season)`. Im Terrain-Shader stehen Jahreszeiten und der Ausschnitt-Test. Dazu Wasser- und Instanzprogramm. |
| `tests/unit/2r.test.mjs` | neu, 14 Prüfungen |
| `tests/browser/2r.mjs`, `tests/browser/pages/2r.html` | neu: Prüftor mit eigener Testseite |

### Datensätze

```text
renderer.draw({ camera, actors, sky, time, marks, lights, props, weather, season, skyOpen })
  props   [{ kind: 'field', pos, wet } | { kind: 'crop', pos, id, stage 0…3, dead }
           | { kind: 'animal', id, pos, yaw, mood, ready, key? } | { kind: 'job', pos, ready }]
  weather { kind: 'sun'|'rain'|'storm'|'snow'|'fog', strength 0…1 }   fehlt oder unbekannt: wie bisher
  season  'spring'|'summer'|'autumn'|'winter'                         fehlt: Kacheln unverändert
  skyOpen (x, y, z) → bool, wahlfrei; fehlt es, fallen Teilchen überall
  actors[i].rest { bed: [x,y,z] } · actors[i].held 'item.tool.hoe.*' | 'item.tool.can.*'
renderer.setWater([cx,cy,cz], [{ pos: [x,y,z] Welt, level 1…8 }] | null)
renderer.stats().water = { chunks, meshes, cells, quads }
```

Feldhöhe und Pflanzen: Die Pflanze steht auf der Oberkante der Feldzelle `pos` (y + 1). Tiere stehen mit den Füßen auf `pos`. Das Zeichen über einem Tier mit `ready` trägt die Farbe seines Erzeugnisses (`itemDef`), das über einer fertigen Station ist weiß.

## Abweichungen vom Vertrag (alle rückwärtsverträglich)

1. **`props[i].key`** (wahlfrei, Zusatz). Damit ordnet der Renderer ein Tier über mehrere Bilder zu und leitet das Laufen aus der Ortsänderung ab. Ohne `key` gilt das nächste Tier derselben Art innerhalb von 2,5 Blöcken. Die Sitzung sollte die Tierkennung als `key` mitgeben, damit sich Tiere, die eng beieinander stehen, nicht vertauschen.
2. **`skyOpen` in `draw`** steht im Auftrag, aber noch nicht im Text von 11.9. Ich habe es wie im Auftrag umgesetzt.
3. **`dropChunk` lässt das Wasser stehen.** Wasser hängt an `setWater` und wird nur mit `setWater(pos, null)` entfernt. So entscheidet die Sitzung allein, was Wasser ist, auch wenn ein Teilstück neu gerechnet wird.
4. **Zaun und Laub** liegen als Ausschnitt im undurchsichtigen Teilnetz. Sie schreiben Tiefe, Texel mit Deckkraft unter 0,5 werden verworfen. Dadurch gibt es keine Sortierfehler, wenn man durch Laub oder Zaun schaut. Glas bleibt wie bisher durchsichtig.
5. **Das Bett hat keine Richtung.** Das Kissen liegt immer bei −z, die ruhende Figur liegt mit dem Kopf dorthin.
6. **Nebel** (Stärke 1) rückt bis 34 Blöcke heran, ab 4 Blöcken. Mit 18 Blöcken war der Hof aus der Übersicht nicht mehr lesbar.
7. **Arbeit an Stationen.** `job` unterscheidet nicht zwischen Fass und anderer Station. In Arbeit steigen Dampfwölkchen auf, fertig steht ein Zeichen über der Station.
8. **Wasserseiten** entstehen auch gegen feste Nachbarblöcke, weil `buildWater` Blöcke nicht kennt. Sie bleiben durch den Tiefentest unsichtbar und sind in den Messwerten oben enthalten.

## Offene Punkte für die Integration

- **Aufrufer:** `stage.js` bzw. `play.js` müssen `props`, `weather`, `season`, `skyOpen` (z. B. `world.skyTop`) und `actors[i].rest` übergeben. Außerdem müssen sie je Teilstück `renderer.setWater(pos, water.cells(pos))` aufrufen: nach jedem Wasserschritt, beim Laden und beim Entfernen eines Teilstücks mit `null`. Das Licht des Wassers stammt aus dem zuletzt eingereichten Lichtfeld.
- **Wasser ohne Wassersimulation ist unsichtbar.** `block.water` zeichnet im Blocknetz nichts mehr. Baumeister und Editor zeigen Quellen also nur, wenn auch `setWater` aufgerufen wird. Ein Bauvorschlag als `ghost` mit `blockId: 'block.water'` bleibt als durchscheinender Block sichtbar.
- **Werkzeuge:** Nur Kennungen `item.tool.hoe.*` und `item.tool.can.*` erscheinen als Werkzeug. Andere Gegenstände bleiben ein Beutel.
- **Erntefarbe:** `items.js` kennt im Basisstand noch keine `item.crop.*`. Bis dahin gelten die Ersatzfarben aus `CROP_LOOK`, danach automatisch `itemDef(…).color`.

## Nicht geprüft

- Die echte App mit `play.js` und der Sitzung, weil die Verdrahtung Sache der Integration ist.
- `browser/1k.mjs` (Kameraabstand). `camera.js` ist nicht geändert.
- `0e.mjs` und `0c-b.mjs`.
- Andere GPUs und Mobilgeräte. Gemessen wurde nur auf Apple M4 Pro über ANGLE und Metal.
- Die ruhende Figur und das Werkzeug mit anderen Körperformen als der Vorgabe aus `looks.js`. Die Teile nutzen dieselben Maße.
- Die Übergänge des Wassers über Teilstückgrenzen sind nur rein geprüft (`buildWater` mit `levelOf`), nicht im Bild.
