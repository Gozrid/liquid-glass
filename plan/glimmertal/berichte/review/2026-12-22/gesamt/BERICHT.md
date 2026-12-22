# Glimmertal 1.0 · Review Gesamtsicht (GES)

22.12.2026 · Bereich `gesamt` · [gemeinsamer Auftrag](../../../../auftraege/review/2026-12-22.md) · geprüft auf `main`, Produktstand `655a49b`. Fundstellen ohne Ordner gelten relativ zu `assets/js/os/store/apps/glimmer/`.

## Gesamturteil

Glimmertal ist technisch weit und in der Breite fast vollständig: Hof, Dorf, Bauen, Speichern und Koop halten die Zusagen des Spielplans, die Richtwerte aus Abschnitt 8 sind fast alle erreicht. **Schwach ist der Teil, der das Spiel tragen soll: die gemeinsame Geschichte.** Alle Kapiteltexte zusammen haben 686 Wörter, vier Kapitel folgen demselben Ablauf, die Rätsel sind Knöpfe im Tagebuch, und ein Wächter fällt nach zwei Klicks. Für „Vollversion“ fehlt vor allem Spiel in der Geschichte, nicht weiterer Inhalt.

Die grünen Prüfungen belegen zuverlässig, dass Regeln, Speichern, Abgleich und der friedliche Hauptweg funktionieren. Sie belegen nicht, dass Menschen den Weg finden, dass er Spaß macht oder dass er mit Maus und Touch zu zweit spielbar ist.

**Befunde:** kritisch 0 · hoch 3 · mittel 8 · niedrig 4.

### Was gut ist

- **Verlässliches Fundament.** Eine Gastgeberin rechnet, jede Änderung hat eine Revision, beide Geräte tragen denselben Fingerabdruck. Rollenwechsel, Unterbrechung und Offline-Start sind mit zwei echten Profilen gespielt.
- **Der Hof hat Tiefe.** 40 Pflanzen, vier Jahreszeiten, Tiere, sieben Arten der Herstellung, vier Werkzeugstufen, Wasser, das Gräben folgt.
- **Die Gaben passen zum Bauen.** Formstab, Wasserform, Steinruf, Lichtsaat und Freies Formen verändern, was man am Hof tun kann. Das ist die beste Verbindung von Geschichte und Alltag.
- **Kein Druck, keine Strafe.** Nichts läuft ab, wer fällt, verliert nur etwas Kraft, „Friedlich“ ist jederzeit umschaltbar.
- **Freundschaft lohnt sich.** 24 Freischaltungen mit spürbarer Hilfe am Hof (Futter, Gießen, Holz, Karte).
- **Die Texte haben einen eigenen, warmen Ton**, besonders Bewohner und Nebengeschichten.
- **Ehrliche Berichte.** 7Q und 7I nennen ihre Prüfhilfen und Lücken selbst.

### Geprüft

- Spielplan Abschnitte 1 bis 8, Soll-Ist vom 07.12., Vertrag der Phase 7, Abnahmen 7Q und 7I.
- Alle Kapitel, Bewohner, Freischaltungen, Nebengeschichten, Pflanzen, Rezepte und die Regeln dazu, `play.js`, `hof.js`, Tagebuch, Startmenü.
- Inhalte gezählt ([zaehlung.txt](zaehlung.txt)), vier Punkte am echten Regelwerk nachgestellt (Wächter, falsche Antwort, Dorfgespräch, Wege) ([nachstellen.txt](nachstellen.txt)).
- Reine Prüfungen einmal ausgeführt: 769 von 769 grün in rund 34 s ([unit.txt](unit.txt)).
- Prüfcode von `7q`, seinen Hilfen und `lib.mjs` ganz, `7a`, `6i`, `2i-hof`, `3i-fest`, `3ui` und `3u` in den maßgeblichen Teilen, dazu eine Auswahl der reinen Prüfungen.

### Nicht geprüft

- **Kein eigener Browserlauf.** Aussagen zur Anzeige stammen aus dem Code. Die beiden Spieldurchläufe machen andere Subagents.
- Zielgeräte, echtes Netz, Klang, Bildrate und das Empfinden echter Spielerinnen. Die Spieldauern unten sind Schätzungen.
- Netz, Speicher, Hof, Welt, Bild, Ton und Bedienung im Detail (eigene Bereiche).

