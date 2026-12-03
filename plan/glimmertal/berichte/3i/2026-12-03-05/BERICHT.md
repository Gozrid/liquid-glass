# Lokale Abnahme von Glimmertal 0.7

Am 03.12.2026 bestand Glimmertal 0.7 lokal alle 477 Modultests, 33 Browsertore mit 1.838 gezählten Prüfpunkten und die separate Update-Prüfung mit 21 Prüfpunkten. Die Bedienprüfung für Desktop und Touch ist eines der 33 Tore und gibt ihr Ergebnis ohne eigenen Punktezähler aus. [Modultests](../2026-12-03-07/BERICHT.md) · [Elf Browsertore](messwerte.json) · [Weitere 22 Browsertore](../2026-12-03-06/BERICHT.md) · [Store-Update](../../3i-update/2026-12-03-05/protokoll.txt)

Der gemeinsame Produktstand `61c83bd` lief über den fableOS-Store auf `http://127.0.0.1:8000/os.html`. Ausgangspunkt war `beebe47` mit Glimmertal 0.6. Drei Sol-Subagenten lieferten Lindhain, Bewohner und Handel. Die Integration verband die Dorfregeln mit Welt, Spieloberfläche und WebRTC. Auf dem Rechner liefen macOS 27.2.1 (arm64), Node 26.13.1 und Chromium 159.0.8154.6 über Playwright 1.65.1. Die Folgeprüfung in Lauf 06 startete bei `7ed8a4a`. Dieser Commit ergänzt ausschließlich die Nachweise des Store-Updates.

## Gemeinsam im Dorf

| Spielablauf | Beobachtung |
| --- | --- |
| Heddas Haus versetzen | Der Baumeister verschob die ganze Parzelle mit der Haustür um 15 Blöcke. Nach dem Rundgang öffnete Profil A den Entwurf als Testwelt. Beide trafen Hedda am neuen Eingang und sahen nach dem Gespräch denselben Ruf. Rosweths Möhrensaat kostete zehn Münzen. Welt, Ruf, Saat und Kassenstand blieben beim Wechsel zur anderen Gastgeberin erhalten. [Neun Prüfpunkte](3i-dorf.txt) · [Hedda vor dem Haus](../../3i-dorf/2026-12-03-06/04-hedda-gespraech.jpg) |
| Blütenfest besuchen | Beide liefen vom Hof zum Markt. Alle zwölf Bewohner waren anwesend. Der Gast sprach Fabius an, die Gastgeberin nahm Heddas Auftrag an. Die gemeinsame Teilnahme erhöhte den Ruf bei jeder Person einmal. Anschließend erfüllte der Gast den Auftrag. [Neun Prüfpunkte](3i-fest.txt) · [Marktplatz](../../3i-fest/2026-12-03-06/01-marktplatz.jpg) |
| Gemeinschaftstruhe nutzen | Heddas Auftrag schaltete den Bauplan in beiden Profilen frei. Aus zwölf Planken entstanden zwei separate Truhen. Der Gast entnahm eingelagerte Möhrensaat, die belegte Truhe hielt einem Abbauversuch stand. Nach dem Gastgeberwechsel waren Inventar, Inhalt und Bauplan erhalten. [Sechs Prüfpunkte](3m.txt) · [Geöffnete Truhe](../../3m/2026-12-03-03/03-gast-entnimmt.jpg) |
| Dorf-Dialog bedienen | Desktop-Tastatur und emulierte Touch-Eingabe auf 390 × 720 Pixeln konnten den Dialog bedienen. Eine Änderung der Entfernung aktualisierte das Angebot. [Bedienprüfung](3u.txt) · [Touch-Ansicht](../../3u/2026-12-03-05/touch.png) |
| Zum Hof zurückkehren | Nach dem Kauf eines Huhns bei Ole bewirtschafteten die Profile ihren Hof bis zum zweiten Frühling. Die Wiederaufnahme nach dem Rollenwechsel und der ältere Musterhof bestanden mit. Der Graben am Bach führte nach dem Neustart in beiden Profilen wieder gleich weit Wasser. [188 Prüfpunkte zum Hofjahr](2i-hof.txt) · [36 Prüfpunkte zum Wasserlauf](2i-wasser.txt) |
| 0.6 auf 0.7 aktualisieren | Beide Profile installierten über den Store das Update auf dem bestehenden Hof. Je Profil stimmten alle 69 Cache-Dateien bytegenau mit `61c83bd` überein. Bei abgeschaltetem lokalen HTTP-Server öffneten beide die Welt wieder mit Mesh-Worker, alter Welt-ID, unveränderter Planke und Dorfankern. Der eigene Update-Server auf Port 8037 revalidierte beim Snapshotwechsel den HTTP-Katalog. [21 Prüfpunkte](../../3i-update/2026-12-03-05/protokoll.txt) · [Offline-Neustart](../../3i-update/2026-12-03-05/03-welt-in-0.7-offline.png) |

