# 1I · Prüftor „Abnahme über zwei Tage mit vertauschten Rollen“ · Lauf 2026-12-02-01

[Verträge 9.1 bis 9.11](../../../technik.md) · [Arbeitsaufträge](../../../arbeitspakete.md) · [Prüfumgebung](../../../tests/README.md) · [Protokoll](protokoll.txt) · [Messwerte](messwerte.json)

- **Basisstand:** `4b44c92` (1I: Hauptstand mit 1N, 1P und 1R), Branch `glimmer/1i-abnahme`
- **Testserver:** `http://127.0.0.1:8003`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/1i-abnahme`
- **Umgebung:** Node 26.13.1, Playwright aus `plan/glimmertal/tests/node_modules` (Chromium, kopflos, stumm), macOS
- **Ergebnis:** 92 Prüfungen bestanden, 0 fehlgeschlagen, Konsole ohne unerwartete Meldungen. Dauer 125 s.

## Aufrufe

```sh
python3 -m http.server 8003 --bind 127.0.0.1 --directory <Arbeitskopie>      # im Hintergrund
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8003
node plan/glimmertal/tests/browser/1i-abnahme.mjs            # Prüftor, legt berichte/1i-abnahme/<lauf>/ an
ABN_BIS=6 node plan/glimmertal/tests/browser/1i-abnahme.mjs  # nur bis Teil 6 (zum Eingrenzen)
```

Bestehende Prüfungen nach den Änderungen, alle grün: `node --test plan/glimmertal/tests/unit/` 212 von 212, `node plan/glimmertal/tests/browser/0e.mjs` 75 von 75, `node plan/glimmertal/tests/browser/1i-start.mjs` 24 von 24. Deren Laufordner sind nicht eingecheckt.

## Aufbau des Laufs

Der Lauf geht ohne eigene Testseite durch die im lokalen Store installierte App (App Store → Spiele → Glimmertal → „Laden“ → „Öffnen“) wie `0e.mjs`.

- **A und B** sind dauerhafte Profile (`.lokal/profile/1i-abn-a`, `-b`). Zwischen Tag 1 und Tag 2 werden beide Browser wirklich beendet und mit demselben Profil neu gestartet.
- **C** ist ein drittes dauerhaftes, frisches Profil für den Datei-Import (`-c`).
- **Hilfsgeräte H1 bis H5** sind frische Kontexte ohne eigenen Stand. Sie treten bei, wenn A oder B ohne die andere weiterspielen. Eine Welt läuft erst, wenn jemand beigetreten ist (siehe Befund 1).
- **N** ist ein frischer Kontext, in dem sich die Datenbank `fableos-glimmer` nicht öffnen lässt.
- **Bedienweg:** Setzen und Vorschlagen mit der rechten Maustaste auf die Spielfläche, Plätze mit 1 bis 4, Inventar E, Vorschlagsart F, Annehmen R, Gestenrad G, Spielmenü Esc. Alle Knöpfe der Menüs, des Figuren-Editors, des Inventars, des Gestenrads, der Lobby, der Wahl und der Weltliste werden angeklickt. Über Prüfhaken laufen nur das Zielen (`debug.look`), das Abbauen (`debug.act('break')`, weil die linke Maustaste ohne Fenster den Zeiger einfangen will), die Trennung (`net.peer.close()` wie in `0e.mjs`) und das Auslesen von Ständen.

## Ergebnis je Schritt

| # | Schritt | Ergebnis |
| --- | --- | --- |
| 1 | Welt anlegen, beitreten, Figuren gestalten | A legt „Wiesenhof am Bach“ an, B tritt mit Codes bei (250 ms ab Einfügen, Übertragung `full`). Beide gestalten über Spielmenü → „Figur gestalten“ mit echten Klicks (Vorschau `figure`). Jede sieht das Aussehen der anderen im Datensatz, beide Geräte führen dieselben Aussehen. Bilder `1-A-sieht-B`, `1-B-sieht-A` in der Ich-Sicht. |
| 2 | Bauen | Startmaterial 48/24/12/4. A setzt Planken und Stein, B baut eine ab und erhält sie (49). Laterne über Platz 4: B misst darüber lokales Licht 13. Material von A danach 45 Planken, 23 Steine, 3 Laternen. Inventar (E): Gras auf Platz 6, Leiste und HUD folgen, B führt die neue Leiste im Stand. Bauvorschlag: B schlägt mit F und rechter Maustaste einen Stein vor (kostet B nichts), A nimmt mit R an. Nach Regel 9.8 und `sim/building.js` zahlt die Annehmende: A 23 → 22 Steine, B 24 → 24. Ein zweites R ändert nichts („Hier ist kein Vorschlag.“). Geste „Winken“ über das Gestenrad, B sieht sie (`2-geste-B-sieht-A-winken`). |
| 3 | Unterbrechung während des Bauens | B schickt einen Bauwunsch und trennt im selben Zug. Beide halten nach 3 ms an. Die Uhr steht auf beiden Geräten bei Schritt 137 (06:09), auch nach 1,5 s. In der Pause geht kein Bauwunsch durch, die Revision bleibt 14. Nach dem Wiederverbinden (122 ms, Übertragung `delta`, 564 Bytes) gleicher Fingerabdruck, gleiche Blöcke (5 Änderungen), gleiche Materialmengen. Der Bauwunsch aus dem Augenblick der Trennung kam nicht an: nirgends gesetzt, B behält 49 Planken. Die Uhr läuft nach 7,9 s Pause bei 137 weiter, 1 s später 221. |
| 4 | Gemeinsam sichern | Spielmenü von A: beide HUDs zeigen nach 73 ms „Auf beiden Geräten gesichert“, beide Weltlisten führen rev 15 als gemeinsam gesichert, die Partie läuft weiter. Nach der nächsten Revision verschwindet die Anzeige. Vom Gastgerät erbeten: „Sicherung angefragt …“, nach 57 ms beide gesichert, neuer gemeinsamer Kopf rev 17. |
| 5 | Weiterbauen ohne Sichern, schließen | A setzt einen Stein, 2,6 s später setzt B ihr Gras. A schließt den Browser hart, ohne das Fenster zu schließen. B hält nach 74 ms an, schließt das Fenster und beendet den Browser. |
| 6 | Tag 2, vertauschte Rollen | Beide Profile neu gestartet, Glimmertal noch installiert, die Welt steht in beiden Listen. Vorher: A rev 17 (Journal 18, das Gras von B fehlt durch das harte Schließen), B rev 19. B öffnet aus der Liste (352 ms bis zur Einladung), A tritt bei (240 ms). A hatte den älteren Stand und erhält `delta` (518 Bytes, 3 ms). Danach gleicher Fingerabdruck rev 19. Jede spielt dieselbe Figur wie am Vortag. Alle 7 Blockänderungen sind da, auch die beiden nach dem letzten Sichern. Die Laterne steht und leuchtet (14). Beide Aussehen, beide Inventare und die Leiste von A sind da. Die Uhr beginnt bei Schritt 231, dem Stand der letzten Revision, und läuft auf beiden Geräten weiter. Am Vortag war bei A zuletzt 286 zu sehen: Das harte Schließen hat 55 Schritte = 2,8 s Uhr gekostet (siehe Befund 2). Welt aufbauen danach 3,2 s. |
| 7 | Weiterbauen, sichern, beenden | A baut als Gast, B als Gastgeberin. B sichert gemeinsam (71 ms). A beendet 2 s später über das Spielmenü, B hält an und geht ins Startmenü. Liste bei A: „auf beiden Geräten gesichert“. Liste bei B: „gemeinsam gesichert, danach hier weitergespielt“, weil das Anhalten die Uhr in eine Revision überführt hat (Änderung 1 unten). |
| 8 | Älteres Profil eröffnet | B spielt mit Hilfsgerät H1 weiter und setzt eine Planke. Danach hat A nachweislich den älteren Stand (A rev 22, B rev 25). A öffnet und lädt ein, B tritt bei: A erhält `delta` (961 Bytes), bleibt Gastgeberin, gleicher Fingerabdruck, die Planke von B steht bei A, jede spielt ihre Figur. |
| 9 | Auseinandergelaufen | A spielt mit H2 und setzt einen Stein, B mit H3 und setzt eine Planke. A öffnet, B tritt bei: die Wahl erscheint auf beiden Geräten (121 ms). A wählt ihren Stand, B den eigenen: „Ihr habt verschiedene Stände gewählt …“ auf beiden, jede Karte nennt, wer gewählt hat (`9-wahl-verschieden-B`). B wechselt auf den Stand von A: Einigung, beide spielen ihn (`how` `chosen`, vollständig 13 808 Bytes in 2 Teilen), der Stein von A steht, die Planke von B nicht. In der Liste von B steht „Wiesenhof am Bach (Kopie)“ mit eigener Welt-ID und rev 28. Die Kopie öffnet mit dem Stand von B (Planke von B, kein Stein von A). A hat keine Kopie. |
| 10 | Datei | A sichert über „Datei“: `Wiesenhof-am-Bach.glimmertal.world`, 13 856 Bytes, Meldung „… liegt als Datei bei deinen Downloads.“ Im frischen Profil C wird zuerst die halbe Datei abgelehnt: „Die Datei ist keine Glimmertal-Welt oder beschädigt.“, sichtbar im Fenster, Liste leer, Datenbank ohne Welt. Dann lädt C die echte Datei, öffnet sie mit gleichem Fingerabdruck wie A (rev 29) und spielt sie mit H4: Blöcke wie in der Datei, Laterne und Stein von A sind da. |
| 11 | Löschen, kein Speicher | C löscht die Welt nach Rückfrage: aus der Liste und aus der Datenbank (vorher 1 Welt, 2 Schnappschüsse, 1 Delta, nachher 0, 0, 0). Kontext N mit gesperrter Datenbank: Das Startmenü zeigt „Der Speicher dieses Browsers ist nicht erreichbar. Welten bleiben nur bis zum Schließen bestehen.“ und bietet „Welt öffnen“, „Beitreten“, „Baumeister“. „Welt öffnen“ lädt ein, H5 tritt bei, beide spielen. |

Erwartete Warnungen, aus der Konsolenwertung herausgenommen und im Protokoll gezählt: `[glimmer] Welt aus Datei` (die kaputte Datei, 1×) und `[glimmer] Speicher für Welten` (gesperrter Speicher, 1×). Sonst gab es keine Warnung und keinen Fehler.

## Messwerte

Aus [`messwerte.json`](messwerte.json), lokal auf einem Rechner, beide Seiten im selben Chromium-Build:

| Messung | Wert |
| --- | --- |
| Öffnen aus der Liste bis zur Einladung | 173 bis 364 ms (Tag 2: 352 ms) |
| Welt aufbauen an Tag 2 (alle Teilstücke gerechnet) | 3,2 s |
| Verbinden ab Einfügen der Einladung | 122 bis 250 ms · mit Wahl bis zum gemeinsamen Spiel 297 ms |
| Abgleich (Übertragung) | Delta 518 bis 961 Bytes in 2 bis 3 ms · vollständig nach der Wahl 13 808 Bytes in 4 ms |
| Gemeinsam sichern bis „Auf beiden Geräten gesichert“ | 57 bis 73 ms |
| Datenbank je Profil nach Tag 2 (Datensätze der Welt als JSON) | A 38,9 kB (7 Schnappschüsse, davon 2 vollständig, 22 Deltas) · B 53,0 kB (8 Schnappschüsse, davon 3 vollständig, 23 Deltas) |
| Datenbank am Ende | A 55,7 kB · B 57,9 kB (2 Welten) · Belegung des ganzen Profils laut `storage.estimate` rund 3,1 bzw. 3,4 MB, überwiegend fableOS selbst |
| Weltdatei | 13 856 Bytes |

## Bilder

| Datei | Zeigt |
| --- | --- |
| `1-figuren-editor-A.jpg` | Figuren-Editor aus dem Spielmenü mit gewählter Frisur, Kleid, Farben |
| `1-A-sieht-B.jpg`, `1-B-sieht-A.jpg` | Ich-Sicht: jede sieht die gestaltete Figur der anderen |
| `2-inventar-A.jpg` | Inventar mit Gras auf Platz 6 |
| `2-vorschlag-A.jpg` | fremder Bauvorschlag (durchscheinender Stein mit Rahmen) im Blick von A |
| `2-geste-B-sieht-A-winken.jpg` | B sieht A winken |
| `3-pause-A.jpg` | Pausenansicht nach der Trennung |
| `4-gemeinsam-gesichert-B.jpg` | HUD „Auf beiden Geräten gesichert“ |
| `6-weltliste-B-tag2.jpg`, `6-tag2-B-gastgeberin.jpg` | Tag 2: Weltliste von B, B als Gastgeberin sieht A |
| `7-weltliste-nach-dem-beenden-B.jpg` | Liste nach dem Beenden: „gemeinsam gesichert, danach hier weitergespielt“ |
| `9-wahl-verschieden-B.jpg` | Wahl mit verschiedenen Entscheidungen |
| `9-weltliste-mit-kopie-B.jpg` | Liste von B mit „Wiesenhof am Bach (Kopie)“ |
| `10-kaputte-datei-C.jpg` | Meldung zur kaputten Datei im frischen Profil |
| `11-ohne-speicher-N.jpg` | Startmenü ohne Speicher |

## Änderungen an Dateien der Integration

1. **`session.js`, `rowOf`, und `ui/start.js`, Weltzeile: dritter Zustand „gemeinsam gesichert, danach hier weitergespielt“.**
   *Anlass:* In Schritt 7 sicherten beide gemeinsam und beendeten 2 s später. Danach stand bei A „auf beiden Geräten gesichert“, bei B „nur auf diesem Gerät“. Beim Anhalten überführt die Gastgeberin die Uhr in eine Revision, der Kopf liegt damit hinter dem bestätigten. Für die Spielerin klingt „nur auf diesem Gerät“ so, als wäre das gemeinsame Sichern nicht gelungen. Bei einem Lauf ohne die 2 s Wartezeit, in dem kein Schritt der Uhr verging, blieb der Fehler unsichtbar.
   *Änderung:* `rowOf` liefert zusätzlich `sharedBefore` (es gibt einen gemeinsam bestätigten Stand, danach kam etwas dazu). `mountStart` zeigt dafür „gemeinsam gesichert, danach hier weitergespielt“ mit `data-where="later"`. `shared` bleibt unverändert streng. Der Eintrag `{ … sharedBefore? }` ist rückwärtsverträglich, steht im Dateikopf von `start.js` und gehört in 9.11.
2. **`ui/start.js`, Weltname: umbrechen statt kürzen.**
   *Anlass:* Nach der Wahl in Schritt 9 standen in der Liste von B „Wiesenhof am Bach“ und „Wiesenhof am Bach …“. Das „(Kopie)“ fiel der Kürzung mit Auslassungspunkten zum Opfer, die beiden Welten waren nicht zu unterscheiden.
   *Änderung:* Der Name bricht um (`overflow-wrap: anywhere`) und trägt den vollen Namen als `title`. Die Prüfung, dass lange Namen die Zeile nicht sprengen, bleibt in `1i-start.mjs` grün.
3. **`ui/start.js`, Meldung unter der Liste rollt ins Bild.**
   *Anlass:* In Schritt 10 stand die Meldung zur kaputten Datei im 1100 × 625 Pixel großen Fenster unterhalb der sichtbaren Fläche. Nach der Dateiauswahl sah die Spielerin nichts.
   *Änderung:* `setNote` ruft `scrollIntoView({ block: 'nearest' })`, sobald eine Meldung erscheint.

`play.js` und `stage.js` sind unverändert. Neue Prüfhaken waren nicht nötig: `session.net.sync.status` (`how`, `transfer`), `session.library()` und `play.debug` reichen.

Die Fassung in `catalog/spiele.js` ist nicht angehoben. Ob eine geänderte `start.js` und `session.js` für installierte Geräte eine neue Fassung brauchen, entscheidet die Integration mit der Zusammenführung.

## Befunde für andere Rollen und die Integration

1. **Allein weiterspielen gibt es nicht (Integration, Spielplan).** Das Tor verlangt in Schritt 9, dass jede „allein eröffnet“ und weiterbaut. Eine geöffnete Welt bleibt in der Lobby, bis jemand beitritt. Die Partie kennt `solo`, die Sitzung bietet es nicht an. Nachgestellt habe ich das mit Hilfsgeräten. Auf echten Geräten heißt das: Auseinanderlaufen kann nur, wer mit einem dritten Gerät spielt. Wenn das so gewollt ist, gehört es in den Spielplan. Wenn nicht, fehlt ein Einzelspiel-Weg in der Sitzung.
2. **Uhrverlust beim harten Schließen der Gastgeberin (Integration, bekannt aus `KEEP_EVERY`).** Die Uhr steht nur in Revisionen. Schließt die Gastgeberin hart, geht der Gang der Uhr seit der letzten Revision verloren, hier 2,8 s, höchstens 30 s. Bauen geht nicht verloren, solange die andere es hat. Das ist so gebaut, eine Spielerin bemerkt höchstens einen kleinen Zeitsprung zurück.
3. **Veraltete Ausbaustufe im Startmenü (Integration, `versions.js`).** Unter den Knöpfen steht „Vorabfassung · Phase 0 · … Welten bleiben bis zum Schließen bestehen …“ (`6-weltliste-B-tag2.jpg`), obwohl die Welten jetzt dauerhaft gespeichert sind. Das widerspricht der Weltliste darüber. `versions.js` habe ich nicht geändert, weil der Auftrag nur `session.js`, `play.js`, `stage.js` und `ui/start.js` freigibt. Vorschlag: `STAGE` auf Phase 1 mit einem Satz zum dauerhaften Speichern.
4. **Wahlkarten sind kaum zu unterscheiden (N, `ui/lobby.js`; Integration, `session.js`).** In Schritt 9 tragen beide Karten „Revision 28“, nur die eigene nennt den Weltnamen (`9-wahl-verschieden-B.jpg`). Die Spielerin erfährt nicht, was in welchem Stand passiert ist. Nachstellen: A und B bauen getrennt je einen Block, dann verbinden. Vorschlag für N: Zeitpunkt der letzten Sicherung oder Zahl der Blockänderungen je Kopf zeigen, die Revisionsnummer weglassen. Dafür müsste `history` diese Angaben tragen. Der Name der anderen Seite fehlt, weil `onChoice` ihn nicht liefert und die Sitzung nur `names.mine` übergibt.
5. **Kein Hinweis beim Blick auf einen fremden Vorschlag (U, `ui/hud.js`; Integration, `play.js`).** Zielt A auf den Vorschlag von B, zeigt die Zielanzeige nur den Rahmen, nicht „Annehmen (R)“ (`2-vorschlag-A.jpg`). Annehmen geht trotzdem, auch ohne Ziel (`{ all: true }`). `setTarget` kennt keinen Annehmen-Modus. Ich habe `play.js` deshalb nicht geändert, das braucht zuerst eine Erweiterung in `hud.js`.
6. **Ein Bauwunsch im Augenblick der Trennung verschwindet still (Integration, `play.js`, gering).** In Schritt 3 ging die Planke von B mit der Trennung verloren. Beide Seiten sind sich einig, Material ist nicht verloren. `resync()` verwirft den offenen Wunsch aber ohne Meldung. Eine kurze HUD-Meldung wäre freundlicher.

Ein Verdacht hat sich nicht bestätigt: Auf `4-gemeinsam-gesichert-B` wirkt die Figur von A wie hingelegt. Eine eigene Probe mit Blickwinkeln von +0,9 bis −1,2 zeigt die Figur stehend mit geneigtem Kopf. Das Bild entsteht durch die steile Sicht von oben aus nächster Nähe.

## Nicht geprüft und offen

- **iPad und Touch.** Alles lief am Rechner mit Maus und Tastatur, 1280 × 800. Touch-Flächen, Hochformat und Safari bzw. WebKit sind nicht geprüft. Das WebKit des Testtreibers findet keine Verbindungswege (README).
- **Zwei echte Rechner.** Beide Profile liefen auf demselben Rechner mit `iceServers: []`. NAT, STUN und Verzögerungen im Netz sind nicht geprüft.
- **Echte Nacht zwischen den Tagen.** „Tag 2“ ist ein Neustart beider Browser einige Sekunden später, ohne Neustart des Rechners. Die Spieluhr stand an Tag 2 noch bei 06:xx am Spieltag 1.
- **Hartes Schließen der Gastgeberin während einer laufenden Schreibtransaktion.** Geprüft ist nur, dass beim harten Schließen Vorgemerktes fehlt und der Abgleich es nachliefert. Ein Abbruch mitten in einem Schreibvorgang ist nur in `1p.mjs` (A3) auf der Testseite geprüft.
- **Abbauen mit der linken Maustaste.** Ohne sichtbares Fenster fängt der Testbrowser den Zeiger nicht ein. Abbauen lief deshalb über `debug.act('break')`, also dieselbe Funktion, die `input.js` aufruft.
- **Ein gesperrter Speicher** ist nur nachgestellt: `IDBFactory.open` wirft für `fableos-glimmer`. Ein echtes privates Fenster in Safari oder Firefox ist nicht geprüft.
- **fableOS-Sicherung (1B)** ist ein eigenes Tor und nicht Teil dieses Laufs.
