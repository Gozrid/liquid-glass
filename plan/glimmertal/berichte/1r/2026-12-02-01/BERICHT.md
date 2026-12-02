# 1R · Grafik und Kameras · Lauf 2026-12-02-01

Basisstand `632239e` (Glimmertal Phase 1: Verträge und gemeinsame Bausteine), Branch `glimmer/1r`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/1r/`, Testserver `http://127.0.0.1:8004`. Vertrag: [technik.md 9.4](../../../technik.md), dazu 9.3, 9.5, 9.6, 9.8 und 8.5.

## Ergebnis

Prüftor bestanden. Himmel, Licht, Laterne, Figuren aus dem Aussehen, Gesten, neue Marken, Aufnahme, Figurenvorschau und ruckfreie Kameras sind geliefert. Alle bisherigen Prüfungen bleiben grün. Die erwartete Ausnahme ist die `parts`-Prüfung in `unit/0a.test.mjs`. `stage.js`, `play.js` und der Editor laufen unverändert mit den bisherigen Angaben.

| Prüfung | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/1r.test.mjs` | 14 von 14 |
| `node --test plan/glimmertal/tests/unit/` | 130 Tests, 129 bestanden. Es fällt nur `0a` „parts nennt genau die ausgelieferten Dateien“, weil `sky.js` und `figure.js` noch nicht im Katalog stehen (erwartet). |
| `node plan/glimmertal/tests/browser/1r.mjs` | 32 von 32, Konsole sauber ([protokoll.txt](protokoll.txt), [messwerte.json](messwerte.json)) |
| `node plan/glimmertal/tests/browser/0b-r.mjs` | 36 von 36 ([fremd-0b-r.txt](fremd-0b-r.txt)) |
| `node plan/glimmertal/tests/browser/0c-b.mjs` | 84 von 84 ([fremd-0c-b.txt](fremd-0c-b.txt)) |
| `node plan/glimmertal/tests/browser/0e.mjs` | 75 von 75, Koop über den Store ([fremd-0e.txt](fremd-0e.txt)) |

Aufrufe vom Wurzelverzeichnis der Arbeitskopie:

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8004 GLIMMER_PLAYWRIGHT=<Hauptstand>/plan/glimmertal/tests/node_modules/playwright
python3 -m http.server 8004 --bind 127.0.0.1 --directory "$PWD"     # im Hintergrund
node --test plan/glimmertal/tests/unit/
node plan/glimmertal/tests/browser/1r.mjs
node plan/glimmertal/tests/browser/0b-r.mjs
node plan/glimmertal/tests/browser/0c-b.mjs
node plan/glimmertal/tests/browser/0e.mjs
```

`1r.mjs` holt sich für den Zeitvergleich den Renderer des Basisstands mit `git show 632239e:…` nach `plan/glimmertal/.lokal/base-render/`. Dieser Ordner ist von Git ignoriert. Fehlt der Commit, entfällt nur der Vergleich. Die Berichtsordner, die die fremden Prüfungen angelegt haben, sind nicht eingebucht. Ihre Ausgabe liegt als `fremd-*.txt` hier.

## Geänderte und neue Dateien

| Datei | Inhalt |
| --- | --- |
| `glimmer/render/sky.js` **neu** | `skyAt(minute)`, `NIGHT_LIGHT = 0.4`, `SUNRISE = 330`, `SUNSET = 1230`. Rein. |
| `glimmer/render/figure.js` **neu** | `mountFigure(canvas, { look, slot }) → { setLook, setGesture, dispose }` |
| `glimmer/render/renderer.js` | Himmelsprogramm, Lichtformel mit Tönung, Punktlichtern und Leuchten, `lights`, Marken in drei Durchgängen, `capture`, `lightAt`, `MAX_LIGHTS` |
| `glimmer/render/actors.js` | Figuren aus `Look`, gehaltener Block, neun Gesten, `ghost`- und `beacon`-Marken, `beaconParts`. Die Zeichenschicht hat Umgebungslicht je Figur, Punktlichter und Durchsichtigkeit. |
| `glimmer/render/camera.js` | `aimFrom`, Option `converge`, ruckfreier Wechsel über `update(pose, raycast, dt)` |
| `glimmer/render/atlas.js` | Stil `lantern` (eigene Kachel), `glowOf(blocks)` |
| `plan/glimmertal/tests/unit/1r.test.mjs`, `browser/1r.mjs`, `browser/pages/1r.html` | Prüfungen dieses Pakets |

