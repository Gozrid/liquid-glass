# 0B-W · Welt · Lauf 2026-12-02-01

**Paket:** 0B-W (W) · **Basis:** `glimmer/0b-w` bei `ed95f76` · **Arbeitskopie:** `plan/glimmertal/.lokal/worktrees/0b-w` · **Ergebnis:** Blockpalette, deterministische Welt mit Generator 0 und 1, Ortsauflagen, Spieleränderungen, Mesh-Eingabe mit Spaltenlicht, Raycast und Körperkollision nach technik.md 8.1–8.3. `unit/0b-w.test.mjs` besteht mit 17 von 17 Prüfungen.

## Geänderte und neue Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/content/blocks.js` | Blockpalette (`block.air`, `block.grass`, `block.stone`, `block.plank`), Laufzeittabelle |
| `assets/js/os/store/apps/glimmer/world/coords.js` | Teilstücke, lokale und Mesh-Indizes, Grenzen |
| `assets/js/os/store/apps/glimmer/world/terrain.js` | Generator 0 (Luft) und 1 (Tal mit Hofplateau), nur Ganzzahlmischung |
| `assets/js/os/store/apps/glimmer/world/chunks.js` | `createWorld`: Auflagen, Änderungen, Verdrängung, Licht, Mesh-Eingabe, Anker |
| `assets/js/os/store/apps/glimmer/world/collision.js` | `BODY`, `raycast`, `moveBody`, `solidAt` |
| `plan/glimmertal/tests/unit/0b-w.test.mjs` | Prüftor dieses Pakets |
| `plan/glimmertal/berichte/0b-w/2026-12-02-01/` | dieser Bericht, [Testprotokoll](protokoll.txt), [Kaltmessung](messung-kalt.txt) |

Keine Änderung an Katalog, `glimmer.js`, `session.js`, `versions.js`, `lib.mjs`, Fixtures oder Plandokumenten.

## `parts` für den Katalog

```text
glimmer/content/blocks.js
glimmer/world/coords.js
glimmer/world/terrain.js
glimmer/world/chunks.js
glimmer/world/collision.js
```

Alle fünf Module sind rein: Node lädt sie ohne DOM. Sie importieren nur relative Pfade innerhalb von `glimmer/` (`chunks.js` → `coords.js`, `terrain.js`; `terrain.js` → `coords.js`). Der Test prüft beides.

## Exporte

Vertragsnamen aus technik.md 8.2/8.3 unverändert. Zusätze sind markiert.

**`content/blocks.js`**
- `BLOCKS` – eingefrorene Definitionen in Laufzeitreihenfolge, die ersten vier gleich `blocks-v1.json`.
- `createBlocks(defs = BLOCKS) → { list, index }` – schlichte Kopien, `structuredClone`-fähig. Wirft bei fehlender Luft an Stelle 0, doppelter Kennung oder fehlendem Wahrheitswert.

**`world/coords.js`**
- `CHUNK = 16`, `chunkOf(x,y,z) → [cx,cy,cz]`, `localIndex(x,y,z) → 0…4095`, `chunksIn(bounds) → [[cx,cy,cz]…]` (sortiert nach y, z, x).
- Zusatz: `CHUNK_CELLS = 4096`, `MESH = 18`, `MESH_CELLS = 5832`, `meshIndex(x,y,z)` für lokale −1…16, `inBounds(bounds,x,y,z)`, `chunkKey(cx,cy,cz)`, `chunkRange(lo,hi) → [c0,c1]`.
- `localIndex` nimmt lokale oder Weltkoordinaten, weil nur die unteren vier Bit zählen. Es gilt also `localIndex(-1,-1,-1) = 4095`.

**`world/terrain.js`**
- `generateChunk(meta, [cx,cy,cz], blocks) → Uint16Array(4096)` – Laufzeitindizes. Zellen außerhalb von `meta.bounds` bleiben Luft. Eine unbekannte Fassung wirft.
- Zusatz: `terrainHeight(meta, x, z)` liefert die oberste feste Zelle des Grundgeländes oder bei Generator 0 `null`. Ebenfalls neu: `PLATEAU = { y: 19, radius: 28, blend: 44 }` und `GENERATORS = [0, 1]`.

