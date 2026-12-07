# Bericht 7N · Namen, Kleidung und Tageslänge

Lauf: 2026-12-07-01 · Branch `glimmer/7n` · Arbeitskopie `plan/glimmertal/.lokal/worktrees/7n` · Port 8032

## Basisstand

- Basis-Commit `75abb99`, Unit dort 557 bestanden.
- Vor der Lieferung `glimmer/int` (`48998d0`, 634 reine Prüfungen) zusammengeführt (`34b21ed`, ohne Konflikt) und alle
  Prüfungen wiederholt. Danach `glimmer/int` `75f78d6` (nur Belege und Plan der Phase 5, kein Code, keine Prüfung) nachgeführt
  (`f3f0c8f`); reine Prüfungen dort erneut 650 von 650, der Browserlauf gilt unverändert (gleicher Code).
- Uhrvergleich vor der ersten Änderung aufgenommen und als eigener Commit gesichert (`a5e7622`):
  `tests/fixtures/uhr-vergleich.mjs` erzeugt Fingerabdrücke (SHA-256) von `timeOf` über zwei Jahre, `tickAt` für drei Tage
  jede Minute, `calendarOf` für 200 Tage, den Tageswegen aller Bewohner Lindhains an sieben Tagen (Alltag, Fabius-Tag, Fest,
  Sommer, nach dem Finale), `villageFestival` über ein Jahr und drei Hofnächten mit `Hofpaar` (Gastgeberin und Gast,
  Hash-Vergleich je Nacht). Ergebnis: `tests/fixtures/uhr-vergleich-basis.json`.
- Nach dem Zusammenführen: Die Hofnächte des Integrationsstands unterscheiden sich vom Basis-Commit – schon am Stand
  `48998d0` ohne 7N, also durch Änderungen der Integration, nicht durch 7N. Deshalb zusätzlich `tests/fixtures/uhr-vergleich-int.json`, aufgenommen am Stand `48998d0`
  **ohne** 7N (Teile per `git archive` in einen leeren Ordner, `GLIMMER_ROOT` darauf). Der zusammengeführte Stand liefert genau
  diesen Abdruck; Uhr, Kalender, Tageswege und Feste sind außerdem weiter gleich dem Basis-Commit.

## Entscheidungen

- **Tageslänge** = Schritte je Spielminute. Die Simulation läuft weiter mit 20 Schritten je Sekunde; `ticksPerMinute = dayLength`
  (10, 14, 20), `dayTicks = 1200 · dayLength`. Bewegung je Schritt bleibt gleich, Wachstum zählt Spieltage, Tageswege und Feste
  folgen der Spieluhr. Bei 14 sind alle Formeln wörtlich die alten.
- **Ablage:** `records.world.info.dayLength`, nur geschrieben, wenn ≠ 14. Ältere Welten und alle Musterwelten haben keinen Wert
  und gelten als 14; eine neue 14er-Welt ist Byte für Byte wie bisher. Damit braucht es weder Migration noch Versionssprung.
- **Später nicht änderbar.** Datensätze halten Schritte (`rest.tick`, `field.tilled`, `crop.sown`, `villageTalk.tick` …) und der
  Spieltag folgt aus dem Schritt. Ein Wechsel ließe den Kalender springen (Schritt 100 000 ist bei 14 Tag 6, bei 10 Tag 9, bei
  20 Tag 5), Feste und Bestellungen fielen aus, vergangene Ruhezeiten würden neu gedeutet. Erweiterbar wäre es rückwärtsverträglich
  über einen Startschritt des neuen Takts im selben Datensatz.
- **Tageswege bei 10 Minuten:** Die Bewohner gehen weiter `TICKS_PER_CELL = 10` Schritte je Zelle. Bei kurzer Spielminute wartet
  der Rückweg vom Markt, bis der Hinweg angekommen ist (`back = lunch + max(34 · perMinute, Weg · 10 + 4 · perMinute)`); die
  Weiche greift nur unter 14, die 14er-Wege sind unverändert (Fingerabdruck gleich).
- **Anrede:** Texte tragen Platzhalter `{mit Namen|ohne Namen}`; `@` ist die angesprochene Spielerin, `&` die Partnerin. Eine
  Klammer gilt nur, wenn jeder darin genannte Name da ist (`@` die Angesprochene, `&` die Partnerin); sonst die zweite Fassung. Datensätze (`villageTalk`) halten den rohen Text, gefüllt wird bei der Anzeige – so sieht jedes Gerät die eigene Anrede
  und ein späterer Namenswechsel greift sofort.
