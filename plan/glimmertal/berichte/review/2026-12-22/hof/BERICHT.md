# Review Hof, Bauen, Handwerk und Handel (HOF) · 22.12.2026

Geprüft auf `main` ab `2d88dda` (Vollversion 1.0). Kein Spielcode geändert. Fundstellen relativ zu `assets/js/os/store/apps/glimmer/`.

## Gesamturteil

Die Technik des Hofs ist sehr solide: 100 000 zufällige Schritte zu zweit haben weder Ware noch Geld vervielfacht. Verloren ging nur Futter in abgebauten Trögen. Die Schwächen liegen im Fachlichen. Der Wanderstab aus der Kampferweiterung ist eine unbegrenzte Geldquelle und entwertet die gesamte Wirtschaft. Dazu sagt das Spiel nirgends vor dem Kauf, wann eine Saat wächst. Einige Dinge auf dem Hof lassen sich nicht mehr zurücknehmen (Obstbäume, Tiere am Trog).

**Befunde: 0 kritisch · 2 hoch · 7 mittel · 6 niedrig**

### Was gut ist

- Aktionen laufen einzeln und vollständig oder gar nicht. Gleichzeitiger Zugriff auf Truhe, Kiste oder Feld kann nichts verdoppeln. Volle Truhen und Tröge werden sauber abgewiesen, eine gefüllte Truhe lässt sich nicht abbauen.
- Der Tageswechsel ist robust: 200 Tage in einem Sprung ergeben denselben Hof wie 200 einzelne Morgen (`zeit.txt`).
- Schlafen verhält sich bei 10, 14 und 20 Minuten Tageslänge gleich und schlüssig: allein, zu zweit, nach Mitternacht, wieder aufgestanden (`zeit.txt`).
- Wasser: 5675 Vergleiche zwischen fortgeschriebenem und frisch berechnetem Stand nach zufälligen Änderungen, keine Abweichung (`wasser.txt`).
- Alle 280 Waren und abbaubaren Blöcke haben nach dem Abhängigkeitsgraphen eine Quelle und mindestens einen Nutzen, jedes Rezept hat einen Weg (`abhaengig.txt`). Kein Rezeptkreis vermehrt Material (`schleifen.txt`).
- Der Start gelingt mit 100 Münzen und 12 Möhrensaat. Die einjährigen Pflanzen liegen mit etwa 21 bis 60 Münzen Gewinn je Beet und Jahreszeit nah genug beieinander, keine ist ein Reinfall.

### Was geprüft wurde

- Gelesen: `hof.js`, `sim/{actions,building,clock,crafting,farm,inventory,trade,water}.js`, `content/{farm,items,recipes,blocks}.js`, der Anschluss in `play.js` (bis etwa Zeile 1330), dazu die betroffenen Teile von `sim/village.js`, `content/creatures.js`, `content/people/unlocks.js`, `ui/panels.js`, `ui/village.js`, `ui/hud.js`.
- Eigene Skripte in `skripte/`, Ausgaben daneben als `.txt`. Sie nutzen die echten Regeln und Systeme auf einem flachen Prüffeld in Node. Aufruf: `node skripte/<name>.mjs`.

| Skript | Frage |
| --- | --- |
| `erhaltung` | Zufallsfolgen zu zweit (40 × 2500 Schritte, 23 Handlungsarten): bleibt alles erhalten? |
| `schleifen`, `stab` | Gewinn aus Kauf, Herstellung und Verkauf |
| `abhaengig` | Quellen und Nutzen jeder Ware |
| `pflanzen`, `jahr` | Ertrag je Beet, drei Spielweisen über 56 Tage |
| `bienen`, `behaelter`, `geschenk`, `baum`, `saatzeit` | einzelne Befunde |
| `zeit`, `wasser` | Schlaf, Tageslängen, Zeitsprünge, Wasserstand |

### Was nicht geprüft wurde

