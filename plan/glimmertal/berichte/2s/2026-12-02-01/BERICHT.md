# 2S · Systeme, Kalender, Schlaf und Energie · Lauf 2026-12-02-01

**Paket:** 2S (S) · **Basis:** Branch `glimmer/2s` bei `07f567d` (Glimmertal Phase 2: Korrekturen aus dem Prüftor der Hofprobe übernehmen) · **Ergebnis:** 11.2 ist vollständig geliefert. `createSimulation` fragt Systeme in `step` und liefert ihre Revisionen in `deltas`, Regeln und Systeme können die Uhr mit `clock` vorstellen und erhalten `ctx.water`. `rest.start` und `rest.stop` stehen in `baseRules`, `daySystem` rechnet den Morgen samt Energie ab, `REASONS` hat die 14 Gründe aus 11.2. Prüftor bestanden: 10 von 10 neuen Prüfungen, alle 299 reinen Prüfungen grün (vorher 289).

## Geänderte und neue Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/sim/actions.js` | Systeme in `step`, `deltas`, `clock` in Regel- und Systemergebnis, `ctx.water`, `config.systemBudget`, `restRules` in `baseRules`, 14 Gründe an `REASONS`, Kopfkommentar |
| `assets/js/os/store/apps/glimmer/sim/clock.js` | `restRules`, `daySystem`, `morningEnergy`, `MORNING`, Kopfkommentar. Kalender- und Energiehilfen aus der Basis unverändert übernommen |
| `plan/glimmertal/tests/unit/2s.test.mjs` | **neu.** Prüftor 2S mit echter Welt und Kollision, Gastgeberin, Gastgerät ohne Systeme und reinem Nachspielen |
| `plan/glimmertal/tests/unit/1s.test.mjs` | zwei Listen um `rest.*` ergänzt (siehe „Geänderte Prüfungen“) |
| `plan/glimmertal/tests/unit/1k-s.test.mjs` | Vergleich der Gründe auf die Einträge 13 bis 18 eingegrenzt (siehe „Geänderte Prüfungen“) |
| `plan/glimmertal/berichte/2s/2026-12-02-01/` | dieser Bericht, `unit-protokoll.txt` |

Keine neue Datei unter `store/apps/glimmer/`, `parts` bleibt unverändert. `sim/inventory.js`, `sim/movement.js`, `sim/building.js`, `play.js`, `session.js`, `content/*` und `technik.md` sind unverändert. `clock.js` importiert zusätzlich `isCell` und `checkTarget` aus `./building.js` (kein Importkreis, die Reinheitsprüfung aus `1s` bleibt grün).

## Signaturen

### `sim/actions.js`

```text
createSimulation({ world, state, rules = baseRules, config, physics, blocks = world.blocks, systems = [], water = null })
  → { step, submitAction, applyDelta, flush, setClock, readState }
config   = { reach: 5, tickRate: 20, systemBudget: 4 }     systemBudget: ganze Zahl ab 0, sonst RangeError; 0 schaltet Systeme ab
systems  = [{ id, run(ctx) }…]                             keine Liste, fehlende id/run oder doppelte id: TypeError
step(dt, inputs) → { tick, actors, deltas: [{ delta, chunks }…] }
Regel   (ctx, action) → { blocks?, records?, flush?, clock? } | { reject }
System  run(ctx) → { blocks?, records?, clock? } | null
ctx      = { world, blocks, state, config, physics, water }   Regeln zusätzlich actor
REASONS  (33, eingefroren) … 'not_soil', 'too_early', 'no_energy', 'no_tool', 'no_water', 'not_needed', 'not_ripe',
         'wrong_season', 'not_ready', 'no_room', 'no_station', 'unknown_recipe', 'no_coins', 'not_for_sale', 'full'
baseRules  eingefroren, 14 Arten: zusätzlich 'rest.start', 'rest.stop' (am Ende, dieselben Funktionen wie restRules)
```

### `sim/clock.js` (neu in diesem Paket)

```text
restRules   = Object.freeze({ 'rest.start'(ctx, action), 'rest.stop'(ctx, action) })
daySystem   = Object.freeze({ id: 'day', run(ctx) })
MORNING     = Object.freeze({ early: 100, late: 90, awake: 60, empty: 50 })
morningEnergy(state, actorId) → { value, max }
```

Unverändert aus der Basis: `SEASONS`, `SEASON_DAYS`, `YEAR_DAYS`, `calendarOf`, `dayOf`, `ENERGY_MAX`, `BED_FROM`, `LATE_FROM`, `energyOf`, `spend`, `restore`.

