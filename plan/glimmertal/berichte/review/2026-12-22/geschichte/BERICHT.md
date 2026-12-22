# Review `geschichte` (GESCH) · Geschichte, Dorf, Texte

Stand 22.12.2026, `main` 2f3441b. Fundstellen relativ zu `assets/js/os/store/apps/glimmer/`.

## Gesamturteil

Technisch ist die Geschichte robust: Sie läuft vom Absturz bis zum Abspann in beiden Spielweisen ohne Ablehnung durch, und in keinem der nachgestellten Grenzfälle entsteht eine Sackgasse. Erzählerisch ist sie zu dünn. Der rote Faden (Leuchtbaum, erlöschendes Tal, Former) steht im Plan, aber nicht in den Kapiteln. Die Auflösungen und Wegweiser zum nächsten Kapitel erscheinen nicht auf dem Spielbildschirm, und jede Person im Dorf sagt nach ihrem einzigen Auftrag nur noch einen Satz.

Befunde: 0 kritisch, 7 hoch, 13 mittel, 5 niedrig.

### Was gut ist

- Zustimmungen überstehen Tage, Ortswechsel und den Wechsel friedlich/kämpfen. Alle Folgen eines Schritts gelten ganz oder gar nicht.
- Vorzeitig überbaute Brücke, zugebaute Ziele und verbrauchtes Erz blockieren nichts. Der Story-Stein lässt sich rufen.
- Alle zwölf Nebengeschichten, das Folgejahr und die vier Feste sind bis zum Ende erreichbar, ebenso alle Freundschaftsstufen.
- Die Bewohner haben eigene Stimmen. Hedda, Gerda, Pim und Selma sind sofort erkennbar. Die Nebengeschichten sind der beste Text des Spiels.
- Anrede mit und ohne Namen ist sauber, ebenso die Form für zwei Spielerinnen. Rechtschreibfehler habe ich in den Spieltexten nicht gefunden.
- Die 14 Inschriften erzählen eine schöne Vorgeschichte. Sie müsste nur im Hauptweg vorkommen.

### Geprüft

- Gelesen: `sim/story.js`, `village.js`, `thread.js`, `encounters.js`, alle Kapitel, Personen, Inschriften und Gesten, die Orte der Kapitel, `ui/village.js`, `ui/credits.js`, `ui/journal.js`, dazu die Zeichenketten der übrigen Ansichten.
- In Node nachgestellt, mit echter Welt (Generator 2) und zwei Figuren: ganzer Durchlauf in beiden Spielweisen (`durchlauf.txt`), Grenzfälle (`grenzfaelle.txt`), ein Jahr Dorfgespräche (`jahr.txt`), Nebengeschichten und Feste (`nebengeschichten.txt`), Festsatz an Folgetagen (`festsatz.txt`), Bedarf der Bitten (`bedarf.txt`). Skripte in `skripte/`.

### Nicht geprüft

- Kein eigener Browserlauf. Aussagen zur Anzeige beruhen auf dem Code. Wie sich die Geschichte anfühlt, berichten `spiel-1` und `spiel-2`.
- Die Skripte stellen Figuren direkt ans Ziel. Ob jeder Weg zu Fuß begehbar ist, gehört zu `welt`.
- `content/places/weidenhang.js` nur auf Anker und Ballon durchsucht. Die Texte in `content/farm.js` nicht einzeln lektoriert.
- Klang und zwei Geräte über das Netz.
- Welten mit Generator 1 nur am Code: Dort gibt es drei Adern im Ort, Ersatz verkauft Fabius ab Ruf 5.

## Zustandsautomaten

Alle Schritte außer den Stationen verlangen beide Figuren in Reichweite des Ziels. „Tagebuch ×2“ heißt: beide drücken im Tagebuch den Knopf des Schritts. Der Ausweg gilt, wenn etwas dazwischenkommt.

### Hauptgeschichte

