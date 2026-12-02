# 1U · Figuren und Oberfläche · Lauf 2026-12-02-01

Bericht zum Paket 1U aus dem [Auftragsplan](../../../arbeitspakete.md). Vertrag: [technik.md 9.10](../../../technik.md) mit 8.6, 9.4 bis 9.8 und Abschnitt 6.

## Basisstand und Umgebung

- Basis-Commit `632239e`, Branch `glimmer/1u`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/1u`
- Server `http://127.0.0.1:8005` liefert die Wurzel dieser Arbeitskopie aus (`assertServer` geprüft), nach dem Lauf beendet
- Node 26.13.1, Playwright 1.65.1 aus `plan/glimmertal/tests/node_modules` (über `GLIMMER_PLAYWRIGHT`), Chromium ohne Fenster und stumm über `lib.mjs`, macOS

## Geänderte Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/ui/input.js` | neue Auslöser `gesture`, `inventory`, `photo`, `suggest`, `accept` mit Tasten und Touch-Flächen, neue Touch-Anordnung mit sicheren Rändern, Antippen beim Loslassen, Ziehen wird Blickdrehen, `optionen.off`, `dispose.setSuggest` |
| `assets/js/os/store/apps/glimmer/ui/hud.js` | `setClock`, `setMode`, `setSave`, neue Gründe in `reasonText`, `mountInventory`, reine Hilfen zum Ordnen der Leiste, `panelKeys` |
| `assets/js/os/store/apps/glimmer/ui/avatar.js` | neu: `mountAvatar` (Figuren-Editor), `mountGestureWheel` (Gestenrad), `randomLook`, `GESTURE_SIGNS` |
| `assets/js/os/store/apps/glimmer/ui/photo.js` | neu: `savePhoto`, `photoName`, `PHOTO_DIR` |
| `plan/glimmertal/tests/unit/1u.test.mjs` | neu: reine Prüfungen in Node (8 Tests) |
| `plan/glimmertal/tests/browser/1u.mjs` | neu: Prüftor im Browser (130 Prüfpunkte) |
| `plan/glimmertal/tests/browser/pages/1u.html` | neu: Testseite mit nachgebildetem fableOS-Fenster und Ersatz für `mountFigure` |
| `plan/glimmertal/berichte/1u/2026-12-02-01/` | dieser Bericht, Protokolle, acht Bildschirmfotos |

## `parts`-Pfade (relativ zu `store/apps/`)

```text
glimmer/ui/avatar.js
glimmer/ui/photo.js
```

Bis die Integration beide in `catalog/spiele.js` einträgt, schlägt `unit/0a.test.mjs` beim `parts`-Vergleich erwartungsgemäß fehl.

## Exporte

```text
ui/input.js
  attachInput(surface, { onMove, onLook, onAction }, optionen?) → dispose            wie 8.6, dazu:
    onAction('gesture' | 'inventory' | 'photo' | 'suggest' | 'accept')               nur ohne editor
    optionen.off = []                    neue Auslöser, die die Sitzung nicht anbietet, etwa ['photo']: keine Taste, keine Fläche
    dispose.setSuggest(on)               Fläche „Vorschlag“ zeigt an, ob die Vorschlagsart an ist
  KEYS  zusätzlich gesture: 'KeyG', inventory: 'KeyE', photo: 'KeyP', suggest: 'KeyF', accept: 'KeyR'
  PLAY_ACTIONS = ['gesture', 'inventory', 'photo', 'suggest', 'accept'] · EDITOR_KEYS unverändert

ui/hud.js
  mountHud(root, { blocks, onSlot? }) → { setSlots, setTarget, setStatus, setPending,
                                           setClock({ label, day, night } | null), setMode({ suggest }), setSave(state), dispose }
  reasonText(code) · REASONS (+ invalid, too_many, no_ghost) · SAVE_TEXT { saving, local, both, error } · targetMarks
  mountInventory(root, { blocks, onBar(bar), onClose }) → { open(inventory), update(inventory), close(), isOpen(), dispose }
  fullBar(inventory, order?) → [id | null × 9] · placeOnBar(bar, id, slot) · swapBar(bar, a, b) · clearBar(bar, slot)
  panelKeys(el, onKey) → release

ui/avatar.js
  mountAvatar(root, { look, slot, figure, onSave(look), onCancel }) → { dispose, debug: { look, preview, changed } }
  mountGestureWheel(root, { gestures = GESTURES, onPick(kind), onClose }) → { open(), close(), isOpen(), dispose }
  randomLook(rand = Math.random) → Look · GESTURE_SIGNS

ui/photo.js
  savePhoto(blob, { now? }) → Promise<{ path, name }> · photoName(now, type) · PHOTO_DIR = '/Benutzer/gast/Bilder/Glimmertal'
```

