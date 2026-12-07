# 5F-Schatten · Übergabe vom 07.12.2026

Die Former-Gabe **Lichtsaat** hält jetzt auch sichtbar die Schatten fern. Nachts schweben über höchstens drei auseinanderliegenden, freien Hofbeeten durchscheinende Schattenfiguren. Sobald Lichtsaat im Wirkradius steht, verschwindet der Schatten über diesem Beet. Nach dem Aufnehmen kehrt er zurück. Die Schatten sind reine Darstellung: kein neuer Datensatz, keine neue Aktion, keine Protokolländerung und keine Wirkung auf Regeln.

## Basisstand und Vorgeschichte

- Arbeitskopie `plan/glimmertal/.lokal/worktrees/5berg`, Branch `glimmer/5berg`, vorgespult auf `623a3c6` (`main`).
- Ein früherer Subagent hatte am 04.12.2026 begonnen und wurde unterbrochen. Sein uncommitteter Entwurf ist vor dem Vorspulen unverändert gesichert: [entwurf-2026-12-04.diff](../2026-12-07-01/entwurf-2026-12-04.diff).
- **Abgebrochener Lauf [2026-12-04-01](../2026-12-04-01/messwerte.json).** Die Datei war 614 KB groß. Sie enthielt keine Bilddaten: 606 600 Bytes entfielen auf 1800 gleichlautende Konsoleneinträge (`pageerror` je Bild). Die Datei ist verdichtet, jede Meldung steht einmal mit ihrer Anzahl. Ursache des Fehlers war der unten beschriebene Namenskonflikt in `play.js`. Neue Läufe legen die Konsole nur noch als Zahl und höchstens acht verschiedene Beispiele ab und speichern Bilder als JPEG.

## Änderungen am vorgefundenen Entwurf

1. **Fehler behoben: `hof` war in der Bildschleife überdeckt.** `play.js` hatte die Ortsbox des Hofs als `const hof` neben `createPlay` angelegt. In `frame()` gibt es aber bereits `const hof = !!rec.calendar.main`. Der Entwurf übergab deshalb `true` an `shadowPropsOf`. Das löste den Absturz im Lauf vom 04.12. aus. Nach einer ersten Absicherung lieferte die Funktion stattdessen still eine leere Liste ([Lauf 2026-12-07-02](../2026-12-07-02/protokoll.txt), Bilder ohne Schatten). Die Ortsbox heißt jetzt `farmPlace`.
2. **`shadowPropsOf` abgesichert.** Bei fehlender Welt, fehlender oder unvollständiger Ortsbox, kaputten Feldern oder nicht ganzzahligen Zellen liefert die Funktion `[]`. Die Positionen der Props sind Kopien und keine Verweise in die Datensätze. Die Schranken stehen als `SHADOW_MAX = 3` und `SHADOW_GAP = 3` in den Exporten. „Friedlich“ wird wie in `sim/story.js` mit `=== true` geprüft. Kopfkommentar von `hof.js` ergänzt.
3. **Schwebehöhe angehoben.** Die Mitte liegt jetzt bei y + 1,45 statt y + 1,36. Der Rumpf tauchte vorher am Tiefpunkt der Schwebephase um 3,5 cm in die Beetkante ein. Die neue Unterkante liegt bei mindestens y + 1,055 und ist rein geprüft.
4. **Prüfungen erweitert und Browserprüfung neu aufgebaut** (siehe unten).

Unverändert übernommen sind die Auswahlregel, die Neuberechnung nur bei geänderten `field`-Datensätzen oder Blöcken (`absorb`) und beim Neuabgleich, die Nachtbedingung und das Aussehen. In der Kastenlage landen alle Schattenteile mit `alpha < 1` im Durchscheinend-Puffer. Er wird nach den festen Flächen mit Tiefentest gezeichnet, ohne Tiefe zu schreiben, und mit Rückseitenausblendung. Die Augen kommen zuletzt und liegen deshalb oben. Die Figur dreht sich zur Kamera.

