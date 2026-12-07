# 7G · Küche, Werkzeug und Vorkommen · 07.12.2026

Basis `2d6d5c7` auf Branch `glimmer/7g`, danach `glimmer/int` zweimal zusammengeführt, zuletzt `48998d0` (7W, 6P, main mit Version 0.95, Protokoll 8, Generator 2). Node v26.14.0 auf Darwin arm64, Testserver `http://127.0.0.1:8031`. Vertrag: technik.md 16.5, 11.2, 11.5, Abschnitt 12. [Protokoll der reinen Prüfungen](unit.txt)

## Ergebnis in Zahlen

- **Gerichte:** 40 (16 bisherige, 24 neue aus dem Erntegut des Basis-Commits). 12 davon tragen eine Stärke: je 4 Tempo, Licht, Ausdauer.
- **Werkzeuge:** 16 statt 8. Spitzhacke und Axt in vier Stufen, Glimmerhacke und Glimmerkanne sind jetzt herstellbar.
- **Gegenstände:** 103 statt 70 (8 Werkzeuge, Glimmerbarren, 24 Gerichte). **Rezepte:** 82 statt 46.
- **Reine Prüfungen:** 649 von 649 grün auf dem zusammengeführten Stand (`glimmer/int` `48998d0` allein: 634 von 634, dazu die 15 Tests aus `7g.test.mjs`).
- **Browser:** 9 Tore, 531 von 531 Prüfpunkten grün, siehe Browserläufe.

## Dateien

| Datei | `parts`-Pfad | Änderung |
| --- | --- | --- |
| `content/recipes.js` | `glimmer/content/recipes.js` | 7G-Blöcke (Himmelsstein aus 7W in `DIG` eingetragen): `TOOLS` + Spitzhacke/Axt, `DISHES` (Gerichtstabelle), `BUFF_KINDS`, `BUFF_NAME`, `buffOf`, `GOODS` + Werkzeuge, Glimmerbarren, Gerichte, `RECIPES` + Werkzeugkette, Planken an der Werkbank, Gerichte, `SHOPS` + Angebote bei Brannik, Jorin, Fabius, `DIG`, `digCost`, `effort`, `STAMINA_FACTOR` |
| `content/items.js` | – | unverändert (nimmt `GOODS` wie bisher auf) |
| `sim/crafting.js` | `glimmer/sim/crafting.js` | `food.eat` mit Tisch und Stärke, `tableOf`, `buffLight`, `BUFF_LIGHT`, `TABLE`, `buffOf` weitergereicht |
| `sim/building.js` | `glimmer/sim/building.js` | nur `block.remove`: Kraft nach `DIG`, `digEnergy`, private Hilfe `placedCell`. Neue Importe `spend` (sim/clock.js) und `buffOf, digCost` (content/recipes.js) |
| `sim/movement.js` | `glimmer/sim/movement.js` | `stepActor(…, dt, tempo = 1)`, `tempoOf`, `TEMPO_BUFF`, `TEMPO_MAX` |
| `sim/trade.js` | – | unverändert, die Läden lesen `SHOPS` |
| `ui/item-icons.js` | `glimmer/ui/item-icons.js` | angehängt: Formen `pick`, `axe`, `cup` und ihre Zuordnung |
| `plan/glimmertal/tests/unit/7g.test.mjs` | – | neu, 15 Tests |
| bestehende Prüfungen | – | siehe „Angepasste Prüfungen“ |

Kein neues Modul, also keine neue Zeile in `parts`.

## Signaturen und Datensätze

