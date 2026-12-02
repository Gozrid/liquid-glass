# 1I · Prüftor „Systemsicherung“ · Lauf 2026-12-02-01

Automatischer Browserlauf durch die echten Systemeinstellungen von fableOS und das echte Glimmertal. Exportieren, Einspielen und Spielen laufen über die Oberfläche: Knöpfe „Exportieren“ und „Einspielen …“, Dateiauswahl, Dialog und Neustart, dazu Store, Startmenü, Lobby, Spielmenü und Baumeister. Grundlage ist der Vertrag in [technik.md](../../../technik.md), Abschnitt 5 („Systemsicherung (1B)“) und 9.12, sowie die offenen Punkte aus [1B](../../1b/2026-12-02-01/BERICHT.md).

**Ergebnis: 67 bestanden, 0 fehlgeschlagen, Konsole ohne unerwartete Meldungen.** Der erste Lauf vor den Korrekturen hatte 57 bestanden und 3 fehlgeschlagen. Behoben wurden die Fenstersitzung nach dem Einspielen und die Anzeige „gemeinsam gesichert“, dazu die Texte der Dialoge (Abschnitt „Änderungen“).

## Aufrufe und Umgebung

```sh
# Arbeitskopie glimmer/1i-sicherung, Server auf Port 8001
python3 -m http.server 8001 --bind 127.0.0.1 --directory <Arbeitskopie>
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8001 GLIMMER_PLAYWRIGHT=<tests/node_modules/playwright>
node plan/glimmertal/tests/browser/1i-sicherung.mjs                  # dieser Lauf, rund 65 s
node plan/glimmertal/tests/fixtures/backups/make.mjs                 # erzeugt die beiden festen Vergleichssicherungen
```

Node 26.13.1, Playwright 1.65.1 (Chromium, kopflos und stumm über `lib.mjs`). Es gibt fünf dauerhafte Profile `1i-sicherung-a` bis `-e` unter `.lokal/profile/`. Downloads und die daraus abgeleiteten beschädigten Dateien liegen unter `.lokal/downloads/1i-sicherung/`. Beides ist nicht eingecheckt. Das [Protokoll](protokoll.txt) nennt jede Prüfung mit Zahlen und listet die erwarteten Konsolenmeldungen einzeln. Dazu kommen die [Messwerte](messwerte.json).

Bestehende Prüfungen nach allen Änderungen, gleiche Arbeitskopie und gleicher Server:

| Prüfung | Ergebnis |
| --- | --- |
| `node --test plan/glimmertal/tests/unit/` | 226 bestanden |
| `browser/0e.mjs` | 75 bestanden, Konsole sauber |
| `browser/1b.mjs` | 43 bestanden, Konsole sauber |
| `browser/1i-start.mjs` (wegen `ui/start.js`) | 24 bestanden, Konsole sauber |

Die Laufordner dieser Fremdprüfungen sind nicht eingecheckt.

## Ergebnis je Schritt

**1 · Vorbereiten (A, B).** Beide Profile laden Glimmertal frisch aus dem Store. A eröffnet „Gemeinsamer Hof“, B tritt über die Lobby bei (266 ms). A setzt eine Planke, B einen Stein, beide sehen beides. „Gemeinsam sichern“ im Spielmenü von A gelingt in 69 ms mit der Meldung „Auf beiden Geräten gesichert.“, beide halten denselben bestätigten Kopf (rev 3). Danach gehen beide über „Zum Startmenü“ zurück. A legt allein „Eigene Wiese“ an (Lobby, „‹ Zurück“). Im Baumeister baut A das Wegstück `[14,0,12]` ab und sichert den Entwurf. Festgehalten sind:

- Hof: rev 4, Kopf 4, bestätigt 3, Fingerabdruck `413ded13ef…` bei A und B gleich. Die Figur von A ist `p-1r5p4z681e3a25`.
- Wiese: rev 0.
- Entwurf `weidenhang`.
- Aussehen und Inventar der Figur von A.

**2 · Exportieren (A).** „Exportieren“ lädt `fableOS-Sicherung-2026-12-02.json` mit 83 429 Bytes in 88 ms. Der Glimmertal-Abschnitt macht davon 63 901 Bytes aus, der Dateibaum 16 046 Bytes. Es erscheint der Hinweis „Sicherung wurde geladen“, eine Warnung gibt es nicht. Die Datei enthält wie bisher `fs` und `local`, `fableos.apps` führt Glimmertal als installiert. `appData.glimmer` hat Fassung 1 mit 2 Welten, 4 Ständen, 4 Journaleinträgen und 1 Entwurf. Kopf, rev, bestätigter Kopf und Figur jeder Welt stimmen mit der Weltbibliothek von A überein. Der Entwurf ist bytegleich mit `draft.toPlace()` des Baumeisters.

