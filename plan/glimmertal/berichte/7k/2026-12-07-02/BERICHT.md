# 7K · Gefahr und Kampf · Bericht

Lauf 2026-12-07-02 · Branch `glimmer/7k` · Arbeitskopie `plan/glimmertal/.lokal/worktrees/7k` · Port 8034

## Grundlage

- Basis-Commit `affdb63`. Vor der Lieferung zusammengeführt: `glimmer/int-next` (`99abca3`, enthält `9394525`) und
  `glimmer/int` (`48998d0`), Merge-Commit `bfd1bfe`, ohne Konflikt. Prüfungen danach wiederholt.
- Fremde Laufordner: keine angelegt (keine fremden Tore gelaufen), nichts umzubenennen.

## Dateien

Neu (Einträge für `parts` im Katalog, Pfade relativ zu `store/apps/`):

- `glimmer/content/creatures.js` — Tabellen: `COMBAT`, `CREATURES` (7 Arten), `HAND`, `WEAPONS` (4), `CARRY_LIGHT`,
  `COMBAT_ITEMS`, `FUNKE`, `KRAFT_TABLE`, `GUARDIANS`, `creatureDef`, `weaponDef`. Rein, ohne Importe.
- `glimmer/sim/creatures.js` — System `creatures`, Regeln `combatRules`, Abfragen für beide Geräte.

Geändert (je ein mit „7K“ markierter Block):

- `glimmer/sim/thread.js` — `reviveRules` (`thread.revive`), importiert nur `./creatures.js`.
- `glimmer/sim/encounters.js` — `guardianProps`, `guardianAt`, `strikeOf`, `GUARDIAN_RADIUS`, `guardianHeight`.
- `glimmer/render/actors.js` — `creatureParts`, `guardianParts`, `weaponParts`; `propParts` kennt `creature` und
  `guardian`; `toolKind` kennt `item.weapon.*`. Keine neuen Importe (Farben der Wächter kommen über `prop.look`).
- `glimmer/content/recipes.js` — Import von `COMBAT_ITEMS`, eine Zeile `...COMBAT_ITEMS` am Ende von `GOODS`, 4 Rezepte am
  Ende von `RECIPES`.
- `glimmer/ui/item-icons.js` — 5 Formen, 5 Zuordnungen am Dateiende.

Prüfungen und Belege: `plan/glimmertal/tests/unit/7k.test.mjs` (27 Prüfungen), `tests/browser/7k.mjs`,
`tests/browser/pages/7k.html`, `7k.mjs`, `7k-fixture.mjs`, `tests/7k-messung.mjs`.

## Modell: was gemeinsam ist, was abgeleitet wird

Gemeinsam sind nur Entscheidungen. Die Gastgeberin überlegt höchstens einmal je 40 Ticks (2 s) im System `creatures`
(Revision `cause: 'sys.creatures'`): ein Wesen entsteht, bekommt ein Wegstück, berührt, vergeht. Wo es dazwischen steht,
leitet jedes Gerät aus Datensatz und Uhr ab (`creaturePose`, weiches Wegstück, danach ruhiges Wiegen). Mut kehrt aus der Uhr
zurück (`mutOf`), ohne Revision. Ein Wesen ohne Figur in der Nähe ändert nichts. Entscheidungen hängen nur von Zustand,
Startwert und Uhr ab (`mix32(seed, slot, figur, art)`), kein Zufall. Nach Laden oder Gastgeberwechsel überlegt das System
erst am nächsten Abschnittsanfang, so geht ein geladener Stand genauso weiter wie ein durchgespielter (geprüft).

Datensätze:

```
creature[id] = { kind, home: [x,y,z], born, hp, until, leg?: { from, to, at, dur, arc? }, target?, rest?, wary?,
                 touches?, hurt?, cave? }            id 'kind.tick.n', Lagen auf 1/100 gerundet
fight[actorId] = { mut, at, swing?, carry?, hit?, down?: { tick, pos }, revived?: { by, tick } }
```

