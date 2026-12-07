# 7A · Anschluss der Phase 7 an die Partie (Fortsetzung)

Stand 07.12.2026. Fortsetzung nach dem Abbruch des ersten Subagents ([Fortsetzungsauftrag](../../../auftraege/phase-7/7a-fortsetzung.md), [Auftrag](../../../auftraege/phase-7/7a.md)).

- **Basis:** `glimmer/int-next` `dec6b1b` in `glimmer/7a` zusammengeführt (`d00b362`). Rein 765 von 765 am Basisstand.
- **Ergebnis-Commit:** der Commit mit diesem Bericht auf `glimmer/7a`. Letzte Codeänderung `24d784f`, alle Läufe des Endstands auf diesem Stand.
- **Umgebung:** macOS, Node v26.14.0, Chromium 159.0.8154.6 (Playwright), Server `python3 -m http.server 8042 --bind 127.0.0.1` auf die Arbeitskopie, alle Läufe ohne Fenster und stumm, Browserläufe unter `sperre.py`.

## Ergebnis

**Endstand `24d784f`: Tor `7a` 101 von 101, Prüfreihe der Phase 7 mit 57 von 57 Toren grün.**

- **Tor `7a` auf dem Endstand:** Lauf [`2026-12-07-13`](protokoll.txt), 101 bestanden, 0 fehlgeschlagen, alle sechs Szenen (7K, 7F, 7N, 7B, 7G, 7M) in einem Durchgang, zwei Store-Profile, Konsole ohne Unerwartetes. Geschrieben von der Prüfreihe.
- **Prüfreihe:** [`berichte/7i/2026-12-07-7a-05`](../../7i/2026-12-07-7a-05/messwerte.json), Start 18:38, etwa 46 Minuten, alle Tore Exit 0. Aufruf: `env -u HEADED GLIMMER_URL=http://127.0.0.1:8042 GLIMMER_PLAYWRIGHT=~/Projekte/Privat/Fable5_2Test/plan/glimmertal/tests/node_modules/playwright python3 plan/glimmertal/tests/phase2-pruefen.py --phase 7 2026-12-07-7a-05`.

| Tor | Ergebnis | Tor | Ergebnis | Tor | Ergebnis |
| --- | --- | --- | --- | --- | --- |
| unit | 766 / 766 | 1k-u | 104 / 104 | 4u | 38 / 38 |
| 0e | 76 / 76 | 1n | 27 / 27 | 4p | 5 / 5 |
| 1i-abnahme | 92 / 92 | 1n-idb | 27 / 27 | 4i | 16 / 16 |
| 1k | 82 / 82 | 1p | 58 / 58 | 5see | Exit 0 (ohne Zählung) |
| 0a | 17 / 17 | 1r | 33 / 33 | 5berg | Exit 0 (ohne Zählung) |
| 0b-r | 36 / 36 | 1u | 130 / 130 | 5moor | 3 / 3 |
| 0b-u | 75 / 75 | 2b | 86 / 86 | 5f-schatten | 28 / 28 |
| 0c-b | 84 / 84 | 2r | 39 / 39 | 5i | 7 / 7 |
| 0c-p | 64 / 64 | 2t | 77 / 77 | 6fin | 3 / 3 |
| 0d-n | 54 / 54 | 2u | 154 / 154 | 6d | 21 / 21 |
| 0e-ablage | 19 / 19 | 2u-symbole | 25 / 25 | 6u | 139 / 139 |
| 0e-offline | 13 / 13 | 2i-wasser | 36 / 36 | 6p | 4 / 4 |
| 1b | 43 / 43 | 2i-hof | 189 / 189 | 6i | 13 / 13 |
| 1i-start | 28 / 28 | 3i-dorf | 9 / 9 | 7t | 56 / 56 |
| 1i-licht | 79 / 79 | 3i-fest | 9 / 9 | 7w | Exit 0 (Bilder 10, Rundgang ohne Ruckler) |
| 1i-sicherung | 67 / 67 | 3m | 6 / 6 | 7k | 8 / 8 |
| 1k-r | 30 / 30 | 3u | Exit 0 (ohne Zählung) | 7f | 17 / 17 |
| | | 3ui | 29 / 29 | 7n | 49 / 49 |
| | | 4g | 38 / 38 | 7b | 22 / 22 |
| | | | | 7m | 64 / 64 |
| | | | | **7a** | **101 / 101** |