## 1 · Hält das Spiel, was der Spielplan verspricht?

„Erfüllt“ heißt: Das laufende Spiel schließt die Regel an, und eine Spielerin erreicht sie.

### Abschnitte 1 und 2 · Idee und Entscheidungen

| Zusage | Stand | Beleg |
| --- | --- | --- |
| Genau zwei, je eigenes Gerät, Codes per Messenger, kein Spielserver | erfüllt | `ui/lobby.js`, `net/*`. STUN von Google hilft beim Finden (`session.js:74`), im Katalog genannt |
| Nur gemeinsam spielbar, Welt hält bei Trennung an | erfüllt | `7q` Station `spiegelsee`: Takt steht |
| 3D-Blockwelt, zwei Kameras | erfüllt | `stage.js`, Taste V |
| Computer und Tablet gleichwertig | offen | Touch gebaut, auf keinem Gerät und nicht im Koop-Lauf gespielt (GES-11) |
| Handy mit kleiner Sichtweite | **nicht umgesetzt** | überall sechs Teilstücke (GES-09) |
| Tag 10, 14 oder 20 Minuten, vier Jahreszeiten zu 14 Tagen | erfüllt | `ui/start.js`, `sim/clock.js` |
| Zwölf Bewohner mit Tagesablauf, Freundschaft, Nebengeschichte | erfüllt, Gespräche dünn | GES-05 |
| Orte von Hand, Wildnis erzeugt | erfüllt | `world/features.js` (neue Welten, Generator 2) |
| Baumeister für Hof, Dorf **und weitere Orte** | teilweise | nur Hof und Dorf wählbar (GES-08) |
| Nachts Hofweg erkennbar, Höhlen dunkel | erfüllt | Tor `1i-licht` |
| Leichte Kämpfe, Wächter, „Friedlich“ | teilweise | Schatten und Waffen ja, Wächter ohne Gegenwehr (GES-03) |
| Figuren-Editor, Anrede mit Namen | erfüllt, Tagebuch ausgenommen | GES-12 |
| Nur Gesten und Markierungen | erfüllt | `content/gestures.js` |
| Stand auf beiden Geräten, Export als Datei | erfüllt | `7q` Stationen `wechsel1`, `offline` |
| Alles aus Code, kein Build | erfüllt | Paket mit 95 Dateien, keine Bild- oder Tondatei |

### Abschnitt 3 · Geschichte

| Zusage | Stand | Beleg |
| --- | --- | --- |
| Prolog, vier Kapitel, Finale, sechs Gaben | erfüllt | `content/chapters/*` |
| Zwei Steinhälften leuchten bei Nähe, Glimmerfaden | erfüllt | `render/actors.js`, `sim/thread.js` |
| Prolog mit Absturz, erster Nacht, erstem Feld | teilweise | wird erzählt, nicht gespielt. „In der ersten Nacht“ kommt morgens nach einem Klick (`content/chapters/prolog.js:28`) |
| See: Tauchen, Schleusen, Wasserstände | teilweise | eine Schleuse öffnet einmal, kein Tauchen, kein Wasserstand als Rätsel (GES-01) |
| Kammgebirge: Brannik braucht Glimmererz, Mine, Halle | teilweise | Ader und Halle da. Brannik nimmt das Erz erst in der Nebengeschichte nach dem Finale (`content/people/folgejahr.js:61`) |
| Moor: verirrte Wächterin statt Bösewicht | erfüllt, in zwei Sätzen erzählt | `content/chapters/daemmermoor.js:43` |
| Finale mit Ballon, Krone, Abspann | erfüllt | `7q` Station `finale` |
| Kapitel an Jahreszeit gebunden | Entscheidung: nein | technik.md 16 |
| Danach neue Pflanzen, Nebengeschichten, Feste, Ballonfahrt | erfüllt | drei Glimmerpflanzen, drei Glimmerwesen, zwölf Nebengeschichten |
| Story-Stein, beide stimmen zu, Stein rufen | erfüllt | `sim/story.js:677` |
| Kapitel brauchen etwas von Hof oder Dorf | teilweise | Planken liegen im Startgepäck, nur das Finale verlangt Stoff (GES-04) |
| Gemeinsame Entscheidungen: jede wählt, Wahl der anderen sichtbar | teilweise | nur Rätsel mit richtiger Antwort, keine Entscheidung mit Folgen (GES-01, GES-06) |
| Tagebuch, „Wo waren wir?“, Karte mit Markierungen | erfüllt | `ui/journal.js:371` |
| Rätsel für zwei: Platten, Spiegel, Wasserstände, Kristalle | **offen bis auf den Faden** | GES-01 |
| Freundschaft über Gespräche, Geschenke, Aufträge, für beide gemeinsam | erfüllt | `sim/village.js:358` |