- **Kleiderschrank:** Grundteile frei (`BASE_COUNT`: 5 Oberteile, 12 Farben, Zubehör „ohne“). Neue Stücke sind Gegenstände
  `item.wear.<id>` aus Laden oder Webstuhl; das erste Anziehen (`look.set`) nimmt das Stück aus dem Inventar und schreibt
  `wardrobe.main = { open: [...] }` für beide. Andenken folgen allein aus `records.story` (kein eigener Datensatz, auch ältere
  Welten bekommen sie). Was eine Figur schon trägt, bleibt im Editor wählbar; die Regel prüft gegen die Welt.

## Geänderte und neue Dateien

Teilepfad der App: `assets/js/os/store/apps/glimmer/`

| Datei | Inhalt |
|---|---|
| `sim/clock.js` | Tageslänge (`DAY_LENGTHS`, `DEFAULT_DAY_LENGTH`, `timeOf`/`tickAt` mit `dayLength`, `dayLengthOf`, `clockFor`, `applyDayLength`); `dayOf`, Morgenenergie und `rest.start` mit der Tageslänge des Stands; `look.set` mit Kleiderschrank |
| `sim/village.js` | Tageswege und Feste mit `clockFor(dayLengthOf(records))`; `createVillage({ …, dayLength })`; `playerNames`; `villageConversation` füllt Anrede |
| `content/looks.js` | `name`, `extra` im Aussehen, `cleanName`, `nameOf`, `NAME_MAX`; neue Oberteile, Farben, Zubehör; Kleiderschrank (`WARDROBE`, `lockKey`, `pieceOf`, `pieceOfItem`, `keepsakesOf`, `openKeys`, `lockedKeys`, `wardrobeState`, `openRecord`) |
| `content/people/index.js` | `ADDRESS`, `addressText`; Anrede in Begrüßung, vertrautem Satz, Aufträgen, Gaben |
| `content/people/folgejahr.js` | Anrede in Festzeilen und Nebengeschichten |
| `content/recipes.js` | ein 7N-Block am Dateiende (Waren, Webstuhl-Rezepte, Ladenangebote), eingehängt mit je einer Zeile `...wearGoods()`, `...wearRecipes()`, `...wearOffers('rosweth' | 'fabius')` |
| `render/actors.js` | Zeichnung der neuen Oberteile (`topParts`) und des Zubehörs (`extraParts`) |
| `ui/avatar.js` | Namensfeld, Zubehör-Gruppe, gesperrte Knöpfe mit Schloss und Herkunft, Stücke im Gepäck; `mountNameTag`, `screenOf`; `randomLook(rand, allowed)` |
| `ui/start.js` | Wahl der Tageslänge beim Anlegen, `onNew(name, { dayLength })`, Weltliste zeigt abweichende Länge |
| `ui/village.js` | Anrede ohne Platzhalter, Kleidung im Laden mit Hinweis (`data-wear`) |
| neu `plan/glimmertal/tests/unit/7n.test.mjs` | 16 Prüfungen |
| neu `plan/glimmertal/tests/fixtures/uhr-vergleich.mjs`, `uhr-vergleich-basis.json`, `uhr-vergleich-int.json` | Uhrvergleich (Basis vor der ersten Änderung, Integrationsstand ohne 7N) |
| neu `plan/glimmertal/tests/browser/7n.mjs`, `pages/7n.html` | Browserprüfung mit eigener Testseite |

`render/figure.js` brauchte keine Änderung (zeichnet über `actors.js`).

## Signaturen und Datensätze

