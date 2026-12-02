# 2FW · Wasser · Lauf 2026-12-02-01

Basis: Commit `07f567d` (Branch `glimmer/2`), Arbeitskopie `plan/glimmertal/.lokal/worktrees/2fw`, Branch `glimmer/2fw`. Vertrag: [technik.md](../../../technik.md) 11.4, dazu 11.1, 11.11 bis 11.13.

## Dateien

| Datei | `parts`-Pfad | Stand |
| --- | --- | --- |
| `assets/js/os/store/apps/glimmer/sim/water.js` | `glimmer/sim/water.js` | neu |
| `plan/glimmertal/tests/unit/2fw.test.mjs` | – | neu |
| `plan/glimmertal/berichte/2fw/2026-12-02-01/` | – | dieser Bericht, `unit-2fw.txt` (Ausgabe der eigenen Prüfung) |

Keine fremde Datei geändert. `sim/water.js` hat keine Importe.

## Signaturen

```text
sim/water.js   WATER_SOURCE = 8 · WATER_REACH = 7
createWater({ world, blocks, sources = [] }) → water (eingefroren)
  levelAt(x, y, z) → 0…8               auch levelAt([x,y,z]) (so ruft 11.3 can.fill es auf); keine ganze Zelle → 0
  near(pos, r = 3) → boolean           |dx| ≤ r, |dz| ≤ r, |dy| ≤ 1; Quellen zählen mit
  changed(cells | null)                cells: [[x,y,z]…] oder [{ pos }…] (z. B. die Änderungen einer Revision); null/undefined: alles neu
  step(budget = 256) → { done, chunks: [[cx,cy,cz]…] }    chunks: seit dem letzten step geänderte Teilstücke (auch aus settle), sortiert cy, cz, cx
  settle(max = 500000) → boolean       true: Ruhestand; false: nach max Zellauswertungen abgebrochen, Rest bleibt in der Schlange
  cells([cx,cy,cz]) → [{ pos: [x,y,z], level }…]          alles Wasser des Teilstücks einschließlich der Quellen (Stufe 8), sortiert y, z, x
  hash() → 'w<Zellen>-<8 hex>'         FNV-1a über (x, y, z, Stufe) aller Wasserzellen in y,z,x-Ordnung, Quellen eingeschlossen
  stats() → { cells, sources, chunks, queued, work }      Zusatz: Zellen mit Wasser, gemeldete Quellen, Teilstücke mit Wasser, offene Arbeit, Zellauswertungen gesamt
sourcesOf({ world, places = [], edits = [] }) → [[x,y,z]…]   Zusatz: Quellen aus Ortsauflagen ({ origin, place }) und Änderungen ({ pos, blockId }), geprüft über getBlock, sortiert y, z, x
```

Keine Datensätze: Wasser ist abgeleitet (11.4, 11.13).

## Verfahren

- **Regeln wie 11.4.** Quelle = `block.water` an einer gemeldeten Stelle, Stufe 8. Luft unter Wasser: 8. Wasser der Stufe L auf fester Zelle oder Quelle gibt waagrechter Luft L − 1. Höchstes gewinnt. Außerhalb von `world.inBounds` nichts.
- **Eindeutigkeit.** Ob eine Zelle ruht, hängt nur an Blöcken. Jede Herleitung geht nach oben oder waagrecht zu einer höheren Stufe, also gibt es genau einen Fixpunkt. Das Modul wertet Zellen aus einer Schlange aus (Stufe nur aus Nachbarn, nie aus dem eigenen alten Wert) und reiht bei Änderung die Abhängigen ein (darunter; bei ruhender Zelle die vier waagrechten). `changed(p)` reiht `p` und die vier waagrechten Nachbarn von `p + y` ein, weil sich deren Stütze geändert hat. Leere Schlange = Regel überall erfüllt = der eine Ruhestand. Zurückgehen ist damit derselbe Mechanismus, ohne eigene Löschphase.
- **Speicher.** `Map` Zellschlüssel → Stufe nur für Wasserzellen, je Teilstück ein `Set` (leere fallen heraus), Quellenmenge, Schlange, geänderte Teilstücke. Zellschlüssel sind Zahlen in y,z,x-Ordnung (x, z bis ±2^20, y bis ±1023); `cells` sortiert nur die Zellen des einen Teilstücks.
- **Budget.** `step` wertet höchstens `budget` Zellen aus. `settle` arbeitet ohne Stückelung bis `max`.

## Aufrufe und Ergebnisse

