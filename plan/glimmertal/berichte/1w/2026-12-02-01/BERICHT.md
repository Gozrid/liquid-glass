# 1W · Lichtausbreitung · Lauf 2026-12-02-01

Paket 1W aus dem [Auftragsplan](../../../arbeitspakete.md), Vertrag [technik.md 9.3](../../../technik.md). Arbeitskopie `plan/glimmertal/.lokal/worktrees/1w`, Branch `glimmer/1w`, Testserver `http://127.0.0.1:8003`.

## Basisstand

Lokaler Basis-Commit `632239e` (Glimmertal Phase 1: Verträge und gemeinsame Bausteine). Node v26.13.1, Playwright aus `plan/glimmertal/tests/node_modules` des Hauptstands, Chromium headless und stumm, macOS auf Apple M4 Pro.

## Geänderte Dateien

| Datei | Art |
| --- | --- |
| `assets/js/os/store/apps/glimmer/world/light.js` | neu: Ausbreitung von Himmelslicht und lokalem Licht |
| `assets/js/os/store/apps/glimmer/world/chunks.js` | Licht in `meshInput`, neues `lightAt`, genaue Meldung in `applyChanges` und `setPlaces`, schnelles Lesen der Felder |
| `plan/glimmertal/tests/unit/1w.test.mjs` | neu: 16 Prüfungen samt unabhängiger Gegenprobe und Messung |
| `plan/glimmertal/tests/fixtures/place-cave-v1.json` | neu: Testhöhle mit Ursprung, Dach, Laterne und erwarteten Werten |
| `plan/glimmertal/tests/unit/0b-w.test.mjs` | zwei Erwartungen des spaltenweisen Lichts der Phase 0 angepasst (siehe unten) |
| `plan/glimmertal/berichte/1w/2026-12-02-01/` | dieser Bericht, Protokolle, Messskripte |

`content/blocks.js` blieb unverändert, das Feld `light` und `block.lantern` aus dem Basisstand genügen.

**Neuer `parts`-Pfad:** `glimmer/world/light.js`. Er fehlt noch in `catalog/spiele.js` (Eigentum der Integration), deshalb schlägt `unit/0a.test.mjs` „parts nennt genau die ausgelieferten Dateien“ fehl. Mit dem Eintrag (vorübergehend lokal eingetragen und wieder entfernt) laufen alle 132 Prüfungen grün.

## Exporte

```text
world/light.js   RANGE = 14 · NO_TOP = −32768
                 lightTables(blocks) → { pass: Uint8Array(65536), glow: Uint8Array(65536) }
                 spread({ sx, sy, sz, pass, sky, local })            Ausbreitung in einem Gitter mit Rahmen
                 createLight(blocks, floor) → { box(src, x0,y0,z0, sx,sy,sz, blk?) → Uint8Array }
                   src = { readBox, top, emitterNear }               Quelle der Blöcke, Spaltenhöhen, Lichtquellen
world/chunks.js  createWorld(…) wie 8.3, dazu world.lightAt(x,y,z) → { sky, local }
```

`world.meshInput(…).light` trägt jetzt beide Lichtarten ausgebreitet (oberes Halbbyte Himmel, unteres lokal), Form unverändert. `applyChanges` und `setPlaces` liefern genau die Teilstücke im Weltraster, deren 18³-Feld einen geänderten Block oder einen geänderten Lichtwert enthält, auch über Teilstückgrenzen und lange Spalten. Änderungen ohne Wirkung (derselbe Block wie zuvor) melden nichts.

## Verfahren

Kein Licht reicht weiter als 14 Schritte (15 → 1). Der Wert einer Zelle ist deshalb allein durch die Blöcke im Umkreis von 14 Schritten und den Himmelszugang dieser Spalten bestimmt. `light.js` rechnet ein Feld auf dem Quader samt 14 Zellen Rand und einer Rahmenschicht: direkt beschienene durchlässige Zellen (über der obersten lichtundurchlässigen Zelle der Spalte, außerhalb der Grenzen immer) tragen 15, leuchtende Blöcke ihren Wert. Himmelslicht breitet sich mit einer einfachen Schlange aus (alle Startwerte 14), lokales Licht mit Eimern je Stärke vom hellsten abwärts. Jede Zelle wird so höchstens einmal je Stärke gesetzt, das Ergebnis ist das Größte über alle Quellen abzüglich der Weglänge. Weil jedes Feld neu aus den Blöcken entsteht und nie aus früheren Feldern, spielen Ladereihenfolge, Verdrängung und die Reihenfolge der Änderungen keine Rolle, und der Rand eines Felds ist gleich dem Inneren des Nachbarn.

