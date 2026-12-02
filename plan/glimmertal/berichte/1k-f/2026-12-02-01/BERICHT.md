# 1K-F · Saatgut- und Beetregel · Lauf 2026-12-02-01

**Paket:** 1K-F (Rolle F, Hofleben) · **Basis:** Branch `glimmer/1k-f` bei `5ba56cb` (Glimmertal 1K: gemeinsame Bausteine der Hofprobe) · **Ergebnis:** `content/farm.js` und `sim/farm.js` liegen nach technik.md 10.3 vor. Das Prüftor aus 10.8 „F“ ist bestanden: 8 von 8 neuen Prüfungen, die ganze Folge aus `hofprobe-v1.json` (34 Einträge) läuft mit echter Welt und echter Simulation ohne Abweichung. Alle reinen Prüfungen: 239 von 240, es fehlt nur die erwartete `parts`-Prüfung aus `0a`.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/content/farm.js` | **neu.** `CROPS`, `cropOfSeed`, `SEED_SOURCES`. Rein, keine Importe, tief eingefroren, nur anhängbar |
| `assets/js/os/store/apps/glimmer/sim/farm.js` | **neu.** `farmRules` mit `seed.take`, `farm.till`, `farm.sow` |
| `plan/glimmertal/tests/unit/1k-f.test.mjs` | **neu.** Prüftor 1K-F |
| `plan/glimmertal/berichte/1k-f/2026-12-02-01/` | dieser Bericht, `1k-f-protokoll.txt`, `unit-protokoll.txt` |

Keine andere Datei ist geändert, auch nicht die Prüfdaten.

**Neue `parts` (relativ zu `store/apps/`):** `glimmer/content/farm.js`, `glimmer/sim/farm.js`. Bis die Integration sie in `catalog/spiele.js` einträgt, scheitert `0a` „parts nennt genau die ausgelieferten Dateien“ mit genau diesen zwei Einträgen.

## Exporte

### `content/farm.js`

```text
CROPS = [{ id: 'crop.carrot', name: 'Möhre', seed: 'item.seed.carrot' }]         eingefroren, Einträge eingefroren
cropOfSeed(itemId) → Eintrag aus CROPS oder null                                  null für alles, was keine Saat ist (auch Nicht-Strings)
SEED_SOURCES = { 'block.seeds': { itemId: 'item.seed.carrot', each: 3 } }         eingefroren, Einträge eingefroren
```

### `sim/farm.js`

```text
farmRules = Object.freeze({ 'seed.take', 'farm.till', 'farm.sow' })               Regelform aus 8.4: (ctx, action) → { blocks, records } | { reject }
```

Importe: `./actions.js` (`AIR`, `isCell`, `checkTarget`, `hasFields`), `./inventory.js` (`inventoryOf`, `take`, `give`, `toBar`, `inventoryRecord`), `../content/thread.js` (`lightersOf`), `../content/farm.js`. Kein Importkreis: `actions.js` kennt `farm.js` nicht, die Integration setzt in `play.js` zusammen.

## Verhalten

Gemeinsam: Die Eingangsprüfung der Simulation (8.4) läuft vorher. Jede Regel prüft vollständig, bevor sie etwas liefert. `invalid` heißt: Nutzdaten kein schlichtes Objekt, ein Pflichtfeld fehlt, ein Feld zu viel, `pos` keine ganze Zelle `[x,y,z]`, bei `farm.sow` `itemId` keine Saat aus `CROPS`. „Uhr“ ist `ctx.state.clock.tick`, also die laufende Uhr der Gastgeberin.

| Art | Prüfreihenfolge | Gruppe in einer Revision (Reihenfolge der Datensätze) |
| --- | --- | --- |
| `seed.take { pos }` | `invalid` · `out_of_bounds`, `out_of_reach` · `nothing_there` (Block keine Quelle aus `SEED_SOURCES`) · `not_lit` (`lightersOf` leer) · `own_thread` (`lightersOf` nennt nur die eigene Figur) | Block `{ pos, block.air }`; `inventory` der Nehmenden und der ersten anderen Figur aus `lightersOf`, je `+ each` über `give` und `toBar`, nach Figuren-ID sortiert; dann `lastActions` |
| `farm.till { pos }` | `invalid` · `locked` (kein `records.ability.farm`) · `out_of_bounds`, `out_of_reach` · `not_tillable` (kein `block.grass` oder Zelle darüber nicht Luft) | Block `{ pos, block.soil }`; `field['x,y,z'] = { pos, tilled: Uhr }` |
| `farm.sow { pos, itemId }` | `invalid` · `locked` · `out_of_bounds`, `out_of_reach` · `not_soil` (kein `block.soil` oder kein `field`-Datensatz) · `no_material` | Block `{ pos, block.soil_sown }`; `field['x,y,z'] = { …bisheriges Feld, pos, crop: { id, sown: Uhr, by } }`; `inventory` der Säenden |

Entscheidungen im Rahmen des Vertrags:

- **`pos` keine ganze Zelle → `invalid`**, nicht `out_of_bounds`. So wie bei den `ghost.*`-Regeln aus 1S. `out_of_bounds` bleibt für ganze Zellen außerhalb der Welt.
- **`seed.take` ohne Sperre**, wie 10.3 es vorgibt. In einer regulären Welt kann der Baumeister ein Bündel setzen (10.10), dort bleibt es dunkel: `thread.hold` ist ohne `ability.thread` gesperrt, also `not_lit`. Die Prüfung hält das fest.
- **Zwei Halterinnen:** Halten beide einen Faden aufs Bündel, teilt die Nehmende mit der ersten anderen Figur aus `lightersOf` (nach ID). Bei zwei Figuren ist das immer die andere.
- **`farm.sow` übernimmt alle Felder des bestehenden `field`-Datensatzes** und setzt nur `crop`. Damit überleben Felder, die Phase 2 anhängt (10.9).
- **Leiste:** Die Saat kommt über `toBar` auf den ersten freien Platz, falls die Figur eine Leiste hat und die Saat noch auf keinem Platz liegt. Ein Platz behält die Saat mit Menge 0 (Verhalten von `take`).
- **Ablehnungsgründe** liefert `sim/farm.js` als Zeichenketten `locked`, `not_lit`, `own_thread`, `not_tillable`, `not_soil`. In dieser Arbeitskopie stehen sie noch nicht in `REASONS`, das hängt S an. Die Prüfung vergleicht nicht gegen `REASONS`.
- Keine Regel schreibt `actors`, `clock` oder `lastActions`, keine nutzt `flush`.

## Prüfung `unit/1k-f.test.mjs`

Echte Module: `content/blocks.js`, `content/items.js`, `content/thread.js`, `content/farm.js`, `world/chunks.js`, `world/collision.js` (`moveBody`, `BODY`, `raycast`), `sim/*`, `state.js`. Regeln `{ ...baseRules, …Ersatz, ...farmRules }`. Jede Folge läuft auf drei Wegen: Gastgeberin (`submitAction`), Gastgerät (`applyDelta` einer Simulation ohne Regeln) und reines Nachspielen (`applyDelta` aus `state.js`). Nach jedem Eintrag müssen alle drei Stände gleich sein. Einträge mit `pos` legen beide Simulationen aus `readState()` mit den neuen Fußpunkten über derselben Welt neu an.

**Ersatz für Nachbarn bis zur Integration** (nur in der Prüfung):

- `thread.hold` prüft wie 10.3 `invalid`, `locked`, `out_of_reach` (Auge bis Ziel > `THREAD_RANGE`) und `no_sight` (echter `raycast` bis `d − SIGHT_SLACK`). Dann schreibt die Regel `threadRecord[actorId]` aus den Prüfdaten mit `flush: true`. Passt der Datensatz nicht zu Ziel und Fußpunkt, wirft sie. Die Gründe der Folge stammen also aus echter Geometrie, nicht aus den Prüfdaten.
- `thread.release` entfernt `thread[actorId]`, ohne Faden angenommen ohne Änderung.
- `inventory.bar`: Die Fassung in `baseRules` lehnt `item.seed.carrot` noch mit `invalid` ab, das ändert S (10.3 „S außerdem“). Die Prüfung erkennt das beim Laden und setzt dann eine Ersatzregel mit `knownItem` ein. Nimmt `baseRules` Gegenstände an, gilt die echte Regel.

| Prüfung | Abnahme |
| --- | --- |
| `content/farm.js` | Tabellen wie 10.3, eingefroren, `cropOfSeed` für 8 Fehlwerte `null`, Saat steht in `ITEMS`, Quelle ist ein nicht abbaubarer Block |
| `sim/farm.js` | genau drei Arten, eingefroren, keine Kollision mit `baseRules`, Importe nur `./x.js` und `../content/x.js`, kein DOM, kein Zufall, keine Uhrzeit, kein `actors`/`clock`/`lastActions` im Quelltext |
| Ganze Folge | alle 34 Einträge: Ergebnis, Grund, Revision; Blöcke, Bestände und Datensätze aus `expect` (außer `story`); nach jedem Eintrag passen Beetblöcke und `field` zueinander (Gras ohne, Ackerboden ohne `crop`, Beet mit `crop`, nichts außerhalb des Beets). Jede angenommene Hofaktion hat genau die Gruppe aus 10.3 in einem Delta (`seed.take`: Luft, `inventory/a`, `inventory/b`, `lastActions`; `farm.till`: Ackerboden, `field`, `lastActions`; `farm.sow`: Beet, `field`, `inventory`, `lastActions`). Endstand: sechs Felder, drei von a, drei von b, Saat verbraucht, b behält die Saat auf Platz 1, genau ein Delta berührt das Bündel, kein Bündel oder Boden in einem Inventar. Rev 30. |
| Genau einmal | Stand nach dem Griff exportiert (JSON), neue Welt aus `blockEdits`, neue Simulation: dieselbe Aktions-ID liefert das gespeicherte Ergebnis (angenommen, rev 10) ohne Delta, die nächste ID `nothing_there` (rev 11), auch die Halterin greift ins Leere. Bestände bleiben je 3. |
| Nur die andere Figur | b hält und greift: `own_thread`. a holt bei b: angenommen, beide je 3 (a ohne Leiste, b mit Saat auf Platz 2). Beide halten: b nimmt, a erhält ihren Anteil. Halterin 1,2 vom Fußpunkt entfernt: `not_lit`, Datensatz bleibt. 0,9 entfernt: angenommen. Licht auf andere Stelle: `not_lit`. |
| Gesperrt | Einträge `locked` der Prüfdaten (`thread.hold` und `farm.till` → `locked`, rev 1 und 2). Dazu `farm.sow` → `locked`, `locked` vor `out_of_bounds`, `invalid` vor `locked`. `seed.take` in der regulären Welt: `not_lit`, Bündel bleibt. |
| Nutzdaten und Gründe | 8 × `invalid` (fehlendes, zusätzliches, falsches Feld, Bruchzelle, unbekannte Saat, Pflanze statt Saat), `out_of_bounds`, `out_of_reach`, `nothing_there` (Luft, Stein), `not_tillable` (Stein, Luft, Gras mit Planke darüber, Ackerboden), `not_soil` (Gras, Ackerboden ohne Feld) vor `no_material` |
| Saat ist kein Block | `block.set` mit Saat → `no_material` trotz Saat im Inventar, `block.remove` am Bündel und am besäten Beet → `not_breakable`. Mit laufender Uhr: `tilled: 7`, `sown: 12` |

Gegenprobe: Sechs absichtlich eingebaute Fehler in `sim/farm.js` (nur die Nehmende erhält Saat, `own_thread` fehlt, `tilled` geht beim Säen verloren, das Bündel bleibt stehen, Saat ohne `toBar`, `farm.sow` ohne Sperre) lässt die Prüfung jeweils mit 1 bis 3 Fehlschlägen scheitern. Danach ist die Datei unverändert wiederhergestellt.

## Abgleich mit den Prüfdaten

Die Folge in `hofprobe-v1.json` stimmt Eintrag für Eintrag mit der Regel überein, Ergebnisse, Gründe, Revisionen, Blöcke, Bestände und Datensätze. Es gab nichts zu klären. Nicht geprüft werden hier `expect.step` und `records.story`: ohne `withChapter` (G) bleibt `story.fadenprobe` auf `faden`. Da `withChapter` den Story-Datensatz an dieselbe Gruppe hängt, bleiben die Revisionen gleich. Das prüft `1k-g`.

## Vertragsänderungen

Keine. Was F braucht, stellt S nach 10.3 bereit: die Gründe in `REASONS` und `inventory.bar` mit `knownItem`.

## Prüfaufrufe

```text
GLIMMER_ROOT="$PWD" node --test plan/glimmertal/tests/unit/1k-f.test.mjs   → 8 Prüfungen, 8 bestanden, 0 gescheitert
GLIMMER_ROOT="$PWD" node --test plan/glimmertal/tests/unit/                → 240 Prüfungen, 239 bestanden, 1 gescheitert
                                                                              (erwartet: 0a „parts nennt genau die ausgelieferten Dateien“,
                                                                               fehlend glimmer/content/farm.js, glimmer/sim/farm.js)
```

Node v26.13.1, kein Server, kein Browserlauf. Protokolle: `1k-f-protokoll.txt` (mit dem Ablauf der ganzen Folge Eintrag für Eintrag), `unit-protokoll.txt`.

## Offene Punkte

**Für die Integration**

- `parts` in `catalog/spiele.js` um `glimmer/content/farm.js` und `glimmer/sim/farm.js` ergänzen. Den Baum in technik.md Abschnitt 1 ergänzt I ohnehin (10.1).
- Nach dem Zusammenführen mit S fällt in der Prüfung der Ersatz für `inventory.bar` von selbst weg, sobald `baseRules` Gegenstände annimmt. Der Ersatz für `thread.hold`/`thread.release` bleibt absichtlich, 10.8 verlangt ihn so. Die echte Regel prüft `1k-s`, die Zusammensetzung `browser/1k.mjs`.
- `play.js`: `use` auf `block.soil` sendet `farm.sow` mit der gewählten oder ersten Saat. Eine Saat erkennt `cropOfSeed(itemId) !== null`.

**Für Phase 2**

- `tilled` und `sown` tragen die laufende Uhr der Gastgeberin, ohne `flush`. Im selben Delta kann `clock.tick` des bestätigten Stands noch kleiner sein. Für 1K ist das ohne Folgen, die Uhr liest niemand aus dem Feld. Rechnet Phase 2 Wachstum aus `sown` und der Uhr, ist das unkritisch, solange nur Differenzen zur laufenden Uhr zählen. Soll `field` mit `clock` derselben Revision übereinstimmen, bekommen `farm.till` und `farm.sow` `flush: true` wie `gesture.show`.
- Mit dem Wegfall von `ability.farm` (10.9) entfallen die zwei `locked`-Zeilen in `sim/farm.js` und die zugehörigen Fälle in der Prüfung. Das Zurückverwandeln von Ackerboden (10.10) braucht eine neue Art, `block.remove` bleibt `not_breakable`.
- `farm.till` prüft nicht, ob eine Figur auf dem Gras steht. Ackerboden ist wie Gras fest, an der Kollision ändert sich also nichts.