| Kapitel / Schritt | Bedingung | Auslöser | Folge | Ausweg, Urteil |
| --- | --- | --- | --- | --- |
| prolog / bruchlandung | – | Tagebuch ×2 | – | jederzeit wiederholbar |
| prolog / glimmerfaden | – (keine Nacht nötig, GESCH-20) | Tagebuch ×2 | Faden | wie oben |
| prolog / ankunft | Heddas Auftrag fertig | Tagebuch ×2 am Marktplatz | Kapitel zu Ende | 4 Planken, immer herstellbar |
| altwald / start | prolog fertig | Tagebuch ×2 | – | Stein rufen |
| altwald / bruecke | je 5 Planken | Tagebuch ×2 | Brücke, je −5 Planken | belegte Lücke zählt als Brücke |
| altwald / schrein | Faden trifft Boden am Tor | Tagebuch ×2 | – | Faden neu halten |
| altwald / waechter | – | 2 Treffer abwechselnd oder gleiche richtige Antwort | – | Antwort änderbar, Spielweise umschaltbar |
| altwald / gabe | – | Tagebuch ×2 | Formstab | – |
| spiegelsee / start | altwald fertig | Tagebuch ×2 | – | Stein rufen |
| spiegelsee / schleuse | zwei Stationen | je ein Knopf | Schütz offen | Reihenfolge egal |
| spiegelsee / waechter, gabe | – | wie Altwald | Wasserform | – |
| kammgebirge / start | spiegelsee fertig | Tagebuch ×2 | – | Stein rufen |
| kammgebirge / erzader | eine trägt 1 Glimmererz | Tagebuch ×2 | nichts verbraucht | 141 weitere Erze in der Testwelt, Fabius |
| kammgebirge / winde | zwei Stationen | je ein Knopf | Gatter offen | – |
| kammgebirge / waechter, gabe | – | wie Altwald | Steinruf | – |
| daemmermoor / start | kammgebirge fertig | Tagebuch ×2 | – | Stein rufen |
| daemmermoor / moorlichter | zwei Stationen | je ein Knopf | Tor offen | – |
| daemmermoor / waechterin, gabe | – | wie Altwald | Lichtsaat | – |
| finale / start | daemmermoor fertig | Tagebuch ×2 | – | Stein rufen |
| finale / ballon | **eine** trägt 2 Stoff, beide je 3 Planken | Tagebuch ×2 | −2 Stoff, je −3 Planken | übergeben, weben oder kaufen (GESCH-11) |
| finale / aufstieg | beide im Korb (Umkreis 2) | „Aufsteigen“ oder Tagebuch ×2 | Fahrt | Meldung führt in die Irre (GESCH-06) |
| finale / inseln | zwei Stationen | je ein Knopf | Sturmwand A weg | springen kostet nichts, Ballon fährt erneut |
| finale / krone | – | 4 Treffer oder gleiche richtige Antwort | Sturmwand B weg | wie Wächter |
| finale / vereint | Faden trifft das Herz | Tagebuch ×2 | Krone leuchtet | Faden neu halten |
| finale / gabe, abspann | – | Tagebuch ×2, dann Abspann | Freies Formen | Abspann wiederholbar |
| folgejahr / jahr | 1 Nebengeschichte fertig | von selbst | – | – |
| folgejahr / geschichten | 12 Nebengeschichten fertig | von selbst | Anzeige endet | GESCH-13 |

### Nebengeschichten (nach dem Finale)

Jede beginnt ab dem genannten Ruf. Ein Gespräch genügt je Tag für +1, alle Schwellen sind also nach höchstens vier Gesprächstagen offen. „Bringen“ zählt nur das Inventar der Handelnden. Ohne Material kommt `no_material`, ohne Partnerin `out_of_reach`. Beides lässt sich jederzeit nachholen.