```js
// content/recipes.js
BUFF_KINDS = ['speed', 'light', 'stamina']
BUFF_NAME  = { speed: 'Flinke Füße', light: 'Eigenes Licht', stamina: 'Ausdauer' }
buffOf(records, actorId, tick) → { kind, until } | null           // wirkt, solange tick < until
DISHES = [{ id, name, color, energy, sell, station, input, buff: { kind, ticks } | null, days }…]
DIG = { [blockId]: { tool: 'pick' | 'axe', cost: [Hand, Holz, Kupfer, Eisen, Glimmer] } }
digCost(blockId, inventory, stamina = false) → Kraft (0 = frei)
effort(cost, stamina) → cost oder die Hälfte, auf Viertel abgerundet · STAMINA_FACTOR = 0.5
TOOLS += { id: 'item.tool.pick.<tier>' | 'item.tool.axe.<tier>', kind: 'pick' | 'axe', tier, energy: 0, power: 1…4 }
// sim/crafting.js
food.eat { itemId, pos? }
tableOf(ctx, pos = null) → 'x,y,z' | null
buffLight(records, actorId, tick) → BUFF_LIGHT | null · BUFF_LIGHT = { radius: 12, strength: 0.9 } · TABLE = 'block.table'
// sim/building.js
digEnergy({ world, state }, actorId, pos) → Kraft, die block.remove dort kostet
// sim/movement.js
stepActor(world, physics, actor, motion, input, dt, tempo = 1)
tempoOf(records, actorId, tick) → 1.3 (TEMPO_BUFF) | 1 · TEMPO_MAX = 2
```

Datensätze:

```json
{ "collection": "buff", "id": "p-…", "value": { "kind": "stamina", "until": 6480 } }
{ "collection": "meal", "id": "p-…", "value": { "tick": 1680, "day": 1, "table": "0,20,-9", "shared": 1 } }
{ "collection": "energy", "id": "p-…", "value": { "value": 97.75, "max": 100 } }
```

- **`buff[actorId]`.** Eine Stärke je Figur. Ein Gericht mit Stärke schreibt `{ kind, until: Uhr + ticks }` und ersetzt die vorige, ein Gericht ohne Stärke lässt sie stehen. Abgelaufene Datensätze bleiben liegen und gelten über `buffOf` als keine Stärke. Ältere Welten haben keinen Datensatz, das ist gleichbedeutend mit „keine Stärke“.
- **`meal[actorId].table`.** Kennung `'x,y,z'` des Tischs, an dem gegessen wurde, sonst fehlt das Feld. Ältere Mahlzeiten ohne `table` geben keinen Bonus mehr.
- **Energie in Vierteln.** Graben kostet Vielfache von 0,25. Werte bleiben exakt (Zweierbrüche), beide Geräte rechnen gleich. Das HUD rundet ohnehin (`energyView`).

## Gerichte

Die Tabelle `DISHES` am Ende der Gerichtsliste erzeugt Gegenstand und Rezept aus einer Zeile. **Ein Gericht mit dem Erntegut aus 7F ist eine neue Zeile am Ende von `DISHES`** (Kennung, Name, Farbe, energy, sell, Station, Zutaten, Stärke, Fasstage). Die Regeln stehen im Kommentar darüber: energy ≈ 0,38 · Zutatenwert + 6, sell ≈ 1,4 · Zutatenwert, Zutatenwert = Σ sell. So bleibt die bestehende Prüfung „teurere Zutaten geben mehr“ (`unit/2k.test.mjs`) grün.