- Nichts im Browser und nichts über das Netz. Aussagen zu Anzeigen stammen aus dem Code.
- `jahr` rechnet ohne Wege und ohne die Zeit, die Handgriffe kosten. Die Geldbeträge sind obere Schätzungen. Festgelegt ist auch, was die beiden anbauen.
- `abhaengig` findet Wildnisblöcke über den Text des Generators und fragt nicht, wie häufig oder weit entfernt sie sind.
- Die Regeln der Glimmerwesen und `hive.collect` kamen im Zufallslauf nicht zur Annahme. Honig ist durch `bienen` gedeckt, die Glimmerwesen sind nur gelesen.
- Gleichzeitige Eingaben sind nur über die Reihenfolge an der Gastgeberin betrachtet.

---

## Hoch

### HOF-01 · Der Wanderstab ist eine unbegrenzte Geldquelle

- **Schwere / Art:** hoch · fachlich
- **Fundstelle:** `content/creatures.js:97` (Verkauf 20), `content/recipes.js:263` (3 Planken), `:271` (1 Stamm → 6 Planken), `:365` (Jorin verkauft Stammholz für 8, ohne Ruf)
- **Was passiert:** Stamm kaufen (8), an der Werkbank 6 Planken, daraus 2 Stäbe, in die Versandkiste: 40 Münzen. Ohne Kraft, ohne Wartezeit außer der Nacht. Aus 100 Münzen werden 484, 2404, 12 004 an drei Tagen, bei 300 Stämmen am Tag 60 004 nach acht. Schon die Startplanken beider Figuren (je 48) ergeben 32 Stäbe, also 640 Münzen am ersten Tag. Ein gemütliches Hofjahr bringt zum Vergleich rund 3350. Auch die Glimmerlaterne wirft Gewinn ab: Einkauf 108 bis 128, Verkauf 140 (`content/recipes.js:266`, `content/creatures.js:100`).
- **Einordnung:** Der Laden verkauft je Klick nur ein Stück (`ui/village.js:175`), das bremst, hält aber nicht auf. Der Bericht 7G sagt „Keine Verkaufsschleife“ zu, die Waffen aus 7K kamen daneben hinzu.
- **Beleg:** nachgestellt (`stab.txt`, `schleifen.txt`)
- **Vorschlag:** Waffen ohne `sell` führen oder unter den Materialwert setzen (Stab höchstens 3, Laterne höchstens etwa 100). Eine Prüfung ergänzen, die jede Kette aus Ladenware gegen den Verkaufswert rechnet.

### HOF-02 · Vor dem Kauf steht nirgends, wann eine Saat wächst und wie lange

- **Schwere / Art:** hoch · fachlich
- **Fundstelle:** `ui/panels.js:385–400` (Bestellen zeigt nur Preis und Kasse), `ui/village.js:160–176` (Laden ebenso), `content/recipes.js:305` (Katalog ganzjährig), `ui/hud.js:149`
- **Was passiert:** Die Versandkiste bietet das ganze Jahr alle 16 Saaten an. Säbar sind davon im Frühling 6, im Sommer 6, im Herbst 5, im Winter 2. Beispiel: Tag 1 zwei Kürbissaat bestellen, die Kasse fällt von 100 auf 20. Am nächsten Tag lehnt das Beet ab („Das wächst in dieser Jahreszeit nicht.“), zurückverkaufen geht nicht. Auch dass eine zu spät gesäte Pflanze am Ersten der neuen Jahreszeit stirbt, lässt sich ohne Wuchsdauer nicht abschätzen. Wer am letzten Tag bestellt, bekommt die Ware in der falschen Jahreszeit.
- **Einordnung:** Die neuen Saaten bei Rosweth sind nach Jahreszeit gefiltert (`sim/trade.js:106`), die alten 16 nicht. Beim Säen ohne Saat in der Hand wählt das Spiel eine passende (`play.js:704`). Beides hilft beim Bestellen nicht.
- **Beleg:** Kauf, Ablehnung und fehlender Rückverkauf nachgestellt (`saatzeit.txt`). Fehlende Anzeige am Code belegt: Außer in `play.js:704` liest keine Oberfläche `seasons` oder `sowSeasons`.
- **Vorschlag:** An jeder Saat in Kiste, Laden und Inventar „Frühling · 4 Tage“ zeigen, Unpassendes im Katalog abblenden.