`3u`, `5see`, `5berg` und `7w` geben keine Summe aus, sie enden mit Exit 0 und ihrer Schlusszeile.

**Weg dorthin (alle Läufe bleiben als Beleg liegen):**

| Lauf | Stand | Ergebnis |
| --- | --- | --- |
| `7a/2026-12-07-01`, `-02` | erster Subagent | 7K 23 / 23, 7F 28 / 28 |
| `7a/2026-12-07-03`, `-04` | Arbeitsstand vor `60fe700` | 7N 7 / 7, 7B 20 / 20 |
| `7a/2026-12-07-05` bis `-09` | Arbeitsstand vor `60fe700` | 7G rot (Stärke lief beim Vorstellen der Uhr ab, Meldung zu früh geprüft), korrigiert in `60fe700` |
| `7a/2026-12-07-10`, `-11` | Arbeitsstand vor `d8969dd` | 7M 10 / 10 (zweiter Lauf für das Bild der Steinhälften) |
| `7a/2026-12-07-12` | `912b52e` | ganzes Tor 101 / 101 |
| `7i/2026-12-07-7a-01` | `d8969dd` | 50 von 57 grün. Rot: `0c-b`, `1i-start`, `1u`, `3ui`, `4p`, `7t` (veraltete Erwartungen an 7N, 7B und 7A), `2i-hof` (Revisionszählung und Ablehnung `out_of_reach`) |
| `7i/2026-12-07-7a-02` | `912b52e` | die sieben wiederholt: sechs grün, `2i-hof` rot (`animal.pet` → `out_of_reach`) |
| `7i/2026-12-07-7a-03` | `912b52e` | `2i-hof` erneut rot, gleicher Befund, Fehler im Spiel bestätigt |
| `7i/2026-12-07-7a-04` | `24d784f` | `2i-hof` 188 / 188, `2r` 39 / 39 |
| `7i/2026-12-07-7a-05` | `24d784f` | ganze Reihe 57 / 57 |

Die Laufordner fremder Tore aus diesen Reihen heißen `<datum>-7a-<nr>` (120 Ordner umbenannt).

## Je Paket: angeschlossen, im Browser belegt, nur rein geprüft

Belegt heißt: in `browser/7a.mjs` mit zwei Store-Profilen (App Store → Glimmertal 0.95), echter WebRTC-Verbindung und echter Eingabe (Tasten, Klick, Tippen) in der Partie, auf beiden Geräten abgelesen, je Aktion genau ein Klang je Gerät (Zähler der Klangtore, stumm). Prüfhilfen sind jeweils genannt.

### 7K · Gefahr und Kampf

- **Angeschlossen** (`a51eabc`, `91adb5a`): `combatRules`, `reviveRules`, System `createCreatureSystem` nur bei der Gastgeberin, `creatureConfig`, Sammlungen `creature` und `fight` gespiegelt, Wesen und Wächter als Props und im Blick (`creatureAt`, `guardianAt`), Schlagen mit „Abbauen“, gehaltenes Licht (`combat.carry`), Fallen, Wiederbeleben mit dem Faden (`thread.revive`), Aufwachen zu Hause (`combat.wake`, auch von selbst nach der Frist), Mut und Fallen im HUD, sechs Klänge.
- **Zierschatten in `hof.js` bleiben.** Sie sind seit 5F reine Stimmung über dunklen Feldern, auch bei „Friedlich“, und ohne Regel. Die Wesen aus 7K sind der spielerische Teil. Beide zu verschmelzen hätte die friedliche Nachtstimmung genommen und `5f-schatten` umgeworfen.
- **Im Browser belegt:** Wächter am Schrein lässt sich mit `strikeOf` treffen, bei „Friedlich“ nicht; nachts erscheint ein Schatten auf beiden Geräten, Mut sinkt, Schläge mit dem Stab vertreiben ihn, eine Figur fällt, die andere holt sie mit dem Faden, eine wacht nach der Frist zu Hause auf, „Friedlich“ lässt alle Wesen vergehen.
- **Prüfhilfen:** Kapitel Altwald im Fixture auf den Wächterschritt zurückgesetzt, Uhr der Gastgeberin vorgestellt (`setClock`).
- **Bilder:** `nacht-gast.png` (Schatten als kleines violettes Wesen über der Wiese, Mut-Anzeige), `gefallen.png` (Karte „Hingefallen“ mit Frist, freundlich formuliert, kein Verlust). Die Gefahr wirkt mild: dunkle Wesen sind klein, die Sprache bleibt sanft.

