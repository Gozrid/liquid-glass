# Review Glimmertal 1.0 · Welt, Wildnis, Wesen, Kampf (`welt`)

Stand: `main` ab `2d88dda`, 22.12.2026. Fundstellen relativ zu `assets/js/os/store/apps/glimmer/`.

## Gesamturteil

Die Technik der Welt ist sehr solide: In 400 zufälligen Welten sind alle Orte, Kisten, Ruinen und Höhleneingänge zu Fuß erreichbar, und das Licht stimmt nach 3.359 Änderungen in jeder Zelle. Zwei Fehler am Gelände fallen trotzdem auf: Wer vom Steg im Spiegelsee oder vom Bohlenweg im Moor fällt, kommt ohne Graben nicht mehr heraus. Und in 21 % der Welten hängt ein Stück Hügel frei über dem See. Fachlich trägt der Bereich am wenigsten. Kämpfe fordern kaum, Waffen machen kaum einen Unterschied, und die Wildnis ist nach einer Runde ausgeschöpft.

| Schwere | Zahl | Befunde |
| --- | --- | --- |
| kritisch | 0 | |
| hoch | 3 | WELT-01, WELT-02, WELT-03 |
| mittel | 5 | WELT-04 bis WELT-08 |
| niedrig | 3 | WELT-09 bis WELT-11 |

### Was gut ist

- **Erreichbarkeit:** Beide Startplätze sind in 400 von 400 Welten frei. Unerreichbar sind nur Bereiche, die das Kapitel erst öffnet: die Schlucht im Altwald (in 8 Welten ohne Brücke), die Räume hinter den Toren und die Himmelsinseln.
- **Licht:** 120 Runden mit zufälligen Änderungen in drei Welten. Kein verändertes Teilstück fehlte in der Meldung, keins war zu viel, und keine von 7.077.888 Zellen wich von einer unabhängig geschriebenen Ausbreitung ab ([licht.txt](licht.txt)).
- **Gleiche Welt auf beiden Geräten:** Die Erzeugung rechnet nur mit ganzen Zahlen. `Math.sin` und `Math.cos` kommen nur bei Wesen vor. Ort und Treffer entscheidet dort die Gastgeberin.
- **Bewegung:** Feste Schritte von 0,05 s und eine Prüfung aller berührten Zellen verhindern das Durchfallen durch Böden. Die andere Figur lässt sich nicht einbauen (beides am Code belegt).
- **„Friedlich“ mitten im Kampf:** Bei der nächsten Überlegung (höchstens 2 s) verschwinden die Wesen, und die Gefallene steht mit vollem Mut auf ([kampf.txt](kampf.txt)).
- **Fallen und Aufwachen** kostet 15 Kraft und keine Gegenstände, wie geplant. Es klappt auch, wenn über den Startplätzen eine Fläche von 11 × 11 Blöcken gebaut ist ([aufwachen.txt](aufwachen.txt)).

### Geprüft

- **Welt:** 400 Startwerte mit Generator 2 und allen Orten: Wegsuche mit echter Sprunghöhe hin und zurück, schwebende Teile, Vorkommen, Seen, Höhlen, Ruinen ([welten.mjs](welten.mjs), [welten.json](welten.json)).
- **Bewegung:** Stürze mit der echten Bewegung des Spiels ([sturz.mjs](sturz.mjs), [insel.mjs](insel.mjs)).
- **Kampf:** Nächte, Stollen, Wände, Hofrand, Wächter und Aufwachen in der echten Simulation ([kampf.mjs](kampf.mjs)).
- **Bilder:** Karten von sechs Welten und Aufnahmen aus dem echten Renderer.
- **Gelesen:** alle Dateien des Bereichs und `play.js` vollständig.

### Nicht geprüft

- Alte Welten mit Generator 0 und 1, abgesehen von den Kampfszenen (Generator 1).
- Kämpfe mit echter Maus, auf dem Tablet und über eine Verbindung mit Verzögerung. Die Kampfzahlen stammen von einer stehenden Figur, die immer trifft und nach 0,3 s reagiert.
- Dieselbe Welt in Safari oder Firefox. Die Aussage dazu stützt sich auf den gelesenen Code.
- Das Verhalten bei sehr niedriger Bildrate (WELT-11) ist nur gelesen.

![Karten von sechs Welten: rot Ruinen, violett Höhleneingänge, blau Seen](karten.png)

Wald, Berge und Seen liegen in jeder Welt anders. Hof, Dorf und Kapitelorte liegen immer gleich und füllen die Mitte, daher unterscheiden sich zwei Welten vor allem am Rand.

## Hoch

### WELT-01 · Wer vom Steg im Spiegelsee oder vom Bohlenweg im Moor fällt, kommt nicht mehr heraus