| Gericht | Station | Zutaten | energy | sell | Stärke (Schritte) |
| --- | --- | --- | --- | --- | --- |
| Minztee | Kochherd | 3× Minze | 17 | 45 | Tempo 2400 |
| Möhrensaft | von Hand | 2× Möhre | 21 | 60 | Tempo 3000 |
| Erdbeermilch | von Hand | Erdbeere, Kuhmilch | 27 | 80 | Tempo 3600 |
| Minzlimonade | von Hand | 2× Minze, Honig | 31 | 95 | Tempo 4200 |
| Ringelblumensuppe | Kochherd | Ringelblume, Möhre, Kartoffel | 30 | 90 | Licht 4200 |
| Goldtee | Kochherd | Ringelblume, Honig | 33 | 100 | Licht 4800 |
| Sonnenkekse | Ofen | Sonnenblume, Mehl, Honig | 47 | 155 | Licht 6000 |
| Laternensuppe | Kochherd | Kürbis, Kuhmilch | 54 | 175 | Licht 7200 |
| Kohlrouladen | Kochherd | Kohl, Kartoffel, Ei | 33 | 100 | Ausdauer 3600 |
| Kartoffelgratin | Ofen | 2× Kartoffel, Kuhmilch, Ei | 33 | 105 | Ausdauer 4200 |
| Bergmannseintopf | Kochherd | Kartoffel, Grünkohl, Lauch | 39 | 125 | Ausdauer 4800 |
| Käsebrot | Ofen | Ziegenkäse, Mehl | 50 | 165 | Ausdauer 6000 |
| Omelett | Kochherd | 3× Ei | 17 | 45 | – |
| Tomatensalat | von Hand | Tomate, Salat | 23 | 65 | – |
| Weizenbrei | Kochherd | 3× Weizen, Ziegenmilch | 23 | 65 | – |
| Rübensalat | von Hand | Rübe, Feldsalat | 24 | 70 | – |
| Lauchsuppe | Kochherd | Lauch, Kartoffel | 24 | 70 | – |
| Bauernbrot | Ofen | 2× Mehl | 29 | 85 | – |
| Grünkohlsuppe | Kochherd | Grünkohl, Lauch | 33 | 100 | – |
| Maissuppe | Kochherd | Mais, Kuhmilch | 34 | 105 | – |
| Honigkuchen | Ofen | Mehl, Honig, Ei | 38 | 120 | – |
| Bergkäse | Fass, 5 Tage | 3× Kuhmilch | 40 | 130 | – |
| Erdbeeren mit Honig | von Hand | 2× Erdbeere, Honig | 43 | 140 | – |
| Gemüseeintopf | Kochherd | Möhre, Kartoffel, Kohl, Rübe | 45 | 145 | – |

20 Schritte sind eine Sekunde: 2400 Schritte sind 2 Minuten Spielzeit am Bildschirm, 7200 Schritte 6 Minuten (ein Abend im Moor).

**Stärken.**

- **Tempo (`speed`).** Gehen × 1,3. Sprung und Fall bleiben. Wirkt in `stepActor`, also nur auf der Gastgeberin, das Gastgerät erhält die Stände. Anschluss in `sim/actions.js` steht unten.
- **Licht (`light`).** Ein eigenes Punktlicht `BUFF_LIGHT` (Reichweite 12, Stärke 0,9) an der Figur, statt des schwachen `OWN_GLOW` (6, 0,45). Anschluss in `play.js`.
- **Ausdauer (`stamina`).** Graben kostet die Hälfte, auf Viertel abgerundet (`effort`). Für Hacke und Kanne fehlt der Anschluss in `sim/farm.js` (Datei von 7F), siehe offene Punkte.
- **Satt essen.** Ein Gericht mit Stärke darf man auch bei voller Energie essen, sonst käme man an die Stärke nicht heran. Ein Gericht ohne Stärke lehnt weiterhin mit `full` ab.

## Essen am Tisch

`food.eat` sucht den Tisch selbst: `pos` darf einen `block.table` in Reichweite nennen, sonst gilt der nächste Tisch in Reichweite (`config.reach` vom Auge, Gleichstand nach y, z, x). Der Bonus (+5 für beide, einmal am Tag, Fenster 600 Schritte) gilt nur, wenn die andere Figur am **selben** Tisch gegessen hat. Wer nicht am Tisch isst, bekommt das Gericht ohne Bonus. Die Bedienung muss nichts ändern: Wer mit einem Gericht in der Hand neben dem Tisch Benutzen drückt, isst am Tisch. Im Hofhaus steht der Esstisch bei `[0,20,-9…-8]`.

## Werkzeugkette und Vorkommen