Schneller Weg: Enthält das Feld keine verdeckte durchlässige Zelle und liegt kein leuchtender Block in Reichweite, folgt alles aus den Spaltenhöhen. Das gilt in der Hofwelt für fast alle Teilstücke (der Untergrund ist massiv, die Oberfläche offen). Die Spaltenhöhen bleiben dauerhaft im Speicher (2 Byte je Spalte). Leuchtende Blöcke aus Orten und Spieleränderungen stehen in einem Verzeichnis je Teilstück, damit die Prüfung „Quelle in Reichweite“ nur die 27 umliegenden Teilstücke ansieht. Der Generator erzeugt keine leuchtenden Blöcke. `meshInput` liest Blöcke jetzt je Teilstück am Stück statt Zelle für Zelle, das macht den Phase-0-Teil fünfmal schneller.

`applyChanges` und `setPlaces` merken vor der Änderung die alten Blöcke und Spaltenhöhen, ändern, und bestimmen die Keime: jede tatsächlich geänderte Zelle und jeden Spaltenabschnitt, dessen Himmelszugang sich geändert hat. Um jeden Keim (je Teilstück zusammengefasst, überlappende Quader vereinigt, große in Stücke von höchstens 48 Zellen geteilt) wird das Licht im Umkreis 14 vorher und nachher gerechnet und Zelle für Zelle verglichen. Die Sicht „vorher“ überlagert die alten Blöcke, Spaltenhöhen und Lichtquellen, ohne die Welt zurückzusetzen.

## Testhöhle

`tests/fixtures/place-cave-v1.json`, Orts-ID `test.cave`, Ursprung `[-7,19,8]` in beiden Prüfwelten (`worlds.void` = leere Prüfwelt aus `place-edge-v1.json`, `worlds.hof` = Hofwelt, dort nach Weidenhang als zweiter Ort). Felsklotz 16×5×16 aus Stein: Gang A (1 breit, 2 hoch) vom offenen Eingang an der Westseite 14 Zellen nach Osten, Biegung, Gang B 12 Zellen nach Süden (zusammen 26 Zellen). Über den ersten beiden Zellen ist der Fels offen (Einschnitt). Gang A kreuzt die Teilstückgrenze x = −1 | 0 (Teilstücke `[-1,1,0]` | `[0,1,0]`), Gang B die Grenze z = 15 | 16 (`[0,1,0]` | `[0,1,1]`). Ab der dritten Zelle von Gang B herrscht Himmelslicht 0. In der Hofwelt ersetzt die Bodenlage die Grasdecke, der Eingang liegt ebenerdig an der Wiese.

- `roof`: Dach `[-7,23,9]`, `[-6,23,9]` mit `block.stone` schließen, mit `block.air` öffnen. Meldung beide Male `[[-1,1,0],[0,1,0]]`.
- `lantern`: `block.lantern` bei `[7,20,15]` in der Ostwand von Gang B setzen, mit `block.stone` entfernen. Meldung beide Male `[[-1,1,0],[0,1,0],[0,1,1]]` (das Licht erreicht über die Biegung x = 0 mit 1, deshalb auch das westliche Teilstück).
- `expect.probes`: 20 Sonden mit `{ sky, local }` in den Zuständen `open`, `roof` und `lantern`, zum Beispiel Gang A an der Grenze x = −1 | 0: offen 10 | 9, Dach zu 8 | 7; neben der Laterne z = 15 | 16: lokal 13 | 12.

## Prüftore und Ergebnisse

| Prüfung | Aufruf | Ergebnis |
| --- | --- | --- |
| 1W allein | `node --test plan/glimmertal/tests/unit/1w.test.mjs` | 16 von 16 |
| alle reinen Prüfungen | `node --test plan/glimmertal/tests/unit/` | 131 von 132; einzig `0a` „parts“ wegen des fehlenden Katalogeintrags `glimmer/world/light.js`; mit Eintrag 132 von 132 |
| Darstellung | `node plan/glimmertal/tests/browser/0b-r.mjs` | 36 von 36, Konsole ohne Unerwartetes |
| Koop über den Store | `node plan/glimmertal/tests/browser/0e.mjs` | 75 von 75, Konsole ohne Unerwartetes |

