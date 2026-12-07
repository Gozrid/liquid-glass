# 7Q · Abnahme der Vollversion

Stand 07.12.2026. [Auftrag](../../../auftraege/phase-7/7q.md) · Rolle Q im Auftrag der Integration.

- **Basis:** `glimmer/int-next` `a61018f` (Fassung 1.0, Protokoll 9, Inhaltsstand 5), Branch `glimmer/7q`. Am Ende `glimmer/int-next` `bbb8af9` (Korrektur 7U-Editor und Planstand) in `glimmer/7q` zusammengeführt (`1d023e7`).
- **Endstand:** ``1d023e7` (Zusammenführung von `glimmer/int-next` `bbb8af9` in `glimmer/7q`)`, alle Läufe der Endstandsreihe auf diesem Stand. Ergebnis-Commit ist der Commit mit diesem Bericht.
- **Umgebung:** macOS (darwin arm64), Node v26.14.0, Chromium 159.0.8154.6 (Playwright). Alle Browserläufe ohne Fenster (`HEADED` nicht gesetzt), stumm, unter `sperre.py`. Server `python3 -m http.server 8039 --bind 127.0.0.1` auf die Arbeitskopie. `7q.mjs`, `3i-update.mjs` und `0e-offline` starten auf 8041 ihren eigenen Server und beenden ihn für den Offline-Teil. Keine Anfragen an fremde Dienste.

## Ergebnis

**Endstand `1d023e7`: Prüfreihe der Phase 7 mit 59 von 59 Toren grün, darin `7q` 57 von 57 und `7u-editor` 155 von 155. 769 reine Prüfungen grün. Store-Update 0.95 → Endstand 26 von 26.**

- **Store-Updates:** fünf Läufe von 0.6, 0.7, 0.8, 0.9 und 0.95 auf die Basis `a61018f`, je 26 von 26, dazu 0.95 → Endstand `1d023e7` 26 von 26.
- **Musterwelten:** alle neun aus `tests/fixtures/saves/` (mit der neuen Musterwelt der Vollversion) und die 0.8-Welt aus `4i-store` öffnen in der installierten Vollversion zu zweit.
- **`7q.mjs` zweimal hintereinander vollständig grün:** [`7q/2026-12-07-20`](../2026-12-07-20/protokoll.txt) und [`7q/2026-12-07-21`](../2026-12-07-21/protokoll.txt) auf `7013441`, je 57 von 57, 595 s und 615 s. Auf dem Endstand dazu [`7q/2026-12-07-22`](protokoll.txt) aus der Prüfreihe, 57 von 57, 607 s.
- **Dauer des ganzen Durchlaufs:** knapp zehn Minuten (595 s, 615 s, 607 s), davon die Nacht mit 96 s und das Finale mit 78 s am längsten.
- **Reine Prüfungen:** `node --test plan/glimmertal/tests/unit/` 769 von 769 (etwa 28 s) auf `7013441` und auf dem Endstand.
- **Ein Fehler im Spiel** gefunden und behoben (`c80a0c7`, Tag im Tagebuch bei Tageslänge 20).

### Prüfreihe der Phase 7 auf dem Endstand

[`berichte/7i/2026-12-07-7q-01`](../../7i/2026-12-07-7q-01/messwerte.json), Start 21:34, etwa 57 Minuten, alle 59 Tore Exit 0. Aufruf: `env -u HEADED GLIMMER_URL=http://127.0.0.1:8039 GLIMMER_PLAYWRIGHT=~/Projekte/Privat/Fable5_2Test/plan/glimmertal/tests/node_modules/playwright python3 plan/glimmertal/tests/phase2-pruefen.py --phase 7 2026-12-07-7q-01`. Die Laufordner der fremden Tore aus dieser Reihe heißen `2026-12-07-7q-<nr>` (57 Ordner umbenannt, Verweise in den Protokollen nachgezogen).

