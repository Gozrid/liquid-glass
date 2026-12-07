# 7M · Karte und Geschichte – Bericht

Lauf `2026-12-07-01` · Branch `glimmer/7m` · Basis `a26887c`, zusammengeführt mit `glimmer/int-next` (9394525) und zuletzt
`glimmer/int` (75f78d6). Arbeitskopie `plan/glimmertal/.lokal/worktrees/7m`, Server Port 8035.

## Ergebnis in Kürze

- **Karte:** Geländebild der besuchten Flächen (Wiese, Wald, Wasser mit Tiefe, Fels, Wege, Gebäude, Himmelsinseln mit Schatten),
  Unbesuchtes als Nebel mit gerastertem Rand. Gemeinsam ist nur, *was* besucht ist (Bits), das Bild rechnet jedes Gerät selbst,
  bytegleich (Prüfsumme Gastgeberin = Gast).
- **Markierungen:** setzen (Tippen auf die Karte oder „An meiner Position“), umbenennen, entfernen mit Rückfrage; gemeinsam über
  `mapMark`, Obergrenze 16 (mit Selma Stufe 2: 32).
- **Steinhälften:** reiner Helfer `stoneGlow({ distance, story })`, im Renderer ein eigener Block `stoneParts` (Anhänger an der
  Brust, beide Hälften ergeben zusammen eine Raute, Hof nach Stärke). Wirkt nur, wenn die Partie `actor.stone` setzt.
- **Inschriften:** Tagebuchseite in Erzählreihenfolge, ungelesene als Lücke, mit Miras Stufe 1 mit Titel. Texte kommen als
  Parameter `data.lore` (= `LORE` aus `content/lore.js`, 7W), gelesene aus `records.lore[id] = { by, tick }`.
- **Freundschaft:** 24 Freischaltungen (12 Personen × 2 Stufen) als Daten in `content/people/unlocks.js`, Regeln und System in
  `sim/village.js` (eigener Block am Ende), Dorftagebuch mit Herzen und Ausblick „Noch 1 Herz bei Hedda bis: …“.

## Geänderte und neue Dateien

Pfade unter `assets/js/os/store/apps/glimmer/`, `parts`-Pfad in Klammern.

| Datei | Art |
|---|---|
| `sim/map.js` (`glimmer/sim/map.js`) | neu: besuchte Flächen, Kartenregeln, Kartensystem, Kartenoberfläche und -pixel, Leuchten |
| `content/people/unlocks.js` (`glimmer/content/people/unlocks.js`) | neu: `FRIEND_UNLOCKS`, `friendUnlockDef`, `MARK_LIMIT` |
| `sim/village.js` | eigener Block am Dateiende (Freundschaft), Importe dort; keine bestehende Funktion geändert |
| `ui/journal.js` | Karte mit Maler, Markierungen, Seiten „Dorf“ und „Inschriften“; bestehende `data-key`/`data-kind` unverändert |
| `render/actors.js` | ein Aufruf in `actorParts` (nur mit `Number.isFinite(actor.stone)`), eigener Block `stoneParts` am Dateiende |
| `plan/glimmertal/tests/unit/7m.test.mjs` | neu, 14 Prüfungen |
| `plan/glimmertal/tests/browser/7m.mjs`, `browser/pages/7m.html`, `browser/pages/7m.mjs` | neu |

## Datensätze (gemeinsam, reisen mit Delta, Spielstand und Export)

```js
mapSeen.main = { cell: 8, ground: 'AAAA…' /* 96 Zeichen Base64url, 576 Bits */, places: true /* optional, Pims Schatzkarte */, sky: '…' /* optional, Inselebene */ }
mapMark.m412 = { id: 'm412', pos: [-10, 20, 21], name: 'Steinpilze', by: 'p-…', tick: 30412 }   // id = 'm' + (rev + 1)
friendHelp.main = { day: 7 }   // Tag der letzten Morgenhilfe des Systems friendship
```

Bestehende Datensätze, die das System `friendship` schreibt: `delivery.main.items` (Geschenke, wie eine Bestellung, abholbar
mit `order.collect`), `field[k].wet = heute` (Rosweth gießt), `trough[k].feed` (Ole, höchstens `TROUGH_MAX`).

## Neue Aktionsarten (`mapRules`)

| Art | Nutzlast | Ablehnungen | Wirkung |
|---|---|---|---|
| `map.mark` | `{ pos: [x,y,z] ganzzahlig, name }` | `invalid`, `out_of_bounds`, `too_many` | `mapMark['m' + (rev+1)]` |
| `map.rename` | `{ id, name }` | `invalid`, `nothing_there`, `not_needed` | `mapMark[id].name` |
| `map.unmark` | `{ id }` | `invalid`, `nothing_there` | `mapMark[id] = null` |