| Person | Ruf | Schritte | Belohnung | Lauf |
| --- | --- | --- | --- | --- |
| Hedda | 3 | reden · 6 Planken · zu zweit | 3 Laternen | ok |
| Brannik | 4 | reden · 1 Glimmererz · 2 Eisenbarren | Glimmerhacke | ok |
| Lotte | 3 | reden · 3 Mehl · zu zweit | 2 Erdbeerkuchen | ok |
| Ole | 4 | reden · 2 Glas · zu zweit | 4 Grünkohlsaat | ok |
| Mira | 4 | reden · 2 Stoff · zu zweit | Tisch | ok |
| Pim | 3 | reden · 2 Wolle · zu zweit | 4 Maissaat | ok |
| Rosweth | 4 | reden · 3 Erde · zu zweit | Glimmerkanne | ok |
| Anselm | 3 | reden · 2 Stroh · zu zweit | Bienenstock | ok |
| Gerda | 3 | reden · 2 Rüben (nur Herbst) · zu zweit | Fass | ok |
| Jorin | 3 | reden · 4 Zaunstücke | 10 Holz | ok |
| Selma | 4 | reden · zu zweit | 4 Glas | ok |
| Fabius | 3 | reden · 1 Laterne, nur an Tag 3, 8, 12 | 4 Tomatensaat | ok |

Die zwölf ersten Aufträge laufen alle gleich: annehmen, Ware bringen, abschließen, einmal im Spiel.

## Befunde · hoch

### GESCH-01 · Die Hauptgeschichte erzählt ihren eigenen roten Faden nicht
**hoch · fachlich** · `content/chapters/*.js`, `sim/story.js:71`, `ui/start.js:229`, `content/lore.js:19,30`

**Was passiert:** Wer nur den Kapiteln folgt, erfährt nie, dass das Tal erlischt, was der Leuchtbaum ist und wer die Former waren. Das Wort „Leuchtbaum“ steht in keinem Kapiteltext. Dass das Licht erlischt, steht nur im Startmenü. Im Finale heißt es plötzlich „Der letzte Wächter hält die Krone im Sturm“ (`finale.js:80`), ohne dass je von einer Krone die Rede war. Auch die Herkunft der Schatten bleibt offen: Laut Plan kommen sie von der verirrten Wächterin, der Text sagt nur „Die Former-Wächterin irrt im Schatten“ (`daemmermoor.js:43`). Erklärt wird alles nur in den freiwilligen Inschriften, zum Beispiel Nr. 3, 10 und 14.
**Beleg:** am Code belegt (Volltextsuche über alle Spieltexte).
**Vorschlag:** Je Kapitel zwei bis drei kurze Erzählmomente ergänzen und die Leitfrage im Prolog setzen (Hedda oder Mira sagt, was mit dem Tal los ist). Dafür die Grenze `TEXT_MAX = 120` für Erzähltexte lösen.

### GESCH-02 · Auflösung und Wegweiser am Ende jedes Kapitels erscheinen nicht auf dem Spielbildschirm
**hoch · technisch** · `sim/story.js:796-800` (`storyView`)

**Was passiert:** Nach dem letzten Schritt springt die Anzeige sofort auf das nächste Kapitel. Die Schritte `frei` zeigt sie nie. Damit fehlt „Westlich vom Hof verstummen die Tiere. Dort wartet der Story-Stein am Altwald.“ (`prolog.js:47`), „Der Altwald erwacht …“ (`altwald.js:76`) und nach dem Abspann „Das Tal leuchtet wieder. Der Ballon fährt euch jederzeit …“ (`finale.js:120`). Damit fehlt auch der Hinweis, dass der Ballon ab jetzt frei fährt. Auch eine neue Gabe wird nur beim Formstab gemeldet (`play.js:308`). Die Texte stehen nur im Tagebuch unter „Verlauf“.
**Beleg:** nachgestellt (`durchlauf.txt`, letzte Zeilen: sechs `frei`-Schritte nie gezeigt).
**Vorschlag:** Den Abschlusstext als Karte zeigen, bis jemand sie schließt, und für jede Gabe einen Satz mit Bedienung melden.

