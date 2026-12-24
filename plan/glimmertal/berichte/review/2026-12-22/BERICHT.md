# Glimmertal 1.0 · Review vom 22.12.2026

**Abgeschlossen am 23.12.2026.** Alle Fachbereiche, beide Durchläufe und die Spaß-Prüfung sind fertig. Zu jedem Befund gehört eine Lösung im [Korrekturplan](../../../korrekturen.md).

Dies ist das Gesamtdokument. Es fasst die Bereichsberichte zusammen, führt Doppeltes unter einem Thema zusammen und verweist je Befund auf Schritte, Fundstelle und Beleg. Geprüft ist `main` ab `2d88dda` (Store 1.0, Protokoll 9, Inhaltsstand 5). Alle Zeilenangaben gelten für diesen Stand, also vor dem Merge des Vollbildmodus (1.0.1). Am Spielcode wurde nichts geändert.

[Auftrag](../../../auftraege/review/2026-12-22.md) · [Spielplan](../../../../glimmertal.md) · Spieltagebücher [Durchlauf 1](spiel-1/TAGEBUCH.md) und [Durchlauf 2](spiel-2/TAGEBUCH.md) · [Plan der Cutscenes](../../../cutscenes.md) (eigenes Vorhaben, berührt das Thema Geschichte)

## Gesamturteil

