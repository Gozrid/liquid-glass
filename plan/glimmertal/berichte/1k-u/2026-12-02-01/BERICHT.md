# 1K-U · Bedienung der Hofprobe · Lauf 2026-12-02-01

Bericht zum Paket 1K-U (Rolle U). Vertrag: [technik.md 10.5](../../../technik.md), dazu 10.3 (Ablehnungsgründe), 10.4 (`View`), 10.8 „U“, 8.6 und 9.10.

## Ergebnis

Q und T lösen `use` und `thread` aus, die Touch-Flächen „Benutzen“ und „Faden“ sind da, `setThread` zeigt den gehaltenen Faden. Das HUD hat die Schrittanzeige `setStep` mit Bedienung je Gerät, die sechs neuen Meldungen und Saat in Leiste und Inventar. Die eigenen Prüfungen laufen grün: Unit 6 von 6, Browser 104 von 104. Bestehende Prüfungen: Unit 238 von 238, `1u` 130, `0b-u` 75. `0e` bricht beim Verbindungsaufbau zweier Profile ab (5 bestanden, 3 fehlgeschlagen). Dasselbe passiert mit dem unveränderten Basisstand von `hud.js` und `input.js`, siehe „Prüfungen“.

## Basisstand und Umgebung

- Basis-Commit `5ba56cb`, Branch `glimmer/1k-u`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/1k-u`
- Server `http://127.0.0.1:8005` liefert diese Arbeitskopie aus (`assertServer`), nach dem Lauf beendet
- Node 26.13.1, Playwright aus `plan/glimmertal/tests/node_modules` (über `GLIMMER_PLAYWRIGHT`), Chromium ohne Fenster und stumm über `lib.mjs`, macOS

## Dateien

| Datei | Änderung |
| --- | --- |
| `assets/js/os/store/apps/glimmer/ui/input.js` | `use`/`thread` in `KEYS` und `PLAY_ACTIONS`, Touch-Flächen „Benutzen“ und „Faden“, `dispose.setThread(on)`, Hub `--lift` aus den Maßen berechnet statt fester Breitengrenze |
| `assets/js/os/store/apps/glimmer/ui/hud.js` | `setStep`, `stepControl`, `STEP_FADE`, `slotDef`, sechs neue `REASONS`, Gegenstände in Leiste und Inventar, Zielanzeige „Benutzen“ bei Saat, Leistenmaß auch nach Höhe |
| `plan/glimmertal/tests/unit/1k-u.test.mjs` | neu, 6 Tests |
| `plan/glimmertal/tests/browser/1k-u.mjs` | neu, 104 Prüfpunkte |
| `plan/glimmertal/tests/browser/pages/1k-u.html` | neu, Testseite |
| `plan/glimmertal/tests/unit/1u.test.mjs` | angepasst, siehe „Änderungen an den Prüfungen aus 1U“ |
| `plan/glimmertal/tests/browser/1u.mjs` | angepasst, siehe dort |
| `plan/glimmertal/berichte/1k-u/2026-12-02-01/` | dieser Bericht, Protokolle, neun Bilder |

Keine neue ausgelieferte Datei, `parts` bleibt unverändert.

## Signaturen und Kennungen

