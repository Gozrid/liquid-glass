# 3I · Browser-Regression · 3. Dezember 2026

**27 bisherige Browsertore und 3U bestanden.** Die bisherigen Tore umfassen nach dem wiederholten 1K-Lauf zusammen 1590 bestandene Einzelprüfungen. Hofjahr und Wasser wurden getrennt geprüft und standen deshalb nicht in dieser Reihe.

Die Läufe 0E, 1K, 2B und 1I-Licht starteten gegen den Produktstand `0b6152d` auf Port 8000. Ab 1I-Sicherung lief der Server mit der Korrektur für Anselms Bienenstock, anschließend versioniert als `6f373de`. Der Bericht des Serienprogramms trägt den SHA zu Beginn des Aufrufs. Die Tests starteten eigene Testprofile.

1K hatte im ersten Lauf **81/82** bestanden. Der einzige Fehlschlag war das fest erwartete Präfix `GLIM4-E-`, obwohl die App schon Protokoll 5 verwendete. Der Test leitet das Präfix jetzt aus der separat erwarteten Protokollversion ab. Ein Lauf während der Aktualisierung des Servers traf auf gemischte Paketdateien und ist [separat dokumentiert](../2026-12-03-3i-regression-02/README.md). Der unveränderliche Snapshot auf Port 8003 lieferte den gültigen vollständigen Wiederholungslauf.

```sh
GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/phase2-pruefen.py 2026-12-03-3i-regression-01 0e 1k 2b 1i-licht 1i-sicherung 0e-offline 1i-abnahme 0a 0b-r 0b-u 0c-b 0c-p 0d-n 0e-ablage 1b 1i-start 1k-r 1k-u 1n 1n-idb 1p 1r 1u 2r 2t 2u 2u-symbole
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/3u.mjs
```

[Startstand, Aufrufe, Dauer und Exitcodes](../../2i/2026-12-03-3i-regression-01/messwerte.json)

| Tor | Bestanden | Protokoll | Laufdaten |
| --- | ---: | --- | --- |
| 0e | 76/76 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/0e.txt) | [Nachweis](../../0e/2026-12-03-01/) |
| 1k | 82/82 im Wiederholungslauf | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1k.txt) · [Wiederholung](../2026-12-03-3i-regression-03/README.md) | [Nachweis](../../1k/2026-12-03-01/) |
| 2b | 86/86 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/2b.txt) | [Nachweis](../../2b/2026-12-03-01/) |
| 1i-licht | 79/79 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1i-licht.txt) | [Nachweis](../../1i-licht/2026-12-03-01/) |
| 1i-sicherung | 67/67 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1i-sicherung.txt) | [Nachweis](../../1i-sicherung/2026-12-03-01/) |
| 0e-offline | 13/13 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/0e-offline.txt) | [Nachweis](../../0e/2026-12-03-02/) |
| 1i-abnahme | 92/92 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1i-abnahme.txt) | [Nachweis](../../1i-abnahme/2026-12-03-01/) |
| 0a | 17/17 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/0a.txt) | [Nachweis](../../0a/2026-12-03-01/) |
| 0b-r | 36/36 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/0b-r.txt) | [Nachweis](../../0b-r/2026-12-03-01/) |
| 0b-u | 75/75 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/0b-u.txt) | [Nachweis](../../0b-u/2026-12-03-01/) |
| 0c-b | 84/84 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/0c-b.txt) | [Nachweis](../../0c-b/2026-12-03-01/) |
| 0c-p | 64/64 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/0c-p.txt) | [Nachweis](../../0c-p/2026-12-03-01/) |
| 0d-n | 54/54 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/0d-n.txt) | [Nachweis](../../0d-n/2026-12-03-01/) |
| 0e-ablage | 19/19 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/0e-ablage.txt) | [Nachweis](../../0e/2026-12-03-03/) |
| 1b | 43/43 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1b.txt) | [Nachweis](../../1b/2026-12-03-01/) |
| 1i-start | 28/28 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1i-start.txt) | [Nachweis](../../1i/2026-12-03-01/) |
| 1k-r | 30/30 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1k-r.txt) | [Nachweis](../../1k-r/2026-12-03-01/) |
| 1k-u | 104/104 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1k-u.txt) | [Nachweis](../../1k-u/2026-12-03-01/) |
| 1n | 27/27 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1n.txt) | [Nachweis](../../1n/2026-12-03-01/) |
| 1n-idb | 27/27 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1n-idb.txt) | [Nachweis](../../1n/2026-12-03-02/) |
| 1p | 58/58 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1p.txt) | [Nachweis](../../1p/2026-12-03-01/) |
| 1r | 33/33 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1r.txt) | [Nachweis](../../1r/2026-12-03-01/) |
| 1u | 130/130 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/1u.txt) | [Nachweis](../../1u/2026-12-03-01/) |
| 2r | 39/39 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/2r.txt) | [Nachweis](../../2r/2026-12-03-01/) |
| 2t | 48/48 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/2t.txt) | [Nachweis](../../2t/2026-12-03-01/) |
| 2u | 154/154 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/2u.txt) | [Nachweis](../../2u/2026-12-03-01/) |
| 2u-symbole | 25/25 | [Ausgabe](../../2i/2026-12-03-3i-regression-01/2u-symbole.txt) | [Nachweis](../../2u-symbole/2026-12-03-01/) |
| 3u | Desktop und Touch | [Ausgabe](3u.txt) | [Nachweis](../../3u/2026-12-03-04/) |