**`world/chunks.js`**
- `createWorld({ meta, places = [], blocks, edits = [], cache = 1024 }) → world`. Zusatzoption `cache`: Höchstzahl zusammengesetzter Teilstücke im RAM (je 8 KiB). Verdrängt wird das am längsten nicht benutzte Teilstück.
- Weltaufrufe nach Vertrag: `getBlock`, `getIndex`, `inBounds`, `applyChanges(edits) → [[cx,cy,cz]…]`, `setPlaces(places) → [[cx,cy,cz]…]`, `edits() → [BlockEdit…]`, `meshInput([cx,cy,cz], jobId) → { chunkPos, jobId, blocks, light }` und `anchors() → [{ placeId, id, kind, pos }…]`.
- Zusatz: `skyTop(x,z)` liefert die oberste lichtundurchlässige Zelle oder `null`. Ebenfalls neu: `stats() → { cached, generated, cache, edits, placeCells }` sowie die Felder `meta`, `blocks` und `bounds`.

**`world/collision.js`**
- `BODY = { radius: 0.3, height: 1.8, eye: 1.62 }`
- `raycast(world, origin, direction, maxDistance) → { hit, adjacent, normal, distance, blockId } | null`
- `moveBody(world, body, velocity, dt) → { pos, vel, onGround }`
- Zusatz: `solidAt(world, x, y, z)` gibt an, wie die Kollision eine Zelle sieht: seitlich und unterhalb der Grenzen fest, oberhalb offen.

## Verhalten im Einzelnen

- **Abfragereihenfolge.** Pro Teilstück liegen dauerhafte Auflagen vor: Orte in Platzierungsreihenfolge, darüber Spieleränderungen. Daraus und aus dem Generator wird das Teilstück zusammengesetzt, nur dieses Ergebnis wird verdrängt. Eine ausdrückliche Luftzelle (Palettenindex 0) räumt frei, eine fehlende Zelle lässt den Untergrund stehen. Ortszellen außerhalb der Grenzen werden still abgeschnitten, Anker nicht.
- **Änderungen.** `applyChanges` prüft zuerst alle Einträge (ganzzahlige `pos`, innerhalb der Grenzen, bekannte `blockId`). Ist ein Eintrag ungültig, wirft die Funktion und es gilt keine einzige Änderung (`RangeError` außerhalb der Grenzen, sonst `Error`). Rückgabe sind alle Teilstücke innerhalb der Grenzen, deren 18³-Feld eine geänderte Zelle enthält, also bis zu acht an einer Ecke. Hinzu kommen alle Teilstücke, deren Feld eine Zelle mit geändertem Himmelslicht enthält. Ein Block hoch über leerem Boden betrifft deshalb auch die Teilstücke darunter. Die Liste ist nach y, z und x sortiert.
- **Licht (Phase 0).** Das obere Halbbyte ist 15 oberhalb der obersten lichtundurchlässigen Zelle der Spalte (`lightThrough: false`) und sonst 0. Das untere Halbbyte (lokales Licht) ist immer 0. Spalten außerhalb der Grenzen und Spalten ohne lichtundurchlässige Zelle sind ganz hell. Spaltenhöhen werden zwischengespeichert und bei Änderungen der Spalte neu berechnet.
- **Generator 1.** Wertrauschen in drei Lagen (Zellen 64/32/16) mit ganzzahligem Smoothstep und Murmur3-Mischung (`Math.imul`, Schiebungen). Divisionen gibt es nur durch Zweierpotenzen, die Zwischenwerte bleiben unter 2^53. Die Talhänge steigen nach außen um bis zu 8 Blöcke an. Die Höhe ist so gebaut, dass sie im Bereich 12…40 bleibt. Mit dem Prüfstartwert 20261202 liegt sie innerhalb der Phase-0-Grenzen tatsächlich bei 18…34. Für jede Spalte mit x² + z² < 29² ist die oberste feste Zelle bei y = 19 (Gras), darunter Stein bis y = min. Zwischen Umkreis 28 und 44 gleicht sich das Gelände linear an. Der ganze Weidenhang-Bereich `[-16…15]²` liegt auf dem Plateau. Eine Prüfsumme über die Höhenkarte und ein Teilstück schreibt die Fassung fest. **Jede Änderung an `terrain.js`, die diese Prüfsumme bricht, braucht eine neue Generatornummer.**
- **Raycast.** Schritte nach Amanatides/Woo. Bei gleichzeitigem Grenzübertritt hat x Vorrang vor y und y vor z. `distance` ist die Strahllänge bis zur getroffenen Fläche. Die Richtung wird normiert. Der Raum außerhalb der Grenzen gilt für den Strahl als Luft. Beginnt der Strahl schon in einer Zelle, die keine Luft ist, ist diese der Treffer mit `distance 0`, `normal [0,0,0]` und `adjacent null`. Die Reichweitenregel aus 8.1 (Auge bis Zellmitte ≤ `reach`) prüft nicht `raycast`, sondern die Sitzung bzw. Simulation.
- **moveBody.** Die Achsen werden in der Reihenfolge Y, X, Z aufgelöst. Bei einer Kollision setzt die Funktion den Fußpunkt exakt an die blockierende Fläche, also ohne Gleitkommarest: Auf der Planke steht die Figur bei genau y = 1. `onGround` ist wahr, wenn die Abwärtsbewegung blockiert war oder die Füße ohne Aufwärtsbewegung auf einer festen Zelle stehen. Es gibt kein automatisches Hochsteigen von Stufen und keine Schwerkraft; die Fallgeschwindigkeit liefert S.

