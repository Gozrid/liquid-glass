# 2U · Bedienung des Hofs · Bericht

Lauf 2026-12-02-01 · Branch `glimmer/2u` · Basis `07f567d` (Glimmertal Phase 2: Korrekturen aus dem Prüftor der Hofprobe) · Vertrag [technik.md](../../../technik.md) 11.8 · Server `http://127.0.0.1:8008` aus der eigenen Arbeitskopie · Node 26.13.1, Playwright aus `plan/glimmertal/tests/node_modules`.

## Dateien

| Datei | `parts`-Pfad | |
| --- | --- | --- |
| `assets/js/os/store/apps/glimmer/ui/hud.js` | `glimmer/ui/hud.js` | geändert: neue Anzeigen, Meldungen, Essen und Gruppen im Inventar, reine Hilfen |
| `assets/js/os/store/apps/glimmer/ui/panels.js` | `glimmer/ui/panels.js` | **neu**: Tafeln Herstellen, Fass, Versandkiste |
| `plan/glimmertal/tests/unit/2u.test.mjs` | – | neu, 11 Prüfungen |
| `plan/glimmertal/tests/browser/2u.mjs`, `browser/pages/2u.html` | – | neu, 154 Prüfungen |

`ui/input.js` und `ui/avatar.js` sind unverändert. Neue Auslöser gibt es nicht.

## Tatsächliche Signaturen

```text
mountHud(root, { blocks, onSlot?, onWake?, items? })            Zusatz: onWake, items (Vorgabe itemDef)
  setEnergy({ value, max } | Zahl | null)     [data-glim-energy] data-value, data-max, data-low ('true' unter LOW_ENERGY = 20)
  setCoins(n | null)                          [data-glim-coins] data-value, Anzeige „1.240“
  setDate({ season, dayOfSeason, year, weather } | null)   [data-glim-date] data-season, data-day, data-year, data-weather
                                              „3. Frühling, Jahr 1“ + Wetterzeichen + Name, neben der Uhr; die Uhr zeigt dann kein „Tag n“
  setHint({ text, control: 'use'|'break'|'place' } | null)  [data-glim-hint] data-control, data-text; „Q Gießen“ (Computer),
                                              „(◯) Benutzen Gießen“ (Touch); ersetzt die Zielanzeige solange gesetzt
  showSummary({ day, date, weather, earned, sold: [{ itemId, n }], energy, note? } | null) → close()
                                              [data-glim-ui][data-view="summary"][data-glim-summary] data-day, data-earned,
                                              data-energy, data-weather, data-note; energy Zahl oder { value, max };
                                              note: 'late' | 'awake' | 'exhausted' (SUMMARY_NOTES) oder eigener Satz;
                                              schließt nach SUMMARY_TIME = 12000 ms, auf Klick/Tipp oder jede Taste (verbraucht)
  setRest({ self, other } | null)             [data-glim-rest] data-self, data-other; self: abgedunkelte Fläche „Gute Nacht“,
                                              „Du: liegt“, „Die andere: liegt / noch wach“, Knopf [data-glim-ui] data-act="wake" → onWake();
                                              fängt keine Tasten, lässt Berührungen durch. Nur other: Hinweis „Die andere liegt schon im Bett“.
  Alle set… dürfen je Bild gerufen werden: gleiche Werte ändern nichts am DOM (geprüft).
mountInventory(root, { blocks, onBar, onClose, onUse?, items? })   Zusatz: onUse(itemId) über „Essen“ (data-act="use", data-item)
                                              bei gewähltem Gericht ('food'), mit „+n Energie“; Gegenstände nach Art gruppiert
                                              (Überschriften .glim-inv-group ab zwei Gruppen)
reasonText   zusätzlich: too_early, no_energy, no_tool, no_water, not_needed, not_ripe, wrong_season, not_ready, no_room,
             no_station, unknown_recipe, no_coins, not_for_sale, full (angehängt in dieser Reihenfolge)
Reine Exporte (hud.js): SEASON_NAME, WEATHER_NAME, ICONS, dateText, LOW_ENERGY, energyView, HINT_NAME, hintKey, SUMMARY_NOTES,
  noteText, SUMMARY_TIME, thingDef(blocks, id, items?), ITEM_GROUPS, groupIds, arrowFocus (jetzt exportiert)

mountPanels(root, { blocks, onAct(kind, payload), onClose?, items? }) → { openCraft, openCrate, update, close, isOpen, dispose }
  openCraft({ station: { id, name, pos } | null, recipes, inventory, job?: { recipeId, ready, today } })
  openCrate({ pos, inventory, shipping, delivery, order, catalog, coins })   shipping/delivery/order: { items } oder Zuordnung
  update(teilweise Daten)      Auswahl, Anzahl (an die neue Grenze gerückt) und Bereich bleiben; Weggefallenes wird abgewählt
  Wurzel [data-glim-ui][data-view="craft"|"crate"] data-open, data-tab ('sell'|'order'|'collect'), data-sel ('<bereich>:<id>'), data-count
  Bedienelemente data-act: recipe · item (data-area sell|crate|order) · tab · less · more · max · make · start · collect · put ·
                           take · order · pickup · close · done
  onAct genau einmal je Betätigung: 'craft.make' { recipeId, pos? (nur an einer Station), count } · 'craft.start' { pos, recipeId }
    · 'craft.collect' { pos } · 'ship.put' / 'ship.take' / 'order.place' { pos, itemId, count } · 'order.collect' { pos }
Reine Exporte (panels.js): COUNT_MAX = 20, itemsOf, recipeCheck, jobState, shipValue, listText, daysText, coinsText
```

