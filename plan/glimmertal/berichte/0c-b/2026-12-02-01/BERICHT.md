# 0C-B · Baumeister · Stufe 1 Datenmodell · Lauf 2026-12-02-01

**Paket:** 0C-B (B), Stufe 1 · **Basis:** `ed95f76` auf Branch `glimmer/0c-b` · **Ergebnis:** Ortsprüfung, Export/Import, rücknehmbarer Entwurf und der erste Hof Weidenhang liegen als reine Module vor. Das Prüftor der Stufe 1 ist bestanden: 12 von 12 Prüfungen. Der Editor (`builder/editor.js`) folgt mit Stufe 2.

## Geänderte und neue Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/place-format.js` | `validatePlace`, `encodePlace`, `decodePlace`, `PlaceError` und Koordinatenhelfer. Importiert nur `versions.js`. |
| `assets/js/os/store/apps/glimmer/builder/draft.js` | `createDraft` mit Anwenden, Zurücknehmen, Wiederholen, Sicherungsmerker und `toPlace()`. Importiert nur `../place-format.js`. |
| `assets/js/os/store/apps/glimmer/content/places/weidenhang.js` | Hof Weidenhang als `PlaceV1`, aus Bauhelfern erzeugt, tief eingefroren. Keine Importe. |
| `plan/glimmertal/tests/unit/0c-b.test.mjs` | Prüftor der Stufe 1. |
| `plan/glimmertal/berichte/0c-b/2026-12-02-01/` | dieser Bericht und [Protokoll](protokoll.txt) des Laufs. |

Nicht verändert: Katalog, `glimmer.js`, `session.js`, `versions.js`, `lib.mjs`, Prüfdaten, Plandokumente.

**`parts`** (relativ zu `store/apps/`), von der Integration in `catalog/spiele.js` einzutragen:

```text
glimmer/place-format.js
glimmer/builder/draft.js
glimmer/content/places/weidenhang.js
```

## Exporte

### `place-format.js`

```text
validatePlace(value, blocks) → PlaceV1         blocks = { index: { [blockId]: n } }; wirft PlaceError oder TypeError (blocks fehlt)
encodePlace(place) → String                    { "type": "glimmertal.place", "format": 1, "place": PlaceV1 } + "\n"
decodePlace(text, blocks) → PlaceV1            Hülle oder bloßes PlaceV1; danach validatePlace
class PlaceError extends Error { field, reason, blockId?, theirs? }
PLACE_FORMAT (= VERSIONS.place), PLACE_FILE ('glimmertal.place'), ANCHOR_KINDS (['spawn','door','path']), MAX_EXTENT (256), REASONS
isId(v) · comparePos(a, b) (y, z, x) · posKey(p) → 'x,y,z' · inSize(size, p)
placeToWorld(origin, p) · worldToPlace(origin, p)
placeCells(place, origin = [0,0,0]) → [{ pos, blockId }…]
placeAnchors(place, origin = [0,0,0]) → [{ placeId, id, kind, pos }…]   Form wie world.anchors()
```

Prüfregeln von `validatePlace` mit `field` und `reason`:

| Regel | `field` | `reason` |
| --- | --- | --- |
| Objekt | `place` | `not_object` |
| Formatfassung in `SUPPORTED.place` | `format` | `unsupported_format` (mit `theirs`) |
| Orts-ID: klein, Ziffern, `.` `_` `-`, höchstens 64 Zeichen | `id` | `bad_id` |
| Größe: drei ganze Zahlen 1…256 | `size` | `bad_size` |
| Palette nicht leer, Strings | `palette`, `palette[i]` | `bad_palette` |
| Palette beginnt mit `block.air` | `palette[0]` | `air_first` |
| nur bekannte Kennungen aus `blocks.index` | `palette[i]` | `unknown_block` (Kennung im Text und in `blockId`) |
| keine Doppelten | `palette[i]` | `duplicate_block` |
| Zelle `[x,y,z,p]` ganzzahlig | `cells`, `cells[i]` | `bad_cell` |
| Zelle innerhalb der Größe | `cells[i]` | `out_of_size` |
| gültiger Palettenindex | `cells[i]` | `bad_palette_index` |
| eindeutige Positionen | `cells[i]` | `duplicate_pos` |
| Anker als Objekt, gültige ID, Position `[x,y,z]` | `anchors`, `anchors[i]`, `anchors[i].id`, `anchors[i].pos` | `bad_anchor` |
| eindeutige Anker-IDs | `anchors[i].id` | `duplicate_anchor` |
| bekannte Ankerart | `anchors[i].kind` | `unknown_kind` |
| Anker innerhalb der Größe | `anchors[i].pos` | `out_of_size` |

