# 6D · Folgejahr · Bericht (07.12.2026)

[Auftrag](../../../auftraege/phase-6/6d.md) · Vertrag [technik.md 15.4](../../../technik.md) · Branch `glimmer/6d` · Arbeitskopie `plan/glimmertal/.lokal/worktrees/6d` · Port 8025

## Basisstand

Basis `482faeb`. Vor der Lieferung `main` bei `d6c4c72` (7I, nur Plan und `tests/browser/0e.mjs`) zusammengeführt, alle Prüfungen danach wiederholt. Lauf `2026-12-07-01` vor, Lauf `2026-12-07-02` nach der Zusammenführung.

## Dateien

| Datei | `parts`-Pfad | Art |
| --- | --- | --- |
| `content/chapters/folgejahr.js` | `glimmer/content/chapters/folgejahr.js` | neu |
| `content/people/folgejahr.js` | `glimmer/content/people/folgejahr.js` | neu |
| `content/people/index.js` | `glimmer/content/people/index.js` | Wiederexport |
| `sim/village.js` | `glimmer/sim/village.js` | geändert |
| `ui/village.js` | `glimmer/ui/village.js` | geändert |
| `plan/glimmertal/tests/unit/6d.test.mjs`, `plan/glimmertal/tests/browser/6d.mjs` | – | neu |

## Signaturen

`content/people/folgejahr.js` (über `content/people/index.js` exportiert):

- `SIDE_STORIES` · zwölf `{ id: 'side.<personId>', personId, title, reputation, steps, reward: { itemId, count }, done }` in der Reihenfolge von `PEOPLE`. Schritt `{ id, kind: 'talk' | 'bring' | 'together', text, reply, label?, request? }`.
- `sideStoryOf(personId)`, `SIDE_END = 'frei'`
- `FESTIVALS_AFTER[season] = { season, marker: 'fest.<season>', name, description, gift: { itemId, count }, lines: { [personId]: Satz } }`
- `ROUTINES_AFTER = { hedda: { near: 'market' }, mira: { near: 'work.selma' }, pim: { near: 'spawn.1' } }` (je mit `note`)

`content/chapters/folgejahr.js` · Kapitelformat 2, `id: 'folgejahr'`, Name „Ein Jahr danach“, `requires: 'finale'`. Schritte `jahr` (Bedingung `count sideStory has reward min 1`, Marke Markt Lindhain), `geschichten` (`min 12`), `frei`.

`sim/village.js`:

```js
createVillage({ world, places, records? })  // records: () → state.records, wahlfrei
  → { personAt(id, tick, records?), peopleAt(tick, records?), changed(blocks?), marketAt(), rules }
villageFestival(tick, records?)  // nach dem Finale: { ...Fest, name, description, after: { marker, gift, visited } }
finaleDone(records)              // story.finale.done enthält 'abspann'
villageSideStory(state, personId)
  // → null vor dem Finale, sonst { id, personId, title, stage: 'locked'|'active'|'completed', requiredReputation,
  //     reward, count, index, step: { id, kind, text, label?, request? } | null, text }
villageConversation(state, id, actorId)  // wie bisher, zusätzlich side: villageSideStory(...)
villageRules['village.side'] = { personId, stepId }
```

`village.side` prüft Person in Reichweite, Finale beendet, Ruf (nur vor dem ersten Schritt), aktuellen Schritt. `bring` nimmt `request` aus dem Inventar der handelnden Figur. `together` verlangt beide Figuren in Reichweite der Person. Der letzte Schritt gibt die Belohnung der handelnden Figur und +3 Ruf. Ablehnungen: `invalid`, `nothing_there`, `out_of_reach` (auch für die fehlende zweite Figur), `locked`, `not_needed` (abgeschlossen oder veralteter `stepId`, damit auch zwei gleichzeitige Griffe nur einmal wirken), `no_material`.

`village.festival` nach dem Finale: einmal je Fest `fest.<jahreszeit>` in `story.folgejahr.done` und die Gabe an beide Figuren in derselben Revision. Ruf je Jahr wie bisher. Wurde das Fest im selben Jahr schon vor dem Abspann gefeiert, gibt es nur noch Gabe und Vermerk.

`ui/village.js` · `mountVillagePanel` unverändert. Neue Karte „Nebengeschichte“ unter dem Gespräch (gesperrt mit Rufgrenze, aktueller Schritt mit Bedarf, Belohnung und Schaltfläche, Abschluss). Die Festkarte zeigt die Fassung des Folgejahrs und die gemeinsame Gabe. Bedienung mit Tastatur und Touch wie die bestehenden Einträge, Fokus bleibt nach jedem Schritt auf der Nebengeschichte.

## Datensätze

