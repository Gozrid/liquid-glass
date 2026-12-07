# 7T · Klang und Musik · Bericht (07.12.2026)

Auftrag: [phase-7/7t.md](../../../auftraege/phase-7/7t.md) · Vertrag: [technik.md](../../../technik.md) 16.2, 11.6, 11.11.

**Gehört hat die Klänge und Stücke noch niemand.** Alle Läufe waren stumm (Chromium mit `--mute-audio`, `MUTE`, `GLIMMER_TON` ungesetzt, nur `OfflineAudioContext`, in Node nur gerechnete Puffer). Geprüft sind Pegel, Dauer, Einsatz, Spektrum, Stimmenzahl und Überblendung, nicht ob es schön klingt. Zum gezielten Hineinhören stehen unten je Klang und Stück ein Halbsatz.

## Basisstand

Branch `glimmer/7t`, Basis `d6c4c72`. `main` vor der Lieferung zusammengeführt: unverändert („Already up to date“).

## Geänderte und neue Dateien

| Datei | `parts`-Pfad | Art |
| --- | --- | --- |
| `assets/js/os/store/apps/glimmer/audio/sounds.js` | `glimmer/audio/sounds.js` | geändert (schon in `parts`) |
| `assets/js/os/store/apps/glimmer/audio/music.js` | `glimmer/audio/music.js` | geändert (schon in `parts`) |
| `plan/glimmertal/tests/unit/7t.test.mjs` | – | neu |
| `plan/glimmertal/tests/browser/7t.mjs` | – | neu, nutzt die Testseite `browser/pages/2t.html` unverändert |
| `plan/glimmertal/tests/unit/2t.test.mjs` | – | eine Zeile angepasst (siehe unten) |
| `plan/glimmertal/berichte/7t/2026-12-07-01/` | – | Lauf 7t: Protokoll, Messwerte, drei Bilder, dieser Bericht |
| `plan/glimmertal/berichte/2t/2026-12-07-7t-01/` | – | Wiederholungslauf von `browser/2t.mjs` mit den neuen Klängen |

Keine neuen Dateien unter `store/apps/glimmer/`, `parts` bleibt gleich.

## Schnittstellen (tatsächlich)

### `audio/sounds.js`

- `SOUNDS`: 27 bisherige Namen unverändert, danach als Block mit Kommentarzeile „7T“ 20 neue:
  `village.talk`, `shop.buy`, `village.gift`, `village.quest`, `village.festival`, `story.agree`, `story.step`, `story.chapter`, `story.gift`, `story.strike`, `story.solve`, `gift.form`, `gift.water`, `gift.stone`, `gift.light`, `blueprint.copy`, `blueprint.place`, `balloon`, `cache.open`, `lore.read`. Keine neuen Dauerklänge.
- `KIND_SOUND` (Anhang 7T): `village.talk` → village.talk · `village.gift` → village.gift · `village.quest.accept`, `village.quest.complete`, `village.side` → village.quest · `village.festival` → village.festival · `shop.buy` → shop.buy · `shop.sell` → coins · `chest.put`, `chest.take` → ship.put · `story.agree` → story.agree · `story.strike` → story.strike · `story.peaceful` → ui.tap · `form.place` → gift.form · `gift.water|stone|light` → gift.water|stone|light · `story.travel` → balloon · `blueprint.copy` → blueprint.copy · `blueprint.place` → blueprint.place · `blueprint.remove` → ui.tap · `cache.open` → cache.open · `lore.read` → lore.read.
- `SYSTEM_SOUND` ergänzt um `sys.content`, `content.3` … `content.5` (alle still).
- Neu `MILESTONES = ['story.gift', 'story.chapter', 'story.solve', 'story.step']` und `milestoneOf(delta)`: Fortschritt der Geschichte allein aus dem Inhalt einer Aktionsrevision. Vorrang: neue `ability` → story.gift · ein Kapiteldatensatz rückt auf `frei` → story.chapter · Schritt rückt vor und Blöcke werden Luft ohne Inventar (openPassage) → story.solve · sonst vorgerückter Schritt → story.step. Eine abgeschlossene Nebengeschichte (`sideStory[personId].step === 'frei'`, Nachtrag 6D) → story.step. Ein Folgejahr-Fest (`villageFestival` in derselben Revision) behält den Festklang. Systemrevisionen und Ablehnungen: null.
  „Vorgerückt“ heißt: Datensatz `story` ohne `votes` und `encounter`, `done` nicht leer, `step` nicht in `done` (so liefern es `nextRecord` in `sim/story.js` und `withChapter`). Wahl, Treffer und das Versetzen des Startsteins (`done` noch leer) zählen nicht.