`mesh.js` und `mesh-worker.js` sind unverändert. Der Worker importiert weiter nur `./mesh.js`. `render/` importiert außerhalb von sich nur `../content/looks.js`, `../content/gestures.js` und `../content/blocks.js` (geprüft in `unit/1r.test.mjs`).

**Neue `parts`-Pfade für `catalog/spiele.js`:** `glimmer/render/sky.js`, `glimmer/render/figure.js`.

## Exporte

```text
render/sky.js       skyAt(minute) → { color, light, sun, moon, stars, zenith, tint, minute } · NIGHT_LIGHT · SUNRISE · SUNSET
render/renderer.js  createRenderer → { submitChunk, dropChunk, draw, capture, resize, stats, dispose, mode, meshOf, lightAt } · packMesh · MAX_LIGHTS
render/actors.js    actorParts · markParts · beaconParts · createBoxLayer · SLOT_STYLE · ANCHOR_COLORS
render/camera.js    createCamera · aimFrom · forward · right · EYE · MODES · perspective · viewMatrix · mul
render/atlas.js     buildAtlas · styleOf · glowOf · kindOf · KIND · TILE
render/figure.js    mountFigure
```

## Umsetzung im Einzelnen

- **Himmel.** Ein Tag hat Stützpunkte für Nacht (bis 04:45), Morgengrauen (05:30), Morgen (06:30), Tag (08:00 bis 17:30), Abend (19:10), Dämmerung (20:30) und Nacht (ab 21:40). Dazwischen wird glatt gemischt. Von Minute zu Minute ändert sich das Licht um höchstens 0,012 (geprüft). Die Sonne geht im Osten (+X) auf und im Westen unter, der Mond zieht nachts dieselbe Bahn etwas flacher. Um 06:00 ist `light` 0,74. Der Renderer zeichnet als erstes Dreieck des Bilds einen Verlauf vom Horizont (`color`, zugleich der Dunst) zum Zenit, dazu Sonnenscheibe mit Glühen, Mondscheibe mit Hof und funkelnde Sterne. Fehlen `zenith`, `sun`, `moon` und `stars`, wie in `stage.js`, leitet er einen sanften Verlauf aus `color` ab und zeichnet weder Sonne noch Mond noch Sterne.
- **Licht.** Eine Fläche bekommt das Größte aus vier Werten: Himmelslicht × `sky.light` × `sky.tint` (nachts kühl, morgens und abends warm), lokales Licht × warmes Weiß, Punktlichter × warmes Weiß und `minLight`. Lokales Licht `l = Wert/15` und Punktlicht `f = 1 − Abstand/Radius` wirken beide als `x·(2 − x)`. So leuchten eine gesetzte Laterne (14, −1 je Schritt) und ein gehaltenes Punktlicht mit Radius 14 nah fast voll und laufen weich aus. Punktlichter rechnet der Fragment-Shader, weil zusammengefasste Flächen groß sind. Sie haben eine schwache Richtungsabhängigkeit (0,7 bis 1). Es zählen die vier nächsten zur Kamera. Figuren erhalten Himmels- und lokales Licht aus dem Lichtfeld an Hüfte und Kopf (`lightAt`). Punktlichter wirken auch auf Figuren und Marken.
- **Laterne.** `styleOf` erkennt `lantern|latern|lamp` und alle Blöcke mit `light > 0`. Die Kachel hat einen dunklen Holzrahmen mit Kreuzstreben, dahinter warmes Licht. Das Packformat trägt im bisher freien Byte 5 das eigene Leuchten. Flächen mit Leuchten zeigen ihre Texturfarbe ohne Abdunklung.
- **Figuren.** Es gibt drei Körperformen (Rumpf, Arme, Beine, Schultern), acht Frisuren (kurz, Bob, lang, Zopf mit Band in der Oberteilfarbe, Locken, Dutt, Kappe in der Oberteilfarbe mit Schirm, Glatze) und fünf Oberteile (Hemd, Latzhose mit Latz, Trägern und Knöpfen, Pulli mit Bund und Kragen, Kleid mit Rock und Gürtel, Jacke mit offenem Vorderteil, Revers und Taschen). Die Augen haben die Farbe `eyes`. Mittel, kurz und Hemd ergeben genau die 15 Teile der Phase 0. Ohne `look` gilt `DEFAULT_LOOKS[slot]`, und die Farben weichen um weniger als 0,01 von `SLOT_STYLE` ab (geprüft). Unbekannte Werte fallen auf die Vorgabe zurück. `held` zeigt einen Block mit 0,24 Kantenlänge in der rechten Hand, der rechte Arm ist dabei leicht vorgestreckt. Ein leuchtender Block leuchtet.
- **Gesten.** Jede Geste wird in 0,3 s eingeblendet. Winken: Arm hoch, Hand schwingt. Herz: rosa Pixelherz über dem Kopf, das aufploppt und schwebt, Hände vor der Brust. Daumen hoch: Arm vor, Daumen nach oben. Komm her: Arm vor, Hand winkt auf und ab. Schau hier!: Arm zeigt auf `target`, dort erscheint ein Leuchtpunkt in der Oberteilfarbe, sichtbar durch Wände. Lachen: Kopf zurück und wippend, Augen zu Strichen, offener Mund. Sitzen: Körper unten, Beine vorgestreckt. Tanzen: Arme oben im Wechsel, Hüfte wiegt, kleine Sprünge, Drehen. Umarmen: Arme offen. Mit `with` und der Partnerin in `actors` drehen sich beide zueinander, die Arme schließen sich.
- **Marken.** `ghost` ist ein Würfel von 0,94 Kantenlänge in der Blockfarbe (Alpha 0,5 für eigene, 0,36 für fremde Vorschläge). Eigene haben einen weißen Kantenrahmen, fremde rosa Eckwinkel. `beacon` ist ein drehender Diamant mit weißem Kern, Hof und senkrechtem Strahl in der Farbe des Platzes. Er wird ohne Tiefentest zuletzt gezeichnet und wächst mit dem Abstand, damit er von weitem lesbar bleibt. Zielrahmen und Ankerfähnchen sind unverändert.
- **Zeichenfolge.** Himmel, undurchsichtige Teilstücke, Figuren und feste Marken, durchsichtige Teilstücke, durchscheinende Marken, Leuchtpunkte.
- **Aufnahme.** `capture()` hängt eine Aufnahme an das nächste `draw()`. Am Ende dieses Aufrufs wird die Zeichenfläche in eine 2D-Fläche kopiert (verkleinert auf `maxWidth`) und mit `toBlob('image/png')` ausgegeben. `dispose()` lehnt offene Aufnahmen ab.
- **Vorschau.** `mountFigure` legt einen eigenen WebGL-2-Kontext mit durchsichtigem Hintergrund an. Die Zeichenschicht stammt aus `actors.js`, die Figur dreht sich mit 0,5 rad/s, darunter liegt ein weicher Schatten. Kurze Gesten wiederholen sich in Schleife. Die Größe folgt der CSS-Größe. Nach einem Kontextverlust stellt sich die Vorschau selbst wieder her. `dispose()` löscht alle GPU-Objekte. Den Kontext selbst verwirft die Vorschau nicht, damit die Zeichenfläche wiederverwendbar bleibt.
- **Kameras.** `update(pose, raycast, dt)`: Mit `dt` gleitet ein Wechsel der Art in 0,3 s vom alten zum neuen Versatz zum Kopf. Die Kamera folgt dabei der laufenden Figur. Das Zurückgleiten nach dem Heranrücken hängt dann nicht mehr von der Bildrate ab. Ohne `dt` wechselt sie sofort wie in 0B-R. Mit `converge: true` blickt die Schulterkamera auf den Punkt, den der Strahl vom Auge der Figur trifft. Fehlt ein Treffer, blickt sie 24 Blöcke voraus. Dann liegt in beiden Arten derselbe Zielblock unter dem Fadenkreuz.
- **Kontextverlust.** Block-, Himmels- und Figurenprogramm sowie die Textur werden neu angelegt, und das Bild ist danach pixelgleich (Abweichung 0,00 %).