```sh
node --test plan/glimmertal/tests/unit/2fw.test.mjs   # 17 Prüfungen, 17 bestanden (≈ 1,5 s)
node --test plan/glimmertal/tests/unit/               # 306 Prüfungen, 305 bestanden, 1 erwartet rot (0a, siehe offene Punkte)
```

Vorher am Basis-Commit: 289 Prüfungen, 289 bestanden. Hinzu kommen die 17 aus `2fw.test.mjs`.

Inhalt von `2fw.test.mjs` (Ersatzwelt mit `getBlock`/`inBounds`, echte Welt aus `world/chunks.js` mit `worldPlaces()` und `blockTable()`):

- ebener Auslauf (Raute mit Radius 7, 113 Zellen, Zelle 8 trocken), Gefälle mit drei Stufen, Fall über eine Simskante, zwei Quellen (Höchstes gewinnt, eine entfernt), Öffnen und Verschließen eines Pfropfens, Quelle entfernen (leere Teilstücke gemeldet und vergessen), Zurückgehen einer 9 × 9-Wanne hinter einem geschlossenen Zulauf, Stützen (Quelle trägt, Auslauf nicht, Glas trägt, unterste Weltzeile trägt nicht, nicht gemeldeter Wasserblock ist keine Quelle), Weltgrenze (Viertelraute in der Ecke, Quellen außerhalb ignoriert), `levelAt`/`near`/`cells` (Aufrufformen, Sortierung, Zuordnung zu Teilstücken), Budget und Speicher (jeder `step` ≤ `budget`, `settle(10)` bricht ab).
- **Gegenprobe** `reference`: unabhängige Gauß-Seidel-Rechnung über den ganzen Quader ab Null. Jede Einzelprüfung vergleicht dagegen.
- **Gemischte Reihenfolgen:** 6 Saaten × 25 Gruppen zufälliger Änderungen (Luft, Stein, Gras, Quelle setzen, Quelle entfernen) in zufälligem Gelände über 8 Teilstücke mit negativen Koordinaten. Änderungen gemischt, in Teilen und teils mitten in offener Arbeit gemeldet, Budgets 0 bis 200. Alle 5 Gruppen (30 Vergleiche): Stand gleich Gegenprobe, `hash` gleich frischem `createWater` (Quellen gemischt), gleich Quellen einzeln über `changed`, gleich nach `changed(null)`.
- **Echte Welt mit Hof:** Graben nördlich des Hofhauses (z −14), Quelle bei x −6 auf y 19, Stufe auf y 18, Pfropfen bei x 0 (Teilstückgrenze x −1 | 0). Sechs Läufe mit gemischter Bau- und Arbeitsreihenfolge: je ein `hash` für verschlossen, offen, wieder verschlossen (= verschlossen), frisch = nach und nach. Offen: `[8,7,6,5,8,7,6,5,4,3,2,1,0…]`, Auslauf endet nach 7 Zellen bei x 5, Wasser in Teilstück (−1,1,−1) 7 Zellen, (0,1,−1) 6 Zellen.
- **Mutationsprobe** (von Hand, nicht eingecheckt): Mit „nur anheben“ statt „neu bewerten“ fallen 9 Prüfungen, ohne das Nachreihen über geänderter Stütze fällt die Prüfung der gemischten Reihenfolgen.

## Messwerte: 60 Zellen langer Graben

Graben mit Gefälle (alle 7 Zellen eine Stufe tiefer), Quelle am Anfang: 60 Grabenzellen und 8 Zellen über den Kanten, zusammen 68 Wasserzellen. Je 25 Wiederholungen, Median. Node 26.13.1 auf diesem Rechner, unter Last durch acht parallele Pakete.

| Welt | Vorgang | Schritte bei `budget` 256 | Zellauswertungen | Median | Zellen je ms |
| --- | --- | --- | --- | --- | --- |
| Ersatzwelt | Anlegen (`createWater` bis Ruhe) | 1 | 249 | 0,232 ms | ≈ 1 100 |
| Ersatzwelt | Verschließen hinter der Quelle | 3 | 561 | 0,331 ms | ≈ 1 700 |
| Ersatzwelt | Öffnen | 1 | 249 | 0,152 ms | ≈ 1 600 |
| echte Welt | Anlegen | 1 | 249 | 0,077 ms | ≈ 3 200 |
| echte Welt | Verschließen | 3 | 561 | 0,166 ms | ≈ 3 400 |
| echte Welt | Öffnen | 1 | 249 | 0,078 ms | ≈ 3 200 |