Verhalten der Tafeln: Rezepte zeigen Zutaten „vorhanden/gebraucht“ und das Ergebnis; gesperrte bleiben wählbar (gestrichelt, grau) und sagen „Es fehlen noch …“. Anzahl 1 … min(20, was die Zutaten hergeben). Rezepte mit `days` haben keine Anzahl und „Ansetzen“; läuft schon ein Auftrag, ist Ansetzen gesperrt mit Grund. Der Auftrag zeigt „Noch n Tage“ bzw. „Fertig: …“ und „Entnehmen“. Kiste: mit Lieferung öffnet „Abholen“ (Zähler am Reiter), sonst „Verkaufen“; Verkaufen listet nur Gegenstände mit `sell`, „In der Kiste“ mit Erlös je Ware und erwartetem Gesamterlös; Bestellen listet nur Katalogkennungen mit `buy`, zu Teures erkennbar, Anzahl höchstens min(20, leistbar). Esc, „Fertig“, × und Tipp neben die Tafel schließen mit `onClose`. Tasten: Pfeile, `+`/`−`, Tab, Eingabe; keine Taste erreicht die Spielfläche, solange die Tafel offen ist.

## Aufrufe und Ergebnisse

Alle aus der Arbeitskopie, Browserläufe mit `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8008 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright`, nacheinander.