### 7F · Pflanzen und Glimmerwesen

- **Angeschlossen** (`87e6931`, `ddcfddf`): `farmExtraRules`, Sammlung `pet`, `petProps`/`wildPetProps`, `petAt` und `farmUseOf` vor `useOf`, Saat nach `sowSeasons`, Ablehnungssätze, drei Klänge. Nachgezogen: Ladenfilter `offerOpen` in `sim/trade.js` (`91a263b`).
- **Im Browser belegt:** Radieschen säen, düngen, gießen, ernten; Kirschsetzling setzen und wachsen lassen; Glimmerbeere nach dem Finale; nachts wildes Glimmerwesen auf beiden Geräten, aufnehmen, die andere streichelt es, Mitbringsel am Morgen nehmen.
- **Prüfhilfen:** Finale im Fixture abgeschlossen, Saat, Setzling, Dünger und Glimmerbeere im Gepäck, Uhr vorgestellt.
- **Nur rein geprüft:** Ladenfilter nach Jahreszeit und Finale (`unit/7a`, `unit/3k`).

### 7N · Namen, Kleidung, Tageslänge

- **Angeschlossen** (`ef958e3`, `33478bb`): Uhr der Welt `clockFor(dayLengthOf(rec))` für Tag, Himmel, HUD-Uhr, Uhr-Block und Prüfhaken, Sammlung `world` gespiegelt; Namensschild über der Partnerin (`mountNameTag`, verdeckt hinter Wänden und bei offenen Flächen); Figuren-Editor mit Datensätzen und Gepäck; Namen im Abspann (`creditsData({ names })`); Anrede am Fest (`addressText`); Satz für `look.set` → `locked`. Dorfgespräche und Nebengeschichten füllt `villageConversation` selbst.
- **Im Browser belegt:** neue Welt mit Tageslänge 10 über das Startmenü, beide Geräte lesen 10, Uhr läuft auf beiden mit 2,00 Spielminuten je Sekunde (bei 14 wären es 1,43); Namen „Lena“ und „Tom“, jedes Gerät zeigt den Namen der anderen über ihrer Figur; gesperrte Strickjacke lässt sich nicht anziehen, der Editor nennt die Herkunft (Webstuhl); Weste anziehen, beide Geräte sehen sie; Pim spricht „Lena“ im Dorf an.
- **Prüfhilfe:** Weste im Gepäck (Kauf bei Fabius prüft `3i`).
- **Nur rein geprüft:** Nacht von Glimmerwesen und Schatten bei 10 und 20 Minuten (`unit/7a`), Namen im Abspann, Anrede am Fest.
- **Nicht geprüft:** Tageslänge 20 im Browser, Neustart einer Welt mit 10 Minuten.

### 7B · Baustoffe und Möbel

- **Angeschlossen** (`ef958e3`): Uhr-Block bei „Benutzen“ (`hof.js` → `panel: 'clock'`, `play.js · readClock` mit `clockReading`); Gruppen der Leiste: Inventar nach Blockgruppen (`ui/hud.js`), Herstelltafel mit Gruppenreihe (`ui/panels.js`), Baumeister-Palette in Seiten je Gruppe mit Auswahl „Gruppe“ (`builder/editor.js`). Farben (`dyedBlock`) und Schnittarten (`CUT_STYLES` in `render/mesh.js`) brauchen keinen Anschluss.
- **Im Browser belegt:** Werkbank von Hand, setzen, Gruppenreihe (Alle, Natur, Baustoff, Farbe, Möbel, Licht, Gegenstände), gelber Putz, Stuhl, Pendeluhr, Kerzen herstellen und setzen; Uhr ablesen („13:34 Uhr, Mittag · Tag 1 · 1. Frühling, Jahr 1“); Kerze leuchtet nachts auf beiden Geräten (Lichtfeld 7); am Gast mit Touch hochkant (390 × 844) und quer: Gruppe „Möbel“ per Tippen, alle Ziele ≥ 44 px, kein waagrechter Überlauf.
- **Prüfhilfen:** Putz, Sonnenblume, Honig, Glas und Kupfer im Gepäck, Uhr vorgestellt.
- **Nicht im Browser:** übrige Farben, Lampen und Möbel (Blocktabelle und Licht prüfen `unit` und `7b`).

