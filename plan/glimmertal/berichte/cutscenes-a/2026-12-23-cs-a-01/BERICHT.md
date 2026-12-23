# Cutscenes, Stufe A · Das System

Lauf `2026-12-23-cs-a-01`, Zweig `glimmer/cutscenes` ab `b9076d5`, Fassung 1.1 mit Protokoll 10. Server auf Port 8071, Browser stumm und ohne Fenster.

Szenen sind jetzt Daten. Das Spiel erkennt ihren Auslöser, spielt sie auf beiden Geräten ab und kehrt danach zurück. Ausgeliefert ist noch keine Szene. [Vertrag](../../../technik.md#17--cutscenes-23122026) · [Anleitung](../../../szene-schreiben.md)

![Probeszene am Computer](1-computer.jpg)
![Probeszene auf dem Handy hoch](2-handy-hoch.jpg)
![Probeszene auf dem Handy quer](3-handy-quer.jpg)
![Hedda im Gespräch](4-hedda.jpg)
![Beide im Ballon](5-ballon.jpg)

## Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 798 von 798, davon 29 neue für Format, Zeitleiste, Kamera, Regeln und Stimmen |
| [Prüfreihe `--phase 8`](../../8i/2026-12-23-cs-a-01/messwerte.json) | 62 Tore, 60 im ersten Durchgang grün. `2t` und `7t` fielen an Klanglisten und an der Dauergrenze für Klänge, nach Anpassung der beiden Tore einzeln grün (84/84, 63/63) |
| [Systemtor `cs-system`](../../cs-system/2026-12-23-cs-a-02/protokoll.txt) | in der Reihe 35 von 35, danach um Dorfgespräch, Faden, Inventar und gedrückte Lauftaste ergänzt: 39 von 39. Geprüft: Versetzen hinter der Blende, Vorabladen, stehende Uhr bei wacher Verbindung, Neuladen, Rückkehr, Gastgeberwechsel, fehlerhafte Szene, Stimmenregler, weniger Bewegung, allein, sechs Musterwelten. |
| Szenentor mit drei Probeszenen | 47 von 47, Bilder aller Abschnitte in vier Formaten angesehen |
| Werkstatttor `cs-werkstatt` | 20 von 20 |
| Sichtprüfung der Bausteine | Ballon fliegend, trudelnd und liegend, alle Gegenstände, Statisten, Lichtstrom, Haltungen und die fünf Wächter in der Werkstatt angesehen |
| Update von [1.0](../../3i-update/2026-12-23-cs-a-01/protokoll.txt) und [1.0.1](../../3i-update/2026-12-23-cs-a-02/protokoll.txt), danach Start ohne Netz | je 26 von 26 |
| Bildrate im Spiel und in der Szene | je 60 Bilder je Sekunde, 95 % der Bilder unter 16,7 ms (ein Rechner, ohne Fenster) |

## Geänderte vorhandene Prüfungen

- Fassung und Protokoll: `1k`, `3ui`, `4i`, `5i`, `6i`, `7a`, `2i-hof`.
- Klangliste und Dauer der sieben neuen Szenenklänge (bis 5,5 statt 1,3 Sekunden): `unit/2t`, `browser/2t`, `browser/7t`. Die Messfläche der beiden Browsertore hört nur 1,6 Sekunden, die wirkliche Dauer prüft `unit/2t`.
- `lib.mjs` schaltet Szenen für alle Tore aus, sonst unterbrächen spätere Szenen ihre Abläufe. Nur `cs-system` und `szene` schalten sie ein.

## Festlegungen

- **`choice.wrong`** nimmt einen Satz für alle Antworten oder je Antwort einen eigenen.
- **Alte Welten** vermerken jede Szene, deren Auslöser schon hinter ihnen liegt. Sie steht im Tagebuch und spielt nicht von selbst.
- **Szenen mit Entscheidung** versetzen die Figuren schon ab 2,5 Blöcken, weil die Kapitelregel echte Nähe verlangt.
- **Fremder Code:** `klatt-syn` (MIT) liegt samt Lizenztext bei. README und Hauptplan nennen ihn.
- **Ton:** Stimmen, Klänge und Musik teilen sich einen `AudioContext`. Aus dem Korrekturplan ist nichts umgesetzt.

## Grenzen und offen

- **Hörprobe und Sichtprobe durch euch** stehen aus. Alle Läufe waren stumm, den Klang der Stimmen im Spiel hat noch niemand gehört.
- Nur Chromium auf einem Rechner. Echte Handys, Safari und Firefox sind ungeprüft.
- Auf dem Handy quer lässt eine Entscheidung wenig Bild frei, vom Gesicht sind nur die Augen zu sehen.
- Gegenstände zählen nicht für die freie Sicht der Kamera. Die Werkzeuge melden das nicht.
