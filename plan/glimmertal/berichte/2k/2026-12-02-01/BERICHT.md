# 2K · Herstellen und Verkaufen · Lauf 2026-12-02-01

**Paket:** 2K (Rolle K, Handwerk und Handel) · **Basis:** Branch `glimmer/2k` bei `07f567d` (Glimmertal Phase 2: Korrekturen aus dem Prüftor der Hofprobe übernehmen) · **Ergebnis:** technik.md 11.5 liegt vollständig vor: `GOODS`, `STATIONS`, `RECIPES`, `recipesAt`, `CATALOG`, `craftRules`, `tradeRules`, `tradeSystem`. Eigene Prüfungen 23 von 23. Alle reinen Prüfungen 311 von 312, es fehlt nur die erwartete `parts`-Prüfung aus `0a` (zwei neue Dateien, siehe offene Punkte).

## Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/content/recipes.js` | **geändert.** `TIERS`, `TOOLS`, `toolOf` unverändert. `GOODS` um 4 Materialien und 16 Gerichte ergänzt (am Ende). Neu: `STATIONS`, `stationOf`, `stationBlock`, `RECIPES` (45), `recipeOf`, `recipesAt`, `CATALOG` (21) |
| `assets/js/os/store/apps/glimmer/sim/crafting.js` | **neu.** `craftRules`, `SHARED_WINDOW`, `SHARED_DISTANCE`, `SHARED_BONUS`, `MAX_COUNT` |
| `assets/js/os/store/apps/glimmer/sim/trade.js` | **neu.** `tradeRules`, `tradeSystem`, `MAX_COUNT`, `CRATE` |
| `plan/glimmertal/tests/unit/2k.test.mjs` | **neu.** Prüftor 2K |
| `plan/glimmertal/berichte/2k/2026-12-02-01/` | dieser Bericht, `2k-protokoll.txt`, `unit-protokoll.txt` |

**Neue `parts` (relativ zu `store/apps/`):** `glimmer/sim/crafting.js`, `glimmer/sim/trade.js`.

Importe: `content/recipes.js` hat keine Importe (wie bisher, `content/items.js` importiert es). `sim/crafting.js` liest `./actions.js` (`checkTarget`, `hasFields`, `isCell`), `./inventory.js`, `./clock.js` (`dayOf`, `energyOf`, `restore`), `../content/recipes.js`, `../content/items.js` (`itemDef`). `sim/trade.js` liest `./actions.js`, `./inventory.js`, `../content/recipes.js` (`CATALOG`), `../content/items.js` (`itemDef`). Kein Importkreis.

## Signaturen und Datensätze

```text
content/recipes.js
  GOODS     [ItemDef…]  8 Werkzeuge (Basis I) · item.ingot.copper, item.ingot.iron, item.cloth, item.flour ('material', sell)
                        · 16 Gerichte item.food.<n> ('food', energy 15…60, sell)
  STATIONS  { 'block.workbench': { id: 'workbench', name: 'Werkbank' }, oven 'Ofen', stove 'Kochherd', forge 'Schmiede',
              loom 'Webstuhl', barrel 'Fass' }                    Name wie der Block
  stationOf(blockId) → Station oder null · stationBlock(stationId) → blockId oder null        Zusatz
  RECIPES   [{ id: 'recipe.<n>', name, station: Stations-ID oder null, in, out, days? }…]   45, eingefroren
  recipeOf(id) → Rezept oder null                                                              Zusatz
  recipesAt(stationId oder null) → [Recipe…]   Tabellenreihenfolge, unbekannte Station: []
  CATALOG   [item.seed.<16 Pflanzen aus 11.3>…, 'item.feed', item.animal.chicken|goat|cow|sheep]

sim/crafting.js   craftRules = { 'craft.make', 'craft.start', 'craft.collect', 'food.eat' }   eingefroren
sim/trade.js      tradeRules = { 'ship.put', 'ship.take', 'order.place', 'order.collect' }  eingefroren
                  tradeSystem = { id: 'trade', run(ctx) → { records } oder null }           eingefroren

records.station['x,y,z'] = { pos, recipeId, ready: Tag }
records.meal[actorId]    = { tick, day, shared?: Tag }
records.purse.main = { coins } · shipping.main / order.main / delivery.main = { items } (leer: Datensatz entfällt)
records.ledger.main = { day, sold: { [itemId]: n }, earned } · records.tradeday.main = { day }
```