Zusätzlich beim Import: `file`/`bad_json` (kaputtes JSON), `file`/`not_place_file` (kein Objekt), `type`/`not_place_file` (fremde Datei), `format`/`unsupported_format` (fremde Dateifassung).

Normalform: Felder in der Reihenfolge `format, id, size, palette, cells, anchors`, Zellen nach y, z, x, Anker nach ID, Zusatzfelder entfallen, Palette in Originalreihenfolge. Die Ausgabe teilt kein Feld mit der Eingabe. Die Exportdatei schreibt eine Zelle bzw. einen Anker je Zeile, sie ist stabil (`encodePlace(decodePlace(t)) === t`) und gut vergleichbar.

### `builder/draft.js`

```text
createDraft(place, blocks?) → draft
  draft.apply(change) → result              change = { cells?: [{ pos, blockId | null }…], anchors?: [{ id, kind, pos | null }…] }
  draft.undo() → result · draft.redo() → result
  draft.canUndo · draft.canRedo             boolean, Eigenschaften (Getter)
  draft.toPlace() → PlaceV1                 unabhängige, normalisierte Kopie, besteht validatePlace
  draft.dirty · draft.markSaved()           seit dem letzten Sichern geändert? Rücknahme bis zum gesicherten Stand ⇒ false
  draft.id · draft.size · draft.blockAt(pos) → blockId | null · draft.anchor(id) → { id, kind, pos } | null
result = { changed, cells: [{ pos, before, after }…], anchors: [{ id, before, after }…] }
  Zellen: blockId oder null (keine Zelle → Untergrund) · Anker: { kind, pos } oder null
HISTORY_LIMIT = 500
```

- `blockId: null` entfernt die Zelle, `'block.air'` setzt eine ausdrückliche Luftzelle. Eine neue Kennung wird an die Palette angehängt. `toPlace()` entfernt unbenutzte Einträge und hält `block.air` an Stelle 0.
- Ein Anker mit `pos: null` wird entfernt, sonst gesetzt oder versetzt.
- Eine Änderung ohne Wirkung liefert `{ changed: false, cells: [], anchors: [] }`, kommt nicht in den Verlauf und lässt „Wiederholen“ stehen. Jede wirksame Änderung leert „Wiederholen“. `undo`/`redo` ohne Schritt liefern dasselbe leere Ergebnis.
- Ungültige Änderungen werfen `PlaceError` (Felder `cells[i].pos`, `cells[i].blockId`, `anchors[i].id|kind|pos`, `change`, Gründe `out_of_size`, `bad_cell`, `unknown_block`, `duplicate_pos`, `unknown_kind`, `bad_anchor`, `duplicate_anchor`, `bad_change`). Die ganze Änderung wird vor dem ersten Schreiben geprüft, der Entwurf bleibt unverändert.
- Mit `blocks` wird der Ausgangsort voll geprüft und jede Kennung gegen die Tabelle abgeglichen. Ohne `blocks` gelten die Kennungen des Ausgangsorts als bekannt, neue werden nur nach der Schreibweise `block.*` geprüft.

### `content/places/weidenhang.js`

```text
export default PlaceV1          id 'weidenhang', size [32,16,32], palette [air, grass, stone, plank], 680 Zellen, 5 Anker
export const WEIDENHANG_ORIGIN = [-16, 19, -16]
```

## Hof Weidenhang

Größe `[32,16,32]`, belegt werden lokal y 0…9. Beim Ursprung `[-16,19,-16]` liegt der Ort bei Welt x −16…15, y 19…34, z −16…15. Er reicht damit über vier Teilstücksäulen (x und z je −1/0). Alle Ecken liegen im Umkreis 28 des Hofplateaus (größter Abstand 22,6). Die Bodenlage (lokal y = 0, Welt y = 19) ersetzt nur dort die Grasdecke, wo Zellen stehen. Ringsum bleibt die Wiese des Geländes.

