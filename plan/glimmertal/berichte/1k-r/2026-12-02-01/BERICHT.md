# 1K-R · Darstellung der Hofprobe · Lauf 2026-12-02-01

Basisstand `5ba56cb` (Glimmertal 1K: gemeinsame Bausteine der Hofprobe), Branch `glimmer/1k-r`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/1k-r/`, Testserver `http://127.0.0.1:8006`. Vertrag: [technik.md 10.6](../../../technik.md), dazu 10.1, 10.8 „R“, 9.4 mit den Ergänzungen aus 1R und 8.5.

## Ergebnis

Das Prüftor ist bestanden. Geliefert sind die drei Stile `soil`, `sown` und `seeds`, `styleOf` mit `def.style`, der Glimmerfaden als Lichtband mit Arm und Glanz am Ziel (auch bei `hidden`), die Marken `lit` und `goal` und der Beutel für Gegenstände aus `ITEMS`. Bisherige Aufrufer sehen pixelgleich dasselbe Bild wie mit dem Basisstand.

`browser/0e.mjs` scheitert in dieser Umgebung beim Verbinden der beiden Profile. Das passiert genauso mit den unveränderten Render-Dateien des Basisstands, siehe „Offene Punkte“.

| Prüfung | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/1k-r.test.mjs` | 8 von 8 ([unit-1k-r.txt](unit-1k-r.txt)) |
| `node --test plan/glimmertal/tests/unit/` | 240 von 240: die bisherigen 232 und 8 neue, keine erwarteten Fehlschläge ([unit-alle.txt](unit-alle.txt)) |
| `node plan/glimmertal/tests/browser/1k-r.mjs` | 30 von 30, Konsole sauber ([protokoll.txt](protokoll.txt), [messwerte.json](messwerte.json)) |
| `node plan/glimmertal/tests/browser/1r.mjs` | 33 von 33 ([fremd-1r.txt](fremd-1r.txt)) |
| `node plan/glimmertal/tests/browser/0b-r.mjs` | 36 von 36 ([fremd-0b-r.txt](fremd-0b-r.txt)) |
| `node plan/glimmertal/tests/browser/0c-b.mjs` | 84 von 84 ([fremd-0c-b.txt](fremd-0c-b.txt)) |
| `node plan/glimmertal/tests/browser/0e.mjs` | **5 bestanden, 3 fehlgeschlagen**, in zwei Läufen gleich ([fremd-0e.txt](fremd-0e.txt), [fremd-0e-wiederholung.txt](fremd-0e-wiederholung.txt)). Mit den drei Render-Dateien aus `5ba56cb` derselbe Fehler ([fremd-0e-basisstand.txt](fremd-0e-basisstand.txt)). |

Aufrufe vom Wurzelverzeichnis der Arbeitskopie:

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8006 GLIMMER_PLAYWRIGHT=<Hauptstand>/plan/glimmertal/tests/node_modules/playwright
python3 -m http.server 8006 --bind 127.0.0.1 --directory "$PWD"     # im Hintergrund
node --test plan/glimmertal/tests/unit/
node plan/glimmertal/tests/browser/1k-r.mjs
node plan/glimmertal/tests/browser/1r.mjs
node plan/glimmertal/tests/browser/0b-r.mjs
node plan/glimmertal/tests/browser/0c-b.mjs
node plan/glimmertal/tests/browser/0e.mjs
```

`1k-r.mjs` holt den Renderer des Basisstands mit `git show 5ba56cb:…` nach `plan/glimmertal/.lokal/base-render-1k/` (von Git ignoriert). Die Importe aus `content/` biegt es dabei auf die laufende Kopie um. Daraus kommen der Pixelvergleich „bisherige Aufrufer“ und der Zeitvergleich. Fehlt der Commit, entfallen nur diese beiden Vergleiche. Die Berichtsordner der fremden Prüfungen sind nicht eingebucht, ihre Ausgabe liegt als `fremd-*.txt` hier.

## Geänderte und neue Dateien

