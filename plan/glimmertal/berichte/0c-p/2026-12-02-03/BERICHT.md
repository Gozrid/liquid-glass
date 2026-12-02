# 0C-P · Integrationslauf · 2026-12-02-03

**Anlass:** Lieferung 0C-P (Commit `d9c3a53`, [Übergabebericht](../2026-12-02-02/BERICHT.md)) in den Hauptstand zusammengeführt. **Geprüfter Stand:** Merge `e02cd93` plus `parts` im Katalog. **Ergebnis:** bestanden.

## Prüfung der Lieferung

- Der Commit ändert nur Dateien aus dem Schreibbereich: `save/db.js`, `save/drafts.js`, die eigenen Tests und Berichte.
- Diff gelesen. `tx` löst erst nach `complete` auf, jeder Abbruchweg verwirft die Transaktion, Schema-Schritte werden nur angehängt. Beide Module haben keine Importe.

## Wiederholung im Hauptstand

```sh
node --test plan/glimmertal/tests/unit/                                   # 14 von 14 (0a, 0c-p, 0e)
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0c-p.mjs   # 64 von 64, Konsole ohne Befund
```

[Protokoll](protokoll.txt). `unit/0a.test.mjs` bestätigt, dass `parts` wieder genau den ausgelieferten Dateien entspricht.

## Verbleibend

- Lauf mit dem echten `validatePlace` aus 0C-B. Erst danach wird 0C-P im Paketstand abgehakt.
- Anschluss in `session.js`: je Fenster ein `openDb()`, `db.close()` beim Schließen, Hinweis bei `onVersionChange`. Gehört zu 0E.
- Vertragswunsch übernommen: technik.md 8.8 nennt jetzt die Form von `t`, die Option `durability` und die Rückgaben von `putDraft`, `listDrafts` und `deleteDraft`.