| Tor | Ergebnis | Dauer |
| --- | --- | --- |
| unit | 769 / 769 | 29 s |
| 0e | 76 / 76 | 44 s |
| 1i-abnahme | 92 / 92 | 100 s |
| 1k | 82 / 82 | 143 s |
| 0a | 17 / 17 | 11 s |
| 0b-r | 36 / 36 | 6 s |
| 0b-u | 75 / 75 | 20 s |
| 0c-b | 84 / 84 | 24 s |
| 0c-p | 64 / 64 | 2 s |
| 0d-n | 54 / 54 | 25 s |
| 0e-ablage | 19 / 19 | 2 s |
| 0e-offline | 13 / 13 | 18 s |
| 1b | 43 / 43 | 3 s |
| 1i-start | 28 / 28 | 1 s |
| 1i-licht | 79 / 79 | 100 s |
| 1i-sicherung | 67 / 67 | 68 s |
| 1k-r | 30 / 30 | 20 s |
| 1k-u | 104 / 104 | 29 s |
| 1n | 27 / 27 | 23 s |
| 1n-idb | 27 / 27 | 24 s |
| 1p | 58 / 58 | 3 s |
| 1r | 33 / 33 | 14 s |
| 1u | 130 / 130 | 24 s |
| 2b | 86 / 86 | 48 s |
| 2r | 39 / 39 | 27 s |
| 2t | 77 / 77 | 5 s |
| 2u | 154 / 154 | 51 s |
| 2u-symbole | 25 / 25 | 8 s |
| 2i-wasser | 36 / 36 | 83 s |
| 2i-hof | 189 / 189 | 172 s |
| 3i-dorf | 9 / 9 | 34 s |
| 3i-fest | 9 / 9 | 38 s |
| 3m | 6 / 6 | 61 s |
| 3u | Exit 0 (ohne Zählung) | 1 s |
| 3ui | 29 / 29 | 57 s |
| 4g | 38 / 38 | 16 s |
| 4u | 38 / 38 | 3 s |
| 4p | 5 / 5 | 51 s |
| 4i | 16 / 16 | 149 s |
| 5see | Exit 0 (ohne Zählung) | 8 s |
| 5berg | Exit 0 (ohne Zählung) | 10 s |
| 5moor | 3 / 3 | 8 s |
| 5f-schatten | 28 / 28 | 27 s |
| 5i | 7 / 7 | 198 s |
| 6fin | 3 / 3 | 29 s |
| 6d | 21 / 21 | 2 s |
| 6u | 139 / 139 | 28 s |
| 6p | 4 / 4 | 34 s |
| 6i | 13 / 13 | 328 s |
| 7t | 56 / 56 | 14 s |
| 7w | Exit 0 (ohne Zählung) | 84 s |
| 7k | 8 / 8 | 39 s |
| 7f | 17 / 17 | 16 s |
| 7n | 49 / 49 | 10 s |
| 7b | 22 / 22 | 2 s |
| 7m | 64 / 64 | 20 s |
| 7a | 101 / 101 | 370 s |
| **7u-editor** | 155 / 155 | 44 s |
| **7q** | 57 / 57 | 613 s |

`3u`, `5see`, `5berg` und `7w` geben keine Summe aus, sie enden mit Exit 0 und ihrer Schlusszeile.

## Was lokal geprüft ist

### 1 · Store-Update von jeder Musterfassung

`3i-update.mjs <Vollversion> <Ausgangsfassung>` mit `GLIMMER_UPDATE_PORT=8041`: bestehende Koop-Welt in der alten Fassung, Store aktualisiert, Paketdateien in beiden Profilen bytegenau im Offline-Cache, Neustart ohne Server, die Welt öffnet zu zweit auf Inhaltsstand 5, eigene Bauten bleiben.

| Ausgangsfassung | Ziel | Lauf | Ergebnis |
| --- | --- | --- | --- |
| 0.95 `68fb482` | `a61018f` | [`3i-update/2026-12-07-7q-01`](../../3i-update/2026-12-07-7q-01/protokoll.txt) | 26 / 26 |
| 0.9 `48256ef` | `a61018f` | [`3i-update/2026-12-07-7q-02`](../../3i-update/2026-12-07-7q-02/protokoll.txt) | 26 / 26 |
| 0.8 `e139002` | `a61018f` | [`3i-update/2026-12-07-7q-03`](../../3i-update/2026-12-07-7q-03/protokoll.txt) | 26 / 26 |
| 0.7 `61c83bd` | `a61018f` | [`3i-update/2026-12-07-7q-04`](../../3i-update/2026-12-07-7q-04/protokoll.txt) | 26 / 26 |
| 0.6 `beebe47` | `a61018f` | [`3i-update/2026-12-07-7q-05`](../../3i-update/2026-12-07-7q-05/protokoll.txt) | 26 / 26 |
| 0.95 `68fb482` | Endstand `1d023e7` | [`3i-update/2026-12-07-7q-06`](../../3i-update/2026-12-07-7q-06/protokoll.txt) | 26 / 26 |

