# 6U · Bedienung für Freies Formen und Abspann

Lauf `berichte/6u/2026-12-07-07`, Branch `glimmer/6u`, Port 8026. Basis `482faeb`, vor der Lieferung `main` (`d6c4c72`, Aufträge Phase 7) zusammengeführt und alle Prüfungen wiederholt. Vertrag: technik.md 15.5, 15.2 (`abspann`), 15.3 mit den Signaturen aus 6S-Commit `67368a0`.

## Dateien

| Datei | `parts`-Pfad | Art |
| --- | --- | --- |
| `assets/js/os/store/apps/glimmer/ui/credits.js` | `glimmer/ui/credits.js` | neu |
| `assets/js/os/store/apps/glimmer/ui/journal.js` | `glimmer/ui/journal.js` | geändert |
| `assets/js/os/store/apps/glimmer/ui/hud.js` | `glimmer/ui/hud.js` | geändert |
| `plan/glimmertal/tests/unit/6u.test.mjs` | – | neu |
| `plan/glimmertal/tests/browser/6u.mjs` | – | neu |

## Schnittstellen

Hand der Gabe (hält die Partie): `{ mode: 'copy', corners: [Zelle…] }` oder `{ mode: 'place', id, turn: 0–3, mirror: null | 'x' | 'z' }`.

**ui/hud.js, rein**

- `freeformNext(hand, event) → hand`. Ereignisse: `{type:'copy'}`, `{type:'corner', pos}`, `{type:'pick', id}`, `{type:'turn', by?}`, `{type:'mirror', axis?}`, `{type:'result', kind, payload, accepted}`, `{type:'sync', blueprints}`. `hold`, `journal`, `drop` lassen die Hand unverändert.
- `copyCheck({ hand, blueprints, getBlock?, skips? }) → { ok, reason, from, to, size, blocks }`, Gründe `corners | full | edge | empty | too_many`, Sätze in `COPY_PROBLEMS`.
- `copyPayload(hand, name) → { from, to, name } | null`, `placePayload(hand, origin) → { id, origin, turn, mirror } | null`.
- `freeformMarks({ hand, blueprints, aim, blueprintCells, limit = PREVIEW_MAX }) → marks`. Setzen: `{ pos, kind: 'ghost', blockId, mine: true, preview: true }` ab `aim.adjacent`. Über 384 Zellen: ausgedünnte Hülle und acht Eckrahmen (`adjacent`). Kopieren: Ecken als `hit`, Quaderecken zur anvisierten Zelle als `adjacent`. Umformungen sind je Blaupause zwischengespeichert, 60 Aufrufe mit 2048 Zellen dauern zusammen unter 240 ms (Node).
- `freeformView({ hand, blueprints, inventory, aim?, helpers }) → Anzeige` für `hud.setFreeform`.
- `blueprintRows`, `needRows`, `blueprintShape`, `selectionBox`, `cleanName`, `blueprintName`, `sizeText`, `turnText`, `FREEFORM_LIMITS`, `PREVIEW_MAX`.
- `reasonText(code, kind?)` und `ACTION_REASONS` mit eigenen Sätzen für `blueprint.copy|place|remove` (too_many, full, locked, nothing_there, occupied, blocked_by_actor, no_material, out_of_reach, out_of_bounds, invalid). Ohne `kind` bleiben alle bisherigen Sätze.

**ui/hud.js, Ansicht:** `mountHud(root, { …, onFreeform })`, `hud.setFreeform(view | null)`, `hud.setStatus(text, kind?)`. Knöpfe melden `onFreeform({ type: 'turn' | 'mirror' | 'journal' | 'copy' | 'drop' })`.

**ui/journal.js:** `mountJournal(root, { …, onFreeform, onCredits, blocks, items, helpers: { blueprintCells, blueprintNeed } })`. `data.freeform` (Hand), `data.page` (`'blueprints'` öffnet die Seite), `data.balloon` wahlfrei. Die Seite meldet `onAct('blueprint.copy', { from, to, name })`, `onAct('blueprint.remove', { id })` nach Rückfrage und `onFreeform({type:'copy', hold:true} | {type:'copy'} | {type:'pick', id} | {type:'turn'} | {type:'mirror', axis} | {type:'hold'})`. Rein: `CREDITS_STEP`, `isCreditsStep(view)`, `creditsSeen(records)`. `journalPins` liefert Himmelsinseln (`kind: 'sky'`) und je Ort einen Ballon (`kind: 'balloon'`) aus Ankern `ballon…` oder `korb…`.

**ui/credits.js:** `mountCredits(root, { onAct, onClose, pace = 7000 }) → { play(data), offer(view, actorId, makeData), close(), isOpen(), page(), dispose() }`. Rein: `creditsDue`, `creditsAgree`, `creditsData({ view, chapters, records, actorId, actors?, names?, people? })`, `creditsSlides`, `figureArt`, `stationArt`, `artSvg`, `CREDITS_PACE`.

## Anschluss in play.js (Integration)