| Datei | Inhalt |
| --- | --- |
| `glimmer/render/atlas.js` | `styleOf` nimmt einen bekannten `def.style` vor der Namensregel. Neue Maler für `soil`, `sown` und `seeds` mit eigenen Kacheln je Flächenart. |
| `glimmer/render/actors.js` | `actor.thread` (Arm, Lichtband, Glanz), `hidden` mit Faden, Beutel für `ITEMS`, Marken `lit` und `goal`, Exporte `threadParts` und `threadStart`. Die Zeichenschicht kennt additive Teile (`add`, Uniform `uAdd`, `drawBoxes(parts, frame, { add })`). |
| `glimmer/render/renderer.js` | `frame.view` für das Band der verborgenen Figur. Der späte Durchgang ist dreigeteilt: gemischt mit Tiefentest, additiv mit Tiefentest, durch Wände (erst gemischt, dann additiv). |
| `tests/unit/1k-r.test.mjs` **neu** | 8 reine Prüfungen (Stile, Faden, `hidden`, Marken, Beutel) |
| `tests/browser/1k-r.mjs` **neu**, `tests/browser/pages/1k-r.html` **neu** | Prüftor im echten WebGL-Fenster |
| `tests/unit/1r.test.mjs` | eine Zeile, siehe „Änderung an einer bestehenden Prüfung“ |

Keine neue ausgelieferte Datei, `parts` im Katalog bleibt richtig.

### Änderung an einer bestehenden Prüfung

`unit/1r.test.mjs`, Test „render/: nur relative Importe …“, Zeile 297: In der Liste der erlaubten Importe aus `content/` steht zusätzlich `'../content/items.js'`, mit einem Kommentar dazu.

Anlass: 10.6 verlangt den Beutel „in `itemDef(id).color`“. Ohne den Import scheitert diese Prüfung (`AssertionError: actors.js: ../content/items.js`). `content/items.js` ist eine reine Tabelle wie die bereits erlaubten `looks.js`, `gestures.js` und `blocks.js`, also keine neue Art von Abhängigkeit. Der Test stammt aus R (1R). Der Sinn der Prüfung bleibt erhalten: nur relative Importe, nur reine Inhalte, nichts aus `plan/`.

## Exporte und Signaturen

```text
render/atlas.js    styleOf(def) → 'lantern' | 'grass' | 'stone' | 'wood' | 'glass' | 'water' | 'dirt' | 'sand' | 'leaves'
                                  | 'soil' | 'sown' | 'seeds' | 'plain'
                     def.style gilt, wenn es einer dieser Namen ist; sonst Namensregel wie bisher
                   buildAtlas(blocks, { size = 16 })  unverändert; soil/sown: oben eigene Kachel, seitlich = unten;
                     seeds: oben, seitlich, unten je eigene Kachel
render/actors.js   actorParts(actor, { swing = 0, time = 0, partner = null, blocks = null, eye = null, view = null }) → Teile
                     actor.thread = { target: [x,y,z] }   actor.hidden = true   actor.held = Block- oder ITEMS-Kennung
                     view = { eye, yaw, pitch, fovY, aspect } (Kamera; für das Band der verborgenen Figur)
                   Teil = { m, color, glow, alpha?, xray?, add? }   add: additiv leuchtend, mit Tiefentest, schreibt keine Tiefe
                   threadParts(from, to, color, { time = 0, eye = null }) → Teile (alle add)
                   threadStart({ eye, yaw = 0, pitch = 0, fovY = 1.2, aspect = 1.6 }) → [x,y,z] oder null
                   markParts(mark, { blocks, time, eye })   zusätzlich { pos: Zelle, kind: 'lit', slot } und { pos: Punkt, kind: 'goal' }
                   createBoxLayer(gl).drawBoxes(parts, frame, { add = false } = {})   frame.view? wird an actorParts gereicht
render/renderer.js draw({ camera, actors, sky, time, marks, lights })   Signatur unverändert, versteht die neuen Angaben
```

## Umsetzung im Einzelnen

- **Stile.** Alle drei erzeugt der Code als 16er-Kacheln.
  - `soil` hat oben Furchen mit der Periode 4 (Kamm hell, Rinne dunkel). Die Kanten sind je Spalte leicht versetzt, dazu helle Schollen und dunkle Löcher, damit es nicht wie Planken aussieht. Seitlich krümelige Erde mit dunklem Furchensaum.
  - `sown` hat dieselben Furchen dunkler und feucht. In jeder Rinne liegen drei helle Saatkörner mit Schatten, 24 cremefarbene Pixel je Kachel.
  - `seeds` ist ein Sack: oben ein Sackleinenrand und eine Mündung voller Körner in Gold und Orange mit vier Glanzpunkten. Seitlich Korbgeflecht, Körner über dem Rand, eine Schnur mit Knoten und eine eingestickte Möhre (orange mit grünen Blättern) als Zeichen für Saatgut. Unten nur Sackleinen.
  - Die bisherigen Blöcke behalten Ebenen und Pixel (Unittest gegen `testBlocks()`).
