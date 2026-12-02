# 1S · Zeit und Spielzustand · Lauf 2026-12-02-01

**Paket:** 1S (S) · **Basis:** Branch `glimmer/1s` bei `632239e` (Glimmertal Phase 1: Verträge und gemeinsame Bausteine) · **Ergebnis:** Uhr, Leiste, Aussehen, Gesten und Bauvorschläge liegen als reine Regeln in `sim/` vor. Das Prüftor ist bestanden: 11 von 11 neuen Prüfungen, alle 116 bisherigen Prüfungen bis auf die erwartete Katalogprüfung aus `0a`, Koop-Durchlauf `0e` über den Store mit 75 von 75 Prüfpunkten.

## Geänderte und neue Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/sim/actions.js` | Simulation mit `setClock`, Regelfeld `flush`, Schutz für `actors`/`clock`, `baseRules` mit allen Arten der Phase 1, Regel `inventory.bar`, `REASONS` erweitert. Hilfen für Regeln werden aus `building.js` weitergereicht. |
| `assets/js/os/store/apps/glimmer/sim/inventory.js` | Leiste: `BAR_SLOTS`, `isBar`, `barOf`, `toBar`. `normalize`, `take`, `give` behalten eine gültige Leiste. |
| `assets/js/os/store/apps/glimmer/sim/building.js` | **neu.** Hilfen für Regeln (aus `actions.js` verschoben), `hasFields`, `block.set`, `block.remove`, alle `ghost.*`-Regeln, `GHOST_LIMIT`, `ghostKey` |
| `assets/js/os/store/apps/glimmer/sim/clock.js` | **neu.** Uhr (`timeOf`, `tickAt`, Konstanten) und Regeln `look.set`, `gesture.show`, `gesture.stop`, `TARGET_RANGE` |
| `plan/glimmertal/tests/unit/1s.test.mjs` | **neu.** Prüftor 1S mit echter Welt und echter Kollision |
| `plan/glimmertal/tests/fixtures/actions-v2.json` | **neu.** Folge mit allen Arten der Phase 1, Ablehnungen, Wiederholungen, Schritten, `setClock` und `flush` samt erwarteter Ergebnisse und Endstand |
| `plan/glimmertal/berichte/1s/2026-12-02-01/` | dieser Bericht, `unit-protokoll.txt`, `0e-protokoll.txt`, `0e-messwerte.json` |

`sim/movement.js`, `state.js`, `play.js`, `content/`, `world/`, technik.md, `fixtures/index.mjs` und die bestehenden Prüfungen sind unverändert.

**Neue `parts` (relativ zu `store/apps/`):** `glimmer/sim/clock.js`, `glimmer/sim/building.js`. `actions.js` importiert beide, sie müssen also mit der nächsten Store-Fassung in den Katalog.

## Aufteilung der Regeln

Die Reinheitsprüfung aus `0b-s` (unverändert) erlaubt `actions.js`, `inventory.js` und `movement.js` nur Importe der Form `./x.js`. Regeln, die `content/gestures.js` oder `content/looks.js` brauchen, liegen deshalb in `clock.js`. Dort kommen mit Phase 2 auch Schlaf und Energie hinzu, also weitere Zustände einer Figur über die Zeit.

```text
movement.js   (keine Importe)
inventory.js  (keine Importe)
building.js   ← movement.js, inventory.js                    Hilfen für Regeln, Bauregeln, Bauvorschläge
clock.js      ← building.js (hasFields), movement.js (eyeOf), ../content/gestures.js, ../content/looks.js
actions.js    ← movement.js, inventory.js, building.js, clock.js    Simulation, baseRules, inventory.bar
```

Es gibt keinen Importkreis. Die Hilfen `AIR`, `isCell`, `inReach`, `actorInCell`, `checkTarget` und `blockDef` stehen jetzt in `building.js`. `actions.js` reicht sie unter denselben Namen weiter (`A.checkTarget === B.checkTarget`), der Vertrag aus 8.4 gilt also unverändert.

