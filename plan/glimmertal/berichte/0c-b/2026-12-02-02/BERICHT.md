# 0C-B · Baumeister · Stufe 2 Editor und Rundgang · Lauf 2026-12-02-02

**Paket:** 0C-B (B), Stufe 2 · **Basis:** `0ccaae5` auf Branch `glimmer/0c-b2` · **Server:** `http://127.0.0.1:8001` · **Ergebnis:** `builder/editor.js` liefert den Editor nach technik.md 8.9 mit Bauart, Rundgang, Sichern, Export/Import, Ankerwerkzeug und Testwelt. Das Prüftor ist bestanden: **84 von 84** im Browser. Die Regressionen 0B-U (75/75) und 0B-R (36/36) sind grün. Bei den reinen Prüfungen bestehen 99 von 100, erwartet scheitert nur der `parts`-Vergleich in `0a.test.mjs`.

## Geänderte und neue Dateien

| Datei | Art | Inhalt |
| --- | --- | --- |
| `assets/js/os/store/apps/glimmer/builder/editor.js` | neu | `mountEditor` mit Fläche, Werkzeugleiste, Palette, Bauart, Rundgang, Anker, Sichern, Export/Import, Nachfrage beim Zurück, `debug` |
| `assets/js/os/store/apps/glimmer/ui/input.js` | erweitert | Option `editor: true`: `onAction('undo' \| 'redo' \| 'mode')`, Achse `up` in `onMove`, Touch-Flächen Hoch/Runter/Zurücknehmen/Wiederholen/Art, Export `EDITOR_KEYS` |
| `assets/js/os/store/apps/glimmer/render/actors.js` | erweitert | `markParts` zeichnet `{ kind: 'anchor', anchorKind, active? }` als Fähnchen, Export `ANCHOR_COLORS` |
| `assets/js/os/store/apps/glimmer/render/renderer.js` | Kommentar | Kopfkommentar nennt die Ankermarken. Der Code ist unverändert, er reicht `marks` schon an `markParts` weiter |
| `assets/js/os/store/apps/glimmer/ui/hud.js` | erweitert | `count: null` in `setSlots` heißt unbegrenzt: keine Zahl, kein „leer“, Zielanzeige ohne „kein Material“ |
| `plan/glimmertal/tests/browser/0c-b.mjs` | neu | Prüftor im Browser |
| `plan/glimmertal/tests/browser/pages/0c-b.html` | neu | Testseite: echter Editor, echte Ablage, echte Blocktabelle, Weidenhang |
| `plan/glimmertal/tests/unit/0c-b2.test.mjs` | neu | Ankermarken und Modulgrenzen des Editors (3 Prüfungen) |
| `plan/glimmertal/berichte/0c-b/2026-12-02-02/` | neu | dieser Bericht, [Protokoll](protokoll.txt), [Regression 0B-U](regression-0b-u.txt), [Regression 0B-R](regression-0b-r.txt), exportierte Ortsdatei, fünf Bildschirmfotos (zusammen rund 330 KB) |

Nicht angefasst: `session.js`, `play.js`, `stage.js`, `state.js`, `versions.js`, `glimmer.js`, `content/*`, `catalog/spiele.js`, `net/*`, `sim/*`, `world/*`, `save/*`, `place-format.js`, `builder/draft.js`, `technik.md` und die Plandateien. Einen Fehler in `draft.js` oder `place-format.js` habe ich nicht gefunden.

**Neuer `parts`-Pfad** (relativ zu `store/apps/`), von der Integration in `catalog/spiele.js` einzutragen:

```text
glimmer/builder/editor.js
```

Alle übrigen geänderten Dateien stehen schon in `parts`.

## Exporte

### `builder/editor.js`

```text
mountEditor(root, { blocks, shipped, origin, drafts, meta, onBack, onTestWorld }) → { dispose, debug }
REACH = 8              Reichweite im Editor, Auge bis Zellmitte
FLY_SPEED = 8          Blöcke/s in der Bauart
EDITOR_MODES = ['build', 'walk']
ANCHOR_NAMES = { spawn: 'Startplatz', door: 'Tür', path: 'Weg' }
```

Verhalten wie im Auftrag:

- **Laden.** `drafts.loadDraft(shipped.id)`. Bei `null` gilt `shipped`. Bei einem Fehler (`invalid_draft` oder Datenbank) erscheint eine Meldung, der Editor beginnt mit dem mitgelieferten Ort, und der Datensatz bleibt unberührt. Die Fläche steht sofort. Bis das Laden fertig ist, gilt `data-state="loading"` und Änderungen sind gesperrt. `debug.ready` ist das Promise des Ladens.
- **Welt.** `createWorld({ meta, places: [{ origin, place: draft.toPlace() }], blocks })`. Nach jedem wirksamen `apply`, `undo` und `redo` folgen `world.setPlaces(…)` und `stage.dirty(chunks)`. Beim Hof sind das 5 Teilstücke in rund 2 ms (Node).
- **Arten.** `build`: freies Fliegen (8 Blöcke/s), keine Kollision, keine Schwerkraft, Ich-Sicht, Leertaste hoch, Umschalt runter. `walk`: `stepActor(world, { moveBody, BODY }, …)` je Bild mit `dt ≤ MAX_DT`, Schulterkamera mit sichtbarer Figur (Platz 1), V wechselt zur Ich-Sicht. Der Rundgang beginnt auf festem Grund unter der Kamera (zwei freie Zellen darüber), sonst am Anker `spawn.1`. `setMode('walk', 'spawn')` erzwingt `spawn.1`. Fällt die Figur unter die Weltgrenze, setzt der Editor sie an `spawn.1` zurück. Steckt sie nach Zurücknehmen oder Import in einem Block, hebt er sie auf die nächste freie Höhe.
- **Zielen.** Wie in `play.js`: Strahl vom Auge. In der Schulterkamera zielt sie zuerst auf den Punkt unter dem Fadenkreuz. Rahmen über `targetMarks`.
- **Setzen und Abbauen.** Die Palette enthält alle festen Blöcke der Blocktabelle, derzeit Gras, Stein und Planke, ohne Mengenzahl. Setzen schreibt die Zelle in den Bauplan. Im Rundgang lehnt der Editor eine Zelle ab, in der die Figur steht („Da stehst du gerade selbst.“). Abbauen entfernt eine Zelle des Bauplans (`blockId: null`), sonst setzt es `'block.air'`. Außerhalb der Ortsgröße bleibt alles unverändert, und die Meldung lautet: „Außerhalb des Orts „weidenhang“ (32 × 16 × 32): hier ändert der Baumeister nichts.“
- **Anker.** Alle Anker sind als Marken zu sehen. Der gewählte Anker hat einen weißen Kopf. Wahl über das Auswahlfeld der Leiste, dann „Anker hierher“ setzt ihn auf die Zelle über dem Zielblock. Rücknehmbar.
- **Sichern.** „Gesichert“ erscheint erst nach dem aufgelösten `putDraft`, danach folgt `markSaved()`. Hat sich der Entwurf während des Sicherns geändert, bleibt er „geändert“. Geprüft wird das über den Vergleich mit dem gesicherten Bauplan. Bei einem Fehler bleibt er „geändert“, und die Meldung lautet „Sichern fehlgeschlagen: <Grund>“. Die Anzeige hat vier Zustände: `geändert`, `Gesichert`, `sichert …` und `unverändert`. „unverändert“ gilt für den mitgelieferten Ort, wenn noch nie gesichert wurde.
- **Export/Import.** Der Export lädt über `download` aus `os/kit.js` die Datei `weidenhang.glimmertal.place` (Orts-ID + `PLACE_FILE`) mit `encodePlace` herunter. Der Import läuft über eine verborgene Dateiauswahl in der Leiste und `decodePlace(text, blocks)`. Das Ergebnis ersetzt den Entwurf als **ein** `apply`, also einen zurücknehmbaren Schritt. Abgelehnt werden eine fremde Orts-ID und eine andere Größe. Jeder Fehler zeigt `err.message`, und der Entwurf bleibt stehen.
- **Zurücksetzen** auf `shipped` ist ebenfalls ein einziger, rücknehmbarer Schritt.
- **Zurück.** Ohne ungesicherte Änderungen geht es direkt zu `onBack()`. Sonst erscheint eine Nachfrage in der Fläche (`role="alertdialog"`) mit „Weiterbauen“, „Verwerfen“ und „Sichern und zurück“. Esc schließt sie.
- **Testwelt.** `onTestWorld(validatePlace(draft.toPlace(), blocks))`.
- **Aufräumen.** `dispose()` beendet die Bildschleife, `attachInput`, das HUD, die Zeitgeber und den ResizeObserver der Leiste, entfernt die Leiste und ruft `stage.dispose()`. Mehrfach aufrufbar. Der Editor hängt keine eigenen Lauscher an `window` oder `document`.

