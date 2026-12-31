# Abnahme der Stufen 1 und 2

Paket k20, 28. und 31.12.2026, nach der [Vorlage](../VORLAGE.md). Ergebnisse als „bestanden/fehlgeschlagen“, alle Läufe mit Uhrzeit, Dauer und Last in [ergebnisse.txt](ergebnisse.txt).

**Ergebnis:** Alle reinen Prüfungen und alle Browsertore sind grün. Offen sind die Proben auf echten Geräten (Abschnitt 5), die Handproben (Abschnitt 4) und zwei zurückgestellte Umbauten (Abschnitt 6).

| Angabe | Wert |
|---|---|
| Geprüfte App | 295cc375, enthält das Ziel 39524645 mit k01 bis k19 |
| Danach geändert | nur Prüfdateien: `7u-editor`, `szene-hilfen.mjs`, `1i-licht` (Abschnitt 7). Der Code der App ist unverändert, die Ergebnisse gelten für den Endstand |
| Rechner | Mac mit M4 Pro, macOS 27.3, Node 26.15.1, Python 3.15.3, Chromium über Playwright, stumm und ohne sichtbares Fenster |

## 1 · Voraussetzungen

- [x] Alle Pakete k01 bis k19 sind im Ziel und in diesem Zweig.
- [x] Alle 82 Einträge der Stufen 1 und 2 sind in `korrekturen.md` abgehakt.
- [x] `versions.js` ist unverändert.
- [x] Neue Dateien der App stehen in `parts`.

## 2 · Reine Prüfungen

| Aufruf | Ergebnis |
|---|---|
| `node --test --test-concurrency=4 plan/glimmertal/tests/unit/` | 1029/0 am 31.12. |
| `pruefen.mjs alle` | in Ordnung |

## 3 · Browsertore

### 3a · Tore der Korrekturen

| Tor | Ergebnis | Tor | Ergebnis |
|---|---|---|---|
| `0d-n` | 72/0 | `k11` | 46/0 |
| `echt-router` | 28/0 | `k12` | 31/0 |
| `k02` | 162/0 | `k13` hand, schritt, bild | 402/0 |
| `1i-abnahme` | 173/0 | `k13` einladen-a, einladen-b | 64/0 |
| `1i-start` | 36/0 | `k14` | 51/0 |
| `1i-speicher` | 78/0 | `k14-tafeln` | 76/0 |
| `1i-dauerhaft` | 20/0 | `k15` | 229/0 |
| `3i-update` von der ausgelieferten Fassung 1.0 (2d88dda3) | 63/0 | `k16-bild` | 19/0 |
| `6i` | 16/0 | `k16-partie` | 38/0 |
| `k04-tafeln` | 91/0 | `k17` | 67/0 |
| `k04-partie` | 94/0 | `d1` | 28/0 |
| `fenster` | 21/0 | `d2` | 13/0 |
| `b6-entwurf` | 12/0 | `d11` | 11/0 |
| `echt-maus` | 11/0 | `k19` | 84/0 |
| `echt-touch` | 24/0 | `k20` | 187/0 |
| `k10` | 71/0 | | |

Gegenproben: `echt-maus` ohne die Korrektur 10/1 und `echt-router` ohne die Korrektur 11/11, beide rot wie verlangt. `k04-partie gegenprobe` 5/0, es weist den Klickverlust ohne die Korrektur nach.

### 3b · Bestand

| Reihe | Ergebnis |
|---|---|
| Fundament | `0a` 17/0, `0b-r` 36/0, `0b-u` 75/0, `0c-b` 84/0, `0c-p` 64/0, `0e` 76/0, `0e-ablage` 19/0, `0e-offline` 14/0, `1b` 43/0, `1i-licht` 79/0 (nach Anpassung), `1i-sicherung` 67/0, `1k` 82/0, `1k-r` 30/0, `1k-u` 104/0, `1n` 30/0, `1n` mit IndexedDB 30/0, `1p` 58/0, `1r` 33/0, `1u` 130/0 |
| Hof | `2b` 86/0, `2r` 39/0, `2t` 85/0, `2u` 155/0, `2u-symbole` 25/0, `2i-wasser` 36/0, `2i-hof` 188/0 |
| Dorf, Altwald | `3i-dorf` 9/0, `3i-fest` 9/0, `3m` 6/0, `3u` grün (zählt nicht), `3ui` 29/0, `4g` 38/0, `4u` 38/0, `4p` 5/0, `4i` 16/0 |
| Gegenden, Finale | `5see` und `5berg` grün (zählen nicht), `5moor` 3/0, `5f-schatten` 28/0, `5i` 7/0, `6fin` 3/0, `6d` 21/0, `6u` 139/0, `6p` 4/0 |
| Vollversion | `7t` 64/0, `7w` grün (zählt nicht), `7k` 8/0, `7f` 17/0, `7n` 49/0, `7b` 22/0, `7m` 64/0, `7a` am Stück 101/0, `7u-editor` 155/0 (nach Anpassung), `7q` am Stück 57/0, `vollbild` 27/0 |
| Szenen | `cs-system` 39/0, `cs-werkstatt` 21/0, `cs-prolog` 32/0, `cs-spiegelsee` 52/0, `cs-finale` 86/0, `szene probe` 52/0 (nach Anpassung) |

### 3c · Gesamtabnahme der Szenen

| Weg | Ergebnis | Stand |
|---|---|---|
| kampf, Prolog bis Feste am Stück | 346/0 in 2070 s, alle 49 Szenen spielten von selbst in der richtigen Reihenfolge | 295cc375 |
| friedlich, in Abschnitten | alle grün | nur Vorlauf vom 27. und 28.12., vor k13 und k15 |
| alt, beide Welten | 27/0 | nur Vorlauf, vor k13 und k15 |