- `soundOfDelta(delta, kind?)`: Systemrevision → `SYSTEM_SOUND`; sonst geht ein Meilenstein jeder Art vor, auch einer Hofaktion, die einen Kapitelschritt erfüllt; danach wie bisher. Damit hängt der Klang einer Revision nur vom Delta und der mitgesandten Art ab.
- `kindOfDelta(delta)` kennt zusätzlich: `villageFestival`, `sideStory` (→ village.side), `villageQuest` (stage → accept/complete), `villageTalk` (mit Inventar → village.gift), `chest`, `cache`, `lore`, `blueprint` (Wert → copy, null → remove), `purse`+`inventory` (→ shop.buy), `storySettings`, `story` (Treffer → story.strike, sonst story.agree), Blöcke ohne Inventar (`block.water` → gift.water, `block.lichtsaat` → gift.light, eine Gelände- oder Luftzelle → gift.stone), mehrere Blöcke mit Inventar (gleich → form.place, gemischt → blueprint.place), nur `actors`/`clock` → story.travel.
- Neu `AMBIGUOUS`: Gruppen von Arten, die dasselbe Delta schreiben (siehe Abweichungen).

### `audio/music.js`

- `SCENES = ['hof', 'lindhain', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'himmelsinseln', 'hoehle', 'fest', 'abspann']`.
- `sceneOf({ placeId, festival, cave, credits }) → Szene` (String für `setScene({ place })`). Vorrang: `credits` → `abspann` · `festival` (wahr oder Festobjekt) nur in Lindhain → `fest` · `cave` → `hoehle`, außer im Kammgebirge (dessen Mine gehört zum Gebirgsstück) · sonst der Ort: `weidenhang` → `hof`, `stollen` → `hoehle`, die Ortskennungen selbst, alles Unbekannte und `null` → `hof`.
- `placeAt(places, pos) → Orts-ID | null`: kleinster Kasten aus `[{ place: { id, size }, origin }]` (Form von `places` in `play.js`), der `floor(pos)` enthält.
- `PLACE_STYLES` (je Szene außer Hof), `SEASON_TINT`, `TIMBRES`. `styleOf` liefert für den Hof und unbekannte Orte wie bisher den Stil der Jahreszeit (bitgleich geprüft gegen `d6c4c72`: Stil, Stimmung, Startwert, Partitur, Töne der Hof-Klangfarben, alle 27 alten Klänge). `stats().piece` trägt zusätzlich `place` und `pad`.
- Wiedergabe: neue Klangfarben je Ort, Fest mit Trommel und Schellen (Teil `perc`). Zwei kleine Korrekturen am Stimmenhaushalt, die auch den Hof betreffen, ohne seine Töne zu ändern: Eine verdrängte Stimme blendet jetzt vor dem Einsatz des neuen Tons aus statt danach, und beim Szenenwechsel entfallen vorausgeplante Töne des alten Stücks, die noch nicht begonnen haben (klingende blenden weiter in 2 s aus). Vorher konnten bis zu 35 ms lang 17 Quellen gleichzeitig laufen.

| Szene | Tonvorrat | Tempo (Frühling) | Melodie / Fläche | Dichte (Melodietöne je Minute, gerechnet) |
| --- | --- | --- | --- | --- |
| Hof | wie bisher je Jahreszeit | 60–92 | Harfe, Marimba, Klavier, Glocke | 54 (Frühling) |
| Lindhain | B♭ mixolydisch | 100 | Laute / Fläche | 72 |
| Altwald | H dorisch | 68 | Holzflöte / Streicher | 34 |
| Spiegelsee | E♭ lydisch | 56 | Glas / Fläche | 16 |
| Kammgebirge | Cis-Moll pentatonisch | 76 | Horn / Bordun | 34 |
| Dämmermoor | F phrygisch | 52 | Rohrblatt / Bordun, spärlich | 12 |
| Himmelsinseln | E lydisch | 86 | Celesta / Chor, ohne Bass, ohne Wetter | 40 |
| Höhle | C phrygisch | 46 | Tropfen mit Widerhall / Bordun, ohne Bass, ohne Wetter, Nacht und Jahreszeit | 12 |
| Fest | F-Dur | 116 | Fiedel, Trommel, Schellen | 136 |
| Abspann | Fis-Dur pentatonisch | 64 | gedämpftes Klavier / Streicher, ohne Wetter, Nacht und Jahreszeit | 42 |