## Datensätze

```text
records.rest[actorId]   = { bed: [x,y,z], tick }       rest.start schreibt, rest.stop und daySystem entfernen
records.calendar.main   = { day }                      daySystem
records.energy[actorId] = { value, max }               daySystem am Morgen, sonst spend/restore der Regeln
```

## Verhalten

**Systeme in `step`.** Nach Bewegung und Uhr fragt `step` jedes System der Liste in Reihenfolge, jedes höchstens einmal. Eine nicht leere Gruppe wird sofort als eigene Revision eingespielt (`cause: 'sys.<id>'`, vorn `clock/world` und abweichende `actors/<id>` wie bei `flush`, dann Blöcke und Datensätze des Systems). Ein späteres System sieht damit im selben Schritt schon die Revisionen der früheren (Reihenfolge `[daySystem, farmSystem, tradeSystem]` rechnet Hof und Verkauf im selben Schritt wie den Kalender ab). Nach `config.systemBudget` Revisionen fragt `step` in diesem Schritt kein weiteres System. `null`, `undefined`, `{}` oder `{ records: [] }` ergeben keine Revision. `deltas` liegt in Revisionsreihenfolge vor, `delta` ist eine unabhängige Kopie, `chunks` die geänderten Teilstücke wie bei `submitAction`.

**Fehler eines Systems.** Wirft `run` oder ist die Gruppe fehlerhaft (kein Objekt, `actors`, `clock` oder `lastActions` in `records`, unbekannter Block oder Zelle außerhalb, `clock` kleiner als die laufende Uhr oder keine ganze Zahl), ändert sich nichts, die Revision fehlt in `deltas`, die übrigen Systeme laufen weiter. `console.error('[glimmer] System <id> übersprungen, nichts geändert:', err)` meldet das einmal je System und erst nach einem fehlerfreien Lauf wieder (sonst 20 Meldungen je Sekunde).

**`clock` im Ergebnis.** Stellt die Uhr in derselben Revision auf den Wert, `clock/world` steht vorn. Gleich der laufenden Uhr ist erlaubt. Kleiner oder keine ganze Zahl: Eine Regel wirft in `submitAction` einen `RangeError` (nichts ändert sich, wie eine fehlerhafte Regel aus 8.4), ein System gilt als fehlerhaft (oben). Ohne `flush` trägt die Revision nur die Uhr, mit `flush` Uhr und Figuren. `setClock` prüft danach gegen die vorgestellte Uhr.

| Art | Nutzdaten | Prüfreihenfolge | Schreibt (eine Revision) |
| --- | --- | --- | --- |
| `rest.start` | `{ pos: [x,y,z] }` ganzzahlig | `invalid` · `out_of_bounds`, `out_of_reach` (`checkTarget`) · `nothing_there` (kein `block.bed`) · `too_early` (Minute < `BED_FROM`, also 06:00 bis 17:59) · `occupied` (eine andere Figur ruht in diesem Bett) | `flush: true`: Uhr, Figuren, `rest[actor] = { bed, tick: Uhr }`, `lastActions`. Ruhen danach alle Figuren: zusätzlich `clock: Tag · DAY_TICKS` (06:00 des nächsten Tags), die Uhr steht dann vorn mit diesem Wert |
| `rest.stop` | `{}` | `invalid` (Nutzdaten nicht `{}`) | `rest[actor] = null`; ohne Datensatz angenommen, nur `lastActions` |

- Liegt die Figur schon im selben Bett, behält ein erneutes `rest.start` die alte Zeit (ein zweites Q nach Mitternacht kostet keine Energie). Ein anderes Bett nimmt die laufende Uhr.
- Der Tag endet in der Revision der zweiten Figur. Die `rest`-Datensätze bleiben bis zum Morgen stehen, ein neues `rest.start` um 06:00 ergibt `too_early`.

**`daySystem`.** Ist `dayOf(state)` nicht größer als `calendar.main.day`: `null`. Fehlt `calendar.main` oder trägt es keinen ganzzahligen Tag: nur `calendar.main = { day: heute }`. Sonst eine Gruppe aus `calendar.main = { day: heute }`, `energy` jeder Figur (sortiert) nach `morningEnergy` und `rest = null` für jeden Datensatz in `rest`. Inventare bleiben unberührt. Überspringt `setClock` mehrere Tage, gibt es trotzdem genau eine Abrechnung.

