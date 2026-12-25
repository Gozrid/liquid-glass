# S7 · Update ganz oder gar nicht · 24.12.2026

**Anlass.** Korrektur [S7](../../../korrekturen.md#s7): Riss das Netz während eines Updates ab, lagen alte und neue Dateien gemischt im Bestand.

**Ergebnis.** Der Service Worker sammelt Kern und Apps vollständig in `fableos-next` und tauscht beide gemeinsam beim nächsten Seitenaufruf. Fehlt etwas, bleibt der alte Bestand, und die Suche meldet „nicht möglich“.

**Geprüfter Stand.** `954b68f1` gegen `2d88dda3` (`origin/main`, Store 1.0), [`tests/browser/3i-update.mjs`](../../../tests/browser/3i-update.mjs), Port 8205, stumm. [protokoll.txt](protokoll.txt): 50 von 50, davon 24 im Tauschteil, Konsole ohne Unerwartetes.

| Übergang vom ausgelieferten alten Worker | abweichende Dateien je Seitenaufruf |
| --- | --- |
| ohne Störung | 1, 0 |
| Netz weg nach 40 App-Dateien | 10, 9, 0 |

Die Installation startet nach beiden Übergängen, auch ohne Netz.

**Offen.** Safari auf iPad und iPhone, installiert vom echten Server.
