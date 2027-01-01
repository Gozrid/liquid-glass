# Cutscenes für Glimmertal: Plan und Fortschritt

Beschlossen am 22.12.2026: Zuerst entsteht das komplette Cutscene-System mit Kamera, Stimmen, Klang, Bühne, Ablauf zu zweit und Werkstatt. Danach werden **alle** Szenen dieser Liste umgesetzt. · Stimmen zum Anhören: [Hörprobe](hoerprobe-stimmen/LIESMICH.md) · [Hauptplan](../glimmertal.md)

**Abhaken.** Ein Haken heißt: gebaut, geprüft und lokal committet. Dahinter kommen Datum und Commit, zum Beispiel `- [x] … · 05.01.2027 · abc1234`. Den Zählerstand zeigt vom Wurzelverzeichnis aus:

```sh
grep -c '^ *- \[x\]' plan/glimmertal/cutscenes.md; grep -c '^ *- \[ \]' plan/glimmertal/cutscenes.md   # erledigt, offen
```

## Überblick und Reihenfolge

| Stufe | Inhalt | Braucht | Stand |
|---|---|---|---|
| **A · System** | A1 bis A9: alles, was Szenen brauchen | – | fertig · 23.12.2026 · c338e27 |
| **B · Vorlagen und Prolog** | Gabe, neues Gebiet, Umarmung, vier Prologszenen | A | fertig · 23.12.2026 · 10d89179 |
| **C · Altwald** | vier Szenen | B | fertig · 24.12.2026 · babc8304 |
| **D · Spiegelsee** | drei Szenen, dazu S46 | B | fertig · 24.12.2026 · 03eafb2f |
| **E · Kammgebirge** | drei Szenen | B | fertig · 23.12.2026 · 88aab78d |
| **F · Dämmermoor** | zwei Szenen, dazu S60 | B | fertig · 24.12.2026 · 80db2ab5 |
| **G · Finale** | sechs Szenen | B | fertig · 24.12.2026 · 56fdd8d3 |
| **H · Feste** | vier Szenen | B | fertig · 23.12.2026 · c147d106 |
| **I · Nebengeschichten** | zwölf Szenen | B | fertig · 24.12.2026 · 19dafa03 |
| **J · Gesamtabnahme** | ein ganzer Durchlauf zu zweit | C bis I | lokal fertig, echte Geräte offen · 24.12.2026 · 188f47a6 |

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

- [x] Vertrag als Abschnitt 17 in `technik.md`: Format, Datensätze, Aktionen, Schnittstellen der Module · 23.12.2026 · c338e27
- [x] Szene prüfen: unbekannte Felder, Anker, Personen, Gesten, Klänge und zu lange Texte melden Stelle und Grund, wie bei `validateChapter` · 23.12.2026 · c338e27
- [x] `sceneAt`: Zustand zu jedem Zeitpunkt, vor- und rückwärts gleich · 23.12.2026 · c338e27
- [x] Weiche Übergänge (gleichmäßig, sanft an, sanft aus, sanft beides) und gleichzeitige Spuren in einem Abschnitt · 23.12.2026 · c338e27
- [x] Vorlagen: Eine Szene nimmt Werte entgegen, etwa welche Gabe oder welches Gebiet · 23.12.2026 · c338e27
- [x] Texte mit Anrede wie im Dorf (`addressText`), also mit den Namen beider Spielerinnen · 23.12.2026 · c338e27

## A2 · Kamera

Dateien: `scene/shots.js` (rein), dazu `stage.js` und `render/camera.js`

