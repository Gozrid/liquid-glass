# 2T · Hofklang · Bericht

**Paket:** 2T (T, Klang) · **Vertrag:** [technik.md](../../../technik.md) 11.6, dazu 11.11 „Anzeige und Klang“ und 11.12 (T) · **Basis:** Branch `glimmer/2t` bei `07f567d` (Glimmertal Phase 2: Korrekturen aus dem Prüftor der Hofprobe übernehmen) · **Testserver:** `http://127.0.0.1:8006`

**Ergebnis:** Alle 27 Namen aus dem Mindestumfang von `SOUNDS` haben einen eigenen, kurzen, weichen Klang aus Code. Die Musik hat je Jahreszeit ein eigenes Stück, nachts und bei Regen eine leisere, spärlichere Stimmung und blendet über zwei Sekunden. Prüftor bestanden: 18 von 18 eigenen reinen Prüfungen, 48 von 48 Browserprüfungen. Von allen 307 reinen Prüfungen bestehen 306. Es fehlt nur die erwartete `parts`-Prüfung aus `0a`, weil die zwei neuen Dateien noch nicht im Katalog stehen.

## Dateien

| Datei | Art | `parts` (relativ zu `store/apps/`) |
| --- | --- | --- |
| `assets/js/os/store/apps/glimmer/audio/sounds.js` | neu, Lieferung | `glimmer/audio/sounds.js` |
| `assets/js/os/store/apps/glimmer/audio/music.js` | neu, Lieferung | `glimmer/audio/music.js` |
| `plan/glimmertal/tests/unit/2t.test.mjs` | neu, Prüfung | – |
| `plan/glimmertal/tests/browser/2t.mjs`, `browser/pages/2t.html` | neu, Prüfung und Testseite | – |
| `plan/glimmertal/tests/fixtures/fake-audio.mjs` | neu, Ersatz-AudioContext für Node | – |
| `plan/glimmertal/berichte/2t/2026-12-02-01/` | dieser Bericht, `protokoll.txt`, `unit-protokoll.txt`, `messwerte.json`, `klaenge.png`, `musik.png` | – |

Keine bestehende Datei geändert. Beide Module importieren `assets/js/core/forge.js` (Rechenkern der Klangschmiede, liegt im Offline-Bestand von `sw.js`), `music.js` dazu `SEASONS` aus `sim/clock.js`. Beide laden in Node ohne DOM.

## Signaturen und Datensätze

```text
audio/sounds.js [T]
  SOUNDS = [27 Namen in der Reihenfolge des Mindestumfangs]      wächst nur am Ende
  LOOPS = ['rain', 'water'] · MAX_VOICES = 16 · NEAR = 2 · FAR = 24
  KIND_SOUND   = { [Aktionsart]: name oder null }     genau die 34 Arten aus 8 bis 11 (Tabelle unten)
  SYSTEM_SOUND = { 'sys.day': 'morning', 'sys.trade': 'coins', 'sys.farm': null, 'sim.flush': null, 'content.2': null }
  soundOf(cause, kind?, detail?) → name oder null
  kindOfDelta(delta) → Aktionsart oder null                        Zusatz: Art einer fremden Aktion aus dem Inhalt
  soundOfDelta(delta, kind?) → name oder null                      Zusatz: soundOf, sonst über kindOfDelta
  spatial(pos, listener, yaw) → { gain, pan, dist }                Zusatz, rein
  renderSound(name, sampleRate = 48000) → Float32Array             Zusatz, rein und bestimmt
  createSounds({ context? }) → { resume() → boolean, play(name, { pos?, gain? }) → boolean, setListener(pos, yaw),
                                 setVolume(0…1), stats(), dispose() }
  stats() → { running, played: { [name]: n }, voices, total, silent, evicted, loops: { rain, water }, volume, max }

audio/music.js [T]
  STYLES = { spring, summer, autumn, winter } · WEATHERS · FADE = 2 · MAX_VOICES = 16 · PHRASE_BEATS = 8 · SECTION_PHRASES = 4 · LEVEL = 0.32
  normScene(scene) · styleOf(scene) · moodOf(scene) · sceneSeed(scene) · createScore(seed, style) · renderNote(timbre, midi, sr, dur)
  createMusic({ context?, timers? }) → { resume() → boolean, setScene(scene oder null), setVolume(0…1), pump(ahead = 1.5) → n,
                                         stats(), dispose() }
  stats() → { running, scene, voices, piece: { seed, season, root, bpm, lead } oder null, mood: { gain, density, filter, bass, pad },
              phrases, scheduled, skipped, changes, fading, volume, max }
```

