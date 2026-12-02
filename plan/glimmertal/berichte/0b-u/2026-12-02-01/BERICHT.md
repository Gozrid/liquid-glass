# 0B-U · Bedienung · Lauf 2026-12-02-01

Bericht zum Paket 0B-U aus dem [Auftragsplan](../../../arbeitspakete.md). Vertrag: [technik.md 8.6](../../../technik.md).

## Basisstand und Umgebung

- Basis-Commit `ed95f76`, Branch `glimmer/0b-u`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/0b-u`
- Server `http://127.0.0.1:8004` liefert die Wurzel dieser Arbeitskopie aus (`assertServer` geprüft)
- Node 26.13.1, Playwright 1.65.1 (Chromium ohne Fenster, stumm über `lib.mjs`), macOS

## Geänderte Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/ui/input.js` | neu: Maus, Tastatur und Touch werden zu Absichten |
| `assets/js/os/store/apps/glimmer/ui/hud.js` | neu: Fadenkreuz mit Zielanzeige, Schnellleiste, Meldungen, wartende Aktion, `targetMarks` |
| `plan/glimmertal/tests/browser/0b-u.mjs` | neu: Prüftor im Browser |
| `plan/glimmertal/tests/browser/pages/0b-u.html` | neu: Testseite mit nachgebildetem fableOS-Fenster, zählt Lauscher und Beobachter |
| `plan/glimmertal/berichte/0b-u/2026-12-02-01/` | dieser Bericht, Protokoll, Bildschirmfotos |

Es gibt keinen Unit-Test. Beide Module importieren `core/util.js` und `os/kit.js`, und beide lassen sich in Node nicht laden: `util.js` ruft beim Laden `matchMedia` auf, und `kit.js` zieht `vfs.js` und `ui.js` nach. Die reine Hilfe `targetMarks` prüft deshalb der Browserlauf.

## `parts`-Pfade (relativ zu `store/apps/`)

```text
glimmer/ui/hud.js
glimmer/ui/input.js
```

I muss beide Pfade in `catalog/spiele.js` → `parts` eintragen. Bis dahin schlägt `unit/0a.test.mjs` beim `parts`-Vergleich erwartungsgemäß fehl.

## Exporte

```text
ui/input.js
  attachInput(surface, { onMove, onLook, onAction }, optionen?) → dispose
    onMove({ right, forward, jump })     bei jeder Änderung; Diagonale auf Länge 1 begrenzt; Fokusverlust → einmal { 0, 0, false }
    onLook({ dyaw, dpitch })             Radiant; nach rechts = dyaw < 0 (8.1: positives yaw dreht links), nach oben = dpitch > 0
    onAction(name, detail)               'break' · 'place' · 'slot' (0…8) · 'camera' · 'menu'
    optionen = { touch: 'auto' | true | false = 'auto', lock = true, menuOnUnlock = true,
                 mouseSpeed = 0.0025 rad/px, touchSpeed = 0.0065 rad/px, slots = 9 }
    dispose()             mehrfach aufrufbar; meldet bei laufender Bewegung vorher noch einmal Stillstand
    dispose.setSlot(n)    aktiven Platz abgleichen (Ausgangspunkt für das Mausrad)
    dispose.release()     Zeiger freigeben, ohne 'menu' zu melden
    dispose.touch         true, solange die Touch-Flächen angezeigt werden
  KEYS                    Belegungstabelle (s. u.)

ui/hud.js
  mountHud(root, { blocks, onSlot? }) → { setSlots(slots, active), setTarget(ziel | null), setStatus(text), setPending(boolean), dispose }
    slots = [{ blockId, count } | null …] (≤ 9), active = 0…8
    ziel  = { hit, adjacent, mode: 'break' | 'place', blockId? }   blockId (aus dem raycast-Ergebnis) benennt den Abbaublock
    setStatus(text)   Ablehnungskennungen aus 8.4 werden übersetzt; '' blendet aus; sonst nach 3,2 s ausgeblendet
    onSlot(n)         optional: Klick oder Tippen auf einen Platz der Leiste
  targetMarks(ziel, mode = ziel.mode) → [{ pos, kind: 'hit' | 'adjacent' }]    rein, für renderer.draw({ marks }) (8.5)
  reasonText(code) → Meldungstext, REASONS = { out_of_reach: 'Zu weit weg.', … }
```

