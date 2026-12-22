# Review Bild und Ton (BILD) · 22.12.2026

Bereich: `render/*.js`, `stage.js`, Bildschleife in `play.js`, `audio/*.js`, `ui/photo.js`. Fundstellen relativ zu `assets/js/os/store/apps/glimmer/`.

## Gesamturteil

Die Darstellung ist solide gebaut und sieht gut aus: In den Läufen gab es keine Konsolenfehler, der Speicher blieb über fünfmal Öffnen und drei lange Flüge stabil, und die Zeichenlast der Welt ist klein. Zwei Dinge stören deutlich. Der Ton kommt nach einer Unterbrechung nicht zurück, bis die Welt neu geöffnet wird. Beim Betreten eines Gebiets steht das Bild mehrmals gut eine halbe Sekunde, weil die Musik im Hauptfaden gerechnet wird.

**Niemand hat gehört, wie das Spiel klingt.** Alle Läufe waren stumm. Aussagen zum Ton stützen sich auf Code, Zustände des Audiokontexts, Rechenzeiten und Pegel der gerechneten Töne.

15 Befunde: 0 kritisch, 2 hoch, 6 mittel, 7 niedrig.

### Was gut ist

- **Speicher:** Nach fünfmal Verlassen und Öffnen lebt je ein Worker, alle alten Audiokontexte sind geschlossen, alte WebGL-Kontexte sind freigegeben, der Heap bleibt bei 26 MB (`speicher.txt`).
- **Nachladen:** Bei einem Kameraflug mit 24 Blöcken/s lagen von 1081 Bildern höchstens zwei über 25 ms (M4 Pro, Last um 11 bis 14).
- **Menge:** 47 bis 179 Zeichenaufrufe und 7.000 bis 66.000 Dreiecke je Bild an 20 Orten, rund 3 MB Netze auf der Grafikkarte (`tour-1.txt`, `tour-2.txt`).
- **Kontextverlust:** Kommt der Kontext zurück, stehen Welt, Wasser und Figuren wieder da (`verlust.txt`).
- **Aussehen:** Jahreszeiten, Abendlicht, Laternen bei Nacht, Himmelsinseln, Wächter, Tiere und Bewohner sind gut zu unterscheiden. Die Schulterkamera bleibt im kleinen Hofhaus und im Stollen vor der Wand.
- **Pegel:** Die 56 Klänge liegen mit Spitzen von 0,28 bis 0,50 nah beieinander, dahinter sitzt ein Begrenzer.

### Geprüft

Alle Dateien des Bereichs gelesen, außer Teilen von `render/atlas.js` und den Pflanzenformen in `render/actors.js`. Kurze Browserläufe (Chromium ohne Fenster, stumm, ANGLE Metal, Musterwelt 1.0) mit Bildern aller neun Orte, zu fünf Tageszeiten, in vier Jahreszeiten, bei Sonne, Regen, Schnee und Gewitter, dazu Innenräume und Nahansichten. Tiere, Wesen und Wächter wurden für die Nahbilder als Darstellungsobjekte eingesetzt, nicht im Spiel aufgesucht.

### Nicht geprüft

- Echtes iPad und Safari: Bildrate bei 2360 × 1640 Pixeln, Verhalten des Tons bei App-Wechsel, Anruf und Sperren, Start des Tons beim ersten Tippen.
- 120-Hz-Bildschirm.
- Klangeindruck, Mischung und Lautheit nach Gehör.
- Fest in Lindhain mit vielen Teilen im Bild, Dämmermoor im Nebel vor den Moorlichtern, Abspann.
- Rechengenauigkeit `mediump` in den Figuren-Shadern auf dem iPad.

## Befunde

### BILD-01 Nach einer Unterbrechung bleibt der Ton stumm, bis die Welt neu geöffnet wird
- **Schwere:** hoch · **Art:** technisch
- **Fundstelle:** `play.js:556` (`wake` kehrt nach dem ersten Mal sofort zurück), `audio/sounds.js:924`, `audio/music.js:584` (`resume` ebenso). Nirgends im Spiel wird auf `statechange` oder die Rückkehr in den Vordergrund reagiert.
- **Was passiert:** Hält das System den Audiokontext an, setzt ihn das Spiel nie wieder fort. Auf dem iPad geschieht das voraussichtlich bei App-Wechsel, Anruf und Sperren. Danach sind Musik und Klänge weg, obwohl das Menü „laut“ zeigt. Schritte: Welt öffnen, Ton läuft, Kontext anhalten, klicken und Taste drücken.
- **Beleg:** nachgestellt im Browser mit `suspend()`: nach Klick und Taste weiter `suspended`, die Tonzeit steht (`dorf.txt`). Dass iPadOS den Kontext in diesen Fällen anhält und nicht selbst fortsetzt, ist Vermutung; es fehlt ein Gerät.
- **Vorschlag:** Bei jeder Eingabe und bei `visibilitychange` prüfen, ob der Kontext läuft, sonst `resume()` rufen. Zusätzlich `pointerup` oder `click` als Auslöser nutzen, weil `pointerdown` bei Berührung nicht überall als Nutzergeste zählt.