## Tastenbelegung (Partie, nach Lage der Taste)

| Taste (`KeyboardEvent.code`) | Auslöser | Bemerkung |
| --- | --- | --- |
| W A S D, Pfeile · Leertaste | Bewegung · Springen | unverändert |
| 1–9, Ziffernblock, Mausrad | `slot` | unverändert |
| V · Esc | `camera` · `menu` | unverändert |
| G | `gesture` | im offenen Gestenrad: schließt es |
| E | `inventory` | im offenen Inventar: schließt es |
| P | `photo` | |
| F | `suggest` | Vorschlagsart an/aus, den Zustand führt die Sitzung |
| R | `accept` | |

Im Editor (`editor: true`) gibt es G, E, P, F und R nicht, die Editorbelegung aus 8.6 bleibt. Mit gefangenem und freiem Zeiger geprüft.

In offenen Flächen gilt: Esc schließt die oberste, Ziffern legen im Inventar ab und wählen im Gestenrad, Pfeile bewegen den Fokus (Inventar nach Lage, Rad im Kreis, Figuren-Editor innerhalb der Gruppe), Tab wechselt die Gruppe, Eingabe und Leertaste wählen. Solange eine Fläche oben liegt, erreicht keine Taste ohne Strg/Cmd/Alt die Figur.

## Touch-Flächen

Die Werte sind CSS-Pixel. `tb = clamp(62px, 13cqmin, 92px)` für die großen Flächen, `ts = clamp(54px, 7.4cqmin, 60px)` für die mittleren. `R`, `L` und `B` sind 18 px rechts und links und 22 px unten, jeweils plus `env(safe-area-inset-*)`. Ist die Fläche höchstens 1130 px breit, reicht die Leiste unter die Daumenflächen. Alle unteren Flächen rücken dann um 86 px nach oben (`--lift`).

| Fläche | Größe (quer · hoch) | Lage | Auslösung |
| --- | --- | --- | --- |
| Springen | 83 · 83 | rechts unten in der Ecke | gehalten |
| Abbauen | 92 · 92 | links neben Springen | Antippen |
| Setzen | 92 · 92 | über Springen | Antippen |
| Kamera | 59 · 60 | links neben Abbauen | Antippen |
| Annehmen | 59 · 60 | im Winkel zwischen Abbauen und Setzen | Antippen |
| Vorschlag | 59 · 60 | über Setzen, gestrichelt, bei `setSuggest(true)` gefüllt | Antippen |
| Inventar | 59 · 60 | links unten | Antippen |
| Geste | 59 · 60 | über Inventar | Antippen |
| Menü | 46 · 46 | oben rechts | Antippen |

Gemessener Abstand der Mitte zum nächsten Seitenrand und zum unteren Rand (quer, 1180 × 792 Fläche): Abbauen 185/68, Setzen 64/177, Springen 59/63, Kamera 275/68, Annehmen 185/177, Vorschlag 64/266, Inventar 47/51, Geste 47/124. Im Hochformat liegen alle 86 px höher. Bei beiden Lagen überdeckt keine Fläche eine andere, die Leiste, das Fadenkreuz samt Zielanzeige, die Hinweise oben links oder die Meldung ([quer](touch-quer.jpg), [hoch](touch-hoch.jpg)).

