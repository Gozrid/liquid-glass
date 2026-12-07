# 6P · Bestehende Welten auf Inhaltsstand 5 · Bericht

Lauf 2026-12-07-03 vom 07.12.2026 · [Auftrag](../../../auftraege/phase-6/6p.md) · Vertrag [technik.md](../../../technik.md) 15.6, dazu 11.10, 13 und 14 · Branch `glimmer/6p` · Arbeitskopie `plan/glimmertal/.lokal/worktrees/6p` · Port 8027.

## Basisstand

Basis `affdb63` (`glimmer/int`: Phase 5, 6S, 6D, 6FIN im Katalog). `main` (`d6c4c72`) ist darin schon enthalten, nichts zusammenzuführen. Läufe: `2026-12-07-01` (erster Browserlauf, legt die Musterwelt ab), `2026-12-07-02` (Regression `browser/4p.mjs`), `2026-12-07-03` (Schlusslauf und Regression `browser/2i-hof.mjs`, dieser Bericht). Node 26.14.0, macOS arm64, Chromium 159 aus der Playwright-Installation der Hauptarbeitskopie, kopflos und stumm, Browserläufe unter `sperre.py`.

## Dateien

| Datei | `parts`-Pfad | Art |
| --- | --- | --- |
| `save/migrations.js` | `glimmer/save/migrations.js` | geändert: `CONTENT = 5`, `CONTENT_STEPS`, `contentFor`, `regionPlacements(…, { target })`, `storyStartRecords`, `upgradeContent`, Generator 2 |
| `content/catalog.js` | `glimmer/content/catalog.js` | nur `WORLD.content: 4` → `5` (erlaubte Zeile) |
| `tests/unit/6p.test.mjs`, `tests/browser/6p.mjs` | – | neu |
| `tests/fixtures/saves/lindhain-drei-gaben-inhalt5.glimmertal.world` + `.expect.json` | – | neu: Musterwelt Inhaltsstand 5 |
| `tests/unit/2p.test.mjs`, `5p.test.mjs`, `5i.test.mjs` | – | angepasst (siehe unten) |
| `tests/browser/4p.mjs`, `2i-hof.mjs` | – | Erwartung Inhaltsstand 4 → 5 |

Keine neue Datei unter `store/apps/glimmer/`, `parts` im Store-Katalog bleibt unverändert.

## Signaturen und Datensätze

```js
export const CONTENT = 5;
export const CONTENT_STEPS = [
  { content: 4, regions: ['spiegelsee', 'kammgebirge', 'daemmermoor'], chapters: ['spiegelsee', 'kammgebirge', 'daemmermoor'] },
  { content: 5, regions: ['himmelsinseln'], chapters: ['finale', 'folgejahr'] },
];
regionPlacements(state, woodland, { target = CONTENT } = {}) → [{ origin, place }…]   // Reihenfolge wie CONTENT_STEPS
contentFor(placement, regions = []) → 2 | 3 | 4 | 5
storyStartRecords(state, placement, regions = []) → { story, storyPlace }
upgradeContent(state, { patches, kit, getBlock, blocks?, placement?, regions?, target = CONTENT }) → Delta | null
storyPlacement(state, { initialize }) → für Generator 1 und 2 (vorher nur 1), Generator 0 und Hofprobe weiter null
```

