# Cutscenes für Glimmertal: Plan und Fortschritt

Beschlossen am 22.12.2026: Zuerst entsteht das komplette Cutscene-System mit Kamera, Stimmen, Klang, Bühne, Ablauf zu zweit und Werkstatt. Danach werden **alle** Szenen dieser Liste umgesetzt. · Stimmen zum Anhören: [Hörprobe](hoerprobe-stimmen/LIESMICH.md) · [Hauptplan](../glimmertal.md)

**Abhaken.** Ein Haken heißt: gebaut, geprüft und lokal committet. Dahinter kommen Datum und Commit, zum Beispiel `- [x] … · 05.01.2027 · abc1234`. Den Zählerstand zeigt vom Wurzelverzeichnis aus:

```sh
grep -c '^ *- \[x\]' plan/glimmertal/cutscenes.md; grep -c '^ *- \[ \]' plan/glimmertal/cutscenes.md   # erledigt, offen
```

## Überblick und Reihenfolge

| Stufe | Inhalt | Braucht | Stand |
|---|---|---|---|
| **A · System** | A1 bis A9: alles, was Szenen brauchen | – | offen |
| **B · Vorlagen und Prolog** | Gabe, neues Gebiet, Umarmung, vier Prologszenen | A | offen |
| **C · Altwald** | vier Szenen | B | offen |
| **D · Spiegelsee** | drei Szenen | B | offen |
| **E · Kammgebirge** | drei Szenen | B | offen |
| **F · Dämmermoor** | zwei Szenen | B | offen |
| **G · Finale** | sechs Szenen | B | offen |
| **H · Feste** | vier Szenen | B | offen |
| **I · Nebengeschichten** | zwölf Szenen | B | offen |
| **J · Gesamtabnahme** | ein ganzer Durchlauf zu zweit | C bis I | offen |

Gebaut wird in dieser Reihenfolge, also entlang der Geschichte. Nach B können C bis I auch gleichzeitig entstehen, weil jede Szene eine eigene Datei ist.

---

# Teil 1 · Das System

## Grundregeln

1. **Szenen sind Daten.** Eine Datei je Szene unter `content/scenes/`. Wer eine Szene schreibt, fasst weder Kamera noch Netz oder Spielschleife an.
2. **Das Bild hängt nur von der Zeit ab.** `sceneAt(szene, abschnitt, t)` liefert Kamera, Figuren, Text und Blende für jeden Zeitpunkt. So lassen sich Szenen spulen und ohne Browser prüfen.
3. **Szenen zeigen nur.** Blöcke, Inventar und Kapitelstand ändern weiter allein die Kapitelregeln, und zwar vor der Szene. Eine abgebrochene Szene kann keinen Spielstand beschädigen. Ausnahme ist der Teleport zum Szenenort, er nutzt das vorhandene Ergebnisfeld `move`.
4. **Orte sind relativ.** Kamera und Figuren beziehen sich auf Anker oder Figuren. Versetzt der Baumeister ein Haus samt Anker, zieht die Szene mit.
5. **Jede Szene spielt einmal von selbst** und bleibt danach im Tagebuch. In bestehenden Welten starten Szenen zu längst erledigten Schritten nicht nachträglich, sie stehen nur im Tagebuch.

## Format einer Szene

Entwurf, A1 legt die Namen fest:

```js
export default {
  id: 'prolog.empfang', name: 'Heddas Empfang', place: 'weidenhang',
  after: { chapter: 'prolog', step: 'bruchlandung' },          // Auslöser: dieser Schritt ist gerade fertig geworden
  cast: { hedda: { at: 'path.start' }, ich: { at: 'spawn.1' }, du: { at: 'spawn.2' } },
  sky: { hour: 17.5 }, music: 'hof',
  beats: [
    { camera: { shot: 'fahrt', from: ['door', [6, 5, 8]], to: ['door', [3, 2, 5]], look: 'hedda', time: 4 },
      move: { hedda: 'door' } },
    { say: 'hedda', text: 'Ihr lebt! Das war vielleicht ein Aufschlag.', camera: { shot: 'nah', on: 'hedda' }, gesture: { hedda: 'wave' } },
    { say: 'hedda', text: 'Der alte Hof steht leer. Wollt ihr ihn haben?', camera: { shot: 'schulter', from: 'ich', on: 'hedda' } },
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], angle: 120, time: 5 }, gesture: { ich: 'hug', du: 'hug' }, sound: 'story.step' },
  ],
};
```