```text
ui/input.js
  attachInput(surface, { onMove, onLook, onAction }, optionen?) → dispose         wie 8.6/9.10, dazu
    onAction('use')      Q (KeyQ) oder Fläche „Benutzen“ · onAction('thread')   T (KeyT) oder Fläche „Faden“
    optionen.off         ['use'], ['thread'] oder beide: keine Taste, keine Fläche
    dispose.setThread(on)   Fläche „Faden“: .is-on und aria-pressed="true", solange die eigene Figur hält
  KEYS.use = 'KeyQ' · KEYS.thread = 'KeyT'
  PLAY_ACTIONS = ['gesture', 'inventory', 'photo', 'suggest', 'accept', 'use', 'thread']   (eingefroren)
  Touch-Flächen  .glim-touch-btn[data-act="use"] (aria-label „Benutzen“) · [data-act="thread"] (aria-label „Faden“)

ui/hud.js
  mountHud(root, { blocks, onSlot? }) → { …bisher…, setStep(view | null), dispose }
  stepControl(view) → 'thread' | 'use' | 'both' | null        rein
  STEP_FADE = 12000                                          ms bis zum Ausblenden des Abschlusses
  slotDef(blocks, id) → { id, name, color, kind: 'block' | 'item' } | null    rein, Block außer Luft oder Eintrag aus ITEMS
  REASONS zusätzlich locked, no_sight, not_lit, own_thread, not_tillable, not_soil
  importiert itemDef aus content/items.js und KEYS aus ui/input.js

Schrittanzeige   section.glim-hud-step[data-glim-step] in .glim-hud-info (oben links unter Uhr, Vorschlagsart, Sicherungsstand)
                 data-step = view.id · data-role = view.role oder '' · data-control = 'thread' | 'use' | 'both' | ''
                 data-final = 'true' | 'false' · data-chapter = view.chapterId
                 data-fresh  solange die Hervorhebung läuft (2,4 s) · data-gone und hidden nach dem Ausblenden des Abschlusses
                 Kinder: .glim-hud-step-count („Schritt 2 von 5“ bzw. „Hofprobe geschafft“), .glim-hud-step-title,
                 .glim-hud-step-text, .glim-hud-step-ctl[data-act] mit kbd[data-dev="key"] und i[data-dev="touch"]
Leiste           .glim-hud-slot[data-kind="item" | "block" | ""], Gegenstand: .glim-hud-swatch.is-item (runde Marke)
Inventar         .glim-inv-sw[data-kind], Gegenstand .is-item (runde Marke)
```

## Verhalten und Entscheidungen

- **Tasten.** Q und T nach Lage (`KeyboardEvent.code`), gleich für QWERTZ und QWERTY. Jede Betätigung meldet genau einmal, auch gehalten mit Tastenwiederholung, mit und ohne eingefangenen Zeiger. Im Editor gibt es sie nicht.
- **Touch-Flächen.** Beide sind mittelgroß (54 bis 60 px wie Annehmen) im rechten Daumenbogen. „Benutzen“ steht über „Kamera“, „Faden“ über „Annehmen“, also links neben „Vorschlag“. Sie lösen beim Loslassen aus. Wer weiter als 14 px zieht, dreht den Blick. Rahmen: Benutzen flieder `#e6c2ff`, Faden gold `#ffcf5a`. Hält die Figur, ist „Faden“ dunkelgold gefüllt und leuchtet. Die erste Fassung war hellgold mit weißer Schrift und auf hellem Himmel kaum lesbar, das habe ich nach dem Bild geändert.
- **Hub der unteren Flächen.** Bisher rückten alle unteren Flächen bei höchstens 1130 px Breite um 86 px nach oben. Jetzt berechnet `--lift` aus Leistenbreite, Flächengröße und Rand, ob die Leiste unter „Kamera“/„Benutzen“ reicht. Bei 1180 × 820 und 820 × 1180 ist das Ergebnis dasselbe wie bisher (0 bzw. 86 px). Im Handy quer (844 × 390) wäre der feste Hub zu hoch gewesen: „Vorschlag“ hätte den Menüknopf überdeckt. Dazu schrumpft die Leiste bei geringer Höhe (`--slot: clamp(34px, min(7.2cqw, 9.5cqh), 52px)`). Bei den bisherigen Fenstergrößen ändert sich ihre Größe nicht.
- **Schrittanzeige.** Sie steht oben links in der Spalte unter Uhr, Vorschlagsart und Sicherungsstand. So kann sie diese nicht verdecken. Breite `min(320px, 50cqw − 40px)`, damit endet sie immer links vom Fadenkreuz. Langer Text bricht um, 120 Zeichen ergeben drei Zeilen. Inhalt: Zähler, Titel, Text, rechts im Kopf die Bedienung. Am Computer steht dort eine Tastenkappe mit dem Namen („T Faden“), bei Touch ein Ring in der Farbe der Fläche mit Flächenname („Faden“). Touch erkennt das HUD an der Touch-Ebene in derselben Fläche (`.glim-input:has(> .glim-touch)`), ersatzweise an `(hover: none), (pointer: coarse)`. `setStep` braucht dafür keine weitere Angabe.
- **Gleiche view.** `setStep` vergleicht die Felder aus `View` (dazu `control`). Ist alles gleich, ändert sich am DOM nichts, auch bei einem neuen Objekt. `play.js` darf `setStep` also je Bild rufen.
- **Hervorhebung.** Ein neuer Schritt (andere `id` oder `chapterId`) gleitet golden leuchtend ein (`data-fresh`, 2,4 s, bei `prefers-reduced-motion` nur ein Rahmen). Wechselt im selben Schritt nur die Rolle, tauscht die Anzeige Text und Bedienung ohne neue Hervorhebung.
- **Abschluss.** Bei `final` stehen „Hofprobe geschafft“ (aus `chapterName`), Titel und Text mit grünem Rand da, ohne Bedienung. Nach 12 s blendet die Anzeige aus (`data-gone`, nach 0,7 s `hidden`). Weitere Aufrufe mit derselben oder einer im selben Schritt geänderten view zeigen sie nicht wieder. `null` entfernt das Element.
- **Bedienung neben dem Schritt (Abweichung, siehe unten).** `stepControl`: `light` → Faden, `fetch` → Benutzen, ohne Rolle → beides („T Faden · Q Benutzen“), Abschluss → keine. Nennt die view ein Feld `control` (`'thread'`, `'use'`, `'both'` oder `null`), hat es Vorrang.
- **Meldungen** (ein Satz, höchstens 64 Zeichen, damit sie bei 440 px Meldungsbreite in eine Zeile passen, ohne Tastennamen):

  | Kennung | Meldung |
  | --- | --- |
  | `locked` | Das geht hier noch nicht – starte die Hofprobe im Startmenü. |
  | `no_sight` | Etwas steht im Weg – such dir freie Sicht aufs Ziel. |
  | `not_lit` | Zu dunkel – erst muss jemand mit dem Faden hinleuchten. |
  | `own_thread` | Du leuchtest selbst – die andere greift zu, während du hältst. |
  | `not_tillable` | Hier geht kein Beet – such freies Gras ohne etwas darauf. |
  | `not_soil` | Säen geht nur auf Ackerboden – grab erst Gras um. |