- **Faden, Arm.** Der rechte Arm zeigt wie bei `look` vom Schultergelenk zum Ziel. Er hat Vorrang vor einer Geste, die übrige Haltung der Geste bleibt. Dazu kommt die zeigende Hand.
- **Faden, Band.** Es läuft von der Fingerspitze bis 0,06 vor das Ziel. Kein Laser:
  - ein feiner heller Kern (Platzfarbe zu 70 % ins Warmweiß gezogen),
  - zwei umeinander gedrehte Lichtfäden in der Platzfarbe, die langsam wandern,
  - ein weicher Hof in zwei Lagen,
  - ein leichtes Wogen quer zum Band mit `time`, an beiden Enden festgehalten, Auslenkung höchstens 0,2,
  - fünf Funken, die von der Hand zum Ziel wandern.
  - Am Ziel sitzt ein Glanz aus Hof, hellem Kern und einem funkelnden Kreuz.
  - Nahe der Kamera und am Anfang wird das Band dünner, damit es in der Ich-Sicht nicht als Balken ins Bild ragt.
  - Alle Teile sind `add`: additiv, mit Tiefentest, ohne Tiefe zu schreiben. Hinter einer Wand bleibt das Band verdeckt (gemessen: 0,0 %). Im Dunst blendet es aus, statt Dunstfarbe aufzuaddieren.
  - Glieder: `ceil(L · 4)`, zwischen 8 und 64, je Glied fünf Quader.
- **`hidden`.** Die Figur wird nicht gezeichnet. Mit `thread` zeichnet sie nur das Band, sonst nichts.
  - Das Band beginnt bei `threadStart(view)`: 0,6 vor dem Auge, etwa bei Bildkoordinate (0,62 / −0,7), also unten rechts, dort, wo die eigene Hand ungefähr wäre.
  - **Entscheidung zur Schulterkamera:** Blendet `play.js` die eigene Figur in der Schulterkamera aus (Kamera näher als 1,2 am Kopf) und übergibt `hidden: true`, gilt dieselbe Regel wie in der Ich-Sicht. Die Kamera steht dann so dicht am Kopf, dass „unten rechts vor dem Auge“ ungefähr die unsichtbare Hand ist. Ein Band aus einer nicht gezeichneten Hand sähe dagegen aus, als hinge es in der Luft. `play.js` braucht dafür nichts zusätzlich, der Renderer reicht die Kamera als `frame.view` durch.
  - Geprüft: Halterin mit dem Rücken zur Wand, Kamera 0,71 vom Kopf, Band sichtbar, beginnt unten rechts und endet am Ziel.
  - Ohne `view` (reine Nutzung von `actorParts`) gilt das Auge der Figur.
- **Beutel.** `itemDef(held)` ergibt einen kleinen Beutel (0,21 × 0,19 × 0,2) in der Saatfarbe mit abgebundenem Hals und heller Schnur in der rechten Hand. Blöcke und unbekannte Kennungen bleiben wie bisher (kleiner Block, grau).
- **`lit`.** Eine goldene Hülle knapp um die Zelle (1,08 und 1,2), langsam atmend, dazu acht aufsteigende, funkelnde Funken ringsum. Alles additiv mit Tiefentest. `slot` wird angenommen, die Farbe ist bewusst für beide Plätze golden (Vertrag: „goldener Schimmer“).
- **`goal`.** Ein ruhiger, cremeweißer Leuchtstein (Würfel auf der Spitze, senkrecht gestreckt) mit weißem Kern, ohne Drehung. Dazu ein atmender Hof in zwei Lagen und ein kurzer Strahl nach unten zum Anker. Alles durch Wände sichtbar (`xray`), Hof und Strahl additiv. Die Größe wächst mit dem Abstand wie beim `beacon`. Unterschied zum `beacon`: Farbe (weiß statt Platzfarbe), Ruhe (keine Drehung, kein Pulsieren der Größe), Strahl nach unten statt nach oben.
- **Renderer, Reihenfolge.** Himmel, undurchsichtige Teilstücke, Figuren und feste Marken, durchsichtige Teilstücke, dann der späte Durchgang:
  1. Durchscheinendes mit Tiefentest (wie bisher),
  2. additives Leuchten mit Tiefentest (neu: Band, Glanz, `lit`),
  3. durch Wände erst gemischt (wie bisher), dann additiv (neu: Hof und Strahl von `goal`).
  - Der Faden ändert kein Blocklicht. Die Helligkeit in der Nische kommt allein aus dem Punktlicht in `lights`.
  - Ohne neue Angaben entstehen keine `add`-Teile, die Zeichenfolge und das Bild bleiben wie vorher (gemessen: 0,0 % abweichende Pixel).

