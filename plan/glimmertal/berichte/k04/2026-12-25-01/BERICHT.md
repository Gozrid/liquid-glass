# k04 · Spielmenü und Szenen · 25.12.2026

**Anlass.** Mangel 1 der ersten Prüfung von PR 14 zu [B5](../../../korrekturen.md#b5) und [B20](../../../korrekturen.md#b20): Begann eine Szene bei offenem Spielmenü, gingen Tasten und Fokus an die Szene dahinter.

**Ergebnis.** Beginnt eine Szene, [geht das Menü zu](szene-nach-menue-b.jpg) und der Fokus liegt auf der Szene. Wird das Menü [über einer laufenden Szene](menue-ueber-szene-b.jpg) geöffnet, behält es Tasten und Fokus, auch wenn dahinter eine Entscheidung erscheint oder die Szene endet. Danach ist die Szene oder das Spiel wieder bedienbar.

**Geprüfter Stand.** Commit `edf16028`, Port 8104, zwei Profile mit echter Verbindung, ohne Fenster und stumm: [`k04-partie.mjs`](../../../tests/browser/k04-partie.mjs) 76 von 76, davon 26 im neuen Teil „szene“ ([protokoll.txt](protokoll.txt), [messwerte.json](messwerte.json)). Er prüft Gastgeberin und Gast, je im Fenster und im Vollbild. Ohne die Korrektur schlägt er am ersten Fall fehl.

**Grenzen.** Die Szenen stammen aus [`probe.js`](../../../tests/szenen/probe.js) und starten über den Prüfhaken. Eine Rückfrage gibt es im Spielmenü nicht. Geprüft ist stattdessen das Menü, das nach einem Druck auf die Lautstärke neu entsteht.