### Abschnitt 4 · Spielsysteme

| Zusage | Stand | Beleg |
| --- | --- | --- |
| Tag 6 bis 2 Uhr, fünf Wetter, Schlaf zu zweit | erfüllt | `content/farm.js:29`, Bett ab 18 Uhr |
| Energie, milde Folgen, Tisch-Bonus | erfüllt | `sim/clock.js`, `hof.js:112` |
| Felder, Düngen, Obstbäume, Glimmerpflanzen | erfüllt, viele ohne Verwendung | GES-07 |
| Fünf Hoftiere, Glimmerwesen, eigene Ställe | erfüllt | vier Tiere und Bienen |
| Rezeptbuch füllt sich durch Freundschaft und Geschichte | teilweise | 5 von 167 Rezepten (GES-13) |
| Gerichte mit Stärken | erfüllt, anders benannt | 12 von 40: Tempo, Licht, Ausdauer |
| Versandkiste, neun Läden, Fabius, gemeinsames Geld | erfüllt | `sim/trade.js` |
| Werkzeuge in vier Stufen | erfüllt | Hacke, Kanne, Spitzhacke, Axt |
| Wasser, Gaben, Bauvorschläge, Fotos, Möbel mit Funktion | erfüllt | `sim/water.js`, `sim/building.js`, `ui/photo.js` |
| Höhlen, Ruinen, Schätze, Inschriften | erfüllt in neuen Welten | 14 Inschriften |
| Schatten, Wesen je Gegend, vier Waffen, Fallen, Wiederbeleben | erfüllt | Tor `7a` spielt es mit zwei Profilen |
| Wächter „setzt auf Zusammenspiel“ | teilweise | nur Abwechseln (GES-03) |
| Gesten und Emotes | erfüllt | `content/gestures.js` |
| Kleidung aus Laden, Geschichte, Webstuhl | erfüllt | `content/looks.js` |

### Abschnitte 5 bis 7 · Welt, Zusammenspiel, Phasen

| Zusage | Stand | Beleg |
| --- | --- | --- |
| Endliche Welt, weiche Übergänge | erfüllt | 192 × 64 × 192 |
| Moorturm | **fehlt** | kein Ort in `content/places/` (GES-08) |
| Leuchtbaum in der Talmitte | **fehlt** | nur die Krone über den Himmelsinseln (GES-08) |
| Verbinden unter einer Minute | lokal erfüllt | mit Messenger und echtem Netz offen |
| Updates halten den Spielstand | erfüllt | Updates von 0.6 bis 0.95 geprüft |
| Phase 7 auf Zielgeräten | offen | im Plan so genannt |

### Abschnitt 8 · Richtwerte

| Inhalt | Soll | Ist |
| --- | --- | --- |
| Kapitel | Prolog, 4, Finale | erreicht, dazu „Ein Jahr danach“. Der Store zählt es mit und nennt sieben Kapitel |
| Gegenden | 7 und Wildnis | erreicht |
| Bewohner · Läden · Feste | 12 · – · 4 | 12 · 9 · 4 |
| Wächter · Gaben | 5 · 6 | 5 · 6 |
| Pflanzen · Gerichte | ≈ 40 · ≈ 40 | 40 · 40 |
| Blockarten | ≈ 120 | 126, davon 113 abbaubar |
| Tiere | 5 und Glimmerwesen | 4 und Bienen, 3 Glimmerwesen |
| Spieljahr | ≈ 13 Stunden | 13,1 Stunden bei 14 Minuten je Tag |

## 2 · Ist es als Spiel gut?

### Geschätzte Spieldauer

Die Roboterzeit stammt aus `7q` (Lauf `2026-12-07-main-01`) und enthält Unterbrechungen und Prüfungen. Der Roboter läuft mit normalem Tempo, kennt aber jeden Weg. Die Zeit für Menschen ist geschätzt.