## Messwerte

Aus [messwerte.json](messwerte.json), Apple M4 Pro über ANGLE Metal, 800 × 500.

- **Prüfdaten (`draw` aus `hofprobe-v1.json`)** auf dem Testort (Kamera von oben, Abend und Tag): Entlang des Bands weichen bei s = 0,4 bis 1,0 jeweils 67 bis 100 % der Pixel ab. `lit` verändert 93 % der Zelle, `goal` 100 % seines Fensters. Die Bildecke bleibt unverändert (0,0 %).
- **Dunkle Nische** (Himmels- und lokales Licht 0 an Bündel und Gang, gemessen mit `lightAt`). Die Kamera steht 10,6 Blöcke vom Bündel entfernt:

| | Fläche des Bündels (⌀ Helligkeit ± Streuung) | Mitte des Bündels | Wand daneben |
| --- | --- | --- | --- |
| ohne Faden (nur schwaches Licht an der eigenen Figur) | 19,3 ± 4,9 | 18,4 | 17,1 |
| mit Faden, Punktlicht `THREAD_LIGHT` und `lit` | 138,5 ± 44,3 | 220,2 | 77,2 |

  Ohne Faden unterscheidet sich das Bündel um 1,3 Helligkeitsstufen von der Wand. Mit Faden ist es 7,2-mal so hell, das Webmuster ist sichtbar (Streuung 9-mal so groß), die Farbe warm (177, 134, 71).
- **Band:**
  - Schulterkamera: entlang des Bands 55 bis 100 % abweichend, am Ziel 100 %.
  - Ich-Sicht: 88 bis 100 %.
  - Schulterkamera mit verborgener Figur: 95 bis 100 %.
  - In allen drei Fällen weicht kein Pixel mehr als 40 px hinter dem Ziel ab (das weiteste liegt 7 bis 12 px dahinter, das ist der Glanz).
  - Anfang in der Ich-Sicht bei (648, 425) von 800 × 500, dort 40 % verändert, die obere linke Bildhälfte 0,1 %.
- **Tiefentest:** Faden und Glanz hinter der Steinwand: 0,0 % der Wandfläche verändert.
- **`goal`:**
  - Hinter der Wand verändert es 98 % seines Fensters, Farbe (254, 254, 254). Der `beacon` am selben Ort zeigt (249, 212, 205), die Bilder weichen um 9,4 % voneinander ab.
  - In einer halben Sekunde ändert sich das `goal` um 0,0 %, der `beacon` um 2,8 %.
- **Stile** (Oberseiten je 2 × 2, Mittag, ⌀ Farbe ± Streuung der Helligkeit):

| | nah | aus rund zehn Blöcken |
| --- | --- | --- |
| Gras | (91, 160, 78) ± 9,6 | (91, 159, 78) ± 8,9 |
| Ackerboden | (107, 74, 49) ± 21,3 | (106, 74, 49) ± 18,2 |
| besätes Beet | (96, 76, 54) ± 49,0 | (95, 74, 52) ± 41,6 |
| Saatgutbündel | (194, 152, 85) ± 32,2 | (193, 151, 84) ± 30,5 |
| Stein | (122, 124, 127) ± 14,8 | (120, 124, 129) ± 14,1 |
| Planke | (162, 126, 82) ± 18,2 | (166, 128, 78) ± 15,9 |

  Der kleinste paarweise Abstand (Farbabstand plus Streuungsunterschied) liegt nah bei 40,0 und fern bei 34,7, jeweils zwischen Ackerboden und Beet. Die Schwelle der Prüfung ist 12.