Je Lauf 95 Paketdateien in beiden Profilen wie ausgeliefert, Konsole ohne Unerwartetes. Diese Ordner hießen zuerst `2026-12-07-01` bis `-05` und sind vor dem Commit umbenannt.

### 2 · Musterwelten in der installierten Vollversion

Station `muster` in `7q.mjs`: jede `*.glimmertal.world` aus `tests/fixtures/saves/` und die 0.8-Welt aus [`4i-store/2026-12-03-04`](../../4i-store/2026-12-03-04/) im Store-Profil A über „Datei“ importiert, zu zweit geöffnet, Inhaltsstand, eigene Bauten, Kapitel und Gepäck mit der Datei verglichen. Liegt eine Welt mit derselben Kennung schon in der Bibliothek (world-v2 trägt die Kennung von world-v1, die 0.95-Welt die der 0.9-Welt), entfernt die Station sie vorher über das Startmenü, sonst lehnt der Import ab („Diese Welt gibt es hier schon.“).

| Musterwelt | Inhaltsstand | eigene Bauten |
| --- | --- | --- |
| glimmertal-vollversion-1.0 (neu, siehe unten) | 5 | 355 |
| hofprobe-0.5 | 2 (Hofprobe: höchstens der Hof, keine Geschichte, wie `unit/6p`) | 7 |
| lindhain-0.7 | 5 | 2 |
| lindhain-altwald-0.8 | 5 | 13 |
| lindhain-drei-gaben-0.9 | 5 | 39 |
| lindhain-drei-gaben-inhalt5 | 5 | 39 |
| lindhain-nach-dem-abspann-0.95 | 5 | 359 |
| world-v1 | 5 | 36 |
| world-v2 | 5 | 48 |

### 3 · Ganzer Spielverlauf in einer Welt (`browser/7q.mjs`)

Zwei frische Store-Profile (Lena = Profil A, Tom = Profil B), neue Welt „7Q – Unser Tal“ aus dem Startmenü mit Generator 2 und Tageslänge 20. Eine einzige Welt von der Bruchlandung bis ins Folgejahr. 20 Stationen:

| Nr. | Station | Was gespielt und geprüft wird |
| --- | --- | --- |
| 1 | store | beide Profile installieren 1.0, 95 Dateien wie ausgeliefert im Offline-Cache |
| 2 | muster | Musterwelten wie oben |
| 3 | welt | Generator 2, Inhaltsstand 5, Tageslänge 20 auf beiden Geräten, Uhr läuft mit 1,0 Spielminuten je Sekunde (gemessen 1.00 / 1.00), Namen „Lena“ und „Tom“ im Figuren-Editor und als Schild über der anderen Figur |
| 4 | prolog | Bruchlandung, Glimmerfaden, Heddas Auftrag annehmen und abschließen, Ankunft am Markt; Musik Hof → Lindhain; Lena zieht die Fliegerbrille an |
| 5 | beet | Wasser holen, zwei Möhren hacken, säen, gießen, vier Tage wachsen lassen (Uhr vorgestellt, jeden Morgen gießen), ernten, Möhrensaft von Hand herstellen, trinken: Stärke „Flinke Füße“ mit Restzeit im HUD, Lena läuft messbar schneller (5,59 gegen 4,30 Blöcke/s) |
| 6 | altwald | Story-Stein, Brücke (je fünf Planken), Schrein mit gehaltenem Faden, friedlicher Wurzelwächter, Gabe Formstab für beide, Musik des Altwalds |
| 7 | wechsel1 | gemeinsam sichern, beide ins Menü, Tom öffnet als Gastgeberin: gleicher Fingerabdruck, Figuren gebunden, Kapitel, Gaben, Inventare, Bauten gleich |
| 8 | spiegelsee | Kapitel mit **Unterbrechung durch den Gast** (siehe unten), Wasserform genau einmal für beide, Musik des Orts |
| 9 | kammgebirge | Kapitel mit Erzader (Glimmererz abbauen), Steinruf genau einmal, Musik des Orts |
| 10 | moor | Kapitel mit **Gastgeberin schließt ohne Sichern** (siehe unten), Lichtsaat genau einmal, Musik des Orts |
| 11 | material | Prüfhilfe Material (siehe unten) |
| 12 | finale | Ballon mit zwei Stoff und je drei Planken flicken, Fahrt, Harfen, friedlicher Sturmwächter, Faden zum Herz, Krone, Freies Formen, Abspann auf beiden Geräten genau einmal mit „Lena“ und „Tom“ auf der Seite der Figuren, Musik der Himmelsinseln und des Abspanns |
| 13 | wechsel2 | zweiter Rollenwechsel nach dem Abspann, Lena öffnet wieder als Gastgeberin |
| 14 | formen | Bauwerk kopieren, als „Schuppen“ gedreht und gespiegelt setzen, Zellen und Material auf beiden |
| 15 | fest | Tom trägt den Glimmerumhang; Blütenfest im Glimmerlicht (Uhr auf Tag 12, 12 Uhr): Pims Gruß nennt den Sprecher beim Namen, sein Festsatz nennt beide („ihr, Tom und Lena, …“), Mitfeiern, beide gleich beschenkt, Heddas Nebengeschichte einen Schritt weiter, Musik Lindhain → Fest |
| 16 | wildnis | Schatzkiste der Ruine öffnen (Beute auf beiden), Inschrift lesen, die andere findet sie im Tagebuch unter „Inschriften“ mit dem Spieltag der Welt, Geländebild der Karte, besuchte Flächen auf beiden gleich, Markierung „Ruine mit Kiste“ auf beiden |
| 17 | moebel | Werkbank von Hand herstellen und setzen, Gruppe „Möbel“, Stuhl herstellen und setzen |
| 18 | wesen | Glimmerbeere säen, düngen, wachsen lassen, nachts wartet ein wildes Glimmerwesen, Lena nimmt es mit der Glimmerbeere auf, legt sich ins Bett, das Glimmerwesen schläft mit (beide Geräte) |
| 19 | nacht | dunkle Wiese außerhalb der Hofgrenze: 20 s bei „Friedlich“ kein Wesen, ohne „Friedlich“ erscheint ein Schatten auf beiden Geräten, mit „Friedlich“ vergeht er |
| 20 | offline | gemeinsam sichern, Welt über „Datei“ exportieren (Musterwelt), Server beenden, beide Profile neu starten, Glimmertal startet aus dem installierten Store-Eintrag, beide öffnen die Welt zu zweit, Mesh-Worker läuft, der Verlauf im Tagebuch zeigt alle Kapitel und das Finale als abgeschlossen |

Nach jeder Station prüft das Tor, dass jede Figur an ihr Gerät gebunden bleibt (über Unterbrechungen, Rollenwechsel und Offline-Start). Die Konsole beider Profile bleibt ohne Unerwartetes.

**Zwei Läufe hintereinander, vollständig grün auf `7013441`:**

| Lauf | Stand | Ergebnis | Dauer |
| --- | --- | --- | --- |
| [`7q/2026-12-07-20`](../2026-12-07-20/protokoll.txt) | `7013441` | 57 / 57 | 595 s |
| [`7q/2026-12-07-21`](../2026-12-07-21/protokoll.txt) | `7013441` (HEAD `298b47f`, nur Laufordner dazu) | 57 / 57 | 615 s |
| [`7q/2026-12-07-22`](protokoll.txt) | Endstand `1d023e7`, aus der Prüfreihe | 57 / 57 | 607 s |