### Rezepte (45, davon 16 Gerichte)

| Station | Rezepte |
| --- | --- |
| von Hand | Holzplanken (1 Stamm → 4), **Werkbank** (4 Planken), Futter aus Weizen (1 → 2 `item.feed`), Futter aus Mais (1 → 2), Stroh (2 Weizen → `block.thatch`), *Frühlingssalat*, *Feldsalat mit Ei* |
| Werkbank | Mehl (2 Weizen), Bruchstein (1 Stein), Zaun, Tisch, Versandkiste, Futtertrog, Bett (3 Planken + Stoff), Bienenstock (4 Planken + 2 Stroh), Ofen (8 Bruchstein), Kochherd (6 Bruchstein + Kupferbarren), Schmiede (6 Bruchstein + 4 Ziegel), Webstuhl, Fass (6 Planken + Kupferbarren), Laterne (Kupferbarren + Glas) |
| Ofen | Kupferbarren (2 `block.ore_copper`), Eisenbarren (2 `block.ore_iron`), Ziegel (2 Erde), Dachziegel (3 Erde → 2), Glas (1 Sand), *Erdbeerkuchen*, *Maisbrot*, *Sonnenblumenbrot*, *Kürbisbrot*, *Lauchkuchen* |
| Kochherd | *Möhrensuppe*, *Kartoffelpuffer*, *Kräutertee*, *Tomatensuppe*, *Rübeneintopf*, *Grünkohl mit Kartoffeln*, *Honigmilch* |
| Schmiede | Kupferhacke (3 Kupferbarren + Planke), Kupferkanne (4), Eisenhacke (3 Eisenbarren + Planke), Eisenkanne (4) |
| Webstuhl | Stoff (2 Wolle) |
| Fass | *Sauerkraut* (2 Kohl, 3 Tage), *Ziegenkäse* (2 Ziegenmilch, 4 Tage) |

Gerichte (energy / sell): Möhrensuppe 20/60, Frühlingssalat 18/55, Kartoffelpuffer 30/85, Erdbeerkuchen 38/110, Kräutertee 15/50, Tomatensuppe 18/55, Maisbrot 36/105, Sonnenblumenbrot 44/135, Kürbisbrot 46/150, Rübeneintopf 40/115, Lauchkuchen 60/190, Sauerkraut 30/110, Grünkohl mit Kartoffeln 28/75, Feldsalat mit Ei 20/60, Honigmilch 32/95, Ziegenkäse 26/85. Material: Kupferbarren 30, Eisenbarren 55, Stoff 100, Mehl 30 (sell). Glimmer-Werkzeuge haben kein Rezept.

## Verhalten

Prüfreihenfolgen wie 11.5. `invalid` heißt: Nutzdaten kein schlichtes Objekt, Pflichtfeld fehlt, Feld zu viel, `pos` keine ganze Zelle, Kennung kein String, `count` außerhalb der Grenzen. „Heute“ ist `dayOf(ctx.state)`, bei `tradeSystem` `records.calendar.main.day`.

| Art | Prüfreihenfolge | Gruppe |
| --- | --- | --- |
| `craft.make { recipeId, pos?, count = 1 }` | `invalid` (count 1…20) · `unknown_recipe` (auch mit days) · `no_station` (pos fehlt, checkTarget, falscher Block) · `no_material` | `inventory` (in × count weg, out × count dazu, neue Posten `toBar`). Von Hand: pos wird übergangen |
| `craft.start { pos, recipeId }` | `invalid` · `unknown_recipe` (ohne days) · `no_station` · `occupied` · `no_material` | `inventory`, `station[pos] = { pos, recipeId, ready: heute + days }` |
| `craft.collect { pos }` | `invalid` · `no_station` (checkTarget oder kein Block aus `STATIONS`) · `nothing_there` (kein Auftrag oder Auftrag einer anderen Station) · `not_ready` (heute < ready) | `inventory` der Abholenden, `station[pos] = null` |
| `food.eat { itemId }` | `invalid` (keine Art `food` mit energy) · `no_material` · `full` | `energy` (restore), `inventory`, `meal`; gemeinsam zusätzlich `energy` und `meal` der anderen. Sortiert nach Sammlung, dann Figur |
| `ship.put { pos, itemId, count }` | `invalid` (count 1…999) · `out_of_bounds`, `out_of_reach` · `nothing_there` (kein `block.crate`) · `not_for_sale` (kein sell) · `no_material` | `inventory`, `shipping` |
| `ship.take { pos, itemId, count }` | … · `no_material` (nicht so oft in der Kiste) | `inventory` (`toBar`), `shipping` |
| `order.place { pos, itemId, count }` | … · `not_for_sale` (nicht in `CATALOG` oder ohne buy) · `no_coins` | `order`, `purse` |
| `order.collect { pos }` | … · `nothing_there` (keine Lieferung) | `delivery = null`, `inventory` (`toBar`) |

