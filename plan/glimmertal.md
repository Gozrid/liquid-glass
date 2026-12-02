# Plan: Glimmertal – ein Koop-Spiel für zwei

Stand: 02.12.2026 · Basis: Branch `main`, Commit `5c2b00e` · App-Kennung: `glimmer` · Anzeigename: „Glimmertal“ · Rubrik im App Store: Spiele

**Dies ist das Grundgerüst.** Idee, Geschichte, Spielsysteme und Phasen sind mit dem Nutzer abgestimmt. Die technische Umsetzung ist **noch nicht besprochen**: Abschnitt 9 sammelt nur Annahmen und Fragen. Erst nach diesem Gespräch bekommt der Plan Verträge, Prüftore und Pakete für Agenten (Stil wie `plan/klangschmiede.md`), und erst dann wird gebaut.

## Stand

- [x] Idee und Eckdaten abgestimmt (02.12.2026)
- [x] Konzept freigegeben, offene Fragen beantwortet (02.12.2026)
- [ ] Technische Umsetzung mit dem Nutzer besprochen (Abschnitt 9)
- [ ] Bauplan ausgearbeitet: Verträge, Prüftore, Pakete, Arbeitskopien
- [ ] Phase 0 · Machbarkeit
- [ ] Phase 1 · Fundament
- [ ] Phase 2 · Hof
- [ ] Phase 3 · Dorf
- [ ] Phase 4 · Prolog und Kapitel 1
- [ ] Phase 5 · Kapitel 2–4
- [ ] Phase 6 · Finale und danach
- [ ] Phase 7 · Abnahme und Veröffentlichung

---

## 1 · Die Idee

Zwei Spielerinnen stranden mit einem Heißluftballon in einem abgelegenen Tal, dessen Licht langsam erlischt. Sie übernehmen einen verwilderten Hof, freunden sich mit dem Dorf an, bauen sich eine Welt aus Blöcken – und folgen gemeinsam einer Geschichte, die sie in Wälder, Seen, Berge, ein Moor und schließlich über die Wolken führt.
Hof, Dorf und Bauen laufen jederzeit; die Geschichte geht weiter, wenn beide Lust darauf haben.

Stardew Valley und Minecraft sind Vorbilder für Genre und Mechaniken. Welt, Figuren, Namen, Gegenstände, Geschichte, Musik und Aussehen sind eigene Entwürfe.

## 2 · Entscheidungen (02.12.2026)

| Frage | Entscheidung |
| --- | --- |
| Titel | **Glimmertal** |
| Mitspieler | genau zwei, je an einem eigenen Gerät, verbunden per Einladungscode, ohne Server |
| Spielweise | kooperativ, **nur gemeinsam** spielbar |
| Darstellung | 3D-Blockwelt: bauen, graben, gestalten |
| Kamera | umschaltbar: hinter der Figur (Standard) und Ich-Sicht (zum genauen Bauen) |
| Geräte | Computer und Tablet gleichwertig; auf dem Handy spielbar mit kleiner Sichtweite |
| Hof | voller Umfang: Felder, Jahreszeiten, Tiere, Kochen, Handwerk, Verkauf, mit Tagesrhythmus und Energiebalken |
| Zeit | ein Tag ≈ 14 Minuten (einstellbar 10/14/20), **vier Jahreszeiten zu je 14 Tagen** |
| Geschichte | Dorf mit Bewohnern als Heimat und ein großes Geheimnis, das in fremde Gegenden führt; Gerüst aus Abschnitt 3 freigegeben |
| Bewohner | **zwölf**, jede mit Tagesablauf, Freundschaft und Nebengeschichte |
| Welt | Dorf, Hof und Orte der Geschichte von Hand gebaut, drumherum erzeugte Wildnis |
| Gefahr | leichte Kämpfe, Wächter am Ende der Kapitel; Schalter „Friedlich“ |
| Persönliches | Figuren-Editor; die Bewohner sprechen die Spielerinnen mit Namen an; keine Insider |
| Kommunikation | die beiden telefonieren; im Spiel nur Gesten und Markierungen |
| Spielstand | liegt nach jeder Sitzung auf beiden Geräten; wer zuerst da ist, öffnet die Welt; Export als Datei |
| Veröffentlichung | **öffentlich im App Store** von fableOS, wie die anderen Apps |
| Regeln von fableOS | kein Framework, kein Build, keine Bild- oder Tondateien – alles entsteht im Code |

## 3 · Die Geschichte