| Abschnitt | Roboter | Menschen, geschätzt | Was man tut |
| --- | --- | --- | --- |
| Prolog | 30 s | 10–20 min | zustimmen, zum Dorf gehen, vier Planken abgeben |
| Altwald | 28 s | 5–10 min | Brücke bestätigen, Faden halten, Wächter |
| Spiegelsee | 36 s | 5–8 min | zwei Stationen, Wächter |
| Kammgebirge | 25 s | 5–8 min | ein Erz abbauen, zwei Stationen, Wächter |
| Dämmermoor | 45 s | 5–8 min | zwei Stationen, Wächter |
| Stoff beschaffen | übersprungen | 30–100 min | auf Fabius warten oder Schaf und Webstuhl |
| Finale mit Abspann | 80 s | 10–20 min | Ballon, zwei Harfen, Wächter, Faden, Abspann |
| **Geschichte ohne Stoff** | **rund 4 min** | **40–75 min** | |
| Nebengeschichten | – | 2–4 h, über viele Tage | 33 Schritte: 12 Gespräche, 12 Lieferungen, 9 gemeinsame Gänge |
| Ein Spieljahr | gerafft | rund 13 h | Hof, Dorf, vier Feste |

Zwischen den Kapitelmarken liegen Luftlinie zusammen nur 440 Blöcke, das sind 102 Sekunden Weg.

### Einstieg, erste 30 Minuten

- Das Paar steht ohne Ballon, Absturz oder Begrüßung auf dem Hof und bekommt einen Satz oben links. Das Spiel erklärt die Tasten nicht (GES-10).
- Die ersten beiden Schritte des Prologs sind zwei Zustimmungen am selben Fleck. Danach gehört der Glimmerfaden den beiden, ohne dass sie ihn benutzt haben. Gebraucht wird er erst am Schrein.
- Heddas Auftrag ist mit dem Startgepäck sofort erfüllt. Das erste Beet, von dem der Text spricht, ist nicht nötig.
- Gut: Startbild, Karte und die klare Absage „Erfüllt zuerst Heddas Auftrag in Lindhain“.

### Tempo und Motivation

- Der Hof motiviert über Ernte, Geld und bessere Werkzeuge. Die Geschichte motiviert über die Gaben. Beide laufen nebeneinander: Bis zum Finale braucht die Geschichte nichts vom Hof, der Hof nichts von der Geschichte.
- Dadurch kippt das Tempo. Wer der Geschichte folgt, erreicht das Finale am ersten Abend und steht dann vor der Stoff-Hürde.
- Das erste Fest liegt am 12. Tag. Schlafen geht ab 18 Uhr, ein Tag dauert also mindestens 8,4 Minuten, das Fest kommt frühestens nach gut anderthalb Stunden.

### Nach dem Abspann

Zwölf Nebengeschichten, vier Feste mit einmaliger Gabe, drei Glimmerpflanzen, Glimmerwesen und Freies Formen. Das reicht für viele Abende, wenn das Paar gern baut. Ein neues gemeinsames Ziel fehlt. Ein Fest ist ein Knopf „Mitfeiern“.

### Zusammenspiel

- **Am Hof gut.** Beide arbeiten nebeneinander, niemand wartet. Der Abend endet gemeinsam im Bett.
- **In der Geschichte schwach.** „Zusammen“ heißt fast immer: beide stehen da und drücken je einen Knopf. Ungleiche Rollen gibt es nur beim Glimmerfaden, und dort steht eine still.
- **Ungleiches Können** ist kein Hindernis: kein Zeitdruck, keine Geschicklichkeit, „Friedlich“. Der Preis ist, dass die geübtere Spielerin nichts zu tun bekommt.

### Unnötig kompliziert

- Stationen werden im Tagebuch über Koordinaten ausgewählt, obwohl man schon davorsteht (GES-01).
- „Hofprobe“ steht im Startmenü neben „Neue Welt“, ohne dass der Unterschied klar wird. Sie war für den Spielabend 1K gedacht.
- Stoff als einzige Hürde ohne Hinweis (GES-04).

## 3 · Was sagen die grünen Prüfungen wirklich aus?

### Was sie gut belegen

- Regeln, Codec, Migration und Abgleich, mit 769 reinen Prüfungen über echte Module.
- Den Hauptweg über echte Tasten, echte Knöpfe, echte Verbindung und zwei getrennte Speicher.
- Vieles an der Wirkung: Blöcke auf beiden Geräten, gemessenes Lauftempo, Klangzähler, Anzeigetexte.
- Der Konsolenfilter ist unauffällig. Er lässt nur vier harmlose Meldungsarten durch, alles andere zählt als Fehler (`tests/lib.mjs`, `tally`).