- **`context`** ist bei beiden wahlfrei: ein `AudioContext`, ein `OfflineAudioContext`, ein Ersatz oder eine Funktion, die ihn liefert. Benutzt wird er erst in `resume()`. Ohne Angabe legt `resume()` einen eigenen `AudioContext` an und `dispose()` schließt ihn. Einen übergebenen schließt `dispose()` nicht. Ohne Web Audio (Node) liefert `resume()` `false`, alles zählt weiter.
- **Zählung.** `play` zählt jeden bekannten Namen in `played`, Dauerklänge nur mit `gain > 0`. Ohne Kontext, vor `resume()`, bei Lautstärke 0 oder weiter als 24 Blöcke entsteht keine Stimme, der Klang zählt dann zusätzlich in `silent`. Unbekannte Namen und alles nach `dispose()` liefern `false`.
- **Ort.** `spatial`: bis 2 Blöcke volle Stärke, danach `(1 − x)²` mit `x = (d − 2) / 22`, ab 24 still. Seite aus dem Rechts-Vektor `[cos yaw, 0, −sin yaw]` (8.1), höchstens ±0,85. Ohne `pos` oder ohne Hörposition: am Ohr. `setListener` führt den Bach (`water` mit `pos`) nach.
- **Dauerklänge.** `play('rain', { gain })` blendet in 0,5 s auf die Stärke, ein weiterer Aufruf stellt sie nach, `gain 0` blendet aus und beendet. Ein vor `resume()` gesetzter Dauerklang beginnt mit `resume()`.
- **Stimmen.** Höchstens 16 je Modul. Beim 17. Klang weicht die Stimme mit dem kleinsten Restpegel (Pegel mal verbleibender Anteil der Dauer), bei Gleichstand die älteste, mit 30 ms Ausblendung. Dauerklänge weichen nie.
- **Ausgang der Klänge.** Lautstärke → weicher Begrenzer (`WaveShaperNode`: bis 0,6 unverändert, darüber weich bis höchstens 0,98, Eingang bis 4) → Ziel. Ein `DynamicsCompressorNode` war im ersten Lauf drin und hat kurze Klänge unberechenbar gedämpft (`block.set` −12 dB), deshalb die feste Kennlinie.
- **Musik.** Stück je Ort und Jahreszeit (`sceneSeed` aus `place` und `season`), Stimmung aus `night` und `weather`. Neuer Ort oder neue Jahreszeit: altes Stück blendet in 2 s aus (seine Töne enden spätestens dann), das neue in 2 s ein. Nur Nacht oder Wetter: dasselbe Stück, Pegel und Filter gleiten in 2 s, die Dichte gilt für die nächsten Töne. `setScene(null)` blendet aus. Der Zeitgeber (250 ms, plant 1,5 s voraus) läuft nur mit `timers` (Vorgabe: an, außer bei `OfflineAudioContext`). Nach einer Pause holt die Musik nichts nach.

| Jahreszeit | Grundton | Tonvorrat (Melodie) | Akkorde | Tempo | Klangfarbe |
| --- | --- | --- | --- | --- | --- |
| Frühling | D4 | Dur (Pentatonik) | I IV V vi | 80 | Harfe |
| Sommer | C4 | Dur | I IV V ii vi | 92 | Marimba |
| Herbst | A3 | Dorisch | i IV VII III | 72 | Filzklavier |
| Winter | E4 | Moll (Pentatonik) | i VI III VII iv | 60 | Glocke |

Stimmung (`moodOf`): Tag `gain 1`, Dichte 0,92, Filter 6500 Hz, Bass. Nacht `gain 0,55`, Dichte 0,42, Filter 1900 Hz, ohne Bass, Fläche zweistimmig. Wetter multipliziert: Regen 0,65/0,65/0,6, Gewitter 0,5/0,5/0,5, Schnee 0,9/0,85/0,9, Nebel 0,8/0,8/0,75 (Pegel/Dichte/Filter).

