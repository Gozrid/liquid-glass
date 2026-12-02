# 1I · Lieferung 1W zusammengeführt · 2026-12-02-04

**Anlass:** Lieferung 1W (Lichtausbreitung) prüfen und in den Hauptstand nehmen. **Ergebnis:** bestanden, zusammengeführt.

Geprüfte Lieferung: Commit `86ad11b` auf `glimmer/1w` (Basis `632239e`), [Bericht des Pakets](../../1w/2026-12-02-01/BERICHT.md). Integrationsadresse `http://127.0.0.1:8000`.

## Prüfung der Lieferung

- Geändert sind `world/chunks.js` und neu `world/light.js`, dazu Prüfung, Testhöhle und Bericht.
- Jedes Lichtfeld entsteht neu aus den Blöcken im Umkreis von 14 Schritten und den Spaltenhöhen, nie aus früheren Feldern. Ladereihenfolge, Verdrängung und Reihenfolge der Änderungen ändern es deshalb nicht. `unit/1w.test.mjs` vergleicht die Reihenfolgen.
- Zwei Erwartungen in `unit/0b-w.test.mjs` sind angepasst, beide folgen aus technik.md 9.3: Himmelslicht fällt seitlich unter einen einzelnen Stein (14 statt 0), und unter der Weltgrenze liegt Luft mit Himmelslicht 15.
- Messwerte des Pakets: alle 576 Felder der Hofwelt in rund 50 ms (Zielwert 1,2 s), eine Blockänderung samt neuer Felder höchstens 11,5 ms (Zielwert 30 ms).

## Mit den echten Nachbarn

Der Probestollen der ausgelieferten Welt liegt jetzt im echten Licht. Neue Prüfung in `unit/1i-basis.test.mjs`:

| Stelle | Himmelslicht / lokales Licht |
| --- | --- |
| vor dem Tor, obere Stufen | 15 / 0 |
| untere Stufen | 13, 11, 9, 7 |
| Absatz | 6 / 0 |
| Südgang ab z 8, Biegung, Westgang, Nische | 0 / 0 |
| Laterne im Westgang bei x 17: Zellen beidseits der Teilstückgrenze | 0 / 11 und 0 / 12 |
| dieselbe Laterne an der Biegung, acht Zellen entfernt | 0 / 6 |

Setzen und Entfernen der Laterne melden dieselben vier Teilstücke, darunter beide Seiten der Grenze bei x 16. Die Änderung dauert rund 5 ms.

## Zusammenführung

`parts` nennt jetzt `glimmer/world/light.js` (40 Dateien). Die Darstellung der Phase 0 zeichnet schon mit den neuen Lichtfeldern. Tag und Nacht, Punktlichter und die Lichtprobe folgen mit 1R und 1I.

## Hinweise des Pakets

- Unterhalb von y 0 liegt nach 9.3 Luft mit Himmelslicht 15. Eine Höhle bis zur untersten Lage bekäme Licht von unten. Der Probestollen liegt bei y 13 bis 19 im Fels und ist nicht betroffen. Orte der späteren Phasen brauchen einen Felsboden.
- Eine Fläche liest ihr Licht aus der Zelle davor: Die Flächen einer Laterne zeigen etwa 13. Soll der Block selbst voll leuchten, zieht die Darstellung `BlockDef.light` heran (1R).
- Das Verzeichnis der Lichtquellen kennt Orte und Änderungen. Ein späterer Generator mit leuchtenden Blöcken muss sie dort eintragen.
- `applyChanges` meldet für eine Änderung ohne Wirkung keine Teilstücke.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                          # 145 von 145
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0b-r.mjs    # 36 von 36, Lauf 0b-r/2026-12-02-05
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs      # 75 von 75, Lauf 0e/2026-12-02-10
```

Bestanden. Die reinen Prüfungen enthalten die 16 aus `unit/1w.test.mjs` und die neue Lichtprüfung im Probestollen. Protokolle: [Darstellung](../../0b-r/2026-12-02-05/protokoll.txt), [Koop über den Store](../../0e/2026-12-02-10/protokoll.txt). Die Bilder dieser Wiederholungen sind nicht abgelegt.

## Offen

- Lichtprobe mit Nacht, Punktlichtern und Laterne in der Hand: nach 1R in 1I.
