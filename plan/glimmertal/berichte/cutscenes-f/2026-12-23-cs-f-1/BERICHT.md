# Cutscenes, Stufe F · Dämmermoor

Lauf `2026-12-23-cs-f-1`, Zweig `glimmer/cs-f` ab `10d89179`. Server auf Port 8076, Browser stumm und ohne Fenster.

S18 und S19 sind im Spiel. Im Kapitel folgen Ankunft, Rufe im Nebel, Heimweg und Gabe aufeinander.

![S18 · Eine Gestalt im Nebel](1-gestalt.jpg)
![S18 · Auf dem Handy hoch](2-ruf-handy.jpg)
![S19 · Der Weg zwischen den zwei Lichtern](3-lichter.jpg)
![S19 · Die Schatten werden Lichter](4-schatten.jpg)
![S19 · Auf dem Handy hoch](5-herz-handy.jpg)

Alle Abschnitte in vier Formaten: [Bilderbögen](szenentor/)

- **S18 · Rufe im Nebel** (7 Abschnitte): Beide kommen als Umrisse über die Bohlen. Eine Stimme sucht den Baum, eine große Gestalt zieht mit kleinen Schatten vorbei und verliert sich. Am Ende gehen links und rechts am Becken zwei Laternen an.
- **S19 · Die Wächterin findet heim** (10 Abschnitte je Spielweise): Beide halten ihre Hälften des Glimmsteins hoch. Zwischen den zwei Lichtern geht die Wächterin durch das Tor unter ihren Bogen. Die Schatten steigen als Lichter auf, der Nebel geht. Nur der erste Satz unterscheidet sich zwischen friedlich und Kampf. Die Gabe folgt mit S01.

## Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 825 von 825, davon drei neue in `cs-stimmung` |
| `pruefen.mjs alle` | alles in Ordnung. Ein Bildhinweis zu S19, Abschnitt 0 und 1: Die Kamera steht hinter dem Torrahmen und blickt hindurch, das ist gewollt. |
| Szenentor, S18 und S19 | [36 von 36](szenentor/szenentor-2026-12-23-23-39-03.txt) |
| Kapiteltor `5i` mit laufenden Szenen (`GLIMMER_SZENEN=1`) | [7 von 7](mit-szenen/5i.txt) auf dem zusammengeführten Stand `b1379570`, vorher [7 von 7](../../5i-store/2026-12-23-cs-f-2/protokoll.txt). Der [erste Lauf](../../5i-store/2026-12-23-cs-f-1/protokoll.txt) brach im Moor ab, siehe „Grenzen und offen“. |

Bilder aller Abschnitte sind in vier Formaten angesehen. Die Kampf-Fassung und die Sicht des zweiten Geräts sind auf dem Handy hoch aus der Werkstatt angesehen.

## Änderungen am System

- **`as`** im Abschnitt: ein Name für eine Stimme, die noch niemand kennt. Die Textfläche zeigt dann kein Gesicht.
- **Nebel bis Stärke 2:** Über 1 wird er zur hellen Wand, Figuren stehen als dunkle Umrisse davor, Laternen werfen kaum noch Schein. Bis Stärke 1 ist die Rechnung dieselbe wie vorher.
- **Gegenstand `schatten`:** die verirrten Schatten aus dem Tal, mit `mode: 'leuchten'` steigen sie nacheinander als Licht auf.

## Festlegungen

- **Die zwei Lichter** in S19 sind die Hälften des Glimmsteins. So braucht die Szene keinen neuen Gegenstand.
- **Der Torbalken** fehlt während S19 im Bild. Die Wächterin ist größer als das Tor, er hinge ihr im Gesicht. Die Welt bleibt unverändert.
- **Die Laternen** am Moor sind in S18 anfangs aus dem Bild genommen, damit die beiden Lichter am Ende zählen.
- **Zwei neue Auskünfte in S19:** Die Schatten sind nur verirrt, und der Stein war das Herz der Krone. Beide Sätze stammen aus G3 im Korrekturplan. Sonst ist daraus nichts umgesetzt.

## Grenzen und offen

- Hör- und Sichtprobe durch euch stehen aus. Alle Läufe waren stumm.
- Nur Chromium auf einem Rechner. Echte Handys und Tablets, Safari und Firefox sind ungeprüft, auch die Helligkeit des Nebels auf echten Bildschirmen.
- **`5i` mit Szenen** fiel in einem von drei Läufen. Die Gastfigur kam auf dem Weg von der Station zur Wächterin ins Torfbecken und nicht mehr heraus. Zu dem Zeitpunkt lief keine Szene, S18 war vorbei und S19 noch nicht dran. Vermutlich ist sie beim Laufen unter Last über den Rand gerutscht. Bewiesen ist das nicht, und am Ausgangsstand `10d89179` ist es nicht nachgestellt. Der grüne zweite Lauf prüfte denselben Code.
- **Handy quer:** Das Spielfenster ist dort sehr flach. Bei Text bleibt etwa die obere Hälfte des Bildes frei, zu Beginn von S19 sind die beiden Figuren deshalb verdeckt. Gesichter, Lichter und Stein sind zu sehen.
