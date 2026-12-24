# Cutscenes, Stufe I · Nebengeschichten der Bewohner

Lauf `2026-12-23-cs-i-1`, Zweig `glimmer/cs-i` ab `10d89179`. Server auf Port 8079, Browser stumm und ohne Fenster.

S30 bis S41 sind im Spiel. Jede Nebengeschichte endet mit ihrer eigenen Szene, je 17 bis 36 Sekunden lang, mit zwei bis vier Sätzen zum Weitertippen.

| | |
| --- | --- |
| ![S30](hedda.jpg) S30 Hedda läutet zweimal, danach die Tafel mit zwei winzigen Namen | ![S31](brannik.jpg) S31 Drei Schläge, dann singt Branniks Hacke, und alle hören zu |
| ![S32](lotte.jpg) S32 Zwei Köpfe hinter Lottes Laib. Ein Schnitt, und nur der Rand ist übrig | ![S33](ole.jpg) S33 Stille im Nebel mit Ole, dann zuckt die Schnur zweimal |
| ![S34](mira.jpg) S34 Eine Zeile hell, eine dunkel, jede liest eine | ![S35](pim.jpg) S35 Anlauf eins, zwei, sieben: Glimmer Zwei steigt bis vor die Inseln |
| ![S36](rosweth.jpg) S36 Rosweths Blumen leuchten, sobald beide beisammenstehen | ![S37](anselm.jpg) S37 Anselms Schwarm zieht um, eine Biene prüft jede einzeln |
| ![S38](gerda.jpg) S38 Über Gerdas Topf steht, wovon ihr erzählt | ![S39](jorin.jpg) S39 Zwanzig Jahre in sechs Sekunden: Jorins Linden wachsen zusammen |
| ![S40](selma.jpg) S40 Zwei Finger auf einer Stelle, dann wächst Selmas Karte nach oben | ![S41](fabius.jpg) S41 Fabius fährt mit Laterne in die Nacht und erzählt im Regen am Pass weiter |

Alle Abschnitte in vier Formaten: [Bilderbögen](szenentor/)

## Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 826 von 826, davon neu `cs-nebengeschichten` (4) |
| `pruefen.mjs`, zwölf Szenen | in Ordnung, keine Bildhinweise |
| Szenentor, je Szene ganz | [90 von 90](szenentor/szenentor-2026-12-24-00-51-09.txt), [72 von 72](szenentor/szenentor-2026-12-24-01-08-16.txt), [54 von 54](szenentor/szenentor-2026-12-24-01-20-54.txt) |
| Szenentor auf dem zusammengeführten Stand `a47c9e4d` | S30, S33 und S41 ganz (54 von 54), die übrigen neun kurz ([90 von 90](szenentor/szenentor-2026-12-24-01-34-26.txt)) |
| `7q` mit `GLIMMER_SZENEN=1` | [57 von 57](mit-szenen/7q.txt) im zweiten Lauf, siehe unten |

Frühere Läufe des Szenentors fanden Fehler, die behoben sind: [S34 und S39 begannen im Spiel nicht](szenentor/szenentor-2026-12-23-23-12-07.txt), weil Mira und Jorin gerade nicht unterwegs waren. Auf dem Handy quer lag der Text bei [Anselm](szenentor/szenentor-2026-12-23-23-43-28.txt) und [Pim](szenentor/szenentor-2026-12-24-00-24-47.txt) über dem Gesicht.

**`7q` brach zweimal ab:** Der [erste Lauf mit Stufe I](mit-szenen/7q-abbruch-spiegelsee.txt) blieb am Spiegelsee nach S14 im Wasser stecken, eine [Gegenprobe ohne Stufe I](mit-szenen/7q-ohne-stufe-i.txt) auf `babc8304` später in der Station `nacht`, weil sie keinen Weg fand. Beide Stellen liegen außerhalb dieser Szenen. Die Ursache ist nicht untersucht. Gegen `10d89179` lief keine Gegenprobe, dort gab es S14 noch nicht.

`7q` spielt Heddas Nebengeschichte nur einen Schritt weit. Das Szenentor beginnt jede Szene über ihren Auslöser in einer vorbereiteten Welt. Den Weg vom letzten Gespräch im Dorffenster in die Szene spielt kein Tor.

## Änderungen am System

- Gegenstände: `drachen`, `angel`, `wagen`, `schrift`, `schale`, `blume`, `biene`, dazu `tafel` an der Wand, `karte` nach oben und Teilchen `nebel`.
- Schnur (`tie`) und gleitendes Leuchten (`glow: [von, bis]`).
- Im Vertrag steht jetzt, dass Bewohner in `cast` immer `at` brauchen.

## Festlegungen

- **S35:** Glimmer Zwei ist im Spiel ein Drachen, kein Ballon wie im Plan. Die Szene folgt dem Spiel.
- **S32:** Auf dem Platz steht kein Brunnen. Der Laib kommt auf Tische in der Platzmitte, das Wort fällt nicht. Das Gespräch davor nennt den Brunnen weiterhin, der Text gehört zum Korrekturplan.
- **S33, S34, S35, S39** spielen am See, im Altwald und am Hof. Nur das Bild schneidet dorthin, beide bleiben im Spiel, wo sie sind.
- Glocke, Tafel, Linden, neuer Stock, Tische und Wagen gibt es nur im Bild.

## Grenzen und offen

- Hör- und Sichtprobe durch euch stehen aus. Alle Läufe waren stumm.
- Nur Chromium auf einem Rechner. Echte Handys und Tablets, Safari und Firefox sind ungeprüft.
- Auf dem Handy quer verdeckt der Text in S38 die sitzenden Zuhörer. Gerda und die Bilder über dem Topf bleiben frei.
- Das Szenentor lief friedlich. Die Szenen unterscheiden nicht nach Spielweise.
