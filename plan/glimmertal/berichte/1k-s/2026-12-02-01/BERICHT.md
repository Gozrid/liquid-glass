# 1K-S · Fadenaktion · Lauf 2026-12-02-01

**Paket:** 1K-S (S) · **Basis:** Branch `glimmer/1k-s` bei `5ba56cb` (Glimmertal 1K: gemeinsame Bausteine der Hofprobe) · **Ergebnis:** `thread.hold` und `thread.release` liegen als reine Regeln in `sim/thread.js` und sind in `baseRules` registriert. Die sechs Gründe aus 10.3 hängen an `REASONS`, `inventory.bar` nimmt Gegenstände aus `content/items.js`. Das Prüftor ist bestanden: 9 von 9 neuen Prüfungen, die Folge der Hofprobe bis „a hält wieder“ samt `locked` stimmt mit den Prüfdaten überein. Von allen 241 reinen Prüfungen bestehen 240, es fehlt nur die erwartete `parts`-Prüfung aus `0a` (wegen der neuen Datei `sim/thread.js`).

## Geänderte und neue Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/sim/thread.js` | **neu.** `threadRules` mit `thread.hold` und `thread.release`, reicht `knownItem` aus `content/items.js` weiter |
| `assets/js/os/store/apps/glimmer/sim/actions.js` | `threadRules` in `baseRules`, sechs Gründe an `REASONS` angehängt, `inventory.bar` prüft mit `knownItem`, Kopfkommentar (`physics` mit `raycast`) |
| `plan/glimmertal/tests/unit/1k-s.test.mjs` | **neu.** Prüftor 1K-S mit echter Welt, Kollision und Blickstrahl |
| `plan/glimmertal/tests/unit/1s.test.mjs` | zwei Listenvergleiche auf die Arten und Gründe der Phase 1 eingegrenzt (siehe „Vertragsänderungen“, Punkt 1) |
| `plan/glimmertal/berichte/1k-s/2026-12-02-01/` | dieser Bericht, `unit-protokoll.txt` |

`sim/building.js`, `sim/inventory.js`, `sim/movement.js`, `sim/clock.js`, `content/*`, `play.js`, `session.js`, `catalog/spiele.js`, `technik.md`, die Prüfdaten und `fixtures/index.mjs` sind unverändert.

**Neuer Eintrag für `parts` (relativ zu `store/apps/`):** `glimmer/sim/thread.js`. `actions.js` importiert die Datei, sie muss also mit der Fassung 0.5 in den Katalog. Bis dahin scheitert `0a` genau mit dieser einen fehlenden Zeile.

## Importe

```text
thread.js   ← ../content/thread.js (THREAD_RANGE, SIGHT_SLACK), ../content/items.js (knownItem, weitergereicht),
              ./movement.js (eyeOf), ./building.js (hasFields)
actions.js  ← movement.js, inventory.js, building.js, clock.js, thread.js
```

Die Reinheitsprüfung aus `0b-s` erlaubt `actions.js` nur Importe der Form `./x.js`. `knownItem` kommt deshalb über `sim/thread.js` in `actions.js` (`TR.knownItem === IT.knownItem`). Es gibt keinen Importkreis. `1k-s.test.mjs` prüft, dass `thread.js` nur `./x.js`, `../content/thread.js` und `../content/items.js` importiert und weder Browserdienste noch Zufall oder Uhrzeit nutzt.

## Exporte

### `sim/thread.js`

```text
threadRules = Object.freeze({ 'thread.hold'(ctx, action), 'thread.release'(ctx, action) })
knownItem(blocks, id) → BlockDef | ItemDef | null           unverändert aus content/items.js weitergereicht
```

### `sim/actions.js` (Änderungen)

```text
REASONS     … 'invalid', 'too_many', 'no_ghost', 'locked', 'no_sight', 'not_lit', 'own_thread', 'not_tillable', 'not_soil'   (19, eingefroren)
baseRules   eingefroren, zwölf Arten: zusätzlich 'thread.hold', 'thread.release' (dieselben Funktionen wie threadRules)
createSimulation(…)   unverändert; physics = { moveBody, BODY, raycast }, raycast braucht nur thread.hold
```

## Verhalten

