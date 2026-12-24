# Glimmertal · Arbeitsaufträge für parallele Umsetzung

Ein Arbeitsauftrag besteht aus einer Tabellenzeile, dem zugehörigen Schnittstellenabschnitt und dem Prüftor. Die Hauptsitzung übernimmt die Integration (I). Die übrigen Zeilen lassen sich einzeln an Subagents geben. Der Nutzer testet zunächst ausschließlich auf seinem Rechner. [Paketbaum und Schnittstellen](technik.md) · [Spielziele und Abnahme](../glimmertal.md)

## 0 · Paketstand

Hier wird jedes Paket abgehakt. Ein Haken heißt: Lieferung liegt als lokaler Commit vor, die Integration hat sie zusammengeführt und das Prüftor mit den echten Nachbarn wiederholt. Hinter dem Haken stehen Ergebnis-Commit und Bericht. Ein Paket in Arbeit trägt `[ ]` und den Vermerk *läuft* mit Arbeitskopie und Port. Wer die Arbeit fortsetzt, beginnt beim ersten offenen Eintrag und liest dessen letzten Bericht.

**Phase 0 · Machbarkeit**

- [x] 0A · Store und Prüfbasis (I) · 02.12.2026 · Commit `0dc7a00` · [Bericht](berichte/0a/2026-12-02-01/BERICHT.md) · [Aufbau aus frischer Arbeitskopie](berichte/0a/2026-12-02-02/BERICHT.md)
- [x] 0B-W · Welt (W) · 02.12.2026 · Commit `7ed78ca`, zusammengeführt in `a85159e` · [Übergabe](berichte/0b-w/2026-12-02-01/BERICHT.md) · [Integrationslauf](berichte/0e/2026-12-02-02/BERICHT.md) · [Randtest mit `render/mesh.js`](berichte/0b-r/2026-12-02-02/BERICHT.md)
- [x] 0B-R · Darstellung (R) · 02.12.2026 · Commit `be751aa`, zusammengeführt in `d344bc5` · [Übergabe](berichte/0b-r/2026-12-02-01/BERICHT.md) · [Integrationslauf](berichte/0b-r/2026-12-02-02/BERICHT.md)
- [x] 0B-U · Bedienung (U) · 02.12.2026 · Commit `6d60bf2` · [Übergabe](berichte/0b-u/2026-12-02-01/BERICHT.md) · [Integrationslauf](berichte/0b-u/2026-12-02-02/BERICHT.md) · Zielanzeige mit echter Welt folgt in 0E
- [x] 0B-S · Spielregeln (S) · 02.12.2026 · Commit `ab10c4e`, zusammengeführt in `b034f46` · [Übergabe](berichte/0b-s/2026-12-02-01/BERICHT.md) · [Integrationslauf](berichte/0e/2026-12-02-02/BERICHT.md)
- [x] 0C-P · Editorablage (P) · 02.12.2026 · Commit `d9c3a53`, zusammengeführt in `e02cd93` · [Übergabe](berichte/0c-p/2026-12-02-02/BERICHT.md) · [Integrationslauf](berichte/0c-p/2026-12-02-03/BERICHT.md) · [Lauf mit echter Ortsprüfung](berichte/0e/2026-12-02-01/BERICHT.md)
- [x] 0C-B · Baumeister (B) · Stufe 1 Datenmodell · 02.12.2026 · Commit `e704b76`, zusammengeführt in `269c3ba` · [Übergabe](berichte/0c-b/2026-12-02-01/BERICHT.md) · [Integrationslauf](berichte/0e/2026-12-02-01/BERICHT.md)
- [x] 0C-B · Baumeister (B) · Stufe 2 Editor und Rundgang · 02.12.2026 · Commit `93cae1a`, zusammengeführt in `98e40c6` · [Übergabe](berichte/0c-b/2026-12-02-02/BERICHT.md) · [Integrationslauf](berichte/0c-b/2026-12-02-03/BERICHT.md)
- [x] 0D-N · Verbindung (N) · 02.12.2026 · Commit `a8c676e`, zusammengeführt in `212e0e3` · [Übergabe](berichte/0d-n/2026-12-02-02/BERICHT.md) · [Integrationslauf](berichte/0d-n/2026-12-02-03/BERICHT.md)
- [x] 0E · Integration und Koop (I) · 02.12.2026 · Store-Fassung 0.3 · lokal abgenommen im [Abnahmelauf](berichte/0e/2026-12-02-05/BERICHT.md), Geräteabnahme in 0T offen
  - [x] Hof begehen und bauen (W + R + U + S) · 02.12.2026 · [Lauf](berichte/0e/2026-12-02-03/BERICHT.md)
  - [x] Hofentwurf sichern und öffnen (B + P) · 02.12.2026 · über den Store mit Neustart des Browsers · [Lauf](berichte/0e/2026-12-02-05/BERICHT.md)
  - [x] Zu zweit bauen (N) · 02.12.2026 · mit Teilstückgrenze, Trennen und Wiederbeitritt · [Lauf](berichte/0e/2026-12-02-03/BERICHT.md)
  - [x] Geänderten Hof im Koop prüfen, Rollen tauschen, Offline-Start mit Worker · 02.12.2026
    - [x] Rollen tauschen · [Lauf](berichte/0e/2026-12-02-03/BERICHT.md)
    - [x] Offline-Start mit Worker · [Lauf](berichte/0e/2026-12-02-04/BERICHT.md), wiederholt mit Fassung 0.3 im [Lauf](berichte/0e/2026-12-02-06/BERICHT.md)
    - [x] Geänderten Hof im Koop prüfen · [Lauf](berichte/0e/2026-12-02-05/BERICHT.md)
- [ ] 0T · Frühe Geräteprobe (I) · wartet auf einen freigegebenen Gerätetermin

**Phase 1 · Fundament**

- [x] Verträge und gemeinsame Bausteine der Phase 1 (I) · 02.12.2026 · [Bericht](berichte/1i/2026-12-02-01/BERICHT.md) · [technik.md, Abschnitt 9](technik.md) · Aussehen, Gesten, Leuchten in der Blocktabelle, `applyDeltas`, Speicherersatz und Prüfreihe des Speichervertrags · 116 reine Prüfungen
- [x] 1P · Welt dauerhaft speichern (P) · 02.12.2026 · Commit `e165eb5` · [Bericht](berichte/1p/2026-12-02-01/BERICHT.md) · zusammengeführt und mit den echten Nachbarn wiederholt: [Lauf](berichte/1i/2026-12-02-07/BERICHT.md), 198 reine Prüfungen, Weltspeicher 58, Editorablage 64, Baumeister 84, Koop 75 · `applyDeltas` beschleunigt · Langzeittest der Schreiblast offen
- [x] 1N · Dauerhafte Wiederaufnahme (N) · 02.12.2026 · Commit `bf23c97` · [Bericht](berichte/1n/2026-12-02-01/BERICHT.md) · zusammengeführt und mit den echten Nachbarn wiederholt: [Lauf](berichte/1i/2026-12-02-06/BERICHT.md), 175 reine Prüfungen, Wiederaufnahme 27, Verbindung 54, Koop 75 · Protokoll auf Fassung 2 · Wiederholung gegen den Weltspeicher aus 1P in 1I
- [x] 1W · Lichtausbreitung (W) · 02.12.2026 · Commit `86ad11b` · [Bericht](berichte/1w/2026-12-02-01/BERICHT.md) · zusammengeführt und mit den echten Nachbarn wiederholt: [Lauf](berichte/1i/2026-12-02-04/BERICHT.md), 145 reine Prüfungen, Darstellung 36 von 36, Koop 75 von 75 · Probestollen im echten Licht geprüft
- [x] 1R · Grafik und Kameras (R) · 02.12.2026 · Commit `a9606e2` · [Bericht](berichte/1r/2026-12-02-01/BERICHT.md) · zusammengeführt und mit den echten Nachbarn wiederholt: [Lauf](berichte/1i/2026-12-02-08/BERICHT.md), 212 reine Prüfungen, Grafik 32, Darstellung 36, Baumeister 84, Koop 75 · Lichtprobe mit dem echten Lichtfeld in 1I · Zeichenzeit auf dem iPad offen (0T)
- [x] 1U · Figuren und Oberfläche (U) · 02.12.2026 · Commit `85b5cea` · [Bericht](berichte/1u/2026-12-02-01/BERICHT.md) · zusammengeführt und mit den echten Nachbarn wiederholt: [Lauf](berichte/1i/2026-12-02-05/BERICHT.md), 153 reine Prüfungen, Bedienung 130, Eingabe 75, Baumeister 84, Koop 75 · Touch auf dem iPad offen (0T)
- [x] 1S · Zeit und Spielzustand (S) · 02.12.2026 · Commit `587bce1` · [Bericht](berichte/1s/2026-12-02-01/BERICHT.md) · zusammengeführt und mit den echten Nachbarn wiederholt: [Lauf](berichte/1i/2026-12-02-03/BERICHT.md), 128 reine Prüfungen, Koop 75 von 75 · Anschluss an die Partie in 1I
- [x] 1B · fableOS-Sicherung (P) · 02.12.2026 · Commit `264b0c1` · [Bericht](berichte/1b/2026-12-02-01/BERICHT.md) · zusammengeführt und wiederholt: [Lauf](berichte/1i/2026-12-02-09/BERICHT.md), 226 reine Prüfungen, Sicherung 43, Weltspeicher 58, Editorablage 64 · Anschluss in den Systemeinstellungen und Prüftor Systemsicherung in 1I
- [x] 1I · Integration und Abnahme der Phase 1 (I) · 02.12.2026 · zusammengeführt in `9a30ba1` · Store-Fassung 0.4 · lokal abgenommen im [Lauf](berichte/1i/2026-12-02-10/BERICHT.md): 226 reine Prüfungen, 1017 Prüfpunkte im Browser über 19 Prüfungen auf Port 8000 · Geräteabnahme in 0T offen
  - [x] Probestollen als zweiter Ort, Startmenü mit Weltliste · 02.12.2026 · Commit `998cfe4` · [Lauf](berichte/1i/2026-12-02-02/BERICHT.md) · 117 reine Prüfungen, Startmenü 24, Store-Einstieg 17, Koop 75
  - [x] Weltspeicher, Abgleich, Licht, Darstellung, Bedienung und Regeln an Sitzung und Partie anschließen (technik.md 9.11), dazu die fableOS-Sicherung in den Systemeinstellungen · 02.12.2026 · zusammengeführt in `9a30ba1` · [Lauf](berichte/1i/2026-12-02-10/BERICHT.md)
  - [x] Prüftor Lichtprobe · 02.12.2026 · Commit `9c81add` · [Bericht](berichte/1i-licht/2026-12-02-01/BERICHT.md) · auf Port 8000 wiederholt: 79 von 79, [Protokoll](berichte/1i-licht/2026-12-02-02/protokoll.txt)
  - [x] Prüftor Abnahme über zwei Tage mit vertauschten Rollen · 02.12.2026 · Commit `2106151` · [Bericht](berichte/1i-abnahme/2026-12-02-01/BERICHT.md) · auf Port 8000 wiederholt: 92 von 92, [Protokoll](berichte/1i-abnahme/2026-12-02-02/protokoll.txt)
  - [x] Prüftor Systemsicherung · 02.12.2026 · Commit `f2fd222` · [Bericht](berichte/1i-sicherung/2026-12-02-01/BERICHT.md) · auf Port 8000 wiederholt: 67 von 67, [Protokoll](berichte/1i-sicherung/2026-12-02-02/protokoll.txt)