- **Gegenstände in Leiste und Inventar.** Das Feld heißt weiter `blockId`. `slotDef` liefert Name und Farbe aus der Blocktabelle oder aus `itemDef`. Gegenstände erscheinen als runde Marke mit Glanzpunkt und drei dunklen Körnern, Blöcke weiter als eckiges Farbfeld, auch das Saatgutbündel. Mengen und Menge 0 (gedämpft) gelten wie bisher. Im Inventar stehen Gegenstände nach den Blöcken. Liegt Saat im aktiven Platz, sagt die Zielanzeige „Benutzen · Möhrensaat“ statt „Setzen“ (10.7: `place` mit Gegenstand wirkt wie `use`). Ohne Saat sagt sie „Benutzen · kein Material“.
- **Bisherige Aufrufer** ohne die neuen Angaben verhalten sich unverändert. Ohne `setStep` gibt es keine Schrittanzeige, Blöcke in der Leiste sehen aus wie bisher. Einzige sichtbare Änderung: Die Flächen „Benutzen“ und „Faden“ erscheinen, solange `play.js` sie nicht über `off` abschaltet (siehe „Offen für die Integration“).

## Vertragsänderungen und Abweichungen

1. **Bedienung ohne Rolle: beides statt Benutzen.** 10.5 sagt „role 'light' Faden, sonst Benutzen“. Im Schritt `faden` (ohne Rolle) zeigte das „Q Benutzen“. Für „Fadenlicht halten“ braucht es aber T, und die Texte enthalten nach 10.4 keine Tastennamen. Das HUD ist also die einzige Stelle, die die Taste nennt. Ich zeige ohne Rolle daher beide Bedienungen. Das ist auch nicht ganz genau: In `beet` und `saeen` ohne Faden ist „T Faden“ überflüssig. Laut G kommt dort außerdem `role: 'light'` vor, solange jemand hält. Dann würde nach 10.5 „Faden“ angezeigt, obwohl die Halterin umgraben oder säen soll.
   **Vorschlag:** `Step.control?: 'thread' | 'use' | 'both'` in `fadenprobe.js` und `View.control` in `chapterView` (G). Das HUD wertet es heute schon aus, mit Vorrang vor der Rolle. Beispiel:

   ```js
   { id: 'faden', control: 'thread', … }, { id: 'holen' /* ohne: nach Rolle */ }, { id: 'beet', control: 'use' }, { id: 'saeen', control: 'use' }
   // chapterView: View = { …, control: step.control ?? (role === 'light' ? 'thread' : role === 'fetch' ? 'use' : 'both') }
   ```

   Ersatzweise kann `play.js` das Feld ergänzen: `hud.setStep(view && { ...view, control: CONTROL[view.id] })`.