### BILD-02 Beim Betreten eines Gebiets steht das Bild mehrmals gut eine halbe Sekunde
- **Schwere:** hoch · **Art:** technisch
- **Fundstelle:** `audio/music.js:442` (`bufferOf` → `renderNote`, synchron), ausgelöst aus `setScene` und dem 250-ms-Takt.
- **Was passiert:** Jeder neue Ton wird beim ersten Erklingen im Hauptfaden gerechnet. Flächenklänge dauern 5 bis 12 Sekunden und kosten bis zu 310 ms je Ton, drei davon beginnen gleichzeitig. Wer vom Hof in den Stollen geht, sieht zwei Standbilder und kann so lange nicht steuern. Bei der Gastgeberin steht in dieser Zeit auch die Simulation.
- **Beleg:** nachgestellt. Weg vom Hof in den Stollen: Bildlücken von 573 ms und 566 ms, die erste genau beim Musikwechsel (`verlust.txt`, M4 Pro, Last 8). Gegenprobe auf demselben Weg: mit Musik 561 ms und 550 ms, mit Musik „aus“ keine Lücke über 40 ms (`musik-gegenprobe.txt`). Rechenzeit der ersten Phrase in Node: Hof 215 ms, Kammgebirge 589 ms, Stollen 801 ms, Dämmermoor 802 ms, Altwald 875 ms, Abspann 934 ms (`klang.txt`).
- **Vorschlag:** Töne in einem Worker rechnen und erst einplanen, wenn sie fertig sind. Einfacher Zwischenschritt: Flächen als kurze, nahtlose Schleife mit niedriger Abtastrate rechnen.

### BILD-03 Nach einem Grafikverlust ohne Rückkehr bleibt das Bild leer, ohne Hinweis, und Fotos gehen nicht mehr
- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `render/renderer.js:627` bis `650`, `play.js:979` (`shooting` bleibt gesetzt)
- **Was passiert:** Während des Verlusts sieht die Spielerin eine hellblaue Fläche mit HUD, die Welt läuft weiter. Gibt der Browser den Kontext nicht zurück oder scheitert der Neuaufbau, bleibt es dabei. Ein Foto in dieser Zeit wird nie fertig, jedes weitere wird still ignoriert.
- **Beleg:** nachgestellt für leeres Bild und hängendes Foto (`verlust.txt`, `bilder/kontextverlust.jpg`). Den Fall ohne Rückkehr zeigt nur der Code.
- **Vorschlag:** Nach zwei bis drei Sekunden einen Hinweis mit „Neu laden“ zeigen und offene Aufnahmen beim Verlust ablehnen.

### BILD-04 Unter Wasser ist kein Wasser zu sehen
- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** `render/mesh.js:239` (`buildWater` ohne Unterseite), `render/renderer.js:868` (Rückseiten werden weggelassen)
- **Was passiert:** Wer in einen See geht, sinkt auf den Grund. Sobald die Kamera unter der Oberfläche ist, verschwindet das Wasser: klarer Himmel, trockener Sand, keine Färbung. Das trifft besonders den Spiegelsee, für den der Spielplan Tauchen nennt.
- **Beleg:** nachgestellt mit freier Kamera an der tiefsten Stelle der Musterwelt (−75, 16 bis 19, −30) in Augenhöhe einer stehenden Figur (`bilder/unter-wasser.jpg`)
- **Vorschlag:** Oberfläche auch von unten zeichnen und bei Augen im Wasser dichten blauen Dunst setzen.

### BILD-05 Beim Ändern der Fenstergröße wird die Welt schwarz
- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `stage.js:55` bis `61`, `render/renderer.js:1054`
- **Was passiert:** Der Größenbeobachter leert die Zeichenfläche nach dem fertigen Bild. Beim Ziehen am Fensterrand ist die Welt durchgehend schwarz, beim Drehen des iPads ist ein kurzes Aufblitzen zu erwarten.
- **Beleg:** nachgestellt. Im Bildstrom des Browsers sind die Bilder während der Größenänderung schwarz (`bilder/groessenaenderung.jpg`), die Helligkeit nach dem Beobachter ist 0 (`dorf.txt`).
- **Vorschlag:** Neue Größe nur merken und zu Beginn des nächsten Bilds setzen, direkt vor dem Zeichnen.

