# 0B-R · Darstellung · Lauf 2026-12-02-01

**Paket:** 0B-R (R) · **Basis:** `ed95f76` auf Branch `glimmer/0b-r` · **Arbeitskopie:** `plan/glimmertal/.lokal/worktrees/0b-r` · **Testserver:** `http://127.0.0.1:8002`
**Ergebnis:** Sichtbare Flächen, Worker mit Rückfall in den Hauptfaden, WebGL-2-Renderer, erzeugte Texturen, Schulter- und Ich-Kamera sowie zwei Blockfiguren sind fertig. Das isolierte Prüftor ist bestanden: Unit 12 von 12, Browser 36 von 36, keine unerwarteten Konsolenmeldungen. Den gemeinsamen Randtest mit der echten Welt aus 0B-W übernimmt die Integration.

## Neue Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/render/mesh.js` | Rein. Sichtbare Flächen, Ecklicht mit Umgebungsverdeckung, gieriges Zusammenfassen bei gleichem Material und Licht, Zählung der Blockflächen. |
| `assets/js/os/store/apps/glimmer/render/mesh-worker.js` | Nachrichtenadapter, importiert nur `mesh.js`. |
| `assets/js/os/store/apps/glimmer/render/renderer.js` | WebGL 2, Auftragsverwaltung, Packformat, Zeichenfolge, Sichtkegel, Dunst, Kontextverlust, Aufräumen. |
| `assets/js/os/store/apps/glimmer/render/atlas.js` | Rein. 16-px-Kacheln je Block aus `color` und Kennung, Gras oben/Seite/unten getrennt. |
| `assets/js/os/store/apps/glimmer/render/camera.js` | Rein. `shoulder` und `first`, Matrixhelfer. |
| `assets/js/os/store/apps/glimmer/render/actors.js` | Figurenteile (rein) und Quader-Zeichenschicht für Figuren und Zielrahmen. |
| `plan/glimmertal/tests/unit/0b-r.test.mjs` | Node-Prüfungen. |
| `plan/glimmertal/tests/browser/0b-r.mjs`, `browser/pages/0b-r.html` | Browserprüfung und Paket-Testseite. |
| `plan/glimmertal/berichte/0b-r/2026-12-02-01/` | Dieser Bericht, Protokoll, Messwerte, drei Bildschirmfotos. |

Nichts außerhalb des Schreibbereichs wurde geändert.

**`parts`-Pfade (relativ zu `store/apps/`):**

```text
glimmer/render/actors.js
glimmer/render/atlas.js
glimmer/render/camera.js
glimmer/render/mesh-worker.js
glimmer/render/mesh.js
glimmer/render/renderer.js
```

Gesamtgröße 58 241 Bytes. `unit/0a.test.mjs` scheitert in dieser Arbeitskopie wie angekündigt nur am `parts`-Vergleich (5 von 6). Sobald die Integration die sechs Pfade einträgt, ist der Vergleich wieder grün.

## Exporte