Schreibt außerdem `energy[actorId]` (Kraft, wie `sim/clock.js`) und `inventory[actorId]` (Glimmerfunke). Steht neben
`buff[actorId]` von 7G, nicht darin.

## Regeln (nicht in `baseRules`, die Partie ergänzt sie)

`combatRules` aus `sim/creatures.js`, `reviveRules` aus `sim/thread.js`:

| Art | Nutzdaten | Ablehnungen in Prüfreihenfolge | Wirkung |
| --- | --- | --- | --- |
| `combat.hit` | `{ creatureId, weapon }` (Kennung aus `WEAPONS` oder `null` = Hand) | invalid · locked (Friedlich, selbst gefallen) · no_tool · nothing_there · not_ready (Tempo) · out_of_reach · no_sight · no_energy | Treffer, Rückstoß, Ruhe; bei 0 vergeht es, ein Schatten lässt einen Glimmerfunken; Kraft nach Tabelle; `flush` |
| `combat.carry` | `{ itemId }` (`block.lantern`, `item.weapon.lantern` oder `null`) | invalid · no_material | `fight.carry`; ohne Änderung und bei Friedlich angenommen ohne Datensatz |
| `combat.wake` | `{}` | invalid · not_needed · not_ready (Frist läuft und die Partnerin kann noch helfen) · no_room | `move` auf den Startplatz des eigenen Platzes, Kraft −15, voller Mut, Gegenstände bleiben; `flush` |
| `thread.revive` | `{ actorId }` (die Gefallene) | invalid · locked (kein Faden, selbst gefallen, Frist um) · not_needed · out_of_reach (16) · no_sight | Figur steht am Ort auf, Mut 2, `revived`; `flush` |

Wächter: kein neuer Aktionstyp. `strikeOf(guardian)` liefert `story.strike { chapterId, stepId }` wie das Tagebuch;
bei „Friedlich“ `null`, dann bleibt das Rätsel (`story.agree` mit `purpose: 'riddle'`). Alle Fortschrittskennungen bleiben.

## Werte und Begründung

- Kraft je Schlag: Hand 1, Wanderstab 1, Kupferschwert 2, Schleuder 2, Glimmerlaterne 3. Berührung: Schatten 3,
  Nebelkröte 2, Böenspatz 2, Nebelfalter 3, Dornigel 4, Steinkäfer 5. Aufwachen zu Hause 15. Moosling berührt nie.
- Mut 5, jede Berührung −1, alle 20 s +1. Fall bei Mut 0 oder Kraft 0. Ein Wesen berührt höchstens zweimal, dazwischen 8 s
  Ruhe, dann zieht es sich zurück. So braucht ein Fall mindestens drei Wesen hintereinander ohne Gegenwehr.
- Wiederbeleben 30 s lang in Fadenreichweite (16), danach oder wenn niemand helfen kann: Aufwachen zu Hause.
- Waffen: Stab weit und ruhig (3,2 Blöcke, 0,7 s), Schwert kurz und schnell (2,4, 0,4 s, 2 Treffer), Schleuder weit
  (14, 1,2 s), Glimmerlaterne scheucht alle Schatten im Umkreis 4,5 und ist gehalten ein Lichtkreis 4,5.
- Licht: kein Wesen betritt Zellen mit lokalem Licht ab 7; Schatten scheuen den Lichtkreis einer gehaltenen Laterne (3,5).
  Auf dem Hof (Ortsbox `weidenhang`) entsteht nichts, im Stollen darunter gibt es Höhlenschatten auch am Tag.

## Messung (Node, `node plan/glimmertal/tests/7k-messung.mjs`, Daten in `messung.json`)

Zwei ungeübte Figuren laufen ab 21:00 je 12 Wege hin und zurück, ohne sich zu wehren. Eine Spielminute = 14 Ticks = 0,7 s.

