# 0E · Entwurf und Ablage · Integrationslauf · 2026-12-02-01

**Anlass:** Lieferung 0C-B Stufe 1 (Commit `e704b76`, [Übergabebericht](../../0c-b/2026-12-02-01/BERICHT.md)) in den Hauptstand zusammengeführt (Merge `269c3ba`). Zugleich der noch offene Lauf der Editorablage 0C-P mit der echten Ortsprüfung. **Ergebnis:** bestanden, 19 von 19.

## Prüfung der Lieferung

- Der Commit ändert nur Dateien aus dem Schreibbereich von B: `place-format.js`, `builder/draft.js`, `content/places/weidenhang.js`, den eigenen Test und Bericht.
- `place-format.js` importiert nur `versions.js`. `builder/draft.js` und der Hof laden in Node ohne DOM.
- `parts` im Katalog um die drei Dateien ergänzt. `unit/0a.test.mjs` bestätigt den Abgleich mit den ausgelieferten Dateien.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                          # 26 von 26 (0a, 0c-b, 0c-p, 0e)
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e-ablage.mjs   # 19 von 19
```

[Protokoll](ablage-protokoll.txt). Die Testseite `browser/pages/0e-ablage.html` lädt `save/db.js`, `save/drafts.js`, `place-format.js`, `builder/draft.js` und den Hof Weidenhang ohne Ersatzmodule.

| Schritt | Ergebnis |
| --- | --- |
| Weidenhang sichern und laden | gleich der geprüften Form, 680 Zellen, fünf Anker |
| Normalisierung wiederholen | unverändert, die Ablage kann beim Laden erneut prüfen |
| Hofweg um einen Block versetzen | zwei Zellen geändert, Zurücknehmen und Wiederholen stimmen, `dirty` fällt nach `markSaved()` |
| Profil schließen und neu öffnen | Entwurf gleich, Weg an der versetzten Stelle |
| Unbekannte Blockkennung | Import nennt `block.glimmerstein`, `putDraft` meldet `invalid_place`, der alte Entwurf bleibt ladbar |
| Export aus A, Import in B | derselbe Bauplan, Anker `door` gleich, 154 ausdrückliche Luftzellen erhalten |

## Befund

- Drei Konsolenmeldungen „404“. Die Testseite fragt `content/blocks.js` an, das mit 0B-W kommt, und nimmt bis dahin die Testpalette `fixtures/blocks-v1.json`. Der Lauf wird nach der Zusammenführung von 0B-W mit `createBlocks()` wiederholt.

## Übernommen

- technik.md 8.8 nennt jetzt `createDraft(place, blocks?)`, die Ergebnisform von `apply`/`undo`/`redo`, `dirty` und `markSaved()`, die Hülle der Exportdatei, die Ankerkonvention mit `ANCHOR_KINDS` und `WEIDENHANG_ORIGIN`.
- Die Wünsche an R (Ankeranzeige) und U (Zurücknehmen, Wiederholen, Bauart wechseln, senkrechte Achse) stehen dort als offen für Stufe 2.
- Protokolle nennen die Arbeitskopie ab jetzt mit `~` statt mit dem Heimatordner (`WHERE` in `lib.mjs`). Die bisherigen Protokolle sind entsprechend bereinigt.

## Verbleibend

- Oberfläche des Editors mit Palette, Rundgang, Sichern und Testwelt: 0C-B Stufe 2.
- Anschluss der Ablage in `session.js`: 0E.
