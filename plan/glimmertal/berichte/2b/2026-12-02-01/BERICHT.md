# 2B · Hofbauplan · Lauf 2026-12-02-01

Paket 2B aus [phase-2/2b.md](../../../auftraege/phase-2/2b.md), Vertrag [technik.md 11.7](../../../technik.md) (dazu 8.8, 8.9, 11.1, 11.11–11.13). Arbeitskopie `plan/glimmertal/.lokal/worktrees/2b`, Branch `glimmer/2b`, Testserver `http://127.0.0.1:8007`.

## Basisstand

Basis-Commit `07f567d` (Glimmertal Phase 2: Korrekturen aus dem Prüftor der Hofprobe übernehmen). Node v26.13.1, Playwright aus `plan/glimmertal/tests/node_modules` des Hauptstands, Chromium kopflos und stumm, acht Pakete liefen gleichzeitig.

## Geänderte und neue Dateien

| Datei | Art |
| --- | --- |
| `assets/js/os/store/apps/glimmer/content/places/weidenhang.js` | Hof Fassung 2, neuer Export `HOF_PATCHES` |
| `assets/js/os/store/apps/glimmer/builder/draft.js` | neu `boxOf`, `boxCells`, `inBox`, `moveChange`, Methode `draft.anchors()` |
| `assets/js/os/store/apps/glimmer/builder/editor.js` | Flächenauswahl und Versetzen, Palette nach 11.7 in Seiten |
| `plan/glimmertal/tests/fixtures/places/weidenhang-v1.json` | neu: Fassung 1 als Prüfdatei (680 Zellen, 5 Anker, eine Zeile je Zelle) |
| `plan/glimmertal/tests/unit/2b.test.mjs` | neu: 15 Prüfungen |
| `plan/glimmertal/tests/browser/2b.mjs` | neu: Prüftor im Browser (Editor und Abnahme im Store, 85 Prüfungen) |
| `plan/glimmertal/tests/unit/0c-b.test.mjs` | angepasst, siehe Abweichungen |
| `plan/glimmertal/tests/unit/1w.test.mjs` | angepasst, siehe Abweichungen |
| `plan/glimmertal/tests/browser/0c-b.mjs` | angepasst, siehe Abweichungen |
| `plan/glimmertal/berichte/2b/2026-12-02-01/` | dieser Bericht, Protokoll und Fotos von `2b.mjs`, Protokolle von 0c-b, 1i-licht und 1k |

Es gibt keinen neuen `parts`-Pfad, alle drei ausgelieferten Dateien gab es schon. `place-format.js` bleibt unverändert.

## Signaturen

```text
content/places/weidenhang.js
  default            PlaceV1 { format:1, id:'weidenhang', size:[48,24,48], palette (25), cells (1271), anchors (10) }, eingefroren
  WEIDENHANG_ORIGIN  [-16,19,-16]  (unverändert)
  HOF_PATCHES        [{ id:'hof-2', cells:[{ pos:[x,y,z] (Welt), from: blockId, to: blockId }…] }]  105 Zellen, nach y,z,x

builder/draft.js
  boxOf(a, b = a) → { min, max }        lokal, beide Ecken eingeschlossen
  boxCells(box) → Zahl · inBox(box, pos) → boolean
  moveChange(draft, box, offset) → { cells:[{ pos, blockId|null }…], anchors:[{ id, kind, pos }…] }
      für draft.apply, ein Schritt im Verlauf; Ziel = Inhalt der Quelle (auch „keine Zelle“), unbedeckte Quelle → null,
      Anker im Quader wandern mit; Offset 0 → leere Änderung; PlaceError field 'box'|'offset', reason 'bad_change'|'out_of_size'
  draft.anchors() → [{ id, kind, pos }…]  Kopien, nach ID

builder/editor.js
  mountEditor(root, opts) wie 8.9 · REACH · FLY_SPEED · EDITOR_MODES · ANCHOR_NAMES (unverändert)
  PAGE_SIZE = 9
  SELECT_KEYS = { tool:'KeyF', cornerA:'KeyQ', cornerB:'KeyE', top:'KeyH', clear:'KeyX', move:'Enter, NumpadEnter',
                  fwd:'KeyI', back:'KeyK', left:'KeyJ', right:'KeyL', up:'KeyU', down:'KeyO', page:'KeyN' }
  editorPalette(blocks) → [blockId…]   abbaubar oder block.water, ohne Luft, in Tabellenfolge (30 Blöcke, 4 Seiten)
  debug neu: pick (wechselt die Seite), selected, page, setPage, tool, setTool, corner, toTop, nudge, moveSelection,
             clearSelection, selection() → { tool, a, b, box, shift }, selMarks()
```