## Prüfungen

Umgebung: macOS (Darwin 27.2.0), Node 26.13.1, ohne Browser und ohne Server.

```sh
cd plan/glimmertal/.lokal/worktrees/0b-w
export GLIMMER_ROOT="$PWD"
export GLIMMER_URL=http://127.0.0.1:8001          # wird von den reinen Prüfungen nicht benutzt
node --test plan/glimmertal/tests/unit/0b-w.test.mjs
node --test plan/glimmertal/tests/unit/
```

| Prüfung | Ergebnis |
| --- | --- |
| `unit/0b-w.test.mjs` | **17 von 17 bestanden** ([Protokoll](protokoll.txt)) |
| `unit/` gesamt | 22 von 23. Erwartet scheitert `0a.test.mjs › Katalog`, weil `parts` die fünf neuen Dateien noch nicht nennt. Das trägt die Integration nach. |

Inhalt des Prüftors:
- **Reinheit.** Nur relative Importe innerhalb von `glimmer/`, kein DOM und kein Netz. `terrain.js` verwendet weder `Math.random` noch `sin`, `cos`, `pow`, `sqrt` oder `log`.
- **Palette.** Die ersten vier Einträge sind gleich `blocks-v1.json`, `createBlocks(fixture)` entspricht `testBlocks()`. Die Palette ist `structuredClone`-fähig, Fehlerfälle werfen.
- **Teilstückgrenzen bei −1/0 und 15/16** in `chunkOf`, `localIndex` und `meshIndex`. `chunksIn` liefert für die Phase-0-Grenzen 576 Teilstücke.
- **Generator 0 und 1.** Generator 0 liefert nur Luft. Generator 1 hält den Höhenbereich ein, hat Gras oben und Stein darunter, lässt Zellen außerhalb der Grenzen leer und wirft bei unbekannter Fassung. Er ist deterministisch: In umgekehrter Reihenfolge entstehen dieselben Teilstücke, ein anderer Startwert ergibt andere Hügel. Die festgeschriebene Prüfsumme gilt.
- **Hofplateau.** Alle 2 453 Spalten mit x² + z² ≤ 28² haben Gras bei 19, Stein bei 18, Luft bei 20 und `skyTop` 19. Die Angleichung hat höchstens drei Blöcke Stufe je Schritt. Eine Figur fällt auf y = 20 und steht dort.
- **`expect.void` vollständig.** Geprüft werden die sieben Blöcke und der Anker `door` über `anchors()` bei `[16,1,0]` im Teilstück `[1,0,0]` (als Kopie). Hinzu kommen `floor15` und `floor16` sowie der Raycast (Treffer `[16,0,0]`, Nachbarzelle `[16,1,0]`, Normale `[0,1,0]`, Abstand 2,5). `moveBody` lässt die Figur auf die Planke fallen, bis sie bei `[16.5, 1, 0.5]` steht. Neben der Planke fällt sie auf den festen Raum unter der Welt (y = 0).
- **Raycast an Grenzen.** Ein Strahl über −1/0 und 15/16 trifft je nach Richtung den richtigen Block. Bei einem schrägen Strahl liegt die Nachbarzelle an der Trefferfläche. Weitere Fälle: Start im Block, Raum außerhalb der Welt, Nullrichtung.
- **Luftzelle im Bauplan.** Generator 1 mit Ort bei `[15,18,0]`: Die Luftzelle `[15,19,0]` räumt das Gras weg, `[16,19,0]` bleibt Gras. Das Licht in der geräumten Zelle ist 15, der Nachbarrand stimmt auf beiden Seiten von 15/16.
- **Abfragereihenfolge.** Ein späterer Ort überdeckt einen früheren, auch bei umgekehrter Platzierung. Eine Spieleränderung, auch Luft, geht dem Ort vor. Die Änderungen aus dem Zwischenstand wirken beim Anlegen. Ein unbekannter Paletteneintrag wirft.
- **Betroffene Nachbarteilstücke.** Geprüft werden Randblöcke bei x = 15, 16, −1 und 0, ein Innenblock, die Ecke `[15,15,15]` mit acht Teilstücken, das Teilstück unter einem hohen Block (Licht) sowie Entfernen. Eine ungültige Liste ändert nichts.
- **`edits()`.** Je Position gilt die letzte Änderung, sortiert nach y, z und x. Eine Welt aus `edits()` ist gleich.
- **`setPlaces`.** Prüft Leeren, Versetzen (der Anker folgt) und Zurücksetzen, jeweils mit den betroffenen Teilstücken. Spieleränderungen bleiben vorn, ein fehlerhafter Ort ändert nichts.
- **Weltgrenzen.** `inBounds` ist halboffen, außerhalb liefert die Welt Luft. Die Kollision ist an den Seiten und unten fest, oben offen. Zusätzlich geprüft: der Kopf an einer Decke sowie eine Wand an der Grenze 15/16 und der Weg daran vorbei.
- **`meshInput`.** Hat 5 832 Einträge. Jeder Wert ist gleich `getIndex` über die Grenze 15/16. Die Lichtspalte des Nachbarrands stimmt, das lokale Licht ist 0. Das Feld ist eine Kopie, außerhalb der Welt liegt Luft mit vollem Himmel. Die Flächenzählung aus der Mesh-Eingabe ergibt 5 + 9 = 14 wie `expect.void.faces`.
- **Ladereihenfolge.** Gleiche Welt bei umgekehrter Ladereihenfolge: Generator 1 mit Ort und drei Änderungen wird in allen 576 Teilstücken über `meshInput` (Blöcke und Licht) verglichen, einmal vorwärts mit großem und einmal rückwärts mit Zwischenspeicher 3. Nach der Verdrängung sind Ort und Änderungen erhalten.