- [x] `stage.js` nimmt eine fertige Kamera an (Auge, Blickrichtung, Bildwinkel). Der Renderer kann das schon. · 23.12.2026 · c338e27
- [x] Einstellungen: **fest**, **Fahrt**, **folgen**, **umkreisen** · 23.12.2026 · c338e27
- [x] Gesprächseinstellungen: **nah**, **über die Schulter**, **alle im Bild**. Abstand und Winkel ergeben sich aus den Figuren. · 23.12.2026 · c338e27
- [x] Zoom über den Bildwinkel, Wackeln, harter Schnitt und weicher Übergang · 23.12.2026 · c338e27
- [x] Blick auf Figur, Anker, Punkt oder die Mitte mehrerer Figuren · 23.12.2026 · c338e27
- [x] Freie Sicht: Verdeckt ein Block das Motiv, rückt die Kamera heran, wechselt die Seite oder steigt höher. Sie steckt nie in einem Block. · 23.12.2026 · c338e27
- [x] Hochformat und Querformat: Das Motiv bleibt auf Handy, Tablet und Computer im Bild · 23.12.2026 · c338e27
- [x] Umgebung vorab laden: Vor einem Schnitt an einen anderen Ort lädt die Fläche dessen Teilstücke, bis dahin bleibt die Blende zu · 23.12.2026 · c338e27
- [x] Ruckfreie Übergabe von der Spielkamera zur Szene und zurück · 23.12.2026 · c338e27
- [x] Weniger Bewegung (`prefers-reduced-motion`): kein Wackeln, Blenden statt schneller Fahrten · 23.12.2026 · c338e27

## A3 · Stimmen und Klang

Dateien: `audio/voice.js`, `content/voices.js`, `vendor/klatt-syn.js`, dazu `audio/sounds.js`, `audio/music.js`, `ui/village.js`

Vorgabe ist die Klangart „Fließend“ mit `klatt-syn` und 15 % Rauschen, wie zuletzt in der Hörprobe.

- [x] Stimmen aus der Hörprobe ins Spiel übernehmen, Lizenztext von `klatt-syn` mitliefern, „keine Abhängigkeiten“ in README und Hauptplan anpassen · 23.12.2026 · c338e27
- [x] Eigene Stimme für alle zwölf Bewohner. Hedda, Brannik und Pim behalten die Werte der Hörprobe. · 23.12.2026 · c338e27
- [x] Stimmen für die fünf Wächter, tiefer und fremder · 23.12.2026 · c338e27
- [x] Text läuft im Takt mit, einmal Tippen zeigt sofort alles · 23.12.2026 · c338e27
- [x] Eigener Kanal, damit das Gebrabbel keine anderen Klänge verdrängt. Es startet nur bei neuem Text. · 23.12.2026 · c338e27
- [x] Dorf-Dialog spricht mit denselben Stimmen. Die andere Spielerin hört aus der Richtung des Gesprächs weiter das kurze „hm-hm“. · 23.12.2026 · c338e27
- [x] Regler „Stimmen“ im Spielmenü neben Klang und Musik, auch zum Abschalten · 23.12.2026 · c338e27
- [x] Vorhandene Klänge in Szenen, zu einem Zeitpunkt und an einem Ort · 23.12.2026 · c338e27
- [x] Musik je Szene: Stück wählen, leiser unter Sprache, Stille, zurück zur Musik des Orts · 23.12.2026 · c338e27
- [x] Neue Klänge für Szenen: Aufschlag des Ballons, zerspringender Stein, Glocke unter Wasser, Dorfglocke, Vogelrufe, rollender Fels, Sturm · 23.12.2026 · c338e27

## A4 · Bühne und Figuren

Dateien: `scene/cast.js`, `ui/scene.js`, dazu `play.js`, `render/actors.js`, `ui/hud.js`

- [x] HUD ausblenden, Balken oben und unten, Auf- und Abblende, Ortsname · 23.12.2026 · c338e27
- [x] Textfeld mit Porträt und Namen, lesbar auf dem Handy, bedienbar mit Maus, Tastatur und Tippen · 23.12.2026 · c338e27
- [x] Figuren nur für das Bild versetzen: auftreten, gehen, stehen, sich zuwenden, verschwinden. Bewohner sind auch außerhalb ihres Tageswegs einsetzbar. · 23.12.2026 · c338e27
- [x] Laufwege über den Boden, ohne durch Wände zu gehen, mit Schrittgeräuschen · 23.12.2026 · c338e27
- [x] Gesten für alle Beteiligten, auch für Bewohner · 23.12.2026 · c338e27
- [x] Tageszeit und Wetter nur für die Szene · 23.12.2026 · c338e27
- [x] Blöcke nur im Bild anders zeigen: erst der alte Zustand, dann der neue nach und nach. Nötig für Brücke, Schleuse, Gatter, Sturmwand, Ballon und Krone. · 23.12.2026 · c338e27
- [x] Entscheidung in der Szene: Die Auswahl sendet die vorhandene Kapitelaktion, zum Beispiel die Antwort an einen Wächter · 23.12.2026 · c338e27
- [x] Faden, Leuchtpunkte und Lichter in der Szene · 23.12.2026 · c338e27