### Grundidee: der Glimmer und der geteilte Stein

Das Tal lebte einst vom **Glimmer**, einem warmen Licht, das aus dem **Leuchtbaum** in der Talmitte über die Wurzeln in Erde, Wasser und Fels floss. Erbaut wurde das Tal von den **Formern**, einem verschwundenen Volk, das die Landschaft Block für Block geformt hat. Seit Jahren wird der Baum dunkel: die Ernten werden karger, die Jahreszeiten geraten durcheinander, und nachts kommen Schattenwesen aus den Höhlen.

Der Ballon der beiden brennt mit einem **Glimmstein**. Bei der Bruchlandung zerspringt er in zwei Hälften, jede trägt eine. Die Hälften leuchten, wenn die beiden einander nahe sind, und zwischen ihnen kann sich der **Glimmerfaden** spannen, ein Lichtband für Rätsel und Kämpfe. Das ist der rote Faden: Gemeinsam sind sie der Schlüssel, um das Tal wieder zum Leuchten zu bringen.

### Prolog, vier Kapitel, Finale

Jedes Kapitel gehört zu einer Gegend und einer Jahreszeit (die Gegend bleibt auch danach erreichbar) und bringt eine **Former-Gabe**, also eine Fähigkeit, die das Bauen und Erkunden erweitert. So wachsen Geschichte und freies Gestalten zusammen.

| # | Kapitel | Gegend | Was passiert | Former-Gabe |
| --- | --- | --- | --- | --- |
| P | **Bruchlandung** | Hof Weidenhang, Dorf Lindhain | Absturz; Bürgermeisterin Hedda überlässt den beiden den verlassenen Hof, wenn sie dem Dorf helfen. Erste Felder, erste Nacht, der Stein zerspringt. | Glimmerfaden |
| 1 | **Das flüsternde Holz** | Altwald (Frühling) | Die Tiere des Waldes verstummen. Erster Former-Schrein, der Wurzelwächter. | **Formstab**: Blöcke in Linien und Flächen setzen |
| 2 | **Was der See vergisst** | Spiegelsee mit versunkenem Dorf (Sommer) | Fischer Ole erzählt von Glocken unter Wasser. Tauchen, Schleusen, Rätsel mit Wasserständen. | **Wasserform**: Wasser setzen, lenken, halten |
| 3 | **Herz aus Stein** | Kammgebirge und Tiefminen (Herbst) | Schmied Brannik braucht Glimmererz. Die Minen führen zu einer Halle der Former. | **Steinruf**: Gelände anheben und absenken |
| 4 | **Nebel über dem Moor** | Dämmermoor (Winter) | Die Schatten kommen von hier – von einer alten Former-Wächterin, die sich verirrt hat, statt von einem Bösewicht. | **Lichtsaat**: Glimmerlicht pflanzen, das Schatten fernhält und Pflanzen beschleunigt |
| F | **Über den Wolken** | Himmelsinseln | Mit dem reparierten Ballon zur Krone des Leuchtbaums. Die beiden Hälften des Steins werden wieder eins. | **Freies Formen**: Blaupausen, Kopieren und Spiegeln ganzer Bauwerke |

**Nach dem Finale** geht das Spiel weiter: Das Tal leuchtet wieder, neue Pflanzen und Tiere erscheinen, die Himmelsinseln bleiben erreichbar, dazu kommen die Nebengeschichten der Bewohner und ein „Jahr danach“ mit Festen.

### Wie man die Geschichte spielt

- Ein **Story-Stein** (Leuchtsymbol in der Welt und Eintrag im Tagebuch) zeigt, wo es weitergeht. Ein Kapitel startet erst, wenn **beide** davorstehen und zustimmen. Nichts drängt, nichts läuft ab.
- Manche Kapitel brauchen etwas vom Hof oder aus dem Dorf (eine reparierte Brücke, Proviant, Licht für die Mine). Das verbindet Alltag und Geschichte, ohne sie an Tageszahlen zu binden.
- **Gemeinsame Entscheidungen:** Jede wählt für sich. Sind die Wahlen gleich, geht es weiter; sonst sieht jede die Wahl der anderen, und die beiden einigen sich.
- **Tagebuch** mit allem, was bisher geschah, „Wo waren wir?“ beim Start und eine Karte mit Markierungen – auch nach Pausen von Wochen.
- **Rätsel für zwei:** Platten, die gleichzeitig gedrückt werden; eine hält mit dem Glimmerfaden Licht, die andere klettert; Spiegel und Strahlen; Wasserstände; Kristalle, die nur auf beide Steinhälften zugleich antworten.