```text
render/mesh.js
  buildMesh(input, materials, { merge = true } = {}) → { chunkPos, jobId, opaque, transparent, faces }
    input        = { chunkPos, jobId, blocks: Uint16Array(5832), light: Uint8Array(5832) | null }   (null → volles Himmelslicht)
    opaque/transparent = { positions: Float32Array(3V), normals: Int8Array(3V), material: Uint16Array(V), light: Uint8Array(V),
                           indices: Uint32Array(6Q), quads: Q, faces: F }
    faces        = { opaque, transparent, total }        Blockflächen vor dem Zusammenfassen
  materialsFrom(blocks) → { count, clear: Uint8Array(65536) }      Nachricht init des Workers
  padIndex(x, y, z) → Index im 18³-Feld · SIZE = 16 · PAD = 18

render/mesh-worker.js
  hin:    { type: 'init', materials } · { type: 'mesh', ticket, chunkPos, jobId, blocks, light }
  zurück: { type: 'ready' } · { type: 'mesh', ticket, chunkPos, jobId, opaque, transparent, faces, ms } (Puffer übertragen)
          · { type: 'error', ticket, chunkPos, jobId, error }

render/renderer.js
  createRenderer(canvas, { blocks, createWorker?, maxInFlight = 4, workerTimeout = 2000, fogFar = 112, minLight = 0.16, mainBudgetMs = 6 })
    → { submitChunk(input), dropChunk([cx,cy,cz]), draw({ camera, actors, sky, time, marks }), resize(width, height, dpr = 1),
        stats(), dispose(), mode(), meshOf([cx,cy,cz]) }
  stats() → { chunks, pendingJobs, triangles, frameMs, mode, why, queued, inFlight, discarded, meshed, errors,
              gpu: { buffers, vaos, textures, programs, boxes }, gpuBytes, cpuBytes, contextLosses, disposed }
  mode() → 'worker' | 'main' | 'off' · meshOf(pos) → { jobId, faces, quads: { opaque, transparent } } oder null
  packMesh(teilnetz, layerOf, count) → Uint8Array(8 Bytes je Ecke)

render/atlas.js
  buildAtlas(blocks, { size = 16 }) → { size, layers, pixels: Uint8Array, layerOf: Uint16Array(n·3) }
  KIND = { side: 0, top: 1, bottom: 2 } · kindOf(ny) · styleOf(def) · TILE = 16

render/camera.js
  createCamera({ mode = 'shoulder', fovY = 1.2, distance = 3.2, side = 0.55, lift = 0.3 })
    → { mode, setMode(mode), update(pose, raycast?) → { eye, yaw, pitch, fovY } }
    pose = { pos, yaw, pitch } · raycast = (origin, direction, maxDistance) → { distance, … } oder null
  EYE = 1.62 · MODES · forward(yaw, pitch) · right(yaw) · perspective(fovY, aspect, near, far) · viewMatrix(eye, yaw, pitch) · mul(a, b)

render/actors.js
  SLOT_STYLE · actorParts(actor, { swing }) → [{ m, color, glow }] · markParts(mark) → 12 Leisten
  createBoxLayer(gl) → { drawActors(actors, frame, now), drawBoxes(parts, frame), restore(gl), lose(), dispose(), objects() }
```

Die Namen und Formen aus technik.md 8.5 gelten unverändert. Neu dazu kommen `mode()`, `meshOf()`, die Zusatzfelder in `stats()`, die Optionen von `createRenderer` sowie `faces`/`quads` im Mesh-Ergebnis.

## Umsetzung in Kürze