Antippen löst beim Loslassen aus. Zieht der Finger auf einer Fläche weiter als 14 px, wird daraus Blickdrehen und es entsteht keine Aktion. Blickdrehen auf der freien rechten Seite und Bewegen und Drehen mit zwei Fingern gleichzeitig lösen ebenfalls nichts aus. Die Editorflächen sind unverändert, nur die Ränder beachten jetzt die sicheren Bereiche.

## Flächen und ihre Kennzeichen

| Fläche | Wurzel | Bedienelemente |
| --- | --- | --- |
| Inventar | `.glim-inv[data-glim-ui][data-view="inventory"]`, `data-open`, `data-sel` (`item:<id>`, `slot:<n>`) | `data-act`: `item` (mit `data-item`), `slot` (mit `data-slot`), `clear`, `done`, `close` |
| Gestenrad | `.glim-wheel[data-glim-ui][data-view="gestures"]`, `data-open` | `data-act="gesture"` mit `data-kind`, Mitte `data-act="close"` |
| Figuren-Editor | `.glim-av[data-glim-ui][data-view="avatar"]` | Gruppen `[role="radiogroup"][data-field=<Feld>]`, Wahlknöpfe `[role="radio"][data-value]`, `data-act`: `random`, `cancel`, `save` |

Die Flächen sind halbdeckend über der Szene (Inventar und Rad) bzw. deckend (Figuren-Editor). Sie übernehmen Farben und Formen aus Startmenü und Lobby: Nachtblau-Grün-Verlauf, warmes Gold `#f3c76b` für Hauptknöpfe und Auswahl, Fokusring `#ffe2a6`, Ziele mindestens 44 px. Gestenzeichen sind Emoji (Text), Vorschau ohne `figure` ist eine Figur aus CSS-Farbfeldern.

## Prüfungen

