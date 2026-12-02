# 2P · Speicher und Inhaltsstand · Lauf 2026-12-02-01

Paket 2P, Rolle P. Vertrag: [technik.md](../../../technik.md) 11.10 mit 11.1, 11.11 bis 11.13, 9.2 und 9.12.

## Basisstand

- Basis-Commit `07f567d` (Branch `glimmer/2`), geliefert auf Branch `glimmer/2p`.
- Node 26.13.1, Playwright aus `plan/glimmertal/tests/node_modules`, Testserver `http://127.0.0.1:8010` aus der Arbeitskopie.

## Dateien

`parts`-Pfade relativ zu `assets/js/os/store/apps/glimmer/`:

| Datei | Stand |
| --- | --- |
| `save/migrations.js` | geändert: `CONTENT`, `contentOf`, `upgradeContent` |
| `save/codec.js` | geändert: `info.content`, Gegenstände über `knownItem`, Grund `unknown_item` |
| `save/world-store.js` | geprüft, unverändert (liefert den Stand wie gespeichert, Journal unverändert) |
| `save/backup.js` | geprüft, unverändert (prüft mit `validateWorld`, sichert Datensätze unverändert) |

Neue Dateien unter `plan/glimmertal/tests/`: `unit/2p.test.mjs`, `fixtures/saves/world-v2.glimmertal.world`, `fixtures/saves/world-v2.expect.json`, `fixtures/saves/world-v2.make.mjs` (Erzeuger). Keine neue App-Datei, `parts` bleibt gleich.

## Signaturen

```text
save/migrations.js   CONTENT = 2
  contentOf(state) → Zahl            records.world.info.content, wenn ganze Zahl ≥ 1, sonst 1
  upgradeContent(state, { patches = [], kit, getBlock, blocks? }) → Delta oder null
    null                             contentOf(state) ≥ CONTENT
    Delta = { worldId, prevRev: rev, rev: rev + 1, cause: 'content.2', blocks: [BlockEdit…], records: [...] }
    blocks?                          Laufzeitpalette (createBlocks), wahlfrei; Vorgabe: ausgelieferte Blocktabelle
  WorldError                         zusätzlich itemId? (bei unknown_item)
save/codec.js        WORLD_REASONS + 'unknown_item' (am Ende angehängt)
  validateWorld      records.world.info.content: wahlfrei, ganze Zahl 1…CONTENT; > CONTENT → too_new (theirs), sonst bad_record
                     records.inventory[id].items und .bar: jede Kennung mit knownItem(blocks, id), sonst unknown_item
                     Feld z. B. records.inventory.<actorId>.items.<itemId> oder records.inventory.<actorId>.bar[8]
```

**Datensätze der Änderung `content.2`** (sortiert nach Sammlung, dann Kennung; Blöcke nach y, z, x):

```text
calendar.main   = { day }            day = dayOf(state) (timeOf(clock.tick).day)
energy[actorId] = { value: max, max } max aus energyOf (ohne Datensatz 100)
farmday.main    = { day }
inventory[actorId]                   inventoryOf, dann je Posten give + toBar: kit.each, für slot 1 danach kit.shared
purse.main      = { coins: kit.coins }
tradeday.main   = { day }
world.info      = { …bisherige Angaben, name: worldName(state), content: 2 }
blocks          je Patch-Zelle { pos, blockId: to }, wenn der Block dort (nach früheren Patches) from ist
```

Ablehnungen von `upgradeContent`: `WorldError` `unknown_block` (Feld `patches[i].cells[j].from|to`), `bad_edit` (Patch oder Zelle in falscher Form), `unknown_item` (Feld `kit.each.<id>` bzw. `kit.shared.<id>`), `bad_actor` (keine Figur auf Platz 1), `not_object`. `TypeError` bei fehlendem oder falsch geformtem `kit` und bei fehlendem `getBlock`, wenn Patches Zellen haben.

## Musterwelten

| Welt | geladen | gehoben (eigene Prüfliste `PATCHES`, `kit` = Kopie von `WORLD.kit`) |
| --- | --- | --- |
| `world-v1` (Musterhof, Rev. 40) | `8cd0669b…` wie eingefroren | Rev. 41, 10 Blöcke, `184ffab6d78cef3e…` |
| `backup-v1` / `w-muster0000v1a` (Rev. 52) | `ee41fb7e…` | Rev. 53, 10 Blöcke, `df8bdc63fad46fd3…` |
| `backup-v1` / `w-musterwiese0b` (Rev. 15) | `46ec571d…` | Rev. 16, 9 Blöcke, `07a52fb9c26aba26…` |
| Hofprobe, Start (`hofprobeCheckpoint()`) | gültig | Rev. 1, 0 Blöcke (leere Prüfwelt), `3fc5e43793fa8ccc…` |
| `world-v2` (neu, Rev. 46, Inhaltsstand 2) | `a1b6148a9f73…`, bytegleich neu geschrieben | `null`, nichts zu heben |