**3 · Frisches Profil C, vor dem ersten Spielstart.** C ist vorher nicht installiert und hat keine Datenbank `fableos-glimmer`. Vor dem Einspielen ist in C zusätzlich Notizen offen. Der Weg „Einspielen …“ → Datei führt in 62 ms zum Dialog ([Bild](3-dialog-einspielen.jpg)): „… Glimmertal: Aus der Sicherung kommen 2 Welten (Eigene Wiese, Gemeinsamer Hof) und 1 Baumeister-Entwurf.“ Vom Bestätigen bis zum Dock nach dem Neustart vergehen 395 ms. Danach gilt:

- Die Schlüssel `fableos.*` und der Dateibaum entsprechen der Sicherung.
- Es öffnen sich genau die Fenster der Sicherung (`settings`, `store`), Notizen nicht.
- **Glimmertal ist installiert, die Installation reist mit.** `storeInstall` findet „Öffnen“ und lädt nichts.
- Die Weltliste zeigt beide Welten mit derselben Kennzeichnung wie bei A ([Bild](3-weltliste-C.jpg)).
- Fingerabdruck, Revision, bestätigter Kopf, Figurenzuordnung, Aussehen und Inventar beider Welten sind gleich wie bei A.
- Der Baumeister öffnet den Entwurf mit fehlendem Wegstück und dem Zustand „Gesichert“ ([Bild](3-baumeister-C.jpg)).

**4 · Als dieselbe Figur weiterspielen, Rollen vertauscht.** B (unverändertes Profil) öffnet den Hof aus der eigenen Weltliste, C tritt bei (251 ms).

- Der Abgleich meldet `how` = `same` auf beiden Seiten mit gleichem Kopf (rev 4). Die Köpfe sind gleich, übertragen wurde nichts.
- B ist Gastgeberin mit der eigenen Figur. C ist Gast und spielt `p-1r5p4z681e3a25`, die Figur von A, mit gleichem Aussehen und gleichem Inventar `{"block.grass":12,"block.lantern":4,"block.plank":47,"block.stone":24}`.
- C sieht Planke und Stein aus Schritt 1, setzt eine Planke, B baut den Stein ab, beide sehen es.
- B sichert gemeinsam in 66 ms. Köpfe und bestätigte Köpfe sind auf beiden Seiten gleich (rev 7) ([Bild](4-weiterspielen-C.jpg)).

**7 · Offenes Spielfenster (C, Glimmertal läuft mit dem Hof).** B setzt einen Block, C hat dadurch einen noch nicht geschriebenen Journaleintrag. C spielt die Sicherung von A erneut ein. Der Dialog nennt jetzt auch, was ersetzt wird ([Bild](7-dialog-bei-offenem-spiel.jpg)). Nach dem Festschreiben und vor dem Neuladen (300 ms) versucht das alte Fenster ausdrücklich zu schreiben:

- `flush()` und `put(snapshot)` enden beide mit `conflict`, `stamp` steigt von 7 auf 8, der offene Eintrag (`pending` 1) wird nicht geschrieben.
- Der Neustart schließt das Spiel (offene Fenster danach: `settings`, `store`).
- Danach gelten Fingerabdrücke und Revisionen aus der Sicherung (Hof rev 4) statt des laufenden Stands (rev 8).
- B bemerkt den Abbruch und hält an.

Die beiden Warnungen `[glimmer] Speicher {code: conflict …}` des alten Fensters sind erwartet und im Protokoll aufgeführt.

**5 · Alte Sicherung ohne Abschnitt (B, Hof vorhanden).** Eingespielt wird die feste Datei [`alt-ohne-abschnitt.json`](../../../tests/fixtures/backups/alt-ohne-abschnitt.json) (fableOS 5.1, ohne `appData`, Glimmertal nicht installiert). Der Dialog ([Bild](5-dialog-ohne-abschnitt.jpg)) lautet: „Ausnahme Glimmertal: Die Sicherung enthält keine Glimmertal-Daten, auf diesem Gerät bleibt erhalten: 1 Welt (Gemeinsamer Hof). Glimmertal ist in der Sicherung nicht installiert – lade es danach im App Store, dann ist alles wieder da.“ Nach dem Neustart (400 ms) stammen Dateibaum und Einstellungen aus der alten Sicherung. **Die Rohdaten der Datenbank sind bytegleich** (44 770 Zeichen). Glimmertal ist danach nicht mehr installiert, wie es die alte Sicherung vorgibt. Nach erneutem Laden im Store ist der Hof wieder da (rev 9).