## Messwerte

Rechner: Apple M4 Pro, Chromium über ANGLE/Metal, headless. Die Werte stehen in [messwerte.json](messwerte.json).

**Lichtprobe** (Helligkeit 0–255, Mittel über 9 × 9 Pixel):

| Szene | Messpunkt | Wert |
| --- | --- | --- |
| Nachtweg 00:00 | Steinweg / Wiese | 38,7 (33, 39, 52) / 42,4 (24, 49, 31), Farbabstand 24,9, 11 Blöcke voraus 24,4 |
| Nachtweg 12:00 | Steinweg / Wiese | 124 / 137 (rund 3,2-mal heller) |
| Höhle, nur `minLight` | Boden / Wand / Biegung (10,5 Blöcke) | 19,9 / 16,8 / 14,1 |
| Höhle, Figurenlicht 4,5/0,3 | Boden / Wand / Biegung | 20,7 / 18,4 / 14,1 |
| Höhle, Punktlicht 14/1 | Boden / Wand / Biegung | 90,3 / 78,2 / 35,4 |
| Höhle, gesetzte Laterne (14) | Boden / Wand / Biegung (lokal 4 im Feld) | 97,2 / 77,2 / 23,4 |

**Kameras:** Wandziel `[-1,3,-6]`. Ich-Sicht und Schulterkamera mit `converge` liegen 0,00 px neben der Bildmitte, dort ist Holz zu sehen. Ohne `converge`, wie heute in `play.js`, landet der Augenstrahl 25,7 px neben der Mitte.