- [x] 1K · Erster gemeinsamer Spielabend · lokaler Store-Test beider Rollen · 02.12.2026 · zusammengeführt in `605af9d` · Store-Fassung 0.5, Protokoll 3 · lokal abgenommen im [Lauf](berichte/1k/2026-12-02-01/BERICHT.md): Prüftor 76 von 76, 283 reine Prüfungen, 1231 Prüfpunkte im Browser über 22 Prüfungen auf Port 8000 · Geräteabnahme in 0T offen
  - [x] Vertrag der Hofprobe (I) · technik.md Abschnitt 10 · 02.12.2026 · Commits `3e3c2ae`, `4287ec2`, `0ba5ccd`, nachgeführt in `447442d` (10.10, 10.11)
  - [x] Gemeinsame Bausteine (I) · Blöcke Ackerboden, Beet, Saatgutbündel, `content/items.js`, `content/thread.js`, Prüfdaten `tests/fixtures/hofprobe-v1.json` · 02.12.2026 · Commit `5ba56cb`
  - [x] 1K-G · Weltvorlage und Schrittfolge (G) · 02.12.2026 · Commit `89cefca`, zusammengeführt in `aa3f4dd` · [Bericht](berichte/1k-g/2026-12-02-01/BERICHT.md)
  - [x] 1K-S · Fadenaktion (S) · 02.12.2026 · Commit `aadb79d`, zusammengeführt in `be01e9d` · [Bericht](berichte/1k-s/2026-12-02-01/BERICHT.md)
  - [x] 1K-F · Saatgut- und Beetregel (F) · 02.12.2026 · Commit `0f243e5`, zusammengeführt in `6764fa4` · [Bericht](berichte/1k-f/2026-12-02-01/BERICHT.md)
  - [x] 1K-U · Bedienung der Hofprobe (U) · 02.12.2026 · Commit `d5d6c3d`, zusammengeführt in `864ddd5` · [Bericht](berichte/1k-u/2026-12-02-01/BERICHT.md) · auf Port 8000 wiederholt: 104 von 104
  - [x] 1K-R · Darstellung der Hofprobe (R) · 02.12.2026 · Commit `644578d`, zusammengeführt in `3e92eb7` · [Bericht](berichte/1k-r/2026-12-02-01/BERICHT.md) · auf Port 8000 wiederholt: 30 von 30
  - [x] Hofprobe im Startmenü, Protokoll 3, Store-Fassung 0.5 und Prüftor `browser/1k.mjs` (I, technik.md 10.7) · 02.12.2026 · Commits `0044602`, `bb7fe2c`, `64983a2`, `0178942`, `447442d` · auf Port 8000: 76 von 76, [Protokoll](berichte/1k/2026-12-02-01/protokoll.txt)
  - [x] Musterwelt `tests/fixtures/saves/hofprobe-0.5.glimmertal.world` (abgeschlossene Hofprobe, Revision 19) mit Erwartung und Prüfung in `unit/1k-i.test.mjs` · 02.12.2026 · Commit `447442d`
  - [x] Korrektur nach der Abnahme: Die Figur des Gastgeräts blieb stehen, wenn nur das Gastgerät neu lud und wieder beitrat (alter Bewegungszähler bei der Gastgeberin). Behoben in `play.js` (`resync()`), neue Einzelprüfung in `browser/0e.mjs` · 02.12.2026 · [Bericht](berichte/0e/2026-12-02-22/BERICHT.md) · 0e 76, 1k 76, 1i-abnahme 92, 1i-licht 79, 1n 27 auf Port 8000
- [ ] 1K · Rückmeldung der Spielerinnen und Entscheidung für Phase 2 · braucht einen Spielabend der beiden Spielerinnen. Phase 2 ist lokal abgenommen. Die Rückmeldung kann noch Änderungen an der Hofprobe und am Ausbau des Hofs ergeben (technik.md 11.13).

**Phase 2 · Hof**