**6 · Beschädigter Abschnitt bei vorhandenem Hof (A).** Grundlage ist die feste Datei [`mit-abschnitt.json`](../../../tests/fixtures/backups/mit-abschnitt.json) mit der Mustersicherung `backup-v1` als Abschnitt. Zehn Arten wurden geprüft:

- falscher Fingerabdruck
- fehlender Stand am Kopf
- `app` ≠ `glimmer`
- Abschnitt `null`
- Abschnitt Fassung 2
- Speicherfassung 3
- unbekannte Figur
- ungültiger Entwurf
- keine fableOS-Sicherung
- kein JSON

In jedem Fall erscheint kein Dialog, nur eine Meldung, und nichts ändert sich: Rohdaten der Datenbank, Dateibaum und Schlüssel `fableos.*` sind bytegleich. Beispiele: „Sicherung nicht eingespielt · Die Glimmertal-Daten darin sind beschädigt. Es wurde nichts geändert. Der Verlauf der Welt „Musterwiese“ ist beschädigt: …“ ([Bild](6-meldung-beschaedigt.jpg)) und „Sicherung nicht eingespielt · Es wurde nichts geändert. Die Sicherung stammt von einer neueren Glimmertal-Fassung … Bitte zuerst Glimmertal aktualisieren.“ ([Bild](6-meldung-neuer.jpg)). Je abgelehntem Abschnitt steht eine Zeile `[Sicherung] glimmer: <code> · <field> · <reason>` in der Konsole, das sind 8 erwartete Zeilen. Zur Gegenprobe öffnet die unbeschädigte Datei den Dialog mit Musterhof und Musterwiese. „Abbrechen“ ändert nichts.

**8 · Export ohne Glimmertal-Daten (D, nie geöffnet).** Die Sicherung von D entsteht ohne Warnung (17 113 Bytes, 81 ms). Der Abschnitt `glimmer` ist leer. **Es wird keine Datenbank angelegt**, weder beim Export noch beim Prüfen eines Einspielens. Spielt D die eigene Sicherung ein, erwähnt der Dialog Glimmertal nicht. In A mit Hof, Wiese und Entwurf kündigt der Dialog an ([Bild](8-dialog-leerer-abschnitt.jpg)): „Glimmertal: In der Sicherung gibt es keine Welten oder Entwürfe. Deshalb wird auf diesem Gerät gelöscht: 2 Welten (Eigene Wiese, Gemeinsamer Hof) und 1 Baumeister-Entwurf.“ Genau so kommt es: Nach dem Neustart (393 ms) sind alle vier Speicher leer, der Dateibaum stammt von D und Glimmertal ist nicht mehr installiert. Neu aus dem Store geladen zeigt es eine leere Weltliste.

**M · Mustersicherung über die Einstellungen (D).** Nach dem Einspielen von `mit-abschnitt.json` (53 454 Bytes, 624 ms bis zum Dock) ist Glimmertal installiert. Musterhof (rev 52, `ee41fb7e5c…`) und Musterwiese (rev 15, `46ec571db1…`) haben die Fingerabdrücke und Figuren aus `backup-v1.expect.json`, der Entwurf `muster.stollen` ist vorhanden.

**N · Modul nicht erreichbar (E, frisch, `save/backup.js` gesperrt wie offline vor dem ersten Laden):**

- Ohne installiertes Glimmertal entsteht die Sicherung ohne Warnung und ohne Glimmertal-Abschnitt.
- Eine Sicherung mit Abschnitt wird nicht eingespielt. Die Meldung lautet „… lassen sich gerade nicht prüfen, weil Glimmertal nicht geladen werden kann. Es wurde nichts geändert.“ Es ändert sich nichts.
- Bei als installiert eingetragenem Glimmertal (nur im Speicher gesetzt) entsteht die Sicherung mit der Warnung „Sicherung unvollständig“.

## Messwerte

| Wert | Ergebnis |
| --- | --- |
| Sicherung A (2 Welten, 1 Entwurf) | 83 429 Bytes, davon 63 901 Glimmertal und 16 046 Dateibaum |
| Export über die Einstellungen (Klick bis Datei gespeichert) | 88 ms (A), 81 ms (D) |
| Datei gewählt bis Dialog (Lesen und Prüfen einschließlich Bestand des Geräts) | 62 ms |
| „Einspielen“ bis Dock nach Neustart | 395 ms (C, frisch), 402 ms (C mit laufendem Spiel), 393 ms (A), 624 ms (Mustersicherung) |
| Gemeinsam sichern | 69 ms (A als Gastgeberin), 66 ms (B als Gastgeberin) |