### Die Bewohner von Lindhain

| Person | Rolle |
| --- | --- |
| Hedda | Bürgermeisterin |
| Brannik | Schmied, verbessert Werkzeuge |
| Lotte | Bäckerei |
| Ole | Fischer |
| Mira | Archiv, erforscht die Former |
| Pim | Kind, Abenteurer |
| Rosweth | Gärtnerei und Samen |
| Anselm | Imker |
| Gerda | Wirtshaus „Zum Kupferkessel“ |
| Jorin | Förster |
| Selma | Kartenmacherin |
| Fabius | fahrender Händler, an bestimmten Tagen |

Freundschaft wächst durch Gespräche, Geschenke und Aufträge und schaltet Nebengeschichten, Rezepte, Baupläne und Hilfe auf dem Hof frei. Sie zählt **für beide gemeinsam**, als Ruf des Paares im Dorf.

## 4 · Spielsysteme

### Zeit, Tag und Energie

- Ein Tag läuft von 6:00 bis 2:00 Uhr Spielzeit. Wetter: Sonne, Regen (gießt die Felder), Gewitter, Schnee, Nebel.
- Die Zeit läuft nur, solange beide verbunden sind. Ein Tag endet, wenn beide schlafen; wer zuerst im Bett liegt, kann der anderen „Gute Nacht“ winken.
- **Energie** je Spielerin: Werkzeuge, Graben und Kämpfen verbrauchen sie, Essen füllt sie auf. Zu spätes Schlafen oder leere Energie kostet am nächsten Morgen etwas, aber nie Gegenstände.
- **Gemeinsames Essen** am selben Tisch gibt beiden einen kleinen Bonus.

### Hof

- **Felder:** hacken, säen, gießen, ernten, düngen; Pflanzen über alle Jahreszeiten (Gemüse, Obstbäume, Blumen, Kräuter) und Glimmerpflanzen aus der Geschichte.
- **Tiere:** Hühner, Ziegen, Kühe, Schafe, Bienen; später je Spielerin ein Glimmerwesen als Haustier. Ställe werden selbst aus Blöcken gebaut.
- **Handwerk:** Werkbank, Ofen, Schmiede, Webstuhl, Kochherd, Fass, Bienenstock; ein Rezeptbuch, das sich durch Freundschaft und Geschichte füllt.
- **Kochen:** Gerichte füllen die Energie und geben teils Stärken (schneller graben, Wärme im Gebirge, Licht im Moor).
- **Verkauf:** Versandkiste am Hof (nachts abgeholt), Läden im Dorf, Fabius für Seltenes. Geld ist gemeinsam.
- **Werkzeuge** in vier Stufen: Holz → Kupfer → Eisen → Glimmer.

### Bauen und Gestalten

- Abbauen und Setzen wie im Genre-Vorbild; Blöcke aus Natur, Baustoffen, Farben, Möbeln und Lampen.
- Die **Former-Gaben** erweitern das Bauen Kapitel für Kapitel bis zu Blaupausen ganzer Bauwerke.
- Das Hofhaus lässt sich frei umbauen; Möbel sind Blöcke mit Funktion (Bett, Truhe, Herd, Uhr).
- **Bauvorschläge:** Eine baut Geisterblöcke („So hätte ich die Treppe gemacht“), die andere übernimmt sie mit einem Klick.
- **Fotos** aus dem Spiel landen auf Wunsch in der Fotos-App von fableOS.

### Erkunden und Kampf

- Höhlen, Minen und Ruinen mit Schätzen, Erzen und Former-Inschriften, die nebenbei die Vorgeschichte erzählen.
- Schatten in der Nacht und in Höhlen, ein paar Wesen je Gegend, ein **Wächter** am Ende jedes Kapitels, der auf Zusammenspiel setzt.
- Waffen: Stab, Schwert, Schleuder, Glimmerlaterne. Wenige Stufen, keine Ausrüstungsspirale.
- Wer fällt, wacht zu Hause auf, verliert etwas Energie und nie Gegenstände. Vorher kann die andere sie mit dem Glimmerfaden wiederbeleben.
- **Friedlich:** keine Schatten, Wächter werden zu Rätseln; jederzeit umschaltbar.

### Gesten

Ein Gestenrad mit Winken, Herz, Daumen hoch, „Komm her“, „Schau hier!“ (ein Leuchtpunkt, den die andere durch Wände sieht) und Lachen, dazu Emotes: sitzen, tanzen und umarmen, wenn beide es auslösen.