## Geänderte Dateien und Exporte

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer/hof.js` | neu exportiert: `shadowsAtNight(records, minute) → Boolean`, `shadowPropsOf({ records, world, hof }) → [{ kind: 'shadow', pos }]`, `SHADOW_MAX`, `SHADOW_GAP`. Importiert `lightSeedNear` aus `sim/farm.js`. |
| `assets/js/os/store/apps/glimmer/play.js` | `farmPlace` (Ortsbox `weidenhang`) und Zwischenspeicher `shadowProps`, nachts an `props` angehängt. Zurückgesetzt bei `field`-Änderung, Blockänderung und Neuabgleich. |
| `assets/js/os/store/apps/glimmer/render/actors.js` | `shadowParts` (sechs Kästen), `propParts(prop, { …, eye })` mit Art `shadow`. In `drawProps` werden Schatten wie Felder und Aufträge sortiert und erhalten `frame.eye`. |
| `plan/glimmertal/tests/unit/5f-schatten.test.mjs` | 5 reine Prüfungen |
| `plan/glimmertal/tests/browser/5f-schatten.mjs` | Browserprüfung mit Einzelseite und zwei Profilen |

Neue Quelldateien gibt es nicht, `parts` bleibt unverändert. `versions.js`, Katalog, `session.js` und `glimmer.js` sind unberührt. Keine bestehende Prüfung brauchte eine Anpassung. `2i-hof.mjs` vergleicht die Props beider Geräte, und Schatten sind auf beiden gleich. Neue Welten stehen ohnehin vor der Bruchlandung.

## Auswahlregel (für technik.md)

Die Schatten erscheinen nachts von 21:00 bis 6:00, wenn `story.prolog.done` den Schritt `bruchlandung` enthält und `storySettings.main.peaceful` nicht `true` ist. Die Schlüssel von `records.field` werden sortiert durchlaufen. Ein Beet kommt in Frage, wenn es in der Ortsbox `weidenhang` liegt, `block.soil` oder `block.soil_sown` als Boden und Luft darüber hat, keine Lichtsaat im Wirkradius von `lightSeedNear` steht und es mindestens 3 Blöcke waagerecht vom zuletzt gewählten Schatten entfernt ist. Nach drei Treffern endet die Suche. Beide Geräte rechnen aus denselben Datensätzen und derselben Blockwelt und kommen deshalb zur selben Liste in derselben Reihenfolge.

## Aufrufe

Vom Wurzelverzeichnis der Arbeitskopie. Der Server lief als Hintergrundaufgabe: `python3 -m http.server 8022 --bind 127.0.0.1 --directory ~/Projekte/Privat/Fable5_2Test/plan/glimmertal/.lokal/worktrees/5berg`.

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8022
export GLIMMER_PLAYWRIGHT=~/Projekte/Privat/Fable5_2Test/plan/glimmertal/tests/node_modules/playwright
node --test plan/glimmertal/tests/unit/5f-schatten.test.mjs
node --test plan/glimmertal/tests/unit/
env -u HEADED python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/5f-schatten.mjs
```

Umgebung: macOS (darwin arm64), Node v26.14.0, Python 3.15.2, Playwright 1.65.1, Chromium 159.0.8154.6 ohne Fenster mit ANGLE/Metal, alle Läufe stumm.

## Ergebnisse

**Reine Prüfungen.** `5f-schatten.test.mjs` besteht 5 von 5. Die ganze Reihe `unit/` besteht 535 von 535: 530 aus dem Hauptstand und 5 neue. Die neuen Prüfungen decken ab:

- Nachtfenster, Bruchlandung und „Friedlich“
- Auswahl, Abstand, Ortsbox, Überbauung, Lichtsaat und geräumtes Beet
- dieselbe Liste bei umgekehrter Einfügereihenfolge, kopierte Positionen und kaputte Eingaben
- Teile, Durchsicht und Unterkante über eine Schwebephase
- **Gastgeberin und Gast mit echter Simulation** (`createSimulation`, Delta-Übertragung): Beide leiten nach Hacken, Säen, Lichtsaat setzen, Aufnehmen und Räumen jeweils dieselbe Liste ab. Ein drittes Gerät aus Export und Wiederaufnahme leitet sie ebenfalls ab.

**Browserprüfung, [Lauf 2026-12-07-04](protokoll.txt): 28 von 28 bestanden, Konsole ohne Meldungen.** [Messwerte](messwerte.json)

| Zustand | Schattenzellen | violette Pixel (links, Mitte, rechts) | Bild |
| --- | --- | --- | --- |
| Tag 12:00 | keine | 0, 0, 0 | [00](00-tag-1200.jpg) |
| Nacht 22:00 | `-11,19,6`, `-14,19,5`, `-8,19,5` | 139, 218, 149 | [01](01-nacht-drei-schatten.jpg) |
| „Friedlich“ | keine | 0, 0, 0 | [02](02-friedlich.jpg) |
| Lichtsaat bei `-10,20,8` | `-14,19,5`, `-8,19,5` | 146, **0**, 173 | [03](03-lichtsaat.jpg) |
| Lichtsaat aufgenommen | alle drei | 143, 216, 151 | [04](04-aufgenommen.jpg) |

