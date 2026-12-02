# 1I · Prüftor „Lichtprobe“ · Lauf 2026-12-02-01

Basisstand `4b44c92` (1I: Hauptstand mit 1N, 1P und 1R), Branch `glimmer/1i-licht`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/1i-licht/`, Testserver `http://127.0.0.1:8002`. Rechner: Apple M4 Pro, Chromium über ANGLE/Metal, kopflos und stumm.

Wortlaut (Spielplan): „Nachts vom Hofhaus bis zum Bach gehen und dabei dem unbeleuchteten Weg folgen. In einer tiefen Testhöhle sind ohne Laterne Boden und Wand in Griffweite erkennbar. Mit Laterne wird auch die nächste Wegbiegung sichtbar.“ Den Bach gibt es noch nicht. Die Strecke ist der Hofweg von `path.start` bis `path.end` und dahinter der Probestollen.

## Ergebnis

**Prüftor bestanden, aber erst nach zwei Korrekturen an `play.js`.** Mit dem Stand `4b44c92` fiel eine Prüfung durch: In der Tiefe war Griffweite nicht heller als die Biegung zehn Blöcke voraus (siehe [vorher-protokoll.txt](vorher-protokoll.txt)). Außerdem verdeckte vor der Haustür der Kopf der eigenen Figur ein Drittel des Schulterbilds. Beides ist behoben, siehe „Änderungen an Dateien der Integration“.

| Prüfung | Ergebnis |
| --- | --- |
| `node plan/glimmertal/tests/browser/1i-licht.mjs` | **79 von 79**, Konsole sauber ([protokoll.txt](protokoll.txt), [messwerte.json](messwerte.json)) |
| derselbe Lauf mit `OWN_GLOW` des Basisstands (4,5/0,3), vor der Figur-Korrektur | 74 von 75, ein Fehlschlag „Griffweite deutlich heller als die Tiefe“ ([vorher-protokoll.txt](vorher-protokoll.txt), [vorher-messwerte.json](vorher-messwerte.json)) |
| `node --test plan/glimmertal/tests/unit/` | 212 von 212 ([unit-alle.txt](unit-alle.txt)) |
| `node plan/glimmertal/tests/browser/0e.mjs` | 75 von 75 ([fremd-0e.txt](fremd-0e.txt)). Der Berichtsordner von 0E ist nicht eingecheckt. |

Der Lauf ist wiederholbar: Mehrere Läufe mit demselben Lichtfeld ergaben dieselben Helligkeiten auf ±0,3 Stufen. Die Abweichungen kommen daher, dass die Figur nicht immer genau gleich weit läuft.