### Figuren

Ein Editor für Körperform, Hautton, Frisur, Haarfarbe, Augen, Kleidung und Farben, freundlich und weich gestaltet. Neue Kleidung gibt es im Laden, durch die Geschichte und vom Webstuhl.

## 5 · Die Welt

- Eine **endliche Welt** mit klaren Grenzen (Größe: Abschnitt 9).
- **Handgebaut:** Lindhain, der Hof Weidenhang, die Schreine, das versunkene Dorf, die Former-Halle, der Moorturm, der Leuchtbaum und die Himmelsinseln.
- **Erzeugt:** die Wildnis dazwischen (Wälder, Wiesen, Berge, Höhlen, Seen) aus einem Startwert je Spielstand, mit weichen Übergängen zu den gebauten Orten.
- Gegenden öffnen sich durch die Geschichte (eingestürzte Brücke, Nebelwand, Wasserfall), nicht durch unsichtbare Wände.

## 6 · Zusammen spielen – aus Sicht der Spielerinnen

- Eine öffnet die Welt und schickt einen Code, die andere tritt bei. Am Telefon soll das in unter einer Minute gehen.
- Wer zuerst da ist, öffnet die Welt; beide haben danach denselben Stand.
- Bricht die Verbindung ab, hält die Welt an, und es geht kaum etwas verloren.
- Neue Phasen kommen per Update aus dem App Store in den **bestehenden Spielstand** – niemand muss neu anfangen.

## 7 · Phasen

Jede Phase endet mit etwas Spielbarem. Die **Abnahme** ist aus Sicht der beiden Spielerinnen formuliert; die technischen Prüftore folgen nach der Besprechung.

### Phase 0 · Machbarkeit
- **Ziel:** klären, ob eine 3D-Blockwelt mit zwei Spielerinnen im Browser von fableOS flüssig läuft, auch auf dem Tablet.
- **Inhalt:** Blockwelt, Laufen, Abbauen und Setzen, zwei Geräte verbunden, Leistungsmessung.
- **Abnahme:** Zwei Figuren bauen gemeinsam in einer erzeugten Welt, am Computer und auf dem iPad, ohne Ruckeln.

### Phase 1 · Fundament
- **Inhalt:** Welterzeugung, Speichern auf beiden Geräten, Kamera-Modi, Touch-Steuerung, Inventar, Figuren-Editor, Gesten, Licht und Tag-Nacht-Wechsel.
- **Abnahme:** Ein Spiel anlegen, Figuren gestalten, bauen, beenden – am nächsten Tag öffnet die andere die Welt, und alles ist da.

### Phase 2 · Hof
- **Inhalt:** Zeit und Energie, Jahreszeiten und Wetter, Felder, Werkzeuge, Handwerk, Tiere, Kochen, Verkauf; Klänge und Musik des Hofs.
- **Abnahme:** Ein Spieljahr Hofalltag zu zweit ist möglich und macht Spaß. **Ab hier spielen die beiden richtig zusammen.**

### Phase 3 · Dorf
- **Inhalt:** Lindhain gebaut, die zwölf Bewohner mit Tagesablauf, Gespräche, Freundschaft, Läden, Aufträge, Feste.
- **Abnahme:** Das Dorf lebt; jede Person hat einen Charakter und etwas zu erzählen.

### Phase 4 · Prolog und Kapitel 1
- **Inhalt:** Bruchlandung, Glimmerfaden, Altwald, erster Schrein, Kampf und erster Wächter, Tagebuch, gemeinsame Entscheidungen, Formstab.
- **Abnahme:** Ein neues Spiel beginnt mit der Bruchlandung; das erste Kapitel ist ein runder Abend zu zweit. Bestehende Spielstände aus Phase 1–3 bekommen den Prolog nachgereicht.

### Phase 5 · Kapitel 2–4
- **Inhalt:** Spiegelsee, Kammgebirge mit Tiefminen, Dämmermoor; je Gegend Rätsel für zwei, ein Wächter und eine Former-Gabe.
- **Abnahme:** Der Hauptteil der Geschichte ist durchspielbar; jede Gegend fühlt sich eigen an.

### Phase 6 · Finale und danach
- **Inhalt:** Ballon, Himmelsinseln, Finale, Abspann, Spiel nach dem Abspann, Nebengeschichten der Bewohner.
- **Abnahme:** Die ganze Geschichte ist von der Bruchlandung bis zum Leuchtbaum spielbar, und danach gibt es weiter etwas zu tun.

