# K24 · Wasser, neue Wildnis, wandernder Fund: W1, W4, W8 (2026-12-28-04)

Geprüft: Zweig `glimmer/k24` mit `glimmer/k21` bei 9f2299b6 und `glimmer/k20` bei 295cc375. Aufruf und Teile stehen im Kopf von `tests/browser/k24.mjs`.

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1089 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k24` (neu) | 31 / 0 |
| Szenentor `szene`, sieben Szenen am Spiegelsee | 123 / 0 |
| `5see` | ohne Fehler, ohne Zählung |
| `7w` (Prüfseite mit Generator 2) | ohne Fehler, ohne Zählung |
| `6i`, nur Store und neue Welt | 8 / 0 |
| `7q`, Store, Musterwelten, neue Welt | 18 / 0 |
| `7m` | 64 / 0 |
| `k17` | 67 / 0 |
| `cs-spiegelsee` | 52 / 0 |
| `k21` | 19 / 0 |
| `0e` | steht noch aus |

Die Tore liefen am 28. und 31. Dezember.

## W1 · Aus dem Wasser kommen

Schwimmen, Auftauchen und zwei Simse im Ruinenbecken des Spiegelsees. Sturz ins Wasser an drei Startwerten (20261202, 7, 99), danach in 16 Richtungen mit gehaltener Sprungtaste:

| Stelle | führt hinaus | schnellster Weg |
| --- | --- | --- |
| Moor, beide Stellen am Bohlenweg | 16 von 16 | 0,65 s |
| Spiegelsee, Steg nach Osten | 9 von 16 | 2,0 s |
| Spiegelsee, Steg nach Westen | 10 von 16 | 1,5 s |
| Spiegelsee, obere Kammer | 16 von 16 | 1,3 s |

## W4 · Generator 3

**Bestehende Welten.** Elf Musterwelten, alter und neuer Code Zelle für Zelle verglichen: Anders sind nur die 117 Zellen der beiden Simse (45 Luft, 72 Wasser), in `glimmertal-vollversion-1.0` dazu 6 Zellen Gras über dem See, die jetzt Luft sind. Alle Orte stehen, wo sie standen, eigene Blöcke sind unberührt. Generator 0 bis 2 über 140 Startwerte (330 Millionen Zellen): kein Unterschied.

**Neue Welten**, je 400 Startwerte. Beide Spalten mit dem höheren Spiegelsee:

| | Generator 2 | Generator 3 |
| --- | --- | --- |
| Welten mit Überhang am Kammgebirge | 21 | 0 |
| Höhlenenden, die niemand erreicht | 375 | 3 |
| Welten mit schwebenden Kronen | 364 | 0 |
| Welten mit anderen schwebenden Resten (Kronen mitgezählt) | 376 | 132, höchstens 11 Blöcke |
| Ruinen, Median (Grenzen des untersten und obersten Zehntels) | 3 | 5 (3 und 6) |
| Höhlen, Median | 4 | 4 |
| Glimmererz, Median | 126 | 79 (mindestens 12) |
| Welten mit einer Falle ohne Rückweg | 121 | 80 |

## W8 · Wandernder Fund

Platzwahl für 100 Startwerte über drei Jahre, je Generator 1, 2 und 3 (12.600 Fälle): immer ein Platz gefunden, verlangt waren 90 %. Jeder ist vom Hof zu Fuß erreichbar und hat einen Rückweg. Der Fußweg dauert im Median 18 s, bei neun von zehn höchstens 23 s, längstens 28 s. Eine Wahl dauert im Mittel 0,01 ms, die längste 0,6 ms.

## Szenen

Der Spiegelsee ist umgebaut, deshalb sind alle sieben Szenen dort als Bogen am Computer, Tablet und Handy hoch und quer angesehen: `spiegelsee.ankunft`, `.nachricht`, `.schleuse`, `.waechter`, `.gabe`, `neben.ole`, `finale.tal`. Die Simse stören kein Bild, keine Szene brauchte eine Änderung.

## Auffällig

- In 8 von 400 Welten sind Teile des Altwalds (Schrein, Wächter, Wurzeln) in der Rechnung vom Hof aus zu Fuß nicht erreichbar, bei Generator 2 wie 3. Das gab es schon vorher und gehört zu keinem der drei Einträge.
- Das Szenentor scheiterte am Handy quer in jeder Szene an der Tafel „Bitte hochkant“ (B15). Es tippt sie jetzt weg, wortgleich mit k28.

## Bilder

- `wasser-hinweis-B.jpg`, `wasser-oben-A.jpg`, `wasser-draussen-B.jpg`: Hinweis, aufgetaucht, wieder am Ufer
- `fund-karte-B.jpg`, `fund-kreis-*.jpg`: Morgenkarte und Kreis auf der Karte
- `fund-kiste-B.jpg`, `fund-offen-B.jpg`: Kiste und Beute