**Figuren:** Zwei verschieden gestaltete Figuren unterscheiden sich in 75 % der Figurenpixel, nah wie aus zehn Blöcken. Anteil der Figurenpixel, die sich gegenüber der Grundhaltung ändern: Winken 6 %, Herz 10 %, Daumen 4 %, Komm her 5 %, Zeigen 4 %, Lachen 12 %, Sitzen 29 %, Tanzen 21 %, Umarmen 12 %.

**Zeichenzeit vorher und nachher, gleiche Szene.** Hügelgelände aus 0B-R mit 432 Teilstücken und rund 100 000 Dreiecken, zwei Figuren und Zielrahmen. Die Kamera kreist, gemessen sind 130 Bilder nach dem Laden. „mit GPU“ wartet nach `draw()` mit `readPixels(1 px)` auf das fertige Bild.

| Renderer und Angaben | `draw()` CPU ⌀ / p95 | mit GPU ⌀ / p95 | Dreiecke |
| --- | --- | --- | --- |
| Basisstand `632239e` | 0,42 / 0,80 ms | 3,66 / 5,0 ms | 100 082 |
| 1R, bisherige Angaben | 0,61 / 1,10 ms | 4,45 / 6,5 ms | 100 083 (+1 Himmel) |
| 1R, alle neuen Angaben (Nachthimmel, 5 Lichter → 4, Looks, Laternen in der Hand, Tanzen und Zeigen, 2 Vorschläge, Leuchtpunkt) | 0,79 / 1,30 ms | 4,91 / 6,7 ms | 101 079 |
| Basisstand, Wiederholung | 0,40 / 0,90 ms | 3,55 / 5,5 ms | 100 082 |

Bei geringerer Last auf dem Rechner (ein früherer Lauf, als noch keine anderen Paketprüfungen liefen) ergaben sich 0,23 / 0,27 / 0,33 ms CPU und 2,11 / 2,19 / 2,19 ms mit GPU. Pro Bild kommen ein Vollbilddreieck für den Himmel hinzu, die Punktlichtschleife im Fragment-Shader (höchstens vier Lichter) und etwa 15 bis 40 Quader je Figur. Die Arbeit wächst weiter nur mit der Zahl der Teilstücke, Figuren und Marken. 0B-R misst danach 0,22 ms `draw()` (Grenze 4 ms). Für das Lichtfeld behält der Renderer je Teilstück 5,8 KB mehr im Hauptspeicher, bei 432 Teilstücken 4,6 statt 2,2 MiB `cpuBytes`.

## Bilder

