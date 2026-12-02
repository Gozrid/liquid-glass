# 0C-B · Baumeister · Stufe 2 · Integrationslauf · 2026-12-02-03

**Anlass:** Lieferung 0C-B Stufe 2 (Commit `93cae1a`, [Übergabebericht](../2026-12-02-02/BERICHT.md)) in den Hauptstand zusammengeführt (Merge `98e40c6`) und an die Sitzung angeschlossen. **Ergebnis:** bestanden.

## Prüfung der Lieferung

- Der Commit ändert `builder/editor.js` (neu) und die vier vorab freigegebenen Stellen in fremden Dateien: Ankermarken in `render/actors.js`, Kopfkommentar in `render/renderer.js`, `count: null` in `ui/hud.js`, Option `editor` in `ui/input.js`. Dazu eigene Tests und der Bericht.
- Produktionscode gelesen. Ohne die Option `editor` verhält sich die Eingabe wie vorher, die Regression 0B-U bestätigt das. Der Editor importiert nur ausgelieferte Module und kennt weder Sitzung noch Netz.
- `parts` um `glimmer/builder/editor.js` ergänzt, Store-Fassung 0.3.

## Lauf im Hauptstand

```sh
node --test plan/glimmertal/tests/unit/                                          # 100 von 100
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0c-b.mjs    # 84 von 84
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0b-u.mjs    # 75 von 75
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0b-r.mjs    # 36 von 36
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0a.mjs      # 17 von 17
```

Alle Läufe ohne Konsolenbefund. Protokolle: [Editor](protokoll.txt), [Bedienung](../../0b-u/2026-12-02-03/protokoll.txt), [Darstellung](../../0b-r/2026-12-02-03/protokoll.txt), [Store-Einstieg](../../0a/2026-12-02-05/protokoll.txt). Die Bilder dieser Wiederholungen liegen in den Übergaben der Pakete und sind hier nicht doppelt abgelegt.

Der Weg über den Store mit zwei Profilen steht im Lauf [0e/2026-12-02-05](../../0e/2026-12-02-05/BERICHT.md).

## Anschluss in `session.js`

- Zustand `builder`: „Baumeister“ im Startmenü öffnet die Datenbank einmal je Fenster, legt die Ablage an und hängt den Editor in die Ebene der Partie. `features.build` ist an.
- Die Sitzung räumt den Editor ab: bei „Menü“, bei „Testwelt“ und beim Schließen des Fensters. Die Datenbank schließt mit dem Fenster.
- „Testwelt“ öffnet eine neue Welt mit dem Entwurf anstelle des mitgelieferten Hofs und führt in die Lobby. Editor und Testwelt verwenden denselben festen Startwert, die Landschaft ist dieselbe.
- Ohne erreichbaren Speicher zeigt die Sitzung eine Meldung statt des Editors.

## Übernommen in technik.md

- 8.5: Ankermarken in `marks`, `ANCHOR_COLORS`.
- 8.6: Option `editor`, `EDITOR_KEYS`, Touch-Flächen des Editors, `count: null` im HUD.
- 8.8: Korrektur der Reihenfolge `placeToWorld(origin, pos)` und `worldToPlace(origin, pos)`.
- 8.9: Kennungen von Fläche und Leiste, Maße, „ein Schritt“ bei Zurücksetzen und Import, Aufgaben der Sitzung, gemeinsamer Startwert.

## Offen

- Beim Schließen des Fensters mit ungesicherten Änderungen fragt noch niemand nach. Dafür bräuchte die Sitzung `dirty()` vom Editor und fableOS eine Rückfrage beim Schließen.
- Der Export lädt eine Datei aufs Gerät. Ob er zusätzlich ins Dateisystem von fableOS schreiben soll, ist offen.
- Rechteckige Auswahl, Versetzen ganzer Gebäude und ein Werkzeug „Ersetzen“ folgen mit 2B.