| Weg | Licht | s je Weg | Begegnungen je Weg | Berührungen je Weg | Kraft je Weg | Fälle (12 Wege) | Revisionen je Spielstunde | Bytes je Spielminute |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Dorf → Hof | Laterne | 13,6 | 1,00 | 0,25 | 0,75 | 0 | 11 | 131 |
| Dorf → Hof | ohne | 13,6 | 1,08 | 0,33 | 1,00 | 0 | 10,8 | 133 |
| dunkle Wiese → Hof | Laterne | 11,3 | 2,58 | 0 | 0 | 0 | 18 | 258 |
| dunkle Wiese → Hof | ohne | 14,6 | 2,42 | 0,58 | 5,75 | 2 | 17,5 | 264 |
| dunkle Wiese → Hof | Friedlich | 11,3 | 0 | 0 | 0 | 0 | 0 | 0 |

Stillstand 60 s nachts ohne Licht auf der Wiese: 18 Revisionen, 11,6 KB, Mut am Ende 2 und 1, Kraft 88 und 88, kein Fall.
Mit Laterne: 21 Revisionen, 10,0 KB, Mut 5 und 5, Kraft 100. Friedlich: 0 Revisionen. Längste Überlegung 2,1 ms.
Folgerung: Der Heimweg vom Dorf mit Laterne kostet im Mittel unter 1 Kraft und führt nie zum Fall; ein gemütlicher Abend.
Eine Revision trägt Uhr und Figuren mit (rund 0,9 KB), daher die Bytes; Ruhe kostet nichts.

## Aufrufe und Ergebnisse

- Reine Prüfungen nach dem Merge: `node --test plan/glimmertal/tests/unit/` → 661 Prüfungen, 660 bestanden, 1 rot:
  `0a.test.mjs` „parts nennt genau die ausgelieferten Dateien“ (die beiden neuen Module fehlen in `catalog/spiele.js`,
  Katalog gehört der Integration). `unit/7k.test.mjs` allein: 27 von 27.
- Browser: Server `python3 -m http.server 8034 --bind 127.0.0.1 --directory <arbeitskopie>`, Aufruf
  `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8034 GLIMMER_PLAYWRIGHT=… python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7k.mjs`,
  Headless, stumm, zwei Browserkontexte (Gastgeberin, Gast). Ergebnis in `browser.txt` dieses Ordners; der erste
  vollständige Lauf liegt in `../2026-12-07-01/` (8 von 8). Danach nur der Blick der Bilder ohne eigene Figur geändert.
- Bilder: `nacht-gastgeberin.png`, `nacht-gast.png` (derselbe Schatten auf beiden Geräten), `treffer.png`,
  `fall-gast.png`, `friedlich.png`, `aufgewacht.png`, `stollen.png`, `galerie.png` (alle sieben Wesen), `waechter.png`,
  `waechter-friedlich.png`.
- Urteil zu den Bildern: Schatten sind kleine dunkle Kapuzengestalten mit warmem Kern und lavendelfarbenen Augen, eher
  verloren als bedrohlich; ein Treffer hellt sie kurz auf. Die Wesen der Gegenden sind klein und rund (Moosling, Igel,
  Kröte, Käfer, Falter, Spatz) und an Farbe und Form unterscheidbar. Der Wurzelwächter steht moosig mit grünen Augen am
  Schrein, im Friedlich-Modus ruhig. Keine Gewaltbilder.

## Abweichungen vom Vertrag

- Regeln liegen nicht in `baseRules`: `1s` prüft die Schlüssel von `baseRules` genau, `2t` verlangt für jede Art einen
  Klang. Die Partie ergänzt `combatRules` und `reviveRules` wie `formRules`.
- Waffen sind Art `tool` (`2u` prüft `ITEM_GROUPS` genau) und stehen am Ende von `GOODS`, nicht in `items.js`
  (`2-basis` verlangt `ITEMS` aus genau drei Listen). Damit drei markierte Stellen in `recipes.js` statt einem Block.
- Kein Eisenschwert, die Glimmerlaterne ohne Funken im Rezept: `2k` verlangt, dass jedes Rezept außer den drei
  Eisenrezepten aus dem Hof herstellbar ist. Stufen: Holz (Stab, Schleuder), Kupfer (Schwert), Glimmer (Laterne). Der
  Glimmerfunke ist ein Andenken (Verkaufswert 12).