| Aufruf | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/2u.test.mjs` | 11 / 11 |
| `node --test plan/glimmertal/tests/unit/` | 300 Prüfungen, 299 bestanden, 1 erwarteter Fehlschlag (siehe unten) |
| `node plan/glimmertal/tests/browser/2u.mjs` | 154 / 154, Konsole ohne Unerwartetes ([protokoll.txt](protokoll.txt), 39 Bildschirmfotos hier) |
| `node plan/glimmertal/tests/browser/1u.mjs` | 130 / 130 (Lauf gelöscht) |
| `node plan/glimmertal/tests/browser/1k-u.mjs` | 104 / 104 (Lauf gelöscht) |
| `node plan/glimmertal/tests/browser/0b-u.mjs` | 75 / 75 (zusätzlich, weil Meldung und Inventar sich geändert haben; Lauf gelöscht) |

**Erwarteter Fehlschlag:** `unit/0a.test.mjs` „parts nennt genau die ausgelieferten Dateien“: `glimmer/ui/panels.js` fehlt in `parts` von `catalog/spiele.js`. Die Datei gehört I (11.1: „I trägt sie in den Baum ein“), deshalb nicht geändert.

Ersatz für fehlende Nachbarn: `pages/2u.html` reicht über die neue Option `items` Gegenstände mit `sell`, `buy`, `energy` (Kennungen aus 11.3, Waren von K erfunden: `item.flour`, `item.food.*`) und Rezepte und Katalog als Daten. Die Unit-Prüfung nimmt `calendarOf` aus `sim/clock.js` und die Gründe aus `sim/actions.js` des Basis-Commits.

## Sichtprüfung

Ich habe die Fotos selbst angesehen. Die Tafeln greifen das Inventar auf (dunkles Blau-Grün mit warmem Licht oben, Gold für die Hauptaktion, abgerundete Flächen) und wirken aufgeräumt. Bei 390 × 844 rollt die Liste, Auswahl und „Fertig“ bleiben stehen. Die Ruhe-Fläche dunkelt die Szene ab, Uhr, Energie und Leiste bleiben lesbar. Die Morgenkarte ist kurz und freundlich. Energie unter 20 ist rot und pulsiert sanft (ohne Bewegung bei `prefers-reduced-motion`).

## Abweichungen und Ergänzungen zum Vertrag (alle rückwärtsverträglich)

1. **Optionen `items` (mountHud, mountInventory, mountPanels):** Nachschlagen der Gegenstände, Vorgabe `itemDef`. Nötig, damit die Prüfungen Preise und Energie zeigen können, solange F und K fehlen. Ohne Angabe gilt wie vertraglich `itemDef`/`slotDef`.
2. **`onWake` in mountHud:** Der Vertrag nennt „Aufstehen“, aber keinen Rückruf. Die Sitzung sendet damit `rest.stop`.
3. **`showSummary` liefert `close()`, `showSummary(null)` schließt.** `energy` nimmt Zahl oder `{ value, max }`. `note` nimmt drei Kennungen oder freien Text.
4. **`setRest({ self: false, other: true })`** zeigt statt der Fläche einen kleinen Hinweis bei der Uhr.
5. **`nothing_there`** heißt jetzt „Da ist nichts.“ (bisher „Da ist nichts zum Abbauen.“), weil der Grund seit 11.3/11.5 auch für Bett, Kiste, Trog, Tier und Lieferung steht. Keine bestehende Prüfung hing am alten Text.
6. **Meldung (`.glim-hud-status`) auf schmalen Flächen:** unter 900 px rechts oben (bei Touch unter dem Menü), unter 600 px in der rechten Hälfte über dem Fadenkreuz. Sonst überdeckte sie bei 820 und 390 px Breite Datum und Energie. Bei 390 px ist sie während der Ruhe ausgeblendet (dort steht die Karte). Ab 900 px unverändert oben mittig.
7. **Inventar:** Absatz, Liste und Leiste liegen in einem rollenden Bereich `.glim-inv-scroll`, Kopf und Fuß bleiben stehen (sonst rollte „Essen“ aus dem Bild). Unter 520 px Breite zeigt die Leiste zwei Reihen (5 + 4), damit jeder Platz ≥ 44 px bleibt. Namen brechen um, statt abgeschnitten zu werden.
8. **Bestellen** ist auf 20 Stück je Auftrag begrenzt (wie Herstellen). Verkaufen und Zurücknehmen gehen bis zur ganzen vorhandenen Menge („Alle n“).

## Offene Punkte für die Integration

- `catalog/spiele.js`: `'glimmer/ui/panels.js'` in `parts` aufnehmen (macht `0a.test.mjs` grün).
- `play.js`:
  - `mountHud(el, { blocks, onSlot, onWake: () => request('rest.stop', {}) })`
  - je Bild: `setEnergy(energyOf(state, actorId))`, `setCoins(records.purse?.main?.coins ?? null)`, `setDate({ ...calendarOf(day), weather: weatherOf(seed, day) })`, `setRest({ self: !!rest[actorId], other: !!rest[andere] })`, `setHint(…)` aus derselben Entscheidung wie Q (11.11), z. B. `{ text: 'Gießen', control: 'use' }`, sonst `null`.
  - morgens `showSummary({ day, date: calendarOf(day), weather, earned: ledger.earned, sold: Object.entries(ledger.sold).map(([itemId, n]) => ({ itemId, n })), energy: energyOf(…), note })`. `daySystem` speichert den Grund nicht. Vorschlag: `note` aus dem Morgenwert ableiten: 90 → `'late'`, 60 → `'awake'`, höchstens 50 → `'exhausted'`.
  - `mountPanels(el, { blocks, onAct: (kind, payload) => request(kind, payload), onClose })`. In `closeViews`/`viewOpen` aufnehmen und vor `openCraft`/`openCrate` wie beim Inventar `calm()` rufen (Zeiger freigeben). Nach jeder bestätigten Revision `update({ inventory, shipping, delivery, order, coins, job })`. `job` aus `records.station[pos]`: `{ recipeId, ready, today: dayOf(state) }`.
  - `mountInventory(…, { onUse: (itemId) => request('food.eat', { itemId }) })`
- Die Tafeln senden Aktionen ohne eigene Sperre. Ein Doppelklick ergibt zwei Aktionen, die Simulation entscheidet.

## Nicht geprüft

- Zusammenspiel mit der echten Partie (`play.js`, Store, zwei Profile), den echten Tabellen von F und K und `weatherOf`. Das gehört zu 2I.
- Echte Geräte, Safari/WebKit und Bildschirmleser. Geprüft ist nur Chromium kopflos mit nachgebildetem Touch (CDP und `touchscreen.tap`).
- Handy quer (844 × 390) nur über die Wiederholung von `1k-u.mjs` (Meldung und Schrittanzeige), nicht mit den neuen Tafeln.
- Beobachtung außerhalb meines Auftrags (bestehend seit 1U): Bei 390 × 844 liegt der blasse Steuerknüppel in Ruhelage halb über der Fläche „Geste“. Er ist keine Fläche und springt beim Berühren unter den Finger.
