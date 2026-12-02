# 0B-R · Integrationslauf · 2026-12-02-02

**Anlass:** Lieferung 0B-R (Commit `be751aa`, [Übergabebericht](../2026-12-02-01/BERICHT.md), Merge `d344bc5`) in den Hauptstand zusammengeführt. **Ergebnis:** bestanden, 36 von 36 im Browser, Konsole ohne Befund.

## Prüfung der Lieferung

- Der Commit ändert nur Dateien aus dem Schreibbereich von R: `render/*`, die eigenen Tests mit Testseite und den Bericht.
- Produktionscode gelesen. `render/mesh.js` und `render/camera.js` sind rein und laden in Node. Der Worker importiert nur `mesh.js` und wird über `new URL('./mesh-worker.js', import.meta.url)` als Modul gestartet.
- `parts` im Katalog um die sechs Dateien ergänzt.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                        # 79 von 79
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0b-r.mjs  # 36 von 36
```

[Protokoll](protokoll.txt) · [Messwerte](messwerte.json) · [Randszene](1-randszene.png) · [Reihenfolge](2-reihenfolge-gras.png)

**Randtest mit der echten Welt.** `unit/0e-welt.test.mjs` reicht `world.meshInput` aus 0B-W an `buildMesh`. Der Testort aus `place-edge-v1.json` ergibt 5 Flächen in Teilstück 0, 9 in Teilstück 1 und 14 in der ganzen Prüfwelt, mit und ohne Zusammenfassen. Eine Änderung am Rand meldet beide Teilstücke. Für die Hofwelt lässt sich jedes der 576 Teilstücke rechnen.

**Messung im Hauptstand** (Apple M4 Pro, Chromium ohne Fenster, 432 gefüllte Teilstücke): alle Netze nach 81 ms mit Worker und 79 ms im Hauptfaden, Bildabstand danach 16,7 ms, `draw()` im Mittel 0,21 ms, 97 201 Dreiecke.

## Übernommen

- technik.md Abschnitt 3: Signatur `buildMesh(input, materials, { merge })` mit `faces` und `quads`.
- technik.md 8.5: Optionen des Renderers, weitere Felder von `stats()`, `mode()`, `meshOf()`, Zeit in Sekunden, Form von `raycast` für die Kamera, Pflichten der Sitzung.

## Verbleibend

- Start des Workers aus dem Offline-Cache des Stores: 0E, letzter Teilschritt.
- Ankeranzeige für den Editor (`marks` mit `kind: 'anchor'`): mit der Vergabe von 0C-B Stufe 2.
- Messung auf dem iPad: 0T.