Name: Rand entfernt, 1–24 Zeichen, keine Steuerzeichen. Keine Reichweite (man markiert auf der Karte). Wiederholte Aktions-ID:
`lastActions` der Simulation, geprüft.

## Signaturen

`sim/map.js` (rein, Node-fähig):
`createMapSystem({ places }) → { id: 'map', run(ctx) }` · `mapRules` · `mapMarks(records) → [{ …mark, n }]` ·
`cleanMarkName(name) → string | null` · `mapGrid(bounds, cell = 8)` · `seenOf(records, grid) → { ground, sky, places }` ·
`isSeen` · `reveal` · `revealBox` · `encodeBits` · `decodeBits` · `skyBoxesOf(places)` · `layerAt(boxes, pos)` ·
`mapSeedOf({ records, actors, places, edits, grid, skyBoxes })` · `createMapSurface(world, { places })` ·
`tilesToFill(surface, seen, grid)` · `mapPixels(surface, seen, grid, { blocks, contours, out, rows })` · `pixelHash(pixels)` ·
`storyPlace(placeId)` · `stoneGlow({ distance, story }) → 0…1` (1 bis 3 Blöcke, quadratisch fallend bis 0 bei 24, ohne Ort der
Geschichte höchstens 0,6).

`sim/village.js` (Freundschaft): `friendUnlocked(records, unlockId)` · `friendView(records)` · `friendNext(records, n = 3)` ·
`friendNews(before, after)` · `friendRecipeLock(recipeId, records) → '' | Hinweis` · `friendHelps(records, help)` ·
`markLimit(records)` · `friendshipSystem`.

`ui/journal.js`: `mountJournal(root, { …, map? })`, `data.lore?`, Seiten `village` und `lore` (Reiter `tab-village`,
`tab-lore`) · `createValleyMap({ world, blocks, places, budget = 3, auto = true }) → { image, pixels, grid, surface,
update(records), changed(blocks?), pump(ms), ready(), seen(), heightAt(x, z), onChange(fn), stats(), dispose() }` ·
rein: `journalLore(lore, records)`, `mapView(points, seen, grid)`, `compass(from, to)`.

`render/actors.js`: `actor.stone` (0…1, optional) · `stoneParts(upper, front, slot, glow, time)`.

## Was geteilt wird und was jedes Gerät rechnet (Messung)

Geteilt sind nur die besuchten Kartenzellen als Bits, das Bild ist abgeleitet. Begründung: das Bild hängt nur von Welt (Startwert,
Orte, Blockänderungen – beide Geräte haben sie ohnehin) und den Bits ab; es zu übertragen kostete 192 × 192 × 4 = 147 KB.

Zellgröße, Rundgang durch alle Orte inklusive Inseln (534 Blöcke Weg, Umkreis 10), Node:

| Zelle | Bytes `mapSeen` | Revisionen `sys.map` | besuchte Talzellen |
|---|---|---|---|
| 4 | 799 | 223 | 436 von 2304 |
| **8** | **223** | **103** | 129 von 576 |
| 16 | 80 | 38 | 40 von 144 |

8 ist der Kompromiss: der Nebelrand folgt dem Weg noch erkennbar (16 deckt ganze 16er-Blöcke auf, bei Umkreis 10 deutlich mehr
als gesehen), der Datensatz bleibt unter 250 Bytes. Im Browser-Rundgang (zwei Figuren, 1068 Bewegungen, 20 Schritte/s): **42
Revisionen `sys.map` mit zusammen 15 179 Bytes Delta, `mapSeen` danach 232 Bytes** im Spielstand. Eine Revision entsteht nur bei
neuen Bits (beim Erkunden etwa alle zwei bis drei Sekunden, zu Hause nie).

## Messwerte Kartenbild (Lauf 2026-12-07-01, darwin arm64, Chromium 159, headless)

| Umgebung | Laden → Kartenbild fertig | Scheiben | längste Scheibe | längste Pause zwischen Bildern | Öffnen während der Maler rechnet | Öffnen, Bild fertig: erstes Mal / wiederholt |
|---|---|---|---|---|---|---|
| Desktop 1024 × 720 | **102 ms** | 8 | 3,4 ms | 17 ms | 3,4 ms | 31,4 ms / 3,4–4,2 ms |
| Touch hochkant 390 × 740 | **104 ms** | 8 | 3,3 ms | 17 ms | 5,1 ms | 29,1 ms / 3,7–4,7 ms |
| Tablet quer 1024 × 768, CPU 4× gedrosselt | **351 ms** | 23 | 7,4 ms | 22 ms | 15,6 ms | 136,1 ms / 15,7–21,9 ms |