`debug` (Prüfhaken): `draft` (Getter), `world`, `stage`, `el`, `hud`, `blocks`, `palette`, `origin`, `input`, `ready`, `isReady()`, `mode()`, `setMode(m, where?)`, `look(yaw, pitch)`, `move(right, forward, up, jump)`, `pose()` → `{ pos, yaw, pitch, onGround, camera, eye }`, `setPose({ pos, yaw, pitch })`, `target()`, `act('break' | 'place' | 'anchor')` → geändert ja/nein, `pick(blockId)`, `selected()`, `selectAnchor(id)`, `anchor()`, `anchorMarks()`, `undo()`, `redo()`, `save()` → `Promise<{ ok, error? }>`, `reset()`, `back()` → `'left' | 'asked'`, `testWorld()`, `command(act)`, `dirty()`, `state()`, `status()` → `{ text, kind, n }`, `block(x, y, z)` (Welt), `cell(x, y, z)` (Bauplan lokal), `exportText()`, `importText(text)` → `{ ok, changed?, error? }`, `fileName()`, `frames()`, `stats()`.

Kennungen für Prüfungen: Fläche `.glim-play[data-view="builder"]` mit `data-state` (`loading`, `ready`) und `data-mode` (`build`, `walk`). Die Leiste `.glim-ed` trägt `data-glim-ui`. Knöpfe mit `data-act`: `undo`, `redo`, `mode`, `anchor`, `save`, `export`, `import`, `reset`, `test`, `back`, in der Nachfrage `ask-cancel`, `ask-discard`, `ask-save`. Felder `data-field="anchor"` (Auswahl) und `data-field="import"` (Datei). Zustandsanzeige `.glim-ed-state[data-state]`, Meldung `.glim-ed-msg[data-kind]`.

### `ui/input.js`

```text
attachInput(surface, handlers, { …, editor: false })
  editor: true → onMove({ right, forward, jump, up })   up = (Leertaste | Hoch) − (Umschalt links | Runter)
                 onAction('undo' | 'redo' | 'mode')     je Betätigung genau einmal
EDITOR_KEYS = { undo, redo, mode, up, down }           Beschreibung der Belegung
```

- Tastatur: Strg/Cmd+Z zurücknehmen. Umschalt+Strg/Cmd+Z und Strg/Cmd+Y wiederholen. Diese Kürzel richten sich nach dem Zeichen der Taste (`e.key`) und nicht nach ihrer Lage, damit Z auf QWERTZ die beschriftete Z-Taste bleibt. B wechselt die Art, Tab nur bei eingefangenem Zeiger (siehe Verworfenes). Die Leertaste setzt `up = 1` und zugleich `jump` für den Rundgang. Umschalt links setzt `up = −1`.
- Liegt der Fokus auf einem Bedienelement mit `data-glim-ui`, etwa einem Knopf der Leiste, gehören Leertaste, Eingabe und Tab dem Element. So bleibt die Leiste mit der Tastatur bedienbar.
- Touch im Editor: „Hoch“ ersetzt „Springen“ an derselben Stelle. „Runter“ liegt über „Abbauen“. Zurücknehmen, Wiederholen und „Art wechseln“ sind kleine runde Flächen (46 px) oben rechts neben Kamera und Menü.
- Ohne `editor` bleibt alles exakt wie vorher, also `onMove` ohne `up`, Strg+Z ohne Wirkung und dieselben Touch-Flächen. Das zeigen 0B-U (75/75) und eine eigene Prüfung in 0c-b.

### `render/actors.js`

```text
markParts({ pos, kind: 'anchor', anchorKind: 'spawn' | 'door' | 'path', active? }) → Teile
ANCHOR_COLORS = { spawn: Himmelblau, door: Orange, path: Magenta }   unbekannte Art: weiß
```

Die Marke ist ein Fähnchen in der Zelle, in der die Füße stehen. Dazu gehören ein Bodenrahmen (farbig innen, dunkel direkt außen daneben), ein dunkler Pfosten mit drei farbigen Ringen und eine farbige Fahne mit dunklem Saum. Alle Teile sind unbeleuchtet (`glow: 1`). Dadurch bleibt die Marke über Wiese, Stein und im Hausschatten gleich lesbar. `active` vergrößert die Marke und setzt einen weißen Kopf auf.