### Wo sie die Bedienung umgehen

| Hilfe | Stelle | Folge für die Aussage |
| --- | --- | --- |
| Blick über `debug.look` | `browser/1i-licht-mess.mjs` `walkTo`, `6i-hilfen.mjs` `lookAt` | Kein Koop-Lauf dreht den Blick mit Maus oder Finger |
| Wegsuche über die Weltdaten | `6i-hilfen.mjs` `route` | Belegt, dass ein Weg existiert, nicht dass man ihn findet |
| Standort und Blick werden durchprobiert | `7q.mjs` `talkTo` (6 Versuche), `aimPet` (24), `festivalSpot` (12 Plätze), `6i-hilfen.mjs` `approach` (24 Plätze) | Verdeckt, ob Bewohner, Glimmerwesen und Marktblock leicht zu treffen sind |
| Abgelehnte Schläge zählen nicht als Fehler | `7a.mjs` `strikeCreature`, bis 240 Versuche | Belegt, dass man treffen kann, nicht wie leicht |
| Uhr vorgestellt | `7q-hilfen.mjs` `clockTo` | Keine lange Spielzeit am Stück |
| Material in die Weltdatei geschrieben | `7q.mjs` `stationMaterial`, `6i.mjs:67`, `7a.mjs` | Die einzige Hürde der Geschichte ist nie gespielt |
| Kapitelstand in die Datei geschrieben | `7a.mjs`, Szenen 7K und 7F | Phase 7 teils auf hergestellten Ständen |
| Lösung aus den Kapiteldaten gelesen | `7q.mjs` `region` (`fight.encounter.answer`) | Sagt nichts über die Lösbarkeit für Menschen |

### Was nie mit echter Bedienung zu zweit gespielt wurde

1. Ein Kampf gegen die Wächter von Spiegelsee, Kammgebirge und Dämmermoor. Im Altwald prüft `7a` einen einzelnen Treffer, das Finale kämpft `6i` über den Knopf im Tagebuch.
2. Laufen, Umsehen und Bauen per Touch in einer Koop-Partie. Das Tablet in `3ui` läuft mit Tasten, Touch-Gehen gibt es nur auf Prüfseiten.
3. Umsehen mit gefangener Maus in einer Partie.
4. Stoff beschaffen, also Weben oder Kauf bei Fabius.
5. Dorfaufträge außer Heddas, Geschenke, Verkauf im Laden. Der einzige Ladenkauf ist ein Huhn (`2i-hof`).
6. Eine Nebengeschichte bis zur Belohnung in einer Koop-Partie (`6d` nutzt eine Prüfseite).
7. Mehrere Spieltage ohne vorgestellte Uhr.

### Behauptungen im Plan, die zu weit gehen

| Behauptung | Was belegt ist |
| --- | --- |
| Phase 2: „ein ganzes Spieljahr … lokal mit zwei Profilen geprüft“, „bis zum zweiten Frühling bewirtschaftet“ | Im Browser spielt `2i-hof` rund zwei Wochen gerafft und springt dann auf Tag 29, 43 und 57. Das volle Jahr rechnet nur die reine Prüfung `2i-jahr` |
| Phase 7: „spielen eine einzige Welt von der Bruchlandung … bis ins Folgejahr“ | Stimmt mit Hilfen: Weltdatei mit Stoff ersetzt, Uhr vorgestellt, alle Wächter friedlich. Bericht 7Q nennt das, der Plan-Stand nicht |
| „Vollversion 1.0“ | Zwei Lücken aus dem Soll-Ist wurden weder beauftragt noch gestrichen (GES-08) |
| `7a` „ein Klang je Gerät“ beim Aufwachen | geprüft wird mindestens einer und auf beiden gleich viele |

## Befunde

### GES-01 · Die Rätsel sind Knöpfe im Tagebuch, nicht Aufgaben in der Welt

**hoch · fachlich** · `ui/journal.js:477`, `sim/story.js:689`, `content/chapters/{spiegelsee,kammgebirge,daemmermoor,finale}.js` · **am Code belegt**, `7q` spielt jede Station genau so