Ein Abschnitt (`beat`) endet, wenn alles darin fertig ist. Mit Text geht es weiter, sobald beide getippt haben.

## A1 · Format und Zeitleiste

Dateien: `scene/format.js`, `scene/timeline.js` · rein, ohne Browser prüfbar

- [ ] Vertrag als Abschnitt 17 in `technik.md`: Format, Datensätze, Aktionen, Schnittstellen der Module
- [ ] Szene prüfen: unbekannte Felder, Anker, Personen, Gesten, Klänge und zu lange Texte melden Stelle und Grund, wie bei `validateChapter`
- [ ] `sceneAt`: Zustand zu jedem Zeitpunkt, vor- und rückwärts gleich
- [ ] Weiche Übergänge (gleichmäßig, sanft an, sanft aus, sanft beides) und gleichzeitige Spuren in einem Abschnitt
- [ ] Vorlagen: Eine Szene nimmt Werte entgegen, etwa welche Gabe oder welches Gebiet
- [ ] Texte mit Anrede wie im Dorf (`addressText`), also mit den Namen beider Spielerinnen

## A2 · Kamera

Dateien: `scene/shots.js` (rein), dazu `stage.js` und `render/camera.js`

- [ ] `stage.js` nimmt eine fertige Kamera an (Auge, Blickrichtung, Bildwinkel). Der Renderer kann das schon.
- [ ] Einstellungen: **fest**, **Fahrt**, **folgen**, **umkreisen**
- [ ] Gesprächseinstellungen: **nah**, **über die Schulter**, **alle im Bild**. Abstand und Winkel ergeben sich aus den Figuren.
- [ ] Zoom über den Bildwinkel, Wackeln, harter Schnitt und weicher Übergang
- [ ] Blick auf Figur, Anker, Punkt oder die Mitte mehrerer Figuren
- [ ] Freie Sicht: Verdeckt ein Block das Motiv, rückt die Kamera heran, wechselt die Seite oder steigt höher. Sie steckt nie in einem Block.
- [ ] Hochformat und Querformat: Das Motiv bleibt auf Handy, Tablet und Computer im Bild
- [ ] Umgebung vorab laden: Vor einem Schnitt an einen anderen Ort lädt die Fläche dessen Teilstücke, bis dahin bleibt die Blende zu
- [ ] Ruckfreie Übergabe von der Spielkamera zur Szene und zurück
- [ ] Weniger Bewegung (`prefers-reduced-motion`): kein Wackeln, Blenden statt schneller Fahrten

## A3 · Stimmen und Klang

Dateien: `audio/voice.js`, `content/voices.js`, `vendor/klatt-syn.js`, dazu `audio/sounds.js`, `audio/music.js`, `ui/village.js`

Vorgabe ist die Klangart „Fließend“ mit `klatt-syn` und 15 % Rauschen, wie zuletzt in der Hörprobe.

- [ ] Stimmen aus der Hörprobe ins Spiel übernehmen, Lizenztext von `klatt-syn` mitliefern, „keine Abhängigkeiten“ in README und Hauptplan anpassen
- [ ] Eigene Stimme für alle zwölf Bewohner. Hedda, Brannik und Pim behalten die Werte der Hörprobe.
- [ ] Stimmen für die fünf Wächter, tiefer und fremder
- [ ] Text läuft im Takt mit, einmal Tippen zeigt sofort alles
- [ ] Eigener Kanal, damit das Gebrabbel keine anderen Klänge verdrängt. Es startet nur bei neuem Text.
- [ ] Dorf-Dialog spricht mit denselben Stimmen. Die andere Spielerin hört aus der Richtung des Gesprächs weiter das kurze „hm-hm“.
- [ ] Regler „Stimmen“ im Spielmenü neben Klang und Musik, auch zum Abschalten
- [ ] Vorhandene Klänge in Szenen, zu einem Zeitpunkt und an einem Ort
- [ ] Musik je Szene: Stück wählen, leiser unter Sprache, Stille, zurück zur Musik des Orts
- [ ] Neue Klänge für Szenen: Aufschlag des Ballons, zerspringender Stein, Glocke unter Wasser, Dorfglocke, Vogelrufe, rollender Fels, Sturm