## Änderungen an Dateien der Integration

`assets/js/os/apps/settings.js`, nur Abschnitt „Sicherung“:

1. **Fenstersitzung nach dem Einspielen.** *Anlass:* Schritt 3 schlug fehl. Nach dem Neustart öffneten sich die Fenster der verworfenen Sitzung (Notizen) statt der eingespielten. In Schritt 7 öffnete sich Glimmertal wieder. Ursache: `wm.persist()` schreibt beim `pagehide` die jetzige Sitzung über das eingespielte `fableos.session`. *Änderung:* `sys.wm.ready = false` vor dem Ersetzen von `localStorage`, wie es `wipe` schon tut.
2. **Dialogtexte nennen den Bestand des Geräts.** *Anlass:* Die Bilder zeigten drei Probleme.
   - „Vorhandene auf diesem Gerät werden entfernt“ sagt nicht, was verloren geht.
   - „Alle … App-Daten werden ersetzt“ widersprach bei alten Sicherungen „bleiben erhalten“.
   - „und 0 Baumeister-Entwürfe“.

   Außerdem sah eine Nutzerin ohne Glimmertal bei jeder neuen Sicherung den Satz „Glimmertal: Die Sicherung enthält keine Welten und Entwürfe. Vorhandene auf diesem Gerät werden entfernt.“, obwohl sie das Spiel nie hatte. *Änderung:*
   - Der Bestand des Geräts wird in jedem Fall gelesen.
   - Neue Sätze: „Aus der Sicherung kommen … Sie ersetzen auf diesem Gerät: …“, „In der Sicherung gibt es keine Welten oder Entwürfe. Deshalb wird auf diesem Gerät gelöscht: …“ und „Ausnahme Glimmertal: … bleibt erhalten: …“.
   - Der Hinweis auf den App Store erscheint, wenn die Sicherung Glimmertal nicht installiert.
   - Ohne Bestand auf beiden Seiten kein Satz zu Glimmertal.
   - Nullteile entfallen.
   - Weltnamen sind alphabetisch sortiert, denn die Reihenfolge der Welt-IDs wechselte von Lauf zu Lauf.
   - Ein ungültiges Datum lässt „Stand vom …“ weg.
3. **Fehlermeldungen beginnen mit dem Wichtigen.** *Anlass:* Im Bild der Meldung war „Es wurde nichts geändert“ abgeschnitten, und das Banner verschwand nach 5,2 s. *Änderung:*
   - Überschrift „Sicherung nicht eingespielt“.
   - Text beginnt mit „Die Glimmertal-Daten darin sind beschädigt. Es wurde nichts geändert.“ bzw. bei `too_new` mit „Es wurde nichts geändert.“, danach der Satz aus `backup.js`.
   - Warnungen stehen 12 s.
   - „Keine fableOS-Sicherung“ sagt jetzt „„<Datei>“ lässt sich nicht einspielen. Es wurde nichts geändert.“
4. **Konsolenzeile für die Fehlersuche.** Bei abgelehntem Prüfen oder Einspielen erscheint `[Sicherung] <app>: <code> · <field> · <reason> · Welt/Ort`. *Anlass:* Offener Punkt 2 aus 1B.
5. **Export ohne erreichbares Modul.** *Anlass:* Offline oder ohne geladenes Glimmertal hätte jede Nutzerin ohne Glimmertal „Sicherung unvollständig: Glimmertal-Daten sind nicht enthalten.“ gelesen. *Änderung:* Lässt sich das Modul nicht laden, wird nur gewarnt, wenn Glimmertal installiert ist. Fehler beim Lesen einer geladenen App warnen wie bisher. Schritt N prüft beide Fälle.

`assets/js/os/store/apps/glimmer/session.js` und `ui/start.js`:

6. **„zuletzt gemeinsam gesichert“.** *Anlass:* Schritt 1 schlug fehl. Nach „Gemeinsam sichern“ und „Zum Startmenü“ stand der Hof als „nur auf diesem Gerät“. Ursache: Das Verlassen überführt Uhr und Figuren in eine neue Revision (rev 4 über dem bestätigten Kopf rev 3). Sie geht auch an das Gastgerät, wird aber nicht bestätigt. *Änderung:* `rowOf` liefert zusätzlich `sharedBefore`, wenn ein bestätigter Kopf existiert, aber nicht der jetzige ist. Das Startmenü zeigt dann „zuletzt gemeinsam gesichert“ (`data-where="earlier"`, grüne Schrift wie „auf beiden Geräten gesichert“, [Bild](1-weltliste-A.jpg)). Der Kopf von `start.js` beschreibt das Feld. Ohne `sharedBefore` bleibt alles wie bisher, `1i-start.mjs` ist grün.

