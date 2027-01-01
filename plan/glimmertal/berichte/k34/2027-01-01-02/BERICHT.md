# K34 · Wünsche, Vorhaben und Einzelstücke: G25 (2027-01-01-02)

Geprüft: Zweig `glimmer/k34` auf `glimmer/k32` bei 2efb1ba0. Die späteren Nachbesserungen an k32 und das Ziel `glimmer/korrekturen` sind noch nicht enthalten. Aufruf und Teile stehen im Kopf von `tests/browser/k34.mjs`.

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1255 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k34` (neu, drei Teile) | 23 / 0 |
| Szenentor S75 `dorf.bild` | 18 / 0 |
| `k26` · `k28` · `k32` | 11 / 0 · 35 / 0 · 58 / 0 |
| `7b` · `7m` · `7n` | 22 / 0 · 64 / 0 · 50 / 0 |
| `3i-dorf` | 9 / 0 |
| `cs-system` | 44 / 1, ebenso ohne G25 |

Nicht gelaufen: `cs-abnahme`, `cs-finale`, `3i-fest`, `6d`, `6i`, `7q` und die Szenentore der übrigen Szenen. An echten Geräten ist nichts geprüft.

## Fertig, wenn

1. Jeder Wunsch ist in seiner Jahreszeit erfüllbar, und `preise.test` findet mit allen 36 Wünschen keine Gewinnkette: `tests/unit/k34.test.mjs`, `tests/unit/preise.test.mjs`.
2. Einzahlen über den Betrag hinaus nimmt nur den Rest: reine Prüfung und `k34` (100.000 Münzen angeboten, 390 genommen).
3. Alle Bauplätze sind in frischen Welten frei und versperren keinen Tagesweg: reine Prüfung mit fünf Saaten über 56 Tage.

Dazu: Eine bestehende Welt mit acht Aufträgen hat heute noch keinen Wunsch und am nächsten Morgen zwei (`k34`).

## Szenen

Neu ist S75 `dorf.bild`. Sie beginnt am Abend im Pavillon, wenn das vierte Vorhaben steht, über den neuen Auslöser `build`. Die Bilderbögen sind in allen vier Formaten angesehen.

## Gefunden und behoben

- Der Atlas wäre mit den vier Möbeln auf 205 Ebenen gewachsen. Je Möbel gibt es nur eine eigene Kachel, damit sind es 200 (Grenze 200).
- Wünsche nach Blaubeeren und anderen seltenen Sorten kamen, bevor Rosweth die Saat verkauft. Sie warten jetzt auf den nötigen Ruf.
- Hedda stand in S75 mit dem Rücken zur Kamera.
- `7n` zählt acht gesperrte Farbknöpfe mehr (vier neue Farben, oben und unten). `7b` prüft 77 statt 73 Arten. Die neuen Möbel stehen dort in der Reihe der Lampen, weil die Möbelreihe voll war.

## Offen

- `cs-system`, „Gespräch: die andere hört ‚hm-hm‘“, ist rot. Am unveränderten Stand 2efb1ba0 ist es dieselbe Zeile mit denselben Werten: Die Regel nimmt das Gespräch an, gezählt wird kein Ton. Die Ursache ist nicht gefunden.
- Der Atlas hat keine Ebene mehr frei. Wer neue Kacheln braucht, muss vorhandene mit `like` mitnutzen.

## Bilder

- `wuensche-hedda.jpg`, `wuensche-tagebuch.jpg`: zwei Wünsche bei Hedda und auf der Dorfseite
- `dorfkasse.jpg`: Einzahlen in Schritten
- `heimweg-abends.jpg`, `pavillon-tag.jpg`, `gemaelde.jpg`: Laternen, Pavillon mit Beeten, das Bild über der Rathaustür
- `einzelstueck.jpg`, `moebel.jpg`: Fabius' Stück des Tages, die vier Möbel
- `s75-bogen.jpg`: S75 am Computer
