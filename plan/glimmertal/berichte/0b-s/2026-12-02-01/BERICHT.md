# 0B-S · Spielregeln · Lauf 2026-12-02-01

**Paket:** 0B-S (S) · **Basis:** Branch `glimmer/0b-s` bei `ed95f76`, dazu die von der Integration nachgereichte Ergänzung zu technik.md 8.4 (`physics = { moveBody, BODY }` als Parameter, `sim/` importiert `world/` nicht) · **Ergebnis:** Simulation, Bewegung und Inventar liegen als reine Module vor. Das Prüftor gegen Ersatzwelt und Ersatzkollision ist bestanden (15 von 15). Die abschließende Prüfung mit der echten Kollision aus 0B-W steht noch aus.

## Geänderte und neue Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/sim/actions.js` | `createSimulation`, `baseRules` (`block.set`, `block.remove`), Hilfen für Regeln |
| `assets/js/os/store/apps/glimmer/sim/movement.js` | Bewegung im festen Zeitschritt über `physics.moveBody`, Konstanten, Blick- und Körpergeometrie |
| `assets/js/os/store/apps/glimmer/sim/inventory.js` | Materialmengen je Figur als reine Funktionen |
| `plan/glimmertal/tests/unit/0b-s.test.mjs` | Prüftor mit Ersatzwelt (8.3) und Ersatzkollision |
| `plan/glimmertal/berichte/0b-s/2026-12-02-01/` | dieser Bericht und `protokoll.txt` |

Katalog, `glimmer.js`, `session.js`, `versions.js`, Fixtures, `lib.mjs` und Plandokumente sind unverändert.

**`parts` (relativ zu `store/apps/`):** `glimmer/sim/actions.js`, `glimmer/sim/movement.js`, `glimmer/sim/inventory.js`

Alle drei Dateien importieren nur Nachbarn aus `sim/` (`actions.js` → `./movement.js`, `./inventory.js`) und laden in Node ohne DOM.

## Exporte

### `sim/actions.js`

```text
createSimulation({ world, state, rules = baseRules, config, physics, blocks = world.blocks })
  → { step, submitAction, applyDelta, flush, readState }
  config = { reach: 5, tickRate: 20 } (Vorgaben) · physics = { moveBody, BODY } · blocks = { list, index }
step(dt, inputs) → { tick, actors }               dt ≤ 0 oder ungültig → 1/tickRate; höchstens MAX_DT (0,1 s)
submitAction(action) → { result, delta, chunks }
applyDelta(delta) → { applied, gap, chunks }
flush() → delta oder null                         cause 'sim.flush'
readState() → Checkpoint                          bestätigter Stand, Schlüssel sortiert, blockEdits = world.edits()

baseRules = { 'block.set', 'block.remove' }       eingefroren; erweitern mit { ...baseRules, 'neu.art': regel }
REASONS   = ['unknown_actor', …, 'not_breakable'] feste Kennungen in Prüfreihenfolge
AIR       = 'block.air'
isCell(pos) → boolean                             ganzzahliges [x,y,z]
inReach(ctx, pos) → boolean                       Auge (pos + [0, BODY.eye, 0]) zur Zellmitte ≤ config.reach
actorInCell(ctx, pos) → actorId oder null         Körperquader (8.1) schneidet die Zelle, Berührung zählt nicht
checkTarget(ctx, pos) → 'out_of_bounds' | 'out_of_reach' | null
blockDef(ctx, blockId) → BlockDef oder null
```

`ctx = { world, blocks, state, actor, config, physics }`. Gegenüber 8.4 kommt `physics` hinzu. `ctx.state` ist der bestätigte Stand, `actors` und `clock.tick` darin aber im laufenden Stand der Gastgeberin. Reichweite und Figurenzellen gelten also für die gültige Figurenposition. Regeln dürfen `ctx.state` nur lesen.

### `sim/movement.js`

```text
WALK_SPEED = 4.3 · JUMP_SPEED = 9 · GRAVITY = 28 · MAX_FALL = 40 · PITCH_LIMIT = 1.55 · MAX_DT = 0.1
lookDir(yaw, pitch), forwardOf(yaw), rightOf(yaw) → [x,y,z]     nach 8.1
eyeOf(pos, BODY) → [x,y,z]
bodyOverlapsCell(pos, cell, BODY) → boolean
stepActor(world, physics, actor, motion, input, dt) → { actor, motion }
  motion = { vel, onGround }  flüchtig, nicht im Zwischenstand
```

