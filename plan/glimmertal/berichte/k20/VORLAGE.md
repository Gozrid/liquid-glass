# Abnahme der Stufen 1 und 2 · Vorlage

Paket k20, angelegt am 27.12.2026. Die Liste stammt aus [korrekturen.md](../../korrekturen.md) (Stufen 1 und 2, „Fertig, wenn“) und dem [Auftrag](../../auftraege/korrekturen/README.md). Die Abnahme kopiert sie als `BERICHT.md` in ihren Laufordner und trägt Ergebnisse ein. Ergebnis je Zeile: **grün**, **rot** (mit Befund) oder **offen** (mit Grund).

| Angabe | Wert |
|---|---|
| Geprüfter Commit | |
| Enthalten | k01 bis k19, davon fehlen beim Anlegen k13 und k15 |
| Rechner, Node, Python, Browser | |
| Beginn, Ende | |

## 1 · Voraussetzungen

- [ ] k13 und k15 sind in `glimmer/korrekturen`, das Ziel ist in `glimmer/k20` hineingemergt.
- [ ] Jeder Eintrag der Stufen 1 und 2 ist in `korrekturen.md` abgehakt. Beim Anlegen offen: B24, B25, B26, B27 (k13), H16, H17, H18, H19, H20, H22 (k15).
- [ ] `versions.js` ist unverändert: Die Stufen 1 und 2 brauchen keine neue Protokollnummer.
- [ ] Neue Dateien der App stehen in `parts` in `catalog/spiele.js`.
- [ ] **Tor 7a, Esc:** Bis k13 zählte das Spiel zwei Esc binnen 400 ms als eines, `gameMenu` in `7a.mjs` wartet deshalb 450 ms. Mit d7444c1a zählt jedes Esc. Nach dem Merge die Wartezeit (`ESC_GAP`, `escAt`) entfernen und 7n-dorf laufen lassen. Bleibt es ohne Warten rot, geht im Spiel ein Esc verloren.

## 2 · Reine Prüfungen

| Aufruf | Ergebnis |
|---|---|
| `node --test --test-concurrency=4 plan/glimmertal/tests/unit/` (S9 und S11 hier allein) | |
| `node plan/glimmertal/tests/szenen/pruefen.mjs alle` | |

## 3 · Browsertore

Alles unter `tests/sperre.py`, stumm, je Aufruf zwei bis drei Tore. Rot heißt: mit Last und Energieprotokoll abgleichen, einzeln wiederholen, am unveränderten Ziel gegenprüfen.

### 3a · Tore der Korrekturen

Diese Tore startet `phase2-pruefen.py --phase 8` nicht, außer `k02`, `6i`, `0d-n`, `1i-abnahme`, `1i-start` und `echt-*`. Sie laufen einzeln.

| Tor | Belegt | Ergebnis |
|---|---|---|
| `0d-n` | N1, N6, N9, Teil 8 zu N4 | |
| `echt-router` | N1 (5 bis 300 s Wartezeit), N4 (10 s Trennung) | |
| `k02` | N2, N3, N5, N8, B8 | |
| `1i-abnahme` | S6, S8, ruft Teile von `1i-speicher` mit auf | |
| `1i-start` | S12 | |
| `1i-speicher` | S1, S3, S4, S5, S6, S10, D9 ohne Speicher, Kopie beim Gast (k20) | |
| `1i-dauerhaft` | S2 mit nachgestelltem Speicher und iPad-Kennung | |
| `3i-update <Ziel> [<Ausgang>]` | S7, eigener Server | |
| `6i` | S13 | |
| `k04-tafeln`, `k04-partie` | B2, B5, B11, B20 | |
| `fenster` | B3 | |
| `b6-entwurf` | B6 | |
| `d1` | D1 | |
| `echt-maus`, `echt-touch` | B2, B3, D3 mit echter Bedienung | |
| `k10` | B4, B7, B9, B10, B12, B17 | |
| `k11` | B1, B16, G1, G7, G24 | |
| `k12` | G12, G13, G20, B13, B19 | |
| `k13` (kommt mit k13) | B24 bis B27 | |
| `k14`, `k14-tafeln` | H3, H10, H15, H21, B14, B18, N10 | |
| Tor zu k15 (Name beim Merge eintragen) | H16 bis H20, H22 | |
| `k16-bild`, `k16-partie` | D3, D4, D7, D8, D9, D10, D12 | |
| `k17` | D5, D6, N7, W10, W11, W12 | |
| `d2`, `d11` | D2, D11 | |
| `k19` | B15, B21, B22, B23, Fokus des Abspanns | |