| Art | Nutzdaten | Prüfreihenfolge der Regel | Schreibt (eine Revision) |
| --- | --- | --- | --- |
| `thread.hold` | `{ target: [x,y,z] }` Gleitkomma | `invalid` (kein schlichtes Objekt, `target` fehlt, zusätzliches Feld, kein Feld aus drei endlichen Zahlen) · `locked` (kein `records.ability.thread`) · `out_of_reach` (Auge bis `target` > `THREAD_RANGE`) · `no_sight` (d > `SIGHT_SLACK` und `raycast(world, Auge, target − Auge, d − SIGHT_SLACK)` trifft) | `flush: true`: `clock/world` und abweichende `actors/<id>` (sortiert), dann `thread[actor] = { target, pos: Fußpunkt, tick: Uhr }`, zuletzt `lastActions` |
| `thread.release` | `{}` | `invalid` (Nutzdaten nicht `{}`) | `thread[actor] = null`; ohne Faden angenommen, nur `lastActions` |

- **Auge und Fußpunkt** kommen aus dem laufenden Stand (`ctx.actor`, `eyeOf(pos, BODY)`), die Uhr aus `ctx.state.clock.tick`. Mit `flush: true` bestätigt dieselbe Revision Uhr und Figur. Danach gilt auf Gastgeberin, Gastgerät und im reinen Nachspielen `thread[id].pos == actors[id].pos` und `thread[id].tick == clock.tick`.
- **Grenzen.** Genau `THREAD_RANGE` ist erlaubt, erst darüber `out_of_reach`. Bei d ≤ `SIGHT_SLACK` läuft kein Strahl. Ein Ziel auf der Fläche eines Blocks besteht die Sicht, weil der Strahl `SIGHT_SLACK` davor endet. Ein Ziel tiefer als `SIGHT_SLACK` im Block ergibt `no_sight` (der Strahl trifft den Zielblock selbst).
- **Ersetzen.** Ein neues `thread.hold` ersetzt den eigenen Faden. Eine Ablehnung lässt den bestehenden stehen. Beide Figuren dürfen gleichzeitig halten.
- **Kein `world`-Bezug im Datensatz.** Ein später gesetzter Block zwischen Halterin und Ziel ändert nichts, `lightersOf` nennt die Halterin weiter. Weggehen über `THREAD_SLACK` lässt den Faden ohne Aktion erlöschen, der Datensatz bleibt bis `thread.release` oder zum nächsten `thread.hold`.
- **Ohne `raycast`** wirft `thread.hold` einen `TypeError` (`physics.raycast fehlt`), bevor es die Nutzdaten ansieht. Die Simulation ändert dann nichts (8.4). Alle anderen Arten, auch `thread.release`, brauchen `raycast` nicht.
- **Regeln schreiben nie `actors`, `clock` oder `lastActions`.** `thread.hold` liefert nur Datensätze der Sammlung `thread`, Uhr und Figur steuert die Simulation über `flush: true` bei.
- **`inventory.bar`** nimmt jede Kennung mit `knownItem(ctx.blocks, id)`: Blöcke außer Luft (auch `block.seeds`, `block.soil`, `block.soil_sown`) und `item.seed.carrot`. Unbekannte Kennungen, Luft und doppelte Einträge bleiben `invalid`. Menge 0 auf einem Platz ist erlaubt (9.7).
- **`block.set` mit einem Gegenstand ohne Block** bleibt unverändert abgelehnt. Ablauf in `sim/building.js`: `out_of_bounds`, `out_of_reach`, `occupied`, `blocked_by_actor`, dann `no_material`, weil `blockDef` für `item.seed.carrot` nichts liefert, auch wenn Saat im Inventar liegt. Auf einer freien Zelle ergibt Saat also `no_material`, auf einer belegten zuerst `occupied`. `block.seeds` liegt nie im Inventar und ergibt ebenfalls `no_material`. Die Prüfung hält beide Fälle fest.

## Prüfdaten

Die Folge in `hofprobe-v1.json` stimmt mit der Regel überein, ich habe nichts an den Prüfdaten geändert. Nachgerechnet: von H2 trifft der echte Strahl die Wand bei x 8, von H3 liegt das Ziel 17,2 Blöcke vom Auge entfernt, von H1 besteht die Sicht. Der erwartete Datensatz nach „a hält den Faden …“ ist genau `threadRecord.a` (`tick` 0, weil die Uhr steht).