- **Flächen.** Eine Fläche ist sichtbar, wenn der Nachbar durchsichtig und nicht derselbe Block ist. Glas an Glas entfällt, Stein zeigt seine Fläche zum Glas, Glas verbirgt seine Fläche zum Stein. Luft wird nie gezeichnet, unbekannte Indizes gelten als undurchsichtig. Der Rand des 18³-Felds entscheidet über Flächen an der Teilstückgrenze.
- **Licht.** Die Ecken mitteln die beiden Halbbytes der Zelle vor der Fläche und ihrer freien Nachbarn. Dazu kommt eine Abdunklung nach verdeckenden Nachbarn (1 / 0,8 / 0,66 / 0,52). Der Shader rechnet `max(Himmel · sky.light, lokal)`, mindestens `minLight` (0,16), mal Schattierung nach Normale (oben 1, Seiten 0,84/0,72, unten 0,58). Der Himmel ist die Hintergrundfarbe. Dunst mischt ab 45 % von `fogFar` bis höchstens 92 % zur Himmelsfarbe.
- **Zusammenfassen.** Nur Flächen mit gleichem Material und gleichem Licht an allen vier Ecken werden zusammengelegt, das Bild bleibt also gleich. Die Prüfzahlen zählen Blockflächen davor (`faces`).
- **Sparsame Puffer.** 8 Bytes je Ecke (Position u8×3, Normalennummer, Lichtbyte, Texturebene u16) und ein gemeinsamer Indexpuffer für alle Teilstücke (576 KiB, einmalig). Kein Indexpuffer je Teilstück. Die Texturen liegen als `TEXTURE_2D_ARRAY` mit Wiederholung und Mipmaps vor (6 Ebenen für die Testpalette).
- **Aufträge.** Je Teilstück gilt nur die zuletzt eingereichte Fassung, intern geprüft über eine Losnummer. Je Teilstück liegen höchstens zwei Aufträge beim Worker, insgesamt höchstens `maxInFlight`. Weitere Änderungen ersetzen den wartenden Auftrag. Verspätete ältere Antworten werden verworfen und in `stats().discarded` gezählt. Die Eingabefelder werden beim Einreichen kopiert.
- **Worker-Rückfall.** Wirft `createWorker`, meldet der Worker einen Fehler oder antwortet er 2 s lang nicht, rechnet der Hauptfaden in Scheiben zu 6 ms weiter. Aufträge, die beim Worker lagen, werden neu eingereiht.
- **Pro Bild.** Sichtkegeltest und Sortierung je Teilstück, ein Zeichenaufruf je Teilstück und Teilnetz. Die Kosten wachsen nicht mit der Zahl der Blöcke.
- **Kontextverlust.** `preventDefault`, gepackte Netze bleiben im Hauptspeicher. Nach `webglcontextrestored` werden Programm, Texturen und alle Netze neu angelegt.
- **Figuren.** Beine, Körper, Arme mit Händen, Kopf mit Haaren, Augen und Lächeln, alles aus Quadern. Platz 1 trägt Korallenrot mit braunen Haaren, Platz 2 Türkis mit blonden Haaren. Der Kopf neigt sich mit `pitch`. Arme und Beine schwingen nach der gemessenen Geschwindigkeit je Figur.

## Prüfungen

Umgebung: macOS (Darwin 27.2.0), Node 26.13.1, Playwright 1.65.1, Chromium ohne Fenster und stumm, ANGLE Metal auf Apple M4 Pro.

```sh
cd plan/glimmertal/.lokal/worktrees/0b-r
export GLIMMER_ROOT=$PWD GLIMMER_URL=http://127.0.0.1:8002
node --test plan/glimmertal/tests/unit/0b-r.test.mjs
node plan/glimmertal/tests/browser/0b-r.mjs
```

| Prüfung | Ergebnis |
| --- | --- |
| `unit/0b-r.test.mjs` | **12 von 12.** Einzelblock 6 Flächen. Zwei Nachbarn 10 (nebeneinander und übereinander). Testort aus `place-edge-v1.json`, über eine `getBlock`-Funktion zu 18³-Feldern gebaut: Teilstück 0 hat 5, Teilstück 1 hat 9, zusammen 14, ohne Fläche auf der Grenzebene. Typen, Längen und Wicklung der Ausgabefelder geprüft. Reine Luft ergibt 0, ein unbekannter Index gilt als undurchsichtig. Glas neben Stein: 6 undurchsichtige und 5 durchsichtige Flächen, Glas an Glas 10. Zusammenfassen: aus 576 Flächen werden 6 Vierecke. Ecklicht, Packformat, Texturstapel, Kamera, Figuren und Zielrahmen ebenfalls geprüft. |
| `browser/0b-r.mjs` | **36 von 36**, Konsole sauber. [Protokoll](protokoll.txt) · [Messwerte](messwerte.json) |

Der Browserlauf im Einzelnen:

1. **Randszene** (Worker): 5 + 9 Flächen. Pixelprobe innerhalb eines `requestAnimationFrame` über eine 2D-Kopie: 5,7 % der Pixel sind Geometrie, dazu Holz 14 224 px, Figur 1 1 829 px, Figur 2 2 105 px, Zielrahmen 535 px, Setzrahmen 866 px.
2. **Reihenfolge.** Der Worker der Testseite hält Antworten zurück. Ausgangsstand Stein, dann Planke und gleich danach Gras: alle vier Aufträge liegen gleichzeitig beim Worker. Gras wird zuerst freigegeben, Planke zuletzt. Sichtbar bleibt Gras (Auftragsnummern 7/8), 2 Antworten werden verworfen. Im Bild 5 870 px grün, Grau von 12 083 auf 273 px gesunken.
3. **Zusammenfassen.** Zehn Fassungen für dasselbe Teilstück: zwei liegen beim Worker, eine wartet. Gerechnet werden 1000, 1001 und 1009. Sichtbar ist 1009 mit 42 Flächen.
4. **Kontextverlust** über `WEBGL_lose_context`: Zeichnen während des Verlusts wirft nicht, die Netze bleiben (2 Teilstücke). Nach der Wiederherstellung sind 2 VAOs neu hochgeladen, die Geometrie ist pixelgleich (22 850 → 22 850 px).
5. **Hauptfaden:** `createWorker` wirft, `mode()` ist `main`, gleiche Flächen, Bild da.
6. **dispose**, zweimal angelegt und freigegeben, jeweils mit offener Arbeit und doppeltem Aufruf. Der Worker ist beendet, `pendingJobs` steht auf 0. Eigene Zählung und eine unabhängige Zählung der Testseite (umhüllte `create*`/`delete*` des Kontexts) stehen bei Puffern, VAOs, Texturen, Programmen und Shadern auf 0. Aufrufe danach sind harmlos, und zurückgehaltene Worker-Antworten wirken nach dem Freigeben nicht mehr.
7. **Messung** (siehe unten).

## Messwerte

432 Teilstücke (12 × 3 × 12) Hügelgelände mit Gras, Stein und Planke, auf einmal eingereicht. Die Kamera kreist darüber. Pro Bild werden `stats()` und die Zeit von `draw()` festgehalten.

| | Worker | Hauptfaden (Rückfall) |
| --- | --- | --- |
| alle Netze fertig nach | 72 ms | 78 ms |
| offene Aufträge im 1. / 6. Bild | 432 / 108 → 0 nach 6 Bildern | 432 / 112 → 0 nach 6 Bildern |
| Bildabstand beim Laden ⌀ / max | 9,0 / 16,7 ms | 9,9 / 18,4 ms |
| Bildabstand danach ⌀ / p95 | 16,7 / 17,4 ms | 16,7 / 17,4 ms |
| `draw()` CPU danach ⌀ / p95 | 0,32 / 0,70 ms | 0,22 / 0,50 ms |
| Dreiecke je Bild (nach Sichtkegel) | ≈ 97 200 | ≈ 97 200 |
| GPU-Speicher / CPU-Kopie der Netze | 2,7 MiB / 2,2 MiB | 2,7 MiB / 2,2 MiB |

Dazu kommen 84 ms, in denen die Testseite die 432 Eingabefelder baut. In der App übernimmt das `world.meshInput` aus 0B-W. Die Zahlen stammen von einem schnellen Desktop-Rechner. Die Messung auf dem iPad Air steht aus (0T). Viele Teilstücke des Testgeländes sind ganz gefüllt oder leer und deshalb billig. Für das Tablet zählen vor allem die Dreiecke je Bild und die Zeichenaufrufe je Teilstück.

## Sichtbelege

- [Randszene](1-randszene.png): drei Planken über die Grenze, beide Figuren, weißer Zielrahmen um die mittlere Planke, gelber Setzrahmen darüber.
- [Nach den zwei schnellen Änderungen](2-reihenfolge-gras.png): Gras mit erdigen Seiten, die ältere Plankenfassung ist verworfen.
- [Messgelände](3-messung-gelaende.png): 432 Teilstücke mit Dunst in der Ferne.