| Datei | Inhalt |
| --- | --- |
| [1-nachtweg.jpg](1-nachtweg.jpg) | Steinweg über die Wiese um Mitternacht, ohne Licht, Sternenhimmel, Figur auf Platz 2 |
| [2-hoehle-ohne.jpg](2-hoehle-ohne.jpg) | Gang bei Himmelslicht 0 mit dem schwachen Figurenlicht: Boden und Wände nah erkennbar, die Ferne dunkel |
| [3-hoehle-punktlicht.jpg](3-hoehle-punktlicht.jpg) | dasselbe mit Punktlicht 14/1 an der Figur |
| [4-hoehle-laterne.jpg](4-hoehle-laterne.jpg) | dasselbe mit Laterne in der Wandnische (leuchtende Kachel unten rechts), die Biegung ist sichtbar |
| [5-kamera-schulter.jpg](5-kamera-schulter.jpg) | Schulterkamera mit `converge` um 19:00 mit Abendhimmel und Sonne, Fadenkreuz eingeblendet, Zielrahmen um den Holzblock |
| [6-figuren.jpg](6-figuren.jpg) | acht Figuren: alle Frisuren, drei Körperformen, fünf Oberteile, Planke und Laterne in der Hand |
| [7-gesten.jpg](7-gesten.jpg) | Winken, Herz, Daumen, Komm her, Zeigen mit Leuchtpunkt, Lachen, Sitzen, Tanzen, Umarmung zu zweit |
| [8-marken.jpg](8-marken.jpg) | Dämmerung: eigener Vorschlag (Planke, weiß gerahmt), fremder (Laterne, rosa Eckwinkel), zwei Leuchtpunkte hinter der Wand |

## Vertragsänderungen

Alle Änderungen sind rückwärtsverträglich und nur ergänzend. Keine bisherige Signatur ändert ihre Bedeutung.

1. **Kamera: `converge` und `aimFrom`.** Signatur `createCamera({ mode, …, converge = false, focus = 24, blend = 0.3 })` und `aimFrom(pose, raycast, reach = 5) → { origin, direction, hit }`.
   Beispiel: `const camera = createCamera({ mode, converge: true })`. Danach in `play.js` `const { hit } = aimFrom({ pos: me.pos, yaw: look.yaw, pitch: look.pitch }, stage.raycast, config.reach)` an Stelle des Kamerastrahl-Umwegs in `aim()`. `canPlace` und die Reichweite von `adjacent` bleiben wie bisher.
   Anlass: 9.4 verlangt, dass beide Arten denselben Zielblock treffen. `play.js` zielt heute in der Schulterkamera vom Auge zu dem Punkt, den der *parallel versetzte* Kamerastrahl trifft. Der Zielblock hängt also von der Art ab, und im Bild liegt der Rahmen bis zu einem Block neben dem Fadenkreuz (siehe das 0E-Bild „2-hof-gast“ des Basisstands). Mit `converge` liegt unter dem Fadenkreuz genau der Block auf dem Augenstrahl, in beiden Arten derselbe. Weil `play.js` und `stage.js` der Integration gehören, ist `converge` vorerst aus. Ohne die Änderung an `play.js` würde der Rahmen sonst neben dem Fadenkreuz liegen. Beides muss gleichzeitig umgestellt werden. Betroffen: I (`stage.js`, `play.js`), B (Rundgang im Editor, gleicher `aim`-Umweg).
2. **Kamera: `update(pose, raycast, dt)`.** Beispiel in `stage.look`: `camera.update(pose, ray, dt)` mit dem Zeitraum seit dem letzten Bild in Sekunden. Ohne `dt` wechselt die Kamera sofort, wie in 0B-R, sonst würde `unit/0b-r.test.mjs` brechen. Anlass: ruckfreier Wechsel nach 9.4. Betroffen: I (`stage.js`), B.
3. **Ergänzungen ohne Pflicht.** Rein ergänzend: `skyAt` liefert zusätzlich `zenith`, `tint` und `minute`, dazu kommen die Exporte `SUNRISE` und `SUNSET`. Neu sind außerdem `renderer.lightAt(x, y, z) → { sky, local }`, `markParts(mark, { blocks, time, eye })` mit wahlfreiem zweitem Parameter, `beaconParts`, `glowOf` und `packMesh(…, glow?)`. Im Packformat trägt Byte 5 das Leuchten.
4. **Auslegung der Helligkeitsformel.** Drei Punkte gehen über den Wortlaut von 9.4 hinaus. `minLight` gilt voll bis 8 Blöcke vor der Kamera und sinkt bis 30 Blöcke auf 55 %, damit „in der Tiefe nur die unmittelbare Umgebung sichtbar“ wird. Lokales Licht und Punktlicht laufen über `x·(2 − x)` statt linear, damit eine Laterne die Biegung in zehn Schritten erkennbar macht: Wert 4 ergibt 0,46 statt 0,27. Der Dunst nimmt auf Flächen ohne Himmels-, lokales und eigenes Licht 15 % der Himmelsfarbe an, damit ferne Höhlenwände dunkel bleiben und nicht himmelblau werden. Himmelslicht bleibt linear, damit die Ecken-Verdeckung im Freien wie bisher aussieht.