### BILD-06 Bei Regen, Gewitter und Schnee wird die Ferne zur Strichzeichnung
- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** `render/renderer.js:201`
- **Was passiert:** Der Dunst wird mit dem Himmelslicht der Ecke abgedunkelt. Darin steckt auch die weiche Schattierung an Stufen. Flächen verschwinden im Dunst, ihre Kanten bleiben dunkel. Berge wirken im Sommerregen verschneit und mit Linien überzogen. Bei Sonne ist es schwach zu sehen.
- **Beleg:** nachgestellt (`bilder/dunst-linien.jpg`). Die Abdunklung ist für Höhlen gewollt (technik.md, „Auslegung der Helligkeit“), die Kanten sind eine Nebenwirkung.
- **Vorschlag:** Abdunklung erst bei wenig Himmelslicht einsetzen, etwa `smoothstep(0.0, 0.4, vSky)`.

### BILD-07 Bewohner, Gesten und der Blick der Partnerin rucken mit 20 Schritten je Sekunde
- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `play.js:1238` (`peopleAt(lastTick)`), `play.js:1207` (Alter der Geste), `play.js:1084` (`yaw`, `pitch` ohne Zwischenwert)
- **Was passiert:** Orte der Spielerinnen, Tiere und Wesen gleiten. Gehende Bewohner springen in Schritten von 0,1 Block, Winken und Tanzen laufen stufig, und dreht sich die Partnerin, dreht ihre Figur ruckweise.
- **Beleg:** nachgestellt bei 59 Bildern/s: Bewohner bewegen sich in 40 bis 50 von 151 Bildern (`verlust.txt`), der Blick der Partnerin ändert sich in 56 und ihre Geste in 42 von 176 Bildern (`dorf.txt`).
- **Vorschlag:** Wie bei Tieren den Bruchteil des Ticks mitgeben und den Blick über den kürzesten Winkel mitteln.

### BILD-08 Der Musikspeicher wächst, solange die Welt offen ist
- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `audio/music.js:440` (`buffers`, nur in `dispose` geleert)
- **Was passiert:** Jeder gerechnete Ton bleibt liegen, je Ort und Jahreszeit 12 bis 20 MB nach zehn Minuten. Ein langer Abend mit vielen Orten kann auf dem iPad dazu beitragen, dass die Seite neu lädt.
- **Beleg:** am Code belegt und ausgerechnet: alle zehn Musikorte je zehn Minuten ergeben 157 MB in einer Jahreszeit und 422 MB in vier (`puffer.mjs`, `klang.txt`). Ein Neuladen auf dem iPad ist Vermutung.
- **Vorschlag:** Beim Wechsel des Stücks die Töne des vorletzten Stücks verwerfen.

### BILD-09 Regen ist im Stollen und im Haus so laut wie draußen
- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** `play.js:1398`
- **Was passiert:** Der Regenklang hängt nur am Wetter. Sichtbar fällt drinnen kein Regen.
- **Beleg:** nachgestellt: Figur im Stollen bei (25, 13, 11), Regenpegel 0,5 wie im Freien (`geraet.txt`).
- **Vorschlag:** Pegel unter einem Dach senken, `world.skyTop` ist dafür schon da.

### BILD-10 Musik spielt in der Pause und im Hintergrund weiter
- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** `play.js:1408` (`setRunning`), `session.js:711`, `audio/music.js:606`
- **Was passiert:** Bricht die Verbindung ab, hält die Welt an, die Musik läuft weiter. Auch ein verdeckter Tab wird im Code nicht behandelt.
- **Beleg:** Pause nachgestellt: in vier Sekunden neun neue Töne (`dorf.txt`). Verdeckter Tab am Code belegt.
- **Vorschlag:** Bei `hidden` den Kontext anhalten und bei Rückkehr fortsetzen, zusammen mit BILD-01.