- **Platzierung je Stand.** `regionPlacements` platziert die Gebiete eines Stands gemeinsam. Ein gespeicherter Ursprung `storyPlace[id].origin` gilt fest, sonst sucht `findOrigin` die nächste freie Box. Belegt sind spielbare Orte, Altwald, die schon gewählten Gebiete, jede Spieleränderung (auch `block.air`) und die Figuren. Hat ein Stand nicht für alle Gebiete Platz, endet die Liste davor: ohne Inselplatz bleiben die drei Gebiete (Stand 4), ohne Platz für diese bleibt sie leer (wie bisher). Die Inseln werden nach den drei Gebieten gesucht und verschieben sie nie.
- **Himmelsinseln behalten die Höhe** (`KEEP_HEIGHT`): Sie weichen nur in x und z aus. Passt der Quader an `y = 12` nicht in die Weltgrenzen, gilt das als „kein Platz“. Abgesenkt läge die Wiese unter dem Gelände und die Inseln (ab y 34) im Hügelland.
- **Stand 4** trägt wie in 0.9 genau `storyPlace.{spiegelsee,kammgebirge,daemmermoor}` und deren Kapitelstarts (`target: 4` reproduziert das). **Stand 5** trägt `storyPlace.himmelsinseln = { origin }`, `story.finale = { step: 'start', done: [] }`, `story.folgejahr = { step: 'jahr', done: [] }` und `world.info.content = 5`. Vorhandene Einträge (`story.folgejahr`, `sideStory` aus 6D, ein schon gespeichertes `storyPlace.himmelsinseln`) werden nie überschrieben.
- **Eine Revision.** Alle offenen Schritte 1 → 5 teilen sich ein Delta (`cause: 'content.5'`, `rev: rev + 1`). Beispiel 0.9-Musterwelt (Revision 77 → 78), Datensätze im Delta: `story.finale`, `story.folgejahr`, `storyPlace.altwald` (unveränderter Wert, wie bisher), `storyPlace.himmelsinseln { origin: [22, 12, -60] }`, `world.info { name, content: 5 }`. Ein zweites Öffnen liefert `null`.
- **Gast und Gastgeberin.** `play.js` ruft weiter `regionPlacements(checkpoint, storyPlacement(checkpoint))` auf. Das Ergebnis hängt nur vom Spielstand ab (Orte, Spieleränderungen, Figuren, `storyPlace`), der Gast erhält also aus dem Stand 4 dieselbe Inselbox wie die Gastgeberin, bevor die Inhaltsrevision ankommt. Belegt im Browser (Anker beider Geräte gleich) und in Node (gleiches Ergebnis nach Kodieren und Dekodieren).
- **Ersatzplätze in den Prüfungen** (0.9-Musterwelt): Turm aus 24 Planken bei `[45, 20…43, −40]` → `[46, 12, −60]`; entfernte Zelle `[50, 40, −30]` → `[22, 12, −74]`; entfernte Zelle unter der Wiese `[27, 14, −25]` → `[28, 12, −60]`.

## Aufrufe und Ergebnisse