## A5 · Abspielen zu zweit

Dateien: `scene/player.js`, `sim/scenes.js`, dazu `play.js`, `session.js`, `net/protocol.js`, `versions.js`, `ui/journal.js`

- [x] Auslöser: Die Gastgeberin erkennt einen gerade erledigten Schritt und startet die Szene. Mehrere Szenen spielen nacheinander. · 23.12.2026 · c338e27
- [x] Datensatz mit laufender Szene, Abschnitt und Zustimmungen, dazu die Liste gesehener Szenen · 23.12.2026 · c338e27
- [x] Aktionen für Weiter und Überspringen. Es geht weiter, wenn beide zugestimmt haben, mit der Anzeige „wartet auf die andere“. · 23.12.2026 · c338e27
- [x] Teleport hinter der Schwarzblende, wenn jemand weit weg ist · 23.12.2026 · c338e27
- [x] Beide Geräte melden „Umgebung geladen“, erst dann öffnet sich die Blende · 23.12.2026 · c338e27
- [x] Die Spieluhr steht. Wesen, Hunger, Schlaf und Tageszeit laufen nicht weiter, die Verbindung bleibt wach. · 23.12.2026 · c338e27
- [x] Offene Fenster, gehaltene Fäden und laufende Eingaben sauber beenden und danach wieder freigeben · 23.12.2026 · c338e27
- [x] Verbindungsabbruch, Neuladen und Gastgeberwechsel: Es geht am Anfang des laufenden Abschnitts weiter · 23.12.2026 · c338e27
- [x] Eine fehlerhafte Szene beendet sich selbst mit einer Meldung im Protokoll, das Spiel läuft weiter · 23.12.2026 · c338e27
- [x] Allein in einer Welt genügt die eigene Zustimmung · 23.12.2026 · c338e27
- [x] Tagebuch: Seite „Szenen“, gesehene Szenen auf dem eigenen Gerät erneut abspielen · 23.12.2026 · c338e27
- [x] Neue Protokollfassung, bestehende Welten bleiben ladbar und spielen alte Szenen nicht nachträglich ab · 23.12.2026 · c338e27

## A6 · Zusätzliche Bausteine

Dateien: `render/actors.js`, `render/props/…`, `content/gestures.js`

- [x] Ballon als bewegliches Modell: fliegen, trudeln, aufschlagen, beide im Korb · 23.12.2026 · c338e27
- [x] Neue Haltungen: nicken, Kopf schütteln, erschrecken, knien, zu zweit tragen, etwas hochhalten · 23.12.2026 · c338e27
- [x] Wächter bewegen sich: erwachen, sich aufrichten, sich beruhigen, sprechen · 23.12.2026 · c338e27
- [x] Teilchen: Glimmerfunken, Staub, Splitter, Wolken, Blütenblätter · 23.12.2026 · c338e27
- [x] Vögel und Fische als kleine Statisten · 23.12.2026 · c338e27
- [x] Lichtstrom, der an Wurzeln entlangläuft (Finale) · 23.12.2026 · c338e27
- [x] Gegenstände für Szenen: Glimmstein ganz und in Hälften, großes Brot, Glocke, Tafel, Karte, kleiner Ballon von Pim · 23.12.2026 · c338e27

## A7 · Szenenwerkstatt

Lokale Entwicklungsseite, wird nicht mit dem Spiel ausgeliefert

- [x] Szene und Musterwelt wählen, abspielen, pausieren, ab einem Abschnitt starten · 23.12.2026 · c338e27
- [x] Zeitleiste zum Spulen, mit den Spuren Kamera, Figuren, Text und Klang · 23.12.2026 · c338e27
- [x] Frei durch die Welt fliegen (vorhanden im Baumeister) · 23.12.2026 · c338e27
- [x] **„Kamera hier übernehmen“**: kopiert die Stelle als fertige Zeile, relativ zum nächsten Anker oder zur gewählten Figur · 23.12.2026 · c338e27
- [x] Anker, Laufwege und Kamerabahn einblenden · 23.12.2026 · c338e27
- [x] Fehler der Szene mit Stelle anzeigen, geänderte Datei neu laden · 23.12.2026 · c338e27
- [x] Bildausschnitt für Handy, Tablet und Computer umschalten · 23.12.2026 · c338e27
- [x] Kurze Anleitung „Eine Szene schreiben“ mit Vorlage zum Kopieren · 23.12.2026 · c338e27