- **Was passiert:** Das Paar steht an Winde, Schleusenhebel, Moorlicht oder Windharfe. Die Stationen selbst lassen sich nicht benutzen. Am Schleusenhebel steht ein Fass, dort öffnet Q sogar die Herstelltafel „Fass“ (`content/places/spiegelsee.js:47`, `hof.js:113`). Jede öffnet stattdessen das Tagebuch und drückt „Erste Station bedienen · x / y / z“. Viermal derselbe Ablauf.
- **Abweichung vom Plan:** Abschnitt 3 nennt Platten, Spiegel und Strahlen, Wasserstände, Kristalle und Tauchen. Vorhanden ist nur „eine hält den Faden, beide stimmen zu“. Der Soll-Ist vom 07.12. nannte das als Punkt 13, ein Auftrag oder eine Entscheidung dazu fehlt.
- **Vorschlag:** Zuerst Stationen in der Welt mit Q bedienbar machen. Danach je Gegend ein echtes Zwei-Personen-Rätsel, das zur Gabe passt, zum Beispiel Wasserstände am See.

### GES-02 · Die Geschichte ist in etwa einer Stunde vorbei und erzählt fast nichts

**hoch · fachlich** · `content/chapters/*.js`, `sim/story.js:71` (`TEXT_MAX = 120`) · **am Code belegt** und gezählt, die Dauer ist geschätzt

- **Was passiert:** Je Schritt ein oder zwei Sätze, insgesamt 686 Wörter. Kein Bewohner tritt in einem Kapitel auf: Ole, Brannik und Hedda kommen nur im Text vor. Die vier Gegenden laufen gleich ab: Start, höchstens zwei kurze Aufgaben, Wächter, Gabe. Wer der Geschichte direkt folgt, steht vor dem Finale, bevor der erste Frühling vorbei ist.
- **Warum es stört:** Das große Geheimnis des Tals ist das Versprechen des Spiels. Es steckt in 14 Inschriften der Wildnis, die man leicht verpasst.
- **Vorschlag:** Kapitel mit Bewohnern beginnen und enden lassen, Inschriften an die Kapitelorte legen, zwischen den Kapiteln Anlässe am Hof und im Dorf setzen. Die [Ideenliste](../../../../../glimmertal-ideen.md) mit Cutscenes ist der richtige Ansatz.

### GES-10 · Das Spiel erklärt seine Steuerung nirgends

**hoch · fachlich** · `ui/input.js:45`, `session.js:678` (Spielmenü), `ui/hud.js` · **am Code belegt**, die beiden Spieldurchläufe notieren unabhängig dasselbe

- **Was passiert:** Neue Welt öffnen, verbinden, auf dem Hof stehen. Kein Hinweis auf Laufen, Umsehen, Inventar, Tagebuch, Gesten, Kamera oder Bauvorschlag. Über ein Dutzend Tasten sind belegt. Das Menü enthält keine Hilfe. Erst am passenden Ziel zeigt das Fadenkreuz eine Taste.
- **Vorschlag:** Eine Seite „Steuerung“ im Spielmenü und in der ersten Minute drei kurze Hinweise, je nach Gerät mit Tasten oder Flächen.

### GES-03 · Wächter wehren sich nicht und fallen nach zwei Klicks

**mittel · fachlich** · `sim/encounters.js:28`, `sim/story.js:721`, `encounter.hits` in den Kapiteln · **nachgestellt** ([nachstellen.txt](nachstellen.txt), Teil A)

- **Was passiert:** A schlägt, B schlägt, der Wächter ist besiegt. Der Sturmwächter braucht vier Schläge. Keine Waffe nötig, keine Kraft verbraucht, kein Gegenangriff. Der Schlag geht auch per Knopf im Tagebuch. Ein Schatten auf der Wiese ist gefährlicher als jeder Wächter.
- **Vorschlag:** Den Wächtern eine Handlung geben, auf die beide reagieren, etwa: eine lenkt ab oder hält den Faden, die andere trifft die offene Stelle.

### GES-04 · Vor dem Finale steht unangekündigt eine Hürde aus zwei Stoff

**mittel · fachlich** · `content/chapters/finale.js:45-50`, `content/recipes.js:255`, `:373` · **am Code belegt**