## A4 · Bühne und Figuren

Dateien: `scene/cast.js`, `ui/scene.js`, dazu `play.js`, `render/actors.js`, `ui/hud.js`

- [ ] HUD ausblenden, Balken oben und unten, Auf- und Abblende, Ortsname
- [ ] Textfeld mit Porträt und Namen, lesbar auf dem Handy, bedienbar mit Maus, Tastatur und Tippen
- [ ] Figuren nur für das Bild versetzen: auftreten, gehen, stehen, sich zuwenden, verschwinden. Bewohner sind auch außerhalb ihres Tageswegs einsetzbar.
- [ ] Laufwege über den Boden, ohne durch Wände zu gehen, mit Schrittgeräuschen
- [ ] Gesten für alle Beteiligten, auch für Bewohner
- [ ] Tageszeit und Wetter nur für die Szene
- [ ] Blöcke nur im Bild anders zeigen: erst der alte Zustand, dann der neue nach und nach. Nötig für Brücke, Schleuse, Gatter, Sturmwand, Ballon und Krone.
- [ ] Entscheidung in der Szene: Die Auswahl sendet die vorhandene Kapitelaktion, zum Beispiel die Antwort an einen Wächter
- [ ] Faden, Leuchtpunkte und Lichter in der Szene

## A5 · Abspielen zu zweit

Dateien: `scene/player.js`, `sim/scenes.js`, dazu `play.js`, `session.js`, `net/protocol.js`, `versions.js`, `ui/journal.js`

- [ ] Auslöser: Die Gastgeberin erkennt einen gerade erledigten Schritt und startet die Szene. Mehrere Szenen spielen nacheinander.
- [ ] Datensatz mit laufender Szene, Abschnitt und Zustimmungen, dazu die Liste gesehener Szenen
- [ ] Aktionen für Weiter und Überspringen. Es geht weiter, wenn beide zugestimmt haben, mit der Anzeige „wartet auf die andere“.
- [ ] Teleport hinter der Schwarzblende, wenn jemand weit weg ist
- [ ] Beide Geräte melden „Umgebung geladen“, erst dann öffnet sich die Blende
- [ ] Die Spieluhr steht. Wesen, Hunger, Schlaf und Tageszeit laufen nicht weiter, die Verbindung bleibt wach.
- [ ] Offene Fenster, gehaltene Fäden und laufende Eingaben sauber beenden und danach wieder freigeben
- [ ] Verbindungsabbruch, Neuladen und Gastgeberwechsel: Es geht am Anfang des laufenden Abschnitts weiter
- [ ] Eine fehlerhafte Szene beendet sich selbst mit einer Meldung im Protokoll, das Spiel läuft weiter
- [ ] Allein in einer Welt genügt die eigene Zustimmung
- [ ] Tagebuch: Seite „Szenen“, gesehene Szenen auf dem eigenen Gerät erneut abspielen
- [ ] Neue Protokollfassung, bestehende Welten bleiben ladbar und spielen alte Szenen nicht nachträglich ab

## A6 · Zusätzliche Bausteine

Dateien: `render/actors.js`, `render/props/…`, `content/gestures.js`

- [ ] Ballon als bewegliches Modell: fliegen, trudeln, aufschlagen, beide im Korb
- [ ] Neue Haltungen: nicken, Kopf schütteln, erschrecken, knien, zu zweit tragen, etwas hochhalten
- [ ] Wächter bewegen sich: erwachen, sich aufrichten, sich beruhigen, sprechen
- [ ] Teilchen: Glimmerfunken, Staub, Splitter, Wolken, Blütenblätter
- [ ] Vögel und Fische als kleine Statisten
- [ ] Lichtstrom, der an Wurzeln entlangläuft (Finale)
- [ ] Gegenstände für Szenen: Glimmstein ganz und in Hälften, großes Brot, Glocke, Tafel, Karte, kleiner Ballon von Pim

## A7 · Szenenwerkstatt

