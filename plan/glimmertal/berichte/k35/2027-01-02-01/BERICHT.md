# k35 · Abnahme der Korrekturen Stufe 3 bis 5 · 02.01.2027

Ergebnis: Jedes Tor ist grün, alle mit dem Spielcode des Endstands. Das Ziel war `6cf6838b` mit allen 34 anderen Paketen. Ab `f148f386` änderten sich nur noch Prüfungen und Unterlagen, kein Spielcode. [Jedes Tor mit Stand und Zahl](tore.md) · [Ausgaben](ausgaben/)

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 1358 von 1358 |
| `pruefen.mjs alle` | alles in Ordnung |
| Tore im Browser | alle grün, letztes Ergebnis je Tor in [tore.md](tore.md) |
| Szenentor, alle 57 Szenen in sieben Läufen | 997 von 997 |
| `cs-abnahme`, drei Wege am Stück auf `d5ca0b0b` | 773 von 773, 98 Minuten |
| `echt-stoff`, zwei Stoff an Tag 8 | 9 von 9, 30 Minuten |
| Update einer Welt von Store 1.0 auf diesen Stand | 63 von 63 |
| Alte Musterwelten | grün in `7q` (Station „muster“), `4p`, `2b`, `2i-hof` und auf dem Weg „alt“ |

## Was zuerst rot war

Ältere Tore waren seit mehreren Paketen nicht mehr gelaufen. Jede rote Stelle lag an der Prüfung, das Spiel tat, was die Korrekturen verlangen.

| Tor | Ursache |
| --- | --- |
| `1i-licht` | G6: Das Ballonwrack liegt auf dem Hofweg über den Messpunkten. Gemessen wird daneben, und es weicht, sobald jemand dort baut |
| `1k` | H8: Der erste Schlag auf ein besätes Beet fragt nach |
| `2b` | S6: Beim Heben entsteht eine Kopie „(vor dem Update)“. Der Stand wurde außerdem auf beiden Geräten nacheinander gelesen |
| `2r` | Hocker und Mosaiktisch stehen auf gleichen Beinen, gemessen wurde nur dort. Jetzt zählt auch die Oberseite, die Schwelle ist gleich |
| `2i-hof` | Brunnen auf dem Weg (G17), Hacke in der Hand geht dem Tier vor (H20), `sys.pace` (G22), Uhr nur auf einem Gerät abgewartet |
| `3u`, `7u-editor` | G21: Festbeitrag statt „Mitfeiern“, dazu fünf neue Farben |
| `4p` | G22: Nebengeschichten werden still vermerkt |
| `7a` | W2: Auch der Wächter trifft, gezählt wird jetzt nur eine neue Berührung |
| `7t` | drei neue Klänge der Wächter |
| `k04-partie` | W2: Nach der richtigen Antwort beruhigen beide den Wächter noch |
| `k12` | 36 statt 24 Freundschaftsstufen |
| `k15` | W8: Der Fund steht auch auf der Morgenkarte |
| `k32` | Uhr und Anzeige genau am Minutenwechsel gelesen |
| `k34` | Die Morgenkarte bleibt bei drei Sätzen |
| `cs-abnahme` | Das Bild des Dorfs (G25) ist auf diesen Wegen nicht erreichbar, `k34` spielt es. Ole ging weiter, bevor B „Reden“ traf: Der Helfer geht jetzt hinterher |

## Nachbesserung nach der ersten Prüfrunde

Alle Läufe mit dem Code von `c8aece0d`, danach änderten sich nur Unterlagen.

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 1358 von 1358 |
| `pruefen.mjs alle` | alles in Ordnung |
| `echt-kampf` mit der neuen Station „waffen“ | 42 von 42 |
| `k34`, `k32` | 24 von 24, 72 von 72 |
| `cs-abnahme --weg friedlich` | 370 von 370 |
| `cs-abnahme --weg kampf` | 376 von 376 |
| `cs-abnahme --weg alt` | 27 von 27 |

Mittagsgang in `cs-abnahme`, nur die Nebengeschichten, ab demselben Spielstand:

| Beginn jeder Geschichte | Stand vorher (`2d805382`) | Jetzt |
| --- | --- | --- |
| 11:20 Uhr | 85 von 85 | 85 von 85, die Uhr springt in zehn Geschichten mittendrin auf 14:30 Uhr |
| 11:50 Uhr | 85 von 85 | nicht gelaufen |
| 11:59 Uhr | rot bei Mira (Ole, Mira, Pim ausgewählt), um 12:55 Uhr abgebrochen | 85 von 85, alle zwölf |

Der alte Stand fällt also nur, wenn ein Schritt genau in den Gang fällt. Für die Startzeit und die Auswahl der Personen bekam er vorübergehend zwei Aufrufoptionen, sonst lief er unverändert.

## Aufgefallen

- Geht eine Person weiter, während ihr Dorffenster offen ist, schließt das Spiel es ab der Reichweite. Das war schon immer so. Ob sie beim Reden stehen bleiben soll, ist eine Geschmacksfrage.
- Der Kachelvorrat ist voll: 200 von 200 Ebenen, eigene Grenze in `unit/7b.test.mjs`. WebGL 2 garantiert 256. Neue Blöcke und Texturen brauchen vorher eine Entscheidung.

## Nur an echten Geräten zu prüfen (0T)

- N1, N6: Computer und iPad an zwei Internetanschlüssen, Codes per Messenger, Einlösen nach 1, 5 und 10 Minuten, einmal je Gastgeberin.
- N2, N4: echter Tabwechsel, gesperrtes iPad, Wechsel vom WLAN ins Mobilnetz.
- S1, S2, S7: Speicher auf dem iPad nach langer Pause, dauerhafter Speicher, Update in Safari.
- B3, B5: Drehen und Spielmenü mit echten Fingern, Esc im Vollbild.
- D1: Anruf und Bildschirmsperre, danach Ton.
- D2, D11: Hörprobe für Musik, Regen und Donner.
- D8, D9: Sichtweite und Bildrate am Handy, Grafikverlust.
- O2: Danach entscheiden, ob die Gastgeberin eine Eingabeschlange braucht (Nachgleiten bis 0,215 Blöcke).