Jahreszeit tönt die Ortsstücke (Sommer 5 % schneller und heller, Herbst und Winter langsamer und dunkler). Nacht und Wetter wirken wie am Hof.

## Zum Hineinhören (niemand hat es gehört)

Klänge: `village.talk` zwei gemurmelte Silben, die zweite fragt nach oben · `shop.buy` zwei Münzen, Beutelplumps, Ladenglöckchen · `village.gift` Papierrascheln, dann eine warme große Terz aufwärts · `village.quest` Federkratzen, drei Töne steigen um eine Quarte · `village.festival` Schellenkranz, vier gezupfte Töne und ein Schlussakkord · `story.agree` zwei Glimmerglocken im Quintabstand · `story.step` schwebender A-Dur-Dreiklang steigt, oben eine Glocke · `story.chapter` Akkord schwillt an, fünf Glocken bis zur Oktave · `story.gift` Obertöne gleiten aufwärts, dann blüht ein heller Akkord mit Funkeln · `story.strike` dumpfer Holzschlag, der Wächter brummt tief · `story.solve` Stein mahlt, Klick, zwei helle Töne aufwärts · `gift.form` vier Klötze stapeln sich, ein Summen trägt sie · `gift.water` Blasen glucksen aufwärts, kleiner Platscher · `gift.stone` tiefes Grollen, rieselnde Kiesel · `gift.light` sanft steigendes Glühen mit feinem Funkeln · `blueprint.copy` Abtaster streicht hinauf, zwei Häkchen, Papier · `blueprint.place` sechs Klötze purzeln abwärts, ein Glöckchen · `balloon` Brenner faucht auf, Wind, ein Ton hebt sich · `cache.open` Deckel knarrt, fällt zu, Münzen klimpern · `lore.read` Hauch aus dem Stein, alte leere Quinte, ferne Glocke.

Stücke: Hof wie bisher · Lindhain munter gezupft, wie ein Marktvormittag · Altwald ruhige Flöte über weichen Streichern · Spiegelsee langsame, glasklare Einzeltöne mit langem Nachklang · Kammgebirge weites Horn über dunklem Bordun · Dämmermoor wenige dunkle Rohrblatttöne, geheimnisvoll · Himmelsinseln helle Celesta über gehauchtem Chor, schwerelos · Höhle einzelne Tropfen mit Widerhall über leisem Brummen · Fest schnelle Fiedel mit Rahmentrommel und Schellen · Abspann gedämpftes Klavier über Streichern, warm und langsam.

## Prüfungen (Node 26.14.0, macOS, Playwright aus der Hauptarbeitskopie, Port 8029)

| Aufruf | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/` | 546 bestanden, 0 fehlgeschlagen (vorher 530, neu 16 in `7t.test.mjs`) |
| `GLIMMER_ROOT=… GLIMMER_URL=http://127.0.0.1:8029 GLIMMER_PLAYWRIGHT=… python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7t.mjs` | 47 bestanden, 0 fehlgeschlagen, Konsole ohne Unerwartetes ([Protokoll](protokoll.txt), [Messwerte](messwerte.json)) |
| dasselbe mit `browser/2t.mjs` | 68 bestanden, 0 fehlgeschlagen ([Lauf](../../2t/2026-12-07-01/protokoll.txt)), prüft alle 47 Namen |