### GESCH-03 · Nirgends steht, dass man im Tagebuch zustimmt, und die Partnerin erfährt nicht, dass man wartet
**hoch · fachlich** · `play.js:707-728` (`useNow`), `ui/hud.js:317`, `ui/journal.js:468-484`

**Was passiert:** Der erste Auftrag lautet „Trefft euch am Landeplatz“. Beide stehen dort, und nichts geschieht. „Benutzen“ am Story-Stein, an Hebeln, Moorlichtern oder Harfen tut nichts. Man muss das Tagebuch öffnen und dort „Kapitel beginnen“ oder „Zustimmen“ drücken. Kein Schritttext nennt das. Hat eine zugestimmt, sieht die andere das nur, wenn sie selbst das Tagebuch öffnet, denn die Anzeige kennt die Stimmen nicht.
**Beleg:** am Code belegt. Durchlauf 1 berichtet dasselbe („sie erfährt nicht, dass A wartet“).
**Vorschlag:** „Benutzen“ am Ziel soll zustimmen. Im Schritt oben links „Lina wartet auf dich“ und die Taste zeigen.

### GESCH-04 · Nach dem ersten Auftrag sagt jede Person für immer denselben Satz
**hoch · fachlich** · `sim/village.js:363-364`

**Was passiert:** Jede Person hat für „Reden“ drei eigene Sätze: Begrüßung, vertraut, Auftrag erledigt. Sobald der Auftrag fertig ist, kommt nur noch der dritte. Er bezieht sich zudem auf einen einzelnen Tag. Hedda sagt jeden Tag „Die Bank steht morgen vor dem Rathaus“, Lotte jeden Tag „Hier ist euer Laib“. Bei täglichem Reden und Auftrag an Tag 8 hört man in einem Jahr 45-mal denselben Satz. Den vertrauten Satz (`familiar`) verdrängt der erledigte Auftrag. Selbst nach einer Nebengeschichte kommt der alte Auftragssatz wieder.

| Quelle je Person | Sätze | Wann wiederholt er sich |
| --- | --- | --- |
| Begrüßung | 1 | ab dem 2. Tag |
| vertraut (ab Ruf 3) | 1 | ab dem 5. Tag, nach dem Auftrag weg |
| Auftrag erledigt | 1 | jeden Tag, ohne Ende |
| Fest vor dem Finale | 4, für alle zwölf gleich | am selben Tag bei der zweiten Person |
| Fest nach dem Finale | 4, teils eigene | jedes Jahr |
| Geschenk | 1 | jedes Geschenk |

**Beleg:** nachgestellt (`jahr.txt`). Der Plan führt nur die Doppelung bei Hedda in Gruß und Auftragskasten als offenen Punkt.
**Vorschlag:** `quest.done` nur am Tag des Abschlusses. Danach eine Reihe aus 6–10 Sätzen je Person nach Jahreszeit, Wetter, Ruf und Kapitelstand.

### GESCH-05 · Die Kapitel sind Anweisungen ohne Figuren, und das Dorf bemerkt sie nicht
**hoch · fachlich** · `content/chapters/*.js`, `sim/village.js:60`

**Was passiert:** Alle 38 Schritttexte zusammen haben 653 Wörter. Der ganze Bogen besteht aus 58 bis 60 Handlungen, der automatische Lauf der Abnahme 7Q dauert knapp zehn Minuten. Keine Bewohnerin tritt in einem Kapitel auf. Ole hinterlässt eine „Nachricht“, Brannik „braucht Glimmererz“, aber beide erwähnen das im Gespräch nie. Das Dorf kennt nur zwei Zustände, vor und nach dem Finale. Wer gerade den See gerettet hat, hört von Ole weiter etwas über Bretter. Die Kapitel 1 bis 4 haben zudem denselben Ablauf: Stein, Mechanik, Wächter, Gabe. Der Bogen steigt deshalb nicht an.
**Beleg:** nachgestellt (Zählung in `durchlauf.txt`) und am Code belegt.
**Vorschlag:** Je Kapitel eine Person zum Auftakt und zum Abschluss sprechen lassen und je Person einen Satz pro abgeschlossenem Kapitel. Das passt zu den Cutscene-Ideen in `plan/glimmertal/cutscenes.md`.

