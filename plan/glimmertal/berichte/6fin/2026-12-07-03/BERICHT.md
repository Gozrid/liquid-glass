# 6FIN · Himmelsinseln und Finale · Bericht

Lauf 2026-12-07-03 vom 07.12.2026 · Branch `glimmer/6fin` · Basis `482faeb`, zusammengeführt mit `main` `d6c4c72` (7I, nur Planordner und `0e.mjs`) · Port 8023 · Node 26.14.0, Chromium (Playwright aus der Hauptarbeitskopie), headless und stumm, Browserlauf unter `sperre.py`.

## Lieferung

| Datei (`parts`-Pfad) | Art |
| --- | --- |
| `glimmer/content/places/himmelsinseln.js` | neu · Ort `himmelsinseln`, Ortsformat 1 |
| `glimmer/content/chapters/finale.js` | neu · Kapitel `finale`, Format 2 |
| `glimmer/sim/story.js` | Bedingung `bothAtMark`, Folgen `spend`, `swap`, `travel`, Kapitelfeld `travel`, Regel `story.travel`, Hilfen `travelCells`, `travelUse`, `travelJumps`, `ABILITIES` + `freiform`, `TRAVEL_NEAR` |
| `glimmer/sim/actions.js` | nur Ergebnisfeld `move` samt Kopfkommentar |
| `glimmer/content/blocks.js`, `glimmer/render/atlas.js` | sieben Blöcke angehängt (Index 38 bis 44) mit Kacheln |
| `sim/encounters.js` | unverändert, der fünfte Wächter nutzt die vorhandene Begegnung |

Prüfungen: `tests/unit/6fin.test.mjs` (14), `tests/browser/6fin.mjs`, Testseite `tests/browser/pages/6fin.html` mit `6fin.mjs` und `6fin-fixture.mjs`. Angepasst: `tests/unit/1i-basis.test.mjs` (Lichtquellentabelle um `['block.crown_glow', 13]` ergänzt, weil Leuchtlaub leuchtet).

## Ort `himmelsinseln`

`HIMMELSINSELN_ORIGIN = [22, 12, -60]`, Größe `[48, 52, 44]`: Welt x 22…69, y 12…63, z −60…−17. Der Quader schließt nordöstlich an den Hof (z −16) und östlich an Lindhain (x 21) an und überschneidet in der Draufsicht keinen anderen Ort der Standardwelt (geprüft gegen `WORLD.places`, Altwald und `REGIONS`). 6391 Zellen, Palette mit 14 Blöcken.

| Teil | Weltlage |
| --- | --- |
| Ballonwiese | x 22…32, z −29…−17 eben auf y 19 (Erde darunter ab y 12), Luft bis y 34, Kiesweg vom Hofplateau bei x 23…24 |
| Ballon im Tal | Korb 5 × 5 x 25…29, z −27…−23 (Boden y 19, Rand y 20 mit drei Lücken), vier Seilpfosten, Hülle y 24…33 mit vier Rissen |
| Landeinsel | Mitte (31, −40), Oberfläche y 44, Landekorb der Former x 29…33, z −42…−38 mit vier Laternenpfosten |
| Harfeninsel | Mitte (48, −40), y 46, Wolkenstege mit Zaun zu Landeinsel, beiden Harfen und Sturmplatz |
| Windharfen | Inselchen (48, −53) und (48, −27), y 47, Abstand der Stationen 28 Blöcke |
| Sturmplatz | Mitte (62, −40), y 48, Sturmwächter aus Himmelsstein, Sturmwolken und Wolken. Sturmwand A (15 Zellen) auf dem Steg bei x 54 |
| Krone | Treppe z −45…−48 hinter Sturmwand B (15 Zellen), Astplattform um (62, −54) auf y 52, Stamm bis y 53, Kronendach aus 273 Zellen schlafendem Laub y 56…63 |

Anker (Fußzellen, Welt): `eingang` [23,20,−17], `story-stein` [23,20,−21], `korb-tal` [27,20,−25], `korb-inseln` [31,45,−40], `harfe-nord` [48,48,−54], `harfe-sued` [48,48,−26], `waechter` [61,49,−40], `kronenplatz` [62,53,−50], `herz` [62,54,−54]. Weitere Exporte: `BASKET = { min: [−2,−1,−2], max: [2,0,2] }`, `BALLOON_REPAIR { gaps, tears }`, `STORM_WALL_A`, `STORM_WALL_B`, `CROWN_LEAVES`.