## Tastenbelegung und Bedienung

| Absicht | Computer | Touch |
| --- | --- | --- |
| Bewegen | W A S D oder Pfeiltasten (physische Taste per `KeyboardEvent.code`, gleich auf QWERTZ) | linker Daumen: Steuerknüppel frei aufsetzbar in der linken Hälfte, Radius 58 px, Totzone 14 % |
| Springen | Leertaste (solange gehalten) | Fläche „Springen“ unten rechts (solange gehalten) |
| Blick | Maus bei eingefangenem Zeiger; sonst Ziehen mit gedrückter linker oder rechter Taste | rechter Daumen wischt in der rechten Hälfte, gleichzeitig mit dem Knüppel |
| Abbauen `break` | linke Taste | Fläche „Abbauen“ |
| Setzen `place` | rechte Taste (Kontextmenü unterdrückt) | Fläche „Setzen“ |
| Platz `slot` | 1–9, Ziffernblock 1–9, Mausrad (eine Raste = ein Platz, läuft um) | Platz der HUD-Leiste antippen (`onSlot`) |
| Kamera `camera` | V | Knopf mit Kamerasymbol oben rechts |
| Menü `menu` | Esc, außerdem Freigabe des eingefangenen Zeigers | Knopf ≡ oben rechts |

- **Einfangen.** Der erste Linksklick fängt den Zeiger ein und löst nichts aus. Danach löst jeder Druck sofort aus. Scheitert das Einfangen, sei es abgelehnt oder nach 700 ms ohne Antwort, zählt der Klick genau einmal als `break`. Innerhalb von 1,5 s nach einer Freigabe gilt das nicht: Chrome verweigert das erneute Einfangen etwa eine Sekunde lang, und dieser Klick soll nur ins Spiel zurückführen. Ohne Einfangen (`lock: false` oder Browser ohne Pointer Lock) löst ein kurzer Klick beim Loslassen aus. Ab 5 px Weg ist es ein Ziehen, das den Blick dreht und keine Aktion auslöst.
- **Fokus.** Tasten wirken nur, solange `.win` der Fläche `is-focused` trägt. Ohne Fenster muss der Fokus auf `body` oder in der Fläche liegen. Eingabefelder bleiben ungestört. Tasten mit Strg, ⌘ oder ⌥ bleiben fableOS überlassen. Losgelassene Tasten werden immer angenommen.
- **Zurücksetzen.** Folgende Ereignisse setzen die Bewegung zurück: `blur` des Browserfensters, verborgener Tab, `is-focused` verschwindet (MutationObserver auf `.win`), Fokus wandert aus der Fläche, Freigabe des Zeigers, `pointercancel` einer Berührung. Danach folgt genau einmal `onMove({ right: 0, forward: 0, jump: false })`, und zwar nur, wenn vorher nicht schon Stillstand gemeldet war.
- **Keine Doppelung.** Die Maus läuft über Maus-Ereignisse der Fläche, Touch über Pointer-Ereignisse der Touch-Ebene. Die Ebene setzt `touch-action: none`, und `pointerdown` sowie `touchstart` mit `preventDefault` unterdrücken nachgereichte Maus-Ereignisse. Zusätzlich verwirft die Maus Ereignisse mit `sourceCapabilities.firesTouchEvents` oder bis 900 ms nach einer Berührung. Elemente mit `[data-glim-ui]`, etwa die HUD-Leiste, lösen keine Spielaktion aus. Esc und die Zeigerfreigabe innerhalb von 400 ms ergeben ein einziges `menu`.
- **Touch-Flächen.** Bei `touch: 'auto'` erscheinen sie, wenn `(hover: none), (pointer: coarse)` zutrifft, sonst spätestens bei der ersten Berührung. `touch: true` erzwingt sie. Die Knopfgröße ist `clamp(62px, 13cqmin, 92px)`, im iPad-Querformat 1180 × 820 also 92 px für „Abbauen“ und „Setzen“, 83 px für „Springen“ und 46 px für Kamera und Menü. Ist die Fläche `position: static`, erhält sie für die Dauer der Ebene `relative`.

## Testaufrufe

Vom Wurzelverzeichnis der Arbeitskopie:

```sh
export GLIMMER_ROOT=/Users/fsenftleben/Projekte/Privat/Fable5_2Test/plan/glimmertal/.lokal/worktrees/0b-u GLIMMER_URL=http://127.0.0.1:8004
node plan/glimmertal/tests/browser/0b-u.mjs
node --test plan/glimmertal/tests/unit/
```

## Ergebnisse

- **`browser/0b-u.mjs`: 75 bestanden, 0 fehlgeschlagen, Konsole ohne unerwartete Meldungen.** Vollständiges Protokoll in [`protokoll.txt`](protokoll.txt). Vor diesem Lauf gab es zwei weitere grüne Läufe mit demselben Stand, deren Ordner nicht aufbewahrt sind.
  - *Computer:* WASD, Pfeile, Diagonale, Springen, Tastenwiederholung. Vier Arten von Fokusverlust melden je einmal Stillstand, danach zählt nur noch die neu gedrückte Taste. Tasten wirken nicht ohne Fensterfokus, nicht im Eingabefeld und nicht mit Strg. Ziffer, Ziffernblock, V und Esc lösen auch gehalten genau einmal aus. Das Mausrad wechselt einen Platz je Raste und läuft um. Der Zeiger wird echt eingefangen (Chromium ohne Fenster): Der erste Klick fängt nur ein, danach gibt es genau ein `break` und ein `place`, und die Maus dreht in die richtige Richtung. Die Zeigerfreigabe beendet die Bewegung und meldet genau ein `menu`. Abgelehntes oder hängendes Einfangen ergibt genau ein `break`, nicht aber kurz nach einer Freigabe. Ohne Einfangen ergeben Klicks je eine Aktion, Ziehen dreht nur den Blick, das Kontextmenü ist unterdrückt. `dispose()` zweimal hinterlässt dieselben Lauscher und Beobachter wie vor `attachInput`, keine Elemente und keinen eingefangenen Zeiger, danach kommen keine Meldungen mehr.
  - *HUD:* Neun Plätze, der aktive ist hervorgehoben, Anzahl und Farbfeld kommen aus `blocks.list[n].color`, leerer Bestand ist gedämpft. **Testort aus `place-edge-v1.json → expect.void.raycast`: Abbauen ergibt `marks = [{ pos: [16,0,0], kind: 'hit' }]`, Setzen `[{ pos: [16,1,0], kind: 'adjacent' }]`.** Das Fadenkreuz trägt dieselbe Zelle in `data-cell` und zeigt „Abbauen · Holzplanke“ bzw. „Setzen · Holzplanke“. `setTarget(null)` stellt es neutral. Ablehnungsgründe werden übersetzt, die wartende Aktion ist sichtbar. Ein Klick auf einen Leistenplatz ruft `onSlot` auf und löst keine Bauaktion aus. Nach `dispose` bleibt nichts zurück.
  - *Touch über CDP `Input.dispatchTouchEvent`, Kontext mit `hasTouch`, 1180 × 820:* Der Knüppel liefert `right` ≈ 1 bzw. `forward` ≈ 1 und hat eine Totzone. Wischen mit dem rechten Daumen gleichzeitig zum Knüppel ergibt `onLook` mit dyaw −0,39 und dpitch +0,156 bei 60/24 px. Loslassen und `touchcancel` melden je einmal Stillstand. Abbauen, Setzen, Kamera und Menü ergeben je Antippen genau eine Aktion, auch über `page.touchscreen.tap`. Springen wirkt, solange es gehalten wird. Zwei Finger auf Abbauen und Setzen ergeben je eine Aktion. Ein HUD-Platz lässt sich antippen. `dispose` lässt nichts zurück, danach gibt es keine Meldungen mehr.
  - *Echtes fableOS-Fenster (`os.html?dev=glimmer`, `attachInput` auf `.glim`):* W bewegt. Bekommt der Taschenrechner den Fokus, kommt einmal Stillstand, und Tasten wirken nicht mehr. Zurück im Glimmertal-Fenster wirken sie wieder.
- **`node --test plan/glimmertal/tests/unit/`: 5 bestanden, 1 fehlgeschlagen.** Wie angekündigt scheitert `0a.test.mjs` beim `parts`-Vergleich an den beiden neuen Dateien (siehe oben).

## Sichtbelege