```js
sideStory.lotte = { step: 'tragen', done: ['teig', 'mehl'] }
sideStory.lotte = { step: 'frei', done: ['teig', 'mehl', 'tragen'],
                    reward: { itemId: 'item.food.strawberry_cake', count: 2, by: 'p-…', day: 3 } }
story.folgejahr = { step: 'geschichten', done: ['fest.spring', 'jahr'] }
```

## Nebengeschichten

| Person | Geschichte | Schritte | Belohnung |
| --- | --- | --- | --- |
| Hedda | Gedenktafel am Rathaus, Einweihung mit der Glocke | Gespräch, 6 Planken, gemeinsam | 3 × Laterne |
| Brannik | Glimmerklinge aus Erz der Tiefmine | Gespräch, 1 Glimmererz, 2 Eisenbarren | Glimmerhacke |
| Lotte | Brot für das ganze Dorf | Gespräch, 3 Mehl, gemeinsam tragen | 2 × Erdbeerkuchen |
| Ole | Licht am Steg, die Glocke im Nebel | Gespräch, 2 Glas, gemeinsam lauschen | 4 × Grünkohlsaat |
| Mira | Former-Schrift, die im Licht lesbar wird | Gespräch, 2 Stoff, gemeinsam vorlesen | Tisch |
| Pim | Drache „Glimmer Zwei“ statt Ballonfahrt | Gespräch, 2 Wolle, gemeinsam steigen lassen | 4 × Maissaat |
| Rosweth | Leuchtende Keimlinge, „mutige Ringelblumen“ | Gespräch, 3 Erde, gemeinsam ansehen | Glimmerkanne |
| Anselm | Neuer Schwarm, Honig schmeckt nach Licht | Gespräch, 2 Stroh, gemeinsam ruhig bleiben | Bienenstock |
| Gerda | Die Geschichte am Herd selbst erzählen | Gespräch, 2 Rüben, gemeinsam erzählen | Fass |
| Jorin | Junge Linden am Hofweg | Gespräch, 4 Zaun | 10 × Stamm |
| Selma | Die Karte bekommt ein Oben (Himmelsinseln) | Gespräch, gemeinsam zeigen | 4 × Glas |
| Fabius | Laterne für den Wagen am Pass | Gespräch, 1 Laterne | 4 × Tomatensaat |

Ruf ab 3 oder 4. Feste nach dem Finale: „Blütenfest im Glimmerlicht“ (3 × Erdbeersaat), „Lange Sommertafel“ (2 × Honigmilch), „Großes Erntefest“ (3 × Kürbissaat), „Lichterabend im Glimmer“ (2 × Laterne). Jede Person hat auf zwei Festen einen eigenen Satz. Tagesziele nach dem Abspann: Hedda hält Sprechstunde am Markt (lokal 20/20), Mira zeichnet bei Selma (31/18), Pim wartet am Südtor auf den Ballon (26/28). Keine dieser drei hat einen Laden.

## Aufrufe und Ergebnisse

Node 26.14.0, Playwright aus der Hauptarbeitskopie, macOS, Server `python3 -m http.server 8025 --bind 127.0.0.1 --directory <Arbeitskopie>`, am Ende beendet.