**hoch · technisch** · `content/places/spiegelsee.js:74-77`, `content/places/daemmermoor.js:29-32`, Bewegung in `sim/movement.js` · **nachgestellt** ([sturz.txt](sturz.txt))

- **Was passiert:** Im Spiegelsee oder Dämmermoor seitlich vom Weg laufen. Die Figur sinkt auf den Grund, denn Schwimmen gibt es nicht. Von dort sind die Ränder mindestens zwei Blöcke hoch, ein Sprung schafft gut einen.
- **Zahlen:** In drei Welten und an fünf Absturzstellen kam die Figur in 0 von 40 Versuchen zu je 60 s wieder auf den Weg. Die Wegsuche findet solche Zellen in allen 400 Welten: 261 bis 317 im See, 14 bis 74 im Moor.
- **Geplant war es anders:** Der Code nennt „Ufertreppen“, die nach einem Sturz einen Rückweg geben. Ihre unterste Stufe liegt zu hoch über dem Grund.
- **Auswege:** Graben, im See von Hand 2 Kraft je Steinblock. Blöcke setzen lehnt das Spiel im Wasser ab. Ohne Kraft bleibt nur Warten bis zum Morgen. Einen Hinweis gibt es nicht.
- **Vorschlag:** Die Treppen bis zum Grund führen und im Moor zwei Stufen ergänzen. Besser: Springen im Wasser lässt die Figur aufsteigen. Dann ist die Falle überall weg, auch in selbst gebauten Becken.

### WELT-02 · Die 14 Inschriften lassen sich in keiner Welt vollständig finden

**hoch · fachlich** · `sim/wild.js:56-65`, `world/features.js:201`, Weltgrenzen in `content/catalog.js`, Anzeige `ui/journal.js:741-754` · **nachgestellt** ([welten.json](welten.json), `loreVerteilung`)

- **Was passiert:** Das Tagebuch zeigt „3 von 14 gelesen“ und schreibt zu den Lücken: „Die Inschrift selbst müsst ihr noch finden.“ Inschriften stehen nur in Ruinen, je eine. Eine Welt hat 1 bis 6 Ruinen, im Mittel 3.
- **Zahlen:** Verschiedene Inschriften in 400 Welten: eine in 62, zwei in 119, drei in 124, vier in 63, fünf in 29, sechs in 3. Mehr als sechs kamen nie vor.
- **Warum es stört:** Die beiden suchen nach etwas, das es nicht gibt. Die Inschriften tragen außerdem die Vorgeschichte des Tals (siehe Bericht `geschichte`).
- **Vorschlag:** Die übrigen Inschriften fest an Kapitelorte, Höhlenkammern und Himmelsinseln setzen, sodass jede Welt alle 14 enthält. Als schnelle Abhilfe zählt das Tagebuch nur die in dieser Welt vorhandenen.

### WELT-03 · Wächterkämpfe sind nach zwei Klicks vorbei, ohne Gegenwehr

**hoch · fachlich** · `sim/encounters.js:23-31`, `sim/story.js:721`, `encounter.hits` in den Kapiteln · **nachgestellt** ([kampf.txt](kampf.txt), „Wächterkampf“)

- **Was passiert:** Beide stehen am Wächter, eine schlägt, dann die andere. Der Kampf ist gewonnen. Bei einem Schlag alle 0,3 s dauert das 0,35 s, im Finale mit vier Schlägen 0,95 s. Waffe, Kraft und Mut spielen keine Rolle.
- **Warum es stört:** Laut Plan steht am Ende jedes Kapitels ein Wächter, „der auf Zusammenspiel setzt“. Gefordert ist nur, sich abzuwechseln. Ein einzelner Schatten auf der Wiese ist gefährlicher.
- Derselbe Befund steht in GES-03, GESCH-08 und SP1-08. Die Einstufung hier ist höher als in GES-03, weil er jedes der fünf Kapitel mit Wächter beendet.
- **Vorschlag:** Je Wächter eine angekündigte Bewegung, auf die beide reagieren: Eine lenkt ab oder hält den Faden, die andere trifft die offene Stelle. Drei solche Runden genügen.

## Mittel

### WELT-04 · In jeder fünften Welt hängt ein Hügel frei über dem Spiegelsee

**mittel · technisch** · `content/places/spiegelsee.js:31` (Luft nur bis Höhe 27) · **nachgestellt** (Bild, [welten.json](welten.json), `ueberhang`)