| Datei | Inhalt |
| --- | --- |
| [`hud-hell-abbauen.png`](hud-hell-abbauen.png) | helle Szene: Fadenkreuz im Modus Abbauen, Ziel „Abbauen · Holzplanke“, Leiste mit aktivem Platz 3 |
| [`hud-dunkel-setzen-wartet.png`](hud-dunkel-setzen-wartet.png) | dunkle Szene: Setzen, wartende Aktion (Ring), Meldung „Zu weit weg.“ |
| [`hud-dunkel-neutral.png`](hud-dunkel-neutral.png) | dunkle Szene: „Setzen · kein Material“ |
| [`touch-knueppel-und-blick.png`](touch-knueppel-und-blick.png) | iPad-Querformat: Knüppel gehalten, zweiter Finger dreht den Blick |
| [`touch-flaechen-hell.png`](touch-flaechen-hell.png) / [`touch-flaechen-dunkel.png`](touch-flaechen-dunkel.png) | Touch-Flächen, HUD und Meldung über heller und dunkler Szene |

## Offene Integrationsfälle

1. **`parts`:** I trägt `glimmer/ui/hud.js` und `glimmer/ui/input.js` in `catalog/spiele.js` ein.
2. **Verdrahtung in `session.js`:** `attachInput` erst im Zustand `playing` anhängen und bei `paused` und `menu` wieder lösen, weil die Eingabe selbst nichts über den Sitzungszustand weiß. `onAction('slot', n)` und `hud.onSlot(n)` führen zum selben Handler, der `hud.setSlots(…, n)` und `dispose.setSlot(n)` aufruft. `onAction('menu')` pausiert und kann auch aus der Zeigerfreigabe stammen, denn Chrome liefert Esc bei eingefangenem Zeiger nicht als Taste. Für eigene Dialoge `dispose.release()` verwenden, sonst kommt ein zusätzliches `menu`.
3. **Zielmodus:** `setTarget({ ...raycast(...), mode })` und `renderer.draw({ marks: targetMarks(ziel) })` nutzen dasselbe Ziel. Welcher Modus angezeigt wird, entscheidet die Sitzung. Vorschlag: `'place'`, solange der aktive Platz Material hat, sonst `'break'`; alternativ die zuletzt benutzte Aktion. Mit der echten Welt und `raycast` aus 0B-W wiederholen. Diese Prüfung hat die erwarteten Werte aus den Prüfdaten benutzt.
4. **Ebenen:** Die Touch-Ebene (`z-index: 4`) liegt in der Fläche. Das HUD (`z-index: 5`, durchlässig bis auf die Leiste) gehört in dieselbe Fläche oder darüber, damit die Leiste auf dem Tablet antippbar bleibt. Der Canvas des Renderers liegt darunter.
5. **Wartende Aktionen:** Die Eingabe meldet jede Betätigung. Weitere Bauwünsche bis zur Quittung puffert die Sitzung (technik.md Abschnitt 4) und zeigt das mit `setPending`.
6. **Gerät:** Touch ist im Chromium-Treiber geprüft. iPad-Safari, also Lupe, Doppeltipp, Mehrfinger, Knopfgrößen und Pointer Lock mit Tastatur oder Trackpad am iPad, folgt in 0T.

## Vertragsänderung

Nötig ist keine. Die Namen und Formen aus 8.6 und 8.5 gelten unverändert. Diese Zusätze sollte I in technik.md 8.6 aufnehmen, damit die Nachbarn sie kennen:

- `attachInput(surface, handler, optionen?)`: der dritte Parameter mit `touch`, `lock`, `menuOnUnlock`, `mouseSpeed`, `touchSpeed` und `slots`, außerdem `dispose.setSlot(n)`, `dispose.release()` und `dispose.touch`.
- `mountHud(root, { blocks, onSlot? })`: Mit `onSlot` lässt sich ein Platz auf dem Tablet antippen, das Antippen hat dieselbe Bedeutung wie `onAction('slot', n)`. `setTarget` nimmt optional `blockId` aus dem `raycast`-Ergebnis an.
- `hud.js` exportiert zusätzlich `targetMarks(ziel, mode?) → marks` (8.5), `reasonText(code)` und `REASONS`, `input.js` exportiert `KEYS`.
- Datenbeispiel: `targetMarks({ hit: [16,0,0], adjacent: [16,1,0], mode: 'place' }) → [{ pos: [16,1,0], kind: 'adjacent' }]`.

Betroffen sind I (`session.js`) und R, das die `marks` zeichnet. Die Prüfdaten bleiben unverändert.