Vom Wurzelverzeichnis der Arbeitskopie:

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8005 GLIMMER_PLAYWRIGHT=<Hauptkopie>/plan/glimmertal/tests/node_modules/playwright
python3 -m http.server 8005 --bind 127.0.0.1 --directory "$PWD"     # im Hintergrund
node --test plan/glimmertal/tests/unit/
node plan/glimmertal/tests/browser/1u.mjs
node plan/glimmertal/tests/browser/0b-u.mjs
node plan/glimmertal/tests/browser/0c-b.mjs
node plan/glimmertal/tests/browser/0e.mjs
```

| Lauf | Ergebnis | Protokoll |
| --- | --- | --- |
| `node --test plan/glimmertal/tests/unit/` | 124 Tests, 123 bestanden. Erwartet fällt nur `0a` „parts nennt genau die ausgelieferten Dateien“ (die zwei neuen Dateien). `1u.test.mjs`: 8 von 8 | [unit-protokoll.txt](unit-protokoll.txt) |
| `browser/1u.mjs` | 130 bestanden, 0 fehlgeschlagen, Konsole ohne Unerwartetes | [protokoll.txt](protokoll.txt) |
| `browser/0b-u.mjs` | 75 bestanden, 0 fehlgeschlagen | [0b-u-protokoll.txt](0b-u-protokoll.txt) |
| `browser/0c-b.mjs` | 84 bestanden, 0 fehlgeschlagen | [0c-b-protokoll.txt](0c-b-protokoll.txt) |
| `browser/0e.mjs` | 75 bestanden, 0 fehlgeschlagen (Koop über den Store, beide Rollen) | [0e-protokoll.txt](0e-protokoll.txt) |

Die Läufe von 0B-U, 0C-B und 0E legen eigene Berichtsordner an. Davon liegen hier nur die Protokolle, die Ordner selbst sind nicht eingebucht.

`unit/1u.test.mjs` lädt die UI-Module in Node. Ein Lade-Haken (`module.registerHooks`) ersetzt dafür `core/util.js`, `os/kit.js` und `os/vfs.js` durch kleine Ersatzmodule. Geprüft werden die Herkunft der Importe, die Tastenbelegung, die neuen Meldungen und die Leistenhilfen (mit 2000 Zufallsschritten). Dazu kommen `randomLook` mit Abdeckung aller Möglichkeiten, die Gestenzeichen sowie Fotoname, Ablage und Kollisionen.

`browser/1u.mjs` prüft:

- **A · Eingabe.** Jede neue Taste meldet ihren Auslöser genau einmal, bei gefangenem und freiem Zeiger. Im Editor kommen sie nicht, mit `off` fehlen die abgeschalteten. Die bisherige Belegung ist unverändert. Fokus im Inventar lässt ein gehaltenes W los.
- **B · Touch.** Bei 1180 × 820 und 820 × 1180 mit Touch-Kontext und echten Touch-Ereignissen über CDP prüft der Lauf alle Flächen. Er misst Maße, Überdeckung und Daumenbereich. Jede neue Fläche meldet genau eine Aktion, auch über `touchscreen.tap`. Kleines Zittern zählt als Antippen. Ziehen von Abbauen, Setzen oder Annehmen dreht nur den Blick, Blickdrehen allein baut nicht, zwei Finger bewegen und drehen gleichzeitig. Im Editor gibt es keine neuen Flächen, `off` blendet einzelne aus.
- **C · HUD.** Uhr bei Tag und Nacht, Vorschlagsart mit hellblauem Fadenkreuz und „Vorschlagen“ / „Vorschlag entfernen“, alle Sicherungsstände, neue Meldungen, Leiste mit `null` und Menge 0 ([Bild](hud-dunkel.jpg)).
- **D · Inventar.** Öffnen, Gegenstand auf einen Platz legen, Plätze tauschen, Gegenstand von der Leiste umsetzen, erst Platz und dann Gegenstand. Ziffer auf einen fokussierten Gegenstand, Platz leeren, Pfeile, Eingabe. Jedes `onBar` hat neun Einträge ohne doppelte Kennung. `update` mit und ohne `bar`. Esc, E und ein Tipp daneben schließen mit genau einem `onClose`, `close()` schließt still. Während es offen ist, erreicht keine Taste die Figur ([Bild](inventar.jpg)).
- **E · Figuren-Editor.** Ohne `figure` und mit einer Ersatzfunktion: jede der acht Gruppen ändert das Aussehen, mit `figure` folgt jedes Mal ein `setLook` mit dem neuen Aussehen. „Zufall“ liefert Gültiges, auch über 200 Würfe. Pfeiltasten wählen. Speichern meldet ein geprüftes Aussehen, Abbrechen und Esc melden nichts, die Vorschau wird genau einmal freigegeben ([ohne](figur-farbfelder.jpg), [mit Ersatzvorschau](figur-vorschau.jpg)).
- **F · Gestenrad.** Alle neun Gesten lassen sich mit der Maus, mit den Ziffern, mit Pfeilen und Eingabe sowie über Touch wählen. `onPick` kommt jedes Mal genau einmal, danach ist das Rad zu. Esc, G, die Mitte und ein Tipp daneben melden `onClose` ([Bild](gestenrad.jpg)).
- **G · Foto.** Der Lauf öffnet fableOS (`os.html`) und holt die Fotos-App aus dem Store. `savePhoto` legt das erzeugte PNG unter `~/Bilder/Glimmertal/Glimmertal 2026-12-02 14.05.33.png` ab. Die zweite Aufnahme derselben Sekunde heißt `… 2.png`, zwei gleichzeitig gestartete ergeben zwei Dateien. `sys.openPath` öffnet die Aufnahme in Fotos mit 480 × 300 Pixeln, der Ordner erscheint als Album ([Bild](foto-in-fotos.jpg)).

Alle acht Bildschirmfotos habe ich angesehen. Sie sind JPEG zwischen 28 und 72 KB.

## Entscheidungen

- **Ort des Gestenrads.** `mountGestureWheel` liegt in `ui/avatar.js`, wie der Block in 9.10 es anordnet.
- **Rückrufe der Flächen.** `onClose` meldet nur ein Schließen durch die Spielerin (Esc, Taste, Knopf, Tipp daneben). Nach einer Wahl im Rad kommt nur `onPick`. `close()` und `dispose()` melden nichts.
- **Figuren-Editor nach Speichern oder Abbrechen.** Der Editor räumt sich danach selbst ab, ein späteres `dispose()` schadet nicht.
- **Leiste.** Das HUD zeigt so viele Plätze, wie übergeben werden. Der Baumeister übergibt weiter nur seine Palette (0C-B prüft genau vier Plätze), die Partie übergibt alle neun.
- **Inventar ohne gültige `bar`.** `fullBar` füllt die Plätze mit den Gegenständen in der Reihenfolge der Blocktabelle. Das deckt sich mit der Absicht von `barOf` aus 9.7, ich kann `sim/inventory.js` von `ui/` aus aber nicht importieren.
- **Foto auf Touch.** Für das Foto gibt es keine eigene Touch-Fläche, 9.10 nennt nur die fünf anderen. Auf dem iPad bietet die Sitzung das Foto im Spielmenü an.
- **Tastenführung.** `panelKeys` hört bei offener Fläche in der Einfangphase am `window` zu. Taste und Esc erreichen dann `input.js` nicht, auch wenn der Fokus nicht in der Fläche liegt. Das gilt nur, solange das Glimmertal-Fenster in fableOS den Fokus hat. Tasten mit Strg/Cmd/Alt bleiben fableOS überlassen.

## Vertragsänderung

Alle Änderungen sind rückwärtsverträglich. Bisherige Aufrufe von `play.js`, `builder/editor.js` und `session.js` laufen unverändert, wie 0B-U, 0C-B und 0E zeigen.

1. **`attachInput`, `optionen.off`.** Neue Option, Signatur `optionen.off: string[]` mit Namen aus `PLAY_ACTIONS`. Beispiel: `attachInput(el, handlers, { off: ['photo'] })` bietet weder P noch eine Foto-Fläche an. Anlass: der Auftrag wünscht sie, damit die Sitzung Auslöser abschalten kann, die noch nicht angeschlossen sind.
2. **`dispose.setSuggest(on)`.** Neue Funktion am Rückgabewert von `attachInput`. Beispiel: `offInput.setSuggest(true)` füllt die Fläche „Vorschlag“ und setzt `aria-pressed="true"`. Anlass: die Vorschlagsart soll auch an der Touch-Fläche erkennbar sein, den Zustand führt die Sitzung.
3. **Touch-Flächen lösen beim Loslassen aus.** Bisher lösten Abbauen, Setzen, Kamera und Menü beim Aufsetzen aus. Jetzt lösen sie beim Loslassen aus, wenn der Finger höchstens 14 px gewandert ist, sonst wird daraus Blickdrehen. Anlass: Prüftor „Blickdrehen löst kein Bauen aus“. 0B-U und 0C-B bleiben grün.
4. **Kamera im Spiel.** Die Kamera-Fläche steht in der Partie jetzt als mittlere Fläche im Daumenbogen statt klein oben. Im Editor bleibt sie oben. Anlass: Kamerawechsel mit dem Daumen.
5. **Zusätzliche Exporte.** `PLAY_ACTIONS`, `SAVE_TEXT`, `fullBar`, `placeOnBar`, `swapBar`, `clearBar`, `panelKeys`, `randomLook`, `GESTURE_SIGNS`, `photoName` und `PHOTO_DIR`. `savePhoto` nimmt `now` als `Date` oder als Millisekunden.
6. **`debug` des Figuren-Editors.** Die Form ist `{ look, preview: 'figure' | 'swatches', changed }`, `data-field` liegt an der Gruppe und `data-value` an jedem Wahlknopf.

## Was die Partie beim Anschluss tun muss

1. **Eingabe.** `attachInput(el, …, { slots: 9 })` anhängen und in `onAction` die neuen Namen behandeln. Noch nicht angeschlossene Auslöser über `off` abschalten. `play.js` reicht unbekannte Namen heute an `act()`, das sie still verwirft, kaputt geht also nichts.
2. **Flächen.** Inventar und Gestenrad einmal mit der Partie in `el` einhängen. Beim Öffnen `offInput.release()` rufen. Solange `isOpen()` gilt, `act()` überspringen und `menu` ignorieren, denn die Fläche schließt sich bei Esc selbst. Nach `onClose` oder `onPick` fängt der nächste Klick den Zeiger wieder ein. Beim Verlassen der Partie `dispose()` rufen.
3. **Inventar.** `inventory` ruft `inv.open(records.inventory[actorId])`. `onBar(bar)` wird zu `request('inventory.bar', { bar })`. Nach jedem bestätigten Stand (`refreshItems`) folgen `inv.update(...)` und `hud.setSlots(bar.map((id) => id ? { blockId: id, count: items[id] || 0 } : null), slot)`. Die Leiste der Partie kommt dann aus `barOf` bzw. `bar` statt aus `HOTBAR`.
4. **Gesten.** `gesture` öffnet `wheel.open()`. `onPick(kind)` wird zu `request('gesture.show', { kind, target? })`. Für Gesten mit `target: true` („Schau hier!“) ist `target` der Trefferpunkt des Blickstrahls (höchstens 64 Blöcke), ohne Treffer entfällt die Geste oder die Sitzung meldet es. Bewegt sich die Figur bei einer gehaltenen Geste, endet sie über `gestureActive`.
5. **Vorschlagsart.** `suggest` schaltet einen Zustand um und ruft `hud.setMode({ suggest })` und `offInput.setSuggest(suggest)`. In der Vorschlagsart wird `place` zu `ghost.set { pos: adjacent, blockId }` (ohne Materialprüfung im HUD) und `break` zu `ghost.remove { pos }` auf dem Vorschlag im Ziel. `accept` wird zu `ghost.accept { pos }`, wenn das Ziel ein Vorschlag ist, sonst zu `ghost.accept { all: true }`. Für die Zielanzeige im Abbaumodus `blockId` des Vorschlags übergeben.
6. **Uhr.** Bei jeder neuen Spielminute `hud.setClock({ label, day, night })` aus `timeOf(tick)`. `night` legt die Sitzung fest, etwa über `skyAt(minute).light` unter einer Schwelle oder ab 20:00.
7. **Sicherungsstand.** `hud.setSave('saving' | 'local' | 'both' | 'error')` folgt aus `store.watch`/`status()` und dem gemeinsamen Sichern (`sync.save`, `onSaved`). `idle` blendet nach einigen Sekunden aus, die Sitzung bestimmt die Frist.
8. **Foto.** `photo` ruft `renderer.capture()` (ohne HUD), dann `savePhoto(blob)`, dann `hud.setStatus('Foto gesichert.')`. Im Spielmenü sollte es „Foto öffnen“ über `sys.openPath(path)` geben, auf Touch auch „Foto aufnehmen“. Schlägt das Sichern fehl, zeigt `setStatus` die Meldung.
9. **Figuren-Editor.** Im Spielmenü `mountAvatar(layer, { look: records.look[actorId], slot, figure: mountFigure, onSave: (look) => request('look.set', { look }), onCancel })`. `mountFigure` kommt aus `render/figure.js` (1R). Ohne 1R kann `figure` entfallen.
10. **`parts`.** `glimmer/ui/avatar.js` und `glimmer/ui/photo.js` eintragen.

## Offen

- Die Geräteprobe auf dem iPad (0T) steht aus. Touch ist nur im Testbrowser simuliert, sichere Ränder sind ohne Gerät nicht geprüft (im Testbrowser sind alle Einzüge 0).
- Der Anschluss in `play.js` und `session.js` und der Lauf mit 1R (`mountFigure`) und 1S (Gestenregel, Leistenregel) gehören zur Integration.
- Die Gestenzeichen sind Emoji. Auf aktuellen iPads und unter macOS erscheinen sie farbig, auf Systemen ohne Emoji-Schrift fällt die Darstellung auf eine Ersatzschrift zurück.