Friedlich und alt sind am Endstand **nicht** wiederholt.

## 4 · Handproben am Rechner

Alle **offen**, kein Mensch hat sie am Endstand gemacht. Die Liste steht in der Vorlage, Abschnitt 4: Vollbild mit Esc im echten Fenster, Cmd-Taste mit echter Tastatur, Fokus bei anderer App vorn, Treppe als Gast mit Laufzeit, Bilder, Hörprobe, ein Abend zu zweit nur mit den Texten im Bild.

## 5 · Nur auf echten Geräten (0T)

Alle **offen**: N1, N2, N4, N6, N7, S1, S2, S7, B3, B5, B12, B15, G1, D1, D2, D8, D9, D10, D11. Die Proben stehen einzeln in der Vorlage, Abschnitt 5. Nötig sind ein HTTPS-Teststand, zwei Internetanschlüsse, Computer, iPad und Handy.

Reihenfolge für einen Abend zu zweit:

1. **Verbinden** (N1, N6): Code per Messenger schicken, nach 1, 5 und 10 Minuten einlösen, jede ist einmal Gastgeberin. Geht es von zwei Anschlüssen aus nicht direkt, steht die Entscheidung über einen Vermittlungsserver an.
2. **Unterbrechen** (N2, N4): Tab wechseln, iPad sperren, WLAN aus, dann Mobilnetz. Das Spiel soll von selbst weitergehen.
3. **Prolog spielen** (G1): am Leuchtpunkt beide mit „Benutzen“ zustimmen, direkt daneben mit der Hacke ein Beet anlegen.
4. **Als Gast laufen** (N7): gehen, springen, Taste loslassen, Treppe hinunter. Gleitet die Figur spürbar nach? Davon hängt O2 ab.
5. **iPad** (B3, B5, B12): drehen, Vollbild, Spielmenü, Foto.
6. **Handy** (B15, D8): quer und zurück, dann Bildrate mit Sichtweite 4 und 6.
7. **Ton** (D1, D2, D11): Anruf annehmen, Bildschirm sperren, in den Stollen gehen, Regen und Donner.
8. **Speichern** (S1, S2): iPad länger im Hintergrund lassen, Welt als Datei sichern und laden, auch vom Home-Bildschirm aus.
9. **Lange Pause und Dorfplatz** (D9, D10): Spiel lange im Hintergrund lassen, dann Bilder je Sekunde auf dem Dorfplatz am iPad.
10. **Update** (S7): zuletzt, mit Netzabriss während des Ladens.

## 6 · Zurückgestellte Umbauten

- **O1 · Verlauf ohne Speicher (S3):** Haben beide getrennt weitergespielt und kann die Gastgeberin nichts speichern, geht der Stand des Gasts ohne Kopie verloren, wenn ihrer in Revision, Uhr und Aktionszähler weiter ist. Bis dahin die Welt vorher auf dem anderen Gerät als Datei sichern.
- **O2 · Eingabeschlange bei der Gastgeberin (N7):** Beim Loslassen gleitet der Gast manchmal bis zu 0,215 Blöcke nach. Nach der Geräteprobe entscheiden.

Einzelheiten in der Vorlage, Abschnitt 6.

## 7 · Befunde der Abnahme

| Nr. | Tor | Befund | Behoben in |
|---|---|---|---|
| 1 | `1i-speicher`, `k19` | Kopie beim Gast, „Das Bild ist weg“ und Fokus des Abspanns | af626666, 995d325a |
| 2 | `1k` | Neben dem Leuchtpunkt am Landeplatz sperrte die Marke das Hacken: im Kasten der Marke 327 von 327 Blicken auf Gras, von außerhalb 182 von 7244. Mit Hacke, Saat oder Kanne geht das Feld jetzt außerhalb des Kastens der Marke vor | 37624ff7 |
| 3 | `k20` | Am Handy hochkant überdeckten sich Anzeigen und Touch-Flächen, lange Schritte liefen am Tablet unter „Geste“ | c1df4977, 37624ff7 |
| 4 | `7a.test` | Prüfung suchte eine alte Schreibweise im Quelltext | 295cc375 |
| 5 | `7u-editor` 132/6, `szene probe` 30/3 | Kein Fehler im Spiel. Am Handy quer liegt seit B15 „Bitte hochkant“ über allem, die Tore tippten nicht auf „Trotzdem weiter“ | da9a8906, nur Tor |
| 6 | `1i-licht` 78/1 | Kein Fehler im Spiel. Die Morgenkarte bleibt seit B7 stehen und nimmt jede Taste. Das Tor drückte V, während sie offen war, und maß mittags in der Schultersicht. Es schließt sie jetzt mit ihrem Knopf und bricht ab, wenn die Ansicht nicht wechselt | folgender Commit, nur Tor |

Gegenprobe zu 5 und 6 am unveränderten Ziel 39524645 mit den dortigen Toren: `7u-editor` 132/6, `szene probe` 30/3, `1i-licht` 78/1. Beides kam also nicht mit k20.

Bekannte Grenzen auf kleinen Handys:

- 360 × 640: Die Zeile der Gabe deckt „Faden“ und „Vorschlag“ um etwa 20 Pixel.
- 320 × 568: Ein langer Schritt ist ausgeblendet, mit Gabe fehlt „Hinweise aus“.
- 390 × 664: Mit Gabe weicht der Schritt den Anzeigen.