Bedienung im Baumeister: Werkzeug „Auswahl“ (Knopf oder F). Abbauen (Linksklick, Touch „Abbauen“, Q, „Ecke 1“) setzt Ecke 1, Setzen (Rechtsklick, Touch „Setzen“, E, „Ecke 2“) Ecke 2 am Zielblock. „Bis oben“ (H) hebt die Auswahl bis zum höchsten Block über ihrer Grundfläche. Die Vorschau schiebt sich mit den Pfeilen der Auswahlleiste oder I J K L (waagrecht, bezogen auf die Blickrichtung) und U/O (hoch/runter). „Versetzen“ (Eingabetaste) versetzt die Zellen samt Ankern als einen Schritt, die Auswahl wandert mit. X oder „Aufheben“ verwirft die Auswahl. Marken: Ecken der Auswahl weiß (`hit`), Ecken des Ziels gelb (`adjacent`), Anker im Ziel als `anchor`. Die Palette zeigt neun Blöcke je Seite, umgeblättert wird mit „‹ ›“ oder N. Die Tasten lauschen an der Spielfläche (`el`), nicht an `window`.

## Hof Fassung 2

Die Teile von Fassung 1 stehen im Code wörtlich und Zelle für Zelle. Danach fügt Fassung 2 in Weltkoordinaten hinzu (Boden y 19, Standhöhe y 20):

- **Haus innen:** Betten bei (-5,20,-11) und (-5,20,-9), dazwischen ein Nachttisch, Kochherd bei (1,20,-11), Esstisch bei (0,20,-9…-8).
- **Versandkiste** bei (-4,20,-5), zwei Schritte neben dem Wegbeginn.
- **Werkbank** bei (3,20,-11) unter einem Vordach aus `block.roof` auf Stämmen.
- **Stall und Weide:** Zaun x 8…18, z -16…-6, Tor bei (13,·,-6). Stall mit Ziegelsockel, Plankenwänden, zwei Glasfenstern und Strohdach. Laterne bei (18,22,-13), Trog bei (13,20,-11), im Umkreis 4 frei. Heu an der Außenseite.
- **Bach:** 54 Quellen `block.water` auf y 19, Lauf von x -16 nach Osten (z 12…15) in einen Teich (x -2…3, z 16…19). Ufer aus Erde, Sand, Kies und Gras, zwei Bruchsteine an der Grabenstelle, Quellfelsen, Teichlaterne bei (4,21,16), Steg aus Planken bei x -5.
- **Grabenstelle:** x -10, z 11…6, ebenes Gras. Ein Graben aus sechs Zellen erreicht das Beet. Die Prüfung `flow()` nach 11.4 ergibt die Stufen 2…7 und `near` für die Beetreihen.
- **Steinbruch:** Felsnase x -16…-10, z -16…-12, sechs Zellen `ore_copper`, alle frei liegend.
- **Bäume:** drei, bei (-6,·,7), (-14,·,18) und (6,·,18).
- **Kieswege:** x -3, z 2…9 zum Steg und z -5, x -1…13 zum Weidetor.

Neue Blöcke aus 11.1: `block.roof`, `block.glass`, `block.brick`, `block.thatch`. Zellenzahl je Block: stone 358, plank 220, leaves 162, air 148, thatch 91, water 54, grass 44, gravel 41, log 34, fence 23, roof 20, dirt 15, cobble 13, sand 13, brick 13, ore_copper 6, hay 3, table 3, bed 2, glass 2, lantern 2, crate 1, stove 1, trough 1, workbench 1.

**Anker** (lokal, alle neuen als Art `path`, nach ID sortiert): `bed.1` [12,1,5], `bed.2` [12,1,7], `brook` [7,1,27], `crate` [12,1,12], `trough` [29,1,6]. Dazu unverändert `door` [14,1,10], `path.end` [31,1,17], `path.start` [14,1,11], `spawn.1` [13,1,13], `spawn.2` [15,1,13]. Jeder Anker liegt auf festem Grund mit zwei freien Zellen darüber und ist vom Startplatz aus zu Fuß erreichbar (BFS in `2b.test`).

**HOF_PATCHES** `hof-2`, 105 Zellen: grass→water 54, grass→dirt 15, grass→sand 13, grass→cobble 7, grass→gravel 7, air→stone 8 (Quellfelsen), air→grass 1 (Grasdecke des Quellfelsens). `from` ist der Block der Welt mit Fassung 1, geprüft mit vier Startwerten. Die Liste umfasst genau den Bach samt Bett und Ufern. Steg und Teichlaterne gehören nicht dazu. Mit `world.applyChanges` angewandt, gleicht eine Welt mit Fassung 1 an allen 105 Stellen einer neuen Welt.

