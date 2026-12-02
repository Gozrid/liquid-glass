# 1I · Lieferung 1R zusammengeführt · 2026-12-02-08

**Anlass:** Lieferung 1R (Grafik und Kameras) prüfen und in den Hauptstand nehmen. **Ergebnis:** bestanden, zusammengeführt. Damit sind alle sechs Lieferungen der Phase 1 im Hauptstand.

Geprüfte Lieferung: Commit `a9606e2` auf `glimmer/1r` (Basis `632239e`), [Bericht des Pakets](../../1r/2026-12-02-01/BERICHT.md) mit acht Bildern. Integrationsadresse `http://127.0.0.1:8000`.

## Prüfung der Lieferung

- Neu sind `render/sky.js` und `render/figure.js`, erweitert `render/renderer.js`, `render/actors.js`, `render/camera.js` und `render/atlas.js`. `mesh.js` und der Worker sind unverändert. Dazu Prüfungen, Testseite und Bericht.
- Bisherige Aufrufe laufen unverändert: Partie, Bühne und Baumeister der Phase 0 bestehen ihre Prüfungen mit dem neuen Renderer. Ohne `sun`, `moon` und `stars` zeichnet er den bisherigen Himmel als sanften Verlauf.
- Die Bilder der Lieferung zeigen Nachtweg, Stollen ohne und mit Licht, Schulterkamera, acht Figuren, neun Gesten und die neuen Marken. Sie stimmen mit der Beschreibung überein.

## Vertrag

Ergänzungen des Pakets, alle rückwärtsverträglich, übernommen in [technik.md 9.4](../../../technik.md): `converge` und `aimFrom` der Kamera, `update(pose, raycast, dt)`, zusätzliche Felder von `skyAt`, `renderer.lightAt`, die Auslegung der Helligkeitsformel.

## Zusammenführung

`parts` nennt jetzt `glimmer/render/sky.js` und `glimmer/render/figure.js` (47 Dateien). Bühne und Partie des Hauptstands rufen den Renderer noch wie in Phase 0. Die Umstellung auf `converge`, `aimFrom`, Himmel und Lichter kommt mit dem Anschluss in 1I, beide Stellen müssen zusammen wechseln.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                          # 212 von 212
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/1r.mjs      # 32 von 32, Lauf 1r/2026-12-02-02
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0b-r.mjs    # 36 von 36, Lauf 0b-r/2026-12-02-06
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0c-b.mjs    # 84 von 84, Lauf 0c-b/2026-12-02-08
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs      # 75 von 75, Lauf 0e/2026-12-02-15
```

Protokolle: [Grafik der Phase 1](../../1r/2026-12-02-02/protokoll.txt) mit [Messwerten](../../1r/2026-12-02-02/messwerte.json), [Darstellung](../../0b-r/2026-12-02-06/protokoll.txt), [Baumeister](../../0c-b/2026-12-02-08/protokoll.txt), [Koop über den Store](../../0e/2026-12-02-15/protokoll.txt). Die Bilder dieser Wiederholungen sind nicht abgelegt, die Bilder der Lieferung liegen im Bericht des Pakets.

Messwerte der Wiederholung (Helligkeit 0 bis 255): Nachtweg 38,7 auf dem Weg und 42,4 auf der Wiese, am Tag 124. Stollen nur mit `minLight` 19,9 am Boden, 16,8 an der Wand, 14,1 an der Biegung. Beide Kameras treffen den Zielblock `[-1,3,-6]` in der Bildmitte. Zeichenzeit bei 100 000 Dreiecken 0,62 ms je Bild, mit allen neuen Angaben 0,42 ms (Basisstand 0,38 ms).

## Offen

- Die Prüfszenen des Pakets erzeugen ihr Licht selbst. Die Lichtprobe mit dem echten Lichtfeld aus 1W im Hof und im Probestollen ist das erste Prüftor von 1I.
- Anschluss in Bühne und Partie (in 1I): Himmel aus der Uhr, Punktlichter, Aussehen, gehaltener Block, Gesten, Bauvorschläge als Marken, Zielen vom Auge mit `converge`.
- Die Partnerin einer Umarmung muss in `actors` stehen. In der Ich-Sicht zeichnet die Partie die eigene Figur nicht, dann bleibt beim Gegenüber nur das Angebot mit offenen Armen sichtbar.
- Der Rundgang im Baumeister zielt weiter über den versetzten Kamerastrahl (Rolle B).
- Zeichenzeit auf dem iPad Air (0T).
