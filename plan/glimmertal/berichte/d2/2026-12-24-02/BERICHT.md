# D2 · Ton aus dem Worker · 24.12.2026

**Anlass.** Korrektur [D2](../../../korrekturen.md#d2) zu BILD-02 und BILD-08: Beim Betreten eines Gebiets stand das Bild zweimal über eine halbe Sekunde, und die Musikpuffer wuchsen ohne Grenze.

**Ergebnis.** Musik, Klänge und Stimmen entstehen in einem Worker. Auf dem Weg in den Stollen rechnet der Hauptfaden am Ton höchstens 1,5 ms am Stück statt 344 ms. Vertrag: [technik.md 11.6](../../../technik.md).

**Geprüfter Stand.** Zweig `glimmer/k18`, Aufruf aus dem Kopf von [`tests/browser/d2.mjs`](../../../tests/browser/d2.mjs), Port 8118, ohne Fenster und stumm. [protokoll.txt](protokoll.txt): 13 von 13, keine unerwarteten Konsolenmeldungen. „Vorher“ ist derselbe Messteil auf `7a0db567` ([Messwerte](../../d2-vorher/2026-12-24-01/messwerte.json)).

| Hauptfaden | vorher | nachher |
| --- | --- | --- |
| Last des Rechners durch andere Läufe (1 Minute) | 7,4 | 9,2 |
| Weg in den Stollen: Bildlücken über 40 ms | 48, 547, 523 ms | 49 ms |
| dabei am Stück am Ton gerechnet, zusammen | 344 ms, 1048 ms | 1,5 ms, 10 ms |
| erste Eingabe: Bildlücken über 40 ms | 45, 220, 66 ms | 45, 145 ms |
| dabei am Ton gerechnet, zusammen | 281 ms einschließlich Tongerät | 9 ms, dazu 141 ms Tongerät |

Die Lücke von 145 ms bei der ersten Eingabe ist `new AudioContext()`: Der Browser öffnet das Tongerät (141 ms laut Profil, einmalig). In Ruhe entstand ohne jeden Ton eine Lücke von 105 ms vorher und 108 ms nachher. Ein früherer Lauf bei Last 37,5 ergab im Stollen ebenfalls nur eine Lücke von 54 ms und 1,3 ms Tonrechnung am Stück.

- **Rundgang** durch alle zehn Musikorte in vier Jahreszeiten, echter Worker und echte Puffer: 626 Töne gerechnet, höchstens 32,0 MB belegt, 1440 Töne geplant, keiner zu spät. Ein neues Stück beginnt nach 60 bis 269 ms.
- **Ohne Worker** (Gastgerät): Musik und alle Klänge sind da, −41,2 dBFS vor der Stummschaltung.
- **Klang unverändert.** 143 Puffer (alle Klangfarben in vier Tonhöhen, alle Klänge) sind bei 48 kHz bitgleich. Flächen mit 24 kHz weichen im Pegel höchstens 0,17 dB ab, zwischen 60 Hz und 3 kHz höchstens 0,18 dB, soweit dort etwas klingt. Über 3 kHz sind sie bis 1,2 dB leiser, dort liegen sie mindestens 25 dB unter dem stärksten Bereich.
- **Im echten Rechenweg des Browsers** (`browser/7t`, OfflineAudioContext) haben alle zehn Stücke dieselbe Zahl Töne und Stimmen wie im Lauf vom 07.12. mit 48 kHz, Spitze und Effektivwert weichen höchstens 0,1 dB ab.

**Offen.** Hörprobe der Flächen: `node plan/glimmertal/korrekturen/proben/proben-d/hoerprobe.mjs` legt je Klangfarbe eine WAV-Datei mit 48 und 24 kHz im Wechsel ab, dazu den Donner. Gehört hat sie noch niemand.