```
sim/clock.js
  DAY_LENGTHS = [10, 14, 20] · DEFAULT_DAY_LENGTH = 14
  timeOf(tick, dayLength = 14) · tickAt(day, hour, min = 0, dayLength = 14)
  dayLengthOf(stateOderRecords) → 10 | 14 | 20        (records.world.info.dayLength, sonst 14)
  clockFor(dayLength) → { dayLength, ticksPerMinute, dayTicks, timeOf(tick), tickAt(d, h, m), minuteAt(tick, part = 0) }
  applyDayLength(checkpoint, dayLength) → checkpoint  (schreibt world.info.dayLength außer bei 14; sonst RangeError)
sim/village.js
  createVillage({ world, places, records, dayLength = null })   dayLength null: aus records, sonst 14
  villageFestival(tick, records, dayLength = dayLengthOf(records))
  playerNames(state, actorId) → { self, other }
  villageConversation(state, id, actorId)   text, gift.text, quest.text/done, side.text, side.step.text gefüllt
content/people/index.js
  addressText(text, { self = '', other = '' } = {}) → string · ADDRESS (RegExp)
content/looks.js
  Look = { body, skin, hair, hairColor, eyes, top, topColor, bottomColor, extra?, name? }
  NAME_MAX = 16 · cleanName(value) → string (NFC, Leerraum zusammengefasst; LookError bad_name | name_too_long | name_chars)
  nameOf(look) → string · LOOK_OPTIONAL = ['extra', 'name']
  BASE_COUNT · lockKey(field, value) → 'top.weste' | 'topColor.12' | 'extra.strohhut' | null
  WARDROBE: [{ id, name, kind, unlocks, item?, source: { kind: 'shop'|'loom'|'chapter', … }, hint }]
  pieceOf(key) · pieceOfItem(itemId) · keepsakesOf(records) · openKeys(records) → Set
  lockedKeys(look, records) → [key] · wardrobeState(key, records, inventory) → 'free'|'open'|'carried'|'locked'
  openRecord(records, keys) → { collection: 'wardrobe', id: 'main', value: { open: [...] } }
ui/avatar.js
  mountAvatar(root, { look, slot, figure, onSave, onCancel, records, inventory })
  mountNameTag(root) → { set(name, [x, y] | null), dispose }
  screenOf(view, point, width, height) → [x, y] | null
ui/start.js
  mountStart(root, { …, onNew(name, { dayLength }) })   Weltlisteneintrag darf dayLength tragen
```

Datensätze:
- `records.world.info.dayLength` (10 oder 20; fehlt bei 14).
- `records.look[actorId].name` (wahlfrei, 1–16 Zeichen), `records.look[actorId].extra` (wahlfrei, fehlt bei „ohne“).
- `records.wardrobe.main = { open: ['top.weste', 'topColor.15', 'bottomColor.15', …] }` (sortiert).
- Gegenstände `item.wear.weste|strohhut|glimmerblau|strickjacke|mantel|kittel|halstuch|sonnengelb|ruebenrot|kohlgruen`
  (Art `material`, ohne Verkaufspreis); Rezepte `recipe.wear.*` am Webstuhl (`loom`).
- Neue Grund von `look.set`: `locked`.

Kleidung: Laden Fabius Weste (240) und Glimmerblau (180), Rosweth Strohhut (90). Webstuhl Strickjacke (3 Wolle), Mantel
(3 Stoff), Kittel (2 Stoff), Halstuch (1 Stoff), Sonnengelb/Rübenrot/Kohlgrün (1 Stoff + 2 Sonnenblumen/Rüben/Grünkohl).
Andenken: Prolog Fliegerbrille, Altwald Blattkranz, Spiegelsee Muschelkette, Kammgebirge Grubenlampe, Dämmermoor Moorlicht,
Finale (Schritt `abspann`) Glimmerumhang, Folgejahr Festtracht.

## Für die Integration (play.js, session.js, state.js, content/catalog.js)

1. **Tageslänge in der Weltvorlage** (`session.js`): `mountStart` meldet `onNew(name, { dayLength })`. In `session.js`
   `onNew: features.open ? (name, opts) => createWorld(name, opts) : null` und in `createWorld(name, { dayLength } = {})`
   ```js
   const checkpoint = applyDayLength(newWorld({ generator: WORLD.storyGenerator, bounds: WORLD.bounds, ...storyWorld(), name, looks: DEFAULT_LOOKS }),
     dayLength ?? DEFAULT_DAY_LENGTH);   // applyDayLength, DEFAULT_DAY_LENGTH aus sim/clock.js
   ```
   Kapitel-, Baumeister- und Prüfwelten bleiben ohne Aufruf bei 14. Wahlweise für die Weltliste: `library.list()` legt
   `dayLength: dayLengthOf(state)` in den Eintrag, dann zeigt `mountStart` „Spieltag: 10 Minuten“ (ohne Wert nichts).
2. **Zeitschritt der Partie** (`play.js`): überall die Uhr der Welt statt der Konstanten verwenden:
   `const clock = clockFor(dayLengthOf(rec));` dann
   `today = () => clock.timeOf(lastTick).day`, Himmel `const minute = clock.minuteAt(lastTick, part)` (ersetzt
   `DAY_START + ((lastTick % DAY_TICKS) + part) / TICKS_PER_MINUTE`), `const t = clock.timeOf(lastTick)` für HUD-Uhr, Zusammenfassung
   und `debug.day/date/time`. Den `village` mit `createVillage({ world, places, records: rec })` anlegen (liest die Länge selbst)
   oder `dayLength` mitgeben. Sim-Regeln, Systeme und Speicher brauchen nichts: sie lesen die Länge aus `state.records`.