### 7G · Küche, Werkzeug, Vorkommen

- **Angeschlossen** (`91a263b`): `tempoOf` an `stepActor` (`sim/actions.js`), `buff` gespiegelt, `buffLight` je Figur als Punktlicht, HUD `setBuff` mit Restzeit, Ausdauer über `effort` für Hacke und Kanne (`sim/farm.js`), `no_energy` als Meldung, „Benutzen“ isst am Tisch (`food.eat` mit `pos`).
- **Im Browser belegt:** ohne Kraft lehnt Abbauen mit `no_energy` ab, das HUD nennt den Grund, der Block bleibt auf beiden Geräten; Tisch setzen; Goldtee am Tisch gibt „Eigenes Licht“ auf beiden Geräten, HUD „Eigenes Licht · 4:00“; Kohlrouladen am selben Tisch: beide bekommen den Tischbonus, die andere „Ausdauer“; nachts steht das Licht der Stärke (Reichweite 12, Stärke 0,9) an der Figur auf beiden Geräten.
- **Prüfhilfen:** Gerichte und Tisch im Gepäck, Kraft beider Figuren 0, Uhr vorgestellt.
- **Nur rein geprüft:** Tempo in der Simulation, Ausdauer beim Hacken und Gießen, Werkzeugstufen, Erz und Holz im Laden.
- **Bild:** `licht-der-staerke-gast.png` zeigt die Szene nachts mit Laternen in der Nähe. Das Licht der Stärke ist darin nicht klar von den Laternen zu trennen. Beleg ist der Prüfhaken `lights`.

### 7M · Karte und Geschichte

- **Angeschlossen** (`91a263b`): `mapSeen`, `mapMark` gespiegelt, `mapRules`, Systeme `createMapSystem({ places })` und `friendshipSystem` nur bei der Gastgeberin, Tagebuch mit Kartenmaler (`createValleyMap`, `valley.changed`, `valley.update`, `dispose`), Inschriften nur in Welten mit Wildnis, Steinhälften `stoneGlow` je Figur, Rezeptsperre der Freundschaft in `sim/crafting.js` und in der Werkbankliste, `friendNews` als HUD-Meldung, Klänge `map.*` leise (`ui.tap`).
- **Im Browser belegt:** besuchte Flächen auf beiden Geräten gleich; Karte im Tagebuch mit Geländebild; kein Reiter „Inschriften“ in einer Welt mit Generator 1; Markierung „Pilze am Bach“ setzen, beide Geräte haben sie, die andere sieht sie in ihrer Liste und benennt sie in „Steinpilze“ um; Steinhälften leuchten nah beieinander auf beiden Geräten gleich (`steinhaelften.png`: Anhänger an der Brust der anderen hell).
- **Nur rein geprüft:** Rezeptsperre in der Werkbankliste (`unit/7a`; im Browser nur der Satz über `friendRecipeLock`), Morgenhilfen der Freundschaft, Neuigkeiten bei neuer Freischaltung, Inschriften im Tagebuch.

## Gefundene und behobene Fehler

| Commit | Fundstelle | Fehler |
| --- | --- | --- |
| `91adb5a` | `sim/farm.js` (`isNight`, `pet.adopt`, `petProps`, `wildPetProps`, `farmUseOf`), `sim/creatures.js` (`senses`) | Nacht mit fester Tageslänge 14, in Welten mit 10 oder 20 Minuten zur falschen Uhrzeit (7F/7K mit 7N). |
| `33478bb` | `play.js` `MIRRORED` | Ohne Sammlung `world` las die Partie immer 14. |
| `ddcfddf` | `play.js` `petYaw` | Das eigene Glimmerwesen drehte mit dem Blick und war nie im Blick: Mitbringsel und Streicheln unerreichbar. |
| `24d784f` | `hof.js` `animalAt`, `play.js` | Hinweis „Streicheln“ / „Einsammeln“ am Rand der Reichweite, die Regel lehnte mit `out_of_reach` ab (2i-hof wiederholt rot). `animalAt` misst jetzt mit `reach` wie `reachesAnimal`. |