Lokale Entwicklungsseite, wird nicht mit dem Spiel ausgeliefert

- [ ] Szene und Musterwelt wählen, abspielen, pausieren, ab einem Abschnitt starten
- [ ] Zeitleiste zum Spulen, mit den Spuren Kamera, Figuren, Text und Klang
- [ ] Frei durch die Welt fliegen (vorhanden im Baumeister)
- [ ] **„Kamera hier übernehmen“**: kopiert die Stelle als fertige Zeile, relativ zum nächsten Anker oder zur gewählten Figur
- [ ] Anker, Laufwege und Kamerabahn einblenden
- [ ] Fehler der Szene mit Stelle anzeigen, geänderte Datei neu laden
- [ ] Bildausschnitt für Handy, Tablet und Computer umschalten
- [ ] Kurze Anleitung „Eine Szene schreiben“ mit Vorlage zum Kopieren

## A8 · Probeszene

- [ ] Eine Szene, die jeden Baustein einmal benutzt: alle Einstellungen, Sprache, Klang, Musik, Laufwege, Gesten, Blöcke, Entscheidung
- [ ] Sie bleibt als Prüfszene bei den Tests und wird nicht ausgeliefert

## A9 · Abnahme des Systems

- [ ] Reine Prüfungen für Format, Zeitleiste, Kamera, Regeln und Stimmen
- [ ] Probeszene mit zwei Store-Profilen: Start, Weiter, Überspringen, Teleport, Abbruch und Rückkehr, Gastgeberwechsel
- [ ] Musterwelten bis Fassung 1.0 laden und weiterspielen
- [ ] Neue Dateien im Store-Katalog (`parts`), Update von 1.0 und Start ohne Netz
- [ ] Flüssige Darstellung: Bildrate in der Szene nicht schlechter als im Spiel, keine sichtbaren Ladelücken
- [ ] Bestehende Prüfreihe bleibt grün
- [ ] **Hörprobe und Sichtprobe durch euch:** Kamera, Tempo und Stimmen gefallen

**Meilenstein:** Ist A9 abgehakt, steht das System. Ab hier entstehen nur noch Szenen.

---

# Teil 2 · Die Szenen

## Wann eine Szene fertig ist

Der Haken kommt erst, wenn alle Punkte stimmen:

- Die Szene startet in einer echten Partie an der richtigen Stelle, auf beiden Geräten.
- Weiter, Überspringen und Wiedersehen im Tagebuch funktionieren.
- Bilder aller Abschnitte sind angesehen, auf Handy und Computer. Nichts verdeckt die Figuren.
- Sie passt zu beiden Spielweisen, Kampf und friedlich, wo es beide gibt.
- Die Texte sind gelesen und klingen nach der Person.
- Das Kapitel läuft danach unverändert weiter.

★ markiert die Szenen, die sich voraussichtlich am meisten lohnen. „Nach“ nennt den Kapitelschritt, dessen Abschluss die Szene auslöst.

## B · Vorlagen und Prolog

**Vorlagen**

- [ ] **S01 · Gabe erhalten:** Beide halten die Gabe hoch, die Kamera umkreist sie, der Name erscheint. Eine Vorlage, fünf Einsätze:
  - [ ] Formstab (Altwald, nach `gabe`)
  - [ ] Wasserform (Spiegelsee, nach `gabe`)
  - [ ] Steinruf (Kammgebirge, nach `gabe`)
  - [ ] Lichtsaat (Dämmermoor, nach `gabe`)
  - [ ] Freies Formen (Finale, nach `gabe`)
- [ ] **S02 · Neues Gebiet betreten:** kurzer Schwenk mit Ortsnamen, beim ersten Betreten:
  - [ ] Altwald
  - [ ] Spiegelsee
  - [ ] Kammgebirge
  - [ ] Dämmermoor
  - [ ] Himmelsinseln
- [ ] **S03 · Umarmung:** Die Kamera umkreist beide einmal. Sehr kurz, höchstens einmal am Tag, ohne Zustimmung und ohne Balken.

**Prolog · Bruchlandung**