| Aufruf | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/6d.test.mjs` | 9 von 9 ([unit-6d.txt](unit-6d.txt)) |
| `node --test plan/glimmertal/tests/unit/` | 538 von 539. Fehlt nur `0a` „parts nennt genau die ausgelieferten Dateien“: die zwei neuen Dateien stehen noch nicht im Katalog der Integration ([unit-alle.txt](unit-alle.txt)) |
| `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8025 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/6d.mjs` | 21 von 21, keine Konsolenfehler ([browser.txt](browser.txt), Lauf 01 ebenso [21 von 21](../2026-12-07-01/browser.txt)) |
| dasselbe mit `3u.mjs` (Dorf-Dialog) | bestanden ([regression-3u](regression-3u/ausgabe.txt)) |
| dasselbe mit `3i-fest.mjs` (Fest im Store, zwei Profile) | 9 von 9 ([regression-3i-fest](regression-3i-fest/ausgabe.txt)) |

Die Ausgaben von `3u` und `3i-fest` liegen in diesem Laufordner statt unter fremden Paketkennungen.

Abgedeckt in `6d.test.mjs`: Inhalt und Kennungen, Kapitelprüfung mit `validateChapter`; vor dem Finale keine Karte, `village.side` gesperrt, Fest ohne Gabe, Tageswege unverändert; alle zwölf Geschichten mit Gastgerät, wiederholter Aktion, doppeltem Griff der anderen Figur, fehlender zweiter Figur, fehlendem Material und Speichern, Laden, Gastgeberwechsel zwischen den Schritten, Belohnungssumme genau einmal, Kapitel `jahr` → `geschichten` → `frei`; Rufsperre; alle vier Feste mit Gabe und Vermerk genau einmal, Festgespräche, Folgejahr ohne neue Gabe; Fest vor dem Abspann am selben Tag; ältere Welt ohne `sideStory` und `folgejahr`; Gastgeberwechsel mit Hash- und Datensatzvergleich; alle Tageswege an Werk- und Festtagen (Tage 1, 3, 12, 26) im ausgelieferten Lindhain, verbauter Platz fällt auf den alten Arbeitsplatz zurück.

Browser: Lotte am Desktop mit Tastatur und Maus bis zur Belohnung, Fest des Folgejahrs mit Gabe für beide, Selma mit Touch auf 390 × 720 bis zur Belohnung. Bildschirmfotos `desktop-1` bis `desktop-5`, `touch-1` bis `touch-3`.

## Abweichungen vom Vertrag

1. **`sideStory` erweitert.** Abgeschlossen steht `step: 'frei'` und zusätzlich `reward: { itemId, count, by, day }` (Beispiel oben). Die Kapitelbedingung zählt damit abgeschlossene Geschichten (`count … has: 'reward'`), und der Datensatz belegt die einmalige Vergabe. Ältere Leser sehen weiter `{ step, done }`.
2. **Fest legt fehlenden Kapitelstand an.** Fehlt `story.folgejahr`, schreibt das erste Fest nach dem Finale `{ step: 'jahr', done: ['fest.spring'] }`. Sonst ginge der Vermerk verloren.
3. **Keine Rezepte als Belohnung.** Außer der Truhe kennt `content/recipes.js` (K) keine Rezeptsperre. Belohnungen sind daher Gegenstände, Werkzeuge, Blöcke und Saat, darunter die bisher unerreichbaren Glimmerwerkzeuge.
4. **Signaturen ergänzt**, alle wahlfrei und rückwärtsverträglich: `createVillage({ records })`, `personAt(id, tick, records)`, `peopleAt(tick, records)`, `villageFestival(tick, records)`.

## Offene Punkte für die Integration

1. `content/catalog.js`: `import folgejahr from './chapters/folgejahr.js';` und in `STORY_CHAPTERS` **nach** `finale` eintragen: `{ prolog, altwald: altwaldChapter, spiegelsee, kammgebirge, daemmermoor, finale, folgejahr }`. `storyWorld()` legt dann `story.folgejahr = { step: 'jahr', done: [] }` an.
2. `assets/js/os/store/catalog/spiele.js`: `parts` um `glimmer/content/chapters/folgejahr.js` und `glimmer/content/people/folgejahr.js` ergänzen (macht `0a` wieder grün).
3. `play.js`, nach dem bestehenden Muster (`villageRules` sind schon in `RULES`, `village.side` wirkt damit ohne weitere Zeile):
   - `const VILLAGE_RECORDS = ['villageReputation', 'villageDaily', 'villageTalk', 'villageQuest', 'villageFestival', 'sideStory'];` (Spiegel und Tafel-Aktualisierung)
   - `createVillage({ world, places, records: () => rec })`. Der Zugriff wird erst beim ersten Aufruf gelesen, `rec` steht dann. Ohne ihn zeigt die Darstellung Hedda, Mira und Pim nach dem Finale am alten Platz, während die Regel den neuen prüft: Ansprechen schlüge mit „Zu weit weg.“ fehl. Alternativ `village?.peopleAt(lastTick, rec)` in Zeile 950.
   - `panelData()`: `const festival = atFestival() ? villageFestival(lastTick, rec) : null;` und in `useNow()` `villageFestival(lastTick, rec).name`.
   - Wahlfrei: Ablehnung `out_of_reach` bei `village.side` als „Kommt beide nah heran.“ melden. Die Karte nennt das schon, die Fußzeile sagt bisher „Zu weit weg.“
4. 6P: Beim Nachtragen des Kapitelstarts ein vorhandenes `story.folgejahr` nicht überschreiben (siehe Abweichung 2). `sideStory` braucht keinen Eintrag.
5. 7T: `village.side` in `KIND_SOUND` aufnehmen.

## Nicht geprüft

- Die Partie im Store mit zwei Profilen nach dem Finale. Dafür fehlen der Anschluss in `play.js` und das Kapitel `finale` von 6FIN. Geprüft ist die echte Simulation mit echtem Lindhain und der ausgelieferten Tafel auf einer Prüfseite.
- Darstellung des Kapitels im Tagebuch und der Marktmarke in der Zielanzeige (`ui/journal.js`, `ui/hud.js`).
- Laufende Figuren in der 3D-Ansicht nach dem Finale.
- Zusammenspiel mit dem echten Kapitel `finale`. Verwendet wird ein Ersatz mit `abspann` und `frei`. Die Geschichten prüfen `done` auf `abspann`, das Kapitel `folgejahr` über `requires` den letzten Schritt `frei`.
- Echte Touch-Geräte. Geprüft ist ein simulierter Touch-Kontext in Chromium.