Volle Fingerabdrücke in `fixtures/saves/world-v2.expect.json` unter `lift.worlds`, dort auch `lift.patches` und `lift.kit`. So hängen die erwarteten Werte nicht an späteren Änderungen von `WORLD.kit` oder `HOF_PATCHES`.

`world-v2` ist der Musterhof aus `world-v1`, gehoben (Rev. 41), danach fünf von Hand geschriebene Revisionen im Format der Phase 2: Bett gesetzt (42), Feld gehackt mit Energie (43), `sys.day` mit Uhr auf Tag 2 06:00, Kalender und Energie (44), `sys.farm` (45), `sys.trade` mit `ledger` (46). Die Prüfliste `PATCHES`: Bach aus `block.water` mit Kiesbett bei x 17, z 0…2 über die Teilstückgrenze x 15 | 16, Ufer aus Sand, ein zweiter Patch macht eine Sandzelle zu Erde, das Ende des Hofwegs (Zelle des Orts) wird Kies, und eine in `world-v1` von Hand geänderte Zelle bleibt. Der Erzeuger läuft ohne Zufall und ohne Uhr: Zwei Läufe ergaben bytegleiche Dateien.

## Aufrufe und Ergebnisse

```sh
node --test plan/glimmertal/tests/unit/2p.test.mjs     # 13 Prüfungen, 13 bestanden
node --test plan/glimmertal/tests/unit/                # 302 Prüfungen, 302 bestanden (Basis: 289)
GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8010 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright \
  node plan/glimmertal/tests/browser/1p.mjs            # 58 bestanden, 0 fehlgeschlagen, Konsole ohne Befund
… node plan/glimmertal/tests/browser/1b.mjs            # 43 bestanden, 0 fehlgeschlagen, Konsole ohne Befund
node plan/glimmertal/tests/fixtures/saves/world-v2.make.mjs <leerer Ordner>   # erzeugt world-v2 (zweimal, bytegleich)
```

Protokolle: [unit-2p.txt](unit-2p.txt), [unit-alle.txt](unit-alle.txt), [1p-protokoll.txt](1p-protokoll.txt), [1b-protokoll.txt](1b-protokoll.txt). Die Laufordner der beiden Browserprüfungen unter `berichte/1p/` und `berichte/1b/` sind gelöscht, ihre Protokolle liegen hier.

Was `unit/2p.test.mjs` prüft: `contentOf`; die Änderung an `world-v1` Feld für Feld (Bestände, Leiste, Energie, Geld, Kalender, Blöcke, Reihenfolge, Original unverändert); gehoben gültig mit erwartetem Fingerabdruck, zweites Heben `null`; zwei Geräte mit umgekehrter Schlüsselreihenfolge und umgekehrter Zellenreihenfolge ergeben zeichengleiche Änderungen und gleiche Fingerabdrücke (`applyDelta`, `applyDeltas`, `hashState`); heutiger Tag 17, eigenes `max` der Energie, Platz 1 nach `slot` statt nach Kennung, Inventar ohne Leiste, Welt ohne Namen, Hofprobe behält `story` und `ability`; alle Ablehnungen; `validateWorld` mit `info.content` 1, 2, 3 und ungültigen Werten, Import und Datei mit Inhaltsstand 3 → `too_new`; alle Kennungen aus `ITEMS` und alle Blöcke im Inventar, unbekannte in Posten und Leiste → `unknown_item`; Musterwelten wie oben; jede weitere `*.glimmertal.world` in `fixtures/saves` lädt und hebt sich gültig; Journal: `content.2` über `append` und `flush`, `hashAt`, `deltas`, Wiederöffnen und Datei-Export; fableOS-Sicherung mit `world-v2` und einer im Journal gehobenen Welt: Export, Prüfung, Einspielen, Stände und Journal unverändert, gleiche Fingerabdrücke; echtes `WORLD.kit` an allen Musterwelten und an einer Hofprobe-Welt wie `openProbe`; `migrations.js` und `codec.js` importieren nur aus `glimmer/` und nutzen weder Uhr noch Zufall.

## Abweichungen und Ergänzungen zum Vertrag

Alle rückwärtsverträglich, keine fremde Datei geändert.