Dauer eines ganzen Durchlaufs: knapp zehn Minuten. Sekunden je Station stehen in `messwerte.json` jedes Laufs (`seconds`), in Lauf `-20`: store 6, muster 37, welt 9, prolog 30, beet 25, altwald 27, wechsel1 2, spiegelsee 36, kammgebirge 24, moor 45, material 1, finale 78, wechsel2 2, formen 55, fest 19, wildnis 33, moebel 37, wesen 21, nacht 96, offline 9.

### 4 · Unterbrechung und Abweichung vom Auftrag

Der Auftrag sagt: „Gast schließt die App, Gastgeberin spielt einen Schritt weiter, Gast tritt neu bei“. Das geht so nicht: Die Welt hält an, sobald die Verbindung getrennt ist („Die Welt hält an … bis ihr wieder verbunden seid“, `PAUSE_TEXT`, technik.md), die Gastgeberin kann allein nicht weiterspielen. Umgesetzt ist deshalb:

- **Spiegelsee, Gast schließt die App** nach der ersten Zustimmung zu einem Kapitelschritt. Bei der Gastgeberin steht die Uhr nachweislich still (Takt vorher und nachher gleich, z. B. 99732 → 99732). Der Gast installiert neu aus dem Store und tritt über eine neue Einladung bei. Die erste Zustimmung steht noch, erst die zweite gibt die Gabe, genau einmal für beide.
- **Dämmermoor, Gastgeberin schließt ohne gemeinsames Sichern** nach ihrer Antwort auf das Rätsel. Der Gast hält an und behält seinen laufenden Stand (nicht älter als der zuletzt gemeinsam gesicherte). Die Gastgeberin öffnet ihre Welt neu, der Gast tritt erneut bei: Kapitel, Antwort, Gaben und Gepäck sind weder doppelt noch verloren.

### 5 · Stichproben der Phase 7

| Paket | Stichprobe im Verlauf |
| --- | --- |
| 7T Klang und Musik | Musik je Ort auf beiden Geräten: Hof, Lindhain, Altwald, Spiegelsee, Kammgebirge, Dämmermoor, Himmelsinseln, Abspann, Fest |
| 7W Wildnis | Schatzkiste und Inschrift der Ruine am Hof, Inschrift im Tagebuch der anderen |
| 7G Küche, Werkzeug, Vorkommen | Möhrensaft von Hand, Stärke „Flinke Füße“ (Tempo) mit Messung; Glimmererz im Kammgebirge |
| 7B Baustoffe und Möbel | Werkbank von Hand, Gruppe „Möbel“, Stuhl |
| 7F Pflanzen und Glimmerwesen | Glimmerbeere säen und düngen, wildes Glimmerwesen nachts, aufnehmen, schläft im Bett mit |
| 7N Namen, Kleidung, Tageslänge | Tageslänge 20, Namen im Editor, Schild, Abspann und Anrede am Fest, Fliegerbrille und Glimmerumhang |
| 7K Gefahr und Kampf | Schatten bei Nacht ohne „Friedlich“, keiner mit „Friedlich“, friedliche Wächter in allen Kapiteln |
| 7M Karte und Geschichte | Geländebild, besuchte Flächen auf beiden gleich, eigene Markierung, Verlauf im Tagebuch offline |

### 6 · Musterwelt der Vollversion

[`tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world`](../../../tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world) mit [`.expect.json`](../../../tests/fixtures/saves/glimmertal-vollversion-1.0.expect.json), aus Lauf `7q/2026-12-07-19` über „Datei“ im Startmenü exportiert: Revision 264, Generator 2, Tageslänge 20, Lena und Tom, alle Kapitel bis zum Finale abgeschlossen, `fest.spring` im Folgejahr, Heddas Nebengeschichte, ein Glimmerwesen, gelesene Inschrift, geöffnete Kiste, Markierung „Ruine mit Kiste“, 355 eigene Bauten. Die Läufe `-20`, `-21` und `-22` öffnen sie in der Station `muster` im Store.

### 7 · Reine Prüfungen

`node --test plan/glimmertal/tests/unit/`: 769 von 769 auf `7013441` und auf dem Endstand nach der Zusammenführung (etwa 28 s). Dazu kamen `unit/7q.test.mjs` (2 Prüfungen) und eine Prüfung je Musterwelt in `unit/7m.test.mjs`.