## Mittel

### HOF-03 · Beliebig viele Bienenstöcke leben von denselben drei Blumen

- **Schwere / Art:** mittel · fachlich
- **Fundstelle:** `sim/farm.js:554` (`flowersNear`), `:672`
- **Was passiert:** Jeder Stock zählt die Blumen im Umkreis für sich. Mit drei Ringelblumen bringen in 14 Frühlingstagen 1 Stock 90, 10 Stöcke 900, 60 Stöcke 5400 Münzen. Ein Stock kostet 4 Planken und 2 Stroh, die Pflege nur einen Handgriff alle vier Tage und keine Kraft. Damit schlägt Honig jede Pflanze und jedes Tier.
- **Beleg:** nachgestellt (`bienen.txt`)
- **Vorschlag:** Drei Blumen je Stock verlangen, also die Blumen im Umkreis unter den Stöcken aufteilen.

### HOF-04 · Ein versetzter Trog lässt seine Tiere für immer hungern

- **Schwere / Art:** mittel · fachlich
- **Fundstelle:** `sim/farm.js:643–651`, `:261` (`animal.place`)
- **Was passiert:** Tiere hängen an der genauen Zelle ihres Trogs. Wer den Stall umbaut und den Trog einen Block weiter setzt, hat eine Kuh für 600 Münzen, die nie mehr frisst: Laune 0, keine Milch. Es gibt keine Handlung, um das Tier umzusetzen oder zurückzunehmen, und keinen Hinweis auf die Ursache.
- **Einordnung:** Der Vertrag legt fest „Fehlt der Trog, hungern seine Tiere, bis dort wieder einer steht“ (`technik.md` 1057). Das Hungern ist also gewollt, der fehlende Ausweg und Hinweis nicht beschrieben.
- **Beleg:** nachgestellt (`behaelter.txt`)
- **Vorschlag:** Einen Trog mit zugehörigen Tieren nicht abbauen lassen („Hier wohnen noch Tiere“) oder hungrige Tiere beim Setzen eines nahen Trogs dorthin umziehen lassen.

### HOF-05 · Abgebaute Tröge, Fässer und Bienenstöcke verlieren still ihren Inhalt

- **Schwere / Art:** mittel · technisch
- **Fundstelle:** `sim/building.js:437–446` (nur `block.chest` ist geschützt), `sim/farm.js:636`, `:667`
- **Was passiert:** Trog: Bis zu 20 Futter verschwinden am nächsten Morgen. Fass: Der Auftrag bleibt an der alten Stelle liegen, das neu gesetzte Fass daneben weiß nichts davon, die Zutaten wirken verloren. Nur ein Fass auf genau derselben Zelle bringt sie zurück. Bienenstock: Fertiger Honig verfällt. In keinem Fall kommt eine Warnung.
- **Beleg:** nachgestellt (`behaelter.txt`). Der Futterverlust war der einzige Verstoß im Zufallslauf (22-mal, `erhaltung.txt`).
- **Vorschlag:** Wie bei der Truhe ablehnen, solange etwas darin ist, oder den Inhalt beim Abbauen ins Inventar legen.

### HOF-06 · Ein gesetzter Obstbaum lässt sich nie wieder entfernen

- **Schwere / Art:** mittel · fachlich
- **Fundstelle:** `sim/farm.js:224–234` (`farm.harvest`), `:250–256` (`farm.clear`), `content/blocks.js:24` (`breakable: false`)
- **Was passiert:** Ernten meldet „nicht reif“, Einebnen lehnt das besäte Beet ab, Abbauen ist nicht erlaubt. Bäume sterben nie, das Beet ist also dauerhaft belegt, auch bei einem Fehlgriff mitten im Hof. Eine falsch gesäte einjährige Pflanze blockiert ebenso, aber nur bis zum Ende ihrer Jahreszeit.
- **Beleg:** nachgestellt (`behaelter.txt`). In Auftrag 7F und Vertrag habe ich keine Festlegung dazu gefunden.
- **Vorschlag:** Entfernen mit der Axt oder über Abbauen mit kurzer Rückfrage erlauben, der Setzling darf verloren sein.

