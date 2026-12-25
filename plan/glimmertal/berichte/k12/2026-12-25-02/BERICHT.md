# k12 · Richtung, Friedlich, Folgejahr (G13, B13, B19, G12)

Anlass: Paket k12 der [Korrekturen](../../../korrekturen.md). Lauf von `tests/browser/k12.mjs` mit zwei Profilen am Stand `4021d3d8`. Danach kam vom Ziel nur eine Änderung an der Auftrags-README dazu.

Ergebnis: **31 von 31 bestanden**, Konsole ohne Unerwartetes. Einzelwerte im [Protokoll](protokoll.txt).

- **G13:** In drei Spielständen mit ausgewichenem Bauplatz und beim Start der drei Kapitel nennen Schrittanzeige, Legende und Kartenbild dieselbe Richtung. Beim Laufen 10 Wechsel in 6 s, kleinster Abstand 500 ms. ([Bild](schritt-tablet.jpg))
- **B13:** Kompass mit acht Richtungen, eigener Pfeil dreht mit, jeder Ort trägt Richtung und Koordinaten. ([Computer](osten-karte-computer.jpg), [Tablet](osten-karte-tablet.jpg))
- **B19:** Schalter wechselt auf beiden Geräten, alle Erklärsätze stehen sichtbar da. ([Friedlich](friedlich-handy.jpg), [Dorf](dorf-bewohner-handy.jpg))
- **G12:** Übersicht der zwölf Geschichten, offene oben. ([Bild](dorf-handy.jpg))

G20 ist reiner Text und in `tests/unit/k12.test.mjs` geprüft.

Grenze: Es sind Browserprofile, keine echten Geräte. Die Geräteprobe 0T steht aus.