## Exporte

### `sim/clock.js`

```text
TICKS_PER_MINUTE = 14 · DAY_START = 360 · DAY_MINUTES = 1200 · DAY_TICKS = 16800 · TARGET_RANGE = 64
timeOf(tick) → { day, minute, hour, min, label, phase }
  day ab 1 · minute 360…1559 (01:59 = 1559) · hour 0…23 · min 0…59 · label 'HH:MM' · phase = Anteil des Spieltags 0…1
  tick: endliche Zahl ≥ 0 (Bruchteile erlaubt, minute bleibt ganz), sonst RangeError
tickAt(day, hour, min = 0) → tick
  00:00 bis 01:59 gehören zum Spieltag davor. 02:00 ist das Tagesende: tickAt(d, 2) === tickAt(d + 1, 6) === d · DAY_TICKS
  02:01 bis 05:59, day < 1, Bruchteile oder Werte außerhalb 0…23 / 0…59: RangeError
figureRules = { 'look.set', 'gesture.show', 'gesture.stop' }
```

### `sim/building.js`

```text
AIR · isCell · inReach · actorInCell · checkTarget · blockDef         wie 8.4 (verschoben, in actions.js weitergereicht)
hasFields(payload, required, optional = []) → boolean       schlichtes Objekt, alle Pflichtfelder, kein weiteres Feld
GHOST_LIMIT = 64 · ghostKey(pos) → 'x,y,z'
buildingRules = { 'block.set', 'block.remove', 'ghost.set', 'ghost.remove', 'ghost.accept', 'ghost.clear' }
```

### `sim/inventory.js` (zusätzlich zu 8.4)

```text
BAR_SLOTS = 9
isBar(bar) → boolean                     neun Plätze, je Kennung (String, nicht leer) oder null, jede Kennung höchstens einmal
normalize(inv)                            behält eine gültige bar als Kopie, lässt eine ungültige weg; ohne bar genau { items }
barOf(inv, fallback = []) → 9 Plätze     die gültige Leiste, sonst fallback platzweise (ungültige oder doppelte Einträge → null)
toBar(inv, itemId) → Inventar            mit Leiste und itemId auf keinem Platz: auf den ersten freien; sonst unverändert
take, give, transfer                     behalten die Leiste; ein Posten mit 0 bleibt auf seinem Platz
```

### `sim/actions.js`

```text
createSimulation(…) → { step, submitAction, applyDelta, flush, setClock, readState }
setClock(tick)       ganze Zahl ≥ laufende Uhr und ≥ einer schon gestellten, sonst RangeError. Der nächste step() steht auf tick
                     (ist tick nicht größer als die laufende Uhr, zählt der Schritt normal +1). flush() überführt die Uhr.
                     Vor dem nächsten Schritt enthält flush() nur den laufenden Stand, nicht den gestellten Wert.
REASONS              … 'not_breakable', 'invalid', 'too_many', 'no_ghost'
baseRules            eingefroren, zehn Arten (Tabelle unten)
```

## Aktionsarten

Gemeinsam für alle Arten gilt die Eingangsprüfung aus 8.4: `unknown_actor` → Wiederholung der letzten ID → `unknown_kind` → `stale_action`. Erst danach läuft die Regel. „invalid“ heißt: Nutzdaten kein schlichtes Objekt, ein Pflichtfeld fehlt, ein zusätzliches Feld, falscher Typ oder unbekannte Kennung.