„Laden“ heißt: frische Welt mit leerem Teilstückspeicher wie nach dem Laden eines Spielstands, das Tagebuch sofort auf der Karte
geöffnet; die Zeit zählt bis zur letzten Bildzeile (48 Kacheln nach dem Rundgang). Zwischen zwei Bildern liegt nie mehr als
ein normales Bild (16,7 ms) plus eine Scheibe. Das erste Öffnen überhaupt direkt nach dem Rundgang ist teurer (auch die
Kapitelseite braucht beim ersten Mal 12 ms bzw. 53 ms gedrosselt); jedes weitere Öffnen der Karte liegt bei 3–5 ms bzw.
16–22 ms gedrosselt. Das ist einmalige Anlaufzeit des Browsers (Code übersetzen, Speicherbereinigung nach dem Rundgang), nicht die
Karte: das Öffnen direkt nach dem Laden, während der Maler noch rechnet, kostet nur 3–16 ms.

Der Maler rechnet beim Gehen im Hintergrund (höchstens 3 ms je Bild), das Tagebuch rechnet beim Öffnen nichts nach. Node
(alles besucht, Generator 2, 144 Kacheln): Oberfläche 92 ms inklusive Erzeugen von 450 Teilstücken, erneut 29 ms, Pixel 6 ms.

## Aufrufe und Ergebnisse

- Rein: `node --test plan/glimmertal/tests/unit/` → **649 Prüfungen, 648 bestanden, 1 rot**: `0a` „parts nennt genau die
  ausgelieferten Dateien“ – erwartet, die zwei neuen Module fehlen in `parts` des Katalogs (Integration, siehe unten).
  `7m.test.mjs`: 14 von 14.
- Browser (Server `python3 -m http.server 8035 --bind 127.0.0.1 --directory <Arbeitskopie>`, unter `sperre.py`, headless, stumm):
  `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8035 GLIMMER_PLAYWRIGHT=… python3 plan/glimmertal/tests/sperre.py node
  plan/glimmertal/tests/browser/7m.mjs` → **64 bestanden, 0 fehlgeschlagen, Konsole ohne Unerwartetes**. Protokoll `browser.log`, Messwerte `messwerte.json`, Bilder in diesem Ordner.
- Fremde Tore mit dem Tagebuch: `browser/6u.mjs` → 139 bestanden, 0 fehlgeschlagen (Ordner `berichte/6u/2026-12-07-7m-01`),
  `browser/4u.mjs` → 38 bestanden, 0 fehlgeschlagen (Ordner `berichte/4u/2026-12-07-7m-01`). `4i` nicht wiederholt.

## Selbst angesehen (als Spielerin)

- `karte-*.png`: Das Tal ist sofort wiederzuerkennen – Dorf mit roten und gelben Dächern oben, Hof in der Mitte mit Feldern,
  Spiegelsee blau, Kammgebirge als grauer Stufenblock, Inseln hell mit dunklem Rand rechts oben. Der Nebel sagt klar „hier warst
  du noch nicht“. Mit Generator 2 sieht man Seen mit Sandrand und Ruinen, sobald man dort war.
- `markierung-gast-*.png`: die Markierung ist eine nummerierte Nadel („1“), in der Liste mit Name, Richtung und Abstand
  („21 Blöcke Richtung Südwesten“) und wer sie gesetzt hat – nach Wochen findet man sie über Liste und Richtung wieder.
- `stein-*.png`: nah an einem Ort der Geschichte leuchtet der Anhänger mit hellem Hof, ohne Ort schwächer, bei 9 Blöcken matt, ab
  24 Blöcken dunkler Stein. Die Bruchkanten zeigen zueinander, die Hälften ergeben zusammen eine Raute.
- `dorf-*.png`, `inschriften-*.png`: Herzen und „Noch 1 Herz bei …“ lesen sich auch hochkant ohne Waagrecht-Scrollen.

## Abweichungen und Entscheidungen

- **Inschriften** kommen als Parameter (`data.lore`), nicht als Import, damit Kapitel- und Prüfwelten ohne Wildnis (Generator 1)
  keine 14 dauerhaften Lücken zeigen. Der Reiter erscheint nur mit `data.lore`.
- **Rezeptsperren durch Freundschaft** (Brannik 2: Eisenwerkzeug, Anselm 2: Honigmilch, Gerda 2: Rübeneintopf) sperren Rezepte, die
  heute offen sind. Erst wirksam, wenn die Integration `friendRecipeLock` an `recipeLock` kettet; in bestehenden Welten wären sie
  dann bis zum Ruf gesperrt. Entscheidung der Integration (Alternative: Sperre nur für neue Welten, oder die Stufe als Ware).