### HOF-07 · Heddas „Saat der Jahreszeit“ ist vor dem Finale oft nicht säbar

- **Schwere / Art:** mittel · fachlich
- **Fundstelle:** `sim/village.js:530` (Auswahl ohne Filter), `content/people/unlocks.js:40`
- **Was passiert:** Die Belohnung ab Ruf 8 zieht aus allen Pflanzen der Jahreszeit. Darunter ist Glimmersaat, die vor dem Finale mit „Glimmerpflanzen wachsen erst nach dem Finale“ abgelehnt wird: 15 von 56 Lieferungen in vier Jahren, im ersten Jahr an Tag 36, 40, 44 und 48 hintereinander. Umgekehrt verschenkt sie drei Obstbaumsetzlinge auf einmal (Wert 480 bis 600 Münzen), die es bei Fabius erst ab Ruf 3 einzeln zu kaufen gibt.
- **Beleg:** nachgestellt (`geschenk.txt`)
- **Vorschlag:** Bäume ausnehmen und Glimmersaat erst nach dem Finale zulassen, so wie es `petGift` in `content/farm.js` schon tut.

### HOF-08 · Die Eisenhacke kann nichts, was die Kupferhacke nicht kann

- **Schwere / Art:** mittel · fachlich
- **Fundstelle:** `content/recipes.js:64` (Kraft: Holz 3, Kupfer 2, Eisen 2, Glimmer 1), `:68` (immer 1 Feld), `content/people/unlocks.js:43–46`
- **Was passiert:** Die Eisenhacke kostet 330 Münzen oder 3 Eisenbarren und verhält sich genau wie die Kupferhacke für 180. Branniks Belohnungen bei Ruf 6 und Ruf 9 bestehen je zur Hälfte aus ihr. Dazu kommt: Ein Beet wird nur einmal gehackt, nach der Ernte bleibt Ackerboden. Hacken sind deshalb generell ein schwacher Kauf.
- **Beleg:** am Code belegt
- **Vorschlag:** Bessere Hacken mehrere Felder je Schlag bearbeiten lassen. Das Feld `power` ist dafür schon da.

### HOF-09 · Die 24 neuen Pflanzen kann man nur verkaufen

- **Schwere / Art:** mittel · fachlich
- **Fundstelle:** `content/recipes.js:131` ff. (Gerichte), `content/farm.js` (Pflanzen aus 7F)
- **Was passiert:** Radieschen, Gurke, Zwiebel, Apfel, Kirschen, Lavendel und alle übrigen Ernten aus 7F kommen in keinem Rezept vor, kein Laden kauft sie, niemand im Dorf fragt danach. Es bleibt die Versandkiste. Wer Äpfel erntet, erwartet Apfelkuchen.
- **Einordnung:** Der Bericht 7G nennt Gerichte aus 7F als mögliche Ergänzung, als offener Punkt steht es nicht im Plan.
- **Beleg:** am Code belegt, per Skript für alle 24 bestätigt (`abhaengig.txt`)
- **Vorschlag:** Sechs bis zehn Zeilen in `DISHES`, dazu ein paar Ankäufe und Dorfaufträge.

## Niedrig

### HOF-10 · Die Stärke eines Gerichts erfährt man erst nach dem Essen

- **Art / Fundstelle:** fachlich · `ui/hud.js:1522`, `ui/panels.js:320–340`
- **Was passiert:** Inventar und Kochfenster nennen Energie, Zutaten und Dauer der Herstellung, aber nicht, dass zwölf Gerichte Tempo, Licht oder Ausdauer geben. Erst danach erscheint die Anzeige am Rand.
- **Beleg:** am Code belegt (kein Zugriff auf `buff` in Koch-, Laden- und Tagebuchfenster)
- **Vorschlag:** Eine Zeile „macht flink · 3 Minuten“ am Gericht.