**Gemeinsames Essen:** Bonus 5 für beide, wenn die andere Figur vor höchstens 600 Schritten gegessen hat (`meal.tick`), höchstens 4 Blöcke entfernt steht (Fußpunkte) und keine der beiden heute schon `shared === heute` trägt. `shared` bleibt im eigenen Datensatz erhalten, bis es überschrieben wird.

**`tradeSystem`:** ohne `calendar.main` → `null`. Ohne `tradeday.main` → nur `tradeday = heute`. `tradeday ≥ heute` → `null`. Sonst eine Gruppe: `delivery` (Bestellung zu einer liegengebliebenen Lieferung dazu) und `order = null` (nur wenn bestellt), `ledger = { day: heute, sold, earned }` (immer, auch mit 0), `purse` (nur wenn earned > 0), `shipping` (nur wenn etwas verkauft, Rest ohne sell bleibt), `tradeday`. Übersprungene Tage ergeben eine Gruppe, der Erlös kommt genau einmal.

## Prüfungen

```text
GLIMMER_ROOT="$PWD" node --test plan/glimmertal/tests/unit/2k.test.mjs   → 23 von 23        (2k-protokoll.txt)
GLIMMER_ROOT="$PWD" node --test plan/glimmertal/tests/unit/              → 311 von 312      (unit-protokoll.txt)
  rot nur: 0a „Katalog: … parts nennt genau die ausgelieferten Dateien“ (fehlend: glimmer/sim/crafting.js, glimmer/sim/trade.js)
```

Vor der Lieferung: 289 von 289 am Basis-Commit. Keine bestehende Prüfung ist geändert.

**Ersatz für F.** F liefert Saat, Ernte, Tierprodukte, Futter und Tiere samt Preisen parallel. `2k.test.mjs` kopiert die App nach `os.tmpdir()` und legt dort vor `content/farm.js` eine Hülle: `export *` aus Fs Datei, `FARM_ITEMS` um fehlende Pflichtkennungen ergänzt (bestehende Einträge nur um fehlende Felder, Fs Werte gewinnen). Die Kopie wird am Ende gelöscht. So laufen die echten Regeln mit `itemDef` wie im Spiel, und nach Fs Lieferung prüft dieselbe Datei Fs echte Preise. Systeme gibt es am Basis-Commit noch nicht: Die Prüfung fragt `tradeSystem.run` und spielt das Ergebnis als Revision `sys.trade` ein, den Morgen als `setClock` plus Revision `sys.day` mit `calendar.main`.

Abgedeckt: Tabellen (Kennungen, Formen, Einfrieren, jede Zutat und jedes Ergebnis ist Pflichtkennung, Block oder Eintrag aus `GOODS`), Umfang aus 11.5, 16 Gerichte nur aus Ernte und Tierprodukten (Mehl aus Weizen), Energie steigt mit dem Wert der Zutaten (ab 25 % Wertunterschied), Weiterverarbeiten lohnt (Ergebnis mindestens so viel wert wie die Zutaten), Herstellbarkeit aller Rezepte aus Hof und Natur (ohne Eisenerz fehlen genau Eisenbarren, Eisenhacke, Eisenkanne), `CATALOG` mit buy. Jede Regel mit allen Ablehnungen in Vertragsreihenfolge, jedes der 45 Rezepte einmal (Fass über `craft.start` und `craft.collect` am Fertigtag), `count` und Leiste, Fass mit Wartezeit (Tag für Tag `not_ready`), gemeinsames Essen (einmal am Tag, Grenzen 600 Schritte und 4 Blöcke genau), Kiste füllen und leeren, zwei Bestellungen nacheinander und von beiden Figuren im selben Schritt (Geld nur nach Erfolg), Verkauf genau einmal (zweimal gefragt, drei und vier übersprungene Tage), Lieferung am nächsten Morgen und Abholen, ältere Welt ohne `tradeday`. Jede Folge mit Simulation wird auf einem Gastgerät und rein mit `applyDeltas` nachgespielt: gleicher Stand.