- **Hofhaus** lokal x 10…18, z 4…10 (Welt x −6…2, z −12…−6). Boden aus Planken, Wände aus Planken auf y 1…4 mit Steinecken. Innenraum 7 × 5 Felder mit 4 Zellen lichter Höhe, als ausdrückliche Luft freigeräumt. Satteldach aus Stein mit Überstand und Plankenfirst auf y 5…9. Die Tür liegt in der Südwand bei x 14 (1 breit, 2 hoch). Vorn befinden sich zwei Fenster (2 × 2), an den Seiten je eines (1 × 2).
- **Holzstapel** östlich am Haus, x 20…21, z 8…9.
- **Hofweg** aus Stein in der Bodenlage: Er führt von der Tür bei (14, 11) nach Süden bis (14, 17) und dann nach Osten bis zum Rand (31, 17). Das sind 24 Steine. Am Ostrand entsteht später der Bach. Der Weg kreuzt in der Welt die Teilstückgrenze z −1/0 und x −1/0.
- **Beet** x 3…9, z 14…21 (Welt x −13…−7, z −2…5): Plankenrahmen in der Bodenlage, ausdrückliche Grasfläche 5 × 6 als Platzhalter für das Feld, vier Plankenpflöcke auf y = 1 an den Ecken.
- Zellen nach Block: 192 Planken, 304 Stein, 30 Gras, 154 Luft.

Anker stehen auf der Zelle, in der eine Figur mit den Füßen steht (lokal y = 1). Das gilt auch für die Weganker, die über dem ersten und letzten Wegstein liegen.

| Anker | Art | lokal | Welt (Ursprung `[-16,19,-16]`) |
| --- | --- | --- | --- |
| `spawn.1` | spawn | `[13,1,13]` | `[-3,20,-3]` |
| `spawn.2` | spawn | `[15,1,13]` | `[-1,20,-3]` |
| `door` | door | `[14,1,10]` | `[-2,20,-6]` |
| `path.start` | path | `[14,1,11]` | `[-2,20,-5]` |
| `path.end` | path | `[31,1,17]` | `[15,20,1]` |

Die beiden Startplätze liegen links und rechts des Wegs, zwei Zellen auseinander und drei Felder vor der Tür, auf Wiese unter freiem Himmel. Als Fußpunkt einer Figur ergibt sich die Zellmitte, etwa `[-2.5, 20, -2.5]` für `spawn.1`.

## Prüfungen

Umgebung: macOS (Darwin 27.2.0), Node v26.13.1, ohne Browser und Server.

```sh
cd plan/glimmertal/.lokal/worktrees/0c-b
export GLIMMER_ROOT="$PWD"
node --test plan/glimmertal/tests/unit/0c-b.test.mjs
```

**Ergebnis: 12 von 12 bestanden** ([Protokoll](protokoll.txt)).

| Prüfung | Inhalt |
| --- | --- |
| validatePlace: Normalform | Testort besteht, Zellen nach y, z, x und Anker nach ID sortiert, Zusatzfelder fallen weg, Ausgabe unabhängig von der Eingabe. |
| validatePlace: Prüfregeln | 29 Fälle, je Regel mindestens einer, jeweils mit erwartetem `field` und `reason`. Die unbekannte Kennung `block.lava` wird im Text und in `blockId` genannt. |
| Export/Import | Testort aus `place-edge-v1.json` und Weidenhang: `decodePlace(encodePlace(x))` ist tief gleich der Normalform. Anker und ausdrückliche Luftzellen bleiben erhalten, der Export ist stabil. Ein bloßes PlaceV1 lässt sich ebenfalls importieren. |
| Import-Fehler | Kaputtes JSON, fremde Datei, fremde Datei- und Ortsfassung sowie die unbekannte Kennung `block.glimmerstein` (`palette[4]`) werden benannt. Der zuvor bearbeitete Entwurf bleibt unverändert und lässt sich weiter bearbeiten und zurücknehmen. |
| Hofweg versetzen | Alle Wegsteine und beide Weganker wandern im Entwurf um +1 in z. Der Bauplan wird nach dem Anwenden, Zurücknehmen und Wiederholen gegen eine unabhängig berechnete Erwartung verglichen. Die gemeldeten Zellen samt vorher/nachher sind geprüft. Zurücknehmen meldet die Gegenrichtung, Wiederholen dieselben Stellen. `dirty` und `markSaved` verhalten sich wie erwartet. |
| Entwurfsregeln | Eine Änderung ohne Wirkung kommt nicht in den Verlauf. `block.air` und `null` werden unterschieden. Die Palette wächst und wird aufgeräumt, `block.air` bleibt an Stelle 0. Eine neue Änderung leert „Wiederholen“. Anker werden gesetzt und entfernt. Kopien sind unabhängig. |
| Ablehnungen | Zehn ungültige Änderungen werden mit `field`/`reason` abgelehnt, darunter Positionen außerhalb der Größe, unbekannte Blöcke, doppelte Positionen, unbekannte Ankerarten und doppelte Anker-IDs. Der Entwurf bleibt dabei unverändert, und der Verlauf enthält nur die gültige Änderung. |
| ohne Blocktabelle | Kennungen des Ausgangsorts gelten als bekannt, eine falsch geschriebene neue Kennung wird abgelehnt. |
| Helfer | Testort-Anker landet bei `[16,1,0]`, Zellen in Weltkoordinaten stimmen mit `expect.void.blocks`. |
| Weidenhang: Form | Besteht die Prüfung, passt in `[32,16,32]`, liegt auf dem Plateau, ist eingefroren und schon in Normalform. Neu ausgewertet (eigene Modul-URL) ergibt sich derselbe Ort. |
| Weidenhang: Begehbarkeit | Fünf Anker. Spawns stehen auf y = 1 im Freien, zwei Zellen auseinander, mit freier Fuß- und Kopfhöhe. Die Tür ist 1 breit und 2 hoch und frei. Der Innenraum hat ≥ 3 Zellen lichte Höhe unter einem Dach und ist von der Tür aus begehbar. Der Weg verläuft durchgehend von `path.start` bis `path.end`, beginnt an der Tür und endet am Rand. Tür und Wegende sind von beiden Spawns über freie Bodenfelder erreichbar (Breitensuche). Alle Anker liegen in der Welt auf y = 20. |
| Reinheit | Die drei Module importieren nur relativ innerhalb von `glimmer/` und nutzen kein `document`, `window`, `indexedDB` oder `localStorage`. |