- Gehaltenes Licht steht nicht im Zustand; dafür die Aktion `combat.carry`.
- „Mut“ als zweite, sich selbst erholende Größe neben Kraft: Berührungen kosten Mut und Kraft, ein Fall folgt dem Mut.
- Wächtertreffer kosten keine Kraft (bleiben `story.strike` ohne Änderung).

## Offene Punkte für die Integration

`play.js`:
- `RULES` um `...combatRules, ...reviveRules` ergänzen; Systeme der Gastgeberin: `createCreatureSystem()` nach `daySystem`.
- `config.creatures = creatureConfig({ places, anchors })` mit `anchors = world.anchors()`.
- `'creature'` und `'fight'` zu den gespiegelten Sammlungen.
- Gefallene Figur (`isDown(records, id)`): Eingaben null, kein Bauen/Benutzen.
- Props: `props.push(...creatureProps({ records, tick: lastTick + part }), ...guardianProps(STORY_CHAPTERS, records, anchor))`.
- Zielen: `creatureAt({ eye, dir, limit: weaponDef(held)?.reach ?? 2, records, tick })` → `combat.hit { creatureId, weapon: held ist item.weapon.* ? held : null }`;
  `guardianAt({ eye, dir, limit: 5, guardians })` → `strikeOf(g)` senden.
- `combat.carry { itemId }` senden, wenn sich das gehaltene Licht ändert (`block.lantern`, `item.weapon.lantern` oder null)
  und wenn „Friedlich“ ausgeht.
- Mit Fadentaste auf die gefallene Partnerin: `thread.revive { actorId }`. Nach der Frist Knopf oder automatisch `combat.wake {}`.
- Punktlicht für die gehaltene Glimmerlaterne: `defOf(held)?.light` kennt sie nicht, Radius aus `CARRY_LIGHT[held]`.
- `hof.js`: die bisherigen Zierschatten (`shadowsAtNight`, `shadowPropsOf`) entweder lassen oder durch die Wesen ersetzen.

`ui/hud.js` (6U): Mut als fünf Punkte aus `mutOf(fightOf(records, id), tick)`; bei neuem `fight.hit` kurz Kraft und Mut
aufleuchten; bei `fight.down` Hinweis „Gefallen – Partnerin kann dich mit dem Faden holen“ mit Restzeit
`COMBAT.REVIVE_WINDOW - (tick - down.tick)` Ticks, danach Knopf „Zu Hause aufwachen“.

`audio/sounds.js` (7T): `KIND_SOUND` um `'combat.hit'`, `'combat.carry'`, `'combat.wake'`, `'thread.revive'` ergänzen,
`SYSTEM_SOUND['sys.creatures']` (Berührung, Entstehen). Vorschlag neuer Namen: `combat.swing`, `combat.dispel`
(Schatten vergeht), `combat.touch`, `combat.fall`, `combat.revive`, `combat.wake`; `combat.carry` → `ui.tap`.
`kindOfDelta` kennt die Sammlung `fight`: nur `fight` → `combat.carry` oder `thread.revive` (mit `revived`), `fight` + `energy`
+ Figurenzug → `combat.wake`, `creature` + `fight.swing` → `combat.hit`.

Katalog: `parts` um `glimmer/content/creatures.js` und `glimmer/sim/creatures.js` ergänzen (dann ist `0a` grün).

Plan: 7K in `plan/glimmertal/arbeitspakete.md` nach der Integration abhaken.

## Nicht geprüft

- Der Anschluss in `play.js`, `hud.js` und `sounds.js` (gehört der Integration); die Testseite zeichnet wie die Partie es
  danach täte.
- Echtzeit-Netz zwischen zwei Geräten: der Browserlauf reicht Deltas zwischen zwei Kontexten selbst weiter.
- Gefallene Figur liegt nicht, sie steht (keine Liegehaltung in `figure.js`).
- Welten mit Generator 2 nur als Rauchprobe in Node (Schatten entstehen), keine Messung.
- Wesen der Gegenden nur in der Reihe (`galerie.png`) und rein geprüft, nicht im Spielfluss ihrer Gegend gemessen.
