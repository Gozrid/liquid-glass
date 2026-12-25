# k04 · Spielmenü beim Sichern und Abspann · 25.12.2026

**Anlass.** Zweite Prüfung von PR 14: Konflikte mit k02, dazu die Hinweise zu Sichern, Abspann und Fokus nach einer Szene ([B5](../../../korrekturen.md#b5), [B20](../../../korrekturen.md#b20), [B8](../../../korrekturen.md#b8)).

**Ergebnis.** Sichert die andere, [bleibt das Spielmenü der Gastgeberin offen](sichern-menue-offen.jpg) und bedienbar, auch mit Esc. Bei Pause, Verbindungsende und Verlassen geht es zu, danach läuft die Figur und Esc öffnet es wieder. Der [Abspann schließt ein offenes Menü](abspann-nach-menue.jpg). Nach einer Szene ohne Menü liegt der Fokus auf der Spielfläche.

**Geprüfter Stand.** [`k04-partie.mjs`](../../../tests/browser/k04-partie.mjs), zwei Profile mit echter Verbindung, Port 8104, ohne Fenster und stumm:

| Stand | Teile | Ergebnis |
| --- | --- | --- |
| `59ad00d7`, vor dem Merge von k18 | alle, auch B2 und Gegenprobe | 93 von 93 ([protokoll.txt](protokoll.txt), [messwerte.json](messwerte.json)) |
| `3091ea1b`, nach dem Merge von k18 | sichern | 13 von 13 ([protokoll-sichern.txt](protokoll-sichern.txt)) |
| `3091ea1b`, nach dem Merge von k18 | b20, b5, szene, abspann | 60 von 60 ([protokoll-uebrige.txt](protokoll-uebrige.txt)) |

Der erste Lauf meldete zusätzlich zwei unerwartete Konsolenmeldungen. Sie stammen von den zwei Sicherungen, die der Teil „sichern“ selbst abbricht. Er zählt sie seither ausdrücklich.

**Grenzen.** Der Speicher der anderen antwortet in der Prüfung künstlich spät, damit das Sichern lang genug dauert. Die verdeckte Seite ist nachgestellt.