- [x] Vertrag und gemeinsame Bausteine der Phase 2 (I) · 02.12.2026 · Commits `3a8cb01`, `82c799a`, `1f548bd`, Basis der Pakete `07f567d` (Branch `glimmer/2`) · [technik.md, Abschnitt 11](technik.md) · Blöcke des Hofs, zusammengestellte Gegenstände, Werkzeugtabelle, Kalender- und Energiehilfen, Startausstattung, [neun Aufträge](auftraege/phase-2/)
- [x] 2S · Systeme, Kalender, Schlaf und Energie (S) · technik.md 11.2 · 02.12.2026 · Commit `32901bc`, zusammengeführt als `d51f375` · [Bericht](berichte/2s/2026-12-02-01/BERICHT.md) · 10 eigene Prüfungen, 354 reine Prüfungen zusammen · [Auftrag](auftraege/phase-2/2s.md)
- [x] 2F · Hofleben (F) · technik.md 11.3 · 02.12.2026 · Commit `5bd1c43`, zusammengeführt als `6d6bd91` · [Bericht](berichte/2f/2026-12-02-01/BERICHT.md) · 16 Pflanzen, 4 Tiere, Bienen, Wetter, 12 Regeln und die Tagesabrechnung, 21 eigene Prüfungen mit festem Testjahr · bei der Zusammenführung die Gerichte von 2K an die Erntepreise angeglichen (`68d56dd`) · [Auftrag](auftraege/phase-2/2f.md)
- [x] 2FW · Wasser (FW) · technik.md 11.4 · 02.12.2026 · Commit `05be8f5`, zusammengeführt als `c05c0e0` · [Bericht](berichte/2fw/2026-12-02-01/BERICHT.md) · 17 eigene Prüfungen, Messwerte für den 60-Zellen-Graben · [Auftrag](auftraege/phase-2/2fw.md)
- [x] 2K · Herstellen und Verkaufen (K) · technik.md 11.5 · 02.12.2026 · Commit `8c0b4e8`, zusammengeführt als `c12947d` · [Bericht](berichte/2k/2026-12-02-01/BERICHT.md) · 45 Rezepte, 16 Gerichte, 23 eigene Prüfungen · [Auftrag](auftraege/phase-2/2k.md)
- [x] 2T · Hofklang (T) · technik.md 11.6 · 02.12.2026 · Commit `a2c4e19`, zusammengeführt als `5d850b2` · [Bericht](berichte/2t/2026-12-02-01/BERICHT.md) · 27 Klänge und Musik je Ort und Jahreszeit aus Code, 18 eigene Prüfungen, Browserprüfung 48 (stumm) · angehört hat die Klänge noch niemand · [Auftrag](auftraege/phase-2/2t.md)
- [x] 2B · Hofbauplan (B) · technik.md 11.7 · 02.12.2026 · Commit `9d536d6`, zusammengeführt als `d02ffc8` · [Bericht](berichte/2b/2026-12-02-01/BERICHT.md) · Hof Fassung 2 (Bach mit 54 Quellen, Betten, Kochherd, Versandkiste, Werkbank, Stall mit Weide und Trog, Steinbruch, Bäume, zehn Anker), `HOF_PATCHES` mit 105 Zellen für ältere Welten, Flächenauswahl und Versetzen im Baumeister, Palette in Seiten, 15 eigene Prüfungen, Browserprüfung 85 · bei der Zusammenführung: stehendes Wasser im Baumeister über `stillWater` der Spielfläche, Quellenprüfung von 2FW an den Bach angepasst · [Auftrag](auftraege/phase-2/2b.md)
- [x] 2U · Bedienung des Hofs (U) · technik.md 11.8 · 02.12.2026 · Commit `16f75eb`, zusammengeführt als `bdeb11c` · [Bericht](berichte/2u/2026-12-02-01/BERICHT.md) · Energie, Geld, Datum, Hinweis, Morgenkarte, Ruhe, Tafeln für Herstellen und Versandkiste, 11 eigene Prüfungen, Browserprüfung 154 · [Auftrag](auftraege/phase-2/2u.md)
- [x] 2R · Darstellung des Hofs (R) · technik.md 11.9 · 02.12.2026 · Commit `9e35cf6`, zusammengeführt als `60f3f95` · [Bericht](berichte/2r/2026-12-02-01/BERICHT.md) · Stile der 26 Hofblöcke, Felder und 16 Pflanzen in vier Stufen, vier Tierarten, Wasser über `setWater`, Wetter und Jahreszeiten, 14 eigene Prüfungen, Browserprüfung 39, Zeichenzeit mit ganzem Hof 0,5 ms · [Auftrag](auftraege/phase-2/2r.md)
- [x] 2P · Inhaltsstand und Musterwelten (P) · technik.md 11.10 · 02.12.2026 · Commit `a0ee7ab`, zusammengeführt als `30ef3a9` · [Bericht](berichte/2p/2026-12-02-01/BERICHT.md) · 13 eigene Prüfungen, 303 reine Prüfungen zusammen · [Auftrag](auftraege/phase-2/2p.md)
- [x] 2I · Integration und Abnahme der Phase 2 (I) · technik.md 11.11, Stand nach der Zusammenführung in 11.14
  - [x] Anschluss an Sitzung und Partie, Protokoll 4, Store-Fassung 0.6 · 02.12.2026 · Commits `4528bea` (`hof.js`, Fassungen, Katalog), `b7e08fc` (Verdrahtung in `play.js`, `session.js`, `stage.js`), `08c0ead` (Hofbauplan angeschlossen), `1ca3dda` (technik.md 11.14) auf `glimmer/2` · im Browser erprobt: Hacken, Säen, Gießen, Kanne am Bach, Graben, Kiste, Werkbank, Schlaf und Morgenkarte, Klang, Lautstärke, gleicher Fingerabdruck auf beiden Geräten · 446 reine Prüfungen
  - [x] Bestehende Koop-, Speicher- und Hofprobe an die neue Hofvorlage und Startausstattung angepasst, 02.12.2026 auf Port 8011 bestanden. [0E · 76 Punkte](berichte/0e/2026-12-02-24/protokoll.txt), [1I · 92 Punkte](berichte/1i-abnahme/2026-12-02-06/protokoll.txt), [1K · 82 Punkte](berichte/1k/2026-12-02-04/protokoll.txt).
  - [x] 2U-N · Symbole der Gegenstände (`ui/item-icons.js`, Leiste, Inventar, Tafeln) · integriert am 02.12.2026, Lieferung `60e50fb`, 70 Gegenstände, 25 Browserprüfpunkte. [Lauf](berichte/2u-symbole/2026-12-02-01/BERICHT.md)
  - **Fortsetzung am 02.12.2026.** Drei Sol-Subagenten bearbeiteten die Prüftore 2I-W, 2I-H und 2I-J. Nach dem Jahreslauf prüfte der Subagent von 2I-J auch die Gegenstandssymbole der Integration.
  - [x] 2I-W · Prüftor Wasserprobe (`browser/2i-wasser.mjs`) · integriert am 02.12.2026, Lieferung `555d755`, zweimal 36 Prüfpunkte, mit Wasserlauf über die Teilstückgrenze. [Lauf](berichte/2i-wasser/2026-12-02-01/BERICHT.md)
  - [x] 2I-H · Prüftor Hof im Browser, integriert am 02.12.2026, Lieferung `57cac46`. Zweimal 184 Prüfpunkte, einschließlich erneutem Laden, Gastgeberwechsel und Übernahme eines alten Hofs. [Lauf](berichte/2i-hof/2026-12-02-01/BERICHT.md)
  - [x] 2I-J · Prüftor Hofjahr ohne Browser (`unit/2i-jahr.test.mjs`), integriert am 02.12.2026, Lieferung `166e918`. Vier Jahresläufe mit je 801 Revisionen, allen 16 Pflanzen und vier Tierarten. [Lauf](berichte/2i-jahr/2026-12-02-01/BERICHT.md) · [Auftrag](auftraege/phase-2/2i-jahr.md)
  - [x] Lokale Abnahme am 02.12.2026. Port 8011 mit 452 Node-Prüfungen und 1.812 Browserprüfpunkten, Merge `9e950f7`, Port 8000 mit 452 Node-Prüfungen und 1.813 Browserprüfpunkten. [Abnahmebericht](berichte/2i/2026-12-02-07/BERICHT.md)

**Phase 3 · Dorf**

- [x] 3D · Dorfbewohner und Alltag · 03.12.2026 · `a41add1` und `6822855` · Tageswege, Freundschaft, Aufträge und vier saisonale Feste. [Tageswege](berichte/3d/2026-12-03-02/BERICHT.md) · [Festplatz und gemeinsamer Auftrag](berichte/3i-fest/2026-12-03-05/BERICHT.md)
- [x] 3B · Lindhain · 03.12.2026 · `379f488` · Zwölf Wohnplätze, Markt, Arbeitsplätze und Anschluss an den Hof. [Ortsprüfung](berichte/3b/2026-12-03-01/README.md) · [Versetztes Haus im Koop](berichte/3i/2026-12-03-05/3i-dorf.txt)
- [x] 3K · Dorfläden · 03.12.2026 · `f593d95` · Neun Sortimente, gemeinsamer Geldbeutel, Angebote nach Ruf und Tierkauf bei Ole. [Handelsregeln](berichte/3k/uebergabe.md) · [Hofjahr mit Tierkauf](berichte/3i-hof/2026-12-03-02/BERICHT.md)
- [x] 3U · Dorf-Dialog · 03.12.2026 · `a87d708` · Gespräch, Geschenk, Auftrag, Laden und Fest per Tastatur und Touch bedienen. [Übergabe und Bildschirmfotos](berichte/3u/uebergabe.md)
- [x] 3M · Gemeinschaftstruhe · 03.12.2026 · `f436d0f` · Bauplan bei Hedda freischalten, zwei Ortsfächer getrennt nutzen, gefüllte Truhe gegen Abbau schützen. [Regeln und Koop-Prüfungen](berichte/3m/README.md)
- [x] 3I · Integration und Abnahme · 03.12.2026 · `61c83bd` · Lokaler Store 0.7 mit Protokoll 5, Editor-Entwürfen und älteren Höfen. [Abnahme auf Port 8000](berichte/3i/2026-12-03-05/BERICHT.md) · [Update und Offline-Wiederaufnahme](berichte/3i-update/2026-12-03-05/protokoll.txt)

**Zwischen Phase 3 und 4 · Spieloberfläche**

- [x] 3UI · Pixelgrafik für die bestehende Spieloberfläche · Integration, Store 0.7.1 in `68659d0` · lokal abgenommen am 03.12.2026. [Durchlauf und Bildschirmfotos](berichte/3ui/2026-12-03-03/BERICHT.md)

**Phase 4 · Prolog und Kapitel 1**

- [x] 4G · Prolog, Altwald und Kapitelregeln · 03.12.2026 · `cecaf98`, `1c6b01b`, `e8e095a`, `48a06b4`, `b2765f1`. [Prüfszene](berichte/4g-szene/README.md) · [Faden am Schrein](berichte/4g-schrein/2026-12-03-01/README.md)
- [x] 4U · Tagebuch und Karte · 03.12.2026 · `0c7de11`, `dd39178`. [Desktop und Touch](berichte/4u/2026-12-03-05/BERICHT.md)
- [x] 4S · Glimmerfaden und Formstab · 03.12.2026 · `ec94abb`. [Linien, Flächen und Materialverbrauch](berichte/4s/2026-12-03-01/BERICHT.md)
- [x] 4P · Bestehende Höfe migrieren · 03.12.2026 · `388eba8`, `4962356`. [Store-Prüfung mit Stall und Truhen](berichte/4p/2026-12-03-03-main/BERICHT.md)
- [x] 4I · Freies Bauen am ersten Schrein, Integration und lokale Abnahme · 03.12.2026 · Spielfassung `e139002`. [Abnahme und Musterwelt](berichte/4i/2026-12-03-02/BERICHT.md)

