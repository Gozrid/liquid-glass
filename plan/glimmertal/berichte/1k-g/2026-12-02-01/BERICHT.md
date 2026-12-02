# 1K-G · Hofprobe: Weltvorlage und Schrittfolge · Lauf 2026-12-02-01

**Paket:** 1K-G (Geschichte) · **Basis:** Branch `glimmer/1k-g` bei `5ba56cb` (Glimmertal 1K: gemeinsame Bausteine der Hofprobe) · **Ergebnis:** Das Kapitel `fadenprobe` liegt als tief eingefrorene Daten vor, `sim/story.js` prüft es, rückt die Schritte in derselben Revision wie die auslösende Aktion vor und liefert die Sicht fürs HUD. Prüftor bestanden: 14 von 14 neuen Prüfungen, die ganze Folge aus `hofprobe-v1.json` (30 Aktionen, 4 Schrittwechsel) in der echten Simulation. Gesamtlauf 245 von 246, einzige Abweichung die erwartete `parts`-Prüfung aus `0a`. Die Geometrie aus 10.4 stimmt mit der echten Welt überein, nur die Sichtweite ist 7,65 statt „7,7“ (siehe unten).

## Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/content/chapters/fadenprobe.js` | **neu.** Kapitel als reine Daten ohne Importe: Weltvorlage mit Ort `hofprobe`, Startinventar, `abilities`, fünf Schritte samt Texten. Export `default` und `HOFPROBE_ORIGIN`. |
| `assets/js/os/store/apps/glimmer/sim/story.js` | **neu.** `STORY_OPS`, `validateChapter`, `ChapterError`, `withChapter`, `chapterView`, dazu `CHAPTER_REASONS`, `ABILITIES`, `TEXT_MAX`. Importiert nur `../content/thread.js` und `../content/items.js`. |
| `plan/glimmertal/tests/unit/1k-g.test.mjs` | **neu.** Prüftor G nach 10.8 |
| `plan/glimmertal/berichte/1k-g/2026-12-02-01/` | dieser Bericht, `1k-g-protokoll.txt`, `unit-protokoll.txt` |

Keine andere Datei ist geändert. **Neue `parts`** (relativ zu `store/apps/`): `glimmer/content/chapters/fadenprobe.js`, `glimmer/sim/story.js`. Genau diese beiden nennt die scheiternde Prüfung in `0a`.

## Exporte

### `content/chapters/fadenprobe.js`

```text
HOFPROBE_ORIGIN = [-10, 13, 1]          eingefroren
default: Chapter                         tief eingefroren, keine Importe, bei jedem Laden gleich (geprüft mit ?neu=1)
  { id: 'fadenprobe', format: 1, name: 'Hofprobe',
    world: { name: 'Hofprobe', seed: 20261203,
             places: [{ origin: [-10,13,1], place: PlaceV1 'hofprobe' }],
             startItems: { 'block.plank': 48, 'block.stone': 24, 'block.grass': 12, 'block.lantern': 4 },
             abilities: ['thread', 'farm'] },
    steps: [faden, holen, beet, saeen, frei] }
```

Der Ort liegt schon in der Normalform von `validatePlace` (Anker nach ID sortiert), `validatePlace(place, blocks)` liefert eine gleiche Kopie.

### `sim/story.js`

```text
STORY_OPS = ['threadOn', 'hasItem', 'count']                                       eingefroren
validateChapter(chapter, { blocks, validatePlace? }) → chapter                     dasselbe Objekt; sonst ChapterError
class ChapterError extends Error { name: 'ChapterError', field, reason }
withChapter(rules, chapter) → rules                                                eingefroren, gleiche Schlüssel, jede Funktion umhüllt
chapterView(chapter, { records, actors }, actorId) → View oder null
  View = { chapterId, chapterName, id, index (ab 1), count, title, text, role: 'light' | 'fetch' | null, final }
CHAPTER_REASONS   feste Gründe von validateChapter (unten)
ABILITIES = ['thread', 'farm']   Freischaltungen, die eine Weltvorlage nennen darf (10.2), nur anhängen
TEXT_MAX = 120
```