Zwei Punkte gehören nicht zu S und sind in `1k-s.test.mjs` bewusst ausgelassen:

- **`step` und `records.story`** rückt erst `withChapter` (G) vor. Ohne G bleibt `story` auf `faden`. Die Prüfung stellt nur fest, dass die Fadenregeln `story` nicht berühren.
- **`seed.take` und `farm.till`** ersetzt ein Stück im Test (`farmStub`). Es leitet die Gründe aus denselben Hilfen ab wie 10.3 (`checkTarget`, `lightersOf`, `ability.farm`) und nimmt nie an. So prüfen die Einträge `own_thread`, `out_of_reach` und `not_lit`, dass der Faden im bestätigten Stand mit den Figuren zusammenpasst.

## Vertragsänderungen

1. **`1s.test.mjs` angepasst (Widerspruch in 10.3).** 10.3 verlangt, dass `threadRules` in `baseRules` und die sechs Gründe an `REASONS` kommen, und zugleich, dass `1s` grün bleibt. `1s.test.mjs` verglich aber die Liste der Arten und `REASONS` exakt und verlangte, dass jede Art aus `baseRules` in `actions-v2.json` vorkommt. Das scheitert zwangsläufig. Ich habe die drei Vergleiche auf die Arten und Gründe der Phase 1 eingegrenzt: die Liste der Arten nennt jetzt zusätzlich `thread.hold` und `thread.release`, `REASONS.slice(0, 13)` muss die alte Liste sein, und die Abdeckung durch `actions-v2` gilt für alle Arten außer `thread.*`. Die neuen Arten und Gründe prüft `1k-s.test.mjs` vollständig (`REASONS.slice(13)`, Länge 19, eingefroren, `baseRules[kind] === threadRules[kind]`). `actions-v2.json` und alle übrigen Prüfungen in `1s` sind unverändert. `1s.test.mjs` stammt aus Paket 1S (Rolle S). Hält die Integration die Datei für fremd, kann sie die drei Stellen selbst so fassen. Ohne Anpassung scheitern dort 2 Prüfungen.
2. **`sim/thread.js` reicht `knownItem` weiter.** Zusatz zu 10.3, ohne Formänderung. Anlass: Die Reinheitsprüfung aus `0b-s` erlaubt `actions.js` nur `./x.js`. Beispiel: `import { threadRules, knownItem } from './thread.js'`.
3. **`thread.release` prüft die Nutzdaten** (`{}` oder `invalid`), wie `gesture.stop`. 10.3 nennt keine Prüfung, 9.1 verlangt sie für jede Regel. Beispiel: `thread.release { all: true }` → `invalid`.
4. **Fehlendes `raycast`** wirft bei jedem `thread.hold`, auch bei ungültigen Nutzdaten oder gesperrter Welt. So fällt eine Sitzung ohne `raycast` sofort auf und nicht erst, wenn jemand freigeschaltet ist und auf ein entferntes Ziel zeigt.

## Prüfungen

Aufrufe vom Wurzelverzeichnis der Arbeitskopie (Node v26), ohne Server und ohne Browser:

```sh
node --test plan/glimmertal/tests/unit/1k-s.test.mjs                       # 9 von 9
node --test plan/glimmertal/tests/unit/0b-s.test.mjs plan/glimmertal/tests/unit/1s.test.mjs   # 26 von 26
node --test plan/glimmertal/tests/unit/                                    # 241 Prüfungen: 240 bestanden, 1 erwartet fehlgeschlagen
```

Die eine Ablehnung ist `0a` „Katalog: … parts nennt genau die ausgelieferten Dateien“. Es fehlt genau `'glimmer/sim/thread.js'`. Am Basis-Commit `5ba56cb` bestehen alle 232 Prüfungen, gemessen an einer Kopie aus `git archive`. Protokoll: `unit-protokoll.txt`.

Die neuen Prüfungen in `1k-s.test.mjs`:

1. Folge bis „a hält wieder“ (12 Einträge: 9 Aktionen, 3 Versetzungen): Ergebnis, Grund, Revision und Weltrevision je Eintrag, `records.thread` nach jedem Eintrag gegen das erwartete Modell und gegen `expect.records.thread`, Endstand gleich `threadRecord`. Gastgerät und `state.applyDelta` liefern nach jedem Eintrag denselben Fingerabdruck, `applyDeltas` in einem Zug dasselbe.
2. Gesperrte Fälle aus `locked` (`thread.hold` und Ersatz-`farm.till` → `locked`, Revisionen 1 und 2). Dazu die Reihenfolge: `invalid` vor `locked`, `locked` vor `out_of_reach` und vor `no_sight`.
3. `thread.hold` im Einzelnen: neun ungültige Nutzdaten, `out_of_reach` knapp über und Annahme genau bei `THREAD_RANGE`, Ziel auf der Fläche angenommen, im Block `no_sight`, nah am Auge ohne Strahl, Wand bei x 8 mit dem echten `raycast`, Ersetzen des eigenen Fadens.
4. `flush`: nach drei Schritten mit Bewegung trägt die Revision `clock/world`, `actors/a`, `thread/a`, `lastActions/a` in dieser Reihenfolge. `pos` und `tick` im Datensatz gleichen `actors.a.pos` und `clock.tick` derselben Revision auf Gastgeberin, Gastgerät und im Nachspielen. Die Regel selbst liefert nur `thread`.
5. `thread.release`: ohne Faden nur `lastActions`, `invalid` bei zusätzlichen Feldern, zwei Halterinnen, Loslassen entfernt nur den eigenen Faden, die leere Sammlung entfällt.
6. Pause und Neuladen: Aktionen und `flush()` ohne Schritt lassen Uhr und Faden stehen. Danach den Stand exportieren und eine neue Welt mit neuer Simulation anlegen: derselbe Stand und Fingerabdruck, `lightersOf` = `['a']`, 40 Schritte ohne Eingabe und `flush` lassen den Faden aktiv und den Datensatz unverändert. Ein später gesetzter Block verdeckt die Sicht, der Faden leuchtet weiter. Weggehen lässt ihn erlöschen, der Datensatz bleibt.
7. Ohne `raycast`: `thread.hold` wirft, der Stand bleibt gleich, `thread.release` läuft.
8. Leiste und Setzen: `item.seed.carrot` und die Blöcke der Hofprobe auf der Leiste, ungültige Leisten, `block.set` mit Saat → `no_material` bzw. `occupied`, mit `block.seeds` → `no_material`.
9. Registrierung, `REASONS` und Reinheit von `sim/thread.js`.

**Gegenprobe:** Mit absichtlich falschem Code scheitern die Prüfungen jeweils: ohne `flush: true` Prüfung 4, ohne Sichtprüfung 1 und 3, ohne Entfernungsprüfung 1 und 3, mit falscher Sperrprüfung 1, 3, 4, 5 und 6. Danach habe ich den Code zurückgesetzt.

**Nicht geprüft:** kein Browserlauf. Es gibt noch keinen Auslöser (U) und keine Sitzung mit `raycast` (I). Die Folge nach „a hält wieder“ (Saat, Beet, Säen) gehört zu F und G.

## Offen für Integration und Nachbarn

- **I, `play.js`:** `physics: { moveBody, BODY, raycast }` übergeben. Heute fehlt `raycast`, jedes `thread.hold` würde werfen. `parts` um `glimmer/sim/thread.js` ergänzen. `1s.test.mjs` siehe „Vertragsänderungen“, Punkt 1.
- **I, Auslöser `thread`:** Das Ziel sollte auf der Fläche des getroffenen Blocks liegen, also der Treffpunkt des Blickstrahls und nicht die Zellmitte. Ein Ziel tiefer als `SIGHT_SLACK` im Block ergibt `no_sight`. Ein Vorschlag: `eye + dir · hit.distance` aus demselben `raycast`.
- **G:** `thread.hold` liefert `flush: true`. Nach 10.4 muss `withChapter` das Feld erhalten. `ctx.state.actors` ist bei `thread.hold` schon der laufende Stand, die Sicht danach braucht also keine eigene Figurenkorrektur.
- **F:** `sim/farm.js` kann `REASONS`, `checkTarget`, `AIR` aus `sim/actions.js` und `lightersOf` aus `content/thread.js` nehmen, wie es der Ersatz im Test tut. `not_lit` und `own_thread` stehen schon in `REASONS`.
- **U:** `reasonText` für `locked`, `no_sight`, `not_lit`, `own_thread`, `not_tillable`, `not_soil`. Die Kennungen stehen ab diesem Stand in `REASONS`.