**Keine Schleife.** Phrasen zu 8 Schlägen, vier bilden einen Abschnitt. Ein Abschnitt kehrt höchstens einmal wieder (einzelne Töne wandern), dann folgt einer mit neuer Akkordfolge und neuem Rhythmus, die Lage der Melodie wandert. Die Dichte der Stimmung entscheidet über einen festen Wert `k` je Ton, die Folge selbst hängt nicht von der Stimmung ab.

### Welche Art welchen Klang ergibt (`KIND_SOUND`)

| Klang | Aktionsarten |
| --- | --- |
| `block.set` | `block.set`, `ghost.accept` |
| `block.remove` | `block.remove`, `farm.clear` |
| `ui.tap` | `inventory.bar`, `look.set`, `ghost.set`, `ghost.remove`, `ghost.clear`, `rest.stop` |
| `gesture` | `gesture.show`, `animal.pet` ohne Tierangabe |
| `thread.hold` · `thread.release` | `thread.hold` · `thread.release` |
| `farm.harvest` | `farm.harvest`, `seed.take`, `animal.collect` ohne Tierangabe |
| `farm.till` · `farm.sow` · `farm.water` · `can.fill` | jeweils die gleichnamige Art |
| `rest` | `rest.start` |
| `animal.feed` | `animal.feed`, `animal.place` ohne Tierangabe |
| `animal.chicken` … `animal.sheep` | `animal.place`, `animal.pet`, `animal.collect` mit Tierangabe (`detail`) |
| `hive.collect` | `hive.collect` |
| `craft.make` | `craft.make`, `craft.start`, `craft.collect` |
| `food.eat` | `food.eat` |
| `ship.put` | `ship.put`, `ship.take`, `order.collect` |
| `coins` | `order.place`, `cause 'sys.trade'` |
| `morning` | `cause 'sys.day'` |
| still (`null`) | `gesture.stop`, `cause 'sys.farm'`, `'sim.flush'`, `'content.2'` |
| nicht über `soundOf` | `reject` (eigene Ablehnung), `step`, `rain`, `water` (Integration spielt sie direkt) |

## Aufrufe und Ergebnisse

Aus der Wurzel der Arbeitskopie, Node 26.13.1, Playwright 1.65.1:

```sh
node --test plan/glimmertal/tests/unit/2t.test.mjs        # 18 von 18
node --test plan/glimmertal/tests/unit/                   # 306 von 307 (nur 0a parts, erwartet)
GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8006 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright \
  node plan/glimmertal/tests/browser/2t.mjs                # 48 von 48, Konsole ohne Unerwartetes
```

Am Basis-Commit bestanden 289 von 289 reinen Prüfungen. Dazu kommen 18 eigene. Die eine Ablehnung ist `0a` „Katalog: Eintrag unter Spiele, parts nennt genau die ausgelieferten Dateien“. Es fehlen genau `'glimmer/audio/music.js'` und `'glimmer/audio/sounds.js'` (`unit-protokoll.txt`).

**Reine Prüfungen** (`unit/2t.test.mjs`, Ersatzkontext `fixtures/fake-audio.mjs`): Tabelle und Reihenfolge. Rezepte: bestimmt, Spitze 0,28 bis 0,5, Klangschwerpunkt unter 3,5 kHz, Einzelklänge 0,07 bis 1,25 s mit stillen Rändern, nahtlose Schleifen, kein Paar gleicht sich zugleich in Dauer, Schwerpunkt und Pegel. Weitere Prüfungen:

- `soundOf` für alle 34 Arten, als Objekt mit Art und als String, und jede Regel aus `baseRules` und `farmRules` des Basisstands hat einen Eintrag. Dazu `kindOfDelta` für 27 Deltaformen aus 9 bis 11.
- Zählung ohne Kontext. Kein Knoten vor `resume()`, die Lieferfunktion wird genau einmal gerufen. Ein eigener Kontext wird angelegt und geschlossen. Lautstärke 0.
- Stimmenbegrenzung: 40 Klänge ergeben 16 Stimmen und 24 verdrängte. Die leise weicht vor der älteren lauten, bei Gleichstand die älteste, mit 30 ms Ausblendung. Dauerklänge weichen nie.
- Ort und Entfernung: Abfall, still ab 24, Seite bei `yaw` 0 und π/2, der Bach folgt dem Blick.
- Musik: vier verschiedene Stile, Stimmung, Startwerte. Die Partitur ist bestimmt, bleibt im Tonvorrat und hat keine Periode bis 60 s. In jeder Jahreszeit sind alle 18 Zehn-Sekunden-Fenster der ersten drei Minuten verschieden, Lage und Harmonie wandern.
- Szenenwechsel im Ersatzkontext: Das alte Stück steht nach 1 s auf halbem und nach 2 s auf null Pegel, kein Ton danach, das neue blendet ein. Der Wechsel zur Nacht hält das Stück, ohne Bass und mit weniger Tönen. Lautstärke 0, `null`, `dispose`, Zeitgeber.

**Browser** (`browser/2t.mjs`, alles in `OfflineAudioContext`, Messwerte in `messwerte.json`):

- Echter `AudioContext` erst mit `resume()`, je Modul genau einer. Dabei spielt kein Klang, die Lautstärke wird vor `dispose()` auf 0 gestellt.
- Jeder Klang einzeln: Spitze −9 bis −14 dBFS, rms über den hörbaren Teil −17,7 bis −31 dBFS, Einsatz unter 6 ms, hörbar 0,05 s (`ui.tap`) bis 1,12 s (`rest`). `rain` und `water` klingen 3 s lang durchgehend.
- Ort: Kuh sechs Blöcke rechts +18,5 dB rechts, links −18,5 dB. Nach Drehung um π/2 liegt −Z rechts. Von 2 auf 12 Blöcke −10,5 dB, bei 30 Blöcken still und gezählt.
- Gedränge: 50 Einzelklänge zugleich ergeben 16 Stimmen und 34 verdrängte, Spitze −0,2 dBFS (der Begrenzer hält unter 0,98).
- Musik, je zehn Sekunden: Frühling −26,9, Sommer −28,4, Herbst −27,2, Winter −28,1 dBFS rms. Spitze um −13 dBFS, zu 99 % klingend, höchstens 9 Stimmen, Einblenden sichtbar (erste Sekunde 5,8 bis 12,6 dB leiser als die vierte).
- Nacht: −33,7 dBFS und 12 statt 19 Töne. Regen: −32,1 dBFS und 16 Töne.
- Wechsel Frühling → Winter bei 6 s: je Sekunde zwischen −24 und −31 dBFS, keine Lücke, kein Sprung.

**Gesehen.** `klaenge.png` zeigt Wellenform und Spektrogramm (0 bis 8 kHz) jedes Klangs, `musik.png` die Musikproben. Die Hofklänge liegen fast ganz unter 3 kHz. Nur Säen, Futter und Regen haben feine Körner darüber, alle mit weichem Ende. Tierlaute sind als Ruffolgen mit Vibrato erkennbar (Huhn dreimal kurz, Kuh tief und lang). Der Morgen steigt auf, die Gute Nacht fällt ab. In der Musik sind Melodie, Fläche und Bass getrennt zu sehen. Nachts und bei Regen fehlen sichtbar Töne, der Wechsel bei 6 s verläuft ohne Loch.

## Abweichungen vom Vertrag

Alle sind rückwärtsverträglich: Die Namen und Formen aus 11.6 gelten unverändert.

1. **`soundOf(cause, kind?, detail?)`** statt `soundOf(cause)`. Eine Aktion trägt in `delta.cause` nur `{ actorId, actionId }`, deshalb nennt `kind` die Art (so verlangt der Auftrag). `detail` nennt bei Tieraktionen die Tierart, sonst kann nur ein allgemeiner Klang erklingen. `soundOf('farm.till')` mit einer Art als String geht ebenfalls (Beispiel im Vertrag).
2. **Zusätzliche Exporte**: `kindOfDelta`, `soundOfDelta`, `spatial`, `renderSound`, `KIND_SOUND`, `SYSTEM_SOUND`, `LOOPS`, `MAX_VOICES`, `NEAR`, `FAR`. Für die Musik: `STYLES`, `normScene`, `styleOf`, `moodOf`, `sceneSeed`, `createScore`, `renderNote`, `pump`, Konstanten. `stats()` trägt zusätzliche Felder.
3. **`context` darf eine Funktion sein**, damit Klang und Musik sich einen erst bei der Nutzereingabe angelegten Kontext teilen können.
4. **16 Stimmen je Modul**: Klänge und Musik haben je höchstens 16. Die Musik braucht in den Messungen höchstens 9.

