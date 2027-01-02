# Korrekturen für Glimmertal: Lösungen zum Review vom 22.12.2026

Stand 23.12.2026 · **124 Einträge lösen alle 185 Befunde.** Ausgearbeitet, noch nichts umgesetzt. · [Review mit allen Befunden](berichte/review/2026-12-22/BERICHT.md) · [Hauptplan](../glimmertal.md) · [Cutscene-Plan](cutscenes.md)

**Rat zur Reihenfolge.** Spielt bald einen Probeabend zusammen, in einer Wegwerfwelt: verbinden, Beet, Dorf, Hütte bauen, Altwald. Er zeigt mehr als jeder weitere Bericht. Eure echte Geschichte beginnt erst, wenn Prolog ([G6](#g6)), Rätsel ([G2](#g2)) und Finale ([G9](#g9)) stehen, denn das erste Mal gibt es nur einmal. Mehr dazu im [Fazit der Spaß-Prüfung](berichte/review/2026-12-22/spass/BERICHT.md#ehrliches-fazit). Ihre [acht kleinen Ideen](berichte/review/2026-12-22/spass/BERICHT.md#was-fehlt-ganz), etwa Hinsetzen oder Namen für Tiere, stehen dort und nicht in diesem Plan.

**Abhaken.** Ein Haken heißt: gebaut, geprüft und lokal committet. Dahinter kommen Datum und Commit, zum Beispiel `· 05.01.2027 · abc1234`. Eingerückte Kästchen sind Teilschritte. Zählerstand und Vollständigkeit zeigt vom Wurzelverzeichnis aus:

```sh
python3 plan/glimmertal/auftraege/korrekturen/zusammensetzen.py
```

## Überblick und Reihenfolge

| Stufe | Inhalt | Einträge | davon kritisch oder hoch | Umfang klein · mittel · groß |
|---|---|---|---|---|
| **1** | Verbinden, sichern, bedienen · ohne neues Protokoll · danach könnt ihr verlässlich zusammen spielen | 30 | 11 | 18 · 12 · 0 |
| **2** | Verstehen und flüssig spielen · ohne neues Protokoll | 52 | 8 | 38 · 12 · 2 |
| **3** | Hof, Welt und Kampf · neues Protokoll, Inhaltsstand 6, Generator 3 · erscheint gemeinsam mit Stufe 4 | 25 | 4 | 13 · 11 · 1 |
| **4** | Geschichte, Rätsel und Dorf · erscheint gemeinsam mit Stufe 3 · Szenen kommen aus dem Cutscene-Plan | 16 | 11 | 3 · 9 · 4 |
| **5** | Abnahme mit echter Bedienung | 1 | 0 | 0 · 0 · 1 |

Von oben nach unten arbeiten: Innerhalb und zwischen den Stufen steht jeder Eintrag hinter dem, was er braucht. Ohne spürbaren Verlust warten können [B22](#b22), [D8](#d8), [D9](#d9), [D10](#d10), [D12](#d12), [W12](#w12), [H9](#h9), [H12](#h12), [G19](#g19) und [W3](#w3). Der Buchstabe nennt das Gebiet: **N** Netz, **S** Speichern, **B** Bedienung, **G** Geschichte, **H** Hof, **W** Welt und Kampf, **D** Bild und Ton, **P** Plan und Prüfungen.

## Deine Entscheidungen

Jeder Eintrag beschreibt die empfohlene Möglichkeit. Alternativen und Begründung stehen beim Eintrag unter „Entscheidung“. Ohne andere Ansage gilt nichts als beschlossen.

- [x] **Entscheidung 1 · Vermittlungsserver** ([N6](#n6)): vorerst keiner, dafür klare Hinweise. Erst eine Probe mit euren zwei Anschlüssen zeigt, ob ihr einen braucht. Die Spaß-Prüfung stimmt zu, wenn ihr diese Probe einige Tage vor dem ersten Spielabend macht. · umgesetzt wie empfohlen, 24.12.2026 · 274d5420
- [x] **Entscheidung 2 · Handy im Querformat** ([B15](#b15)): nur um Hochformat bitten. Geändert, zuerst war das volle Querformat empfohlen: Die Spaß-Prüfung rät davon ab, weil ihr am Computer und iPad spielt. · umgesetzt wie empfohlen, 27.12.2026 · 3913670d
- [x] **Entscheidung 3 · Rätsel** ([G2](#g2)): alle vier Gegenden bekommen ein eigenes Rätsel zu zweit. · umgesetzt wie empfohlen, 01.01.2027 · da4f0a05
- [x] **Entscheidung 4 · Länge der Kapitel** ([G5](#g5)): Kapitel führen auch über Hof, Dorf und eine Nacht. Die Spaß-Prüfung stimmt nur zu, wenn die neue Gabe einen Wunsch erfüllt statt einer Übung (übernommen) und Entscheidung 15 dazukommt. · umgesetzt wie empfohlen, 01.01.2027 · d2b97444
- [x] **Entscheidung 5 · Wann der Glimmstein zerspringt** ([G6](#g6)): am ersten Abend. · umgesetzt wie empfohlen, 01.01.2027 · 210466cb
- [x] **Entscheidung 6 · Schatten** ([G16](#g16)): lassen sich mit dem Faden heimleuchten. · umgesetzt wie empfohlen, 31.12.2026 · 1fca3976
- [x] **Entscheidung 7 · Stoff für den Ballon** ([H2](#h2)): ein Stück geschenkt, eines selbst beschaffen. · umgesetzt wie empfohlen, 01.01.2027 · a137dd2e
- [x] **Entscheidung 8 · Rezepte verdienen** ([H5](#h5)): nur neue Gerichte und die fünf Glimmerrezepte. · umgesetzt wie empfohlen, 31.12.2026 · 54f65e73
- [x] **Entscheidung 9 · Aus dem Wasser kommen** ([W1](#w1)): mit „Springen“ auftauchen. · umgesetzt wie empfohlen, 31.12.2026 · 41314852
- [x] **Entscheidung 10 · Wächterkämpfe** ([W2](#w2)): Ausweichen und Rollentausch, etwa 15 bis 30 Sekunden. · umgesetzt wie empfohlen, 01.01.2027 · 66d582f7
- [x] **Entscheidung 11 · Wildnis** ([W8](#w8)): alle vier Tage ein neuer Fund, in neuen Welten mehr Ruinen. · umgesetzt wie empfohlen, 31.12.2026 · f10e0de9
- [x] **Entscheidung 12 · „Zum Hof zurück“** ([W9](#w9)): jederzeit kostenlos. · umgesetzt wie empfohlen, 31.12.2026 · 1148ca0b
- [x] **Entscheidung 13 · Vier Lücken aus dem Spielplan** ([P2](#p2)): Leuchtbaum bauen, Moorturm streichen, Baumeister für weitere Orte streichen. Bei den Entscheidungen mit Folgen wollte die Spaß-Prüfung eine kleine sofort, das ist übernommen: Ihr wählt, wo Jorins Linden stehen ([G22](#g22)). Die großen kommen nach den Cutscenes. · umgesetzt wie empfohlen, 01.01.2027 · 32344976
- [x] **Entscheidung 14 · Leere Nachmittage** ([H17](#h17)): Ausruhen bis zum nächsten Morgen schon ab 12 Uhr, wenn beide liegen. · umgesetzt wie empfohlen, 28.12.2026 · 630e76a4
- [x] **Entscheidung 15 · Nebengeschichten** ([G22](#g22)): sechs schon im ersten Jahr nach den Kapiteln, sechs nach dem Abspann, über drei Wochen verteilt. Laut Spaß-Prüfung der größte Gewinn im ganzen Plan. · umgesetzt wie empfohlen, 01.01.2027 · 252c286d
- [x] **Entscheidung 16 · Ziel ab dem Herbst** ([G25](#g25)): Wünsche am Rathaus und vier Vorhaben fürs Dorf, darunter ein Pavillon für 3.000 Münzen. · umgesetzt wie empfohlen, 01.01.2027 · 13b7c9f6

**Ohne Entscheidung gesetzt, aber spürbar.** Widersprich, wenn etwas davon nicht passt: Der Figuren-Editor öffnet beim ersten Betreten einer Welt ([B10](#b10)). Q ohne Ziel öffnet kein Herstellen mehr ([B9](#b9)). In engen Räumen wechselt die Ansicht von selbst ([D5](#d5)). Ein Wechsel auf der Leiste legt die Gabe ab ([B24](#b24)). Spätere Ballonfahrten starten erst, wenn beide zustimmen ([W7](#w7)). Musik schweigt in Pause und Hintergrund ([D1](#d1)). Handys starten mit kleinerer Sichtweite ([D8](#d8)). Große Honighöfe mit mehr als drei Stöcken brauchen mehr Blumen ([H9](#h9)). Der Baumeister sichert einen Entwurf beim Schließen von selbst ([B6](#b6)). Verlässt eine kurz das Spiel, hält die Welt für beide an ([N2](#n2)). Außerdem:

- **Geld:** Waffen lassen sich nicht mehr verkaufen, Glimmerbarren bringen 100 statt 150 Münzen, Eisenbarren 40 statt 55. Eisenerz braucht eine Kupferspitzhacke, Glimmererz eine Eisenspitzhacke ([H1](#h1)). Mehl und Bauernbrot bringen weniger ([H6](#h6)). Neue Welten enthalten weniger Glimmererz ([W4](#w4)).
- **Hof:** Abgebaute Tröge, Fässer und Bienenstöcke geben ihren Inhalt zurück, und Tiere ziehen zum nächsten Trog um ([H7](#h7)). Einmal Füttern legt fünf Futter in den Trog statt alles ([H18](#h18)). Glimmerhacke und Glimmerkanne gibt es erst durch die Geschichten von Brannik und Rosweth ([H5](#h5)).
- **Gefahr:** Wesen halten mehr aus, bloße Hände sind im Vergleich schwächer, freundliche Wesen kann man nicht mehr schlagen ([W5](#w5)). Auf dem Hof ([W6](#w6)) und am Ziel eines Kapitels ([W10](#w10)) lassen euch die Wesen in Ruhe. Der Knopf „Wächter treffen“ im Tagebuch entfällt ([W2](#w2)).
- **Geschichte und Dorf:** Kapitel beginnen und enden bei einer Person in Lindhain, und Brannik bekommt ein Stück Glimmererz ([G4](#g4)). „Reden“ geht je Person einmal am Tag und bringt dann einen anderen Satz ([G8](#g8)). Auf dem Marktplatz steht ein Brunnen ([G15](#g15)), und versprochene Dinge wie Heddas Bank erscheinen wirklich ([G14](#g14)). Der Lichterabend läuft von 17 bis 22 Uhr, und auf jedem Fest tragen beide etwas bei ([G21](#g21)). Reden und Schenken zählen je Person einmal pro Woche, dafür gibt es eine dritte Stufe der Freundschaft ([G23](#g23)). Friedlich gespielt beruhigt ihr jeden Wächter nach der richtigen Antwort noch gemeinsam ([G10](#g10)).

## Gemeinsame Regeln für die Umsetzung

- **Ausgangspunkt.** Die Vollversion mit Vollbild (1.0.1) ist auf `main`, die Zeilenangaben gelten für diesen Stand. Der Zweig `glimmer/cutscenes` ändert gerade dieselben Dateien, vor allem `play.js`, `session.js`, `audio/music.js`, `ui/journal.js` und `versions.js`. Die Umsetzung beginnt deshalb auf einem eigenen Zweig und nimmt die Cutscenes vor der Auslieferung auf. Danach verschieben sich Zeilen, die Funktionsnamen gelten weiter.
- **Zahlen in `versions.js` einmal heben.** Die Stufen 3 und 4 erscheinen zusammen mit Inhaltsstand 5 → 6, Generator 2 → 3 und der nächsten freien Protokollnummer. Auf `main` gilt 9, der Zweig `glimmer/cutscenes` trägt schon App 1.1 mit Protokoll 10. Erscheinen die Cutscenes zuerst, bekommen die Stufen 3 und 4 die 11, sonst teilen sich beide die 10. „Protokoll 9 → 10“ in den Einträgen meint immer diese eine gemeinsame Erhöhung. Beide müssen dann einmal zusammen aktualisieren. Die Stufen 1 und 2 brauchen keine neue Nummer.
- **Bestehende Welten bleiben spielbar, eigene Bauten bleiben stehen.** Vor jeder Auslieferung öffnen alle Musterwelten aus `tests/fixtures/saves/`.
- **Abgleich mit den Cutscenes.** Stimmen (A3) und Szenen (A1, A4, A5) stehen dort im Rohbau. [D1](#d1) und [D2](#d2) stellen deshalb auch `audio/voice.js` um. Die Sätze aus [G3](#g3) und die Antworten aus [G10](#g10) gehören jetzt in die Szenen, die gerade entstehen. [G21](#g21) ändert den Auslöser von S26 bis S29, [G22](#g22) zieht sechs Szenen aus S30 bis S41 vor das Finale. Vor S24 und S25 kommen [P2](#p2) und [G17](#g17).
- **Dieselben Stellen zusammen bauen:** [N3](#n3) mit [B8](#b8) · [S3](#s3) mit [B8](#b8) (nacheinander) · [H3](#h3) mit [B18](#b18) und [H15](#h15) · [H16](#h16) mit [H19](#h19) · [W2](#w2) mit [G10](#g10) · [G16](#g16) mit [W5](#w5), [W6](#w6) und [W10](#w10) und in der dort genannten Reihenfolge. [B1](#b1) kommt zuerst, [W2](#w2), [G2](#g2) und [H2](#h2) ersetzen später einzelne Sätze daraus.
- **Teilstücke, die früher gehen:** Von [P1](#p1) entstehen Maus, Touch und Codetausch schon mit Stufe 1.
- **Texte sind Entwürfe** und werden vor dem Einbau gegengelesen, vor allem die Dorfsätze in [G8](#g8).
- Entwürfe und Rechenproben liegen unter [korrekturen/proben](korrekturen/proben/).

**Außerhalb der Befunde aufgefallen:** `assets/js/os/idb.js` merkt sich eine getrennte Datenbank genauso wie Glimmertal in SPEI-01. Das betrifft andere Apps von fableOS, nicht die Welten.


## Stufe 1 · Verbinden, sichern, bedienen

*Ohne neues Protokoll · danach könnt ihr verlässlich zusammen spielen*

- [x] <a id="b11"></a>**B11 · Unter „Verlauf“ steht kein „null“ mehr** · 25.12.2026 · d2025002
  - **Behebt:** [GESCH-15](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-15--unter-verlauf-und-wo-waren-wir-steht-das-wort-null) (mittel)
  - **Lösung:** `ui/journal.js:797`: `body.replaceChildren(...[content].flat(2).filter(Boolean))`. Mit B2 übernimmt `patch` das Aussortieren. Die Zeile ist so klein, dass sie vorab einzeln kommen sollte.
  - **Dateien:** `ui/journal.js:797`
  - **Fertig, wenn:** Eine Browserprüfung öffnet „Verlauf“ vor und nach dem Abspann. Der Text der Seite enthält kein „null“.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="n1"></a>**N1 · Einladung und Antwort gelten je 15 Minuten, auch über zwei Internetanschlüsse** · 24.12.2026 · f92c05d2 (Geräteprobe offen)
  - **Behebt:** [NETZ-01](berichte/review/2026-12-22/netz/BERICHT.md#netz-01--über-zwei-internetanschlüsse-verfällt-der-antwortcode-nach-rund-15-sekunden), [NETZ-09](berichte/review/2026-12-22/netz/BERICHT.md#netz-09--einladung-und-antwort-haben-verschiedene-fristen) (kritisch)
  - **Lösung:** Der Ablauf mit zwei Codes bleibt. Neu ist ein Nachschub: Beide Geräte bieten ihrem Browser die Wege der Gegenseite alle fünf Sekunden neu an. So sucht er weiter, und der eigene Router bleibt offen. Alles passiert in `net/peer.js`, an den Codes ändert sich nichts.
    - **Fristen:** `TIMEOUTS` wird `{ gather: 3000, invite: 15 * 60000, wait: 15 * 60000, connect: 90000, lost: 3000, feed: 5000 }`. Den Wert `lost` ändert erst N4.
    - **Nachschub:** Neue Funktion `feed(at, sdp)`. Sie liest aus `sdp` alle Zeilen `a=candidate:` und `a=ice-ufrag:`. Alle `T.feed` ms ruft sie je Kandidat `pc.addIceCandidate({ candidate, sdpMid: '0', sdpMLineIndex: 0, usernameFragment })` auf und fängt Fehler still ab. In Runde `n` ist das erste Feld `candidate:<1000 + n>` und das vierte (Priorität) der alte Wert minus `n * 256`, mindestens 1. Beides ist nötig, denn unveränderte Kandidaten übergeht Chromium. Bei `connectionState === 'connected'` setzt eine Runde aus, der Zeitgeber läuft weiter.
    - **Aufrufe:** in `join()` nach `setRemoteDescription` mit der Einladung, in `acceptAnswer()` nach `setRemoteDescription` mit der Antwort. Der Zeitgeber liegt in `at.timers`, `teardown` räumt ihn also schon ab.
    - **`failed` ist kein Ende mehr:** Läuft der Nachschub, beendet `connectionState === 'failed'` vor dem Öffnen den Versuch nicht. Das tun nur noch `wait` beim Gast und `connect` bei der Gastgeberin. `'closed'` bleibt ein Ende.
    - **Frist anzeigen:** `peer.info` erhält `until` (Zeitpunkt des Ablaufs). Die Lobby zeigt unter dem eigenen Code „Gilt noch 14 Minuten.“, in der letzten Minute „Gilt noch weniger als eine Minute.“ Der Gast beginnt immer später als die Gastgeberin, seine Frist endet also nie vor ihrer.
    - **Langer Aufbau:** Steht die Lobby 15 s auf `connecting`, heißt der Status „Das dauert länger als sonst. Lasst Glimmertal auf beiden Geräten offen und sichtbar.“
    - **Geprüft:** als Entwurf im echten `peer.js`, eine Browserinstanz, beide Router nachgebildet. Chromium und Firefox verbanden nach 2, 20, 60, 120 und 300 s Wartezeit, jeweils in höchstens 0,1 s nach dem Einlösen. Das galt auch bei 10 s Haltezeit des Routers und nach 240 Runden mit je vier Kandidaten. Bei angehaltenen Zeitgebern des Gasts verbindet nur Chromium. Firefox gibt ohne laufenden Nachschub nach etwa 11 s endgültig auf (berichtigt am 25.12.2026). Ohne Nachschub scheitern beide nach 60 s, Firefox schon nach 20 s. Entwurf: `korrekturen/proben/netz-proben/patch.mjs`, Probe: `peer-probe.mjs` im selben Ordner.
    - **Nur an echten Anschlüssen zu belegen (0T):** Safari und iPad. Safari nutzt dieselbe WebRTC-Grundlage wie Chromium, der Nachschub trägt dort also vermutlich auch. Offen ist, ob das iPad die Verbindungswege behält, während jemand im Messenger ist. Offen ist auch, wie lange der Router der Gastgeberin ihre Adresse vor dem Einlösen behält. Strenge Router (symmetrisches NAT) löst dieser Eintrag nicht, siehe N6.
  - **Dateien:** `net/peer.js:28`, `net/peer.js:145`, `net/peer.js:189`, `net/peer.js:216`, `ui/lobby.js:98`, `ui/lobby.js:301`, `plan/glimmertal/technik.md:399`
  - **Fertig, wenn:** Das Router-Tor aus P1 besteht in Chromium und Firefox mit 5, 20, 90 und 300 s Wartezeit, ohne Nachschub ist es rot. Die Lobby zeigt auf beiden Seiten die Restzeit. `browser/0d-n.mjs` bleibt grün, es setzt `connect` und `wait` selbst. An echten Geräten: Computer und iPad an zwei Anschlüssen, Codes per Messenger, Einlösen nach 1, 5 und 10 Minuten, einmal je Gastgeberin. Beim Weg über den Messenger das iPad einmal wirklich verlassen und einmal „Teilen …“ benutzen.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="n9"></a>**N9 · Der Gast liest, was er selbst tun kann** · 24.12.2026 · 741a9a95
  - **Behebt:** [NETZ-10](berichte/review/2026-12-22/netz/BERICHT.md#netz-10--der-gast-wird-aufgefordert-eine-einladung-zu-erstellen) (niedrig)
  - **Lösung:** `failedError(step, role)` bekommt die Rolle aus `at.role`. Für den Gast lautet der Text: „Die Verbindung kam nicht zustande (Schritt: …). Bitte um eine neue Einladung und füge sie hier ein.“ Der Text der Gastgeberin bleibt. Der Knopf `data-act="new"` heißt beim Gast „Neuen Code einfügen“ und tut dasselbe wie heute: Feld leeren und markieren. Der Ersatztext in `failed()` der Lobby richtet sich ebenso nach der Rolle.
  - **Dateien:** `net/peer.js:46`, `net/peer.js:91`, `net/peer.js:167`, `ui/lobby.js:174`, `ui/lobby.js:229`
  - **Fertig, wenn:** Beim Gast steht in keiner Fehlermeldung „Erstelle eine neue Einladung“ und kein Knopf heißt „Neue Einladung“. `browser/0d-n.mjs:230` erwartet beim Gast noch „Neue Einladung“ und wird angepasst.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="n6"></a>**N6 · Klappt die Direktverbindung nicht, sagt die Lobby warum und was hilft** · 24.12.2026 · 274d5420 (Geräteprobe offen)
  - **Behebt:** [NETZ-07](berichte/review/2026-12-22/netz/BERICHT.md#netz-07--fehlt-ein-weg-ins-internet-rät-die-lobby-endlos-zu-neuen-einladungen) (mittel)
  - **Lösung:** Vorerst ohne Vermittlungsserver (TURN), dafür mit klaren Hinweisen. Ob ein Vermittler nötig ist, zeigt 0T.
    - **Weg ins Internet erkennen:** `hasWayOut(pc)` in `net/peer.js` sucht im eigenen Code einen Kandidaten `typ srflx` oder `typ relay` oder eine öffentliche IPv6-Adresse. `peer.info.reach` ist dann `'internet'`, sonst `'local'`. Ohne `iceServers` (lokale Prüfungen) bleibt es `null`.
    - **Warnung sofort:** Bei `'local'` steht unter dem Code: „Dieses Gerät hat keinen Weg ins Internet gefunden. So klappt es nur im selben WLAN. Prüfe die Verbindung oder schalte ein VPN aus.“ Der Code bleibt nutzbar.
    - **Ab dem zweiten Fehlschlag** in derselben Lobby ersetzt ein Rat die allgemeine Meldung: „Eure Anschlüsse lassen gerade keine direkte Verbindung zu. Das hilft oft: beide ins selbe WLAN, ein Gerät über den Hotspot des Handys, ein VPN ausschalten.“ Gezählt werden nur Fehler beim Verbinden, keine falschen Codes und keine abgelaufenen Einladungen.
  - **Dateien:** `net/peer.js:56`, `net/peer.js:46`, `ui/lobby.js:229`, `session.js:75`
  - **Fertig, wenn:** Mit unerreichbarem STUN-Dienst erscheint die Warnung, ohne `iceServers` nie. Der zweite Fehlschlag zeigt den Rat. Beleg: reine Prüfung für `hasWayOut` mit Beispielcodes, ein Fall in `browser/0d-n.mjs`. In 0T festhalten, ob eure beiden Anschlüsse sich direkt verbinden.
  - **Umfang:** klein · **Braucht:** N1, N9
  - **Entscheidung:** Kosten und Mengen sind Schätzungen, Preise wurden nicht abgefragt. Bei jedem Weg bleibt der Inhalt zwischen den beiden Browsern verschlüsselt. Schon heute sieht der STUN-Dienst von Google beide IP-Adressen beim Erstellen der Codes.
    1. **Kein Vermittler, Hinweise wie beschrieben. Empfohlen.** Keine Kosten, kein Betrieb, niemand Neues sieht eure Adressen. Ob ihr überhaupt einen braucht, zeigt eine einzige Probe mit euren zwei Anschlüssen. Nachteil: Lassen die Anschlüsse keine Direktverbindung zu, hilft nur ein anderes Netz.
    2. **Eigener Vermittler (coturn auf einem kleinen Server).** Betrieb: Server, Domain, Zertifikat, offene Ports und Updates dauerhaft bei dir. Kosten: vermutlich einige Euro im Monat. Datenschutz: IP-Adressen, Zeiten und Datenmenge sieht nur dein Server und sein Vermieter.
    3. **Gemieteter TURN-Dienst.** Betrieb: nur ein Konto. Kosten: meist nach Datenmenge, bei geschätzt 50 MB je Spielstunde wenig. Datenschutz: Ein weiteres Unternehmen sieht IP-Adressen, Zeiten und Datenmenge.
    - Für 2 und 3 gilt: Zugangsdaten gehören nicht in das öffentliche JavaScript. Es genügt, wenn die Gastgeberin sie einmal in der Lobby einträgt und ihr Gerät sie lokal merkt. Ein Vermittler auf einer Seite reicht in der Regel, das ist vor dem Bau zu prüfen.

- [x] <a id="n3"></a>**N3 · „Gemeinsam sichern“ gelingt auch, während die andere weiterbaut** · 25.12.2026 · 72df4d93
  - **Behebt:** [NETZ-03](berichte/review/2026-12-22/netz/BERICHT.md#netz-03--gemeinsam-sichern-meldet-verschiedene-stände-wenn-der-gast-dabei-weiterarbeitet) (hoch)
  - **Lösung:** Steht die Uhr der Gastgeberin, nimmt sie keine Wünsche mehr an, sondern hebt sie auf.
    - In `receive`, Fall `action`: Ist `running` falsch, kommt die Nachricht in eine Liste `later` statt zu `apply`. `setRunning(true)` arbeitet sie zuerst der Reihe nach ab. `resync()` und `dispose()` leeren sie.
    - Die Liste bleibt kurz, weil der Gast immer nur einen Wunsch unterwegs hat. Er wartet höchstens, bis das Sichern fertig ist.
    - Damit steht beim Sichern auf beiden Seiten derselbe Kopf: Die Gastgeberin schickt ihre letzte Revision, danach `saveAt`, dazwischen entsteht nichts Neues.
    - Kein stiller zweiter Versuch: Weichen die Köpfe danach noch ab, stimmt etwas wirklich nicht, und die vorhandene Meldung ist richtig.
  - **Dateien:** `play.js:1016`, `play.js:1408`, `play.js:1428`, `play.js:1535`
  - **Fertig, wenn:** `netz/sichern-rennen.mjs` aus dem Review läuft mit 60 Sicherungen ohne `save_mismatch`, während der Gast gräbt und baut. Heute scheitern 7 bis 13. Kein Wunsch geht verloren, die Fingerabdrücke sind danach gleich. Am Code hergeleitet, noch nicht als Entwurf gelaufen.
  - **Umfang:** klein · **Braucht:** nichts. B8 ändert `setRunning` und `request()` an denselben Stellen, beides zusammen bauen.

- [x] <a id="b8"></a>**B8 · Sichern unterbricht niemanden beim Gestalten oder Herstellen** · 25.12.2026 · 72df4d93
  - **Behebt:** [BED-08](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-08--sichert-die-andere-schließen-sich-bei-der-gastgeberin-figuren-editor-und-tafeln) (mittel)
  - **Lösung:** `setRunning(on, { keep = false })`. `saveTogether()` ruft `setRunning(false, { keep: true })` auf. Dann hält nur die Uhr an, `closeViews()` entfällt. Aktionen aus offenen Tafeln dürfen nicht verloren gehen. Deshalb legt `request()` sie in dieser Zeit in `waiting` (höchstens acht), und `setRunning(true)` schickt die erste los. Der Rest folgt wie gewohnt über `settle()`. Die Musik spielt beim Sichern weiter (D1). Bei Verbindungsverlust, Pause (N2) und beim Verlassen bleibt alles wie heute.
  - **Dateien:** `play.js:605-610`, `:1410`, `session.js:624-655`
  - **Fertig, wenn:** Die Gastgeberin hat den Figuren-Editor offen und eine andere Frisur gewählt, die andere sichert: Der Editor bleibt offen, die Wahl steht. „Speichern“ während des Sicherns kommt danach an. Beide Stände sind gleich (`sameLive`).
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="n2"></a>**N2 · Ist eine gerade nicht am Spiel, hält die Welt für beide sichtbar an und läuft von selbst weiter** · 25.12.2026 · 98b258b9 (Geräteprobe offen)
  - **Behebt:** [NETZ-02](berichte/review/2026-12-22/netz/BERICHT.md#netz-02--wechselt-die-gastgeberin-den-tab-friert-die-welt-des-gasts-ohne-hinweis-ein) (hoch)
  - **Lösung:** Eine Pause mit offener Verbindung.
    - **Nachricht:** Neue Art `away { away: boolean }`, zuverlässiger Kanal, in `CHANNEL` und `FIELDS`. `session.js` fängt sie in `onMessage` ab, bevor `net.early` greift.
    - **Gründe:** `net.hold` ist eine Menge mit `self` (eigene Seite verdeckt), `partner` (die andere meldet `away`) und `quiet` (N4). Eine Funktion `setHold(grund, an)` pflegt sie. Ist die Menge nicht leer, gilt `setRunning(false)` und Zustand `paused`. Wird sie leer, geht es ohne Abgleich weiter: `enter('playing')`, `setRunning(true)`. Dafür erhält `NEXT.paused` zusätzlich `'playing'`. Ein neuer Abgleich ist unnötig, weil zuverlässige Nachrichten der Reihe nach ankommen.
    - **Auslöser:** `visibilitychange`. Beim Verdecken schreibt `onHide` wie heute den Stand, dann folgen `away: true` und `setHold('self', true)`. Beim Zurückkommen das Gegenteil. `ready()` prüft am Ende einmal `document.visibilityState`: Beim ersten Verbinden ist das zweite Gerät oft noch im Messenger.
    - **Während „Gemeinsam sichern“:** `setHold` merkt sich den Grund nur, der Zustand bleibt `saving`. Am Ende von `saveTogether()` entscheidet die Menge: leer führt nach `playing`, sonst nach `paused` ohne `setRunning(true)`. Sonst liefe die Welt nach dem Sichern weiter, obwohl eine fehlt.
    - **Verbindungsende während des Anhaltens:** Heute übergeht `onState` das Ende im Zustand `paused`. Mit nicht leerer Menge muss `pause('closed')` die Tafel durch die bisherige mit neuen Codes ersetzen.
    - **Sichern beim Anhalten:** `keep(net)` mit Versand, nicht mit `broadcast: false`. Sonst fehlt der Gegenseite beim Weiterspielen eine Revision.
    - **Texte:** Titel „Kurze Pause“. Bei `partner`: „{Name} ist gerade nicht am Spiel. Es geht von selbst weiter.“ Ohne Namen „Deine Mitspielerin ist gerade nicht am Spiel. Es geht von selbst weiter.“ Den Namen liefert `nameOf(rec.look[otherId])` über eine neue Methode `play.partnerName()`. Knöpfe: „Neu verbinden“ (`data-act="again"`, führt in die Lobby) und „Zum Startmenü“.
    - **Wünsche des Gasts** in der Pause stellt N3 zurück. Den Ton regelt D1 über `setRunning`.
  - **Dateien:** `net/protocol.js:38`, `net/protocol.js:80`, `session.js:62`, `session.js:523`, `session.js:532`, `session.js:586`, `session.js:619`, `session.js:725`, `play.js` (`partnerName`), `ui/lobby.js:80`
  - **Verträglichkeit:** Welten unverändert. Eine ältere Fassung übergeht die neue Art, `play.receive` liefert dort `false`. Das Protokoll muss dafür nicht steigen. Hebt A5 es ohnehin an, geht beides zusammen.
  - **Fertig, wenn:** Verdeckt die Gastgeberin ihre Seite, zeigt der Gast binnen einer Sekunde die Tafel, seine Uhr steht, und kein Bauwunsch wird angenommen. Kehrt sie zurück, laufen beide ohne Klick weiter, mit gleichem Fingerabdruck. Dasselbe umgekehrt und wenn beide gleichzeitig weg sind. Beleg: `netz/verdeckt.mjs` aus dem Review als Tor, das zusätzlich `visibilityState` überschreibt und `visibilitychange` auslöst. Dazu die Art `away` in `unit/0d-n.test.mjs`. Ein echter Tabwechsel gehört in 0T.
  - **Umfang:** mittel · **Braucht:** N3

- [x] <a id="n8"></a>**N8 · Wer geht, meldet sich ab** · 25.12.2026 · e737a8ec
  - **Behebt:** [NETZ-11](berichte/review/2026-12-22/netz/BERICHT.md#netz-11--absichtliches-verlassen-sieht-für-die-andere-wie-eine-störung-aus) (niedrig)
  - **Lösung:**
    - **Abmelden:** `sync.leave(reason)` sendet `bye { reason }`. `dropNet()` ruft es vor `dropLink()` mit `'left'` auf, das deckt Startmenü und Schließen der App ab. Für Neuladen und geschlossene Tabs ruft die Sitzung es bei `pagehide` auf. Ihr Lauscher wird beim Anlegen der Sitzung angemeldet und läuft damit vor dem des Peers, der die Verbindung schließt. `teardown` schließt die Kanäle geordnet und die Verbindung erst 250 ms später, die Nachricht kommt also noch an.
    - **Empfangen:** `sync.receive` verarbeitet `bye` auch nach dem Abgleich (`me.done`) und ruft `pause(me, { ...grund, remote: true })`. Heute verschwindet es dort.
    - **Text:** `PAUSE_TEXT` in `session.js` erhält `left`. Titel „{Name} hat das Spiel verlassen“, ohne Namen „Deine Mitspielerin hat das Spiel verlassen“. Text: „Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen.“ Knöpfe wie nach einer Trennung, „Zum Startmenü“ ist hier der hervorgehobene.
    - Schlägt das Sichern auf diesem Gerät fehl, entfällt der erste Satz.
  - **Dateien:** `net/sync.js:556`, `session.js:82`, `session.js:237`, `session.js:619`, `session.js:731`
  - **Verträglichkeit:** `bye` gibt es schon. Eine ältere Fassung übergeht es nach dem Abgleich und zeigt den bisherigen Text.
  - **Fertig, wenn:** Geht eine ins Startmenü, schließt das Fenster oder lädt neu, liest die andere binnen zwei Sekunden den neuen Text. Zieht man das Netz, erscheint er nicht. Neuer Fall in `unit/1n.test.mjs` (`bye` nach `ready`). Die Abläufe mit `data-act="again"` in `0e`, `1i-abnahme`, `2i-hof` und `7q` bleiben grün.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="n5"></a>**N5 · Startet die Welt auf einem Gerät nicht, erfahren beide den Grund und kommen zurück** · 25.12.2026 · aff42a96
  - **Behebt:** [NETZ-05](berichte/review/2026-12-22/netz/BERICHT.md#netz-05--scheitert-der-aufbau-der-partie-bleibt-der-gast-ohne-ausweg-bei-spielstände-werden-abgeglichen), [SPEI-07](berichte/review/2026-12-22/speicher/BERICHT.md#spei-07--scheitert-der-aufbau-der-partie-bleiben-beide-bei-spielstände-werden-abgeglichen-ohne-knopf-hängen) (mittel)
  - **Lösung:**
    - **Fehler abfangen:** Der Inhalt von `ready()` läuft in `try/catch`, auf beiden Rollen. Bei einem Fehler: der Gegenseite `bye { reason: 'start_failed' }` senden (`sync.leave` aus N8), `play` freigeben, `stage.replaceChildren()` rufen, denn `createStage` hängt sein Element schon vor dem Fehler ein. Danach `dropNet()` und eine Tafel.
    - **Grund erkennen:** `createRenderer` wirft bei fehlendem WebGL 2 einen Fehler mit `code: 'no_webgl'`.
    - **Tafel hier:** Titel „Die Welt startet auf diesem Gerät nicht“. Bei `no_webgl`: „Der Browser stellt keine 3D-Grafik bereit. Schließe andere Tabs, lade die Seite neu oder nimm einen anderen Browser.“ Sonst: „Beim Laden der Welt ging etwas schief. Der gespeicherte Stand bleibt erhalten.“ Knopf „Zum Startmenü“.
    - **Tafel drüben:** „Auf dem anderen Gerät ließ sich die Welt nicht starten. Dein Stand ist gesichert.“ Knöpfe wie nach einer Trennung.
    - **Ausweg beim Abgleich:** Die Ansicht „Spielstände werden abgeglichen“ erhält den Knopf „Abbrechen“ (`data-act="cancel"`), er führt über `showMenu()` ins Startmenü.
    - Dass Welten mit unmöglichen Grenzen gar nicht erst hineinkommen, löst S11.
  - **Dateien:** `session.js:554`, `session.js:586`, `session.js:82`, `render/renderer.js:321`
  - **Fertig, wenn:** `netz/ohne-webgl.mjs` aus dem Review zeigt mit gesperrtem WebGL auf jeder der beiden Rollen die Tafel, die andere Seite hält an und nennt den Grund. Danach lässt sich ohne Neuladen eine andere Welt öffnen. „Abbrechen“ führt aus dem Abgleich ins Startmenü.
  - **Umfang:** klein · **Braucht:** N8

- [x] <a id="n4"></a>**N4 · Ein kurzer Netzausfall heilt von selbst, ohne neue Codes** · 25.12.2026 · 86a7a174 (Geräteprobe offen)
  - **Behebt:** [NETZ-04](berichte/review/2026-12-22/netz/BERICHT.md#netz-04--ein-aussetzer-ab-sieben-sekunden-kostet-zwei-neue-codes-obwohl-sich-die-verbindung-selbst-erholt) (mittel)
  - **Lösung:** Bei Stille hält die Partie an, die Verbindung bleibt offen und sucht weiter.
    - **`net/peer.js`:** `lost` steigt auf 120000. Im Zustand `open` starten `disconnected` und `failed` diese Frist, wenn sie nicht schon läuft, `connected` löscht sie. Der Nachschub aus N1 läuft in dieser Zeit weiter und weckt die Verbindung. Schließt ein Kanal, ist wie heute sofort Schluss.
    - **`net/sync.js`:** Neuer Rückruf `onQuiet(boolean)`. Nach `silence` ms ohne Nachricht meldet `beat` einmal `true` und schlägt weiter, statt `pause` zu rufen. Die nächste Nachricht meldet `false`. Ohne `onQuiet` bleibt alles wie heute, so behalten `unit/1n.test.mjs` und `browser/1n.mjs` ihre Erwartungen.
    - **`session.js`:** `onQuiet` ruft `setHold('quiet', …)` aus N2. Text: „Die Verbindung hängt gerade. Wir versuchen es weiter, ihr müsst nichts tun.“ Der Knopf „Neu verbinden“ ist von Anfang an da, niemand muss die Frist abwarten.
    - **Vorrang der Texte:** `partner` vor `quiet`. Wer sich abgemeldet hat und dann verstummt, ist nicht am Spiel.
    - **Geprüft** als Entwurf auf der Verbindungsschicht mit nachgebildeten Routern: Chromium lief nach 5, 10, 20, 30, 60 und 100 s Ausfall binnen etwa 3 s weiter, Firefox nach 5, 10 und 20 s. Dabei ging keine zuverlässige Nachricht verloren. Bei 30 s schließt Firefox die Verbindung selbst, dann kommen wie heute neue Codes.
    - **Nachgemessen (25.12.2026):** Firefox heilt bis 22 s Ausfall immer, bei 25 s selten und ab 28 s nie. Es schließt die Verbindung etwa 30 s nach Beginn des Ausfalls selbst und endgültig. Der Nachschub ändert daran nichts, mit und ohne ihn ist das Ergebnis gleich. Chromium braucht ihn: Ohne Nachschub bleibt es ab 20 s Ausfall auf `failed`, mit ihm heilt es auch nach 100 s. [Messung](berichte/echt-router/2026-12-25-01/BERICHT.md)
    - **Grenze:** Beim Wechsel vom WLAN ins Mobilnetz ändert sich die eigene Adresse. Ob die Verbindung das übersteht, ist offen und gehört in 0T, ebenso das gesperrte iPad.
  - **Dateien:** `net/peer.js:28`, `net/peer.js:145`, `net/sync.js:371`, `net/sync.js:556`, `session.js:532`, `plan/glimmertal/technik.md:399`
  - **Fertig, wenn:** Das Router-Tor aus P1 trennt für 10 Sekunden: Beide zeigen die Tafel, danach läuft die Partie ohne neue Codes weiter, und die Fingerabdrücke sind gleich. Nach 150 s Ausfall stehen beide bei „Neue Einladung“ oder „Erneut beitreten“. Neuer Fall in `unit/1n.test.mjs` für `onQuiet`. In `browser/0d-n.mjs` Teil 8 (Absturz der Seite) erhält C `timeouts: { lost: 3000 }`.
  - **Umfang:** mittel · **Braucht:** N1, N2, N3

- [x] <a id="s1"></a>**S1 · Trennt der Browser die Datenbank, öffnet Glimmertal sie selbst neu und sichert weiter** · 24.12.2026 · 64bc3920 (Geräteprobe offen)
  - **Behebt:** [SPEI-01](berichte/review/2026-12-22/speicher/BERICHT.md#spei-01--trennt-der-browser-die-datenbank-sichert-das-gerät-bis-zum-neuladen-nichts-mehr-und-die-weltliste-verschwindet) (hoch)
  - **Lösung:** Die Verbindung heilt an einer Stelle, unterhalb von Weltbibliothek und Entwürfen. Laufende Partie, Weltliste und Baumeister brauchen dann keine eigene Behandlung.
    - **Neuer Griff:** `save/db.js` bekommt `openLasting(options)`. Die Funktion wartet auf das erste `openDb` und wirft dessen Fehler wie bisher. Danach liefert sie ein Objekt mit derselben Schnittstelle (`tx`, `close`, `closed`, `version`, `stores`).
    - **Regel in `tx`:** Lehnt die Verbindung mit `connection_lost` oder `version_change` ab, öffnet der Griff einmal neu und wiederholt den Vorgang einmal. Gleichzeitige Aufrufe teilen sich dieses Öffnen. Scheitert es, geht der Fehler hinaus, und der nächste Aufruf versucht es wieder. Nach dem eigenen `close()` wird nie neu geöffnet.
    - **Warum das sicher ist:** Bei beiden Codes hat die Transaktion nicht begonnen. Doppeltes Schreiben ist ausgeschlossen, die Prüfung über `stamp` bleibt.
    - **Zweiter Weg zum selben Zustand:** Wirft `db.transaction()` einen `InvalidStateError`, gilt das als `connection_lost`, nicht mehr als `bad_request`.
    - **Sitzung:** `database()` ruft `openLasting`. `onVersionChange` ruft nur noch `builderLost()`, `db` und `lib` bleiben bestehen.
    - **Kein Rückfall auf flüchtige Welten, wenn Welten da sein können:** `showPlainMenu` und der flüchtige Gast in `joinWorld` gelten nur noch beim Code `unavailable`. Bei `open_failed` erscheint stattdessen eine Tafel. Titel: „Der Speicher antwortet nicht“. Text: „Glimmertal kommt gerade nicht an eure Welten. Sie sind nicht gelöscht. Lade die Seite neu, dann sind sie wieder da.“ Knöpfe: „Seite neu laden“ und „Noch einmal versuchen“ (ruft `showMenu`). `blocked` behält seinen Text, `too_new` bekommt den aus S8.
    - **Laufende Partie ohne Erfolg:** Meldung „Glimmertal kommt nicht an seinen Speicher. Sichert gemeinsam auf dem anderen Gerät und lade dann diese Seite neu.“
  - **Dateien:** `save/db.js:60`, `save/db.js:128`, `save/db.js:135`, `session.js:170`, `session.js:179`, `session.js:281`, `session.js:295`, `session.js:451`
  - **Fertig, wenn:** Nach einem `close`-Ereignis mitten in der Partie steht die nächste Revision ohne Neuladen in der Datenbank, und die Weltliste ist vollständig. Belege: neue Fälle in `unit/1p.test.mjs` (Trennung zwischen zwei `flush`, zwei gleichzeitige Zugriffe öffnen nur einmal, gescheitertes Öffnen heilt beim nächsten Versuch) und ein neuer Teil in `browser/1i-abnahme.mjs`. Teil 11 dort (Speicher gesperrt) bleibt unverändert grün. Der Kern lief mit der Ersatzdatenbank bereits als Probe.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="s5"></a>**S5 · Solange das Gerät nicht sichern kann, bleibt die Fehleranzeige stehen und nennt den Grund** · 24.12.2026 · 8a411bde
  - **Behebt:** [SPEI-04](berichte/review/2026-12-22/speicher/BERICHT.md#spei-04--bei-vollem-speicher-verschwindet-die-fehleranzeige-sofort-wieder) (mittel)
  - **Lösung:**
    - **Anzeige bleibt:** `journal()` setzt `idle` nur noch, wenn `n.saved` weder `idle` noch `error` ist. Erst wenn der Speicher keinen Fehler mehr meldet, wechselt die Anzeige von `error` auf `local`.
    - **Meldung nur beim Wechsel:** `watch(n)` merkt sich den letzten Fehlercode in `n.trouble`. `storeTrouble` meldet nur bei einem neuen Code. Fällt der Fehler weg, kommt einmal „Es wird wieder gesichert.“
    - **Voller Speicher:** `wrap()` in `save/world-store.js` sucht in der Kette der `cause` nach `QuotaExceededError` und liefert dann den neuen Code `full`. Text: „Auf diesem Gerät ist kein Platz mehr, hier wird nichts gesichert. Macht Platz auf dem Gerät oder löscht im Startmenü alte Welten.“
    - **HUD:** Bei `full` steht „Kein Platz zum Sichern“, sonst weiter „Sichern fehlgeschlagen“. `setSave(kind, text?)` bekommt dafür einen wahlfreien Text, `play.js` reicht ihn durch.
  - **Dateien:** `session.js:87`, `session.js:213`, `session.js:218`, `session.js:225`, `session.js:314`, `save/world-store.js:91`, `play.js:1454`, `ui/hud.js:1275`
  - **Fertig, wenn:** Bei fortlaufend abgebrochenen Schreibvorgängen mit `QuotaExceededError` steht der Fehler in jeder von 50 Ablesungen da, die Meldung kommt genau einmal, und nach der Freigabe folgt „Es wird wieder gesichert.“ Belege: neuer Fall `full` in `unit/1p.test.mjs`, Browserprüfung nach dem Muster aus dem Review. Der Fall „abgebrochene Schreibtransaktion → write“ bleibt unverändert.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="s3"></a>**S3 · „Auf beiden Geräten gesichert“ steht nur da, wenn beide Geräte wirklich auf die Platte geschrieben haben** · 27.12.2026 · 039b4859
  - **Behebt:** [SPEI-03](berichte/review/2026-12-22/speicher/BERICHT.md#spei-03--auf-beiden-geräten-gesichert-stimmt-nicht-wenn-ein-gerät-keinen-dauerhaften-speicher-hat) (hoch)
  - **Lösung:** Die Regel: „Auf beiden Geräten gesichert“ erscheint genau dann, wenn beide Speicher dauerhaft sind, beide denselben Kopf geschrieben haben und beide Quittungen da sind. Der letzte Teil gilt schon.
    - **Kennzeichen:** `createVolatileStore` erhält `durable: false`, die Speicher der Weltbibliothek `durable: true`.
    - **Gast ohne Speicher:** `saveAt()` wirft vor dem Schreiben einen Fehler mit `code: 'volatile'`. `net/sync.js` schickt den Code schon heute im Feld `saved.error` zurück, bei der Gastgeberin kommt `save_failed` mit `remote: 'volatile'` an. Sie bestätigt dann nichts (`confirm` bleibt aus), die Weltliste nennt die Welt weiter „nur auf diesem Gerät“.
    - **Gastgeberin ohne Speicher:** `saveTogether()` bricht vor `sync.save` ab. So bestätigt auch der Gast nichts Falsches.
    - **Texte:**
      - Gerät mit Speicher: „Nur auf deinem Gerät gesichert. Das andere Gerät kann hier nichts speichern.“
      - Gerät ohne Speicher: „Dieses Gerät kann nichts speichern. Der Stand bleibt nur auf dem anderen Gerät.“
      - Gastgeberin ohne Speicher: „Dieses Gerät kann nichts speichern. Lass deine Mitspielerin einladen, wenn ihr die Welt behalten wollt.“
    - **Dauerhinweis:** `SAVE_TEXT` in `ui/hud.js` bekommt `none: 'Wird hier nicht gesichert'`, in der Farbe von `error`. `showSave` wandelt bei `durable: false` jeden Stand in `none` um. Damit verschwindet auch das falsche „Auf diesem Gerät gesichert“ aus `keep()`.
    - **Vor dem Beitritt:** Kommt der Gast ohne Speicher in die Lobby, steht dort „Dieser Browser speichert nichts. Du kannst mitspielen, die Welt bleibt aber nur auf dem anderen Gerät. Im privaten Modus hilft ein normales Fenster.“
    - **Grenze:** Manche privaten Fenster bieten eine Datenbank an und leeren sie beim Schließen. Das lässt sich nicht erkennen, dort bleibt die Anzeige zu freundlich.
  - **Zurückgestellt (O1, Abnahme k20):** Verlauf auch auf Geräten ohne Speicher. Spielen beide getrennt weiter und kann die Gastgeberin nichts speichern, kann der Stand des Gasts noch ohne Kopie verloren gehen. Befund, Grenze und Umbau: [k20, Abschnitt 6](berichte/k20/VORLAGE.md#o1--verlauf-auch-auf-geräten-ohne-speicher-s3).
  - **Dateien:** `state.js:140`, `save/world-store.js:319`, `session.js:203`, `session.js:213`, `session.js:451`, `session.js:638`, `session.js:667`, `ui/hud.js:287`, `ui/lobby.js`
  - **Verträglichkeit:** Kein neues Protokoll, das Feld `saved.error` ist schon ein freier Text. Welten unverändert.
  - **Fertig, wenn:** Mit gesperrter Datenbank auf einem Gerät zeigt keines der beiden „Auf beiden Geräten gesichert“, die Weltliste nennt die Welt nicht gemeinsam gesichert, und das HUD des Geräts ohne Speicher zeigt durchgehend den Hinweis. Belege: neuer Fall in `unit/1n.test.mjs` (`remote: 'volatile'`), Teil 11 in `browser/1i-abnahme.mjs` um „Gemeinsam sichern“ erweitert, beide Rollen. Anzupassen: `unit/1u.test.mjs:100` (Liste der Schlüssel).
  - **Umfang:** mittel · **Braucht:** S1

- [x] <a id="s4"></a>**S4 · Eine Welt ist immer nur in einem Fenster offen, das zweite sagt es und lässt das erste in Ruhe** · 27.12.2026 · ee83a463
  - **Behebt:** [SPEI-05](berichte/review/2026-12-22/speicher/BERICHT.md#spei-05--öffnet-ein-zweiter-tab-dieselbe-welt-sichert-der-spielende-tab-nie-wieder-der-rat-dazu-hilft-nicht) (mittel)
  - **Lösung:** Die Weltbibliothek sperrt eine offene Welt mit `navigator.locks`. Der Browser gibt die Sperre auch nach einem Absturz oder dem Schließen des Tabs von selbst frei.
    - **Sperre:** `createWorldLibrary` nimmt wahlweise `locks` an, `session.js` übergibt `navigator.locks`. Name: `fableos-glimmer:welt:<worldId>`, angefordert mit `ifAvailable: true`. Gehalten wird sie vom Speicherobjekt, vom ersten Lesen oder Anlegen bis zum Ende von `close()`. Das gilt für `create`, `open`, `use` und `importState`, jeweils **vor** dem ersten Schreiben.
    - **Gleiches Fenster:** Vor einer neuen Anforderung wartet die Bibliothek auf die Freigabe einer eigenen, gerade schließenden Sperre derselben Welt. Sonst scheitert „Zum Startmenü“ und sofort wieder „Öffnen“.
    - **Belegt:** neuer Fehler `StoreError('open_elsewhere')`. Text: „Diese Welt ist gerade in einem anderen Fenster offen. Spielt dort weiter oder schließt es, dann könnt ihr sie hier öffnen.“ Er gilt auch für „Löschen“ und für „Ersetzen“ aus S6. „Datei“ bleibt erlaubt, es liest nur.
    - **Gast:** `fail` in `net/sync.js` reicht zusätzlich `code: err.code` weiter, `describePause` zeigt bei `open_elsewhere` denselben Text.
    - **Ohne `navigator.locks`:** Es bleibt bei der heutigen Prüfung über `stamp`.
    - **Text für `conflict`:** „Diese Welt wurde in einem anderen Fenster weitergespielt. Hier wird nichts mehr gesichert. Geh zum Startmenü und öffne sie neu.“ Der bisherige Rat half nicht.
    - **Bewusst nicht:** bei `conflict` still weiterschreiben, wenn der gespeicherte Kopf ein Vorgänger ist. Mit der Sperre tritt der Fall nicht mehr auf, und `unit/1p.test.mjs:264` hält die strenge Regel fest.
  - **Dateien:** `save/world-store.js:130`, `save/world-store.js:541`, `session.js:87`, `session.js:179`, `net/sync.js:136`, `ui/lobby.js:85`
  - **Fertig, wenn:** Tab 2 zeigt beim Öffnen der laufenden Welt den Text, Tab 1 sichert ohne Unterbrechung weiter, und nach dem Schließen von Tab 1 öffnet Tab 2 die Welt. Belege: Unit-Prüfung mit nachgebildeten Sperren, neuer Teil in `browser/1i-abnahme.mjs` mit zwei Seiten desselben Profils. Die `conflict`-Fälle in `unit/1p.test.mjs` und `unit/1b.test.mjs` bleiben unverändert grün.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="s6"></a>**S6 · Eine Welt aus der Datei lässt sich ersetzen oder als Kopie laden, und jede behält ihre Figur** · 27.12.2026 · fbb05d28
  - **Behebt:** [SPEI-06](berichte/review/2026-12-22/speicher/BERICHT.md#spei-06--eine-welt-aus-der-datei-zurückholen-heißt-erst-löschen-danach-können-die-figuren-dauerhaft-vertauscht-sein) (mittel)
  - **Lösung:** Zwei kleine Fragen ersetzen den Umweg über das Löschen.
    - **Vorher ansehen:** Neue Bibliotheksfunktion `inspect(text)` → `{ worldId, name, rev, day, here }`, `here` ist der Listeneintrag der vorhandenen Welt samt Spieltag oder `null`. Fehlt die Welt, lädt „Welt aus Datei laden“ sie wie bisher ohne Rückfrage.
    - **Gibt es sie schon:** Tafel mit Titel „„Unser Hof“ gibt es hier schon“ und zwei Zeilen: „Auf diesem Gerät: 12. Frühling, Jahr 1, gesichert 22.12.2026, 20:14“ und „In der Datei: 9. Frühling, Jahr 1, Datei vom 20.12.2026, 18:02“. Den Tag schreibt `dateText` aus `ui/hud.js`, das Dateidatum ist `File.lastModified`. Ist die Revision der Datei kleiner, folgt: „Die Datei ist älter. Beim Ersetzen verliert dieses Gerät, was danach kam.“
    - **Knöpfe:** „Als Kopie laden“ (hervorgehoben), „Ersetzen“ (Warnfarbe), „Abbrechen“. Ersetzen ruft das vorhandene `importWorld(text, { replace: true })` und behält damit die Figur. Die Kopie ist neu: `importWorld(text, { copy: true })` ruft `copyOf` mit der bisherigen Figur.
    - **Hinweis im Dialog:** „Wollt ihr gemeinsam zu einem alten Stand zurück, ladet ihn als Kopie. Beim Ersetzen holt euch der nächste Abgleich wieder auf den neueren Stand.“ So arbeitet der Verlauf schon heute.
    - **Wer bist du:** Hat eine Welt auf diesem Gerät noch keine Figur (`store.actorId()` ist `null`), fragt `openWorld` statt `firstActor`: „Welche Figur spielst du in „Unser Hof“?“ Zwei Knöpfe mit `nameOf(look)`, ohne Namen „Figur 1“ und „Figur 2“, daneben die Farbe des Oberteils. Die Antwort geht an `store.bind`. Das andere Gerät behält seine Figur, `assignActors` und Protokoll bleiben, wie sie sind.
    - **Schon vertauschte Welten:** Beide sichern „Datei“, die Gastgeberin löscht die Welt, lädt die Datei und wählt ihre Figur. Der Gast bekommt beim Verbinden die andere.
  - **Dateien:** `session.js:87`, `session.js:358`, `session.js:391`, `save/world-store.js:579`, `ui/start.js:204`
  - **Verträglichkeit:** Dateiformat und Protokoll unverändert.
  - **Fertig, wenn:** Der Ablauf aus dem Review (löschen, Datei laden, B lädt ein) endet mit A auf Platz 1 und B auf Platz 2. Ersetzen ohne Löschen behält die Figur, die Kopie steht zusätzlich in der Liste. Belege: `unit/1p.test.mjs` (`inspect`, `copy`), Teil 10 in `browser/1i-abnahme.mjs`. Dort öffnet C die geladene Welt, die Prüfung muss die neue Frage beantworten.
  - **Umfang:** mittel · **Braucht:** S4

- [x] <a id="s2"></a>**S2 · Glimmertal bittet um dauerhaften Speicher und sagt auf dem iPad, wie die Welten sicher bleiben** · 27.12.2026 · 1f9781fa (Geräteprobe offen)
  - **Behebt:** [SPEI-02](berichte/review/2026-12-22/speicher/BERICHT.md#spei-02--glimmertal-bittet-nie-um-dauerhaften-speicher-safari-kann-die-welten-nach-einer-spielpause-löschen) (hoch)
  - **Lösung:** Das Spiel fragt den Browser selbst. Wo das nicht reicht, erklärt es den einen Schritt, den nur die Spielerin tun kann.
    - **Selbst fragen:** Neue Funktion `askPersist()` in `session.js`. Sie ruft erst `navigator.storage.persisted()`, bei Nein `navigator.storage.persist()`, höchstens einmal je Sitzung. Aufrufe: beim Klick auf „Anlegen“, beim Laden aus einer Datei und beim Klick auf „Beitreten“. Fehler und fehlende Schnittstelle zählen als Nein. Firefox fragt dabei die Spielerin, deshalb nur nach einem Klick.
    - **Wann der Hinweis erscheint:** im Startmenü über der Weltliste, wenn mindestens eine Welt da ist, der Browser Safari oder ein iPad/iPhone ist, `persisted()` Nein sagt und `sys.pwa.state.standalone` falsch ist. „Später“ blendet ihn für sieben Tage aus (Zeitpunkt im `localStorage` der App). Die Browsererkennung steckt schon in `install()` von `os/pwa.js`, sie wird als `sys.pwa.platform()` (`ios`, `safari`, `firefox`, `other`) herausgezogen und von beiden benutzt.
    - **Hinweis:** „**Eure Welten können verloren gehen.** Safari löscht Daten von Seiten, die du länger als eine Woche nicht besuchst. Als App auf dem Home-Bildschirm bleiben eure Welten erhalten.“ Knöpfe: „So geht’s“ und „Später“. Auf dem Mac heißt es „Als App im Dock“.
    - **„So geht’s“:** Titel „Glimmertal auf den Home-Bildschirm“, Einleitung „Die App hat einen eigenen Speicher und beginnt ohne Welten. Nimm sie deshalb mit:“ und diese Schritte:
      1. „Tippe hier in der Weltliste bei jeder Welt auf „Datei“.“
      2. „Tippe in Safari auf das Teilen-Symbol und wähle „Zum Home-Bildschirm“.“
      3. „Öffne fableOS vom Home-Bildschirm und lade Glimmertal im App Store.“
      4. „Wähle „Welt aus Datei laden“. Oder tritt deiner Mitspielerin bei, dann kommt die gemeinsame Welt von selbst.“
      5. „Spiele ab jetzt nur noch dort. Der Safari-Tab bekommt neue Fortschritte nicht mit.“
    - **Leere Liste:** „Noch keine Welt auf diesem Gerät. Lege eine neue an. Habt ihr schon eine gemeinsame, lass dich von deiner Mitspielerin einladen, dann kommt sie zurück.“
    - **Grenze:** Ob Safari im Tab zustimmt, entscheidet Safari. Das Spiel kann es nicht erzwingen.
  - **Dateien:** `session.js:258`, `session.js:319`, `session.js:391`, `session.js:447`, `ui/start.js:197`, `assets/js/os/pwa.js:43`
  - **Fertig, wenn:** Eine neue Browserprüfung mit nachgestelltem `navigator.storage` und iPad-Kennung zeigt: Anlegen fragt einmal, bei Nein steht der Hinweis da, bei Ja und in der installierten App nicht, „Später“ wirkt sieben Tage. `browser/1i-start.mjs:60` sucht „Noch keine Welt“ und bleibt grün. Dazu ein Durchgang auf einem echten iPad: Tab, Datei, Home-Bildschirm, Welt laden, spielen. **Noch nicht belegt** ist, ob der Dateidownload auch in der installierten App klappt. Wenn nicht, dort `navigator.share` mit der Datei nutzen.
  - **Umfang:** mittel · **Braucht:** S6 (fragt nach dem Laden der Datei, wer man ist)

- [x] <a id="s7"></a>**S7 · Ein Update kommt ganz oder gar nicht, und erst beim Neustart** · 25.12.2026 · ed476300 (Geräteprobe offen)
  - **Behebt:** [SPEI-08](berichte/review/2026-12-22/speicher/BERICHT.md#spei-08--bricht-das-netz-beim-update-ab-bleibt-eine-gemischte-fassung-liegen-und-glimmertal-startet-nicht) (mittel)
  - **Lösung:** Der Service Worker lädt Kern und Apps erst vollständig in `fableos-next` und tauscht sie beim nächsten Seitenaufruf gemeinsam.
    - **Sammeln:** `checkAll` holt nach dem Kern jede Datei aus `fableos-apps` frisch und folgt dabei ihren Importen innerhalb von `store/apps/`. So kommen neue Module einer neuen Fassung mit. `links()` bekommt dafür einen Schalter, der App-Adressen zulässt.
    - **Regel:** Nur 404 heißt „gibt es nicht mehr“, die Datei fällt beim Tausch weg. Jeder andere Fehler, auch im Kern, bricht ab: `fableos-next` wird gelöscht, der alte Bestand bleibt unberührt.
    - **Fertigmarke:** Ist alles da und etwas anders, schreibt der Worker als Letztes den Eintrag `fertig` in `fableos-next` und meldet `update-ready`. Eine neue Suche entfernt die Marke zuerst.
    - **Tausch:** Bei einem Seitenaufruf (`request.mode === 'navigate'`) mit vorhandener Marke kopiert `respond` alles in `fableos-core-v1` und `fableos-apps` und löscht danach `fableos-next`. Reißt der Tausch ab, steht die Marke noch, und der nächste Aufruf wiederholt ihn. Eine laufende Partie lädt so nie Module aus der neuen Fassung nach.
    - **Lesen:** `respond` und `revalidate` suchen nur in den beiden festen Caches, nicht mit `caches.match` in allen. `activate` lässt `fableos-next` stehen.
    - **Ehrliche Meldung:** Nach einem Abbruch schickt der Worker `check-failed`, `os/pwa.js` löst damit `check()` mit `'error'` auf. Die Einstellungen zeigen dafür schon „Die Suche war gerade nicht möglich“.
  - **Dateien:** `sw.js:19`, `sw.js:64`, `sw.js:77`, `sw.js:106`, `sw.js:119`, `assets/js/os/pwa.js:79`
  - **Verträglichkeit:** Welten sind nicht betroffen. Der erste Wechsel auf den neuen Worker läuft noch nach der alten Regel.
  - **Fertig, wenn:** Der Ablauf aus `berichte/review/2026-12-22/speicher/update-abbruch.mjs` lässt nach dem Netzabriss die alte Fassung starten und meldet kein Update. Nach einer vollständigen Suche startet die neue, auch wenn sie ein zusätzliches Modul mitbringt. Der Ablauf wird Teil von `browser/3i-update.mjs`. Grün bleiben `0a.mjs`, `0e-offline.mjs`, `6i.mjs` und `7q.mjs`.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="s8"></a>**S8 · Eine Datei aus einer neueren Fassung rät zum Aktualisieren, nicht zum Wegwerfen** · 24.12.2026 · 379d3384
  - **Behebt:** [SPEI-09](berichte/review/2026-12-22/speicher/BERICHT.md#spei-09--eine-datei-aus-einer-neueren-fassung-gilt-als-beschädigt) (mittel)
  - **Lösung:** `storeText(err, fallback)` wertet zuerst `err.reason` aus, dann `err.code`. Texte für `importWorld`:
    - `too_new`, `unsupported_format`, `unsupported_generator`: „Diese Welt stammt aus einer neueren Fassung von Glimmertal. Die Datei ist in Ordnung. Aktualisiere Glimmertal im App Store und lade sie dann noch einmal.“
    - `unknown_block`, `unknown_item`: „In dieser Welt steckt etwas, das deine Fassung nicht kennt. Aktualisiere Glimmertal im App Store und lade sie dann noch einmal. Bewahre die Datei auf.“
    - `bad_json`: „Die Datei ist unvollständig oder beschädigt. Lass sie dir noch einmal schicken.“
    - `not_world_file`: „Das ist keine Glimmertal-Welt. Ihr Name endet auf „.glimmertal.world“.“
    - alles andere: wie bisher „Die Datei ist keine Glimmertal-Welt oder beschädigt.“
    - Ist die Datenbank selbst neuer (`GlimmerDbError` `too_new` beim Öffnen, siehe S1): „Eure Welten wurden mit einer neueren Fassung gespeichert. Aktualisiere Glimmertal im App Store, sie sind noch da.“
  - **Dateien:** `session.js:87`, `session.js:94`, `session.js:391`
  - **Fertig, wenn:** Eine Datei mit höherem Inhaltsstand und eine mit unbekanntem Generator zeigen den Rat zum Aktualisieren. Beleg: Browserprüfung in `browser/1i-abnahme.mjs`, Teil 10. Zeile 693 dort lädt eine halbe Datei und erwartet den alten Satz, sie erwartet künftig den Text zu `bad_json`.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="s9"></a>**S9 · Kommt während des Sicherns eine Änderung dazu, bleibt der Verlauf vollständig** · 24.12.2026 · 88fed252
  - **Behebt:** [NETZ-08](berichte/review/2026-12-22/netz/BERICHT.md#netz-08--trifft-beim-schreiben-eine-weitere-revision-ein-verwirft-der-speicher-den-verlauf-der-welt) (niedrig)
  - **Lösung:** `put()` in `save/world-store.js` entscheidet beim Aufruf, nicht erst nach dem Fingerabdruck.
    - **Festhalten:** Vor dem ersten `await` steht `current = w && state.worldId === w.worldId && state.rev === lastRev()`.
    - **Bei `current`:** Geschrieben wird das Vorgemerkte bis `state.rev`. Späteres bleibt in `pending`, danach ruft `put` `schedule()`. Hat ein eingereihtes `flush` Späteres schon ins Journal geschrieben, bleibt es in `tail`, und `rec.rev` ist dessen letzte Revision.
    - **Kopf schon weiter:** Hat ein Zwischenlauf den Kopf hinter `state.rev` verdichtet, kommen nur Schnappschuss, `kept` und Beleg dazu. Der Kopf geht nicht zurück.
    - **Ohne `current`:** Die Zweige „dahinter“ und „davor“ bleiben. Ein echter Rückschritt beginnt den Verlauf weiter neu, so verlangt es `fixtures/store-contract.mjs:128`.
    - Der Netzteil von NETZ-03 (Eingaben des Gasts beim Sichern zurückstellen) steht in [N3](#n3) und ist hiervon unabhängig.
  - **Dateien:** `save/world-store.js:375`
  - **Verträglichkeit:** Datensätze und Schema unverändert, bestehende Welten öffnen wie bisher.
  - **Fertig, wenn:** `netz/put-rennen.mjs` aus dem Review zeigt nach `put(11)` mit eintreffendem 12 alle bisherigen Belege, den gemeinsamen Stand und ein angenommenes `append(13)`. Der Ablauf wird ein Fall in `unit/1p.test.mjs`, dazu `flush` vor `put` und `compactAfter: 3`. Als Probe in einer Kopie gelaufen: alle vier Varianten richtig, 769 Unit-Prüfungen grün.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="s10"></a>**S10 · Bei zwei verschiedenen Ständen zeigen die Karten Spieltag, Kapitel und Speicherzeit** · 27.12.2026 · 65e9ecbb
  - **Behebt:** [SPEI-10](berichte/review/2026-12-22/speicher/BERICHT.md#spei-10--bei-zwei-verschiedenen-ständen-steht-zur-wahl-nur-eine-revisionsnummer) (niedrig)
  - **Lösung:** Beide Seiten schicken zu ihrem Kopf eine kurze Beschreibung.
    - **Nachricht:** `history` bekommt das wahlfreie Feld `info: { savedAt, day, chapter }`. `savedAt` ist die Speicherzeit in Millisekunden, `day` stammt aus `records.calendar.main.day`, `chapter` ist die ID des letzten begonnenen Kapitels aus `journalHistory`. Jeder Wert darf `null` sein.
    - **Weg:** `createSync` erhält den Rückruf `describe()`, den `session.js` aus `store.peek()` und einem neuen `store.savedAt()` füllt. `choiceInfo` gibt `mineInfo` und `theirsInfo` weiter.
    - **Anzeige:** `describe()` in `ui/lobby.js` schreibt „„Unser Hof“ · 12. Frühling, Jahr 1“, darunter „Kapitel: Nebel über dem Moor“ und „Gesichert 22.12.2026, 20:14“. Die Karte mit der höheren Revision trägt „Hier wurde mehr gespielt“. Die Revisionsnummer entfällt. Fehlt `info`, steht dort „Stand ohne nähere Angaben“.
    - **Vorsicht bei der Uhrzeit:** Sie kommt von der Uhr des jeweiligen Geräts, deshalb entscheidet für „mehr gespielt“ die Revision.
  - **Dateien:** `net/protocol.js:87`, `net/sync.js:299`, `net/sync.js:333`, `session.js:537`, `session.js:570`, `save/world-store.js`, `ui/lobby.js:366`, `ui/lobby.js:15`
  - **Verträglichkeit:** Protokoll bleibt, wo es ist: Zusätzliche Felder erlaubt die Feldprüfung schon heute. Ein Gerät mit 1.0.1 übergeht `info`.
  - **Fertig, wenn:** Nach getrenntem Weiterspielen zeigen beide Geräte auf beiden Karten dieselben Angaben. Belege: `unit/1n.test.mjs` (mit und ohne `info`), Wahl-Teil in `browser/1i-abnahme.mjs`.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="s11"></a>**S11 · Weltdateien, Sicherungen und Nachrichten mit unmöglichen Werten werden abgelehnt** · 24.12.2026 · c733cc25
  - **Behebt:** [SPEI-11](berichte/review/2026-12-22/speicher/BERICHT.md#spei-11--ein-datensatz-mit-der-sammlung-__proto__-verändert-die-ganze-seite) (niedrig), [SPEI-12](berichte/review/2026-12-22/speicher/BERICHT.md#spei-12--weltdateien-mit-unmöglichen-werten-werden-angenommen) (niedrig)
  - **Lösung:** Drei Prüfstellen, alle vorhanden, werden strenger.
    - **Verbotene Namen:** Sammlung oder ID, die `in Object.prototype` liegt (`__proto__`, `constructor`, `toString` …), lehnen ab: `fold` in `state.js` mit einem Fehler, `validateWorld` mit `bad_records` oder `bad_record`, `isRecord` in `net/protocol.js` mit `bad_field`. `fold` braucht die Prüfung selbst, weil Sicherungen ihre Deltas falten, bevor der Stand geprüft wird.
    - **Grenzen:** `validateWorld` verlangt jede Koordinate zwischen −512 und 512 und höchstens 128 Blöcke Höhe, sonst `bad_bounds`. Ausgeliefert werden 192 × 64 × 192. Der Abstand lässt größere Täler und die kleinen Prüfwelten zu.
    - **Datensätze:** Jeder Wert muss ein Objekt sein, das verlangt die Simulation ohnehin. Dazu fünf Zähler: `calendar`, `farmday`, `tradeday` mit ganzem `day` ab 1, `purse` mit ganzem `coins` ab 0, `energy` mit endlichem `value` ab 0 und `max` über 0. Sonst `bad_record`.
    - **Bewusst nicht mehr:** Alle übrigen Sammlungen prüft das Spiel beim Lesen selbst und nimmt bei Unsinn den Anfangswert. Ein volles Schema für über 30 Sammlungen müsste bei jeder neuen Fassung mitwachsen und könnte gute Welten abweisen.
    - Dass eine gescheiterte Partie einen Ausweg zeigt (SPEI-07), löst [N5](#n5).
  - **Dateien:** `state.js:91`, `save/codec.js:104`, `save/codec.js:158`, `net/protocol.js:72`
  - **Verträglichkeit:** Keine Migration, kein neues Protokoll. Alle acht Musterwelten in `tests/fixtures/saves` bestehen die Regeln.
  - **Fertig, wenn:** `sicherung-proto.mjs` und `import-fremd.mjs` aus dem Review enden mit einer Ablehnung, `Object.prototype` bleibt leer, alle Musterwelten laden. Die Fälle kommen nach `unit/1p.test.mjs`, `unit/1b.test.mjs` und `unit/0d-n.test.mjs`. Als Probe in einer Kopie: 769 Unit-Prüfungen grün, die neuen Ablehnungen selbst sind dort noch nicht geprüft.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="s12"></a>**S12 · Die Löschfrage sagt, ob es die einzige Kopie ist, und bietet die Datei an** · 27.12.2026 · fbb05d28
  - **Behebt:** [SPEI-14](berichte/review/2026-12-22/speicher/BERICHT.md#spei-14--die-löschfrage-verschweigt-dass-es-die-einzige-kopie-ist) (niedrig)
  - **Lösung:** Der Text unter „„Unser Hof“ löschen?“ richtet sich nach dem Sicherungsstand:
    - nie geteilt: „Das ist die einzige Kopie. Danach ist die Welt für immer weg.“
    - geteilt, danach hier weitergespielt: „Auf dem anderen Gerät liegt nur ein älterer Stand. Was danach kam, gibt es nur hier.“
    - auf beiden: „Die Welt verschwindet nur von diesem Gerät. Beim letzten Sichern lag sie auch auf dem anderen.“
    - In den ersten beiden Fällen steht vor „Löschen“ der Knopf „Erst als Datei sichern“ (`onExport`). Die Frage bleibt danach offen.
  - **Dateien:** `ui/start.js:179`
  - **Fertig, wenn:** Jeder der drei Fälle zeigt seinen Text, und nach „Erst als Datei sichern“ ist die Welt noch da. Beleg: Teil 3 in `browser/1i-start.mjs`. Teil 11 in `1i-abnahme.mjs` sucht nur „löschen?“ und bleibt grün.
  - **Umfang:** klein · **Braucht:** S3 (sonst stimmt „auf beiden“ nicht immer)

- [x] <a id="s13"></a>**S13 · „Entfernen“ im App Store sagt, dass eure Welten liegen bleiben** · 25.12.2026 · f855cc00
  - **Behebt:** [SPEI-13](berichte/review/2026-12-22/speicher/BERICHT.md#spei-13--entfernen-im-app-store-verspricht-das-löschen-der-daten-die-welten-bleiben-aber-liegen) (niedrig)
  - **Lösung:** Die Welten bleiben absichtlich. Ein Tipp auf „Entfernen“ darf keine gemeinsame Welt kosten, und nach dem erneuten Laden ist alles wieder da. Falsch ist nur der Text.
    - Der Store-Katalog bekommt das wahlfreie Feld `keeps`, `removeApp` zeigt es statt des Standardsatzes. Für Glimmertal: „Die App wird entfernt, eure Welten und Baumeister-Entwürfe bleiben auf diesem Gerät. Lädst du Glimmertal wieder, sind sie noch da. Willst du sie loswerden, lösche sie vorher im Startmenü des Spiels.“
    - Alle anderen Apps behalten den bisherigen Text.
  - **Dateien:** `assets/js/os/shell/launchpad.js:22`, `assets/js/os/store/catalog/spiele.js:89`
  - **Fertig, wenn:** Der Dialog bei Glimmertal den neuen Text zeigt, bei einer anderen App den alten, und nach Entfernen und erneutem Laden die Welt in der Liste steht. Beleg: kurzer neuer Fall in `browser/6i.mjs`.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="b20"></a>**B20 · Tab bleibt in jeder offenen Tafel** · 25.12.2026 · 821076f6
  - **Behebt:** [BED-17](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-17--tab-verlässt-offene-tafeln-und-wandert-ins-dock) (niedrig)
  - **Lösung:** Neue Hilfe `trapTab(box, e)` neben `arrowFocus` in `ui/hud.js`, übernommen aus `ui/village.js` · `onKey`. Sie wandert durch alle bedienbaren `button`, `input`, `select` und `summary` im Kreis und gibt `true` zurück. Inventar, Werkbank samt Kiste und Truhe, Gestenrad und Spielmenü rufen sie bei `e.key === 'Tab'` auf. Tagebuch, Dorf und Abspann behalten ihre eigene Falle.
  - **Dateien:** `ui/hud.js:640`, `:1574`, `ui/panels.js:494`, `ui/avatar.js` (Gestenrad), `session.js`
  - **Fertig, wenn:** In jeder Tafel 60-mal Tab und 60-mal Umschalt+Tab: Der Fokus verlässt die Tafel nie.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="b5"></a>**B5 · Das Spielmenü ist eine richtige Tafel: Esc schließt es, dahinter bleibt alles still** · 25.12.2026 · 3d6343d5 (Geräteprobe offen)
  - **Behebt:** [BED-06](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-06--das-spielmenü-ist-nur-halb-offen-esc-schließt-es-nicht-und-die-figur-läuft-weiter), [SP1-06](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-06--bei-offenem-menü-läuft-die-figur-weiter-q-öffnet-tafeln-dahinter-und-esc-schließt-das-menü-nicht), [SP2-17](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-17--das-spielmenü-schließt-nicht-mit-esc-und-dahinter-spielt-man-weiter) (hoch)
  - **Lösung:** `panel()` in `session.js` erhält einen wahlfreien Parameter `onKey` und ruft damit `panelKeys(el, onKey)` auf. Das Aufräumen löst die Tasten wieder. Nur `gameMenu` nutzt ihn. Damit kommen W, Q, E und Ziffern nicht mehr beim Spiel an, und die Leertaste löst den markierten Knopf aus. `onKey`: Esc schließt, Pfeiltasten wandern (`arrowFocus`), Tab bleibt in der Tafel (`trapTab`, B20). Esc innerhalb von 400 ms nach dem Öffnen zählt nicht, denn die Zeigerfreigabe und die Taste gehören zu einer Betätigung (`ui/input.js` · `menuAt`). `createPlay` erhält `blocked: () => boolean`, die Sitzung übergibt, ob das Menü offen ist. `viewOpen()` berücksichtigt es, und `onAction` lässt dann nur `menu` durch. Beim Öffnen ruft die Sitzung `play.calm()` auf, das Laufen endet sofort. Ein zweites `gameMenu()` schließt das Menü, statt nichts zu tun. `closeMenu` gibt den Fokus an die Spielfläche zurück.
  - **Dateien:** `session.js:94` (`panel`), `:678-705`, `play.js:358`, `:362`, `:998-1013`
  - **Fertig, wenn:** Im Browser: Esc öffnet, Esc schließt. Bei offenem Menü ändern W, Q, E und 3 nichts an Position, Platz und Tafeln. W halten, Esc drücken: Die Figur steht. Die Leertaste auf „Weiter“ schließt. Dasselbe im Vollbild mit Tastatursperre. `vollbild.mjs` bleibt grün.
  - **Umfang:** klein · **Braucht:** B20

- [x] <a id="b3"></a>**B3 · Nach dem Drehen passt sich das Fenster an, alle Flächen bleiben erreichbar** · 25.12.2026 · 84df3458 (Geräteprobe offen)
  - **Behebt:** [BED-01](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-01--nach-dem-drehen-des-ipads-liegen-abbauen-setzen-springen-und-menü-außerhalb-des-bildes) (hoch)
  - **Lösung:** `onViewport()` in `wm.js` begrenzt auch die Größe normaler Fenster. Ein Fenster merkt sich in `w.wish` die Größe, bevor es verkleinert wurde. Neue Breite: `min((w.wish ?? w.rect).w, A.w - 16)`, Höhe ebenso mit `A.h - 16`. Danach wird die Lage so geklemmt, dass das Fenster ganz in `area()` liegt, falls die Größe geändert wurde. Beim Zurückdrehen kommt die alte Größe wieder, `wish` wird dann geleert. Zieht jemand das Fenster selbst größer oder kleiner (`handle`), rastet es ein oder vergrößert es, entfällt `wish` ebenfalls. Ist die Fläche unter 720 breit oder unter 500 hoch, gilt die Regel aus `open()`: Das Fenster wird vergrößert (`snapped = 'max'`, `restoreRect` = bisherige Lage, `autoMax = true`). Wird die Fläche wieder größer und steht `autoMax`, kehrt es zurück. Dieselbe Höhengrenze kommt in `open()` neben `innerWidth < 720`.
  - **Dateien:** `assets/js/os/wm.js:312`, `:440`, `:525`
  - **Fertig, wenn:** Auf 1180 × 820 öffnen, auf 820 × 1180 drehen: alle Touch-Flächen liegen im Bild, keine unter dem Dock. Zurückdrehen: wieder 1100 breit. Dieselbe Prüfung mit einem kleinen Fenster (Notizen), das sich dabei nicht ändern darf. Prüfung als neuer Browserlauf mit einem Profil.
  - **Umfang:** klein · **Braucht:** nichts
  - **Verträglichkeit:** Betrifft alle Fenster von fableOS, nicht nur Glimmertal. Gespeicherte Fensterlagen bleiben gültig. `persist()` sichert `wish` statt der verkleinerten Größe.

- [x] <a id="b2"></a>**B2 · Klicks in Tafeln kommen immer an, auch wenn die andere läuft oder baut** · 25.12.2026 · 7e022cf1
  - **Behebt:** [BED-02](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-02--am-computer-gehen-klicks-in-tafeln-verloren-während-die-andere-läuft-oder-baut) (hoch)
  - **Lösung:** Die Zeichenfunktionen bleiben, wie sie sind. Statt `replaceChildren` gleicht eine Hilfe das neue Bild an die vorhandenen Elemente an. Ein gedrückter Knopf bleibt dadurch dasselbe Element, und der Klick trifft. Eine Probe in Chromium (`korrekturen/proben/proben-b/patch.mjs`, Neubau alle 50 ms, Klick 150 ms) ergab: heute 0 von 20, mit Angleichen 20 von 20. Text und Fokus im Eingabefeld bleiben erhalten.
    - [x] **Hilfe.** Neue Datei `ui/patch.js` mit `patch(parent, kinder)`, Vorlage ist `proben-b/patch.js`. Schlüssel eines Elements: Tag und `data-key`, `data-act`, `data-item`, `data-area`, `data-recipe`, `data-slot`, `data-id`. Gleicher Schlüssel: Attribute, Text und `disabled` anpassen, Kinder ebenso. Kein Treffer: einfügen. Übrig: entfernen. Bei `INPUT` bleibt `value`, solange es den Fokus hat. `null` und `false` fallen weg.
    - [x] **Klickhandler.** Inventar, Werkbank, Kiste und Truhe lesen Klicks schon über `dataset`, dort ist nichts zu tun. In `ui/village.js` und `ui/journal.js` hängen Handler an den Knöpfen. Ihre Helfer `button()` legen den Handler künftig als `el._run` ab und rufen beim Klick `el._run()` auf. `patch` überträgt `_run`. So läuft nie ein veralteter Handler. Die Reiter „Kaufen“ und „Verkaufen“ in `shopCard` nutzen denselben Helfer.
    - [x] **Umstellen.** `replaceChildren` ersetzen in `ui/hud.js:1229` (Schnellleiste), `:1516` und `:1523` (Inventar), `ui/panels.js` in `drawCraft`, `drawCrate` und `drawChest`, `ui/village.js:275` und `ui/journal.js:797`. Das Wiederherstellen von Fokus und Cursor danach bleibt für den Fall, dass ein Element wegfällt.
    - [x] **Karte.** Pins und Legende erhalten feste Schlüssel `data-id` (Kennung des Pins). Die Figurenpunkte verschieben sich dann nur über `style`. Der Klick auf die Karte liest `shownView` und die aktuelle eigene Position statt der Werte aus dem ersten Zeichnen. Die Zeichenfläche `mapCanvas` ist ein festes Element und wird nur umgehängt.
    - [x] **Weniger auslösen.** In `absorb()` (`play.js:297`, `:303`, `:305`) zählt eine Änderung an `inventory` nur, wenn `r.id === actorId`. `paintSlots`, `refreshPanel` und `refreshJournal` laufen dann nicht mehr bei jedem Block der anderen. Gemeinsame Bestände wie Kasse, Truhe und Kiste lösen weiter aus.
  - **Dateien:** `ui/patch.js` (neu, in `parts` im Store-Katalog eintragen), `ui/hud.js`, `ui/panels.js`, `ui/village.js`, `ui/journal.js`, `play.js:285-312`
  - **Fertig, wenn:** Die Messung aus dem Review (`bedienung/skripte/`) mit laufender und bauender Partnerin bei 40, 80, 150 und 250 ms 20 von 20 Klicks zählt, auch im Inventar. Das Namensfeld für Markierungen ist nach drei Sekunden noch dasselbe Element. Eine neue Prüfung für `patch` deckt Einfügen davor, Entfernen, Umordnen und Eingabefelder ab. `1u`, `2u`, `3ui`, `4u`, `7m` und `7u-editor` bleiben grün.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="b6"></a>**B6 · „Testwelt“ und Fensterschließen verlieren keinen Entwurf mehr** · 25.12.2026 · 63b7399a
  - **Behebt:** [BED-05](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-05--testwelt-im-baumeister-wirft-ungesicherte-änderungen-ohne-warnung-weg) (hoch)
  - **Lösung:** `testWorld()` prüft wie `back()` auf `draft.dirty || saving` und öffnet dieselbe Frage. `showAsk(ziel)` merkt sich, wohin es danach geht, und setzt die Texte: bei der Testwelt „Der Entwurf hat Änderungen, die noch nicht gesichert sind. In der Testwelt sind sie zu sehen, im Baumeister gehen sie sonst verloren.“ mit den Knöpfen „Weiterbauen“, „Ohne Sichern testen“ und „Sichern und testen“. Schlägt das Sichern fehl, bleibt der Baumeister offen, die Fehlermeldung steht schon da. Beim Schließen des Fensters kann niemand gefragt werden. `dispose()` sichert dort einen geänderten Entwurf still. Das ist die sichere Seite: Wer verwerfen will, nutzt „Zurück“ und „Verwerfen“. Damit das bei „Verwerfen“ nicht auch greift, übergibt dieser Weg `dispose({ keep: false })`.
  - **Dateien:** `builder/editor.js:224-240`, `:636-660`, `session.js:495-505`
  - **Fertig, wenn:** Umbauen, „Testwelt“: Die Frage kommt. „Sichern und testen“, zurück in den Baumeister: Der Umbau ist da. Umbauen, Fenster schließen, neu öffnen: Der Umbau ist da. „Verwerfen“: Der alte Stand ist da. Prüfung in `browser/0e-ablage.mjs` oder neu.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="d1"></a>**D1 · Der Ton kommt nach jeder Unterbrechung von selbst zurück und schweigt in Pause und Hintergrund** · 24.12.2026 · 55d63a0d (Geräteprobe offen)
  - **Behebt:** [BILD-01](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-01-nach-einer-unterbrechung-bleibt-der-ton-stumm-bis-die-welt-neu-geöffnet-wird), [BILD-10](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-10-musik-spielt-in-der-pause-und-im-hintergrund-weiter) (hoch)
  - **Lösung:** Heute läuft `wake()` nur ein einziges Mal, danach holt niemand den Audiokontext zurück. Neues kleines Modul `audio/context.js` ohne DOM-Zugriff beim Laden: `createAudioGate({ make, visible, now })` besitzt den einen Kontext und bietet `context()`, `wake({ input })`, `hide()`, `dispose()`.
    - `wake()`: Kontext beim ersten Mal anlegen und `sounds.resume()` und `music.resume()` je einmal aufrufen wie heute. Danach bei jedem Aufruf: Ist die Seite sichtbar und `ctx.state` weder `'running'` noch `'closed'` (also `'suspended'` oder der iOS-Zustand `'interrupted'`), `ctx.resume()` aufrufen und einen Fehler still auffangen. Ohne Eingabe höchstens ein Versuch je Sekunde, bei einer Eingabe sofort.
    - Auslöser mit `input: true`: `pointerdown`, `pointerup` und `keydown` auf `el` in der Capture-Phase. `pointerup` ist nötig, weil `pointerdown` bei Berührung nicht in jedem Browser als Eingabe zählt. Auslöser ohne Eingabe: `visibilitychange` auf sichtbar, `pageshow` und `statechange` des Kontexts. Alle Lauscher in `dispose()` abmelden.
    - Vor der ersten Eingabe legen die Auslöser ohne Eingabe keinen Kontext an.
    - Wird die Seite unsichtbar: `ctx.suspend()`. Klang und Musik stehen dann an derselben Stelle und laufen später dort weiter.
    - Telefonat: Läuft auf demselben Gerät ein Gespräch, darf das Spiel es nie stören. Scheitert `resume()`, bleibt das Spiel stumm und versucht es bei der nächsten Eingabe oder Rückkehr erneut, ohne Meldung. Zusätzlich beim Anlegen des Kontexts `navigator.audioSession.type = 'ambient'` setzen, falls vorhanden, damit das Spiel sich zum Gespräch mischt. **Vermutung:** Wie iPadOS das bei FaceTime und Telefon genau behandelt, ist nur am Gerät zu klären. Macht `'ambient'` dort Probleme, entfällt nur diese eine Zeile.
    - Pause: `play.setRunning(false)` ruft `music.hush(true)` und stellt die Dauerklänge `rain` und `water` auf 0. Beim gemeinsamen Sichern (`keep: true`, B8) geschieht das nicht, sonst setzt die Musik jedes Mal kurz aus. `setRunning(true)` ruft `music.hush(false)` und setzt `hudKey.scene` und `waterSound` zurück, damit der nächste Durchgang die Dauerklänge neu stellt. Das Bild läuft in der Pause weiter, deshalb stellt der Klangteil von `frame` Dauerklänge nur, solange `running` gilt. Aufrufe aus dem Spielmenü (`audio(next)`) zählen als Eingabe. Klänge der Bedienung bleiben hörbar.
    - Neu in `audio/music.js`: `music.hush(an)` als eigener Gain-Knoten hinter `master`, in einer Sekunde aus- und eingeblendet, unabhängig von der eingestellten Lautstärke. Der Name `duck` ist vergeben: Auf `glimmer/cutscenes` senkt `music.duck(k)` die Musik unter Sprache. Beide Werte wirken zusammen, sonst hebt das Ende eines Satzes die Pause auf. `audio/voice.js` von dort bekommt den Kontext aus `audio/context.js`.
  - **Dateien:** `audio/context.js` (neu), `play.js:544` bis `play.js:561`, `play.js:1408` (`setRunning`), `play.js:1455`, `audio/music.js:584`, `assets/js/os/store/catalog/spiele.js:98` (`parts`)
  - **Fertig, wenn:** Neue Unit-Prüfung mit Ersatzkontext: Nach `'suspended'` und nach `'interrupted'` ruft Eingabe oder Rückkehr `resume()` auf, ein abgelehntes `resume()` wirft nicht und wird später wiederholt, unsichtbar führt zu `suspend()`, vor der ersten Eingabe entsteht kein Kontext. `2t.test.mjs` und `7t.test.mjs` bleiben grün. Stumme Browserprüfung: `ctx.suspend()` von außen, ein Tastendruck, danach ist der Zustand `running`. Geräteprobe auf iPad und Handy: Anruf annehmen und beenden, Bildschirm sperren und entsperren, jeweils danach Ton, und das Gespräch bleibt durchgehend hörbar.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="p3"></a>**P3 · Der Plan-Stand nennt die Prüfhilfen und die aktuelle Fassung** · 25.12.2026 · ee546914
  - **Behebt:** [GES-15](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-15--der-plan-stand-nennt-die-prüfhilfen-nicht) (niedrig)
  - **Lösung:** Nur Text. Gesucht wird nach dem alten Wortlaut, nicht nach der Zeile.
    - [x] `plan/glimmertal.md:41`, nach „mit zwei Rollenwechseln, zwei Unterbrechungen und einem Start ohne Server.“ einfügen: „Der Lauf nutzt Prüfhilfen: Die Uhr wurde vorgestellt, zwei Stoff, Dünger und eine Glimmerbeere samt Saat wurden in die Weltdatei geschrieben, alle Wächter wurden friedlich gelöst, und die Blickrichtung setzte ein Prüfhaken statt Maus oder Finger.“
    - [x] `:53`, „Zwei getrennte Profile bewirtschafteten den Hof bis zum zweiten Frühling.“ ersetzen durch: „Zwei getrennte Profile bewirtschafteten den Hof gut zwei gerafft gespielte Wochen lang und sprangen danach auf die Tage 29, 43 und 57, bis in den zweiten Frühling. Das volle Jahr rechnet die reine Prüfung `unit/2i-jahr`.“
    - [x] `:320`, „Lokal mit zwei Profilen geprüft am 02.12.2026,“ ersetzen durch: „Lokal am 02.12.2026 mit zwei Profilen gerafft geprüft (gut zwei Wochen gespielt, dann Sprünge auf Tag 29, 43 und 57), das ganze Jahr nur gerechnet,“
    - [x] `:352`, nach „spielen die ganze Geschichte in einer Welt durch“ einfügen: „, mit den im Abschnitt „Stand“ genannten Prüfhilfen“.
    - [x] `:34`, „(`655a49b`, Port 8000): die Vollversion. Store-Fassung 1.0,“ ersetzen durch die dann gültige Fassung, heute „(`bd330c3`, Port 8000): die Vollversion mit Vollbild. Store-Fassung 1.0.1,“.
    - [x] `:39`, am Ende ergänzen: „ · Die Lücken aus Punkt 13 und 17 des Soll-Ist und alle Befunde des Reviews stehen mit Lösung in [Korrekturen](glimmertal/korrekturen.md).“
    - [x] `plan/glimmertal/tests/browser/7a.mjs:351`, Beschriftung „ein Klang je Gerät“ ersetzen durch „auf beiden Geräten gleich viele Klänge, mindestens einer“. Die Prüfung selbst bleibt.
  - **Dateien:** `plan/glimmertal.md:34,39,41,53,320,352`, `plan/glimmertal/tests/browser/7a.mjs:351`
  - **Fertig, wenn:** `grep -n "Prüfhilfen\|gerafft" plan/glimmertal.md` die vier Stellen zeigt, der Verweis auf `korrekturen.md` öffnet und `node --check plan/glimmertal/tests/browser/7a.mjs` fehlerfrei ist. Nach P1 bekommt der erste Satz den Zusatz, welche Wege inzwischen mit echter Bedienung gespielt sind.
  - **Umfang:** klein · **Braucht:** nichts

## Stufe 2 · Verstehen und flüssig spielen

*Ohne neues Protokoll*

- [x] <a id="b17"></a>**B17 · Am Tablet nennen Texte Flächen, am Computer Tasten** · 26.12.2026 · 63f40630
  - **Behebt:** [BED-15](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-15--texte-nennen-am-tablet-tasten-die-es-dort-nicht-gibt), [GESCH-25](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-25--das-gestenrad-nennt-am-tablet-die-taste-esc) (niedrig)
  - **Lösung:** Zwei Helfer in `ui/hud.js`. `touchOn(el)` ist wahr, wenn die Spielfläche `.glim-input` eine `.glim-touch` als Kind hat. `controlText(act, touch)` liefert „Taste T“ oder „Fläche „Faden““, die Namen kommen aus `KEYS` und `LABELS` (`LABELS` dafür exportieren). Texte:

    | Stelle | alt | neu |
    |---|---|---|
    | `setDown`, die andere liegt | „Die andere ist gefallen – hol sie mit dem Faden (T) · 12 s“ | „{Name} ist gefallen. Hilf mit dem Glimmerfaden auf ({controlText}) · 12 s“ |
    | `setDown`, selbst gefallen | „Die andere kann dich mit dem Glimmerfaden wieder aufhelfen · noch 12 s“ | „{Name} kann dir mit dem Glimmerfaden aufhelfen · noch 12 s“ |
    | Gestenrad, Mitte | „Esc schließt“ | Touch: „Hier schließen“, sonst unverändert |

    `setDown` erhält dafür `name`, ohne Namen steht „Die andere“. Das Gestenrad setzt den Text bei jedem `open()`.
  - **Dateien:** `ui/hud.js:1417-1445`, `ui/avatar.js:446`, `ui/input.js:132`, `play.js` (Aufruf von `setDown`)
  - **Fertig, wenn:** Unit-Prüfung für `controlText`. Im Browser mit Touch enthält kein sichtbarer Text „Esc“, „(T)“ oder „Taste“.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="b1"></a>**B1 · Jede Ablehnung in der Geschichte nennt den wahren Grund** · 27.12.2026 · 98c2d11d
  - **Behebt:** [GESCH-06](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-06--aufsteigen-im-finale-verweist-auf-die-hofprobe-im-startmenü), [GESCH-10](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-10--mehrere-ablehnungen-im-tagebuch-nennen-den-falschen-grund), [SP1-03](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-03--wer-beim-wächter-zweimal-schlägt-liest-noch-nicht-so-weit--schau-morgen-wieder), [SP1-04](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-04--zu-weit-weg-obwohl-man-genau-richtig-steht-gemeint-ist-die-mitspielerin), [SP1-17](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-17--der-steinruf-antwortet-mit-sätzen-über-beete), [SP1-23](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-23--dieser-kapitelschritt-ist-noch-gesperrt-wenn-nur-die-mitspielerin-fehlt), [SP2-21](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-21--an-der-krone-verlangt-das-spiel-den-faden-am-tor) (hoch)
  - **Lösung:** Drei Änderungen. Die Regeln melden, wenn es an der anderen liegt. Eine Funktion wählt den Satz. Die Gaben bekommen eigene Sätze.
    - [x] **Regel.** `REASONS` in `sim/actions.js` hinten um `partner_away` ergänzen. `available()` in `sim/story.js` erhält als letzten Parameter die handelnde Figur. Scheitert eine **andere** Figur mit `out_of_reach` oder `no_sight`, lautet der Grund `partner_away`. Alle anderen Gründe bleiben. Aufrufer: `otherFailure` und `sharedFailure` in `agree`, dazu `attack`. `attack` prüft zuerst die handelnde Figur, dann die andere. In `travel` meldet die Prüfung mit `TRAVEL_NEAR` ebenfalls `partner_away`.
    - [x] **Satzwahl.** Neue reine Funktion `storyReason(reason, { kind, payload, step, view, peaceful, partner, thread })` in `ui/hud.js`, Ergebnis Satz oder `null`. `step` ist der laufende Schritt aus `STORY_CHAPTERS`, `partner` der Name der anderen oder „Die andere“, `thread` der Text „Taste T“ oder „Fläche „Faden““ (B17). `settle()` in `play.js` bildet damit **einen** Satz: `storyReason(…) ?? reasonText(reason, kind)`. Er gilt im Tagebuch **und** im Spielbild. Die Tabelle `needs` und die Sonderfälle in `play.js:664-676` entfallen. Im Dorfgespräch bleibt „Dafür braucht ihr mehr Ruf.“, künftig auch im Spielbild darunter.
    - [x] **Feste Sätze.** `REASONS` und `ACTION_REASONS` nach der zweiten Tabelle ändern.
    - [x] **Stand der Zustimmung.** `journalData()` liefert `away: { [actorId]: true }` für jede Figur, die bei `stations` zugestimmt hat und deren Auge weiter als `config.reach` von der Mitte ihrer Station entfernt ist. Die Liste zeigt dann „Erste Station · bestätigt, aber nicht mehr am Platz“. `away` gehört in die Signatur von `render()`. Die Zustimmung verfällt nicht.

    Sätze aus `storyReason` (`{P}` = Name der anderen). Spätere Einträge ersetzen einzelne Zeilen: W2 die zu `story.strike`, G2 die zu Stationen samt `away`, H2 die zu fehlendem Material am Ballon:

    | Lage | Unterscheidung im Code | alt | neu |
    |---|---|---|---|
    | Ballon, nicht beide im Korb | `locked`, `when.op === 'bothAtMark'` | „… starte die Hofprobe im Startmenü.“ / „Dieser Kapitelschritt ist noch gesperrt.“ | „Steigt beide in den Korb, dann geht es los.“ |
    | Altwald ohne Faden | `locked`, `threadAtMark`, Kapitel `altwald` | „… am Tor halten, bis beide zugestimmt haben.“ | „Eine von euch muss den Glimmerfaden auf den Boden am Tor halten ({thread}), bis ihr beide zugestimmt habt.“ |
    | Krone ohne Faden | `locked`, `threadAtMark`, Kapitel `finale` | wie Altwald | „Eine von euch muss den Glimmerfaden auf das Herz der Krone halten ({thread}), bis ihr beide zugestimmt habt.“ |
    | Material fehlt, beide brauchen es | `locked`, `hasItem`, `who: 'both'` | „Für die Brücke braucht jede Figur fünf Holzplanken.“ | „Jede von euch braucht {min} × {Gegenstand}.“ |
    | Material fehlt, eine genügt | `locked`, `hasItem`, `who: 'any'` | Schritttext | „Eine von euch muss {min} × {Gegenstand} dabeihaben.“ |
    | Heddas Auftrag offen | `locked`, `questDone` | unverändert | „Erfüllt zuerst Heddas Auftrag in Lindhain.“ |
    | Schritt schon vorbei | `locked`, `payload.stepId !== view.id` (zuerst prüfen) | „… noch gesperrt.“ | „Diesen Schritt habt ihr schon geschafft.“ |
    | Schlag im friedlichen Spiel | `locked`, `story.strike`, `peaceful` | „… noch gesperrt.“ | „Im friedlichen Spiel löst ihr den Wächter im Tagebuch.“ |
    | sonst gesperrt | `locked`, `story.agree` oder `story.strike` | „… noch gesperrt.“ | „Das geht bei diesem Schritt noch nicht.“ |
    | zweimal geschlagen | `not_ready`, `story.strike` | „Noch nicht so weit – schau morgen wieder.“ | „{P} ist dran. Ihr schlagt abwechselnd.“ |
    | Stein ohne Boden gerufen | `not_ready`, `story.agree`, `purpose === 'relocate'` | „Die andere Figur ist am Zug.“ | „Dort fehlt fester Boden. Wähle eine freie Stelle auf dem Boden.“ |
    | andere fehlt am Wächter | `partner_away`, `story.strike` | „Zu weit weg.“ | „{P} steht noch nicht nah genug am Wächter. Schlagen geht nur, wenn ihr beide dort seid.“ |
    | andere hat ihre Station verlassen | `partner_away`, `purpose === 'stations'` | „Zu weit weg.“ | „{P} hat bestätigt, steht aber nicht mehr am Platz. Es geht weiter, wenn ihr beide an eurer Station seid.“ |
    | andere erreicht das Rufziel nicht | `partner_away`, `purpose === 'relocate'` | „Zu weit weg.“ | „{P} erreicht diese Stelle nicht. Stellt euch beide in die Nähe.“ |
    | andere fehlt sonst | `partner_away`, `story.agree` | „Zu weit weg.“ | „{P} ist noch zu weit weg. Kommt beide zum Leuchtpunkt.“ |
    | andere fehlt am Ballon | `partner_away`, `story.travel` | „Zu weit weg.“ | „{P} steht noch nicht am Korb. Kommt beide zum Ballon.“ |
    | selbst zu weit | `out_of_reach`, `story.agree` / `story.strike` | „Zu weit weg.“ | „Geh näher an den Leuchtpunkt.“ / „Geh näher an den Wächter.“ |

    Feste Sätze:

    | Kennung | alt | neu |
    |---|---|---|
    | `locked` allgemein | „Das geht hier noch nicht – starte die Hofprobe im Startmenü.“ | „Das geht hier noch nicht.“ |
    | `not_ready` allgemein | „Noch nicht so weit – schau morgen wieder.“ | „Noch nicht so weit.“ |
    | `not_ready` bei `craft.collect`, `animal.collect`, `hive.collect` | allgemeiner Satz | „Noch nicht so weit – schau morgen wieder.“ |
    | `not_ready` bei `village.quest.complete` | allgemeiner Satz | „Nehmt den Auftrag zuerst an.“ |
    | `not_ready` bei `village.festival` | allgemeiner Satz | „Gerade ist kein Fest.“ |
    | `partner_away` allgemein | – | „Die andere ist noch zu weit weg.“ |
    | `gift.stone` · `not_tillable` | „Hier geht kein Beet …“ | „Der Steinruf wirkt nur auf Gras, Erde, Stein, Sand und Kies.“ |
    | `gift.stone` · `occupied` | „Da ist schon etwas.“ | „Über dem Block muss es frei sein.“ |
    | `gift.light` · `not_tillable` | „Hier geht kein Beet …“ | „Lichtsaat wächst nur auf Gras oder Erde.“ |
    | `gift.light` · `nothing_there` | „Da ist nichts.“ | „Hier wächst keine Lichtsaat.“ |
    | `gift.water` · `no_water` | „Kein Wasser da – füll die Kanne am Bach.“ | „Hier ist kein Wasser, das du auflösen kannst.“ |
    | `form.place` · `occupied` | „Da ist schon etwas.“ | „In der Fläche steht schon etwas.“ |
    | `form.place` · `out_of_reach` | „Zu weit weg.“ | „Ein Ende liegt zu weit weg. Geh näher heran.“ |
    | `form.place` · `no_material` | „Kein Material mehr.“ | „Dein Material reicht nicht für die ganze Fläche.“ |
    | `form.place` · `invalid` | „Das passt so nicht.“ | „Der Formstab setzt nur Linien und flache Flächen.“ |
  - **Dateien:** `sim/actions.js:66`, `sim/story.js:520`, `:695`, `:714`, `:725`, `:775`, `ui/hud.js:122-222`, `play.js:640-678`, `play.js:459`, `ui/journal.js:430`, `:475`, Prüfungen `tests/unit/4g-regeln.test.mjs:169` und `:177`, `6fin.test.mjs:330`, `6u.test.mjs:189`
  - **Fertig, wenn:** Eine neue Unit-Prüfung geht jede Tabellenzeile durch: Regel ausführen, Satz vergleichen. Die drei genannten Stellen erwarten danach `partner_away`, `6u` den neuen allgemeinen Satz. Im Browser: zweimal schlagen, allein aufsteigen und eine Station verlassen, jeweils mit offenem und geschlossenem Tagebuch.
  - **Umfang:** mittel · **Braucht:** B17
  - **Verträglichkeit:** Spielstand und Protokollfassung bleiben, `result.reason` ist freier Text. Hat nur die Gastgeberin die neue Fassung, zeigt der Gast bis zum Aktualisieren den rohen Code `partner_away`. Hat sie nur der Gast, liest er bei „zu weit weg“ weiter keinen Hinweis auf die andere. Beides stört, bricht aber nichts.

- [x] <a id="b9"></a>**B9 · Q ohne Ziel bleibt still, Herstellen von Hand hat einen eigenen Platz** · 26.12.2026 · 82896db2
  - **Behebt:** [SP1-10](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-10--q-ins-leere-öffnet-immer-das-große-herstellen-fenster) (mittel)
  - **Lösung:** In `useAct()` entfällt der Zweig, der ohne Ziel die Tafel „Von Hand herstellen“ öffnet, samt Parameter `idle`. Neu ist die Aktion `craft` mit `KEYS.craft = 'KeyC'`, C ist im Spiel frei. Sie öffnet `openPanel({ kind: 'craft', station: null, pos: null })`, ein zweites C schließt. Im Kopf des Inventars steht neben „×“ der Knopf „Von Hand herstellen“ (`data-act="craft"`, neuer Rückruf `onCraft`). So geht es auch am Tablet, ohne eine weitere Fläche. In der Tafel zeigt der Fuß „Ohne Werkstatt geht nur Einfaches.“ wie bisher.
  - **Dateien:** `play.js:738-742`, `:998`, `ui/input.js:45-60`, `ui/hud.js:1464-1490`, Kopfkommentar `play.js`
  - **Fertig, wenn:** Q neben ein Beet drücken: nichts öffnet sich. C und der Knopf im Inventar öffnen die Tafel, Futter und Dünger lassen sich herstellen. Prüfungen, die Q ohne Ziel zum Herstellen nutzen, wechseln auf C.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="b12"></a>**B12 · Fotos gehen auch am Tablet** · 26.12.2026 · 9d57dd77
  - **Behebt:** [BED-10](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-10--fotos-lassen-sich-am-ipad-nicht-aufnehmen) (mittel)
  - **Lösung:** Neuer Eintrag „Foto aufnehmen“ im Spielmenü, nach „Figur gestalten“. Er schließt das Menü und ruft `play.photo()` auf, die Partie gibt die Funktion dafür frei. Das Bild zeigt die Welt ohne Menü und ohne HUD, denn `stage.capture()` nimmt nur die Zeichenfläche auf. Die Meldung heißt „Foto gesichert. Du findest es in der App Fotos unter „Glimmertal“.“ statt des Dateinamens.
  - **Dateien:** `session.js:690`, `play.js:985-996`, `:1466`
  - **Fertig, wenn:** Mit Touch: Menü, „Foto aufnehmen“, die Datei liegt unter `~/Bilder/Glimmertal/` und zeigt kein Menü. P arbeitet wie bisher.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="b4"></a>**B4 · Neulinge lernen die Steuerung beim Spielen und finden sie jederzeit wieder** · 26.12.2026 · f27ffb19
  - **Behebt:** [BED-03](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-03--das-spiel-erklärt-seine-steuerung-nirgends), [GES-10](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-10--das-spiel-erklärt-seine-steuerung-nirgends), [SP1-01](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-01--das-spiel-erklärt-nirgends-wie-man-es-bedient), [SP1-02](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-02--in-der-geschichte-nennt-niemand-die-taste-für-den-glimmerfaden), [SP2-19](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-19--steuerung-und-gaben-erklärt-niemand) (hoch)
  - **Lösung:** Drei Teile aus einer Quelle. Neue Datei `ui/controls.js` hält alle Texte, getrennt nach Tastatur und Touch. Welche Fassung gilt, sagt `touchOn()` aus B17.
    - [x] **Hinweise beim ersten Spielen.** Ein Kasten oben in der Mitte (`div.glim-hud-teach`, `role="status"`) zeigt immer genau einen Hinweis. Er sperrt nichts. Ist die Handlung getan, erscheint nach einer Sekunde der nächste. Nach 45 Sekunden ohne die Handlung geht es ebenfalls weiter. Ein Knopf „Hinweise aus“ beendet die Reihe. Offene Tafeln verdecken den Kasten, seine Zeit läuft dann nicht.

      | Nr. | Tastatur | Touch | getan, wenn |
      |---|---|---|---|
      | 1 | „Klick ins Bild und schau dich mit der Maus um. Mit **W A S D** läufst du.“ | „Zieh links im Bild zum Laufen und rechts zum Umsehen.“ | 3 Blöcke gelaufen und Blick um 30 Grad gedreht |
      | 2 | „**Leertaste** springt.“ | „**Springen** liegt rechts unten.“ | gesprungen |
      | 3 | „**Linksklick** baut ab, **Rechtsklick** setzt. Mit **1** bis **9** wählst du, was du in der Hand hast.“ | „**Abbauen** und **Setzen** liegen rechts. Tipp unten auf die Leiste, um zu wählen, was du in der Hand hast.“ | eigene Aktion `block.remove` oder `block.set` angenommen |
      | 4 | „**Q** benutzt, was du ansiehst: Leute, Felder, Truhen.“ | „**Benutzen** wirkt auf das, was du ansiehst: Leute, Felder, Truhen.“ | „Benutzen“ mit Ziel ausgelöst |
      | 5 | „**E** öffnet dein Inventar.“ | „**Inventar** liegt links unten.“ | Inventar geöffnet |
      | 6 | „**J** öffnet das Tagebuch. Dort steht, wie eure Geschichte weitergeht.“ | „**Tagebuch** liegt oben links. Dort steht, wie eure Geschichte weitergeht.“ | Tagebuch geöffnet |
      | Schluss, 8 Sekunden | „Alle Tasten stehen im Menü unter „Steuerung“. Das Menü öffnet **Esc**.“ | „Alles Weitere steht im Menü oben rechts unter „Steuerung“.“ | – |

    - [x] **Hinweise, wenn etwas Neues kommt.** Je einmal, im selben Kasten, 12 Sekunden. Die Zeilen 1 und 3 gelten nur, bis [G7](#g7) steht: G7 meldet jede neue Gabe mit eigener Bedienung und übernimmt dafür die Texte aus `ui/controls.js`. So kommt nie dieselbe Meldung zweimal.

      | Anlass | Tastatur | Touch |
      |---|---|---|
      | `ability.thread` erscheint | „Neu: der Glimmerfaden. Schau eine Stelle an und drück **T**. Noch einmal **T** löst ihn.“ | „Neu: der Glimmerfaden. Schau eine Stelle an und tipp **Faden**. Noch einmal tippen löst ihn.“ |
      | erster Bauvorschlag der anderen | „{Name} schlägt dir etwas zum Bauen vor. **R** nimmt es an.“ | „{Name} schlägt dir etwas zum Bauen vor. **Annehmen** setzt es.“ |
      | erste Gabe mit Knopf „benutzen“ | „Neue Gabe: Wähl sie im Tagebuch unter „Gaben“. Dann wirken **Linksklick** und **Rechtsklick** mit ihr.“ | „Neue Gabe: Wähl sie im Tagebuch unter „Gaben“. Dann wirken **Abbauen** und **Setzen** mit ihr.“ |

    - [x] **Seite „Steuerung“.** Eine Tafel wie die anderen, mit `panelKeys`, Esc und „Fertig“. Erreichbar im Spielmenü (nach „Figur gestalten“ und „Foto aufnehmen“), im Startmenü als Knopf neben „Vollbild“ und in der Menüleiste unter „Spiel“ (`glimmer.js` · `menus()`). Sie zeigt die Fassung des Geräts. Hat das Gerät beides, schaltet ein Knopf „Tastatur“ / „Touch“ um.

      | Was | Tastatur | Touch |
      |---|---|---|
      | Laufen | W A S D oder Pfeiltasten | links ziehen |
      | Umsehen | Maus, nach einem Klick ins Bild | rechts ziehen |
      | Springen | Leertaste | Springen |
      | Abbauen und schlagen | Linksklick | Abbauen |
      | Setzen | Rechtsklick | Setzen |
      | Gegenstand wählen | 1 bis 9 oder Mausrad | auf die Leiste tippen |
      | Benutzen, ansprechen, öffnen | Q | Benutzen |
      | Inventar | E | Inventar |
      | Von Hand herstellen | C | im Inventar |
      | Tagebuch und Karte | J | Tagebuch |
      | Glimmerfaden halten und lösen, der anderen aufhelfen | T | Faden |
      | Bauvorschläge zeigen statt bauen | F | Vorschlag |
      | Vorschlag annehmen | R | Annehmen |
      | Geste zeigen | G | Geste |
      | Ansicht wechseln | V | Kamera |
      | Foto | P | Menü, „Foto aufnehmen“ |
      | Menü | Esc | oben rechts |

      In engen Räumen wechselt die Ansicht künftig von selbst, siehe [D5](#d5). Zeilen für noch gesperrte Dinge tragen den Zusatz „später“ (Faden ohne `ability.thread`).
    - [x] **Taste beim Schritt.** `play.js:1348` setzt `control` nicht mehr immer auf `null`. Hat der laufende Schritt `when.op` gleich `threadAtMark` oder `threadOn` und hält noch niemand den Faden (`role === null`), gilt `control: 'thread'`. Dann zeigt das Spielbild neben dem Schritt „T Faden“ oder die Fläche „Faden“, wie in der Hofprobe. Sonst bleibt `null`. Wie und wo man zustimmt, zeigt [G1](#g1) an derselben Stelle.
    - [x] **Taste bei den Gaben.** Unter „Gaben“ im Tagebuch steht beim Glimmerfaden „Freigeschaltet · Taste T“ oder „Freigeschaltet · Fläche „Faden““, bei den anderen „Freigeschaltet · unten auswählen“.

    Der Stand liegt je Gerät unter `glimmer.hilfe` = `{ v: 1, step, seen: [], off }` im `store` aus `core/util.js`. Wer schon spielt, erledigt die sechs Hinweise nebenbei.
  - **Dateien:** `ui/controls.js` (neu, in `parts` eintragen), `ui/hud.js` (Kasten, `setTeach`), `play.js:902`, `:998`, `:1348`, `session.js:678`, `ui/start.js`, `glimmer.js` · `menus`, `ui/journal.js:501`, `tests/lib.mjs`
  - **Fertig, wenn:** Ein Browserlauf mit leerem Speicher zeigt alle sechs Hinweise nacheinander, einmal mit Tastatur und einmal mit Touch. Nach dem Neuladen kommen sie nicht wieder. Im Altwald steht bei Schritt 3 „T Faden“. Eine Unit-Prüfung gleicht die Seite mit `KEYS` ab: Jede Taste aus `KEYS` kommt vor. `tests/lib.mjs` setzt vor dem Start `glimmer.hilfe` auf `{ v: 1, off: true }`, damit die übrigen Läufe unverändert bleiben.
  - **Umfang:** groß · **Braucht:** B5, B9, B12, B17

- [x] <a id="b10"></a>**B10 · Beim ersten Betreten einer Welt gestaltet jede ihre Figur** · 26.12.2026 · 4762fe95
  - **Behebt:** [SP1-21](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-21--der-figuren-editor-wird-nie-angeboten) (mittel)
  - **Lösung:** Jede neue Welt trägt schon ein Aussehen: `newWorld` schreibt `DEFAULT_LOOKS` für beide Plätze. Maßgeblich ist deshalb, ob noch niemand gewählt hat: `rec.look[actorId]` fehlt, oder es gleicht `defaultLook(slot)` und hat keinen Namen. Dann öffnet die Partie beim ersten `setRunning(true)` einer Geschichtswelt den Figuren-Editor. Er bekommt den Text „So sieht dich die andere. Du kannst das später im Menü unter „Figur gestalten“ ändern.“, das Namensfeld hat den Fokus, der zweite Knopf heißt „Später“ statt „Abbrechen“. „Später“ merkt sich das Gerät unter `glimmer.figur.<worldId>`, danach fragt das Spiel nicht mehr. Die Welt läuft dabei weiter, wie heute beim Gestalten über das Menü. Erst nach dem Schließen beginnen die Hinweise aus B4. Steht `glimmer.hilfe.off`, öffnet sich nichts (Prüfungen).
  - **Dateien:** `play.js:375-388`, `:1408`, `ui/avatar.js`
  - **Fertig, wenn:** Neue Welt zu zweit: Beide sehen den Editor. „Später“ und neu laden: Er kommt nicht wieder. Eine Welt mit gewähltem Aussehen oder Namen öffnet ihn nie, eine frische Welt mit `DEFAULT_LOOKS` öffnet ihn.
  - **Umfang:** klein · **Braucht:** B4
  - **Verträglichkeit:** Bestehende Welten mit unverändertem Aussehen ohne Namen fragen je Gerät einmal. Sobald A5 steht, spielt S04 zuerst, dann öffnet der Editor.

- [x] <a id="b7"></a>**B7 · Morgenkarte und Abspann geben die Maus frei und bleiben stehen** · 26.12.2026 · 8c3669fd
  - **Behebt:** [BED-07](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-07--die-morgenkarte-verschwindet-beim-laufen-sofort-und-ein-klick-darauf-baut-das-haus-ab) (mittel)
  - **Lösung:** `morning()` ruft vor `hud.showSummary` `calm()` auf. Ebenso `credits.offer` und `credits.play`, sobald sie wirklich öffnen. `offer` gibt dafür zurück, ob es geöffnet hat. Das HUD erhält `summaryOpen()` und `closeSummary()`. `viewOpen()` berücksichtigt die Karte, `closeTop()` schließt sie zuerst. Damit wirkt kein Klick mehr auf die Welt. Der Tastenhandler der Karte beachtet wiederholte Tasten nicht: `(e) => { if (!e.repeat) closeSummary(); return true; }`. Zusätzlich schließt in den ersten 600 ms nur der Klick auf „Weiter“, damit ein gerade gedrücktes W die Karte nicht wegwischt.
  - **Dateien:** `ui/hud.js:1155-1166`, `play.js:348-362`, `:577-591`, `:1346`, `ui/credits.js`
  - **Fertig, wenn:** Mit gehaltenem W und eingefangener Maus schlafen gehen: Die Karte steht nach zwei Sekunden noch, der Zeiger ist frei, ein Klick auf die Karte ändert keinen Block. Der Abspann ist mit der Maus bedienbar. `2i-hof.mjs:117` bleibt grün.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="g1"></a>**G1 · Zustimmen und Bedienen geht mit „Benutzen“ direkt am Ziel, und beide sehen, wer schon bereit ist** · 27.12.2026 · f3649a35, fdbb7cee, aef0a473 (echte Geräte offen)
  - **Behebt:** [GESCH-03](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-03--nirgends-steht-dass-man-im-tagebuch-zustimmt-und-die-partnerin-erfährt-nicht-dass-man-wartet), [BED-04](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-04--niemand-sagt-dass-die-geschichte-nur-über-einen-knopf-im-tagebuch-weitergeht), [SP1-07](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-07--die-mitspielerin-merkt-nicht-dass-die-andere-zugestimmt-hat), [SP1-09](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-09--nehmt-die-hebel-in-der-welt-gibt-es-keinen-hebel-bedient-wird-im-tagebuch) (hoch)
  - **Lösung:** Die Regel `story.agree` bleibt unverändert, neu ist nur der Weg dorthin.
    - **Ziel finden.** Neue reine Funktion `storyTargetAt({ eye, dir, limit, view, records })` in `sim/story.js`, gebaut wie `guardianAt` in `sim/encounters.js`: Strahl gegen einen Kasten um die Markenzelle (1 Block nach jeder Seite, 2 hoch), höchstens 5 Blöcke weit und höchstens 1 Block hinter der ersten Wand. Bei zwei Stationen prüft sie `mark` und `partnerMark` und liefert die getroffene. So muss niemand Koordinaten vergleichen.
    - **Benutzen.** `useNow()` in `play.js` fragt sie direkt nach `sight.person` und vor Fest, Wildnis und Hof ab. Ergebnis ist `{ kind: 'story.agree', payload, verb, what }`. Damit öffnet das Fass am Spiegelsee nicht mehr die Herstelltafel. Bei `encounter` in friedlicher Spielweise öffnet „Benutzen“ die Kapitelseite des Tagebuchs, bis die Entscheidung in der Szene aus A4 da ist. Der Schritt `abspann` bleibt beim Abspann.
    - **Reihenfolge, Zusatz vom 27.12.2026 (k15).** Versandkiste, Truhe, Werkbank und andere Herstellplätze, Bett, Trog, Bienenstock, Uhr und Saatquelle gehen dem Leuchtpunkt vor, wenn sie direkt im Blick sind und außerhalb seines Kastens stehen. Im Kasten bleibt es bei der Reihenfolge oben, das Fass an den Schleusenrädern löst also weiter das Zustimmen aus. Mit Hacke, Saat oder Kanne in der Hand gehen auch Hacken, Säen, Gießen und Ernten außerhalb des Kastens vor (k20), sonst ginge vom Startplatz im Prolog aus gar kein Feld. Mit anderem in der Hand gehen sie nie vor.
    - **Beschriftung.** Neues Schrittfeld `use: { verb, what, partner? }` (je höchstens 24 Zeichen, von `validateChapter` geprüft). `partner` trägt ein zweites `{ verb, what }` für die zweite Station, wenn sie anders heißt. Ohne Angabe: „Bereit melden · Story-Stein“.

      | Schritt | Text am Fadenkreuz |
      | --- | --- |
      | `start` in jedem Kapitel | Bereit melden · Story-Stein |
      | prolog `bruchlandung`, `ankunft`, `glimmerfaden` | Umsehen · Landeplatz / Bereit melden · Marktplatz / Hälften halten · Hofweg |
      | altwald `bruecke`, `schrein`, `gabe` | Reparieren · Alte Brücke / Öffnen · Schrein / Annehmen · Formstab |
      | spiegelsee `schleuse`, `gabe` | Drehen · Schleusenrad / Annehmen · Wasserform |
      | kammgebirge `erzader`, `winde`, `gabe` | Untersuchen · Erzader / Halten · Winde und Lösen · Gegengewicht / Annehmen · Steinruf |
      | daemmermoor `gabe` | Annehmen · Lichtsaat |
      | finale `ballon`, `inseln`, `vereint`, `gabe` | Flicken · Ballon / Spielen · Windharfe / Zusammenfügen · Herz der Krone / Annehmen · Freies Formen |

    - **Warten sichtbar machen.** `play.js` leitet aus `view.votes` das Feld `ready` ab: `none`, `me`, `other`. `STEP_FIELDS` in `ui/hud.js` nimmt es auf, `drawStep` zeigt eine eigene Zeile unter dem Text:
      - niemand: „Geht beide hin: {Taste} {Verb}“, bei Touch mit dem Zeichen der Fläche „Benutzen“
      - nur ich: „Du bist bereit. Jetzt fehlt noch {Name}.“
      - nur die andere: „{Name} ist bereit und wartet auf dich.“ Dazu einmal dieselbe Meldung über `setStatus`, der vorhandene Zustimmungsklang und ein Punkt am Knopf „Tagebuch“.
      - Ohne Namen steht „die andere“. Namen liefert `playerNames`.
    - **Tagebuch.** Die Knöpfe `agree` bleiben als zweiter Weg. Die Stationsknöpfe entfallen mit G2, dort steht nur noch der Stand.
    - **Text.** Der Prologschritt „Haltet die Hälften zusammen: Ein heller Faden verbindet euch“ klang nach der Fadentaste. Neuer Wortlaut in G6.
  - **Dateien:** `sim/story.js` (neben `travelUse`), `play.js:707`, `play.js:1333-1348`, `ui/hud.js:317`, `ui/hud.js:1172`, `ui/journal.js:468-484`, `content/chapters/*.js`
  - **Fertig, wenn:** Zwei Profile Prolog und Altwald spielen, ohne das Tagebuch zu öffnen. Stimmt eine zu, steht das auf dem anderen Gerät innerhalb einer Sekunde. Reine Prüfung für `storyTargetAt`: jede Marke aller Kapitel ist vom Standplatz aus treffbar, hinter einer Wand nicht. Die Browserläufe `4u`, `5i`, `6i`, `7q` drücken Q statt der Tagebuchknöpfe.
  - **Umfang:** mittel · **Braucht:** B1 (Wortlaute der Ablehnungen), B17 (Tasten und Flächen), B9 (ändert dieselbe Stelle in `useAct()`)

- [x] <a id="g7"></a>**G7 · Jedes Kapitel endet mit einer Karte: was geschafft ist, was ihr bekommen habt und wohin es geht** · 27.12.2026 · 9eaf9f3d, fdbb7cee
  - **Behebt:** [GESCH-02](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-02--auflösung-und-wegweiser-am-ende-jedes-kapitels-erscheinen-nicht-auf-dem-spielbildschirm), [SP1-11](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-11--neue-gaben-kommen-ohne-ein-wort-außer-dem-formstab), [SP2-23](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-23--kleidung-und-andenken-bekommt-man-ohne-es-zu-merken), [SPASS-03](berichte/review/2026-12-22/spass/BERICHT.md#spass-03--eure-steinhälften-leuchten-wenn-ihr-euch-nahe-seid-und-niemand-sagt-es-euch) (hoch)
  - **Lösung:** S01 zeigt nur den Namen der Gabe, nicht ihre Bedienung. Abschlusstext und Wegweiser kommen in keiner Szene vor.
    - `storyView` bleibt. `play.js` merkt sich je Kapitel den letzten Stand. Wechselt ein Kapitel auf seinen letzten Schritt, öffnet `hud.showChapter(…)` eine Karte im Stil der Morgenkarte (`openSummary`), auf jedem Gerät für sich. Sie schließt nur auf Klick, Tipp oder Taste, nicht von selbst. Beim Laden erscheint sie nicht.
    - Aufbau: „{Kapitel} · geschafft“ · Text von `frei` · Gabe mit Bedienung · Andenken im Kleiderschrank · Wegweiser.
    - **Gabe** erscheint sofort als Meldung, aber nur, bis S01 läuft. Danach zeigt S01 den Namen und diese Karte die Bedienung, sonst käme dieselbe Gabe viermal (G5). Die Sonderzeile für den Formstab (`play.js:308`) wird zur Tabelle. Die Hinweise zu Faden und erster Gabe aus B4 entfallen damit, die Texte liegen in `ui/controls.js` und nennen am Tablet Flächen:
      - Glimmerfaden: „Ihr habt den Glimmerfaden. {Taste T} spannt ihn auf die Stelle, die du ansiehst.“
      - Formstab: „Ihr habt den Formstab. Im Tagebuch unter Gaben benutzen: Er setzt ganze Linien und Flächen.“
      - Wasserform: „Ihr habt die Wasserform. Im Tagebuch unter Gaben benutzen: Setzen legt eine Quelle, Abbauen nimmt sie fort.“
      - Steinruf: „Ihr habt den Steinruf. Im Tagebuch unter Gaben benutzen: Setzen hebt den Boden, Abbauen senkt ihn.“
      - Lichtsaat: „Ihr habt die Lichtsaat. Im Tagebuch unter Gaben benutzen: Auf Gras oder Erde gepflanzt, hält sie Schatten fern.“
      - Freies Formen: „Ihr könnt frei formen. Im Tagebuch unter Gaben benutzen: zwei Ecken wählen, dann kopieren, drehen, spiegeln.“
    - **Andenken:** „Neu im Kleiderschrank: {Blattkranz}.“ aus `WARDROBE` mit `source.kind === 'chapter'`, daneben der Knopf „Anziehen“. Er öffnet den Figuren-Editor mit dem Stück schon ausgewählt, „Speichern“ übernimmt es.
    - **Kleidung im Inventar.** Gegenstände `item.wear.*` stehen unter der eigenen Überschrift „Kleidung“ statt unter „Material“. Ist einer gewählt, gibt es denselben Knopf „Anziehen“.
    - **Die Steinhälften.** Auf der Karte des Prologs steht unter der Gabe: „Kommt euch nahe, dann leuchten eure Hälften.“ Stehen beide danach zum ersten Mal höchstens drei Blöcke beieinander, während es dunkel ist, kommt einmal je Gerät die Meldung „Schau auf eure Anhänger.“ S06 kann denselben Satz als letzten Text tragen.
    - **Wegweiser:** `compass()` aus `ui/journal.js`, gerechnet vom Hof zum Story-Stein des nächsten Kapitels: „Weiter geht es am Story-Stein. Der Spiegelsee liegt vom Hof aus im Süden.“ Sobald G4 gebaut ist, heißt der erste Satz „Weiter geht es bei Ole in Lindhain.“ Eine feste Richtung im Text wäre in Welten mit ausgewichenen Orten falsch.
    - **Neue Abschlusstexte** (höchstens 120 Zeichen):
      - prolog: „Weidenhang ist euer Zuhause, und zwischen euch spannt sich ein Licht. Aber im Altwald ist es still geworden.“
      - altwald: „Die Vögel sind zurück. Der Wächter sagt, die Wurzeln führen zum Baum. Eine verschwindet unter dem See.“
      - spiegelsee: „Das alte Dorf ruht wieder, und der See erinnert sich. Die Wurzel führt weiter, tief unter den Berg.“
      - kammgebirge: „Das Licht im Berg ist frei. Nur über dem Moor steht noch Nebel, und jemand ruft darin.“
      - daemmermoor: „Die Wächterin hat heimgefunden. Euer Stein gehört in die Krone des Leuchtbaums, hoch über den Wolken.“
      - finale: „Das Tal leuchtet wieder. Euer Ballon fährt jederzeit zwischen der Wiese am Hof und den Himmelsinseln.“
      - folgejahr: „Jede Geschichte in Lindhain ist erzählt. Die Feste kommen jedes Jahr wieder, und der Ballon wartet.“ (unverändert)
  - **Dateien:** `play.js:305-310`, `ui/hud.js` (neben `openSummary`), `content/chapters/*.js`, `content/looks.js:152`, `ui/avatar.js` (Vorauswahl), `play.js:881` (`stoneGlow`), `ui/journal.js:264`
  - **Fertig, wenn:** Im Node-Durchlauf jedes Kapitelende genau eine Karte mit Text auslöst, auch das Folgejahr nach der zwölften Nebengeschichte. Im Browser bleibt sie bis zum Schließen stehen. Strohhut kaufen und über das Inventar anziehen gelingt ohne Umweg über das Menü. Der Satz zu den Hälften steht auf der Prologkarte.
  - **Umfang:** mittel · **Braucht:** B4 (`ui/controls.js`), B17. Mit Szenen erscheint die Karte nach S01, S11, S19 oder S25. Taste oder Fläche je nach Gerät: B17.

- [x] <a id="g24"></a>**G24 · Beim Flicken sagt das Spiel beiden, wer im Weg steht** · 27.12.2026 · 1840ec34
  - **Behebt:** [SP2-20](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-20--da-steht-jemand-beim-flicken-des-ballons) (niedrig)
  - **Lösung:** Die Löcher liegen im Korb, und genau dorthin führt der Wegweiser. Die Marke bleibt, weil `aufstieg` und spätere Fahrten sie ebenfalls brauchen.
    - Jedes Gerät prüft selbst: Hat der laufende Schritt eine Folge `bridge` und steht eine Figur in einer ihrer Zellen, zeigt die Schrittzeile statt „Bereit melden“ einen Satz. Für die eigene Figur: „Tritt einen Schritt aus dem Korb, sonst passt kein Brett hinein.“ Für die andere: „{Name} steht noch im Korb.“ An der Brücke im Altwald heißt es „von der Lücke weg“ und „in der Lücke“.
    - Lehnt die Regel trotzdem mit `blocked_by_actor` ab, liefert `storyReason` aus B1: „Tretet beide einen Schritt aus dem Korb.“
  - **Dateien:** `play.js:1333-1348`, `ui/hud.js` (`storyReason`)
  - **Fertig, wenn:** Steht eine im Korb, lesen beide Geräte den passenden Satz, bevor jemand zustimmt. Nach einem Schritt zur Seite verschwindet er, und das Flicken gelingt.
  - **Umfang:** klein · **Braucht:** B1, G1

- [x] <a id="g13"></a>**G13 · Die Schrittanzeige nennt Richtung und Entfernung zum Ziel** · 25.12.2026 · 75668adb (Hinweis unter 5 Blöcken folgt mit G1, Moor mit G2)
  - **Behebt:** [GESCH-14](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-14--drei-kapitel-sagen-nicht-wo-sie-beginnen) (mittel)
  - **Lösung:** Unter dem Schritttext steht eine Zeile aus `compass(eigene Position, view.mark)`: „64 Blöcke Richtung Süden“. Bei zwei Stationen gilt die nähere freie. Ab 5 Blöcken verschwindet sie, dann übernimmt der Hinweis aus G1. Aktualisiert wird höchstens zweimal je Sekunde und nur bei geändertem Text, außerhalb von `aria-live`. `compass` zieht dafür aus `ui/journal.js` in ein kleines Modul, damit das HUD nicht das Tagebuch lädt. Sobald G2 gebaut ist, bekommt sie im Moor nur, wer das Irrlicht sieht.
    - Die Starttexte bleiben ohne Himmelsrichtung, weil Orte in älteren Welten ausweichen können. Sie nennen aber den Namen, der auch auf der Karte steht:
      - spiegelsee: „Am Spiegelsee führt Oles Steg über das versunkene Dorf. Trefft euch dort am Story-Stein.“
      - kammgebirge: „Brannik braucht Glimmererz aus der Tiefmine im Kammgebirge. Trefft euch davor am Story-Stein.“
      - daemmermoor: „Im Dämmermoor ruft jemand durch den Nebel. Trefft euch am Story-Stein und folgt den Bohlen.“
  - **Dateien:** `ui/hud.js:1172`, `ui/journal.js:264`, `play.js:1333`, die drei Kapitel
  - **Fertig, wenn:** Vom Hof aus nennt jedes Kapitel eine Richtung, die mit der Karte übereinstimmt, auch in einer Welt mit ausgewichenen Orten.
  - **Umfang:** klein · **Braucht:** nichts. B13 baut Kompass und Karte, beide nutzen `compass()`

- [x] <a id="b13"></a>**B13 · Karte und Spielbild sprechen dieselbe Richtung** · 25.12.2026 · 8c93b19c
  - **Behebt:** [BED-11](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-11--die-karte-nennt-himmelsrichtungen-das-spielbild-kennt-keine) (mittel)
  - **Lösung:** Drei Stellen.
    - [x] **Spielbild:** kleiner Kompass in der Zeile mit Uhr und Datum. Ein Pfeil zeigt nach Norden, daneben steht die Blickrichtung kurz: N, NO, O, SO, S, SW, W, NW. Neue Funktion `hud.setCompass(yaw)`. Blick aus `forwardOf(yaw)`, Sektor wie in `compass()` (Norden ist −Z). Das DOM ändert sich nur, wenn sich der auf 5 Grad gerundete Winkel ändert.
    - [x] **Karte:** Die eigene Figur ist ein Pfeil statt eines Punkts, gedreht über `--turn`. `journalData()` liefert dafür `yaw`, gerundet auf 15 Grad. Die andere bleibt ein Punkt.
    - [x] **Legende:** Bei jedem Ort und beim Ziel steht `compass(me.pos, pos)`, etwa „23 Blöcke Richtung Nordosten“. Die Koordinaten folgen klein dahinter.
  - **Dateien:** `ui/hud.js:1059`, `:1259`, `play.js` (Bildschleife), `ui/journal.js:263`, `:610-660`
  - **Fertig, wenn:** Unit-Prüfung für alle acht Richtungen aus `yaw`. Im Bild: nach Osten schauen, der Kompass zeigt O, der Pfeil auf der Karte zeigt nach rechts.
  - **Umfang:** mittel · **Braucht:** B2

- [x] <a id="b16"></a>**B16 · Tagebuch und Meldungen nennen die andere beim Namen** · 27.12.2026 · 849ff59c, b81fae93
  - **Behebt:** [GES-12](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-12--das-tagebuch-kennt-die-namen-der-beiden-nicht-und-gibt-einen-falschen-hinweis), [GESCH-22](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-22--das-tagebuch-nennt-die-partnerin-andere-figur), [SP1-20](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-20--das-tagebuch-schreibt-du-und-andere-figur-obwohl-beide-namen-haben) (niedrig)
  - **Lösung:** `journalData()` liefert `names: playerNames({ records: rec }, actorId)`. `journalActors(actors, actorId, names)` setzt für die andere `names.other || 'Die andere'`. „Du“ bleibt. Weitere Stellen in `ui/journal.js`: „Die andere Figur ist dran.“ wird „{Name} ist dran.“, „Platz der anderen übernehmen“ wird „Platz von {Name} übernehmen“, „von der anderen“ bei Markierungen und Inschriften wird „von {Name}“, „Sobald die andere ihn auch beendet“ wird „Sobald {Name} ihn auch beendet“. Ohne Namen bleiben die alten Sätze. `names` gehört in die Signatur. Der falsche Hinweis „am Tor“ aus GES-12 verschwindet mit B1.
  - **Dateien:** `play.js:459`, `ui/journal.js:164`, `:466`, `:440`, `:492`, `:668`, `:720`
  - **Fertig, wenn:** Mit den Namen Lena und Tom steht im ganzen Tagebuch nirgends „Andere Figur“ oder „von der anderen“. Ohne Namen bleiben `7m.mjs:155` und `7q.mjs:990` grün.
  - **Umfang:** klein · **Braucht:** B1

- [x] <a id="b19"></a>**B19 · „Friedlich“ sagt, ob es an ist und was es bewirkt** · 25.12.2026 · c143b48a
  - **Behebt:** [BED-16](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-16--was-friedlich-bewirkt-und-ob-es-an-ist-steht-nicht-da) (niedrig)
  - **Lösung:** Der Schalter heißt „Friedlich: an“ oder „Friedlich: aus“. Darunter steht: „Gilt für euch beide. Nachts kommen keine Schatten und keine Wesen, und Wächter löst ihr mit einem Rätsel statt mit Schlägen. Ihr könnt jederzeit wechseln.“ `role="switch"` bleibt. Im Reiter „Dorf“ steht der Text einer Freischaltung (`u.text`) klein unter dem Titel statt nur im Mauszeiger-Tipp, `title` entfällt.
  - **Dateien:** `ui/journal.js:494-500`, `:745-760`
  - **Fertig, wenn:** Der Text wechselt auf beiden Geräten nach dem Umschalten. Im Reiter „Dorf“ ist bei 390 Pixeln Breite jeder Erklärsatz lesbar.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="b26"></a>**B26 · Eine neue Freundschaftsstufe sagt, von wem sie kommt und was sie bringt** · 28.12.2026 · 5cb938a5
  - **Behebt:** [SP2-27](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-27--neu-im-dorf-brot-am-morgen-und-niemand-sagt-was-das-heißt) (niedrig)
  - **Lösung:** Die Meldung nimmt den Satz, den es für jede Stufe schon gibt. `mapAbsorb` zeigt statt „Neu im Dorf: Brot am Morgen“ den Namen und `u.text`, zum Beispiel: „Lotte: Wenn ich zu viel gebacken habe, stelle ich euch ein Maisbrot in die Kiste.“ Sie bleibt 8 statt 4 Sekunden stehen. Kommen mehrere auf einmal, erscheinen sie nacheinander. Ist gerade das Gespräch offen, wartet die Meldung, bis es zu ist. Dauerhaft steht derselbe Satz im Tagebuch unter „Dorf“, das löst B19.
  - **Dateien:** `play.js:888`, `ui/hud.js` (`setStatus` mit Dauer)
  - **Fertig, wenn:** Eine reine Prüfung für alle 24 Stufen Person und Satz findet. Zwei Stufen auf einmal erscheinen beide, auf beiden Geräten.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="b24"></a>**B24 · Eine Gabe in der Hand verdeckt keine Hinweise mehr und lässt sich sofort ablegen** · 28.12.2026 · f39381a7
  - **Behebt:** [SP2-11](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-11--eine-eingeschaltete-gabe-verschluckt-alle-anderen-hinweise-auch-am-nächsten-tag) (mittel)
  - **Lösung:**
    - **Leiste für alle Gaben.** Formstab, Wasserform, Steinruf und Lichtsaat bekommen dieselbe Zeile wie „Freies Formen“ (`hud.setFreeform`, künftig `setGift`): Name, beide Tasten, Knopf „Ablegen“. Beispiel: „Steinruf · {Rechtsklick} hebt · {Linksklick} senkt · Ablegen“. Am Tablet stehen die Flächen „Setzen“ und „Abbauen“ (B17).
    - **Hinweis am Fadenkreuz bleibt frei.** Weil die Leiste die Gabe erklärt, entfällt `GIFT_HINTS` an dieser Stelle. Dort steht wieder, was „Benutzen“ tut: „Füttern“, „Ernten“, „Ansprechen“. Beim Freien Formen bleibt der heutige Text, solange „Benutzen“ kein Ziel hat.
    - **Von selbst ablegen:** beim Wechsel des Leistenplatzes mit Ziffer, Mausrad oder Tipp, beim Schlafengehen und beim Verlassen der Welt. Esc legt zuerst die Gabe ab und öffnet erst danach das Menü. Der Formstab bleibt beim Wechsel an, denn die Leiste wählt sein Material.
  - **Dateien:** `play.js:421-453`, `:1269-1271`, `:1339-1344`, `ui/hud.js:587`, `:1357`
  - **Fertig, wenn:** Mit Steinruf in der Hand steht am Trog „Füttern“, am Bewohner „Ansprechen“. Taste 3 legt ihn ab, am nächsten Morgen ist die Hand frei. Jede Gabe zeigt beide Tasten, auf Computer und Tablet passend.
  - **Umfang:** klein · **Braucht:** B17, B1 (Sätze der Gaben)

- [x] <a id="b25"></a>**B25 · Was die eine anstößt, erfährt die andere** · 28.12.2026 · 519c7cba
  - **Behebt:** [SP2-14](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-14--was-die-eine-anstößt-erfährt-die-andere-nicht) (mittel)
  - **Lösung:** Eine einzige kleine Meldung für alles, was auf die andere wartet. `hud.setInvite({ text, control })` steht unter der Schrittzeile, mit Taste oder Fläche, dem Zustimmungsklang und 12 Sekunden Dauer. Sie verschwindet früher, sobald der Anlass vorbei ist. Es gibt immer nur eine, die neuere ersetzt die ältere.

    | Anlass | Text | Quelle im Stand |
    | --- | --- | --- |
    | Umarmen und andere Gesten zu zweit | „{Name} möchte dich umarmen. {Taste G}“ | `gesture`, höchstens 10 Blöcke entfernt |
    | Bauvorschlag | „{Name} schlägt etwas vor. {Taste R} nimmt es an.“ | `ghost`, je Schwung von 10 Sekunden einmal |
    | Essen am Tisch | „{Name} isst gerade. Iss mit!“ | `meal` (H22) |
    | Bett | „{Name} möchte bis morgen ausruhen.“ (vor 18 Uhr, H17), danach die vorhandene Zeile „liegt schon im Bett“ | `rest` |
    | Fest | „{Name} feiert schon mit. Komm auf den Marktplatz.“ | `villageFestival`, ab G21 je Figur |
    | Ballon | „{Name} möchte losfahren. {Taste Q} fährt mit.“ | `travelAsk`, ab W7 |

    - **Bauvorschläge finden.** Liegt der nächste Vorschlag nicht im Bild, zeigt der vorhandene Wegweiser am Bildrand auf ihn, solange die Meldung steht. Vorschläge schimmern durch Wände.
    - Den allerersten Vorschlag erklärt weiter B4, Zustimmungen in der Geschichte zeigt G1. Beides erscheint nicht doppelt.
    - Bei einer Umarmung genügt der anderen ein einzelner Druck auf G, ohne Auswahlrad, solange die Meldung steht.
  - **Dateien:** `ui/hud.js` (neben `setStatus`), `play.js:397`, `:1004`, `:1205`, `:1255`
  - **Fertig, wenn:** Zwei Profile: Jede Zeile außer der zum Ballon erscheint auf dem anderen Gerät binnen einer Sekunde und auf dem eigenen nie. Zehn Vorschläge hintereinander geben eine Meldung. Auf dem Tablet verdeckt sie keine Fläche.
  - **Umfang:** mittel · **Braucht:** B4, B17, G1. Die Zeile zum Fest wird mit G21 genauer, die zum Ballon kommt mit W7 dazu.
  - **Verträglichkeit:** Alles steht schon in den Datensätzen, die beide Geräte bekommen. Kein neues Protokoll.

- [x] <a id="b27"></a>**B27 · Drei Kleinigkeiten: leere Plätze, Formstab, Probestollen** · 28.12.2026 · 124d057d
  - **Behebt:** [SP2-28](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-28--kleinigkeiten) (niedrig)
  - **Lösung:** Vom Sammelbefund ist manches schon anderswo gelöst: „null“ in B11, „Erste Station bedienen“ in G1, Q am Stuhl in B9, die Abmeldung in N8. Übrig bleiben:
    - **Leere Leistenplätze.** Ein aufgebrauchter Gegenstand bleibt blass auf seinem Platz, aber ohne „0“, damit Nachschub dorthin zurückkehrt. Ist die Leiste voll, belegt `toBar` künftig den ersten Platz, dessen Gegenstand aufgebraucht ist. Heute kommt Neues dann gar nicht auf die Leiste.
    - **Formstab.** Ist die erste Ecke gesetzt, verwirft „Abbauen“ sie wieder. Hinweis: „Zweite Ecke setzen · {Linksklick} verwirft die erste“.
    - **Probestollen.** Er steht nur noch in Welten der Hofprobe auf der Karte. In Geschichtswelten verspricht der Name etwas, das es dort nicht gibt.
  - **Dateien:** `sim/inventory.js:66`, `ui/hud.js:1215-1240`, `play.js:941-948`, `:1270`, `ui/journal.js:160`
  - **Fertig, wenn:** Reine Prüfung für `toBar` mit voller Leiste und aufgebrauchtem Platz. Im Browser: keine „0“ in der Leiste, erste Ecke verwerfen, Karte ohne Probestollen.
  - **Umfang:** klein · **Braucht:** B9, B24 (Zeile des Formstabs)

- [x] <a id="h3"></a>**H3 · Jede Saat sagt vor dem Kauf, wann sie wächst und wie lange, jedes Gericht vor dem Essen, was es kann** · 27.12.2026 · 8cb92ede
  - **Behebt:** [HOF-02](berichte/review/2026-12-22/hof/BERICHT.md#hof-02--vor-dem-kauf-steht-nirgends-wann-eine-saat-wächst-und-wie-lange), [HOF-10](berichte/review/2026-12-22/hof/BERICHT.md#hof-10--die-stärke-eines-gerichts-erfährt-man-erst-nach-dem-essen), [SP2-10](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-10--rosweth-verkauft-saat-die-gerade-nicht-wächst-und-ihr-laden-wirkt-wie-eine-jahreszeitenliste) (hoch)
  - **Lösung:** Eine reine Funktion `itemInfo(itemId, { day, records })` in einer neuen Datei `ui/item-info.js` liefert `{ text, state }`. Laden, Versandkiste, Kochfenster und Inventar zeigen denselben Text.
    - **Saat, passt** (`state: 'ok'`): „Frühling · reif nach 4 Tagen“, mit Nachwuchs „Sommer · reif nach 7 Tagen, dann alle 3 Tage“. Jahreszeiten aus `sowSeasons(crop)`, Namen aus `SEASON_NAME`.
    - **Saat, zu spät** (`late`): „Frühling · reif nach 6 Tagen. Dafür ist es zu spät, sie würde nicht mehr reif.“ Regel: gesät am Tag D ist sie am Morgen D + `days` reif. Alle Tage von D bis dahin müssen in `crop.seasons` liegen. Die Regel steht als reine Funktion `ripensFrom(crop, day)` in `content/farm.js`, damit auch H10 sie nutzt.
    - **Saat, falsche Zeit** (`off`): „Wächst im Herbst, nicht jetzt.“
    - **Obstbaum:** „Pflanzen von Frühling bis Herbst · trägt im Sommer, zum ersten Mal nach 18 gegossenen Tagen“.
    - **Glimmersaat vor dem Finale:** „Keimt erst, wenn das Tal wieder leuchtet.“
    - **Gericht:** „+17 Energie · Flinke Füße für 2 Minuten“ (`buff.ticks / 1200`, halbe Minuten als „2½“). Ohne Stärke nur „+20 Energie“.
    - **Versandkiste, Reiter Bestellen:** `day` ist morgen, denn dann kommt die Ware. Der Text steht unter dem Preis („je 10 Münzen · Frühling · reif nach 4 Tagen“). Passendes zuerst, darunter die Überschrift „Wächst gerade nicht“ mit allem in `late` und `off`, abgeblendet mit `is-locked`, aber bestellbar.
    - **Laden im Dorf:** `detail` in `ui/village.js` zeigt den Text, wenn weder Ruf noch Geld fehlt. Bei `late` und `off` steht er immer da.
    - **Inventar:** neue Zeile `p.glim-inv-info` über den Knöpfen für den gewählten Gegenstand, bei Gerichten neben „Essen“.
    - **Kochfenster:** im Kasten des gewählten Rezepts hinter „Ergibt …“.
    - Ein Rückverkauf von Saat bleibt aus, weil der Fehlkauf jetzt vorher sichtbar ist.
  - **Dateien:** `content/farm.js`, `ui/item-info.js` (neu, in `parts` von `store/catalog/spiele.js` eintragen), `ui/panels.js:328-345`, `:385-400`, `ui/village.js:160-176`, `ui/hud.js:1485-1525`, `play.js` (gibt `day` und `records` an die Tafeln)
  - **Fertig, wenn:** eine reine Prüfung alle 40 Pflanzen an jedem Tag des Jahres gegen `farm.sow` und die Tagesabrechnung vergleicht: `ok` heißt säbar und bei täglichem Gießen reif, `late` und `off` nicht. Bild der Bestellliste auf Computer und Tablet: kein Umbruchfehler.
  - **Umfang:** mittel · **Braucht:** nichts. B18 ändert dieselbe Ladenkarte, beides zusammen bauen.

- [x] <a id="b18"></a>**B18 · Im Dorfladen kauft man mehrere Stück auf einmal** · 27.12.2026 · 9f4382c6
  - **Behebt:** [BED-13](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-13--im-dorfladen-geht-jeder-tipp-nur-für-ein-stück) (niedrig)
  - **Lösung:** Tippen auf eine Ware wählt sie aus. Darunter erscheint wie an der Versandkiste die Mengenwahl mit −, +, „Alle“ und dem Knopf „Kaufen · 24 Münzen“ oder „Verkaufen · 24 Münzen“. Höchstmenge beim Kaufen: `min(20, Münzen / Preis)`, beim Verkaufen der Bestand. Die Regel nimmt schon bis 999 an (`sim/trade.js:119`). Kleidung geht nur einzeln. `stepper` aus `ui/panels.js` wird dafür ausgelagert und in beiden genutzt. Nach dem Kauf bleibt die Ware gewählt. Läuft in `request()` die Warteschlange voll, verfällt der Wunsch nicht mehr still: Meldung „Einen Moment, die Verbindung kommt nicht nach.“ und Rückgabe `false`.
  - **Dateien:** `ui/village.js:155-215`, `ui/panels.js:275`, `play.js:607`
  - **Fertig, wenn:** Zwanzig Saaten kosten drei Tipps. Die Prüfungen `2i-hof.mjs`, `3i-dorf.mjs` und `3u.mjs` klicken Waren direkt an und erhalten den zweiten Schritt.
  - **Umfang:** klein · **Braucht:** B2. H3 ändert dieselbe Ladenkarte, beides zusammen bauen.

- [x] <a id="h15"></a>**H15 · Ein gekauftes Tier findet seinen Platz** · 27.12.2026 · c29d1f74
  - **Behebt:** [SP2-05](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-05--ein-gekauftes-tier-lässt-sich-ohne-vorwissen-nicht-einsetzen) (hoch)
  - **Lösung:**
    - **Tier in der Hand.** In `useOf` (`hof.js`) gilt: Ist `heldDef.kind === 'animal'` und täte „Benutzen“ am Ziel nur hacken, säen oder gießen, oder gibt es kein Ziel, liefert es `{ none: true, hint: 'Zum Futtertrog bringen' }`. Der Hinweis erscheint, und weder „Benutzen“ noch „Setzen“ tun etwas. Der Boden bleibt heil. Truhe, Kiste und Bett gehen weiter.
    - **Weg zum Trog.** Solange ein Tier in der Hand liegt, zeigt der Wegweiser auf den nächsten Trog mit freiem Platz. Gibt es keinen, heißt der Hinweis „Alle Tröge sind voll. Stell noch einen auf.“
    - **Am Trog:** „Einsetzen · Schaf · noch 2 Plätze frei“. Ist er voll: „Hier ist kein Platz mehr frei. Je Trog leben vier Tiere.“ und keine Aktion.
    - **Beim Kauf.** Unter jedem Tier steht bei Ole: „Wohnt am Futtertrog. Bei euch sind noch 2 Plätze frei.“ Bei null in Rot: „Bei euch ist kein Platz frei. Baut zuerst einen zweiten Trog.“ Kaufen bleibt möglich. Nach dem Kauf sagt er: „Nehmt es in die Hand und bringt es an den Trog. Den Rest macht es selbst.“
    - Freie Plätze zählt die reine Funktion `freeStalls(records, troughs)` in `content/farm.js`: vier je Trog (`TROUGH_ANIMALS`) minus die Tiere mit diesem `home`. Tröge kommen aus dem Hof, `world.edits()` und `records.trough`, dieselbe Suche nutzt später H7.
  - **Dateien:** `hof.js:80-125`, `content/farm.js`, `ui/village.js:155-215`, `play.js:1255-1272` (Hinweis bei `none`)
  - **Fertig, wenn:** Reine Prüfung: Mit jedem Tier in der Hand liefert keine Bodenart `farm.till`. Im Browser kauft jemand ohne Vorwissen ein Huhn und setzt es ein, nur mit den Texten im Bild, auf Computer und Tablet. Beim fünften Tier steht die Warnung vor dem Kauf.
  - **Umfang:** klein · **Braucht:** B18, H3 (dieselbe Ladenkarte)

- [x] <a id="n10"></a>**N10 · Kein Wunsch des Gasts geht still verloren** · 27.12.2026 · b85ba2cb
  - **Behebt:** [NETZ-12](berichte/review/2026-12-22/netz/BERICHT.md#netz-12--ab-dem-fünften-schnellen-wunsch-gehen-eingaben-des-gasts-still-verloren) (niedrig)
  - **Lösung:** Die Meldung bei voller Warteschlange baut B18: „Einen Moment, die Verbindung kommt nicht nach.“ und Rückgabe `false`. Hier kommen zwei Dinge dazu.
    - **Platz:** Es warten bis zu acht statt drei Wünsche, dieselbe Zahl wie in B8.
    - **Licht:** `combatFrame` setzt `carrySent` erst, wenn `request('combat.carry', …)` `true` liefert, sonst versucht es das nächste Bild erneut. Für `combat.carry` zeigt `request` keine Meldung, denn die Spielerin hat nichts gedrückt.
  - **Dateien:** `play.js:607`, `play.js:808`
  - **Fertig, wenn:** Bei 300 ms künstlicher Laufzeit kommen acht schnelle Klicks auf „Herstellen“ alle an, der zehnte zeigt die Meldung. Wechselt der Gast bei voller Schlange zur Laterne, meldet sein Gerät das Licht nach, sobald Platz ist.
  - **Umfang:** klein · **Braucht:** B18

- [x] <a id="b14"></a>**B14 · An der Werkbank findet man, was jetzt geht, und im Inventar, wozu etwas gut ist** · 27.12.2026 · 92da0cbf
  - **Behebt:** [BED-12](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-12--73-rezepte-an-der-werkbank-ohne-suche-und-ohne-jetzt-herstellbar) (mittel)
  - **Lösung:**
    - [x] **Filter:** Vor „Alle“ steht der Knopf „Herstellbar“ mit Anzahl (`recipeCheck().max > 0`, nicht gesperrt). Er lässt sich mit einer Gruppe verbinden. Beim Öffnen ist er aus. Ist nichts herstellbar, steht dort „Dafür fehlt noch Material. Unter „Alle“ siehst du, was du brauchst.“
    - [x] **Suche:** Ein Feld „Suchen“ über der Liste, ab zwölf Einträgen, in Werkbank und Inventar. Es sucht im Namen des Ergebnisses und der Zutaten, ohne Rücksicht auf Groß- und Kleinschreibung und Umlaute. Steht der Fokus im Feld, wirken `+`, `−`, E und Ziffern als Text: `onKey` gibt für `INPUT` außer bei Esc und Tab `false` zurück. Am Tablet erhält das Feld den Fokus nie von selbst.
    - [x] **Wozu:** H3 baut `ui/item-info.js` mit `itemInfo()` für Saat und Gerichte und die Zeile `p.glim-inv-info` im Inventar. Hier kommt für alles andere ein Satz dazu, gebildet aus vorhandenen Daten: „Zutat für Brot, Kuchen und 3 weitere“ (aus `RECIPES`), „Verkauf: 12 Münzen“ (aus `sell`). Bei Saat und Gerichten stehen diese Angaben hinter dem Text aus H3. Kein Text wird je Gegenstand geschrieben.
  - **Dateien:** `ui/panels.js:300-360`, `:494`, `ui/hud.js:1464-1600`, `ui/item-info.js` (aus H3)
  - **Fertig, wenn:** Mit zehn Planken zeigt „Herstellbar“ nur passende Rezepte. „mohre“ findet Möhren. Tippen in die Suche schließt nichts. `itemInfo` liefert für alle 167 Gegenstände und setzbaren Blöcke entweder einen Satz oder bewusst keinen, die Prüfung zählt die leeren. `7b` bleibt grün.
  - **Umfang:** mittel · **Braucht:** B2, H3

- [x] <a id="h10"></a>**H10 · Heddas Saat lässt sich immer säen** · 27.12.2026 · 76dc00a1
  - **Behebt:** [HOF-07](berichte/review/2026-12-22/hof/BERICHT.md#hof-07--heddas-saat-der-jahreszeit-ist-vor-dem-finale-oft-nicht-säbar) (mittel)
  - **Lösung:** `giftOf` filtert wie `petGift`: keine Bäume, Glimmersaat nur nach `finaleDone(records)`. Dafür bekommt `giftOf` die `records`. Zusätzlich nur Pflanzen, die ab heute noch reif werden (Regel aus H3). Wird am Ende der Jahreszeit nichts mehr reif, gibt es stattdessen drei Futter.
  - **Dateien:** `sim/village.js:524-533`, `:553`
  - **Fertig, wenn:** `geschenk.mjs` aus dem Hof-Review für vier Jahre „davon nicht säbar 0“ zeigt, vor und nach dem Finale, und kein Setzling mehr dabei ist.
  - **Umfang:** klein · **Braucht:** H3 (Funktion `ripensFrom`)

- [x] <a id="h19"></a>**H19 · Jahreszeit und Müdigkeit kündigen sich an** · 28.12.2026 · 904ed220
  - **Behebt:** [SP2-15](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-15--kein-wort-vor-dem-wechsel-der-jahreszeit-und-vor-zwei-uhr-nachts) (mittel)
  - **Lösung:** `showSummary` bekommt eine Liste `notes` mit höchstens drei Sätzen unter der Abrechnung. G11, G22, H16, H18 und W8 nutzen sie mit. Reihenfolge: Fest, Jahreszeit, Dorf, Hof, Fund.
    - **Tag 12:** „In drei Tagen beginnt der Sommer.“
    - **Tag 13:** „Übermorgen beginnt der Sommer. 8 eurer Pflanzen vertragen ihn nicht.“
    - **Tag 14:** „Morgen beginnt der Sommer. Erntet heute, was reif ist: 8 Pflanzen verdorren über Nacht.“ Die Zahl kommt aus den Feldern, deren `crop.seasons` die nächste Jahreszeit nicht enthält. Bei null entfällt der zweite Satz.
    - **Am Abend von Tag 14,** 18 Uhr, noch einmal als Meldung, wenn von diesen Pflanzen eine reif ist: „Auf dem Beet ist noch etwas reif. Morgen ist es zu spät.“
    - **Nacht.** Um 0 Uhr: „Ihr werdet müde. Um zwei Uhr schlaft ihr ein, und morgen fehlt euch Kraft.“ Um 1:30 Uhr: „Gleich fallen euch die Augen zu.“ Beides nur für Figuren, die nicht liegen. Ab 0 Uhr färbt sich die Uhr im HUD.
  - **Dateien:** `play.js:577-590`, `ui/hud.js` (`openSummary`), neue reine Funktion `dayNotes(day, records)` in `sim/farm.js`
  - **Fertig, wenn:** Reine Prüfung über ein ganzes Jahr: Die Sätze kommen genau an den Tagen 12, 13 und 14 jeder Jahreszeit, und die angekündigte Zahl stimmt mit den am Morgen verdorrten Pflanzen überein. Die Nachtmeldungen kommen je Nacht einmal, auch nach dem Neuladen.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="h16"></a>**H16 · Wer Glimmerbeeren anbaut, erfährt von den Glimmerwesen** · 28.12.2026 · 3319c9d7, dab9a0c2
  - **Behebt:** [SP2-07](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-07--von-den-glimmerwesen-erfährt-man-nur-im-startmenü) (hoch)
  - **Lösung:** Vier Hinweise auf dem Weg dorthin, jeder an der Stelle, an der man ihn braucht.
    - **Beim Kauf** sagt Fabius unter der Glimmerbeersaat: „Lasst eine stehen und kommt nachts wieder. Aber leise.“ Der Text gehört zu `itemInfo` (H3) und steht auch im Inventar.
    - **Morgenkarte,** wenn zum ersten Mal eine Glimmerpflanze reif ist und jemand noch kein Wesen hat: „Eure Glimmerbeeren sind reif. Heute Nacht könnte jemand vorbeikommen, der sie mag.“
    - **Am Tag an der reifen Glimmerpflanze:** Der Hinweis „Ernten“ bekommt eine zweite Zeile: „ab 21 Uhr kommt Besuch“. Liegt eine Glimmerbeere in der Hand, erntet „Benutzen“ nicht, sondern zeigt den vorhandenen Satz „Erst in der Nacht …“ (`not_now`). `farmUseOf` liefert dafür `{ none: true, hint }`. Mit anderer oder leerer Hand geht Ernten wie bisher.
    - **In der Nacht** an derselben Pflanze ohne Beere in der Hand: „Nimm eine Glimmerbeere in die Hand.“
    - Alle vier gelten nur nach dem Finale und nur, solange die Figur kein eigenes Wesen hat.
  - **Dateien:** `sim/farm.js:516-545`, `ui/item-info.js` (H3), `play.js:577-590`, `:1271`, `ui/hud.js:161`, `:187-190`
  - **Fertig, wenn:** Reine Prüfung für `farmUseOf` am Tag und in der Nacht, mit und ohne Beere, mit und ohne eigenes Wesen. Ein Lauf mit zwei Profilen bekommt beide Füchse, ohne das Startmenü zu lesen.
  - **Umfang:** klein · **Braucht:** H3. Die Zeile auf der Morgenkarte nutzt `notes` aus H19, beides zusammen bauen.

- [x] <a id="h17"></a>**H17 · Ist alles getan, könnt ihr euch ab Mittag bis zum nächsten Morgen hinlegen** · 28.12.2026 · 630e76a4, d183eac5
  - **Behebt:** [SP2-08](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-08--ab-acht-uhr-morgens-gibt-es-nichts-mehr-zu-tun-ins-bett-geht-es-erst-um-18-uhr) (mittel)
  - **Lösung:** `BED_FROM` sinkt von 1080 auf **720**, also 12 Uhr. Wie bisher endet der Tag erst, wenn beide liegen. Niemand wird also gegen den eigenen Willen in den nächsten Tag geschickt.
    - **Texte.** Vor 18 Uhr heißt der Hinweis am Bett „Bis morgen ausruhen“, danach „Schlafen“. Wer allein liegt, liest „Es geht weiter, sobald {Name} auch liegt. Bewegen steht wieder auf.“ Die andere bekommt die Meldung aus B25. `too_early` heißt „Ausruhen geht ab 12 Uhr.“
    - **Nichts verpassen.** Steht heute noch etwas an, nennt der Hinweis es: „Bis morgen ausruhen · heute ist noch Lichterabend“ oder, solange der Schritt `glimmerfaden` offen ist (G6), „… · ab 18 Uhr geht eure Geschichte weiter“.
    - **Keine Vorteile.** Die Energie am Morgen ist dieselbe wie bei jedem frühen Schlaf (100). Pflanzen, Tiere und Versand rechnen wie immer beim Tageswechsel ab. Schatten und Glimmerwesen gibt es nur nachts, wer mittags schläft, trifft sie nicht.
    - **Die Nachmittage füllen sich an anderer Stelle:** mit früheren Nebengeschichten (G22), Wünschen (G25), Festen (G21) und dem wandernden Fund (W8).
  - **Dateien:** `sim/clock.js:176`, `hof.js:101`, `ui/hud.js:143`, `:1028`, `play.js:903`, `plan/glimmertal/technik.md` (Bett)
  - **Fertig, wenn:** Reine Prüfung mit 10, 14 und 20 Minuten Tageslänge: um 11:59 abgelehnt, um 12:00 angenommen, eine allein beendet den Tag nicht, beide zusammen starten um 6 Uhr mit 100. Eine Abrechnung nach Mittagsschlaf gleicht der nach Schlaf um 22 Uhr. Prüfungen mit 17:59 sind angepasst.
  - **Umfang:** klein · **Braucht:** B25 (Meldung)
  - **Verträglichkeit:** Die Regel läuft bei der Gastgeberin, Nutzdaten und Datensätze bleiben gleich. Kein neues Protokoll, keine Migration.
  - **Entscheidung:** Was tun mit leeren Nachmittagen?
    1. **Ausruhen ab 12 Uhr (empfohlen).** Kleinster Umfang, wirkt sofort, und ihr entscheidet selbst, ob ein Nachmittag leer ist.
    2. Bett bleibt ab 18 Uhr, dafür neue Beschäftigung wie Angeln und Pilze. Schöner, aber ein eigenes größeres Vorhaben mit neuen Gegenständen, Regeln und Bildern.
    3. Erst 1, später Angeln als eigener Plan.

- [x] <a id="h18"></a>**H18 · Am Trog sieht man, wie viel Futter noch da ist** · 28.12.2026 · e7a0a9fc, d696c182
  - **Behebt:** [SP2-09](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-09--ein-leerer-trog-sieht-randvoll-aus) (mittel)
  - **Lösung:**
    - **Bild.** Der Trogblock zeigt innen nur noch Holz (`render/atlas.js:705`, `:922`). Das Stroh liegt als flacher Körper darin, gezeichnet über `props` nach `records.trough`: bei 0 nichts, bis 7 eine dünne Lage, bis 14 halb, darüber voll. Kein neuer Block, der Spielstand bleibt gleich.
    - **Fadenkreuz.** „Füttern · Futter 3 von 20“, dazu „reicht bis morgen“ oder „reicht 5 Tage“, gerechnet mit den Tieren dieses Trogs. Voll: „Futter 20 von 20“ ohne Aktion. Ohne Futter in der Tasche: „Futter 3 von 20 · du hast keins dabei“.
    - **Aufteilen.** Einmal „Benutzen“ legt höchstens 5 Futter hinein statt alles. So bleibt etwas für den zweiten Trog, und viermal füllt ihn ganz. Meldung: „5 Futter eingefüllt, 12 übrig.“
    - Ist am Morgen ein Tier hungrig geblieben, steht es auf der Morgenkarte: „Die Kuh fand nichts im Trog.“
  - **Dateien:** `render/atlas.js:705`, `:922`, `play.js` (props, Meldung), `hof.js:119`, `sim/farm.js:284-299`, `content/farm.js` (`FEED_STEP = 5`)
  - **Fertig, wenn:** Bild eines leeren, halben und vollen Trogs. Der neue Trog ist leer zu erkennen. Reine Prüfung: Zwei Tröge mit 10 Futter bekommen je 5, nichts geht verloren.
  - **Umfang:** klein · **Braucht:** H19 (`notes`). H7 ergänzt später den Hinweis am hungrigen Tier.
  - **Verträglichkeit:** Kein neues Protokoll. Die Menge bestimmt die Gastgeberin, der Gast sieht das Ergebnis.

- [x] <a id="h20"></a>**H20 · Mit Saat, Kanne oder Hacke in der Hand geht das Beet vor** · 28.12.2026 · 4429b8da
  - **Behebt:** [SP2-22](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-22--der-fuchs-schiebt-sich-zwischen-hand-und-beet) (niedrig)
  - **Lösung:** `useNow()` fragt bisher erst das Glimmerwesen, dann den Hof. Neu: Liegt Saat, Kanne, Hacke, Dünger oder Futter in der Hand und liefert `useOf` ohne Tier und Wesen für das Ziel eine Aktion aus `farm.*` oder `animal.feed`, gilt sie. Sonst bleibt die Reihenfolge. Dieselbe Regel gilt für Hoftiere, die vor dem Beet stehen. Ein Wesen mit Mitbringsel und ein Tier mit fertigem Produkt gehen immer vor. Zum Streicheln genügt eine leere Hand oder ein Blick ohne Beet dahinter.
  - **Dateien:** `play.js:707-728`, `hof.js:80-90`
  - **Fertig, wenn:** Reine Prüfung mit Fuchs und Schaf zwischen Auge und freiem Feld: Saat sät, Kanne gießt, leere Hand streichelt, Mitbringsel geht vor.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="h21"></a>**H21 · An der Kanne sieht man, wie voll sie ist** · 27.12.2026 · ceb9b718
  - **Behebt:** [SP2-24](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-24--wie-voll-die-kanne-ist-sieht-man-nicht) (niedrig)
  - **Lösung:** Der Leistenplatz einer Kanne trägt unten einen schmalen blauen Balken, gefüllt nach `records.can[actorId].water / can.power`. Ist sie leer, wird der Rand des Platzes gestrichelt. Beim Zielen auf ein trockenes Beet steht „Gießen · noch 7 Mal“, leer „Kanne leer · am Wasser füllen“ statt erst nach dem Drücken „Kein Wasser da“. Inventar und Laden nennen die Größe: „Fasst 80 Mal Gießen.“ (`itemInfo`, H3). `setSlots` bekommt dafür je Platz das Feld `fill` von 0 bis 1.
  - **Dateien:** `ui/hud.js:1215-1240`, `hof.js:128-132`, `play.js` (Aufbau der Leiste), `ui/item-info.js`
  - **Fertig, wenn:** Der Balken sinkt mit jedem Gießen und springt am Bach auf voll, auf beiden Geräten. Vorgelesen heißt der Platz „Glimmerkanne, 35 von 80“.
  - **Umfang:** klein · **Braucht:** H3

- [x] <a id="h22"></a>**H22 · Wer am selben Tisch isst, merkt, dass es zusammen besser schmeckt** · 28.12.2026 · abd0d6fe
  - **Behebt:** [SPASS-01](berichte/review/2026-12-22/spass/BERICHT.md#spass-01--gemeinsam-essen-wird-belohnt-aber-niemand-erfährt-es) (mittel)
  - **Lösung:** Die Belohnung gibt es schon, sichtbar wird sie erst jetzt.
    - **Einladen.** Isst eine am Tisch, liest die andere für die 30 Sekunden aus `SHARED_WINDOW` „{Name} isst gerade. Iss mit!“ (B25), wenn sie höchstens 12 Blöcke entfernt ist. Hat sie kein Gericht dabei, entfällt die Meldung.
    - **Erleben.** Setzt die Regel `meal.shared`, lesen beide „Zusammen schmeckt es besser: +5 Energie für euch beide.“ Über beiden Figuren steigt ein Herz auf, dasselbe wie bei der Umarmung, und es klingt.
    - **Auch satt.** Am Tisch darf man mit voller Kraft essen, wenn die andere höchstens vier Blöcke vom Tisch entfernt ist (`SHARED_DISTANCE`, bisher ohne Wirkung) oder dort gerade gegessen hat. Sonst bleibt die Ablehnung, damit niemand aus Versehen ein Gericht verschwendet.
    - **Verraten.** Am Tisch heißt der Hinweis „Essen · Lauchkuchen · zu zweit gibt es mehr“, bis es einmal geklappt hat (`glimmer.hilfe` aus B4).
  - **Dateien:** `sim/crafting.js:170-205`, `play.js:642-655`, `hof.js:107`, `ui/hud.js`
  - **Fertig, wenn:** Reine Prüfung: beide satt am selben Tisch, eine satt allein, 31 Sekunden Abstand. Zwei Profile essen zusammen, beide sehen Satz und Herz. `2k` und `7g` bleiben grün.
  - **Umfang:** klein · **Braucht:** B25
  - **Verträglichkeit:** Datensatz `meal` und Nutzdaten bleiben gleich. Kein neues Protokoll.

- [x] <a id="b15"></a>**B15 · Auf dem Handy im Querformat bittet das Spiel um Hochformat** · 27.12.2026 · 3913670d, d8215cc7, 5f1e3779, f51b4fab (echtes Handy offen)
  - **Behebt:** [BED-09](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-09--auf-dem-handy-im-querformat-ist-das-spiel-nicht-bedienbar) (mittel)
  - **Lösung:** Ihr spielt am Computer und am iPad, das Handy ist laut Plan Nebengerät, und hochkant ist dort alles erreichbar. Deshalb genügt ein Hinweis. Ist der Zeiger grob und die Fläche des Fensters höchstens 420 Pixel hoch und breiter als hoch, liegt über Startmenü, Lobby und Spiel eine Tafel: „Halte das Handy bitte hochkant. Quer ist zu wenig Platz für die Tasten.“ Beim Drehen verschwindet sie von selbst. Ein Knopf „Trotzdem weiter“ blendet sie bis zum nächsten Start aus. Die Welt läuft dahinter weiter, damit ein kurzes Kippen die andere nicht anhält. Tablets sind quer höher und sehen sie nie.
  - **Dateien:** `session.js` (Tafel), `ui/start.js`, `ui/lobby.js`
  - **Fertig, wenn:** Bei 844 × 390 und 667 × 375 mit grobem Zeiger steht die Tafel, bei 390 × 844, 1024 × 768 und am Computer mit kleinem Fenster nicht. Drehen hin und zurück lässt Stellung und offene Eingaben stehen.
  - **Umfang:** klein · **Braucht:** nichts
  - **Entscheidung:** Zuerst war das volle Querformat empfohlen. Die Spaß-Prüfung hat dagegen gestimmt, das überzeugt.
    1. **Nur der Hinweis (empfohlen).** Kleiner Umfang, und niemand landet mehr auf einem Bild ohne erreichbare Tasten.
    2. Quer richtig bedienbar machen: Touch-Flächen unter 420 Pixel Höhe enger anordnen (`@container (max-height: 420px) { .glim-touch-btn { --tb: 52px; --ts: 46px; --B: calc(10px + var(--sb)); --lift: 0px; } }` in `ui/input.js`), dazu ein eigenes Startmenü für wenig Höhe. Gerechnet passt das ab B3, gesehen hat es niemand. Umfang mittel. Sinnvoll, falls jemand von euch doch oft am Handy spielt.

- [x] <a id="b21"></a>**B21 · Der Abspann wartet, wenn man ihn liest** · 27.12.2026 · ee60c5a1, f51b4fab
  - **Behebt:** [BED-14](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-14--der-abspann-blättert-allein-weiter-und-lässt-sich-nicht-anhalten) (niedrig)
  - **Lösung:** Nach dem ersten „Zurück“, „Weiter“ oder Pfeil blättert der Abspann bis zum Schließen nicht mehr von selbst. Bei `prefers-reduced-motion: reduce` blättert er nie von selbst. Umsetzung: Merker `auto` in `mountCredits`, in `play()` auf `pace > 0 && !reducedMotion.matches` gesetzt, bei jeder Eingabe auf `false`. `draw()` startet den Zeitgeber nur, wenn `auto` gilt. Ohne Eingabe bleibt es bei 7 Sekunden.
  - **Dateien:** `ui/credits.js:36`, `:260-300`
  - **Fertig, wenn:** „Zurück“ drücken und 15 Sekunden warten: Die Seite steht. Mit reduzierter Bewegung steht schon die erste. `6p.mjs` und `6i.mjs` bleiben grün.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="b22"></a>**B22 · Der Baumeister erklärt sich am Tablet, auf dem Handy verweist er auf ein größeres Gerät** · 27.12.2026 · cb2e4e12
  - **Behebt:** [BED-18](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-18--der-baumeister-ist-auf-dem-handy-zugestellt-und-am-tablet-ohne-hilfe) (niedrig)
  - **Lösung:** Gekürzt nach der Spaß-Prüfung: Den Baumeister auf Handys umzubauen, bringt euch am Computer und iPad nichts.
    - Ein Knopf „?“ öffnet auf jedem Gerät die Hilfe. Am Computer steht dort der heutige Text, mit Touch: „Links ziehen: bewegen. Rechts ziehen: umsehen. Abbauen und Setzen liegen rechts, Hoch und Runter daneben. Den Block wählst du unten in der Leiste. Auswahl: „Auswahl“ antippen, dann zwei Ecken setzen.“
    - Zwischen 720 und 980 Pixeln bleibt der Text bei „Testwelt“ und „Zurück“ stehen, statt mit allen Beschriftungen zu verschwinden (`@container (max-width: 980px)`).
    - Unter 720 Pixeln Breite steht im Startmenü am Knopf des Baumeisters: „Braucht ein Tablet oder einen Computer.“ Er bleibt drückbar, damit niemand an einen Entwurf nicht mehr herankommt.
  - **Dateien:** `builder/editor.js:80-130`, `:210-235`, `ui/start.js`
  - **Fertig, wenn:** Am iPad quer und hochkant sind Hilfe, „Testwelt“ und „Zurück“ lesbar. Bei 390 Pixeln Breite steht der Hinweis. Bilder angesehen.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="b23"></a>**B23 · Fünf Kleinigkeiten an Eingabe und Lesbarkeit** · 27.12.2026 · e9969b60, dc487969, 202c62f6 (Cmd in WebKit mit nachgestellten Tasten geprüft, mit echter Tastatur offen)
  - **Behebt:** [BED-19](berichte/review/2026-12-22/bedienung/BERICHT.md#bed-19--kleinigkeiten) (niedrig)
  - **Lösung:** Fünf voneinander unabhängige Punkte.
    - [x] **Mehr als 500 Änderungen im Entwurf.** Fällt in `apply()` der älteste Schritt weg, wird er zur neuen Grundlage: `floor = undoStack.shift().serial`. `top()` liefert bei leerem Stapel `floor` statt des Anfangswerts. Ist der gesicherte Stand älter als `floor`, passt er nie mehr, und der Entwurf bleibt zu Recht „geändert“. Prüfung: 600 Änderungen, 500-mal zurücknehmen, `dirty` ist wahr. Ohne Kürzen bleibt alles wie heute. Datei `builder/draft.js:180-200`.
    - [x] **Tasten im hellen Thema.** `.glim kbd { background: #243029; color: #ffe3af; box-shadow: inset 0 0 0 1px #0006; }` in `ui/theme.js`. Die Regel aus `core.css` greift dann im Spiel nicht mehr. Prüfung: Kontrast mindestens 4,5 zu 1 in beiden Themen, am Tagebuchknopf und in der Hilfe des Baumeisters.
    - [x] **Abgebrochene Berührung.** Bei `pointercancel` löst `up()` nur den betroffenen Finger, ohne `reset()`: eine gedrückte Fläche verliert `is-down` und löst nichts aus, der Lauf-Daumen endet nur, wenn er selbst abbrach. Prüfung: zwei Finger, einen abbrechen, der andere läuft weiter. Datei `ui/input.js:449`.
    - [x] **Cmd-Taste am Mac.** Vermutung, zuerst am Mac prüfen: W halten, Cmd drücken, W loslassen. Läuft die Figur weiter, leert `keyup` von `MetaLeft` und `MetaRight` die gehaltenen Tasten (`held.clear(); emitMove();`). Datei `ui/input.js:246`.
    - [x] **Kleine Schrift.** Ziffern der Schnellleiste 11 statt 9 Pixel, Beschriftung der kleinen Touch-Flächen 11 statt 10. „Vorschlag“ und „Annehmen“ passen dann nicht mehr in 54 Pixel. Deshalb wächst `--ts` auf mindestens 60 Pixel, kürzere Namen wären unklar. Ausnahme ist die niedrige Anordnung aus B15, dort steht nur das Zeichen, der Name bleibt im `aria-label`.
  - **Dateien:** `builder/draft.js`, `ui/theme.js`, `ui/hud.js` (Schnellleiste), `ui/input.js`
  - **Fertig, wenn:** Jeder Punkt hat seine genannte Prüfung. Der Punkt zur Cmd-Taste ist an einem echten Mac ausprobiert, das Ergebnis steht im Bericht.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="g12"></a>**G12 · Die Dorfseite zeigt im Folgejahr, wessen Geschichte noch fehlt** · 25.12.2026 · b9ff06a9 (Karte nach der zwölften Geschichte folgt mit G7)
  - **Behebt:** [GESCH-13](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-13--das-folgejahr-verlangt-zwölf-nebengeschichten-ohne-übersicht) (mittel)
  - **Lösung:** `villagePage()` ruft je Person das vorhandene `villageSideStory(state, id)` auf. Unter „Lindhain“ steht nach dem Finale „Geschichten: 7 von 12 erzählt“. Je Bewohner eine Zeile:
    - gesperrt: „{Titel} · noch 2 Herzen“
    - offen: „{Titel} · Schritt 2 von 3“, bei `bring` dazu „braucht 6 × Holzplanke“, bei `together` „kommt beide“
    - fertig: „{Titel} · erzählt“
    - Fabius zusätzlich, wenn er heute nicht da ist: „wieder da am 8. Frühling“
    - Mit G22 beginnen sechs Geschichten schon vor dem Finale. Dann erscheint die Übersicht ab der ersten offenen und nennt auch den Grund einer Sperre, siehe dort.
    - Offene Einträge stehen oben. Der Schritttext des Kapitels nennt den Ort: „Feiert die Feste und helft allen zwölf im Dorf. Wer noch fehlt, steht im Tagebuch unter Dorf.“
  - **Dateien:** `ui/journal.js:720-742`, `content/chapters/folgejahr.js`
  - **Fertig, wenn:** Reine Prüfung der Zeilen für alle drei Zustände. Der zwölfte Abschluss löst die Karte aus G7 aus.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="g20"></a>**G20 · Rosweth zählt richtig und bittet um etwas, das der Hof hat** · 25.12.2026 · b8d50bd4
  - **Behebt:** [GESCH-24](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-24--rosweth-zählt-zu-wenige-augen), [SP2-26](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-26--rosweth-bittet-um-erde-von-eurem-hof-dort-gibt-es-keine) (niedrig)
  - **Lösung:** Antwort im Schritt `erde`: „Die Keimlinge strecken sich schon. Kommt beide und schaut sie euch an. Vier Augen sehen mehr als meine zwei.“
    - Unter der Hofwiese liegt gleich Stein, Erde gibt es dort nicht. Sie bittet deshalb um drei Grasblöcke: `request` wird `block.grass`, Text „Bringt mir drei Grassoden von eurem Hof, mit der Erde daran. Wo eure Lichtsaat stand, sind sie besonders gut.“ Im Gespräch davor heißt es „Mit Grassoden von eurem Hof wachsen sie bestimmt besser.“ Die Schrittkennung `erde` bleibt.
  - **Dateien:** `content/people/folgejahr.js:117-123`
  - **Fertig, wenn:** Der Satz steht im Spiel, `7n` (Länge) bleibt grün. Drei Grasblöcke vom Hof schließen die Bitte ab. Wer schon Erde gesammelt hat, behält sie.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="d2"></a>**D2 · Musik und Klänge entstehen im Worker, ohne das Bild anzuhalten, und der Speicher hat eine Obergrenze** · 25.12.2026 · 2eb39abe (Hörprobe und Geräteprobe offen)
  - **Behebt:** [BILD-02](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-02-beim-betreten-eines-gebiets-steht-das-bild-mehrmals-gut-eine-halbe-sekunde), [BILD-08](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-08-der-musikspeicher-wächst-solange-die-welt-offen-ist) (hoch)
  - **Lösung:** Beide Befunde haben eine Ursache: `bufferOf` rechnet jeden neuen Ton sofort im Hauptfaden und behält ihn für immer. Eine Probe in Node auf dem Entwicklungsrechner (`korrekturen/proben/proben-d/ton.mjs`) ergab 56 bis 241 ms und 1,3 MB je Flächenton bei 48 kHz, aber nur 1 bis 8 ms je Melodie- oder Basston. Die erste Phrase kostet je nach Ort 187 bis 879 ms.
    - [x] **Worker:** `audio/tone-worker.js` nach dem Muster von `render/mesh-worker.js` (`type: 'module'`, Meldungen `ready` und `error`, übertragbare Puffer). Aufträge `{ ticket, art: 'note' | 'sound', … }`, gerechnet mit den vorhandenen Funktionen `renderNote` und `renderSound`. Der Auftrag ist so offen gebaut, dass die Stimmen aus A3 (`audio/voice.js`, auf `glimmer/cutscenes` im Rohbau) als dritte Art dazukommen können.
    - [x] **Flächen mit 24 kHz:** Töne der Klangfarben pad, drone, choir und strings mit halber Abtastrate rechnen und als Puffer mit 24 000 Hz anlegen, der Kontext rechnet beim Abspielen um. Gemessen: ein Drittel bis die Hälfte der Rechenzeit, halber Speicher, Anteil über 11 kHz unter −39 dB (choir), sonst unter −49 dB. Der Unterschied ist voraussichtlich nicht hörbar, eine Hörprobe steht noch aus.
    - [x] **Im Voraus:** Beim Szenenwechsel fordert `setScene` zuerst alle Töne der ersten Phrase an. Das alte Stück spielt weiter, die Überblendung (`fadeOut`, `attach`) beginnt erst, wenn sie da sind, spätestens nach 4 s. Danach ist immer die nächste Phrase vorab angefordert. Wechselt die Szene inzwischen erneut, gilt nur die letzte.
    - [x] **Nie warten:** Fehlt ein Ton zu seinem Zeitpunkt, entfällt er und zählt in `stats().late`. Mit Worker wird im Hauptfaden kein Musikton gerechnet.
    - [x] **Ereignisklänge:** Nach der ersten Eingabe rechnet der Worker alle Namen aus `SOUNDS` vor (56 Stück, zusammen 276 ms und 8,7 MB). Wird ein Klang vorher gebraucht, entsteht er wie heute sofort im Hauptfaden (höchstens 48 ms, einmalig). Sie bleiben dauerhaft im Speicher, ihre Zahl ist fest.
    - [x] **Obergrenze:** Musikpuffer als LRU mit höchstens 32 MB. Nach zehn Minuten braucht ein Ort mit den 24-kHz-Flächen 8,6 bis 14,2 MB, zwei Stücke passen also hinein. Verwerfen ist ungefährlich: Eine laufende Quelle hält ihren Puffer selbst. Töne der laufenden und der nächsten Phrase werden nie verworfen. `stats().bytes` nennt die Belegung.
    - [x] **Ohne Worker:** Startet er nicht oder meldet einen Fehler, rechnet eine Warteschlange höchstens einen Ton je `setTimeout`-Scheibe. Für `OfflineAudioContext` und `timers: false` bleibt der heutige synchrone Weg, damit `pump()` in den Prüfungen vollständig plant. Die Option heißt `createWorker` wie beim Renderer.
  - **Dateien:** `audio/tone-worker.js` (neu), `audio/music.js:442` (`bufferOf`), `audio/music.js` (`setScene`, `attach`, `pump`, `stats`, `dispose`), `audio/sounds.js` (`bufferOf`), `play.js:549`, `assets/js/os/store/catalog/spiele.js:98` (`parts`)
  - **Fertig, wenn:** Der Weg in den Stollen aus dem Review zeigt mit Musik keine Bildlücke über 50 ms, die auf Tonberechnung zurückgeht (vorher zwei Lücken mit etwa 560 ms). `music.stats().bytes` bleibt nach einem Rundgang durch alle Orte und vier Jahreszeiten unter 32 MB (vorher 422 MB), `late` bleibt dabei nahe 0. Unit-Prüfung für LRU, Szenenwechsel während des Rechnens und Rückfall ohne Worker. `2t.test.mjs` und `7t.test.mjs` bleiben grün. Hörprobe der Flächen mit 24 und 48 kHz im Vergleich.
  - **Umfang:** groß · **Braucht:** D1

- [x] <a id="d3"></a>**D3 · Größenänderung und Bildschirmwechsel lassen das Bild stehen und machen es sofort wieder scharf** · 25.12.2026 · 34bb46bc
  - **Behebt:** [BILD-05](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-05-beim-ändern-der-fenstergröße-wird-die-welt-schwarz), [BILD-13](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-13-nach-dem-wechsel-auf-einen-bildschirm-mit-anderer-pixeldichte-bleibt-das-bild-unscharf) (mittel)
  - **Lösung:** Eine neue Größe leert die Zeichenfläche, gezeichnet wird aber erst im nächsten Bild. Deshalb blitzt die Welt schwarz auf. `size()` in `stage.js` merkt künftig nur noch Breite und Höhe. Zu Beginn von `stage.draw` vergleicht die Fläche gemerkte Breite, Höhe und `Math.min(2, window.devicePixelRatio || 1)` mit den zuletzt gesetzten Werten und ruft `renderer.resize` nur bei einer Änderung auf, unmittelbar vor dem Zeichnen im selben Bild. Weil die Pixeldichte in jedem Bild geprüft wird, ist auch der Wechsel des Bildschirms abgedeckt, ohne eigenen Lauscher. Beim Anlegen der Fläche wird die erste Größe wie heute sofort gesetzt.
  - **Dateien:** `stage.js:55` (`size`), `stage.js` (`draw`)
  - **Fertig, wenn:** Browserprüfung mit einem Profil: Fenster in 20 Schritten ziehen, in jedem Bild ist die Bildmitte nicht schwarz. Danach die Pixeldichte über die Browserwerkzeuge von 1 auf 2 stellen: Die Zeichenfläche hat im nächsten Bild die doppelte Auflösung. Der Baumeister (`builder/editor.js:145`) nutzt dieselbe Fläche und zeigt dasselbe Verhalten.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="d5"></a>**D5 · Steht die andere Figur im Weg der Kamera, wird sie ausgeblendet** · 27.12.2026 · 5ea0e8ca, 1837ecf3
  - **Behebt:** [SP1-18](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-18--in-engen-räumen-füllt-die-andere-figur-das-ganze-bild) (mittel)
  - **Lösung:** Für die eigene Figur gibt es die Regel schon (`SELF_HIDE = 1.2`). Sie gilt künftig auch für die andere Spielerin und für Bewohner. Gemessen wird der Abstand vom Auge zur Körperachse, also zur Strecke von `pos.y + 0,2` bis `pos.y + 1,8`.
    - In der Schulteransicht: ausblenden unter 1,2 Blöcken, wieder zeigen ab 1,4. Der Unterschied verhindert Flackern an der Grenze.
    - In der Ich-Sicht: ausblenden unter 0,5, wieder zeigen ab 0,7. So bleibt die Partnerin bei Umarmung und Handhalten sichtbar.
    - Umsetzung über das vorhandene Feld `hidden` der Figur, damit der Faden weiter gezeichnet wird. Namensschild und Ansprechen bleiben unverändert.
    - Als reine Funktion `tooClose(eye, pos, wasHidden, first)` neben `mix`, damit sie ohne Browser prüfbar ist.
    - **Enge Räume.** Drückt eine Wand die Schulterkamera eine Sekunde lang auf weniger als 1,6 Blöcke an den Kopf, wechselt das Bild weich in die Ich-Sicht. Ist hinter der Figur eine Sekunde lang wieder mehr als 2,4 Blöcke Platz, geht es zurück. Die gewählte Ansicht bleibt gespeichert. Wer in einem Raum selbst V drückt, behält seine Wahl, bis die Figur ihn verlässt.
    - In Szenen gilt diese Regel nicht. Dort sorgt die „freie Sicht“ aus A2 dafür, dass Figuren nicht im Bild stehen.
  - **Dateien:** `play.js:114`, `play.js:1237`, `play.js:1298`, `play.js:1303`
  - **Fertig, wenn:** Unit-Prüfung für die vier Grenzen. Am Standplatz „Treppe der Tiefmine“ aus SP1-18 füllt die andere Figur das Bild nicht mehr, und beim Gehen durch die Grenze flackert sie nicht. In einer Hütte mit 3 × 3 Feldern schaltet das Bild einmal um, vor der Tür einmal zurück.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="d6"></a>**D6 · Bewohner, Gesten und der Blick der Partnerin bewegen sich in jedem Bild weich** · 27.12.2026 · 9bb0fc51
  - **Behebt:** [BILD-07](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-07-bewohner-gesten-und-der-blick-der-partnerin-rucken-mit-20-schritten-je-sekunde) (mittel)
  - **Lösung:** Drei Werte springen heute je Rechenschritt. Tiere und Wesen nutzen bereits den Bruchteil `part` aus `play.js:1361`. Ihn an den Anfang des Bildaufbaus ziehen und auch hier verwenden:
    - `mix`: `yaw` auf dem kürzesten Weg überblenden (Differenz in den Bereich −π bis π bringen), `pitch` linear. Bei einem Ortswechsel (`jumped`) gilt weiter sofort der neue Blick. Der eigene Blick kommt wie bisher direkt aus der Eingabe.
    - `gestureOf`: `age = (lastTick + part − g.tick) × TICK`. Ob die Geste gilt, entscheidet weiter der ganze Schritt.
    - `village.peopleAt(tick, records, part = 0)` und `personAt(id, tick, records, part = 0)`: `tick` bleibt ganzzahlig, erst der letzte Aufruf wird zu `sample(plan, min(tick % dayTicks + part, dayTicks − 0,001))`. `sample` verträgt Bruchteile. Nur `play.js:1238` übergibt `part`. Regeln und Aufträge rufen weiter ohne auf, der Spielstand bleibt also gleich.
  - **Dateien:** `play.js:1081`, `play.js:1204`, `play.js:1238`, `play.js:1361`, `sim/village.js:259`, `sim/village.js:276`
  - **Fertig, wenn:** Unit-Prüfung: `peopleAt(t, r, 0)` gleicht `peopleAt(t, r)`, bei 0,5 liegt ein gehender Bewohner zwischen beiden Schritten, `mix` dreht von 3,1 nach −3,1 über den kurzen Weg. `3k.test.mjs` und die Prüfungen zu 6D bleiben grün. Messung bei 60 Bildern je Sekunde: Ein gehender Bewohner hat in jedem Bild eine neue Position.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="d7"></a>**D7 · Bei Regen, Gewitter und Schnee verschwindet die Ferne gleichmäßig im Dunst** · 25.12.2026 · 2fc0f453
  - **Behebt:** [BILD-06](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-06-bei-regen-gewitter-und-schnee-wird-die-ferne-zur-strichzeichnung) (mittel)
  - **Lösung:** Der Nebel wird mit dem Licht der Fläche abgedunkelt, damit Höhlen dunkel bleiben. Das Licht enthält aber die Schattierung der Blockkanten, deshalb bleiben im Dunst dunkle Linien stehen. Die Kantenschattierung senkt den Wert bei vollem Himmel nie unter 0,52. In beiden Shadern daher `mix(0.15, 1.0, max(…))` ersetzen durch `mix(0.15, 1.0, smoothstep(0.0, 0.5, max(…)))`. Unter freiem Himmel ist der Nebel damit überall gleich hell, bei Licht 0 bleiben es 15 %.
  - **Dateien:** `render/renderer.js:201` (Blöcke), `render/renderer.js:265` (Wasser)
  - **Fertig, wenn:** Bilder bei Regen, Gewitter und Schnee vom Standplatz aus BILD-06 zeigen in der Ferne keine Kantenlinien. Die Prüfung `1i-licht.mjs` bleibt grün, Höhlen und Stollen sind so dunkel wie vorher. Halbdunkle Übergänge (Höhleneingang) werden im Bild verglichen, dort wird der Dunst etwas heller.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="d4"></a>**D4 · Unter Wasser ist alles blau verschleiert und die Oberfläche von unten zu sehen** · 25.12.2026 · 06743b01
  - **Behebt:** [BILD-04](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-04-unter-wasser-ist-kein-wasser-zu-sehen) (mittel)
  - **Lösung:** Der Renderer kennt die Wasserzellen bereits (`levels`). In `draw` prüfen, ob das Auge in einer Wasserzelle und unter deren Wasserstand liegt. Dann gilt für dieses Bild:
    - Dunst: `fogNear` 0, `fogFar` 14, `fogMax` 0,96, Farbe = `waterColor` × Himmelshelligkeit × 0,55. Das gilt auch für Figuren, Gegenstände und den Himmel, der einfarbig in der Dunstfarbe gezeichnet wird. Regen und Schnee entfallen. Die Werte sind Startwerte und werden am Bild geprüft.
    - Oberfläche: Im Wasserdurchgang `CULL_FACE` ausschalten, damit die vorhandenen Flächen auch von unten erscheinen, danach wieder einschalten. Neue Flächen in `buildWater` sind nicht nötig.
    - Der Übergang ist hart, sobald das Auge die Oberfläche kreuzt. Eine geteilte Ansicht entsteht nicht.
    - Die Regel hängt nur am Auge der Kamera. Sie gilt damit auch in Szenen, etwa beim Blick in die Tiefe des Spiegelsees (S12). `stats()` meldet `underwater`.
  - **Dateien:** `render/renderer.js:847` (`draw`), `render/renderer.js:804` (`drawWater`), `render/renderer.js:875`
  - **Fertig, wenn:** Bildvergleich im Spiegelsee mit Auge 0,3 über und 0,3 unter der Oberfläche, bei Tag und Nacht: Unten ist das Bild blau, Boden in 3 Blöcken sichtbar, in 14 Blöcken nicht mehr, die Oberfläche ist von unten zu sehen. Über Wasser ist das Bild unverändert.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="d8"></a>**D8 · Handys zeichnen vier Teilstücke weit, und die Sichtweite ist im Spielmenü einstellbar** · 25.12.2026 · b527f50d (Geräteprobe offen)
  - **Behebt:** [GES-09](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-09--die-kleinere-sichtweite-auf-dem-handy-wurde-beauftragt-aber-nicht-gebaut) (mittel)
  - **Lösung:** 7N hatte eine kleinere Sichtweite auf dem Handy zugesagt, gebaut ist überall 6.
    - `stage.setView(n)`: ändert `view`, ruft `retarget` für die aktuelle Mitte auf (zu ferne Teilstücke fallen weg, fehlende werden eingereiht) und setzt den Dunst über das neue `renderer.setFog((n + 1) × CHUNK)`. `fogFar` ist im Renderer dafür kein fester Wert mehr.
    - Vorgabe: 4 auf dem Handy, sonst 6. Handy heißt: grober Zeiger (`coarse` aus `core/util.js`) und kürzere Bildschirmseite unter 600 CSS-Pixel. Tablets behalten 6 und bleiben damit dem Computer gleichwertig.
    - Spielmenü: ein Knopf nach dem Muster der Lautstärke, Beschriftung „Sichtweite: nah“, „Sichtweite: mittel“, „Sichtweite: weit“ für 4, 5 und 6. Er steht hinter „Musik“. Der Wert liegt wie die Lautstärke je Gerät in `prefs`. Neu in `play.js`: `view(next)` nach dem Muster von `audio(next)`.
    - Die Spaß-Prüfung zählt den Eintrag zu den Arbeiten, die warten können. Für das Handy stimmt das. Er bleibt, weil dieselbe Einstellung auch ein iPad entlastet, das nach einer Stunde warm wird, und das weiß heute niemand.
    - Die Sichtweite ändert nur das Bild. Rechnung, Wesen und Netz bleiben gleich, beide dürfen Verschiedenes wählen.
    - Szenen aus A2 mit weitem Blick können `stage.setView(6)` für ihre Dauer setzen und danach den Gerätewert zurückholen.
  - **Dateien:** `stage.js:46`, `stage.js` (`retarget`), `render/renderer.js:317`, `render/renderer.js:872`, `play.js:218`, `play.js:1455`, `session.js:711`
  - **Fertig, wenn:** Mit nachgestelltem Handy (390 × 844, grober Zeiger) meldet `stage.stats()` nach dem Laden deutlich weniger Teilstücke als mit 6, und der Dunst verdeckt den Rand. Umschalten im Menü wirkt ohne Neuladen in beide Richtungen und bleibt nach dem Neustart erhalten. Bildrate auf einem echten Handy vorher und nachher notieren.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="d9"></a>**D9 · Nach einem Grafikverlust kommt das Bild zurück, oder das Spiel sagt, was zu tun ist** · 25.12.2026 · 968c9059 (Geräteprobe offen)
  - **Behebt:** [BILD-03](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-03-nach-einem-grafikverlust-ohne-rückkehr-bleibt-das-bild-leer-ohne-hinweis-und-fotos-gehen-nicht-mehr) (mittel)
  - **Lösung:**
    - Fotos: `onLost` lehnt alle offenen Aufnahmen mit einem Fehler ab und leert die Liste. `capture()` lehnt sofort ab, solange der Kontext fehlt. `photo()` meldet dann wie heute „Das Foto ließ sich nicht sichern.“ und gibt `shooting` wieder frei.
    - Zustand: `createRenderer` bekommt die Option `onContext(zustand)` mit `'lost'`, `'restored'` und `'failed'` (wenn `initGL` beim Wiederherstellen scheitert). `stage.js` und `play.js` reichen sie an die Sitzung weiter.
    - Hinweis: Kommt nach `'lost'` innerhalb von 3 s kein `'restored'`, oder kommt `'failed'`, zeigt die Sitzung eine Tafel über `panel`. Titel: „Das Bild ist weg“. Text: „Der Browser hat die Grafik angehalten. Euer Stand wird gesichert, bevor die Seite neu lädt.“ Knopf: „Seite neu laden“. Er macht dasselbe wie `onHide` (Gastgeberin: `snapshot()`, beide: `store.flush()`), wartet höchstens 3 s darauf und ruft dann `location.reload()` auf.
    - Kommt das Bild doch zurück, schließt sich die Tafel von selbst. Die 3 s zählen nur bei sichtbarer Seite, weil Browser den Kontext im Hintergrund wegnehmen dürfen.
  - **Dateien:** `render/renderer.js:627`, `render/renderer.js:640`, `render/renderer.js:1046`, `stage.js:50`, `play.js:979`, `session.js:106`
  - **Fertig, wenn:** Browserprüfung mit `WEBGL_lose_context`: Verlust und Rückkehr nach 1 s zeigen keine Tafel und danach das volle Bild. Verlust ohne Rückkehr zeigt nach 3 s die Tafel. Ein Foto während des Verlusts endet mit der Meldung, das nächste nach der Rückkehr gelingt.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="d11"></a>**D11 · Regen klingt unter einem Dach gedämpft, in Höhlen gar nicht, und nach dem Blitz donnert es** · 25.12.2026 · 43c5425c (Hörprobe und Geräteprobe offen)
  - **Behebt:** [BILD-09](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-09-regen-ist-im-stollen-und-im-haus-so-laut-wie-draußen), [BILD-15](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-15-gewitter-blitzt-aber-es-donnert-nicht) (niedrig)
  - **Lösung:**
    - Dachfaktor: alle 20 Bilder das Himmelslicht am Kopf lesen (`world.lightAt(…).sky`, 0 bis 15). Bei 15 ist der Faktor 1, darunter `(sky / 15)² × 0,6`. Tief im Stollen ist er damit 0, am Fenster leise.
    - Regen: `rain` erhält Wetterstärke (0,5 oder 0,8 wie heute) mal Dachfaktor. Gesendet wird nur bei einer Änderung über 0,02 oder wenn 0 erreicht ist. In der Pause gilt 0 (D1). Der Aufruf beim Szenenwechsel entfällt.
    - Donner: neuer Klang `thunder` am Ende von `SOUNDS`: tiefes gefiltertes Rauschen, etwa 2,8 s, kurzer Anschlag, langes Grollen. Steigt `flashAt(now / 1000)` bei Gewitter von 0 auf über 0, folgt der Donner nach 0,6 bis 2,5 s, abgeleitet aus der Nummer des Blitzes. Pegel 0,5 × (0,3 + 0,7 × Dachfaktor), im Haus und im Stollen also dumpf und leise, aber hörbar. `time` ist dieselbe wie im Bild, der Donner passt immer zum eigenen Blitz.
    - In der Pause entstehen keine neuen Donner.
    - A3 plant einen Klang „Sturm“ und A4 Wetter nur für die Szene. Beide benutzen `thunder` und den Regenweg mit, statt eigene anzulegen. Gilt in einer Szene deren Wetter, liest der Klang dasselbe Wetter wie das Bild.
  - **Dateien:** `play.js:1386`, `play.js:1402`, `audio/sounds.js:56`, `render/sky.js:91`
  - **Fertig, wenn:** Unit-Prüfung für Dachfaktor und Donnerzeitpunkt. `2t.test.mjs` prüft den Pegel von `thunder` wie bei jedem Klang. Im Spiel mit Gewitter: im Freien laut, im Haus leiser, im Stollen `loops.rain` gleich 0, und zu jedem Blitz zählt `played.thunder` um eins hoch.
  - **Umfang:** klein · **Braucht:** D1

- [x] <a id="d10"></a>**D10 · Ein einziger Zeichenaufruf für alle Figuren statt Hunderter** · 25.12.2026 · bf250aa2
  - **Behebt:** [BILD-12](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-12-figuren-brauchen-im-dorf-mehr-zeichenaufrufe-als-die-ganze-welt) (niedrig)
  - **Lösung:** `each()` zeichnet jeden Quader einer Figur einzeln, im Dorf 422 Aufrufe je Bild. Für Gegenstände gibt es den schnellen Weg schon.
    - Alle deckenden Teile aller Figuren mit `packParts` in einen gemeinsamen Puffer legen und mit einem `drawInstances('actors', …)` zeichnen. Der Puffer wird wiederverwendet und nur vergrößert, nicht je Bild neu angelegt. Das Licht je Figur kommt wie bei den Gegenständen aus `rawAt`.
    - Durchsichtige Teile gehen weiter über `frame.later`.
    - Figuren außerhalb des Bildausschnitts nicht zeichnen. Ihr Bewegungszustand läuft weiter, damit sie beim Hereinkommen nicht springen.
    - Im selben Schritt `precision highp float` in beiden Fragment-Shadern von `render/actors.js`, denn `mediump` reicht auf manchen Handys nicht für Entfernungen im Dunst.
    - **Zeitpunkt.** Kann warten, da hat die Spaß-Prüfung recht. Bauen, wenn das echte iPad im Dorf unter 40 Bilder je Sekunde fällt oder die ersten Szenen aus A4 ruckeln. Nur die Zeile mit `highp` kommt gleich mit.
    - Der Gewinn hilft vor allem Szenen aus A4 und A6 mit vielen Figuren.
  - **Dateien:** `render/actors.js:2225` (`each`), `render/actors.js:2368` (`drawActors`)
  - **Fertig, wenn:** Der Dorfplatz aus BILD-12 braucht für Figuren weniger als 20 Zeichenaufrufe (vorher 422). Bildvergleich vorher und nachher für Spielfiguren, Bewohner, Gesten, gehaltene Gegenstände und Kleidung ohne sichtbaren Unterschied. Die Figurenvorschau (`render/figure.js`) bleibt gleich.
  - **Umfang:** mittel · **Braucht:** nichts

- [x] <a id="d12"></a>**D12 · Antwortet der Netz-Worker nicht mehr, übernimmt der Hauptfaden** · 25.12.2026 · 2db2313f
  - **Behebt:** [BILD-11](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-11-stirbt-der-netz-worker-fehlen-neue-teile-der-welt-dauerhaft) (niedrig)
  - **Lösung:** Der Wächter gilt heute nur bis zur ersten Antwort. Künftig merkt sich jeder Auftrag beim Absenden Zeit und Bildnummer. `draw` prüft einmal je 60 Bilder den ältesten offenen Auftrag: Ist er älter als 5 s und sind seitdem mindestens 60 Bilder gezeichnet, ruft es das vorhandene `fallback('Worker antwortet nicht')` auf. Es reicht offene Aufträge schon heute an den Hauptfaden weiter. Weil nur gezeichnete Bilder zählen, löst Zeit im Hintergrund nichts aus. Ein Neustart des Workers ist nicht nötig, der Hauptfaden genügt bis zum nächsten Laden.
  - **Dateien:** `render/renderer.js:568`, `render/renderer.js:597`, `render/renderer.js:847`
  - **Fertig, wenn:** Prüfung mit einem Ersatz-Worker, der nach der dritten Antwort schweigt: Nach 5 s steht `stats()` auf Hauptfaden, und alle Teilstücke erscheinen. Ein langsamer Worker (1 s je Auftrag) löst nichts aus.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="n7"></a>**N7 · Die eigene Figur reagiert auch beim Gast sofort** · 27.12.2026 · b23563ab, 560633f9, ba49a035 (Nachlauf statt unter 30 ms: an der Kamera im Median 33 ms auf beiden Geräten, im Review-Skript 49 ms beim Gast)
  - **Behebt:** [NETZ-06](berichte/review/2026-12-22/netz/BERICHT.md#netz-06--die-figur-des-gasts-reagiert-spürbar-später-als-die-der-gastgeberin) (mittel)
  - **Lösung:** Das Gastgerät rechnet nur die eigene Figur voraus. Maßgeblich bleibt die Gastgeberin.
    - **Vorausrechnen:** `frame` führt beim Gast wie bei der Gastgeberin einen festen Schritt von `TICK`. Je Schritt ruft es `stepActor(world, { moveBody, BODY }, own, ownMotion, eingabe, TICK, tempoOf(rec, actorId, lastTick))` auf und sendet danach `move`. `MOVE_EVERY` entfällt, es sind dann 20 statt 30 Meldungen je Sekunde. Die Position nach jeder `seq` merkt sich ein Ring von 60 Einträgen.
    - **Bestätigen:** `pose` erhält das wahlfreie Feld `ack`, die letzte verarbeitete `seq` des Gasts.
    - **Angleichen:** Je `pose` gilt Abweichung = bestätigte Position minus gemerkte Position zu `ack`. Bis 1,5 Blöcke werden 20 % davon über `moveBody` verschoben, damit niemand in eine Wand rutscht. Darüber springt die Figur auf den bestätigten Ort. Dieselbe Verschiebung geht auf alle gemerkten Positionen.
    - **Kein Vorausrechnen**, wenn die eigene Figur ruht (`rec.rest`), gefallen ist (`isDown`), die Partie steht oder `ack` fehlt. Dann gilt `posesAt` wie heute. Danach, nach `resync()` und nach einem Ortswechsel beginnt es neu beim bestätigten Ort.
    - **Anzeige:** `posesAt` liefert für die eigene Figur die gemischte Vorausrechnung, für alle anderen weiter den Puffer mit 100 ms.
    - **Geprüft** ohne Browser in der echten Welt mit zufälligem Laufen und Springen. Bei 20 ms Laufzeit je Richtung war die Abweichung fast immer 0. Bei 50 ms mit Schwankung und 1 % Verlust lag sie im Median bei 0,06 Blöcken, in 95 % unter 0,35, mit ein bis zwei harten Sprüngen in fünf Minuten. Eine Sekunde nach dem Anhalten stand die Figur höchstens 0,02 Blöcke daneben. Probe: `korrekturen/proben/netz-proben/vorausrechnen.mjs`
    - **Grenze:** Die Gastgeberin prüft Bauwünsche weiter an ihrem Stand. Im vollen Lauf kann ein Block knapp außer Reichweite abgelehnt werden. Eigene Bauten erscheinen weiter erst nach der Bestätigung.
  - **Zurückgestellt (O2, Abnahme k20):** Eingabeschlange bei der Gastgeberin. Beim Loslassen gleitet die Figur des Gasts manchmal bis zu 0,215 Blöcke nach. Nach der Geräteprobe entscheiden: [k20, Abschnitt 6](berichte/k20/VORLAGE.md#o2--eingabeschlange-bei-der-gastgeberin-n7).
  - **Dateien:** `play.js:106`, `play.js:1036`, `play.js:1056`, `play.js:1086`, `play.js:1225`, `play.js:1428`, `net/protocol.js:98`
  - **Verträglichkeit:** Spielstand unverändert. `ack` ist ein zusätzliches Feld, die Feldprüfung erlaubt es. Ohne `ack` spielt der Gast wie heute.
  - **Fertig, wenn:** `netz/eingabe-verzug.mjs` aus dem Review misst beim Gast höchstens 60 ms im Median bis zum Losgehen (heute 131) und unter 30 ms Nachlaufen (heute 100). Springen, Treppen, Türen, Ballonfahrt, Schlafen und Fallen laufen in `1k`, `2i-hof`, `6i` und `7q` ohne Rucken. Die Probe wird eine reine Prüfung.
  - **Umfang:** mittel · **Braucht:** nichts. Mit A5 abstimmen: Während einer Szene darf der Gast nicht vorausrechnen.

- [x] <a id="w10"></a>**W10 · Am Ziel eines Kapitels lassen euch die Wesen in Ruhe** · 27.12.2026 · 7c8a9420
  - **Behebt:** [SP1-28](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-28--wesen-beißen-während-man-das-tagebuch-liest) (niedrig)
  - **Lösung:** Um die Marken des laufenden Schritts gilt ein ruhiger Kreis von 6 Blöcken, auch um beide Marken bei zwei Stationen und um die Ballonkörbe nach `aufstieg`. Wesen beachten Figuren darin nicht, und keines entsteht dort. So kann man lesen und zustimmen, ohne dass das Spiel wissen muss, ob ein Tagebuch offen ist. Ein Wächter hält sich daran nicht. Während eines Wächterkampfs (W2) ist der Kreis 10 Blöcke groß, so weit reicht das Kampffeld.
    - Neue reine Funktion `storyMarks(chapters, records, anchor)` in `sim/story.js`, gebaut wie `guardianProps`. `createCreatureSystem({ marks })` erhält sie aus `play.js`. In `creatureStep` gelten Figuren im Kreis als nicht vorhandenes Ziel, in `spawnSpot` ist der Kreis gesperrt. W6 (Hof) nutzt dieselbe Abfrage.
    - Wer das Tagebuch anderswo in der Nacht öffnet, bleibt angreifbar. Dort steht oben weiter der Mut.
  - **Dateien:** `sim/creatures.js:205,300-330,430-455`, `sim/story.js`, `play.js:212`
  - **Fertig, wenn:** Reine Prüfung im Moor und am Korb: 60 s an der Marke ohne Berührung, 8 Blöcke daneben wie bisher. `7k` bleibt grün, die Prüfungen dort rufen das System ohne `marks` auf.
  - **Umfang:** klein · **Braucht:** nichts. G1 verlegt die Zustimmung ans Ziel und verkürzt das Lesen zusätzlich.

- [x] <a id="w11"></a>**W11 · Wer gefallen ist, liegt sichtbar am Boden** · 27.12.2026 · 83a7502d
  - **Behebt:** [SP1-13](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-13--eine-gefallene-steht-im-bild-aufrecht) (niedrig)
  - **Lösung:** `play.js` gibt gefallenen Figuren in der Liste `actors` das Feld `fallen: true` mit. `actorParts` zeichnet dann die vorhandene Liegehaltung: `restParts(actor, st, [x − 0,5, y − 1, z − 0,5], { fallen: true })`. Bei `fallen` entfallen Decke und „Zzz“, dafür kommen zwei Beine in der Farbe der Hose dazu. Gehaltener Gegenstand und Geste entfallen.
    - Über ihr steht ein Leuchtpunkt in ihrer Farbe (`marks`, Art `beacon`), solange die Frist läuft. Er ist auch im Dunkeln und durch die Gruppe hindurch zu sehen.
    - Ihre eigene Kamera bleibt, wie sie ist.
  - **Dateien:** `play.js:1296-1302` und `:1334`, `render/actors.js:324,812-854`
  - **Fertig, wenn:** Ein Bild der Szene aus `bilder/11-gefallen-steht-aufrecht.jpg` zeigt die liegende Figur mit Leuchtpunkt. Nach Wiederbeleben und nach dem Aufwachen steht sie wieder. Reine Prüfung: `fallen` ergibt Teile ohne Decke. Schlafen im Bett sieht aus wie vorher.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="w12"></a>**W12 · Auch bei sehr niedriger Bildrate läuft die Welt weiter** · 27.12.2026 · 3f150bf4
  - **Behebt:** [WELT-11](berichte/review/2026-12-22/welt/BERICHT.md#welt-11--unter-vier-bildern-je-sekunde-bleibt-die-welt-der-gastgeberin-stehen) (niedrig)
  - **Lösung:** In `frame` (`play.js:1218`) wird aus `if (dt > 0.25) dt = 0` die Zeile `dt = dt > 1 ? 0 : Math.min(dt, 0.25)`. Nur eine echte Pause über eine Sekunde verfällt. Dazwischen läuft das Spiel mit höchstens fünf Schritten je Bild langsamer weiter. Die Schleife mit `n < 5` passt schon dazu.
  - **Dateien:** `play.js:1218`
  - **Fertig, wenn:** Eine Prüfung mit künstlichen Bildabständen von 0,3 s bewegt Uhr und Figur, ein Sprung von 5 s bewegt nichts. Die Prüfungen zu Pause und Tabwechsel bleiben grün.
  - **Umfang:** klein · **Braucht:** nichts

## Stufe 3 · Hof, Welt und Kampf

*Neues Protokoll, Inhaltsstand 6, Generator 3 · erscheint gemeinsam mit Stufe 4*

- [x] <a id="h1"></a>**H1 · Kaufen, Herstellen und Verkaufen bringt nirgends mehr Gewinn, und jedes Erz braucht sein Werkzeug** · 31.12.2026 · dc2b0a94
  - **Behebt:** [HOF-01](berichte/review/2026-12-22/hof/BERICHT.md#hof-01--der-wanderstab-ist-eine-unbegrenzte-geldquelle), [SP1-24](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-24--glimmererz-macht-den-hof-wirtschaftlich-überflüssig), [SP2-03](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-03--die-höhle-neben-dem-hof-macht-den-garten-an-tag-3-überflüssig) (hoch)
  - **Lösung:**
    - Die vier Waffen in `COMBAT_ITEMS` verlieren ihr Feld `sell` (Wanderstab 20, Kupferschwert 70, Schleuder 25, Glimmerlaterne 140). Damit sind sie unverkäuflich wie alle anderen Werkzeuge. Nur der Glimmerfunke behält 12.
    - Der Glimmerbarren sinkt von 150 auf **100** Münzen, der Eisenbarren von 55 auf **40**. Kupfer bleibt bei 30. Die Einkaufspreise bleiben: 300 bei Brannik, 120 je Erz bei Fabius. Dreizehn Erz bringen damit 600 statt 900 Münzen, ein guter Zuschuss für den Ballonstoff (H2), aber kein Ersatz für den Hof.
    - **Jedes Erz braucht sein Werkzeug.** Neue Tabelle `ORE_NEEDS` neben `DIG`: Eisenerz ab der Kupferspitzhacke (`power` 2), Glimmererz ab der Eisenspitzhacke (`power` 3). `block.remove` lehnt sonst mit `no_tool` ab, das HUD sagt „Dafür braucht ihr eine Kupferspitzhacke.“ oder „… eine Eisenspitzhacke.“ Es zählt wie bei der Kraft die beste Spitzhacke im Inventar.
    - **Drei Ausnahmen:** Kupfererz geht weiter mit allem. Selbst gesetztes Erz lässt sich immer abbauen (dieselbe Prüfung wie in `digEnergy`). Im Ort Kammgebirge, also an der Ader der Geschichte, genügt jedes Werkzeug. So bleiben „Die glitzernde Ader“ und Branniks Stück aus G4 immer lösbar.
    - **Warum so und nicht billiger.** Die Höhlennacht war in beiden Durchläufen ein Höhepunkt, und die Spaß-Prüfung warnt davor, sie doppelt abzuwerten: W4 legt in neuen Welten schon ein Drittel weniger Glimmererz hinein. Deshalb 100 statt der zuerst geplanten 60. Das Geld an Tag 3 kam aus Kupfer und Eisen. Dort wirkt vor allem die Werkzeugstufe: Acht Kupfer bringen weiter 240, die neun Eisen (360 statt 495) erst nach der ersten Kupferspitzhacke. Glimmerbarren gibt es nach H5 erst nach dem Kammgebirge. Den Garten werten H4 und H5 auf.
    - Neue reine Prüfung `tests/unit/preise.test.mjs`: billigster Einkauf jeder Ware über Läden, Kiste und alle Rezepte (Erde, Sand und Stein kosten nichts), einmal ohne und einmal mit vollem Ruf. Keine Ware darf mehr einbringen, als sie kostet. Vorlage ist `kosten()` in `berichte/review/2026-12-22/hof/skripte/schleifen.mjs`.
  - **Dateien:** `content/creatures.js:97-100`, `content/recipes.js:149`, `:175` (Barren in `GOODS`), `:518-519` (`ORE_NEEDS`), `sim/building.js:437`, `ui/hud.js` (Satz zu `no_tool`), `tests/unit/preise.test.mjs` (neu)
  - **Fertig, wenn:** die neue Prüfung keine Gewinnkette findet und `ship.put` für einen Wanderstab `not_for_sale` meldet. Eine weitere geht jedes Erz mit jeder Spitzhacke durch, dazu die drei Ausnahmen. In einer Kopie mit diesen Zahlen zeigt `schleifen.mjs` in allen drei Fällen „keine“.
  - **Umfang:** mittel · **Braucht:** nichts
  - **Verträglichkeit:** Keine Migration. Waffen, die beim Update schon in der Versandkiste liegen, bleiben dort liegen und lassen sich zurücknehmen (`tradeSystem` behält Unverkäufliches). Verdientes Geld und schon gefundenes Erz bleiben. Preise gelten nur, wenn beide dieselbe Fassung haben: `protocol` in `versions.js` steigt einmal gemeinsam für alle Regeländerungen dieses Dokuments.

- [x] <a id="h6"></a>**H6 · Kochen lohnt sich überall ähnlich, kein Gericht sticht alle aus** · 31.12.2026 · 443d0775
  - **Behebt:** [HOF-14](berichte/review/2026-12-22/hof/BERICHT.md#hof-14--bauernbrot-ist-im-sommer-konkurrenzlos-einige-aufwendige-waren-lohnen-kaum) (niedrig)
  - **Lösung:** Jedes Gericht liegt danach zwischen 1,25 und 1,75 × Zutatenwert.
    - Mehl: Verkauf 30 → **18**. Rezept bleibt 2 Weizen.
    - Verkauf (Energie): Bauernbrot 85 → **60** (29 → 20), Sonnenblumenbrot 135 → **120** (44 → 33), Kartoffelpuffer 85 → **70** (22), Maisbrot 105 → **135** (36 → 43), Kürbisbrot 150 → **165** (46 → 52), Honigmilch 95 → **100** (32 → 35), Sauerkraut 110 → **115** (36 → 39).
    - Nur die Energie, weil Mehl billiger wird: Erdbeerkuchen 38 → 36, Lauchkuchen 60 → 52, Honigkuchen 38 → 34, Sonnenkekse 47 → 43, Käsebrot 50 → 45.
    - Lotte verkauft Maisbrot für 160 statt 120, sonst entstünde eine neue Gewinnkette.
    - Stoff bleibt bei 170 (1,13 × Wolle). Er wird für Ballon, Bett und Kleidung gebraucht, nicht für den Verkauf.
    - Wirkung: Weizen als Brot bringt etwa 75 Münzen je Beet und Sommer statt 112, Melone roh 60.
  - **Dateien:** `content/recipes.js:112-175` (`DISHES`, `GOODS`), `:348-350` (Lotte)
  - **Fertig, wenn:** `2k.test.mjs` und die Prüfung aus H1 grün sind. Das Jahresmodell bleibt motivierend, in einer Kopie gerechnet: gemütlich unverändert 3354 Münzen nach einem Jahr, „wie ein Hofspiel“ 3729 (vorher 4584), fleißig 13 530 (vorher 20 750). Die fleißige Spielweise lohnt sich weiter fast vierfach.
  - **Umfang:** klein · **Braucht:** H1 (gemeinsame Preisprüfung)

- [x] <a id="h4"></a>**H4 · Alle 24 neuen Pflanzen kommen in die Küche oder ins Dorf** · 31.12.2026 · b68fc3da
  - **Behebt:** [HOF-09](berichte/review/2026-12-22/hof/BERICHT.md#hof-09--die-24-neuen-pflanzen-kann-man-nur-verkaufen), [GES-07](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-07--24-von-40-pflanzen-kann-man-nur-verkaufen), [SP1-27](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-27--stoff-gegen-salat-zwei-aufträge-zahlen-einen-bruchteil-ihres-einsatzes) (mittel)
  - **Lösung:** Zwanzig Gerichte am Ende von `DISHES`, zwölf zweite Lieblingsgeschenke, zwei umgestellte Aufträge, breiterer Ankauf. Verkauf etwa 1,4 × Zutatenwert, Energie nach der Regel über `DISHES`, höchstens 60. Farben wählt die Umsetzung passend zur Hauptzutat.

    | Kennung · Gericht | Ort | Zutaten | Energie | Verkauf | Stärke (Schritte) |
    | --- | --- | --- | --- | --- | --- |
    | `radish_salad` · Radieschensalat | Hand | 2 Radieschen, 1 Salat | 22 | 60 | |
    | `pea_soup` · Erbsensuppe | Herd | 4 Erbsen, 1 Kartoffel | 24 | 65 | |
    | `rhubarb_cake` · Rhabarberkuchen | Ofen | 2 Rhabarber, 1 Mehl, 1 Ei | 32 | 95 | |
    | `cucumber_salad` · Gurkensalat | Hand | 2 Gurken, 1 Tomate | 28 | 80 | |
    | `blueberry_pancakes` · Heidelbeerpfannkuchen | Herd | 3 Heidelbeeren, 1 Mehl, 1 Ei | 30 | 90 | |
    | `melon_bowl` · Melonenschale | Hand | 1 Melone, 1 Minze | 48 | 155 | Tempo 6000 |
    | `onion_tart` · Zwiebelkuchen | Ofen | 2 Zwiebeln, 1 Mehl, 1 Ei | 33 | 100 | |
    | `parsnip_soup` · Pastinakensuppe | Herd | 2 Pastinaken, 1 Thymian | 32 | 95 | |
    | `brussels_gratin` · Rosenkohlauflauf | Ofen | 2 Rosenkohl, 1 Kuhmilch | 37 | 115 | |
    | `chamomile_tea` · Kamillentee | Herd | 4 Kamille | 20 | 50 | |
    | `sage_potatoes` · Salbeikartoffeln | Herd | 2 Kartoffeln, 2 Salbei | 25 | 70 | |
    | `spinach_pie` · Spinatstrudel | Ofen | 2 Spinat, 1 Mehl, 1 Ziegenmilch | 40 | 125 | Ausdauer 4800 |
    | `apple_pie` · Apfelkuchen | Ofen | 3 Äpfel, 1 Mehl, 1 Ei | 37 | 115 | |
    | `cherry_cake` · Kirschkuchen | Ofen | 3 Kirschen, 1 Mehl, 1 Ei | 35 | 105 | |
    | `pear_compote` · Birnenkompott | Herd | 2 Birnen, 1 Honig | 44 | 140 | |
    | `lavender_honey` · Lavendelhonig | Hand | 1 Lavendel, 1 Honig | 36 | 110 | |
    | `stuffed_peppers` · Gefüllte Paprika | Herd | 2 Paprika, 1 Ziegenkäse | 58 | 190 | Ausdauer 7200 |
    | `glimmer_jam` · Glimmermarmelade | Herd | 2 Glimmerbeeren, 1 Honig | 57 | 190 | Licht 9600 |
    | `moon_tea` · Mondtee | Herd | 3 Mondkraut | 31 | 90 | Licht 7200 |
    | `star_lemonade` · Sternenlimonade | Hand | 1 Sternlilie, 1 Minze, 1 Honig | 60 | 230 | Tempo 9600 |

    - **Zweites Lieblingsgeschenk.** `person()` bekommt `alsoLikes: { itemId, text }`. `village.gift` nimmt beide Gegenstände an, weiter höchstens eines am Tag (mit G23 eines pro Woche). Die Karte zeigt zwei Knöpfe.
      - Hedda, Tulpe: „Tulpen! Die stelle ich auf den Ratstisch, dann reden alle gleich freundlicher.“
      - Brannik, Radieschen: „Scharf und knackig. So muss es an der Esse sein.“
      - Lotte, Apfel: „Daraus wird heute noch ein Blech Kuchen. Der Rand gehört euch.“
      - Ole, Kamille: „Kamille fürs Boot. Die beruhigt mich und die Fische.“
      - Mira, Schneeglöckchen: „Das presse ich zwischen zwei Seiten. Dann bleibt der Winter im Archiv.“
      - Pim, Heidelbeere: „Jetzt ist meine Zunge blau! Das ist die beste Tarnung für Expeditionen.“
      - Rosweth, Aster: „Astern leuchten als Letzte im Garten. Davon hebe ich Samen auf.“
      - Anselm, Lavendel: „Hört ihr? Die Bienen haben euch schon am Duft erkannt.“
      - Gerda, Zwiebel: „Ohne Zwiebel keine Suppe. Und ohne euch wohl auch nicht mehr.“
      - Jorin, Birne: „Eine Birne passt in jede Jackentasche. Die nehme ich mit auf den Pfad.“
      - Selma, Paprika: „Dieses Rot brauche ich für die Wege. Den Rest esse ich auf.“
      - Fabius, Melone: „Eine Melone! Auf der anderen Seite der Berge glaubt mir das keiner.“
    - **Aufträge statt Stoff gegen Salat.** Mira, „Motten im Archiv“, 2 Lavendel: „In den alten Hüllen sitzen Motten. Zwei Bund Lavendel dazwischen, und die Abreibungen sind sicher.“ Danach: „Es duftet, und die Motten sind ausgezogen. Bei der nächsten Pause trinken wir darauf.“ Lohn wie bisher 2 Kräutertee (Wert 100 gegen 68). Selma, „Violett für die Berge“, 2 Astern: „{@, für|Für} die Berge auf meiner großen Karte fehlt mir das Violett. Aus zwei Astern koche ich die Tinte.“ Danach: „Die Berge sehen jetzt aus wie am Abend. Darauf gibt es Verpflegung für unterwegs.“ Lohn 2 Frühlingssalate (110 gegen 60). So nimmt auch niemand dem Paar den Ballonstoff ab.
    - **Miras Nebengeschichte** verlangt 1 statt 2 Stoff („Ein Stück Stoff für die Abreibungen. Mein letztes hat sich Selma geliehen, und Selma gibt nichts zurück.“). Zum Tisch kommt das Rezept Mondtee (H5).
    - **Ankauf zum Listenpreis.** Lotte: Apfel, Kirschen, Birne, Rhabarber, Heidelbeere. Gerda: Zwiebel, Erbse, Spinat, Rosenkohl, Pastinake, Radieschen, Gurke, Paprika, Salbei, Thymian. Anselm: Lavendel, Tulpe, Aster, Schneeglöckchen, Kamille. Fabius: Melone, Glimmerbeere, Sternlilie, Mondkraut.
  - **Dateien:** `content/recipes.js:112-141` (`DISHES`), `:338-380` (`SHOPS`), `content/people/index.js:23-40`, `:63-70`, `:99-105`, `content/people/folgejahr.js` (Mira, Schritt `stoff`), `sim/village.js:370-380`, `ui/village.js:100-109`
  - **Fertig, wenn:** `abhaengig.mjs` aus dem Hof-Review jede der 24 Ernten in mindestens einem Rezept oder Wunsch zeigt. `2k.test.mjs` (40 → 60 Gerichte, Liste der Ernten um 24 erweitert) und `7g.test.mjs` (24 → 44 Zeilen, 12 → 18 mit Stärke) sind angepasst und grün. Die Regel „teurere Zutaten geben mehr Energie“ hält für alle 60, in einer Kopie geprüft.
  - **Umfang:** mittel · **Braucht:** H6 (die Preise rechnen mit Mehl zu 18)
  - **Verträglichkeit:** Nur neue Kennungen am Ende der Listen, keine Migration. Wer Miras oder Selmas Auftrag schon angenommen hat, sieht den neuen Wunsch. Behaltener Stoff bleibt.

- [x] <a id="h5"></a>**H5 · Besondere Rezepte verdient ihr euch bei den Leuten und in der Geschichte** · 31.12.2026 · 54f65e73
  - **Behebt:** [GES-13](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-13--das-rezeptbuch-füllt-sich-kaum), [HOF-11](berichte/review/2026-12-22/hof/BERICHT.md#hof-11--minzsaat-als-belohnung-bei-rosweth-ist-keine) (niedrig)
  - **Lösung:** Eine Tabelle `RECIPE_GIFTS` in `content/people/unlocks.js`, ausgewertet in `friendRecipeLock`. Jede Zeile nennt Rezepte und genau eine Bedingung: `quest: personId` (Auftrag erledigt), `side: personId` (Nebengeschichte zu Ende) oder `chapter: { id, step }` (Schritt in `done`).

    | Quelle | Rezepte |
    | --- | --- |
    | Auftrag Lotte | Apfelkuchen, Kirschkuchen |
    | Auftrag Gerda | Gefüllte Paprika |
    | Auftrag Anselm | Lavendelhonig |
    | Auftrag Jorin | Birnenkompott |
    | Rosweth ab Ruf 4 (ersetzt „Minzsaat“) | Salbeikartoffeln, Spinatstrudel |
    | Kammgebirge, Schritt `gabe` | Glimmerbarren, Glimmerspitzhacke, Glimmeraxt |
    | Nebengeschichte Brannik | Glimmerhacke |
    | Nebengeschichte Rosweth | Glimmerkanne |
    | Nebengeschichte Mira | Mondtee |
    | Nebengeschichte Selma | Sternenlimonade |
    | Nebengeschichte Pim | Glimmermarmelade |

    - Hinweis am gesperrten Rezept: „Lotte zeigt es euch nach ihrem Auftrag ‚Die erste Fuhre‘.“, „Brannik zeigt es euch, wenn der Steinwächter befreit ist.“ Bei Gerichten heißt der kurze Text „Rezept fehlt“ statt „Bauplan fehlt“ (`ui/panels.js:325`).
    - Glimmerhacke und Glimmerkanne sind der Lohn der beiden Geschichten. Weil es sie vorher nirgends gibt, ist dieser Lohn etwas wert (SP2-25), und die zweite für die andere schmiedet ihr danach selbst. Mit G22 beginnen beide schon vor dem Finale.
    - Beim Freischalten meldet das HUD „Neues Rezept: Apfelkuchen“, über denselben Weg wie `friendNews` (`play.js:888`).
    - **Minzsaat:** `rosweth.1` wird „Kräuter in der Küche“ mit dem Satz „Salbei gehört in die Pfanne, nicht nur ins Beet. Ich zeige euch, wie.“ Minze steht im Laden ab Ruf 0. Die Versandkiste bleibt unverändert, niemand verliert etwas.
    - Von den heute offenen Rezepten werden nur die fünf für Glimmer gesperrt. Hat eine Welt keine Geschichte (`records.story.kammgebirge` fehlt), sind sie offen.
  - **Dateien:** `content/people/unlocks.js:68`, `sim/village.js:507-511`, `sim/crafting.js:125`, `content/recipes.js` (Minze bei Rosweth), `ui/panels.js:325`, `play.js:888`
  - **Fertig, wenn:** eine reine Prüfung für jede Zeile „vorher `recipe_locked`, danach hergestellt“ zeigt und jede Bedingung erreichbar ist. `7m.test.mjs:48` ist an die neue Rosweth-Zeile angepasst.
  - **Umfang:** mittel · **Braucht:** H4
  - **Verträglichkeit:** Keine Migration, die Sperre leitet sich aus vorhandenen Datensätzen ab. Die fünf Glimmerrezepte sind auch in laufenden Welten zu, bis Kapitel oder Nebengeschichte geschafft ist. Fertige Gegenstände bleiben.
  - **Entscheidung:** Sollen Rezepte verdient werden? **1. Nur neue Gerichte und die fünf Glimmerrezepte (empfohlen):** Es gibt etwas zu entdecken, und fast nichts Vorhandenes wird weggenommen. 2. Auch bekannte Rezepte sperren, etwa Käse, Kuchen und Kerzen: spürbarer Fortschritt, aber laufende Welten verlieren Rezepte. 3. Alles offen lassen: am einfachsten, das Rezeptbuch bleibt ein Nachschlagewerk.

- [x] <a id="h7"></a>**H7 · Beim Umbauen geht nichts verloren, und die Tiere ziehen mit** · 31.12.2026 · 9db6ba39
  - **Behebt:** [HOF-04](berichte/review/2026-12-22/hof/BERICHT.md#hof-04--ein-versetzter-trog-lässt-seine-tiere-für-immer-hungern), [HOF-05](berichte/review/2026-12-22/hof/BERICHT.md#hof-05--abgebaute-tröge-fässer-und-bienenstöcke-verlieren-still-ihren-inhalt) (mittel)
  - **Lösung:**
    - **Inhalt kommt mit.** `block.remove` legt den Inhalt in derselben Revision ins Inventar und löscht den Datensatz: beim Trog das Futter, beim Bienenstock mit `ready` einen Honig, bei einer Station mit Auftrag das fertige Gericht oder, wenn es noch nicht fertig ist, die Zutaten aus `recipe.in`. Helfer `contentsOf(ctx, pos, blockId)` → `{ items, records }` in `sim/building.js`. Die Truhe lehnt weiter ab.
    - **Meldung:** „Eingepackt: 12 Futter“, „Eingepackt: 2 Ziegenmilch“ (`lootText` gibt es schon).
    - **Tiere ziehen um.** Am Anfang der Tierabrechnung in `settleDay`: Steht an `home` kein Trog mehr, wird `home` der nächste Trog mit weniger als vier Tieren, höchstens 16 Blöcke waagrecht und 4 senkrecht entfernt, bei Gleichstand der kleinere Schlüssel. Kandidaten sind Trogblöcke aus `world.edits()` und aus `records.trough`, gesucht wie heute die Bienenstöcke. Danach fressen sie wie gewohnt. Ohne Trog in der Nähe hungern sie wie im Vertrag (`technik.md` 11.3) und ziehen um, sobald einer steht.
    - **Hinweis beim Abbauen** eines Trogs mit Tieren: „Die Tiere suchen sich morgen früh den nächsten Trog.“ Am hungrigen Tier (`fed` nicht heute und Laune 0) steht am Fadenkreuz „Streicheln · Kuh, hungrig“, ohne Trog „Kuh sucht einen Trog“.
  - **Dateien:** `sim/building.js:437-455`, `sim/farm.js:630-653`, `hof.js:87-93`, `play.js:642-655` (Meldung)
  - **Fertig, wenn:** `erhaltung.mjs` aus dem Hof-Review ohne Verstoß läuft (bisher 22-mal Futterverlust), `behaelter.mjs` Zutaten und Honig zurückgibt und die Kuh nach einem versetzten Trog am nächsten Morgen frisst.
  - **Umfang:** mittel · **Braucht:** nichts
  - **Verträglichkeit:** Keine Migration. In bestehenden Welten finden hungernde Tiere beim nächsten Morgen von selbst einen Trog. Protokoll steigt gemeinsam mit H1. Der Satz zum fehlenden Trog in `technik.md` wird ergänzt.

- [x] <a id="h8"></a>**H8 · Pflanzen und Obstbäume lassen sich wieder ausgraben** · 31.12.2026 · 2bec792e
  - **Behebt:** [HOF-06](berichte/review/2026-12-22/hof/BERICHT.md#hof-06--ein-gesetzter-obstbaum-lässt-sich-nie-wieder-entfernen) (mittel)
  - **Lösung:** „Abbauen“ auf einem besäten Beet gräbt aus, mit einer Rückfrage ohne Fenster.
    - `farm.clear` nimmt zusätzlich `{ pos, uproot: true }`: auf `block.soil_sown` mit lebender, nicht reifer Pflanze wird das Beet wieder leerer Ackerboden, das Feld behält `tilled` und `wet`. Ein Baum gibt seinen Setzling zurück, das Wachstum beginnt neu. Einjährige geben nichts zurück. Reifes lehnt die Regel mit `not_needed` ab.
    - `clearOf` in `hof.js` liefert für solche Beete diese Aktion samt `confirm`. Beim ersten Abbauen steht im HUD „Apfelbaum ausgraben? Noch einmal abbauen.“, bei Möhren „Möhre ausreißen? Noch einmal abbauen.“ Erst das zweite Abbauen auf dieselbe Zelle binnen drei Sekunden sendet. Reif: „Erst ernten.“ Verdorrt: räumt wie bisher ab (`farm.harvest`).
    - Setzlinge haben keinen Verkaufspreis, es entsteht kein Gewinn.
  - **Dateien:** `sim/farm.js:250-258`, `hof.js:140-144`, `play.js:962-966`
  - **Fertig, wenn:** reine Prüfungen zeigen: Baum ausgraben gibt genau einen Setzling, das Beet ist sofort wieder besäbar, ohne `uproot` bleibt alles beim Alten. In der Partie passiert beim ersten Abbauen nichts, auf Computer und Tablet.
  - **Umfang:** klein · **Braucht:** nichts
  - **Verträglichkeit:** Keine Migration, auch alte Bäume lassen sich ausgraben. Protokoll steigt gemeinsam mit H1.

- [x] <a id="h9"></a>**H9 · Drei Blumen ernähren bis zu drei Bienenstöcke, nicht beliebig viele** · 31.12.2026 · 9f55fb6b
  - **Behebt:** [HOF-03](berichte/review/2026-12-22/hof/BERICHT.md#hof-03--beliebig-viele-bienenstöcke-leben-von-denselben-drei-blumen) (mittel)
  - **Lösung:** In `settleDay` zählt jede Blume an einem Morgen für höchstens **drei** Stöcke. Eine Zählung `used` (Blume → Stöcke) läuft über alle Stöcke in der vorhandenen Schlüsselreihenfolge. `flowersNear(fields, pos, used)` sucht Blumen ab Stufe 2 im Umkreis, die noch keine drei Stöcke versorgen, belegt drei davon und liefert `true`, sonst `false`. Honigpreis und Takt bleiben: drei Beete Blumen bringen 90 Münzen in 14 Tagen, so viel wie andere Beete. Hinweis am leeren Stock statt „Schau morgen wieder“: „Die Bienen brauchen mehr blühende Blumen im Umkreis.“ Die Spaß-Prüfung rät, den Eintrag wegzulassen, weil er niemanden störte. Mit drei Stöcken je Blume merkt ein gewöhnlicher Hof davon weiter nichts, nur die unbegrenzte Geldquelle fällt weg, und das ist für das Sparziel aus G25 nötig.
  - **Dateien:** `sim/farm.js:553-563`, `:664-677`, `ui/hud.js` (Text zu `hive.collect` und `not_ready`)
  - **Fertig, wenn:** `bienen.mjs` aus dem Hof-Review mit drei Blumen für einen Stock 90, für drei Stöcke 270 und für 10 und 60 Stöcke ebenfalls 270 Münzen zeigt. Die schärfere Fassung mit einem Stock war in einer Kopie bestätigt, diese ist noch zu rechnen. `2f.test.mjs` bleibt grün.
  - **Umfang:** klein · **Braucht:** nichts
  - **Verträglichkeit:** Keine Migration. Nur Höfe mit mehr als drei Stöcken je drei Blumen liefern weniger. Protokoll steigt gemeinsam mit H1.

- [x] <a id="h11"></a>**H11 · Eine bessere Hacke bearbeitet mehrere Felder auf einmal** · 31.12.2026 · d663c691
  - **Behebt:** [HOF-08](berichte/review/2026-12-22/hof/BERICHT.md#hof-08--die-eisenhacke-kann-nichts-was-die-kupferhacke-nicht-kann) (mittel)
  - **Lösung:** `power` in `TOOLS` wird zur Zahl der Felder je Schlag: Holz 1, Kupfer 1, Eisen **3**, Glimmer **9**. Die Kraft je Schlag bleibt 3, 2, 2, 1.
    - `farm.till` nimmt zusätzlich `wide: true`. Dann gilt das Muster der besten Hacke: Eisen eine Reihe aus drei Feldern von der Figur weg, Glimmer drei mal drei mit dem Ziel in der vorderen Mitte. Die Richtung ist die größere waagrechte Komponente von Figur zu Ziel.
    - Nur das Zielfeld muss die heutigen Prüfungen bestehen. Weitere Felder werden mitgehackt, wenn sie auf gleicher Höhe Gras oder Erde mit Luft darüber und in den Weltgrenzen sind, sonst übersprungen.
    - Gesendet wird `wide` nur, wenn eine Hacke **in der Hand** liegt. Mit Saat oder leerer Hand bleibt es bei einem Feld, damit niemand Rasen aus Versehen umgräbt. Der Hinweis lautet „Hacken · 3 Felder“.
    - Branniks Freischaltungen und die Glimmerhacke als Lohn seiner Nebengeschichte bekommen damit ihren Wert.
  - **Dateien:** `content/recipes.js:64-68`, `sim/farm.js:151-164`, `hof.js:121`
  - **Fertig, wenn:** reine Prüfungen für beide Muster in alle vier Richtungen, mit Hindernis und am Weltrand grün sind. In der Partie entsteht mit der Eisenhacke eine Dreierreihe.
  - **Umfang:** klein · **Braucht:** nichts
  - **Verträglichkeit:** Keine Migration. Protokoll steigt gemeinsam mit H1.

- [x] <a id="h12"></a>**H12 · Gießen gibt es nur, wo es wirkt** · 31.12.2026 · af58b499
  - **Behebt:** [HOF-12](berichte/review/2026-12-22/hof/BERICHT.md#hof-12--ausgewachsene-bäume-nehmen-wasser-an-ohne-dass-es-wirkt) (niedrig)
  - **Lösung:** Neue Hilfe `needsWater(crop)` in `content/farm.js`: falsch bei reif, verdorrt und bei Bäumen mit `days >= def.days`. Benutzt an drei Stellen: `useOf` liefert dann `{ none: true }`, `farm.water` lehnt mit `not_needed` ab, Rosweths Morgenhilfe überspringt das Beet. Leerer Ackerboden lässt sich weiter gießen.
  - **Dateien:** `content/farm.js`, `hof.js:130-132`, `sim/farm.js:190-207`, `sim/village.js:564-568`
  - **Fertig, wenn:** `baum.mjs` aus dem Hof-Review kein Angebot und keinen Verbrauch mehr zeigt und Rosweth bei vier alten Bäumen und zwei Möhren die Möhren gießt.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="h13"></a>**H13 · Tiere verzeihen weiter alles, das ist Absicht** · 31.12.2026 · 16cbd04a
  - **Behebt:** [HOF-13](berichte/review/2026-12-22/hof/BERICHT.md#hof-13--zweimal-streicheln-genügt-für-immer) (niedrig)
  - **Lösung:** Nichts ändern. Geplant war, dass die Laune ohne Streicheln nach drei Tagen sinkt. Die Spaß-Prüfung hat recht: Das macht aus Zuneigung eine Pflicht, und „Tiere verzeihen“ steht in Durchlauf 2 unter dem, was gut ist. Gestreichelt wird, weil es schön ist, nicht weil sonst Milch fehlt. In `technik.md` 11.3 kommt ein Satz dazu, der das als Entscheidung festhält: „Laune sinkt nur durch Hunger. Zweimal Streicheln genügt für immer.“
  - **Dateien:** `plan/glimmertal/technik.md` (11.3)
  - **Fertig, wenn:** der Satz im Vertrag steht.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="h14"></a>**H14 · Kraft bleibt großzügig, das ist Absicht** · 31.12.2026 · 406a677c
  - **Behebt:** [HOF-15](berichte/review/2026-12-22/hof/BERICHT.md#hof-15--kraft-begrenzt-den-tag-kaum) (niedrig)
  - **Lösung:** Nichts ändern. Ein gemütlicher Hof mit 30 bis 45 Beeten soll niemanden früh ins Bett schicken, und der Wassergraben ist eine Belohnung fürs Bauen. Kraft zählt dort, wo sie gebraucht wird: beim Graben im Berg (Stein 1 bis 2, Erz 1,5 bis 5 je Block) und gegen Wesen. Damit Gerichte trotzdem einen Grund haben, tragen die neuen Stärken in H4 vor allem Tempo und Licht, und H3 zeigt sie vor dem Essen. In `technik.md` 11.2 kommt ein Satz dazu, der das als Entscheidung festhält.
  - **Dateien:** `plan/glimmertal/technik.md` (11.2)
  - **Fertig, wenn:** der Satz im Vertrag steht.
  - **Umfang:** klein · **Braucht:** nichts

- [x] <a id="w1"></a>**W1 · Im Wasser steigt man mit „Springen“ auf und kommt überall wieder ans Ufer** · 31.12.2026 · 41314852
  - **Behebt:** [WELT-01](berichte/review/2026-12-22/welt/BERICHT.md#welt-01--wer-vom-steg-im-spiegelsee-oder-vom-bohlenweg-im-moor-fällt-kommt-nicht-mehr-heraus) (hoch)
  - **Lösung:** Zwei Änderungen. Beide wirken sofort auch in bestehenden Welten.
    - [x] **Aufsteigen.** `stepActor` (`sim/movement.js:65`) erhält als letzten Parameter `wet(x, y, z)`, ohne Angabe immer `false`. Die Simulation übergibt `(x, y, z) => (water?.levelAt(x, y, z) ?? 0) >= 4`. „Füße“ ist die Zelle bei `pos.y + 0,05`, „Brust“ die bei `pos.y + 0,9`. Die Regeln setzen die senkrechte Geschwindigkeit, die Schwerkraft dieses Schritts ist darin ausgeglichen:
      - Springen gehalten und Brust nass, oder Füße nass und mehr als 0,3 unter dem Wasserspiegel: mit 4,5 Blöcken/s steigen.
      - Springen gehalten und Füße höchstens 0,3 unter dem Spiegel: abstoßen, sodass die Füße 1,35 über den Spiegel kommen. `v = √(2 · GRAVITY · (Spiegel + 1,35 − y))`.
      - Nicht gehalten und Brust nass: höchstens mit 3 Blöcken/s sinken.
      - Am Grund laufen geht weiter wie bisher.
    - [x] **Sims im Spiegelsee.** Das untere Becken hat einen Rand zwei Blöcke über dem Wasser, da genügt Aufsteigen allein nicht. In `content/places/spiegelsee.js` nach den „Ufertreppen“ ergänzen: `box([-8, 14, 31], [-8, 18, 42], 'cobble')` und `box([8, 14, 31], [8, 18, 42], 'cobble')`. Der Kommentar nennt danach das Aufsteigen als Rückweg.
    - [x] **Hinweis** beim ersten Mal unter Wasser: „Halte Springen gedrückt, um aufzutauchen.“ (Taste oder Fläche nach B17).
  - **Dateien:** `sim/movement.js:65-86`, `sim/actions.js:278`, `content/places/spiegelsee.js:74-77`, `builder/editor.js:731` (ohne Wasser, bleibt), `play.js` (Hinweis), `technik.md`
  - **Fertig, wenn:** Das Sturzskript `berichte/review/2026-12-22/welt/sturz.mjs` mit der neuen Bewegung kommt von allen fünf Stellen heraus, wenn man auf ein Ufer mit Sims oder Treppe zuhält. Der Entwurf ist durchgerechnet (`korrekturen/proben/probe-welt/schwimmen.mjs`, drei Welten): Moor 0,7 s, obere Kammer 1,3 s, unteres Becken 1,5 bis 2,0 s. Dort führen mit Sims 9 bis 10 von 16 Richtungen hinaus, ohne Sims höchstens 4. An der Mauer ohne Sims schwimmt man weiter zur Seite. Reine Prüfungen: ohne `wet` bleibt jede Bewegung Schritt für Schritt gleich, im 1 tiefen Graben springt man nicht höher als 1,35 über den Rand. `7g.test.mjs:486` sucht den Aufruf von `stepActor` als Text und muss den neuen Parameter kennen. `5see` und `0e-welt` bleiben grün.
  - **Umfang:** mittel · **Braucht:** nichts. D4 zeigt die Welt unter Wasser, beides zusammen ergibt Oles „versunkenes Dorf“.
  - **Verträglichkeit:** Die Gastgeberin rechnet die Bewegung beider Figuren. Der Spiegelsee kommt bei jedem Laden aus dem Code, der Sims erscheint also auch in alten Welten. Eigene Blöcke liegen darüber und bleiben unverändert. Beide Geräte brauchen denselben Ort: Protokoll 9 → 10, gemeinsam mit den anderen Teilen. Keine Migration.
  - **Hinweis aus k21:** Der Plan nennt keine Regel für Figuren, die beim Update dort stehen, wo die neuen Simse am Spiegelsee entstehen. Sie steckten fest.
  - **Entscheidung:** Wie kommt man aus dem Wasser?
    1. **Aufsteigen mit „Springen“ (empfohlen).** Es wirkt in jedem Gewässer, auch in selbst gegrabenen Becken und in Wildnisseen, und fühlt sich natürlich an.
    2. Nur Treppen bis zum Grund in See und Moor. Weniger Umfang, aber jedes selbst gebaute tiefe Becken bleibt eine Falle.

- [x] <a id="w5"></a>**W5 · Waffen machen einen Unterschied, und Wesen lassen etwas zurück** · 31.12.2026 · 876277cc
  - **Behebt:** [WELT-05](berichte/review/2026-12-22/welt/BERICHT.md#welt-05--kämpfe-gegen-wesen-sind-mit-bloßen-händen-so-leicht-wie-mit-jeder-waffe) (mittel)
  - **Lösung:** Die Nacht bleibt so gefährlich wie heute, bloße Hände genügen aber nicht mehr ohne Weiteres.
    - [x] **Leben:** Schatten 4, Dornigel 5, Nebelkröte 4, Steinkäfer 7, Nebelfalter 3, Böenspatz 3. Moosling bleibt.
    - [x] **Schaden je Schlag:** Hand 1, Wanderstab 2, Kupferschwert 3, Schleuder 2, Glimmerlaterne 4 gegen Schatten, gegen andere Wesen wie heute 0. Takt, Reichweite, Kraft und Rückstoß bleiben. Der Stab hält auf Abstand, das Schwert ist schnell, die Schleuder reicht weit, die Laterne trifft alle zugleich.
    - [x] **Pause nach einem Treffer:** neuer Wert `REST_HIT` = 30 Ticks (1,5 s) statt 160. Eine längere Pause nach einer Berührung bleibt: `rest = max(rest, tick + REST_HIT)`.
    - [x] **Freundliche Wesen** (Moosling und nach dem Wächter beruhigte) sind kein Ziel mehr. `creatureAt` übergeht sie, `combat.hit` lehnt mit `not_needed` ab: „Es tut dir nichts.“
    - [x] **Beute** für die, die den letzten Schlag setzt: Dornigel 2 Thymian (`item.crop.thyme`), Nebelkröte 1 Minze (`item.crop.mint`), Steinkäfer 1 Kupfererz (`block.ore_copper`), Nebelfalter 1 Glimmerfunke, Böenspatz 1 Päckchen Sonnenblumenkerne (`item.seed.sunflower`). Schatten geben weiter einen Funken.
    - [x] **Wofür Funken gut sind:** Die Glimmerlaterne braucht künftig 1 Laterne, 1 Kupferbarren und 3 Glimmerfunken (`content/recipes.js:266`). Neues Handrezept „Funkendünger“: 2 Funken und 2 Erde ergeben 4 Dünger. Bei „Friedlich“ kommen Funken aus dem wandernden Fund (W8).
  - **Dateien:** `content/creatures.js` (`COMBAT`, `CREATURES`, `WEAPONS`), `sim/creatures.js` (`hit`, `creatureAt`), `content/recipes.js:263-268`, `ui/hud.js:197`
  - **Fertig, wenn:** Das Kampfskript für eine Nacht (204 s, zwei Figuren, `kampfwerte.txt`) zeigt: ohne Gegenwehr weiter 11 bis 12 Berührungen und beide fallen. Mit 0,7 s Reaktion und 65 % Treffern: Hand 12 Berührungen, Schwert und Stab 3 bis 5, Laterne 1, Schleuder 0. Geübte bleiben mit jeder Waffe unberührt. Diese Werte sind mit dem Entwurf gerechnet. `7k.test.mjs` prüft Leben, Treffer und Beute mit den neuen Zahlen.
  - **Umfang:** klein · **Braucht:** nichts. Die Reihenfolge in `creatureStep` legt G16 fest, G16 gibt denselben Funken ohne Schlag. H1 prüft die Preise.
  - **Verträglichkeit:** Wesen im Spielstand behalten ihr altes Leben, bis sie vergehen. Regeln ändern sich auf beiden Geräten: Protokoll 9 → 10, gemeinsam. Keine Migration.

- [x] <a id="w6"></a>**W6 · Wände und der Hof schützen vor Schatten** · 31.12.2026 · 61051b2f
  - **Behebt:** [WELT-06](berichte/review/2026-12-22/welt/BERICHT.md#welt-06--schatten-schweben-in-die-wand-beleuchteter-häuser-und-verletzen-durch-sie-hindurch) (mittel)
  - **Lösung:** Drei Ergänzungen in `creatureStep`:
    - [x] **Sicht.** Eine Berührung zählt nur, wenn zwischen Wesen und Figur kein fester Block liegt (Schritte von 0,25). Das gilt für alle Wesen.
    - [x] **Weg.** Schwebende Wege (`drift`) enden vor dem ersten festen Block. Vorher versucht das Wesen, einen oder zwei Blöcke höher zu fliegen, damit es über Hügel kommt. Kommt es weniger als 0,5 Blöcke voran, zählt `wary` hoch. Nach drei Versuchen gibt es auf.
    - [x] **Hof.** Wesen beachten Figuren innerhalb der Hofgrenze (`config.creatures.safe`) nicht mehr. Der Stollen unter dem Hof liegt nicht darin und bleibt gefährlich.
  - **Dateien:** `sim/creatures.js:204-260` (`senses`), `:320-375`, `technik.md` 16.8
  - **Fertig, wenn:** Das Kampfskript, Teil „wand“, zeigt mit und ohne Laterne keine Berührung, Teil „hof“ auch am Rand keine. Die ersten beiden Punkte sind im Entwurf gerechnet: kleinster Abstand durch die Wand 2,8 statt 0,9 Blöcke, die Nacht auf der Wiese bleibt gleich gefährlich. Der dritte Punkt ist nur am Code geprüft. `7k` bleibt grün.
  - **Umfang:** klein · **Braucht:** nichts. Die Reihenfolge in `creatureStep` legt G16 fest.
  - **Verträglichkeit:** Nur die Gastgeberin entscheidet über Wesen. Spielstände bleiben gültig, keine Migration.

- [x] <a id="w7"></a>**W7 · Wer allein am Ballon steht, kann zur anderen fahren** · 31.12.2026 · e6a3ef65
  - **Behebt:** [WELT-07](berichte/review/2026-12-22/welt/BERICHT.md#welt-07--fällt-eine-auf-den-himmelsinseln-sind-beide-getrennt-und-der-ballon-fährt-nicht) (mittel)
  - **Lösung:** In `travel` (`sim/story.js:755`): Steht die andere mehr als `TRAVEL_NEAR` entfernt **und** näher am Zielkorb als am Startkorb, reist nur die Handelnde. `travelCells` sucht dann eine freie Zelle, `move` enthält nur sie. Stehen beide am selben Ende, fahren sie weiter nur gemeinsam. Ist die andere unterwegs im Tal, bleibt die Ablehnung `partner_away` mit dem Satz aus B1 („{P} steht noch nicht am Korb. Kommt beide zum Ballon.“)
    - **Gemeinsame Fahrt nur mit beiden.** Stehen beide am selben Korb, reist nicht mehr sofort, wer zuerst drückt. `travel` schreibt `travelAsk.main = { by, to, tick }`, die andere liest „{Name} möchte losfahren. {Taste} fährt mit.“ (Meldung aus B25). Drückt sie binnen 30 Sekunden, geht es los. Danach verfällt die Frage. Der Schritt `aufstieg` hat seine eigene Zustimmung und bleibt.
    - Hinweis am Korb im Einzelfall: „Fahren · zu {Name}“.
    - Wer nach einem Sturz zu Hause aufwacht und die andere ist auf den Inseln, liest einmal: „{Name} ist noch auf den Himmelsinseln. Der Ballon hinter dem Hof bringt dich hin.“
  - **Dateien:** `sim/story.js:755-779` und `:837`, `play.js` (`wakeHome`-Ergebnis), `ui/hud.js`
  - **Fertig, wenn:** Reine Prüfung: eine auf dem Hof, eine auf den Inseln, beide Richtungen fahren einzeln. Beide am selben Korb reisen erst, wenn beide gedrückt haben. Eine am Korb und eine im Dorf wird abgelehnt. Die erste Fahrt (`aufstieg`) bleibt gemeinsam. `6fin.test.mjs:330-440` und `6i` sind angepasst.
  - **Umfang:** klein · **Braucht:** B1 (Grund `partner_away`), B25 (Meldung)
  - **Verträglichkeit:** Neue Sammlung `travelAsk`, keine Migration. Die Regel läuft bei der Gastgeberin, Protokoll gemeinsam 9 → 10.

- [x] <a id="w9"></a>**W9 · „Zum Hof zurück“ hilft aus jedem Loch** · 31.12.2026 · 1148ca0b
  - **Behebt:** [WELT-10](berichte/review/2026-12-22/welt/BERICHT.md#welt-10--in-drei-von-zehn-welten-gibt-es-in-der-wildnis-löcher-ohne-rückweg) (niedrig)
  - **Lösung:** Neuer Eintrag im Spielmenü „Zum Hof zurück“ mit dem Zusatz „Wenn du feststeckst: Du stehst sofort wieder am Hof.“ Er sendet die neue Aktion `travel.home {}` (`sim/creatures.js`, neben `combat.wake`): Fußplatz aus `homeOf`, `move` nur der eigenen Figur, keine Kosten.
    - Abgelehnt wird: gefallen (`locked`), Berührung vor weniger als 5 s oder ein Wächterkampf in Gang (`not_ready`, „Nicht mitten im Kampf.“), kein Platz (`no_room`).
    - Die Löcher selbst werden in Generator 3 seltener, weil Höhlen die Hofhöhle nicht mehr kreuzen (W4): 80 statt 121 von 400 Welten, in 48 davon nur eine einzelne Zelle. Ganz verschwinden sie nicht: In 14 Welten bleibt ein größerer Bergkessel, aus dem man ohne Graben nicht herauskommt.
  - **Dateien:** `sim/creatures.js` (`combatRules`), `session.js:693-715`, `play.js`, `ui/hud.js` (Sätze), `audio/sounds.js:96`
  - **Fertig, wenn:** Reine Prüfung: aus einem drei tiefen Loch steht die Figur danach auf ihrem Startplatz, Kraft, Mut und Gegenstände sind gleich. Alle Ablehnungen sind geprüft. Das Menü zeigt den Eintrag am Computer und am Tablet.
  - **Umfang:** klein · **Braucht:** B5 (Spielmenü als Tafel), sonst nichts
  - **Verträglichkeit:** Wirkt in allen Welten. Neue Aktion: Protokoll 9 → 10, gemeinsam.
  - **Entscheidung:** Darf man jederzeit heim?
    1. **Jederzeit kostenlos (empfohlen).** Der längste Weg dauert ohnehin nur 36 Sekunden. Es gibt keine Regel, die jemand verstehen muss.
    2. Nur für 5 Kraft. Dann bleibt der Heimweg zu Fuß die normale Wahl.

- [x] <a id="w4"></a>**W4 · Neue Welten entstehen mit Generator 3: offener See, ganze Höhlen, keine schwebenden Kronen** · 31.12.2026 · 35961a10
  - **Behebt:** [WELT-04](berichte/review/2026-12-22/welt/BERICHT.md#welt-04--in-jeder-fünften-welt-hängt-ein-hügel-frei-über-dem-spiegelsee), [WELT-09](berichte/review/2026-12-22/welt/BERICHT.md#welt-09--jede-vierte-höhle-läuft-gegen-die-unsichtbare-weltgrenze), [BILD-14](berichte/review/2026-12-22/bild-ton/BERICHT.md#bild-14-am-weltrand-schweben-stücke-von-baumkronen), [SP1-12](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-12--am-weltrand-schweben-tannenspitzen-ohne-stamm) (mittel)
  - **Lösung:** Generator 2 ist ausgeliefert und bleibt Zelle für Zelle gleich (`technik.md:268`). `createWildGenerator` erhält deshalb `version` (2 oder 3), alle Änderungen gelten nur bei 3. Der Entwurf ist als Änderung gerechnet: `korrekturen/proben/probe-welt/entwurf-geprueft.diff`.
    - [x] **Spiegelsee ohne Deckel.** Die Ortsfläche in `KEEP` erhält die höchste Geländezelle 19, das Kammgebirge 25. Außerhalb steigt das Gelände höchstens einen Block je Schritt an: In `columnRaw` gilt bei `d < BLEND` zusätzlich `h ≤ Deckel + Abstand`. Der See liegt damit in einer begehbaren Mulde.
    - [x] **Bäume** nur, wenn der Stamm mindestens 2 Blöcke vom Weltrand entfernt steht (`treeCell`).
    - [x] **Höhlen** enden 8 Blöcke vor dem Rand und halten 4 Blöcke Abstand zur Hofhöhle (`blocked` in `makeCave`). Dort entsteht die Kammer.
    - [x] **Mehr Ruinen und Höhlen** nach W8.
    - [x] **Einbau.** `GENERATORS`, `SUPPORTED.generator` und `STORY_GENERATORS` um 3 ergänzen, `WORLD.storyGenerator` und `VERSIONS.generator` auf 3. In `world/terrain.js` prüfen fünf Stellen auf `=== 2`, dazu `loreAt` in `sim/wild.js:57`. Alle auf „2 oder 3“ stellen und die Fassung durchreichen.
    - [x] **Bestehende Welten.** Der Deckel über dem See lässt sich dort über den Ort entfernen: Luftbox in `content/places/spiegelsee.js:31` von Höhe 27 auf 33, `SIZE` von 16 auf 22 Zellen Höhe. In 400 Welten reicht das Gelände dort höchstens bis 32. Eigene Blöcke auf dem Hügel bleiben stehen, sie können danach schweben. Überhänge am Kammgebirge, abgeschnittene Höhlen und schwebende Kronen bleiben in alten Welten, wie sie sind. Die Kronen lassen sich abbauen.
  - **Dateien:** `world/features.js:32-100, 247-285, 350, 439`, `world/terrain.js:93-132`, `versions.js:6,18`, `content/catalog.js:51`, `save/migrations.js:116`, `sim/wild.js:57`, `content/places/spiegelsee.js:5,31`
  - **Fertig, wenn:** `welten.mjs 400` meldet für Generator 3 keinen Überhang über See und Berg, höchstens 5 unerreichbare Höhlenenden und keine schwebende Baumkrone. Der Entwurf erreicht: Überhang 0 statt 84 und 21 Welten, Höhlenenden 3 statt 375. Schwebende Reste gibt es noch in 132 statt 378 Welten, meist ein einzelner Block Gras, höchstens 11 statt 178 Blöcke. Nebenwirkung: Weil Höhlen am Rand fehlen, liegt weniger Glimmererz in der Welt, im Median 79 statt 126 Blöcke, mindestens weiter 12. Kupfer und Eisen bleiben fast gleich. Das passt zu H1 (Glimmererz ist ein Fund), und H1 rechnet es ein: Der Barren sinkt deshalb nur auf 100 Münzen. Prüfsummen für Generator 0, 1 und 2 sind unverändert, Generator 3 bekommt eine eigene. Alle Musterwelten laden.
  - **Umfang:** mittel · **Braucht:** W8 (dieselbe Generatorfassung, zusammen ausliefern)
  - **Verträglichkeit:** `VERSIONS.generator` 2 → 3, Protokoll 9 → 10. Ältere Fassungen lehnen neue Welten mit `unsupported_generator` ab, den Text dazu regelt S8. Bestehende Welten behalten ihren Generator, keine Migration. Die größere Luftbox ändert auch die Ortsgröße: `regionPlacements` für alte Welten ohne gespeicherten Ursprung mit allen Musterwelten prüfen.
  - **Hinweis aus k21:** Die Zahlen in `versions.js` samt `STORY_GENERATORS` sind erledigt ([technik.md 18](technik.md#18--inhaltsstand-6-und-fassung-12-korrekturen-k21)). Es bleiben `terrain.js`, `features.js`, `wild.js` und `WORLD.storyGenerator`. In der Dateiliste fehlt `genGlow` in `world/chunks.js`, das auf `generator === 2` prüft. Die Ortsbox des Spiegelsees wächst von Höhe 16 auf 22: Welten ohne gespeicherten Ursprung eigens prüfen.

- [x] <a id="w8"></a>**W8 · Alle vier Tage liegt irgendwo im Tal ein neuer Fund** · 31.12.2026 · f10e0de9
  - **Behebt:** [WELT-08](berichte/review/2026-12-22/welt/BERICHT.md#welt-08--die-wildnis-ist-nach-einer-runde-ausgeschöpft) (mittel)
  - **Lösung:** Zwei Teile. Der erste hilft jeder Welt, der zweite nur neuen.
    - [x] **Wandernder Fund.** An den Tagen 2, 6, 10 … legt die Gastgeberin beim Tageswechsel eine Former-Kiste in die Wildnis. Neue Datei `sim/finds.js` mit System und reiner Platzwahl.
      - **Platz:** bis zu 40 Versuche aus `mix32(seed, nummer, versuch)`. Gesucht ist die oberste Zelle einer Spalte, 35 bis 85 Blöcke vom Hof, Boden `block.grass`, zwei Zellen Luft darüber, alle vier Nachbarspalten höchstens 1 Block höher oder tiefer. Der Platz liegt in keiner Ortsbox, hat im Umkreis von 6 Blöcken keine Spieleränderung und trägt noch keinen Eintrag in `cache`. Ohne Treffer gibt es diesmal keinen Fund.
      - **Datensatz:** `find.main = { n, pos }`. Eine nicht geöffnete alte Kiste wird vorher zu Luft, eine geöffnete ebenso.
      - **Beute** aus einer eigenen Tabelle `FIND_LOOT` in `content/lore.js`, reihum nach Nummer: 3 Glimmerfunken und 2 Laternen · 2 Eisenbarren und 4 Glimmerfunken · 1 Stoff · 2 Glimmererz und 2 Glimmerfunken · 4 Sonnenblumenkerne, 3 Minzsaat und 2 Glimmerfunken.
      - **Karte:** ein Kreis mit 12 Blöcken Radius um eine leicht verschobene Mitte, Name „Etwas glitzert hier“. Er verschwindet mit dem Öffnen.
      - **Meldung** auf der Morgenkarte: „In der Ferne hat etwas gefunkelt. Schaut auf die Karte.“
    - [x] **Dichtere Wildnis** in Generator 3 (W4): Schwelle in `ruinCell` von 100 auf 200, in `caveCell` von 128 auf 190. Gerechnet über 400 Welten: im Mittel 5 statt 3 Ruinen, in neun von zehn Welten mindestens 3 statt 1. Höhlen bleiben im Mittel bei 4, obwohl W4 die am Rand kürzt. Alles bleibt zu Fuß erreichbar.
  - **Dateien:** neu `sim/finds.js`; `play.js:120` (Sammlung `find`), `:212` (System), `sim/wild.js` (`cacheLoot` fragt zuerst `find.main`), `content/lore.js`, `ui/journal.js:152-192` (Karte), `world/features.js:209,394`, Store-Katalog (`parts`)
  - **Fertig, wenn:** Reine Prüfung über 100 Startwerte und drei Jahre: In mindestens 90 % der Fälle liegt ein Fund, nie in einer Ortsbox und nie an Gebautem. `basis.mjs` bestätigt, dass man ihn vom Hof zu Fuß erreicht. Gastgeberwechsel legt keinen zweiten. Die Trefferquote der Platzwahl ist noch nicht gerechnet.
  - **Umfang:** mittel · **Braucht:** W4 für den zweiten Teil. W5 gibt den Funken einen Zweck.
  - **Verträglichkeit:** Der wandernde Fund kommt auch in bestehende Welten, in jeder Generatorfassung. Neue Sammlung `find`: Protokoll 9 → 10, gemeinsam. Keine Migration, der erste Fund kommt am nächsten passenden Tag. Mehr Ruinen gibt es nur in neuen Welten.
  - **Entscheidung:** Wie viel soll die Wildnis bieten?
    1. **Wandernder Fund und dichtere Wildnis (empfohlen).** Ein kleiner Anlass alle paar Tage, der auch in bestehenden Welten wirkt.
    2. Nur die dichtere Wildnis. Weniger Umfang, aber nach dem ersten Rundgang ist wieder alles gefunden.
    3. So lassen. Dann ist die Wildnis Kulisse und Rohstofflager.

- [x] <a id="p2"></a>**P2 · Jede Lücke aus dem Soll-Ist ist entschieden, und der Leuchtbaum steht sichtbar im Tal** · 01.01.2027 · 32344976
  - **Behebt:** [GES-08](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-08--zwei-lücken-aus-dem-soll-ist-wurden-nie-entschieden) (mittel)
  - **Lösung:** Gebaut wird der Leuchtbaum. Moorturm und Baumeister für Geschichtsorte werden im Plan gestrichen, Entscheidungen mit Folgen bis auf eine kleine verschoben. Rätsel und Hofbedarf der Kapitel lösen G2, G5 und H2.
    - [x] **Stamm unter der Krone.** Die Krone steht seit Phase 6 um (62, −54), ihr Stamm endet bei y 38 in der Luft. Er wächst nun bis in den Boden, im selben Ort `himmelsinseln`. Dessen Box reicht schon von y 12 bis 63, Größe und Ursprung bleiben. In `content/places/himmelsinseln.js` nach dem Block „Krone des Leuchtbaums“ und vor `CROWN_LEAVES`: für y 12…50 Radius `r = y >= 36 ? 2.3 : 2.3 + (36 - y) * 0.06`, `block.log` auf jede Zelle mit `dx² + dz² <= r²`, nur auf freie Zellen oder `block.cloud`. Dazu acht Wurzeln in den Richtungen (±1,0), (0,±1), (±1,±1) bis zum Abstand `min(6, r + max(0, 36 - y) * 0.2)`. Nur ganzzahlige Richtungen, kein Sinus, damit jedes Gerät dieselben Zellen erhält.
    - [x] **Leuchtende Adern.** Die äußerste Zelle der vier geraden Wurzeln trägt je Höhe `block.crown_dim`. Neue Ausfuhr `TRUNK_VEINS` (relativ zu `herz`), dieselben Zellen gehören auch zu `CROWN_LEAVES`. Damit färbt der vorhandene `swap` im Schritt `vereint` (`content/chapters/finale.js:95`) sie ohne neue Regel in `block.crown_glow`. Nach dem Finale leuchtet der Baum vom Boden bis zur Krone.
    - [x] **Bestehende Welten** heben, siehe Verträglichkeit.
    - [x] **Texte.** `content/lore.js:19`: „Unter den Himmelsinseln pflanzten wir einen Samen aus Glimmer. Daraus wuchs der Leuchtbaum. Seine Wurzeln tragen das Licht in jeden Winkel.“ `plan/glimmertal.md:187`: „in der Talmitte“ wird „unter den Himmelsinseln“.
    - [x] **Streichungen im Plan.** `plan/glimmertal.md:280`: „der Moorturm, “ entfällt. `:174`: „Hof, Dorf und weitere handgebaute Orte“ wird „Hof und Dorf“. In `berichte/2026-12-07-soll-ist.md` bekommen Punkt 13 und 17 je den Satz „Entschieden am <Datum>, siehe korrekturen.md, P2.“
    - [x] **Eine kleine Entscheidung sofort:** Wo Jorins Linden stehen, wählt ihr gemeinsam. Gebaut wird das mit [G22](#g22) und [G14](#g14).
    - [x] **Größere Entscheidungen mit Folgen** als Eintrag in `plan/glimmertal-ideen.md`: „Eine gemeinsame Wahl je Kapitel, an die sich das Dorf später erinnert. Voraussetzung ist die Auswahl in der Szene (Cutscenes, A4).“
  - **Dateien:** `assets/js/os/store/apps/glimmer/content/places/himmelsinseln.js:192-226`, `content/chapters/finale.js:95`, `content/lore.js:19`, `content/catalog.js` (`WORLD.content`), `save/migrations.js:95-114` und `:363`, `versions.js:6` und `:14`, `plan/glimmertal.md:174,187,280`, `plan/glimmertal-ideen.md`, `plan/glimmertal/technik.md` Abschnitt 15.2, `plan/glimmertal/berichte/2026-12-07-soll-ist.md:210,214`
  - **Fertig, wenn:** ein Bild vom Hofplateau nach Nordosten Stamm und Krone am Tag zeigt und nach dem Finale nachts die leuchtenden Adern. Der Abstand beträgt 82 Blöcke, geladen werden 96, der Nebel ist ab 112 dicht. Wie gut der Baum dort zu sehen ist, ist bis zu diesem Bild eine Vermutung. Verdeckt oder verschluckt ihn der Nebel, zählt das Bild von der Ballonwiese. Mit der kleineren Sichtweite am Handy (D8, 64 Blöcke) erscheint der Baum erst auf dem Weg dorthin. Reine Prüfungen: `validatePlace` nimmt den Ort an, `TRUNK_VEINS` sind nach `vereint` alle `crown_glow`, der Sturmplatz und die Treppe bleiben frei. Dazu die unter Verträglichkeit genannten Fälle. `6fin`, `6p`, `6i` und `7q` sind grün.
  - **Umfang:** mittel · **Braucht:** nichts. Vor den Szenen S24 und S25 aus `cutscenes.md` fertigstellen, weil beide die Krone und das Licht in den Wurzeln zeigen.
  - **Verträglichkeit:** Der Ort kommt bei jedem Laden aus dem Katalog, deshalb bekommen auch alte Welten den Stamm. Beide Geräte brauchen dieselbe Fassung: Protokoll 9 → 10 (`versions.js`, `SUPPORTED.protocol` nur noch 10). Inhaltsstand 5 → 6 mit `CONTENT_STEPS`-Eintrag `{ content: 6, regions: [], chapters: [] }` und einem Schritt in `upgradeContent`. Er schreibt in Welten mit Himmelsinseln höchstens zwei Arten von Blockänderungen. Erstens: Liegt eine Spieleränderung mit y ≤ 45 oder eine Figur näher als zwei Blöcke an einer neuen Zelle, wird diese Zelle zu Luft, sofern sie über `terrainHeight` liegt. Eigene Bauten und Figuren stecken so nie im Stamm. Zweitens: Steht `vereint` in `story.finale.done`, werden die übrigen `TRUNK_VEINS` zu `crown_glow`. Ohne Platz für die Himmelsinseln bleibt der Inhaltsstand, damit die Inseln später noch kommen können. Die Teile aus G6 (Prolog) und G15 (Brunnen) hängen nicht an den Inseln und laufen dort trotzdem einmal. Der Merker `world.info.patched = 6` verhindert eine Wiederholung, `upgradeContent` prüft ihn neben `content`. Steigt der Inhaltsstand auch in anderen Teilen, teilen sich alle die 6 und dieselbe Revision, ebenso die 10 beim Protokoll. Anzupassen sind die festen Erwartungen „5“ in `unit/6p.test.mjs` (Zeilen 146, 177, 209, 236, 312, 363). Neue Prüffälle: alte Welt vor dem Finale, alte Welt nach dem Finale, alte Welt mit eigenem Haus am Fuß des Stamms.
  - **Hinweis aus k21:** `world.info.patched` ist eine Liste erledigter Kennungen statt der Zahl 6, und es gilt Protokoll 11 ([technik.md 18](technik.md#18--inhaltsstand-6-und-fassung-12-korrekturen-k21)). Der Schritt gehört in `save/content-6/p2.js`. Freiräumen bis y 45 erreicht die Herzzelle aus G17 bei (62, 54, −54) nicht: Eine Figur dort steckte fest, also auch diese Zelle prüfen. Vom Spiel gesetzte Zellen (Tore, Krone, Wasser) stehen ebenfalls in `blockEdits`, ein Schritt darf sie nicht überschreiben.
  - **Entscheidung:** je Lücke eine.
    - **Leuchtbaum:** (1) **Stamm unter der Krone bis ins Tal, empfohlen.** Ein kleiner Umbau, die Krone passt weiter zum Finale, und jede bestehende Welt bekommt ihn. Der Baum steht dann im Nordosten, nicht in der Mitte. (2) Zweiter, großer Baum in der Talmitte. Dort liegen Hof und Dorf, alte Welten haben den Platz bebaut, und die Krone im Himmel wäre nicht mehr seine. (3) Streichen und nur den Text ändern.
    - **Moorturm:** (1) **Streichen, empfohlen.** Kein Text im Spiel erwähnt ihn, und kein Rätsel braucht ihn. (2) Trotzdem bauen, als Aussichtspunkt ohne Rätsel. G2 braucht keinen hohen Ort.
    - **Entscheidungen mit Folgen:** (1) **Eine kleine sofort, die großen nach den Cutscenes, empfohlen.** Die Spaß-Prüfung hat das angeregt: „Was nehmen wir?“ ist Gesprächsstoff, und bisher stellt das Spiel keine solche Frage. Jorins Linden kosten fast nichts. A4 baut die Auswahl in der Szene ohnehin, und die Reaktion auf falsche Antworten kommt schon mit G10. (2) Alle verschieben. (3) Streichen.
    - **Baumeister für weitere Orte:** (1) **Streichen, empfohlen.** Die Geschichte rechnet mit festen Abständen zu Mauern, Toren und Laub, ein verschobener Block kann ein Kapitel unlösbar machen. Bauen können beide dort im Spiel trotzdem. (2) Nur den Stollen am Hof zur Auswahl hinzufügen, das ist ein Knopf in `session.js:452`, aber dort liegt die Hofprobe.
    - **Spiegel, Strahlen, Wasserstände, Kristalle, Tauchen:** keine eigene Frage hier, G2 entscheidet das. Bleibt es bei der Empfehlung dort, ändert P2 den Plan so. `plan/glimmertal.md:199`: „Tauchen, Schleusen, Rätsel mit Wasserständen“ wird „Schleusen und zwei Pegel, die nur die andere sieht“. `:213`: „Rätsel für zwei: Eine hält mit dem Faden Licht, die andere geht. Eine sieht, was die andere dreht. Zwei Fäden führen ein Irrlicht. Zwei Harfen klingen im selben Moment.“ Platten, Spiegel, Strahlen und Kristalle entfallen.

- [x] <a id="g17"></a>**G17 · Das Herz der Krone ist ein eigener, leuchtender Block, der nicht verloren gehen kann** · 01.01.2027 · 4156a30d
  - **Behebt:** [SP1-26](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-26--das-herz-der-krone-ist-ein-holzklotz-den-man-abbauen-kann-und-der-wegweiser-zeigt-daneben) (niedrig)
  - **Lösung:** Neuer Block `block.crown_heart`, Name „Herz der Krone“, fest, nicht abbaubar, Licht 12, warmes Gold. Er kommt genau in die Markenzelle `HEART` (62, 54, −54), die heute Luft ist. Damit hat der Faden dort ein festes Ziel, der Wegweiser schwebt direkt darüber, und „Benutzen“ (G1) trifft ihn. `reachGoal` lässt einen festen Block an der Marke zu, wenn der Schritt nicht `start` ist. Der Stamm darunter bleibt abbaubar, das stört nichts.
  - **Dateien:** `content/blocks.js`, `content/places/himmelsinseln.js` (`put` nach dem Stamm), `render/atlas.js`
  - **Fertig, wenn:** `6fin` hält den Faden auf den Herzblock und schließt `vereint` ab. Abbauen wird mit `not_breakable` abgelehnt. `6fin.test.mjs:139` prüft die Anker auf freie Zellen, das Herz ist dort künftig die Ausnahme.
  - **Umfang:** klein · **Braucht:** nichts. S24 zeigt denselben Block.
  - **Verträglichkeit:** Der Ort liegt im Code, der Block erscheint also auch in alten Welten. Hat dort jemand gebaut, gilt der eigene Block, und der Faden trifft diesen. Neuer Block: Protokoll wie G2.
  - **Hinweis aus k21:** Der Herzblock bei (62, 54, −54) liegt außerhalb dessen, was P2 freiräumt (bis y 45). Steht beim Update eine Figur in der Zelle, braucht sie Luft, siehe P2.

- [x] <a id="g15"></a>**G15 · Auf dem Marktplatz steht ein Brunnen, und an Festtagen ist er geschmückt** · 01.01.2027 · e5b0ba26
  - **Behebt:** [SP1-25](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-25--das-blütenfest-feiert-an-einem-brunnen-den-es-auf-dem-platz-nicht-gibt) (mittel)
  - **Lösung:** Brunnen auf der freien Fläche östlich der Platzmitte, lokal x 22…24, z 17…19: acht Bruchsteine auf Fußhöhe, Wasser in der Mitte, zwei Stämme je zwei hoch auf 22/18 und 24/18, drei Dachziegel darüber. Die Platzmitte bleibt frei zum Mitfeiern. Neuer Anker `brunnen` für S26 und S32.
    - **Schmuck am Festtag** nur im Bild, damit niemand Laternen abbaut: über „Blöcke nur im Bild anders zeigen“ (A4), für die Dauer des Festtags. Frühling: Margeriten, Glockenblumen und Mohn rund um den Rand. Sommer: zwei lange Tische. Herbst: Heuballen und Kürbisse. Winter: acht Laternen. Nach dem Finale leuchten die Blüten zusätzlich.
    - Die Festbeschreibung steht schon beim Ansprechen als Gruß, nicht erst nach „Reden“ (die Auswahl kommt mit G8 in Stufe 4, Punkt 1 gilt dann auch für den Gruß).
  - **Dateien:** `content/places/lindhain.js:127-138`, `save/migrations.js` (Patch), `sim/village.js` (Gruß)
  - **Fertig, wenn:** Alle zwölf Tageswege und Festplätze bleiben erreichbar. Eine Probe mit diesem Brunnen zeigt das bereits, einige Personen stehen am Fest nur etwas anders. Bild vom Blütenfest.
  - **Umfang:** mittel · **Braucht:** Brunnen nichts, Schmuck A4. S26 und S32 nutzen beides.
  - **Verträglichkeit:** Lindhain ist in neuen Welten im Spielstand gespeichert. Bestehende bekommen den Brunnen mit Inhaltsstand 6 als Patch wie `HOF_PATCHES`: nur Zellen, die noch den alten Block tragen und nicht selbst bebaut sind. Ist auch nur eine Zelle belegt, entfällt der ganze Brunnen, damit kein halber dasteht. Gemeinsam mit G6 und P2 heben, auch in Welten ohne Platz für die Himmelsinseln (Merker `patched` in P2). Der Anker `brunnen` fehlt in gespeicherten Dörfern. Er wird wie die Marken aus G4 beim Laden ergänzt, und zwar nur, wenn der Brunnen dort steht. Ohne ihn spielt S26 auf der Platzmitte.
  - **Hinweis aus k21:** Der Schritt gehört in `save/content-6/g15.js`, der Merker ist eine Liste ([technik.md 18](technik.md#18--inhaltsstand-6-und-fassung-12-korrekturen-k21)). Der Anker `brunnen` kommt so nicht in gespeicherte Dörfer: `fallbackAnchors` kennt nur Marken des Prologs und läuft ab Inhaltsstand 3 nicht mehr, wenn gespeicherte Anker da sind, und ein Schritt kann `places` nicht ändern. Er braucht einen Weg im Code. G4 berührt dieselbe Stelle.

- [x] <a id="g14"></a>**G14 · Was die Bewohner ankündigen, steht danach in der Welt** · 01.01.2027 · 05053c84
  - **Behebt:** [GESCH-17](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-17--versprochene-dinge-im-dorf-erscheinen-nie), [SP2-18](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-18--versprochenes-erscheint-nie-in-der-welt) (mittel)
  - **Lösung:** Tabelle `VILLAGE_BUILDS` in `content/people/builds.js`: Auslöser, Anker, Zellen relativ dazu. Ein System der Gastgeberin prüft beim Laden und bei jedem neuen Morgen: Auslöser erfüllt und `villageBuild[id]` fehlt. Es setzt nur Zellen, die noch Luft sind, und schreibt den Vermerk. So erscheint die Bank wirklich „morgen“, und bestehende Welten holen alles nach. Es steht nie mehr da, als gebracht wurde, damit Abbauen kein Gewinn ist. Ausnahmen sind eine Laterne und zwei kleine Linden.

    | Auslöser | Bau | Zellen (lokal in Lindhain x/z, Höhe ab Fuß) |
    | --- | --- | --- |
    | Auftrag Hedda | Bank vor dem Rathaus | 3 Planken auf 2…4 / 21 |
    | Geschichte Hedda | Tafel | 4 Planken auf 3…4 / 22, zwei hoch |
    | Auftrag Jorin | zwei Wegmarken am Waldrand | je 1 Planke, `altwald/eingang` ± 2 in z |
    | Geschichte Jorin, Wahl „Dorf“ | zwei junge Linden am Weg nach Süden | Stamm und Laub auf 25/25 und 25/28, je zwei Zäune daneben |
    | Geschichte Jorin, Wahl „Hof“ | zwei junge Linden am Hofweg | dieselben Maße beiderseits des Hofwegs am Rand des Plateaus, erste freie Stelle auf Gras |
    | Auftrag Ole | drei Bretter am Ende vom Steg | 3 Planken als Verlängerung in Laufrichtung, ab `spiegelsee/waechter` + (−1…1, −1, 4) |
    | Geschichte Ole | Licht am Stegende | Stamm und Laterne, `spiegelsee/waechter` + (−1, 0…1, 3) |
    | Geschichte Anselm | zweiter Stock | 2 Stroh übereinander auf 10/20 |

    - **Namen auf der Tafel.** Wer sie ansieht, liest am Fadenkreuz „Tafel · Für {A} und {B}, die das Licht heimgebracht haben. Lindhain“. Ohne Namen: „Für die zwei vom Weidenhang, …“. Reine Anzeige aus `villageBuild` und `playerNames`.
    - **Pims Drache.** Nach seiner Geschichte steht „Glimmer Zwei“ tagsüber bei Sonne und Wolken über seinem Platz am Himmel, mit Schnur und leichtem Schwanken. Darstellung über `props` wie das Wrack aus G6, das Modell teilt er sich mit S35. Pims Schlusssatz wird: „Nachts hängt Glimmer Zwei über meinem Bett. Am Tag fliegt er.“
    - **Wohin mit den Linden,** entscheidet ihr. Jorins Schritttext lässt es offen: „Ein paar davon will ich an einen Weg setzen. An welchen, sagt ihr mir nachher.“ Die Wahl selbst kommt mit G22. Bis dahin und in Welten, die seine Geschichte schon hinter sich haben, gilt „Dorf“.
    - Gerdas Satz „Mira sitzt meist am Fenster“ stimmt nicht mit Miras Tagesablauf überein. Neu: „Mira könnte hier am Fenster sitzen, da sieht man die Glocke. Aber sie bleibt lieber bei ihren Steinen.“
    - Glocke: S30 braucht sie als Gegenstand (A6). Dasselbe Modell hängt dauerhaft über der Rathaustür, als Darstellung ohne Block. Den Brunnen löst G15, das Ballonwrack G6.
  - **Dateien:** neu `content/people/builds.js`; `sim/village.js`, `play.js` (Systeme), `content/people/index.js:89`, `content/people/folgejahr.js` (Jorin, Pim)
  - **Fertig, wenn:** Alle Zellen in einer frischen Welt frei sind und die zwölf Tageswege bestehen bleiben. Beides ist mit einer Probe belegt, nur Oles Bretter und die Linden am Hof kamen später dazu und sind noch zu prüfen. Tafel mit Namen und Drache sind im Bild zu sehen. Eine zugebaute Zelle bleibt unverändert.
  - **Umfang:** mittel · **Braucht:** nichts, die Glocke A6
  - **Verträglichkeit:** Neue Sammlung `villageBuild`, Protokoll wie G2. Bestehende Welten bekommen die Bauten am ersten Morgen.

- [x] <a id="g16"></a>**G16 · Schatten lassen sich mit dem Faden heimleuchten** · 31.12.2026 · 1fca3976
  - **Behebt:** [GESCH-19](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-19--die-inschrift-über-die-schatten-widerspricht-dem-spiel) (mittel)
  - **Lösung:** Die Inschrift bekommt recht. Leuchtet ein aktiver Faden bei zwei aufeinanderfolgenden Überlegungen des Systems (je 2 s) auf einen Schatten, löst er sich auf und lässt denselben Glimmerfunken zurück wie im Kampf. In `creatureStep` vor der Bewegung: `shy` und Körpermitte höchstens `THREAD_GLOW` vom Zielpunkt eines aktiven Fadens → er bleibt stehen, `lit` zählt hoch, bei 2 vergeht er. Den Funken bekommt, wer den Faden hält. Schlagen geht weiter wie bisher.
    - **Reihenfolge in `creatureStep`,** gemeinsam für G16, W5, W6 und W10: (1) Vergehen wie bisher. (2) Faden: Ein Schatten im Licht bleibt stehen, bewegt sich nicht und berührt nicht. (3) Ziele: Figuren auf dem Hof (W6) und im ruhigen Kreis (W10) zählen nicht. (4) Berührung nur mit freier Sicht (W6), danach die Pause nach einem Treffer (W5). (5) Weg mit Wandprüfung (W6). (6) Entstehen, nie im ruhigen Kreis (W10). Freundliche Wesen (W5) sind nur für Schläge kein Ziel.
    - Der Faden trifft nur feste Flächen, die Halterin zielt also auf den Boden unter dem Schatten.
    - Meldung beim ersten Mal: „Der Schatten hat sein Licht wiedergefunden.“
    - Satz an der Morgenkarte nach der ersten Nacht mit Schatten: „Mira meint, die Schatten folgen dem Faden. Probiert es aus.“
  - **Dateien:** `sim/creatures.js:300-330`, `play.js` (Meldung), `technik.md` 16.8
  - **Fertig, wenn:** Reine Prüfung: vier Sekunden Faden lösen einen Schatten und geben genau einen Funken, zwei Fäden geben nicht zwei. Wesen der Gegenden reagieren nicht. `7k` bleibt grün.
  - **Umfang:** klein · **Braucht:** nichts. Gemeinsam mit W5 und W6 bauen, W10 steht dann schon.
  - **Entscheidung:** Verhalten oder Text ändern?
    1. **Verhalten (empfohlen).** Der Faden ist der rote Faden des Spiels, und S19 erzählt genau das. Es gibt eine sanfte Lösung für alle, die nicht schlagen mögen.
    2. Nur den Satz ändern: „Die Schatten sind kein Feind. Es sind Lichter, die ihren Weg verloren haben. Haltet ein Licht bereit, dann bleiben sie fern.“

- [x] <a id="g10"></a>**G10 · Friedlich gespielt reagiert der Wächter auf jede Antwort, und am Ende beruhigt ihr ihn gemeinsam** · 01.01.2027 · 69cc2310
  - **Behebt:** [GESCH-09](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-09--eine-falsche-rätselantwort-bleibt-ohne-reaktion), [GES-06](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-06--wählen-beide-dieselbe-falsche-antwort-schweigt-das-spiel), [SP2-04](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-04--friedlich-gespielt-ist-jeder-wächter-eine-frage-mit-zwei-knöpfen) (hoch)
  - **Lösung:** In `agree` (`sim/story.js:711`): Haben beide dieselbe falsche Antwort gewählt, werden die Stimmen gelöscht und `encounter.wrong = { choice, n }` gespeichert, `n` zählt hoch. Beide Geräte zeigen den Satz des Wächters in der Schrittzeile und im Tagebuch, dazu `sounds.play('reject')`. Wählen beide verschieden, steht dort: „Ihr seid euch noch nicht einig: {Name} will ‚{Antwort}‘.“
    - Je Wächter eine dritte, einleuchtende Antwort. Die Wirkung steht in der Reaktion, daraus lässt sich die richtige erschließen.

      | Wächter | Antworten (richtig **fett**) | Reaktion auf die falschen |
      | --- | --- | --- |
      | Wurzelwächter | trennen · begießen · **verbinden** | „Noch ein Schnitt? Ich bestehe nur noch aus Schnitten.“ · „Wasser habe ich genug. Es ist das Licht, das den Riss nicht überquert.“ |
      | Schleusenwächter | Tor schließen · Mauer erhöhen · **Wasser ableiten** | „Wer das Wasser einsperrt, macht es zornig.“ · „Die Mauer war schon hoch. Sie steht jetzt auf dem Grund.“ |
      | Steinwächter | belasten · festhalten · **entlasten** | „Schwerer? Ich trage seit hundert Wintern.“ · „Ihr haltet mich, und der Fels bleibt liegen.“ |
      | Moorwächterin | verbergen · rufen · **heimleuchten** | „Dunkler noch? Dann finde ich nie hinaus.“ · „Ich höre euch von überall. Der Nebel wirft jede Stimme zurück.“ |
      | Sturmwächter | vorauseilen · warten · **zusammenstehen** | „Eine kam an. Eine wehte davon. So war es immer.“ · „Der Sturm wartet auch.“ |

    - **Man sieht die Antwort.** Steigt `wrong.n`, schüttelt der Wächter eine Sekunde lang den Kopf und sein Brustlicht wird matt. Nach der richtigen Antwort senkt er sich und wendet sich euch zu. Beides sind Haltungen in `guardianParts`, ausgelöst aus dem Datensatz.
    - **Ihr tut, was ihr geantwortet habt.** Die richtige Antwort beendet den Schritt nicht mehr, sie setzt `encounter.calm = { n: 0 }`. Bei der Gastgeberin zählt `n` alle 10 Ticks hoch, solange die Bedingung gilt, und bleibt sonst stehen. Bei 6, also nach drei Sekunden, verneigt er sich, und zwei Sekunden später folgt `then`.

      | Wächter | Bedingung | Text |
      | --- | --- | --- |
      | Wurzelwächter | ein Faden trifft den Boden vor ihm, beide stehen höchstens 6 Blöcke entfernt | „Spannt den Faden über den Riss vor ihm und haltet ihn.“ |
      | Schleusenwächter | beide stehen auf verschiedenen Seiten von ihm, mindestens 3 Blöcke auseinander | „Macht dem Wasser Platz: eine links, eine rechts von ihm.“ |
      | Steinwächter | beide sehen ihn an, höchstens 3 Blöcke entfernt | „Tretet beide dicht heran und nehmt ihm den Stein ab.“ |
      | Moorwächterin | beide Fäden treffen den Boden vor ihr | „Leuchtet ihr mit beiden Fäden den Weg.“ |
      | Sturmwächter | beide höchstens 1,5 Blöcke auseinander und 4 von ihm entfernt | „Stellt euch dicht zusammen und bleibt stehen.“ |

      „Trifft den Boden vor ihm“ heißt: Zielpunkt eines aktiven Fadens höchstens `THREAD_GLOW` von der Marke entfernt. Der Faden haftet nur an festen Flächen.
    - Die Frage im Tagebuch nennt den Wächter statt „Welche Antwort wählt ihr?“: „Wie helft ihr dem Wurzelwächter?“ usw. Beschriftungen kommen aus einer Tabelle statt aus der Kennung.
    - S14 und die Entscheidung in der Szene (A4) nutzen dieselben Texte. Der Rohbau kennt bisher einen Satz `choice.wrong` für alle falschen Antworten. Er muss je Antwort einen aufnehmen.
  - **Dateien:** `sim/story.js:706-717`, `sim/encounters.js` (`encounterView` reicht `wrong` und `calm` durch, Zähler im System aus W2), `render/actors.js:1775` (`guardianParts`), `content/creatures.js:112` (Texte bei `GUARDIANS`), `content/chapters/*.js`, `ui/journal.js:484-491`
  - **Fertig, wenn:** Reine Prüfung: zweimal dieselbe falsche Antwort leert die Stimmen und zählt, die richtige führt danach zur Handlung. Jede der fünf Handlungen gelingt zu zweit und keine allein. Weggehen schadet nicht. Kein Wächter bleibt stumm. Bild vom Kopfschütteln und Verneigen auf beiden Geräten.
  - **Umfang:** mittel · **Braucht:** nichts. W2 (Kämpfe) ändert dieselben `encounter`-Daten, beides zusammen bauen.
  - **Verträglichkeit:** `spiegelsee.js` behält die Kennung `wasser-ableiten`. Neue Antworten sind neue Kennungen. Offene Einzelstimmen bleiben gültig, gelöste Wächter bleiben gelöst. Wer während der Handlung „Friedlich“ ausschaltet, beginnt den Kampf aus W2. Protokoll wie G2.
  - **Hinweis aus k21:** W2 ändert dieselben `encounter`-Daten. Die Musterwelt `tal-mitte-1.1` steht am Schleusenwächter mit `hits: 1`.

- [x] <a id="w2"></a>**W2 · Jeder Wächter kämpft auf eigene Art, und nur gemeinsam öffnet ihr ihn** · 01.01.2027 · 66d582f7
  - **Behebt:** [WELT-03](berichte/review/2026-12-22/welt/BERICHT.md#welt-03--wächterkämpfe-sind-nach-zwei-klicks-vorbei-ohne-gegenwehr), [GES-03](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-03--wächter-wehren-sich-nicht-und-fallen-nach-zwei-klicks), [GESCH-08](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-08--wächter-fallen-nach-zwei-treffern-und-wehren-sich-nicht), [SP1-08](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-08--wächterkämpfe-zwei-klicks-keine-gegenwehr-und-der-text-gehört-zum-rätsel) (hoch)
  - **Lösung:** Der Wächter nimmt immer **eine** von euch ins Visier. Sie weicht aus, die andere schlägt. Dann wechselt ihr die Rollen. So bekommt das vorhandene Abwechseln einen Sinn, und alle Schrittkennungen bleiben.
    - [x] **Ablauf einer Runde.** Neues System `createGuardianSystem({ chapters, anchor })` in `sim/encounters.js`, bei der Gastgeberin, in `play.js:212` **vor** `createCreatureSystem()`. Es schreibt nur bei einem Phasenwechsel eine Revision, also etwa drei je Runde.
      1. `wartet`: bis beide stehen und höchstens 10 Blöcke von der Marke entfernt sind, danach `ruhe`.
      2. `ruhe`, 1,2 s.
      3. `warn`: Er wendet sich der Zielfigur zu und hebt die Arme. Die Gefahrenfläche am Boden steht fest und läuft nicht mit.
      4. Einschlag: Wer mit der Körpermitte mehr als 0,15 Blöcke innerhalb der Fläche steht, verliert 1 Mut und Kraft nach Tabelle. Sonst passiert nichts.
      5. `offen`: Das Licht in seiner Brust liegt frei. Nur die **andere** kann ihn treffen. Hat die Zielfigur den Schlag abbekommen, bleibt er kürzer offen.
      6. Ist seine Schale bei 0, zählt die Runde (`hits + 1`). Läuft die Zeit ab, bleibt der Schaden an der Schale erhalten. In beiden Fällen wechselt das Ziel, dann wieder `ruhe`.
    - [x] **Datensatz.** `story[kapitel].encounter = { hits, last, phase, at, dur, target, schale, zones, wrong? }`. `hits` zählt gewonnene Runden, `encounter.hits` im Kapitel ist die nötige Rundenzahl. `strike` lehnt außerhalb von `offen` und für die Zielfigur mit `not_ready` ab.
    - [x] **Werte** als `GUARDIANS[id].fight` in `content/creatures.js:112`:

      | Wächter | Runden | Schale | Gefahrenfläche | Warnung | Offen (getroffen) | Kraft je Treffer |
      |---|---|---|---|---|---|---|
      | Wurzelwächter | 3 | 3 | Wurzeln brechen im Kreis um die Zielfigur auf, Radius 2,2 | 2,2 s | 5,0 s (3,0 s) | 3 |
      | Schleusenwächter | 3 | 4 | Welle rings um ihn, Radius 4: beide weichen zurück | 2,2 s | 5,0 s (3,0 s) | 3 |
      | Steinwächter | 3 | 4 | Fels rollt in einer Bahn durch die Zielfigur, 2,4 breit, 9 lang | 2,0 s | 4,5 s (2,75 s) | 4 |
      | Moorwächterin | 4 | 4 | Irrlichter, je ein Kreis um beide, Radius 2 | 2,0 s | 4,5 s (2,75 s) | 3 |
      | Sturmwächter | 5 | 4 | Böen, je ein Kreis um beide, Radius 1,8 | 1,9 s | 4,0 s (2,5 s) | 4 |

      In der letzten Runde des Sturmwächters dürfen beide schlagen, und **beide** müssen in derselben offenen Phase treffen. Das passt zu „Zwei. Ihr seid wirklich zwei.“ (S23).
    - [x] **Schlagen.** `story.strike { chapterId, stepId, weapon }`. Waffe, Takt (`fight.swing`), Reichweite bis zur Oberfläche der Figur und freie Sicht wie bei `combat.hit`. Schaden an der Schale nach W5: Hand 1, Stab 2, Schwert 3, Schleuder 2. Die Glimmerlaterne schadet anderen Wesen nicht, an Wächtern zählt sie 2, an der Moorwächterin 4. Kraft kostet der Schlag wie sonst. Reicht sie nicht, zählt er als Hand und kostet nichts, damit niemand festsitzt. `attack` verlangt nicht mehr, dass beide in Reichweite der Marke stehen.
    - [x] **Faire Folgen.** Fällt eine, geht er in `wartet`. Die andere kann in Ruhe mit dem Faden helfen (30 s wie bisher). Wer zu Hause aufwacht, läuft zurück, gewonnene Runden bleiben. Dasselbe gilt, wenn eine von der Insel oder ins Wasser fällt (W1, W7). Gegenstände gehen nie verloren. Andere Wesen halten während des Kampfs Abstand: Der ruhige Kreis aus W10 wächst dafür von 6 auf 10 Blöcke.
    - [x] **Sehen und Hören.** `guardianParts` richtet ihn auf die Zielfigur statt auf die Kamera aus. Die Fläche liegt als pulsierender Rand mit schwacher Füllung am Boden, zum Einschlag hin schneller. Form und Bewegung sagen alles, nicht nur die Farbe. In `offen` leuchtet das Brustlicht groß. Die vorhandenen Lichter über seinem Kopf zählen die Runden. Drei neue Klänge: Ausholen, Einschlag, Offen. Sie hängen an `sys.guardian`.
    - [x] **Tablet.** In `offen` wächst der Trefferkörper in `guardianAt` von 0,8 auf 1,2 Blöcke, damit grobes Zielen genügt. Schlagen bleibt die vorhandene Fläche „Abbauen“, beschriftet „Schlagen“. Ausweichen ist nur Laufen, Springen ist nirgends nötig.
    - [x] **Eigener Text für den Kampf.** `encounter.fight` je Kapitel, `checkEncounter` erlaubt das Feld. `storyView` liefert ihn statt `text`, wenn „Friedlich“ aus ist:

      | Wächter | Text am Schritt |
      |---|---|
      | Wurzelwächter | „Er erkennt euch nicht und schlägt um sich. Wen er ansieht, die weicht aus. Die andere trifft das Licht in seiner Brust.“ |
      | Schleusenwächter | „Er hält euch für die Flut. Tretet zurück, wenn das Wasser steigt. Dann trifft ihn die, die er nicht ansieht.“ |
      | Steinwächter | „Der Fels auf seinem Herzen macht ihn blind. Geht zur Seite, wenn er rollt, und schlagt den Stein von ihm los.“ |
      | Moorwächterin | „Der Schatten hält sie fest. Bleibt nicht stehen, wo Irrlichter tanzen. Löst den Schatten, wenn ihr Licht aufscheint.“ |
      | Sturmwächter | „Er glaubt nicht, dass ihr zwei seid. Weicht den Böen aus. Zum Schluss müsst ihr ihn beide treffen.“ |

      Im Spielbild: für die Zielfigur „Er sieht dich an. Weg da!“, für die andere „Er sieht {Name} an. Mach dich bereit.“ In `offen`: „Jetzt! Triff das Licht.“ und „{Name} ist dran. Bleib in Bewegung.“ In `wartet`: „Er wartet, bis ihr beide wieder steht.“ oder „… bis ihr beide da seid.“
    - [x] **Tagebuch.** Der Knopf „Wächter treffen“ entfällt. Dort stehen der Text, „Runde 2 von 3“ und „Lieber mit Köpfchen? Stellt auf Friedlich um.“ Der friedliche Weg bleibt. Umschalten mitten im Kampf löscht `phase` und `zones`.
    - [x] **Zu den Szenen.** S10, S14 und S22 zeigen den Auftritt. Der Kampf beginnt von selbst danach, weil die Uhr in Szenen steht (A5). S11, S17, S19 und S23 starten wie geplant nach dem letzten Treffer. Solange es A5 nicht gibt, beginnt der Kampf mit `wartet`.
  - **Dateien:** `sim/encounters.js`, `sim/story.js:721-732` und `:809`, `content/creatures.js:112`, `content/chapters/{altwald,spiegelsee,kammgebirge,daemmermoor,finale}.js`, `play.js:212`, `:771-787`, `:1250-1268`, `ui/journal.js:485-497`, `ui/hud.js`, `render/actors.js:1775`, `audio/sounds.js:63,131,221,613`, `technik.md` 16.8
  - **Fertig, wenn:** Reine Prüfungen: Die Zielfigur kann nicht treffen, Ausweichen verhindert Schaden, ein Ablauf der Zeit nimmt keinen Fortschritt, Fallen und Rückkehr behalten die Runden, Laden mitten in jeder Phase geht genauso weiter, Umschalten auf „Friedlich“ führt zum Rätsel. `echt-kampf.mjs` aus P1 besiegt vier Wächter mit echter Bedienung. Anzupassen: `7k`, `4s`, `4g-regeln`, `4g-inhalt`, `5berg`, `5moor`, `6fin`, `7t` und die Läufe `4u`, `5i`, `7a`, `7k`, `7q`.
    - **Durchgerechnet** mit echten Orten und echter Bewegung, je 120 Kämpfe (`korrekturen/proben/probe-welt/waechter.mjs`). „Geübt“ heißt 0,55 s Reaktion und 90 % Treffer, „ungeübt am Tablet“ 0,95 s und 65 %. Von jedem Standplatz bleibt mindestens 1 s zum Reagieren.

      | Median der Dauer | geübt, Schwert / Hand | ungeübt, Schwert / Hand | Muttreffer ungeübt mit Schwert, beide zusammen |
      |---|---|---|---|
      | Wurzelwächter | 13 s / 20 s | 15 s / 32 s | 0,6 |
      | Schleusenwächter | 14 s / 23 s | 16 s / 38 s | 2,1 |
      | Steinwächter | 13 s / 21 s | 15 s / 35 s | 0,7 |
      | Moorwächterin | 18 s / 31 s | 21 s / 50 s | 1,7 |
      | Sturmwächter | 22 s / 36 s | 25 s / 60 s | 2,3 |

      Mit einer Waffe fällt fast nie jemand, höchstens in jedem neunten Kampf mit der Schleuder am Spiegelsee. Mit bloßen Händen fielen dort beide zugleich in 3 % der Kämpfe. Am Spiegelsee und auf der Insel rutschten die Automaten oft vom Rand. Ob echte Spielerinnen das auch tun, ist eine Vermutung und beim Probespielen zu prüfen.
  - **Umfang:** groß · **Braucht:** W1 (Steg am Spiegelsee), W5 (Waffenwerte), W7 (Rückweg auf die Insel), B1. G10 ändert dieselben `encounter`-Daten. Die Sätze aus B1 zu `story.strike` („abwechselnd“, „nah genug am Wächter“) entfallen mit diesem Eintrag und werden durch die Texte unter „Eigener Text für den Kampf“ ersetzt.
  - **Verträglichkeit:** Neue Felder und neue Nutzdaten: Protokoll 9 → 10, gemeinsam. Ein alter Stand mit `hits: 1` zählt als eine gewonnene Runde. Besiegte Wächter bleiben besiegt. Keine Migration.
  - **Hinweis aus k21:** G10 ändert dieselben `encounter`-Daten. Die Musterwelt `tal-mitte-1.1` steht am Schleusenwächter mit `hits: 1`.
  - **Entscheidung:** Wie viel Kampf soll es sein?
    1. **Ausweichen und Rollentausch, 15 bis 30 Sekunden (empfohlen).** Der Plan will leichte Kämpfe, die auf Zusammenspiel setzen. Genau das entsteht, ohne dass jemand scheitert.
    2. Dieselbe Idee, aber doppelt so viele Runden. Spannender für Geübte, am Tablet bis zu zwei Minuten.
    3. Nur mehr Treffer und ein eigener Text. Wenig Umfang, aber weiter kein Zusammenspiel.

## Stufe 4 · Geschichte, Rätsel und Dorf

*Erscheint gemeinsam mit Stufe 3 · Szenen kommen aus dem Cutscene-Plan*

- [x] <a id="g8"></a>**G8 · Die Bewohner haben über ein Jahr genug zu sagen und reagieren auf Tag, Wetter und Geschichte** · 31.12.2026 · 6662b662
  - **Behebt:** [GESCH-04](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-04--nach-dem-ersten-auftrag-sagt-jede-person-für-immer-denselben-satz), [GES-05](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-05--nach-dem-auftrag-beantwortet-jede-person-jedes-gespräch-mit-demselben-satz), [SP1-16](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-16--reden-wiederholt-nur-den-satz-der-schon-dasteht), [GESCH-16](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-16--der-festsatz-steht-noch-wochen-später-im-gespräch), [SP2-12](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-12--reden-sagt-nichts-und-nach-zwei-wochen-kennt-man-jeden-satz) (hoch)
  - **Lösung:** Neue Datei `content/people/lines.js` und eine Auswahlregel in `sim/village.js`.
    - **Menge je Person:** 1 Gruß · 8 Alltag · 4 Jahreszeiten · 2 Wetter (Regen, Schnee) · 6 Kapitel (je abgeschlossenes, von Prolog bis Finale) · 2 nach dem Finale. Zusammen 23, für alle zwölf 276 Sätze. Die vorhandenen `greeting` und `familiar` zählen als zwei der acht Alltagssätze. Höchstens 170 Zeichen mit langen Namen (`7n.test`).
    - **Auswahl beim Reden,** die erste passende Zeile gewinnt:
      1. Fest: wie bisher
      2. Auftrag oder Nebengeschichte *heute* abgeschlossen: `quest.done` (`villageQuest.day` ist heute)
      3. Person des laufenden Kapitels: ihr Satz „vorher“ oder „währenddessen“ (G4), beim ersten Gespräch und danach jeden zweiten Tag
      4. zuletzt abgeschlossenes Kapitel noch nicht besprochen: Kapitelsatz, einmal je Person. Neuer Datensatz `villageHeard[personId] = { chapter, day }`, am selben Tag hören ihn beide
      5. sonst der Vorrat: Alltag, dazu die passende Jahreszeit, das Wetter und ab dem Finale die zwei neuen. Nummer = Gesprächstage mit dieser Person, geteilt durch die Zahl der passenden Sätze, davon der Rest. `villageDaily[id].n` zählt die Gesprächstage. So wiederholt sich frühestens nach neun Gesprächstagen etwas.
    - **Ansprechen und Reden sind zweierlei.** Beim Öffnen steht der kurze Gruß, erst „Reden“ bringt den Satz des Tages. Danach heißt der Knopf „Heute schon geredet“ und ist aus. `villageConversation` zeigt den gespeicherten Satz nur, wenn sein `tick` heute liegt. Damit verschwindet auch der alte Festsatz am nächsten Tag.
    - **Auftragskasten** nach dem Abschluss nur noch „{Titel} · erledigt“. Das löst zugleich den offenen Punkt „Hedda wiederholt ihren Satz“.
    - **Gruß und Beispiele** in der Stimme der Person (Alltag oder Jahreszeit · Reaktion auf ein Kapitel):
      - **Hedda:** „Da seid ihr ja.“ · Herbst: „Drei Anträge für das Erntefest, und alle drei wollen denselben Tisch. Ich nehme jetzt den runden.“ · Altwald: „Jorin pfeift wieder. Falsch, aber laut. Ich habe es ins Protokoll geschrieben.“ · Moor: „Heute Nacht hat niemand die Läden zugemacht. Das gab es seit Jahren nicht.“
      - **Brannik:** „Vorsicht, heiß.“ · Winter: „Im Winter kommen alle zur Esse und behaupten, sie hätten eine Frage.“ · Spiegelsee: „Eine Glocke unter Wasser. Guter Guss, wenn sie nach all den Jahren noch klingt.“
      - **Lotte:** „Kommt rein, hier ist es warm.“ · Regen: „Bei Regen geht der Teig langsamer. Ich auch.“ · Prolog: „Ihr seid die mit dem Ballon! Ich hatte Mehl in den Augen und dachte, der Mond fällt runter.“
      - **Ole:** „Hm. Morgen.“ · Sommer: „Mittags beißt nichts. Da sitzen die Fische im Schatten und reden über mich.“ · Kammgebirge: „Im Berg wart ihr? Ich gehe nirgends hin, wo man das Wasser nicht sieht.“
      - **Mira:** „Moment, nur noch diese Zeile.“ · Alltag: „Ich habe heute ein Wort entziffert. Es heißt ‚gemeinsam‘. Oder ‚Suppe‘. Ich prüfe das.“ · Altwald: „Der Wächter hat mit euch gesprochen? Wörtlich? Bitte sagt es langsam noch einmal.“
      - **Pim:** „{@! |}Schnell, ich bin eigentlich gar nicht hier!“ · Frühling: „Ich habe elf Schnecken gezählt. Zwölf, aber eine war ein Stein.“ · Kammgebirge: „Ist es da unten so dunkel, dass man die eigene Hand nicht sieht? Und habt ihr nachgeschaut?“
      - **Rosweth:** „Nicht auf die Keimlinge treten.“ · Schnee: „Unter dem Schnee ist es wärmer, als man denkt. Meine Beete schlafen gut.“ · Moor: „Ein Licht, das man pflanzen kann. Ich habe es dreimal gelesen und bin dann in den Garten gegangen.“
      - **Anselm:** „Schön langsam, dann sind alle freundlich.“ · Alltag: „Die Bienen kennen inzwischen eure Schritte. Bei Pim gehen sie rein, bei euch bleiben sie sitzen.“ · Altwald: „Die ersten Sammlerinnen fliegen wieder in den Wald. Der Honig wird dunkler, ihr werdet sehen.“
      - **Gerda:** „Setzt euch, die Suppe ist gleich so weit.“ · Winter: „Heute gibt es zwei Kellen für jeden. Fragt nicht, warum. Es schneit.“ · Spiegelsee: „Ole hat gestern drei ganze Sätze am Stück gesagt. Was habt ihr mit dem See gemacht?“
      - **Jorin:** „Leise. Da oben sitzt eine.“ · Herbst: „Der Wald wirft gerade alles weg, was er nicht braucht. Ich sollte mal in meinen Schuppen gehen.“ · Finale: „Alle Linden haben heute Nacht ausgetrieben. Im Dunkeln, und ich stand daneben.“
      - **Selma:** „Tretet nicht auf den Fluss, der ist noch nass.“ · Alltag: „Ich habe den Weg zu eurem Hof neu gezeichnet. Er ist breiter geworden, seit ihr ihn geht.“ · Kammgebirge: „Eine ganze Halle unter dem Berg, und auf meiner Karte steht da: nichts. Das ist mir peinlich.“
      - **Fabius:** „Kundschaft! Oder Besuch? Beides ist mir recht.“ · Regen: „Bei Regen verkaufe ich am besten. Die Leute bleiben unter meiner Plane stehen und schämen sich.“ · Finale: „Drüben hinter dem Pass glaubt mir keiner. Also habe ich angefangen, Eintritt zu nehmen. War ein Scherz.“
  - **Dateien:** neu `content/people/lines.js`; `sim/village.js:326-329`, `sim/village.js:359-368`, `ui/village.js:97-120`
  - **Fertig, wenn:** Das Jahresskript aus dem Review (`skripte/jahr.mjs`) keinen Satz außerhalb der Feste öfter als achtmal in 56 Tagen meldet, heute sind es 45. Reine Prüfungen für die Reihenfolge der Auswahl. `3d.test.mjs:188` erwartet nach dem Auftrag bisher `quest.done`, das gilt künftig nur am selben Tag. Die Sätze liest jemand gegen, nicht nur ein Programm.
  - **Umfang:** groß · **Braucht:** nichts. Teilschritte:
    - [x] Auswahlregel, Gruß, Knopf und Auftragskasten mit den vorhandenen Sätzen
    - [x] Vorrat für alle zwölf schreiben
    - [x] Stimmen aus A3 lesen dieselben Texte, dort nichts doppelt anlegen
  - **Verträglichkeit:** Alte Welten beginnen ohne `n` und `villageHeard`. Beim ersten Gespräch hören sie den Satz zum letzten abgeschlossenen Kapitel, ältere Kapitel werden nicht nachgeholt.

- [x] <a id="g4"></a>**G4 · Jedes Kapitel beginnt und endet bei einem Menschen aus Lindhain, und das Dorf spricht darüber** · 31.12.2026 · 6240391a
  - **Behebt:** [GESCH-05](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-05--die-kapitel-sind-anweisungen-ohne-figuren-und-das-dorf-bemerkt-sie-nicht), [SP1-15](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-15--die-leute-die-uns-losschicken-wissen-nichts-davon), [GESCH-18](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-18--branniks-glimmererz-lässt-sich-ihm-nicht-geben) (hoch)
  - **Lösung:** Jedes Kapitel bekommt eine Person, die losschickt und sich bedankt. Cutscenes decken davon nur Hedda (S05) und Oles Stimme (S12) ab. Der Weg ins Dorf und der Dank fehlen dort.
    - **Neue Bedingung `did`** `{ op: 'did', kind, personId? }`: Der Schritt rückt vor, wenn gerade eine Aktion dieser Art angenommen wurde. Der Umschlag in `withStory` kennt Art und Nutzdaten schon, er reicht sie an `advance` weiter. Es entsteht kein neuer Datensatz.
    - **Zwei neue Schritte je Kapitel:** `auftakt` als erster Schritt (`did: 'village.talk'` bei der Person) und `heimkehr` vor `frei`. Marke ist `lindhain/work.<person>`.

      | Kapitel | Person | `auftakt` | `heimkehr` |
      | --- | --- | --- | --- |
      | altwald | Jorin | „Jorin ist heute ohne sein Lied unterwegs. Fragt ihn an seiner Werkbank in Lindhain.“ | „Erzählt Jorin, dass die Vögel zurück sind.“ |
      | spiegelsee | Ole | „Ole hat nachts Glocken gehört. Sucht ihn an seinem Platz in Lindhain.“ | „Sagt Ole, wer unter dem See geläutet hat.“ |
      | kammgebirge | Brannik | „In Branniks Schmiede ist das Feuer blass geworden. Fragt ihn, was ihm fehlt.“ | „Bringt Brannik ein Stück Glimmererz in die Schmiede.“ |
      | daemmermoor | Mira | „Mira hat in den alten Steinen einen Namen gefunden. Fragt sie in Lindhain.“ | „Erzählt Mira, was aus der Wächterin geworden ist.“ |
      | finale | Hedda | „Hedda will euch etwas auf der Wiese hinter dem Hof zeigen. Sprecht sie in Lindhain an.“ | keiner, dort steht der Abspann |

    - **Sätze der fünf.** Beim Ansprechen haben sie Vorrang vor Alltagssätzen (Regel in G8).
      - **Jorin** vorher: „Hört ihr das? Eben. Im Altwald singt seit drei Tagen kein Vogel mehr.“ · währenddessen: „Der Schrein steht hinter der Schlucht. Mein Großvater ging nie allein hin. Ich gehe gar nicht.“ · danach: „Heute früh hat mich eine Amsel geweckt. Ich habe nicht geschimpft. Das sagt alles.“
      - **Ole** vorher: „Unter dem See läutet es. Ich fische hier seit vierzig Jahren, und Fische läuten nicht.“ · währenddessen: „Mein Steg führt bis über das alte Dorf. Geht langsam. Das Wasser hört zu.“ · danach: „Gestern klang die Glocke, als wäre jemand nach Hause gekommen. Danke, ihr zwei.“
      - **Brannik** vorher: „Das Feuer frisst Kohle und gibt nichts her. Mit Glimmererz brannte die Esse früher zwei Winter lang.“ · währenddessen: „Die Tiefmine hat ein Gatter. Eine Hand hält, eine geht. So war es immer.“ · danach: „Seht euch die Flamme an. Weiß im Kern. So hat sie zuletzt bei meinem Vater gebrannt.“
      - **Mira** vorher: „Auf drei Steinen steht derselbe Name, und immer daneben: Sie ging in den Nebel und kam nicht zurück.“ · währenddessen: „Wenn die Schatten von ihr kommen, dann sind sie nicht böse. Dann suchen sie auch nur.“ · danach: „Ich habe einen Satz ergänzt: Sie kam zurück. Es ist mein liebster in der ganzen Abschrift.“
      - **Hedda** (Ankündigung ab dem Kammgebirge: H2) vorher: „Euer Ballon steht auf der Wiese. Vier Risse, ein kaputter Korb. Ihr wollt trotzdem hinauf, oder?“ · während `ballon` im Wechsel mit dem Satz aus H2, H2 zuerst: „Zwei Stoff, sechs Planken. Bei Rissen fragt Fabius, bei Knoten Ole. Bei Höhenangst nicht mich.“ · danach: „Die Glocke habe ich gar nicht geläutet. Die Leute standen von selbst auf dem Platz und sahen nach oben.“
    - **Branniks Erz.** `heimkehr` verlangt `hasItem` Glimmererz (`who: 'any'`), Zustimmung an der Esse und `spend` 1. Das Schrittfeld aus G1 lautet `use: { verb: 'Geben', what: 'Glimmererz' }`. Seine Nebengeschichte beginnt dann stimmig mit einem zweiten Stück. Neuer Text in `folgejahr.js` beim Schritt `erz`: „Euer erstes Stück hält die Esse am Brennen. Für die Klinge brauche ich noch eins aus der Tiefmine.“
    - **Alle zwölf reagieren** auf jedes abgeschlossene Kapitel mit je einem Satz. Beispiele und Auswahl stehen in G8.
  - **Dateien:** `sim/story.js` (`STORY_OPS_V2`, `checkCond`, `holds`, `advance`, Umschlag in Zeile 786), `content/chapters/*.js`, neu `content/people/lines.js`, `content/people/folgejahr.js` (Brannik, Schritt `erz`), `save/migrations.js` (`fallbackAnchors` auf die neuen Marken ausdehnen)
  - **Fertig, wenn:** Der Node-Durchlauf jedes Kapitel mit Gespräch beginnt und beendet. In einer echten Partie sagt Ole vor, während und nach dem Spiegelsee drei verschiedene Sätze.
  - **Umfang:** mittel · **Braucht:** G8, G1 (`use`). Der Wegweiser in G7 nennt danach die Person. Schön dazu: S12 beginnt bei Ole im Dorf. Mit H2 bekommt das Paar im Kammgebirge das erste Stück Stoff, dann gelten beim Ballon die Sätze aus H2.
  - **Verträglichkeit:** Die alten Schrittkennungen bleiben. Eine Welt auf `start` oder später überspringt `auftakt`. Wer im Kapitel vor `frei` steht, bekommt `heimkehr`. Abgeschlossene Kapitel bleiben abgeschlossen. Protokoll steigt gemeinsam mit G2.
  - **Hinweis aus k21:** `fallbackAnchors` läuft ab Inhaltsstand 3 nicht mehr, wenn gespeicherte Anker da sind. Die Anker `lindhain/work.*` liegen in der Musterwelt `tal-weit-1.1` alle zwölf im gespeicherten Dorf, dort ist nichts zu ergänzen. G5 und G6 ändern ebenfalls Kapitelfolge und `nextRecord`, G15 berührt dieselbe Ankerstelle.

- [x] <a id="g5"></a>**G5 · Ein Kapitel führt durch Gegend, Hof und Dorf und braucht die neue Gabe** · 01.01.2027 · d2b97444
  - **Behebt:** [GES-02](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-02--die-geschichte-ist-in-etwa-einer-stunde-vorbei-und-erzählt-fast-nichts), [SP1-14](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-14--vier-kapitel-in-anderthalb-spieltagen-die-geschichte-ist-nach-zwanzig-minuten-fast-vorbei) (hoch)
  - **Lösung:** Zu Auftakt und Heimkehr aus G4 kommt je Kapitel ein Schritt `probe`, der die neue Gabe am Hof einsetzt, und einmal eine Nacht. Er steht zwischen `gabe` und `heimkehr` und nutzt die Bedingung `did` aus G4.

    | Kapitel | `probe` | Bedingung |
    | --- | --- | --- |
    | altwald | „Zieht am Hof mit dem Formstab einen Boden, auf dem zwei Stühle Platz haben.“ | `did: 'form.place'` |
    | spiegelsee | „Legt mit der Wasserform eine Quelle so nah ans Beet, dass ihr nie mehr zum Bach laufen müsst.“ | `did: 'gift.water'` |
    | kammgebirge | „Hebt mit dem Steinruf am Hof eine Stufe, von der ihr abends ins Tal schauen könnt.“ | `did: 'gift.stone'` |
    | daemmermoor | „Pflanzt eine Lichtsaat dorthin, wo ihr nachts nach Hause kommt.“ Danach `nacht`: „Die Lichtsaat braucht eine Nacht. Schlaft euch aus und seht am Morgen nach ihr.“ | `did: 'gift.light'`, dann neue Bedingung `newDay` |

    - **Ein Wunsch, keine Übung** (Rat der Spaß-Prüfung). Die Bedingung bleibt so einfach wie vorher: Jede Anwendung zählt, der Boden muss nicht zwei Stühle groß sein. Der Satz gibt nur einen Grund.
    - **Jede Gabe wird einmal erklärt.** S01 zeigt den Namen, die Karte aus G7 die Bedienung, `probe` den Wunsch. Die Sofortmeldung aus G7 entfällt, sobald S01 läuft.
    - `newDay`: `nextRecord` schreibt beim Betreten eines solchen Schritts den Spieltag als `day` in den Kapitelstand. Erfüllt, sobald ein späterer Tag läuft. Geprüft wird wie überall bei der nächsten angenommenen Aktion.
    - Beide Bedingungen brauchen keine Zustimmung. Eine führt aus, der Schritt gilt für beide.
    - Zusammen mit G2 hat jedes Kapitel damit acht bis neun Schritte statt fünf bis sechs, an drei Orten statt an einem.
    - Der Umfang des erzählten Texts kommt aus den Szenen (S08 bis S25), den Sätzen in G3 und G4 und dem Dorf in G8.
  - **Dateien:** `sim/story.js`, `content/chapters/{altwald,spiegelsee,kammgebirge,daemmermoor}.js`
  - **Fertig, wenn:** Der Node-Durchlauf zeigt, dass kein Kapitel mehr ohne Hof und Dorf endet und das Finale frühestens am zweiten Spieltag beginnt. `7q` spielt die neuen Schritte mit.
  - **Umfang:** mittel · **Braucht:** G4
  - **Verträglichkeit:** wie G4. Eine Gabe, die schon benutzt wurde, muss in laufenden Kapiteln einmal erneut benutzt werden.
  - **Hinweis aus k21:** G4 und G6 ändern ebenfalls Kapitelfolge und `nextRecord`.
  - **Entscheidung:** Soll die Geschichte länger dauern?
    1. **Ja, über Hof, Dorf und eine Nacht (empfohlen).** Die Spaß-Prüfung stimmt nur zu, wenn `probe` ein Wunsch ist und sechs Nebengeschichten ins erste Jahr rücken ([G22](#g22)), sonst wird es nur länger. Beides ist übernommen. Alltag und Geschichte greifen ineinander, und jede Gabe wird sofort ausprobiert. Niemand wird durch Wartezeit gebremst, außer in der einen Nacht.
    2. Nur Auftakt und Heimkehr aus G4. Weniger Schritte, die Geschichte bleibt an einem langen Abend spielbar.
    3. Kapitel an Jahreszeiten binden. Das streckt am meisten, widerspricht aber der früheren Entscheidung „Nichts drängt, nichts läuft ab“.

- [x] <a id="g22"></a>**G22 · Sechs Nebengeschichten beginnen schon im ersten Jahr, je nach Kapitel, die anderen sechs verteilen sich nach dem Abspann** · 01.01.2027 · 252c286d
  - **Behebt:** [SP2-02](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-02--das-beste-kommt-erst-nach-dem-abspann-und-ist-nach-neun-tagen-vorbei), [SP2-25](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-25--belohnungen-die-niemand-mehr-braucht) (hoch)
  - **Lösung:** Laut Spaß-Prüfung die Änderung mit dem größten Gewinn. `villageSideStory` sperrt heute alles bis zum Finale (`sim/village.js:293`). Künftig hat jede Geschichte ein Feld `opens`. Schritte, Kennungen und Ruf-Schwellen bleiben.

    | Geschichte | beginnt | Vorhandener Satz, der sich ändert |
    | --- | --- | --- |
    | Pim, „Glimmer Zwei“ | nach dem Prolog | „Ich habe euren Ballon fallen sehen, von ganz oben! Nehmt ihr mich mal mit, wenn er wieder fliegt? Nicht heute. Aber irgendwann?“ |
    | Jorin, „Linden am Hofweg“ | nach dem Altwald | keiner bei der Eröffnung, der Ort wird zur Wahl (siehe unten) |
    | Ole, „Ein Licht am Steg“ | nach dem Spiegelsee | „Seit ihr am See wart, läutet die Glocke nur noch bei Nebel. Als wollte sie mir den Heimweg zeigen.“ |
    | Brannik, „Eine Klinge, die leuchtet“ | nach dem Kammgebirge | „Seit der Steinwächter ruht, singt das Glimmererz anders. Ich höre es schon, wenn ihr es in der Tasche tragt.“ |
    | Rosweth, „Mutige Ringelblumen“ | nach dem Dämmermoor | Antwort: „Vielleicht hat eure Lichtsaat sich ausgesät. Mit Grassoden von eurem Hof wachsen sie bestimmt besser.“ |
    | Mira, „Schrift im Licht“ | nach dem Dämmermoor | „Seit die Wächterin heimgefunden hat, glimmen die Kratzer auf den Former-Steinen. Es sind keine Kratzer. Es ist Schrift.“ |
    | Hedda, Gerda | mit dem Abspann | keiner |
    | Lotte · Anselm · Selma · Fabius | 5 · 10 · 15 · 20 Tage danach | keiner |

    - **An den Voraussetzungen geprüft.** Alle Bitten sind vor dem Finale erfüllbar: Wolle, Zaun, Glas, ein Stück Glimmererz und zwei Eisenbarren, Gras, Stoff. „Danach“ heißt: Das Kapitel steht auf `frei`, der Dank aus G4 ist also gesagt, bevor die nächste Bitte kommt. Die sechs späteren Texte sprechen vom Leuchten und bleiben deshalb, wo sie sind.
    - **Miras Stoff** steht in Konkurrenz zum Ballon. Solange der Schritt `ballon` offen ist, sagt sie bei ihrer Bitte dazu: „Erst euer Ballon, dann meine Zettel. Die warten schon länger als ihr alt seid.“ Abgeben geht trotzdem.
    - **Genug Ruf für alle, die der Geschichte folgen.** Ein solches Paar hat oft Ruf 0 und fände nur „Ab gemeinsamem Ruf 3“. Deshalb gibt jede `heimkehr` aus G4 +3 Ruf bei der Person, die dankt. Mit dem Gespräch zum Auftakt reicht das für Jorin, Ole, Brannik und Mira. Pim (Ruf 3) und Rosweth (Ruf 4) wollen vorher besucht werden, ihr erster Auftrag allein genügt dafür. Der Abspann hebt den Ruf bei allen zwölf auf mindestens 4.
    - **Eine Wahl mit Folgen.** Jorin bekommt einen dritten Schritt der neuen Art `choose`: „Wohin mit den Linden? An euren Hofweg oder an den Weg im Dorf? Einigt euch, ich grabe nur einmal.“ Jede wählt, erst dieselbe Antwort zählt, wie bei den Wächtern. Danach steht dort wirklich etwas (G14), und sein Schlusssatz passt dazu. Hof: „Ich gehe den Hofweg jetzt jede Woche ab. Bisher hat keine Linde ein Blatt verloren.“ Dorf: „Pim misst die Linden jeden Morgen. Er sagt, sie wachsen. Ich sage, er wächst.“
    - **Ankündigung.** Öffnet sich eine Geschichte, steht am nächsten Morgen auf der Karte: „Jorin hat etwas mit euch vor.“ (`notes`, H19) Die Dorfseite zeigt Geschichten ab der ersten offenen, bei gesperrten „nach dem Spiegelsee“, „in 3 Tagen“ oder „noch 2 Herzen“. „Geschichten: 3 von 12 erzählt“ steht dort schon vor dem Finale.
    - **Lohn, den es sonst nicht gibt.** Glimmerhacke und Glimmerkanne bleiben bei Brannik und Rosweth, sind aber vorher nirgends zu bekommen (H5). Fabius gibt statt Tomatensaat die Kleiderfarbe „Abendrot“ (`item.wear.abendrot`, neue Farbe 16 für Ober- und Unterteil): „Mit der Laterne finde ich den Pass auch bei Regen. Dafür bekommt ihr Abendrot, eine Farbe, die es nur jenseits der Berge gibt.“
    - **„Ein Jahr danach“:** Weil Geschichten schon vorher zählen, wäre der Schritt `jahr` sofort vorbei. Seine Bedingung wird `did: 'village.talk'` (G4), sein Text passt. `geschichten` verlangt weiter alle zwölf.
    - Den Tag des Abspanns merkt sich `villagePace.main = { day }`.
  - **Dateien:** `content/people/folgejahr.js`, `sim/village.js:290-312` und `:397-428`, `content/chapters/folgejahr.js`, `content/looks.js` (Farbe), `play.js:116` (Sammlung `villagePace`), `ui/village.js` (Wahl), `ui/journal.js:720-742`
  - **Fertig, wenn:** Reine Prüfung für jede Zeile der Tabelle, vorher und nachher. Ein Durchlauf, der nur der Geschichte folgt, findet ab dem Altwald nach jedem Kapitel eine offene Nebengeschichte und nach dem Abspann keine mit fehlendem Ruf. Vor dem Finale spricht keine Figur vom leuchtenden Baum. Die letzte Geschichte öffnet frühestens 20 Tage nach dem Abspann. Anzupassen sind `6d`, `6p`, `6i-store`, `7n`, `7t` und die Browserläufe `6d`, `6i`, `7q`.
  - **Umfang:** mittel · **Braucht:** G4 (`did`, `heimkehr`), G8, G12, G14, H5, H19
  - **Verträglichkeit:** Neue Sammlung, Schrittart und Farbe, Protokoll gemeinsam. Welten mit beendetem Finale ohne `villagePace` behalten alle Geschichten offen. Eine begonnene Geschichte schließt sich nie wieder. Hat Jorins Geschichte ihren alten Schluss erreicht, gilt sie als erzählt, die Wahl entfällt. Von den Szenen S30 bis S41 spielen sechs künftig vor dem Finale: S31, S33, S34, S35, S36 und S39. Das vor ihrem Bau weitergeben.
  - **Hinweis aus k21:** Der Schritt `jahr` bekommt eine andere Bedingung, als gespeicherte Stände erwarten: Welten, die gerade auf `jahr` stehen oder ihn in `done` tragen, eigens prüfen.
  - **Entscheidung:** Wann kommen die Nebengeschichten?
    1. **Sechs im ersten Jahr nach den Kapiteln, sechs nach dem Abspann, verteilt (empfohlen, ebenso die Spaß-Prüfung).** Nach jedem Kapitel wartet etwas Warmes im Dorf, und nach dem Finale bleibt drei Wochen lang etwas Neues. Dringend, falls Entscheidung 4 die Kapitel verlängert.
    2. Alle zwölf nach dem Abspann, aber verteilt. Weniger Textarbeit, das erste Jahr bleibt still.
    3. So lassen. Wer das Finale früh schafft, bekommt alles auf einmal.

- [x] <a id="g6"></a>**G6 · Der Prolog zeigt, was er erzählt: Absturz, erstes Beet, erste Nacht** · 01.01.2027 · 210466cb
  - **Behebt:** [SP1-05](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-05--der-prolog-wird-weggeklickt-nicht-erlebt), [GES-14](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-14--der-prolog-erzählt-ereignisse-die-nicht-stattfinden), [GESCH-20](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-20--in-der-ersten-nacht-findet-morgens-um-sechs-statt), [SP2-16](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-16--der-prolog-erzählt-was-man-nicht-sieht) (hoch)
  - **Lösung:** S04 (Absturz), S05 (Hedda), S06 (Stein) und S07 (Lindhain) tragen die Bilder. Es bleiben drei Lücken: S06 spielt nachts, der Schritt ist aber morgens um sechs fertig. Das Beet zählt nicht. Nach S04 steht kein Ballon da.
    - **Neue Reihenfolge:** `bruchlandung` → `saat` (neu) → `ankunft` → `glimmerfaden` → `frei`. Der Faden wird erst ab dem Altwald gebraucht.
    - `bruchlandung`: „Euer Ballon ist bei Weidenhang abgestürzt. Trefft euch am Landeplatz und seht nach, was noch heil ist.“
    - `saat` (`did: 'farm.sow'`): „Hedda überlässt euch den alten Hof. Sät eure ersten Möhren auf dem Beet am Haus.“
    - `ankunft`: „Geht nach Lindhain und helft Hedda bei ihrem Auftrag. Trefft euch danach auf dem Marktplatz.“
    - `glimmerfaden`, neue Bedingung `evening` (Spieluhr ab 18 Uhr), Marke Hofweg: „Euer Glimmstein flackert, seit ihr gelandet seid. Trefft euch am Hofweg, sobald es dunkel wird (ab 18 Uhr).“ Wer früher kommt, liest: „Noch ist es hell. Ab 18 Uhr geht es hier weiter.“
    - **Ballonwrack:** das Ballonmodell aus A6, zerknüllt und schief neben `weidenhang/spawn.1`, als reine Darstellung über `props`. Es steht, bis `saat` erledigt ist, danach haben die Dorfleute es auf die Wiese gezogen (Satz von Hedda in S05). Damit stimmt auch, dass dort von Anfang an der kaputte Ballon steht.
    - **Finaltext** passend dazu (`finale.start`): „Euer Ballon wartet auf der Wiese hinter dem Hof. Trefft euch am Story-Stein daneben.“
  - **Dateien:** `content/chapters/prolog.js`, `content/chapters/finale.js:36`, `sim/story.js` (`holds`, `nextRecord`), `save/migrations.js`, `play.js` (props)
  - **Fertig, wenn:** Eine neue Welt lässt den Faden nicht vor 18 Uhr zu, S06 startet bei echter Dunkelheit. Musterwelten mit jedem alten Prologstand laufen bis `frei`.
  - **Umfang:** mittel · **Braucht:** G4 (`did`), S04 bis S07, A6 für das Wrack. Text und Reihenfolge gehen ohne Szenen.
  - **Verträglichkeit:** Inhaltsstand 6. `nextRecord` überspringt Schritte, die schon in `done` stehen: Wer den Faden hat und bei `ankunft` steht, kommt danach direkt zu `frei`. Wer genau auf `glimmerfaden` steht, wird beim Heben auf `saat` gesetzt, sonst fiele Heddas Auftrag aus. `contentFor` und `placedSteps` kennen ab Stand 4 nur Stände mit neuen Gebieten, Stand 6 braucht dort einen Eintrag in `CONTENT_STEPS` ohne neue Gebiete. P2 legt ihn an, G6, G15 und P2 teilen sich diesen einen Stand. In Welten ohne Platz für die Himmelsinseln läuft dieser Teil trotzdem, siehe P2.
  - **Hinweis aus k21:** Der Schritt gehört in `save/content-6/g6.js`, der Merker ist eine Liste ([technik.md 18](technik.md#18--inhaltsstand-6-und-fassung-12-korrekturen-k21)). G4 und G5 ändern ebenfalls Kapitelfolge und `nextRecord`. Die Musterwelt `tal-frueh-1.1` steht genau auf `glimmerfaden`, mit einer schon gegebenen Zustimmung.
  - **Entscheidung:** Wann zerspringt der Stein?
    1. **Am ersten Abend (empfohlen).** So steht es im Cutscene-Plan, und der Moment bekommt Dunkelheit und Ruhe. Die Welt gibt bis dahin Hof und Dorf zu tun.
    2. Beim Absturz. S06 folgt direkt auf S04, die Reihenfolge der Schritte bleibt. Einfacher, aber drei Szenen hintereinander und kein nächtliches Bild.

- [x] <a id="h2"></a>**H2 · Das Paar weiß ab dem Kammgebirge, dass der Ballon Stoff braucht, und hat das erste Stück schon** · 01.01.2027 · a137dd2e
  - **Behebt:** [GES-04](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-04--vor-dem-finale-steht-unangekündigt-eine-hürde-aus-zwei-stoff), [SP1-19](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-19--das-finale-verlangt-zwei-stoff-und-sagt-nicht-woher), [GESCH-11](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-11--beim-ballon-reichen-zwei-stoff-nicht-wenn-jede-einen-trägt) (hoch)
  - **Lösung:**
    - **Erstes Stück geschenkt.** Neue Kapitelfolge `{ op: 'give', itemId, count }` in `sim/story.js`, gebaut wie `spend`: Die nach Kennung erste Figur bekommt die Ware über `charge(id, toBar(give(…)))`. Der Schritt `gabe` im Kammgebirge erhält sie zusätzlich zu `grant`: `{ op: 'give', itemId: 'item.cloth', count: 1 }`. Sein Text wird: „Nehmt beide den Steinruf an, er hebt und senkt Gelände. Dazu liegt ein Stück Stoff bereit: für euren Ballon.“ (108 Zeichen, erlaubt sind 120)
    - **Ankündigung im Dorf**, solange das Kammgebirge fertig und der Schritt `ballon` offen ist. Ausnahme ist Heddas Auftakt zum Finale, dort gilt ihr Satz „vorher“ aus G4. Haben beide zusammen schon zwei Stoff, entfällt Heddas Satz. Hedda: „Euer Ballon hat vier Risse. Ein Stück Stoff habt ihr, ein zweites braucht ihr noch. Fabius bringt welchen mit, am dritten, achten und zwölften Tag.“ Fabius: „Stoff für einen Ballon? Hintere Lade, 210 Münzen. Wer ein Schaf hat und einen Webstuhl, macht ihn sich selbst.“ Jorin: „Für den Korb nehmt gerade Planken. Je drei reichen.“ Hat das Paar kein Stück (ältere Welt), sagt Hedda: „Euer Ballon hat vier Risse. Zwei Stück Stoff braucht ihr dafür. Fabius bringt welchen mit, am dritten, achten und zwölften Tag.“
    - **Kapitelkarte nennt die Quelle.** Text des Schritts `ballon`: „Hülle und Korb brauchen zwei Stoff und je drei Planken. Stoff hat Fabius am 3., 8. und 12. Tag, oder ihr webt ihn.“ (114 Zeichen)
    - **Beide Taschen zählen.** `hasItem` bekommt `who: 'team'`: Summe über beide Inventare mindestens `min`. Der Schritt `ballon` benutzt es. `spend` nimmt schon heute aus beiden Beständen.
    - **Genaue Ablehnung.** Fehlt etwas, steht im Tagebuch statt der Wiederholung: „Euch fehlt noch 1 Stoff. Fabius ist wieder am 8. da.“ (nächster Tag aus `FABIUS_DAYS`, sonst „am 3. der nächsten Jahreszeit“) beziehungsweise „Jede von euch braucht drei Planken.“ in `storyReason` aus B1 (Fall `hasItem` mit `who: 'team'`, dazu `no_material` für `bridge`).
    - **Dasselbe für Aufträge und Nebengeschichten.** `village.quest.complete` und der Schritt `bring` in `village.side` nehmen zuerst aus der eigenen Tasche, den Rest von der Partnerin. Gemeinsamer Helfer `takeShared(state, actorId, itemId, count)` in `sim/village.js`, liefert beide Inventardatensätze oder `null`. Die Karten zeigen „Benötigt Planke ×6 · ihr habt zusammen 5“.
    - **Schaffbar:** Startgeld 100 und zwölf Startmöhren (240) ergeben 340 Münzen ab dem Morgen von Tag 6. Ein Stück für 210 geht damit am 8. Tag ohne weiteren Hof, zwei Stück (420) gingen erst am 12. oder mit Glimmererz.
  - **Dateien:** `sim/story.js:123-127`, `:257`, `:287`, `:371`, `:589`, `content/chapters/kammgebirge.js` (Schritt `gabe`), `content/chapters/finale.js:44-52`, `sim/village.js:383-420`, `ui/village.js:92`, `:123`, `:148-156`, `ui/hud.js` (`storyReason`)
  - **Fertig, wenn:** reine Prüfungen zeigen: Der Schritt gelingt mit 1 + 1 Stoff in getrennten Taschen, `give` läuft genau einmal, ein Auftrag über sechs Planken gelingt mit 4 + 2. `6fin.test.mjs:252` erwartet `who: 'team'`. In einem Durchlauf nennen Karte, Hedda und Ablehnung die Quelle.
  - **Umfang:** mittel · **Braucht:** B1 (`storyReason`), G4 und G8 für kapitelabhängige Dorfsätze. Ohne sie genügt eine kleine Abfrage in `villageConversation`.
  - **Verträglichkeit:** Keine Migration. Welten, die das Kammgebirge schon hinter sich haben, bekommen das geschenkte Stück nicht nachträglich, aber alle Hinweise. Protokoll steigt gemeinsam mit H1.
  - **Entscheidung:** Wie hoch soll die Hürde vor dem Finale sein? **1. Ein Stück geschenkt, eines beschaffen (empfohlen):** Der Hof wird einmal für die Geschichte gebraucht, und niemand steckt fest. 2. Beide selbst beschaffen, nur besser angekündigt: mehr Gewicht für den Hof, dafür oft Wartezeit bis zum 12. Tag. 3. Kein Stoff, nur Planken: flüssigste Geschichte, der Hof bleibt für sie ohne Bedeutung.

- [x] <a id="g2"></a>**G2 · Jede Gegend hat ein eigenes Rätsel, das nur zu zweit und mit Reden zu lösen ist** · 01.01.2027 · da4f0a05
  - **Behebt:** [GES-01](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-01--die-rätsel-sind-knöpfe-im-tagebuch-nicht-aufgaben-in-der-welt), [GESCH-07](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-07--die-rätsel-brauchen-zwei-figuren-aber-keine-zusammenarbeit) (hoch)
  - **Lösung:** Der Schrein im Altwald nutzt den Faden schon echt und bleibt. Die vier Schritte mit `agree: 'stations'` bekommen je eine eigene Art. Neues reines Modul `sim/puzzles.js`, aufgerufen aus `agree` und `advance` in `sim/story.js`. Der Zwischenstand liegt in `story[kapitel].puzzle`. `nextRecord` lässt ihn beim Weiterrücken von selbst fallen. Kennungen der Schritte und die Folgen in `then` bleiben, also öffnen sich dieselben Tore wie bisher.
    - [x] **Gemeinsame Grundlage.** Vier Blöcke hinten an die Blocktabelle, alle nicht abbaubar: `block.former_wheel` „Former-Rad“, `block.former_dark` „Dunkler Formerstein“, `block.former_light` „Leuchtender Formerstein“ (Licht 10) und `block.crown_heart` (G17). `AGREEMENTS` um `dials`, `hold`, `guide`, `together` erweitern. Neues System `createPuzzleSystem` bei der Gastgeberin, alle 10 Ticks: setzt fehlende Anzeigeblöcke in freie Zellen und prüft `hold`. Steht dort schon etwas Gebautes, bleibt es stehen. Den Stand nennt dann der Text am Rad.
    - [x] **Spiegelsee, `schleuse`: „Zwei Pegel“ (`dials`).** Jedes Rad bewegt den Pegel am *anderen* Ufer. Man dreht also blind, und die Partnerin sagt an.
      - Räder statt der Fässer bei (±7, 20, 29), Maße wie in `content/places/spiegelsee.js`.
      - Je ein Pegel aus vier Formersteinen übereinander, Ost auf (8, 20…23, 26), West auf (−8, 20…23, 26). Davor zur Seemitte eine Blende aus `block.former_stone` auf (±7, 20…23, 26).
      - Jede Drehung hebt den leuchtenden Stein um eine Stufe, nach der vierten beginnt er unten. Start: beide unten. Ziel: Ost Stufe 3, West Stufe 2. Die Zielstufe trägt außen eine Laterne als Kerbe.
      - Gelöst, wenn beide Pegel stimmen und beide an ihrem Rad stehen.
      - Text: „Jedes Rad bewegt den Pegel am anderen Ufer. Sagt euch an, wann das Licht an der Kerbe steht.“
      - Am Rad: „Dein Pegel steht auf 1 von 4, die Kerbe ist bei 3.“
    - [x] **Kammgebirge, `winde`: „Eine hält, eine geht“ (`hold`).** „Benutzen“ an der Winde hält das Gatter offen, solange die Halterin stehen bleibt (Spielraum 1 Block wie beim Faden). Die andere geht hindurch und löst das Gegengewicht *hinter* dem Gatter. Erst dann bleibt es offen.
      - Der Anker `gegengewicht` wandert von (9, 5, 16) nach (12, 5, 23) in die Halle, mit einem Rad auf (11, 5, 23). An der Winde steht ein Rad auf (18, 5, 17).
      - Beim Halten werden die `block.log`-Zellen aus `KAMMGEBIRGE_GATE` zu Luft und in `puzzle` vermerkt. Lässt die Halterin los, setzt das System sie zurück, aber nie auf eine Figur.
      - Wer in der Halle eingeschlossen ist, wartet auf neues Halten. Der Fels bleibt außerdem abbaubar, es gibt also keine Sackgasse.
      - Text: „Eine hält die Winde fest, solange die andere durchs Gatter geht und dahinter das Gegengewicht löst.“
    - [x] **Dämmermoor, `moorlichter`: „Das Irrlicht führen“ (`guide`).** Ein Irrlicht folgt nur, wenn *beide* Fäden dieselbe Stelle beleuchten. Sehen kann es immer nur eine von euch, bei jeder Station die andere.
      - Vier Stationen: über dem Torfbecken (−26, 19, 24), am Baum im Westen (−34, 22, 20), am Baum im Osten (−17, 23, 26), am Torbalken (−25, 22, 26).
      - Nach jeder angenommenen Aktion prüft `advance` mit `lightsCell`, ob zwei aktive Fäden verschiedener Figuren die Zelle beleuchten. Dann springt das Irrlicht weiter, nach der vierten Station folgt `then`.
      - `storyView` nennt die Marke nur der Sehenden. Die andere liest: „{Name} sieht das Irrlicht. Fragt euch, wo es ist, und haltet beide Fäden darauf.“
      - Text für die Sehende: „Nur du siehst das Irrlicht. Sag, wo es schwebt. Es folgt, sobald beide Fäden darauf leuchten.“
      - Kommt ohne neue Blöcke und ohne das System aus.
    - [x] **Finale, `inseln`: „Ein Akkord“ (`together`).** Beide zupfen ihre Harfe innerhalb von 30 Ticks (1,5 s). Jeder gelungene Akkord löscht eine Reihe der Sturmwand, von oben nach unten, nach dem dritten ist der Steg frei.
      - Ein einzelner Ton klingt und verhallt, er kostet nichts. Nach acht vergeblichen Versuchen wächst das Fenster auf 60 Ticks.
      - Die Zeit nimmt die Uhr der Gastgeberin beim Eintreffen. Bei mehr als etwa einer Sekunde Verzögerung wird es ohne das größere Fenster schwierig.
      - Text: „Zählt laut bis drei und spielt beide Harfen im selben Moment. Drei Akkorde vertreiben den Sturm.“
    - [x] **Abgleich mit den Szenen.** S13, S16 und S21 stehen im Cutscene-Plan nach `schleuse`, `winde` und `inseln`. Gatter und Sturmwand gehen durch die neuen Rätsel schon während des Spielens auf. Die Szenen zeigen dann den letzten Moment und das Ergebnis. Die Kamera in S16 hängt am Anker `gegengewicht`, der hier wandert. Beides vor dem Bau dieser Szenen weitergeben.
  - **Dateien:** neu `sim/puzzles.js`; `sim/story.js:73,247,679,734`, `play.js` (Systeme, Zeile 215 ff.), `content/blocks.js`, `render/atlas.js`, `content/places/spiegelsee.js:47`, `content/places/kammgebirge.js`, `content/chapters/{spiegelsee,kammgebirge,daemmermoor,finale}.js`, `ui/journal.js:475-483`
  - **Fertig, wenn:** Reine Prüfungen je Rätsel: eine Figur allein löst es nicht, zwei lösen es, falsche Reihenfolge und Weggehen schaden nicht, Gastgeberwechsel mitten im Rätsel behält den Stand. Zwei Profile spielen alle vier. Anzupassen sind `5see`, `5berg`, `5moor`, `6fin` und die Browserläufe `5i`, `6i`, `7q`. Für die Entwürfe geprüft: Am See sieht jede Station nur den eigenen Pegel. Im Moor ist jede der vier Stellen von fast jedem Standplatz mit dem Faden erreichbar.
  - **Umfang:** groß · **Braucht:** G1
  - **Verträglichkeit:** Neue Blöcke und neue Nutzdaten in `story.agree`: Protokoll steigt gemeinsam mit Stufe 3. Der Ort liegt im Code, nur sein Ursprung im Spielstand. Räder und Anker gelten deshalb sofort auch in bestehenden Welten, die Ortsgröße bleibt durch dieses Rätsel gleich. Nur W4 macht den Ort Spiegelsee höher. Offene Tore stehen als eigene Änderung im Spielstand und bleiben offen. Alte Stimmen unter `votes.stations` werden ignoriert. Die Sätze aus B1 für verlassene Stationen und die Anzeige `away` entfallen, der Stand steht am Rad. Keine Migration.
  - **Entscheidung:** Wie viele Rätsel sollen es werden?
    1. **Alle vier (empfohlen).** Jedes nutzt eine andere Art von Zusammenarbeit: ansagen, halten, zeigen, gemeinsam zählen. Erst das trennt die Kapitel spürbar voneinander.
    2. Nur Dämmermoor und Finale. Beide brauchen am wenigsten Neues, See und Gebirge bleiben „zwei Räder drehen“.
    3. Nur G1. Die Stationen sind in der Welt bedienbar, bleiben aber Knöpfe.

- [x] <a id="g3"></a>**G3 · Wer nur der Geschichte folgt, versteht Leuchtbaum, Former, Schatten und Krone** · 01.01.2027 · 0ac3962e
  - **Behebt:** [GESCH-01](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-01--die-hauptgeschichte-erzählt-ihren-eigenen-roten-faden-nicht) (hoch)
  - **Lösung:** Die Szenen tragen die Erklärung. In cutscenes.md steht bisher aber nur, was man *sieht*. Diese Sätze kommen dazu. Sie sind so verteilt, dass jede Szene genau eine neue Sache erklärt.

    | Szene | Sagt | Wortlaut |
    | --- | --- | --- |
    | S05 | Hedda | „Ihr lebt! Und euer Stein leuchtet noch. So ein Licht habe ich hier lange nicht gesehen.“ · „Früher kam es vom Leuchtbaum, durch die Wurzeln bis in jeden Keller. Jetzt wird es jedes Jahr dunkler.“ · „Der Hof Weidenhang steht leer. Bleibt, so lange ihr wollt. Euren Ballon ziehen wir auf die Wiese dahinter.“ |
    | S07 | Mira | „Die Former haben dieses Tal gebaut, Block für Block. Dann sind sie gegangen.“ · „Ihre Wächter sind geblieben. Aber seit der Baum müde wird, erkennen sie niemanden mehr.“ |
    | S06 | Erzähltext | „Der Glimmstein zerbricht. In jeder Hälfte bleibt ein Licht.“ · „Kommen sich die Hälften nah, spannt sich ein Faden.“ |
    | S10 | Wurzelwächter | „Kein Licht. Kein Weg. Wer seid ihr?“ |
    | S11 | Wurzelwächter | „Folgt den Wurzeln. Sie führen zum Baum, und seine Krone steht über den Wolken.“ |
    | S14 | Schleusenwächter | „Ohne Licht vergisst der See. Zuerst die Lieder, dann die Häuser.“ Danach seine Frage. |
    | S17 | Steinwächter | „Ich hielt den Berg zu, damit das letzte Licht nicht versiegt. Jetzt haltet ihr es.“ |
    | S18 | Wächterin | „Wo ist der Baum? Ich finde den Baum nicht.“ |
    | S19 | Wächterin | „Ich suchte das Licht im Nebel, und die Schatten gingen mit mir. Sie sind nur verirrt, so wie ich.“ · „Euer Stein war einmal das Herz der Krone. Bringt ihn heim.“ |
    | S22 | Sturmwächter | „Die Krone schläft. Allein lasse ich niemanden zu ihr.“ |
    | S23 | Sturmwächter | „Zwei. Ihr seid wirklich zwei.“ |
    | S24 | Erzähltext | „Zwei Hälften, ein Stein. Das Herz der Krone schlägt wieder.“ |

    - **Erzähltext im Szenenformat:** Das geht schon. Im Rohbau auf `glimmer/cutscenes` ist ein Abschnitt mit `text` ohne `say` ein Text ohne Porträt und Stimme.
    - **Jetzt weitergeben:** Die Szenen entstehen gerade. Die Tabelle gehört in die Aufträge der Szenenstufen, bevor diese geschrieben sind. Sonst müssen Texte und Zeiten zweimal gemacht werden.
    - **Bis die Szenen stehen:** Dieselben Tatsachen stehen im „Verlauf“ (G18) und auf der Abschlusskarte (G7).
    - **Inschriften im Hauptweg:** Fünf der 14 Inschriften gelten mit dem Kapitel als gelesen, auch ohne Fund in der Wildnis: 03 „Der Leuchtbaum“ (Altwald), 07 „Der See“ (Spiegelsee), 08 „Die Tiefe“ (Kammgebirge), 10 „Nebel“ (Dämmermoor), 14 „Die Krone“ (Finale, `inseln`). Eine Tabelle `LORE_BY_CHAPTER` in `content/lore.js` nennt Kapitel und Schritt. `journalLore` und `loreJournal` rechnen sie aus `story[…].done` dazu, es entsteht kein Datensatz. Die Seite „Inschriften“ erscheint damit auch in Welten ohne Wildnis (`play.js:465`).
  - **Dateien:** `content/scenes/*.js` (neu mit cutscenes.md), `content/lore.js`, `ui/journal.js:217`, `sim/wild.js:119`, `play.js:465`
  - **Fertig, wenn:** Eine Textprüfung findet „Leuchtbaum“, „Former“ und „Krone“ im Hauptweg vor dem Schritt, der sie voraussetzt. Nach dem Dämmermoor sind ohne einen Fund in der Wildnis vier Inschriften lesbar.
  - **Umfang:** mittel · **Braucht:** A1, A5, S05 bis S24 für die Szenen. Der Inschriftenteil braucht nichts.

- [x] <a id="w3"></a>**W3 · In jeder Welt lassen sich alle 14 Inschriften finden, und zwar in der richtigen Reihenfolge** · 01.01.2027 · 4080770e
  - **Behebt:** [WELT-02](berichte/review/2026-12-22/welt/BERICHT.md#welt-02--die-14-inschriften-lassen-sich-in-keiner-welt-vollständig-finden) (hoch)
  - **Lösung:** Fünf Inschriften (03, 07, 08, 10, 14) kommen nach G3 mit den Kapiteln. Für die übrigen neun stehen elf feste Steine in den Gebieten, dazu die Ruinen.
    - **Warum trotzdem.** Die Spaß-Prüfung merkt an, dass niemand eine Inschrift vermisst hat. Der Eintrag bleibt, weil das Tagebuch heute in jeder Welt Lücken zeigt, die sich nie schließen lassen, und weil G3 fünf der Inschriften in die Kapitel holt. Er darf der letzte der Stufe sein.
    - [x] **Steine setzen.** Je `block.former_stone` und darauf `block.inscription`. Weltkoordinaten der Standardwelt, in den Ortsdateien relativ zum Ursprung eintragen:

      | Ort | Fuß des Steins |
      |---|---|
      | Spiegelsee | (−10, 20, 57) · (10, 20, 57) |
      | Kammgebirge | (20, 20, 38) · (33, 13, 57) |
      | Dämmermoor | (−31, 20, 29) · (−20, 20, 33) · (−35, 20, 25) |
      | Himmelsinseln | (22, 20, −25) im Tal · (41, 46, −40) · (49, 47, −34) · (60, 53, −52) |

      Die Plätze sind in 60 Welten frei und versperren keinen Weg (`korrekturen/proben/probe-welt/steine.mjs`). Spiegelsee und Kammgebirge liegen im Tal 16 Blöcke weiter südlich als in ihrer Datei (`southOfFarm`, `content/catalog.js`).
    - [x] **Lesereihenfolge.** Neue Funktion `stoneLore(state, pos)` in `sim/wild.js`, benutzt von `lore.read` und `wildUse`: Gehört der Stein schon zu einem Eintrag (`lore[id].pos`), zeigt er diesen. Ist er ein alter Eintrag ohne `pos` und `loreAt` nennt ihn, ebenso. Sonst zeigt er die **nächste ungelesene** der neun Inschriften. Sind alle gelesen, zeigt er die aus `loreAt`. `lore.read` speichert `{ by, tick, pos }`. So erzählt sich die Vorgeschichte in Reihenfolge, egal welcher Stein zuerst kommt.
    - [x] **Meldung.** `play.js:653` liest den Text nach dem Lesen aus dem Eintrag mit dieser Stelle, nicht neu aus `loreAt`.
    - [x] **Tagebuch.** „In Ruinen erzählen alte Steine …“ wird „An alten Orten und in Ruinen erzählen Steine, wie das Tal entstand.“ Zu Lücken steht: „Noch nicht gefunden. Es gibt Steine am See, im Berg, im Moor und über den Wolken.“
  - **Dateien:** `content/places/{spiegelsee,kammgebirge,daemmermoor,himmelsinseln}.js`, `sim/wild.js:56-119`, `play.js:465,653,719`, `ui/journal.js:742-755`
  - **Fertig, wenn:** Reine Prüfung über 100 Startwerte und beide Generatoren: Alle neun sind lesbar, auch wenn zwei Steine verbaut sind und keine Ruine besucht wurde. Alte Einträge ohne `pos` bleiben gelesen. Alle Ortsanker bleiben erreichbar. `7w.test.mjs:367-377` erwartet heute einen Eintrag ohne `pos` und wird angepasst.
  - **Umfang:** mittel · **Braucht:** G3 (Kapitel-Inschriften, `LORE_BY_CHAPTER`). Ohne G3 zählen alle 14 zur Lesereihenfolge, dann sind drei Steine mehr nötig.
  - **Verträglichkeit:** Kein neuer Generator nötig. Die vier Orte kommen aus dem Code, die Steine erscheinen deshalb auch in bestehenden Welten, sogar in solchen ohne Wildnis. Hat dort jemand gebaut, bleibt der eigene Block stehen. Dafür gibt es zwei Steine Reserve. Protokoll 9 → 10, gemeinsam.

- [x] <a id="g9"></a>**G9 · Ballonfahrt und Lichtstrom sind zu sehen, bevor der Abspann kommt** · 01.01.2027 · 69ae524b
  - **Behebt:** [SP1-22](berichte/review/2026-12-22/spiel-1/BERICHT.md#sp1-22--ballonfahrt-und-lichtstrom-die-beiden-höhepunkte-des-finales-sieht-man-nicht), [SP2-06](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-06--ballonfahrt-und-lichtstrom-die-versprochenen-höhepunkte-sind-nicht-zu-sehen) (hoch)
  - **Lösung:** S20 zeigt die Fahrt mit Blick nach unten, S25 den Lichtstrom. Diese Lücken bleiben:
    - **Abspann erst nach dem Bild.** `credits.offer` (`play.js:1346`) wartet, bis keine Szene mehr läuft. S25 steht in cutscenes.md „nach `gabe`, vor dem Abspann“, das passt dann. Bis es S25 gibt: Der Abspann öffnet sich erst, wenn jemand am Herz „Benutzen“ drückt („Zusehen · Herz der Krone“) oder nach 12 Sekunden Ruhe.
    - **Kürzere Schritttexte,** weil sie jetzt wirklich zu lesen sind. `abspann`: „Seht hinunter ins Tal. Das Licht läuft durch die Wurzeln nach Hause.“
    - **Klares Wetter im Finale.** Nur im Bild: Steht die eigene Figur über den Wolken (Ort `himmelsinseln`, Höhe ab 40), zeichnet `play.js:1371` Sonne statt Regen, Schnee oder Gewitter. Ab `vereint` bis zum Ende des Spieltags gilt das überall. Regeln und Felder bleiben beim echten Wetter.
    - **Spätere Fahrten** (`story.travel`) und die erste bis S20: Schwarzblende 0,5 s zu, versetzen, 0,5 s auf, mit dem Ortsnamen. Auslöser ist `travelJumps`, das den Sprung schon erkennt.
    - **Freie Sicht.** Springt die eigene Figur durch eine Ballonfahrt, schließen sich vorher Tagebuch und Tafeln (`closeViews()`), auf beiden Geräten. Dasselbe gilt beim Betreten des Schritts `abspann`.
    - **Das Dorf feiert sichtbar.** Am Tag von `abspann` und an den zwei Tagen danach hängen in Lindhain Laternen und Wimpel, mit demselben Baustein wie der Festschmuck aus G15 und nur im Bild. Den Tag merkt sich `villagePace.main` aus G22.
  - **Dateien:** `play.js:1346`, `play.js:1371`, `content/chapters/finale.js:111`, `ui/hud.js` (Blende)
  - **Fertig, wenn:** Bild aus dem Browser: goldene Krone und klarer Himmel vor dem Abspann, auch an einem Regentag. Fahrt mit Blende auf beiden Geräten, auch wenn vorher das Tagebuch offen war. Bild vom geschmückten Dorf am Tag danach.
  - **Umfang:** mittel · **Braucht:** S20, S25 für das ganze Bild. Blende und Wetter gehen vorher, die Blende aus A4 löst die einfache dann ab. B21 ändert ebenfalls den Abspann. Der Schmuck braucht G15 und den Tag aus G22.

- [x] <a id="g11"></a>**G11 · Das nächste Fest kennt man rechtzeitig** · 31.12.2026 · 783a58a8
  - **Behebt:** [GESCH-12](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-12--die-festtermine-erfährt-man-nirgends) (mittel)
  - **Lösung:** Reine Funktion `nextFestival(day, records)` in `sim/village.js` → `{ name, day, inDays, from, to }`. Die Uhrzeiten stehen mit G21 je Fest in `FESTIVALS`: 11 bis 17 Uhr, der Lichterabend 17 bis 22 Uhr. Alle Texte unten setzen sie ein.
    - **Morgenkarte:** zwei Tage vorher „Übermorgen ist {Blütenfest}, 11 bis 17 Uhr auf dem Marktplatz.“ Am Festtag: „Heute ist {Blütenfest}! Ab 11 Uhr auf dem Marktplatz in Lindhain.“ Beides kommt in die Liste `notes`, die [H19](#h19) für die Morgenkarte anlegt.
    - **Dorfseite im Tagebuch,** ganz oben: „Nächstes Fest: Blütenfest am 12. Frühling, in 5 Tagen, 11 bis 17 Uhr auf dem Marktplatz.“ Darunter: „Fabius kommt am 3., 8. und 12. Tag jeder Jahreszeit.“
    - **Hedda** sagt an den zwei Tagen davor statt ihres Alltagssatzes: „Übermorgen um elf auf dem Platz. Wer nichts mitbringt, bringt Hunger mit.“ und „Morgen ist es so weit. Ich habe die Leiter schon bereitgestellt.“
  - **Dateien:** `sim/village.js:50`, `play.js:577-590`, `ui/hud.js` (`openSummary`), `ui/journal.js:720`
  - **Fertig, wenn:** Reine Prüfung über ein ganzes Jahr mit 10, 14 und 20 Minuten Tageslänge. Beide Geräte zeigen den Hinweis.
  - **Umfang:** klein · **Braucht:** H19. Heddas Sätze brauchen die Auswahlregel aus G8.

- [x] <a id="g18"></a>**G18 · Der Verlauf erzählt nach, was ihr erlebt habt** · 01.01.2027 · 69a1fa06
  - **Behebt:** [GESCH-21](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-21--verlauf-zeigt-alte-anweisungen-statt-einer-nacherzählung) (niedrig)
  - **Lösung:** Neues Schrittfeld `memory` (höchstens 200 Zeichen, von `validateChapter` geprüft). `historyCard` zeigt `memory`, ohne Angabe wie bisher den Text. Schritte ohne eigenen Moment (`gabe`, `probe`, `nacht`, `frei`) lassen es leer und werden im Verlauf ausgeblendet, wenn `memory: null` gesetzt ist. Der letzte Schritt bleibt als Abschluss sichtbar.
    - **prolog** · bruchlandung: „Euer Ballon stürzte bei Weidenhang ab. Hedda erzählte vom Leuchtbaum, dessen Licht seit Jahren schwächer wird.“ · saat: „Hedda überließ euch den alten Hof, und ihr habt die ersten Möhren gesät.“ · ankunft: „In Lindhain habt ihr Hedda geholfen. Mira erzählte von den Formern, die das Tal gebaut haben.“ · glimmerfaden: „In der ersten Nacht zerbrach der Glimmstein. Zwischen seinen Hälften spannte sich ein Faden aus Licht.“
    - **altwald** · auftakt: „Jorin vermisste die Vögel im Altwald.“ · start: „Ihr seid der Stille in den Wald gefolgt.“ · bruecke: „Mit zehn Planken wurde die alte Brücke wieder begehbar.“ · schrein: „Eine hielt den Faden, und der Schrein der Former öffnete sich.“ · waechter: „Der Wurzelwächter erkannte euch nicht. Als das Licht wieder floss, wurde er ruhig.“ · heimkehr: „Am nächsten Morgen weckte Jorin eine Amsel.“
    - **spiegelsee** · auftakt: „Ole hatte unter dem See Glocken gehört.“ · start: „Sein Steg führte euch über ein versunkenes Dorf.“ · schleuse: „Jede drehte für die andere, bis beide Pegel stimmten.“ · waechter: „Der Schleusenwächter fragte, wie man ein Dorf vor dem Wasser schützt. Eure Antwort war gut.“ · heimkehr: „Seitdem klingt die Glocke für Ole wie ein Gruß.“
    - **kammgebirge** · auftakt: „Branniks Feuer war blass geworden, ihm fehlte Glimmererz.“ · start: „Ihr seid in die Tiefmine hinabgestiegen.“ · erzader: „Am Fuß der Treppe glitzerte die Ader.“ · winde: „Eine hielt die Winde, die andere ging durchs Gatter.“ · waechter: „Dem Steinwächter lag ein Fels auf dem Herzen. Ihr habt ihn davon befreit.“ · heimkehr: „In Branniks Esse brennt die Flamme wieder weiß.“
    - **daemmermoor** · auftakt: „Mira fand den Namen einer Wächterin, die in den Nebel ging.“ · start: „Im Moor rief eine Stimme nach dem Baum.“ · moorlichter: „Mit beiden Fäden habt ihr ein Irrlicht bis zum Tor geführt.“ · waechterin: „Die Wächterin fand heim. Die Schatten waren nur mit ihr verirrt.“ · heimkehr: „Mira hat in ihrer Abschrift einen Satz ergänzt: Sie kam zurück.“
    - **finale** · auftakt: „Hedda zeigte euch den Ballon auf der Wiese.“ · start: „Vier Risse und ein kaputter Korb, aber er stand noch.“ · ballon: „Mit Stoff und Planken wurde er wieder heil.“ · aufstieg: „Ihr seid durch die Wolken gestiegen.“ · inseln: „Drei Akkorde auf zwei Harfen vertrieben den Sturm vom Steg.“ · krone: „Der Sturmwächter ließ niemanden allein zur Krone. Ihr wart zu zweit.“ · vereint: „Die Hälften wurden wieder ein Stein, und die Krone begann zu leuchten.“ · abspann: „Das Licht lief durch die Wurzeln ins ganze Tal.“
    - **folgejahr** · jahr: „Lindhain feierte euch, und die Ersten kamen mit einer Bitte.“ · geschichten: „Zwölf Geschichten, zwölf Bitten, und ihr wart bei jeder dabei.“
  - **Dateien:** `sim/story.js` (`STEP_FIELDS`, `checkText`), `ui/journal.js:195-205`, `ui/journal.js:369-377`, `content/chapters/*.js`
  - **Fertig, wenn:** Kein Text im Verlauf steht im Imperativ. Reine Prüfung: Jeder Schritt hat `memory` oder ausdrücklich `null`.
  - **Umfang:** klein · **Braucht:** nichts. Sätze zu neuen Schritten kommen mit G4 bis G6. Mit A5 stehen die Szenen auf einer eigenen Seite daneben.

- [x] <a id="g19"></a>**G19 · Feste klingen ab dem zweiten Jahr nicht mehr wie das erste** · 31.12.2026 · d9d9a1ce
  - **Behebt:** [GESCH-23](berichte/review/2026-12-22/geschichte/BERICHT.md#gesch-23--jahresfeste-sprechen-jedes-jahr-vom-ersten-jahr) (niedrig)
  - **Lösung:** `FESTIVALS_AFTER` bekommt je Fest `again: { description, lines }`. `village.festival` schreibt in `villageFestival[id]` zusätzlich `first`, das Jahr des ersten Fests nach dem Finale. `villageFestival()` und `village.talk` nehmen `again`, sobald das laufende Jahr größer als `first` ist. Fehlt ein Satz, gilt der bisherige. Nur diese Sätze sind an das erste Jahr gebunden:
    - Frühling, Beschreibung: „Die Blüten am Brunnen leuchten von selbst. Lindhain feiert den Frühling, wie es sich gehört: zu laut.“
    - Frühling, Mira: „Das Zeichen am Brunnenrand ist noch da. Inzwischen kann ich es lesen: Es heißt ‚wieder‘.“
    - Frühling, Pim: „Ich habe die Inseln dieses Jahr schon dreimal erklärt. Sie schaukeln nicht. Leider.“
    - Sommer, Beschreibung: „Die Tafel reicht über den ganzen Platz. Wer keinen Stuhl findet, bringt einen mit.“
    - Sommer, Selma: „Ich habe die Tafel wieder vermessen. Zwölf Schritte. Pim behauptet, es seien zwanzig.“
    - Sommer, Jorin: „Unter den Linden ist es kühl. Ich habe den Platz im Schatten schon am Morgen reserviert.“
    - Sommer, Brannik: „Die Esse bleibt heute wieder kalt. Das ist jetzt Brauch.“
    - Herbst, Beschreibung: „Die Körbe sind voll. Wir teilen die Ernte und trocknen Saat für das nächste Jahr.“
    - Winter, Pim: „Meine Laterne ist noch größer als letztes Mal! {@, deine|Eure} leuchtet immer noch heller.“
  - **Dateien:** `content/people/folgejahr.js:184-235`, `sim/village.js:64-74`, `sim/village.js:363`, `sim/village.js:446`
  - **Fertig, wenn:** Reine Prüfung: im ersten Folgejahr die alten Sätze, auch nach dem Mitfeiern am selben Tag, im zweiten die neuen. S26 bis S29 spielen nur einmal und bleiben unberührt.
  - **Umfang:** klein · **Braucht:** nichts
  - **Verträglichkeit:** Welten ohne `first`: Ist der Festvermerk in `folgejahr.done` gesetzt, gilt das gespeicherte `year` als erstes Jahr.

- [x] <a id="g21"></a>**G21 · Jedes Fest hat etwas, das ihr zusammen tut, und der Lichterabend findet im Dunkeln statt** · 01.01.2027 · 0125da56
  - **Behebt:** [SP2-01](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-01--feste-kommen-ohne-ankündigung-und-bestehen-aus-einem-knopf) (hoch)
  - **Lösung:** Termin und Ankündigung kommen aus G11, der Schmuck aus G15, die Sätze der Folgejahre aus G19. Hier entsteht das Fest selbst.
    - [x] **Uhrzeit je Fest.** `FESTIVALS` bekommt `from` und `to`: 11 bis 17 Uhr, Lichterabend **17 bis 22 Uhr**. `FEST_FROM` und `FEST_TO` in `sim/village.js` entfallen, auch die Tageswege (`:191`, `:268`) lesen die neuen Felder. Alle zwölf bleiben am Lichterabend bis 22 Uhr auf dem Platz.
    - [x] **Mitmachen, jede für sich.** `village.festival` nimmt `{ itemId? }` und merkt sich `villageFestival[id].by[actorId] = itemId`. Beim ersten Beitrag gibt es wie bisher +1 Ruf bei allen. Machen beide mit, folgt der gemeinsame Moment. Fehlt die andere, wartet das Fest bis zum Schluss, und sie bekommt die Meldung aus B25. Macht nur eine mit, zählt das Fest trotzdem.

      | Fest | Beitrag | Gemeinsamer Moment |
      | --- | --- | --- |
      | Blütenfest | eine Blume aus Beet oder Wiese an den Brunnen stecken | Beide Blüten leuchten auf, Blütenblätter wirbeln über den Platz |
      | Sommertafel | ein Gericht auf den Tisch stellen | Jede isst, was die andere mitgebracht hat, mit Energie und Stärke dieses Gerichts |
      | Erntefest | drei Ernten in den Korb legen | Hedda zählt die Sorten: „Fünf Sorten in zwei Körben! Das schreibe ich auf.“ Danach tanzen alle zehn Sekunden |
      | Lichterabend | eine Laterne aufhängen | Eine hält den Faden auf die große Laterne am Brunnen. Alle Lichter gehen nacheinander an |

    - [x] **Niemand steht mit leeren Händen da.** Wer nichts Passendes hat, bekommt es geschenkt: Rosweth eine Blume, Gerda eine Schale Suppe, Jorin drei Äpfel, Brannik eine Laterne. Die Leihgabe gilt nur für den Beitrag und kommt nicht ins Inventar.
    - [x] **Andenken.** Der gemeinsame Moment gibt vor dem Finale jeder ein Stück für den Hof, in der Reihenfolge Frühling bis Winter: ein Gemälde, zwei Heuballen, zwei Kürbisse, zwei Laternen. Nach dem Finale bleibt die vorhandene Gabe, sie ist jetzt an den gemeinsamen Moment gebunden. Fehlt die andere bis zum Schluss, bekommt sie jede trotzdem am nächsten Morgen.
    - [x] **Bild und Ton.** Beiträge stehen für den Rest des Tages am Brunnen, nur im Bild, gelesen aus `by`. Die zwölf klatschen mit der vorhandenen Geste. Festmusik spielt lauter, solange man auf dem Platz ist.
    - **Knopf am Fadenkreuz:** „Blume an den Brunnen stecken“, „Gericht auftischen“, „Ernte in den Korb legen“, „Laterne aufhängen“ statt „Mitfeiern“. In der Tafel einer Person steht, was noch fehlt.
  - **Dateien:** `content/people/index.js:116-123`, `sim/village.js:44-74`, `:191`, `:268`, `:429-460`, `play.js:488`, `:707-737`, `ui/village.js`, `content/people/folgejahr.js` (`FESTIVALS_AFTER`), `audio/music.js`
  - **Fertig, wenn:** Reine Prüfungen: Beitrag einzeln und zu zweit, falscher Gegenstand, leere Hände, Fest endet mit nur einer, Tageswege am Lichterabend. Zwei Profile spielen alle vier Feste mit echter Bedienung, der Lichterabend zeigt Laternen vor dunklem Himmel. Zweimal mitmachen gibt nichts doppelt.
  - **Umfang:** groß · **Braucht:** G11, G15, G19, B25
  - **Verträglichkeit:** Neue Nutzdaten und das Feld `by`, Protokoll gemeinsam. Alte Festvermerke ohne `by` gelten als besucht. S26 bis S29 spielen beim ersten Fest nach dem Finale, und zwar jetzt mit dem gemeinsamen Moment statt beim Betreten des Platzes. Das vor dem Bau dieser Szenen weitergeben.

- [x] <a id="g23"></a>**G23 · Freundschaft wächst über Wochen und hat eine dritte Stufe** · 01.01.2027 · d0abf3d9
  - **Behebt:** [SP2-13](berichte/review/2026-12-22/spiel-2/BERICHT.md#sp2-13--freundschaft-ist-nach-zwölf-tagen-am-ziel) (mittel)
  - **Lösung:**
    - **Langsamer, aber ohne Verlust.** Reden bringt je Person einmal **pro Woche** +1 (Tage 1 bis 7 und 8 bis 14 einer Jahreszeit), ein Geschenk einmal pro Woche +2. Weitere Geschenke in derselben Woche lehnt die Karte vorher ab: „Diese Woche habt ihr {Name} schon beschenkt.“ Auftrag +4, Nebengeschichte +3 und Fest +1 bleiben. Gerechnet ohne Geschichte: Wer jemanden jede Woche besucht und beschenkt, steht nach einer Woche bei 7, nach zwei bei 11, nach vier bei 18. Vorhandener Ruf bleibt, keine Stufe geht verloren. Das ersetzt die tägliche Grenze aus H4.
    - **Neue Sätze gibt es weiter täglich** (G8), nur der Ruf wächst langsamer.
    - **Dritte Stufe bei Ruf 20,** also ab etwa der fünften Woche, mit den vorhandenen Arten von Hilfe:

      | Person | Stufe 3 | Satz |
      | --- | --- | --- |
      | Hedda | ein dritter Wunsch zugleich (G25) | „Ihr schafft auch drei Zettel. Ich habe nachgezählt.“ |
      | Brannik | alle 4 Tage 1 Eisenbarren | „Bleibt beim Schmieden übrig. Sagt man so.“ |
      | Lotte | alle 4 Tage 1 Erdbeerkuchen statt Maisbrot | „Das Brot kennt ihr ja. Jetzt kommt der Kuchen.“ |
      | Ole | jeden Morgen 4 Futter je Trog | „Eure Tiere warten schon am Zaun auf mich.“ |
      | Mira | alle 5 Tage 1 Mondtee statt Kräutertee | „Für lange Abende. Ich habe auch schon einen getrunken.“ |
      | Pim | alle 4 Tage 2 Glimmerfunken | „Die habe ich nachts gefunden! Sagt es nicht Hedda.“ |
      | Rosweth | gießt 8 Beete | „Wo ich schon einmal da bin, nehme ich die zweite Reihe mit.“ |
      | Anselm | alle 4 Tage 1 Honig | „Die Bienen meinen, das steht euch zu.“ |
      | Gerda | alle 4 Tage 1 Rübeneintopf | „Ich koche immer zu viel. Jetzt weiß ich, für wen.“ |
      | Jorin | alle 3 Tage 6 Stämme | „Der Sturm war fleißig. Ich auch.“ |
      | Selma | zeigt den Fund aus W8 genau statt als Kreis | „Ich habe das Glitzern eingemessen. Dreimal.“ |
      | Fabius | bei jedem Besuch 1 Stoff | „Stammkundschaft bekommt den Ballen ohne Verhandlung.“ |

    - Entfällt G25 nach der Entscheidung dort, legt Hedda stattdessen alle drei Tage fünf Saaten in die Kiste.
  - **Dateien:** `sim/village.js:359-381`, `content/people/unlocks.js`, `ui/village.js:100-109`
  - **Fertig, wenn:** Das Jahresskript zeigt: ohne Kapitel und Nebengeschichten kein Ruf über 12 am Ende der zweiten Woche, Stufe 3 frühestens in der vierten. Bestehende Welten behalten jede Freischaltung. `7m` erwartet 36 statt 24 Zeilen.
  - **Umfang:** mittel · **Braucht:** H4, G8, G22, W8
  - **Verträglichkeit:** Protokoll gemeinsam, keine Migration. Wer schon Ruf 20 hat, bekommt Stufe 3 am nächsten Morgen.

- [x] <a id="g25"></a>**G25 · Das Dorf hat Wünsche und vier Vorhaben, auf die ihr zusammen spart** · 01.01.2027 · 13b7c9f6
  - **Behebt:** [SPASS-02](berichte/review/2026-12-22/spass/BERICHT.md#spass-02--ab-dem-herbst-wächst-das-geld-und-es-gibt-nichts-worauf-man-spart) (mittel)
  - **Lösung:** Ein Ziel für Geld und Nachmittage, das man danach im Dorf stehen sieht. Es löst auch den letzten Teil von SP2-02 („danach wechselnde kleine Wünsche am Rathaus“).
    - [x] **Wünsche.** Sobald acht der zwölf ersten Aufträge erledigt sind, hängen immer zwei Wünsche aus, bei Hedda und auf der Dorfseite: „Gerda braucht 4 Zwiebeln für die Suppe am Sonntag. Lohn: 90 Münzen“. So füllt sich schon die Mitte des ersten Jahres. Eine Tabelle `WISHES` nennt drei je Person, zusammen 36: Ernten, Gerichte, Stoff, Honig, Holz, Barren. Ernten kommen nur in ihrer Jahreszeit dran. Lohn ist das 1,25-Fache des Verkaufswerts. Es gibt keine Frist, ein erfüllter Wunsch wird am nächsten Morgen ersetzt. Regel `village.wish { n }`, gezahlt wird aus beiden Taschen (`takeShared`, H2). Datensatz `villageWish.main = { n, open, done }`.
    - [x] **Vorhaben.** Hedda sammelt dafür in einer Dorfkasse. Einzahlen könnt ihr jederzeit in beliebigen Schritten (`village.fund { amount }`, Datensatz `villageFund.main`). Die Dorfseite zeigt „Pavillon: 1.850 von 3.000 Münzen, noch 2 Wünsche“. Ist beides beisammen, steht der Bau am nächsten Morgen, gesetzt wie in G14.

      | Vorhaben | Münzen | Wünsche insgesamt | Bau |
      | --- | --- | --- | --- |
      | Licht für den Heimweg | 500 | 3 | sechs Laternen am Weg zwischen Hof und Dorf |
      | Ein Platz zum Blühen | 1.000 | 7 | Blumenbeete rund um den Marktplatz |
      | Der Pavillon | 3.000 | 12 | ein offener Pavillon mit Bänken am Marktplatz |
      | Ein Bild von euch | 0 | 20 | ein Gemälde über der Rathaustür und ein Abend mit allen zwölf im Pavillon |

      Hedda zum letzten: „Das Dorf hat abgestimmt. Zwölf zu null. Pim hat zweimal die Hand gehoben.“
    - [x] **Fabius' Einzelstück.** An jedem Besuchstag liegt ein besonderes Stück in seinem Wagen, das es sonst nirgends gibt, zwischen 600 und 1.200 Münzen: reihum acht neue Kleiderfarben und Möbel. Was verkauft ist, kommt nicht wieder. „Davon gibt es genau eins. Also bis heute Abend.“
    - Gerechnet: Durchlauf 2 hatte am Ende 5.364 Münzen übrig, die Vorhaben kosten zusammen 4.500. Bei zwei Wünschen am Tag dauern sie mindestens zehn Tage, geruhsam gespielt bis in den Winter.
  - **Dateien:** neu `content/people/wishes.js`, `content/people/builds.js` (G14), `sim/village.js` (Regeln, Morgensystem), `content/recipes.js:338` (`SHOPS`), `content/looks.js`, `ui/village.js`, `ui/journal.js:720`, `play.js:116`
  - **Fertig, wenn:** Eine reine Prüfung stellt sicher, dass jeder Wunsch in seiner Jahreszeit erfüllbar ist und `preise.test` (H1) mit ihnen keine Gewinnkette findet. Einzahlen über den Betrag hinaus nimmt nur den Rest. Alle Bauplätze sind in einer frischen Welt frei und versperren keinen Tagesweg. Die Bauplätze sind noch nicht gerechnet.
  - **Umfang:** groß · **Braucht:** G14, G22, H1, H2, H4
  - **Verträglichkeit:** Neue Regeln und Sammlungen, Protokoll gemeinsam. Bestehende Welten mit acht Aufträgen bekommen die ersten zwei Wünsche am nächsten Morgen.
  - **Entscheidung:** Was bleibt ab dem Herbst und nach dem Abspann zu tun?
    1. **Wünsche, vier Vorhaben und Fabius' Einzelstücke (empfohlen).** Ein gemeinsames Ziel, das man sieht, aus vorhandenen Bausteinen.
    2. Nur der Pavillon als Sparziel und die Einzelstücke, ohne Wünsche. Etwa die Hälfte der Arbeit, das Geld bekommt einen Sinn, die Nachmittage bleiben, wie sie sind.
    3. Nichts Neues. Mit Abspann und Nebengeschichten ist das Spiel erzählt, der Hof bleibt zum Bauen.

## Stufe 5 · Abnahme mit echter Bedienung

- [x] <a id="p1"></a>**P1 · Fünf Prüftore spielen zu zweit mit echter Bedienung: Maus, Touch, Codetausch, Stoff, Kampf, Dorf** · 02.01.2027 · c8aece0d
  - **Behebt:** [GES-11](berichte/review/2026-12-22/gesamt/BERICHT.md#ges-11--wichtige-spielwege-hat-keine-prüfung-mit-echter-bedienung-gespielt) (mittel)
  - **Lösung:** Neue Tore unter `plan/glimmertal/tests/browser/`, alle mit zwei Profilen über den Store. Eine gemeinsame Hilfsdatei legt fest, was als echte Bedienung gilt.
    - [x] **Hilfsdatei `echt.mjs`.** · 27.12.2026 · fef73c64 · Sie liest über `debug` nur (Haltung, Ziel, Datensätze). Bedient wird allein mit `page.mouse`, `page.keyboard`, `page.locator(…).click()` und bei Touch mit CDP `Input.dispatchTouchEvent`. Funktionen: `turnMouse(p, punkt)`, `walkKeys(p, zelle)`, `turnTouch(p, punkt)`, `walkStick(p, zelle)`, `press(p, akt)` für die Touch-Flächen und `tries()`. Die Wegsuche `route` kommt aus `6i-hilfen.mjs`, sie rechnet nur. `debug.look`, `lookAt`, `aimCell`, `go`, `stride`, `clockTo`, `replaceWorld` und direkte Aufrufe von Spielaktionen sind in den neuen Toren verboten. Ein kleiner Test `unit/echt.test.mjs` durchsucht die Dateien `echt*.mjs` nach diesen Namen. Jede Wiederholung zählt `tries()` und steht im Bericht. Braucht ein Schritt mehr als drei Versuche, ist er rot.
    - [x] **`echt-maus.mjs` (zwei Computer).** · 27.12.2026 · 88557a3a · Klick fängt den Zeiger, der Blick folgt der echten Maus. Rechnung: 0,0025 rad je Pixel (`ui/input.js:71`), höchstens 300 Pixel je Ereignis (`:494`), also `page.mouse.move` mit passenden `steps`. Probe vom 23.12.2026: Im kopflosen Chromium zählt die Bewegung auch jenseits des Bildrands voll (3000 von 3000 Pixeln). Der Kommentar in `1i-licht-mess.mjs:83`, das gehe nicht zuverlässig, gilt für die gefangene Maus nicht. Ablauf: beide laufen zum Hof, jede setzt zwei Blöcke und baut einen ab, Esc öffnet das Menü. Danach läuft eine dauernd im Kreis, die andere klickt 20-mal mit 150 ms Druckdauer „Meine Position“ auf der Karte und 20-mal einen Gegenstand im Inventar. Alle 40 Klicks müssen ankommen. Das sichert BED-02 ([B2](#b2)).
    - [x] **`echt-touch.mjs` (Computer als Gastgeberin, Tablet als Gast).** · 27.12.2026 · fef73c64 · Gast mit `hasTouch`, 1180 × 820, keine Taste und keine Maus. Ablauf: am Knüppel vom Startplatz zum Hof laufen, mit dem rechten Daumen umsehen, gleichzeitig laufen und umsehen, Block setzen und abbauen, Tür oder Truhe benutzen, Gegenstand wählen, einen Bauvorschlag annehmen, Menü öffnen. **Drehen:** mitten in der Partie `page.setViewportSize` auf 820 × 1180. Alle sichtbaren `.glim-touch-btn` und die Leiste liegen vollständig im Bild, danach wieder laufen, setzen und abbauen. Zurück auf 1180 × 820 und dasselbe noch einmal. Das sichert BED-01 ([B3](#b3)) und D3.
    - [x] **`echt-router.mjs` (Codetausch über einen nachgebildeten Router).** · 24.12.2026 · cb2fb83d („10 Sekunden trennen“ mit [N4](#n4): 25.12.2026 · 69b698c1) · Grundlage ist `berichte/review/2026-12-22/netz/antwort-hinter-nat.mjs`: Ein örtlicher UDP-Vermittler lässt Pakete des Gasts erst durch, wenn die Gastgeberin gesendet hat. Den Vermittler nach `tests/router.mjs` herauslösen. Teil 1 prüft `createPeer` mit 5, 20, 90 und 300 Sekunden Wartezeit zwischen Antwortcode und Einlösen. Teil 2 geht einmal ganz durch die Lobby: Codes über „Kopieren“ und Einfügefeld, 90 Sekunden Pause, Gast ist das Touch-Profil aus `echt-touch.mjs`. Danach trennt der Vermittler für 10 Sekunden, und die Partie muss danach ohne neue Codes weiterlaufen ([N4](#n4)). Heute scheitert Teil 1 ab 15 Sekunden (NETZ-01). Firefox läuft nur in Teil 1 und nur, wenn Playwright ihn auf dem Rechner hat.
    - [x] **`echt-stoff.mjs` (Stoff und Dorf, Langlauf).** · 01.01.2027 · 09ebc535 · Lauf `berichte/echt-stoff/2027-01-01-05`: zwei Stoff an Tag 8 gekauft, danach 25 Münzen übrig, das Finale ist also ohne Hilfe in den ersten zwei Wochen erreichbar. Geschlafen wird ab 12 Uhr statt ab 18 Uhr, weil [H17](#h17) das Bett früher freigibt. Ursprünglicher Auftrag: Start mit `tests/fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world` (100 Münzen, Tag 1, alle Kapitel bis zum Moor fertig). Geld verdienen beide mit eigener Ernte und Verkauf im Laden. Die Tage vergehen durch Spielen und ab 18 Uhr gemeinsames Schlafen, nie durch eine gestellte Uhr. Bis zum Kauf bei Fabius an Tag 3, 8 oder 12 (2 Stoff zu je 210 Münzen) oder bis zum Weben am Webstuhl (2 Wolle je Stoff). Unterwegs: ein Geschenk an eine Bewohnerin, ein Dorfauftrag, der nicht Heddas ist, bis zur Belohnung. Am Ende nimmt der Ballon den Stoff an, der Schritt „Flicken für Hülle und Korb“ ist erledigt. Der Lauf notiert Tag und Münzen jedes Abends. Damit belegt er zugleich, ob das Finale ohne Hilfe in den ersten zwei Wochen erreichbar ist (GES-04, [H2](#h2)). Mit G4 beginnt das Finale bei Hedda: Der Lauf spricht sie zuerst an.
    - [x] **`echt-kampf.mjs` (Wächter in See, Berg, Moor und Himmel).** · 01.01.2027 · 299caa3d · Läufe `berichte/echt-kampf/2027-01-01-02` und `-03`. Auch der Wächter im Altwald ist dabei. Statt exportierter Stände aus `7q` spielt das Tor die Kapitelregeln bis kurz vor den Wächter (`playedWorld`), so passt der Stand immer zum heutigen Spiel. **Abweichung:** In den fünf Kämpfen stehen beide schon beim Wächter und schlagen mit der bloßen Hand. Die Hand ist die schwächste Waffe mit der kürzesten Reichweite, damit dauern die Kämpfe am längsten und prüfen das Ausweichen am strengsten. Hinlaufen und Waffe prüft die eigene Station `waffen` am Spiegelsee: 19 Blöcke Weg mit Tasten und Knüppel, dann Kupferschwert und Wanderstab, und jeder Schlag bricht so viel aus der Schale und kostet so viel Kraft, wie die Waffe hat. Ursprünglicher Auftrag: „Friedlich“ aus. Start je Gegend mit einem exportierten Stand kurz vor dem Wächter. Diese Stände erzeugt der Lauf `7q` und legt sie unter `tests/fixtures/saves/` ab. Beide laufen mit Maus und Tasten hin und schlagen mit der Waffe in der Welt, nicht über den Knopf im Tagebuch. Geprüft: beide treffen, jede fällt höchstens nach Regel und verliert keinen Gegenstand, das Kapitel geht danach weiter, der Kraftverbrauch stimmt.
    - [x] **Nebengeschichte.** · 01.01.2027 · 55d06ba4 · Eine der zwölf Nebengeschichten aus `content/people/folgejahr.js` bis zur Belohnung, Start mit `glimmertal-vollversion-1.0.glimmertal.world`, als letzte Station von `echt-kampf.mjs`.
    - [x] **Dorf: `echt-dorf.mjs`.** · 01.01.2027 · a30b0ba2 · Lauf `berichte/echt-dorf/2027-01-01-01`: ein Wunsch, ein Vorhaben über Nacht und ein Einzelstück ([G25](#g25)).
    - [x] **Rätsel: `echt-raetsel.mjs`.** · 01.01.2027 · aeb234d0 · Lauf `berichte/echt-raetsel/2027-01-01-01`: alle vier Rätsel ([G2](#g2)) mit Maus und Fingern gelöst.
    - [x] **Einbau.** · 01.01.2027 · 6cf36b54 · In `phase2-pruefen.py` eine neue Stufe `--phase 8` mit `vollbild` (fehlt dort heute), `echt-maus`, `echt-touch`, `echt-router`, `echt-kampf`. `echt-stoff` nur auf ausdrücklichen Aufruf, weil er viele Spieltage lang läuft. In `tests/README.md` ein Abschnitt „Echte Bedienung“ mit Aufrufen, den verbotenen Hilfen und dem Hinweis, dass echte Finger, Safari und zwei Internetanschlüsse weiter zur Geräteabnahme gehören.
  - **Dateien:** neu `plan/glimmertal/tests/router.mjs`, `tests/browser/{echt,echt-maus,echt-touch,echt-router,echt-stoff,echt-kampf}.mjs`, `tests/unit/echt.test.mjs`; `tests/phase2-pruefen.py:15-35`, `tests/README.md`, `tests/browser/1i-licht-mess.mjs:83` (Kommentar). Vorlagen: `tests/browser/0b-u.mjs:169-196` (Zeigerfang) und `:310-370` (Touch)
  - **Fertig, wenn:** alle fünf Tore der Stufe 8 und ein Langlauf `echt-stoff` auf `main` grün sind. Gegenprobe auf dem heutigen Stand `d4e14f6`: `echt-router` ist ab 20 Sekunden rot, `echt-touch` beim Drehen, `echt-maus` bei den 40 Klicks. Bleibt eines davon grün, prüft das Tor das Falsche.
  - **Umfang:** groß · **Braucht:** N1, B3, B2, W2 und H2, damit die Tore grün werden. Hilfsdatei, Maus-, Touch- und Router-Tor können vorher entstehen und zeigen dann den Fehler.