## Messung

Phase-0-Grenzen `[-96,0,-96]…[96,64,96]` = 576 Teilstücke, Generator 1, Startwert 20261202, Node 26.13.1 auf diesem Mac:

| Messung | Wert |
| --- | --- |
| `generateChunk` für alle 576 Teilstücke, aufgewärmt (Median aus 5 Läufen im Test) | **6,6–6,8 ms** (≈ 12 µs je Teilstück) |
| `generateChunk` für alle 576, kalt im frischen Prozess (3 Prozesse) | **10,9–13,5 ms** ([Kaltmessung](messung-kalt.txt)) |
| `createWorld`: alle 576 Teilstücke zusammensetzen (mit Testort) | 6,6–6,9 ms |
| `meshInput` für alle 576 Teilstücke, erste Runde einschließlich Spaltenlicht | 210–240 ms (≈ 0,4 ms je Teilstück) |

`meshInput` liest jede der 5 832 Zellen über `getIndex`. Wenn die Integration auf dem iPad hier zu langsam ist, lässt sich der Innenteil als Block aus dem Teilstück kopieren, ohne die Schnittstelle zu ändern.

## Offene Integrationsfälle

1. **`parts` eintragen.** Die Integration muss die fünf Pfade oben in den Katalog aufnehmen. Danach besteht `0a.test.mjs` wieder.
2. **Raycast aus einem Block heraus.** In diesem Fall gilt `adjacent: null`. U (Zielvorschau) und S (`block.set`) müssen dann „nicht setzbar“ behandeln, die Schulterkamera (R) wertet nur `distance` aus. Siehe Vorschlag unten.
3. **Die Reichweite prüft nicht `raycast`.** `maxDistance` begrenzt die Strahllänge. Die Regel aus 8.1, Auge bis Zellmitte ≤ 5, prüfen die Sitzung bzw. S für Vorschau und Gastgeberin gleich. Für die Vorschau genügt `maxDistance = reach + 1`, gefolgt von der Mittelpunktprüfung.
4. **`getIndex` und `getBlock` erwarten ganze Zahlen.** `raycast`, `moveBody` und `meshInput` runden selbst ab.
5. **Viele betroffene Teilstücke bei Licht.** `applyChanges` meldet auch Teilstücke mit geändertem Himmelslicht. Ein Block, der eine hohe Spalte schließt, kann mehrere Teilstücke darunter neu einreihen. Die Sitzung reicht nur die sichtbaren an R weiter.
6. **Zwischenspeicher.** Die Vorgabe `cache = 1024` (≈ 8 MiB) hält die ganze Phase-0-Welt (576) ohne Verdrängung. Simulation und Baumeister haben getrennte Instanzen. Für das iPad kann die Sitzung `cache` kleiner wählen, das ist ohne Funktionsverlust geprüft.
7. **Palette.** Es gibt nur die vier Blöcke der ersten Bauprobe. Braucht B für Weidenhang weitere Blöcke (etwa Erde, Stamm, Glas), werden sie in `content/blocks.js` hinten angehängt. Dafür ist eine kurze Absprache mit W nötig.
8. **Generatorfassung.** `versions.js` nennt `generator: 1` und `SUPPORTED.generator [0, 1]`, das passt zu `GENERATORS`. Die Prüfsumme in `0b-w.test.mjs` sichert den Stand von Fassung 1.
9. **Gemeinsamer Randtest mit R.** `faces()` im Test zählt die Flächen so, wie ich die Mesh-Probe aus 2 verstehe (opake Zelle gegen `transparent`-Nachbarn). Den echten Abgleich mit `render/mesh.js` übernimmt I mit beiden Ergebnis-Commits.

## Vertragsänderung

Keine nötig. Alle Formen aus 8.2/8.3 gelten unverändert.

**Vorschlag zur Ergänzung von 8.3 ohne Bruch.** Den Sonderfall „Strahl beginnt in einer Nicht-Luft-Zelle → `{ hit: Zelle, adjacent: null, normal: [0,0,0], distance: 0 }`“ festschreiben. Beispiel: `raycast(world, [16.5,0.5,0.5], [0,1,0], 5)` auf der Prüfwelt `void` liefert `{ hit: [16,0,0], adjacent: null, normal: [0,0,0], distance: 0, blockId: 'block.plank' }`. Anlass: Die Form nennt `adjacent` bisher immer als Array. Betroffen sind U (Vorschau), S (`block.set`, Ablehnung z. B. `occupied`) und R (Kamera).
