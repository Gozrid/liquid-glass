# Plan: Glimmertal – ein Koop-Spiel für zwei

Stand 24.12.2026 · Glimmertal 1.1 (Vollversion mit Vollbild und allen Cutscenes), lokal geprüft, Geräteabnahme offen · App-Kennung `glimmer` · Anzeigename „Glimmertal“ · Rubrik Spiele

Idee, Geschichte, Spielsysteme und Phasen sind abgestimmt. Abschnitt 9 beschreibt das App-Paket und die lokalen Spieltests, Abschnitt 10 die Schnittstellen zwischen den Modulen. Abschnitt 11 ordnet die Umsetzung in Arbeitspakete. Die Einstellungen für Sichtweite, Lichtreichweite und Bildrate werden am spielbaren Prototyp geprüft.

Für die Umsetzung gehören zwei Detailpläne dazu.

- [Ordnerstruktur, Datenformate und Modul-APIs](glimmertal/technik.md) legt den Dateibaum des Spiels, die öffentlichen Funktionen und den Weg einer Änderung von der Eingabe bis zum gespeicherten Stand fest.
- [Arbeitsaufträge für Subagents](glimmertal/arbeitspakete.md) enthält den Schreibbereich jedes Auftrags, mögliche Parallelstarts, Prüffälle, lokale Testpfade und die Übergabe an die Integration.

Noch nicht entschiedene Ideen sammelt die [Ideenliste](glimmertal-ideen.md).

Für alle Arbeitsdaten gilt die [Ablage im Planordner](README.md). Der [Prüfbericht vom 02.12.2026](glimmertal/berichte/2026-12-02-planpruefung.md) hält die fünf Änderungen an diesem Plan fest. Die [Prüfumgebung](glimmertal/tests/README.md) beschreibt Einrichtung, Server und Aufrufe.

**Bei allen Glimmertal-Tests bleibt der Mauszeiger des Nutzers frei**, damit er parallel weiterarbeiten kann. Integration und Subagents führen lokale Browsertests mit Playwright in eigenen Testprofilen ohne sichtbares Fenster aus (`HEADED` ungesetzt). Klicks, Ziehen und Tasteneingaben gehen direkt an die Testseite. Benötigt eine manuelle Prüfung den echten Mauszeiger, bleibt sie bis zu einem mit dem Nutzer vereinbarten Termin offen. [Entscheidung vom 03.12.2026](glimmertal/berichte/2026-12-03-mauszeiger.md)

## Arbeitsanweisung für den Hauptagenten

Bei einem Umsetzungsauftrag übernimmst du die Rolle **Integration (I)**. Du verantwortest den lokal installierbaren Gesamtstand und die Abnahme. Die Paket-IDs unten sind dieselben wie im Auftragsplan.

1. **Stand aufnehmen.** Lies den Abschnitt „Stand“ unten und gleiche ihn mit den lokalen Commits, Arbeitskopien und Prüfberichten ab. Setze beim ersten offenen Paket an. Beim Erststart übernimmst du **0A** selbst. Stelle den lokalen Store-Einstieg, die gemeinsamen Prüfdaten und den Basis-Commit für die ersten Subagents bereit.
2. **Arbeit verteilen.** Nach 0A vergibst du bei drei freien Subagents **0B-W** (Blockwelt), **0B-R** (Renderer) und **0D-N** (Verbindung) parallel. Gib jedem Paket-ID, Basis-Commit, erlaubte Dateien, eigene Arbeitskopie, Testpfad, Port und Abnahmekriterium mit. Sobald ein Platz frei wird, vergib den nächsten unabhängigen Auftrag für Hof oder Baumeister. [Paketaufträge und Vorlage](glimmertal/arbeitspakete.md)
3. **Gemeinsame Dateien und Schnittstellen pflegen.** Du führst den Spiele-Katalog mit `parts`, den App-Einstieg, das Startmenü, die Sitzungssteuerung, die Versionsangaben und den Inhaltskatalog zusammen. Ändert sich eine Schnittstelle, aktualisiere Vertrag und Prüfdaten und teile den betroffenen Subagents denselben neuen Stand mit. [Dateizuständigkeiten und Modulverträge](glimmertal/technik.md)
4. **Lieferungen einzeln integrieren.** Prüfe den Diff und den Testbericht jedes Ergebnis-Commits. Führe die Lieferung lokal zusammen und wiederhole die relevanten Tests mit den echten Nachbarmodulen. Bei einem Fehler erhält der zuständige Subagent den reproduzierbaren Fall zur Korrektur. Für **0E** prüfst du selbst im lokalen Store auf Port 8000, ob zwei getrennte Chrome-Profile den im Baumeister geänderten Hof betreten und gemeinsam bauen können.
5. **Fortschritt für die nächste Sitzung festhalten.** Pflege unter „Stand“ die laufenden Paket-IDs, Zuständigkeiten, den zuletzt geprüften Integrationsstand und den nächsten freien Auftrag. Hake jedes integrierte Paket im [Paketstand](glimmertal/arbeitspakete.md) ab und jeden erbrachten Nachweis in den Abschnitten 7, 9.4 und 11, jeweils mit Datum und Verweis auf den Laufbericht. Verlinke die Übergaben und Laufberichte unter `plan/glimmertal/`. Jeder Eintrag nennt Ergebnis und offene Arbeit. Lokale Abnahme, Beobachtungen der Spielerinnen und Messungen auf den Zielgeräten erhalten getrennte Einträge. Derzeit erfolgen die Tests ausschließlich auf diesem Rechner. Ein Push und die öffentliche Veröffentlichung benötigen einen ausdrücklichen Auftrag des Nutzers.

## Stand

