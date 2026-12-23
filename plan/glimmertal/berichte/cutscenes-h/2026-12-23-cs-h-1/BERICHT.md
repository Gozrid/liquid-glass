# Cutscenes, Stufe H · Feste im Jahr danach

Lauf `2026-12-23-cs-h-1`, Zweig `glimmer/cs-h` ab `10d89179`. Server auf Port 8078, Browser stumm und ohne Fenster.

S26 bis S29 sind im Spiel. Jede Szene eröffnet das Fest beim ersten Besuch auf dem Marktplatz, dauert 22 bis 29 Sekunden und hat ein oder zwei Sätze zum Weitertippen. Danach läuft das Fest wie bisher.

![S26 · Blütenfest](fruehling.jpg)
![S27 · Sommertafel](sommer.jpg)
![S28 · Erntefest](herbst.jpg)
![S29 · Lichterabend](winter.jpg)

| Szene | Bild auf demselben Platz |
| --- | --- |
| S26 Blütenfest | Morgenrot. Kamera sinkt vom Dach zwischen die beiden, das Beet geht auf, der Festbaum leuchtet |
| S27 Sommertafel | Mittag. Kamera fährt an der langen Tafel entlang, alle sitzen, am Ende heben alle die Becher |
| S28 Erntefest | Goldener Abend. Volle Körbe vorn, unter der Erntekrone zieht der Reigen um die beiden |
| S29 Lichterabend | Nacht mit Schnee. Alle kommen mit Laternen aus den Gassen, die beiden zünden die große an |

## Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 822 von 822, davon neu `cs-schmuck` (5) und `cs-feste` (6) |
| `pruefen.mjs alle` | alles in Ordnung, zu den vier Festen keine Bildhinweise |
| Szenentor, vier Szenen | [72 von 72](szenentor.txt) |
| `6i` mit `GLIMMER_SZENEN=1` | [13 von 13](6i-mit-szenen.txt). Das Tor kommt vom Finale ins Folgejahr, S26 beginnt dort von selbst, danach feiern beide mit und erhalten die Gabe |
| Bildrate am Computer | 58 bis 61 Bilder je Sekunde in jedem Abschnitt, auf dem Platz am Festtag ohne Szene 60 |

`cs-feste` rechnet für alle vier Feste: fällig nur am eigenen Festtag, zur Festzeit, auf dem Platz und nach dem Finale. Danach lässt sich normal mitfeiern. Im zweiten Jahr spielt nichts noch einmal, das Fest findet trotzdem statt. Blöcke, Inventar, Ruf und Kapitel bleiben durch die Szene unverändert. Alle zwölf Bewohner und die beiden sind dabei, niemand steckt in Möbeln oder in einer anderen Figur.

Bilder aller Abschnitte sind in vier Formaten angesehen.

## Änderungen am System

- `season` legt die Jahreszeit einer Szene fest, sonst gilt der Kalender. So stimmt das Bild auch beim Wiedersehen und in der Werkstatt.
- Festschmuck in `render/props/fest.js`: Laterne, Korb, Girlande, Blumen, Festtafel, Festbaum. Haltungen `prost` und `reigen`.
- `pruefen.mjs` meldet Figuren, die in Blöcken, Gegenständen oder ineinander stehen.

## Festlegungen

- **Kein Brunnen:** Auf dem Marktplatz steht keiner. Statt um den Brunnen stehen alle um Festbaum, Tafel, Erntekrone und Laterne. Das ist die einzige Abweichung vom Plan.
- **Überspringen** braucht wie überall beide.
- **Verpasstes Fest:** Wer ein Fest im ersten Jahr nicht besucht, sieht die Szene im Jahr darauf. Wer es in einer älteren Fassung schon gefeiert hat, findet sie nur im Tagebuch.
- **Tageszeit:** Das Fest läuft von 11 bis 17 Uhr. Morgenrot, Abend und Nacht gibt es nur in der Szene, danach ist es wieder so spät wie vorher.

## Grenzen und offen

- Hör- und Sichtprobe durch euch stehen aus. Alle Läufe waren stumm.
- Nur Chromium auf einem Rechner. Echte Handys und Tablets sind ungeprüft, auch ihre Bildrate mit vierzehn Figuren.
- S27 bis S29 beginnen im Szenentor in einer Prüfwelt am Festtag. Ein ganzes Jahr am Stück ist nicht gespielt.
- Das zweite Jahr ist gerechnet, nicht im Browser gespielt.
- `kammgebirge.tiefmine` (Stufe E): Der neue Hinweis meldet in Abschnitt 3, dass die beiden ineinander stehen. Daran ist hier nichts geändert.