3. **`content/catalog.js`** `worldStart({ tick = 0, … })` rechnet `timeOf(tick)` mit 14. Für einen Start jenseits von Tick 0 die
   Länge mitgeben: `worldStart({ tick, dayLength })` → `timeOf(tick, dayLength)`. Bei Tick < 12 000 ist es für alle Längen Tag 1,
   heute also ohne Wirkung.
4. **Name über der Figur der Partnerin** (`play.js`, je Bild):
   `const tag = mountNameTag(el);` einmal beim Aufbau, `tag.dispose()` beim Abbau. Je Bild
   `tag.set(nameOf(rec.look[otherId]), screenOf(view, [p[0], p[1] + 2.2, p[2]], el.clientWidth, el.clientHeight))` mit
   `view` = Kamera wie `renderer` (`{ eye, yaw, pitch, fovY }`) und `p` = Fußpunkt der Partnerin; `set(name, null)` blendet aus
   (etwa hinter einer Wand, im Editor oder im Fotomodus).
5. **Figuren-Editor** (`play.js` `openAvatar`): `mountAvatar(el, { …, records: plain(rec), inventory: plain(inventory()) })`
   – sonst zeigt der Editor alles Neue als gesperrt (bleibt aber gültig). `look.set` mit `reject: 'locked'` braucht einen
   Meldungstext, Vorschlag: „Dieses Stück habt ihr noch nicht.“ (`reasonText` in `ui/hud.js` gehört 6U).
6. **Andenken beim Kapitelabschluss:** kein Anschluss nötig, sie folgen aus `records.story[kapitel]`. Wer eine Meldung möchte:
   `keepsakesOf(vorher)` und `keepsakesOf(nachher)` vergleichen und den Namen des neuen Stücks zeigen.
7. **Namen lesen (Abspann, Tagebuch 6U):** `nameOf(records.look[actorId])` aus `content/looks.js` (leer ohne Namen) oder
   `playerNames(state, actorId) → { self, other }` aus `sim/village.js`. Abspann (`play.js` `creditsFor`): die Partie liest die
   Namen aus `rec.look`, dem bestätigten Datensatz beider Geräte:
   ```js
   creditsData({ …, names: Object.fromEntries(Object.keys(rec.look).map((id) => [id, nameOf(rec.look[id])])) })
   ```
   (leere Namen fallen in `creditsData` ohnehin auf „Du“ / „Die andere“ zurück). Zeigt das Tagebuch oder das HUD Texte aus `villageTalk` oder dem
   Folgejahr, dann über `addressText(text, playerNames(state, actorId))`.
8. **`state.js` / Codec:** nichts zwingend. Wahlweise prüft der Codec `world.info.dayLength ∈ DAY_LENGTHS`.
9. **Store-Katalog / versions.js:** keine neue Datei, kein neues Modul; nur geänderte Teile.

## Prüfungen

Umgebung: macOS, Node (eingebaut `node:test`), Chromium aus Playwright (`tests/node_modules`), ohne Fenster, stumm.

- `node --test plan/glimmertal/tests/unit/` → **650 Prüfungen, 650 bestanden, 0 fehlgeschlagen** (Stand nach dem Zusammenführen mit `glimmer/int`).
  Ein Lauf davor hatte einen Ausreißer in der Zeitmessung `1w` (39,6 ms statt ≤ 30 ms bei Last 24 durch parallele Läufe); `1w` allein
  16 von 16, der Gesamtlauf danach ohne Fehler. Vor dem Zusammenführen: 573 von 573
  (Basis 557; neu 16 in `7n.test.mjs`; keine bestehende Prüfung geändert).