## Fehler im Spiel

**Tagebuch rechnet den Tag von Inschriften und Markierungen mit der festen Tageslänge 14** — behoben in `c80a0c7`.

- Fundstelle: `assets/js/os/store/apps/glimmer/ui/journal.js` (7M), „Gelesen von …, Tag N“ unter einer Inschrift und „gesetzt …, Tag N“ an einer Markierung. Beide riefen `timeOf(tick)` ohne Tageslänge.
- Beleg: [`7q/2026-12-07-17/16-tagebuch-inschriften.png`](../2026-12-07-17/16-tagebuch-inschriften.png). Die Uhr zeigt „12. Frühling“, die Inschrift „Gelesen von der anderen, Tag 17“ (12 Tage × 20 Minuten = 17 Tage zu 14 Minuten).
- Änderung: `recordDay(tick, records) = timeOf(tick, dayLengthOf(records)).day`, an beiden Stellen benutzt.
- Reine Prüfung: `tests/unit/7q.test.mjs` (Tageslänge 10, 14 und 20, Welten ohne Tageslänge rechnen weiter mit 14). Im Browser prüft die Station `wildnis` jetzt „von der anderen, Tag 12“.

Sonst habe ich keinen Fehler im Spiel gefunden. Dateien der Integration (`versions.js`, `session.js`, `play.js`, `hof.js`, `state.js`, `content/catalog.js`, Store-Katalog) sind unverändert.

## Geänderte Prüfungen anderer Pakete

Die Musterwelt der Vollversion ist die erste Musterwelt aus Phase 7. Vier reine Prüfungen nahmen an, dass jede Musterwelt älter ist. Angepasst in `7013441`, für alle älteren Welten gilt die bisherige Erwartung unverändert:

- `unit/7b.test.mjs` (Musterwelten mit alter und neuer Blocktabelle): Eine Welt mit Blöcken, die die alte Tabelle nicht kennt (hier `block.chair`), lädt nur mit der neuen Tabelle; dann wird jede geänderte Zelle mit ihrem letzten Block verglichen.
- `unit/7m.test.mjs` (Karte je Musterwelt): Eine Welt mit mitgebrachten besuchten Flächen darf vom Kartensystem nichts Neues bekommen (`null`), mitgebrachte Markierungen müssen Speichern und Laden überstehen.
- `unit/7n.test.mjs` (Tageslänge der Musterwelten): erwartete Tageslänge aus der `.expect.json`, ohne Angabe wie bisher 14.
- `unit/7w.test.mjs` (Generator der Musterwelten): erwarteter Generator aus der `.expect.json`, ohne Angabe wie bisher 1. Die Erwartung `WORLD.generator === 1` bleibt.

Weitere Änderungen außerhalb meiner Dateien: Eintrag `7q` in `tests/phase2-pruefen.py` (bei der Zusammenführung mit `7u-editor` vereint: `…, '7a', '7u-editor', '7q'`).

## Prüfhilfen

An diesen Stellen benutzt `7q.mjs` eine Prüfhilfe statt der Bedienung. Jede steht im Protokoll als „Prüfhilfe: …“.

- **Uhr vorgestellt** (`setClock` der Gastgeberin, danach die Morgenkarte geschlossen): Möhren wachsen vier Tage (jeden Morgen gießen beide wirklich), Blütenfest Tag 12 um 12 Uhr, Glimmerbeere wächst bis zur Reife, Nacht um 21 Uhr für Glimmerwesen und Schatten.
- **Material:** Nach dem Dämmermoor erhält Lena 2 × Stoff, 1 × Glimmerbeerensaat, 1 × Glimmerbeere und 2 × Dünger. Dazu sichern beide, die Welt wird exportiert, ergänzt und in beiden Bibliotheken über `importWorld(…, { replace: true })` ersetzt, die Gastgeberin öffnet neu und der Gast tritt bei. Stoff gibt es im Spiel nur über Weben oder den Laden; der Weg dorthin ist nicht Teil der Abnahme.
- **Blick und Wege:** `debug.look` richtet den Blick, Wege laufen mit echten Tasten entlang eines berechneten Pfads (Hilfen aus `6i-hilfen.mjs`).
- **Bilder:** Für Porträts schaltet `stage.camera.setMode('first')` kurz auf die Ich-Ansicht.
- **Nur in der Entwicklung:** Zwischenstände unter `.lokal/7q-staende/` (nicht eingecheckt) mit `GLIMMER_7Q_AB` und `GLIMMER_7Q_STAND`. Die vollständigen Läufe `-19` bis `-21` und der Endstandslauf benutzen sie nicht.