## A8 · Probeszene

- [x] Eine Szene, die jeden Baustein einmal benutzt: alle Einstellungen, Sprache, Klang, Musik, Laufwege, Gesten, Blöcke, Entscheidung · 23.12.2026 · c338e27
- [x] Sie bleibt als Prüfszene bei den Tests und wird nicht ausgeliefert · 23.12.2026 · c338e27

## A9 · Abnahme des Systems

- [x] Reine Prüfungen für Format, Zeitleiste, Kamera, Regeln und Stimmen · 23.12.2026 · c338e27
- [x] Probeszene mit zwei Store-Profilen: Start, Weiter, Überspringen, Teleport, Abbruch und Rückkehr, Gastgeberwechsel · 23.12.2026 · c338e27
- [x] Musterwelten bis Fassung 1.0 laden und weiterspielen · 23.12.2026 · c338e27
- [x] Neue Dateien im Store-Katalog (`parts`), Update von 1.0 und Start ohne Netz · 23.12.2026 · c338e27
- [x] Flüssige Darstellung: Bildrate in der Szene nicht schlechter als im Spiel, keine sichtbaren Ladelücken · 23.12.2026 · c338e27
- [x] Bestehende Prüfreihe bleibt grün · 23.12.2026 · c338e27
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

- [x] **S01 · Gabe erhalten:** Beide halten die Gabe hoch, die Kamera umkreist sie, der Name erscheint. Eine Vorlage, fünf Einsätze: · 23.12.2026 · f5fbd177
  - [x] Formstab (Altwald, nach `gabe`) · 23.12.2026 · f5fbd177
  - [x] Wasserform (Spiegelsee, nach `gabe`) · 23.12.2026 · f5fbd177
  - [x] Steinruf (Kammgebirge, nach `gabe`) · 23.12.2026 · f5fbd177
  - [x] Lichtsaat (Dämmermoor, nach `gabe`) · 23.12.2026 · f5fbd177
  - [x] Freies Formen (Finale, nach `gabe`) · 23.12.2026 · f5fbd177
- [x] **S02 · Neues Gebiet betreten:** kurzer Schwenk mit Ortsnamen, beim ersten Betreten: · 23.12.2026 · ebfa6fd9
  - [x] Altwald · 23.12.2026 · ebfa6fd9
  - [x] Spiegelsee · 23.12.2026 · ebfa6fd9
  - [x] Kammgebirge · 23.12.2026 · ebfa6fd9
  - [x] Dämmermoor · 23.12.2026 · ebfa6fd9
  - [x] Himmelsinseln · 23.12.2026 · ebfa6fd9
- [x] **S03 · Umarmung:** Die Kamera umkreist beide einmal. Sehr kurz, höchstens einmal am Tag, ohne Zustimmung und ohne Balken. · 23.12.2026 · 610cd874

**Prolog · Bruchlandung**

- [x] ★ **S04 · Absturz** (Beginn einer neuen Welt): Der Ballon trudelt über das Tal und schlägt bei Weidenhang auf. · 23.12.2026 · 081ea1bb
- [x] ★ **S05 · Heddas Empfang** (nach `bruchlandung`): Hedda kommt den Weg herauf und bietet beiden den alten Hof an. · 23.12.2026 · a80f28ab
- [x] ★ **S06 · Der Glimmstein zerspringt** (nach `glimmerfaden`, seit G6 der letzte Schritt des Prologs): Nacht am Hof, der Stein bricht, beide halten die Hälften zusammen, der Faden leuchtet zum ersten Mal. · 23.12.2026 · 380520c0
- [x] **S07 · Ankunft in Lindhain** (nach `ankunft`): Schwenk über den Marktplatz, die Bewohner winken. · 23.12.2026 · 0c724ac4

## C · Altwald · Das flüsternde Holz