### GESCH-06 · „Aufsteigen“ im Finale verweist auf die Hofprobe im Startmenü
**hoch · technisch** · `ui/hud.js:136`, `play.js:676`

**Was passiert:** Beide reparieren den Ballon. Eine steigt ein und drückt „Aufsteigen“, bevor die andere im Korb steht. Es erscheint „Das geht hier noch nicht – starte die Hofprobe im Startmenü.“ Das klingt, als sei man im falschen Spiel. Der allgemeine Text für `locked` hat für `story.agree` keine eigene Fassung.
**Beleg:** nachgestellt (Ablehnung `locked` und Text aus `hud.js`, `grenzfaelle.txt`), Anzeige am Code belegt.
**Vorschlag:** Eigene Sätze für `story.agree`, hier „Steigt beide in den Korb, dann geht es los.“ Den allgemeinen Text ohne Hofprobe formulieren.

### GESCH-07 · Die Rätsel brauchen zwei Figuren, aber keine Zusammenarbeit
**hoch · fachlich** · `sim/story.js:687-704`, `ui/journal.js:475-483`

**Was passiert:** „Spielt beide zugleich, dann treibt der Wind die Sturmwand vom Steg“ (`finale.js:69`) heißt in der Praxis: Jede läuft zu einer Station und drückt im Tagebuch „Erste Station bedienen · x / y / z“. Zeitgleich muss nichts sein, die erste Stimme gilt auch fünf Tage später noch. Schleuse, Winde, Moorlichter und Harfen sind derselbe Vorgang mit anderem Namen. Zu beobachten, zu besprechen oder zu verstehen gibt es nichts. Einzig der Schrein nutzt den Faden wirklich. Der Plan nennt Platten, Spiegel, Strahlen, Wasserstände und Kristalle.
**Beleg:** nachgestellt (alte Stimme gilt weiter), sonst am Code belegt. Die fehlenden Rätselarten stehen im Soll-Ist-Abgleich des Plans. Neu ist, dass auch die vorhandenen keine Absprache verlangen.
**Vorschlag:** Je Kapitel ein Rätsel, bei dem eine etwas sieht, das die andere bedient. Bei den Harfen ein Zeitfenster von wenigen Sekunden.

## Befunde · mittel

### GESCH-08 · Wächter fallen nach zwei Treffern und wehren sich nicht
**mittel · fachlich** · `altwald.js:60`, `spiegelsee.js:50`, `kammgebirge.js:57`, `daemmermoor.js:47`, `finale.js:84`

**Was passiert:** Jede schlägt einmal zu, dann ist der Kapitelgegner besiegt. Im Finale jede zweimal. Er schlägt nicht zurück, Waffe und Kraft spielen keine Rolle. Ein gewöhnlicher Schatten in der Nacht ist gefährlicher.
**Beleg:** nachgestellt. Leichte Kämpfe sind gewollt, dieser hat aber gar keinen Widerstand.
**Vorschlag:** Mehr Treffer und eine lesbare Gegenbewegung, der man zu zweit ausweicht.

### GESCH-09 · Eine falsche Rätselantwort bleibt ohne Reaktion
**mittel · technisch** · `sim/story.js:711-713`

**Was passiert:** Beide wählen „trennen“. Das Spiel nimmt es an, der Schritt bleibt, kein Text, kein Ton der Ablehnung. Das sieht aus wie ein Fehler. Es gibt nur zwei Antworten, die richtige ist jeweils am Wort zu erkennen („zusammenstehen“ oder „vorauseilen“).
**Beleg:** nachgestellt (`grenzfaelle.txt`, erster Fall).
**Vorschlag:** Der Wächter antwortet auf die falsche Wahl mit einem Hinweis. Eine dritte, plausible Antwort ergänzen.