- [ ] ★ **S04 · Absturz** (Beginn einer neuen Welt): Der Ballon trudelt über das Tal und schlägt bei Weidenhang auf.
- [ ] ★ **S05 · Heddas Empfang** (nach `bruchlandung`): Hedda kommt den Weg herauf und bietet beiden den alten Hof an.
- [ ] ★ **S06 · Der Glimmstein zerspringt** (nach `glimmerfaden`): Nacht am Hof, der Stein bricht, beide halten die Hälften zusammen, der Faden leuchtet zum ersten Mal.
- [ ] **S07 · Ankunft in Lindhain** (nach `ankunft`): Schwenk über den Marktplatz, die Bewohner winken.

## C · Altwald · Das flüsternde Holz

- [ ] **S08 · Stille am Waldrand** (nach `start`): langsame Fahrt in den verstummten Wald
- [ ] **S09 · Die Brücke** (nach `bruecke`): Die Planken setzen sich nacheinander über die Schlucht.
- [ ] ★ **S10 · Der Wurzelwächter erwacht** (nach `schrein`): Licht läuft durch die Wurzeln, er richtet sich auf.
- [ ] ★ **S11 · Vogelrufe** (nach `waechter`): Er beruhigt sich, die Vögel kehren zurück. Danach folgt S01.

## D · Spiegelsee · Was der See vergisst

- [ ] **S12 · Oles Nachricht** (nach `start`): Glocken unter Wasser, Blick vom Steg in die Tiefe, Oles Stimme liest vor.
- [ ] **S13 · Die Schleuse** (nach `schleuse`): Das Schütz hebt sich, Wasser strömt ins Ruinenbecken. Danach erscheint der Wächter.
- [ ] **S14 · Der Schleusenwächter fragt** (direkt nach S13): Er stellt seine Frage. Friedlich entscheidet ihr in der Szene, sonst beginnt danach der Kampf.

## E · Kammgebirge · Herz aus Stein

- [ ] **S15 · Die Tiefmine** (nach `start`): Fahrt die Treppe hinab bis zur glitzernden Ader
- [ ] **S16 · Das Gatter** (nach `winde`): Schnitt zwischen Winde und Gegengewicht, während es aufgeht
- [ ] **S17 · Das Herz des Steinwächters** (nach `waechter`): Der Fels löst sich von seinem Herzen. Danach folgt S01.

## F · Dämmermoor · Nebel über dem Moor

- [ ] **S18 · Rufe im Nebel** (nach `start`): nur Umrisse, Lichter und eine Stimme
- [ ] ★ **S19 · Die Wächterin findet heim** (nach `waechterin`): Zwei Lichter weisen ihr den Weg aus dem Schatten. Danach folgt S01.

## G · Finale · Über den Wolken

- [ ] ★ **S20 · Ballonfahrt** (nach `aufstieg`): Aufstieg durch die Wolken, das Tal wird klein. Nur beim ersten Mal, spätere Fahrten bleiben kurz.
- [ ] **S21 · Die Windharfen** (nach `inseln`): Der Wind treibt die Sturmwand vom Steg.
- [ ] **S22 · Der Sturmwächter** (direkt nach S21): Auftritt an der Krone
- [ ] **S23 · Versöhnung im Sturm** (nach `krone`): Der Sturm legt sich.
- [ ] ★ **S24 · Ein Stein aus zwei Hälften** (nach `vereint`): Die Hälften fügen sich zusammen, die Krone leuchtet auf. Danach folgt S01.
- [ ] ★ **S25 · Das Tal leuchtet** (nach `gabe`, vor dem Abspann): Das Licht fließt durch die Wurzeln, Schnitte zu allen Gebieten und zum Hof. Danach öffnet sich der vorhandene Abspann.

## H · Feste im Jahr danach

Je eine kurze Eröffnung beim ersten Besuch auf dem Marktplatz:

- [ ] **S26 · Blütenfest im Glimmerlicht** (Frühling): Die Blüten am Brunnen leuchten auf.
- [ ] **S27 · Lange Sommertafel** (Sommer): Fahrt entlang der Tafel, alle sitzen beisammen.
- [ ] **S28 · Großes Erntefest** (Herbst): volle Körbe, Tanz auf dem Platz
- [ ] **S29 · Lichterabend im Glimmer** (Winter): Laternen im Schnee, eine brennt für den Leuchtbaum.