## Beobachtungen an den Bildern

Ich habe die Bilder aller Stationen angesehen. Was man sieht, passt zur Zielanzeige. Aufgefallen ist:

- **Hedda wiederholt sich (offen):** Nach dem abgeschlossenen Auftrag steht derselbe Satz in der Gesprächskarte und im Auftragskasten. Die Gesprächskarte zeigt die letzte Nachricht (`quest.done`, Datensatz `villageTalk` aus `village.quest.complete` in `sim/village.js`), der Auftragskasten bei `stage === 'completed'` ebenfalls `quest.done` (`ui/village.js`, `questCard`). Ob der Kasten dann „Auftrag abgeschlossen.“ zeigen soll, ist eine Gestaltungsfrage, deshalb nicht geändert.
- **Leerer Platz mit „0“ in der Leiste: kein Fehler.** Nach dem Trinken bleibt der Platz des Möhrensafts mit „0“ stehen. So vorgesehen: „die Partie gibt alle neun, auch leere (null) und Menge 0“ (`ui/hud.js`, Kopf).
- Beim Hinlegen liegt das gelbe Auswahlgitter des Betts über der noch halb durchsichtigen Karte „Gute Nacht“ ([`18-glimmerwesen-schlaeft.png`](18-glimmerwesen-schlaeft.png)). Stört kaum, fällt aber auf.
- Auf `17-stuhl.png` verdeckt die eigene Figur (Schulteransicht) den gerade gesetzten Stuhl teilweise. Eine Frage des Bildausschnitts, kein Spielfehler.
- Das Bild der Fliegerbrille ist nicht gelungen: Auf `04-fliegerbrille.png` steht Lena so nah vor der Kamera, dass man die Brille nicht sieht (auch nach einer Korrektur des Abstands in `portrait`). Geprüft ist die Brille über die Datensätze beider Geräte, nicht im Bild. Den Glimmerumhang sieht man auf `20-offline.png` von hinten an Tom.
- Das Datum bleibt vom Altwald bis zum Finale auf „5. Frühling“, weil die Kapitel keine Tage verbrauchen. Das passt zum Spiel.

## Weg dorthin

Alle Läufe bleiben als Beleg liegen.

| Lauf | Stand | Ergebnis | Befund |
| --- | --- | --- | --- |
| `7q/2026-12-07-01` | `d2740c0` + Arbeitsstand von `7q.mjs` | welt bis wechsel1, 15 / 15, 112 s | |
| `-02` | ebenso, ab Zwischenstand | spiegelsee bis material, 10 / 10, 130 s | |
| `-03` | `bb38e86` + Arbeitsstand | finale bis offline, 8 / 9 | Prüfung las Pims Gruß, ohne „Reden“ zu drücken |
| `-04`, `-05`, `-09`, `-12`, `-16` | ebenso, ab Zwischenstand | je 3 / 4 | Zwischenstände trugen den zuletzt gesicherten Ort, nicht den laufenden (Entwicklungshilfe, danach behoben) |
| `-06` | `bb38e86` + Arbeitsstand | ganzer Lauf, 14 / 15 | im Prolog meldeten beide Geräte „kam einige Sekunden lang nichts mehr an“; zur selben Zeit liefen Prüfungen eines anderen Subagents (7U-Editor) auf dem Rechner. Ich deute es als Lastspitze, belegt ist das nicht; seitdem nicht wieder aufgetreten |
| `-07` | ebenso | ganzer Lauf, 32 / 33 | Abspannzähler hing am alten App-Fenster (nach den Unterbrechungen neu geöffnet), eigene Hilfe `watchCredits` hängt seitdem neu an |
| `-08`, `-13` | ebenso | finale bis offline / fest, 8 / 9 | Anrede scheinbar falsch: Nach dem zweiten Rollenwechsel war `b` das Gerät von Lena, die Prüfung nahm Toms Figur. Fehler der Prüfung |
| `-10` | ebenso | ganzer Lauf, 39 / 40 | Prüfung öffnete die Festtafel nicht mit Q |
| `-11`, `-14`, `-18` | ebenso | 7 / 7, 7 / 7, 11 / 11 | Teilläufe nach den Korrekturen |
| `-15` | ebenso | formen bis offline, 10 / 11 | Leinwand-Wähler traf auch die Karte im Tagebuch |
| `-17` | ebenso | formen bis offline, 15 / 16 | Schatten blieb aus: Die gewählte Wiese lag in der Hofgrenze, wo nichts entsteht. Prüfung wählt jetzt eine Wiese außerhalb. Hier zeigte sich der Fehler im Tagebuch |
| `-19` | `8faa3bc`, während des Laufs kam `c80a0c7` | ganzer Lauf, 56 / 56, 579 s | Quelle der Musterwelt; zählt nicht als einer der zwei Läufe |
| `-20`, `-21` | `7013441` | je 57 / 57, 595 s und 615 s | die zwei Läufe hintereinander |
| `-22` | `1d023e7` | 57 / 57, 607 s | Lauf auf dem Endstand aus der Prüfreihe `7i/2026-12-07-7q-01` |