### GESCH-10 · Mehrere Ablehnungen im Tagebuch nennen den falschen Grund
**mittel · technisch** · `play.js:666-673`, `ui/hud.js:127`

**Was passiert:**
- Krone ohne Faden: „… den Glimmerfaden am Tor halten“, dort gibt es kein Tor, sondern das Herz.
- Stein auf eine Zelle ohne Boden rufen: „Die andere Figur ist am Zug.“
- Im Korb ohne Partnerin, über das Tagebuch: „Dieser Kapitelschritt ist noch gesperrt.“
- Die Partnerin ist weggegangen, man selbst steht richtig: „Zu weit weg.“

**Beleg:** nachgestellt (Ablehnungen), Texte am Code belegt.
**Vorschlag:** Die Texte nach Bedingung und Schritt wählen und eine eigene Kennung für „Partnerin zu weit weg“ liefern.

### GESCH-11 · Beim Ballon reichen zwei Stoff nicht, wenn jede einen trägt
**mittel · technisch** · `content/chapters/finale.js:45-48`

**Was passiert:** Der Text sagt „Bringt zwei Stoff und je drei Planken mit“. Hat jede einen Stoff dabei, bleibt der Schritt gesperrt, und das Tagebuch wiederholt nur den Schritttext. Woher Stoff kommt (Webstuhl oder Fabius für 210 Münzen), steht nirgends. Für die Bitten der Nebengeschichten gilt dasselbe: „Bringt mir sechs Planken“ zählt nur das eigene Inventar.
**Beleg:** nachgestellt (`grenzfaelle.txt`, `nebengeschichten.txt`).
**Vorschlag:** Beide Bestände zusammenzählen. Sonst „eine von euch trägt zwei Stoff“ schreiben und Quelle nennen.

### GESCH-12 · Die Festtermine erfährt man nirgends
**mittel · fachlich** · `content/people/index.js:121`, `sim/village.js:44-45`

**Was passiert:** Feste sind am 12. Tag jeder Jahreszeit von 11 bis 17 Uhr. Kein Bewohner, kein Kalender, keine Anzeige sagt das. Wer an dem Tag nicht zufällig nach Lindhain geht, wartet ein ganzes Spieljahr (rund 13 Stunden). Das Folgejahr verlangt trotzdem „Feiert die Feste auf dem Marktplatz“.
**Beleg:** am Code belegt (kein Verweis auf Termine außerhalb der Festlogik).
**Vorschlag:** Hedda kündigt das Fest zwei Tage vorher an, dazu ein Satz auf der Morgenkarte und der Termin auf der Dorfseite.

### GESCH-13 · Das Folgejahr verlangt zwölf Nebengeschichten ohne Übersicht
**mittel · fachlich** · `ui/journal.js:720-742`, `content/chapters/folgejahr.js`

**Was passiert:** „Helft allen zwölf im Dorf, bis jede Geschichte erzählt ist.“ Wer schon fertig ist und wem noch Ruf fehlt, steht nirgends. Die Dorfseite im Tagebuch zeigt nur Herzen und Freischaltungen. Fabius ist nur an drei Tagen je Jahreszeit da und wird leicht zur Suche. Der Abschluss „Jede Geschichte in Lindhain ist erzählt“ erscheint wegen GESCH-02 nie.
**Beleg:** am Code belegt, Abschluss nachgestellt (`nebengeschichten.txt`: „Kapitel keins“).
**Vorschlag:** Auf der Dorfseite je Person Titel und Stand der Nebengeschichte, oben „7 von 12“.

### GESCH-14 · Drei Kapitel sagen nicht, wo sie beginnen
**mittel · fachlich** · `spiegelsee.js:24`, `kammgebirge.js:24`, `daemmermoor.js:23`