2. **`View.control` als wahlfreies Feld** in 10.4/10.5 aufnehmen. Ohne das Feld gilt die Rolle wie oben.
3. **Neue Kennungen** `data-control`, `data-final`, `data-chapter`, `data-fresh`, `data-gone` an `[data-glim-step]` und `data-kind` an Plätzen in 10.5 nachtragen.
4. **`hud.js` importiert `content/items.js` und `ui/input.js`.** Das erfordert die Anpassung der Herkunftsprüfung in `1u.test.mjs` (unten).

## Änderungen an den Prüfungen aus 1U

Der Vertrag hängt `use` und `thread` an `PLAY_ACTIONS` an und verlangt Name und Farbe aus `itemDef`. Drei bestehende Prüfungen nahmen den Stand von 1U wörtlich und wären daran gescheitert. Die Zahl der Tests (8) und Prüfpunkte (130) bleibt gleich, geprüft wird weiter dasselbe für die Auslöser aus 1U.

- `tests/unit/1u.test.mjs`, Test „Herkunft“: `content/items.js` steht jetzt in der Liste erlaubter Importe. `hud.js` importiert `itemDef` daraus.
- `tests/unit/1u.test.mjs`, Test „Tasten“: geprüft wird `PLAY_ACTIONS.slice(0, 5)` statt der ganzen Liste. Vorher hieß es `deepEqual(PLAY_ACTIONS, [fünf Einträge])` und „Größe 5“. Die neuen Einträge prüft `1k-u.test.mjs`.
- `tests/browser/1u.mjs`, Prüfpunkt „A KEYS nennt die neuen Tasten …“: vergleicht `keys.extra.slice(0, 5)` statt der ganzen Liste.
- `tests/browser/1u.mjs`, Teil B (Touch, beide Lagen): `want` enthält zusätzlich `use` und `thread`. Die Prüfung verlangt genau diese Flächen. Damit laufen die neuen Flächen dort auch durch Maß-, Überdeckungs- und Daumenprüfung.

## Prüfungen