- **Was passiert:** Der Ort räumt über sich nur bis Höhe 27 frei. Ist das Gelände dort höher, bleibt der Rest als Decke aus Erde und Gras in der Luft stehen. Bei großen Überhängen liegt der hintere Teil des Sees im Dunkeln.
- **Zahlen:** 84 von 400 Welten, im Mittel 76 Spalten, höchstens 404. Im Kammgebirge sind es 21 Welten mit höchstens 25 Spalten.
- **Vorschlag:** Beim Erzeugen über den Ortsflächen alles bis zur Weltdecke räumen oder das Gelände dort vorher absenken. Für bestehende Welten braucht es eine neue Generatorfassung, damit sich ihr Gelände nicht ändert.

![Startwert 2442966583: Hügel ohne Stütze über dem Seetor](ueberhang-see.png)

### WELT-05 · Kämpfe gegen Wesen sind mit bloßen Händen so leicht wie mit jeder Waffe

**mittel · fachlich** · `content/creatures.js` (`COMBAT`, `CREATURES`, `WEAPONS`), `sim/creatures.js` (`hit`: `rest: tick + C.REST`) · **nachgestellt** ([kampf.txt](kampf.txt))

Schläge und Sekunden vom ersten bis zum letzten Schlag:

| Wesen (Leben) | Hand | Wanderstab | Kupferschwert | Schleuder | Glimmerlaterne |
| --- | --- | --- | --- | --- | --- |
| Schatten (2) | 2 · 0,8 s | 2 · 0,7 s | 1 · sofort | 2 · 1,2 s | 1 · sofort |
| Moosling, Nebelkröte, Nebelfalter, Böenspatz (2) | 2 · 0,8 s | 2 · 0,7 s | 1 · sofort | 2 · 1,2 s | wirkt nicht |
| Dornigel (3) | 3 · 1,6 s | 3 · 1,4 s | 2 · 0,4 s | 3 · 2,4 s | wirkt nicht |
| Steinkäfer (4) | 4 · 2,4 s | 4 · 2,1 s | 2 · 0,4 s | 4 · 3,6 s | wirkt nicht |

- **Was passiert:** Jeder Treffer nimmt dem Wesen für 8 s die Berührung. Wer zuerst schlägt, kann also nicht mehr verletzt werden.
- **Zahlen:** Zwei Figuren standen drei Nächte lang je 204 s ohne Licht auf der Wiese. Mit Schwert: 69 Schatten besiegt, 0 Berührungen. Mit bloßen Händen: 62 besiegt, 1 Berührung.
- **Ohne Gegenwehr ist die Nacht gefährlich:** In allen drei Nächten fielen beide, und auch allein fiel die Figur jedes Mal. Die Gefahr ist also da, verschwindet aber mit dem ersten Klick.
- **Lohn:** Nur Schatten geben etwas, einen Glimmerfunken für 12 Münzen. Kein Rezept braucht ihn. Alle anderen Wesen kosten nur Kraft.
- **Vorschlag:** Die Pause nach einem Treffer auf 1 bis 2 s kürzen und Funken in ein oder zwei Rezepten verwenden, etwa für die Glimmerlaterne. Die Wesen der Gegenden bekommen eine kleine eigene Beute.

### WELT-06 · Schatten schweben in die Wand beleuchteter Häuser und verletzen durch sie hindurch

**mittel · technisch** · `sim/creatures.js` (`creatureStep`: Berührung prüft nur `dist(center, target.heart) <= C.TOUCH`, Weg `drift` ohne Blockprüfung) · **nachgestellt** ([kampf.txt](kampf.txt), „Berührung durch die Wand“)

- **Was passiert:** Nachts in einer geschlossenen Steinhütte an der Außenwand stehen. Ein Schatten von draußen schwebt in den Wandblock und berührt die Figur nach 4 s. Eine Laterne in der Hütte ändert nichts, denn in der Wandzelle selbst ist es dunkel.
- **Auf dem Hof:** Dort entstehen keine Schatten, verfolgende kommen aber hinein. Am Ost- und Nordrand traf einer nach 6 s. In der Hofmitte blieb die Figur unberührt.
- **Grenze:** Wer mehr als einen guten Block von der Wand entfernt steht, ist sicher.
- **Vorschlag:** Vor der Berührung dieselbe Sichtprüfung wie bei `combat.hit` verlangen und Wegstücke vor festen Blöcken enden lassen.

### WELT-07 · Fällt eine auf den Himmelsinseln, sind beide getrennt, und der Ballon fährt nicht

**mittel · fachlich** · `sim/creatures.js` (`wake`), `sim/story.js:774` (`TRAVEL_NEAR` = 6) · **nachgestellt** ([kampf.txt](kampf.txt), [insel.txt](insel.txt))