**Stand am 07.12.2026, Umsetzung mit Opus-Subagents.** [Paketstand](glimmertal/arbeitspakete.md) · [Vertrag der Phase 6](glimmertal/technik.md#15--himmelsinseln-finale-und-folgejahr-07122026) · [Vertrag der Phase 7](glimmertal/technik.md#16--feinschliff-zur-vollversion-07122026) · Aufträge [Phase 6](glimmertal/auftraege/phase-6/README.md) und [Phase 7](glimmertal/auftraege/phase-7/README.md)

- **Review der Vollversion (22.12.2026), abgeschlossen am 23.12.2026:** [Gesamtdokument mit allen Befunden](glimmertal/berichte/review/2026-12-22/BERICHT.md) · [Auftrag](glimmertal/auftraege/review/2026-12-22.md). 185 Befunde, davon 1 kritisch und 45 hoch.
- **Korrekturen zum Review, in Umsetzung seit 24.12.2026:** [abhakbares Dokument mit einer Lösung je Befund](glimmertal/korrekturen.md), dort steht auch, was schon abgehakt ist. Jedes Paket entsteht auf einem eigenen Zweig `glimmer/k<nr>`, wird als PR gegen `glimmer/korrekturen` geprüft und erst dann dorthin gemergt. `main` bleibt bis zur Abnahme unverändert. Bei offenen Entscheidungen gilt vorerst die empfohlene Möglichkeit. [Auftrag und Pakete](glimmertal/auftraege/korrekturen/README.md)
- **Cutscenes, Store-Fassung 1.1** (24.12.2026, `66d78512` auf `main`): alle Szenen S01 bis S41 spielen in der echten Partie, mit Stimmen und Wiedersehen im Tagebuch. Protokoll 10, Inhaltsstand 5. Lokal geprüft mit zwei Store-Profilen, im Kampf und friedlich. Offen sind Hör- und Sichtprobe auf den echten Geräten. [Plan](glimmertal/cutscenes.md) · [Abnahme](glimmertal/berichte/cutscenes-j/2026-12-24-cs-j-1/BERICHT.md) · [Vertrag](glimmertal/technik.md#17--cutscenes-23122026) · [Gegencheck auf `main`](glimmertal/berichte/cs-prolog/2026-12-24-01/) · neue Szenen nach dem [Szenen-Stil](glimmertal/szenen-stil.md)
- **Vollbild, Store-Fassung 1.0.1** (23.12.2026, `bd330c3` auf `main`): Knopf im Startmenü, im Spielmenü und in der Menüleiste. Tor `vollbild` 27 von 27, 769 reine Prüfungen. Offen sind Esc im echten Browserfenster, Safari auf dem iPad und Firefox. [Bericht](glimmertal/berichte/vollbild/2026-12-22-01/BERICHT.md)
- **`main`** (`66d7851`, Port 8000): die Vollversion mit Vollbild und allen Cutscenes. Store-Fassung 1.1, Protokoll 10, Inhaltsstand 5, neue Geschichtswelten mit Generator 2. Alle Pakete der Phase 7 sind zusammengeführt und in der echten Partie spielbar. Phase 7 ist **lokal geprüft, die Geräteabnahme ist offen** ([Abnahme](glimmertal/berichte/7i/2026-12-07-main-01/BERICHT.md)). Der Planstand (diese Datei, Paketstand, Aufträge, Berichte, Vertrag) wird auf `main` gepflegt.
- **Zweige:** `glimmer/int-next` (Arbeitskopie `plan/glimmertal/.lokal/worktrees/int-next`) ist vollständig in `main` enthalten, ebenso `glimmer/7a`, `glimmer/7u` und `glimmer/7q`. `glimmer/int` trägt den Abnahmestand der Fassung 0.95 und ist ebenfalls enthalten. Die Update-Prüfung nimmt als Ausgangsfassung den Commit `68fb482`. Die Arbeitskopien unter `plan/glimmertal/.lokal/worktrees/` liegen noch auf dem Rechner. Die lokalen Server der Arbeitskopien (8039 bis 8044) sind beendet. Zum Spielen und für einen neuen Lauf genügt `python3 -m http.server 8000 --bind 127.0.0.1` im Projektverzeichnis, der Einstieg ist `http://127.0.0.1:8000/os.html` → App Store → Spiele → Glimmertal.
- **Nächster Auftrag:** die Geräteabnahme. Sie braucht die beiden Zielgeräte, zwei Internetanschlüsse und einen für beide erreichbaren HTTPS-Teststand, also einen ausdrücklichen Auftrag des Nutzers. Ablauf und Messziele stehen in Abschnitt 9.4 (Geräteprobe 0T) und im [Bericht 7Q](glimmertal/berichte/7q/2026-12-07-22/BERICHT.md) unter „Offen für die Geräteabnahme“.
- **Offen und nicht Teil der lokalen Arbeit:** Geräteprobe 0T und Geräteabnahme auf Desktop-Chrome und iPad Air, Rückmeldung der Spielerinnen (1K), Hörprobe aller Klänge, Firefox-Kurztest.
- **Offene Punkte am Spiel, je eine Entscheidung oder kleine Nacharbeit:** Zeilen in `FRIEND_UNLOCKS` für Inhalte aus 7G, 7F und 7B (inhaltliche Entscheidung) · die Weltliste nennt die Tageslänge nicht · Hedda wiederholt nach dem erledigten Auftrag ihren Satz in Gruß und Auftragskasten · im schmalen Figuren-Editor weicht die Fokusfolge von der sichtbaren Folge ab · Stoff gibt es nur über Weben oder den Laden, dieser Weg ist im Store-Lauf nicht gespielt · Die Lücken aus Punkt 13 und 17 des Soll-Ist und alle Befunde des Reviews stehen mit Lösung in [Korrekturen](glimmertal/korrekturen.md).

**Phase 7 lokal geprüft am 07.12.2026** auf `1d023e7`, mit demselben Produktstand auf `main` `655a49b` (Store 1.0, Protokoll 9, Inhaltsstand 5). Zwei Store-Profile spielen eine einzige Welt von der Bruchlandung über Altwald, Spiegelsee, Kammgebirge, Dämmermoor und das Finale bis ins Folgejahr, mit zwei Rollenwechseln, zwei Unterbrechungen und einem Start ohne Server. Der Lauf nutzt Prüfhilfen: Die Uhr wurde vorgestellt, zwei Stoff, Dünger und eine Glimmerbeere samt Saat wurden in die Weltdatei geschrieben, alle Wächter wurden friedlich gelöst, und die Blickrichtung setzte ein Prüfhaken statt Maus oder Finger. Dazu kommen Kampf und Glimmerwesen, Küche mit Stärken, Möbel, Karte, Namen und Kleidung, Tageslänge und die Wildnis. Die ganze Prüfreihe mit 59 Toren ist grün, 769 reine Prüfungen, Store-Updates von 0.6, 0.7, 0.8, 0.9 und 0.95 halten die alten Welten. [Abnahme 7I](glimmertal/berichte/7i/2026-12-07-main-01/BERICHT.md) · [Abnahme 7Q](glimmertal/berichte/7q/2026-12-07-22/BERICHT.md) · [Anschluss 7A](glimmertal/berichte/7a/2026-12-07-13/BERICHT.md) · [Vertrag](glimmertal/technik.md#16--feinschliff-zur-vollversion-07122026)

**Phase 6 lokal abgenommen am 07.12.2026** auf `68fb482` (Store 0.95, Protokoll 8, Inhaltsstand 5). Der Ballon hinter dem Hof trägt zu den Himmelsinseln, das Finale endet friedlich oder im Kampf mit dem Abspann. Danach laufen das Folgejahr mit Festen und zwölf Nebengeschichten und das Freie Formen mit Blaupausen. Neue Welten entstehen mit der Wildnis (Generator 2). Die ganze Prüfreihe mit 49 Toren ist grün, das Offline-Update 0.9 → 0.95 hält die alte Welt. [Abnahmebericht](glimmertal/berichte/6i/2026-12-07-04/BERICHT.md) · [Vertrag](glimmertal/technik.md#15--himmelsinseln-finale-und-folgejahr-07122026)

**Phase 5 lokal abgenommen am 07.12.2026** auf `main` `48256ef` (Store 0.9, Protokoll 7, Inhaltsstand 4). Spiegelsee, Kammgebirge und Dämmermoor bauen auf dem 0.8-Hof mit Formstab auf. Wasserform, Steinruf und Lichtsaat sind im Tagebuch wählbar. [Abnahmebericht](glimmertal/berichte/5i/2026-12-07-07/BERICHT.md) [Paketstand](glimmertal/arbeitspakete.md) · [Kapitelschnittstellen](glimmertal/technik.md#14--spiegelsee-kammgebirge-und-dämmermoor-03122026) · [Migration](glimmertal/berichte/5p/2026-12-04-01/BERICHT.md)

**Zuletzt geprüfter Spielstand · Phase 4.** Glimmertal 0.8 mit Protokoll 6 und Inhaltsstand 3 ist lokal über den Store spielbar. Zwei Profile haben den eingemauerten Story-Stein versetzt, die Gastgeberrolle nach einer einzelnen Startzustimmung gewechselt, die Schlucht vorzeitig überbaut und den Schrein mit dem Glimmerfaden aktiviert. Nach dem friedlichen Wächterrätsel erhielten beide gemeinsam den Formstab. Auch der alte Stall-Hof durchlief den Prolog. Die Geräteprobe 0T und die Rückmeldung der Spielerinnen stehen aus. [Abnahme der Phase 4](glimmertal/berichte/4i/2026-12-03-02/BERICHT.md) · [Kapitel- und Speichervertrag](glimmertal/technik.md#13--bruchlandung-und-altwald-03122026)

**Abnahme von 3UI.** Store-Fassung 0.7.1 mit Protokoll 5 ist lokal abgenommen. Zwei Profile haben den gespeicherten Lindhain-Hof über den Store geöffnet, die Holzhacke gewählt, mit Hedda gesprochen und im Baumeister eine Planke gesetzt. Die Werkbank zeigt den freigespielten Truhenbauplan. Das Update von 0.7 auf 0.7.1 erhielt den bebauten Hof auch beim Offline-Neustart. [Abnahme mit Bildschirmfotos](glimmertal/berichte/3ui/2026-12-03-03/BERICHT.md)

**Abnahme der Phase 3.** Glimmertal 0.7 mit Protokoll 5 ist auf dem lokalen `main` integriert. Zwei Store-Profile haben in Lindhain Heddas versetztes Haus besucht, im Dorf eingekauft, gemeinsam gefeiert und einen Auftrag erfüllt. Den erworbenen Truhenbauplan und den Truheninhalt konnten beide nach dem Gastgeberwechsel weiterverwenden. Das Store-Update erhält alte Höfe einschließlich eigener Bauten. Die Rückmeldung der Spielerinnen zu 1K und die Geräteprobe 0T stehen aus. [Lokale Abnahme vom 03.12.2026](glimmertal/berichte/3i/2026-12-03-05/BERICHT.md) · [Store-Update von 0.6](glimmertal/berichte/3i-update/README.md)

**Abnahme der Phase 2.** Glimmertal 0.6 mit Protokoll 4 ist mit Merge `9e950f7` am 02.12.2026 in den Hauptstand eingegangen. Auf Port 8000 bestanden alle 452 Node-Prüfungen und 29 Browsertore mit 1.813 Prüfpunkten. Zwei getrennte Profile bewirtschafteten den Hof gut zwei gerafft gespielte Wochen lang und sprangen danach auf die Tage 29, 43 und 57, bis in den zweiten Frühling. Das volle Jahr rechnet die reine Prüfung `unit/2i-jahr`. Ihre Spielstände und der Wasserlauf stimmten auch nach dem Wechsel der Gastgeberin überein. [Abnahmelauf](glimmertal/berichte/2i/2026-12-02-07/BERICHT.md) · [Integration auf Port 8011](glimmertal/berichte/2i/2026-12-02-01/BERICHT.md)

Jedes Paket wird im [Paketstand](glimmertal/arbeitspakete.md) abgehakt, jeder spielbare Nachweis unten in Abschnitt 7 und 9.4. Wer fortsetzt, liest zuerst diesen Abschnitt und den Paketstand.

**Erster geprüfter Integrationsstand:** 0A, Commit `0dc7a00`, Store-Fassung 0.1, Läufe [0a/2026-12-02-01](glimmertal/berichte/0a/2026-12-02-01/BERICHT.md) und [0a/2026-12-02-02](glimmertal/berichte/0a/2026-12-02-02/BERICHT.md) (frische Arbeitskopie). Die App lässt sich im frischen Profil aus dem lokalen Store laden und öffnet das Startmenü. Dazu sind Editorablage (0C-P) und Ortsformat mit Entwurf und Hof Weidenhang (0C-B Stufe 1) zusammengeführt und gemeinsam geprüft: Lauf [0e/2026-12-02-01](glimmertal/berichte/0e/2026-12-02-01/BERICHT.md). Welt (0B-W) und Spielregeln (0B-S) sind zusammengeführt und laufen mit dem Hof und der echten Kollision: Lauf [0e/2026-12-02-02](glimmertal/berichte/0e/2026-12-02-02/BERICHT.md), 65 reine Prüfungen.

**Stand am 02.12.2026 nach dem Koop-Durchlauf:** Store-Fassung 0.2 mit allen Lieferungen der ersten Welle (W, R, U, S, N, P, B Stufe 1), dazu `stage.js`, `play.js` und `session.js` der Integration. Zwei getrennte Chrome-Profile laden das Spiel aus dem lokalen Store, verbinden sich über die Lobby, laufen, setzen und bauen ab, auch an einer Teilstückgrenze und gleichzeitig auf dieselbe Zelle. Trennen, Wiederbeitritt und Rollentausch sind geprüft: Lauf [0e/2026-12-02-03](glimmertal/berichte/0e/2026-12-02-03/BERICHT.md), 59 Prüfpunkte und 97 reine Prüfungen. Der Start ohne Server mit Worker aus dem Cache: Lauf [0e/2026-12-02-04](glimmertal/berichte/0e/2026-12-02-04/BERICHT.md).

**Stand am 02.12.2026 nach der Abnahme von 0E:** Store-Fassung 0.3 mit Baumeister (0C-B Stufe 2, Merge `98e40c6`). Im Startmenü öffnet „Baumeister“ den Editor für den Hof Weidenhang. Der Entwurf lässt sich sichern, überlebt den Neustart des Browsers und wird über „Testwelt“ zur Koop-Welt, die das zweite Profil über den Abgleich erhält. Abnahmelauf [0e/2026-12-02-05](glimmertal/berichte/0e/2026-12-02-05/BERICHT.md) mit 75 Prüfpunkten, 100 reine Prüfungen, Offline-Start [0e/2026-12-02-06](glimmertal/berichte/0e/2026-12-02-06/BERICHT.md). Welten leben bis zum Schließen der Gastgeberin, dauerhaftes Speichern bringt Phase 1.

**Stand am 02.12.2026 mit Beginn der Phase 1:** Verträge und gemeinsame Bausteine stehen im Commit `632239e` ([Bericht](glimmertal/berichte/1i/2026-12-02-01/BERICHT.md)). Als Vorarbeit von 1I enthält der Hauptstand seit `998cfe4` den Probestollen als zweiten Ort jeder neuen Welt und das Startmenü mit Weltliste, das noch auf den Weltspeicher wartet ([Lauf](glimmertal/berichte/1i/2026-12-02-02/BERICHT.md), 117 reine Prüfungen, Koop 75 von 75). Die Store-Fassung bleibt 0.3, bis 1I die Lieferungen anschließt.

**Stand am 02.12.2026 nach der Abnahme von Phase 1:** Store-Fassung 0.4, Merge `9a30ba1`. Welten liegen dauerhaft auf beiden Geräten, das Startmenü führt eine Weltliste, die Partie hat Uhr, Himmel, Licht, Gesten, Inventar, Bauvorschläge, Figuren-Editor und Foto, und die fableOS-Sicherung nimmt Glimmertal mit. Die drei Prüftore des Spielplans sind über den Store mit zwei Profilen bestanden: Lichtprobe 79, Abnahme über zwei Tage 92, Systemsicherung 67 Prüfpunkte. Dazu 226 reine Prüfungen und 16 weitere Browserprüfungen, zusammen 1017 Prüfpunkte: [Lauf](glimmertal/berichte/1i/2026-12-02-10/BERICHT.md). Seit diesem Tag starten die Prüfungen Chromium mit echten lokalen Adressen für WebRTC, weil der Rechner die mDNS-Namen nicht mehr auflöste.

**Stand am 02.12.2026 nach der Abnahme von 1K:** Store-Fassung 0.5 mit Protokoll 3, Merge `605af9d`. Im Startmenü öffnet „Hofprobe“ eine eigene Testwelt: Eine Figur hält den Glimmerfaden auf die Nische im Stollen, die andere holt das Saatgut, danach hacken und säen beide sechs Felder. Das Prüftor spielt beide Rollen über den Store mit zwei Profilen, trennt beim Zugreifen, wechselt mitten im Schritt die Gastgeberin und lädt die abgeschlossene Welt neu: 76 von 76. Dazu 283 reine Prüfungen und 21 weitere Browserprüfungen, zusammen 1231 Prüfpunkte: [Lauf](glimmertal/berichte/1k/2026-12-02-01/BERICHT.md). Die abgeschlossene Hofprobe liegt als Musterwelt unter `tests/fixtures/saves/`. Offen ist die Rückmeldung der Spielerinnen. Damit begann Phase 2 auf `glimmer/2`. Der Vertrag steht in [technik.md, Abschnitt 11](glimmertal/technik.md).

**Korrektur am 02.12.2026 nach der Abnahme von 1K:** Lud nur das Gastgerät neu und trat wieder bei, blieb seine Figur bei der Gastgeberin stehen, bis der neue Bewegungszähler den alten überholt hatte. Behoben in `play.js`, mit neuer Einzelprüfung in `browser/0e.mjs` und wiederholten Prüftoren: [Bericht](glimmertal/berichte/0e/2026-12-02-22/BERICHT.md).

**Integrationsadresse:** `http://127.0.0.1:8000/os.html` wie in Abschnitt 9.4. Am 02.12.2026 war Port 8000 zunächst durch einen anderen lokalen Server des Nutzers belegt, die Läufe von 0A liefen deshalb auf 8020. Der Nutzer hat den anderen Server am selben Tag gestoppt. Seitdem läuft die Integration auf 8000, und ab 0E entstehen alle Testprofile an diesem Ursprung.

**Arbeitspakete.** Die ersten Lieferungen entstanden mit Opus 5.5, die fortgesetzte Abnahme der Phase 2 mit drei Sol-Subagenten. Die Paketbranches und Nachweise der Phasen 0 bis 2 sind lokal erhalten. Die zugehörigen Arbeitskopien sind entfernt.

In Phase 3 lieferten drei Sol-Subagenten Dorfplan, Bewohner und Handel. Sie prüften anschließend Fest, Gemeinschaftstruhe und Store-Update. Die Integration verband die Lieferungen mit Welt, Baumeister und Spieloberfläche.

| Paket | Arbeitskopie unter `plan/glimmertal/.lokal/worktrees/` | Branch | Port | Stand |
| --- | --- | --- | --- | --- |
| 1P · Welt dauerhaft speichern | entfernt | `glimmer/1p` | 8001 | geliefert und zusammengeführt am 02.12.2026, [Lauf](glimmertal/berichte/1i/2026-12-02-07/BERICHT.md) |
| 1B · fableOS-Sicherung | entfernt | `glimmer/1b` | 8001 | geliefert und zusammengeführt am 02.12.2026, [Lauf](glimmertal/berichte/1i/2026-12-02-09/BERICHT.md) |
| 1K · Vertrag, Bausteine und Integration der Hofprobe | entfernt | `glimmer/1k` | 8004 | Integration selbst, zusammengeführt am 02.12.2026 (`605af9d`), [Lauf](glimmertal/berichte/1k/2026-12-02-01/BERICHT.md) |
| 1K-G · Weltvorlage und Schrittfolge | entfernt | `glimmer/1k-g` | 8008 | geliefert (`89cefca`) und zusammengeführt am 02.12.2026, [Bericht](glimmertal/berichte/1k-g/2026-12-02-01/BERICHT.md) |
| 1K-S · Fadenaktion | entfernt | `glimmer/1k-s` | 8009 | geliefert (`aadb79d`) und zusammengeführt am 02.12.2026, [Bericht](glimmertal/berichte/1k-s/2026-12-02-01/BERICHT.md) |
| 1K-F · Saatgut- und Beetregel | entfernt | `glimmer/1k-f` | 8010 | geliefert (`0f243e5`) und zusammengeführt am 02.12.2026, [Bericht](glimmertal/berichte/1k-f/2026-12-02-01/BERICHT.md) |
| 1K-U · Bedienung der Hofprobe | entfernt | `glimmer/1k-u` | 8005 | geliefert (`d5d6c3d`) und zusammengeführt am 02.12.2026, [Bericht](glimmertal/berichte/1k-u/2026-12-02-01/BERICHT.md) |
| 1K-R · Darstellung der Hofprobe | entfernt | `glimmer/1k-r` | 8006 | geliefert (`644578d`) und zusammengeführt am 02.12.2026, [Bericht](glimmertal/berichte/1k-r/2026-12-02-01/BERICHT.md) |
| 1N · Dauerhafte Wiederaufnahme | entfernt | `glimmer/1n` | 8002 | geliefert und zusammengeführt am 02.12.2026, [Lauf](glimmertal/berichte/1i/2026-12-02-06/BERICHT.md) |
| 1W · Lichtausbreitung | entfernt | `glimmer/1w` | 8003 | geliefert und zusammengeführt am 02.12.2026, [Lauf](glimmertal/berichte/1i/2026-12-02-04/BERICHT.md) |
| 1R · Grafik und Kameras | entfernt | `glimmer/1r` | 8004 | geliefert und zusammengeführt am 02.12.2026, [Lauf](glimmertal/berichte/1i/2026-12-02-08/BERICHT.md) |
| 1I · Prüftor Lichtprobe | entfernt | `glimmer/1i-licht` | 8002 | geliefert und zusammengeführt am 02.12.2026, [Lauf](glimmertal/berichte/1i/2026-12-02-10/BERICHT.md) |
| 1I · Prüftor Abnahme über zwei Tage | entfernt | `glimmer/1i-abnahme` | 8003 | geliefert und zusammengeführt am 02.12.2026, [Lauf](glimmertal/berichte/1i/2026-12-02-10/BERICHT.md) |
| 1I · Prüftor Systemsicherung | entfernt | `glimmer/1i-sicherung` | 8001 | geliefert und zusammengeführt am 02.12.2026, [Lauf](glimmertal/berichte/1i/2026-12-02-10/BERICHT.md) |
| 1I · Anschluss an Sitzung und Partie | entfernt | `glimmer/1i` | 8007 | Integration selbst, zusammengeführt am 02.12.2026 (`9a30ba1`), [Lauf](glimmertal/berichte/1i/2026-12-02-10/BERICHT.md) |
| 1U · Figuren und Oberfläche | entfernt | `glimmer/1u` | 8005 | geliefert und zusammengeführt am 02.12.2026, [Lauf](glimmertal/berichte/1i/2026-12-02-05/BERICHT.md) |
| 1S · Zeit und Spielzustand | entfernt | `glimmer/1s` | 8006 | geliefert und zusammengeführt am 02.12.2026, [Lauf](glimmertal/berichte/1i/2026-12-02-03/BERICHT.md) |
| 2I · Vertrag, Bausteine und Integration der Phase 2 | entfernt | `glimmer/2` | 8011 | zusammengeführt als `9e950f7`, lokal abgenommen am 02.12.2026. [Abnahmelauf](glimmertal/berichte/2i/2026-12-02-07/BERICHT.md) |
| 2P · Inhaltsstand und Musterwelten | entfernt | `glimmer/2p` | 8010 | geliefert am 02.12.2026 (`a0ee7ab`) und in `glimmer/2` zusammengeführt (`30ef3a9`) |
| 2K · Herstellen und Verkaufen | entfernt | `glimmer/2k` | 8005 | geliefert am 02.12.2026 (`8c0b4e8`) und in `glimmer/2` zusammengeführt (`c12947d`) |
| 2FW · Wasser | entfernt | `glimmer/2fw` | 8003 | geliefert am 02.12.2026 (`05be8f5`) und in `glimmer/2` zusammengeführt (`c05c0e0`) |
| 2S · Systeme, Kalender, Schlaf und Energie | entfernt | `glimmer/2s` | 8001 | geliefert am 02.12.2026 (`32901bc`) und in `glimmer/2` zusammengeführt (`d51f375`) |
| 2T · Hofklang | entfernt | `glimmer/2t` | 8006 | geliefert am 02.12.2026 (`a2c4e19`) und in `glimmer/2` zusammengeführt (`5d850b2`) |
| 2F · Hofleben | entfernt | `glimmer/2f` | 8002 | geliefert am 02.12.2026 (`5bd1c43`) und in `glimmer/2` zusammengeführt (`6d6bd91`) |
| 2B · Hofbauplan | entfernt | `glimmer/2b` | 8007 | geliefert am 02.12.2026 (`9d536d6`) und in `glimmer/2` zusammengeführt (`d02ffc8`) |
| 2U · Bedienung des Hofs | entfernt | `glimmer/2u` | 8008 | geliefert am 02.12.2026 (`16f75eb`) und in `glimmer/2` zusammengeführt (`bdeb11c`) |
| 2R · Darstellung des Hofs | entfernt | `glimmer/2r` | 8009 | geliefert am 02.12.2026 (`9e35cf6`) und in `glimmer/2` zusammengeführt (`60f3f95`) |
| 2I-J · Prüftor Hofjahr (rein) | entfernt | `glimmer/2i-jahr` | – | geliefert und integriert am 02.12.2026, [Jahresprüfung](glimmertal/berichte/2i-jahr/2026-12-02-01/BERICHT.md) |
| 2I-W · Prüftor Wasserprobe | entfernt | `glimmer/2i-wasser` | 8012 | integriert am 02.12.2026, [Wasserprobe](glimmertal/berichte/2i-wasser/2026-12-02-01/BERICHT.md) |
| 2I-H · Prüftor Hof im Browser | entfernt | `glimmer/2i-hof` | 8013 | integriert am 02.12.2026, [Hofprobe über vier Jahreszeiten](glimmertal/berichte/2i-hof/2026-12-02-01/BERICHT.md) |
| 2U-N · Gegenstandssymbole | entfernt | `glimmer/2u-symbole` | 8014 | integriert am 02.12.2026, [Symbole und Ansichten](glimmertal/berichte/2u-symbole/2026-12-02-01/BERICHT.md) |
| 3B · Lindhain | `3b`, anschließend für 3M genutzt | `glimmer/3b` | 8001 | `379f488` · [Ortsprüfung](glimmertal/berichte/3b/2026-12-03-01/README.md) |
| 3D · Dorfbewohner und Alltag | `3d` | `glimmer/3d` | 8002 | `a41add1` · [Tageswege](glimmertal/berichte/3d/2026-12-03-02/BERICHT.md) |
| 3K · Dorfläden | `3k` | `glimmer/3k` | 8003 | `f593d95` · [Sortimente und gemeinsame Kasse](glimmertal/berichte/3k/uebergabe.md) |
| 3U · Dorf-Dialog | `3k`, für 3U mitgenutzt | `glimmer/3k` | 8003 | `a87d708` · [Desktop und Touch](glimmertal/berichte/3u/uebergabe.md) |
| 3M · Gemeinschaftstruhe | `3b` | `glimmer/3m` | 8001 | `f436d0f` · [Bauplan und Truheninhalt](glimmertal/berichte/3m/README.md) |
| 3I · Dorfabnahme und Store-Update | `3`, `3i-fest` und Hauptarbeitskopie | `glimmer/3`, `glimmer/3i-dorf`, `glimmer/3i-fest` | 8000, 8002, 8037 | `61c83bd` · 477 Modultests, 33 Browsertore und kontrolliertes Store-Update. [Abnahme](glimmertal/berichte/3i/2026-12-03-05/BERICHT.md) |
| 3I · Musterwelt für 4P | `3b` nach 3M | `glimmer/3i-musterwelt` | 8000 | `0620734` · [Store-Export mit zwei Truhen](glimmertal/berichte/3i-musterwelt/2026-12-03-01/README.md) |
| 3UI · Pixelgrafik | Hauptarbeitskopie | `main` | 8000 | `68659d0` · Store 0.7.1 am Desktop und mit simuliertem Touch geprüft. [Abnahme](glimmertal/berichte/3ui/2026-12-03-03/BERICHT.md) |
| 4G · Kapitel, Ort und Prüfszene | `4g-inhalt`, `4g-regeln`, `4g-szene`, Abschluss in `4u` | `glimmer/4g-inhalt`, `glimmer/4g-regeln`, `glimmer/4g-szene`, `glimmer/4u` | 8012–8015 | Drei Sol-Subagenten, integriert am 03.12.2026. [Waldlichtung](glimmertal/berichte/4g-inhalt/2026-12-03-01/README.md) · [Beide Wächterwege](glimmertal/berichte/4g-szene/2026-12-03-05/protokoll.txt) |
| 4U, 4S, 4P · Tagebuch, Formstab, Migration | `4u`, `4s`, `4p` | `glimmer/4u`, `glimmer/4s`, `glimmer/4p` | 8015–8017 | Drei Sol-Subagenten, integriert am 03.12.2026. [Paketstand und Lieferungen](glimmertal/arbeitspakete.md) |
| 4I · Store und Koop-Abnahme | `4i-store` und Hauptarbeitskopie | `glimmer/4i-store`, `main` | 8000, 8037 | Spielstand `e139002`, Protokoll 6. [Lokale Abnahme](glimmertal/berichte/4i/2026-12-03-02/BERICHT.md) |

Port 8000 gehört der Integration, 8019 dem Offline-Lauf.

- [x] Idee und Eckdaten abgestimmt (02.12.2026)
- [x] Konzept freigegeben, offene Fragen beantwortet (02.12.2026)
- [x] Glimmertal wird als mehrteiliges fableOS-App-Paket geplant
- [x] Einladungsablauf und Zielgeräte für den Koop-Test abgestimmt
- [x] Erste startbare Fassung in Phase 0 im lokalen App Store anbieten. Vorerst ausschließlich auf dem eigenen Rechner testen.
- [x] Technische Umsetzung besprochen, einschließlich Wasser, Baumeister und Lichtstimmung
- [x] Bauplan ausgearbeitet mit Modulverträgen, Arbeitspaketen, lokalen Arbeitskopien und Abnahmetests
- [x] Planprüfung eingearbeitet und [Entscheidungen, Belege und offene Abnahmen](glimmertal/berichte/2026-12-02-planpruefung.md) abgelegt (02.12.2026)
- [x] Phase 0 · Machbarkeit · lokal abgenommen am 02.12.2026, [Abnahmelauf](glimmertal/berichte/0e/2026-12-02-05/BERICHT.md). Die Geräteprobe 0T bleibt offen.
  - [x] 0A · Store und Prüfbasis (02.12.2026)
  - [x] 0B · Hofplatz begehen (W, R, U, S) · Pakete geliefert und einzeln geprüft (02.12.2026), gemeinsamer Rundgang in 0E
  - [x] 0C · Hof direkt ändern (B, P) · Ablage, Ortsformat und Editor geliefert und geprüft (02.12.2026)
  - [x] 0D · Geräte verbinden (N) · geliefert und geprüft (02.12.2026), Gerätetest in 0T
  - [x] 0E · Zusammenspiel prüfen · Koop-Durchlauf, geänderter Hof, Rollentausch und Offline-Start bestanden (02.12.2026)
- [ ] Gerätetest 0T · iPad Air und zwei Internetanschlüsse, ausstehend bis zum freigegebenen Gerätetermin
- [x] Phase 1 · Fundament · lokal abgenommen am 02.12.2026, [Abnahmelauf](glimmertal/berichte/1i/2026-12-02-10/BERICHT.md). Die Geräteprobe 0T bleibt offen.
- [ ] 1K · Erster gemeinsamer Spielabend am Hof, vor dem Ausbau von Hof und Dorf · lokaler Store-Test beider Rollen bestanden am 02.12.2026, [Abnahmelauf](glimmertal/berichte/1k/2026-12-02-01/BERICHT.md). Offen bleibt die Rückmeldung der Spielerinnen.
- [x] Phase 2 · Hof · lokal abgenommen am 02.12.2026, [Abnahmelauf](glimmertal/berichte/2i/2026-12-02-07/BERICHT.md)
- [x] Phase 3 · Dorf · lokal abgenommen am 03.12.2026. [Abnahmelauf](glimmertal/berichte/3i/2026-12-03-05/BERICHT.md)
- [x] 3UI · Pixelgrafik für die Spieloberfläche · lokal abgenommen am 03.12.2026. [Abnahmelauf](glimmertal/berichte/3ui/2026-12-03-03/BERICHT.md)
- [x] Phase 4 · Prolog und Kapitel 1 · lokal abgenommen am 03.12.2026. [Prüfbericht](glimmertal/berichte/4i/2026-12-03-02/BERICHT.md)
- [x] Phase 5 · Kapitel 2–4 · lokal abgenommen am 07.12.2026. [Abnahmelauf](glimmertal/berichte/5i/2026-12-07-07/BERICHT.md)
- [x] Phase 6 · Finale und danach · lokal abgenommen am 07.12.2026. [Abnahmelauf](glimmertal/berichte/6i/2026-12-07-04/BERICHT.md)
- [x] Phase 7 · Vollversion 1.0 · lokal geprüft am 07.12.2026, Geräteabnahme offen. [Abnahme 7I](glimmertal/berichte/7i/2026-12-07-main-01/BERICHT.md) · [Abnahme 7Q](glimmertal/berichte/7q/2026-12-07-22/BERICHT.md)
- [x] Cutscenes · Fassung 1.1 · lokal geprüft am 24.12.2026, Geräteabnahme offen. [Abnahme](glimmertal/berichte/cutscenes-j/2026-12-24-cs-j-1/BERICHT.md)
- [ ] Geräteabnahme der Vollversion · ganzer Durchlauf und ein Store-Update auf Desktop-Chrome und iPad Air (2022) über echtes Netz, ausstehend bis zum freigegebenen Gerätetermin

---

## 1 · Die Idee

Zwei Spielerinnen stranden mit einem Heißluftballon in einem abgelegenen Tal, dessen Licht langsam erlischt. Sie übernehmen einen verwilderten Hof, freunden sich mit dem Dorf an, bauen sich eine Welt aus Blöcken – und folgen gemeinsam einer Geschichte, die sie in Wälder, Seen, Berge, ein Moor und schließlich über die Wolken führt.
Hof, Dorf und Bauen laufen jederzeit; die Geschichte geht weiter, wenn beide Lust darauf haben.

Stardew Valley und Minecraft sind Vorbilder für Genre und Mechaniken. Welt, Figuren, Namen, Gegenstände, Geschichte, Musik und Aussehen sind eigene Entwürfe.

## 2 · Entscheidungen (02.12.2026)

| Frage | Entscheidung |
| --- | --- |
| Titel | **Glimmertal** |
| Mitspieler | genau zwei, je an einem eigenen Gerät. Einladung und Antwortcode per Messenger wie bei Sperrzone, danach direkte Verbindung ohne Spielserver |
| Spielweise | kooperativ, **nur gemeinsam** spielbar |
| Darstellung | 3D-Blockwelt: bauen, graben, gestalten |
| Kamera | umschaltbar: hinter der Figur (Standard) und Ich-Sicht (zum genauen Bauen) |
| Geräte | Computer und Tablet gleichwertig. Abnahme mit Desktop-Chrome und iPad Air (2022). Desktop-Firefox ist optional. Auf dem Handy spielbar mit kleiner Sichtweite. |
| Hof | voller Umfang: Felder, Jahreszeiten, Tiere, Kochen, Handwerk, Verkauf, mit Tagesrhythmus und Energiebalken |
| Zeit | ein Tag ≈ 14 Minuten (einstellbar 10/14/20), **vier Jahreszeiten zu je 14 Tagen** |
| Geschichte | Dorf mit Bewohnern als Heimat und ein großes Geheimnis, das in fremde Gegenden führt; Gerüst aus Abschnitt 3 freigegeben |
| Bewohner | **zwölf**, jede mit Tagesablauf, Freundschaft und Nebengeschichte |
| Welt | Dorf, Hof und Orte der Geschichte von Hand gebaut, drumherum erzeugte Wildnis |
| Baumeister-Modus | Hof, Dorf und weitere handgebaute Orte direkt in der lokalen App bearbeiten, ablaufen und als Bauplan sichern |
| Licht | Nachts bleibt der Hofweg im Mondlicht erkennbar. In tiefen Höhlen ist ohne Laterne nur die unmittelbare Umgebung sichtbar. |
| Gefahr | leichte Kämpfe, Wächter am Ende der Kapitel; Schalter „Friedlich“ |
| Persönliches | Figuren-Editor; die Bewohner sprechen die Spielerinnen mit Namen an; keine Insider |
| Kommunikation | die beiden telefonieren; im Spiel nur Gesten und Markierungen |
| Spielstand | liegt nach jeder Sitzung auf beiden Geräten; wer zuerst da ist, öffnet die Welt; Export als Datei |
| App Store | Die erste startbare Fassung erscheint in Phase 0 unter „Spiele“ im lokalen fableOS-App-Store. Vorerst ausschließlich auf dem eigenen Rechner testen. Den Push auf `main` und damit die öffentliche Freigabe bestimmt der Nutzer separat. |
| Regeln von fableOS | kein Framework, kein Build, keine Bild- oder Tondateien – alles entsteht im Code |

## 3 · Die Geschichte

### Grundidee: der Glimmer und der geteilte Stein

Das Tal lebte einst vom **Glimmer**, einem warmen Licht, das aus dem **Leuchtbaum** in der Talmitte über die Wurzeln in Erde, Wasser und Fels floss. Erbaut wurde das Tal von den **Formern**, einem verschwundenen Volk, das die Landschaft Block für Block geformt hat. Seit Jahren wird der Baum dunkel: die Ernten werden karger, die Jahreszeiten geraten durcheinander, und nachts kommen Schattenwesen aus den Höhlen.

Der Ballon der beiden brennt mit einem **Glimmstein**. Bei der Bruchlandung zerspringt er in zwei Hälften, jede trägt eine. Die Hälften leuchten, wenn die beiden einander nahe sind, und zwischen ihnen kann sich der **Glimmerfaden** spannen, ein Lichtband für Rätsel und Kämpfe. Das ist der rote Faden: Gemeinsam sind sie der Schlüssel, um das Tal wieder zum Leuchten zu bringen.

### Prolog, vier Kapitel, Finale

Jedes Kapitel gehört zu einer Gegend und einer Jahreszeit (die Gegend bleibt auch danach erreichbar) und bringt eine **Former-Gabe**, also eine Fähigkeit, die das Bauen und Erkunden erweitert. So wachsen Geschichte und freies Gestalten zusammen.

| # | Kapitel | Gegend | Was passiert | Former-Gabe |
| --- | --- | --- | --- | --- |
| P | **Bruchlandung** | Hof Weidenhang, Dorf Lindhain | Absturz; Bürgermeisterin Hedda überlässt den beiden den verlassenen Hof, wenn sie dem Dorf helfen. Erste Felder, erste Nacht, der Stein zerspringt. | Glimmerfaden |
| 1 | **Das flüsternde Holz** | Altwald (Frühling) | Die Tiere des Waldes verstummen. Erster Former-Schrein, der Wurzelwächter. | **Formstab**: Blöcke in Linien und Flächen setzen |
| 2 | **Was der See vergisst** | Spiegelsee mit versunkenem Dorf (Sommer) | Fischer Ole erzählt von Glocken unter Wasser. Tauchen, Schleusen, Rätsel mit Wasserständen. | **Wasserform**: Wasser setzen, lenken, halten |
| 3 | **Herz aus Stein** | Kammgebirge und Tiefminen (Herbst) | Schmied Brannik braucht Glimmererz. Die Minen führen zu einer Halle der Former. | **Steinruf**: Gelände anheben und absenken |
| 4 | **Nebel über dem Moor** | Dämmermoor (Winter) | Die Schatten kommen von hier – von einer alten Former-Wächterin, die sich verirrt hat, statt von einem Bösewicht. | **Lichtsaat**: Glimmerlicht pflanzen, das Schatten fernhält und Pflanzen beschleunigt |
| F | **Über den Wolken** | Himmelsinseln | Mit dem reparierten Ballon zur Krone des Leuchtbaums. Die beiden Hälften des Steins werden wieder eins. | **Freies Formen**: Blaupausen, Kopieren und Spiegeln ganzer Bauwerke |

**Nach dem Finale** geht das Spiel weiter: Das Tal leuchtet wieder, neue Pflanzen und Tiere erscheinen, die Himmelsinseln bleiben erreichbar, dazu kommen die Nebengeschichten der Bewohner und ein „Jahr danach“ mit Festen.

### Wie man die Geschichte spielt

- Ein **Story-Stein** (Leuchtsymbol in der Welt und Eintrag im Tagebuch) zeigt, wo es weitergeht. Ein Kapitel startet erst, wenn **beide** davorstehen und zustimmen. Nichts drängt, nichts läuft ab.
- Ist der Zugang zum nächsten Story-Stein verbaut, können beide über das Tagebuch „Story-Stein hierher rufen“ wählen. Sie bestimmen gemeinsam einen freien Platz in ihrer Reichweite. Der Stein des startbereiten Kapitels zieht dorthin. Anschließend stimmen beide wie gewohnt dem Kapitelstart zu. Ihre Gebäude bleiben erhalten.
- Manche Kapitel brauchen etwas vom Hof oder aus dem Dorf (eine reparierte Brücke, Proviant, Licht für die Mine). Das verbindet Alltag und Geschichte, ohne sie an Tageszahlen zu binden.
- **Gemeinsame Entscheidungen:** Jede wählt für sich. Sind die Wahlen gleich, geht es weiter; sonst sieht jede die Wahl der anderen, und die beiden einigen sich.
- **Tagebuch** mit allem, was bisher geschah, „Wo waren wir?“ beim Start und eine Karte mit Markierungen – auch nach Pausen von Wochen.
- **Rätsel für zwei:** Platten, die gleichzeitig gedrückt werden; eine hält mit dem Glimmerfaden Licht, die andere klettert; Spiegel und Strahlen; Wasserstände; Kristalle, die nur auf beide Steinhälften zugleich antworten.

### Die Bewohner von Lindhain

| Person | Rolle |
| --- | --- |
| Hedda | Bürgermeisterin |
| Brannik | Schmied, verbessert Werkzeuge |
| Lotte | Bäckerei |
| Ole | Fischer |
| Mira | Archiv, erforscht die Former |
| Pim | Kind, Abenteurer |
| Rosweth | Gärtnerei und Samen |
| Anselm | Imker |
| Gerda | Wirtshaus „Zum Kupferkessel“ |
| Jorin | Förster |
| Selma | Kartenmacherin |
| Fabius | fahrender Händler, an bestimmten Tagen |

Freundschaft wächst durch Gespräche, Geschenke und Aufträge und schaltet Nebengeschichten, Rezepte, Baupläne und Hilfe auf dem Hof frei. Sie zählt **für beide gemeinsam**, als Ruf des Paares im Dorf.

## 4 · Spielsysteme

### Zeit, Tag und Energie

- Ein Tag läuft von 6:00 bis 2:00 Uhr Spielzeit. Wetter: Sonne, Regen (gießt die Felder), Gewitter, Schnee, Nebel.
- Die Zeit läuft nur, solange beide verbunden sind. Ein Tag endet, wenn beide schlafen; wer zuerst im Bett liegt, kann der anderen „Gute Nacht“ winken.
- **Energie** je Spielerin: Werkzeuge, Graben und Kämpfen verbrauchen sie, Essen füllt sie auf. Zu spätes Schlafen oder leere Energie kostet am nächsten Morgen etwas, aber nie Gegenstände.
- **Gemeinsames Essen** am selben Tisch gibt beiden einen kleinen Bonus.

### Hof

- **Felder:** hacken, säen, gießen, ernten, düngen; Pflanzen über alle Jahreszeiten (Gemüse, Obstbäume, Blumen, Kräuter) und Glimmerpflanzen aus der Geschichte.
- **Tiere:** Hühner, Ziegen, Kühe, Schafe, Bienen; später je Spielerin ein Glimmerwesen als Haustier. Ställe werden selbst aus Blöcken gebaut.
- **Handwerk:** Werkbank, Ofen, Schmiede, Webstuhl, Kochherd, Fass, Bienenstock; ein Rezeptbuch, das sich durch Freundschaft und Geschichte füllt.
- **Kochen:** Gerichte füllen die Energie und geben teils Stärken (schneller graben, Wärme im Gebirge, Licht im Moor).
- **Verkauf:** Versandkiste am Hof (nachts abgeholt), Läden im Dorf, Fabius für Seltenes. Geld ist gemeinsam.
- **Werkzeuge** in vier Stufen: Holz → Kupfer → Eisen → Glimmer.

### Bauen und Gestalten

- Abbauen und Setzen wie im Genre-Vorbild; Blöcke aus Natur, Baustoffen, Farben, Möbeln und Lampen.
- **Wasser** läuft von selbst aus einem Bach in einen angeschlossenen Graben. Bergab folgt es dem Gelände, auf ebenem Boden fließt es nur einige Blöcke weit. Mit der Wasserform aus Kapitel 2 können die Spielerinnen eine eigene Quelle setzen, auch auf ihrem Hof.
- Die **Former-Gaben** erweitern das Bauen Kapitel für Kapitel bis zu Blaupausen ganzer Bauwerke.
- Das Hofhaus lässt sich frei umbauen; Möbel sind Blöcke mit Funktion (Bett, Truhe, Herd, Uhr).
- **Bauvorschläge:** Eine baut Geisterblöcke („So hätte ich die Treppe gemacht“), die andere übernimmt sie mit einem Klick.
- **Fotos** aus dem Spiel landen auf Wunsch in der Fotos-App von fableOS.

### Erkunden und Kampf

- Höhlen, Minen und Ruinen mit Schätzen, Erzen und Former-Inschriften, die nebenbei die Vorgeschichte erzählen.
- Schatten in der Nacht und in Höhlen, ein paar Wesen je Gegend, ein **Wächter** am Ende jedes Kapitels, der auf Zusammenspiel setzt.
- Waffen: Stab, Schwert, Schleuder, Glimmerlaterne. Wenige Stufen, keine Ausrüstungsspirale.
- Wer fällt, wacht zu Hause auf, verliert etwas Energie und nie Gegenstände. Vorher kann die andere sie mit dem Glimmerfaden wiederbeleben.
- **Friedlich:** keine Schatten, Wächter werden zu Rätseln; jederzeit umschaltbar.

### Gesten

Ein Gestenrad mit Winken, Herz, Daumen hoch, „Komm her“, „Schau hier!“ (ein Leuchtpunkt, den die andere durch Wände sieht) und Lachen, dazu Emotes: sitzen, tanzen und umarmen, wenn beide es auslösen.

### Figuren

Ein Editor für Körperform, Hautton, Frisur, Haarfarbe, Augen, Kleidung und Farben, freundlich und weich gestaltet. Neue Kleidung gibt es im Laden, durch die Geschichte und vom Webstuhl.

## 5 · Die Welt

- Eine **endliche Welt** mit klaren Grenzen (Größe: Abschnitt 9).
- **Handgebaut:** Lindhain, der Hof Weidenhang, die Schreine, das versunkene Dorf, die Former-Halle, der Moorturm, der Leuchtbaum und die Himmelsinseln.
- **Erzeugt:** die Wildnis dazwischen (Wälder, Wiesen, Berge, Höhlen, Seen) aus einem Startwert je Spielstand, mit weichen Übergängen zu den gebauten Orten.
- Reparierte Brücken, gelichteter Nebel und geöffnete Wasserwege erschließen reguläre Wege. Wer sich früher über eine Schlucht baut, darf das andere Ufer erkunden. Erst die erfüllten Kapitelbedingungen und die gemeinsame Zustimmung schalten den nächsten Geschichtsschritt und seine Gabe frei.

## 6 · Zusammen spielen – aus Sicht der Spielerinnen

- Während die beiden telefonieren, öffnet eine die Welt und schickt den Einladungscode per Messenger. Die andere fügt ihn ein und schickt den Antwortcode zurück. Sobald die Gastgeberin die Antwort einfügt und die Spielstände abgeglichen sind, geht es los. Der ganze Ablauf soll unter einer Minute dauern.
- Wer zuerst da ist, öffnet die Welt; beide haben danach denselben Stand.
- Bricht die Verbindung ab, hält die Welt an, und es geht kaum etwas verloren.
- Neue Phasen kommen per Update aus dem App Store in den **bestehenden Spielstand** – niemand muss neu anfangen.

## 7 · Phasen

Jede Phase endet mit etwas Spielbarem. Hier steht, was die Spielerinnen ausprobieren können. Die zugehörigen technischen Prüfungen stehen in den Abschnitten 9 bis 11.

### Phase 0 · Machbarkeit
- **Ziel:** klären, ob eine 3D-Blockwelt mit zwei Spielerinnen im Browser von fableOS flüssig läuft, auch auf dem Tablet.
- [x] **Erster lokaler Meilenstein.** (0A, 02.12.2026) Sobald das Paket ein App-Fenster öffnen kann, lässt es sich im lokalen Store unter „Spiele“ finden, installieren und starten. Der Katalogeintrag nennt den jeweils testbaren Umfang.
- [x] **Erster Ortsentwurf.** (0C und 0E, 02.12.2026, [Lauf](glimmertal/berichte/0e/2026-12-02-05/BERICHT.md)) Sobald die Blockwelt bearbeitbar ist, steht im Startmenü „Baumeister“ bereit. Auf dem Hofplatz lassen sich mit einem Profil Blöcke setzen, entfernen, rückgängig machen und dauerhaft als Entwurf speichern.
- [x] **Lokaler Spieltest.** (0E, 02.12.2026, [Lauf](glimmertal/berichte/0e/2026-12-02-03/BERICHT.md)) In zwei getrennten Chrome-Profilen auf demselben Rechner eine Partie eröffnen, per Antwortcode verbinden, laufen, abbauen und setzen. In einem zweiten Durchlauf eröffnet das andere Profil die Partie.
- [ ] **Geräteprobe 0T.** Der kleine Hof aus 0E reicht für den ersten Test auf Desktop-Chrome und iPad Air (2022). Sobald ein Gerätetermin freigegeben ist, hat diese Probe Vorrang vor weiterem Inhaltsausbau. Bis dahin läuft die lokale Arbeit weiter und die Gerätefrage bleibt offen. Ablauf und Messziele stehen in Abschnitt 9.4.

### Phase 1 · Fundament
- **Inhalt:** Welterzeugung, Speichern auf beiden Geräten, Kamera-Modi, Touch-Steuerung, Inventar, Figuren-Editor, Gesten, Licht und Tag-Nacht-Wechsel.
- [x] **Lichtprobe.** (1I, 02.12.2026, [Bericht](glimmertal/berichte/1i-licht/2026-12-02-01/BERICHT.md), wiederholt im [Lauf](glimmertal/berichte/1i/2026-12-02-10/BERICHT.md)) Nachts vom Hofhaus bis zum Bach gehen und dabei dem unbeleuchteten Weg folgen. In einer tiefen Testhöhle sind ohne Laterne Boden und Wand in Griffweite erkennbar. Mit Laterne wird auch die nächste Wegbiegung sichtbar.
- [x] **Abnahme:** (1I, 02.12.2026, [Bericht](glimmertal/berichte/1i-abnahme/2026-12-02-01/BERICHT.md), wiederholt im [Lauf](glimmertal/berichte/1i/2026-12-02-10/BERICHT.md)) Ein Spiel anlegen, Figuren gestalten, bauen, beenden – am nächsten Tag öffnet die andere die Welt, und alles ist da.
- [x] **Systemsicherung.** (1I, 02.12.2026, [Bericht](glimmertal/berichte/1i-sicherung/2026-12-02-01/BERICHT.md), wiederholt im [Lauf](glimmertal/berichte/1i/2026-12-02-10/BERICHT.md)) Eine fableOS-Sicherung mit gemeinsamem Hof und einem separat gesicherten Baumeister-Entwurf in ein frisches Profil einspielen. Den Entwurf öffnen, als dieselbe Figur wieder beitreten und den Hof mit vertauschten Gastgeberrollen fortsetzen.

### 1K · Erster gemeinsamer Spielabend

Nach Phase 1 und vor dem Ausbau des Hofjahrs öffnet das Paar im Startmenü die „Hofprobe“ als eigene Testwelt. Eine Spielerin hält mit dem Glimmerfaden Licht auf eine Nische. Die andere holt dort Saatgut. Zurück am Hof bereiten sie ein Beet vor und säen gemeinsam. Danach steht der Hof zum freien Bauen offen. Die offizielle Bruchlandung und die Gaben der Hauptgeschichte behalten ihre eigenen Freischaltungen.

- [x] Lokaler Store-Test beider Rollen (02.12.2026, [Bericht](glimmertal/berichte/1k/2026-12-02-01/BERICHT.md), Prüftor `browser/1k.mjs` 76 von 76 auf Port 8000: beide Rollen, einmaliger Saatgutverbrauch auch beim Trennen, Beet nach erneutem Laden und nach Gastgeberwechsel)
- [ ] Rückmeldung der Spielerinnen ausgewertet, Entscheidung für Phase 2 festgehalten

Der lokale Store-Test prüft beide Rollen, einmaligen Saatgutverbrauch und das Beet nach erneutem Laden. Beim ersten Durchlauf mit zwei Spielerinnen hält I fest, was jede selbst getan hat, wo eine warten oder nachfragen musste und was die beiden danach aus eigenem Antrieb tun. Aus ihren Beobachtungen folgt eine konkrete Entscheidung für Phase 2. Solange nur die Browserprofile verfügbar sind, steht die Rückmeldung der Spielerinnen als offen im Plan.

### Phase 2 · Hof
- **Inhalt:** Zeit und Energie, Jahreszeiten und Wetter, Felder, Werkzeuge, Handwerk, Tiere, Kochen, Verkauf; Klänge und Musik des Hofs.
- [x] **Wasserprobe am Hof:** Eine Spielerin öffnet am Bach einen Graben mit Gefälle und einem langen ebenen Auslauf. Auf beiden Geräten nimmt das Wasser denselben Weg und endet am selben Block. Am nächsten Tag eröffnet die andere Spielerin die Welt und der Graben führt wieder genauso weit Wasser. Lokal am 02.12.2026, [Abnahmelauf](glimmertal/berichte/2i/2026-12-02-07/BERICHT.md).
- [x] **Abnahme:** Das Paar kann nach der Hofprobe ein ganzes Spieljahr mit Anbau, Tieren, Küche und Verkauf verbringen. Lokal am 02.12.2026 mit zwei Profilen gerafft geprüft (gut zwei Wochen gespielt, dann Sprünge auf Tag 29, 43 und 57), das ganze Jahr nur gerechnet, [Abnahmelauf](glimmertal/berichte/2i/2026-12-02-07/BERICHT.md).

### Phase 3 · Dorf

- **Inhalt.** Lindhain hat zwölf Bewohner mit Tagesablauf, Gesprächen, Freundschaft und Aufträgen sowie neun Läden und vier saisonale Feste.
- [x] **Baumeister in Lindhain.** Heddas Haus ließ sich um 15 Blöcke versetzen und im Rundgang durch den neuen Eingang betreten. Im Koop fanden beide Profile Hedda abends vor dieser Tür. Lokal geprüft am 03.12.2026. [Dorf im Koop](glimmertal/berichte/3i/2026-12-03-05/3i-dorf.txt)
- [x] **Dorfleben.** Alle zwölf Bewohner haben eigene Gespräche, Vorlieben und Aufträge. Am Blütenfest sprachen die Spielerfiguren mit Hedda und Fabius, erhielten gemeinsam Ruf und übergaben Heddas Auftrag profilübergreifend. Lokal geprüft am 03.12.2026. [Fest und Auftrag](glimmertal/berichte/3i/2026-12-03-05/3i-fest.txt) · [Gemeinschaftstruhe](glimmertal/berichte/3m/README.md)

### 3UI · Pixelgrafik für die Spieloberfläche

Im Spielfenster geben die Blöcke von Hof und Dorf den Stil vor. Tafeln und Schaltflächen bekommen kantige Pixelrahmen in Holz- und Steintönen. Werkzeuge und Gegenstände erhalten auf demselben Raster gezeichnete Symbole. Ein heller Rahmen in der Farbe des Glimmerlichts markiert das gewählte Werkzeug auch vor dunklem Höhlengrund. Alle Grafiken entstehen wie die Welt aus Code. fableOS stellt das App-Fenster und den Store bereit.

- [x] **Einstieg und Spiel.** Startmenü, Weltliste, Koop-Lobby, Baumeister, Werkzeugleiste, Inventar, Figuren-Editor, Touch-Steuerung, Hoftafeln und Dorfgespräche verwenden die Pixelgrafik. Tafeln und Auswahlzustände für Tagebuch und Karte sind im [Technikplan](glimmertal/technik.md#3ui--pixeloberfläche-03122026) beschrieben.
- [x] **Lokale Abnahme am 03.12.2026.** Der Store-Durchlauf mit zwei Profilen prüfte den bestehenden Hof, Werkzeugwahl, Dorfgespräch und Bauen mit der Palette. Maus, Tastaturfokus und Touch-Ziele sind mit Messwerten und Bildern belegt. [Abnahme](glimmertal/berichte/3ui/2026-12-03-03/BERICHT.md)

### Phase 4 · Prolog und Kapitel 1
- **Inhalt:** Bruchlandung, Glimmerfaden, Altwald, erster Schrein, Kampf und erster Wächter, Tagebuch, gemeinsame Entscheidungen, Formstab.
- [x] **Technische Abnahme am 03.12.2026.** Eine neue Store-Welt beginnt mit der Bruchlandung. Zwei Profile spielten bis zur gemeinsamen Annahme der ersten Former-Gabe. In einem bebauten Alt-Hof schlossen beide den nachgereichten Prolog ab. Die Rückmeldung zur Länge und Spielbarkeit eines gemeinsamen Abends steht aus. [Store-Durchlauf](glimmertal/berichte/4i-store/2026-12-03-04/protokoll.txt) · [Bestandshöfe](glimmertal/berichte/4p/2026-12-03-03-main/BERICHT.md)
- [x] **Bauprobe am Schrein am 03.12.2026.** Versetzter Stein, ausstehende Einzelwahl und eigene Bauten blieben nach dem Rollenwechsel erhalten. Ein eigener Übergang ließ sich vor der Reparatur begehen. Schrein, Wächter und gemeinsame Gabe wurden in Kapitelreihenfolge ausgelöst. [Lokale Abnahme mit Bildern](glimmertal/berichte/4i/2026-12-03-02/BERICHT.md)


### Phase 5 · Kapitel 2–4
- **Inhalt:** Spiegelsee, Kammgebirge mit Tiefminen, Dämmermoor; je Gegend Rätsel für zwei, ein Wächter und eine Former-Gabe.
- [x] **Abnahme:** Der Hauptteil der Geschichte ist durchspielbar; jede Gegend fühlt sich eigen an. Lokal am 07.12.2026: zwei Store-Profile spielen Spiegelsee, Kammgebirge und Dämmermoor auf dem friedlichen Weg und setzen die drei Gaben am Hof ein. Ob sich jede Gegend eigen anfühlt, beurteilen erst die Spielerinnen. [Abnahme](glimmertal/berichte/5i/2026-12-07-07/BERICHT.md)

### Phase 6 · Finale und danach
- **Inhalt:** Ballon, Himmelsinseln, Finale, Abspann, Spiel nach dem Abspann, Nebengeschichten der Bewohner.
- [x] **Abnahme:** Die ganze Geschichte ist von der Bruchlandung bis zum Leuchtbaum spielbar, und danach gibt es weiter etwas zu tun. Lokal am 07.12.2026: zwei Store-Profile spielen das Finale friedlich und im Kampf bis zum Abspann, wechseln danach die Gastgeberrolle, feiern das Blütenfest des Folgejahrs und setzen eine Blaupause. Belegt ist die Geschichte in Etappen (`4i`, `5i`, `6i`), der durchgehende Lauf in einer Partie gehört zu 7Q. [Abnahme](glimmertal/berichte/6i/2026-12-07-04/BERICHT.md)

### Phase 7 · Abnahme der Vollversion
- **Inhalt:** Durchspielen mit Desktop-Chrome und iPad Air (2022), ergänzender Kurztest in Desktop-Firefox, Feinschliff, Texte, Katalogeintrag für die Vollversion, Datenschutz-Angaben, README.
- [ ] **Abnahme:** Die vollständige Geschichte lässt sich über die im Store installierte Fassung auf dem Zielgerätepaar durchspielen. Vorhandene Spielstände lassen sich mit der Vollversion öffnen. Bis zum Gerätedurchlauf trägt der Stand die Kennzeichnung „lokal geprüft, Geräteabnahme offen“.
  - [x] **Lokal geprüft am 07.12.2026, Geräteabnahme offen.** Zwei Store-Profile auf einem Rechner spielen die ganze Geschichte in einer Welt durch, mit den im Abschnitt „Stand“ genannten Prüfhilfen. Die Musterwelten aller Fassungen öffnen in der Vollversion, Store-Updates von 0.6 bis 0.95 halten bestehende Welten. Katalogeintrag, Datenschutzangabe und README sind fertig. [Abnahme 7I](glimmertal/berichte/7i/2026-12-07-main-01/BERICHT.md) · [Abnahme 7Q](glimmertal/berichte/7q/2026-12-07-22/BERICHT.md)
  - [ ] Durchlauf auf Desktop-Chrome und iPad Air (2022) mit zwei echten Geräten. Der Firefox-Kurztest ist ebenfalls offen.

## 8 · Inhaltsumfang (Richtwerte)

| Inhalt | Umfang |
| --- | --- |
| Kapitel | Prolog, vier Kapitel, Finale |
| Gegenden | Hof, Dorf, Altwald, Spiegelsee, Kammgebirge mit Tiefminen, Dämmermoor, Himmelsinseln, dazu die Wildnis |
| Bewohner | 12 |
| Wächter | 5 (vier Kapitel und Finale) |
| Former-Gaben | 6 (Glimmerfaden und fünf Bau-Gaben) |
| Pflanzen | ≈ 40 |
| Gerichte | ≈ 40 |
| Blockarten | ≈ 120 |
| Tiere | 5 Hoftiere und Glimmerwesen |
| Feste | je Jahreszeit eines |
| Spieljahr | 4 × 14 Tage, ≈ 13 Stunden Spielzeit |

## 9 · Technische Umsetzung

### 9.1 · Das App-Paket

**Festgelegt** ist eine Store-App aus mehreren Dateien. Dafür gibt es in fableOS bereits einen passenden Einstieg. Die Registry lädt `assets/js/os/store/apps/glimmer.js`. Die weiteren Dateien liegen unter `glimmer/` und werden wie bei der Klangschmiede als `parts` im Spiele-Katalog aufgeführt. Das schließt Worker und erst später geladene Inhalte ein. Die Dateien verwenden native ES-Module mit relativen Importen und laufen direkt im Browser.

Ein Modul entsteht in der Phase, die es erstmals verwendet. Für die Umsetzung ist folgender Zuschnitt vorgesehen.

| Ort unter `assets/js/os/store/apps/` | Aufgabe |
| --- | --- |
| `glimmer.js` | Einstieg für fableOS. Öffnet die App im Fenster und beendet die Sitzung beim Schließen. |
| `glimmer/session.js` | Verbindet Bedienung, Spielregeln, Netz und Speicher. Steuert Beitritt, Spielen, Pausieren und gemeinsames Sichern. |
| `glimmer/world/` | `terrain.js` erzeugt Gelände aus einem Startwert. `chunks.js` liefert Blöcke und wendet Änderungen an. Kollision, Bauen und Darstellung lesen dieselbe Blockwelt. |
| `glimmer/render/` | `renderer.js` zeichnet mit WebGL 2. `mesh-worker.js` berechnet die sichtbaren Blockflächen. Kamera, Licht und erzeugte Texturen gehören zur Darstellung. |
| `glimmer/sim/` | `actions.js` prüft Spielaktionen. Module für Uhr, Inventar, Hof, Dorf und Geschichte führen die Regeln aus. Sie lassen sich ohne Browserfenster prüfen. |
| `glimmer/net/` | `peer.js` verbindet die Geräte per WebRTC. `protocol.js` beschreibt Nachrichten für Aktionen, Bewegung und Sitzungsabgleich. |
| `glimmer/save/` | `world-store.js` liest und schreibt Welten in IndexedDB. Export, Import und die Umwandlung älterer Spielstände verwenden dasselbe Speicherformat. |
| `glimmer/ui/`, `glimmer/audio/` | Maus, Tastatur und Touch lösen dieselben Spielaktionen aus. Lobby, HUD und Tagebuch zeigen den Sitzungsstand. Die Tonwiedergabe nutzt die vorhandene `core/forge.js` für erzeugte Klänge. |
| `glimmer/content/` | Blockarten, Rezepte, Bewohner, Dialoge, Kapitel und Baupläne erhalten stabile Kennungen. Orte und Kapitel bekommen eigene Dateien. |
| `glimmer/builder/` | `editor.js` bedient die Blockpalette, Auswahl und Vorschau. `draft.js` hält den bearbeiteten Ortsbauplan und die rückgängig machbaren Änderungen. Der Editor verwendet dieselben Blöcke, Kollisionen und denselben Renderer wie das Spiel. |

Die Modulgrenze lässt sich am **Setzen eines Blocks** prüfen. Eine Spielerin tippt auf einen Bauplatz. Die Bedienung meldet den Bauwunsch, die Gastgeberin prüft Reichweite, Material und freien Platz. Ist er gültig, ändert eine einzige Aktion den Block und den Materialbestand. Beide Geräte übernehmen dieselbe nummerierte Änderung. Der Renderer erneuert nur die betroffenen Teilstücke. Wählen beide gleichzeitig denselben Platz, wird nur für die erfolgreiche Aktion Material verbraucht.

### 9.2 · Welt, Bedienung und Inhalte

Die Fließregeln, der Baumeister und die Lichtstimmung sind abgestimmt. Für ihre Umsetzung sind folgende Verfahren vorgesehen.

- **Wassersimulation.** `sim/water.js` berechnet den Fluss auf dem Blockraster der Gastgeberin. Ändert sich eine Quelle, ein Hindernis oder eine Schleuse, berechnet das Modul die betroffenen Zellen auch über Teilstückgrenzen hinweg neu. Beide Geräte übernehmen die Änderung über denselben zuverlässigen Kanal wie beim Bauen. Der Spielstand enthält Geländeänderungen, gesetzte Quellen und Schleusenzustände. Daraus lässt sich der Wasserlauf beim Laden wiederherstellen. Die genaue Reichweite auf ebenem Boden stimmen wir beim Grabenversuch ab.
- **Gelände und Sichtweite.** Für Phase 0 reichen der Hofplatz und etwas erzeugte Wildnis. Wir beginnen mit Teilstücken von 16 × 16 × 16 Blöcken. Ein Worker baut aus den sichtbaren Flächen eines Teilstücks ein Zeichenmodell. Ein geänderter Randblock erneuert auch das Modell des berührten Nachbarn. Jedes Gerät zeichnet die Umgebung der eigenen Figur. Die Gastgeberin hält die Blockdaten rund um beide Figuren für Kollisionen und Bauaktionen bereit. Die endgültige Weltgröße (bisheriger Richtwert 1024 × 1024 × 128), Sichtweite und Qualität von Licht, Wasser und transparenten Blöcken ergeben sich aus Messungen.
- **Bedienung.** Am Computer bewegen WASD und Maus die Figur und den Blick. Auf dem Tablet bewegt der linke Daumen die Figur, rechts lässt sich die Kamera drehen. Abbauen und Setzen bekommen getrennte Touch-Aktionen. Der erste Spieltest enthält gezieltes Bauen an einer Kante. Phase 1 ergänzt den Wechsel zwischen Schulterkamera und Ich-Sicht. Das Handy erhält eine geringere Sichtweite.
- **Licht.** Die Blockwelt berechnet, welche Zellen Licht vom Himmel erreicht und wie weit es von offenen Flächen und Höhleneingängen in Nachbarzellen fällt. Der Renderer färbt diesen Anteil je nach gemeinsamer Spielzeit als Tages- oder Mondlicht. In der Tiefe bleibt ein schwaches Licht im unmittelbaren Umfeld der Figur. Laternen und gesetzte Lampen beleuchten ihre Umgebung bis zur nächsten lichtundurchlässigen Wand. Beim Setzen oder Entfernen einer Lampe oder eines Dachs werden die betroffenen Zellen einschließlich angrenzender Teilstücke neu berechnet. Eine niedrigere Grafikqualität soll den Hofweg und dieselben Höhlenpassagen weiterhin erkennbar halten.
- **Orte und Kapitel.** Der Generator setzt handgebaute Baupläne an feste Anker. Jeder Bauplan enthält eine Orts-ID, eine Formatversion, die Blockpalette und Positionen relativ zum Ort. Benannte Punkte wie Hauseingang und Story-Stein behalten ihre Kennung, wenn sie versetzt werden. So können Tagesabläufe und Kapitel weiterhin auf sie verweisen. Dialoge und Kapitel beginnen als JS-Datentabellen mit Bedingungen und erlaubten Aktionen, etwa „beide haben zugestimmt“ und „Brücke öffnen“.
- **Fremder Code.** Nichts zu installieren und kein Nachladen aus dem Netz. Einzige Ausnahme vom eigenen Code ist `glimmer/vendor/klatt-syn.js`, der Sprachsynthesizer der Stimmen (MIT, Lizenztext in der Datei, unverändert gebündelt).
- **Wiederverwendung.** Vorhandene öffentliche Schnittstellen wie `forge` direkt verwenden. Für Blockwelt und Koop gezielt die kleinen, passenden Teile aus Sperrzone prüfen. Das vollständige App-Modul `shooter.js` als Abhängigkeit würde beide Spiele beim Laden koppeln. Eine Auslagerung gemeinsam genutzter Funktionen nach `core/` braucht einen Offline-Ladetest und einen Funktionstest beider Spiele.

#### Baumeister-Modus

Im Startmenü der lokal installierten App öffnet **Baumeister** die Ortsauswahl mit **Hof Weidenhang** und **Dorf Lindhain**. Der ausgewählte Ort öffnet sich im 3D-Editor. Über die Blockpalette kannst du allein einen Weg verlegen, ein Beet vergrößern oder den Bachlauf umgraben. Mit „Rundgang“ läufst du durch deinen Entwurf und kannst an derselben Stelle weiterbauen. „Testwelt“ öffnet den gewählten Entwurf für beide Spielerinnen.

- **Werkzeuge.** Die erste Fassung bietet Blöcke setzen, entfernen und Änderungen rückgängig machen oder wiederholen. Für Gebäude kommt eine rechteckige Auswahl hinzu. Beim Verschieben eines Hauses wandern die enthaltenen benannten Punkte wie Türen und Eingänge mit.
- **Sichern.** „Entwurf sichern“ speichert den Bauplan lokal in IndexedDB. Beim nächsten Öffnen lädt der Editor den gesicherten Stand. Export und Import als versionierte JSON-Datei machen den Entwurf zwischen lokalen Profilen übertragbar und erlauben die spätere Übernahme in die mitgelieferten Ortsdaten.
- **Im Koop ausprobieren.** „Testwelt mit diesem Entwurf anlegen“ übernimmt eine Kopie des Bauplans in eine neue lokale Welt. Beim Beitritt erhält das zweite Profil diesen Bauplan über den Spielstandsabgleich. Jede angelegte Welt behält dadurch die Ortsfassung, mit der sie begonnen wurde.

### 9.3 · Koop und Spielstände

**Festgelegt ist die Einladung wie bei Sperrzone.** Die Gastgeberin verschickt ein Angebot, der Gast eine Antwort. Im lokalen Test wechseln beide Codes per Zwischenablage zwischen den Browserprofilen. Für diesen Test verwendet WebRTC lokale Verbindungskandidaten. Beim späteren Test über zwei Internetanschlüsse hilft wie bei Sperrzone ein öffentlicher STUN-Dienst beim Verbindungsaufbau. Dann prüfen wir auch den Wechsel zwischen Browser und Messenger auf dem iPad und messen die Zeit vom Öffnen der Welt bis zu dem Moment, in dem beide Figuren steuerbar sind. [Verbindungsablauf in Sperrzone](../assets/js/os/store/apps/shooter.js)

Für die laufende Partie und das Speichern sieht der Bauplan folgende Aufteilung vor.

- **Gastgeberin und Verbindung.** Wer die Welt öffnet, kann die Gastgeberrolle übernehmen. Die Spieluhr startet, sobald beide Geräte verbunden sind, kompatible Spielfassungen melden und sich auf denselben Spielstand geeinigt haben. Die Gastgeberin führt Spielregeln, Uhr und Zufall aus. Für Bauen, Inventar, Geschichte und Speicherung gibt es einen zuverlässigen, geordneten Datenkanal. Häufige Positionsmeldungen dürfen ältere überholen. Jedes Gerät zeichnet mit eigener Bildrate und Sichtweite.
- **Dauerhafter Zustand.** Jede Welt erhält eine Welt-ID, zwei feste Figuren-IDs, Startwert, Generatorfassung, Speicherformat-Version und eine fortlaufende Revision. Gespeichert werden die von den Spielerinnen veränderten Blöcke sowie Figuren, Inventare, Hof, Uhr und Geschichte. Erzeugte Geometrie kann jedes Gerät neu berechnen. Die Generatorfassung umfasst auch die handgebauten Orte, damit ein Update das Gelände unter einem bestehenden Hof reproduzieren kann.
- **Gemeinsam sichern.** Während des Spiels schreiben beide Geräte regelmäßig einen Zwischenstand. „Auf beiden Geräten gesichert“ erscheint erst, wenn beide dieselbe Revision dauerhaft geschrieben und bestätigt haben. Bei Verbindungsverlust pausiert die Simulation. Beim Wiedereinstieg vergleichen die Geräte Welt-ID, Revision und Fingerabdruck des Standes. Öffnet die Spielerin mit dem älteren Stand, erhält sie die fehlenden Änderungen oder einen vollständigen Stand vor dem Weiterlaufen. Bei auseinanderlaufenden Verläufen bleiben beide Kopien erhalten und die Spielerinnen wählen gemeinsam den Ausgangsstand. Export und Import als Datei gehören zu Phase 1.
- **Updates.** Kennungen für Blöcke, Gegenstände und Kapitel bleiben über Versionen stabil. Eine Migration schreibt zuerst eine neue Kopie und prüft sie vor dem Umschalten. Ein aufbewahrter Spielstand jeder veröffentlichten Fassung dient als Testfall. Besonders wichtig ist das Update auf Phase 4, das den Prolog in eine bereits bewirtschaftete Welt einfügt.
- **fableOS-Sicherung.** Ab Phase 1 nimmt „Einstellungen → Sicherung → Exportieren“ alle lokalen Welten, ihre Wiederaufnahmedaten, die Figurenzuordnung dieses Profils und alle Baumeister-Entwürfe mit. „Einspielen“ stellt sie auch in einem frischen Profil wieder her. Der einzelne Weltexport im Spiel bleibt zwischen den beiden Spielerinnen austauschbar. [Speichervertrag in Abschnitt 5](glimmertal/technik.md)

### 9.4 · Erster spielbarer Nachweis

Der lokale Testserver bindet sich an die Loopback-Adresse des Rechners (`python3 -m http.server 8000 --bind 127.0.0.1` im Projektverzeichnis). Der reguläre Einstieg für beide Profile ist `http://127.0.0.1:8000/os.html` → App Store → Spiele → Glimmertal.

| Schritt | Woran wir ihn erkennen | Stand |
| --- | --- | --- |
| Aus dem lokalen Store starten | In einem frischen Profil Glimmertal unter „Spiele“ finden, „Laden“ wählen und über „Öffnen“ starten. Sobald der Mesh-Worker zum Paket gehört, den Start aus dem Offline-Cache mit Worker prüfen. | ✅ 0A am 02.12.2026, [Lauf](glimmertal/berichte/0a/2026-12-02-01/BERICHT.md). ✅ Offline-Start mit Worker am 02.12.2026, [Lauf](glimmertal/berichte/0e/2026-12-02-04/BERICHT.md). |
| Einen Ort direkt ändern | Im Baumeister allein den Hofweg um einen Block versetzen, rückgängig machen und wiederholen. Entwurf sichern, App schließen und neu öffnen. Der Weg liegt an der gespeicherten Stelle. Beim Anlegen einer Koop-Testwelt aus dem Entwurf sehen beide lokalen Profile denselben Weg. | ✅ lokal am 02.12.2026, [Lauf](glimmertal/berichte/0e/2026-12-02-05/BERICHT.md) |
| Zu zweit bauen | Beide Chrome-Profile installieren das Paket aus demselben lokalen Store und verbinden sich über die Lobby. Beide Figuren können laufen, abbauen und setzen. Ein Test an einer Teilstückgrenze prüft das sichtbare Ergebnis in beiden Fenstern. | ✅ lokal am 02.12.2026, [Lauf](glimmertal/berichte/0e/2026-12-02-03/BERICHT.md). Beide Gastgeberrollen geprüft. |
| Unterbrechung überstehen | Während des Bauens die Verbindung trennen. Die Uhr hält an. Nach dem Wiederverbinden stimmen gesetzte Blöcke und Materialmengen überein. Phase 1 erweitert den Test um dauerhaftes Speichern, Export/Import und den Start am Folgetag mit vertauschten Rollen. | ✅ lokal am 02.12.2026 für Phase 0 (Fenster geschlossen und Verbindung getrennt), [Lauf](glimmertal/berichte/0e/2026-12-02-03/BERICHT.md). ✅ Erweiterung der Phase 1 lokal am 02.12.2026: dauerhaftes Speichern, Export und Import, Start am Folgetag mit vertauschten Rollen, [Lauf](glimmertal/berichte/1i/2026-12-02-10/BERICHT.md). |
| Hof und Wasser über den Store | Eine neue Welt gemeinsam bewirtschaften, den Bach umlenken und den Hof aus dem anderen Profil wieder eröffnen. | ✅ lokal am 02.12.2026, [Abnahmelauf](glimmertal/berichte/2i/2026-12-02-07/BERICHT.md) |
| Lindhain über den Store | Einer versetzten Haustür folgen, bei Rosweth einkaufen, auf dem Marktplatz feiern, einen Auftrag gemeinsam erfüllen und eine Truhe mit der anderen Figur nutzen. | ✅ lokal mit beiden Gastgeberrollen am 03.12.2026. [Abnahmelauf](glimmertal/berichte/3i/2026-12-03-05/BERICHT.md) |
| 3UI · Pixeloberfläche über den Store | Einen 0.7-Hof eröffnen, mit zweitem Profil beitreten, Werkzeug wählen, mit Hedda reden und im Baumeister eine Planke setzen. | ✅ Lokal am 03.12.2026 mit Maus, Tastatur und simuliertem Tablet. [Bilder und Messwerte](glimmertal/berichte/3ui/2026-12-03-03/BERICHT.md) |
| Bestehenden Hof auf 0.7 aktualisieren | Beide Profile aktualisieren Glimmertal im Store. Nach einem Offline-Neustart ist die selbst gesetzte Planke im alten Hof erhalten und Lindhain erreichbar. | ✅ lokal am 03.12.2026, 21 Prüfpunkte und 69 geprüfte Paketdateien je Profil. [Store-Update](glimmertal/berichte/3i-update/2026-12-03-05/protokoll.txt) |
| Bruchlandung und Altwald über den Store | Vom Landeplatz bis zum Schrein spielen, den Stein rufen und nach dem Rollenwechsel gemeinsam mit dem Formstab bauen. | ✅ Lokal am 03.12.2026. [Zwei Rollenwechsel](glimmertal/berichte/4i-store/2026-12-03-04/protokoll.txt) · [Update von 0.7.1 und Offline-Start](glimmertal/berichte/3i-update/2026-12-03-07/protokoll.txt) |
| Vollversion über den Store | Eine neue Welt von der Bruchlandung bis ins Folgejahr spielen, dabei zweimal die Gastgeberrolle wechseln, zweimal unterbrechen und am Ende ohne Server starten. Von jeder älteren Fassung aktualisieren und die alte Welt öffnen. | ✅ Lokal am 07.12.2026. [Ganzer Spielverlauf](glimmertal/berichte/7q/2026-12-07-22/BERICHT.md) · [Abnahme auf `main`](glimmertal/berichte/7i/2026-12-07-main-01/BERICHT.md) |
| Geräteprobe 0T am kleinen Hof | Desktop-Chrome und iPad Air (2022) mit Safari nutzen zwei verschiedene Internetanschlüsse und einen für beide erreichbaren HTTPS-Teststand. Beide eröffnen je einmal, wechseln für die Codes zum Messenger und messen die Zeit bis beide Figuren steuerbar sind (Ziel unter einer Minute). Je zehn Minuten laufen, getrennte Gebiete laden und auf dem iPad gezielt an einer Blockkante bauen. Zeit, Fehlversuche, Bildzeiten und Nachladeruckler festhalten. Messziele sind 60 Bilder/s am Desktop und 30 auf dem iPad. Scheitert die Direktverbindung, zeigen beide Lobbys den Fehlschlag und ermöglichen einen neuen Versuch. | offen, wartet auf Gerätetermin |
| Desktop-Firefox ausprobieren | Ergänzend starten, beitreten und einen Block setzen. Für die Freigabe zählt der Durchlauf auf dem verbindlichen Testpaar. | offen |

Automatische Prüfungen laufen stumm aus `plan/glimmertal/tests/`. Beide Browserprofile haben getrennte Speicher und tauschen die Codes über die Lobby aus. Jeder Lauf erhält unter `plan/glimmertal/berichte/<paket>/<lauf>/` seinen Bericht samt Messdaten und Belegen. Der Status von 0T nennt den letzten Versuch, das Ergebnis und gegebenenfalls den offenen Fehler.

## 10 · Modulverträge

Die folgenden Schnittstellen sind Vorgaben für die erste Implementierung. Die genannten Nachrichten und Felder beschreiben Daten, die beide Seiten gleich verstehen müssen.

| Grenze | Was die Module austauschen | Prüfung |
| --- | --- | --- |
| fableOS ↔ App | `glimmer.js` exportiert die App mit `mount(win, args)`. Das zurückgegebene `onClose()` beendet Eingabe, Bildschleife, Worker, Audio und WebRTC. „Gemeinsam sichern und beenden“ wartet innerhalb der App auf die Speicherbestätigung. Der Fensterhaken dient dem Aufräumen. | Zweimal aus dem Store öffnen und schließen. Nach dem Schließen laufen weder Bildschleife noch Verbindung weiter. Jeder ausgelieferte App-Teil einschließlich Worker steht im Katalogfeld `parts`. |
| Welt ↔ Simulation | `getBlock(x, y, z)` liest eine ganzzahlige Weltposition aus versioniertem Gelände, Ortsbauplan und den Änderungen dieser Welt. `applyChanges(changes)` übernimmt einen bestätigten Satz von Änderungen und liefert die betroffenen Teilstücke zurück. Wasser und Kollision verwenden denselben Zugriff. | Ein Block am Rand eines Teilstücks hat aus beiden Nachbarstücken dieselben Eigenschaften. Nach Speichern und Laden liefert dieselbe Position denselben Block. |
| Welt ↔ Renderer | Jeder Mesh-Auftrag enthält Teilstückkoordinaten, Auftragsnummer, Block- und Lichtdaten sowie die benötigten Randzellen. Der Worker liefert Geometriepuffer mit derselben Nummer. Der Renderer übernimmt pro Teilstück das jüngste gültige Ergebnis. | Zwei Änderungen schnell hintereinander setzen. Auch wenn der erste Auftrag zuletzt fertig wird, bleibt die jüngste Fassung sichtbar. Eine Lampe an der Grenze beleuchtet auch das Nachbarstück. |
| Bedienung ↔ Spielregeln | `submitAction({ actorId, actionId, kind, payload })` gilt für beide Figuren. Die Gastgeberin prüft den Wunsch und bestätigt ihn mit einer fortlaufenden Weltrevision oder meldet den Grund für die Ablehnung. Block, Inventar und ausgelöster Fortschritt gehören zur selben Änderung. Eine erneut empfangene Aktions-ID erhält dasselbe Ergebnis. | Beide bauen auf demselben Platz. Genau eine Aktion verbraucht Material. Das erneute Senden der erfolgreichen Aktion verbraucht kein weiteres. |
| Netz ↔ Sitzung | Beim Beitritt tauschen die Profile Protokollversion, Welt-ID, Figuren-ID und letzten gespeicherten Stand aus. Der zuverlässige Kanal überträgt Aktionen, bestätigte Änderungen und Speicherbestätigungen. Große Zwischenstände werden in nummerierten Teilen übertragen und nach vollständigem Empfang geprüft. Bewegungsmeldungen tragen eine laufende Nummer je Figur. | Mitten im Abgleich trennen und erneut beitreten. Die Spieluhr startet erst nach dem vollständigen Abgleich. Eine verspätete Positionsmeldung versetzt die andere Figur nicht zurück. |
| Sitzung ↔ Speicher | Eine IndexedDB-Transaktion schreibt alle betroffenen Zustände und die neue Revision zusammen. Jeder Zwischenstand verweist auf seinen Vorgänger. Nur bei nachgewiesener gemeinsamer Historie darf ein neuerer Stand den älteren fortsetzen. Beim Import oder Versionswechsel werden Schema, Kennungen und Ortsreferenzen vor dem Umschalten geprüft. | Schreibfehler und Abbruch vor Bestätigung nachstellen. Der letzte vollständige Stand bleibt ladbar. Zwei aus derselben Datei abgezweigte Stände lösen die Auswahl aus Abschnitt 9.3 aus. |
| Baumeister ↔ Welterzeugung | Der Bauplan enthält Formatversion, Orts-ID, Blockpalette, lokale Blockkoordinaten und benannte Punkte. Editor, Datei-Import und Generator nutzen dieselbe Prüfung. Beim Anlegen der Testwelt wird der gewählte Entwurf Teil des Spielstands und gelangt beim Beitritt zum zweiten Profil. | Hof exportieren, ins zweite Profil importieren und den Eingang vergleichen. Eine unbekannte Blockkennung wird beim Import benannt, der bisherige Entwurf bleibt ladbar. |
| Inhalte ↔ Spielregeln | Pflanzen, Rezepte, Personen, Orte und Kapitel verweisen über stabile Kennungen aufeinander. Kapitel beschreiben Voraussetzungen, getrennte Zustimmungen beider Figuren und einmalig auszuführende Folgen. Eine Phase darf einem alten Spielstand neue Inhalte über eine versionierte Migration hinzufügen. | Ein Kapitel nach der ersten Zustimmung unterbrechen und wieder laden. Erst die Zustimmung beider Figuren löst die Belohnung aus, auch nach erneutem Verbindungsaufbau genau einmal. |

## 11 · Arbeitspakete und Abnahme

### Phase 0 · Vom Store-Eintrag zum ersten lokalen Koop-Test

Der folgende Überblick gruppiert die Lieferungen. Eine Zeile im [Auftragsplan](glimmertal/arbeitspakete.md) ist die Einheit für die Zuteilung an einen Subagent. Der [Paketbaum](glimmertal/technik.md) benennt den Eigentümer jeder Produktionsdatei.

| Paketgruppe | Einzelaufträge | Ergebnis | Stand |
| --- | --- | --- | --- |
| 0A · App öffnen | Integration und Store | Ein frisches Profil kann das Paket im lokalen Store installieren und das Startmenü öffnen. Derselbe Basisstand enthält die Prüfdaten für alle folgenden Pakete in der Arbeitsumgebung. | ✅ 02.12.2026 |
| 0B · Hofplatz begehen | 0B-W Welt, 0B-R Renderer, 0B-U Bedienung, 0B-S Simulation | Die vier Bereiche beginnen nach 0A unabhängig mit den vereinbarten Schnittstellen. Zusammen liefern sie dieselbe begehbare Welt, Figur und Zielauswahl. | ✅ 02.12.2026, gemeinsamer Rundgang im [Lauf 0e/2026-12-02-03](glimmertal/berichte/0e/2026-12-02-03/BERICHT.md) |
| 0C · Hof direkt ändern | 0C-B Baumeister, 0C-P Entwurfsablage | Entwurfsmodell und lokaler Speicher können parallel beginnen. Für die Abnahme verwendet der Rundgang den echten Renderer und die gespeicherte Ortsfassung. | ✅ 02.12.2026, [Integrationslauf](glimmertal/berichte/0c-b/2026-12-02-03/BERICHT.md) |
| 0D · Geräte verbinden | 0D-N WebRTC, Lobby und Abgleich | Zwei Profile können schon vor der 3D-Integration Einladung und Antwort austauschen. Die Spielaktionen liefert 0B-S. | ✅ 02.12.2026 |
| 0E · Zusammenspiel prüfen | Integration der Lieferungen und lokaler Store-Test | Beide Profile starten aus dem Store. Profil B betritt den von A geänderten Hof, beide setzen gleichzeitig Blöcke und wechseln für den zweiten Durchlauf die Gastgeberrolle. | ✅ lokal am 02.12.2026, [Abnahmelauf](glimmertal/berichte/0e/2026-12-02-05/BERICHT.md) |
| 0T · Geräteprobe | Erster freigegebener Gerätetermin nach 0E | Direktverbindung, Rückkehr aus dem Messenger, Touch und Bildzeiten sind für beide Gastgeberrollen auf dem vorgesehenen Gerätepaar protokolliert. | offen |

### Phasen 1 bis 7

Jede Phase setzt auf der lokal geprüften Vorphase auf. Die Angaben zu Dateien beziehen sich auf das Paket unter `store/apps/glimmer/`.

| Phase und Arbeitspakete | Module und Lieferumfang | Technische Abnahme |
| --- | --- | --- |
| 1 · Dauerhafte Welt und Bedienung | `save/` und `net/` ergänzen Speichern, Export/Import und Wiederaufnahme. `world/`, `render/` und `ui/` ergänzen Licht, Kameras, Touch, Figuren-Editor und Gesten. `sim/` führt Uhr und Inventare. | Gemeinsames Sichern, Gastgeberwechsel mit älterer Kopie, fehlgeschlagener Schreibvorgang und Datei-Rundlauf. Hofweg und Höhlenbiegung bestehen die Lichtprobe aus Abschnitt 7. |
| 1B · fableOS-Sicherung | P liefert die Sicherungsdaten, I verbindet sie mit Export und Einspielen in den Systemeinstellungen. | Zwei Welten und ein Entwurf über die Systemeinstellungen auf ein frisches Profil übertragen und eine Welt mit der bisherigen Partnerin weiterspielen. |
| 1K · Erster gemeinsamer Spielabend | Kleine Testwelt mit Faden, Saatgut und einem Beet. | Beide Rollen im lokalen Store spielen, sichern und wieder öffnen. Die Rückmeldung der Spielerinnen zum gemeinsamen Abend gesondert auswerten. |
| 2 · Hof und Wasser | `sim/` führt Felder, Tiere, Energie, Handwerk, Küche, Verkauf und Wasser. `content/` liefert Pflanzen, Tiere und Rezepte, `audio/` erzeugt die ersten Hofklänge. | Vier Jahreszeiten im beschleunigten Test. Gemeinsame Ernte und Verkauf werden je einmal verbucht. Ein gespeicherter Wasserlauf über eine Teilstückgrenze ist nach Gastgeberwechsel identisch. ✅ lokal am 02.12.2026, [Abnahmelauf](glimmertal/berichte/2i/2026-12-02-07/BERICHT.md) |
| 3 · Dorf und Bewohner | `content/places/` und `content/people/` liefern Lindhain, Tagesabläufe und Gespräche. `sim/` ergänzt Ruf, Aufträge und Handel. Der Baumeister kann Gebäude samt benannten Punkten verschieben. | ✅ Alle zwölf Tageswege, die verschobene Haustür und der gemeinsame Ruf sind lokal am 03.12.2026 geprüft. [Abnahme mit zwei Profilen](glimmertal/berichte/3i/2026-12-03-05/BERICHT.md) |
| 3UI · Pixelgrafik für die Spieloberfläche | Gemeinsame Pixelrahmen, Symbole und Auswahlzustände für Menüs, Spielanzeigen und Baumeister. | ✅ Lokal am 03.12.2026 mit Tastatur, Maus und simuliertem Touch abgenommen. [Store-Durchlauf](glimmertal/berichte/3ui/2026-12-03-03/BERICHT.md) |
| 4 · Prolog und Altwald | `content/chapters/`, `sim/` und `ui/` verbinden Story-Stein, Glimmerfaden, Wächter, Tagebuch und Formstab. Die Migration trägt die neuen Kapitelorte und Auslöser in ältere Welten ein. | Frische Welt und bereits bebauter Hof aus Phase 2 durchlaufen den Prolog. Ein selbst gebauter Stall bleibt erhalten. Der Wurzelwächter ist auch als friedliches Rätsel abschließbar. ✅ Lokal am 03.12.2026. [Phase 4](glimmertal/berichte/4i/2026-12-03-02/BERICHT.md) |
| 5 · Spiegelsee, Gebirge, Moor | Je Gegend ein Ort und ein Kapitelmodul. Die Spielregeln ergänzen Schleusen, Steinruf und Lichtsaat. Beide Spielweisen verwenden dieselben Fortschrittskennungen. | Jede Gabe im zugehörigen Kapitel erhalten, am Hof einsetzen und nach erneutem Laden weiterverwenden. Bei „Friedlich“ lassen sich alle drei Kapitel gemeinsam abschließen. ✅ Lokal am 07.12.2026. [Phase 5](glimmertal/berichte/5i/2026-12-07-07/BERICHT.md) |
| 6 · Finale und Folgejahr | Himmelsinseln und Finale in `content/`, Blaupausen im Spiel in `sim/` und `ui/` sowie Feste und Nebengeschichten für das Folgejahr. | Ein Bauwerk kopieren und spiegeln. Nach dem Abspann die Gastgeberrolle wechseln, Hof und Himmelsinseln besuchen und ein Fest auslösen. ✅ Lokal am 07.12.2026. [Phase 6](glimmertal/berichte/6i/2026-12-07-04/BERICHT.md) |
| 7 · Vollversion | Paketdateien und Katalogversion abgleichen, Bestandsspielstände prüfen, Store-Texte und README fertigstellen. | Über den lokalen Store installieren und aktualisieren. Die vollständige Geschichte bleibt nach einem Update spielbar. Die Vollabnahme umfasst den Durchlauf auf Desktop-Chrome und dem iPad Air. Der Firefox-Kurztest ist optional. ✅ Lokal am 07.12.2026, Geräteabnahme offen. [Phase 7](glimmertal/berichte/7i/2026-12-07-main-01/BERICHT.md) |

### Lokale Arbeitskopien und Messungen

- **Integration.** Der Hauptarbeitsstand enthält den Plan, den zusammengeführten Katalog und die lokal installierbare App auf Port 8000. Falls Pakete gleichzeitig bearbeitet werden, bekommt jedes eine Arbeitskopie unter `plan/glimmertal/.lokal/worktrees/<paket>/`, einen Branch `glimmer/<paket>` und einen freien Loopback-Port ab 8001. Die laufenden Testprofile liegen unter `plan/glimmertal/.lokal/profile/`. Prüfdaten, Berichte und Nachweise gelangen mit dem jeweiligen Paket in den gemeinsamen Planordner. Die Integration prüft auf Port 8000, damit Browserprofile den gleichen Ursprung für ihre Spielstände behalten. Die Veröffentlichung erfolgt ausschließlich auf gesonderten Wunsch.
- **Messung.** Eine wiederholbare Runde führt bei festem Startwert vom Hof durch eine Teilstückgrenze in die Testhöhle und zurück. Beide Profile bauen unterwegs und erkunden zeitweise verschiedene Gebiete. Pro Durchlauf Bildzeiten, Nachladeruckler, offene Mesh-Aufträge, Sichtweite und Gastgeberrolle festhalten. Die Werte 60 Bilder/s am Desktop und 30 auf dem iPad sind erste Messziele. Den iPad-Durchlauf erst bei der späteren Geräteabnahme erfassen.
- **Leistungsabhängige Werte.** Sichtweite, maximale aktive Teilstücke, Laternenreichweite und Ausbreitung von Wasser werden an dieser Runde abgestimmt. Alte Welten behalten die gespeicherte Generatorfassung. Für neue Kapitel werden bereits bei den ersten Welten eigene Ankerflächen vorgesehen. Hat ein Paar dort gebaut, ergänzt die Migration die neue Kapitelstruktur an einem freien Ersatzplatz und aktualisiert die benannten Ziele gemeinsam.
