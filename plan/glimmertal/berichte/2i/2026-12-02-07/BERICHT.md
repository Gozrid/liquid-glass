# Glimmertal 0.6 · Lokale Abnahme des Hofs

Geprüfter Produktstand auf `main` ist der Merge `9e950f7` vom 02.12.2026. Die App verwendet Protokoll 4 und Inhaltsstand 2. Zwei getrennte Chromium-Profile installieren das Spiel über fableOS, tauschen Einladung und Antwort über die Lobby aus und führen ihren eigenen lokalen Speicher. Beim Offline-Test beendet das Prüfprogramm den HTTP-Server.

**Ergebnis auf Port 8000.** 452 von 452 Node-Prüfungen und alle 29 Browsertore mit 1.813 Prüfpunkten bestanden. Für die Lichtprobe und den Hoflauf zählen die bestandenen Wiederholungen. Der abschließende Hoflauf umfasst 187 Prüfpunkte. [Hofprotokoll](../2026-12-02-10/2i-hof.txt) · [Bild aus dem zweiten Frühling](../../2i-hof/2026-12-02-05/13-jahreszeit-57.jpg)

## Spielen und Speichern

- Im Jahreslauf bewirtschaften beide Figuren den Hof bis zum zweiten Frühling. Die reine Simulation prüft alle 16 Pflanzen, vier Tierarten, Honig, die Handwerksstationen und vier identische Jahresenden. Speichern und Laden in der Jahresmitte sowie ein Wechsel der Gastgeberin lassen den Fingerabdruck unverändert. [Jahresprüfung](../../2i-jahr/2026-12-02-01/BERICHT.md)
- Im Browser bestellen beide über dieselbe Versandkiste, bewässern und ernten Möhren, kochen Suppe, halten ein Huhn und rechnen verkaufte Ware genau einmal ab. Der Durchlauf wechselt die Jahreszeiten, lässt beide Profile neu beitreten und öffnet eine ältere Welt. [Paketbericht mit Bildschirmfotos](../../2i-hof/2026-12-02-01/BERICHT.md)
- Der Bach erreicht im gegrabenen Auslauf die Zelle `(-17,18,8)`. Zwei ausgegrabene Zellen dahinter bleiben trocken. Verschließen, erneutes Öffnen und der Gastgeberwechsel am nächsten Tag ergeben auf beiden Profilen wieder den erwarteten Wasserstand. [Wasserprobe mit Grabenplan](../../2i-wasser/2026-12-02-01/BERICHT.md)
- 70 Gegenstandssymbole erscheinen in Schnellleiste, Inventar, Tafeln und Morgenkarte. Hacke, Kanne und Saat unterscheiden sich schon in der kleinen Leiste. [Übersicht und Bildschirmgrößen](../../2u-symbole/2026-12-02-01/BERICHT.md)

## Korrekturen

Der Steinbruch reicht für Herd, Fass und Hacke. Nasse Felder zeigen ihren Zustand auch bei Regen, und der Gießhinweis erscheint nur auf trockenem Acker. Die Aktionsart im Live-Protokoll macht Herstell- und Ernteklänge für die andere Figur eindeutig. Die Ablage- und Baumeisterprüfungen berücksichtigen die zehn Anker neuer Höfe und den nachgetragenen Bach in alten Welten. [Befunde und Wiederholungen auf Port 8011](../2026-12-02-01/BERICHT.md)

Auf Port 8000 fiel ein wetterabhängiger Prüffehler auf. Die Lichtprobe verglich den Himmel der dritten Nacht mit dem Grenzwert für klare Sicht. Im Nebel maß sie 21 Sternpixel. Sie sucht jetzt für jeden Vergleich einen klaren Spieltag anhand des tatsächlichen Weltstartwerts. Der Grenzwert für Sternpixel bleibt bestehen. [Foto mit Nebelanzeige](../../1i-licht/2026-12-02-06/1-nachtweg-p3-ich.jpg) · [erster Lauf](1i-licht.txt) · [Wiederholung, 79 Prüfpunkte](../2026-12-02-08/1i-licht.txt)