Gesamtlauf `node --test plan/glimmertal/tests/unit/`: 17 von 18. Erwartet schlägt `0a` beim `parts`-Vergleich fehl, weil die drei neuen Dateien noch nicht im Katalog stehen.

## Offene Integrationsfälle

- **`parts`** um die drei Pfade oben ergänzen. Danach besteht `unit/0a.test.mjs` wieder.
- **Mit W (0B-W):** `createWorld({ meta: hof, places: [{ origin: WEIDENHANG_ORIGIN, place: weidenhang }], blocks })` muss mit Generator 1 liefern: `getBlock(-2,19,-5) = 'block.stone'` (Wegstart), `getBlock(-2,20,-6) = 'block.air'` (Tür), `getBlock(-3,19,-3) = 'block.grass'` (Gelände unter `spawn.1`), `getBlock(-6,20,-12) = 'block.stone'` (Hausecke). `world.anchors()` muss dieselben Weltpositionen liefern wie `placeAnchors(weidenhang, WEIDENHANG_ORIGIN)`. Ein Testort ohne Zelle muss den Untergrund zeigen, eine Luftzelle muss ihn freiräumen.
- **Mit P (0C-P):** `createDrafts({ db, validatePlace, blocks })` nutzt `validatePlace` unverändert. Nach erfolgreichem `putDraft` ruft der Editor `draft.markSaved()` auf.
- **Mit S/I:** Spawns laut 8.4 aus `spawn.1`/`spawn.2`. Der Fußpunkt liegt in der Zellmitte (`+0.5` in x und z).
- **Echte Blocktabelle:** Erneut prüfen, sobald `content/blocks.js` vorliegt. Die erwartete Form `{ list, index }` ist die der Testpalette.

## Was Stufe 2 (Editor, Rundgang, Sichern, Testwelt) braucht

`mountBuilder(root, { place, world, renderer, loadDraft, putDraft, onTestWorld }) → dispose` laut technik.md 7.