**Was passiert:** „Trefft euch am Story-Stein vor der Tiefmine“ oder „Hinter dem alten Steg ruft jemand“ nennt keine Richtung. Der einzige Text mit Richtung („Westlich vom Hof“) gehört zum Prologschluss und wird nicht gezeigt. Es bleiben der Leuchtpunkt am Ziel und die Karte im Tagebuch, auf die kein Text hinweist.
**Beleg:** am Code belegt.
**Vorschlag:** Richtung im Text nennen und eine Himmelsrichtung mit Entfernung an die Schrittanzeige hängen.

### GESCH-15 · Unter „Verlauf“ und „Wo waren wir?“ steht das Wort „null“
**mittel · technisch** · `ui/journal.js:792-797`

**Was passiert:** Bis der Abspann gesehen ist, liefert die Seite an zweiter Stelle `null`. `replaceChildren` macht daraus den Text „null“. Er steht bei jedem Öffnen von „Verlauf“ unter der Karte, auch beim Rückblick zum Spielstart.
**Beleg:** am Code belegt, von Durchlauf 2 im Browser gesehen.
**Vorschlag:** Vor `replaceChildren` mit `.filter(Boolean)` aussortieren, wie es `ui/village.js` tut.

### GESCH-16 · Der Festsatz steht noch Wochen später im Gespräch
**mittel · technisch** · `sim/village.js:327-328`

**Was passiert:** Mit Lotte am Fest reden, danach mit niemand anderem. An Tag 13, 20 und 40 begrüßt sie weiter mit „Wir schmücken den Brunnen mit den ersten Blüten.“ Der letzte Satz gilt beim Öffnen ohne Ablauf.
**Beleg:** nachgestellt (`festsatz.txt`).
**Vorschlag:** `villageTalk` nur am selben Tag zeigen. Der Zeitpunkt ist mit `tick` schon gespeichert.

### GESCH-17 · Versprochene Dinge im Dorf erscheinen nie
**mittel · fachlich** · `content/people/index.js`, `content/people/folgejahr.js`, `content/places/lindhain.js`

**Was passiert:** Die Texte sagen „Die Bank steht morgen vor dem Rathaus“, „Die Tafel hängt schief, aber sie hängt“, „Das Licht am Steg brennt jede Nacht“, „Die Linden stehen“ (am Hofweg). In der Welt ändert sich kein Block. Auch Glocke, Brunnen und Oles Steg im Dorf sucht man vergeblich, es gibt nur ein Wasserbecken. Gerda sagt „Mira sitzt meist am Fenster“, Miras Tagesablauf führt nie zu ihr. Ein Ballonwrack fehlt am Landeplatz. In einem Blockspiel fällt das besonders auf.
**Beleg:** am Code belegt: Die Dorfregeln schreiben nur Datensätze, keine Blöcke.
**Vorschlag:** Für vier bis sechs Aufträge ein kleines Bauwerk an festen Ankern setzen. Das ist die günstigste Art, Wirkung zu zeigen.

### GESCH-18 · Branniks Glimmererz lässt sich ihm nicht geben
**mittel · fachlich** · `kammgebirge.js:24,73`

**Was passiert:** Das Kapitel beginnt mit „Brannik braucht Glimmererz für seine Schmiede“ und endet mit „Nehmt Branniks Glimmererz mit“. Im Dorf nimmt er es nicht an, sein Geschenk ist ein Eisenbarren. Erst nach dem Finale bittet er in der Nebengeschichte darum, als wäre es neu. Der Auftrag des Kapitels bleibt damit offen.
**Beleg:** am Code belegt (`people/index.js`, einziges Vorkommen in `folgejahr.js`).
**Vorschlag:** Einen Schlussschritt „Bringt Brannik das Erz“ ergänzen.

### GESCH-19 · Die Inschrift über die Schatten widerspricht dem Spiel
**mittel · fachlich** · `content/lore.js:27`, `sim/creatures.js:362-373`