1. **`upgradeContent` nimmt wahlfrei `blocks`.** Gegen diese Tabelle werden `from` und `to` geprüft, die Vorgabe ist die ausgelieferte Blocktabelle. Der Grund: Die Sitzung kann ihre eigene Tabelle übergeben, Prüfungen eine kleinere.
2. **Patches gelten der Reihe nach.** Ein späterer Patch sieht die Zellen der früheren schon geändert. Zellen außerhalb der Weltgrenzen und Zellen mit `from === to` ändern nichts: Eine Blockänderung außerhalb der Grenzen würde `validateWorld` mit `out_of_bounds` scheitern lassen, und die Welt ließe sich nicht mehr öffnen.
3. **Die Leiste folgt der Reihenfolge im `kit`-Objekt**, zuerst `each`, dann `shared`. Das ist auf beiden Geräten dieselbe Tabelle. Bestände und alle übrigen Datensätze hängen nicht von der Reihenfolge ab (geprüft). Bei der Musterwelt landen Hacke, Kanne und Saat auf den freien Plätzen. Platz 1 bekommt dazu Bett und Kiste, Werkbank und Trog passen nicht mehr auf die Leiste und liegen nur im Inventar.
4. **Welt ohne Namen:** `world.info` erhält den Namen `worldName(state)` („Glimmertal“), weil `validateWorld` in `info` einen Namen verlangt.
5. **Energie „voll“** heißt `{ value: max, max }` mit dem eigenen `max` der Figur, ohne Datensatz 100.
6. **`validateWorld` prüft jetzt Gegenstände.** Bisher prüfte es Kennungen in Inventaren gar nicht. Jetzt prüft es Posten und Leiste mit `knownItem(blocks, id)`, ohne feste Liste. Neuer Grund `unknown_item`, an `WORLD_REASONS` angehängt. Das ist strenger als vorher: Ein Stand mit Gegenständen einer neueren Fassung scheitert beim Import mit `unknown_item`, so wie ein unbekannter Block mit `unknown_block`. Alle eingecheckten Musterwelten und alle 302 Unit-Prüfungen bestehen.
7. **Die abgeschlossene Hofprobe aus 1K** (11.10, 10.10) liegt am Basis-Commit nicht unter `fixtures/saves/`. Ersatzweise hebe ich den Start der Hofprobe (`hofprobeCheckpoint()`) mit festem Fingerabdruck und eine Hofprobe-Welt, wie `openProbe` sie anlegt. Für die zweite gibt es keinen festen Fingerabdruck, weil ihre Figuren-IDs zufällig sind. Legt die Integration die Datei ab, hebt die Prüfung „Weitere Weltdateien“ sie ohne Änderung mit.

## Offene Punkte für die Integration

- **Sitzung, Heben vor dem Eröffnen** (11.10, 11.11). Nach `library.open` bzw. dem Import, bevor die Partie beginnt: Welt aus dem Stand bauen, dann
  `const d = upgradeContent(state, { patches: HOF_PATCHES, kit: WORLD.kit, getBlock: world.getBlock, blocks })`.
  Ist `d` nicht `null`: `state = applyDelta(state, d)`, `world.applyChanges(d.blocks)`, `store.append(d)` und `await store.flush()`. Entsteht `createWater` erst danach, findet es die neuen Quellen. Sonst braucht es `water.changed(d.blocks.map((e) => e.pos))`.
- **Neue Welten mit Inhaltsstand 2** (11.11). `newWorld({ name })` in `state.js` schreibt `records.world = { info: { name } }` und überschreibt dabei ein `world`, das über `records` mitkommt. Neue Welten und neue Hofproben brauchen `info.content = CONTENT`. Dafür ändert entweder I `newWorld` (z. B. `newWorld({ …, content })`), oder die Sitzung setzt `cp.records.world.info.content = CONTENT` nach `newWorld`.
- **`HOF_PATCHES` von B.** Die festen Fingerabdrücke gelten für die eigene Prüfliste `PATCHES`. Nach der Zusammenführung empfehle ich eine Prüfung, die `world-v1` und beide Welten aus `backup-v1` mit dem echten `HOF_PATCHES` hebt (gültig, Inhaltsstand 2, Bach dort, wo `from` stand), und ihre Fingerabdrücke festhält. Die Form `[{ id, cells: [{ pos, from, to }] }]` aus 11.7 passt unverändert.
- **Musterwelt der abgeschlossenen Hofprobe** (10.10) steht noch aus, siehe Abweichung 7.
- **Koop.** Hebt die Gastgeberin vor der Lobby, erhält der Gast die Revision über den Abgleich aus 9.9. Heben beide Geräte denselben Stand getrennt, ergibt das dieselbe Änderung und denselben Fingerabdruck (geprüft).

## Nicht geprüft

- Inhaltsstand 2 auf echtem IndexedDB im Browser. Geprüft ist er nur mit der Ersatz-Datenbank (`fake-db.mjs`). Die IndexedDB-Wege von Speicher und Sicherung unterscheiden nicht nach Inhalt, `browser/1p.mjs` und `browser/1b.mjs` sind grün.
- `upgradeContent` mit dem echten `HOF_PATCHES` (am Basis-Commit nicht vorhanden).
- Der Anschluss in `session.js` und `play.js`, der Abgleich der Revision `content.2` zwischen zwei Geräten und das Wasser nach dem Heben (Integration, FW).
- Keine sichtbaren Änderungen, daher keine Bildschirmfotos.
