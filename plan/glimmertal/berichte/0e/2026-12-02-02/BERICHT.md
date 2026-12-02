# 0E · Welt, Hof und Spielregeln · Integrationslauf · 2026-12-02-02

**Anlass:** Lieferungen 0B-W (Commit `7ed78ca`, [Übergabebericht](../../0b-w/2026-12-02-01/BERICHT.md), Merge `a85159e`) und 0B-S (Commit `ab10c4e`, [Übergabebericht](../../0b-s/2026-12-02-01/BERICHT.md), Merge `b034f46`) in den Hauptstand zusammengeführt. **Ergebnis:** bestanden.

## Prüfung der Lieferungen

- Beide Commits ändern nur Dateien aus ihrem Schreibbereich: `content/blocks.js` und `world/*` bei W, `sim/*` bei S, dazu jeweils der eigene Test und Bericht.
- Produktionscode gelesen. `world/` importiert nur innerhalb von `world/`, `sim/` nur innerhalb von `sim/`. Welt, Blocktabelle und Kollision erreichen die Simulation als Parameter.
- `parts` im Katalog um acht Dateien der Lieferungen und um `content/catalog.js` (Integration) ergänzt.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                              # 65 von 65
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e-ablage.mjs   # 19 von 19, Konsole ohne Befund
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0a.mjs          # 17 von 17, Konsole ohne Befund
```

Protokolle: [reine Prüfungen](unit-protokoll.txt), [Ablage](ablage-protokoll.txt), [Store-Einstieg](../../0a/2026-12-02-03/protokoll.txt).

Neu ist `unit/0e-welt.test.mjs`. Es lädt nur echte Module und deckt die offenen Punkte aus den drei Übergaben:

| Prüfung | Ergebnis |
| --- | --- |
| Ausgelieferte Blocktabelle gegen die Testpalette | gleiche Kennungen und Eigenschaften in gleicher Reihenfolge |
| Hof Weidenhang mit `createBlocks()` | besteht `validatePlace`, die Normalisierung bleibt stabil |
| Welt mit Hof (Generator 1, Ursprung `[-16,19,-16]`) | die vier Stichproben von B stimmen, alle 680 Zellen stehen in der Welt, `world.anchors()` gleicht `placeAnchors` |
| Neue Welt aus `state.js` und `content/catalog.js` | beide Figuren stehen frei auf festem Grund bei `[-2.5,20,-2.5]` und `[-0.5,20,-2.5]` |
| Aktionsfolge `actions-v1` mit echter Welt und Kollision | jedes Ergebnis wie erwartet, das Gastgerät folgt über Deltas, gleicher Stand und gleicher Fingerabdruck |
| `world.edits()` | sortiert, die Rückkehr zu Luft bleibt als Änderung stehen, eine daraus neu angelegte Welt ist gleich |
| Fallen aus 12 und aus 40 Blöcken | landet exakt auf y = 20, auch bei 4 Blöcken je Schritt |
| Stillstand ohne Eingabe | Position nach 200 Schritten unverändert, `onGround` wahr |
| Hauswand und Weltrand | Figur liegt an der Fläche an, blockierter Anteil der Geschwindigkeit ist 0 |
| Blickstrahl, Setzen, Sprung, `flush` | der gesetzte Block wird zum Ziel, der Zwischenstand enthält Figur, Uhr und Block |

Die Browserprüfung der Ablage nimmt die Blocktabelle jetzt aus `content/blocks.js`. Die drei 404-Meldungen aus Lauf [2026-12-02-01](../2026-12-02-01/BERICHT.md) sind damit weg.

## Übernommen

- technik.md 8.3: Option `cache`, `skyTop`, `stats`, Felder `meta`, `blocks`, `bounds`, weitere Exporte aus `coords.js` und `terrain.js`, ganze Zahlen als Voraussetzung, Lichtnachbarn in `applyChanges`, der Fall „Strahl beginnt im Block“, Achsenfolge und Grenzen von `moveBody`.
- technik.md 8.4: `blocks` als Parameter von `createSimulation` mit Rückgriff auf `world.blocks`, `ctx.physics`, laufender und bestätigter Stand, Reihenfolge am Eingang, Verhalten bei fehlerhaften Daten, Konstanten der Bewegung, Hilfen für spätere Regeln.

## Verbleibend

- Abgleich von `world.meshInput` mit `render/mesh.js` (Flächenzahlen aus `place-edge-v1.json`): mit der Lieferung 0B-R.
- Reichweite genau an der Grenze: Gastgeberin prüft gegen die laufende Position, die Vorschau des Gastgeräts gegen die interpolierte. Im Hofrundgang zu zweit beobachten (0E, „Zu zweit bauen“).
- Ein kleinerer `cache` für das iPad: Entscheidung in 0T.