**Was passiert:** „Die Schatten sind kein Feind. Es sind Lichter, die ihren Weg verloren haben. Zeigt ihnen den Faden, dann folgen sie.“ Im Spiel weichen sie vor Licht zurück, sie folgen nichts. Man schlägt sie, und jeder lässt einen Glimmerfunken fallen. Wer der Inschrift glaubt, wird enttäuscht. Die Idee ist schöner als das Verhalten.
**Beleg:** am Code belegt.
**Vorschlag:** Schatten mit dem Faden heimleuchten lassen, mit demselben Funken als Lohn. Sonst den Satz ändern.

### GESCH-20 · „In der ersten Nacht“ findet morgens um sechs statt
**mittel · fachlich** · `content/chapters/prolog.js:28`

**Was passiert:** Der zweite Schritt lautet „In der ersten Nacht zerspringt der Glimmstein. Haltet die Hälften zusammen“. Er ist direkt nach dem Start am hellen Morgen lösbar. Der wichtigste Moment der Vorgeschichte wird so zu einem Knopfdruck neben dem Hofweg. Laut Plan zerspringt der Stein beim Absturz und in der Nacht (die Tabelle und der Fließtext widersprechen sich).
**Beleg:** nachgestellt (`grenzfaelle.txt`, Uhr 6:00).
**Vorschlag:** Den Text auf den Absturz beziehen. Oder den Schritt erst ab dem Abend anbieten und als kleine Szene zeigen.

## Befunde · niedrig

### GESCH-21 · „Verlauf“ zeigt alte Anweisungen statt einer Nacherzählung
**niedrig · fachlich** · `ui/journal.js:374`

**Was passiert:** Nach Wochen liest man unter „Wo waren wir?“: „Bringt je fünf Planken zur alten Brücke und stimmt gemeinsam der Reparatur zu.“ Das liest sich wie eine offene Aufgabe.
**Beleg:** am Code belegt.
**Vorschlag:** Je Schritt einen Satz in der Vergangenheit ergänzen.

### GESCH-22 · Das Tagebuch nennt die Partnerin „Andere Figur“
**niedrig · fachlich** · `ui/journal.js:169`, `play.js:668-673`

**Was passiert:** Namen sind bekannt, Dorf und Abspann nutzen sie. Im Tagebuch steht „Andere Figur“, „Die andere Figur ist am Zug.“
**Beleg:** am Code belegt, von Durchlauf 2 bestätigt.
**Vorschlag:** `playerNames` auch hier verwenden.

### GESCH-23 · Jahresfeste sprechen jedes Jahr vom ersten Jahr
**niedrig · fachlich** · `content/people/folgejahr.js:190,205`

**Was passiert:** „Lindhain feiert den ersten Frühling nach dem Leuchten“ und „drei Schritte länger als im letzten Jahr“ kommen auch im dritten Jahr wieder.
**Beleg:** am Code belegt.
**Vorschlag:** Diese Sätze nur beim ersten Besuch, danach eine zeitlose Fassung.

### GESCH-24 · Rosweth zählt zu wenige Augen
**niedrig · fachlich** · `content/people/folgejahr.js:123`

**Was passiert:** „Kommt beide und schaut sie euch an. Zwei Augen sehen mehr als eins.“ Zu zweit sind es vier.
**Beleg:** Textstelle.
**Vorschlag:** „Vier Augen sehen mehr als zwei.“

### GESCH-25 · Das Gestenrad nennt am Tablet die Taste Esc
**niedrig · fachlich** · `ui/avatar.js:446`

**Was passiert:** In der Mitte steht immer „Esc schließt“, auch ohne Tastatur.
**Beleg:** am Code belegt.
**Vorschlag:** Bei Berührung „Hier schließen“.

## Reihenfolge für die Nacharbeit

1. Kleine Eingriffe mit großer Wirkung: GESCH-02, 03, 06, 10, 15, 16.
2. Text und Daten: GESCH-01, 04, 05, 12, 13, 14, 18.
3. Spielgestaltung: GESCH-07, 08, 17, 19.