- Uhrvergleich: `snapshot()` und `snapshot({ dayLength: 14 })` gleich `uhr-vergleich-basis.json` (Teil von 7n.test.mjs).
- `7n.test.mjs` im Einzelnen: Basisvergleich bei 14; Uhr bei 10 und 20 (Schritte je Tag 12 000 / 24 000, Kalenderwechsel genau
  bei `dayTicks`, `tickAt`/`timeOf` umkehrbar); Tageslänge im Spielstand und durch den Codec; `Hofpaar` mit 10 und 20 einen
  ganzen Tag Schritt für Schritt (Uhr von Gastgeberin und Gast gleich, Tageswechsel, Schlaf, Rollenwechsel); Tageswege bei 10
  und 20 erreichen Markt und Haus; Name (Länge, Zeichen, Bereinigung); Name über `look.set` auf beiden Geräten, nach
  Gastgeberwechsel und aus der Datei; jeder Anredetext mit beiden, einem und keinem Namen (wohlgeformt, Anzahl geprüft);
  `villageConversation`; Kleiderschrank-Tabellen; neue Teile zeichnen sich unterscheidbar; gesperrt abgelehnt, nach Kauf,
  Weben und Kapitelabschluss angenommen, für beide offen; Andenken ohne `wardrobe`; alle Musterwelten laden unverändert mit
  Tageslänge 14 und ohne gesperrte Teile.
- Browser: `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8032 GLIMMER_PLAYWRIGHT=…/tests/node_modules/playwright python3
  plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7n.mjs` → **49 bestanden, 0 fehlgeschlagen, Konsole ohne Unerwartetes** (Ausgabe in `ausgabe.txt`).
  Server: `python3 -m http.server 8032 --bind 127.0.0.1 --directory <Arbeitskopie>`.

Bildschirmfotos in diesem Ordner:
- `a1-editor-gesperrt.jpg` Editor mit Namensfeld, gesperrte Oberteile mit Schloss, Hinweis „Strickjacke ist noch nicht freigeschaltet. Webstuhl: 3 Wolle.“
- `a1-name-ungueltig.jpg` ungültiger Name, Speichern gesperrt · `a1-editor-weste.jpg` Name „Lena“, Weste aus dem Gepäck, Herkunftslisten
- `a5-dorf-anrede.jpg` Pim mit Anrede („Lena! …“, „Habt ihr zwei Möhren, Lena und Tom?“) · `a5-dorf-ohne-namen.jpg` dieselben Texte ohne Namen
- `a5-laden-kleidung.jpg` Fabius' Laden mit Weste und Glimmerblau · `a6-start-tageslaenge.jpg` Startmenü mit Wahl 10/14/20 und Weltliste
- `a7-namensschild.jpg` Namensschild über der Partnerin · `a8-neue-kleidung.jpg` alle 13 neuen Oberteile und Zubehörteile
- `b1-touch-gesperrt.jpg`, `b1-touch-name.jpg`, `b2-touch-dorf.jpg`, `b3-touch-tageslaenge.jpg` dasselbe bei 390 × 844 mit Touch

## Abweichungen

- `content/recipes.js`: außer dem 7N-Block am Ende je eine Zeile in `GOODS`, `RECIPES` und den Angebotslisten von Fabius und
  Rosweth (Einhängen der Block-Funktionen). Ohne diese Zeilen wären die Waren nicht in den eingefrorenen Tabellen.
- Kleidungswaren haben keinen Verkaufspreis: Prüfung 2k („Weiterverarbeitung lohnt“) verlangt sonst, dass Webstuhl-Ergebnisse
  mehr wert sind als ihr Stoff, und Kleidung soll ohnehin nicht als Handelsware dienen.
- `ui/avatar.js` rechnet die Kamerarichtung in `screenOf` selbst (zwei Zeilen wie `render/camera.js`), weil `ui/` nach 1U nicht
  aus `render/` importieren darf.
- Andenken ohne eigenen Datensatz (aus `story` abgeleitet) – so brauchen Kapitelabschluss und ältere Welten keinen Anschluss.

## Offen und nicht geprüft

- Nicht im echten Spiel geprüft: alles, was `play.js`/`session.js` anschließen müssen (Tageslänge im Zeitschritt der Partie,
  Himmel und HUD-Uhr bei 10/20, Namensschild über der echten Partnerin im 3D-Bild, Editor mit echten Datensätzen, neue Welt mit
  gewählter Länge). Die Browserprüfung nutzt eine eigene Testseite mit den echten Modulen.
- Kein Zwei-Browser-Lauf; beide Geräte sind in Node mit `Hofpaar` geprüft.
- Am Handy steht der Hinweis nach dem Antippen eines gesperrten Stücks oben neben der Vorschau, also nicht im Blick; die Herkunft
  steht aber unter jeder Gruppe ([data-locks]). Kleine Verbesserung für später.
- Prüfskript: gesperrte Knöpfe tragen `aria-disabled`, Playwright klickt sie deshalb nur mit `force` (ein Mensch kann sie antippen).
- Meldungstext für `locked` fehlt im HUD (6U/Integration).
- Anschluss der Namen an `creditsData` nicht geprüft (play.js gehört der Integration).