Aufrufe vom Wurzelverzeichnis der Arbeitskopie:

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8002 GLIMMER_PLAYWRIGHT=<Hauptstand>/plan/glimmertal/tests/node_modules/playwright
python3 -m http.server 8002 --bind 127.0.0.1 --directory "$PWD"     # im Hintergrund
node plan/glimmertal/tests/browser/1i-licht.mjs                     # rund 100 s
node --test plan/glimmertal/tests/unit/
node plan/glimmertal/tests/browser/0e.mjs
```

## Aufbau des Laufs

- **Echtes Spiel.** Zwei frische Profile (`1i-licht-a`, `1i-licht-b`) laden Glimmertal über den lokalen Store wie in `0e.mjs`. A legt die Welt „Lichtprobe“ an, B tritt über die Lobby bei. Gemessen wird nur im Bild der laufenden Partie: echtes Lichtfeld (`world/light.js`), echter Renderer im Worker-Betrieb und die Kamera der Partie. Eine eigene Testseite gibt es nicht.
- **Gehen.** Beide Figuren gehen mit der gehaltenen W-Taste, nahe am Ziel in kurzen Tastenstößen. B geht als Gast, die Gastgeberin rechnet die Bewegung. Die Richtung stellt der Lauf über `debug.look(yaw, pitch)` ein. Das ersetzt das Drehen mit der Maus, weil der kopflose Browser keinen Zeigerfang hat. Steckt eine Figur 1,5 s fest, springt sie mit der Leertaste. In diesem Lauf war das nie nötig.
- **Uhr.** `debug.setClock(tick)` stellt die Uhr der Gastgeberin. Sie geht nur vor. Deshalb misst jede Station erst nachts, dann am Mittag des nächsten Tags und stellt danach Mitternacht dieses Tags ein. Am Ende steht die Uhr auf Tag 5.
- **Bildprobe** (`1i-licht-mess.mjs`). Ein `requestAnimationFrame` der Prüfung läuft im selben Bildtakt nach dem Bild der Partie und kopiert die Zeichenfläche. Die Kamera dieses Bilds liefert der neue Prüfhaken `debug.view()`. Weltpunkte werden mit `perspective`/`viewMatrix` aus `render/camera.js` ins Bild projiziert, so wie der Renderer rechnet. Gemessen wird der Mittelwert in einem 9 × 9 Pixel großen Fenster (Schulterkamera 5 × 5 bis 7 × 7). Helligkeit ist Luma 0–255 (0,2126 R + 0,7152 G + 0,0722 B), Farbabstand ist der euklidische RGB-Abstand.
- **Verdeckung.** Für jede gezeichnete Figur wird ein Quader (±0,5, Höhe 2,1) ins Bild projiziert. Messpunkte in diesem Rechteck gelten als verdeckt und zählen nicht. Welche Figuren gezeichnet wurden, liefert `debug.scene().actors`.
- **Messpunkte prüfen sich selbst.** Weg- und Wiesenpunkte werden aus Standplatz und Blickrichtung erzeugt (2, 3, 4, 6, 8 und 11 Blöcke voraus, Wiese zwei Zellen seitlich). Es zählen nur Zellen, die in der Welt wirklich Stein bzw. Gras unter Luft sind.

## Stationen und Messwerte

### 1 · Nachtweg (Uhr auf Mitternacht)

A geht von `spawn.1` zur Haustür und den Weg entlang bis `path.end`, jeweils mit der W-Taste. B ist vorher als Gast einige Schritte aus dem Bild gegangen. Blick 0,32 rad nach unten, gemessen in Ich-Sicht und Schulterkamera.

| Station | Standplatz | Gehzeit | Weg / Wiese nachts (Ich-Sicht, 3 Blöcke) | Farbabstand nachts (alle Paare) | Mittag / Nacht | Sternpixel nachts / mittags |
| --- | --- | --- | --- | --- | --- | --- |
| P1 vor der Haustür (`path.start`) | −1,5 20 −4,5, Blick Süd | 1,2 s | 37,1 (32, 37, 50) / 42,2 (24, 49, 30) | 22,3 … 27,2 (8 Paare) | 3,1–3,2 | 211 / 0 |
| P2 am Wegknick | −1,5 20 1,5, Blick Ost | 1,6 s | 36,8 / 41,5 | 22,8 … 27,1 (7 Paare, bis 11 Blöcke) | 3,1–3,2 | 233 / 0 |
| P3 Wegmitte | 6,5 20 1,5, Blick Ost | 2,1 s | 36,8 / 41,6 | 22,9 … 26,1 (7 Paare) | 3,1–3,2 | 190 / 0 |
| P4 `path.end` vor dem Stollentor | 15,5 20 1,5, Blick Ost | 2,4 s | 38,4 / 38,4 (2 Blöcke, Steinplatten) | 27,3 (1 Paar) | 3,1 | 68 / 0 |

- **Weg und Wiese unterscheidbar.** Nachts unterscheiden sie sich vor allem im Farbton: Der Weg ist blaugrau, die Wiese grün. Die Helligkeiten liegen nur 0 bis 6 Stufen auseinander, der Farbabstand bei 22 bis 27. Mittags sind es 63 bis 72. Auf den Bildern ist der Weg nachts klar zu erkennen, auch 11 Blöcke voraus.
- **Nichts ist schwarz.** Die dunkelste Messstelle liegt bei 34,6. Fast schwarze Pixel (R+G+B < 6) machen an jeder Station 0,00 % aus.
- **Himmel.** An jeder Station liefert `skyAt` Sterne 1, einen Mond, keine Sonne und Licht 0,4 (`NIGHT_LIGHT`). Im Bild stehen 68 bis 233 Sternpixel (Ich-Sicht, in der Schulterkamera 130 bis 227), mittags keine.
- **HUD.** Nachts steht dort „00:0x Tag n“ mit Mondsymbol (`data-night="true"`, Ansage „Nacht, 00:00 Uhr, Tag 1“), mittags „12:0x“ ohne Mond.
- **Schulterkamera.** An P2 und P3 liegt der Weg bis etwa 8 Blöcke hinter der eigenen Figur, gemessen wird über ihrem Kopf (11 Blöcke). An P4 verdecken Figur und Tor die wenigen Wegzellen. An P1 rückt die Kamera vor der Hauswand auf 0,9 Blöcke an den Kopf heran. Die eigene Figur wird dann ausgeblendet (neu, siehe unten), und alle vier Paare sind sichtbar.

### 2 · Stollen ohne Laterne

A geht durch das Tor die sieben Stufen hinab in den Südgang (6,1 s, ohne Sprung).

**Himmelslicht im Südgang** (`debug.light`, Fußhöhe x 25 / x 26): z 3: 5/4 · z 5: 3/2 · z 7: 1/0 · ab z 8: 0/0. Erst ab z 8 meldet das Lichtfeld `{ sky: 0, local: 0 }`. Von dort ist die Biegung (z 11–12) nur noch 3 bis 4 Blöcke entfernt, siehe Befund I-1.

- **T1 Südgang** (26,0 13 9,3, Blick Süd). An den Zellen der Figur und im ganzen Gang bis zur Biegung (x 25–26, y 13–14, z 9–12) gilt `{ sky: 0, local: 0 }`. Helligkeit in der Ich-Sicht: Boden 1,5 Blöcke voraus 36,5, Boden 3 Blöcke voraus 28,6, Ostwand 31,4, Westwand 32,6, Südwand 3,7 Blöcke voraus 22,1. In der Schulterkamera verdeckt die Figur alles außer der Westwand (34,1). Der Zielrahmen liegt in beiden Kameraarten um das Fadenkreuz, beide Male um denselben Block `25,13,13`.
- **T2 Westgang, Blick zurück zur Biegung** (16,5 13 11,5, Blick Ost). A geht um die Biegung über die Teilstückgrenze x 16. Im Gang x 16–26, z 11–12, y 13–15 meldet das Lichtfeld überall 0/0. Die Biegung liegt 9 Blöcke (Boden) bis 10,5 Blöcke (Ostwand) voraus.

| T2 ohne Laterne, Ich-Sicht | Endstand (`OWN_GLOW` 6/0,45) | Basisstand (4,5/0,3) |
| --- | --- | --- |
| Boden 3 / 4 Blöcke voraus | 29,0 / 20,0 | 20,5 / 19,5 |
| Nordwand / Südwand 3 Blöcke voraus | 19,2 / 19,8 | 14,4 / 14,3 |
| Griffweite im Mittel | **22,0** | **17,2** |
| Biegung: Boden 9, Wand 10,5 Blöcke (Mittel) | **16,9** | **16,9** |
| Verhältnis Griffweite / Biegung | 1,30 | 1,02 → Fehlschlag |
| Farbabstand Boden / Wand | 16,1 und 5,4 | 10,7 und 9,1 |
| Schwankung über drei Bilder | 0 | 0 |

Die Schulterkamera misst an der Biegung 16,0. Sichtbar sind Biegungsboden und eine Wandstelle, den Rest verdeckt die Figur.

### 3 · Stollen mit Laterne (T2, Ich-Sicht, Schulter in Klammern)

| Zustand | Biegung | Griffweite | Bemerkung |
| --- | --- | --- | --- |
| ohne Laterne | 16,9 (16,0) | 22,0 | Planke in der Hand |
| (a) Laterne in der Hand (Taste 4) | **39,7** (39,2) | 68,5 | Punktlicht `{ radius: 14, strength: 1 }` an der Hand, 2,35-fach, stillstehend |
| (b) Laterne gesetzt, Planke in der Hand | **57,1** (55,6) | 82,4 | Rechtsklick an die Decke `[20,15,11]`, Laternen 4 → 3. B sieht sie. Lichtfeld an der Biegung: Boden 7, Ecke 5, Wand 7 (A und B gleich). |
| (c) abgebaut (Linksklick) | 16,9 | 22,0 | Laternen wieder 4, Lichtfeld an der Biegung wieder 0 |

Gesetzt und abgebaut wurde mit der Maus wie von einer Spielerin: Rechtsklick setzt sofort. Der Linksklick wirkt nach dem gescheiterten Zeigerfang (0,7 s) als „Abbauen“. Der Prüfhaken `debug.act('break')` ist nur als Rückfall vorgesehen und wurde nicht gebraucht.

### 4 · Zu zweit

- B geht als Gast denselben Weg durch das Tor und um die Biegung bis neben A (16,5 13 12,5), 16,2 s ohne Sprung. B steht außerhalb des Bildes von A, die Biegung bleibt bei 16,9.
- **Laterne in der Hand von B.** A erfährt `held = block.lantern` für B und zeichnet ein Punktlicht an der Hand von B (Abstand < 0,2 zur Figur bei A). Die Biegung im Bild von A steigt von 16,9 auf **39,8**. Über drei Bilder schwankt sie nicht (0), das Licht des Gastes springt nicht. Im eigenen Bild sieht B die Biegung bei 40,3.
- **Gesetzte Laterne von B** (Rechtsklick an die Decke `[20,15,12]`, B hat eine Laterne weniger, beide sehen sie). Das Lichtfeld an der Biegung ist auf beiden Geräten gleich (Boden, Ecke und Wand je lokal 6). Im Bild von A misst die Biegung **56,0** (B hält dabei eine Planke), im Bild von B **56,7**.
- **Fingerabdruck.** Der bestätigte Stand ist auf beiden Geräten Revision 6 mit Hash `9936d8d9…f23332`, berechnet mit `hashState` aus `state.js` über `sim.readState()`.

### 5 · Kameras, Konsole, Bilder

Ich-Sicht und Schulterkamera sind an allen vier Wegstationen, an T1 und an T2 gemessen (ohne Laterne, Laterne in der Hand, gesetzt). Die Konsole bleibt in beiden Profilen ohne unerwartete Meldung.

| Bild | Inhalt |
| --- | --- |
| [1-nachtweg-p1-schulter.jpg](1-nachtweg-p1-schulter.jpg) | P1, 00:05: Schulterkamera mit der Hauswand im Rücken. Die eigene Figur ist ausgeblendet, Weg und Wegknick sind sichtbar, Sterne. |
| [1-nachtweg-p2-schulter.jpg](1-nachtweg-p2-schulter.jpg) | P2, 00:06: Weg nach Osten bis zum Stollentor, B links am Haus, Sternenhimmel |
| [1-mittag-p2-schulter.jpg](1-mittag-p2-schulter.jpg) | dieselbe Stelle um 12:04 |
| [1-nachtweg-p3-ich.jpg](1-nachtweg-p3-ich.jpg) | P3, Ich-Sicht: Weg zum Tor, nachts klar von der Wiese abgesetzt |
| [2-suedgang-ich.jpg](2-suedgang-ich.jpg) | T1, Südgang bei Licht 0/0: Boden und Wände nah erkennbar, Zielrahmen am Fadenkreuz |
| [3-westgang-ohne-ich.jpg](3-westgang-ohne-ich.jpg), [3-westgang-ohne-schulter.jpg](3-westgang-ohne-schulter.jpg) | T2 ohne Laterne: nah warm angedeutet, die Biegung dunkel |
| [vorher-3-westgang-ohne-ich.jpg](vorher-3-westgang-ohne-ich.jpg) | dasselbe mit `OWN_GLOW` des Basisstands: gleichmäßig grau, die Biegung so hell wie die Nähe |
| [4-laterne-hand-ich.jpg](4-laterne-hand-ich.jpg) | Laterne in der Hand: Gang und Biegung ausgeleuchtet |
| [5-laterne-gesetzt-ich.jpg](5-laterne-gesetzt-ich.jpg) | gesetzte Laterne an der Decke, Planke in der Hand |
| [6-zweit-laterne-b-bei-a-ich.jpg](6-zweit-laterne-b-bei-a-ich.jpg) | Bild von A: Die Laterne in der Hand von B (neben A, außerhalb des Bilds) leuchtet den Gang aus |
| [7-zweit-gesetzt-b-schulter.jpg](7-zweit-gesetzt-b-schulter.jpg) | Schulterbild von B: beide Figuren, die gesetzte Laterne von B an der Decke |

## Schwellen und Begründung

- **Farbabstand Weg/Wiese ≥ 15 (Ich-Sicht bis 6 Blöcke), ≥ 10 überall.** Bei dunklen Tönen ist ein RGB-Abstand um 10 gerade sicher sichtbar, 15 deutlich. Gemessen wurden 22 bis 27, also ein Abstand mit Reserve. Ein Helligkeitsabstand wird nicht verlangt. Nachts trennt der Farbton, und genau das zeigen die Bilder.
- **Nicht schwarz:** Helligkeit ≥ 15 auf Weg und Wiese, ≥ 12 im Stollen, dazu < 0,5 % fast schwarze Pixel. Reines Schwarz ist 0. Nur mit `minLight` kam 1R bei 17 bis 20 heraus. Zwölf Stufen über Schwarz sind die Grenze, ab der auf einem gewöhnlichen Bildschirm noch Textur erkennbar ist.
- **Sterne:** mindestens 30 helle Einzelpixel, deren vier Nachbarn im Abstand 3 px dunkler blauer Nachthimmel sind (Luma < 50, Blau überwiegt). Mittags 0. Kanten von Texturen zählen so nicht.
- **Mittag/Nacht ≥ 2.** `skyAt` liefert 1 gegenüber 0,4, mit der kühlen Nachttönung erwartet man rund das 2,5- bis 3-Fache. Gemessen wurden 3,1 bis 3,2.
- **Griffweite ≥ 1,25 × Biegung und ≥ +4.** Erst ab dem 1,25-Fachen wirkt die Nähe heller und die Ferne dunkel. Ohne diesen Abstand sieht die Höhle gleichmäßig grau aus (Vergleichsbild). Der Endstand liegt bei 1,30 (+5,1), der Basisstand bei 1,02.
- **Biegung dunkel:** ≤ 22, also nicht heller als das, was ohne Laterne in Griffweite liegt.
- **Laterne in der Hand ≥ 2 × und ≥ +15**, **gesetzt ≥ 1,5 × und ≥ +10.** „Deutlich heller“ heißt hier: Die Biegung kommt aus dem Bereich 15 bis 20, in dem nur noch Umrisse zu sehen sind, in den Bereich ab 35, in dem die Steintextur klar erkennbar ist. Gemessen wurden das 2,35-Fache und das 3,4-Fache.
- **Licht springt nicht:** Über drei Bilder im Abstand von 120 ms schwankt die Biegung um höchstens 1,5. Gemessen wurde 0, auch mit der Laterne des Gastes.
- **Nach dem Abbauen ±2** des Werts vor dem Setzen. Gemessen wurde derselbe Wert.

## Änderungen an Dateien der Integration

Nur `play.js` ist geändert. `stage.js` und `session.js` sind unverändert.

1. **Prüfhaken `debug.view()` und `debug.scene()`.** Anlass: Ohne die Kamera des gezeichneten Bilds lassen sich Weltpunkte im echten Spiel nicht projizieren. `scene()` liefert `{ view, sky, lights, actors }` des letzten Bilds. Damit sind Nachthimmel (`skyAt`), Punktlichter der Laternen und gezeichnete Figuren belegbar. Rein lesend, die Partie verhält sich gleich.
2. **`OWN_GLOW` von `{ radius: 4.5, strength: 0.3 }` auf `{ radius: 6, strength: 0.45 }`.** Anlass: Laut technik.md 9.4 soll das schwache Licht an der Figur dafür sorgen, dass „in der Tiefe Boden und Wand in Griffweite erkennbar sind“. Mit 4,5/0,3 liegt es nach der Lichtformel des Renderers (`s · f(2 − f) · 0,7…1`) schon ab etwa 2 Blöcken unter `minLight` (0,16). Damit wirkte es nur am Boden unter den Füßen. Gemessen: Griffweite 17,2, Biegung 16,9, Fehlschlag „Griffweite deutlich heller als die Tiefe“. Mit 6/0,45 hellt es bis etwa 4 Blöcke über `minLight` auf (22,0 gegenüber 16,9), die Biegung bleibt unverändert dunkel. Im Freien wirkt es nachts nur bis etwa 2 Blöcke um die Figur: Der Weg 2 Blöcke voraus steigt im Rotanteil von 32 auf 40 (P1), ab 3 Blöcken ist es unverändert reines Mondlicht. **Vertrag nachführen:** technik.md 9.4 („Radius 4,5, Stärke 0,3“) nennt noch die alten Werte. Den Vertrag habe ich nicht geändert.
3. **Eigene Figur ausblenden, wenn die Schulterkamera dichter als 1,2 Blöcke am Kopf steht** (`SELF_HIDE`, wie bisher in der Ich-Sicht). Anlass: An der Haustür mit dem Haus im Rücken rückt die Kamera auf 0,9 Blöcke heran. Dann füllte der Kopf das untere linke Drittel des Bilds. 1R hatte das als offenen Punkt für `play.js` genannt. Bei der Ausblendung setzt die Partie den Leuchtpunkt einer eigenen „Schau hier!“-Geste selbst, wie bisher in der Ich-Sicht. Geprüft: an P1 bei 0,88 ausgeblendet, an P2 bis P4 bei 3,35 gezeichnet.

## Befunde für andere Rollen

- **I-1 Probestollen (`content/places/stollen.js`, Integration, nicht in meinem Änderungsbereich).** Das Himmelslicht fällt über die offenen Stufen x 18–20 bis in den Südgang. `{ sky: 0, local: 0 }` gilt erst ab z 8 (x 25) bzw. z 7 (x 26). Von dort ist die Biegung (z 11–12) nur 3 bis 4 Blöcke entfernt. Den Fall „im Südgang bei 0/0 stehen, die Biegung rund 9 Blöcke voraus“ gibt es in diesem Stollen nicht. Gemessen ist deshalb an T2 im Westgang mit Blick zurück zur Biegung (9 bis 10,5 Blöcke, überall 0/0), der Südgang nur für die Griffweite (T1). Nachprüfen: `debug.light(25, 13, z)` für z = 3 … 8 oder die Notiz in [protokoll.txt](protokoll.txt). Wenn die Lichtprobe vorwärts gehend gelten soll, den Südgang um etwa 6 Blöcke verlängern oder die Treppe überdecken (Kopf von `stollen.js` und technik.md 9.3 „Testhöhle“ anpassen).
- **R-1 `minLight` in der Tiefe (`render/renderer.js`).** `minLight` gilt bis 8 Blöcke voll und sinkt erst bis 30 Blöcke auf 55 %. Auf Flächen ohne Himmels- und lokales Licht entsteht der Unterschied zwischen nah und fern deshalb fast nur aus dem Figurenlicht. Mit den Vertragswerten 4,5/0,3 waren Griffweite und Biegung in 10 Blöcken gleich hell (17,2 / 16,9, [vorher-protokoll.txt](vorher-protokoll.txt), [vorher-3-westgang-ohne-ich.jpg](vorher-3-westgang-ohne-ich.jpg)). Nachstellen: in `play.js` `OWN_GLOW` auf `{ radius: 4.5, strength: 0.3 }` setzen und `1i-licht.mjs` laufen lassen. Vorschlag: `minLight` auf solchen Flächen früher abfallen lassen, etwa ab 4 Blöcken, dann könnte das Figurenlicht schwächer bleiben. Mein Ausgleich über `OWN_GLOW` wirkt, die Reserve ist aber knapp (1,30 bei geforderten 1,25).
- **R/I-2 Schulterkamera im Gang.** In einem 2 breiten Gang kann die Kamera an der Seitenwand nicht nach rechts ausweichen und steht genau hinter der Figur. Dann verdeckt die Figur die Biegung: Im Schulterbild von B sind alle Biegungspunkte verdeckt ([7-zweit-gesetzt-b-schulter.jpg](7-zweit-gesetzt-b-schulter.jpg)). Das ist kein Fehler, für eine Lichtprobe aber ungünstig. Gemessen wird bei B deshalb in der Ich-Sicht. Denkbar wäre ein Seitenversatz zur freien Seite oder eine halbdurchsichtige eigene Figur. Dafür bräuchte der Renderer eine Durchsichtigkeit je Figur in `actors`.

## Offene Punkte

- **iPad und Touch nicht geprüft.** Gelaufen ist nur kopfloses Chromium auf dem Mac (ANGLE/Metal). Zeichenzeit und Gamma auf dem iPad Air sind offen. Die Werte im Stollen liegen bei 17 bis 30 von 255. Ob das bei Tageslicht im Raum auf einem iPad noch als „erkennbar“ durchgeht, kann nur ein Blick auf das Gerät klären.
- **Blickrichtung über den Prüfhaken.** Die Figuren gehen mit echten Tasten, gedreht wird über `debug.look`, weil kopflos kein Zeigerfang möglich ist. Mausdrehen mit Zeigerfang ist hier nicht belegt.
- **Ausblenden ohne Übergang.** Die eigene Figur erscheint wieder, sobald die zurückgleitende Kamera 1,2 Blöcke Abstand hat. Ein Ausblenden mit Übergang oder Hysterese wäre angenehmer. Das braucht R-seitig Durchsichtigkeit für Figuren.
- **Nachtweg im Figurenlicht.** Seit Änderung 2 liegt der Weg im Umkreis von etwa 2 Blöcken um die eigene Figur leicht warm beleuchtet. Der Lauf misst deshalb auch 3 bis 11 Blöcke voraus, dort ist reines Mondlicht. Ob der Lichtschein im Freien gewollt ist, entscheidet die Integration, zusammen mit dem Nachführen von 9.4.
- **Uhrsprung.** Weil `setClock` nur vorstellt, endet der Lauf an Tag 5 um 01:20. Für eine Prüfung über zwei Tage mit vertauschten Rollen eignet sich dieser Lauf nicht als Vorstufe.
- **Bach.** Den Bach am Ende des Hofwegs gibt es noch nicht. Sobald er da ist, gehört eine Station am Bach in den Lauf.