Gegenproben, die rot enden müssen: `GLIMMER_GEGENPROBE=ohne` mit `echt-maus` und `echt-router`, dazu `k04-partie gegenprobe`.

### 3b · Bestand

| Reihe | Tore | Ergebnis |
|---|---|---|
| Fundament | `0a` `0b-r` `0b-u` `0c-b` `0c-p` `0e` `0e-ablage` `0e-offline` `1b` `1i-licht` `1i-sicherung` `1k` `1k-r` `1k-u` `1n` `1n-idb` `1p` `1r` `1u` | |
| Hof | `2b` `2r` `2t` `2u` `2u-symbole` `2i-wasser` `2i-hof` | |
| Dorf, Altwald | `3i-dorf` `3i-fest` `3m` `3u` `3ui` `4g` `4u` `4p` `4i` | |
| Gegenden, Finale | `5see` `5berg` `5moor` `5f-schatten` `5i` `6fin` `6d` `6u` `6p` | |
| Vollversion | `7t` `7w` `7k` `7f` `7n` `7b` `7m` `7a` `7u-editor` `7q` `vollbild` | |
| Szenen | `cs-system` `cs-werkstatt` `cs-prolog` `cs-spiegelsee` `cs-finale` `szene probe` | |

`7q` spielt alle Kapitel und öffnet die Musterwelten aus `tests/fixtures/saves/`: Bestehende Welten bleiben spielbar.

### 3c · Gesamtabnahme der Szenen (`cs-abnahme`)

| Weg | Station | Vorlauf (vor k13 und k15) | Abnahme |
|---|---|---|---|
| kampf | prolog, altwald | 74/0 | |
| kampf | spiegelsee | 34/0 | |
| kampf | kammgebirge | 40/0 | |
| kampf | moor | 30/0 | |
| kampf | finale | 50/0 | |
| kampf | neben | 85/0 | |
| kampf | feste | 31/0 | |
| friedlich | prolog, altwald | 72/0 | |
| friedlich | spiegelsee, kammgebirge, moor, finale | 28/0, 31/0, 28/0, 45/0 | |
| friedlich | neben, feste | 85/0, 31/0 | |
| friedlich | wiedersehen | 6/0, alle 49 Szenen | |
| alt | beide Welten | 27/0 | |

Vorlauf vom 27. und 28.12.2026, Messwerte in den Läufen `cs-abnahme/2026-12-27-01` bis `2026-12-28-03`. „kampf“ bis Altwald lief vor der Treppenkorrektur 7f18c4b2, alles andere danach. Abschnitte setzen mit `--ab`, `--bis` und `--stand` auf dem Stand der Station davor auf. Die Prüfung „alle Szenen spielten von selbst, in der richtigen Reihenfolge“ läuft nur, wenn ein Weg am Stück ab `prolog` bis `feste` geht. Für die Abnahme deshalb mindestens einen Weg ganz laufen lassen (zuletzt rund 40 Minuten je Weg).

## 4 · Handproben am Rechner

Von Hand im sichtbaren Browser oder im Bild ansehen. Kein Tor belegt das ganz.

- [ ] Vollbild: Esc im echten Browserfenster, im Fenster und mit Tastatursperre (B5, B24)
- [ ] Cmd-Taste mit echter Tastatur: W halten, Cmd drücken, W loslassen, Cmd loslassen, die Figur steht (B23)
- [ ] Fokus: Eine andere App liegt vorn, der Abspann oder eine Tafel geht auf, das Tippen geht dort weiter (B15, k20)
- [ ] Als Gast hüpfend die Treppe der Tiefmine hinunter, mit künstlicher Laufzeit (N7, k20)
- [ ] Bilder angesehen: Baumeister am iPad-Maß (B22), Bestellliste (H3), liegende Figur (W11), Dunst und Unterwasser (D4, D7), Figuren (D10), Trog leer, halb, voll (H18)
- [ ] Hörprobe, nur auf Wunsch des Nutzers mit Ton: Flächen mit 24 und 48 kHz (D2), Regen im Freien, im Haus, im Stollen, Donner (D11)
- [ ] Ein Abend zu zweit ohne Prüfhilfen: Prolog bis Altwald, nur mit den Texten im Bild (B4, G1, G7, H15)

## 5 · Nur auf echten Geräten (0T)

Braucht einen freigegebenen Termin, Computer mit Chrome, iPad Air (2022) mit Safari, ein Handy, zwei Internetanschlüsse und einen für beide erreichbaren HTTPS-Teststand. Der lokale Durchlauf belegt nichts davon.