`CHAPTER_REASONS`: `not_object`, `bad_id`, `unsupported_format`, `bad_name`, `unknown_field`, `unsupported`, `bad_world`, `bad_place`, `duplicate_place`, `bad_items`, `unknown_item`, `bad_abilities`, `unknown_ability`, `bad_steps`, `duplicate_step`, `bad_title`, `bad_text`, `text_too_long`, `bad_cond`, `unknown_op`, `unknown_block`, `unknown_step`, `bad_next`, `bad_mark`, `unknown_place`, `unknown_anchor`. Mit `validatePlace` kommt bei einem kaputten Ort der Grund aus `PlaceError` durch (Feld `world.places[i].place.<Feld des Orts>`, wie `validateWorld` in `save/codec.js`).

## Die Schritte und ihre Texte

| id | Titel | `when` | `mark` |
| --- | --- | --- | --- |
| `faden` | Fadenlicht halten | `{ op: 'threadOn', blockId: 'block.seeds' }` | `hofprobe/saatgut` |
| `holen` | Saatgut holen | `{ op: 'hasItem', itemId: 'item.seed.carrot', min: 1, who: 'both' }` | `hofprobe/saatgut` |
| `beet` | Beet vorbereiten | `{ op: 'count', collection: 'field', min: 6 }` | `hofprobe/beet` |
| `saeen` | Säen | `{ op: 'count', collection: 'field', has: 'crop', min: 6 }` | `hofprobe/beet` |
| `frei` | Freies Bauen | `null` (Ende, `next: null`) | keins |

| Schritt | Rolle | Text | Zeichen |
| --- | --- | --- | --- |
| faden | both | Hinten im Stollen liegt Saatgut in einer dunklen Nische. Eine von euch spannt den Glimmerfaden und bringt Licht hinein. | 119 |
| faden | light | Dein Faden leuchtet. Richte ihn auf das Bündel an der Westwand der Nische, damit die andere es sehen kann. | 106 |
| faden | fetch | Die andere hält schon Licht. Zeigt einander die Nische: Das Bündel liegt ganz hinten an der Westwand. | 101 |
| holen | both | Das Licht ist erloschen. Haltet den Faden wieder auf das Bündel, dann kann die andere es greifen. | 97 |
| holen | light | Bleib, wo du bist, und lass das Licht auf dem Bündel. Greifen kann es jetzt nur die andere. | 91 |
| holen | fetch | Die Nische leuchtet. Geh hin und nimm das Saatgut, es reicht für euch beide. | 76 |
| beet | both | Zurück zum Hof! Lockert im Beet gemeinsam sechs Grasfelder zu frischem Ackerboden. | 82 |
| saeen | both | Jede von euch hat drei Samen. Sät sie in die lockeren Felder, bis alle sechs bestellt sind. | 91 |
| frei | both | Geschafft, euer erstes Beet ist bestellt! Jetzt gehört der Hof euch beiden. Baut, was euch Freude macht. | 104 |

Die Texte nennen keine Tasten (die passende Bedienung zeigt das HUD daneben, 10.5) und versprechen nichts, was 1K nicht hat (kein Wachstum). „light“ in `faden` gilt, solange der Faden noch nicht auf dem Bündel liegt: Sobald er es trifft, ist `faden` erfüllt und der Schritt steht auf `holen`.

## Geometrie in der echten Welt

Welt aus `createWorld` mit `worldPlaces()` (Weidenhang, Stollen) und danach dem Ort `hofprobe`, Generator 1, Seed 20261203, echte Kollision und `raycast`. Alle Werte stehen als Prüfungen in `1k-g.test.mjs`.

| Angabe aus 10.4 | gemessen |
| --- | --- |
| Ort Größe `[23,8,12]`, Palette `[block.air, block.seeds]`, eine Zelle | ja, Zelle lokal `[14,0,11]` = Welt `[4,13,12]`; ohne den Ort ist diese Zelle Luft der Nische |
| Bündel an der Westwand der Nische | x 4 ist die westlichste Zelle der Nische (x 4…8, z 9…14), westlich davon `block.stone`, darunter fester Fels (y 12) |
| Anker `saatgut [5,13,12]`, `licht [12,13,11]`, `beet [-10,20,1]`, alle `path` | ja, alle drei sind Standplätze (Füße und Kopf frei, fester Boden) |
| Nische ohne Faden Himmels- und lokales Licht 0 | alle 119 freien Zellen der Nische (5 × 6 × 4 − Bündel) `{ sky: 0, local: 0 }` |
| Sichtlinie von `licht` auf die Ostseite des Bündels, 7,7 Blöcke | Auge `[12.5, 14.62, 11.5]` bis Mitte der Ostseite `[5, 13.5, 12.5]`: **7,649** Blöcke (< `THREAD_RANGE` 16). `raycast` bis `d − SIGHT_SLACK` trifft nichts, der volle Strahl trifft `[4,13,12]` `block.seeds` mit Normale `[1,0,0]`. Ein Faden mit diesem Blickpunkt beleuchtet 70 Zellen, genau eine davon ist das Bündel. |
| Griffweite von `saatgut` | Auge bis Mitte des Bündels **1,50** (Reichweite 5), `checkTarget` → `null` |
| Beet: 30 Grasfelder x −12…−8, y 19, z −1…4 | 30 von 30 `block.grass` mit Luft darüber, alle 30 vom Auge am Anker `beet` in Reichweite 5; der Anker steht auf Gras |
| Weg Startplatz → Hofweg → Stollen → Nische | Breitensuche wie in `1i-basis` (Stufen von einer Zelle, Kopffreiheit) ab `spawn.1` `[-3,20,-3]`: `beet` nach 12, `licht` nach 56, `saatgut` nach 64 Zellen erreichbar, der Weg führt durch das Tor bei x 18 |

