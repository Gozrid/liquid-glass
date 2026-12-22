# Vollbild · 22.12.2026

**Anlass.** Der Nutzer wünscht sich einen Vollbildmodus. Bis 1.0 lief Glimmertal nur im Fenster, auch vergrößert blieben Menüleiste, Dock und Titelleiste sichtbar.

**Ergebnis.** Die App-Fläche `.glim` geht als Ganzes ins Vollbild (`ui/fullscreen.js`). Wege: Knopf im Startmenü, Eintrag im Spielmenü (Esc, bei Touch die Menüfläche) und „Spiel“ → „Vollbild“ in der Menüleiste, damit auch im Baumeister. Vertrag: [technik.md 16.14](../../../technik.md#1614--vollbild-fassung-101). Store-Fassung 1.0.1, Protokoll und Spielstände unverändert.

**Geprüfter Stand.** Zweig `glimmer/vollbild`, Aufruf aus dem Kopf von [`tests/browser/vollbild.mjs`](../../../tests/browser/vollbild.mjs), Port 8045, ohne Fenster und stumm. Umgebung und Ausgabe: [protokoll.txt](protokoll.txt), 27 von 27, keine unerwarteten Konsolenmeldungen.

| Bild | Inhalt |
| --- | --- |
| [Startmenü](1-startmenue-vollbild.jpg) | Knopf „Vollbild beenden“ neben „Welt aus Datei laden“ |
| [Baumeister](2-baumeister-vollbild.jpg) · [Suche](2-suche.jpg) | über die Menüleiste eingeschaltet; ein Systemkürzel beendet das Vollbild |
| [Spielmenü](3-spielmenue.jpg) · [Partie](3-partie-vollbild.jpg) · [Inventar](3-inventar-vollbild.jpg) | zwei verbundene Profile |
| [Touch](4-touch-vollbild.jpg) | 1180 × 820, simuliert |

**Gefunden und behoben.** Chromium verweigert Flächen außerhalb des Vollbilds den Fokus. Die Suche von fableOS (Strg/Cmd+K) öffnete sich deshalb unsichtbar hinter dem Spiel. Jetzt beenden Systemkürzel das Vollbild. Das Suchfeld braucht danach einen Klick.

**Weitere Prüfungen auf demselben Zweig.** Alle fehlerfrei: 769 reine Prüfungen (vor der Änderung an den Systemkürzeln), dazu die Tore `0b-u` 75, `1i-start` 28, `1k-u` 104, `1u` 130, `3ui` 29 und `1i-abnahme` 92. Die übrigen Tore der Prüfreihe liefen nicht. In `1k`, `2i-hof`, `4i`, `5i`, `6i` und `7a` ist nur die erwartete Fassung auf 1.0.1 gesetzt.

**Offen.**

- Der Druck auf Esc in einem echten Browserfenster. Playwright reicht die Taste am Browser vorbei an die Seite. Geprüft ist, dass das Spiel die Tastatursperre anfordert und löst. Dass Chrome und Edge erst nach langem Druck beenden, ist nicht geprüft.
- Safari auf dem iPad und Firefox. Beides gehört zur Geräteabnahme.