**`morningEnergy`.** `rest` vorhanden und Minute seiner Zeit < `LATE_FROM`: 100. `rest` vorhanden, später (oder Zeit unbrauchbar): 90. Kein `rest` (also beim Tageswechsel um 02:00 nicht im Bett): 60. War `energyOf(...).value` genau 0: höchstens 50. Nie mehr als `max`.

## Prüfungen

`unit/2s.test.mjs` läuft auf der Prüfwelt aus `actions-v2.json` mit zwei Betten `[15,0,1]`, `[17,0,1]` und einem außer Reichweite `[15,0,20]` als Blockänderungen. Gastgeberin mit Systemen, Gastgerät ohne Systeme und ohne `step` (nur `applyDelta`) und `applyDelta` aus `state.js` haben nach jeder Revision denselben `hashState` und denselben `readState()`.

| Prüfung | hält fest |
| --- | --- |
| Systeme: Reihenfolge, Budget | 6 Zählsysteme, Budget 4: Schritt 1 und 2 fragen nur s1–s4, Schritt 3 alle sechs, liefern s5 und s6; `cause`, fortlaufende `rev`, Uhr und bewegte Figur nur in der ersten Revision des Schritts, ctx-Schlüssel, spätere Systeme sehen frühere Revisionen; Budget 1 und 0; ohne Systeme `deltas: []` und keine Revision; `applyDeltas` in einem Zug |
| Systeme: Fehler | werfen, `actors` schreiben, Uhr zurück, kein Objekt, Block außerhalb, leere Gruppe: nichts ändert sich, das fehlerfreie System läuft, fünf Meldungen, im nächsten Schritt keine neue; fehlerhafte Systemlisten und Budget −1 werfen in `createSimulation` |
| `clock` | Regel ohne und mit `flush`, gleich der Uhr erlaubt, zurück oder 0,5 oder Text wirft ohne Änderung; System stellt die Uhr vor (Revision nur mit `clock/world`), `setClock` danach |
| `ctx.water` | Regel und System erhalten den Ersatz bzw. `null` |
| Ruhe | alle Gründe in Vertragsreihenfolge, 17:59 zu früh, 18:00 angenommen, belegt, gleiches Bett behält die Zeit, `rest.stop` mit und ohne Datensatz |
| Tagesende | zweite Figur legt sich um 22:00: eine Revision mit Uhr 06:00 Tag 2; nächster Schritt `sys.day` mit Kalender, 100/100 und ohne `rest`; einmal je Tag |
| Energie am Morgen | `morningEnergy` in allen Fällen samt Grenzen (23:59, 00:00, 01:59, Energie 1, max 80); über die Simulation: Nacht 1 100 und 50 (leer, nach 00:00), Nacht 2 90 und 60 (Tag endet um 02:00 von selbst) |
| Ältere Welt | ohne `calendar` nur der heutige Tag, Energie und Ruhe unberührt; kaputter Kalender; gleicher und späterer Tag `null` |
| Drei Tage mit `setClock` | Tag 1–4 mit Arbeit (`spend`, `no_energy`), Aufstehen und Wiederhinlegen, wach über 02:00; Energien 100/100, 100/90, 50/60; je Tag genau eine Revision `sys.day` |
| Registrierung | `restRules` in `baseRules`, `REASONS.slice(19)` wie 11.2, 33 Einträge, eingefroren |

### Aufrufe und Ergebnisse

```text
node --test plan/glimmertal/tests/unit/2s.test.mjs     10 von 10 bestanden
node --test plan/glimmertal/tests/unit/                299 von 299 bestanden (Basis: 289 von 289)
```

Browser (Port 8001, stumm und kopflos), nur als Rauchprobe, weil das Paket nichts Sichtbares hat:

```text
GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8001 GLIMMER_PLAYWRIGHT=…/tests/node_modules/playwright node plan/glimmertal/tests/browser/1k.mjs
  zwei volle Läufe: je 70 bestanden, 1 fehlgeschlagen („Codes getauscht (Präfix GLIM3-)“)
```

Der eine Fehlschlag ist ein Wettlauf in der Prüfung, kein Fehler des Pakets: `1k.mjs` liest das Einladungsfeld direkt nach dem Wechsel in die Lobby, ohne auf den Code zu warten. Mit einer Probe, die das Feld danach alle 200 ms liest, stand der Code schon 1 ms später darin und die Prüfung bestand. Am Basisstand (`sim/actions.js` und `sim/clock.js` aus `07f567d`) scheiterte Teil 1 ebenfalls in einem von drei Läufen. Alle übrigen Prüfungen der Hofprobe (Faden, Saatgut, Beet, zwei Gastgeberwechsel, Neustart, gleicher Fingerabdruck) bestanden mit den neuen Modulen. Die Probeläufe sind gelöscht.

