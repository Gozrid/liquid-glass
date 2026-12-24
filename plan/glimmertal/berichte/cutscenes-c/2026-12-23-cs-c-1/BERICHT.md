# Cutscenes, Stufe C · Altwald

Lauf `2026-12-23-cs-c-1`, Zweig `glimmer/cs-c` ab `10d89179`. Server auf Port 8073, Browser stumm und ohne Fenster.

S08 bis S11 sind im Spiel. Sie erzählen zusammen einen Bogen: Vögel, die schweigen, ein Licht, das an einem Riss abreißt, und der Morgen, an dem beides zurückkommt.

![S08 · Die Vögel schweigen, beide gehen in den Wald](1-stille.jpg)
![S09 · Planke für Planke](2-bruecke.jpg)
![S10 · Der Wurzelwächter richtet sich auf](3-erwachen.jpg)
![S11 · Der Schwarm steigt auf](4-vogelrufe.jpg)
![S11 · Der erste Vogel sitzt auf der Schulter, Handy hoch](4-schulter-hoch.jpg)

Alle Abschnitte in vier Bildformaten: [Bilderbögen](szenentor/)

| Szene | Kennung | Dauer ohne Lesezeit |
| --- | --- | --- |
| S08 Stille am Waldrand | `altwald.stille` | 21 s, zwei Texte |
| S09 Die Brücke | `altwald.bruecke` | 17 s, ein Text |
| S10 Der Wurzelwächter erwacht | `altwald.erwachen` | 42 s, drei Texte |
| S11 Vogelrufe | `altwald.vogelrufe` | 45 s, drei Texte |

## Prüfungen

Alle Zahlen gelten für den zusammengeführten Stand `d52e851f` (mit den Stufen B, D bis H).

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen, nach dem Zusammenführen | 825 von 825 |
| `pruefen.mjs` für die vier Szenen | alles in Ordnung, keine Bildhinweise |
| Szenentor, vier Szenen, friedlich | [72 von 72](szenentor/szenentor-2026-12-24-00-55-36.txt) |
| Szenentor, S10 und S11 mit Gefahren | [20 von 20](szenentor/mit-gefahren.txt) |
| Kapiteltor `4i` mit laufenden Szenen (`GLIMMER_SZENEN=1`) | [16 von 16](mit-szenen/4i.txt), alle vier Szenen, S02 und S01 an ihrer Stelle |

Neu ist `unit/cs-altwald.test.mjs`: Planken einzeln und von der Hofseite aus, vorher überbaute Schlucht, beide Spielweisen, der Riss.

## Festlegungen

- **Überbaute Schlucht (S09):** Die Kapitelregel legt Planken nur in leere Zellen. Die Szene lässt deshalb nur Zellen mit Planken erscheinen, Eigenes bleibt stehen. Ist alles überbaut, gehen beide nur hinüber. Eigene Planken an derselben Stelle sind nicht zu unterscheiden, sie erscheinen mit. [Bilder mit einem eigenen Steinsteg](2-selbst-ueberbaut.jpg) aus der Welt des Tors `4i`.
- **Der Riss (S10, S11):** Rechts zwischen Wurzelstumpf und Balken ist im Bauplan des Schreins wirklich ein Block frei. Dort endet das Licht, dort schließen es beide mit ihren Fäden.
- **Friedlich oder Kampf:** In S10 und S11 unterscheidet sich je ein Satz des Wächters. Die Frage selbst bleibt im Tagebuch, wie das Kapitel sie heute stellt.
- **Texte:** „Kein Licht. Kein Weg. Wer seid ihr?“ und „Folgt den Wurzeln …“ kommen aus den Vorschlägen zu G3. Sonst ist aus dem Korrekturplan nichts umgesetzt.
- **Tageszeit nur im Bild:** S08 spielt im Morgengrauen, S10 am Abend, S11 von der Nacht in den Morgen. Danach gilt wieder die Uhr des Spiels.

## Änderungen am System

- Blockgruppen kennen `only: 'block.…'`: Nur Zellen, in denen dieser Block steht, zählen.
- Sitzende Vögel legen die Flügel an und sitzen aufrecht, ein einzelner blickt nach `yaw`.
- Behoben: Begann eine Szene mit Erzähltext, stand noch das Porträt der vorigen Szene daneben. Das Szenentor prüft das jetzt.
- `probe.kurz` hat `order: -10`, weil S11 am selben Kapitelschritt hängt wie die Entscheidung der Probeszene.

## Offen

- **Zeitrennen im Tor `4i`, nicht aus dieser Stufe:** Ein Lauf am Stand `ac3f342e` [brach im Prolog ab](mit-szenen/4i-abbruch-prolog.txt), zwei weitere danach bestanden mit 16 von 16. Hedda geht um 7:00 Uhr Spielzeit von der Haustür zum Arbeitsplatz. Kommt die Prüfung genau dann an, läuft Hedda vor dem Tastendruck davon. `4i.mjs` und die Dorfregeln sind seit `10d89179` unverändert, das Tor blieb deshalb, wie es ist. Abhilfe wäre, dort zu warten, bis Hedda steht.
- Hör- und Sichtprobe durch euch stehen aus. Alle Läufe waren stumm.
- Nur Chromium auf einem Rechner. Echte Handys und Tablets, Safari und Firefox sind ungeprüft.