Im Zweiprofiltest zum Schlafen war die Anzeige beim Gast bereits sichtbar, während die Gastgeberin den nächsten Bildaufbau noch vor sich hatte. Beide Figuren schliefen und wachten korrekt auf. Der Test wartet jetzt vor dem Auslesen auf beide sichtbaren Anzeigen und prüft anschließend deren Text und Datenmerkmale. [Erster Hoflauf](2i-hof.txt)

In der ersten Wiederholung erreichte das Huhn einen anderen Punkt seiner Weide. Vom festen Standort der Prüffigur traf der Blickstrahl den Trog. Der Prüfspieler läuft jetzt auf der Seite des Huhns am Trog entlang und prüft die Sicht vor dem Streicheln oder Einsammeln. [Lauf mit verdecktem Huhn](../2026-12-02-09/2i-hof.txt)

## Wiederholen

Voraussetzungen und Prüfumgebung stehen in der [Startanleitung](../../../tests/README.md). Vom Wurzelverzeichnis aus einen lokalen Server starten und der Prüfung eine neue Laufkennung geben.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
# In einem zweiten Terminal
GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/phase2-pruefen.py JJJJ-MM-TT-NN
```

Der [Laufdatensatz](messwerte.json) enthält Git-Stand, System, Node-Version, Einzelaufrufe, Laufzeiten und Exitcodes. Die Prüfläufe sind stumm. Der Spielabend mit den Spielerinnen sowie der Gerätetermin mit iPad und zwei Internetanschlüssen bleiben offen.

## Einzelprüfungen im Hauptstand

| Prüfung | Bestanden | Protokoll |
| --- | ---: | --- |
| `unit` | 452 | [Lauf](unit.txt) |
| `0e` | 76 | [Lauf](0e.txt) |
| `1i-abnahme` | 92 | [Lauf](1i-abnahme.txt) |
| `1k` | 82 | [Lauf](1k.txt) |
| `0a` | 17 | [Lauf](0a.txt) |
| `0b-r` | 36 | [Lauf](0b-r.txt) |
| `0b-u` | 75 | [Lauf](0b-u.txt) |
| `0c-b` | 84 | [Lauf](0c-b.txt) |
| `0c-p` | 64 | [Lauf](0c-p.txt) |
| `0d-n` | 54 | [Lauf](0d-n.txt) |
| `0e-ablage` | 19 | [Lauf](0e-ablage.txt) |
| `0e-offline` | 13 | [Lauf](0e-offline.txt) |
| `1b` | 43 | [Lauf](1b.txt) |
| `1i-start` | 28 | [Lauf](1i-start.txt) |
| `1i-licht` | 79 | [Lauf](../2026-12-02-08/1i-licht.txt) |
| `1i-sicherung` | 67 | [Lauf](1i-sicherung.txt) |
| `1k-r` | 30 | [Lauf](1k-r.txt) |
| `1k-u` | 104 | [Lauf](1k-u.txt) |
| `1n` | 27 | [Lauf](1n.txt) |
| `1n-idb` | 27 | [Lauf](1n-idb.txt) |
| `1p` | 58 | [Lauf](1p.txt) |
| `1r` | 33 | [Lauf](1r.txt) |
| `1u` | 130 | [Lauf](1u.txt) |
| `2b` | 86 | [Lauf](2b.txt) |
| `2r` | 39 | [Lauf](2r.txt) |
| `2t` | 48 | [Lauf](2t.txt) |
| `2u` | 154 | [Lauf](2u.txt) |
| `2u-symbole` | 25 | [Lauf](2u-symbole.txt) |
| `2i-wasser` | 36 | [Lauf](2i-wasser.txt) |
| `2i-hof` | 187 | [Lauf](../2026-12-02-10/2i-hof.txt) |