### BILD-11 Stirbt der Netz-Worker, fehlen neue Teile der Welt dauerhaft
- **Schwere:** niedrig · **Art:** technisch
- **Fundstelle:** `render/renderer.js:571` und `608` (Wächter nur bis zur ersten Antwort)
- **Was passiert:** Ein später ausfallender Worker wird nicht bemerkt. Vier Aufträge bleiben offen, der Rest wartet, neue Gegenden und Blockänderungen erscheinen nicht.
- **Beleg:** nachgestellt mit `terminate()`: nach acht Sekunden 4 Aufträge offen, 72 wartend, kein Wechsel auf den Hauptfaden (`speicher.txt`). Ob das im Alltag vorkommt, ist Vermutung.
- **Vorschlag:** Den Wächter bei jedem offenen Auftrag laufen lassen.

### BILD-12 Figuren brauchen im Dorf mehr Zeichenaufrufe als die ganze Welt
- **Schwere:** niedrig · **Art:** technisch
- **Fundstelle:** `render/actors.js:2225` (ein Zeichenaufruf je Quader), `render/actors.js:103` bis `109` (neue Matrizen je Teil)
- **Was passiert:** Mit 13 Figuren braucht ein Bild 422 Zeichenaufrufe und 1561 Uniform-Aufrufe. Das Dorf ohne Figuren kam aus einer anderen Kamera auf rund 140. Dazu kommen rund 700 KB neue Objekte je Bild, davon etwa ein Fünftel aus der Klangberechnung. Auf dem Testrechner bleibt es bei 59 Bildern/s, auf dem iPad ist es ungemessen.
- **Beleg:** gezählt (`dorf.txt`)
- **Vorschlag:** Figuren über den vorhandenen Instanzweg der Hofteile zeichnen und Figuren hinter der Kamera auslassen.

### BILD-13 Nach dem Wechsel auf einen Bildschirm mit anderer Pixeldichte bleibt das Bild unscharf
- **Schwere:** niedrig · **Art:** technisch
- **Fundstelle:** `stage.js:55` bis `61`
- **Was passiert:** Zieht man das Fenster auf einen feineren Bildschirm, bleibt die alte Auflösung, bis sich die Fenstergröße ändert.
- **Beleg:** nachgestellt: Pixeldichte 1 auf 2, Zeichenfläche bleibt bei 1180 × 778 (`geraet.txt`).
- **Vorschlag:** `devicePixelRatio` je Bild vergleichen.

### BILD-14 Am Weltrand schweben Stücke von Baumkronen
- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** Erzeugung in `world/features.js`; Musterwelt bei (74 bis 76, 31 bis 32, 95) und vier weitere Stellen
- **Was passiert:** Steht ein Stamm knapp außerhalb der Welt, bleibt der Teil seiner Krone innerhalb übrig und hängt in der Luft.
- **Beleg:** nachgestellt im Bild (`bilder/krone-schwebt.jpg`), gezählt: 5 von 180 Laubgruppen ohne Stamm (`krone.mjs`)
- **Vorschlag:** Bäume nur setzen, wenn der Stamm in der Welt liegt.

### BILD-15 Gewitter blitzt, aber es donnert nicht
- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** `render/sky.js:107`, `audio/sounds.js:56` (kein Klang dafür)
- **Was passiert:** Der Himmel hellt auf, zu hören ist nur stärkerer Regen. Das kann wie ein Bildfehler wirken.
- **Beleg:** am Code belegt
- **Vorschlag:** Einen leisen, verzögerten Donner ergänzen.

## Beobachtungen ohne Befund

- Im Winter blühen Wildblumen unverändert im Schnee (`bilder/winter-blumen.jpg`). Der Plan färbt nur Gras und Laub.
- Der Stollen ist ohne Licht in der Hand sehr dunkel. Wege sind erkennbar, Einzelheiten kaum. Das passt zur Rolle der Laterne, auf einem hellen iPad sollte es trotzdem jemand ansehen.

## Skripte

Start aus dem Wurzelverzeichnis mit eigenem Server auf 8056: `python3 plan/glimmertal/tests/sperre.py node <Ordner>/<Skript>`. `tour.mjs` (Bilder und Zählung), `dorf.mjs` (Takt, Zuweisungen, Ton), `verlust.mjs` (Stollen, Größe, Kontext), `speicher.mjs`, `nah.mjs`, `geraet.mjs`, `wasser.mjs`, `musik-gegenprobe.mjs`; ohne Browser `klang.mjs`, `puffer.mjs`, `krone.mjs`.

Hinweis zu `dorf.txt`: Die drei Zeilen „Verlust“, „Foto während Verlust“ und „Wieder da“ trafen einen anderen Kontext der Seite und gelten nicht. Der gültige Versuch steht in `verlust.txt`, der Teil ist aus `dorf.mjs` entfernt.