**Nicht geprüft:** Browser (für K ist keine Browserprüfung vorgesehen, deshalb lief kein Testserver auf 8005), das Zusammenspiel mit den echten `daySystem`, `farmSystem` und Systemen in `step` (S), Fs echte Preise (Ersatz), Tafeln (U), Klang (T).

## Entscheidungen im Rahmen des Vertrags

- **Zusätzliche Exporte** (rückwärtsverträglich): `stationOf`, `stationBlock`, `recipeOf` in `content/recipes.js`, Konstanten in den Regeldateien. U und I können damit Station und Rezepte zu einem Block finden.
- **Grenzen für Mengen:** `craft.make` 1…20 (Vertrag), Kistenregeln 1…999 (Vertrag nennt keine).
- **Kein Kraftverbrauch beim Herstellen**, der Vertrag nennt keinen.
- **Kalender als „heute“ für `tradeSystem`**, ohne `calendar.main` ist nichts fällig. Das Fass rechnet mit `dayOf(state)` wie die Regeln aus 11.2.
- **`ledger` jeden Morgen**, auch ohne Verkauf (`sold: {}`, `earned: 0`), damit `showSummary` immer die Abrechnung des Tages zeigt.
- **Gegenstände ohne sell** in `shipping` (nur über ältere Daten möglich) bleiben liegen und lassen sich mit `ship.take` zurücknehmen.
- **Leere Mengen** (`shipping`, `order`, `delivery`) entfallen als Datensatz statt `{ items: {} }`.
- **Auftrag einer anderen Station:** Steht an der Stelle eines Auftrags inzwischen eine andere Station, meldet `craft.collect` `nothing_there`.
- **Eisen:** Eisenbarren und Eisenwerkzeuge haben Rezepte, `block.ore_iron` liegt aber erst mit dem Kammgebirge vor (11.13). Eisenbarren stehen nicht im `CATALOG`.

Abweichungen vom Vertrag: keine.

## Offene Punkte für die Integration

1. **`parts`:** `glimmer/sim/crafting.js`, `glimmer/sim/trade.js` in `catalog/spiele.js` eintragen. Danach ist `0a` wieder grün.
2. **Preise von F:** `2k.test.mjs` prüft nach Fs Lieferung mit den echten Preisen, dass Gerichte und Material sich mindestens zum Wert der Zutaten verkaufen und Energie mit dem Zutatenwert steigt. Scheitert das, passt entweder F seine Preise oder K `sell`/`energy` in `content/recipes.js` an (Prüfpreise der Ersatztabelle stehen oben in der Prüfdatei). F muss alle 16 Saaten, 4 Tiere und `item.feed` mit `buy` führen, sonst lehnt `order.place` sie mit `not_for_sale` ab.
3. **`REASONS` (S):** Die Regeln nutzen `unknown_recipe`, `no_station`, `not_ready`, `full`, `not_for_sale`, `no_coins` aus 11.2, dazu `occupied`, `nothing_there`, `no_material`, `invalid` und die Zielgründe.
4. **Herstelltafel von Hand:** `recipesAt(null)` braucht einen Einstieg ohne Station (z. B. im Inventar), da Q nur Stationen öffnet. Die Werkbank ist nur so herstellbar.
5. **Station abgebaut:** `block.remove` an einem Fass mit Auftrag lässt `station[pos]` stehen. Ein neues Fass an derselben Stelle führt den Auftrag fort, `craft.start` meldet dort `occupied`. Soll der Auftrag beim Abbau zurückkommen, braucht `block.remove` (S) eine Ergänzung: Zutaten aus `recipeOf(station[pos].recipeId).in` gutschreiben und `station[pos] = null` in derselben Revision.
6. **Systemreihenfolge:** `[daySystem, farmSystem, tradeSystem]`. `tradeSystem` liest `calendar.main`, ist also erst nach der Revision von `daySystem` fällig (im selben oder nächsten Schritt).