**Phase 5 · Kapitel 2–4**

- [x] 5SEE · Spiegelsee · 03.12.2026 · `0407a46`, `553507f` · [Bericht](berichte/5see/2026-12-03-02/BERICHT.md)
- [x] 5BERG · Kammgebirge · 03.12.2026 · `71a6b75`, `780fc6b` · [Bericht](berichte/5berg/2026-12-03-04)
- [x] 5MOOR · Dämmermoor · 04.12.2026 · `d2fc648`, `75ab4cc` · [Bericht](berichte/5moor/2026-12-04-02)
- [x] 5G · Neue Kapiteloperationen · 03.12.2026 · `e28ee95` · [Bericht](berichte/5g/2026-12-03-01)
- [x] 5S · Gaben anwenden · 04.12.2026 · `64fafa9`, `14df8cf` · [Bericht](berichte/5s/2026-12-04-01)
- [x] 5F · Quellen und Pflanzenwirkung · 04.12.2026 · `64fafa9`, `14df8cf` · [Bericht](berichte/5s/2026-12-04-01) · Schatten zur Lichtsaat am 07.12.2026 nachgeliefert (5F-Schatten)
- [x] 5P · Bestehende Höfe auf Inhaltsstand 4 · 04.12.2026 · `7f23608`, `eab52d3` · [Bericht](berichte/5p/2026-12-04-01/BERICHT.md)
- [x] 5I · Integration und Abnahme der Phase 5 (I) · lokal abgenommen am 07.12.2026 auf `48256ef` · [Abnahmebericht](berichte/5i/2026-12-07-07/BERICHT.md) · Store 0.9 in `8e3805e`, Update 0.8 → 0.9 offline in `9fcb32c`
  - [x] 5I-Store · Prüftor `browser/5i.mjs` und Musterwelt 0.9 · 07.12.2026 · `7ac5c99`, in `main` mit `ccc2483` · [Übergabe](berichte/5i-store/2026-12-07-02/BERICHT.md)
  - [x] 5F-Schatten · Schatten über ungeschützten Beeten, die Lichtsaat fernhält · 07.12.2026 · `4fc8f9b`, in `main` mit `ccc2483` · [Übergabe](berichte/5f-schatten/2026-12-07-04/BERICHT.md)
  - [x] Gesamte Prüfreihe der Phase 5 auf Port 8000 und Abnahmebericht · 07.12.2026 · 42 Tore auf `d6c4c72` (Belege in `e996192`), Abnahme nach dem Zusammenführen auf `48256ef` · [Abnahmebericht](berichte/5i/2026-12-07-07/BERICHT.md)