Umgebung aller Läufe vom Wurzelverzeichnis der Arbeitskopie: `export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8003 GLIMMER_PLAYWRIGHT=<Hauptstand>/plan/glimmertal/tests/node_modules/playwright`, Server `python3 -m http.server 8003 --bind 127.0.0.1 --directory <Arbeitskopie>`. 132 reine Prüfungen = 116 am Basisstand + 16 aus 1W.

Was `1w.test.mjs` prüft (Prüftor 1 bis 4):

1. **Testhöhle** in beiden Welten: Laterne setzen und entfernen, Dach schließen und öffnen. Je Zustand alle 20 Sonden über `lightAt`, alle 5832 Werte der Felder `[-1,1,0]`, `[0,1,0]`, `[0,1,1]` gegen die Gegenprobe, die Meldung aus `applyChanges` gleich der Liste in der Prüfdatei und gleich der genau aus der Gegenprobe abgeleiteten Liste, Rand und Inneres an der Grenze x = −1 | 0.
2. **Regeln** in einer kleinen leeren Welt, jeweils mit allen Feldern gegen die Gegenprobe und jeder Meldung exakt: Verlust 1 je Schritt (Weglänge, nicht Luftlinie), leuchtender Block selbst (Himmel 0, lokal 14), um eine Ecke (10 statt 12), eingemauerte Laterne (außen 0), Himmelslicht unter einem Dach (Mitte 13, Rand 14), zwei Quellen (das Größere, nicht die Summe), eine von zwei entfernen (gleich der Welt mit einer Quelle), Quelle an der Weltgrenze (Licht reicht in den Raum außerhalb, Feld eines Teilstücks außerhalb der Grenzen), Laterne aus einem Ort und eine Spieleränderung darüber.
3. **Bestimmtheit**: dieselbe Welt mit Änderungen beim Anlegen, einzeln in umgekehrter Reihenfolge mit Umweg und `cache: 2`, gemischt in einem Aufruf mit `cache: 1` und zweimaligem Lesen in gemischter Reihenfolge: alle 50 Felder gleich (Prüfsumme, Grenzstücke Byte für Byte). Rand jedes Felds gleich dem Inneren des Nachbarn (alle Nachbarpaare). Baumeister: `setPlaces` über vier Schritte (Höhle setzen, verschieben, doppelt, leeren) liefert dieselben Felder wie eine neu angelegte Welt und genau die betroffenen Teilstücke.
4. **Hofwelt** (Generator 1, Weidenhang aus `content/catalog.js`): Wiese 15, Innenraum des Hofhauses Himmelslicht 6 bis 12 (Mittel 9,9), Türzelle 13, dahinter 12, hinter dem Fenster einer weniger als im Fenster; Felder um das Haus gegen die Gegenprobe. Messwerte siehe unten.

Die Gegenprobe in `1w.test.mjs` rechnet die ganze Welt samt 16 Zellen Außenraum unabhängig vom Produktionscode (Himmelszugang durch Abwärtssuchen, Ausbreitung mit einer Schlange, bis nichts mehr heller wird).

## Messwerte

Apple M4 Pro, Node v26.13.1. Protokolle: [unit-1w.txt](unit-1w.txt), [unit-alle.txt](unit-alle.txt), [messwerte.txt](messwerte.txt).

| Messung | Wert | Zielwert |
| --- | --- | --- |
| alle 576 `meshInput` der Hofwelt mit Weidenhang, neue Welt (Teilstücke werden dabei erzeugt) | Median 50 ms | ≤ 1200 ms |
| dieselben, zweiter Durchgang | 12–14 ms | |
| Basisstand 632239e, 576 `meshInput` ohne Ausbreitung (Hofwelt ohne Orte) | 248–269 ms | |
| diese Lieferung, gleiche Messung | 50–53 ms | |
| Härtefall: 576 Laternen über das ganze Tal und ein Tunnelnetz (10 176 Änderungen), alle 576 `meshInput` | 310–321 ms | ≤ 1200 ms |
| Blockänderung samt neuer Felder: Planke auf die Wiese | Median 0,22 ms, 1 Teilstück | ≤ 30 ms |
| Laterne ins Hofhaus | 4,4 ms, 5 Teilstücke | ≤ 30 ms |
| Loch in die Hauswand / Dachstein entfernen | 2,3 ms / 2,4 ms, je 1 Teilstück | ≤ 30 ms |
| Stein bei y = 62 über der Wiese (lange Spalte) | 3,5 ms, 3 Teilstücke | ≤ 30 ms |
| Laterne an einer Teilstückecke | 6,3 ms (max 6,8), 8 Teilstücke | ≤ 30 ms |
| Blockänderung im Härtefall | Median 3,7 ms, max 11,5 ms | ≤ 30 ms |
| `setPlaces` Weidenhang um eine Zelle verschoben, samt neuer Felder | 6 ms, 5 Teilstücke | |

