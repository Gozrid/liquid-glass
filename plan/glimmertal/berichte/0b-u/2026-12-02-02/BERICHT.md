# 0B-U · Integrationslauf · 2026-12-02-02

**Anlass:** Lieferung 0B-U (Commit `6d60bf2`, [Übergabebericht](../2026-12-02-01/BERICHT.md)) in den Hauptstand zusammengeführt. **Ergebnis:** bestanden, 75 von 75, Konsole ohne Befund.

## Prüfung der Lieferung

- Der Commit ändert nur Dateien aus dem Schreibbereich von U: `ui/input.js`, `ui/hud.js`, den eigenen Test mit Testseite und den Bericht.
- Produktionscode gelesen. Beide Module importieren nur `core/util.js` und `os/kit.js`. `dispose()` entfernt Lauscher, Beobachter, Zeitgeber und Elemente und gibt den Zeiger frei.
- `parts` im Katalog um `glimmer/ui/input.js` und `glimmer/ui/hud.js` ergänzt.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                        # 65 von 65
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0b-u.mjs  # 75 von 75
```

[Protokoll](protokoll.txt). Der Lauf prüft Maus, Tastatur und Touch auf der Testseite und den Fokuswechsel im echten fableOS-Fenster.

## Übernommen

- technik.md 8.6 nennt die Optionen von `attachInput`, die Zusätze an `dispose`, `onSlot`, die Form des Ziels, `targetMarks`, `reasonText`, `REASONS` und `KEYS`, dazu die Festlegungen zu Menü, Platzwahl und Ebenen.

## Verbleibend

- Zielanzeige mit der echten Welt und dem `raycast` aus 0B-W: 0E, Teilschritt „Hof begehen und bauen“.
- Wünsche von B für den Editor (`onAction('undo' | 'redo' | 'mode')`, senkrechte Achse): mit der Vergabe von 0C-B Stufe 2.
- iPad-Safari mit Lupe, Doppeltipp, mehreren Fingern und Knopfgrößen: 0T.