Waagrecht folgt die Geschwindigkeit direkt der Eingabe, ohne Nachrutschen. Eine Diagonale wird auf Länge 1 gekürzt. Senkrecht wirkt die Schwerkraft, ein Sprung startet nur aus `onGround`. Bei 20 Schritten/s ergibt sich eine Sprunghöhe von 1,23 Blöcken. `yaw` wird auf [−π, π] gefaltet, `pitch` auf ±1,55 begrenzt. Fehlt die Eingabe einer Figur, bleibt sie mit unverändertem Blick stehen.

### `sim/inventory.js`

```text
inventoryOf(state, actorId) → { items }           Kopie, leer ohne Eintrag
countOf(inv, itemId) → n · normalize(inv) → inv
take(inv, itemId, n = 1) → inv oder null          null bei zu wenig, nie negativ
give(inv, itemId, n = 1) → inv
transfer(from, to, itemId, n = 1) → { from, to } oder null
inventoryRecord(actorId, inv) → { collection: 'inventory', id, value }
```

Mengen sind ganze Zahlen > 0. Leere Posten entfallen, und die Schlüssel stehen sortiert. Ein ungültiges `n` löst `RangeError` aus.

## Verhalten im Einzelnen

- **Prüfreihenfolge.** Zuerst `unknown_actor`. Danach liefert die gleiche ID wie die zuletzt verarbeitete das gespeicherte Ergebnis ohne Delta. Es folgen `unknown_kind` und `stale_action` sowie in der Regel `out_of_bounds`, `out_of_reach`, `occupied`, `blocked_by_actor` und `no_material` beziehungsweise `nothing_there` und `not_breakable`. `no_material` gilt auch für unbekannte Blöcke und Luft. „Leer“ heißt `getBlock(...) === 'block.air'`.
- **Verbuchen.** Nur eine neue ID (größer als die zuletzt verarbeitete) erzeugt eine Revision, auch eine Ablehnung. In diesem Fall enthält das Delta nur `lastActions`. `unknown_actor` wird nie verbucht (`rev: null`, kein Delta), weil es keinen Platz in `lastActions` gibt. Eine unbekannte Art mit älterer ID ergibt `unknown_kind` mit `rev: null` ohne Delta, damit der Zähler nicht zurückläuft.
- **Atomar.** Eine Regel liefert ihre Gruppe. Die Simulation prüft danach alle Blöcke (innerhalb der Grenzen, bekannte Kennung) und alle Datensätze. Dabei ist `lastActions` für Regeln gesperrt und `clock` nur mit der ID `world` erlaubt. Erst danach wendet sie die Gruppe an: zuerst `world.applyChanges`, dann die Datensätze, dann die Revision. Eine fehlerhafte oder werfende Regel ändert nichts, auch nicht `lastActions`.
- **Einspielen.** Gastgeberin und Gast benutzen denselben Weg. `applyDelta` wirft bei fremder `worldId` oder falsch geformtem Delta und prüft dabei, bevor etwas geändert wird. `rev ≤ lokal` ergibt `applied: false`. Liegt `prevRev ≠ lokal` oder `rev ≠ prevRev + 1` vor, meldet `applyDelta` `gap: true` und ändert nichts. `value: null` entfernt einen Eintrag. Eine leer gewordene fachliche Sammlung entfällt aus `records`.
- **Laufender und bestätigter Stand.** `step` bewegt nur den laufenden Stand. `readState()` liefert den bestätigten Stand, also Figuren und Uhr der letzten Revision. Damit liefern beide Geräte nach derselben Deltafolge dasselbe Ergebnis. `flush()` übernimmt Uhr und geänderte Figuren, sortiert nach ID. Ändert ein Delta eine Figur auf einen anderen Wert als den laufenden, etwa durch ein späteres Versetzen, übernimmt der laufende Stand ihn und setzt die Geschwindigkeit zurück.
- **Kanonisch.** `readState()` und jedes gelieferte Delta sind unabhängige Kopien mit sortierten Schlüsseln. `−0` wird zu `0`, damit der Stand nach JSON-Übertragung gleich bleibt.

## Prüfungen

Umgebung: macOS (Darwin 27.2.0), Node 26.13.1, kein Browser, kein Server.

```sh
cd plan/glimmertal/.lokal/worktrees/0b-s
export GLIMMER_ROOT="$PWD"
node --test plan/glimmertal/tests/unit/0b-s.test.mjs
node --test plan/glimmertal/tests/unit/          # zusätzlich, siehe unten
```