| Eintrag | Probe | Ergebnis |
|---|---|---|
| N1 | Codes per Messenger, Einlösen nach 1, 5 und 10 Minuten, je Gastgeberin einmal. iPad dabei wirklich verlassen, einmal „Teilen …“ | |
| N6 | Verbinden sich beide Anschlüsse direkt? Davon hängt Entscheidung 1 (Vermittlungsserver) ab | |
| N2 | Echter Tabwechsel und gesperrtes iPad: Die andere sieht die Tafel, danach geht es von selbst weiter | |
| N4 | Netz kurz weg, Wechsel vom WLAN ins Mobilnetz | |
| N7 | Gefühl beim Gehen und Springen als Gast über echte Laufzeit | |
| S1 | iPad länger im Hintergrund, danach wird weiter gesichert | |
| S2 | iPad: Tab, Datei, Home-Bildschirm, Welt laden, spielen. Klappt der Download in der installierten App? Sonst `navigator.share` | |
| S7 | Update auf dem iPad mit Netzabriss | |
| B3, B5, B12 | Drehen, Spielmenü und Foto am iPad mit Fingern | |
| B15 | Handy quer und zurück, Android und iPhone soweit vorhanden | |
| G1 | Zustimmen am Leuchtpunkt mit „Benutzen“, zwei Geräte | |
| D1 | Anruf annehmen und beenden, Bildschirm sperren und entsperren: Ton kommt zurück | |
| D2, D11 | Klang und Ruckler beim Gang in den Stollen | |
| D8 | Bildrate auf dem Handy mit Sichtweite 4 und 6 | |
| D9 | Lange im Hintergrund, bis der Browser die Grafik anhält | |
| D10 | Bilder je Sekunde auf dem Dorfplatz am iPad | |
| Firefox | Kurztest am Computer, freiwillig | |

## 6 · Offene Punkte für den Nutzer

Beide Umbauten sind vorerst zurückgestellt. Ohne sie ist das Spiel in Ordnung, die Grenze bleibt.

### O1 · Verlauf auch auf Geräten ohne Speicher (S3)

- **Befund:** Kann die Gastgeberin nichts speichern und lädt eine ältere Datei, gleichen beide ohne Verlauf ab. Der Gast übernimmt ihren vollen Stand. Früher überschrieb der seine neuere Welt still (Revision 42 durch 3).
- **Jetzt:** Ist der Stand des Gasts in Revision, Uhr oder Aktionszähler weiter, entsteht zuerst eine Kopie, und das Spiel nennt ihren Namen.
- **Grenze:** Haben beide getrennt weitergespielt und ist die Gastgeberin in allen drei Werten weiter, sieht ihr Stand wie ein Nachfolger aus. Dann entsteht keine Kopie, und was der Gast allein gespielt hat, ist weg.
- **Umbau:** Der flüchtige Speicher führt einen Verlauf wie die Weltbibliothek, der gewöhnliche Abgleich mit Auswahl der beiden Stände gilt dann überall. Betrifft `save/`, `net/sync.js` und die Lobby.
- **Bis dahin:** Vor dem Laden einer Datei auf einem Gerät ohne Speicher auf dem anderen die Welt als Datei sichern.

### O2 · Eingabeschlange bei der Gastgeberin (N7)

- **Befund:** Die Gastgeberin rechnet je Schritt (50 ms) mit der jüngsten Meldung des Gasts. Schwankt die Laufzeit, gilt eine Eingabe dort einen Schritt länger oder kürzer.
- **Grenze:** Lässt der Gast die Taste los, gleitet seine Figur manchmal noch bis zu einem Schritt (0,215 Blöcke) nach. Bei 80 bis 120 ms Umlaufzeit im Median 0. Wie oft es vorkommt, hängt an der Lage der beiden Takte, die je Verbindung feststeht. Spätestens nach gut einer Sekunde stehen beide gleich (höchstens 0,02 Blöcke daneben).
- **Umbau:** Die Gastgeberin reiht Meldungen ein und verbraucht je Schritt genau eine. Das Nachgleiten verschwindet bei schwankender Laufzeit, dafür sieht sie den Gast bis zu 50 ms später. Leere und überlange Schlangen brauchen eigene Regeln. Betrifft `play.js`.
- **Entscheiden:** nach der Geräteprobe, wenn das Nachgleiten auf echten Anschlüssen auffällt.

## 7 · Befunde der Abnahme

| Nr. | Tor oder Probe | Befund | Behoben in | Offen |
|---|---|---|---|---|
| 1 | `1i-speicher`, `k19 finale` | Gegenprobe auf 4035adc1 (ohne die Korrekturen aus k20) am 27.12.2026: drei Prüfungen zur Kopie beim Gast und drei zu „Das Bild ist weg“ rot, Abspann hinter den Notizen rot, alles übrige grün | af626666, 995d325a | |