### `ui/hud.js`

`setSlots([{ blockId, count: null }])`: Der Platz zeigt keine Zahl, gilt nie als leer, die `aria-label` nennt nur den Namen, und die Zielanzeige meldet nicht „kein Material“. Andere Werte verhalten sich wie bisher.

## Wie die Spielerin den Hofweg versetzt

Ziel: Das Wegstück lokal `[14,0,12]` wandert nach `[15,0,12]`. In der Bauart, mit Stein in der Palette (Taste 2), sind es drei Schritte:

1. Das Wegstück `[14,0,12]` anvisieren und links klicken (Abbauen). Die Zelle verschwindet aus dem Bauplan, und darunter erscheint wieder die Wiese des Geländes.
2. Die Wiese daneben bei `[15,0,12]` anvisieren und links klicken. Dort lag nur Untergrund, deshalb setzt Abbauen eine ausdrückliche Luftzelle. Es entsteht eine Lücke in der Grasdecke.
3. In die Lücke auf ihren Boden zielen (Welt y = 18, außerhalb des Orts) und rechts klicken (Setzen). Die Nachbarzelle ist `[15,0,12]` und liegt im Ort. Dort steht jetzt Stein als Zelle des Bauplans und ersetzt die Luftzelle.

Jeder Schritt lässt sich einzeln zurücknehmen. Direkt „auf“ die Wiese zu setzen, würde den Stein eine Lage höher (`[15,1,12]`) legen. Ein Werkzeug „Ersetzen“ gibt es noch nicht (siehe offene Punkte). Genau diesen Weg geht die Prüfung, mit echtem Zielen über `look` und Pose und mit `act('break' | 'place')`, das auch Maus und Touch auslösen.

## Prüfungen