- **Beutel:** 10,6 % des Ausschnitts verändert, 499 orange Pixel.
- **Bisherige Aufrufer:** Szene mit zwei Figuren, Gesten `look` und `wave`, Laterne in der Hand, `hit`, `ghost`, `beacon` und Punktlicht. Basisstand gegen diesen Stand: 0,0 % der Pixel überhaupt verschieden.
- **GPU-Objekte über 400 Bilder** (Fäden im Wechsel sichtbar und Ich-Sicht, zweiter Faden jedes dritte Bild aus, `lit`, `goal`, `beacon`, `hit`, Beutel): vorher und nachher je 5 Puffer, 3 VAOs, 1 Textur, 3 Programme, 0 Shader, 606 688 Bytes. Nach `dispose` (zweimal) alles 0. Die Zeichenschicht legt je Bild nichts an, das Band besteht aus Quadern des vorhandenen Würfelnetzes.
- **Zeichenzeit** (Hügelgelände 432 Teilstücke, 150 Bilder, die ersten 20 verworfen):

| Renderer, Szene | `draw()` ⌀ (p95) | mit GPU-Abschluss ⌀ (p95) | Dreiecke |
| --- | --- | --- | --- |
| Basisstand, bisherige Szene | 0,312 ms (0,4) | 3,228 ms (4,3) | 100 203 |
| neu, bisherige Szene | 0,310 ms (0,4) | 3,588 ms (5,0) | 100 203 |
| neu, mit drei Fäden (einer verborgen), zwei `lit`, `goal`, Beutel | 0,776 ms (0,9) | 4,582 ms (5,8) | 109 923 |
| Basisstand, Wiederholung | 0,328 ms (0,4) | 3,742 ms (5,2) | 100 203 |

  Bei der bisherigen Szene sind Dreieckszahl und CPU-Zeit gleich, der GPU-Abschluss streut zwischen den Läufen um ±0,5 ms. Drei Fäden kosten rund 0,47 ms CPU, je Faden etwa 100 bis 180 Zeichenaufrufe (ein Quader je Aufruf wie bei allen Figurenteilen).

## Bilder

| Bild | Inhalt |
| --- | --- |
| [1-pruefdaten-abend.jpg](1-pruefdaten-abend.jpg), [1-pruefdaten-tag.jpg](1-pruefdaten-tag.jpg) | `draw` der Prüfdaten auf dem Testort: Halterin mit Faden zum Bündel, Holende daneben, goldener Schimmer, Ziel darüber |
| [2-nische-ohne-faden.jpg](2-nische-ohne-faden.jpg), [3-nische-mit-faden.jpg](3-nische-mit-faden.jpg) | dunkle Nische, Bündel am Ende des Gangs: ohne Faden kaum zu sehen, mit Faden hell, warm, mit Schimmer |
| [4-band-schulter.jpg](4-band-schulter.jpg) | Schulterkamera der Halterin (Arm zeigt, Band vor dem Kopf vorbei zum Bündel) |
| [5-band-ichsicht.jpg](5-band-ichsicht.jpg) | Ich-Sicht der Halterin: Band von unten rechts zum Bündel |
| [5b-band-holende.jpg](5b-band-holende.jpg) | Schulterkamera der Holenden: das Band als gedrehter Lichtfaden von der Seite |
| [5c-band-schulter-verborgen.jpg](5c-band-schulter-verborgen.jpg) | Schulterkamera an der Wand, Figur verborgen (`hidden`): gleiche Darstellung wie die Ich-Sicht |
| [6-goal-und-beacon.jpg](6-goal-und-beacon.jpg) | hinter einer Wand nachts: links `goal` (weißer Stein, Strahl nach unten), rechts `beacon` (Platzfarbe, Strahl nach oben) |
| [7-stile-nah.jpg](7-stile-nah.jpg), [7-stile-fern.jpg](7-stile-fern.jpg) | Ackerboden, Beet, Bündel, Stein, Planke auf Wiese, nah und aus rund zehn Blöcken |
| [8-beet-vorher-nachher.jpg](8-beet-vorher-nachher.jpg) | drei gerahmte Beete: Gras, Ackerboden, besät; dahinter beide Figuren mit Saatbeutel |
| [9-beutel.jpg](9-beutel.jpg) | Saatbeutel in der Hand, nah |