- Alle „Ware“-Freischaltungen sind bestehende Sperren aus `SHOPS.requiredReputation` (`existing: true`), die Prüfung gleicht beide
  ab; `SHOPS` blieb unverändert.
- Kein Merge von `main`: der Probe-Merge (Stand 0993cf7) bringt nur Plan- und Berichtsdateien und kollidiert in
  `plan/glimmertal/arbeitspakete.md` und `auftraege/phase-7/README.md` (Dokumente der Integration). Laut Integration genügt
  `glimmer/int`.
- Maler ohne eigene Leinwand: er hält nur die Bytes (`image`, `pixels`), das Tagebuch kopiert seinen Ausschnitt mit
  `putImageData`. Die Prüfung vergleicht den sichtbaren Ausschnitt Pixel für Pixel mit den gerechneten Bytes.

## Offene Punkte für die Integration (genaue Stellen)

1. `play.js` `MIRRORED` um `'mapSeen', 'mapMark'` ergänzen (`lore`, `cache` stehen schon drin).
2. `play.js` Systeme: `systems: host ? [contentSystem, daySystem, farmSystem, tradeSystem, createMapSystem({ places }), friendshipSystem] : []`
   (`places` wie für die Welt, inklusive `REGIONS`; Import aus `./sim/map.js` und `./sim/village.js`).
3. `RULES` um `...mapRules` ergänzen.
4. Tagebuch: `const valley = createValleyMap({ world, blocks, places });` und `mountJournal(el, { …, map: valley })`; in
   `absorb(delta)` bzw. nach jeder eigenen Revision mit Blöcken `valley.changed(delta.blocks)`; beim Abbau `valley.dispose()`.
   `journalData()` um `lore: wildSites(meta) ? LORE : null` ergänzen (`LORE` aus `content/lore.js`, `wildSites` aus
   `world/terrain.js`).
5. Steinhälften: beim Zusammenstellen der Figuren für `stage.draw` je Figur
   `stone: stoneGlow({ distance: Math.hypot(a.pos[0]-b.pos[0], a.pos[1]-b.pos[1], a.pos[2]-b.pos[2]), story: storyPlace(placeAt(places, me.pos)) })`
   (`placeAt` aus `audio/music.js`). Ohne `stone` bleibt alles wie bisher. Optional ein Punktlicht an der Brust ab Stärke 0,5.
6. Rezepte: in `sim/crafting.js:86` und `play.js` (Werkbankliste) `recipeLock(id, rec) || friendRecipeLock(id, rec)` – siehe
   Abweichungen.
7. Meldung bei neuer Freischaltung: `friendNews(before.records, after.records)` → `[{ title, text, personId }]` für das HUD.
8. Katalog `parts`: `glimmer/sim/map.js`, `glimmer/content/people/unlocks.js` (macht `0a` wieder grün).
9. Wünsche an 7F/7G/7B (nur eingeplant, nicht angeschlossen): neue Gerichte von 7G als Rezept-Freischaltungen (Lotte, Gerda,
   Anselm), neue Pflanzen von 7F als Saatgeschenk (Pim, Hedda nimmt die Saat der Jahreszeit schon aus `CROPS`), Möbel und
   Baustoffe von 7B als Ware bei Jorin und Brannik (neue Ware über `SHOPS[person].buy` mit `requiredReputation`). Dafür genügt
   eine neue Zeile in `FRIEND_UNLOCKS` je Stufe.

## Nicht geprüft

- Die echte Partie (`play.js`): Systeme, Spiegelung, Tagebuch mit Maler und `actor.stone` sind nur in der Paketszene
  zusammengesteckt, weil die Anschlussstellen der Integration gehören.
- Echtes Tablet und echte Verbindung (WebRTC): Tablet ist simuliert (Touch, 4× CPU-Drosselung), die Verbindung ersetzt die
  Prüfung durch Weiterreichen von Deltas und Aktionen zwischen zwei Kontexten.
- `test.move` und `test.set` sind Ersatzregeln der Szene (Figuren versetzen, Ruf und gelesene Inschriften setzen); das echte
  Lesen einer Inschrift (7W) ist nicht angeschlossen.
- Die Morgenhilfen sind rein geprüft (Node), nicht im Browser angesehen; Geschenke liegen in `delivery.main`, die Abholung über
  `order.collect` ist nicht im Browser gelaufen.
- Rezeptsperren der Freundschaft wirken erst nach Punkt 6.