Die unterste Inselzelle liegt bei y 34. Generator 1 erreicht an den Inselspalten höchstens y 32 bis 36, die Prüfung belegt das für fünf Startwerte. Zwischen Wiese und Inseln bleibt das Gelände unberührt. Je nach Startwert zeigt die Wiese am Ostrand eine Felskante bis zur Hügelhöhe.

**Ballon im Tal.** Der Prolog-Landeplatz `weidenhang/spawn.1` liegt auf dem Hofweg vor dem Haus. Ein Korb samt Hülle würde dort den Weg und eigene Bauten blockieren, und `weidenhang.js` gehört nicht zu diesem Paket. Hedda hat den Ballon deshalb auf die Wiese hinter dem Hof bringen lassen (Text von `start`). Der Korb ist die Blockgruppe `BASKET` um `korb-tal` bzw. `korb-inseln`: Boden und Rand 5 × 5 aus `block.basket`, nach der Reparatur drei Planken im Rand.

## Neue Blöcke (angehängt, Index 38 bis 44)

| Kennung | Name | Eigenschaften |
| --- | --- | --- |
| `block.cloud` | Wolke | fest, abbaubar |
| `block.skystone` | Himmelsstein | fest, abbaubar |
| `block.storm` | Sturmwolke | fest, nicht abbaubar (Sturmwände) |
| `block.basket` | Ballonkorb | fest, nicht abbaubar |
| `block.envelope` | Ballonhülle | fest, nicht abbaubar |
| `block.crown_dim` | Schlafendes Kronenlaub | fest, nicht abbaubar |
| `block.crown_glow` | Leuchtlaub | fest, nicht abbaubar, Licht 13 |

Jeder Block hat einen eigenen Stil gleichen Namens in `STYLES`, der Korb drei Flächenkacheln. `2r.test.mjs` (Stil je Block, paarweise unterscheidbar) und die Lichtquellentabelle in `1i-basis.test.mjs` sind abgeglichen.

## Signaturen und Datensätze

- **`move`** (`sim/actions.js`): Regelergebnis `{ …, move: { [actorId]: [x, y, z] } }`. Dieselbe Revision trägt Uhr und Figurenstände wie `flush: true`, die versetzte Figur mit neuer `pos` bei gleichem `yaw` und `pitch`. Die Geschwindigkeit fällt weg. Unbekannte Figur, keine drei endlichen Zahlen, eine Körperzelle außerhalb der Welt oder in festem Material (nach den Blöcken derselben Regel) werfen wie jede fehlerhafte Regel, nichts ändert sich. Systeme dürfen kein `move` liefern. Beispiel-Delta: `records: [{clock}, {actors, id: a, value: {…, pos: [31.5, 45, -39.5]}}, {actors, id: b, …}, {story, id: 'finale', …}, {lastActions}]`.
- **Folge `{ op: 'travel', mark }`**: `travelCells` wählt freie Standzellen am Anker (Boden fest, Fuß und Kopf Luft) in fester Ringfolge, die kleinere Figuren-ID erhält die erste. Ohne zwei Zellen: `no_room`.
- **`story.travel { chapterId: 'finale', to: 'himmelsinseln' | 'tal' }`**: `invalid` · `locked` (Kapitel nicht spielbar oder `aufstieg` nicht abgeschlossen) · `not_ready` · `out_of_reach` (handelnde Figur: Auge bis Mitte des Abfahrtsankers über `reach`; andere Figur: Fußpunkt weiter als `TRAVEL_NEAR = 6`) · `no_room`. Ergebnis `{ flush: true, move }`, kein Kapitelfortschritt.
- **`travelUse(chapters, cell, { records, anchor }) → Use | null`** in `sim/story.js`, Form wie `hof.js useOf`:
  - `{ kind: 'story.travel', payload: { chapterId: 'finale', to }, verb: 'Fahren', what: 'Himmelsinseln' | 'Ballonwiese am Hof' }`
  - `{ kind: 'story.agree', payload: { chapterId: 'finale', stepId: 'aufstieg', purpose: 'step' }, verb: 'Aufsteigen', what: 'Himmelsinseln' }` im Schritt `aufstieg` am Talkorb
  - `{ none: true, verb: '', what: 'Ballonkorb' }` · `null`, wenn die Zelle zu keinem Korb gehört