- **Was passiert:** Bis zum Moor reicht das Startgepäck. Dann verlangt der Ballon zwei Stoff. Fabius verkauft sie für je 210 Münzen und kommt nur am 3., 8. und 12. Tag. Das Startgeld ist 100. Der andere Weg ist ein Schaf für 400 Münzen, das alle vier Tage Wolle gibt, und zwei Wolle je Stoff. Der Text nennt keine Quelle. Wer der Geschichte gefolgt ist, hat bis dahin keinen Hof aufgebaut.
- **Vorschlag:** Stoff ein Kapitel früher ankündigen und die Quelle nennen, zum Beispiel durch Hedda. Kleine Lieferungen aus Hof und Dorf auf die Kapitel verteilen.

### GES-05 · Nach dem Auftrag beantwortet jede Person jedes Gespräch mit demselben Satz

**mittel · fachlich** · `sim/village.js:363` · **nachgestellt** (Teil C: 19 Tage, ein Satz)

- **Was passiert:** Heddas Bank „steht morgen vor dem Rathaus“, auch im nächsten Jahr. Der Satz steht dann im Gruß und noch einmal im Auftragskasten. Ein zweiter Satz (`familiar`) erscheint nur kurz als Begrüßung, wenn man zuletzt mit jemand anderem gesprochen hat. Je Person gibt es einen Auftrag und ein passendes Geschenk. Ausnahme sind Festtage und nach dem Finale die Nebengeschichte.
- **Abgrenzung:** Der bekannte offene Punkt betrifft nur die Doppelung bei Hedda. Dieser Befund gilt für alle zwölf, auf Dauer, und betrifft den Mangel an Text.
- **Vorschlag:** Nach dem Auftrag `familiar` und einige Sätze je Jahreszeit und Kapitelstand im Wechsel zeigen.

### GES-06 · Wählen beide dieselbe falsche Antwort, schweigt das Spiel

**mittel · fachlich** · `sim/story.js:711`, `play.js:672`, `ui/journal.js:487` · **nachgestellt** an den Regeln (Teil B), Anzeige am Code belegt

- **Was passiert:** „Friedlich“ an, beide wählen am Wurzelwächter „trennen“. Das Spiel nimmt beide Antworten an und spielt den Zustimmungsklang. Danach bleibt alles stehen. Die Spielregel sagt „gleiche Wahl, dann geht es weiter“, also wirkt das Spiel kaputt. Bei zwei Antworten löst ein zweiter Versuch das Rätsel.
- **Vorschlag:** Den Wächter mit einem Satz reagieren lassen und die Wahl zurücksetzen.

### GES-07 · 24 von 40 Pflanzen kann man nur verkaufen

**mittel · fachlich** · `content/farm.js:95ff`, `content/recipes.js`, `content/people/index.js` · **nachgestellt** (gezählt, [zaehlung.txt](zaehlung.txt))

- **Was passiert:** Alle Pflanzen aus Paket 7F, von Radieschen bis Apfelbaum, stehen in keinem Rezept und keinem Dorfwunsch. Kein Laden kauft sie, nur die Versandkiste. Die drei Glimmerpflanzen locken immerhin Glimmerwesen. Das Dorf reagiert auf die Hälfte des Hofs nicht.
- **Vorschlag:** Einen Teil der Gerichte und Wünsche auf neue Pflanzen umstellen, Obst und Kräuter zuerst.

### GES-08 · Zwei Lücken aus dem Soll-Ist wurden nie entschieden

**mittel · fachlich** · Soll-Ist vom 07.12., Punkte 13 und 17 · `content/catalog.js:47`, `session.js:452`, `content/places/` · **am Code belegt**

- **Was fehlt:** Moorturm, Leuchtbaum in der Talmitte, Entscheidungen mit Folgen, Rätsel (GES-01) und der Baumeister für die Orte der Geschichte. Der Auftrag der Phase 7 sagt, er schließe die Lücken des Soll-Ist, enthält diese aber nicht. Unter „Offene Punkte am Spiel“ stehen sie auch nicht.
- **Warum es stört:** Der Leuchtbaum ist der Kern der Geschichte. Im Tal sieht man ihn nie, auch nach dem Finale leuchtet dort nichts Großes.
- **Vorschlag:** Punkt für Punkt entscheiden: bauen oder im Plan streichen. Der Leuchtbaum wäre mein erster Kandidat.

### GES-09 · Die kleinere Sichtweite auf dem Handy wurde beauftragt, aber nicht gebaut