| Stufe | Spitzhacke | Axt | Hacke, Kanne | Woher in jeder Welt |
| --- | --- | --- | --- | --- |
| Holz | Werkbank: 3 Planken, 2 Bruchstein · Brannik 55 | Werkbank: 3 Planken, 1 Bruchstein · Jorin 45 | Start-Ausstattung | Planken aus Stammholz (`block.log`, Jorin 8) oder Start-Ausstattung, Bruchstein aus Stein des Geländes |
| Kupfer | Schmiede: 3 Kupferbarren, 1 Planke · Brannik 190 | Schmiede: 2 Kupferbarren, 1 Planke · Brannik 150 | wie bisher | Kupfererz bei Brannik (18), Kupferbarren bei Brannik (60), Hof-Steinbruch |
| Eisen | Schmiede: 3 Eisenbarren, 1 Planke · Brannik 340 ab Ruf 6 | Schmiede: 2 Eisenbarren, 1 Planke · Brannik 300 ab Ruf 6 | wie bisher | Eisenerz bei Brannik (32, ab Ruf 2) und Fabius (35, ab Ruf 5), Eisenbarren bei Brannik (110, ab Ruf 4) und Fabius |
| Glimmer | Schmiede: 2 Glimmerbarren, 1 Eisenbarren, 1 Planke | ebenso | Hacke ebenso, Kanne 2 Glimmerbarren, 2 Eisenbarren | Glimmerbarren an der Schmiede aus 2 Glimmererz. Glimmererz bei Fabius (120, ab Ruf 5) und in der Tiefmine, Glimmerbarren bei Brannik (300, ab Ruf 8) |

- **Ziegel.** Die Schmiede braucht 4 Ziegel. Generator 1 liefert nur Gras und Stein, Erde gibt es nur in den Ortsauflagen. Brannik verkauft deshalb Ziegel (12).
- **Planken.** Neues Rezept an der Werkbank: 1 Stammholz → 6 Planken (von Hand weiterhin 4).
- **Keine Verkaufsschleife.** Kaufpreise liegen über dem Verkaufswert der Erzeugnisse (2 Kupfererz 36 > Kupferbarren 30, 2 Eisenerz 64 > 55, 2 Glimmererz 240 > Glimmerbarren 150).
- **Kennungen für 7W.** Stammholz ist der vorhandene Block `block.log` („Stamm“, seit 11.1, Stil `log`), Eisenerz der vorhandene Block `block.ore_iron`. Ich habe deshalb keine neuen Gegenstände angelegt. Nach dem Zusammenführen mit 7W geprüft: Generator 2 (`world/features.js`) setzt genau `block.log`, `block.ore_copper`, `block.ore_iron` und `block.ore_glimmer`, es braucht also keine weiteren Kennungen. Von den neuen 7W-Blöcken kostet nur der Himmelsstein (gewachsener Fels der Himmelsinseln) Kraft wie Stein. Formerstein, Wildpflanzen, Wolken und Kronenlaub bleiben frei bzw. sind nicht abbaubar.

## Graben kostet Kraft

Kraft je Block, Werte in Vierteln:

| Block | Werkzeug | Hand | Holz | Kupfer | Eisen | Glimmer |
| --- | --- | --- | --- | --- | --- | --- |
| Gras, Erde, Sand | Spitzhacke | 0,25 | 0,25 | 0,25 | 0,25 | 0,25 |
| Kies | Spitzhacke | 0,5 | 0,25 | 0,25 | 0,25 | 0,25 |
| Stein | Spitzhacke | 2 | 1 | 0,75 | 0,5 | 0,25 |
| Kupfererz | Spitzhacke | 3 | 1,5 | 1 | 0,75 | 0,5 |
| Eisenerz | Spitzhacke | 4 | 2 | 1,5 | 1 | 0,5 |
| Glimmererz | Spitzhacke | 5 | 3 | 2 | 1,5 | 1 |
| Stammholz | Axt | 2 | 1 | 0,75 | 0,5 | 0,25 |
| Himmelsstein (7W) | Spitzhacke | 2 | 1 | 0,75 | 0,5 | 0,25 |

Frei bleiben Laub, Wildpflanzen und Ruinen aus 7W (Formerstein), alle Baustoffe und Möbel (Planke, Bruchstein, Ziegel, Glas, Zaun, Stationen, Tisch …) und jeder Block, der aus einer Spieleränderung stammt (`world.edits()`: gesetzt, über Bauvorschlag, Gabe oder Blaupause). Gesetzter Stein oder gesetztes Erz an einer gegrabenen Stelle kostet also nichts mehr. Ohne Kraft lehnt `block.remove` mit `no_energy` ab, nichts ändert sich außer `lastActions`. Prüfreihenfolge: `out_of_bounds` · `out_of_reach` · `nothing_there` · `not_breakable` · `chest_not_empty` · `no_energy`.