**Freiräume:** Über dem Probestollen steht keine neue Zelle. An den Messpunkten und Wegen der Lichtprobe 1I sowie auf den Wegen von 1K (DOWN, TO_BEET, Beetplätze) stehen die Zellen von y 20 bis 22 wie in Fassung 1, und y 19 ist fest. Beide Laternen liegen mehr als 14 Schritte von Hofweg und Messpunkten entfernt, `local` ist dort 0. Die Fixpunkte von 0c-b und der Rundgang bleiben frei.

## Aufrufe und Ergebnisse

Alle Aufrufe laufen aus der Arbeitskopie. Browserprüfungen laufen mit `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8007 GLIMMER_PLAYWRIGHT=<Hauptstand>/plan/glimmertal/tests/node_modules/playwright`, nacheinander.

| Prüfung | Aufruf | Ergebnis |
| --- | --- | --- |
| 2B allein | `node --test plan/glimmertal/tests/unit/2b.test.mjs` | 15 von 15 |
| alle reinen Prüfungen | `node --test plan/glimmertal/tests/unit/` | 304 von 304 |
| 2B im Browser | `node plan/glimmertal/tests/browser/2b.mjs` | 85 von 85, Konsole ohne Unerwartetes ([protokoll.txt](protokoll.txt)) |
| Baumeister 0C-B | `node plan/glimmertal/tests/browser/0c-b.mjs` | 84 von 84 ([0c-b-protokoll.txt](0c-b-protokoll.txt)) |
| Lichtprobe | `node plan/glimmertal/tests/browser/1i-licht.mjs` | 79 von 79 ([1i-licht-protokoll.txt](1i-licht-protokoll.txt)) |
| Hofprobe | `node plan/glimmertal/tests/browser/1k.mjs` | 70 von 71, zweimal gleich ([1k-protokoll.txt](1k-protokoll.txt)), siehe unten |

**1K, „Codes getauscht (Präfix GLIM3-)“:** Die Prüfung liest das Einladungsfeld sofort, wenn die Lobby erscheint. Der Code steht aber erst etwa 300 ms später darin. Die Verbindung selbst kommt zustande, und alle übrigen 70 Prüfungen laufen grün, auch alle Wege durch den Hof bis ins Beet. Gegenprobe mit einem Messskript: Mit dem Hof aus dem Basisstand (`weidenhang.js` aus `07f567d`, vorübergehend eingesetzt) erscheint der Code genauso nach 311–313 ms. Mit Fassung 2 sind es 294 ms. Der Fehlschlag liegt also am Zeitpunkt in `1k.mjs`, nicht am Hof. Die Prüfung habe ich nicht geändert, weil sie nicht zu meinen Dateien gehört.

**`2b.mjs` im Einzelnen:**
- E1: Palette mit 30 Blöcken in 4 Seiten, ohne soil, soil_sown und seeds, mit Wasser. Die Taste N blättert.
- E2 (Tastatur): Auswahl mit F, Q, E und H ergibt einen Quader 11×10×9. Mit I I wandert die Vorschau zwei Blöcke nach Norden, die Vorschau zeigt Ecken und Anker. Die Eingabetaste versetzt, Strg+Z nimmt alles in einem Schritt zurück, Umschalt+Strg+Z wiederholt. Ein Ziel außerhalb des Orts wird abgelehnt. X hebt die Auswahl auf.
- E3 (Maus): Werkzeugknopf, Linksklick setzt Ecke 1, Rechtsklick Ecke 2. Dann Leiste „Bis oben“, „vor“ und „Versetzen“, Zurücknehmen und Wiederholen über die Leiste. „Testwelt“ übergibt die versetzte Tür.
- E4 (Touch über CDP): Touch-Flächen „Abbauen“ und „Setzen“ als Ecken, Knöpfe der Leiste, Touch-Flächen „Zurücknehmen“ und „Wiederholen“. Die Auswahlleiste verdeckt keine Touch-Fläche, alle Knöpfe sind mindestens 44 px groß.
- K1–K4 (zwei Profile, Store): Die Musterwelt `world-v1` aus der Datei bleibt im Koop Fassung 1 (680 Zellen, 5 Anker, gleicher Fingerabdruck, kein Wasser, kein Bett). Eine neue Welt hat den vollen Hof, und beide Geräte sehen Bach, Möbel, Trog, Erz und 10 Anker. Beide Laternen leuchten (local 13), und die Fotos zeigen Tag und Nacht. Im Baumeister der App wird das Haus samt Ankern versetzt, gesichert und als Testwelt geöffnet. B tritt bei, und beide sehen das Haus und die Anker zwei Blöcke weiter nördlich. Danach steht die Musterwelt weiter unverändert in der Liste.