## Offene Punkte für die Integration

- **Katalog:** `glimmer/audio/sounds.js` und `glimmer/audio/music.js` in `parts` aufnehmen, dann ist `0a` grün. Den Baum in technik.md Abschnitt 1 (`audio/ [T]`) um die zwei Dateien ergänzen.
- **Ein Kontext für beide (empfohlen):** `let ac = null; const audio = () => (ac ??= new AudioContext());`, dann `createSounds({ context: audio })` und `createMusic({ context: audio })`. `resume()` beider bei der ersten Nutzereingabe (Klick oder Taste im Spiel). Beim Schließen `dispose()` beider und `ac?.close()`, denn ein übergebener Kontext wird nicht geschlossen. Ohne gemeinsamen Kontext legt jedes Modul einen eigenen an, das geht auch.
- **Klang je Revision (11.11):** Für die eigene Aktion ist die Art bekannt: `soundOf(delta.cause, kind, records.animal[payload.id] ?? payload.itemId)`. Für Revisionen der anderen Figur kennt das Gastgerät die Art nicht: `soundOfDelta(delta)` liest sie aus den Sammlungen (Tierstimme aus `records.animal`). Nicht eindeutig sind nur Revisionen, die allein `inventory` ändern (z. B. `craft.make`, `inventory.bar`), sie bleiben still. Abgelehnte Aktionen (nur `lastActions`) ergeben `null`, die eigene Ablehnung spielt `reject`. Abspielen mit `play(name, { pos: Fußpunkt der handelnden Figur })`, Hörposition je Bild mit `setListener(auge, yaw)` der eigenen Figur.
- **`sys.trade`** ergibt jeden Morgen `coins`, auch ohne Verkauf. Wer nur bei Erlös klingeln will, prüft `ledger.earned > 0` und spielt sonst nichts.
- **Szene je Bild oder bei Änderung:** `music.setScene({ place: placeId des Orts der eigenen Figur, season: calendarOf(day).season, weather: weatherOf(seed, day), night })`. Gleiche Szenen sind kein Wechsel, ein Aufruf je Bild ist billig. `night` legt die Integration fest (Vorschlag: zwischen 20:00 und 06:00 Spielzeit). Im Menü und in der Lobby `setScene(null)`.
- **Dauerklänge:** `play('rain', { gain: weather.strength })` bei Regen oder Gewitter, sonst `gain 0`. `play('water', { pos: nächste Wasserzelle, gain })` nahe am Bach (z. B. über `water.cells`), weiter weg `gain 0`. Schritte (`step`) nach zurückgelegtem Weg der eigenen Figur, leise.
- **Lautstärke im Spielmenü:** `sounds.setVolume(v)` und `music.setVolume(v)`, gemerkt je Gerät (11.11).

## Nicht geprüft

- **Gehört hat niemand etwas.** Alle Läufe waren stumm (`--mute-audio`, `MUTE`, `OfflineAudioContext`). „Angenehm“ und „erkennbar“ stützen sich auf Messwerte (Pegel, Dauer, Klangschwerpunkt, Einsatz) und die Spektrogramme, nicht auf ein Urteil mit Ohren. Eine Hörprobe mit den Spielerinnen gehört zur Abnahme.
- Wiedergabe in einem echten, laufenden `AudioContext` über Minuten: Zeitgeber im Hintergrundtab, Safari und iPad (`webkitAudioContext`, Autoplay-Regeln).
- Das Zusammenspiel im integrierten Spiel: `play.js` und `session.js` rufen die Module noch nicht auf.
- Last: Rechenzeit der Puffer im Spiel. In Node braucht ein Klang 0,2 bis 15 ms, er wird beim ersten Abspielen einmal gerechnet und dann gehalten. Musiktöne werden je Tonhöhe gerechnet und gehalten.