**Begründung.** 100 Kraft am Morgen, ein Beet kostet mit der Holzhacke 4 (Hacken 3, Gießen 1).

- Lockerer Boden zählt kaum (vier Blöcke Erde von Hand = 1 Kraft). Wer am Hof Gelände einebnet, wird nicht müde: 100 Blöcke Gras kosten 25.
- Stein von Hand kostet so viel wie ein halbes Beet. Mit der Holzspitzhacke, die man am ersten Tag an der Werkbank baut, halbiert sich das. So lohnt das Werkzeug sofort, ist aber nie Pflicht.
- Erz ist von Hand teuer genug, dass sich bessere Stufen lohnen. Alle Kapitel lassen sich weiter von Hand spielen, keine Stufe ist Voraussetzung.
- Die besten Stufen kosten für Stein und Stamm 0,25, also fast nichts, ohne dass Graben ganz frei wird.

**Messwert: Mustertag** (`7g.test.mjs`, echter Hof mit beiden Geräten). Eine Figur gräbt 40 gewachsene Blöcke (16 Gras, 16 Stein darunter, 6 Kupfererz aus dem Steinbruch, 2 Stammholz), bestellt ein Feld mit 9 Beeten (Hacken, Säen, Gießen) und isst zweimal (mittags Bergmannseintopf mit Ausdauer, abends Kartoffelpuffer). Kraft nach jedem Abschnitt:

| Abschnitt | mit Holzspitzhacke und Holzaxt | ganz von Hand |
| --- | --- | --- |
| Morgen | 100 | 100 |
| nach 20 Blöcken (10 Gras, 10 Stein) | 87,5 | 77,5 |
| nach dem Feld (9 Beete) | 51,5 | 41,5 |
| nach dem Bergmannseintopf | 90,5 | 80,5 |
| nach 20 weiteren Blöcken (6 Kupfererz, 2 Stammholz, 6 Gras, 6 Stein, mit Ausdauer) | 82 | 63,5 |
| nach dem Kartoffelpuffer | 100 | 85,5 |
| niedrigster Wert | 51,5 | 41,5 |

Keine Ablehnung, keine Zwangspause. Auch ohne beide Mahlzeiten reicht der Tag: von Hand 94 Kraft, mit Holzwerkzeug 67. Vollständiger Verlauf nach jeder Aktion in `unit.txt` (Diagnose des Tests „Messwert“).

## Angepasste bestehende Prüfungen

| Prüfung | Anpassung | Grund |
| --- | --- | --- |
| `unit/1s.test.mjs` | Importmuster für `building.js` erlaubt zusätzlich `../content/recipes.js` | `block.remove` liest die reine Grabtabelle. `recipes.js` ist reine Daten und importiert nur `blocks.js`. |
| `unit/2-basis.test.mjs` | `TOOLS.slice(0, 8)` statt `TOOLS` | Spitzhacke und Axt sind angehängt, die acht Werkzeuge des Basis-Commits stehen unverändert vorn. |
| `unit/2k.test.mjs` | Werkzeugnamen gegen `TOOLS.slice(0, 8)`. Glimmerhacke und -kanne haben jetzt ein Schmiederezept. 40 statt 16 Gerichte. Herstellbarkeit: Eisen- und Glimmerrezepte brauchen Eisen- bzw. Glimmererz. Prüfwelt mit Tisch `[3,1,1]`, `meal` enthält `table`. Test „600 Schritte und 4 Blöcke“ prüft jetzt „600 Schritte, am selben Tisch“ (ohne Tisch, anderer Tisch, kein Tisch in Reichweite). | Vertrag 16.5: Glimmerstufe erreichbar, Bonus am Tisch statt Abstand. |
| `unit/2i-jahr.test.mjs` | Am Tag 12 essen beide am Esstisch im Hofhaus statt am Startplatz | Bonus nur am selben Tisch. Der übrige Hofjahrlauf mit Graben (10 Kupfererz, 8 Erde) blieb ohne Änderung grün. |
| `browser/2u-symbole.mjs` | erwartete Zahl folgt `ITEMS.length` (103) statt fest 70 | Gegenstände wachsen am Ende. So bricht auch der Anhang von 7F die Prüfung nicht. |