- **Welt (W):** eine eigene Instanz für den Baumeister mit `setPlaces(places) → chunks`. Nach jedem `apply`/`undo`/`redo` ersetzt der Editor die Ortsauflage durch `draft.toPlace()`. Die betroffenen Teilstücke kommen aus `setPlaces`, oder der Editor berechnet sie mit `chunkOf` aus den gemeldeten Zellen. `applyChanges` passt hier nicht, weil `null` (Untergrund zeigen) kein `BlockEdit` ist. Außerdem nötig: `raycast` für das Setzen und Entfernen, `moveBody` und `BODY` für den Rundgang sowie `world/coords.js` (`chunkOf`).
- **Renderer (R):** `createRenderer`, `submitChunk(world.meshInput(…))`, `draw({ camera, actors, marks })` und `createCamera`. Für den Editor zusätzlich eine Anzeige der Anker, etwa `marks` mit `kind: 'anchor'` und einer Farbe je Art (siehe Vertragsänderung).
- **Bedienung (U):** `attachInput` mit `break`/`place`/`slot`/`menu` und `mountHud` mit `setSlots` für die Blockpalette. Dazu Auslöser für Zurücknehmen und Wiederholen (Strg/Cmd+Z, Umschalt+Strg/Cmd+Z bzw. Touch-Knöpfe) sowie für den Wechsel zwischen Bauen und Rundgang. Für das Bauen außerhalb des Rundgangs eine freie Flugbewegung (auf/ab).
- **Ablage (P):** `loadDraft(placeId)` liefert `null` oder einen geprüften Ort, `putDraft(place)` löst erst nach Abschluss der Transaktion auf. Der Editor zeigt „gesichert“ erst danach und setzt `markSaved()`.
- **Sitzung (I):** Zustand `builder`, Ortsauswahl (zunächst nur Weidenhang mit `WEIDENHANG_ORIGIN`), Rückweg ins Startmenü und `onTestWorld(place)` mit `places: [{ origin: WEIDENHANG_ORIGIN, place }]` für eine neue Welt. Ein später sinnvoller Ort für Ursprung und Ortsliste ist `content/catalog.js`.
- Export/Import im Editor: `encodePlace` für den fableOS-Dialog bzw. den Download, `decodePlace` für die Dateiauswahl. Ein Fehler wird mit `err.message` gezeigt, der Entwurf bleibt dabei stehen.

## Vertragsänderung

Die Namen und Formen aus technik.md 8.8 bleiben gültig. Die folgenden Ergänzungen bitte in technik.md 8.3/8.8 festhalten:

1. **`createDraft(place, blocks?)`.** Ein optionaler zweiter Parameter ist die Blocktabelle. Nur mit ihr kann der Entwurf eine unbekannte Blockkennung beim Setzen ablehnen, wie es das Prüftor verlangt. Beispiel: `createDraft(weidenhang, createBlocks())`. Anlass: Ablehnung unbekannter Blöcke im Editor. Betroffen: I (Sitzung), B Stufe 2.
2. **Ergebnis von `apply`/`undo`/`redo`.** `{ changed, cells: [{ pos, before, after }], anchors: [{ id, before, after }] }`, ungültige Änderungen werfen `PlaceError`. `canUndo`/`canRedo` sind Eigenschaften, keine Funktionen. Dazu kommen `dirty` und `markSaved()`. Betroffen: B Stufe 2, I.
3. **Exportdatei.** Die Hülle lautet `{ "type": "glimmertal.place", "format": 1, "place": PlaceV1 }`. `decodePlace` liest zusätzlich ein bloßes PlaceV1. Anlass: Eine Ortsdatei soll sich nicht mit einem Weltdokument (`encodeWorld`) verwechseln lassen. Betroffen: P (1P/1B, falls Entwürfe in Sicherungen als Datei erscheinen), I.
4. **Ankerkonvention und Ankerarten.** Ein Anker bezeichnet die Zelle, in der eine Figur mit den Füßen steht. Das gilt auch für `path`. Erlaubte Arten stehen in `ANCHOR_KINDS` in `place-format.js` (derzeit `spawn`, `door`, `path`). Unbekannte Arten werden abgelehnt, damit Tippfehler wie `spwan` auffallen. Spätere Pakete (G: Story-Stein, D: Dorfanker, SEE/BERG/MOOR/FIN) melden neue Arten an B. B hängt sie an, I trägt sie in 8.3 nach. Betroffen: G, D, Gebietspakete.
5. **Ursprung des Hofs.** `content/places/weidenhang.js` exportiert zusätzlich `WEIDENHANG_ORIGIN = [-16,19,-16]`. Wenn I Ursprünge lieber zentral in `content/catalog.js` führt, kann der Export dorthin wandern. Betroffen: I.
6. **Ankeranzeige im Renderer** (Wunsch für Stufe 2): `marks` um `{ pos, kind: 'anchor', anchorKind }` erweitern oder eine eigene Überlagerung vorsehen. Betroffen: R.
7. **Editorauslöser in der Bedienung** (Wunsch für Stufe 2): `onAction('undo' | 'redo' | 'mode')` sowie eine vertikale Achse für das freie Bauen. Betroffen: U.