**mittel · technisch** · `play.js:218`, `stage.js:46` · technik.md Abschnitt 16, Zeile 7N · **am Code belegt**, die Folge für die Bildrate ist eine Vermutung (Gerätemessung fehlt)

- **Was passiert:** Jede Partie lädt sechs Teilstücke in jede Richtung, am Handy wie am Rechner. `play.js` übergibt keine Sichtweite. Der Bericht 7N erwähnt den Punkt nicht.
- **Vorschlag:** Sichtweite nach Gerät wählen und als Einstellung ins Spielmenü legen.

### GES-11 · Wichtige Spielwege hat keine Prüfung mit echter Bedienung gespielt

**mittel · technisch** · `plan/glimmertal/tests/browser/{7q,7a,6i,3ui,2i-hof}.mjs` · **am Code belegt**

- **Was fehlt:** die sieben Wege aus Abschnitt 3. Am schwersten wiegen Touch in der Partie, weil das iPad ein gleichwertiges Zielgerät ist, und der Stoff, weil ohne ihn das Finale nicht beginnt.
- **Vorschlag:** Ein Tor mit einem Touch-Profil, das nur über Touch-Ereignisse läuft und baut. Eine Station, die Stoff bei Fabius kauft. Je Kapitel einmal der Kampfweg.

### GES-12 · Das Tagebuch kennt die Namen der beiden nicht und gibt einen falschen Hinweis

**niedrig · fachlich** · `ui/journal.js:169`, `:494`, `play.js:670` · **am Code belegt**

- **Was passiert:** Im Tagebuch steht „Andere Figur“, obwohl Lena und Tom ihre Namen eingetragen haben. An der Krone sagt eine Ablehnung „Glimmerfaden am Tor halten“, dort gibt es kein Tor.
- **Vorschlag:** Den Namen aus `look` verwenden, den Hinweis neutral formulieren oder je Schritt hinterlegen.

### GES-13 · Das Rezeptbuch füllt sich kaum

**niedrig · fachlich** · `sim/crafting.js:125`, `content/people/unlocks.js:37` · **am Code belegt** und gezählt

- **Was passiert:** 162 von 167 Rezepten sind ab der ersten Minute offen. Vier kommen durch Freundschaft, die Truhe durch Heddas Auftrag, keines durch ein Kapitel. Die offene Frage zu `FRIEND_UNLOCKS` im Plan deckt nur einen Teil davon ab.
- **Vorschlag:** Einige besondere Rezepte an Kapitel und Nebengeschichten hängen, etwa die Glimmerwerkzeuge an Branniks Geschichte.

### GES-14 · Der Prolog erzählt Ereignisse, die nicht stattfinden

**niedrig · fachlich** · `content/chapters/prolog.js:19-38` · **am Code belegt**

- **Was passiert:** „Euer Ballon ist abgestürzt“, „In der ersten Nacht zerspringt der Glimmstein“, „Baut auf eurem ersten Beet an“. Man sieht keinen Ballon, es ist Morgen, und das Beet zählt nicht.
- **Vorschlag:** Ballonwrack am Startplatz, den zweiten Schritt an die Nacht oder ans Bett binden, eine erste Saat als Bedingung.

### GES-15 · Der Plan-Stand nennt die Prüfhilfen nicht

**niedrig · technisch** · `plan/glimmertal.md`, Abschnitt „Stand“ und Phase 2 · **am Code belegt** (Tabelle „Behauptungen“)

- **Was passiert:** Wer nur den Plan liest, hält das Spieljahr und den ganzen Durchlauf für ohne Hilfen gespielt.
- **Vorschlag:** Je einen Halbsatz ergänzen: Uhr vorgestellt, Stoff gegeben, Wächter friedlich.

## Reihenfolge, die ich empfehle

1. **Kleine Änderungen mit großer Wirkung:** Steuerung erklären (GES-10), Stationen mit Q bedienen (Teil von GES-01), Reaktion auf die falsche Antwort (GES-06), wechselnde Sätze im Dorf (GES-05), Stoff ankündigen (GES-04).
2. **Danach die Geschichte vertiefen:** ein echtes Rätsel und ein Wächter mit eigener Mechanik je Gegend, der Leuchtbaum im Tal (GES-01 bis GES-03, GES-08).
3. **Vor der Geräteabnahme:** Touch im Koop prüfen und die Sichtweite am Handy anpassen (GES-09, GES-11).