## Browserläufe

Alle Läufe kopflos und stumm über `tests/sperre.py`, Server `python3 -m http.server 8031 --bind 127.0.0.1` auf der Arbeitskopie, Stand nach dem Zusammenführen mit `48998d0` (Commit `a00c6c3`). Die Laufordner fremder Tore heißen `<datum>-7g-<nr>`.

| Tor | Ergebnis | Laufordner |
| --- | --- | --- |
| 0e (Graben und Setzen zu zweit) | 76 von 76 | [0e/2026-12-07-7g-02](../../0e/2026-12-07-7g-02/) |
| 1k | 82 von 82 | [1k/2026-12-07-7g-02](../../1k/2026-12-07-7g-02/) |
| 2i-hof (Hofjahr mit Graben) | 188 von 188 | [3i-hof/2026-12-07-7g-02](../../3i-hof/2026-12-07-7g-02/) |
| 2i-wasser | 36 von 36 | [2i-wasser/2026-12-07-7g-02](../../2i-wasser/2026-12-07-7g-02/) |
| 4i | 16 von 16 | [4i-store/2026-12-07-7g-02](../../4i-store/2026-12-07-7g-02/) |
| 5i | 7 von 7 | [5i-store/2026-12-07-7g-02](../../5i-store/2026-12-07-7g-02/) |
| 1i-abnahme | 92 von 92 | [1i-abnahme/2026-12-07-7g-01](../../1i-abnahme/2026-12-07-7g-01/) |
| 2u-symbole (103 Symbole) | 25 von 25 | [2u-symbole/2026-12-07-7g-01](../../2u-symbole/2026-12-07-7g-01/) |
| 3i-dorf (Läden) | 9 von 9 | [3i-dorf/2026-12-07-7g-01](../../3i-dorf/2026-12-07-7g-01/) |

Keine Figur blieb aus Kraftmangel stehen. In der Symbolübersicht (`uebersicht.jpg`) sind Spitzhacke, Axt und Becher auf hellem und dunklem Grund klar zu unterscheiden.

Ältere Läufe vor dem zweiten Zusammenführen (Stand `9ec3134`): 0e, 1k, 2i-hof und 2i-wasser in den Ordnern `…-7g-01`, dort 2i-wasser 35 von 36 (Wasserquellenzahl) und 4i 11 von 12 (Fadenwettlauf `'locked' !== null`), 5i abgebrochen durch die Nutzungsgrenze. Beide Fehler kamen aus dem Basisstand und sind mit `e996192` behoben.

## Für die Integration

1. **Tempo in `sim/actions.js`** (Datei von S, nicht in meinem Schreibbereich). Ohne diese zwei Stellen wirkt die Tempostärke nicht. `7g.test.mjs` prüft genau diese Fassung in einer Kopie der App und nimmt die echte Datei, sobald dort `tempoOf(` steht.
   ```js
   import { stepActor, tempoOf, MAX_DT } from './movement.js';
   // in step():
   const next = stepActor(world, physics, live.actors[id], motionOf(id), input, h, tempoOf(S.records, id, live.tick));
   ```
2. **`play.js`: Datensatz spiegeln.** `'buff'` in `MIRRORED` aufnehmen.
3. **`play.js`: eigenes Licht.** Nach `const lights = [{ … OWN_GLOW }]`:
   ```js
   import { buffLight } from './sim/crafting.js';
   for (const [id, p] of Object.entries(poses)) {
     const glow = buffLight(rec, id, tick);            // tick = laufende Uhr der Darstellung
     if (glow) lights.push({ pos: [p.pos[0], p.pos[1] + HAND, p.pos[2]], ...glow });
   }
   ```