`7t.test.mjs` prüft: neue Klänge bestimmt, Spitze 0,25–0,55, rms > 0,03, Dauer ≤ 1,3 s, Ränder still, Einsatz < 30 ms, unterscheidbar von allen 47 · jede Regelart aus `sim/` (base, form, gift, farm, craft, trade, shop, chest, village, story) und jede Art aus 12–16 hat eine Zuordnung · Gleichheit Gastgeberin/Gastgerät mit echten Regeln (zwei Simulationen, `applyDelta`): alle drei Gaben in beiden Richtungen, Formstab, Setzen, Abbauen, Zustimmung, Gabe, Kapitelende, Startstein, Brücke, Wächtertreffer und Sieg, Rätsel für zwei mit Durchgang, friedliches Rätsel, Spielweise · nachgebaute Deltas für Dorf, Laden, Truhe, Nebengeschichte, Ballon, Blaupausen, Schatzkiste, Inschrift · Meilenstein-Vorrang · `sceneOf` (25 Fälle), `placeAt` · Tonvorrat, Tempo (≥ 4 bpm Abstand) und Klangfarbe (Schwerpunkt, Ausklingen, Einschwingen) jedes Orts gegen jeden Ort und jede Hof-Jahreszeit, Dichte (Höhle und Moor spärlich, Fest am dichtesten) · alle 10 Szenen × 4 Jahreszeiten bestimmt, keine Wiederholung bis 60 s, ≥ 15 verschiedene Zehn-Sekunden-Fenster in 3 Minuten, Tonraum und Harmonie wandern · Färbung durch Jahreszeit, Nacht, Wetter · neue Klangfarben · Ortswechsel-Kette im Ersatzkontext (Überblendung 2 s, nie mehr als 16 Quellen).

`browser/7t.mjs` (stumm, `OfflineAudioContext`): 20 neue Klänge einzeln, Gedränge aller Klänge (16 Stimmen, Spitze −0,2 dBFS), jede Szene 10 s (Spitze −12 bis −19 dBFS, rms −26 bis −33 dBFS, höchstens 12 Stimmen, Pegel −5,4 bis +1,1 dB gegenüber dem Hof), sechs Ortswechsel bei 6 s (keine Sekunde unter −42 dBFS, kein Sprung über 9 dB, höchstens 12 Stimmen). Bilder: [Klänge](klaenge-7t.png), [Orte](musik-orte.png), [Wechsel](wechsel.png) angesehen, Wellenformen und Spektren passen zu den Beschreibungen.

## Anpassung einer bestehenden Prüfung

`unit/2t.test.mjs`, Test „soundOf: jede Aktionsart aus 8 bis 11“: verlangte, dass `KIND_SOUND` **genau** die Arten aus 8–11 enthält. Jetzt: jede Art aus 8–11 hat ihren Eintrag (der Anhang 12–16 wird in `7t.test.mjs` geprüft). Sonst nichts geändert.

## Abweichungen vom Vertrag

1. **Faden ohne neuen Namen.** Der Auftrag nennt „Faden“ unter den Gaben. Dafür gibt es seit 2T `thread.hold` und `thread.release`. Ich habe keinen dritten Fadenklang angehängt. Soll die Gabe beim Halten anders klingen, wäre das ein weiterer Anhang.
2. **Meilenstein geht vor die Art.** `soundOfDelta` spielt bei vorgerücktem Kapitelschritt den Meilenstein statt des Aktionsklangs (z. B. `village.quest.complete` für Hedda schließt den Prolog → `story.chapter`; eine Hofaktion, die einen Hofprobe-Schritt erfüllt → `story.step`). Weiter genau ein Klang je Revision. Beispiel: `{ cause: {actorId:'b',actionId:4}, records: [{collection:'story',id:'altwald',value:{step:'frei',done:['start','gabe']}}, {collection:'ability',id:'formstab',value:{from:'altwald'}}] }` → `story.gift`.
3. **Rätsel gelöst** klingt nur, wenn der Abschluss einen Durchgang öffnet (Stationsrätsel mit `openPassage`). Ein gelöstes friedliches Rätsel und der Sieg über den Wächter klingen als `story.step`: Das Delta unterscheidet sie nicht von einer Zustimmung (`nextRecord` verwirft `votes` und `encounter`).
4. **Mehrdeutige Deltas** (`AMBIGUOUS`): Mit der Art aus der Live-Nachricht (`play.js` sendet `kind` mit jedem Aktionsdelta) wählen beide Geräte immer denselben Klang. Nur ohne Art (ältere Nachricht) kann das Gastgerät abweichen: `shop.sell` klingt dann wie `shop.buy`, `gift.water stop` und `gift.light lift` wie `gift.stone` (eine Zelle wird Luft ohne Inventar), `blueprint.place` mit lauter gleichen Blöcken wie `form.place`, ein einzelner `form.place`-Block wie `block.set`, Formstab oder Blaupause über Bauvorschlägen wie `ghost.accept`, eine Gabe auf einer Zelle mit Bauvorschlag ebenfalls wie `ghost.accept`.
5. **Regeln aus Phase 6 und 7W** (`story.travel`, `blueprint.*`, `cache.open`, `lore.read`, `village.side`) sind nur mit nachgebauten Deltas nach technik.md 15, 16.1 und dem Nachtrag geprüft, nicht mit den echten Regeln. Annahmen: Ballon-Revision enthält außer `lastActions` nur `actors`/`clock`; `blueprint.place` schreibt keinen eigenen Datensatz; `cache.open` schreibt `cache[...]` plus Inventar; `lore.read` schreibt `lore[id]`; `village.side` schreibt `sideStory[personId]` (Abschluss mit `step: 'frei'`).