| Art | Nutzdaten | Prüfreihenfolge der Regel | Schreibt (eine Revision) |
| --- | --- | --- | --- |
| `block.set` | `{ pos, blockId }` | wie 8.4: `out_of_bounds`, `out_of_reach`, `occupied`, `blocked_by_actor`, `no_material` | Block, `inventory[actor]`, bei Vorschlag auf der Zelle `ghost[key] = null` |
| `block.remove` | `{ pos }` | wie 8.4: `out_of_bounds`, `out_of_reach`, `nothing_there`, `not_breakable` | Luft, `inventory[actor]` (Block mit `toBar` auf den ersten freien Platz) |
| `inventory.bar` | `{ bar }` | `invalid` (nicht 9 Plätze, doppelt, unbekannter Block, Luft, kein String/null) | `inventory[actor]` mit neuer `bar`, Mengen unverändert |
| `look.set` | `{ look }` | `invalid` (`validateLook` wirft `LookError`) | `look[actor]` = geprüfte Kopie |
| `gesture.show` | `{ kind, target? }` | `invalid` (unbekannte Geste; `target` bei Geste ohne `target: true`; `target` kein `[x,y,z]` endlicher Zahlen), `out_of_reach` (`target` weiter als 64 vom Auge) | `clock` und geänderte `actors` (siehe Vertragsänderung), `gesture[actor]`, bei gemeinsamer Geste auch `gesture[andere]` |
| `gesture.stop` | `{}` | `invalid` | `gesture[actor] = null`; ohne Geste angenommen ohne Datensatz |
| `ghost.set` | `{ pos, blockId }` | `invalid` (pos keine ganze Zelle, Block nicht fest/unbekannt/Luft), `out_of_bounds`, `out_of_reach`, `occupied` (Block in der Zelle oder fremder Vorschlag), `too_many` (65. eigener) | `ghost[key] = { pos, blockId, by }`; eigener Vorschlag an derselben Stelle wird ersetzt und zählt nicht neu |
| `ghost.remove` | `{ pos }` | `invalid`, `no_ghost` | `ghost[key] = null` (jede Figur jeden Vorschlag, ohne Reichweite) |
| `ghost.accept` | `{ pos }` | `invalid`, `out_of_bounds`, `out_of_reach`, `no_ghost`, `occupied`, `blocked_by_actor`, `no_material` | Block, `inventory[actor]`, `ghost[key] = null`. Auch eigene Vorschläge lassen sich einzeln annehmen. |
| `ghost.accept` | `{ all: true }` | `invalid` (`all` nicht `true` oder zusätzlich `pos`), `no_ghost` (keiner der anderen Figur), `blocked_by_actor`, `no_material` (Summe je Block) | alle Blöcke in Zellreihenfolge y, z, x, `inventory[actor]` (nur wenn etwas gesetzt wird), alle Vorschläge der anderen `= null`; belegte Zellen verlieren nur den Vorschlag |
| `ghost.clear` | `{}` | `invalid`, `no_ghost` (keine eigenen) | alle eigenen `ghost[key] = null` |

Jede Ablehnung erzeugt wie bisher ein Delta nur mit `lastActions`. Datensätze in `actors`, `clock` oder `lastActions` aus einer Regel werfen, der Stand bleibt unverändert.

Die Regeln für `block.set` und `block.remove` prüfen ihre Nutzdaten nicht schärfer als in Phase 0. `0b-s` hält fest, dass ein unbekannter Block `no_material`, eine Bruchzahl in `pos` `out_of_bounds` und ein zusätzliches Feld `blockId` bei `block.remove` keine Ablehnung ergibt. Diese Prüfung bleibt unverändert, also auch das Verhalten.

## Bestimmtheit

- Reihenfolgen hängen nur vom Stand ab. Vorschläge werden nach Zelle (y, z, x) bearbeitet, Figuren nach ID. Es gibt keinen Zufall und keine Uhrzeit des Rechners, die Prüfung sucht in `clock.js` und `building.js` nach `Math.random`, `Date.now` und `performance` und in allen Dateien von `sim/` nach Zufall und Uhrzeit.
- `normalize` ohne Leiste liefert Byte für Byte `{"items":{…}}`. Die Fingerabdrücke der Folge `actions-v1` sind am Basisstand gemessen und in `1s.test.mjs` festgeschrieben (`18f5bc…` nach den sieben Schritten, `c47758…` nach drei Schritten und `flush`). Ein Vergleich vor der Lieferung mit dem Code von `632239e` ergab für alle acht Zwischenstände dieselben Werte.
- `readState()` ist nach denselben Deltas auf Gastgeberin und Gastgerät gleich, `applyDeltas` aus `state.js` ergibt denselben Stand. Die Prüfung vergleicht das nach jedem Eintrag von `actions-v2` und in jeder Einzelprüfung.