### HOF-11 · Minzsaat als Belohnung bei Rosweth ist keine

- **Art / Fundstelle:** fachlich · `content/people/unlocks.js:68`, `content/recipes.js:297–305`
- **Was passiert:** Die Freischaltung bei Ruf 4 öffnet Minzsaat in der Gärtnerei. In der Versandkiste ist sie vom ersten Tag an zum gleichen Preis bestellbar.
- **Beleg:** am Code belegt
- **Vorschlag:** Minze aus `CATALOG` nehmen oder etwas anderes freischalten.

### HOF-12 · Ausgewachsene Bäume nehmen Wasser an, ohne dass es wirkt

- **Art / Fundstelle:** fachlich · `hof.js:130–132`, `sim/farm.js:190–207`, `sim/village.js:564–569`
- **Was passiert:** Am ausgewachsenen Apfelbaum steht im Frühling „Gießen“, es kostet eine Füllung und Kraft und ändert nichts. Rosweths Morgenhilfe (vier Beete) unterscheidet ebenfalls nicht und kann sich an solchen Bäumen erschöpfen, während Möhren trocken bleiben.
- **Beleg:** Gießen nachgestellt (`baum.txt`), Rosweths Hilfe am Code belegt
- **Vorschlag:** Ausgewachsene Bäume an beiden Stellen ausnehmen.

### HOF-13 · Zweimal streicheln genügt für immer

- **Art / Fundstelle:** fachlich · `sim/farm.js:645–650`, `:320`
- **Was passiert:** Die Laune sinkt nur bei Hunger. Ein neues Tier startet bei 3, nach zwei Tagen Streicheln steht es bei 5 und gibt dauerhaft doppelt. Tägliche Zuwendung hat danach keinen Sinn mehr. Glimmerwesen verlieren dagegen ohne Streicheln Laune.
- **Beleg:** am Code belegt
- **Vorschlag:** Wenn das Streicheln ein Ritual bleiben soll, die Laune ohne Zuwendung langsam bis 3 sinken lassen. Sonst so lassen.

### HOF-14 · Bauernbrot ist im Sommer konkurrenzlos, einige aufwendige Waren lohnen kaum

- **Art / Fundstelle:** fachlich · `content/recipes.js:216`, `:134`
- **Was passiert:** 2 Weizen (12) werden Mehl (30), 4 Weizen (24) ein Brot (85). Gerechnet je Beet und Sommer sind das etwa 112 Münzen gegen 60 für die beste Rohware (Melone). Maisbrot (× 1,07), Kürbisbrot (× 1,11) und Stoff (× 1,13) bringen für mehr Arbeit fast nichts über den Zutatenwert, üblich ist × 1,4.
- **Beleg:** gerechnet (`schleifen.txt`, `pflanzen.txt`), im Jahreslauf trägt Brot die fleißige Spielweise (`jahr.txt`)
- **Vorschlag:** Mehl auf etwa 18 senken, die drei schwachen Waren auf etwa × 1,3 heben.

### HOF-15 · Kraft begrenzt den Tag kaum

- **Art / Fundstelle:** fachlich · `sim/clock.js` (`MORNING`), `sim/farm.js:598–618`
- **Was passiert:** Mit 30 bis 45 Beeten bleiben abends mindestens 61 von 100 Kraft. Erst bei 90 Beeten und über 200 Handgriffen wird es knapp. Ein Wassergraben neben den Beeten gießt sie zudem im Umkreis von drei Feldern von selbst. Kraft aus Essen und die Ausdauer-Gerichte haben auf dem Hof dadurch wenig Bedeutung.
- **Einordnung:** Passt zur Vorgabe „nichts drängt“, deshalb eher Hinweis als Fehler. Graben im Gestein habe ich nicht mitgerechnet.
- **Beleg:** nachgestellt im Rechenmodell (`jahr.txt`)
- **Vorschlag:** Nichts erzwingen. Beim Abstimmen der Gerichte den Nutzen eher in Tempo und Licht legen.