## Offene Punkte für die Integration

1. **`play.js` Zeile 1065** (heute `music.setScene({ place: 'hof', … })`, Szenenschlüssel in Zeile 1062). Vorschlag:

   ```js
   import { createMusic, sceneOf, placeAt } from './audio/music.js';          // Zeile 72
   …
   const night = minute >= 1260 || minute < 360;
   const top = world.skyTop(Math.floor(me.pos[0]), Math.floor(me.pos[2]));
   const place = sceneOf({
     placeId: placeAt(places, me.pos),                     // Ort der eigenen Figur
     festival: villageFestival(lastTick),                  // wirkt nur in Lindhain
     cave: top !== null && top > me.pos[1] + 4,            // Fels über dem Kopf (Schwelle: Entscheidung der Integration)
     credits: <Abspann wird gerade gezeigt>,               // 15.5, Schritt abspann
   });
   const sceneKey = date ? `${place}:${date.season}:${date.weather}:${night ? 1 : 0}` : place;
   if (sceneKey !== hudKey.scene) {
     hudKey.scene = sceneKey;
     music.setScene({ place, season: date ? date.season : 'spring', weather: date ? date.weather : 'sun', night });
     …
   ```

   Wichtig: der Ort muss in den Szenenschlüssel, sonst wechselt die Musik nicht. `placeAt` und `skyTop` reichen alle 20 Bilder. `places` ist die Liste aus Zeile 137 (enthält nach 6FIN auch `himmelsinseln`). Die `cave`-Schwelle schlägt unter Dächern nicht an, solange das Dach höchstens 4 Blöcke über den Füßen liegt. Wer Häuser sicher ausnehmen will, setzt `cave` nur außerhalb von Lindhain und Weidenhang.
2. Ein Folgejahr-Fest muss weiter `villageFestival` in seine Revision schreiben, sonst klingt es als `story.step` (Annahme zu 15.4).
3. Nach dem Zusammenführen von 6FIN, 6S, 6D, 7W: neue Aktionsarten, die dort zusätzlich entstehen, fehlen in `KIND_SOUND` und bleiben still. `7t.test.mjs` prüft alle Regelmodule, die er importiert; die neuen (`blueprintRules`, Regeln aus `sim/wild.js`) dort bitte in die Liste im Test „KIND_SOUND: jede Aktionsart …“ aufnehmen.

## Nicht geprüft

- **Niemand hat die Klänge oder die Musik gehört.** Ob etwas angenehm, passend oder zu laut empfunden wird, ist offen.
- Nicht im Spiel geprüft: Der Anschluss in `play.js` fehlt noch, also kein Ortswechsel im echten Spiel, kein Zwei-Profil-Lauf.
- Echte Regeln für Ballon, Blaupausen, Schatzkiste, Inschrift und Nebengeschichte (siehe Abweichung 5).
- Echte Lautsprecher und Hardware-Latenz, nur `OfflineAudioContext`.