```js
import { mountCredits, creditsData } from './ui/credits.js';
import { freeformNext, freeformHand, freeformMarks, freeformView, placePayload, copyCheck, COPY_PROBLEMS } from './ui/hud.js';
import { blueprintRules, blueprintCells, blueprintNeed, blueprintSkips } from './sim/building.js';
const FREEFORM = { blueprintCells, blueprintNeed };
// MIRRORED um 'blueprint' ergänzen, RULES um blueprintRules, absorb(): 'blueprint' löst refreshJournal aus und
//   freeform = freeformNext(freeform, { type: 'sync', blueprints: rec.blueprint })
let freeform = null;
function onFreeform(e) {
  if (e.type === 'drop') { gift = null; return; }
  if (e.type === 'journal') { openJournal('blueprints'); return; }
  freeform = freeformNext(freeform, e);
  if (e.type === 'hold' || e.hold) { gift = 'freiform'; formActive = false; formStart = null; setSuggest(false); journal.close(); }
  else refreshJournal();
}
// mountJournal(el, { …, blocks, helpers: FREEFORM, onFreeform, onCredits() { journal.close(); credits.play(creditsFor()); } })
// mountHud(el, { …, onFreeform })
// journalData(): freeform ergänzen; openJournal(page) → journal.open({ ...journalData(), recap: offerRecap, page })
const credits = mountCredits(el, { onAct: (kind, payload) => request(kind, payload) });
const creditsFor = () => creditsData({ view: storyView(STORY_CHAPTERS, { records: rec, actors: cur }, actorId, { anchor }),
  chapters: STORY_CHAPTERS, records: rec, actorId, actors: cur });
```

In `act(name)` vor dem bisherigen Zweig für Gaben:

```js
if (gift === 'freiform' && (name === 'place' || name === 'break')) {
  if (name === 'break') { freeform = freeformNext(freeform, { type: 'copy' }); return; }      // Ecken verwerfen
  if (freeformHand(freeform).mode === 'copy') {
    if (!target) { hud.setStatus('Ziele auf einen Block des Bauwerks.'); return; }
    freeform = freeformNext(freeform, { type: 'corner', pos: [...target.hit] });
    if (freeformHand(freeform).corners.length === 2) {
      const check = copyCheck({ hand: freeform, blueprints: rec.blueprint, getBlock: world.getBlock, skips: blueprintSkips(world.blocks) });
      if (check.ok) openJournal('blueprints'); else hud.setStatus(COPY_PROBLEMS[check.reason]);
    }
    return;
  }
  const payload = placePayload(freeform, target?.canPlace ? target.adjacent : null);
  if (payload) request('blueprint.place', payload); else hud.setStatus('Ziele auf eine freie Zelle für die markierte Ecke.');
  return;
}
```

Je Bild:

```js
const ff = gift === 'freiform';
hud.setFreeform(ff ? freeformView({ hand: freeform, blueprints: rec.blueprint, inventory: inventory(), aim: target, helpers: FREEFORM }) : null);
if (ff) marks.push(...freeformMarks({ hand: freeform, blueprints: rec.blueprint, aim: target, blueprintCells }));
if (hasStory && !viewOpen()) credits.offer(story, actorId, creditsFor);   // höchstens einmal je Partie
```

- `settle(result)`: `freeform = freeformNext(freeform, { type: 'result', kind, payload, accepted })` mit Art und Nutzdaten der eigenen Aktion. Meldung mit `hud.setStatus(result.reason, kind)`, im Tagebuch `reasonText(result.reason, kind)`.
- `GIFT_HINTS.freiform` ergänzen, etwa „Freies Formen · Ecke setzen“ und „Bauwerk setzen“.
- `viewOpen()` um `credits.isOpen()` ergänzen, `dispose` um `credits.dispose()`. Escape behandelt der Abspann selbst.
- Katalog `spiele.js`: `glimmer/ui/credits.js` in `parts` eintragen. Bis dahin schlägt `unit/0a.test.mjs` „parts nennt genau die ausgelieferten Dateien“ fehl.
- Heißen die Ballonanker aus 6FIN nicht `ballon…` oder `korb…`, `balloon: [{ pos, placeId }]` in `journalData()` übergeben. Der Landeplatz der Inseln wird über den Anker `landeplatz` gesucht, sonst gilt der erste Anker des Orts.

## Prüfungen

Umgebung: macOS arm64, Node 26.13.1, Chromium aus Playwright 1.65.1, ohne Fenster, stumm, unter `sperre.py`. Server `python3 -m http.server 8026 --bind 127.0.0.1 --directory <Arbeitskopie>`.

