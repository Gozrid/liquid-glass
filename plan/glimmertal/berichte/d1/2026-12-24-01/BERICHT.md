# D1 · Ton nach Unterbrechungen · 24.12.2026

**Anlass.** Korrektur [D1](../../../korrekturen.md#d1) zu BILD-01 und BILD-10: Nach Anruf oder Bildschirmsperre blieb der Ton stumm, in Pause und Hintergrund spielte die Musik weiter.

**Ergebnis.** `audio/context.js` besitzt den einen Audiokontext, legt ihn bei der ersten Eingabe an und holt ihn nach jeder Unterbrechung zurück. Unsichtbar steht er. In der Pause blendet `music.hush` die Musik aus, Regen und Wasser enden. Vertrag: [technik.md 11.6](../../../technik.md).

**Geprüfter Stand.** Zweig `glimmer/k06`, Aufruf aus dem Kopf von [`tests/browser/d1.mjs`](../../../tests/browser/d1.mjs), Port 8106, ohne Fenster und stumm. [protokoll.txt](protokoll.txt): 28 von 28, keine unerwarteten Konsolenmeldungen. Hier liegt der Lauf nach dem Zusammenführen mit `glimmer/korrekturen`.

| Pegel vor der Stummschaltung ([messwerte.json](messwerte.json)) | dBFS |
| --- | --- |
| Regentag am Bach, es wird gespielt | −29,5 |
| angehalten mit `keep` (gemeinsames Sichern) | −28,4 |
| Pause | still |
| danach | −29,4 |
| [Verbindung verloren](pause.jpg) | still |
| neu verbunden | −28,8 |

**Nachgestellt, nicht echt.** Die unsichtbare Seite (`document.hidden` und `visibilitychange` setzt die Prüfung) und das abgelehnte `resume()`. Den iOS-Zustand `interrupted` prüft nur der Ersatzkontext in `unit/d1`.

**Offen.** Geräteprobe auf iPad und Handy: Anruf annehmen und beenden, Bildschirm sperren und entsperren, jeweils danach Ton, das Gespräch bleibt durchgehend hörbar. Dabei zeigt sich auch, ob `audioSession.type = 'ambient'` bleiben kann.