- [x] **S08 · Stille am Waldrand** (nach `start`): langsame Fahrt in den verstummten Wald · 24.12.2026 · babc8304
- [x] **S09 · Die Brücke** (nach `bruecke`): Die Planken setzen sich nacheinander über die Schlucht. · 24.12.2026 · babc8304
- [x] ★ **S10 · Der Wurzelwächter erwacht** (nach `schrein`): Licht läuft durch die Wurzeln, er richtet sich auf. · 24.12.2026 · babc8304
- [x] ★ **S11 · Vogelrufe** (nach `waechter`): Er beruhigt sich, die Vögel kehren zurück. Danach folgt S01. · 24.12.2026 · babc8304

## D · Spiegelsee · Was der See vergisst

- [x] **S12 · Oles Nachricht** (nach `start`): Glocken unter Wasser, Blick vom Steg in die Tiefe, Oles Stimme liest vor. · 24.12.2026 · 03eafb2f
- [x] **S13 · Die Schleuse** (nach `schleuse`): Das Schütz hebt sich, Wasser strömt ins Ruinenbecken. Erst steigt das Licht am Pegel zur Kerbe. Danach erscheint der Wächter. · 24.12.2026 · 03eafb2f · angepasst 01.01.2027 · 7ed22b41
- [x] **S14 · Der Schleusenwächter fragt** (direkt nach S13): Er stellt seine Frage. Friedlich entscheidet ihr in der Szene und zeigt es ihm danach im Spiel (G10), sonst beginnt danach der Kampf (W2). · 24.12.2026 · 03eafb2f · angepasst 31.12.2026 · 69cc2310
- [x] **S46 · Die Glocke unter dem See** (nach `waechter`, auf beiden Wegen, Korrekturen G10): Das Wasser findet links und rechts seinen Weg, unten läutet wieder die Glocke. Danach folgt S01. · 31.12.2026 · 69cc2310

## E · Kammgebirge · Herz aus Stein

- [x] **S15 · Die Tiefmine** (nach `start`): Fahrt die Treppe hinab bis zur glitzernden Ader · 23.12.2026 · 88aab78d
- [x] **S16 · Das Gatter** (nach `winde`): Eine hält die Winde, die andere löst in der Halle das Gegengewicht, das Gatter bleibt offen. · 23.12.2026 · 88aab78d · angepasst 01.01.2027 · 7ed22b41
- [x] **S17 · Das Herz des Steinwächters** (nach `waechter`): Der Fels löst sich von seinem Herzen. Danach folgt S01. · 23.12.2026 · 88aab78d

## F · Dämmermoor · Nebel über dem Moor

- [x] **S18 · Rufe im Nebel** (nach `start`): nur Umrisse, Lichter und eine Stimme. Am Ende schwebt ein Irrlicht auf. · 24.12.2026 · 80db2ab5 · angepasst 01.01.2027 · e4a89ab4
- [x] **S60 · Das Irrlicht** (nach `moorlichter`, Korrekturen G2): Das Irrlicht folgt beiden Fäden durchs Tor und lässt sich in der Laterne dahinter nieder. Dort steht jemand im Nebel. · 01.01.2027 · d5b6f631
- [x] ★ **S19 · Die Wächterin findet heim** (nach `waechterin`): Zwei Lichter weisen ihr den Weg aus dem Schatten. Danach folgt S01. · 24.12.2026 · 80db2ab5 · angepasst 31.12.2026 · 69cc2310

## G · Finale · Über den Wolken

- [x] ★ **S20 · Ballonfahrt** (nach `aufstieg`): Aufstieg durch die Wolken, das Tal wird klein. Nur beim ersten Mal, spätere Fahrten bleiben kurz. · 24.12.2026 · 56fdd8d3
- [x] **S21 · Die Windharfen** (nach `inseln`): Der letzte Akkord treibt die unterste Reihe der Sturmwand vom Steg. · 24.12.2026 · 56fdd8d3 · angepasst 01.01.2027 · 7ed22b41
- [x] **S22 · Der Sturmwächter** (direkt nach S21): Auftritt an der Krone · 24.12.2026 · 56fdd8d3 · drei Antworten und „Zeigt es mir“ 31.12.2026 · 69cc2310
- [x] **S23 · Versöhnung im Sturm** (nach `krone`): Der Sturm legt sich. · 24.12.2026 · 56fdd8d3
- [x] ★ **S24 · Ein Stein aus zwei Hälften** (nach `vereint`): Die Hälften fügen sich zusammen, die Krone leuchtet auf. Danach folgt S01. · 24.12.2026 · 56fdd8d3
- [x] ★ **S25 · Das Tal leuchtet** (nach `gabe`, vor dem Abspann): Das Licht fließt durch die Wurzeln, Schnitte zu allen Gebieten und zum Hof. Danach öffnet sich der vorhandene Abspann. · 24.12.2026 · 56fdd8d3

