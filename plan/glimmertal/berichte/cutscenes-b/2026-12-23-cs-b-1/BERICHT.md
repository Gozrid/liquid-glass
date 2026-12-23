# Cutscenes, Stufe B · Vorlagen und Prolog

Lauf `2026-12-23-cs-b-1`, Zweig `glimmer/cutscenes` ab `c338e27`. Server auf Port 8071, Browser stumm und ohne Fenster.

S01 bis S07 sind im Spiel: fünf Gaben, fünf Ankünfte, die Umarmung und die vier Szenen des Prologs. [Anleitung mit dem Anschluss für C bis I](../../../szene-schreiben.md#anschluss-an-s01-und-s02)

![S04 · Der Ballon über dem Tal](1-absturz.jpg)
![S04 · Aufschlag am Hof](1-landung.jpg)
![S05 · Hedda am Glimmstein](2-empfang.jpg)
![S06 · Der Faden spannt sich](3-glimmstein.jpg)
![S07 · Lindhain winkt](4-lindhain.jpg)
![S01 · Formstab](5-gabe.jpg)
![S02 · Himmelsinseln](6-ankunft.jpg)

Alle Abschnitte am Computer und auf dem Handy hoch: [Bilderbögen](szenentor/)

## Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 802 von 802 |
| `pruefen.mjs alle` | alles in Ordnung. Vier Bildhinweise zum Absturz: Der trudelnde Ballon verdeckt kurz die Figuren, das ist gewollt. |
| Szenentor, 15 Szenen | [97 von 97](szenentor/szenentor-2026-12-23-18-27-12.txt) und [132 von 132](szenentor/szenentor-2026-12-23-18-30-29.txt) |
| [Prologtor `cs-prolog`](../../cs-prolog/2026-12-23-cs-b-1/protokoll.txt) (neu) | 32 von 32: neue Welt über das Startmenü, ganzer Prolog mit S04 bis S07, danach die Umarmung |
| Alle Tore von `--phase 8`, ohne Szenen | [erster Teil](../../8i/2026-12-23-cs-b-1/messwerte.json) und [zweiter Teil](../../8i/2026-12-23-cs-b-2/messwerte.json): 63 Prüfungen. 62 grün, nur `cs-system` fiel im ersten Lauf (siehe nächste Zeile) |
| [Systemtor `cs-system`](../../cs-system/2026-12-23-cs-b-1/protokoll.txt) | 39 von 39. Im ersten Lauf 30 von 39: Die Prüfwelt des Tors hatte das Szenengedächtnis geleert, deshalb begann der echte Prolog dazwischen. Das Tor ist angepasst. |
| Kapiteltore mit laufenden Szenen (`GLIMMER_SZENEN=1`) | [`4i`](mit-szenen/4i.txt) 16 von 16, [`5i`](mit-szenen/5i.txt) 7 von 7, [`6i`](mit-szenen/6i.txt) 13 von 13, [`7q`](mit-szenen/7q.txt) 57 von 57. `7q` spielt eine neue Welt vom Absturz bis ins Folgejahr. |
| [Update von 1.0.1](../../3i-update/2026-12-23-cs-b-1/protokoll.txt), danach Start ohne Netz | 26 von 26 |
| [Werkstatttor `cs-werkstatt`](../../cs-werkstatt/2026-12-23-cs-b-1/protokoll.txt) | grün |

Bilder aller Abschnitte sind in vier Formaten angesehen, die Umarmung zusätzlich in Lindhain und im Hofhaus.

## Änderungen am System

- Auf dem Handy quer steht eine Entscheidung jetzt neben dem Text. Das Gesicht bleibt frei, das Szenentor prüft es.
- `pruefen.mjs` meldet Gegenstände, die Figuren verdecken.
- Neu im Format: `title.low`, `move.near`, der Gegenstand `gabe`. Gegenstände vom Szenenbeginn stehen schon eine Weile da.
- `stage.js` misst die Bildfläche ohne CSS-Skalierung, sonst waren Werkstattbilder unscharf.
- `bilder.mjs` fotografiert eine Szene aus der Werkstatt, ohne Partie.
- **Prüfungen, die auf Szenen treffen:** Tore laufen weiter ohne Szenen. Mit `GLIMMER_SZENEN=1` laufen sie mit, und der Szenenlotse in `lib.mjs` bedient sie auf beiden Geräten. Kein Tor musste dafür geändert werden.

## Umarmung: stört sie?

Nein, geprüft im Prologtor: Sie dauert 5,5 Sekunden, danach stehen beide am selben Platz und blicken wie zuvor. Uhr und HUD laufen weiter. Wer schon wieder losläuft, bleibt bis zum Ende stehen und kann danach gehen. Ein Tippen beendet sie nach 0,9 Sekunden für beide. Eine zweite Umarmung am selben Tag zeigt nur die Geste.

## Festlegungen

- **Himmelsinseln:** Das Gebiet reicht bis zur Ballonwiese am Hof. Die Ankunft hängt deshalb am Schritt `aufstieg` und spielt nach S20.
- **Weiter Blick beim Absturz:** Dunst, Wolken und Schnitte verbergen den Rand der gezeichneten Welt.
- **Der Ballon auf der Wiese** ist in S04 und S05 ausgeblendet. Hedda kündigt an, dass er dorthin kommt.
- **S06 und S07** setzen einander nicht voraus. Ein Brunnen kommt nicht vor.
- **Texte:** Aus dem Korrekturplan ist nichts umgesetzt.

## Grenzen und offen

- Hör- und Sichtprobe durch euch stehen aus. Alle Läufe waren stumm.
- Nur Chromium auf einem Rechner. Echte Handys und Tablets, Safari und Firefox sind ungeprüft.
- **`4i` mit Szenen** fiel in einem von fünf Läufen des letzten Stands. Hedda war schon weitergegangen, und das Tor sucht nur einmal nach Hedda. Vier Wiederholungen waren grün, geändert ist daran nichts.
- Der Prüfserver endete einmal nach zwei Stunden an seiner Zeitgrenze. Die betroffenen Tore liefen danach vollständig neu, die Zahlen oben stammen aus diesem zweiten Lauf.
- `GLIMMER_SZENEN=ganz` (alles durchspielen) ist nur mit `4i` erprobt.
