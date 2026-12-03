# 3UI · Lokale Abnahme am 03.12.2026

Glimmertal 0.7.1, Spielstand `68659d0`, Protokoll 5 und Weltformat 1. Der lokale Store auf Port 8000 installierte das Spiel in zwei frische Chromium-Profile. Geprüft wurde auf macOS arm64 mit Node 26.13.1, Playwright 1.65.1 und Chromium 159.0.8154.6. Aufruf aus der Projektwurzel mit `node plan/glimmertal/tests/browser/3ui.mjs`. [Protokoll](protokoll.txt) · [Umgebung und Messwerte](messwerte.json)

Die Gastgeberin importierte den bebauten Hof aus 0.7. Das Gastprofil hatte eine leere Weltliste und trat über die Lobby bei. Beide sahen Heddas abgeschlossenen Auftrag und die beiden Truhen samt Inhalt. Sie wählten die Holzhacke im Inventar, belegten damit Platz 9 und sprachen in Lindhain mit Hedda. An der Werkbank stand der erworbene Truhenbauplan zur Auswahl. Im Baumeister setzten beide auf dem Hof Weidenhang eine Planke an der Zelle `[-2, 20, -4]` und sicherten den Entwurf. Alle 29 Prüfpunkte bestanden. [Ausgangswelt und erwarteter Inhalt](../../../tests/fixtures/saves/lindhain-0.7.expect.json)

| Ansicht | Desktop mit Maus und Tastatur | Simuliertes Tablet mit Touch |
| --- | --- | --- |
| Startmenü und Weltliste | [Vorhandener Hof und Tastaturfokus](desktop-start.png) | [Einstieg im Gastprofil](tablet-start.png) |
| Spielansicht | [Aktive Holzhacke](desktop-partie.png) | [Schnellleiste und Touch-Steuerung](tablet-partie.png) |
| Inventar | [Werkzeugwahl](desktop-inventar.png) | [Angetippte Holzhacke](tablet-inventar.png) |
| Dorfgespräch | [Heddas Antwort](desktop-dorfgespraech.png) | [Gespräch nach dem Antippen](tablet-dorfgespraech.png) |
| Baumeister | [Planke per Rechtsklick](desktop-baumeister.png) | [Planke über „Setzen“](tablet-baumeister.png) |
| Weitere Ansichten | [Truhenbauplan an der Werkbank](desktop-werkbank.png) | [Figur und gewählte Kleidungsfarbe](tablet-figur.png) |

Die Bedienprüfung maß den Tastaturfokus mit einem drei Pixel breiten Rahmen. Die geprüften Ziele waren an ihrem Mittelpunkt erreichbar, mindestens 44 CSS-Pixel breit und hoch und zeigten ihre Beschriftungen vollständig. Der ausgewählte Werkzeugplatz trägt einen hellen und einen dunklen Rahmen. Beim Scrollen zu den Kleidungsfarben bleibt die Figur sichtbar.

Die Modulprüfung bestand mit 477 Fällen. Das Figurentor 1U bestand mit 130, die Hofbedienung 2U mit 154 Prüfpunkten. Die Wiederholung bestätigt die rote Warnfläche bei zwölf Prozent Energie. Installation, Offline-Start, schmale Weltliste, Gegenstandssymbole und Dorf-Dialog stehen in der ersten Regression. [Wiederholung](../../3i/2026-12-03-09/messwerte.json) · [Ursprünglicher Befund](../../3i/2026-12-03-08/BERICHT.md) · [Erste Figurenvorschau im Hochformat](../2026-12-03-02/BERICHT.md)

Das Tablet im Hochformat bestand denselben Rundgang mit 29 Prüfpunkten. Beim echten Store-Update von 0.7 auf 0.7.1 blieben alle 72 App-Dateien in beiden Profilen offline verfügbar. Der selbst bebaute Hof ließ sich nach dem Neustart gemeinsam weiterspielen. [Tablet-Hochformat](../2026-12-03-04/BERICHT.md) · [Update mit Offline-Neustart](../../3i-update/2026-12-03-06/BERICHT.md)

Als Nächstes folgt 4G mit Prolog, Altwald und Kapitelregeln. Der Versuch auf dem echten iPad Air gehört zur offenen Geräteprobe 0T.