Die UI-Prüfungen benutzen zwei getrennte lokale Browserprofile. Prüfhaken setzen die Uhr für Tageswege und Feste, richten das Fadenkreuz aus und lesen den bestätigten Zustand aus. Gehen, Editorwerkzeuge, Gespräche, Handel, Truhen und Speichern durchlaufen die Spieloberfläche. [Dorf-Prüfprogramm](../../../tests/browser/3i-dorf.mjs) · [Fest-Prüfprogramm](../../../tests/browser/3i-fest.mjs) · [Truhen-Prüfprogramm](../../../tests/browser/3m.mjs)

Für die nächste Inhaltsmigration liegt die Welt aus dem Truhenlauf als unveränderter Store-Export vor. Revision 10 enthält Heddas abgeschlossenen Auftrag, Ruf 4, zwei gebaute Truhen und beide Inventare. Der Lese- und Schreibdurchlauf mit dem Codec erzeugte dieselben 210.234 Bytes. [Musterwelt und Erwartungswerte](../../3i-musterwelt/2026-12-03-01/README.md)

Alle 476 Modultests bestanden bereits zu Beginn der Abnahme. Nach Aufnahme der Musterwelt und ihrer Leseprüfung bestanden alle 477. [Erster Modullauf](unit.txt) · [Abschließender Modullauf](../2026-12-03-07/BERICHT.md)

## Wiederholen

Die ersten beiden Aufrufe prüfen zusammen die ganze Reihe auf Port 8000. Beim Wiederholen neue Laufkennungen einsetzen. Der dritte Aufruf verwendet den eigenen Update-Port.

```sh
python3 plan/glimmertal/tests/phase2-pruefen.py --phase 3 2026-12-03-05 unit 3i-dorf 3i-fest 3m 3u 0a 0e-offline 2b 2u 2u-symbole 2i-wasser 2i-hof
python3 plan/glimmertal/tests/phase2-pruefen.py --phase 3 2026-12-03-06 0e 1i-abnahme 1k 0b-r 0b-u 0c-b 0c-p 0d-n 0e-ablage 1b 1i-start 1i-licht 1i-sicherung 1k-r 1k-u 1n 1n-idb 1p 1r 1u 2r 2t
node plan/glimmertal/tests/browser/3i-update.mjs 61c83bd
```

Die vorausgehende Regression dokumentiert die Paketstände während der Integration einschließlich des korrigierten Protokollpräfixes im Test der Hofprobe. [Frühere 27 Browsertore](../../3i-regression/2026-12-03-3i-regression-01/README.md)

Die Rückmeldung der beiden Spielerinnen zu 1K und die Geräteprobe 0T mit Desktop-Chrome und iPad-Safari an zwei Internetanschlüssen stehen aus. Die nächste Umsetzung beginnt mit dem Prolog und dem Altwald in 4G. [Paketstand](../../../arbeitspakete.md)