| Aufruf (vom Wurzelverzeichnis der Arbeitskopie) | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/` | 587 von 587 ([unit-alle.txt](unit-alle.txt)). Am Basis-Commit 571 Prüfungen, 566 grün |
| `node --test plan/glimmertal/tests/unit/6p.test.mjs` | 16 von 16 ([unit-6p.txt](unit-6p.txt)) |
| `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8027 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/6p.mjs` | 4 von 4, Konsole ohne Unerwartetes ([protokoll.txt](protokoll.txt), [messwerte.json](messwerte.json)). Lauf 01 ebenso 4 von 4 |
| dasselbe mit `browser/4p.mjs` | 5 von 5 ([Lauf 02](../2026-12-07-02/regression-4p/ausgabe.txt)) |
| dasselbe mit `browser/2i-hof.mjs` | 187 von 187, Musterwelt world-v1 einmal auf Inhalt 5 gehoben ([regression-2i-hof](regression-2i-hof/ausgabe.txt), Ausgaben hierher verschoben statt unter `berichte/3i-hof/`) |

Server: `python3 -m http.server 8027 --bind 127.0.0.1 --directory <Arbeitskopie>`, am Ende beendet. Der Schlusslauf 03 startete auf `70bffb3`. Die Änderung für Generator 2 (`bb84197`) kam während des Laufs dazu und berührt nur Welten mit Generator ≠ 1.

**Reine Prüfung `6p.test.mjs`:** sieben Musterwelten (world-v1, Hofprobe 0.5, world-v2 Hof 0.6, Hof 0.6 mit Stall, Lindhain 0.7, Altwald 0.8, drei Gaben 0.9) über das Journal (`fake-db`) importieren, wie `play.js` zusammensetzen, einmal heben, zweimal laden: gleicher Fingerabdruck, Figuren, Orte, Spieleränderungen samt Luft, Inventare, Figurennamen und Kapitelstand bleiben (bei Stand 1 kommen Hofkit und Hofpatches dazu, nie auf eigene Zellen). Alle Kapitelmarken des Finales stehen frei auf festem Grund. Die Hofprobe bleibt ohne Kapitel. Dazu: Stand 4 gegen Stand 5, Kette 1 → 5 in einer Revision, Turm und entfernte Zellen mit Ersatzplatz (gespeichert fest, auch nach Abriss und späteren Bauten), zu kleine Welt (Raster aus 25 Spieleränderungen auf y 40 oder Weltgrenze y 60) bleibt auf 4 bzw. hebt einen 0.8-Hof genau auf 4, Einträge aus 6D bleiben, neue Welten beginnen auf 5, Hofentwurf ohne Inselplatz ergibt `contentFor = 4`, Musterwelt Inhaltsstand 5, Generator 2 wie 1 und Generator 0 ohne Kapitel.

**Browser `6p.mjs`:** zwei frische Store-Profile (Fassung 0.9). Je Hof (0.9-Musterwelt, dieselbe mit Turm): A importiert und lädt ein, B tritt bei. Beide Geräte: Inhaltsstand 5, gleiche Inselanker, Ort wie in Node berechnet, Talkorb steht, `finale` bei `start`, `folgejahr` bei `jahr`, alle bisherigen Kapitel `frei`, alle eigenen Bauten in der Welt. Das Journal zeigt genau eine Revision `sys.content` (77 → 78). Gemeinsam sichern, beide ins Menü, B öffnet als Gastgeberin, A tritt bei: Stand 5 war schon gespeichert, gleicher Ort, gleiche Anker, die einzige neue Revision ist `sim.flush` (79 → 80) ohne geänderten Datensatz. Bilder: Blick vom Hof zu den Inseln auf beiden Geräten. Angesehen: Ballon und Inseln über dem Tal hinter dem Dorf sichtbar, die Zielanzeige zeigt „Der Ballon hinter dem Hof, Schritt 1 von 9“. Beim Turm liegen Ballon und Inseln 24 Blöcke weiter östlich.

## Musterwelt des neuen Stands

`tests/fixtures/saves/lindhain-drei-gaben-inhalt5.glimmertal.world` stammt aus Lauf 01: die 0.9-Musterwelt im Store mit A gehoben, gemeinsam gesichert, mit B als Gastgeberin geöffnet und exportiert. Revision 80, Hash `3f2d810e…b89f`, `storyPlace.himmelsinseln.origin = [22, 12, -60]`, alle sieben Kapitel. Die `.expect.json` daneben nennt dazu `liftedHash`, den Fingerabdruck der reinen Hebung `applyDelta(0.9-Welt, upgradeContent(0.9-Welt))` = `882654a4…5a11`. Den kann ein späterer Update-Test 0.9 → 0.95 für die erste Revision nach dem Öffnen nutzen, Kapitel, Orte und Inventare vergleicht `unit/6p.test.mjs` schon. Jeder weitere Lauf von `browser/6p.mjs` legt seine eigene Fassung im Laufordner ab (andere Uhr, deshalb anderer Hash).

## Angepasste bestehende Prüfungen

- `unit/2p.test.mjs`: `CONTENT` 4 → 5.
- `unit/5p.test.mjs`: Kapitelreihenfolge um `finale`, `folgejahr` ergänzt, Gebiete um `himmelsinseln`. Die Markenprüfung sucht Marken aller Kapitel im jeweiligen Ort (die Inseln haben kein gleichnamiges Kapitel). Der 0.8-Hof hebt jetzt auf 5, zusätzlich prüft `target: 4` weiter genau die drei Gebiete und Kapitel von Stand 4.
- `unit/5i.test.mjs`: Die 0.9-Musterwelt ist weiter Stand 4 mit fünf Kapiteln und drei Gebieten an den regulären Ursprüngen. Geändert sind nur `CONTENT` (jetzt 5) und die Gebietsliste der Partie (jetzt mit `himmelsinseln`).
- `browser/4p.mjs`, `browser/2i-hof.mjs`: erwarten nach dem Heben Inhaltsstand 5 statt 4.

## Abweichungen vom Vertrag

1. **Inseln weichen nur waagrecht aus.** Der Vertrag sagt „freier Ersatzplatz“. Ein abgesenkter Quader wäre zwar frei, aber nicht spielbar. Ohne Platz auf der regulären Höhe bleibt die Welt auf Stand 4.
2. **Generator 2.** `storyPlacement` läuft jetzt für Generator 1 und 2 (Wunsch aus 7W). Rückwärtsverträglich, Generator 0 unverändert.

## Offene Punkte für die Integration

1. **`session.js` `builderWorld`:** Statt `if (!regions.length) world.records.world.info.content = 3;` braucht es
   ```js
   import { contentFor } from './save/migrations.js';
   world.records.world.info.content = contentFor(placement, regions);   // im Zweig if (placement)
   ```
   Sonst trägt ein Hofentwurf ohne Platz für die Inseln Stand 5 ohne `storyPlace.himmelsinseln`, und der Inselplatz würde bei jedem Öffnen neu gesucht.
2. **`content/catalog.js` `playablePlaces`** ergänzt Lindhain nur bei `generator === WORLD.generator` (1). Für Welten mit Generator 2 (7W) fehlen dann Lindhain und damit die Prologmarken am Markt und die Marke von `folgejahr`. `fallbackAnchors` sucht dafür Ersatzzellen im Gelände. Vorschlag: `if (![1, 2].includes(generator) || …) return places;`.
3. **`play.js`:** keine Änderung nötig, `regionPlacements(checkpoint, placement)` liefert die Inseln mit, und `upgradeContent` erhält `regions` wie bisher.
4. **Bei Ersatzplätzen liegt die Wiese in einer Senke.** Die Wiese wird flach auf y 19 ausgehoben (Erde darunter, Luft darüber). Am Standardplatz schließt sie an das Hofplateau an. Am Ersatzplatz (Turmfall `[46, 12, −60]`) liegt das Gelände ringsum bei y 23 bis 25, die Wiese ist dann eine Senke mit 4 bis 5 Blöcken hohen Wänden. Hinein und hinaus geht es nur durch Graben oder Bauen. Wahlfrei für G: eine Rampe im Ortsplan außerhalb der Korbfläche. Der Text „hinter dem Hof“ stimmt dort nur ungefähr.
5. Plan abhaken: Zeile 6P in `arbeitspakete.md` und Stand in `glimmertal.md` (gehört der Integration).
6. Bei der Umstellung auf 0.95 prüft `browser/2i-hof.mjs` Zeile 186 weiter `VERSIONS.app === '0.9'` und Protokoll 7. Das muss die Integration mit umstellen.

## Nicht geprüft

- Store-Update von 0.9 auf 0.95 im selben Profil (`3i-update.mjs`-Art), weil die Store-Fassung noch 0.9 ist. Geprüft ist Import und Öffnen mit dem neuen Code.
- Generator 2 mit echtem Gelände aus 7W: Die Prüfung nutzt einen Zustand, dessen Platzwahl kein Gelände liest. `fallbackAnchors` würde für fehlende Marken `world/terrain.js` mit Generator 2 brauchen, das hier noch fehlt.
- Spielen des Finales in einer gehobenen Welt, insbesondere am Ersatzplatz (Weg zur Wiese, Fahrt, Rätsel). Die Marken sind nur rechnerisch frei und begehbar.
- Musterwelten aus `backup-v1` (Sicherung 1B) wurden nicht einzeln auf Stand 5 gehoben, `world-v1` deckt denselben Musterhof ab.