## H · Feste im Jahr danach

Je eine kurze Szene beim ersten Fest nach dem Finale. Seit G21 beginnt sie mit dem gemeinsamen Moment, nicht mehr beim Betreten des Marktplatzes:

- [x] **S26 · Blütenfest im Glimmerlicht** (Frühling): Die Blüten am Brunnen leuchten auf. · 23.12.2026 · 5422d9a0
- [x] **S27 · Lange Sommertafel** (Sommer): Fahrt entlang der Tafel, alle sitzen beisammen. · 23.12.2026 · 0e03e79c
- [x] **S28 · Großes Erntefest** (Herbst): volle Körbe, Tanz auf dem Platz · 23.12.2026 · a9cfc52d
- [x] **S29 · Lichterabend im Glimmer** (Winter): Laternen im Schnee, eine brennt für den Leuchtbaum. · 23.12.2026 · 0dbd2620

## I · Nebengeschichten der zwölf Bewohner

Je der letzte Schritt der Geschichte:

- [x] **S30 · Hedda, „Eine Tafel am Rathaus“:** Sie läutet zweimal, ihr steht neben ihr. · 24.12.2026 · 19dafa03
- [x] **S31 · Brannik, „Eine Klinge, die leuchtet“:** Funken an der Esse, die Glimmerhacke singt. · 24.12.2026 · 19dafa03
- [x] **S32 · Lotte, „Ein Brot für alle“:** Ihr tragt den riesigen Laib zum Brunnen. · 24.12.2026 · 19dafa03
- [x] **S33 · Ole, „Ein Licht am Steg“:** Stille im Nebel, dann zuckt die Schnur zweimal. · 24.12.2026 · 19dafa03
- [x] **S34 · Mira, „Schrift im Licht“:** Zwischen euch erscheint die Schrift, eine Zeile hell, eine dunkel. · 24.12.2026 · 19dafa03
- [x] **S35 · Pim, „Glimmer Zwei“:** Eine hält, die andere rennt, Pims kleiner Ballon steigt. · 24.12.2026 · 19dafa03
- [x] **S36 · Rosweth, „Mutige Ringelblumen“:** Die Blumen leuchten heller, wenn ihr nah beieinander steht. · 24.12.2026 · 19dafa03
- [x] **S37 · Anselm, „Ein neuer Schwarm“:** Ganz langsam zieht der Schwarm ein. · 24.12.2026 · 19dafa03
- [x] **S38 · Gerda, „Die Geschichte am Herd“:** Ihr erzählt am Feuer, die Schalen werden leer. · 24.12.2026 · 19dafa03
- [x] **S39 · Jorin, „Linden am Hofweg“:** Die jungen Linden stehen geschützt am Weg. · 24.12.2026 · 19dafa03
- [x] **S40 · Selma, „Das Tal hat ein Oben“:** Zwei Finger zeigen auf dieselbe Stelle der Karte. · 24.12.2026 · 19dafa03
- [x] **S41 · Fabius, „Ein Licht für den Wagen“:** Sein Wagen fährt mit Laterne in die Nacht. · 24.12.2026 · 19dafa03
- [x] **S55 · Jorin, „Linden am Hofweg“ am Hof** (`neben.jorin.hof`, wenn beide den Hofweg gewählt haben, sonst S39): Links und rechts vom Hofweg wächst das Dach zu, und ihr kommt darunter nach Hause. · 31.12.2026 · 252c286d

Seit G22 spielen S31, S33, S34, S35, S36 und S39/S55 schon vor dem Finale, je nach Kapitel. S35 hat dafür einen eigenen Satz: Von den Inseln weiß Pim erst nach dem Abspann.