## I · Nebengeschichten der zwölf Bewohner

Je der letzte Schritt der Geschichte:

- [ ] **S30 · Hedda, „Eine Tafel am Rathaus“:** Sie läutet zweimal, ihr steht neben ihr.
- [ ] **S31 · Brannik, „Eine Klinge, die leuchtet“:** Funken an der Esse, die Glimmerhacke singt.
- [ ] **S32 · Lotte, „Ein Brot für alle“:** Ihr tragt den riesigen Laib zum Brunnen.
- [ ] **S33 · Ole, „Ein Licht am Steg“:** Stille im Nebel, dann zuckt die Schnur zweimal.
- [ ] **S34 · Mira, „Schrift im Licht“:** Zwischen euch erscheint die Schrift, eine Zeile hell, eine dunkel.
- [ ] **S35 · Pim, „Glimmer Zwei“:** Eine hält, die andere rennt, Pims kleiner Ballon steigt.
- [ ] **S36 · Rosweth, „Mutige Ringelblumen“:** Die Blumen leuchten heller, wenn ihr nah beieinander steht.
- [ ] **S37 · Anselm, „Ein neuer Schwarm“:** Ganz langsam zieht der Schwarm ein.
- [ ] **S38 · Gerda, „Die Geschichte am Herd“:** Ihr erzählt am Feuer, die Schalen werden leer.
- [ ] **S39 · Jorin, „Linden am Hofweg“:** Die jungen Linden stehen geschützt am Weg.
- [ ] **S40 · Selma, „Das Tal hat ein Oben“:** Zwei Finger zeigen auf dieselbe Stelle der Karte.
- [ ] **S41 · Fabius, „Ein Licht für den Wagen“:** Sein Wagen fährt mit Laterne in die Nacht.

## J · Gesamtabnahme

- [ ] Ganzer Durchlauf zu zweit vom Absturz bis zur letzten Nebengeschichte, alle Szenen an ihrer Stelle
- [ ] Derselbe Lauf mit friedlicher Spielweise für die Wächter
- [ ] Mindestens zwei Gastgeberwechsel und zwei Unterbrechungen, davon eine mitten in einer Szene
- [ ] Alte Welt aus Fassung 1.0 fortsetzen
- [ ] Alle Szenen im Tagebuch wiedersehen
- [ ] Auf den beiden echten Geräten ansehen und anhören
- [ ] README, Hauptplan und Store-Katalog aktualisiert

---

# Hinweise zur Umsetzung

**Reihenfolge in Stufe A.** A1 kommt zuerst, weil es das gemeinsame Format festlegt. Danach können A2, A3, A4 und A6 gleichzeitig entstehen. A5 verbindet sie, A7 baut darauf auf, A8 und A9 schließen ab. `play.js`, `session.js`, `versions.js` und der Store-Katalog gehören dabei nur der Integration, damit sich parallele Arbeiten nicht überschreiben.

**Wo es schwierig werden kann**

- **Weite Ausblicke:** Das Spiel zeichnet nur etwa sechs Teilstücke weit. Der Blick von oben auf das ganze Tal (S04, S20, S25) braucht Wolken, Dunst oder Schnitte zwischen Orten.
- **Alter Zustand im Bild:** Die Regeln ändern Blöcke vor der Szene. Erst der Baustein „Blöcke nur im Bild anders zeigen“ aus A4 macht S09, S13, S16, S21 und S24 möglich.
- **Selbst gebaute Welten:** Spielerinnen können überall bauen. Deshalb gehören die freie Sicht und ein verbauter Weg zu den Prüfungen.
- **Stehende Uhr:** Zustimmungen müssen ankommen, während die Simulation ruht. A5 prüft das zuerst.

**Entscheidungen**

| Datum | Entscheidung |
|---|---|
| 07.12.2026 | Wer weit weg ist, wird zur Szene teleportiert. Gesehene Szenen lassen sich im Tagebuch wiederholen. |
| 22.12.2026 | Die Bewohner sprechen in Gebrabbel, der Klang mit wenig Rauschen ist gut. |
| 22.12.2026 | Erst das komplette System, dann alle Szenen. Fortschritt wird in dieser Datei abgehakt. |