Gelöscht habe ich ganz am Anfang die Ordner der ersten zwei Versuche dieser Arbeit (damals ebenfalls `7q/2026-12-07-01` und `-02`, mit noch unfertigem Tor). Ihre Läufe sind nicht belegt; die heutigen `-01` bis `-21` sind spätere Läufe.

## Commits auf `glimmer/7q`

| Commit | Inhalt |
| --- | --- |
| `d2740c0` | Store-Update von 0.6, 0.7, 0.8, 0.9 und 0.95 auf 1.0 (Laufordner) |
| `bb38e86` | `7q.mjs` und `7q-hilfen.mjs` (Store bis Material), Eintrag `7q` in der Prüfreihe |
| `8faa3bc` | `7q.mjs` mit allen Stationen bis zum Offline-Start |
| `c80a0c7` | Fehler im Spiel: Tag im Tagebuch nach der Tageslänge, `unit/7q.test.mjs` |
| `7013441` | Musterwelt der Vollversion, angepasste Prüfungen `7b`, `7m`, `7n`, `7w`, Spieltag in der Station `wildnis` |
| `298b47f`, `9694ead` | Laufordner `7q/2026-12-07-01` bis `-21` |
| `1d023e7` | `glimmer/int-next` `bbb8af9` zusammengeführt (Torliste `…, '7a', '7u-editor', '7q'`) |
| `0c3d955` | Prüfreihe `7i/2026-12-07-7q-01` und umbenannte Laufordner |
| `29f042f` | Store-Update 0.95 auf den Endstand |
| dieser Commit | Bericht |

## Nicht geprüft

- Werkzeugstufen, Erz und Barren im Laden, Morgenhilfen und Neuigkeiten der Freundschaft (aus der Liste in 7A). Im Lauf kommen nur Glimmererz aus der Ader und ein Barren aus der Kiste vor.
- Kampf: Alle Wächter sind friedlich gelöst, kein Treffer, kein Fallen und Aufhelfen. Das deckt `7a.mjs` ab, nicht dieser Lauf.
- Stoff durch Weben oder Kauf (Prüfhilfe Material).
- Längere Spielzeiten am Stück ohne vorgestellte Uhr (Jahreszeitenwechsel, mehrere Feste).
- Touch-Bedienung, andere Fenstergrößen als die Vorgabe der Tore.

## Offen für die Geräteabnahme

- Der ganze Durchlauf auf Desktop-Chrome und iPad Air (Safari) mit zwei echten Geräten über echtes Netz, auch die Unterbrechungen und der Offline-Start.
- Store-Update auf echten Geräten von einer älteren Fassung.
- Klang: Alle Läufe waren stumm; geprüft ist, welche Musik je Ort gewählt wird, nicht, wie sie klingt.