| Prüfung | Ergebnis |
| --- | --- |
| `unit/0b-s.test.mjs` | **15 von 15 bestanden.** [Protokoll](protokoll.txt) |
| `unit/` gesamt | 20 von 21. Fehlschlag wie angekündigt: `0a.test.mjs` „parts nennt genau die ausgelieferten Dateien“, weil die drei neuen Dateien noch nicht im Katalog stehen. Die Integration trägt sie ein. |

Inhalt des Prüftors:

- **actions-v1.json:** Jeder Schritt wird gegen `expect` geprüft: `accepted`, `reason`, `rev`, Weltrevision, Delta ja/nein, `blocks`, `cause`, `lastActions`-Eintrag, und bei Ablehnung enthält das Delta nur `lastActions`. Danach folgt der Vergleich mit `final` (Revision 5, Material a 3 / b 5, `lastActions`, `blockEdits` und `world.edits()` = `[16,1,0] → block.air`). Die Welt erhält nur die zwei angenommenen Änderungen.
- **Wiederholung:** Eine angenommene und eine abgelehnte Aktion werden je zweimal gesendet. Es entsteht kein Delta und kein Mehrverbrauch. Bei gleicher ID gilt das gespeicherte Ergebnis, auch wenn sich der Inhalt geändert hat.
- **Konkurrenz:** Zwei Figuren zielen auf dieselbe Zelle. Genau eine verbraucht Material, die andere erhält `occupied` mit eigener Revision.
- **Reichweite:** Geprüft werden Grenzfälle knapp innerhalb (≈ 4,0) und außerhalb (≈ 5,001), `out_of_bounds` vor `out_of_reach`, die halboffene Grenze und Nicht-Ganzzahlen. Nach dem Gehen ist ein vorher fernes Ziel erreichbar, die Reichweite gilt also ab der laufenden Position.
- **Figurenzelle:** Füße und Kopf der anderen Figur sowie die eigene Zelle ergeben `blocked_by_actor`. Über dem Kopf und in der Nachbarzelle, die nur berührt wird, ist das Setzen erlaubt.
- **Material und Abbau:** Geprüft sind `no_material` (fehlend, unbekannter Block, Luft, aufgebraucht), die Reihenfolge `occupied`/`blocked_by_actor` vor `no_material`, `nothing_there`, `not_breakable` (Testblock `block.bedrock`), `unknown_kind` neu und mit alter ID, `unknown_actor` und Prototyp-Namen wie `toString`.
- **Gast:** Ein zweites Simulationsobjekt mit eigener Ersatzwelt spielt die Deltas nach einer JSON-Übertragung ein. `readState()` ist tief gleich, auch in der Schlüsselreihenfolge. `world.edits()` und `chunks` stimmen mit der Gastgeberin überein. Geprüft sind auch das doppelte Delta, die alte Revision, die Lücke (Revision 2 vor 1 und `prevRev` 7) und eine fremde Welt.
- **flush:** Ohne Änderung liefert `flush()` `null`. Danach entstehen Uhr und bewegte Figur in einer Revision, die unbewegte Figur fehlt. Der Gast zieht gleich, auch im Wechsel mit Aktionsdeltas.
- **Bewegung:** Geprüft sind zehn Schritte ohne Eingabe (Stillstand), Gehen um genau 4 · 0,05 · 4,3, Stillstand ohne Nachrutschen, ein Sprung auf genau 1,23 mit Landung, erneutes Springen, Fallen über die Kante bis zur unteren Weltgrenze, Begrenzung von pitch, Faltung von yaw und die Diagonale ohne Tempogewinn. Keine Revision entsteht durch Bewegung.
- **Probe-Regel:** `probe.mark` setzt Stein und den Datensatz `mark/16,1,0` in einer Revision und sieht die laufende Uhr. Der Gast ohne diese Regel übernimmt beides. Geprüft werden außerdem der eigene Ablehnungsgrund `already_marked` und `value: null` beim Entfernen. Eine Regel mit Block außerhalb der Welt und eine Regel, die `lastActions` schreiben will, werfen und ändern nichts.
- **Aufbau und Reinheit:** Geprüft werden `world.blocks` als Ersatz, Fehler ohne `physics` oder Blocktabelle und der übergebene Zwischenstand, der unverändert bleibt. Ein Importscan bestätigt, dass `sim/` nur `./…` importiert und weder DOM noch Speicher noch Netz verwendet.

## Offene Integrationsfälle