4. **HUD (Bedarf an U, `ui/hud.js` gehört 6U).** Vorschlag `hud.setBuff(b | null)` mit `b = { kind, name: BUFF_NAME[kind], left }`, `left` in Sekunden (`(until − tick) / 20`). `play.js` ruft es mit `buffOf(rec, actorId, tick)` auf, wenn sich `kind` oder die volle Sekunde ändert. Der Ablehnungstext `no_energy` passt schon („Dafür fehlt dir die Kraft – iss etwas oder schlaf dich aus.“). Wahlweise zeigt der Hinweis am Fadenkreuz beim Abbauen die Kosten: `digEnergy({ world, state }, actorId, pos)` aus `sim/building.js`, etwa „Abbauen · 2 Kraft“.
5. **`hof.js` (wahlweise).** Zielt die Figur mit einem Gericht in der Hand auf einen Tisch, kann `useOf` `{ kind: 'food.eat', payload: { itemId, pos } }` liefern. Nötig ist das nicht, die Regel findet den Tisch selbst.
6. **Ausdauer für Hacke und Kanne in `sim/farm.js`** (7F oder I): statt `spend(state, actorId, n)` `spend(state, actorId, effort(n, buffOf(state.records, actorId, state.clock.tick)?.kind === 'stamina'))` mit `effort, buffOf` aus `content/recipes.js`.
7. **Abgleich mit 7W:** Kennungen siehe „Werkzeugkette und Vorkommen“.
8. **Zusammenführen mit 7F:** Beide hängen an `GOODS`, `RECIPES` und eventuell `SHOPS` an. Meine Blöcke sind mit „7G“ kommentiert. Neue Gerichte aus dem Erntegut von 7F: eine Zeile je Gericht am Ende von `DISHES`. Die Prüfung in `unit/2k.test.mjs` zählt dann `FOODS.length`, in `7g.test.mjs` `DISHES.length` und die Zahl je Stärke mit (Zeilen „40“, „24“, „speed: 4 …“).

## Abweichungen vom Vertrag

- **`full` bei Gerichten mit Stärke.** 11.5 lehnt bei voller Energie ab. Gerichte mit Stärke nehme ich auch dann an, sonst wäre die Stärke morgens nicht zu haben. Rückwärtsverträglich: alle bisherigen Gerichte haben keine Stärke.
- **Gemeinsames Essen.** 11.5 verlangte 4 Blöcke Abstand, 16.5 den gemeinsamen Tisch. Ich prüfe nur noch den Tisch. `SHARED_DISTANCE` bleibt als Konstante stehen, wirkt aber nicht mehr.
- **Energie mit Nachkommastellen.** `records.energy.value` kann jetzt ein Vielfaches von 0,25 sein. Gelesen wird es überall über `energyOf`, angezeigt gerundet.
- **`sim/building.js` importiert `content/recipes.js` und `sim/clock.js`.** `clock.js` importiert `building.js`. Der Kreis ist harmlos, weil keiner der beiden auf oberster Ebene etwas vom anderen aufruft. Geprüft durch Laden in beiden Reihenfolgen und die ganze Prüfreihe.

## Nicht von 7G

Die 5 roten reinen Prüfungen des ersten Zusammenführens (`9ec3134`: `5i`, `5p`) sind auf `48998d0` behoben, alle 649 sind grün. Die beiden Ausfälle der Browserläufe vor dem zweiten Zusammenführen (`2i-wasser` 35 von 36 wegen Wasserquellenzahl, `4i` Fadenwettlauf `'locked' !== null`) stammten aus dem Basisstand und sind auf main mit `e996192` behoben, siehe Browserläufe.

## Nicht geprüft

- Tempo und Licht im laufenden Spiel: beide brauchen den Anschluss in `sim/actions.js` und `play.js`. Geprüft sind `stepActor` mit Faktor, die Simulation mit eingesetzter Zeile (Kopie) und `buffLight` als reine Hilfe. Kein Bildschirmfoto mit eigenem Licht.
- Anzeige der Stärke im HUD (fehlt, Bedarf an U).
- Ausdauer für Hacke und Kanne (Datei von 7F).
- Kauf der neuen Angebote im Browser. Geprüft sind die Sortimente über `unit/3k.test.mjs` (Ladenansicht, Preise, Freischaltung) und die Erreichbarkeit über die Tabellen.
- Gerätetests (0T).