Umgebung: macOS (Darwin 27.2.0), Node v26.13.1, Playwright aus `plan/glimmertal/tests/node_modules`, Chromium ohne Fenster und stumm, Server `http://127.0.0.1:8001`, Arbeitskopie `~/Projekte/Privat/Fable5_2Test/plan/glimmertal/.lokal/worktrees/0c-b2`.

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8001 GLIMMER_PLAYWRIGHT=<Hauptkopie>/plan/glimmertal/tests/node_modules/playwright
node plan/glimmertal/tests/browser/0c-b.mjs      # 84 bestanden, 0 fehlgeschlagen, Konsole ohne Unerwartetes
node --test plan/glimmertal/tests/unit/          # 100 Tests: 99 bestanden, 1 erwartet fehlgeschlagen (0a: parts, + glimmer/builder/editor.js)
node plan/glimmertal/tests/browser/0b-u.mjs      # 75 bestanden, 0 fehlgeschlagen
node plan/glimmertal/tests/browser/0b-r.mjs      # 36 bestanden, 0 fehlgeschlagen
```

Die Läufe von 0B-U und 0B-R haben Berichtsordner unter `berichte/0b-u/` und `berichte/0b-r/` angelegt. Ich habe nur ihre Protokolle als `regression-0b-u.txt` und `regression-0b-r.txt` hierher übernommen und die fremden Ordner nicht eingecheckt.

Inhalt von `0c-b.mjs` (alle Einzelzeilen im [Protokoll](protokoll.txt)):

| Teil | Geprüft |
| --- | --- |
| A · dauerhaftes Profil | Der Editor öffnet mit dem Hof (576 Teilstücke im Worker, 20 498 Dreiecke). Tür, Wegstart und Hausecke stehen in der Welt. Fünf Ankermarken mit Ankerart sind da. Die Leiste ist vollständig, alle Ziele haben ≥ 44 px und `data-glim-ui`. Die Palette zeigt drei feste Blöcke ohne Zahl. Zurücknehmen und Wiederholen sind anfangs deaktiviert. **Hofweg** über Zielen + Abbauen/Abbauen/Setzen wie oben, Welt und Entwurf geprüft. Zurücknehmen mit Strg+Z, Cmd+Z und über die Leiste, Wiederholen mit Umschalt+Strg+Z, Strg+Y und über die Leiste: Bauplan und Weltzellen sind jeweils genau gleich dem Stand davor bzw. danach. Abbauen und Setzen außerhalb der Ortsgröße ändern nichts und melden es. Anker `spawn.2` versetzt (Entwurf, Welt, Marke), zurückgenommen und wiederholt. Ein Fehlschlag beim Sichern („Speicher voll (Prüfung)“) lässt den Entwurf „geändert“ und nennt den Grund. Danach „Gesichert“, und die Ablage enthält genau den Entwurf. Export als Download `weidenhang.glimmertal.place`. Zurücksetzen. Zurück mit Nachfrage: Weiterbauen, Verwerfen, Sichern und zurück, direkt ohne Änderungen. Die Testwelt besteht `validatePlace` und gleicht dem Entwurf. Nach Abräumen und neuem Mounten ist der gesicherte Stand da, der Weg liegt versetzt, Anzeige „Gesichert“. |
| B · nach echtem Schließen | Profil geschlossen und neu geöffnet: Entwurf, Weg und Anker wie gesichert, nicht „geändert“. `dispose()` zweimal: Die Bildschleife steht, es bleiben keine Elemente, die Lauscher an `window`/`document` und die Beobachter sind wie vor dem Mounten, `stats().disposed` ist gesetzt, und Puffer, VAOs, Texturen, Programme und Figurenschicht stehen auf 0 (vorher 314 Puffer, 313 VAOs). |
| C · frischer Kontext | Der Import der Datei aus A über die echte Dateiauswahl ergibt denselben Bauplan, dieselben Anker und 154 Luftzellen. Er ist genau ein zurücknehmbarer Schritt. Ein Import mit `block.glimmerstein` nennt die Kennung, und der Entwurf bleibt. Ein Import mit fremder Orts-ID wird abgelehnt. Ein ungültiger gespeicherter Entwurf mit `block.lava` führt zu einer Meldung, der Editor beginnt mit dem mitgelieferten Ort, und der Datensatz bleibt liegen. **Rundgang:** Die Figur steht an `spawn.1` auf y = 20 in der Schulterkamera. Sie läuft nach −z und hält an der Hauswand (Fußpunkt z = −4,7 vor der Wandfläche −5). V wechselt in die Ich-Sicht. Sie setzt eine Planke vor sich, läuft dagegen und steht davor (z = −1,3), springt dann darauf (y = 21). Zurück in der Bauart: Sie steigt ohne Schwerkraft und fliegt ohne Kollision durch die Hauswand. |
| D · Eingaben | Ohne `editor` gibt es kein `up` und kein undo. Mit `editor`: Strg+Z, Cmd+Z, Umschalt+Strg+Z, Umschalt+Cmd+Z, Strg+Y und B lösen je genau eine Aktion aus. Gehaltenes Strg+Z mit Tastenwiederholung löst genau ein undo aus. Tab ohne eingefangenen Zeiger löst nichts aus. Leertaste und Umschalt links setzen `up` auf ±1 und zurück. Touch über echte CDP-Ereignisse: Die Flächen sind ≥ 44 px groß und überlappen nicht, Zurücknehmen, Wiederholen und Art lösen je genau eine Aktion aus, Hoch und Runter gehalten bzw. losgelassen ergeben `up` ±1 bzw. 0, nach `dispose` ist keine Touch-Ebene mehr da. Der Editor auf dem Touch-Gerät verdeckt mit seiner Leiste keine Touch-Fläche. |

Sichtbelege: [Hofweg versetzt](editor-hofweg-versetzt.jpg) (Bauart, Zielrahmen, Ankerfähnchen), [Importfehler](editor-import-fehler.jpg) (Meldung, versetzter Weg), [Rundgang an der Wand](rundgang-an-der-wand.jpg), [Rundgang, Block gesetzt](rundgang-block-gesetzt.jpg) (Figur, Planke, Marken), [Editor auf dem Touch-Gerät](touch-editor.jpg).

### Ehrlich festgehalten

- Der erste vollständige Lauf ergab 81 von 83. Zwei Importprüfungen warteten auf eine Meldung, die vom vorigen Import noch dastand, und lasen deshalb zu früh. Seitdem zählt `status().n` die Meldungen, und die Prüfung wartet auf eine neue. Der Editor war nicht betroffen.
- Die Bildschirmfotos lagen zuerst über 400 KB. Sie sind jetzt JPEG mit Qualität 42, das Foto nach dem Neustart ist entfallen. Die Prüfung dazu läuft weiter.
- In der Rundgang-Prüfung setzt die Figur die Planke in der Ich-Sicht. Grund: Die Schulterkamera sitzt rechts versetzt, und ihr Zielpunkt kann eine Spalte neben der Figur liegen. Dann liefe sie am Block vorbei, und „steht davor“ wäre nicht eindeutig prüfbar. Das Zielen in der Schulterkamera ist dasselbe wie in `play.js`. Die Prüfung schaltet über die echte Taste V um.
- Auf schmalen Flächen (Telefon quer, 844 × 390) bricht die Leiste in zwei Zeilen um. Unter 980 px Fensterbreite blendet eine Container-Abfrage die Beschriftungen aus (außer bei „Art“). `title` und `aria-label` bleiben.
- Auf Touch-Geräten gibt es Zurücknehmen, Wiederholen und Art doppelt: in der Leiste (mit Deaktiviert-Zustand) und als Touch-Flächen am Daumen. Das ist gewollt, könnte aber bei Bedarf in der Leiste ausgeblendet werden.

### Verworfen

- **Tab wechselt immer die Art** (Vorschlag aus dem Auftrag). Verworfen, weil Tab auf der Zeichenfläche dann eine Tastaturfalle wäre und die Leiste ohne Maus nicht mehr erreichbar wäre. Tab wechselt nur bei eingefangenem Zeiger, B immer.
- **Undo/Redo nach physischer Taste** (`e.code`) wie bei den übrigen Tasten. Verworfen, weil Strg+Z auf QWERTZ sonst die Taste mit der Aufschrift Y wäre.
- **Eigene Lauscher am Dokument für Esc in der Nachfrage.** Verworfen zugunsten eines Lauschers am Dialogelement, der mit der Leiste verschwindet. Zusätzlich schließt die Aktion `menu` die Nachfrage.
- **`world.applyChanges` für Editoränderungen.** Passt nicht, weil `null` (Untergrund zeigen) kein `BlockEdit` ist. Es bleibt bei `setPlaces` mit dem ganzen Ort, wie im Vertrag.

## Offene Punkte für die Integration (Verdrahtung in `session.js`)

1. **`parts`** um `glimmer/builder/editor.js` ergänzen. Dann besteht `unit/0a.test.mjs` wieder.
2. **Zustand `builder`** in `session.js`, etwa so:

   ```js
   const db = await openDb();                     // Besitz der Sitzung, beim Verlassen schließen
   const drafts = createDrafts({ db, validatePlace, blocks });
   const editor = mountEditor(layer, {
     blocks, shipped: PLACES.weidenhang, origin: WEIDENHANG_ORIGIN, drafts,
     meta: { seed, generator: WORLD.generator, bounds: WORLD.bounds },
     onBack: () => { editor.dispose(); db.close(); go('menu'); },
     onTestWorld: (place) => { editor.dispose(); db.close(); startSolo(worldPlaces({ [place.id]: place })); },
   });
   ```

   `onBack` und `onTestWorld` räumen den Editor **nicht** selbst ab, das macht die Sitzung. „Sichern und zurück“ ruft `onBack` erst nach erfolgreichem Sichern. Der Editor öffnet keine Datenbank selbst.
3. **Seed:** Der Editor braucht ein festes `meta`. Generator 1 ist im Umkreis 28 flach, für den Hof spielt der Seed also keine Rolle. Ein fester Editor-Seed im Katalog wäre sauber, etwa `WORLD.editorSeed`.
4. **Fenster und Esc:** Im Fenster von fableOS hängt die Tastatur an `.win.is-focused` (input.js). Esc bzw. die Freigabe des Zeigers meldet `menu`. Der Editor gibt dann nur den Zeiger frei oder schließt die Nachfrage. Er verlässt die Arbeit nicht. Ein Sitzungsmenü im Editor ist nicht nötig, „Menü“ in der Leiste führt mit Nachfrage zurück.
5. **Fenster schließen** mit ungesicherten Änderungen: Der Editor fragt nur beim eigenen „Zurück“. Soll auch das Schließen des Fensters nachfragen, braucht die Sitzung `debug.dirty()` oder besser einen kleinen öffentlichen Getter (Vorschlag unten).
6. **Export in fableOS:** Derzeit läuft der Export über `download` aus `os/kit.js` (Gerätedownload). Soll er im virtuellen Dateisystem landen, kann die Sitzung später `saveFile` aus `kit.js` anbieten. Der Import liest bisher nur Gerätedateien.
7. **Ersetzen-Werkzeug** (Wunsch für später): Einen Block ohne Zwischenschritt über die Luftzelle direkt auszutauschen, würde den Hofweg in zwei statt drei Schritten versetzen.

## Vertragsänderung

Bitte in technik.md so festhalten:

**8.5 · Darstellung**

```text
marks = [{ pos: [x,y,z], kind: 'hit' | 'adjacent' } | { pos, kind: 'anchor', anchorKind: 'spawn' | 'door' | 'path', active? }…]
```

`anchor` zeichnet ein Fähnchen in der Zelle, in der die Füße stehen, mit einer Farbe je Art aus `ANCHOR_COLORS` in `render/actors.js` (spawn Himmelblau, door Orange, path Magenta, unbekannt weiß) und einem dunklen Saum. `active` hebt den gewählten Anker hervor. Betroffen: R, B.

**8.6 · Bedienung**

```text
attachInput(surface, handlers, { …, editor: false })
  editor: true → onMove({ right, forward, jump, up })    up −1…1: Leertaste/„Hoch“ +1 (jump zugleich wahr), Umschalt links/„Runter“ −1
                 onAction('undo' | 'redo' | 'mode')      Strg/Cmd+Z · Umschalt+Strg/Cmd+Z, Strg/Cmd+Y · B, Tab nur bei eingefangenem Zeiger