„Zellen je ms“ sind Zellauswertungen je Millisekunde. Die Ersatzwelt ist langsamer, weil ihr `getBlock` Zeichenketten als Schlüssel nutzt. Schritte und Auswertungen sind fest, die Zeiten schwanken zwischen Läufen um etwa den Faktor 1,5. Verschließen braucht gut doppelt so viele Auswertungen wie Öffnen, weil der Auslauf Stufe um Stufe zurückgeht. Bei 256 Zellen je Bild ist ein solcher Graben nach höchstens 3 Bildern in Ruhe.

## Abweichungen vom Vertrag (alle rückwärtsverträglich)

1. **Zusätze:** `water.stats()` und `sourcesOf(…)`. Nicht im Vertrag, ändern nichts an den vertraglichen Aufrufen.
2. **`levelAt` nimmt auch ein Feld** `[x,y,z]`. Grund: 11.3 schreibt für `can.fill` `ctx.water.levelAt(pos) > 0`.
3. **`changed` nimmt auch `{ pos }`-Einträge**, damit die Sitzung die Änderungen einer Revision direkt weiterreichen kann.
4. **Quellen gelten nur, wenn gemeldet.** Ein `block.water`, der weder in `sources` stand noch über `changed` kam, ist ein Hindernis ohne Wasser. Sonst hinge das Ergebnis davon ab, ob die Arbeit den Block zufällig berührt. Umgekehrt zählt eine gemeldete Stelle nur, solange dort wirklich `block.water` steht.
5. **`cells` enthält die Quellen** (Stufe 8), weil 11.9 sagt: `render/mesh.js` zeichnet `block.water` nicht, alles Wasser kommt über `setWater`.
6. **`step().chunks`** nennt auch Teilstücke, die sich in `settle` oder in früheren Aufrufen geändert haben, und zwar nur das Teilstück der geänderten Zelle, nicht dessen Nachbarn.

## Offene Punkte für die Integration

- **`catalog/spiele.js`:** `'glimmer/sim/water.js'` in `parts` aufnehmen. Bis dahin ist `unit/0a.test.mjs` („parts nennt genau die ausgelieferten Dateien“) rot. Das ist der einzige rote Test.
- **Quellen beim Anlegen:** `createWater({ world, blocks, sources: sourcesOf({ world, places, edits: world.edits() }) })`, auf Gastgeberin und Gast gleich, danach `settle()`. Nach `world.setPlaces(...)` (Baumeister) entweder neu anlegen oder die betroffenen Zellen über `changed` melden. `changed(null)` prüft nur die schon bekannten Quellen neu und findet keine neuen.
- **Blockänderungen:** Nach jedem `world.applyChanges(edits)` `water.changed(edits)` aufrufen (auch für Bauen, Abbauen, Hacken, Hofbauplan-Patches aus 11.10). Ohne Meldung bleibt das Wasser stehen, bis eine benachbarte Meldung die Zelle neu bewerten lässt.
- **Darstellung:** Für jedes Teilstück aus `step().chunks` `renderer.setWater(c, water.cells(c))` aufrufen. Bei leerer Liste ist `null` oder `[]` Sache von R. Fallendes Wasser ist eine Zelle, unter der wieder Wasser steht (am Teilstückrand im Nachbarteilstück). Ein eigenes Kennzeichen liefert `cells` nicht.
- **Tagesabrechnung (F):** `ctx.water.settle()` vor `near` (11.3). Auf der Gastgeberin ist das dieselbe Instanz wie fürs Bild. Die dabei geänderten Teilstücke liefert der nächste `step`.
- **Bach des Hofs (B):** Seine `block.water`-Zellen erscheinen über `sourcesOf` aus dem Ort. Die Hofprüfung in `2fw.test.mjs` überschreibt ihren Grabenquader vollständig und hängt nicht am Inhalt des Hofs.

## Nicht geprüft

- Keine Browserprüfung: Das Paket hat nichts Sichtbares, ich habe keinen Testserver gestartet. Darstellung (`setWater`), Sitzung, Abgleich zweier Geräte, Speichern und Laden und Gastgeberwechsel prüft die Integration (`browser/2i-wasser.mjs`).
- Keine Prüfung mit den echten Nachbarpaketen (F, R, B, I). Ihre Schnittstellen sind nur über den Vertrag angenommen.
- Leistung in großen Becken oder an langen Bächen mit vielen Quellen: Gemessen ist nur der 60-Zellen-Graben. Verschließen kostet etwa das Achtfache der Wasserzellen an Auswertungen.