Neu: `tests/browser/1i-sicherung.mjs`, `tests/fixtures/backups/` mit `make.mjs`, `alt-ohne-abschnitt.json` (1 072 Bytes) und `mit-abschnitt.json` (53 454 Bytes), eine Zeile in `tests/README.md`.

## Befunde für andere Rollen

- **P (`save/backup.js`).** Die Sätze in `message` enthalten Technik, die eine Spielerin nicht versteht, etwa „(64ecc5a1… statt 254846d8…)“, „(palette[0]: air_first)“ oder „(app "notizen")“. Nachzustellen mit Schritt 6 oder `checkProfileBackup` auf einem Abschnitt mit verändertem `clock.tick` im Stand bei rev 10 von `w-musterwiese0b` aus `saves/backup-v1.json`. Die Einstellungen stellen jetzt einen verständlichen Satz voran. Vorschlag: den Satz für die Nutzerin und die technische Angabe getrennt liefern (`message` und z. B. `detail`). Das ist kein Fehler, nur Wortwahl.
- **fableOS (vfs.js, wm.js), nur aus dem Code abgeleitet, nicht nachgestellt.** Läuft fableOS desselben Profils in einem zweiten Tab, schreibt dieser beim Schließen (`pagehide` → `vfs` flush, `wm.persist`) seinen alten Dateibaum und seine Sitzung über die eingespielten. Glimmertal ist dagegen geschützt, weil das zweite Fenster `conflict` erhält (Schritt 7). So ließe es sich nachstellen: `os.html` zweimal öffnen, in Tab 1 eine Sicherung mit einer zusätzlichen Datei einspielen, Tab 2 schließen, Tab 1 neu laden. Die Datei sollte dann fehlen. Das liegt außerhalb des Abschnitts „Sicherung“ und ist nicht geändert.

## Offene Punkte

1. **Entscheidung Integration: leerer Abschnitt löscht.** Gemäß Vertrag 9.12 löscht eine Sicherung von einem Gerät ohne Glimmertal-Daten beim Einspielen alle Welten des Zielgeräts. Der Dialog sagt das jetzt deutlich (Schritt 8). Soll ein leerer Abschnitt stattdessen wie ein fehlender behandelt werden, also den Bestand behalten? Dann bräuchte ein gewolltes Leeren einen anderen Weg.
2. **Verlassen nach gemeinsamem Sichern.** Die Anzeige ist jetzt ehrlich: „zuletzt gemeinsam gesichert“. Schöner wäre, wenn „Zum Startmenü“ als Gastgeberin bei bestehender Verbindung den Abschiedsstand gleich gemeinsam bestätigt. Das ändert den Ablauf in `session.js` und ist nicht umgesetzt.
3. **Neuerer Stand auf dem Gerät.** Der Dialog warnt nicht, wenn eine Welt auf dem Gerät neuer ist als in der Sicherung. In Schritt 7 lag der Hof auf C bei rev 8, in der Sicherung bei rev 4. Er sagt nur „Sie ersetzen auf diesem Gerät: …“.
4. **Store-Fassung.** `session.js` und `ui/start.js` haben sich geändert. Installierte Glimmertal-Kopien mit Cache bekommen das erst mit einer neuen Store-Fassung.
5. **Nicht geprüft:**
   - Firefox und Safari.
   - Echtes Offline. Geprüft wurde nur mit gesperrtem Modul in einem frischen Profil. Ist das Modul einmal geladen, liefert der Service Worker es aus dem Cache.
   - IndexedDB nicht verfügbar (`unavailable`).
   - Große Sicherungen über die Einstellungen. 1B hat 20 000 Blockänderungen nur auf Modulebene gemessen.
   - Ein offener Baumeister, der nach dem Einspielen einen Entwurf zurückschreibt (offener Punkt 4 aus 1B). Entwürfe haben keine Konfliktprüfung, in Schritt 7 lief die Partie, nicht der Baumeister.
   - Das automatische Schreiben beim Verbergen der Seite. Der Testtreiber hält Seiten sichtbar, deshalb schreibt Schritt 7 ausdrücklich nach dem Festschreiben.
6. **Nicht atomar über beide Teile.** Das bleibt wie in 1B beschrieben. Scheitert `vfs.restore` nach gelungenem `restoreProfileBackup`, ist Glimmertal schon ersetzt. Das ist nicht nachgestellt.
