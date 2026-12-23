# Cutscenes, Stufe E · Kammgebirge

Lauf `2026-12-23-cs-e-1`, Zweig `glimmer/cs-e` ab `10d89179`. Server auf Port 8075, Browser stumm und ohne Fenster.

S15 bis S17 sind im Spiel.

![S15 · Zwei Lichter am Stollentor](1-tiefmine.jpg)
![S16 · Das Gatter ist offen](2-gatter.jpg)
![S17 · Der Steinwächter erhebt sich](3-herz.jpg)

| Szene | Kennung | Was passiert |
| --- | --- | --- |
| S15 | `kammgebirge.tiefmine` | Brannik begleitet beide bis ans Stollentor. Der Blick fährt die Treppe hinab zur Ader und kehrt zu ihnen zurück. |
| S16 | `kammgebirge.gatter` | Schnitte zwischen Winde, Gegengewicht und Gatter, das Reihe um Reihe aufgeht. Am Ende der erste Blick in die Halle. |
| S17 | `kammgebirge.herz` | Beide stemmen den Fels von der Brust des Wächters, sein Herz leuchtet, er spricht und kommt zur Ruhe. Danach folgt `kammgebirge.gabe`. |

## Prüfungen

| Prüfung | Stand | Ergebnis |
| --- | --- | --- |
| Reine Prüfungen | nach dem letzten Zusammenführen | 822 von 822 |
| `pruefen.mjs alle` | nach dem letzten Zusammenführen | alles in Ordnung, zu S15 bis S17 kein Bildhinweis |
| [Szenentor](szenentor/szenentor-2026-12-23-22-44-34.txt), drei Szenen, vier Bildformate | `b63c7363` | 54 von 54 |
| [Kapiteltor `5i` mit `GLIMMER_SZENEN=1`](mit-szenen/5i.txt) ([Lauf](../../5i-store/2026-12-23-cs-e-1/protokoll.txt)) | `b63c7363` | 7 von 7, Folge: Ankunft, S15, S16, S17, Gabe |
| [S17 in einer Welt mit Gefahren](szenentor-gefahren/szenentor-kammgebirge.herz.txt), ohne Wiedersehen und Überspringen | `7a321c23` | 10 von 10 |

Nach `b63c7363` kamen nur die Festszenen der Stufe H dazu. Seit `7a321c23` hat sich an S17 nur der Dateiname geändert.

Ein erster Durchgang von Szenentor (54 von 54) und `5i` (7 von 7) lief am Stand `7a321c23`. Seine Belege sind durch die des zweiten Durchgangs ersetzt.

## Änderungen am System

- **`swap: true` an einer Szene:** Stehen beide im Spiel näher am Platz der anderen, tauschen `ich` und `du` die Rollen. Sonst stünde bei S16 eine von beiden im Bild an der falschen Station. Auch für Schleuse und Windharfen gedacht. Mit Prüfung in `cs-format.test.mjs`.
- **`szene.mjs --gefahren`:** Szenentor in einer Welt mit Gefahren statt friedlich.

## Festlegungen

- **Brannik in S15** steht nicht im Plan. Das Kapitel heißt dort „Branniks Auftrag“, und so erklärt er ihn selbst.
- **Gegengewicht in S16:** Im Spiel ist an der Station nichts zu sehen. Der sinkende Steinpfeiler steht nur im Bild. Alle Stellen hängen an Ankern, das Rätsel wird nicht erklärt.
- **Ader in S15** ist im Bild immer unversehrt, auch beim Wiedersehen nach dem Abbau.
- **Fels in S17** gibt es nur im Bild, S16 zeigt ihn schon. Kein Satz setzt Kampf oder Rätselantwort voraus.
- **Texte:** Der zweite Satz des Steinwächters stammt aus G3. Der Korrekturplan ist sonst nicht umgesetzt.

## Grenzen und offen

- Hör- und Sichtprobe durch euch stehen aus. Alle Läufe waren stumm.
- Nur Chromium auf einem Rechner, keine echten Handys oder Tablets.
- Die Gefahrenwelt beginnt direkt nach dem Wächterschritt. Ein ausgespielter Kampf mit anschließender S17 ist nicht geprüft, `5i` geht den friedlichen Weg.
- `swap` ist rein geprüft. `5i` steht an den echten Stationen, überspringt die Szene aber.
- Selbst gebaute Blöcke im Stollen sind nicht eigens geprüft.