| Aufruf | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/6u.test.mjs` | 11 von 11 |
| `node --test plan/glimmertal/tests/unit/` | 540 von 541. Offen bleibt `0a` „parts nennt genau die ausgelieferten Dateien“, weil `glimmer/ui/credits.js` in `spiele.js` (Integration) fehlt |
| `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8026 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/6u.mjs` | 139 von 139 (`berichte/6u/2026-12-07-07`) |
| dieselbe Form mit `4u.mjs` | 38 von 38 (`berichte/4u/2026-12-07-6u-01`) |
| dieselbe Form mit `2u.mjs` | 154 von 154 (`berichte/2u/2026-12-07-6u-01`) |
| dieselbe Form mit `3ui.mjs` | bricht vor der Oberfläche ab (`berichte/3ui/2026-12-07-6u-01`): Die Store-Prüfung vergleicht `parts` mit den ausgelieferten Dateien, `glimmer/ui/credits.js` fehlt in `spiele.js`. Ein Befund zu 6U ist das nicht, der Lauf ist aber nach dem Katalogeintrag zu wiederholen |

`6u.mjs` prüft in Desktop 1024 × 720, Touch hochkant 390 × 740 und Touch quer 740 × 390:

- Vor der Freischaltung fehlen die Seite, die Gabe und ihr Knopf.
- `blueprint.copy`, `blueprint.place` und `blueprint.remove` kommen mit genau den erwarteten Nutzdaten an. Das Löschen läuft über Rückfrage, „Behalten“ sendet nichts.
- Drehen und Spiegeln im Tagebuch (Draufsicht `data-cells`) und in der HUD-Leiste stimmen mit dem Ersatz für `blueprintCells` überein. Die Vorschauzellen sind gleich den Zielzellen der gesendeten Nutzdaten.
- Der Abspann öffnet sich genau einmal. Überspringen und „Weiter ins Tal“ senden je genau eine Zustimmung, das Wiedersehen keine. Seiten blättern auch ohne Eingabe weiter.
- Es gibt keinen horizontalen Überlauf, alle Knöpfe messen mindestens 44 × 44, Tab bleibt im Dialog. Tippen im Namensfeld, auch W, A, S und D, bleibt im Feld.
- Bilder: `blaupause-neu`, `blaupause-vorlage`, `hud-freiform`, `karte-himmelsinseln`, `abspann-titel`, `-altwald`, `-finale`, `-figures`, `-people` und `-thanks`, je für `desktop`, `hoch` und `quer`. Ich habe sie mir angesehen. Frühere Läufe deckten Fehler auf, die behoben sind: „null“ im Abspann, abgeschnittene Bewohnerseite im Querformat, abgeschnittene Beschriftung „Spiegeln“ und eine springende Höhe des Abspanns.

Die Läufe `2026-12-07-01` bis `-06` sind Zwischenstände mit Prüffehlern oder früheren Bildern.

## Abweichungen und Festlegungen

- **Namen der Figuren.** Die Welt speichert keine Namen. Der Abspann nennt die eigene Figur „Du“, die andere „Die andere“, wie Ruhe und Tagebuch. `creditsData({ names: { [actorId]: 'Name' } })` setzt echte Namen, sobald es sie gibt. Die Bildchen der Figuren und Bewohner entstehen aus `records.look` und `PEOPLE[].look`.
- **Bauplatz.** `origin` ist die anvisierte freie Zelle (`target.adjacent`) als kleinste Ecke nach der Umformung. Die Reichweitenprüfung aus 6S gilt so immer für eine nahe Zelle. Das Bauwerk wächst von dort nach +x, +y, +z, die Draufsicht markiert diese Ecke.
- **Tastatur im Spiel.** Die Knöpfe der HUD-Leiste nehmen keinen Fokus, damit die Tasten beim Spiel bleiben. Mit der Tastatur bedient man Drehen, Spiegeln, Wählen und Löschen über das Tagebuch (J). `ui/input.js` erhält keine neuen Tasten.
- **Grenzen.** `FREEFORM_LIMITS` spiegelt `BLUEPRINT_LIMIT`, `BLUEPRINT_EDGE`, `BLUEPRINT_NAME` und `BLUEPRINT_CELLS` aus 6S, solange 6S nicht in `main` ist. Kantenlänge, volle Liste, leere Auswahl und über 2048 Blöcke fängt `copyCheck` vor dem Senden ab. Die Blockzahl braucht `getBlock` und `blueprintSkips` aus der Partie.
- `reasonText` und `setStatus` haben ein zweites, wahlfreies Argument `kind`. Bisherige Aufrufe bleiben gleich.

## Nicht geprüft

- Anschluss in `play.js`, echte Regeln aus 6S und das echte Kapitel `finale`. Der Abspann lief mit einer nachgebauten Schrittsicht, die Blaupausen mit einem Ersatz für `blueprintCells` und `blueprintNeed` (Code aus `67368a0`).
- Darstellung der Vorschau im Renderer. Geprüft sind nur die Marken als Daten. Wie flüssig bis zu 384 Geisterblöcke je Bild laufen, ist nicht gemessen.
- `browser/3ui.mjs` über den Store (blockiert durch `parts`, siehe oben). Store mit zwei Profilen, Gastgeberwechsel während des Abspanns, iPad und Safari, Bildschirmleser.

## Offene Punkte für die Integration

1. `glimmer/ui/credits.js` in `parts` von `assets/js/os/store/catalog/spiele.js` eintragen.
2. `play.js` wie oben anschließen.
3. Nach dem Zusammenführen von 6S die Hilfen und Grenzen direkt aus `sim/building.js` hereinreichen, die Prüfungen von 6U können dann den Ersatz durch das echte Modul ersetzen.
4. Anker für Ballon und Landeplatz mit 6FIN abgleichen.