Frühere Versuche dieses Tages mit unfertigem Testprogramm wurden verworfen und nicht aufbewahrt. Sie scheiterten an einer Farbzuordnung in der Pixelprobe, am Zeitpunkt von `restoreContext` in der Testseite und an einem fehlenden Parameter. Der Produktionscode war davon nicht betroffen.

## Offene Integrationsfälle

- **`parts`.** Die sechs Pfade oben in den Katalog aufnehmen. `mesh-worker.js` lädt `mesh.js` nach, beide müssen im Offline-Paket liegen. Den Worker-Start aus dem Cache prüft 0E.
- **Gemeinsamer Randtest mit 0B-W.** Die Prüfungen bauen die 18³-Felder selbst. Mit `world.meshInput` aus 0B-W muss dieselbe Zählung (5 / 9 / 14) herauskommen. Der Test in `unit/0b-r.test.mjs` lässt sich dafür direkt auf `createWorld(...).meshInput` umstellen.
- **Sitzung.** `resize(cssBreite, cssHöhe, devicePixelRatio)` bei jeder Größenänderung aufrufen, die Pixeldichte auf dem Tablet gegebenenfalls auf 2 begrenzen. Teilstücke außerhalb der Sichtweite mit `dropChunk` freigeben, der Renderer verdrängt nichts selbst. `fogFar` passend zur Sichtweite wählen (Vorgabe 112 Blöcke). Nach `applyChanges` die gelieferten Teilstücke neu einreichen. Das Zusammenfassen übernimmt der Renderer.
- **Kamera.** `update(pose, raycast)` erwartet eine Funktion `(origin, direction, maxDistance)`, also `(o, d, m) => raycast(world, o, d, m)`. Genutzt wird nur `distance` des Treffers. Der Zielstrahl für Abbauen und Setzen beginnt laut 8.1 am Auge der Figur und nicht an der Kamera.
- **Ich-Sicht.** Die eigene Figur lässt die Sitzung in `actors` weg (8.5).
- **Kontext.** Der Renderer holt `webgl2` mit `antialias: true, alpha: false`. Holt jemand den Kontext vorher mit anderen Attributen, gelten diese.
- **Durchsichtige Flächen.** Sortiert wird je Teilstück von fern nach nah, nicht innerhalb eines Teilstücks. Für Glas und Wasser (ab 1R/2FW) genügt das voraussichtlich. Bei Bedarf kommt eine Sortierung je Fläche dazu.
- **Licht.** Das Ecklicht liest die Nachbarzellen im Rand. Mit 1W (Ausbreitung über Grenzen) müssen beim Ändern von Licht auch die Nachbarstücke neu eingereicht werden, wie schon bei Randblöcken.

## Vertragsänderung

Erbeten wird eine Präzisierung, kein Bruch. Betroffen sind I (Sitzung), B (Rundgang nutzt denselben Renderer) und W (nur als Lieferant von `meshInput`, dort ändert sich nichts).

1. **Signatur von `buildMesh`** (technik.md Abschnitt 3 nennt `buildMesh(input)`): `buildMesh(input, materials, { merge = true } = {})`. Das Ergebnis trägt zusätzlich `faces = { opaque, transparent, total }` und je Teilnetz `quads`/`faces`.
   *Anlass:* Der Worker braucht die Materialtabelle aus `init {materials}`, die Prüfzahlen zählen Flächen vor dem Zusammenfassen.
   *Beispiel:* `buildMesh({ chunkPos: [0,0,0], jobId: 7, blocks, light }, materialsFrom(blocks)).faces → { opaque: 5, transparent: 0, total: 5 }`.
2. **Einheit von `draw({ time })`** in 8.5 festlegen: Sekunden, nur für Bewegungen der Figuren. Fehlt der Wert, nimmt der Renderer `performance.now() / 1000`.
3. **Form von `raycast` für `camera.update`** in 8.5 festlegen: `(origin, direction, maxDistance) → { distance, … } | null`. Das ist eine Hülle um `raycast(world, …)` aus 8.3.