Beim Ansehen verbessert:
- Der erste Ackerboden sah aus wie dunkle Planken, jetzt hat er unebene Furchen und Schollen.
- Das erste Band wirkte wie ein rosa Glasstab beziehungsweise Laser und lief in der Ich-Sicht als dicker Balken ins Bild. Jetzt ist es ein gedrehter Faden mit weichem Hof, dünn vor der Kamera.
- Ein Funke blitzte dicht vor der Kamera auf, er setzt jetzt erst ab 10 % der Bandlänge ein.
- Der Hof von `goal` erschien hinter Wänden als graue Kachel. Jetzt ist er additiv und auf die Spitze gestellt.
- Kameras der Prüfszenen, in denen eine Figur das Bündel verdeckte oder die Schulterkamera seitlich in der Wand saß, sind umgestellt.

## Vertragsänderungen

Keine nötig. Ergänzungen, rückwärtsverträglich:

- `Teil.add` und `drawBoxes(parts, frame, { add })`: neue additive Teile. `figure.js` und alle bisherigen Aufrufer erzeugen keine, für sie ändert sich nichts.
- `frame.view` (die Zeichenschicht liest es, der Renderer setzt es). Wer `createBoxLayer` selbst nutzt und verborgene Figuren mit Faden zeichnet, sollte es setzen, sonst beginnt das Band am Auge der Figur.
- `render/` importiert zusätzlich `../content/items.js` (siehe „Änderung an einer bestehenden Prüfung“). I sollte das in technik.md beim Baum aus Abschnitt 1 oder in 10.6 vermerken.
- Vorschlag für 10.6, Satz zu `hidden`: „Verborgene Figuren (Ich-Sicht und Schulterkamera dicht am Kopf) zeichnen nur das Band, unten rechts im Bild beginnend.“

## Anschluss: was `play.js` je Bild übergeben muss

1. `actors[i].thread = { target }` für jede Figur mit **aktivem** Faden (`threadActive(record, actors[id].pos)`), auch für die eigene Figur mit `hidden: true` (Ich-Sicht oder Schulterkamera näher als 1,2 am Kopf). Für erloschene Fäden kein `thread`.
2. `lights`: je aktivem Faden `{ pos: target, ...THREAD_LIGHT }`, dazu wie bisher das schwache Licht an der eigenen Figur und die Laternen in der Hand (höchstens 4 zählen, die nächsten zur Kamera).
3. `marks`: `{ pos: Zelle, kind: 'lit', slot }` für jede Zelle aus `litCells(target)` eines aktiven Fadens, in der `block.seeds` steht (`slot` der Halterin). `{ pos: [x + 0.5, y + 1.2, z + 0.5], kind: 'goal' }` über dem Anker des aktuellen Schritts. Ohne `mark` im Schritt oder bei abgeschlossenem Kapitel kein `goal`.
4. `actors[i].held` darf `'item.seed.carrot'` sein (aus `move.held` bzw. `pose.actors[id].held`).
5. `time` in Sekunden wie bisher: das Band wogt damit, Funken und Schimmer bewegen sich.

## Offene Punkte

- **`browser/0e.mjs` scheitert in dieser Umgebung**, unabhängig von dieser Lieferung:
  - Zwei Läufe und ein Lauf mit den drei Render-Dateien aus `5ba56cb` (dazu in dieser Arbeitskopie vorübergehend ausgecheckt, danach byte-gleich zurückgeholt) scheitern gleich: „Codes getauscht, beide spielen“ nach 20,3 s ohne Verbindung, danach Folgefehler (`null.role`).
  - Das Bildschirmfoto zeigt den Gast mit fertigem Antwortcode „wartet auf die Gastgeberin“.
  - Frühere Läufe im Hauptstand bestanden mit 75 von 75.
  - Vermutlich hängt die Direktverbindung zwischen den beiden Testprofilen an der Umgebung (gleichzeitige Läufe anderer Pakete, Netz). I sollte 0e nach der Zusammenführung im Hauptstand wiederholen.
- Das Bündel ist ein voller Würfel. Als Sack mit Körnern liest es sich gut, nah fast wie eine Schatztruhe mit Körnern, was „kleiner Schatz“ trifft. Eine echte Sackform bräuchte Formen jenseits des Blockgitters (nicht in 1K).
- In der Schulterkamera der Halterin liegt das Band meist in Blickrichtung und wirkt deshalb kurz (Bild 4). In der Ich-Sicht und für die Holende ist es lang und deutlich.
- `lit` nimmt `slot` an, nutzt ihn aber nicht (immer golden).
- Nicht geprüft: Kontextverlust mit Fäden. Die Zeichenschicht legt dafür nichts Neues an, der Kontextverlust-Test aus 1R (mit Figuren und Marken) bleibt grün.