**Abweichung:** Die Sichtweite misst 7,649, gerundet 7,6 und nicht 7,7. Bezugspunkte: Auge über der Mitte der Ankerzelle (`eyeOf`, Augenhöhe 1,62), Ziel die Mitte der Ostfläche. Das ändert nichts an der Regel (weit unter 16), nur die Zahl in 10.4 sollte „7,6“ oder „rund 7,65“ heißen.

**Reihenfolge der Orte ist wichtig:** Der Stollen setzt in der Nische ausdrückliche Luftzellen. Der Ort `hofprobe` muss deshalb **nach** dem Stollen platziert werden (`places: [...worldPlaces(), ...chapter.world.places]` wie in 10.7), sonst überdeckt die Luft des Stollens das Bündel. Die Prüfung nutzt genau diese Reihenfolge.

## Verhalten und Entscheidungen

- **withChapter.** Jede Regel wird umhüllt. Die Regel läuft immer zuerst und genau einmal. Ohne `records.story[chapter.id]`, bei einem Schritt mit `when: null`, bei einem unbekannten Schritt, bei einer Ablehnung oder einer falsch geformten Gruppe kommt **genau das Ergebnisobjekt der Regel** zurück (auch `undefined`). Sonst bildet es die Sicht danach (Datensätze der Gruppe ersetzen die bestehenden, `value: null` entfernt, Blöcke der Gruppe überlagern `ctx.world.getBlock`, Figuren aus `ctx.state.actors`), prüft den aktuellen Schritt, rückt zu `next` vor und wiederholt das. Bei einer Änderung liefert es `{ ...out, records: [...out.records, { collection: 'story', id, value: { step, done } }] }`: `flush`, `blocks` und alle anderen Felder bleiben, die Gruppe der Regel wird nicht verändert. Eine angenommene leere Gruppe (`{}` oder `undefined`) kann ebenfalls vorrücken.
- **Nie zurück.** Geprüft wird nur der aktuelle Schritt und danach die folgenden. `done` behält die bisherigen Einträge und hängt jeden erledigten Schritt einmal an.
- **Bedingungen.** `threadOn`: für jede Figur mit aktivem Faden (`threadActive` mit `actors[id].pos`) die Zellen aus `litCells(target)`, wahr, sobald eine davon den Block trägt. `hasItem`: Bestand aus `records.inventory[id].items`, `who: 'both'` verlangt es von jeder Figur in `actors` (bei null Figuren falsch), `'any'` von einer. `count`: Anzahl der Datensätze in `records[collection]`, mit `has` nur solche, deren Feld weder fehlt noch `null` ist.
- **chapterView.** `role` ist `'light'` bei eigenem aktivem Faden, sonst `'fetch'`, wenn eine andere Figur einen aktiven Faden hat, sonst `null`. Das gilt in jedem Schritt; ohne Rollentext fällt `text` auf `text.both` zurück (z. B. `beet` mit gehaltenem Faden: `role: 'light'`, Text von `both`). Ohne `story`-Datensatz oder bei unbekanntem Schritt `null`. Schlüssel in der Reihenfolge aus `views`.
- **validateChapter** gibt dasselbe Objekt zurück (keine Normalform, das Kapitel ist eingefroren). Es prüft streng: unbekannte Felder in Kapitel, Weltvorlage, Schritt, Text, Bedingung und Marke werden abgelehnt (`unknown_field`), `agree` und `then` mit `unsupported`. Die Folge ist in 1K **linear**: Schritt i hat `next` = ID von Schritt i + 1, der letzte hat `when: null` und `next: null`, ein Schritt ohne Bedingung darf kein `next` haben. So sind Zyklen und unerreichbare Schritte ausgeschlossen, und `index` in der View entspricht der Spielreihenfolge. Rollentexte (`light`, `fetch`) sind nur in Schritten mit Bedingung erlaubt. Titel und Namen 1 bis 40 Zeichen, Texte 1 bis 120. `count.collection` darf nicht `actors`, `clock` oder `lastActions` sein. Marken müssen auf einen Ort der Weltvorlage und einen seiner Anker zeigen. `abilities` nur aus `ABILITIES`, ohne Doppelte; `startItems` nur Gegenstände aus `knownItem`, Anzahl ab 1.
- **Reinheit.** `sim/story.js` importiert nur `../content/thread.js` und `../content/items.js`, kein DOM, keine Sitzung. `place-format.js` liegt außerhalb von `sim/` und `content/`, deshalb reicht der Aufrufer `validatePlace` herein (siehe Vertragsänderungen).