**Phase 6 · Finale und danach** · [Vertrag](technik.md#15--himmelsinseln-finale-und-folgejahr-07122026) · [Aufträge](auftraege/phase-6/README.md)

- [x] 6FIN · Himmelsinseln und Finale · 07.12.2026 · `184eba3` · [Bericht](berichte/6fin/2026-12-07-03) · [Auftrag](auftraege/phase-6/6fin.md)
- [x] 6D · Folgejahr · 07.12.2026 · `49cba83` · [Berichte](berichte/6d) · [Auftrag](auftraege/phase-6/6d.md)
- [x] 6S · Freies Formen · 07.12.2026 · `67368a0` · [Bericht](berichte/6s/2026-12-07-01) · [Auftrag](auftraege/phase-6/6s.md)
- [x] 6U · Bedienung für Freies Formen und Abspann · 07.12.2026 · `07878cc` · [Berichte](berichte/6u) · [Auftrag](auftraege/phase-6/6u.md)
- [x] 6P · Bestehende Welten auf Inhaltsstand 5 · 07.12.2026 · `80eebf7` · [Bericht](berichte/6p/2026-12-07-03/BERICHT.md) · [Auftrag](auftraege/phase-6/6p.md)
- [x] 6I · Integration und Abnahme der Phase 6 (I) · 07.12.2026 · Fassung 0.95 auf `main` `76ebfad` (Produktstand `68fb482`), Protokoll 8, Inhaltsstand 5, neue Welten mit Generator 2 · ganze Prüfreihe 49 von 49 Toren grün, 637 von 637 reinen Prüfungen, Offline-Update 0.9 → 0.95 26 von 26 · [Abnahmebericht](berichte/6i/2026-12-07-04/BERICHT.md) · offen: Geräteabnahme, Rückmeldung der Spielerinnen
  - [x] 6I-Store · Prüftor `browser/6i.mjs` und Musterwelt 0.95 · 07.12.2026 · `36e694e`, zusammengeführt in `4858b48` · [Laufprotokolle](berichte/6i-store) · [Auftrag](auftraege/phase-6/6i-store.md) · der Subagent wurde vor der Übergabe gestoppt, ein eigener Bericht fehlt; sein Tor lief danach in der Integration dreimal ganz grün (13 von 13)
  - [x] Prüfreihe `phase2-pruefen.py --phase 6` gegen `glimmer/int` (Fassung 0.95) · 07.12.2026 · Lauf 01 auf `75f78d6`: 46 von 48, rot `0b-u` (Fehler im Spiel, behoben in `adb2c6b`) und `1i-licht` (Fehler der Prüfung, `17db3af`) · Lauf 04 auf `68fb482`: 49 von 49 · [Messwerte](berichte/6i/2026-12-07-04/messwerte.json)

**Phase 7 · Feinschliff zur Vollversion** · [Soll-Ist-Abgleich vom 07.12.2026](berichte/2026-12-07-soll-ist.md) · [Vertrag](technik.md#16--feinschliff-zur-vollversion-07122026) · [Aufträge](auftraege/phase-7/README.md)

- [x] 7W · Wildnis: Generator 2 mit Wäldern, Seen, Höhlen, Erzen, Ruinen, Schatzkisten und Inschriften · 07.12.2026 · `44e72eb` · [Bericht](berichte/7w/2026-12-07-02/BERICHT.md) · [Auftrag](auftraege/phase-7/7w.md)
- [x] 7T · Klang und Musik je Ort, Klänge für Dorf, Geschichte und Gaben · 07.12.2026 · `43b893e` · [Bericht](berichte/7t/2026-12-07-01) · [Auftrag](auftraege/phase-7/7t.md) · gehört hat die Klänge noch niemand
- [x] 7F · Pflanzen und Glimmerwesen · 07.12.2026 · `3731d69`, zusammengeführt in `1ccec2d` · [Bericht](berichte/7f/2026-12-07-05/BERICHT.md) · Anschluss an die Partie in 7A · Ladenfilter `offerOpen` wartet auf 7G
- [x] 7G · Küche, Werkzeug und Vorkommen · 07.12.2026 · `f80b098`, zusammengeführt in `5877ede` · [Bericht](berichte/7g/2026-12-07-01/BERICHT.md) · 40 Gerichte, Stärken, Spitzhacke und Axt, Kraft fürs Graben · Tempo, Licht und Anzeige der Stärken schließt 7A an
- [x] 7B · Baustoffe und Möbel · 07.12.2026 · `3396901`, zusammengeführt in `44dabf5` · [Bericht](berichte/7b/2026-12-07-03/BERICHT.md) · 73 neue Blockarten · Uhr, Gruppen der Leiste und Werkbankliste schließt 7A an
- [x] 7K · Gefahr und Kampf · 07.12.2026 · `e5590ae`, zusammengeführt in `9df60ee` · [Bericht](berichte/7k/2026-12-07-02/BERICHT.md) · Anschluss an die Partie in 7A
- [x] 7N · Namen, Kleidung, Tageslänge · 07.12.2026 · `c3e6efd`, zusammengeführt in `59ef296` · [Bericht](berichte/7n/2026-12-07-01/BERICHT.md) · Tageslänge im Startmenü angeschlossen (`98dba8d`), Rest in 7A
- [x] 7M · Karte und Geschichte · 07.12.2026 · `6ed3e74`, zusammengeführt in `73287c3` · [Bericht](berichte/7m/2026-12-07-01/BERICHT.md) · Karte, Markierungen, Freundschaftsstufen, Inschriften im Tagebuch · Anschluss an die Partie in 7A
- [x] 7A · Anschluss der Phase-7-Pakete an die Partie (`play.js`, `hof.js`, HUD, Klang) mit Zwei-Profil-Prüfung · 07.12.2026 · `7537a96`, zusammengeführt in `d5282ae` · [Bericht](berichte/7a/2026-12-07-13/BERICHT.md) · Tor `7a` 101 von 101, Prüfreihe der Phase 7 mit 57 von 57 Toren ([Messwerte](berichte/7i/2026-12-07-7a-05/messwerte.json)), 766 reine Prüfungen · vier Fehler im Spiel behoben (Nacht bei anderer Tageslänge, Uhr der Welt im Spiegel, eigenes Glimmerwesen im Blick, Hinweis „Streicheln“ außer Reichweite) · [Auftrag](auftraege/phase-7/7a.md), [Fortsetzungsauftrag](auftraege/phase-7/7a-fortsetzung.md) nach dem Abbruch des ersten Subagents · offen: Zeilen in `FRIEND_UNLOCKS` für Inhalte aus 7G, 7F und 7B (inhaltliche Entscheidung), Tageslänge in der Weltliste, „Speichern“ im Figuren-Editor bei 1280 × 800 außerhalb des Bilds (geht an 7U-Editor)

**Phase 7 · Abnahme der Vollversion**

- [x] 7Q · Abnahme der Vollversion · 07.12.2026 · `7186ef3` (geprüfter Stand `1d023e7`), zusammengeführt in `fc9ff94` · [Bericht](berichte/7q/2026-12-07-22/BERICHT.md) · Tor `7q` 57 von 57 in knapp zehn Minuten: eine Welt von der Bruchlandung bis ins Folgejahr mit zwei Store-Profilen, zwei Rollenwechseln, zwei Unterbrechungen und Offline-Start, zweimal in Folge grün auf `7013441` und einmal auf dem Endstand · Prüfreihe der Phase 7 mit 59 von 59 Toren ([Messwerte](berichte/7i/2026-12-07-7q-01/messwerte.json)), 769 reine Prüfungen · Store-Update von 0.6, 0.7, 0.8, 0.9 und 0.95 je 26 von 26, dazu 0.95 auf den Endstand · alle neun Musterwelten und die 0.8-Welt aus `4i-store` öffnen in der installierten Vollversion zu zweit · ein Fehler im Spiel behoben (`c80a0c7`: Das Tagebuch nannte bei Tageslänge 10 oder 20 den falschen Tag unter Inschriften und Markierungen) · neue Musterwelt `glimmertal-vollversion-1.0` (Generator 2, Tageslänge 20) · [Auftrag](auftraege/phase-7/7q.md) · Abweichung vom Auftrag: Die Welt hält bei getrennter Verbindung an, deshalb prüft das Tor zwei Unterbrechungen (Gast geht, Gastgeberin schließt ohne Sichern) statt eines Alleingangs der Gastgeberin · offen: Hedda wiederholt nach dem erledigten Auftrag ihren Satz in Gruß und Auftragskasten (Gestaltungsfrage), das Bild der Fliegerbrille ist im Tor nicht gelungen (geprüft ist sie über die Datensätze)
- [x] 7U-Editor · Figuren-Editor und Gruppenreihe der Werkbank passen in das Fenster (Befund aus 7A) · 07.12.2026 · `c260537`, zusammengeführt in `a672d84` · [Bericht](berichte/7u-editor/2026-12-07-01/BERICHT.md) · Tor `7u-editor` 75 von 75 (vorher 46 von 75) in fünf Größen, `1u`, `7n`, `7b`, `7a`, `2b`, `3ui`, `0b-u` und 766 reine Prüfungen grün · [Auftrag](auftraege/phase-7/7u-editor.md)
- [x] 7U-Editor, Teil 2 · Herstelltafel, Versandkiste, Truhe und Dorf-Dialog rollen bei geringer Höhe als Ganzes, der Kopf mit dem Schließen-Knopf bleibt stehen (Handy quer 844 × 390) · 07.12.2026 · `8088abd`, zusammengeführt in `7f93796` · [Bericht](berichte/7u-editor/2026-12-07-03/BERICHT.md) · Tor `7u-editor` 155 von 155 (vorher 133 von 136 in der erweiterten Fassung), `0b-u`, `2b`, `3ui`, `3u`, `6d`, `7b`, `7a` und 766 reine Prüfungen grün · offen: im schmalen Figuren-Editor weicht die Fokusfolge von der sichtbaren Folge ab, Höhen zwischen 220 und 626 Pixel sind nicht eigens gemessen
- [x] 7I · Vollversion im lokalen Store (I) · 07.12.2026 · Fassung 1.0 auf `main` `655a49b` (Produktstand `1d023e7`), Protokoll 9, Inhaltsstand 5, Ausbaustufe „Vollversion“, Store-Texte und README · **lokal geprüft, Geräteabnahme offen** · ganze Prüfreihe 59 von 59 Toren grün auf `1d023e7`, 769 von 769 reinen Prüfungen, Store-Update von jeder Musterfassung 26 von 26 · Kontrolle auf `main` nach dem Zusammenführen: 769 reine Prüfungen, `0a` 17 von 17, `3ui` 29 von 29, `7u-editor` 155 von 155, `7q` 57 von 57, Store-Update 0.95 → `655a49b` 26 von 26 · [Abnahmebericht](berichte/7i/2026-12-07-main-01/BERICHT.md) · kein Push, keine Veröffentlichung · offen: Geräteabnahme, Rückmeldung der Spielerinnen, Hörprobe, dazu die offenen Punkte am Spiel im Abnahmebericht
- [x] Vollbild (I/U) · 23.12.2026 · `97996fa`, zusammengeführt in `bd330c3` · Fassung 1.0.1 · [Lauf auf `main`](berichte/vollbild/2026-12-23-01/protokoll.txt) · [Bericht](berichte/vollbild/2026-12-22-01/BERICHT.md) · Tor `vollbild` 27 von 27 · [Vertrag](technik.md#1614--vollbild-fassung-101)
- [x] Cutscenes A bis J (I, W, U) · 24.12.2026 · Zweig `glimmer/cutscenes`, Fassung 1.1, Protokoll 10 · [Plan mit Commits je Szene](cutscenes.md) · [Abnahme](berichte/cutscenes-j/2026-12-24-cs-j-1/BERICHT.md) · [Vertrag](technik.md#17--cutscenes-23122026) · offen: Hör- und Sichtprobe auf den echten Geräten
- [ ] Geräteabnahme auf Desktop-Chrome und iPad Air · ausstehend bis zum freigegebenen Gerätetermin, braucht die beiden Zielgeräte und einen für beide erreichbaren HTTPS-Teststand

## 1 · Verteilen und zusammenführen

1. **Startstand herstellen.** I übernimmt zuerst 0A, macht den lokalen Store-Einstieg benutzbar und nennt den lokalen Basis-Commit sowie die Pfade zum Prüfordner und zum Testort. Der Basis-Commit enthält die aktuelle Planung. Eine Arbeitskopie von einem älteren Stand kennt sonst diese Verträge nicht.
2. **Schreibbereich vergeben.** Jeder Auftrag unten besitzt bestimmte Dateien. Pfade beziehen sich auf `assets/js/os/store/apps/glimmer/`, sofern kein anderer Ausgangspunkt genannt ist. Der Baum in `technik.md` ordnet jede Produktionsdatei einem Eigentümer zu. Nur I schreibt den Spiele-Katalog, `glimmer.js`, `session.js`, `versions.js` und `content/catalog.js`. S besitzt `sim/actions.js`. Fachpakete liefern Funktionen und Aktionsarten an diese beiden Stellen. Die Integration registriert sie beim Zusammensetzen. Neue Quelldateien erscheinen im Übergabebericht mit ihrem relativen `parts`-Pfad.
3. **Arbeitskopien trennen.** Pro gleichzeitig aktivem Auftrag einen lokalen Branch `glimmer/<paket>` und eine Arbeitskopie unter `plan/glimmertal/.lokal/worktrees/<paket>/` vom angegebenen Basis-Commit anlegen. Paketnamen dafür kleinschreiben, etwa `glimmer/0b-w`. Port 8000 gehört zur Integration. Jeder gleichzeitig laufende Testserver bekommt einen eigenen freien Port ab 8001 und bindet an `127.0.0.1`. Wer einen Nachfolger braucht, integriert den benötigten Vorgänger oder bekommt den neuen gemeinsamen Basis-Commit.
4. **Gegen die Schnittstelle entwickeln.** Ein Paket darf seine isolierte Prüfung beginnen, sobald seine Zeile startet. Fehlt das Nachbarpaket, verwendet der Test einen kleinen Ersatz mit der festgelegten Schnittstelle. Dafür liegen der Hofweg-Testort, ein Paar Beispielaktionen und ein steuerbarer Testtransport im Prüfordner. Die Produktivdateien importieren ausschließlich ausgelieferte Module. Das Prüftor benennt, wann der Zusammenschluss gegen die echten Nachbarn fällig ist.
5. **Änderung eines Vertrags.** Der Lieferant meldet I die konkrete Signatur, ein Datenbeispiel, den Anlass und die betroffenen Nachbarpakete. I aktualisiert Spezifikation und Prüfdaten zusammen und gibt den neuen Basisstand weiter. Unabhängige Arbeit läuft weiter. Bei Konflikten in einer gemeinsam benötigten Datei führt deren Eigentümer die Änderung zusammen.
6. **Übergabe.** Jedes Paket legt in seiner Arbeitskopie unter `plan/glimmertal/berichte/<paket>/<lauf>/` einen Bericht mit Basisstand, geänderten Dateien, Exporten, `parts`, genauen Testaufrufen, Ergebnissen und offenen Integrationsfällen an. Der Paket-Commit enthält die Lieferung samt Tests, Prüfdaten und Belegen. I verlinkt den Bericht und den Ergebnis-Commit im Hauptplan und hält den eigenen Integrationslauf separat fest. Beim nächsten Store-Test Version und Offline-Bestand gemeinsam prüfen. Alle Branches und Zusammenführungen bleiben lokal.

**Startauftrag zum Kopieren**

> Übernimm Paket **<ID>** aus diesem Dokument am lokalen Basis-Commit **<SHA>**. Lies den Eintrag, den Paketbaum und die darin genannten Verträge. Bearbeite die zugewiesenen Dateien in **<Arbeitskopie>**, prüfe mit **<Testwurzel und Port>** und liefere die Übergabe aus Punkt 6. Melde nötige Änderungen an gemeinsam genutzten Schnittstellen mit einem Beispiel an die Integration. Ziel ist das Prüftor deiner Zeile.

## 2 · Prüfumgebung auf dem gemeinsamen Rechner

0A richtet den Prüfordner in `plan/glimmertal/` ein und nimmt den gemeinsamen Unterbau in den Basis-Commit auf. Jede Arbeitskopie enthält damit die für ihren Stand passenden Prüfdaten und lädt Produktionscode und Tests aus derselben Kopie. I pflegt Unterbau und Startanleitung. Jedes Paket besitzt seine Testdateien und legt jeden Lauf in einem neuen Berichtsordner ab. Die Laufkennung enthält Datum und Versuch, zum Beispiel `2026-12-02-01`. [Ablage im Planordner](../README.md)

```text
plan/glimmertal/
  tests/README.md                  Node-Version, Installation und Aufrufe ab frischem Checkout
  tests/package.json               Browserwerkzeuge; package-lock.json hält die Versionen fest
  tests/lib.mjs                    Serveradresse, stumme Browserkontexte, Fehlerprotokoll
  tests/fixtures/place-edge-v1.json Ort über zwei Teilstücke mit benanntem Eingang
  tests/fixtures/actions-v1.json    konkurrierende und wiederholte Bauwünsche
  tests/fixtures/transport.mjs      Zustellung, Abbruch und Wiederholung steuerbar
  tests/fixtures/saves/            ab Phase 1 je ausgeliefertem Speicherformat eine Musterwelt
  tests/fixtures/backups/          fableOS-Sicherungen mit und ohne Glimmertal-Abschnitt
  tests/unit/<paket>.test.mjs      reine Funktionen, Serialisierung, deterministische Regeln
  tests/browser/<paket>.mjs        lokale Prüfungen mit echter App oder Paket-Testseite
  berichte/<paket>/<lauf>/         BERICHT.md, Messwerte, Fehlerprotokolle und Sichtbelege
```

Vorgesehener Aufruf vom Wurzelverzeichnis der jeweiligen Arbeitskopie (Beispiel für 0B-W).

```sh
export GLIMMER_ROOT="$PWD"
export GLIMMER_URL=http://127.0.0.1:8001
node --test plan/glimmertal/tests/unit/0b-w.test.mjs
```

Für 0E `GLIMMER_URL=http://127.0.0.1:8000` setzen und `node plan/glimmertal/tests/browser/0e.mjs` gegen den laufenden Integrationsserver ausführen. Die Startanleitung nennt die Schritte zum Installieren der festgelegten Playwright-Version und ihrer Browser. Das Testprogramm setzt Welt und Eingaben fest, sammelt Konsolenfehler und schaltet Audio stumm. A und B verwenden getrennte Speicher. Bei Neustartprüfungen werden die beiden Testprofile tatsächlich wieder geöffnet. Für den lokalen Store-Test gehen beide über `os.html` und die Store-Oberfläche. I prüft den Aufbau von 0A aus einer frischen Arbeitskopie anhand der gespeicherten Anleitung.

## 3 · Phase 0 im Detail

**Erste Verteilung nach 0A.** Bei drei freien Subagents zuerst **0B-W** (Welt), **0B-R** (Darstellung) und **0D-N** (Verbindung) vergeben. Alle drei können anhand desselben Testorts unabhängig liefern. Bei weiteren Slots sind auch 0B-U, 0B-S, 0C-P und der Datenanteil von 0C-B startfähig. Wenn ein Slot frei wird, zuerst die noch fehlenden Lieferungen für den sichtbaren Hof und den Baumeister besetzen. I integriert währenddessen lauffähige Teilergebnisse.

| Paket | Start / echte Nachbarn für die Abnahme | Schreibbereich und Lieferung | Prüftor |
| --- | --- | --- | --- |
| 0A · Store und Prüfbasis (I) | Erster Auftrag | `../glimmer.js`, `session.js`, `versions.js`, `ui/start.js`, `../../catalog/spiele.js` (genauer Pfad siehe Baum), gemeinsamer Testunterbau. Lokalen Eintrag und benutzbares Startfenster anlegen. | Im frischen Profil laden, öffnen, schließen und erneut öffnen. `registry.files('glimmer')` entspricht allen ausgelieferten App-Dateien. Die vier Beispielblöcke sind als Testpalette verfügbar. |
| 0B-W · Welt (W) | Start nach 0A, isoliert abnehmbar | `content/blocks.js`, `world/coords.js`, `world/terrain.js`, `world/chunks.js`, `world/collision.js`. Liefert Blockpalette, deterministische Welt, Raycast, Körperkollision und Mesh-Eingabe. | `unit/0b-w.test.mjs` prüft Chunkgrenzen bei −1/0 und 15/16, gleiche Welt bei umgekehrter Ladereihenfolge, Luftzelle im Bauplan und betroffene Nachbarchunks bei Änderung. |
| 0B-R · Darstellung (R) | Start nach 0A mit Testfeldern, echte Randszene mit 0B-W | `render/renderer.js`, `render/mesh.js`, `render/mesh-worker.js`, `render/atlas.js`, `render/camera.js`, `render/actors.js`. Erst sichtbare Flächen und zwei einfache Figuren, dann Worker und Kamera verbinden. | Einzelblock hat sechs Außenflächen, zwei opake Nachbarn zusammen zehn, auch über die Chunkgrenze. Alte Worker-Antwort nach neuer Änderung verwerfen. Ein echtes Browserfenster zeichnet die Randszene und gibt beim Schließen Ressourcen frei. |
| 0B-U · Bedienung (U) | Start nach 0A, sichtbarer Bauvorgang mit W und R | `ui/input.js`, `ui/hud.js`. Zielvorschau, Bewegungsachsen, getrennte Auslöser fürs Abbauen und Setzen, einfache Touch-Flächen für die Machbarkeitsprobe. | Gedrückte Bewegung endet bei Fokusverlust. Eine Betätigung erzeugt genau eine Aktion. Beim Blick auf den Testort markiert Abbauen den Treffer, Setzen die Nachbarzelle. |
| 0B-S · Spielregeln (S) | Start nach 0A, abschließende Prüfung mit Kollision aus 0B-W | `sim/actions.js`, `sim/movement.js`, `sim/inventory.js`. Minimalbestand und Bewegungszustand für zwei Figuren. | Dieselbe Aktion zweimal senden, zwei Figuren auf dasselbe Ziel setzen lassen, unerreichbares Ziel versuchen. In allen Fällen stimmen verbrauchtes Material, bestätigte Revision und Blockbestand. |
| 0C-P · Editorablage (P) | Start nach 0A, Speicherprobe im Editor mit 0C-B | `save/db.js`, `save/drafts.js`. Ein Ortsentwurf lässt sich atomar unter seiner Orts-ID ersetzen und lesen. | Speichern, Datenbank schließen, neu öffnen. Absichtlicher Transaktionsabbruch beim Ersetzen lässt die vorherige Fassung ladbar. |
| 0C-B · Baumeister (B) | Datenmodell ab 0A, Rundgang mit W, R, U und P | `place-format.js`, `builder/draft.js`, `builder/editor.js`, `content/places/weidenhang.js`. Reines `validatePlace` für alle Verbraucher, Palette, Setzen/Entfernen, Undo/Redo, Entwurf sichern, Rundgang und Übergabe des Entwurfs an eine Testwelt. | Hofweg versetzen, zurücknehmen, wiederholen, speichern und neu öffnen. Export/Import des Bauplans erhält Anker und explizite Luftzellen. Der erste reale Rundgang nutzt denselben Renderer und dieselbe Kollision wie die Partie. |
| 0D-N · Verbindung (N) | Ab 0A unabhängig von der 3D-Welt | `net/invite.js`, `net/peer.js`, `net/protocol.js`, `net/sync.js`, `ui/lobby.js`. Zweierverbindung, erste Begrüßung und Abgleich einer flüchtigen Welt inklusive ausgewähltem Ortsentwurf. | Zwei lokale Browserprofile tauschen echte Einladung und Antwort aus. Rollen tauschen, Verbindung abbrechen, neue Einladung verwenden. Falsche Antwort, dritte Verbindung und inkompatible Version ergeben einen verständlichen Zustand in der Lobby. |
| 0E · Integration und Koop (I) | Store und Zweierverbindung nach A+N, begehbarer Hof nach W+R+U+S, Baumeister nach B+P sowie W+R+U. Lokale Endabnahme nach 0A–0D | `session.js`, `ui/start.js`, `content/catalog.js`, Katalog und `browser/0e.mjs`. Die Lieferungen schrittweise in den lokalen Store aufnehmen. | Profil A versetzt den Hofweg. B tritt mit eigenem Speicher bei und sieht ihn. Gleichzeitig setzen, trennen, wieder beitreten und Rollen tauschen. App und Worker aus dem Offline-Cache starten. Ergebnisse pro Teilschritt protokollieren. |
| 0T · Frühe Geräteprobe (I) | Spielbarer Hof aus 0E und freigegebener Gerätetermin. Lokale Folgepakete können während der Wartezeit beginnen. | I protokolliert den Lauf unter `berichte/0t/<lauf>/`. Bei einem Fehler erhält N, U oder R den reproduzierbaren Fall. | Desktop-Chrome und iPad-Safari an verschiedenen Anschlüssen. Je Gastgeberrolle Einladung samt Messenger-Wechsel, Zeit bis zur Steuerbarkeit, zehn Minuten mit Touch-Bauen an der Kante und Bildzeiten messen. Auch einen gescheiterten Versuch festhalten und den erneuten Einstieg prüfen. |

Beim Feature-Zusammenschluss meldet jeder Lieferant seine echte Exportliste. Ein Agent für 0B-R kann seinen isolierten Mesh-Test abschließen, während W noch liefert. Den gemeinsamen Randtest übernimmt I erst mit beiden Ergebnis-Commits. Dasselbe Verfahren gilt für Editor/Speicher und Netzwerk/Simulation.

```mermaid
flowchart LR
    A["0A · Store und Prüfdaten"] --> W["0B-W · Welt"]
    A --> R["0B-R · Renderer"]
    A --> U["0B-U · Bedienung"]
    A --> S["0B-S · Simulation"]
    A --> B["0C-B · Baumeister"]
    A --> P["0C-P · Entwurfsablage"]
    A --> N["0D-N · Verbindung"]
    W & R & U & S --> Hof["Hof begehen und bauen"]
    Hof & B & P --> Editor["Hofentwurf sichern und öffnen"]
    Hof & N --> Koop["Zu zweit bauen"]
    Editor & Koop --> E["0E · Geänderten Hof im Koop prüfen"]
    E --> T["0T · Geräteprobe am freigegebenen Termin"]
```

## 4 · Phasen 1 bis 7 verteilen

Jede Gruppe startet mit dem integrierten Vorphasenstand. Innerhalb einer Phase dürfen die Zeilen mit getrennten Schreibbereichen gleichzeitig beginnen. Die dritte Spalte bezeichnet den Zeitpunkt, ab dem ein echter gemeinsamer Lauf sinnvoll ist. **I** besitzt in jeder Phase den Anschluss an Sitzung, Inhaltskatalog und Store sowie den Enddurchlauf aus Abschnitt 11 des Spielplans.

| Auftrag | Exklusiver Schreibbereich und Ergebnis | Abhängigkeit und Abnahme |
| --- | --- | --- |
| 1P · Welt dauerhaft speichern | `save/db.js`, `save/world-store.js`, `save/codec.js`, `save/migrations.js`. Export, Import, Vergleich paralleler Schreibvorgänge, geprüfte Sicherung. | Auf Phase 0 aufsetzen. Nach Neustart identischer Hash. Abgebrochener oder konkurrierender Schreibvorgang zerstört den letzten Stand nicht. Musterwelt im Prüfordner hinterlegen. |
| 1N · Dauerhafte Wiederaufnahme | `net/sync.js`, `net/protocol.js`, `ui/lobby.js`. Vergleich der Historie, Quittungen und vollständige Übertragung großer Zwischenstände. | Zuerst Speicherersatz, anschließend 1P. Älteres Profil eröffnet, erhält den neueren Stand und wird Gastgeberin. Divergierende Stände und Unterbrechung einer Teilübertragung nachstellen. |
| 1W · Lichtausbreitung | `world/light.js`, `world/chunks.js`. Sonnenzugang, lokales Licht und Aktualisierung über Grenzen. | 0B-W. In der Testhöhle eine Lampe setzen und entfernen, Dach öffnen und schließen. Jeweils die erwartete Änderung auf beiden Seiten einer Chunkgrenze prüfen. |
| 1R · Grafik und Kameras | `render/`. Lichtwerte, Tag und Nacht, zwei Kameraarten, gestaltete Figuren und Gesten darstellen. | Schnittstelle aus 1W, später echte Lichtprobe. Hofweg nachts ablaufen. Tiefe Höhle ohne und mit Laterne vergleichen. Beide Kameras treffen denselben Zielblock. |
| 1U · Figuren und Oberfläche | `ui/input.js`, `ui/hud.js`, `ui/avatar.js`, `ui/photo.js`. Touch, Editor, Gestenrad, Aufnahme. | Mit 1R und 1S in der Sitzung prüfen. Beide Profile sehen und behalten die gestaltete Figur. Touch-Probe vorerst lokal simulieren, später auf dem iPad wiederholen. Foto in fableOS öffnen. |
| 1S · Zeit und Spielzustand | `sim/clock.js`, `sim/actions.js`, `sim/inventory.js`, `sim/movement.js`, `sim/building.js`. Gemeinsame Zeit, Inventare, Gesten und Geisterblöcke. | Mit 1N/P: Pause stoppt Zeit und Fortschritt, Rollenwechsel erhält beide Inventare, eine angenommene Bauvorlage verbraucht einmal Material. |
| 1B · fableOS-Sicherung | P liefert `save/backup.js` auf Basis von 1P. I schließt den Export und das Einspielen in `assets/js/os/apps/settings.js` an. | Zwei Welten und einen eigenen Entwurf sichern. In frischem Profil vor dem ersten Spielstart über die Einstellungen einspielen. Welthashes, Figurenzuordnung und Entwurf vergleichen, mit 1N in vertauschten Rollen weiterspielen. Außerdem eine alte Sicherung ohne Spieleabschnitt laden und einen beschädigten Abschnitt bei vorhandenem Hof prüfen. |
| 1K · Erster gemeinsamer Spielabend | Nach Abschluss von Phase 1 integriert I die Hofprobe im Startmenü. G liefert `content/chapters/fadenprobe.js` und die Schrittfolge, S die Fadenaktion, F die Saatgut- und Beetregel, U die Bedienung und R die Lichtdarstellung in ihren Dateien aus dem Paketbaum. | Vor 2F beide Rollen über den Store durchspielen, beim Aufnehmen des Saatguts trennen, erneut verbinden und das Beet nach Gastgeberwechsel prüfen. Beim Termin mit den Spielerinnen für jede Rolle Tätigkeit und Wartezeiten sowie die freiwillige Fortsetzung festhalten. I verlinkt ihre Rückmeldung und die Entscheidung für den Hofausbau. |
| 2F · Hofleben | `sim/farm.js`, `content/farm.js`. Die Beetregel aus 1K um Felder, Jahreszeiten, Wetterfolgen, Tiere und Hofereignisse ergänzen. | Auf der spielbaren Hofprobe und der Uhr aus 1S aufbauen. Festes Testjahr mit Regen, Ernte, Futter und vier Saisonwechseln durchlaufen. |
| 2FW · Wasser | `sim/water.js`. Quellen, Gefälle, begrenzte horizontale Ausbreitung und Rückgang. | Beginnt parallel zu 2F. Graben über einen Rand öffnen, verschließen, speichern und wieder laden. Beide Profile haben denselben Wasserlauf. |
| 2K · Herstellen und Verkaufen | `sim/crafting.js`, `sim/trade.js`, `content/recipes.js`. Handwerk, Kochen, Werkzeugstufen und nächtlicher Versand. | Nutzt feste Inhalts-IDs aus der Phasenübergabe. Mit 2F und 1S Ernte verarbeiten und verkaufen, Erlös einmal gutschreiben. |
| 2T · Hofklang | `audio/sounds.js`, `audio/music.js`. Ereignistöne und Musik aus Code. | Ereignisse anfangs aus Prüfdaten. Im integrierten Spiel löst eine bestätigte Aktion genau einen Klang je Gerät aus. Automatische Läufe bleiben stumm. |
| 2B · Hofbauplan | `content/places/weidenhang.js`, `builder/editor.js`, `builder/draft.js`. Vollständiger Hof, Flächenauswahl und Versetzen samt Ankern. | Parallel zur Simulation. Im Frühstand eine eigene Testwelt bewahren und eine neue mit dem vollständigen Hof anlegen. |
| 3D · Dorfbewohner und Alltag | `sim/village.js`, `content/people/`. Zwölf Personen mit Tageszielen, Handelsschnittstelle, Freundschaft und Nebenaufträgen. | 3B liefert Ankernamen zu Phasenbeginn. Alle Tagesrouten und gemeinsamer Ruf werden mit dem ausgelieferten Ort geprüft. |
| 3B · Lindhain | `content/places/lindhain.js` sowie bei Bedarf `builder/`. Gebäude und begehbare Routen anlegen. | Parallel zu 3D. Eingang samt Haus versetzen, Ortsentwurf im Koop laden, Bewohner erreicht den versetzten Eingang. |
| 3K · Dorfläden | `sim/trade.js` und `content/recipes.js` um Sortiment und Freischaltungen ergänzen. | Stabile Personen- und Waren-IDs mit D abstimmen. Ein gleichzeitiger Kauf darf das gemeinsame Guthaben nur entsprechend den erfolgreichen Käufen belasten. |
| 3UI · Pixelgrafik für die Spieloberfläche | I führt die Gestaltung in `ui/`, den Ansichten der Sitzung und `builder/editor.js` zusammen. Pixelrahmen, Gegenstandssymbole und Auswahlzustände werden im Spielpaket gemeinsam genutzt. | Auf Store-Fassung 0.7 aufsetzen. Einstieg, Koop, Inventar, Dorfgespräch und Baumeister am Desktop und mit simuliertem Touch prüfen. [Spielbarer Nachweis](../glimmertal.md#3ui--pixelgrafik-für-die-spieloberfläche) |
| 4G · Prolog, Altwald und Kapitelregeln | `sim/story.js`, `sim/encounters.js`, `content/chapters/{prolog,altwald}.js`, `content/places/altwald.js`. Datenoperationen, kooperative Rätsel, Formstab-Freischaltung, friedlicher Wächter. | Beginnt nach der lokalen Abnahme von 3UI. Spielbare Beispiele und feste IDs zu Phasenbeginn an 4U, 4S, 4P. Abweichende Entscheidungen, Unterbrechung und doppelte Zustimmung dürfen nur einen Abschluss erzeugen. |
| 4U · Tagebuch und Karte | `ui/journal.js`, `ui/hud.js`. Beide Ansichten im Pixelstil aus 3UI gestalten, gemeinsamen Stand lesen, Einzelwahl absenden, Wiederholung beim Start anbieten. | Mit Prüfdaten beginnen, mit 4G prüfen. Beide Spielerinnen sehen die jeweils andere Wahl und können sich einigen. |
| 4S · Glimmerfaden und Formstab | `sim/building.js`, `sim/actions.js`. Ziele beider Figuren und Linien-/Flächenbau prüfen und atomar anwenden. | Mit 4G: vor Freischaltung ablehnen, nach Freischaltung Reichweite und gesamten Materialbedarf vor dem ersten Block prüfen. |
| 4P · Bestehende Höfe migrieren | `save/migrations.js` und alte Spielstände im Prüfordner. Neue Kapitelanker, Ersatzplatz und Prolog einmalig einfügen. | Mit Ortsdaten aus 4G einen selbst bebauten Altstand zweimal laden. Stall, Inventar und Figurennamen bleiben erhalten. |
| 4I · Freies Bauen am ersten Schrein | G besitzt Kapitelbedingungen und den versetzbaren Startanker, S registriert die gemeinsame Aktion, U ergänzt das Tagebuch. I führt die Lieferungen von 4G/4U/4S zusammen. | Stein einmauern, an freien Platz rufen, Rollen wechseln. Neuer Standort und Bauwerk sind erhalten. Erst beide Startzustimmungen beginnen das Kapitel. Im zweiten Lauf vor der Reparatur über die Schlucht bauen, vorzeitig den Schrein besuchen und danach regulär abschließen. Die Gabe wird genau einmal vergeben. |
| 5SEE · Spiegelsee | `content/places/spiegelsee.js`, `content/chapters/spiegelsee.js`. See, Schleusenrätsel und Erwerb der Wasserform. | Parallel zu BERG/MOOR gegen Kapitelformat aus Phase 4. Schleuse von beiden Seiten bedienen und die erworbene Quelle am Hof setzen. |
| 5BERG · Kammgebirge | `content/places/kammgebirge.js`, `content/chapters/kammgebirge.js`. Mine, Halle und Steinruf. | Wände und Licht der Mine im echten Renderer prüfen. Gelände nach dem gemeinsamen Wächter heben und senken, danach mit vertauschten Rollen laden. |
| 5MOOR · Dämmermoor | `content/places/daemmermoor.js`, `content/chapters/daemmermoor.js`. Nebel, Wächterin und Lichtsaat. | Friedliche und reguläre Lösung führen zum selben Abschluss. Am Hof gesetzte Lichtsaat bleibt nach Wiederaufnahme wirksam. |
| 5G · Neue Kapiteloperationen | `sim/story.js`, `sim/encounters.js`. Ergänzt die von SEE, BERG und MOOR benötigten Kapitelbedingungen und Rätseloperationen. | Die drei Gebiete liefern ihre kleinsten Prüfszenen zu Beginn. Für jede Szene prüfen, dass friedliche und reguläre Lösung dieselbe Gabe freischalten. |
| 5S · Gaben anwenden | `sim/building.js`, `sim/actions.js`. Zielwahl und atomare Bauaktionen für Wasserform, Steinruf und Lichtsaat. | Von jedem Gebiet ein Beispiel am Hof durchspielen. Vor der Freischaltung ablehnen, danach auch über eine Teilstückgrenze korrekt anwenden. |
| 5F · Quellen und Pflanzenwirkung | `sim/water.js`, `sim/farm.js`. Gesetzte Quellen und die Wirkung der Lichtsaat auf Pflanzen berechnen. | Mit 5S eine Quelle und eine Lichtsaat am Hof setzen. Nach Gastgeberwechsel stimmen Wasserlauf und Wachstumsfortschritt überein. |
| 6FIN · Himmelsinseln und Finale | `content/places/himmelsinseln.js`, `content/chapters/finale.js`. Ballon, finale Kooperation, Rückkehr zum Hof. | Nach Phase 5, parallel zu 6D und 6S. Beide Spielweisen bis zum Abspann und in die fortgesetzte Partie durchlaufen. |
| 6D · Folgejahr | `content/chapters/folgejahr.js`, `content/people/`, `sim/village.js`. Feste des Folgejahrs, freigeschaltete Nebengeschichten und Tagesabläufe. | Abschlussereignis mit FIN vereinbaren. Nach Gastgeberwechsel sind Feste und bereits abgeschlossene Geschichten korrekt vermerkt. |
| 6S · Freies Formen | `sim/building.js`, `sim/actions.js`. Blaupausen kopieren und spiegeln, große Bauaktionen in begrenzten Gruppen darstellen. | Mit dem Kapitelabschluss freischalten. Eine umfangreiche Änderung bleibt für Inventar, Speichern und Wiederholen eine fachliche Aktion. |
| 7Q · Abnahme | Eigenes Prüfpaket sowie Protokoll und Messwerte. | Kontrollierter Store-Update-Lauf von jeder Musterfassung zur Vollversion, beide Gastgeberrollen, Unterbrechung, Offline-Start und ganzer Spielverlauf. Nach lokalem Abschluss „lokal geprüft, Geräteabnahme offen“ eintragen. Zur Vollabnahme den kompletten Durchlauf auf Desktop-Chrome und iPad-Safari belegen. |
| 7I · Vollversion im lokalen Store | I führt Fehlerkorrekturen der Eigentümer zusammen und pflegt `catalog/spiele.js` und `README.md`. | Abnahme von 7Q auf dem lokalen Gesamtstand wiederholen. Eine externe Veröffentlichung ist eine spätere Nutzerentscheidung. |

**Zusätzliche Integrationslieferungen.** In den Phasen 2–6 liefert U die Bedienung der neu hinzukommenden Werkzeuge, Verkäufe und Kapitel über seine UI-Dateien. R zeichnet neue Wesen, Werkzeuge, Gewässer oder Effekte über seine Renderdateien. In den Phasen mit neuen Bestandsänderungen übernimmt S die Registrierung in `sim/actions.js`, soweit sie noch in keinem S-Auftrag der Phase enthalten ist. Änderungen an zusätzlichen Kapiteloperationen liegen bei G, neue versionsgebundene Inhaltsmigrationen bei P. I vergibt diese Ergänzungen mit dem konkreten Anwendungsfall an die jeweiligen Eigentümer. Ein Beispiel für Phase 2 ist „Rezept auswählen → kochen → beide sehen die geänderten Zutaten“. Die Abnahme verwendet die Spieloberfläche und die [Spielziele der jeweiligen Phase](../glimmertal.md).

## 5 · Wann ein Paket fertig ist

Der Einzelbericht benennt den letzten tatsächlich ausgeführten Test und seine Umgebung. Für das integrierte Prüftor lädt I die App wie eine Spielerin aus dem lokalen Store und prüft das Zusammenspiel der echten Module. Ein Protokoll mit Ersatztransport belegt die Ordnung der Nachrichten. Der getrennte Durchlauf mit einer echten WebRTC-Verbindung zwischen zwei Browserprofilen belegt den Codeaustausch, Abbruch und Wiederanlauf. Nach Phase 0 hält I fest, welche Zielwerte auf dem Rechner erreicht wurden und welche Messung auf dem iPad Air noch aussteht.