### Phase 7 · Abnahme und Veröffentlichung
- **Inhalt:** Durchspielen auf zwei Geräten in den gängigen Browsern, Feinschliff, Texte, Katalogeintrag, Datenschutz-Angaben, README.
- **Abnahme:** Glimmertal steht im App Store von fableOS.

## 8 · Inhaltsumfang (Richtwerte)

| Inhalt | Umfang |
| --- | --- |
| Kapitel | Prolog, vier Kapitel, Finale |
| Gegenden | Hof, Dorf, Altwald, Spiegelsee, Kammgebirge mit Tiefminen, Dämmermoor, Himmelsinseln, dazu die Wildnis |
| Bewohner | 12 |
| Wächter | 5 (vier Kapitel und Finale) |
| Former-Gaben | 6 (Glimmerfaden und fünf Bau-Gaben) |
| Pflanzen | ≈ 40 |
| Gerichte | ≈ 40 |
| Blockarten | ≈ 120 |
| Tiere | 5 Hoftiere und Glimmerwesen |
| Feste | je Jahreszeit eines |
| Spieljahr | 4 × 14 Tage, ≈ 13 Stunden Spielzeit |

## 9 · Technik – zur Besprechung mit dem Nutzer

Nichts davon ist entschieden. Die Punkte sind vorläufige Annahmen aus dem ersten Blick in den Bestand und werden im Gespräch geklärt, bevor der Bauplan entsteht.

1. **Aufbau der App:** Store-App mit Teilen (`parts`) unter `store/apps/glimmer/`. Wie werden die Teile geschnitten, damit mehrere Agenten parallel arbeiten können?
2. **Blockwelt-Engine:** Eine neue Engine ist nötig, denn Sperrzone kennt nur feste Quader. Annahme: Teilstücke von 16 × 16 Blöcken, Flächen in einem Web Worker berechnet, Licht aus Sonne und Lampen, Texturen im Code erzeugt. Offen sind die Weltgröße (Annahme 1024 × 1024 × 128), die Sichtweite, Wasser und Durchsichtiges.
3. **Was aus dem Bestand übernommen wird:** Mathematik und Texturerzeugung aus `shooter.js`, die Verbindung per Einladungscode (Abschnitt 10 in `shooter.js`), `core/forge.js` für Klänge, die generative Musik. Kopieren oder gemeinsame Module in `core/` herauslösen? (Sperrzone darf dabei nicht brechen.)
4. **Netz:** Wer rechnet was (Annahme: die Gastgeberin rechnet die Welt), welche Kanäle, wie sich Ruckeln und Verzögerung anfühlen dürfen. Offen ist das Verbinden in unter einer Minute (QR-Code, Prüfnummer zum Vorlesen).
5. **Spielstand:** IndexedDB statt `appStore` (localStorage ist zu klein), gespeichert werden nur die Abweichungen von der erzeugten Welt. Wie gleichen beide Geräte ab, und wie werden Spielstände bei jedem Update **weitergeführt** (Fassungsnummer, Umwandlung alter Stände)?
6. **Inhalte als Daten:** Format für Pflanzen, Gegenstände, Rezepte, Bewohner, Tagesabläufe und Dialoge; eine kleine Skriptsprache für Gespräche und Kapitel.
7. **Handgebaute Orte:** Baumeister-Modus zur Entwicklung, Speicherformat der Bauwerke als Code-Daten. Wer entwirft die Orte, und wie prüft der Nutzer sie?
8. **Steuerung:** Belegung am Computer, Touch-Bedienung (Stick, Blick, Radialmenü), Handy mit kleiner Sichtweite.
9. **Leistungsziele und Messung:** Bilder je Sekunde am Computer und auf dem Tablet, welche Geräte und Browser.
10. **Prüfen:** Prüfordner unter `.claude/glimmer-tests/` wie bei Sperrzone und der Klangschmiede, stumm (Wunsch des Nutzers); wie testet man zwei Spielerinnen automatisch?
11. **Arbeitsweise:** Parallele Agenten in Arbeitskopien unter `.claude/worktrees/`, Branches, Ports, Zuschnitt der Pakete je Phase; die Hauptsitzung prüft und pflegt diesen Plan.
12. **Veröffentlichung:** Ab wann kommt eine Fassung in den App Store – nach Phase 2 als spielbare Vorschau oder erst am Ende? Ein Push auf `main` veröffentlicht die Seite.