Fotos in diesem Ordner: `k2-tag-*` und `k2-nacht-*` (Spiel, vier Richtungen vom Startplatz), `k3-baumeister-*` (Überblick vor dem Versetzen, Vorschau, nachher), `k3-testwelt-*`, `e2-*`, `e3-*`, `e4-*`. Durchgesehen: Bach mit Ufern und Teich, Steg, Stall mit Strohdach und Laterne, Steinbruch, drei Bäume. Nachts leuchten Stall- und Teichlaterne, der Hofweg bleibt dunkel.

## Abweichungen mit Begründung

1. **Bett des Bachs:** Das Wasser liegt auf y 19, der Lage, die der Ursprung als lokal y 0 festlegt. Das Bett ist der Stein des Plateaus auf y 18. Eine eigene Bettzelle aus Kies oder Stein unter y 19 lässt der Ursprung nicht zu. Fest und dicht ist das Bett trotzdem, `2b.test` prüft jede Wasserzelle.
2. **Versandkiste** bei (-4,20,-5) statt direkt neben der Tür: Bei (-3,·,-5) läge sie im Rundgang von 0c-b (vom Startplatz bis an die Hauswand).
3. **Ein Werkzeug mehr: „Bis oben“ (H).** Ecken setzt man auf Blöcke, die man anvisieren kann. Ein Haus mit Satteldach hat aber keinen Block an der oberen Ecke des umgebenden Quaders. „Bis oben“ macht aus einer Auswahl am Boden den ganzen Bau. Das ist rückwärtsverträglich, nichts wurde entfernt.
4. **Bestehende Prüfungen, so weit wie nötig geändert:**
   - `unit/1w.test.mjs`: Der Innenraum des Hauses war als „nur Luft“ geprüft. Jetzt werden Bett, Tisch und Kochherd auf y 20 übersprungen (`FURNITURE`), sonst bleibt die Prüfung gleich.
   - `unit/0c-b.test.mjs`: Die Prüfungen des Datenmodells nutzen jetzt die Prüfdatei `weidenhang-v1.json`. Die Testpalette dort kennt nur vier Blöcke. Die Hofprüfungen laufen mit Fassung 2 und der echten Blocktabelle: Größe ≤ [48,24,48], zehn Anker, Weg endet am Rand von Fassung 1 (x 31).
   - `browser/0c-b.mjs`: Erwartet jetzt zehn Ankermarken und die erste Palettenseite nach 11.7.
5. **Werkzeug „Ersetzen“** aus 8.9 ist nicht Teil von 11.7 und wurde nicht geliefert.

## Offene Punkte für die Integration

- **Ältere Welten (Paket P bzw. Integration):** `HOF_PATCHES` liefert den Bach als Zellenliste mit `from`. Die neuen Anker (`bed.1`, `bed.2`, `crate`, `trough`, `brook`) bekommt eine gespeicherte Welt der Fassung 1 darüber nicht, weil ihr Ort im Spielstand steht. Wer Anker braucht, liest sie aus `PLACES.weidenhang` (Fassung 2) oder ersetzt den Ort beim Heben. Gemeint ist `world.setPlaces` oder der Ort im Checkpoint. Die Musterwelt bleibt bis dahin Fassung 1, und `2b.mjs` prüft genau das.
- **Graben (2I/Wasser):** Die Grabenstelle liegt bei x -10, z 11…6. Wasser aus dem Bach bei (-10,19,12) erreicht über sechs Grabenzellen die Beetkante bei z 5.
- **`1k.mjs`:** Das Einladungsfeld wird zu früh gelesen. Abhilfe in `1k.mjs` Zeile 209: vor dem Lesen `await A.page.waitForFunction((s) => /=\s*$/.test(document.querySelector(s)?.value || ''), area('invite'))`.
- **Tasten im Editor:** F, Q, E, H, X, I, J, K, L, U, O, N und die Eingabetaste wirken nur im Baumeister. `input.js` belegt sie dort nicht. Für eine spätere Übersicht der Tasten steht die Liste in `SELECT_KEYS`.

## Nicht geprüft

- Echte Touch-Geräte und echter Zeigerfang mit Maus: geprüft wurde nur mit CDP-Touch-Ereignissen und Mausklicks im kopflosen Chromium. Der erste Linksklick fängt dort den Zeiger, erst der zweite setzt die Ecke, so wie im Spiel.
- Ein Upgrade gespeicherter Welten mit `HOF_PATCHES` in der App (das gehört zu P). Geprüft ist nur in Node mit `world.applyChanges`.
- Leistung des größeren Orts (1271 statt 680 Zellen) auf schwachen Geräten. Eigene Messungen gibt es nicht. Unter Last mit acht parallelen Paketen liefen 1i-licht und 1k ohne Zeitfehler durch, 1k in 167 s.