## Vertragsänderung

**Regelergebnis `flush: true` (rückwärtsverträglich).**

```text
rules = { [kind]: (ctx, action) → { blocks?, records?, flush? } | { reject } }
flush: true → die Simulation stellt den Datensätzen der Regel die Datensätze von flush() voran:
              clock/world, falls die laufende Uhr vom bestätigten Stand abweicht, und actors/<id> für jede Figur,
              deren laufender Stand abweicht (IDs sortiert). Danach die Datensätze der Regel, zuletzt lastActions.
```

Beispiel: b bietet an, 5 Schritte ohne Eingabe, dann zeigt a „hug“ in Reichweite.

```json
{ "worldId": "w-test-0001", "prevRev": 1, "rev": 2, "cause": { "actorId": "a", "actionId": 1 }, "blocks": [],
  "records": [
    { "collection": "clock", "id": "world", "value": { "tick": 5 } },
    { "collection": "gesture", "id": "a", "value": { "kind": "hug", "pos": [15.5, 1, 0.5], "tick": 5, "with": "b" } },
    { "collection": "gesture", "id": "b", "value": { "kind": "hug", "pos": [17.5, 1, 0.5], "tick": 5, "with": "a" } },
    { "collection": "lastActions", "id": "a", "value": { "accepted": true, "actionId": 1, "reason": null, "rev": 2 } } ] }
```

**Anlass.** 9.6 verlangt im Gestendatensatz `tick` und `pos` des laufenden Stands. Das Gastgerät kennt diesen Stand nur aus Revisionen, der bestätigte Stand trägt aber Uhr und Figuren der letzten `flush`-Revision. Ohne Ergänzung stünde im bestätigten Stand eine Geste mit einem `tick` nach `clock.tick`. Sie wäre dort nach `gestureActive` nie aktiv, eine gehaltene Geste wegen des alten Fußpunkts womöglich sofort beendet. Mit `flush: true` gilt in der Revision jeder Geste auf beiden Geräten `clock.tick === gesture.tick` und `actors[id].pos == gesture.pos`. Ein Zwischenstand nach dieser Revision zeigt die Geste also aktiv. Das Delta hat dieselbe Form, `state.applyDeltas` und ältere Gastgeräte verarbeiten es unverändert. Nur `gesture.show` setzt das Feld. Betroffen: I (Zwischenstand und Sitzung), N (größere Deltas, ohne Formänderung), U und R (lesen nur den Datensatz).

**Weitere Festlegungen innerhalb des Vertrags**, ohne Formänderung:

- Regeln dürfen auch `clock` nicht schreiben (9.1 nennt nur `actors`). Die Uhr ändern `step`, `setClock` und `flush`.
- `setClock` wirkt mit dem nächsten `step`. Ein `flush()` davor enthält den gestellten Wert nicht, die Zeit läuft nur in `step`. Ist die Partie angehalten, wartet der Wert also bis zum ersten Schritt nach der Pause.
- `tickAt(d, 2, 0)` ist erlaubt und gleich `tickAt(d + 1, 6, 0)`. 02:01 bis 05:59 werfen.
- `target` wird vom Auge der Figur gemessen (wie die Reichweite in 8.1). Zu weit: `out_of_reach`.
- Gemeinsame Geste: Die Partnerin zeigt dieselbe Art (`pair: true`), das Alter ihres Datensatzes liegt in 0…`HUG_WINDOW` Schritten und der Abstand der Fußpunkte ist höchstens `HUG_DISTANCE`. Beide Datensätze bekommen den aktuellen `tick`, ihre Fußpunkte und `with`. Eine Pause der Partnerin über die Frist hinaus, eine andere Geste oder zu großer Abstand ergeben ein bloßes Angebot. Der alte Datensatz der Partnerin bleibt dann unverändert.
- `gesture.stop` ohne Geste wird angenommen und schreibt nur `lastActions`, `ghost.clear` ohne eigene Vorschläge ergibt `no_ghost` (wie `ghost.remove`).
- `block.remove` legt den Block mit `toBar` auf die Leiste. `give` selbst ändert die Leiste nicht, spätere Gutschriften (Ernte, Kauf) können `toBar` genauso verwenden.

