# 1I · Verträge und gemeinsame Bausteine der Phase 1 · 2026-12-02-01

**Anlass:** Phase 1 vergeben. Vorher legt die Integration die Verträge fest und nimmt die Bausteine in den Basis-Commit, die mehrere Pakete gleichzeitig brauchen. **Ergebnis:** bestanden, Phase 1 ist vergeben.

Geprüfter Stand: Hauptstand nach `2f1bd2b` mit den Änderungen dieses Commits. Integrationsadresse `http://127.0.0.1:8000`.

## Was der Basis-Commit enthält

| Baustein | Datei | Wer ihn braucht |
| --- | --- | --- |
| Verträge der Phase 1 | [technik.md, Abschnitt 9](../../../technik.md) | alle |
| Aussehen der Figuren als Auswahltabellen | `content/looks.js` | R, U, S |
| Gestentabelle mit `gestureActive` | `content/gestures.js` | R, U, S |
| Leuchten je Block (`light`), `block.lantern` | `content/blocks.js`, [blocks-v1.json](../../../tests/fixtures/blocks-v1.json) | W, R, U, S |
| Deltas rein nachspielen: `applyDelta`, `applyDeltas` | `state.js` | P, N |
| Weltanlage mit Name, Leiste, Aussehen, Startzeit | `state.js` (`newWorld`, `worldName`) | I |
| Speicherersatz mit der Schnittstelle des Weltspeichers | [memory-store.mjs](../../../tests/fixtures/memory-store.mjs) | N |
| Prüfreihe des Speichervertrags, neun Fälle | [store-contract.mjs](../../../tests/fixtures/store-contract.mjs) | P, N |

`parts` enthält jetzt `content/looks.js` und `content/gestures.js` (36 Dateien). Die Store-Fassung bleibt 0.3, für Spielerinnen ändert sich nur die Laterne in der Palette des Baumeisters.

## Entscheidungen

- **Weltformat bleibt 1.** Welten der Phase 0 wurden nie dauerhaft gespeichert. Alles Neue liegt in `records`, die Felder des Zwischenstands bleiben.
- **Abstammung über das Journal.** Zwei Geräte legen ihre Schnappschüsse an verschiedenen Revisionen an. Deshalb belegt der Speicher mit `hashAt(rev)` den Fingerabdruck seines Verlaufs an jeder Revision der letzten 2000. Die Vorgängerliste allein würde nach einer Unterbrechung fälschlich zwei auseinandergelaufene Stände melden.
- **Gesten sind Aktionen.** Sie laufen über den zuverlässigen Kanal und stehen im Stand. So sehen beide dasselbe, auch „Schau hier!“ und das gemeinsame Umarmen.
- **Laterne in der Hand ist ein Punktlicht.** Wände verdecken es nicht. Gesetzte Laternen breiten ihr Licht in der Blockwelt aus und werfen Schatten.
- **Der Spieltag dauert 14 Minuten** (16 800 Schritte). Der Wert steht in `sim/clock.js` und lässt sich am ersten Spielabend anpassen.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                          # 116 von 116
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0c-b.mjs    # 84 von 84, Lauf 0c-b/2026-12-02-05
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0b-r.mjs    # 36 von 36, Lauf 0b-r/2026-12-02-04
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs      # 75 von 75, Lauf 0e/2026-12-02-07
```

Protokolle: [reine Prüfungen](unit-protokoll.txt), [Editor](../../0c-b/2026-12-02-05/protokoll.txt), [Darstellung](../../0b-r/2026-12-02-04/protokoll.txt), [Koop über den Store](../../0e/2026-12-02-07/protokoll.txt). Die Bilder dieser Wiederholungen sind nicht abgelegt, sie gleichen denen der Abnahme von 0E.

Der erste Editorlauf fiel in einer Prüfung: sie erwartete genau drei Blöcke in der Palette. Mit der Laterne sind es vier. Die Erwartung in `browser/0c-b.mjs` ist angepasst, der Lauf danach bestanden.

## Vergeben

| Paket | Arbeitskopie | Port |
| --- | --- | --- |
| 1P · Welt dauerhaft speichern | `plan/glimmertal/.lokal/worktrees/1p/` | 8001 |
| 1N · Dauerhafte Wiederaufnahme | `…/1n/` | 8002 |
| 1W · Lichtausbreitung | `…/1w/` | 8003 |
| 1R · Grafik und Kameras | `…/1r/` | 8004 |
| 1U · Figuren und Oberfläche | `…/1u/` | 8005 |
| 1S · Zeit und Spielzustand | `…/1s/` | 8006 |

## Offen

- 1B folgt auf 1P.
- Der Probestollen der ausgelieferten Welt entsteht in 1I. Bis dahin prüft W mit einer Testhöhle aus den Prüfdaten.
- `VERSIONS.protocol` wird beim Zusammenführen von 1N auf 2 gehoben.