- **`travelJumps(delta, poses, limit = 2) → [actorId…]`**: Figuren, die ein Delta weiter als `limit` von ihrer gezeigten Haltung versetzt.
- **Kapitelfeld `travel`**: `{ after: 'aufstieg', basket: BASKET, ends: { tal: { placeId: 'himmelsinseln', anchorId: 'korb-tal', name }, himmelsinseln: { …, anchorId: 'korb-inseln', name } } }`.
- **Bedingung `{ op: 'bothAtMark', radius: 2 }`**: beide Fußpunkte waagrecht höchstens 2 von der Markenmitte, Fußhöhe in [y, y + 0,75). Damit heißt „beide im Korb“ wirklich im Innenraum 3 × 3.
- **Folgen `spend { itemId, count }`** (aus beiden Beständen, kleinere ID zuerst) und **`swap { blockId, to, offsets }`** (ersetzt nur passende Zellen). Je Figur steht ein Datensatz `inventory` im Delta, auch wenn `spend` und `bridge` beide abbuchen.

## Kapitel `finale` · „Über den Wolken“

| Schritt | Anker | Wirkung |
| --- | --- | --- |
| `start` | `story-stein` | Zustimmung beider |
| `ballon` | `korb-tal` | `hasItem item.cloth min 2 any`, dann `spend` 2 Stoff, `swap` 4 Risse zu Hülle, `bridge` 3 Planken je Figur in die Korblücken |
| `aufstieg` | `korb-tal` | `bothAtMark` 2, Zustimmung, `travel` nach `korb-inseln` |
| `inseln` | `harfe-nord` / `harfe-sued` | `stations`, `openPassage block.storm` Sturmwand A |
| `krone` | `waechter` | Begegnung `sturmwaechter`, 4 abwechselnde Treffer oder friedlich `zusammenstehen` (Alternative `vorauseilen`), `openPassage` Sturmwand B |
| `vereint` | `herz` | `threadAtMark`, Zustimmung, `swap` 273 Zellen zu Leuchtlaub |
| `gabe` | `herz` | `grant freiform` |
| `abspann` | `herz` | Zustimmung beider |
| `frei` | | Ende, Fahrt bleibt offen |

**Reparaturbedarf:** zwei Stoff zusammen (eine Figur trägt beide; Webstuhl aus Wolle oder bei Fabius, 210 Münzen) und je Figur drei Holzplanken. Stoff und Planken werden verbraucht.

## Aufrufe und Ergebnisse

| Aufruf | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/` | 544 Tests, 543 bestanden, 1 fehlgeschlagen: `0a.test.mjs` „parts nennt genau die ausgelieferten Dateien“ (die zwei neuen Dateien fehlen im Store-Katalog der Integration). Ausgabe `unit.txt` |
| `node --test plan/glimmertal/tests/unit/6fin.test.mjs` | 14 von 14 |
| `GLIMMER_URL=http://127.0.0.1:8023 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/6fin.mjs` | 3 bestanden, 0 fehlgeschlagen, Konsole ohne Unerwartetes. `browser.txt`, `messwerte.json`, je Spielweise fünf Bilder |

Läufe `2026-12-07-01` und `-02` liefen vor dem Zusammenführen und vor dem Feinschliff von Hülle, Sturmwolke und Kamerapunkten der Bilder, beide grün.

Die Browserprüfung spielt beide Spielweisen von `start` bis `frei`: Story-Stein, Reparatur, Aufstieg über „Benutzen“ am Korb mit Rollentausch nach der ersten Zustimmung, Harfen (falsche Station abgelehnt), Wächter (regulär mit abgelehntem Doppeltreffer, friedlich mit abweichender Wahl und Rollentausch), Krone ohne Faden abgelehnt, mit Faden erleuchtet, Gabe und Abspann. Danach zurück ins Tal, wieder hinauf und wieder hinunter, zuletzt Rollentausch mit Neuladen: Kapitelstand, beide Fußpunkte und Gaststand gleich. Beide Spielweisen enden mit demselben Stand.

Bilder angesehen: Wiese mit rot-cremefarbenem Ballon zwischen Lindhain und Hof, Inseln darüber sichtbar · Landeplatz mit Laternenkorb, Stegen, Wächter und dunkler Krone · Rätselinsel mit Nordharfe, Sturmwand B und Wächter · leuchtende goldene Krone über der Astplattform · Rückkehr: beide im geflickten Korb im Tal.

## Abweichungen und Ergänzungen zum Vertrag