Gegen die Schattennacht ändert „Friedlich“ 23 374 Pixel (Schwelle 24 je Kanal) im Rechteck x 66–841, y 263–422 über den drei Beeten. Die Lichtsaat hellt die ganze Szene auf. Deshalb taugt dort nur die Drittelzählung als Beleg.

**Zeichenzeit** in derselben Nachtszene (900 × 650), abwechselnd mit drei Schatten und mit „Friedlich“. Gemessen wurden 3 Runden zu je 60 Bildern. Jedes Bild wurde 20-mal gezeichnet, weil `performance.now` ohne Isolation auf 0,1 ms rundet. Angegeben ist der Median über die Runden-Mediane in ms je Bild:

| | mit drei Schatten | ohne | Unterschied |
| --- | --- | --- | --- |
| Befehle aufzeichnen (CPU) | 0,090 | 0,085 | +0,005 |
| bis `readPixels` die fertige Fläche liefert | 0,585 | 0,585 | ±0 im Rauschen |
| Dreiecke | 34 359 | 34 143 | +216 (18 Kästen) |

Lauf [2026-12-07-03](../2026-12-07-03/protokoll.txt) bestand ebenfalls 28 von 28. Dort wurde aber jedes Bild nur einmal gezeichnet: Beide Seiten zeigten 0,3 ms an der Rundungsgrenze. Diese Messung wurde deshalb durch die gestapelte ersetzt.

**Zwei-Profil-Stichprobe** (im selben Lauf, `os.html?dev=glimmer`, echte WebRTC-Verbindung über die Lobby in 971 ms). Die Gastgeberin A importiert eine im Test erzeugte Weltdatei (22:00, drei Beete) und Gast B tritt bei. Beide zeigen dieselben drei Zellen in derselben Reihenfolge ([A](10-profil-a-nacht.jpg), [B](11-profil-b-nacht.jpg)). Nach der Lichtsaat der Gastgeberin fehlt bei beiden derselbe Schatten ([B](12-profil-b-lichtsaat.jpg)). Nach dem Aufnehmen sind bei beiden wieder alle drei da. „Friedlich“, vom Gast geschaltet, leert beide. Am Ende tragen beide Profile denselben Stand (Revision 4, gleicher Hash). Die Weltdatei (380 KB) entsteht bei jedem Lauf neu aus `shadowWorld` und wird nicht abgelegt.

## Laufordner

- [2026-12-04-01](../2026-12-04-01/messwerte.json): abgebrochener Lauf des Entwurfs, verdichtet
- [2026-12-07-01](../2026-12-07-01/entwurf-2026-12-04.diff): Sicherung des Entwurfs, kein Prüflauf
- [2026-12-07-02](../2026-12-07-02/protokoll.txt): 14 von 27 bestanden. Belegt den Namenskonflikt `hof`. Zwei Bilder sind behalten, die übrigen gelöscht.
- [2026-12-07-03](../2026-12-07-03/protokoll.txt): 28 von 28 bestanden, grobe Zeitmessung
- 2026-12-07-04: dieser Bericht, maßgeblich

## Offene Integrationsfälle

- **Vertrag 11.9** (`technik.md`) und der Kopfkommentar von `render/renderer.js` nennen die Prop-Art `{ kind: 'shadow', pos }` noch nicht. `renderer.js` liegt außerhalb dieses Schreibbereichs.
- **Abschnitt 14** in `technik.md`: Den Satz unten übernehmen.
- Die Schatten haben keine Spielwirkung. Mögliche spätere Regeln wie Ernteschaden oder Verjagen wären neue Aktionen und eine Protokollfrage.
- Dämmermoor, Höhlen und andere Orte haben keine Schatten. Die Auswahl gilt nur für die Ortsbox `weidenhang`.
- Am Tagesrand um 21:00 und 6:00 können beide Geräte für Bruchteile einer Sekunde abweichen, weil die Gast-Uhr dem Gastgeber leicht nachläuft. Das betrifft nur die Darstellung.
- Die Zeichenzeit wurde nur am Mac ohne Fenster gemessen. Auf dem iPad gehört sie zur Geräteprobe 0T.

## Satz für technik.md, Abschnitt 14

> Lichtsaat hält sichtbar Schatten fern. Nachts (21:00–6:00), nach der Bruchlandung und ohne „Friedlich“ leiten beide Geräte aus `records.field` und der Blockwelt bis zu drei Darstellungsobjekte `{ kind: 'shadow', pos }` ab (`hof.js` `shadowPropsOf`). Dafür kommen nur freie Hofbeete ohne Lichtsaat im Wirkradius in Frage, in Schlüsselreihenfolge und mindestens drei Blöcke auseinander. Die Schatten haben keinen eigenen Datensatz, keine Aktion und keine Regelwirkung.