## Geänderte Prüfungen

1. `unit/1s.test.mjs`, Test „Gleichstand“: Die Liste der Arten der Phase 1 aus `baseRules` blendet neben `thread.*` jetzt auch `rest.*` aus. Test „Regeln und Gründe“: Die vollständige Liste der Arten in `baseRules` enthält `rest.start` und `rest.stop`. Grund: 11.2 verlangt die Ruhe in `baseRules`. Geprüft wird die Ruhe in `2s.test.mjs`.
2. `unit/1k-s.test.mjs`, Test „Registrierung und Gründe“: `REASONS.slice(13)` wird zu `slice(13, 19)`, `length === 19` wird zu `length >= 19`. Grund: 11.2 hängt 14 Gründe an. Die genaue Liste und Länge 33 prüft `2s.test.mjs`.

## Abweichungen und Ergänzungen zum Vertrag

Alles ist rückwärtsverträglich, `step` liefert die bisherigen Felder unverändert.

- **Fehlerhafte Systemgruppe wie ein werfendes System.** 11.2 nennt für `clock` kleiner als die Uhr „wie eine fehlerhafte Regel“. Eine Regel wirft in `submitAction`, ein System in `step` darf die Simulation nicht anhalten (Auftrag, Punkt 1). Darum wird jede fehlerhafte Systemgruppe übersprungen und gemeldet, statt dass `step` wirft.
- **Meldung einmal je System**, bis es wieder fehlerfrei läuft, damit ein dauerhaft scheiterndes System die Konsole nicht flutet. `step` liefert kein zusätzliches Fehlerfeld.
- **Leere Gruppe ohne Revision** (`{}`, `{ records: [] }`, `clock` ohne Wirkung).
- **`config.systemBudget`** darf 0 sein (Systeme aus). Eine ungültige Angabe wirft in `createSimulation`.
- **`rest.start` im selben Bett** behält die Zeit des ersten Hinlegens.
- **Tagesende, wenn alle Figuren ruhen.** Bei zwei Figuren ist das „auch die andere“ aus 11.2. Eine Welt mit nur einer Figur beendet den Tag mit ihr allein.
- **Zusätzliche Exporte** `MORNING` und `morningEnergy` in `sim/clock.js`, damit U, I und spätere Prüfungen die Morgenwerte nicht nachbauen.
- **Kalender ohne ganzzahligen Tag** behandelt `daySystem` wie einen fehlenden.

## Offene Punkte für die Integration

- **`play.js`, Gastgeberin:** `createSimulation({ …, systems: [daySystem, farmSystem, tradeSystem], water })`. Nach `const out = sim.step(TICK, inputs)` jedes `out.deltas[i].delta` senden und ins Journal schreiben wie das Delta einer Aktion, `chunks` an Darstellung und Licht, Blockänderungen an `water.changed`. `out.tick` kann nach einem System größer sein als der letzte Tick + 1.
- **`play.js`, Gast:** Simulation ohne `systems` oder ohne `step` (das Gastgerät fragt nie ein System). Nach einem Gastgeberwechsel bekommt die neue Gastgeberin die Systeme.
- **Benutzen (Q) auf `block.bed`:** `rest.start { pos }`. Mit `records.rest[actorId]` hält die Sitzung die eigene Figur an, jede Bewegung sendet `rest.stop {}` (11.11). Der Tageswechsel kommt mit dem nächsten Schritt (`cause 'sys.day'`), Morgenzusammenfassung und Klang `morning` können daran hängen.
- **Neue Welten** brauchen `calendar.main`, sonst schreibt der erste Schritt nur den Kalender und die Energie bleibt bis zum nächsten Morgen ohne Abrechnung (so in 11.10/11.11 vorgesehen).
- **`reasonText`** (U) für die 14 neuen Gründe.
- **`browser/1k.mjs`:** Das Einladungsfeld vor der Prüfung auf den Code warten lassen (z. B. `until(() => inputValue(…))`). Der Wettlauf besteht schon am Basisstand.

## Nicht geprüft

- Systeme in der echten Partie: `play.js` übergibt noch keine Systeme, die Anbindung gehört zu 2I. `daySystem` mit `farmSystem`, `tradeSystem` und echtem Wasser lief nur mit Ersatz.
- Browserprüfungen der Phasen 0 und 1 außer `1k.mjs` habe ich nicht laufen lassen. Die reinen Prüfungen aller Phasen sind grün.