Die ersten drei fand der erste Subagent. Fachmodule wurden nur an diesen Stellen und für die Anschlüsse aus den Paketberichten geändert (`sim/actions.js` `tempoOf`, `sim/crafting.js` `friendRecipeLock`, `sim/farm.js` `effort`, `sim/trade.js` `offerOpen`).

## Angepasste Prüfungen

- `browser/7a.mjs` (diese Sitzung): Szene 7G stellte die Uhr erst nach dem Essen vor, die Stärke (vier Minuten) lief dabei ab. Jetzt erst Nacht, dann essen. Die Prüfung „Meldung fehlt die Kraft blendet aus“ wartet bis fünf Sekunden (die Meldung steht gut drei). Bild der Uhr nach dem Einblenden, Bild der Steinhälften in der Ich-Sicht mit vier Blöcken Abstand.
- `browser/1i-start.mjs`: `onNew` erhält seit 7N `{ dayLength }` (Vorgabe 14).
- `browser/0c-b.mjs`, `browser/3ui.mjs`, `browser/2b.mjs`: Baumeister-Palette nach Blockgruppen. Erste Seite ist Natur, die Planke steht unter Baustoff (3ui wählt sie über die Auswahl „Gruppe“), 2b zählt Seiten je Gruppe.
- `browser/1u.mjs`: Zubehör (`extra`, 7N) ist die neunte, wahlfreie Gruppe. Ohne Datensätze ist nur „ohne“ frei, die Prüfung verlangt dann, dass alle übrigen Knöpfe gesperrt sind.
- `browser/2i-hof.mjs`, `browser/4p.mjs`: statt „genau eine Revision nach dem Laden“ die Ursachen im Journal der Gastgeberin. Erste Revision `sys.content`, danach nur `sys.map`, `sys.creature`, `sys.friendship`; beim zweiten Öffnen keine Hebung. Gemessen: `["sys.content","sys.map","sys.friendship"]`.
- `browser/7t.mjs`, `unit/7t.test.mjs`: hinter den 20 Klängen aus 7T stehen die neun aus 7A, gemessen werden alle 29.
- `unit/2k.test.mjs` (Ruf für Rezepte der Freundschaft), `unit/3k.test.mjs` (Ansicht = heute offene Angebote), erster Subagent.

## Neue Dateien

Keine neue Datei der App, `parts` im Store-Katalog bleibt unverändert (`0a` grün). Neu sind nur Prüfdateien: `tests/browser/7a.mjs`, `tests/unit/7a.test.mjs`.

## Offen

- **Wunsch aus 7M, `FRIEND_UNLOCKS` für Inhalte aus 7G, 7F und 7B:** nicht umgesetzt. Neue Stufen ändern die Datenform (24 Einträge, zwei je Person), sperren bisher freie Rezepte und Waren und verlangen eine inhaltliche Entscheidung. Gehört zu einem Inhaltspaket.
- **Wahlweise Anschlüsse, nicht umgesetzt:** Kraftkosten am Fadenkreuz (`digEnergy`, 7G), Punktlicht an der Brust ab Steinleuchten 0,5 (7M), Tageslänge in der Weltliste (`library.list` in `session.js`, Integration).
- **Figuren-Editor bei 1280 × 800:** „Speichern“ liegt unterhalb der sichtbaren Fläche, der Hinweis zur gesperrten Strickjacke ist abgeschnitten (`editor-gesperrt.png`). Die Prüfung erreicht den Knopf durch Scrollen. Für 7N/U zum Ansehen.
- `versions.js` und `session.js` brauchen für 7A nichts.

## Nicht geprüft

- Geräteproben (zwei echte Geräte, Ton hören): nicht Aufgabe von 7A.
- Im Browser nicht gespielt: Tageslänge 20, Tempo-Stärke, Werkzeugstufen und Glimmerstufe, Erz und Barren im Laden, Morgenhilfen und Neuigkeiten der Freundschaft, Inschriften im Tagebuch (Welt mit Wildnis), Abspann mit Namen, Fest mit Anrede, Glimmerwesen schläft im Bett.