Die Technik trägt: Regeln, Abgleich, Welterzeugung, Licht und Speicherkern hielten Tausende zufällige Schritte aus. Es gibt einen kritischen Befund: Über zwei Internetanschlüsse kommt nach der Nachstellung kaum eine Verbindung zustande ([NETZ-01](netz/BERICHT.md#netz-01--über-zwei-internetanschlüsse-verfällt-der-antwortcode-nach-rund-15-sekunden)). Hof und Dorf machen den Durchspielern Spaß. Zurück bleibt die Geschichte: wenig Text, kaum Figuren in den Kapiteln, Rätsel als Knöpfe im Tagebuch, Wächter nach zwei Klicks besiegt. Dazu erklärt das Spiel seine Bedienung nicht. Auf dem iPad sind Ton und dauerhafter Speicher die größten offenen Risiken.

**Macht es Spaß?** Nach der [Spaß-Prüfung](spass/BERICHT.md) heute wahrscheinlich für drei bis fünf Abende. Es tragen der Hof, die kleinen Momente zu zweit und die Welt. Der Gipfel (Nebengeschichten, Glimmerfüchse, Freies Formen) liegt nach dem Abspann, um Tag 40 fehlt ein Ziel. Den Beweis bringt nur ein echter Abend zu zweit.

## Zahlen

<!-- zahlen -->
| Bereich | kritisch | hoch | mittel | niedrig | Bericht |
| --- | --- | --- | --- | --- | --- |
| netz | 1 | 2 | 4 | 5 | [netz](netz/BERICHT.md) |
| speicher | 0 | 3 | 6 | 5 | [speicher](speicher/BERICHT.md) |
| hof | 0 | 2 | 7 | 6 | [hof](hof/BERICHT.md) |
| geschichte | 0 | 7 | 13 | 5 | [geschichte](geschichte/BERICHT.md) |
| welt | 0 | 3 | 5 | 3 | [welt](welt/BERICHT.md) |
| bild-ton | 0 | 2 | 6 | 7 | [bild-ton](bild-ton/BERICHT.md) |
| bedienung | 0 | 5 | 7 | 7 | [bedienung](bedienung/BERICHT.md) |
| gesamt | 0 | 3 | 8 | 4 | [gesamt](gesamt/BERICHT.md) |
| spiel-1 | 0 | 11 | 10 | 7 | [spiel-1](spiel-1/BERICHT.md) |
| spiel-2 | 0 | 7 | 12 | 9 | [spiel-2](spiel-2/BERICHT.md) |
| spass | 0 | 0 | 2 | 1 | [spass](spass/BERICHT.md) |
| **Summe, mit Doppelten** | **1** | **45** | **80** | **59** | |
<!-- /zahlen -->

## Themen

Gleiche Beobachtungen aus mehreren Bereichen stehen hier zusammen. 

### 0 · Verbindung

- Über zwei Internetanschlüsse verfällt der Antwortcode nach 11 bis 15 Sekunden: [NETZ-01](netz/BERICHT.md#netz-01--über-zwei-internetanschlüsse-verfällt-der-antwortcode-nach-rund-15-sekunden)
- Wechselt die Gastgeberin den Tab, friert die Welt des Gasts ohne Hinweis ein: [NETZ-02](netz/BERICHT.md#netz-02--wechselt-die-gastgeberin-den-tab-friert-die-welt-des-gasts-ohne-hinweis-ein)
- „Gemeinsam sichern“ meldet abweichende Stände, obwohl alles stimmt: [NETZ-03](netz/BERICHT.md#netz-03--gemeinsam-sichern-meldet-verschiedene-stände-wenn-der-gast-dabei-weiterarbeitet)
- Kurze Aussetzer kosten zwei neue Codes, ein gescheiterter Aufbau hat keinen Knopf: [NETZ-04](netz/BERICHT.md#netz-04--ein-aussetzer-ab-sieben-sekunden-kostet-zwei-neue-codes-obwohl-sich-die-verbindung-selbst-erholt), [NETZ-05](netz/BERICHT.md#netz-05--scheitert-der-aufbau-der-partie-bleibt-der-gast-ohne-ausweg-bei-spielstände-werden-abgeglichen), [SPEI-07](speicher/BERICHT.md#spei-07--scheitert-der-aufbau-der-partie-bleiben-beide-bei-spielstände-werden-abgeglichen-ohne-knopf-hängen)
- Fehlt ein direkter Weg, rät die Lobby endlos zu neuen Einladungen: [NETZ-07](netz/BERICHT.md#netz-07--fehlt-ein-weg-ins-internet-rät-die-lobby-endlos-zu-neuen-einladungen)

### 1 · Spielstand und iPad

- Safari kann Welten nach einer Spielpause löschen, Glimmertal beugt nicht vor und warnt nicht: [SPEI-02](speicher/BERICHT.md#spei-02--glimmertal-bittet-nie-um-dauerhaften-speicher-safari-kann-die-welten-nach-einer-spielpause-löschen)
- Nach getrennter Datenbank sichert das Gerät nichts mehr, die Weltliste ist leer: [SPEI-01](speicher/BERICHT.md#spei-01--trennt-der-browser-die-datenbank-sichert-das-gerät-bis-zum-neuladen-nichts-mehr-und-die-weltliste-verschwindet)
- „Auf beiden Geräten gesichert“ stimmt nicht immer, Speicherfehler verschwinden aus der Anzeige: [SPEI-03](speicher/BERICHT.md#spei-03--auf-beiden-geräten-gesichert-stimmt-nicht-wenn-ein-gerät-keinen-dauerhaften-speicher-hat), [SPEI-04](speicher/BERICHT.md#spei-04--bei-vollem-speicher-verschwindet-die-fehleranzeige-sofort-wieder)
- Zweiter Tab, Rückholen aus der Datei, abgebrochenes Update: [SPEI-05](speicher/BERICHT.md#spei-05--öffnet-ein-zweiter-tab-dieselbe-welt-sichert-der-spielende-tab-nie-wieder-der-rat-dazu-hilft-nicht), [SPEI-06](speicher/BERICHT.md#spei-06--eine-welt-aus-der-datei-zurückholen-heißt-erst-löschen-danach-können-die-figuren-dauerhaft-vertauscht-sein), [SPEI-08](speicher/BERICHT.md#spei-08--bricht-das-netz-beim-update-ab-bleibt-eine-gemischte-fassung-liegen-und-glimmertal-startet-nicht)
- Der Ton bleibt nach einer Unterbrechung stumm: [BILD-01](bild-ton/BERICHT.md#bild-01-nach-einer-unterbrechung-bleibt-der-ton-stumm-bis-die-welt-neu-geöffnet-wird)

### 2 · Einstieg und Bedienung

- Die Steuerung wird nirgends erklärt: [GES-10](gesamt/BERICHT.md#ges-10--das-spiel-erklärt-seine-steuerung-nirgends), [SP1-01](spiel-1/BERICHT.md#sp1-01--das-spiel-erklärt-nirgends-wie-man-es-bedient), [SP1-02](spiel-1/BERICHT.md#sp1-02--in-der-geschichte-nennt-niemand-die-taste-für-den-glimmerfaden), [BED-03](bedienung/BERICHT.md#bed-03--das-spiel-erklärt-seine-steuerung-nirgends), [SP2-19](spiel-2/BERICHT.md#sp2-19--steuerung-und-gaben-erklärt-niemand)
- Klicks in Tafeln gehen am Computer verloren, während die andere läuft oder baut: [BED-02](bedienung/BERICHT.md#bed-02--am-computer-gehen-klicks-in-tafeln-verloren-während-die-andere-läuft-oder-baut)
- Nach dem Drehen des iPads auf hoch liegen Aktionsflächen außerhalb des Bildes: [BED-01](bedienung/BERICHT.md#bed-01--nach-dem-drehen-des-ipads-liegen-abbauen-setzen-springen-und-menü-außerhalb-des-bildes)
- Ungesicherte Arbeit geht verloren, im Baumeister über „Testwelt“ und im Figuren-Editor beim Sichern der anderen: [BED-05](bedienung/BERICHT.md#bed-05--testwelt-im-baumeister-wirft-ungesicherte-änderungen-ohne-warnung-weg), [BED-08](bedienung/BERICHT.md#bed-08--sichert-die-andere-schließen-sich-bei-der-gastgeberin-figuren-editor-und-tafeln)
- Bei offenem Menü läuft die Figur weiter, Q öffnet Tafeln dahinter: [SP1-06](spiel-1/BERICHT.md#sp1-06--bei-offenem-menü-läuft-die-figur-weiter-q-öffnet-tafeln-dahinter-und-esc-schließt-das-menü-nicht), [BED-06](bedienung/BERICHT.md#bed-06--das-spielmenü-ist-nur-halb-offen-esc-schließt-es-nicht-und-die-figur-läuft-weiter), [SP2-17](spiel-2/BERICHT.md#sp2-17--das-spielmenü-schließt-nicht-mit-esc-und-dahinter-spielt-man-weiter)
- Meldungen nennen den falschen Grund: [GESCH-06](geschichte/BERICHT.md#gesch-06--aufsteigen-im-finale-verweist-auf-die-hofprobe-im-startmenü), [GESCH-10](geschichte/BERICHT.md#gesch-10--mehrere-ablehnungen-im-tagebuch-nennen-den-falschen-grund), [SP1-03](spiel-1/BERICHT.md#sp1-03--wer-beim-wächter-zweimal-schlägt-liest-noch-nicht-so-weit--schau-morgen-wieder), [SP1-04](spiel-1/BERICHT.md#sp1-04--zu-weit-weg-obwohl-man-genau-richtig-steht-gemeint-ist-die-mitspielerin), [SP1-17](spiel-1/BERICHT.md#sp1-17--der-steinruf-antwortet-mit-sätzen-über-beete), [SP1-23](spiel-1/BERICHT.md#sp1-23--dieser-kapitelschritt-ist-noch-gesperrt-wenn-nur-die-mitspielerin-fehlt), [SP2-20](spiel-2/BERICHT.md#sp2-20--da-steht-jemand-beim-flicken-des-ballons), [SP2-21](spiel-2/BERICHT.md#sp2-21--an-der-krone-verlangt-das-spiel-den-faden-am-tor)
- Der Figuren-Editor wird nie angeboten, das Tagebuch nennt keine Namen: [SP1-21](spiel-1/BERICHT.md#sp1-21--der-figuren-editor-wird-nie-angeboten), [SP1-20](spiel-1/BERICHT.md#sp1-20--das-tagebuch-schreibt-du-und-andere-figur-obwohl-beide-namen-haben), [GES-12](gesamt/BERICHT.md#ges-12--das-tagebuch-kennt-die-namen-der-beiden-nicht-und-gibt-einen-falschen-hinweis), [GESCH-22](geschichte/BERICHT.md#gesch-22--das-tagebuch-nennt-die-partnerin-andere-figur)

### 3 · Die Geschichte erzählt zu wenig

- Der rote Faden fehlt in den Kapiteln: [GESCH-01](geschichte/BERICHT.md#gesch-01--die-hauptgeschichte-erzählt-ihren-eigenen-roten-faden-nicht), [GES-02](gesamt/BERICHT.md#ges-02--die-geschichte-ist-in-etwa-einer-stunde-vorbei-und-erzählt-fast-nichts), [SP1-14](spiel-1/BERICHT.md#sp1-14--vier-kapitel-in-anderthalb-spieltagen-die-geschichte-ist-nach-zwanzig-minuten-fast-vorbei)
- Geschriebene Texte erscheinen nicht, neue Gaben kommen ohne Meldung: [GESCH-02](geschichte/BERICHT.md#gesch-02--auflösung-und-wegweiser-am-ende-jedes-kapitels-erscheinen-nicht-auf-dem-spielbildschirm), [SP1-11](spiel-1/BERICHT.md#sp1-11--neue-gaben-kommen-ohne-ein-wort-außer-dem-formstab)
- Figuren und Dorf nehmen an den Kapiteln nicht teil: [GESCH-05](geschichte/BERICHT.md#gesch-05--die-kapitel-sind-anweisungen-ohne-figuren-und-das-dorf-bemerkt-sie-nicht), [SP1-15](spiel-1/BERICHT.md#sp1-15--die-leute-die-uns-losschicken-wissen-nichts-davon)
- Der Prolog erzählt, was nicht zu sehen ist: [SP1-05](spiel-1/BERICHT.md#sp1-05--der-prolog-wird-weggeklickt-nicht-erlebt), [GES-14](gesamt/BERICHT.md#ges-14--der-prolog-erzählt-ereignisse-die-nicht-stattfinden), [SP2-16](spiel-2/BERICHT.md#sp2-16--der-prolog-erzählt-was-man-nicht-sieht)
- Ballonfahrt und Lichtstrom im Finale sind nicht zu sehen, der Abspann verdeckt den letzten Schritt (im Cutscene-Plan vorgesehen): [SP1-22](spiel-1/BERICHT.md#sp1-22--ballonfahrt-und-lichtstrom-die-beiden-höhepunkte-des-finales-sieht-man-nicht), [SP2-06](spiel-2/BERICHT.md#sp2-06--ballonfahrt-und-lichtstrom-die-versprochenen-höhepunkte-sind-nicht-zu-sehen)
- Das Blütenfest feiert an einem Brunnen, den es nicht gibt (auch der Cutscene-Plan setzt ihn voraus): [SP1-25](spiel-1/BERICHT.md#sp1-25--das-blütenfest-feiert-an-einem-brunnen-den-es-auf-dem-platz-nicht-gibt)
- Feste kommen ohne Ankündigung und bestehen aus einem Knopf: [SP2-01](spiel-2/BERICHT.md#sp2-01--feste-kommen-ohne-ankündigung-und-bestehen-aus-einem-knopf), [GESCH-12](geschichte/BERICHT.md#gesch-12--die-festtermine-erfährt-man-nirgends)
- Nebengeschichten, Freies Formen und Glimmerwesen kommen erst nach dem Abspann, danach fehlt ein Ziel: [SP2-02](spiel-2/BERICHT.md#sp2-02--das-beste-kommt-erst-nach-dem-abspann-und-ist-nach-neun-tagen-vorbei), [SP2-13](spiel-2/BERICHT.md#sp2-13--freundschaft-ist-nach-zwölf-tagen-am-ziel)
- Fertige Schätze bleiben unbemerkt, etwa gemeinsames Essen und die leuchtenden Steinhälften: [SPASS-01](spass/BERICHT.md#spass-01--gemeinsam-essen-wird-belohnt-aber-niemand-erfährt-es), [SPASS-03](spass/BERICHT.md#spass-03--eure-steinhälften-leuchten-wenn-ihr-euch-nahe-seid-und-niemand-sagt-es-euch), [SP2-14](spiel-2/BERICHT.md#sp2-14--was-die-eine-anstößt-erfährt-die-andere-nicht)
- Ab dem Herbst wächst das Geld ohne Sparziel: [SPASS-02](spass/BERICHT.md#spass-02--ab-dem-herbst-wächst-das-geld-und-es-gibt-nichts-worauf-man-spart)
- Bewohner wiederholen nach ihrem Auftrag einen einzigen Satz: [GESCH-04](geschichte/BERICHT.md#gesch-04--nach-dem-ersten-auftrag-sagt-jede-person-für-immer-denselben-satz), [GES-05](gesamt/BERICHT.md#ges-05--nach-dem-auftrag-beantwortet-jede-person-jedes-gespräch-mit-demselben-satz), [SP1-16](spiel-1/BERICHT.md#sp1-16--reden-wiederholt-nur-den-satz-der-schon-dasteht), [SP2-12](spiel-2/BERICHT.md#sp2-12--reden-sagt-nichts-und-nach-zwei-wochen-kennt-man-jeden-satz)

### 4 · Rätsel und Zusammenspiel

- Stationen bedient man im Tagebuch, nicht in der Welt: [GES-01](gesamt/BERICHT.md#ges-01--die-rätsel-sind-knöpfe-im-tagebuch-nicht-aufgaben-in-der-welt), [SP1-09](spiel-1/BERICHT.md#sp1-09--nehmt-die-hebel-in-der-welt-gibt-es-keinen-hebel-bedient-wird-im-tagebuch), [GESCH-07](geschichte/BERICHT.md#gesch-07--die-rätsel-brauchen-zwei-figuren-aber-keine-zusammenarbeit)
- Dass man zustimmen muss und dass die andere wartet, steht nirgends: [GESCH-03](geschichte/BERICHT.md#gesch-03--nirgends-steht-dass-man-im-tagebuch-zustimmt-und-die-partnerin-erfährt-nicht-dass-man-wartet), [SP1-07](spiel-1/BERICHT.md#sp1-07--die-mitspielerin-merkt-nicht-dass-die-andere-zugestimmt-hat), [BED-04](bedienung/BERICHT.md#bed-04--niemand-sagt-dass-die-geschichte-nur-über-einen-knopf-im-tagebuch-weitergeht)
- Falsche Rätselantworten bleiben ohne Reaktion: [GES-06](gesamt/BERICHT.md#ges-06--wählen-beide-dieselbe-falsche-antwort-schweigt-das-spiel), [GESCH-09](geschichte/BERICHT.md#gesch-09--eine-falsche-rätselantwort-bleibt-ohne-reaktion), [SP2-04](spiel-2/BERICHT.md#sp2-04--friedlich-gespielt-ist-jeder-wächter-eine-frage-mit-zwei-knöpfen)

### 5 · Kampf und Erkundung

- Wächter fallen nach zwei Klicks ohne Gegenwehr: [WELT-03](welt/BERICHT.md#welt-03--wächterkämpfe-sind-nach-zwei-klicks-vorbei-ohne-gegenwehr), [GES-03](gesamt/BERICHT.md#ges-03--wächter-wehren-sich-nicht-und-fallen-nach-zwei-klicks), [GESCH-08](geschichte/BERICHT.md#gesch-08--wächter-fallen-nach-zwei-treffern-und-wehren-sich-nicht), [SP1-08](spiel-1/BERICHT.md#sp1-08--wächterkämpfe-zwei-klicks-keine-gegenwehr-und-der-text-gehört-zum-rätsel)
- Waffen machen kaum einen Unterschied, Schatten treffen durch Hauswände: [WELT-05](welt/BERICHT.md#welt-05--kämpfe-gegen-wesen-sind-mit-bloßen-händen-so-leicht-wie-mit-jeder-waffe), [WELT-06](welt/BERICHT.md#welt-06--schatten-schweben-in-die-wand-beleuchteter-häuser-und-verletzen-durch-sie-hindurch)
- Wer in den See oder ins Moor fällt, kommt nur grabend heraus: [WELT-01](welt/BERICHT.md#welt-01--wer-vom-steg-im-spiegelsee-oder-vom-bohlenweg-im-moor-fällt-kommt-nicht-mehr-heraus)
- Nach einem Sturz auf den Himmelsinseln sind beide getrennt: [WELT-07](welt/BERICHT.md#welt-07--fällt-eine-auf-den-himmelsinseln-sind-beide-getrennt-und-der-ballon-fährt-nicht)
- Inschriften lassen sich nie vollständig sammeln, die Wildnis ist schnell erkundet: [WELT-02](welt/BERICHT.md#welt-02--die-14-inschriften-lassen-sich-in-keiner-welt-vollständig-finden), [WELT-08](welt/BERICHT.md#welt-08--die-wildnis-ist-nach-einer-runde-ausgeschöpft)

### 6 · Hof und Wirtschaft

- Der Wanderstab ist eine unbegrenzte Geldquelle: [HOF-01](hof/BERICHT.md#hof-01--der-wanderstab-ist-eine-unbegrenzte-geldquelle), dazu bringt früh abgebautes Glimmererz mehr als der ganze Hof: [SP1-24](spiel-1/BERICHT.md#sp1-24--glimmererz-macht-den-hof-wirtschaftlich-überflüssig), [SP2-03](spiel-2/BERICHT.md#sp2-03--die-höhle-neben-dem-hof-macht-den-garten-an-tag-3-überflüssig)
- Vor dem Saatkauf fehlen Jahreszeit und Wachsdauer: [HOF-02](hof/BERICHT.md#hof-02--vor-dem-kauf-steht-nirgends-wann-eine-saat-wächst-und-wie-lange), dazu [HOF-07](hof/BERICHT.md#hof-07--heddas-saat-der-jahreszeit-ist-vor-dem-finale-oft-nicht-säbar)
- Das Finale verlangt zwei Stoff ohne Vorwarnung: [GES-04](gesamt/BERICHT.md#ges-04--vor-dem-finale-steht-unangekündigt-eine-hürde-aus-zwei-stoff), [SP1-19](spiel-1/BERICHT.md#sp1-19--das-finale-verlangt-zwei-stoff-und-sagt-nicht-woher), [GESCH-11](geschichte/BERICHT.md#gesch-11--beim-ballon-reichen-zwei-stoff-nicht-wenn-jede-einen-trägt)
- 24 Pflanzen lassen sich nur verkaufen: [HOF-09](hof/BERICHT.md#hof-09--die-24-neuen-pflanzen-kann-man-nur-verkaufen), [GES-07](gesamt/BERICHT.md#ges-07--24-von-40-pflanzen-kann-man-nur-verkaufen)
- Tiere, Tröge und Obstbäume lassen sich nicht retten oder zurücknehmen: [HOF-04](hof/BERICHT.md#hof-04--ein-versetzter-trog-lässt-seine-tiere-für-immer-hungern), [HOF-05](hof/BERICHT.md#hof-05--abgebaute-tröge-fässer-und-bienenstöcke-verlieren-still-ihren-inhalt), [HOF-06](hof/BERICHT.md#hof-06--ein-gesetzter-obstbaum-lässt-sich-nie-wieder-entfernen)
- Ein gekauftes Tier lässt sich ohne Vorwissen nicht einsetzen, Glimmerwesen erklärt niemand: [SP2-05](spiel-2/BERICHT.md#sp2-05--ein-gekauftes-tier-lässt-sich-ohne-vorwissen-nicht-einsetzen), [SP2-07](spiel-2/BERICHT.md#sp2-07--von-den-glimmerwesen-erfährt-man-nur-im-startmenü)
- Nach acht Uhr morgens ist der Hof versorgt, ins Bett geht es erst um 18 Uhr: [SP2-08](spiel-2/BERICHT.md#sp2-08--ab-acht-uhr-morgens-gibt-es-nichts-mehr-zu-tun-ins-bett-geht-es-erst-um-18-uhr)

### 7 · Bild und Leistung

- Das Bild steht beim Betreten eines Gebiets gut eine halbe Sekunde: [BILD-02](bild-ton/BERICHT.md#bild-02-beim-betreten-eines-gebiets-steht-das-bild-mehrmals-gut-eine-halbe-sekunde)
- Kein Wasser unter Wasser, schwarzes Bild bei Größenänderung, Strichzeichnung bei Regen: [BILD-04](bild-ton/BERICHT.md#bild-04-unter-wasser-ist-kein-wasser-zu-sehen), [BILD-05](bild-ton/BERICHT.md#bild-05-beim-ändern-der-fenstergröße-wird-die-welt-schwarz), [BILD-06](bild-ton/BERICHT.md#bild-06-bei-regen-gewitter-und-schnee-wird-die-ferne-zur-strichzeichnung)
- Bewohner rucken, die andere Figur füllt in engen Räumen das Bild: [BILD-07](bild-ton/BERICHT.md#bild-07-bewohner-gesten-und-der-blick-der-partnerin-rucken-mit-20-schritten-je-sekunde), [SP1-18](spiel-1/BERICHT.md#sp1-18--in-engen-räumen-füllt-die-andere-figur-das-ganze-bild)

## Von der Leitung nachgeprüft

| Befund | Ergebnis |
| --- | --- |
| [NETZ-01](netz/BERICHT.md#netz-01--über-zwei-internetanschlüsse-verfällt-der-antwortcode-nach-rund-15-sekunden) | am Code bestätigt: `net/peer.js:153-154` beendet beim Gast jeden Versuch mit `failed`, die eigene Wartefrist greift nicht mehr. Skript und Ausgaben der Nachstellung sind schlüssig. An zwei echten Anschlüssen ungeprüft |
| [HOF-01](hof/BERICHT.md#hof-01--der-wanderstab-ist-eine-unbegrenzte-geldquelle) | bestätigt: ein Stamm für 8 Münzen, sechs Planken an der Werkbank, zwei Stäbe zu je 20 (`content/recipes.js`, `content/creatures.js`) |
| [GESCH-06](geschichte/BERICHT.md#gesch-06--aufsteigen-im-finale-verweist-auf-die-hofprobe-im-startmenü) | bestätigt: allgemeiner Text für `locked` in `ui/hud.js:136` |
| [GESCH-15](geschichte/BERICHT.md#gesch-15--unter-verlauf-und-wo-waren-wir-steht-das-wort-null) | bestätigt: `replaceChildren` erhält `null`, solange der Abspann nicht gelaufen ist (`ui/journal.js`) |
| [SP1-26](spiel-1/BERICHT.md#sp1-26--das-herz-der-krone-ist-ein-holzklotz-den-man-abbauen-kann-und-der-wegweiser-zeigt-daneben) | offene Frage geklärt, keine Blockade: Der Faden leuchtet 2,5 Blöcke weit (`content/thread.js`). Fehlt der oberste Stamm am Herz, reicht ein Treffer auf den Stamm darunter, und ein neu gesetzter Block hilft immer. Am Code gelesen, nicht gespielt |
| [NETZ-02](netz/BERICHT.md#netz-02--wechselt-die-gastgeberin-den-tab-friert-die-welt-des-gasts-ohne-hinweis-ein) | am Code bestätigt: Die Uhr der Gastgeberin läuft nur in der Bildschleife (`play.js:1213`), im verdeckten Tab steht sie. Der Verbindungstakt läuft getrennt davon weiter |
| [SPEI-01](speicher/BERICHT.md#spei-01--trennt-der-browser-die-datenbank-sichert-das-gerät-bis-zum-neuladen-nichts-mehr-und-die-weltliste-verschwindet) | am Code bestätigt: Nach `onclose` lehnt `save/db.js` jede Transaktion ab, `session.js` öffnet nur bei einem Fassungswechsel neu |
| [BED-01](bedienung/BERICHT.md#bed-01--nach-dem-drehen-des-ipads-liegen-abbauen-setzen-springen-und-menü-außerhalb-des-bildes) | am Code bestätigt: `onViewport` in `wm.js` verschiebt Fenster, ändert aber Breite und Höhe nicht |
| [BED-02](bedienung/BERICHT.md#bed-02--am-computer-gehen-klicks-in-tafeln-verloren-während-die-andere-läuft-oder-baut) | am Code bestätigt: Das offene Tagebuch wird alle zehn Bilder mit `replaceChildren` neu gebaut (`play.js:1349`, `ui/journal.js:797`) |
| [BED-05](bedienung/BERICHT.md#bed-05--testwelt-im-baumeister-wirft-ungesicherte-änderungen-ohne-warnung-weg) | am Code bestätigt: `testWorld()` fragt nicht nach ungesicherten Änderungen |
| [WELT-01](welt/BERICHT.md#welt-01--wer-vom-steg-im-spiegelsee-oder-vom-bohlenweg-im-moor-fällt-kommt-nicht-mehr-heraus) | am Code bestätigt: `sim/movement.js` kennt kein Wasser. Die Absturzstellen selbst sind nur vom Prüfer nachgestellt |
| [WELT-03](welt/BERICHT.md#welt-03--wächterkämpfe-sind-nach-zwei-klicks-vorbei-ohne-gegenwehr) | bestätigt: `hits: 2` in vier Kapiteln, `hits: 4` im Finale, keine Gegenwehr in `sim/encounters.js` |
| [GESCH-02](geschichte/BERICHT.md#gesch-02--auflösung-und-wegweiser-am-ende-jedes-kapitels-erscheinen-nicht-auf-dem-spielbildschirm) | bestätigt für die Gaben: Nur der Formstab löst eine Meldung aus (`play.js:308`) |
| [GESCH-04](geschichte/BERICHT.md#gesch-04--nach-dem-ersten-auftrag-sagt-jede-person-für-immer-denselben-satz) | am Code bestätigt: Nach dem Auftrag kommt an normalen Tagen immer `quest.done` (`sim/village.js:363`) |
| [BILD-01](bild-ton/BERICHT.md#bild-01-nach-einer-unterbrechung-bleibt-der-ton-stumm-bis-die-welt-neu-geöffnet-wird) | am Code bestätigt: `wake()` läuft nur einmal, danach setzt nichts den Tonkontext fort |
| [BILD-02](bild-ton/BERICHT.md#bild-02-beim-betreten-eines-gebiets-steht-das-bild-mehrmals-gut-eine-halbe-sekunde) | am Code bestätigt: `bufferOf` rechnet neue Töne sofort im Hauptfaden. Die Dauer ist nur vom Prüfer gemessen |
| [SP1-22](spiel-1/BERICHT.md#sp1-22--ballonfahrt-und-lichtstrom-die-beiden-höhepunkte-des-finales-sieht-man-nicht) | am Code bestätigt: Der Abspann öffnet mit Beginn des Schritts (`play.js:1346`) |
| [SP2-05](spiel-2/BERICHT.md#sp2-05--ein-gekauftes-tier-lässt-sich-ohne-vorwissen-nicht-einsetzen) | am Code bestätigt: Ein Tier lässt sich nur am Trog einsetzen, auf Gras heißt „Benutzen“ immer Hacken (`hof.js:114-122`) |

Die übrigen hohen Befunde hat die Leitung nicht einzeln nachgeprüft. Für sie gilt die Belegstufe aus dem Bereichsbericht. Bei der Gegenprüfung des Korrekturplans wurden alle bis dahin vorliegenden hohen Befunde noch einmal mit ihrer Lösung verglichen.

## Nicht geprüft

- echtes iPad mit Safari, zwei getrennte Internetanschlüsse, Klangeindruck nach Gehör (alle Läufe waren stumm)
- das Urteil echter Spielerinnen (1K im Spielplan)

## Alle Befunde

Erzeugt aus den Bereichsberichten mit `python3 plan/glimmertal/berichte/review/2026-12-22/register.py`. Das Programm prüft auch alle Verweise.

<!-- register -->
### kritisch (1)

| Befund | Aussage |
| --- | --- |
| [NETZ-01](netz/BERICHT.md#netz-01--über-zwei-internetanschlüsse-verfällt-der-antwortcode-nach-rund-15-sekunden) | Über zwei Internetanschlüsse verfällt der Antwortcode nach rund 15 Sekunden |

### hoch (45)

| Befund | Aussage |
| --- | --- |
| [NETZ-02](netz/BERICHT.md#netz-02--wechselt-die-gastgeberin-den-tab-friert-die-welt-des-gasts-ohne-hinweis-ein) | Wechselt die Gastgeberin den Tab, friert die Welt des Gasts ohne Hinweis ein |
| [NETZ-03](netz/BERICHT.md#netz-03--gemeinsam-sichern-meldet-verschiedene-stände-wenn-der-gast-dabei-weiterarbeitet) | „Gemeinsam sichern“ meldet verschiedene Stände, wenn der Gast dabei weiterarbeitet |
| [SPEI-01](speicher/BERICHT.md#spei-01--trennt-der-browser-die-datenbank-sichert-das-gerät-bis-zum-neuladen-nichts-mehr-und-die-weltliste-verschwindet) | Trennt der Browser die Datenbank, sichert das Gerät bis zum Neuladen nichts mehr und die Weltliste verschwindet |
| [SPEI-02](speicher/BERICHT.md#spei-02--glimmertal-bittet-nie-um-dauerhaften-speicher-safari-kann-die-welten-nach-einer-spielpause-löschen) | Glimmertal bittet nie um dauerhaften Speicher, Safari kann die Welten nach einer Spielpause löschen |
| [SPEI-03](speicher/BERICHT.md#spei-03--auf-beiden-geräten-gesichert-stimmt-nicht-wenn-ein-gerät-keinen-dauerhaften-speicher-hat) | „Auf beiden Geräten gesichert“ stimmt nicht, wenn ein Gerät keinen dauerhaften Speicher hat |
| [HOF-01](hof/BERICHT.md#hof-01--der-wanderstab-ist-eine-unbegrenzte-geldquelle) | Der Wanderstab ist eine unbegrenzte Geldquelle |
| [HOF-02](hof/BERICHT.md#hof-02--vor-dem-kauf-steht-nirgends-wann-eine-saat-wächst-und-wie-lange) | Vor dem Kauf steht nirgends, wann eine Saat wächst und wie lange |
| [GESCH-01](geschichte/BERICHT.md#gesch-01--die-hauptgeschichte-erzählt-ihren-eigenen-roten-faden-nicht) | Die Hauptgeschichte erzählt ihren eigenen roten Faden nicht |
| [GESCH-02](geschichte/BERICHT.md#gesch-02--auflösung-und-wegweiser-am-ende-jedes-kapitels-erscheinen-nicht-auf-dem-spielbildschirm) | Auflösung und Wegweiser am Ende jedes Kapitels erscheinen nicht auf dem Spielbildschirm |
| [GESCH-03](geschichte/BERICHT.md#gesch-03--nirgends-steht-dass-man-im-tagebuch-zustimmt-und-die-partnerin-erfährt-nicht-dass-man-wartet) | Nirgends steht, dass man im Tagebuch zustimmt, und die Partnerin erfährt nicht, dass man wartet |
| [GESCH-04](geschichte/BERICHT.md#gesch-04--nach-dem-ersten-auftrag-sagt-jede-person-für-immer-denselben-satz) | Nach dem ersten Auftrag sagt jede Person für immer denselben Satz |
| [GESCH-05](geschichte/BERICHT.md#gesch-05--die-kapitel-sind-anweisungen-ohne-figuren-und-das-dorf-bemerkt-sie-nicht) | Die Kapitel sind Anweisungen ohne Figuren, und das Dorf bemerkt sie nicht |
| [GESCH-06](geschichte/BERICHT.md#gesch-06--aufsteigen-im-finale-verweist-auf-die-hofprobe-im-startmenü) | „Aufsteigen“ im Finale verweist auf die Hofprobe im Startmenü |
| [GESCH-07](geschichte/BERICHT.md#gesch-07--die-rätsel-brauchen-zwei-figuren-aber-keine-zusammenarbeit) | Die Rätsel brauchen zwei Figuren, aber keine Zusammenarbeit |
| [WELT-01](welt/BERICHT.md#welt-01--wer-vom-steg-im-spiegelsee-oder-vom-bohlenweg-im-moor-fällt-kommt-nicht-mehr-heraus) | Wer vom Steg im Spiegelsee oder vom Bohlenweg im Moor fällt, kommt nicht mehr heraus |
| [WELT-02](welt/BERICHT.md#welt-02--die-14-inschriften-lassen-sich-in-keiner-welt-vollständig-finden) | Die 14 Inschriften lassen sich in keiner Welt vollständig finden |
| [WELT-03](welt/BERICHT.md#welt-03--wächterkämpfe-sind-nach-zwei-klicks-vorbei-ohne-gegenwehr) | Wächterkämpfe sind nach zwei Klicks vorbei, ohne Gegenwehr |
| [BILD-01](bild-ton/BERICHT.md#bild-01-nach-einer-unterbrechung-bleibt-der-ton-stumm-bis-die-welt-neu-geöffnet-wird) | Nach einer Unterbrechung bleibt der Ton stumm, bis die Welt neu geöffnet wird |
| [BILD-02](bild-ton/BERICHT.md#bild-02-beim-betreten-eines-gebiets-steht-das-bild-mehrmals-gut-eine-halbe-sekunde) | Beim Betreten eines Gebiets steht das Bild mehrmals gut eine halbe Sekunde |
| [BED-01](bedienung/BERICHT.md#bed-01--nach-dem-drehen-des-ipads-liegen-abbauen-setzen-springen-und-menü-außerhalb-des-bildes) | Nach dem Drehen des iPads liegen Abbauen, Setzen, Springen und Menü außerhalb des Bildes |
| [BED-02](bedienung/BERICHT.md#bed-02--am-computer-gehen-klicks-in-tafeln-verloren-während-die-andere-läuft-oder-baut) | Am Computer gehen Klicks in Tafeln verloren, während die andere läuft oder baut |
| [BED-03](bedienung/BERICHT.md#bed-03--das-spiel-erklärt-seine-steuerung-nirgends) | Das Spiel erklärt seine Steuerung nirgends |
| [BED-04](bedienung/BERICHT.md#bed-04--niemand-sagt-dass-die-geschichte-nur-über-einen-knopf-im-tagebuch-weitergeht) | Niemand sagt, dass die Geschichte nur über einen Knopf im Tagebuch weitergeht |
| [BED-05](bedienung/BERICHT.md#bed-05--testwelt-im-baumeister-wirft-ungesicherte-änderungen-ohne-warnung-weg) | „Testwelt“ im Baumeister wirft ungesicherte Änderungen ohne Warnung weg |
| [GES-01](gesamt/BERICHT.md#ges-01--die-rätsel-sind-knöpfe-im-tagebuch-nicht-aufgaben-in-der-welt) | Die Rätsel sind Knöpfe im Tagebuch, nicht Aufgaben in der Welt |
| [GES-02](gesamt/BERICHT.md#ges-02--die-geschichte-ist-in-etwa-einer-stunde-vorbei-und-erzählt-fast-nichts) | Die Geschichte ist in etwa einer Stunde vorbei und erzählt fast nichts |
| [GES-10](gesamt/BERICHT.md#ges-10--das-spiel-erklärt-seine-steuerung-nirgends) | Das Spiel erklärt seine Steuerung nirgends |
| [SP1-01](spiel-1/BERICHT.md#sp1-01--das-spiel-erklärt-nirgends-wie-man-es-bedient) | Das Spiel erklärt nirgends, wie man es bedient |
| [SP1-02](spiel-1/BERICHT.md#sp1-02--in-der-geschichte-nennt-niemand-die-taste-für-den-glimmerfaden) | In der Geschichte nennt niemand die Taste für den Glimmerfaden |
| [SP1-03](spiel-1/BERICHT.md#sp1-03--wer-beim-wächter-zweimal-schlägt-liest-noch-nicht-so-weit--schau-morgen-wieder) | Wer beim Wächter zweimal schlägt, liest „Noch nicht so weit – schau morgen wieder.“ |
| [SP1-04](spiel-1/BERICHT.md#sp1-04--zu-weit-weg-obwohl-man-genau-richtig-steht-gemeint-ist-die-mitspielerin) | „Zu weit weg.“, obwohl man genau richtig steht (gemeint ist die Mitspielerin) |
| [SP1-05](spiel-1/BERICHT.md#sp1-05--der-prolog-wird-weggeklickt-nicht-erlebt) | Der Prolog wird weggeklickt, nicht erlebt |
| [SP1-06](spiel-1/BERICHT.md#sp1-06--bei-offenem-menü-läuft-die-figur-weiter-q-öffnet-tafeln-dahinter-und-esc-schließt-das-menü-nicht) | Bei offenem Menü läuft die Figur weiter, Q öffnet Tafeln dahinter, und Esc schließt das Menü nicht |
| [SP1-09](spiel-1/BERICHT.md#sp1-09--nehmt-die-hebel-in-der-welt-gibt-es-keinen-hebel-bedient-wird-im-tagebuch) | „Nehmt die Hebel“: In der Welt gibt es keinen Hebel, bedient wird im Tagebuch |
| [SP1-14](spiel-1/BERICHT.md#sp1-14--vier-kapitel-in-anderthalb-spieltagen-die-geschichte-ist-nach-zwanzig-minuten-fast-vorbei) | Vier Kapitel in anderthalb Spieltagen: Die Geschichte ist nach zwanzig Minuten fast vorbei |
| [SP1-15](spiel-1/BERICHT.md#sp1-15--die-leute-die-uns-losschicken-wissen-nichts-davon) | Die Leute, die uns losschicken, wissen nichts davon |
| [SP1-19](spiel-1/BERICHT.md#sp1-19--das-finale-verlangt-zwei-stoff-und-sagt-nicht-woher) | Das Finale verlangt zwei Stoff und sagt nicht, woher |
| [SP1-22](spiel-1/BERICHT.md#sp1-22--ballonfahrt-und-lichtstrom-die-beiden-höhepunkte-des-finales-sieht-man-nicht) | Ballonfahrt und Lichtstrom, die beiden Höhepunkte des Finales, sieht man nicht |
| [SP2-01](spiel-2/BERICHT.md#sp2-01--feste-kommen-ohne-ankündigung-und-bestehen-aus-einem-knopf) | Feste kommen ohne Ankündigung und bestehen aus einem Knopf |
| [SP2-02](spiel-2/BERICHT.md#sp2-02--das-beste-kommt-erst-nach-dem-abspann-und-ist-nach-neun-tagen-vorbei) | Das Beste kommt erst nach dem Abspann und ist nach neun Tagen vorbei |
| [SP2-03](spiel-2/BERICHT.md#sp2-03--die-höhle-neben-dem-hof-macht-den-garten-an-tag-3-überflüssig) | Die Höhle neben dem Hof macht den Garten an Tag 3 überflüssig |
| [SP2-04](spiel-2/BERICHT.md#sp2-04--friedlich-gespielt-ist-jeder-wächter-eine-frage-mit-zwei-knöpfen) | Friedlich gespielt ist jeder Wächter eine Frage mit zwei Knöpfen |
| [SP2-05](spiel-2/BERICHT.md#sp2-05--ein-gekauftes-tier-lässt-sich-ohne-vorwissen-nicht-einsetzen) | Ein gekauftes Tier lässt sich ohne Vorwissen nicht einsetzen |
| [SP2-06](spiel-2/BERICHT.md#sp2-06--ballonfahrt-und-lichtstrom-die-versprochenen-höhepunkte-sind-nicht-zu-sehen) | Ballonfahrt und Lichtstrom, die versprochenen Höhepunkte, sind nicht zu sehen |
| [SP2-07](spiel-2/BERICHT.md#sp2-07--von-den-glimmerwesen-erfährt-man-nur-im-startmenü) | Von den Glimmerwesen erfährt man nur im Startmenü |

### mittel (80)

| Befund | Aussage |
| --- | --- |
| [NETZ-04](netz/BERICHT.md#netz-04--ein-aussetzer-ab-sieben-sekunden-kostet-zwei-neue-codes-obwohl-sich-die-verbindung-selbst-erholt) | Ein Aussetzer ab sieben Sekunden kostet zwei neue Codes, obwohl sich die Verbindung selbst erholt |
| [NETZ-05](netz/BERICHT.md#netz-05--scheitert-der-aufbau-der-partie-bleibt-der-gast-ohne-ausweg-bei-spielstände-werden-abgeglichen) | Scheitert der Aufbau der Partie, bleibt der Gast ohne Ausweg bei „Spielstände werden abgeglichen“ |
| [NETZ-06](netz/BERICHT.md#netz-06--die-figur-des-gasts-reagiert-spürbar-später-als-die-der-gastgeberin) | Die Figur des Gasts reagiert spürbar später als die der Gastgeberin |
| [NETZ-07](netz/BERICHT.md#netz-07--fehlt-ein-weg-ins-internet-rät-die-lobby-endlos-zu-neuen-einladungen) | Fehlt ein Weg ins Internet, rät die Lobby endlos zu neuen Einladungen |
| [SPEI-04](speicher/BERICHT.md#spei-04--bei-vollem-speicher-verschwindet-die-fehleranzeige-sofort-wieder) | Bei vollem Speicher verschwindet die Fehleranzeige sofort wieder |
| [SPEI-05](speicher/BERICHT.md#spei-05--öffnet-ein-zweiter-tab-dieselbe-welt-sichert-der-spielende-tab-nie-wieder-der-rat-dazu-hilft-nicht) | Öffnet ein zweiter Tab dieselbe Welt, sichert der spielende Tab nie wieder, der Rat dazu hilft nicht |
| [SPEI-06](speicher/BERICHT.md#spei-06--eine-welt-aus-der-datei-zurückholen-heißt-erst-löschen-danach-können-die-figuren-dauerhaft-vertauscht-sein) | Eine Welt aus der Datei zurückholen heißt erst löschen, danach können die Figuren dauerhaft vertauscht sein |
| [SPEI-07](speicher/BERICHT.md#spei-07--scheitert-der-aufbau-der-partie-bleiben-beide-bei-spielstände-werden-abgeglichen-ohne-knopf-hängen) | Scheitert der Aufbau der Partie, bleiben beide bei „Spielstände werden abgeglichen“ ohne Knopf hängen |
| [SPEI-08](speicher/BERICHT.md#spei-08--bricht-das-netz-beim-update-ab-bleibt-eine-gemischte-fassung-liegen-und-glimmertal-startet-nicht) | Bricht das Netz beim Update ab, bleibt eine gemischte Fassung liegen und Glimmertal startet nicht |
| [SPEI-09](speicher/BERICHT.md#spei-09--eine-datei-aus-einer-neueren-fassung-gilt-als-beschädigt) | Eine Datei aus einer neueren Fassung gilt als „beschädigt“ |
| [HOF-03](hof/BERICHT.md#hof-03--beliebig-viele-bienenstöcke-leben-von-denselben-drei-blumen) | Beliebig viele Bienenstöcke leben von denselben drei Blumen |
| [HOF-04](hof/BERICHT.md#hof-04--ein-versetzter-trog-lässt-seine-tiere-für-immer-hungern) | Ein versetzter Trog lässt seine Tiere für immer hungern |
| [HOF-05](hof/BERICHT.md#hof-05--abgebaute-tröge-fässer-und-bienenstöcke-verlieren-still-ihren-inhalt) | Abgebaute Tröge, Fässer und Bienenstöcke verlieren still ihren Inhalt |
| [HOF-06](hof/BERICHT.md#hof-06--ein-gesetzter-obstbaum-lässt-sich-nie-wieder-entfernen) | Ein gesetzter Obstbaum lässt sich nie wieder entfernen |
| [HOF-07](hof/BERICHT.md#hof-07--heddas-saat-der-jahreszeit-ist-vor-dem-finale-oft-nicht-säbar) | Heddas „Saat der Jahreszeit“ ist vor dem Finale oft nicht säbar |
| [HOF-08](hof/BERICHT.md#hof-08--die-eisenhacke-kann-nichts-was-die-kupferhacke-nicht-kann) | Die Eisenhacke kann nichts, was die Kupferhacke nicht kann |
| [HOF-09](hof/BERICHT.md#hof-09--die-24-neuen-pflanzen-kann-man-nur-verkaufen) | Die 24 neuen Pflanzen kann man nur verkaufen |
| [GESCH-08](geschichte/BERICHT.md#gesch-08--wächter-fallen-nach-zwei-treffern-und-wehren-sich-nicht) | Wächter fallen nach zwei Treffern und wehren sich nicht |
| [GESCH-09](geschichte/BERICHT.md#gesch-09--eine-falsche-rätselantwort-bleibt-ohne-reaktion) | Eine falsche Rätselantwort bleibt ohne Reaktion |
| [GESCH-10](geschichte/BERICHT.md#gesch-10--mehrere-ablehnungen-im-tagebuch-nennen-den-falschen-grund) | Mehrere Ablehnungen im Tagebuch nennen den falschen Grund |
| [GESCH-11](geschichte/BERICHT.md#gesch-11--beim-ballon-reichen-zwei-stoff-nicht-wenn-jede-einen-trägt) | Beim Ballon reichen zwei Stoff nicht, wenn jede einen trägt |
| [GESCH-12](geschichte/BERICHT.md#gesch-12--die-festtermine-erfährt-man-nirgends) | Die Festtermine erfährt man nirgends |
| [GESCH-13](geschichte/BERICHT.md#gesch-13--das-folgejahr-verlangt-zwölf-nebengeschichten-ohne-übersicht) | Das Folgejahr verlangt zwölf Nebengeschichten ohne Übersicht |
| [GESCH-14](geschichte/BERICHT.md#gesch-14--drei-kapitel-sagen-nicht-wo-sie-beginnen) | Drei Kapitel sagen nicht, wo sie beginnen |
| [GESCH-15](geschichte/BERICHT.md#gesch-15--unter-verlauf-und-wo-waren-wir-steht-das-wort-null) | Unter „Verlauf“ und „Wo waren wir?“ steht das Wort „null“ |
| [GESCH-16](geschichte/BERICHT.md#gesch-16--der-festsatz-steht-noch-wochen-später-im-gespräch) | Der Festsatz steht noch Wochen später im Gespräch |
| [GESCH-17](geschichte/BERICHT.md#gesch-17--versprochene-dinge-im-dorf-erscheinen-nie) | Versprochene Dinge im Dorf erscheinen nie |
| [GESCH-18](geschichte/BERICHT.md#gesch-18--branniks-glimmererz-lässt-sich-ihm-nicht-geben) | Branniks Glimmererz lässt sich ihm nicht geben |
| [GESCH-19](geschichte/BERICHT.md#gesch-19--die-inschrift-über-die-schatten-widerspricht-dem-spiel) | Die Inschrift über die Schatten widerspricht dem Spiel |
| [GESCH-20](geschichte/BERICHT.md#gesch-20--in-der-ersten-nacht-findet-morgens-um-sechs-statt) | „In der ersten Nacht“ findet morgens um sechs statt |
| [WELT-04](welt/BERICHT.md#welt-04--in-jeder-fünften-welt-hängt-ein-hügel-frei-über-dem-spiegelsee) | In jeder fünften Welt hängt ein Hügel frei über dem Spiegelsee |
| [WELT-05](welt/BERICHT.md#welt-05--kämpfe-gegen-wesen-sind-mit-bloßen-händen-so-leicht-wie-mit-jeder-waffe) | Kämpfe gegen Wesen sind mit bloßen Händen so leicht wie mit jeder Waffe |
| [WELT-06](welt/BERICHT.md#welt-06--schatten-schweben-in-die-wand-beleuchteter-häuser-und-verletzen-durch-sie-hindurch) | Schatten schweben in die Wand beleuchteter Häuser und verletzen durch sie hindurch |
| [WELT-07](welt/BERICHT.md#welt-07--fällt-eine-auf-den-himmelsinseln-sind-beide-getrennt-und-der-ballon-fährt-nicht) | Fällt eine auf den Himmelsinseln, sind beide getrennt, und der Ballon fährt nicht |
| [WELT-08](welt/BERICHT.md#welt-08--die-wildnis-ist-nach-einer-runde-ausgeschöpft) | Die Wildnis ist nach einer Runde ausgeschöpft |
| [BILD-03](bild-ton/BERICHT.md#bild-03-nach-einem-grafikverlust-ohne-rückkehr-bleibt-das-bild-leer-ohne-hinweis-und-fotos-gehen-nicht-mehr) | Nach einem Grafikverlust ohne Rückkehr bleibt das Bild leer, ohne Hinweis, und Fotos gehen nicht mehr |
| [BILD-04](bild-ton/BERICHT.md#bild-04-unter-wasser-ist-kein-wasser-zu-sehen) | Unter Wasser ist kein Wasser zu sehen |
| [BILD-05](bild-ton/BERICHT.md#bild-05-beim-ändern-der-fenstergröße-wird-die-welt-schwarz) | Beim Ändern der Fenstergröße wird die Welt schwarz |
| [BILD-06](bild-ton/BERICHT.md#bild-06-bei-regen-gewitter-und-schnee-wird-die-ferne-zur-strichzeichnung) | Bei Regen, Gewitter und Schnee wird die Ferne zur Strichzeichnung |
| [BILD-07](bild-ton/BERICHT.md#bild-07-bewohner-gesten-und-der-blick-der-partnerin-rucken-mit-20-schritten-je-sekunde) | Bewohner, Gesten und der Blick der Partnerin rucken mit 20 Schritten je Sekunde |
| [BILD-08](bild-ton/BERICHT.md#bild-08-der-musikspeicher-wächst-solange-die-welt-offen-ist) | Der Musikspeicher wächst, solange die Welt offen ist |
| [BED-06](bedienung/BERICHT.md#bed-06--das-spielmenü-ist-nur-halb-offen-esc-schließt-es-nicht-und-die-figur-läuft-weiter) | Das Spielmenü ist nur halb offen: Esc schließt es nicht, und die Figur läuft weiter |
| [BED-07](bedienung/BERICHT.md#bed-07--die-morgenkarte-verschwindet-beim-laufen-sofort-und-ein-klick-darauf-baut-das-haus-ab) | Die Morgenkarte verschwindet beim Laufen sofort, und ein Klick darauf baut das Haus ab |
| [BED-08](bedienung/BERICHT.md#bed-08--sichert-die-andere-schließen-sich-bei-der-gastgeberin-figuren-editor-und-tafeln) | Sichert die andere, schließen sich bei der Gastgeberin Figuren-Editor und Tafeln |
| [BED-09](bedienung/BERICHT.md#bed-09--auf-dem-handy-im-querformat-ist-das-spiel-nicht-bedienbar) | Auf dem Handy im Querformat ist das Spiel nicht bedienbar |
| [BED-10](bedienung/BERICHT.md#bed-10--fotos-lassen-sich-am-ipad-nicht-aufnehmen) | Fotos lassen sich am iPad nicht aufnehmen |
| [BED-11](bedienung/BERICHT.md#bed-11--die-karte-nennt-himmelsrichtungen-das-spielbild-kennt-keine) | Die Karte nennt Himmelsrichtungen, das Spielbild kennt keine |
| [BED-12](bedienung/BERICHT.md#bed-12--73-rezepte-an-der-werkbank-ohne-suche-und-ohne-jetzt-herstellbar) | 73 Rezepte an der Werkbank ohne Suche und ohne „jetzt herstellbar“ |
| [GES-03](gesamt/BERICHT.md#ges-03--wächter-wehren-sich-nicht-und-fallen-nach-zwei-klicks) | Wächter wehren sich nicht und fallen nach zwei Klicks |
| [GES-04](gesamt/BERICHT.md#ges-04--vor-dem-finale-steht-unangekündigt-eine-hürde-aus-zwei-stoff) | Vor dem Finale steht unangekündigt eine Hürde aus zwei Stoff |
| [GES-05](gesamt/BERICHT.md#ges-05--nach-dem-auftrag-beantwortet-jede-person-jedes-gespräch-mit-demselben-satz) | Nach dem Auftrag beantwortet jede Person jedes Gespräch mit demselben Satz |
| [GES-06](gesamt/BERICHT.md#ges-06--wählen-beide-dieselbe-falsche-antwort-schweigt-das-spiel) | Wählen beide dieselbe falsche Antwort, schweigt das Spiel |
| [GES-07](gesamt/BERICHT.md#ges-07--24-von-40-pflanzen-kann-man-nur-verkaufen) | 24 von 40 Pflanzen kann man nur verkaufen |
| [GES-08](gesamt/BERICHT.md#ges-08--zwei-lücken-aus-dem-soll-ist-wurden-nie-entschieden) | Zwei Lücken aus dem Soll-Ist wurden nie entschieden |
| [GES-09](gesamt/BERICHT.md#ges-09--die-kleinere-sichtweite-auf-dem-handy-wurde-beauftragt-aber-nicht-gebaut) | Die kleinere Sichtweite auf dem Handy wurde beauftragt, aber nicht gebaut |
| [GES-11](gesamt/BERICHT.md#ges-11--wichtige-spielwege-hat-keine-prüfung-mit-echter-bedienung-gespielt) | Wichtige Spielwege hat keine Prüfung mit echter Bedienung gespielt |
| [SP1-07](spiel-1/BERICHT.md#sp1-07--die-mitspielerin-merkt-nicht-dass-die-andere-zugestimmt-hat) | Die Mitspielerin merkt nicht, dass die andere zugestimmt hat |
| [SP1-08](spiel-1/BERICHT.md#sp1-08--wächterkämpfe-zwei-klicks-keine-gegenwehr-und-der-text-gehört-zum-rätsel) | Wächterkämpfe: zwei Klicks, keine Gegenwehr, und der Text gehört zum Rätsel |
| [SP1-10](spiel-1/BERICHT.md#sp1-10--q-ins-leere-öffnet-immer-das-große-herstellen-fenster) | Q ins Leere öffnet immer das große Herstellen-Fenster |
| [SP1-11](spiel-1/BERICHT.md#sp1-11--neue-gaben-kommen-ohne-ein-wort-außer-dem-formstab) | Neue Gaben kommen ohne ein Wort (außer dem Formstab) |
| [SP1-16](spiel-1/BERICHT.md#sp1-16--reden-wiederholt-nur-den-satz-der-schon-dasteht) | „Reden“ wiederholt nur den Satz, der schon dasteht |
| [SP1-18](spiel-1/BERICHT.md#sp1-18--in-engen-räumen-füllt-die-andere-figur-das-ganze-bild) | In engen Räumen füllt die andere Figur das ganze Bild |
| [SP1-21](spiel-1/BERICHT.md#sp1-21--der-figuren-editor-wird-nie-angeboten) | Der Figuren-Editor wird nie angeboten |
| [SP1-23](spiel-1/BERICHT.md#sp1-23--dieser-kapitelschritt-ist-noch-gesperrt-wenn-nur-die-mitspielerin-fehlt) | „Dieser Kapitelschritt ist noch gesperrt“, wenn nur die Mitspielerin fehlt |
| [SP1-24](spiel-1/BERICHT.md#sp1-24--glimmererz-macht-den-hof-wirtschaftlich-überflüssig) | Glimmererz macht den Hof wirtschaftlich überflüssig |
| [SP1-25](spiel-1/BERICHT.md#sp1-25--das-blütenfest-feiert-an-einem-brunnen-den-es-auf-dem-platz-nicht-gibt) | Das Blütenfest feiert an einem Brunnen, den es auf dem Platz nicht gibt |
| [SP2-08](spiel-2/BERICHT.md#sp2-08--ab-acht-uhr-morgens-gibt-es-nichts-mehr-zu-tun-ins-bett-geht-es-erst-um-18-uhr) | Ab acht Uhr morgens gibt es nichts mehr zu tun, ins Bett geht es erst um 18 Uhr |
| [SP2-09](spiel-2/BERICHT.md#sp2-09--ein-leerer-trog-sieht-randvoll-aus) | Ein leerer Trog sieht randvoll aus |
| [SP2-10](spiel-2/BERICHT.md#sp2-10--rosweth-verkauft-saat-die-gerade-nicht-wächst-und-ihr-laden-wirkt-wie-eine-jahreszeitenliste) | Rosweth verkauft Saat, die gerade nicht wächst, und ihr Laden wirkt wie eine Jahreszeitenliste |
| [SP2-11](spiel-2/BERICHT.md#sp2-11--eine-eingeschaltete-gabe-verschluckt-alle-anderen-hinweise-auch-am-nächsten-tag) | Eine eingeschaltete Gabe verschluckt alle anderen Hinweise, auch am nächsten Tag |
| [SP2-12](spiel-2/BERICHT.md#sp2-12--reden-sagt-nichts-und-nach-zwei-wochen-kennt-man-jeden-satz) | „Reden“ sagt nichts, und nach zwei Wochen kennt man jeden Satz |
| [SP2-13](spiel-2/BERICHT.md#sp2-13--freundschaft-ist-nach-zwölf-tagen-am-ziel) | Freundschaft ist nach zwölf Tagen am Ziel |
| [SP2-14](spiel-2/BERICHT.md#sp2-14--was-die-eine-anstößt-erfährt-die-andere-nicht) | Was die eine anstößt, erfährt die andere nicht |
| [SP2-15](spiel-2/BERICHT.md#sp2-15--kein-wort-vor-dem-wechsel-der-jahreszeit-und-vor-zwei-uhr-nachts) | Kein Wort vor dem Wechsel der Jahreszeit und vor zwei Uhr nachts |
| [SP2-16](spiel-2/BERICHT.md#sp2-16--der-prolog-erzählt-was-man-nicht-sieht) | Der Prolog erzählt, was man nicht sieht |
| [SP2-17](spiel-2/BERICHT.md#sp2-17--das-spielmenü-schließt-nicht-mit-esc-und-dahinter-spielt-man-weiter) | Das Spielmenü schließt nicht mit Esc, und dahinter spielt man weiter |
| [SP2-18](spiel-2/BERICHT.md#sp2-18--versprochenes-erscheint-nie-in-der-welt) | Versprochenes erscheint nie in der Welt |
| [SP2-19](spiel-2/BERICHT.md#sp2-19--steuerung-und-gaben-erklärt-niemand) | Steuerung und Gaben erklärt niemand |
| [SPASS-01](spass/BERICHT.md#spass-01--gemeinsam-essen-wird-belohnt-aber-niemand-erfährt-es) | Gemeinsam essen wird belohnt, aber niemand erfährt es |
| [SPASS-02](spass/BERICHT.md#spass-02--ab-dem-herbst-wächst-das-geld-und-es-gibt-nichts-worauf-man-spart) | Ab dem Herbst wächst das Geld, und es gibt nichts, worauf man spart |

### niedrig (59)

| Befund | Aussage |
| --- | --- |
| [NETZ-08](netz/BERICHT.md#netz-08--trifft-beim-schreiben-eine-weitere-revision-ein-verwirft-der-speicher-den-verlauf-der-welt) | Trifft beim Schreiben eine weitere Revision ein, verwirft der Speicher den Verlauf der Welt |
| [NETZ-09](netz/BERICHT.md#netz-09--einladung-und-antwort-haben-verschiedene-fristen) | Einladung und Antwort haben verschiedene Fristen |
| [NETZ-10](netz/BERICHT.md#netz-10--der-gast-wird-aufgefordert-eine-einladung-zu-erstellen) | Der Gast wird aufgefordert, eine Einladung zu erstellen |
| [NETZ-11](netz/BERICHT.md#netz-11--absichtliches-verlassen-sieht-für-die-andere-wie-eine-störung-aus) | Absichtliches Verlassen sieht für die andere wie eine Störung aus |
| [NETZ-12](netz/BERICHT.md#netz-12--ab-dem-fünften-schnellen-wunsch-gehen-eingaben-des-gasts-still-verloren) | Ab dem fünften schnellen Wunsch gehen Eingaben des Gasts still verloren |
| [SPEI-10](speicher/BERICHT.md#spei-10--bei-zwei-verschiedenen-ständen-steht-zur-wahl-nur-eine-revisionsnummer) | Bei zwei verschiedenen Ständen steht zur Wahl nur eine Revisionsnummer |
| [SPEI-11](speicher/BERICHT.md#spei-11--ein-datensatz-mit-der-sammlung-__proto__-verändert-die-ganze-seite) | Ein Datensatz mit der Sammlung `__proto__` verändert die ganze Seite |
| [SPEI-12](speicher/BERICHT.md#spei-12--weltdateien-mit-unmöglichen-werten-werden-angenommen) | Weltdateien mit unmöglichen Werten werden angenommen |
| [SPEI-13](speicher/BERICHT.md#spei-13--entfernen-im-app-store-verspricht-das-löschen-der-daten-die-welten-bleiben-aber-liegen) | „Entfernen“ im App Store verspricht das Löschen der Daten, die Welten bleiben aber liegen |
| [SPEI-14](speicher/BERICHT.md#spei-14--die-löschfrage-verschweigt-dass-es-die-einzige-kopie-ist) | Die Löschfrage verschweigt, dass es die einzige Kopie ist |
| [HOF-10](hof/BERICHT.md#hof-10--die-stärke-eines-gerichts-erfährt-man-erst-nach-dem-essen) | Die Stärke eines Gerichts erfährt man erst nach dem Essen |
| [HOF-11](hof/BERICHT.md#hof-11--minzsaat-als-belohnung-bei-rosweth-ist-keine) | Minzsaat als Belohnung bei Rosweth ist keine |
| [HOF-12](hof/BERICHT.md#hof-12--ausgewachsene-bäume-nehmen-wasser-an-ohne-dass-es-wirkt) | Ausgewachsene Bäume nehmen Wasser an, ohne dass es wirkt |
| [HOF-13](hof/BERICHT.md#hof-13--zweimal-streicheln-genügt-für-immer) | Zweimal streicheln genügt für immer |
| [HOF-14](hof/BERICHT.md#hof-14--bauernbrot-ist-im-sommer-konkurrenzlos-einige-aufwendige-waren-lohnen-kaum) | Bauernbrot ist im Sommer konkurrenzlos, einige aufwendige Waren lohnen kaum |
| [HOF-15](hof/BERICHT.md#hof-15--kraft-begrenzt-den-tag-kaum) | Kraft begrenzt den Tag kaum |
| [GESCH-21](geschichte/BERICHT.md#gesch-21--verlauf-zeigt-alte-anweisungen-statt-einer-nacherzählung) | „Verlauf“ zeigt alte Anweisungen statt einer Nacherzählung |
| [GESCH-22](geschichte/BERICHT.md#gesch-22--das-tagebuch-nennt-die-partnerin-andere-figur) | Das Tagebuch nennt die Partnerin „Andere Figur“ |
| [GESCH-23](geschichte/BERICHT.md#gesch-23--jahresfeste-sprechen-jedes-jahr-vom-ersten-jahr) | Jahresfeste sprechen jedes Jahr vom ersten Jahr |
| [GESCH-24](geschichte/BERICHT.md#gesch-24--rosweth-zählt-zu-wenige-augen) | Rosweth zählt zu wenige Augen |
| [GESCH-25](geschichte/BERICHT.md#gesch-25--das-gestenrad-nennt-am-tablet-die-taste-esc) | Das Gestenrad nennt am Tablet die Taste Esc |
| [WELT-09](welt/BERICHT.md#welt-09--jede-vierte-höhle-läuft-gegen-die-unsichtbare-weltgrenze) | Jede vierte Höhle läuft gegen die unsichtbare Weltgrenze |
| [WELT-10](welt/BERICHT.md#welt-10--in-drei-von-zehn-welten-gibt-es-in-der-wildnis-löcher-ohne-rückweg) | In drei von zehn Welten gibt es in der Wildnis Löcher ohne Rückweg |
| [WELT-11](welt/BERICHT.md#welt-11--unter-vier-bildern-je-sekunde-bleibt-die-welt-der-gastgeberin-stehen) | Unter vier Bildern je Sekunde bleibt die Welt der Gastgeberin stehen |
| [BILD-09](bild-ton/BERICHT.md#bild-09-regen-ist-im-stollen-und-im-haus-so-laut-wie-draußen) | Regen ist im Stollen und im Haus so laut wie draußen |
| [BILD-10](bild-ton/BERICHT.md#bild-10-musik-spielt-in-der-pause-und-im-hintergrund-weiter) | Musik spielt in der Pause und im Hintergrund weiter |
| [BILD-11](bild-ton/BERICHT.md#bild-11-stirbt-der-netz-worker-fehlen-neue-teile-der-welt-dauerhaft) | Stirbt der Netz-Worker, fehlen neue Teile der Welt dauerhaft |
| [BILD-12](bild-ton/BERICHT.md#bild-12-figuren-brauchen-im-dorf-mehr-zeichenaufrufe-als-die-ganze-welt) | Figuren brauchen im Dorf mehr Zeichenaufrufe als die ganze Welt |
| [BILD-13](bild-ton/BERICHT.md#bild-13-nach-dem-wechsel-auf-einen-bildschirm-mit-anderer-pixeldichte-bleibt-das-bild-unscharf) | Nach dem Wechsel auf einen Bildschirm mit anderer Pixeldichte bleibt das Bild unscharf |
| [BILD-14](bild-ton/BERICHT.md#bild-14-am-weltrand-schweben-stücke-von-baumkronen) | Am Weltrand schweben Stücke von Baumkronen |
| [BILD-15](bild-ton/BERICHT.md#bild-15-gewitter-blitzt-aber-es-donnert-nicht) | Gewitter blitzt, aber es donnert nicht |
| [BED-13](bedienung/BERICHT.md#bed-13--im-dorfladen-geht-jeder-tipp-nur-für-ein-stück) | Im Dorfladen geht jeder Tipp nur für ein Stück |
| [BED-14](bedienung/BERICHT.md#bed-14--der-abspann-blättert-allein-weiter-und-lässt-sich-nicht-anhalten) | Der Abspann blättert allein weiter und lässt sich nicht anhalten |
| [BED-15](bedienung/BERICHT.md#bed-15--texte-nennen-am-tablet-tasten-die-es-dort-nicht-gibt) | Texte nennen am Tablet Tasten, die es dort nicht gibt |
| [BED-16](bedienung/BERICHT.md#bed-16--was-friedlich-bewirkt-und-ob-es-an-ist-steht-nicht-da) | Was „Friedlich“ bewirkt und ob es an ist, steht nicht da |
| [BED-17](bedienung/BERICHT.md#bed-17--tab-verlässt-offene-tafeln-und-wandert-ins-dock) | Tab verlässt offene Tafeln und wandert ins Dock |
| [BED-18](bedienung/BERICHT.md#bed-18--der-baumeister-ist-auf-dem-handy-zugestellt-und-am-tablet-ohne-hilfe) | Der Baumeister ist auf dem Handy zugestellt und am Tablet ohne Hilfe |
| [BED-19](bedienung/BERICHT.md#bed-19--kleinigkeiten) | Kleinigkeiten |
| [GES-12](gesamt/BERICHT.md#ges-12--das-tagebuch-kennt-die-namen-der-beiden-nicht-und-gibt-einen-falschen-hinweis) | Das Tagebuch kennt die Namen der beiden nicht und gibt einen falschen Hinweis |
| [GES-13](gesamt/BERICHT.md#ges-13--das-rezeptbuch-füllt-sich-kaum) | Das Rezeptbuch füllt sich kaum |
| [GES-14](gesamt/BERICHT.md#ges-14--der-prolog-erzählt-ereignisse-die-nicht-stattfinden) | Der Prolog erzählt Ereignisse, die nicht stattfinden |
| [GES-15](gesamt/BERICHT.md#ges-15--der-plan-stand-nennt-die-prüfhilfen-nicht) | Der Plan-Stand nennt die Prüfhilfen nicht |
| [SP1-12](spiel-1/BERICHT.md#sp1-12--am-weltrand-schweben-tannenspitzen-ohne-stamm) | Am Weltrand schweben Tannenspitzen ohne Stamm |
| [SP1-13](spiel-1/BERICHT.md#sp1-13--eine-gefallene-steht-im-bild-aufrecht) | Eine Gefallene steht im Bild aufrecht |
| [SP1-17](spiel-1/BERICHT.md#sp1-17--der-steinruf-antwortet-mit-sätzen-über-beete) | Der Steinruf antwortet mit Sätzen über Beete |
| [SP1-20](spiel-1/BERICHT.md#sp1-20--das-tagebuch-schreibt-du-und-andere-figur-obwohl-beide-namen-haben) | Das Tagebuch schreibt „Du“ und „Andere Figur“, obwohl beide Namen haben |
| [SP1-26](spiel-1/BERICHT.md#sp1-26--das-herz-der-krone-ist-ein-holzklotz-den-man-abbauen-kann-und-der-wegweiser-zeigt-daneben) | Das „Herz der Krone“ ist ein Holzklotz, den man abbauen kann, und der Wegweiser zeigt daneben |
| [SP1-27](spiel-1/BERICHT.md#sp1-27--stoff-gegen-salat-zwei-aufträge-zahlen-einen-bruchteil-ihres-einsatzes) | Stoff gegen Salat: zwei Aufträge zahlen einen Bruchteil ihres Einsatzes |
| [SP1-28](spiel-1/BERICHT.md#sp1-28--wesen-beißen-während-man-das-tagebuch-liest) | Wesen beißen, während man das Tagebuch liest |
| [SP2-20](spiel-2/BERICHT.md#sp2-20--da-steht-jemand-beim-flicken-des-ballons) | „Da steht jemand.“ beim Flicken des Ballons |
| [SP2-21](spiel-2/BERICHT.md#sp2-21--an-der-krone-verlangt-das-spiel-den-faden-am-tor) | An der Krone verlangt das Spiel den Faden „am Tor“ |
| [SP2-22](spiel-2/BERICHT.md#sp2-22--der-fuchs-schiebt-sich-zwischen-hand-und-beet) | Der Fuchs schiebt sich zwischen Hand und Beet |
| [SP2-23](spiel-2/BERICHT.md#sp2-23--kleidung-und-andenken-bekommt-man-ohne-es-zu-merken) | Kleidung und Andenken bekommt man, ohne es zu merken |
| [SP2-24](spiel-2/BERICHT.md#sp2-24--wie-voll-die-kanne-ist-sieht-man-nicht) | Wie voll die Kanne ist, sieht man nicht |
| [SP2-25](spiel-2/BERICHT.md#sp2-25--belohnungen-die-niemand-mehr-braucht) | Belohnungen, die niemand mehr braucht |
| [SP2-26](spiel-2/BERICHT.md#sp2-26--rosweth-bittet-um-erde-von-eurem-hof-dort-gibt-es-keine) | Rosweth bittet um Erde „von eurem Hof“, dort gibt es keine |
| [SP2-27](spiel-2/BERICHT.md#sp2-27--neu-im-dorf-brot-am-morgen-und-niemand-sagt-was-das-heißt) | „Neu im Dorf: Brot am Morgen“ und niemand sagt, was das heißt |
| [SP2-28](spiel-2/BERICHT.md#sp2-28--kleinigkeiten) | Kleinigkeiten |
| [SPASS-03](spass/BERICHT.md#spass-03--eure-steinhälften-leuchten-wenn-ihr-euch-nahe-seid-und-niemand-sagt-es-euch) | Eure Steinhälften leuchten, wenn ihr euch nahe seid, und niemand sagt es euch |
<!-- /register -->