## Vertragsänderungen

1. **`validateChapter(chapter, { blocks, validatePlace? })`.** Anlass: 10.4 verlangt Prüfung der Verweise, der Auftrag erlaubt `sim/story.js` nur Importe aus `sim/` und `content/`, `validatePlace` liegt in `place-format.js`. Vorschlag wie `validateWorld(value, { blocks, validatePlace })`: Ohne `validatePlace` prüft `validateChapter` vom Ort nur, was es für Verweise braucht (`id`, `anchors`); mit ihm den ganzen Ort. Beispiel für die Katalogprüfung aus 10.7: `for (const ch of Object.values(CHAPTERS)) validateChapter(ch, { blocks: blockTable(), validatePlace })`. Die Signatur aus 10.4 bleibt gültig.
2. **Lineare Folge** als Regel der 1K-Teilmenge in 10.4 aufnehmen (siehe oben). Phase 4 kann sie mit `then` lockern.
3. **Zusätzliche Exporte** `CHAPTER_REASONS`, `ABILITIES`, `TEXT_MAX` in 10.4 eintragen.
4. **Zahl in 10.4:** Sichtlinie „7,7 Blöcke“ → „7,65 Blöcke“.

## Prüfungen

`node --test plan/glimmertal/tests/unit/1k-g.test.mjs` → **14 von 14** (Protokoll `1k-g-protokoll.txt`):

1. Kapitel: Form nach 10.4, tief eingefroren, zweimal geladen gleich.
2. Texte: höchstens 120 Zeichen, keine Tastennamen (auch keine Einzelbuchstaben), Rollentexte genau für `faden` und `holen`, `holen.both` beginnt mit „Das Licht ist erloschen“, der Abschluss lädt zum Bauen ein.
3. `validateChapter(fadenprobe)` mit und ohne `validatePlace` → dasselbe Objekt, fehlende Blocktabelle → `TypeError`.
4. 40 kaputte Kapitel und `null` mit erwartetem `field` und `reason`, darunter `agree`/`then` → `unsupported`, doppelte Schritte, unbekannte und falsch geordnete Folgen, unbekannte Operation (`bothAt`), unbekannter Block, Gegenstand, Ort, Anker, zu lange Texte, kaputter Ort über `validatePlace` (`world.places[0].place.palette[1]`, `unknown_block`).
5. **Folge aus `hofprobe-v1.json`** in der echten Simulation (`createSimulation`, Welt aus `hofprobeCheckpoint`, `physics = { moveBody, BODY, raycast }`, Regeln `withChapter({ ...baseRules, ...Ersatz }, fadenprobe)`): alle 30 Aktionen mit erwartetem Ergebnis, Grund und Revision, `step` nach jedem Eintrag wie erwartet, nie zurück. Genau 4 Wechsel (`faden → holen` bei Revision 4, `→ beet` bei 10, `→ saeen` bei 20, `→ frei` bei 28), jeweils mit genau einem `story`-Datensatz im Delta derselben Revision, sonst keiner. Zusätzlich stimmen Blöcke, Bestände und alle erwarteten Datensätze (`thread`, `inventory`, `field`, `story`) der Prüfdaten.
6. Gesperrte Welt (`locked`): beide Aktionen wie erwartet, kein `story`.
7. Mehrere Schritte in einem Zug (`faden` → `frei` in einer Gruppe, `faden` → `beet`), `flush: true` bleibt, die Gruppe der Regel bleibt unverändert, ohne Wechsel kommt dasselbe Objekt zurück, nie zurück von `saeen`, Ende, ohne `story`, unbekannter Schritt, Ablehnung, leere Gruppe.
8. Sicht danach: Blöcke der Gruppe überlagern die Welt, erloschener Faden, `hasItem both`, entfernter Datensatz zählt nicht.
9. `chapterView` für alle vier `views` (alle Felder außer `text` gleich, `text` aus dem Kapitel), erloschener Faden → `role: null` und „Das Licht ist erloschen …“, Rückfall auf `both`, `null` ohne Datensatz und bei unbekanntem Schritt.
10. bis 14. Geometrie wie in der Tabelle oben.