- **Ballonplatz nicht am Prolog-Anker** (siehe oben). Rückwärtsverträglich, der Prolog bleibt unverändert.
- **Fahrt ab `aufstieg`.** `story.travel` verlangt den reparierten Ballon über den abgeschlossenen Schritt `aufstieg`. Den ersten Aufstieg machen beide als gemeinsame Zustimmung, damit das Kapitel vorrückt. Vor `aufstieg` antwortet die Regel `locked`, `travelUse` bietet am Talkorb dann „Aufsteigen“ an.
- **Erweiterungen in `sim/story.js`** (Kapitelformat 2, nur angehängt): Bedingung `bothAtMark`, Folgen `spend`, `swap`, `travel`, Kapitelfeld `travel`. Bestehende Kapitel und `STORY_OPS` bleiben unverändert, alle Prüfungen der Kapitel 1 bis 4 sind grün.
- **Abspann mit Anker.** `agree` braucht eine Marke. `abspann` liegt am `herz`. Sendet die Bedienung die Zustimmung woanders, antwortet die Regel `out_of_reach`.

## Offene Punkte für die Integration

1. **`content/catalog.js`:**
   ```js
   import finale from './chapters/finale.js';
   import himmelsinselnPlace, { HIMMELSINSELN_ORIGIN } from './places/himmelsinseln.js';
   export const STORY_CHAPTERS = Object.freeze({ prolog, altwald: altwaldChapter, spiegelsee, kammgebirge, daemmermoor, finale });
   // REGIONS um { origin: HIMMELSINSELN_ORIGIN, place: himmelsinselnPlace } ergänzen (Ursprung unverändert, nicht southOfFarm)
   ```
2. **Store-Katalog `parts`:** `glimmer/content/chapters/finale.js` und `glimmer/content/places/himmelsinseln.js`. Dann ist `0a.test.mjs` wieder grün.
3. **`play.js` · Benutzen am Korb:** in `useNow()` vor `useOf(…)`:
   ```js
   const ride = target ? travelUse(STORY_CHAPTERS, target.hit, { records: rec, anchor }) : null;
   if (ride) return ride;   // { kind, payload, verb, what } oder { none: true, … }
   ```
   `useAct` sendet dann `request('story.travel', { chapterId: 'finale', to })` bzw. `story.agree`. `hintOf` zeigt „Fahren · Himmelsinseln“.
4. **`play.js` · Neuaufsetzen nach `move`:** nach jedem eingespielten oder selbst bestätigten Delta `const jumped = travelJumps(delta, cur)`. Gastgeberin: für jede ID `prev[id] = cur[id] = poseOf(delta-Figur)`, damit nicht über den Abgrund interpoliert wird. Gast: Positionspuffer `buffer` leeren, wenn eine Figur springt. Eigene Figur: Kamera ohne Gleiten neu ansetzen (`stage.look(pose)` ohne `dt`), `look.yaw`/`look.pitch` behalten. Ein gehaltener Faden erlischt durch den Ortswechsel von selbst (`threadActive`). Die Bedienung kann danach `thread.release` senden.
5. **Größe der Revision `vereint`:** 273 Blockänderungen, rund 13,7 KB JSON in einem Delta.
6. **6U:** Gabe `freiform` in die Liste der Gaben, Himmelsinseln in `SITES` der Karte (Anker `korb-inseln`), Abspann beim Schritt `abspann` an der Krone zeigen. Die Wahlen heißen im Tagebuch „Zusammenstehen“ und „Vorauseilen“.
7. **6P:** `storyPlace.himmelsinseln.origin` mit dem Quader 48 × 52 × 44. Im Zielbereich darf es keine eigenen Blöcke geben.
8. **7W:** Die Fläche x 22…69, z −60…−17 ist Ortsfläche, die Wiese x 22…32, z −29…−17 Zugang vom Hofplateau. Unter den Inseln (unterste Zelle y 34) darf Generator 2 nicht höher bauen.

## Nicht geprüft

- Die echte Partie (`play.js`, HUD, Tagebuch, Abspann der Bedienung) und der Store mit zwei Profilen und Netzverbindung. Die Paketszene vertauscht die Rollen nur, indem sie speichert und beide Simulationen neu lädt.
- Bestehende Welten (6P) und Generator 2 (7W).
- Gelände anderer Startwerte nur rechnerisch: Bilder nur mit der Musterwelt 0.8 (Startwert 1977268839).
- Nachtbild der Inseln, Licht- und Bildzeit des Leuchtlaubs auf schwächeren Geräten, Klang.