Browser: 0b-r misst 432 Teilstücke im Worker in 84 ms, Zeichnen 0,20 ms je Bild ([browser-0b-r/](browser-0b-r/protokoll.txt)). 0e hat das Hofhaus mit dem neuen Licht im Bild ([browser-0e/2-hof-gastgeberin.png](browser-0e/2-hof-gastgeberin.png), [protokoll](browser-0e/protokoll.txt)). Die Ausgaben beider Browserläufe sind aus `berichte/0b-r/` und `berichte/0e/` hierher verschoben, um keine Berichtsordner anderer Pakete anzulegen.

## Angepasste Erwartungen in `0b-w.test.mjs`

- „Änderungen: betroffene Teilstücke …“: Unter einem einzelnen Stein bei `[5,20,5]` erwartete die Prüfung im Feld von `[0,0,0]` bei `(5,15,5)` Licht 0. Nach 9.3 fällt Himmelslicht von den offenen Nachbarspalten in die verdeckte Spalte, der Wert ist jetzt 14 (`14 << 4`). Die gemeldeten Teilstücke bleiben dieselben.
- „Mesh-Eingabe: 18³ …“: Unter der Planke bei `(16,−1,0)`, also unter der Weltgrenze, erwartete sie 0. Nach 9.3 liegt außerhalb der Weltgrenzen Luft mit Himmelslicht 15, auch unter einer Planke. Der Wert ist jetzt `15 << 4`.

Alle übrigen Erwartungen von 0B-W (gemeldete Teilstücke, freigeräumte Zelle, Felder außerhalb der Grenzen) gelten unverändert.

## Vertragsänderungen

Keine. `lightAt`, die Form von `meshInput` und die Rückgabe von `applyChanges` folgen 9.3 und 8.3. Die Exporte von `light.js` legt W nach 9.3 selbst fest.

## Offene Punkte für die Integration

1. **`parts`**: `glimmer/world/light.js` in `catalog/spiele.js` aufnehmen, dann ist `unit/0a.test.mjs` wieder grün und der Offline-Bestand vollständig.
2. **Licht unter der Weltgrenze.** 9.3 sagt „außerhalb der Weltgrenzen liegt Luft mit Himmelslicht 15“, das gilt auch unterhalb von y = 0. Eine Höhle, die bis zur untersten Lage reicht, bekommt dort von unten Himmelslicht 14. Für den Probestollen in 1I daher mindestens eine Lage Fels unter dem Gang lassen (die Testhöhle hat einen Steinboden). Soll der Raum unter der Welt dunkel sein, ist das eine Vertragsänderung an 9.3.
3. **Prüfdaten-Lader.** `fixtures/index.mjs` kennt die Testhöhle noch nicht. 1W lädt sie mit `loadJson('place-cave-v1.json')`. Ein `cavePlace()` dort wäre für andere Pakete bequem.
4. **Für 1R.** Die Fläche eines Blocks liest ihr Licht aus der Zelle davor (`render/mesh.js`). Eine Laterne trägt in ihrer eigenen Zelle lokal 14, ihre Flächen zeigen daher die 13 der Nachbarzellen. Soll die Laterne selbst voll leuchten, braucht die Darstellung das eigene Leuchten aus der Blocktabelle. In der Testhöhle lassen sich „ohne und mit Laterne“ unmittelbar vergleichen (Ursprung und Laternenplatz oben).
5. **Generator.** Das Verzeichnis der Lichtquellen kennt nur Orte und Spieleränderungen. Erzeugt eine spätere Generatorfassung leuchtende Blöcke, muss sie dort eingetragen werden (Hinweis im Kopf von `chunks.js`).
6. **Meldung bei Änderungen ohne Wirkung.** Setzt eine Änderung denselben Block, den die Zelle schon hat, meldet `applyChanges` keine Teilstücke mehr (vorher die Teilstücke der Zelle). Sim und Sitzung reichen die Liste nur weiter, 0e läuft damit grün.