1. **Echte Kollision aus 0B-W.** Die Bewegung ist nur gegen die Ersatzkollision in diesem Test geprüft. Diese löst die Achsen y, x, z einzeln in Teilschritten ≤ 0,25 auf. Mit `world/collision.js` sind diese Punkte zu prüfen:
   - `onGround` ist genau dann `true`, wenn die Abwärtsbewegung blockiert wurde. Stillstand ohne Eingabe hängt daran: Am Boden rechnet die Bewegung jeden Schritt mit `vy = −GRAVITY·dt`.
   - Eine Figur, die genau auf `y = 1,0` auf einer Planke steht, bleibt exakt stehen. Die Berührung zählt also nicht als Überlappung.
   - `vel` hat blockierte Anteile auf 0, und `moveBody` liefert ein neues Objekt.
   - Kein Durchtunneln bei bis zu `MAX_FALL · MAX_DT = 4` Blöcken pro Schritt.
   - Seitlich und unterhalb der Weltgrenzen gilt der Raum als fest.
   - `BODY` entspricht `{ radius: 0.3, height: 1.8, eye: 1.62 }`.

   Empfehlung für I: Den Bewegungsteil von `0b-s.test.mjs` mit `fakePhysics` durch `{ moveBody, BODY }` aus `collision.js` und `fakeWorld` durch `createWorld` ersetzen und wiederholen. Die erwarteten Zahlen (x + 0,86, Sprungspitze 2,23, Landung auf y = 1 bzw. 0) gelten für eine exakte Achsenauflösung.
2. **Echte Welt aus 0B-W.** Die Simulation setzt voraus, dass `world.applyChanges` die Teilstückliste liefert, `world.edits()` die letzte Änderung je Position nach y, z, x sortiert liefert (auch eine Rückkehr zu Luft) und `getBlock` außerhalb der Grenzen `'block.air'` liefert. Die übergebene Welt muss `state.blockEdits` bereits enthalten (`createWorld({ …, edits: state.blockEdits })`). Die Simulation spielt sie nicht erneut ein.
3. **Vorschau und Gastgeberin.** Die Gastgeberin prüft die Reichweite gegen ihre laufende Position der Figur. Die Vorschau des Gastes arbeitet mit der interpolierten Position. An der Grenze von 5 Blöcken kann die Vorschau „erreichbar“ zeigen und die Gastgeberin `out_of_reach` melden. U und I sollten das im Hofrundgang beobachten.
4. **Sitzung.**
   - Vor jedem Zwischenstand `flush()` aufrufen. `readState()` enthält nur bestätigte Figuren und Uhr.
   - `applyDelta` und `submitAction` können bei falsch geformten Daten oder fehlerhaften Regeln werfen. Die Sitzung fängt das ab und behandelt es wie eine Lücke (neu abgleichen).
   - Figuren behindern einander bei der Bewegung nicht. Das war nicht verlangt.
5. **Regeln registrieren.** `createSimulation({ …, rules: { ...baseRules, ...weitere } })`. Spätere Regeln können `checkTarget`, `inReach`, `actorInCell` und die Inventarfunktionen wiederverwenden.

## Vertragsänderung

1. **Blocktabelle für die Simulation** (technik.md 8.4, betroffen: I, W). 8.4 nennt `ctx.blocks`, aber `createSimulation` erhält keine Blocktabelle. Das Abbauen braucht sie für `breakable`, das Setzen und die Deltaprüfung für gültige Kennungen.
   - Signatur: `createSimulation({ world, state, rules, config, physics, blocks })`.
   - Datenbeispiel: `blocks = createBlocks()`, also `{ list: [BlockDef…], index: { 'block.air': 0, … } }`.
   - Lieferung: Ohne `blocks` liest die Simulation ersatzweise `world.blocks`. Alternativ legt W `world.blocks` in 8.3 fest.
2. **Klarstellungen für 8.4** (betroffen: I, N, P, U). Sie sind nur zur Übernahme in den Text gedacht und schon so umgesetzt.
   - `unknown_actor` liefert `rev: null` ohne Delta.
   - Eine Wiederholung derselben ID wird vor `unknown_kind` erkannt.
   - Nur eine ID größer als die letzte wird verbucht.
   - `readState()` ist der bestätigte Stand. Den laufenden Stand liefert `step()`.
   - `ctx` enthält zusätzlich `physics`.
   - `step(dt)` mit `dt ≤ 0` nimmt `1/tickRate`, längere Schritte werden auf 0,1 s gekürzt.