**Ersatzregeln.** `thread.hold`, `thread.release`, `seed.take`, `farm.till`, `farm.sow` und ein `inventory.bar`, das Kennungen aus `knownItem` annimmt, stehen in der Prüfung selbst, mit Prüfreihenfolge und Gruppen nach 10.3 und den Hilfen aus `sim/actions.js` und `sim/inventory.js`. Sie liefern alle Erwartungen der Prüfdaten. Nach der Zusammenführung von S und F kann die Integration sie durch `threadRules` und `farmRules` ersetzen; die Prüfung bleibt sonst gleich.

`node --test plan/glimmertal/tests/unit/` → **245 von 246** (Protokoll `unit-protokoll.txt`). Einzige Abweichung: `0a` „Katalog: … parts nennt genau die ausgelieferten Dateien“, es fehlen genau `glimmer/content/chapters/fadenprobe.js` und `glimmer/sim/story.js` (erwartet, `parts` trägt die Integration ein).

Nicht geprüft: kein Browserlauf, keine echten Regeln von S und F (nur Ersatz), kein Zusammenspiel mit HUD und Darstellung. Node v26.13.1.

## Offene Punkte für die Integration

- `content/catalog.js`: `CHAPTERS = { fadenprobe }` und `chapterOf(checkpoint)`; Katalogprüfung mit `validatePlace` (Vertragsänderung 1).
- `catalog/spiele.js`: die beiden neuen `parts`.
- `session.js openProbe()`: Ort **nach** `worldPlaces()` einfügen. Die Datensätze `ability` lassen sich aus `chapter.world.abilities` bilden: `Object.fromEntries(abilities.map((id) => [id, { from: chapter.id }]))`, `story` als `{ [chapter.id]: { step: chapter.steps[0].id, done: [] } }`.
- `play.js`: `withChapter({ ...baseRules, ...farmRules }, fadenprobe)` (`threadRules` stecken nach 10.3 in `baseRules`). Ziel des Schritts aus `mark` über die Anker des Kapitelorts: `saatgut` → Leuchtpunkt `[5.5, 14.2, 12.5]`, `beet` → `[-9.5, 21.2, 1.5]`. `hud.setStep(chapterView(fadenprobe, state, ownId))`; `chapterView` liefert bei `final` eine View, das Ausblenden bei schon abgeschlossenem Kapitel macht `play.js` (10.7).
- `role` kann auch in `beet`, `saeen` und `frei` `'light'` sein, solange jemand einen Faden hält. Das HUD zeigt dann nach 10.5 die Fläche „Faden“ neben einem Text ohne Fadenbezug. Falls das stört: in `play.js` `role` nur für Schritte mit Rollentext weiterreichen, oder in `chapterView` festlegen, dass `role` ohne Rollentext `null` ist (dann Vertrag anpassen).

## Offene Punkte für Phase 4

- `agree` und `then` auf demselben Datensatz `story[chapterId]`, danach die lineare Folge lockern (Verzweigungen über `then`).
- Marken auf Orte außerhalb der Weltvorlage des Kapitels (z. B. Story-Stein in Weidenhang): `validateChapter` braucht dann die Orte der Welt als weitere Angabe.
- `ABILITIES` wächst mit den Former-Gaben; `unlockAbility` schreibt `ability.*`, `validateChapter` kennt die Gaben über diese Liste.
- Bedingungen aus Abschnitt 6 wie `bothAt` als weitere `STORY_OPS`; bis dahin lehnt `validateChapter` sie mit `unknown_op` ab.