Vom Wurzelverzeichnis der Arbeitskopie:

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8005 GLIMMER_PLAYWRIGHT=<Hauptkopie>/plan/glimmertal/tests/node_modules/playwright
python3 -m http.server 8005 --bind 127.0.0.1 --directory "$PWD"     # im Hintergrund
node --test plan/glimmertal/tests/unit/
node plan/glimmertal/tests/browser/1k-u.mjs
node plan/glimmertal/tests/browser/1u.mjs
node plan/glimmertal/tests/browser/0b-u.mjs
node plan/glimmertal/tests/browser/0e.mjs
```

| Lauf | Ergebnis | Protokoll |
| --- | --- | --- |
| `node --test plan/glimmertal/tests/unit/` | 238 Tests, 238 bestanden (232 bisherige + 6 aus `1k-u.test.mjs`), keine erwarteten Fehlschläge | [unit-protokoll.txt](unit-protokoll.txt) |
| `browser/1k-u.mjs` | 104 bestanden, 0 fehlgeschlagen, Konsole ohne Unerwartetes | [protokoll.txt](protokoll.txt) |
| `browser/1u.mjs` | 130 bestanden, 0 fehlgeschlagen | [1u-protokoll.txt](1u-protokoll.txt) |
| `browser/0b-u.mjs` | 75 bestanden, 0 fehlgeschlagen | [0b-u-protokoll.txt](0b-u-protokoll.txt) |
| `browser/0e.mjs` | **5 bestanden, 3 fehlgeschlagen**: „Codes getauscht, beide spielen“ läuft nach 20 s ab, beide bleiben in der Lobby, danach Folgefehler | [0e-protokoll.txt](0e-protokoll.txt) |

**Zu `0e`.** Mit diesem Stand dreimal gelaufen (zweimal in der Sandbox, einmal außerhalb), jedes Mal derselbe Abbruch: beim Einfügen des Antwortcodes, also im WebRTC-Verbindungsaufbau zweier getrennter Browserprofile. Für die Gegenprobe habe ich `ui/hud.js` und `ui/input.js` vorübergehend auf `5ba56cb` zurückgesetzt. Der Abbruch ist derselbe ([0e-basis-gegenprobe-protokoll.txt](0e-basis-gegenprobe-protokoll.txt)), danach habe ich meinen Stand wiederhergestellt und byte-gleich geprüft. Die Ursache liegt also nicht in diesem Paket, vermutlich in der Umgebung (Verbindung zwischen zwei Chromium-Prozessen). Unverändert: `0e` mit diesem Stand ist nicht grün nachgewiesen. Die Integration sollte es in einer funktionierenden Umgebung wiederholen.

`unit/1k-u.test.mjs` prüft:

- Herkunft der Importe
- Tasten Q und T sowie `PLAY_ACTIONS` (Reihenfolge, eingefroren, keine Doppelbelegung mit Bewegung, Editor und 1U)
- die sechs Meldungen: ein Satz, höchstens 64 Zeichen, ohne Tastennamen, unterscheidbar
- `stepControl` für alle vier `views` aus `hofprobe-v1.json` und mit `control`
- `slotDef` für Saat, Gras, Bündel und Ungültiges
- `fullBar`, `placeOnBar`, `swapBar` und `clearBar` mit Saat

`browser/1k-u.mjs` prüft:

- **A · Computer (1280 × 800).** Q und T, gehalten mit Wiederholung, melden je genau einmal `use` bzw. `thread`, mit und ohne eingefangenen Zeiger. Die Auslöser aus 1U bleiben. `off` mit beiden, nur `use` oder nur `thread` schaltet genau diese ab. Im Editor lösen Q und T nichts aus.
- **B · HUD.**
  - Alle vier `views`: Kennungen, Zähler, Titel, Text, Bedienung mit Taste.
  - Jede view zweimal als neues Objekt ergibt 0 DOM-Änderungen (MutationObserver).
  - Ein neuer Schritt ist hervorgehoben, die Hervorhebung endet nach gut 2 s. Ein Rollenwechsel bringt keine neue Hervorhebung.
  - Der Abschluss steht nach 4 s noch da, nach 12 s ist er ausgeblendet und bleibt es.
  - `null` entfernt die Anzeige, danach erscheint ein Schritt wieder. `control` hat Vorrang.
  - Langer Text mit 120 Zeichen: drei Zeilen, kein seitlicher Überstand. Gemessen überdeckt die Anzeige weder Fadenkreuz noch Zielanzeige, Leiste, Uhr, Sicherungsstand oder Meldung.
  - Die sechs Meldungen über `setStatus`, die längste passt in eine Zeile.
  - Saat in der Leiste: rund, Farbe `rgb(226, 146, 64)`, Menge, Name und Zielanzeige „Benutzen“. Bei Menge 0 gedämpft. Blöcke bleiben eckig.
  - Saat im Inventar: Liste, auf einen Platz legen, `onBar` mit der Kennung.
  - Abbau ohne Reste: keine Elemente, keine Lauscher.
- **C · Touch** bei 1180 × 820, 820 × 1180 und 844 × 390 (Handy quer), mit Touch-Kontext und echten Touch-Ereignissen über CDP:
  - alle elf Flächen vorhanden und mindestens 44 × 44 px
  - keine Überdeckung untereinander und mit Leiste, Fadenkreuz, Zielanzeige, Meldung, Uhr, Sicherungsstand, Schrittanzeige oder Namensschild (Rechtecke gemessen); alle ganz im Bild
  - Benutzen und Faden in der rechten Hälfte, höchstens 320 px vom Rand und höchstens 50 % (iPad) bzw. 75 % (Handy) der Höhe vom unteren Rand
  - `setThread(true/false)` an der Fläche
  - Schrittanzeige mit 120 Zeichen ohne Überdeckung und mit Flächenname statt Taste
  - je Fläche: nichts beim Aufsetzen, genau eine Aktion beim Loslassen, auch über `touchscreen.tap`; Ziehen von der Fläche dreht nur den Blick
  - `off` in drei Formen und Editor

## Bilder

Alle neun JPEG (30 bis 58 KB) habe ich angesehen.

| Bild | Zustand |
| --- | --- |
| [schritt-faden-computer.jpg](schritt-faden-computer.jpg) | Schritt 1, dunkle Szene, hervorgehoben, „T Faden · Q Benutzen“ |
| [schritt-holen-halterin.jpg](schritt-holen-halterin.jpg) | Schritt 2 als Halterin, „T Faden“ |
| [schritt-abschluss.jpg](schritt-abschluss.jpg) | Abschluss „Hofprobe geschafft“ |
| [schritt-lang-computer.jpg](schritt-lang-computer.jpg) | 120 Zeichen, drei Zeilen, Meldung `not_lit` oben in der Mitte |
| [leiste-saat.jpg](leiste-saat.jpg) | Saat auf Platz 1, „Benutzen · Möhrensaat“, Schritt als Holende „Q Benutzen“ |
| [inventar-saat.jpg](inventar-saat.jpg) | Inventar mit Möhrensaat als runde Marke, auch auf Platz 3 |
| [touch-quer.jpg](touch-quer.jpg), [touch-hoch.jpg](touch-hoch.jpg), [touch-handy.jpg](touch-handy.jpg) | alle Flächen, „Faden“ gehalten, Schrittanzeige mit Flächenname |

Behobene Mängel nach Ansicht:

- Weiße Schrift auf hellgoldenem „Faden“ war über hellem Himmel unleserlich, die Fläche ist jetzt dunkelgold mit Leuchtrand.
- Vor der Hubberechnung hätte im Handy quer „Vorschlag“ den Menüknopf überdeckt.

Geblieben ist eine Kleinigkeit: Im Handy quer berührt der blasse Ruhe-Ring des Steuerknüppels den unteren Rand der Schrittanzeige, wenn auch der Sicherungsstand steht. Er ist nicht bedienbar und erscheint beim Aufsetzen dort, wo der Daumen liegt.

## Offen für die Integration (`play.js`)

- **Auslöser.** `onAction('use')` und `onAction('thread')` nach 10.7 verarbeiten. Heute landen sie in `act(name)` und tun nichts (`act` kennt nur `accept`, `break`, `place`).
- **Abschalten.** `attachInput(el, …, { slots: 9, off: [...(ability.thread ? [] : ['thread']), ...(ability.farm ? [] : ['use'])] })`. Ohne `off` zeigen auch reguläre Welten die Flächen „Benutzen“ und „Faden“ (Q/T bleiben dort folgenlos). `off` gilt nur beim Anhängen. Ändern sich die Fähigkeiten, `attachInput` neu anhängen.
- **Faden anzeigen.** `offInput.setThread(!!threadActive(rec.thread[actorId], actors[actorId].pos))` je Bild oder bei Änderung. Die Anzeige ist billig, `paint` setzt nur Klasse und Attribut.
- **Schritt.** `hud.setStep(chapterView(chapter, { records, actors }, actorId))` je Bild, gleiche views ändern nichts. Bei abgeschlossenem Kapitel beim Öffnen `hud.setStep(null)`. Am besten mit `control` (Vertragsänderung 1).
- **Leiste und Inventar.** Mit `{ blockId: 'item.seed.carrot', count }` funktionieren sie ohne weitere Angabe. `mountInventory` braucht nichts Neues. `BAR_FALLBACK` bzw. `barOf` in `play.js` müssen Kennungen aus `ITEMS` durchlassen.
- **Meldungen.** `hud.setStatus(reason)` mit den Kennungen aus 10.3 genügt.
- **`0e`** in einer Umgebung wiederholen, in der zwei Profile per WebRTC verbinden.