EDITOR_KEYS (aus ui/input.js)
setSlots([{ blockId, count: null }…])                   count null = unbegrenzt (Baumeister): keine Zahl, nie leer
```

Undo und Redo richten sich nach dem Zeichen der Taste (`e.key`), die übrigen Tasten nach ihrer Lage. Im Editor ersetzt die Touch-Fläche „Hoch“ das „Springen“. Dazu kommen „Runter“, „Zurücknehmen“, „Wiederholen“ und „Art wechseln“. Auf Bedienelementen mit `data-glim-ui` gehören Leertaste, Eingabe und Tab dem Element. Betroffen: U, B.

**8.8 · Speicher und Baumeister**

Korrektur der Schreibweise: In `place-format.js` lauten die Helfer `placeToWorld(origin, pos)` und `worldToPlace(origin, pos)`, der Ursprung steht also zuerst. technik.md 8.8 nennt derzeit `placeToWorld(pos, origin)`. Der Code von Stufe 1 und dieser Editor verwenden `(origin, pos)`. Betroffen: alle Nutzer der Helfer.

**8.9 · Spielfläche und Baumeister-Editor**

```text
builder/editor.js   mountEditor(root, { blocks, shipped, origin, drafts, meta, onBack, onTestWorld }) → { dispose, debug }
                    REACH = 8 · FLY_SPEED = 8 · EDITOR_MODES = ['build', 'walk'] · ANCHOR_NAMES