- **Was passiert:** Eine fällt auf den Inseln und wacht auf dem Hof auf. Der Ballon verlangt beide im Umkreis von 6 Blöcken. Von beiden Enden lehnt das Spiel die Fahrt ab (`out_of_reach`, allgemeiner Text „Zu weit weg.“).
- **Ausweg:** Die obere Spielerin springt von der Insel, denn Fallschaden gibt es nicht. In 7 von 8 Richtungen landete sie nach 3 s im Tal, in der achten blieb sie auf den Inseln. Darauf muss man erst kommen.
- **Vorschlag:** Eine einzelne Person darf zur anderen nachfahren. Mindestens sollte die Meldung sagen, dass beide am Korb stehen müssen.

### WELT-08 · Die Wildnis ist nach einer Runde ausgeschöpft

**mittel · fachlich** · Weltgrenzen in `content/catalog.js`, Dichte in `world/features.js` (`ruinCell`, `caveCell`, `lakeCell`) · **nachgestellt** ([welten.json](welten.json))

- **Laufwege vom Hof:** Dorf 6 bis 12 s, Kapitelorte im Tal 4 bis 20 s, Ruinen 15 bis 34 s, Höhlen 11 bis 36 s.
- **Ziele je Welt im Mittel:** 3 Ruinen mit je einer Kiste und Inschrift, 4 Höhlen, 2 Seen. In jeder zehnten Welt gibt es nur eine Ruine.
- **Was passiert:** Nach etwa einer Viertelstunde ist alles gesehen (eigene Schätzung aus den Wegen). Danach bleiben Erz, Holz und Wildpflanzen. Kisten und Inschriften füllen sich nicht wieder auf, ein zweiter Ausflug bringt also nichts Neues.
- **Vorschlag:** Mehr kleine Fundstellen auf gleicher Fläche und etwas, das wiederkehrt: ein wandernder Fund je Woche, Wesen mit Beute, seltene Pflanzen je Jahreszeit.

## Niedrig

### WELT-09 · Jede vierte Höhle läuft gegen die unsichtbare Weltgrenze

**niedrig · technisch** · `world/features.js:321` (`makeCave`), `:386` (`caveCell`) prüfen die Weltgrenze nicht · **nachgestellt** ([welten.json](welten.json), `hoehlenendeHinein` von `hoehlenGesamt`)

- **Was passiert:** Bei 375 von 1.567 Höhlen liegt die Endkammer mit ihrem Glimmererz außerhalb der Welt. Der Gang endet an einer unsichtbaren Wand. Die Höhle am Hof ist nie betroffen.
- **Vorschlag:** Den Gang vor der Grenze enden lassen und dort die Kammer setzen, in einer neuen Generatorfassung.

### WELT-10 · In drei von zehn Welten gibt es in der Wildnis Löcher ohne Rückweg

**niedrig · technisch** · `world/features.js` (Höhlenkreuzungen, Bergkessel) · **nachgestellt** ([welten.json](welten.json), `fallen.wildnis`)

- **Was passiert:** In 121 von 400 Welten kommt man in einzelne Zellen hinein, aber nur grabend heraus. Meist sind es ein bis zwei Zellen, höchstens 218. In Startwert 1322347753 kreuzt eine zweite Höhle die Hofhöhle und hinterlässt eine Stufe von zwei Blöcken.
- **Vorschlag:** Graben hilft hier fast immer, daher genügt ein Hinweis. Wenn die Figur im Wasser aufsteigen kann (WELT-01), bleiben nur trockene Stellen.

### WELT-11 · Unter vier Bildern je Sekunde bleibt die Welt der Gastgeberin stehen

**niedrig · technisch** · `play.js:1218` · **am Code belegt**

- **Was passiert:** Dauert ein Bild länger als 0,25 s, verwirft das Spiel die ganze Zeit statt nur den Überschuss. Bei dauerhaft so niedriger Bildrate stehen Uhr, Figuren und Wesen für beide still.
- **Vorschlag:** Die Zeit auf 0,25 s begrenzen und nur nach einer echten Pause verwerfen.

## Geprüft und verworfen

- **Wesen seien harmlos:** Stimmt nur für Spielerinnen, die sich wehren (WELT-05).
- **Aufwachen scheitert auf bebautem Hof:** `no_room` ließ sich mit Flächen bis 11 × 11 nicht auslösen.
- **Durchfallen durch Böden bei niedriger Bildrate:** Durch die festen Schritte ausgeschlossen.
- **Wächter am Spiegelsee vor dem Öffnen des Tors erreichbar** (38 von 400 Welten): Laut Plan darf man früher hinüber, den Fortschritt schaltet erst das Kapitel frei.

## Skripte

Aus diesem Ordner mit `node <datei>` aufrufen. `basis.mjs` enthält Weltaufbau und Wegsuche. `bilder.mjs` braucht den Server und lädt `bild.html`, das alle Orte zeigt. `licht.mjs` läuft rund neun Minuten.