## Anschluss: was Sitzung und Partie übergeben müssen

- **`stage.js`.** `draw` reicht `lights` an `renderer.draw` weiter, das fehlt heute. `look(pose)` ruft `camera.update(pose, ray, dt)` auf. Die Kamera entsteht mit `createCamera({ mode, converge: true })`.
- **`play.js`.** Diese Angaben kommen hinzu:
  - `sky: skyAt(timeOf(tick).minute)`.
  - `lights`: an der eigenen Figur `{ pos: [x, y + 1.2, z], radius: 4.5, strength: 0.3 }`, je Figur mit leuchtendem Block in der Hand `{ pos: Hand, radius: BlockDef.light, strength: 1 }`.
  - Je Figur in `actors`: `look` aus `records.look[id]`, `held`, und `gesture` mit `age = (tick − record.tick) / 20`, solange `gestureActive(record, tick, pos)` gilt. Dazu `target` und `with` aus dem Datensatz. Die Partnerin einer Umarmung muss in `actors` stehen, auch die eigene Figur in der Ich-Sicht. Sonst bleibt nur das Angebot mit offenen Armen sichtbar.
  - `marks`: `ghost` mit `mine = record.by === actorId` und `beacon` am `target` einer `look`-Geste der anderen Figur. Den Leuchtpunkt einer zeigenden Figur zeichnet der Renderer schon selbst aus ihrer Geste. Eine zusätzliche `beacon`-Marke braucht es nur für Ziele ohne gezeichnete Figur.
  - Zielen: `aimFrom` (siehe Vertragsänderung 1).
- **Foto (1U).** `renderer.capture({ maxWidth })` vor dem nächsten `draw` aufrufen. Das Versprechen löst nach diesem Bild auf.
- **Figuren-Editor (1U).** `figure = (canvas, opts) => mountFigure(canvas, opts)`. `setGesture` ist eine Zugabe für eine spätere Gestenvorschau.
- **`catalog/spiele.js`.** Die `parts` um `glimmer/render/sky.js` und `glimmer/render/figure.js` ergänzen.

## Offene Punkte

- **Abgleich mit 1W.** Das echte Lichtfeld aus 1W ist noch nicht angeschlossen. Die Prüfszenen erzeugen ihr Licht selbst: Himmelslicht spaltenweise, lokales Licht als Ausbreitung mit −1 je Schritt wie in 9.3. Mit dem Himmelslicht von 1W, das seitlich in Eingänge fällt, sind Höhleneingänge und Hausinneres weicher. Die Lichtprobe im Hof und im Probestollen wiederholt die Integration mit dem echten Lichtfeld.
- **Fremde Prüfungen.** Keine fremde Prüfung weicht wegen des neuen Aussehens ab. Der Verlauf über `color` liegt im 0B-R-Bild unter 13 Farbstufen vom bisherigen Himmel, die Himmelsprobe dort bleibt grün.
- **Ich-Sicht nahe an Wänden.** Die Schulterkamera rückt vor Wänden bis 0,2 Blöcke an die Schulter heran. Dabei kann der Kopf der eigenen Figur Teile des Bilds verdecken. Ein Ausblenden der eigenen Figur bei sehr kurzem Abstand wäre eine Aufgabe für `play.js`, das die eigene Figur kennt.
- **iPad.** Die Zeichenzeit auf dem iPad Air ist noch nicht gemessen. Der Fragment-Shader rechnet je Pixel höchstens vier Lichter.