```

- **Fläche.** `.glim-play[data-view="builder"]` mit `data-state` (`loading` bis `loadDraft` fertig, dann `ready`) und `data-mode` (`build`, `walk`). Die Werkzeugleiste `.glim-ed` trägt `data-glim-ui` und liegt über dem HUD (z-index 6). Knöpfe `data-act`: `undo`, `redo`, `mode`, `anchor`, `save`, `export`, `import`, `reset`, `test`, `back`. Felder `data-field`: `anchor`, `import`. Zustand `.glim-ed-state[data-state]` mit `dirty` („geändert“), `saved` („Gesichert“), `saving`, `clean` („unverändert“, mitgelieferter Ort ohne Sicherung).
- **Reichweite.** Im Editor gilt `REACH = 8` (Auge bis Zellmitte), ohne Material und ohne Ablehnungsregeln der Partie.
- **Rundgang.** Er beginnt auf festem Grund unter der Kamera (zwei freie Zellen), sonst an `spawn.1`. Die Figur wird je Bild mit `stepActor` bewegt (`dt ≤ MAX_DT`), nicht im festen Takt der Partie. Kollision und Körper sind dieselben.
- **Zurücksetzen und Import** ersetzen den ganzen Entwurf als einen zurücknehmbaren Schritt. Der Import verlangt dieselbe Orts-ID und dieselbe Größe.
- **Rückwege.** `onBack` und `onTestWorld` räumen den Editor nicht ab, das macht die Sitzung. Der Editor öffnet und schließt keine Datenbank.
- **Wunsch (optional):** `mountEditor` gibt zusätzlich `dirty()` als öffentliche Funktion neben `dispose` zurück, damit die Sitzung beim Schließen des Fensters nachfragen kann. Bis dahin liefert `debug.dirty()` dasselbe.
