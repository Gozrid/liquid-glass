# Cutscenes, Stufe G · Finale

Lauf `2026-12-24-cs-g-1`, Zweig `glimmer/cs-g` ab `10d89179`, geprüft am Stand `be775b12`. Server auf Port 8077, Browser stumm und ohne Fenster.

S20 bis S25 sind im Spiel. Das Finale läuft von der Ballonfahrt bis ins Folgejahr am Stück, friedlich und mit Gefahren.

![S25 · Lichtadern über dem Tal](6-tal-von-oben.jpg)
![S25 · Lindhain winkt hinauf](7-tal-lindhain.jpg)
![S25 · Am Rand der Krone, Handy hoch](8-tal-handy.jpg)
![S20 · Dieselbe Einstellung wie beim Absturz, jetzt leuchten die Hälften](1-ballonfahrt.jpg)
![S21 · Die Sturmwand löst sich](2-windharfen.jpg)
![S22 · Beide stehen zusammen](3-sturmwaechter.jpg)
![S23 · Der Sturm ist vorbei](4-versoehnung.jpg)
![S24 · Die Krone erwacht](5-stein.jpg)

Alle Abschnitte in vier Formaten: [Bilderbögen](szenentor/)

## Szenen

| Szene | Dauer | Inhalt |
| --- | --- | --- |
| S20 `finale.ballonfahrt` | 46 s | Hedda bleibt auf der Wiese zurück. Über dem Tal steht dieselbe Einstellung wie in S04, diesmal leuchten beide Hälften. Durch die Wolken zu den Inseln. |
| S21 `finale.windharfen` | 23 s | Beide Harfen klingen, die Lichter treffen sich, die Sturmwand löst sich. Das Rätsel wird nicht erklärt. |
| S22 `finale.sturmwaechter` | 25 s | Friedlich stellt er seine Frage in der Szene. Mit Gefahren fordert er sie heraus, danach beginnt der Kampf. |
| S23 `finale.versoehnung` | 34 s | Ein Text für beide Wege. Der Sturm legt sich, der Himmel wird warm, der Weg zur Krone öffnet sich. |
| S24 `finale.stein` | 29 s | Die Hälften werden eins, die Krone leuchtet von innen nach außen auf. |
| S25 `finale.tal` | 77 s | Das Licht läuft durch die Wurzeln in jedes Gebiet, ins Dorf und zuletzt vor die eigene Tür. Danach die beiden am Rand der Krone. |

Die Zeiten gelten ohne Pausen beim Lesen.

## Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 825 von 825 |
| `pruefen.mjs alle` | alles in Ordnung. Vier Bildhinweise zu S20: Beim Abheben verdeckt der Korb kurz die Figuren, das ist gewollt. |
| Szenentor, S20 bis S25 | [111 von 111](szenentor/) |
| Szenentor, S22 mit Gefahren | 10 von 10 |
| [Finaletor `cs-finale`](../../cs-finale/2026-12-24-cs-g-1/protokoll.txt) (neu) | 81 von 81 |
| Kapiteltor `6i` mit `GLIMMER_SZENEN=1` | [13 von 13](mit-szenen/6i.txt), Finale im Kampf und friedlich |
| [Systemtor `cs-system`](../../cs-system/2026-12-24-cs-g-1/protokoll.txt) | 39 von 39, gelaufen am Stand `37d1d4d8`, vor dem Zusammenführen mit D und F |

**Finaletor.** Teil eins sieht alles an: S20, Ankunft, Harfen, S21, S22 mit falscher und richtiger Antwort, S23, S24, Gabe, S25, Abspann, Folgejahr. Danach fahren beide hinunter und wieder hinauf, ohne dass eine Szene beginnt. Teil zwei spielt mit Gefahren und überspringt alles. Beide verlassen nach S24 die Partie, die andere führt weiter, und mitten in S25 lädt ein Gerät neu. S25 geht im selben Abschnitt weiter, der Abspann öffnet sich genau einmal.

`6i` fiel im ersten Lauf (3 von 4). Der Szenenlotse beantwortete S22 selbst, und das Tor lief danach auf einem Weg los, den es vor der Szene berechnet hatte. Den Lotsen hatte Stufe D schon geändert, den Weg berechnet das Tor jetzt erst nach der Szene.

## Änderungen am System

- **Abspann:** Er öffnet sich schon unter der schwarzen Schlussblende von S25. Vorher wäre für einen Augenblick das Spiel bei Tag zu sehen gewesen.
- **Schlussblende:** Endet eine Szene mit ihrer eigenen Blende, schließt die Schlussblende daran an. Vorher leuchtete das letzte Bild noch einmal auf.
- **Prüfwerkzeuge:** neues Finaletor in `--phase 8`. Das Szenentor erwartet mit `--gefahren` keine Entscheidung, die nur friedlich vorkommt.

## Festlegungen

- **Sonnenstand:** S21 bis S23 spielen am Abend, S24 und S25 in der Nacht, unabhängig von der Spieluhr. Danach gilt wieder die Uhr des Spiels.
- **Wiedersehen:** Krone und Sturmwände stehen in S20 bis S23 so im Bild wie damals, auch wenn die Krone längst leuchtet.
- **S22 friedlich:** Die richtige Antwort erledigt den Kapitelschritt in der Szene. Wer überspringt, antwortet wie bisher im Tagebuch.
- **S25:** Die Musik des Abspanns beginnt mit der Szene und läuft in ihn hinein.
- **Texte:** Aus dem Korrekturplan ist nichts umgesetzt.

## Grenzen und offen

- Hör- und Sichtprobe durch euch stehen aus. Alle Läufe waren stumm.
- Nur Chromium auf einem Rechner. Echte Handys und Tablets, Safari und Firefox sind ungeprüft.
- Im Fenster auf dem Handy quer bleibt über dem Textfeld nur ein schmaler Streifen. Figuren und Licht sind darin zu sehen, der Weitblick wirkt in den anderen Formaten stärker.
- Eine ältere Welt mit anderer Lage der Gebiete ist nur im Tor `6i` gelaufen, dort werden die Szenen übersprungen. Die Bilder von S25 sind in der heutigen Welt angesehen.