## K · Heimkehr nach Lindhain (Korrekturen G4)

Je der letzte Schritt eines Kapitels, bei der Person, die euch losgeschickt hat:

- [x] **S42 · Jorin, „Eine Amsel für Jorin“** (nach `altwald/heimkehr`): Eine Amsel landet auf dem Tisch, Jorin pfeift ihr falsch vor. · 28.12.2026 · 382738b8
- [x] **S43 · Ole, „Gute Nacht da unten“** (nach `spiegelsee/heimkehr`): Am Abend winken alle drei zum See hinüber. · 28.12.2026 · 382738b8
- [x] **S44 · Brannik, „Weiß im Kern“** (nach `kammgebirge/heimkehr`): Das Glimmererz glüht in der Esse weiß, Brannik nickt einmal. · 28.12.2026 · 382738b8
- [x] **S45 · Mira, „Ein Satz für Mira“** (nach `daemmermoor/heimkehr`): Unter der Inschrift, die im Nebel aufhörte, leuchten die drei Wörter auf, die Mira ergänzt hat. · 28.12.2026 · 382738b8

## L · Vorhaben des Dorfs (Korrektur G25)

- [x] **S75 · Ein Bild von euch** (`dorf.bild`, nach dem letzten der vier Vorhaben, am Abend im Pavillon): Alle zwölf warten unter dem Lampion, über der Rathaustür hängt das Bild der beiden.

## J · Gesamtabnahme

- [x] Ganzer Durchlauf zu zweit vom Absturz bis zur letzten Nebengeschichte, alle Szenen an ihrer Stelle · 24.12.2026 · 188f47a6
- [x] Derselbe Lauf mit friedlicher Spielweise für die Wächter · 24.12.2026 · 188f47a6
- [x] Mindestens zwei Gastgeberwechsel und zwei Unterbrechungen, davon eine mitten in einer Szene · 24.12.2026 · 188f47a6
- [x] Alte Welt aus Fassung 1.0 fortsetzen · 24.12.2026 · 188f47a6
- [x] Alle Szenen im Tagebuch wiedersehen · 24.12.2026 · 188f47a6
- [ ] Auf den beiden echten Geräten ansehen und anhören
- [x] README, Hauptplan und Store-Katalog aktualisiert · 24.12.2026 · 188f47a6

---

# Hinweise zur Umsetzung

**Reihenfolge in Stufe A.** A1 kommt zuerst, weil es das gemeinsame Format festlegt. Danach können A2, A3, A4 und A6 gleichzeitig entstehen. A5 verbindet sie, A7 baut darauf auf, A8 und A9 schließen ab. `play.js`, `session.js`, `versions.js` und der Store-Katalog gehören dabei nur der Integration, damit sich parallele Arbeiten nicht überschreiben.

**Wo es schwierig werden kann**

- **Weite Ausblicke:** Das Spiel zeichnet nur etwa sechs Teilstücke weit. Der Blick von oben auf das ganze Tal (S04, S20, S25) braucht Wolken, Dunst oder Schnitte zwischen Orten. Handys zeichnen vier Teilstücke, Szenen mit `wide: true` (S04, S20, S25, S35) auch dort sechs.
- **Alter Zustand im Bild:** Die Regeln ändern Blöcke vor der Szene. Erst der Baustein „Blöcke nur im Bild anders zeigen“ aus A4 macht S09, S13, S16, S21 und S24 möglich.
- **Selbst gebaute Welten:** Spielerinnen können überall bauen. Deshalb gehören die freie Sicht und ein verbauter Weg zu den Prüfungen.
- **Stehende Uhr:** Zustimmungen müssen ankommen, während die Simulation ruht. A5 prüft das zuerst.

**Entscheidungen**

| Datum | Entscheidung |
|---|---|
| 07.12.2026 | Wer weit weg ist, wird zur Szene teleportiert. Gesehene Szenen lassen sich im Tagebuch wiederholen. |
| 22.12.2026 | Die Bewohner sprechen in Gebrabbel, der Klang mit wenig Rauschen ist gut. |
| 22.12.2026 | Erst das komplette System, dann alle Szenen. Fortschritt wird in dieser Datei abgehakt. |