## Prüfungen

Aufrufe vom Wurzelverzeichnis der Arbeitskopie (Node v26.13.1, Playwright aus `plan/glimmertal/tests/node_modules`):

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8006 GLIMMER_PLAYWRIGHT=<Hauptkopie>/plan/glimmertal/tests/node_modules/playwright
node --test plan/glimmertal/tests/unit/1s.test.mjs      # 11 von 11
node --test plan/glimmertal/tests/unit/                 # 127 Prüfungen: 126 bestanden, 1 erwartet fehlgeschlagen
python3 -m http.server 8006 --bind 127.0.0.1 --directory <Arbeitskopie>   # im Hintergrund, danach beendet
node plan/glimmertal/tests/browser/0e.mjs               # 75 bestanden, 0 fehlgeschlagen, Konsole ohne Unerwartetes
```

| Prüfung | Ergebnis |
| --- | --- |
| `unit/1s.test.mjs` | 11/11 |
| alle `unit/` | 126/127. Es fällt nur `0a` „Katalog … parts nennt genau die ausgelieferten Dateien“, weil `glimmer/sim/building.js` und `glimmer/sim/clock.js` noch nicht im Katalog stehen (erwartet). `0b-s` und `0e-welt` unverändert grün. |
| `browser/0e.mjs` gegen 8006 | 75/75, Lauf 2026-12-02-08 des Prüfprogramms. Protokoll und Messwerte liegen hier als `0e-protokoll.txt` und `0e-messwerte.json`. Die 13 Bildschirmfotos (6,6 MB) betreffen nur 0E und sind nicht eingecheckt. |

Prüftor im Einzelnen (`1s.test.mjs`):

1. **Uhr:** `timeOf` an 06:00, 00:00, 01:59, 02:00/Tageswechsel, Minutengrenze nach 14 Schritten, Umkehrung `tickAt` über drei Tage, ungültige Angaben werfen. Pause: Aktionen und `flush` bewegen die Uhr nicht, eine Geste altert nicht. `setClock` wirft bei kleineren und ungültigen Werten, wirkt mit dem nächsten Schritt und landet über `flush` auf dem Gastgerät.
2. **Rollenwechsel:** Stand mit zwei Leisten, Aussehen, gemeinsamer Umarmung, „Schau hier!“ und zwei Vorschlägen. Daraus entsteht eine neue Gastgeberin aus dem Stand des Gastgeräts, die bisherige Gastgeberin spielt ein. Fingerabdruck und alle Datensätze bleiben erhalten, die nächste Aktion jeder Figur wird angenommen, Wiederholung und überholte ID verhalten sich wie vorher.
3. **Bauvorschläge:** ersetzen, fremder Vorschlag, alle Ablehnungen von `ghost.set`; `no_material` und danach Annahme mit genau einem Stück, auch bei wiederholter ID; Figur in der Zelle einzeln und für alle; belegte Zelle (über eine Proberegel) einzeln `occupied`, für alle nur Vorschlag weg; `no_material` für alle, dann alle in einer Revision nach y, z, x; Grenze 64 mit Ersetzen an der Grenze und eigenem Kontingent der anderen; `clear` in einer Revision; `block.set` auf einen fremden Vorschlag.
4. **Gesten und Aussehen:** alle neun Gesten mit Bewegung davor (Revision trägt `clock`, `actors/a`, `gesture/a`; im bestätigten Stand beider Geräte aktiv). Zielpunkt bei genau 64 angenommen, bei 64,01 `out_of_reach`, 14 ungültige Formen. Umarmen in beiden Reihenfolgen, genau am Ende der Frist, nach der Frist, mit anderer Geste, außerhalb und wieder innerhalb des Abstands. `stop`, `stop` ohne Geste, Sitzen endet nach 0,43 Blöcken Bewegung. Zehn ungültige Aussehen.
5. **Inventar:** Leiste ordnen, zehn ungültige Leisten, Laterne mit Menge 0, Gutschrift auf den ersten freien Platz, Planke schon auf der Leiste, ohne Leiste Byte für Byte `{ items }`, festgeschriebene Fingerabdrücke von `actions-v1`.
6. **Gleichstand:** `actions-v2.json` (45 Einträge, alle zehn Arten, `unknown_kind`, `stale_action`, zwei Wiederholungen, `setClock`, zwei `flush`). Nach jedem Eintrag stimmen Gastgeberin, Gastgerät und `state.applyDelta` im Fingerabdruck überein. `applyDeltas` in einem Zug ergibt den Endstand, der Endstand entspricht `final`.
7. **Weiteres:** `baseRules` und `REASONS` exakt, Regeln mit `actors` oder `clock` werfen ohne Änderung, Importregeln von `clock.js` und `building.js`.

Gegenprobe: Vier absichtlich eingebaute Fehler hat die Prüfung erkannt (in einer Kopie außerhalb der Arbeitskopie): ohne `flush`-Einbettung, `block.set` ohne Entfernen des Vorschlags, `setClock` ohne Wirkung und Gutschrift ohne Leiste.

## Was die Partie beim Anschluss tun muss

- **Katalog:** `glimmer/sim/clock.js` und `glimmer/sim/building.js` in `parts` eintragen, danach ist `0a` wieder grün.
- **`play.js`:** `baseRules` enthält schon alle Arten, die Sitzung reicht sie wie bisher durch. Die Bedienung übersetzt in `look.set`, `gesture.show`/`gesture.stop`, `inventory.bar` und `ghost.*` (9.10). Bisher setzt `apply()` bei einer geworfenen Ausnahme `unknown_kind`. Falsch geformte Nutzdaten ergeben jetzt `invalid` ohne Ausnahme, geworfen wird nur noch bei Regelfehlern.
- **Leiste:** `barOf(records.inventory[me], fallback)` statt der festen `barIds`. `fallback` aus `HOTBAR` und dem Startmaterial für Welten ohne `bar`. Nach jedem Delta neu lesen, `block.remove` kann die Leiste ändern.
- **Uhr:** `timeOf(tick).label` und `.minute` für HUD und Himmel. Die Gastgeberin liefert `tick` mit `pose`. Ein Zeitsprung (Phase 2) geht über `sim.setClock`, sichtbar nach dem nächsten Schritt.
- **Gesten:** Darstellung und Bedienung prüfen `gestureActive(record, tick, pos)` mit der laufenden Uhr und dem laufenden Fußpunkt, nicht mit dem bestätigten Stand. Deltas von `gesture.show` enthalten `clock` und `actors`. Das Gastgerät übernimmt damit wie bei `flush` den Stand und behält die Bildinterpolation aus `pose`.
- **Vorschläge:** `records.ghost` als `marks` mit `kind: 'ghost'`, `mine = ghost.by === actorId`.
- **Zwischenstand:** Vor dem Sichern weiter `flush()`. Ein gestellter, noch nicht geschrittener `setClock` geht in einen Zwischenstand nicht ein.
- **Meldungen:** U ergänzt `reasonText` um `invalid`, `too_many`, `no_ghost`.
