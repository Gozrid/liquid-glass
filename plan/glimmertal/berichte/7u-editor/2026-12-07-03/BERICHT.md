# Bericht 7U-Editor, Teil 2 · Tafeln bei geringer Höhe benutzbar

Stand 07.12.2026. Branch `glimmer/7u`, Basis `a672d84` (`glimmer/int-next` mit Teil 1). Teil 1 steht in [`../2026-12-07-01/BERICHT.md`](../2026-12-07-01/BERICHT.md), dort offener Punkt 1. Port 8044, Chromium ohne Fenster, stumm, alle Browserläufe unter der gemeinsamen Sperre.

## Ergebnis

- Bei Handy quer (844 × 390, Spielfläche 832 × 220) rollt jetzt die **ganze Tafel** statt nur ihrer Liste. Der Kopf mit Titel und Schließen-Knopf bleibt oben stehen.
- Das gilt für alle Tafeln mit der Hülle `.glim-pan` / `.glim-pan-box`:
  - aus `ui/panels.js`: Werkbank, Versandkiste, Gemeinschaftstruhe;
  - der Dorf-Dialog mit Laden (`ui/village.js`) nutzt dieselbe Hülle und bekommt die Regel mit, ohne dass `village.js` geändert ist.
- Gruppenreihe, Rezeptliste, Menge, „Herstellen“ und „Fertig“ sind durch Rollen erreichbar, liegen dann ganz im Bild und zuoberst. Nichts liegt mehr unerreichbar unter der Fensterkante.
- Desktop 1280 × 800, iPad quer (Fenster und maximiert) und Handy hochkant: unverändert. Die Tafeln rollen dort nicht als Ganzes, die Werkbank hat dieselben Messwerte wie in Teil 1.

## Geänderte Dateien

- `glimmer/ui/panels.js`: eine neue Regel `@container (max-height: 480px)` nach der bestehenden 640-px-Regel.
  - `.glim-pan-box { max-height: calc(100cqh + 24px); overflow: hidden auto; overscroll-behavior: contain; scroll-padding-top: 66px; padding-top: 0 }`.
    - `100cqh` ist die Innenhöhe von `.glim-pan` (ohne deren 16 px Rand oben und unten). Mit `+ 24px` nutzt die Tafel die Höhe bis auf 4 px oben und unten: 212 statt 188 px bei Handy quer. Ein Container kann sich nicht selbst abfragen, deshalb bleibt der Rand von `.glim-pan` und die Tafel bekommt die Höhe.
    - `scroll-padding-top` hält den Tastaturfokus unter dem haftenden Kopf.
  - `.glim-pan-head { position: sticky; top: 0; z-index: 2; padding-top: 6px; background: #14233a }`, Titel 19 px.
  - `.glim-pan-body { flex: none; overflow: visible }`: Die Liste hat ihre volle Höhe, gerollt wird die Tafel.
- `glimmer/ui/theme.js`: dieselbe Grenze für den Pixelstil. Der haftende Kopf bekommt den deckenden Holzton `#40372e`, der Titel 20 px.
- `plan/glimmertal/tests/browser/7u-editor.mjs`: Das Tor misst den Fall jetzt (siehe unten).

Warum 480 px statt der in Teil 1 vorgeschlagenen 360 px: Bei 360 bis 480 px Höhe bleibt mit fester Gruppenreihe, Auswahlkasten und Fußzeile für die Liste ebenfalls kaum etwas übrig (geschätzt unter 100 px). Die kleinste geprüfte große Fläche ist 626 px hoch (Desktop und iPad im Fenster), dort greift die Regel nicht.

`play.js`, `hof.js`, `session.js`, `versions.js` und der Store-Katalog sind unverändert.

## Das Tor `7u-editor`, Teil 2

Zusätzlich zu Teil 1 je Größe:

- **Werkbank:** Jedes Ziel wird wie von einer Spielerin in den Blick gerollt (`scrollIntoViewIfNeeded`) und dann gemessen: Gruppe „Alle“, Gruppe „Gegenstände“, Rezept „Kerzen“, „+“, „Herstellen“, „Fertig“. Jedes muss ganz sichtbar, zuoberst (`elementFromPoint` an Mitte und Ecken) und ≥ 44 × 44 sein, der Schließen-Knopf dabei sichtbar und zuoberst. Dazu kein waagrechter Überlauf, alle Knöpfe ≥ 44 × 44. Danach Tipp (oder Klick) auf „Herstellen“: meldet `craft.make` mit `recipe.candle`, Anzahl 1.
- **Versandkiste:** Bereich „Bestellen“, erste Ware, „+“, „Bestellen“, „Fertig“; Tipp auf „Bestellen“ meldet `order.place`, Anzahl 1.
- **Gemeinschaftstruhe:** erstes Stück der Truhe, letztes Stück im Inventar, „Entnehmen“, „Fertig“; Tipp auf „Entnehmen“ meldet `chest.take`, Anzahl 1.
- **Dorf-Dialog mit Laden:** „Reden“, Bereich „Kaufen“, letzte Ware, „Mitfeiern“; Tipp auf „Reden“ meldet `village.talk`.
- **Außer Handy quer:** Die Tafel rollt nicht als Ganzes (Darstellung wie bisher). Die Werkbank hat dieselben Zeilen, Breiten und Lagen der Gruppenknöpfe (± 0,5 px) und dieselbe Listenhöhe (± 1 px) wie Teil 1 ([`../2026-12-07-01/messwerte.json`](../2026-12-07-01/messwerte.json)).

Keine Erwartung aus Teil 1 ist geändert oder abgeschwächt. Die Notiz „Reihe zu x % im Blick“ bleibt Auskunft: Bei Handy quer steht die Reihe beim Öffnen zu 80 % (Probelauf) bzw. 100 % im Blick, ganz erreichbar ist sie durch Rollen und wird so geprüft.

## Vorher und nachher

Das Tor ist dasselbe (ohne den Dorf-Dialog, den ich nach dem Vorher-Lauf ergänzt habe):

- **Vorher:** Stand `5dbae9d`, UI-Dateien wie `a672d84`, Lauf [`2026-12-07-vorher-teil2`](../2026-12-07-vorher-teil2/): **133 bestanden, 3 fehlgeschlagen**, alle drei bei Handy quer.
- **Probelauf** nach der Regel, noch ohne Dorf-Dialog und mit 188 px Tafelhöhe: 136 von 136. Danach Tafelhöhe auf 212 px und schmalerer Kopf.
- **Nachher:** Lauf [`2026-12-07-02`](../2026-12-07-02/) (`f54a35f`, einzeln) und Lauf `2026-12-07-03` (dieser Ordner, über den Treiber): je **155 bestanden, 0 fehlgeschlagen**, Konsole sauber.

Handy quer (832 × 220), gemessen nach dem Rollen zu jedem Ziel:

| Tafel | vorher: Tafel / Liste, im Blick erreichbar | nachher: Tafel / Inhalt, im Blick erreichbar |
| --- | --- | --- |
| Werkbank | 188 px, Liste 4 px; 0 von 6 (Gruppen, Kerzen, „+“, „Herstellen“, „Fertig“ nicht) | 212 px, rollt (569 px Inhalt); 6 von 6 |
| Versandkiste | 188 px, Liste 4 px; 1 von 5 (nur der Bereichsknopf) | 212 px, rollt (682 px); 5 von 5 |
| Gemeinschaftstruhe | 188 px, Liste 4 px; 1 von 4 (nur „Entnehmen“) | 212 px, rollt (736 px); 4 von 4 |
| Dorf-Dialog mit Laden | nicht gemessen | 212 px, rollt (1389 px); 4 von 4 |

Desktop: Werkbank 580,5 px, Versandkiste und Truhe 594 px hoch, Listen 287, 275 und 340 px, vorher wie nachher gleich; der Dorf-Dialog nachher 594 px, Liste 498 px, rollt nicht als Ganzes.

So habe ich die Fotos als Spielerin beurteilt (`handy-quer-werkbank.jpg`, `-werkbank-unten.jpg`, `-versandkiste-unten.jpg`, `-truhe-unten.jpg`, `-dorf-unten.jpg`, dazu 7a `werkbank-touch-quer.png`):

- **Vorher:** Unter dem Kopf stand nur der Auswahlkasten, die Liste war ein 4-px-Streifen. „Herstellen“, „Bestellen“ und „Fertig“ lagen unter der Kante, Rollen ging nicht. Unbenutzbar.
- **Nachher:** Die Tafel füllt die Höhe fast ganz. Oben steht der Kopf mit Titel, bei Kiste und Dorf auch der Münzbeutel, und dem Schließen-Knopf. Darunter rollt alles mit dem Finger: Gruppen, Rezepte, Auswahl, „Herstellen“, „Fertig“. Am Ende stehen Mengenwahl, der goldene Hauptknopf und „Fertig“ gut erreichbar ganz im Bild. Es ist eng (rund 150 px Inhalt unter dem Kopf), aber klar und vollständig bedienbar.
- Kleinigkeit: Rollt man im Dorf-Dialog per Fokus zu „Mitfeiern“, steht die Überschrift „Blütenfest“ knapp unter dem Kopf; der Knopf selbst ist ganz im Bild. Der Kopf des Dorf-Dialogs ist durch das Gesicht etwas höher als der der anderen Tafeln.
- **Desktop:** Werkbank, Kiste, Truhe und Dorf-Dialog sehen aus wie vorher.

## Weitere Tore

Treiberlauf `berichte/7i/2026-12-07-7u-02/`, Stand `f54a35f`:

```
env -u HEADED GLIMMER_URL=http://127.0.0.1:8044 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright \
  python3 plan/glimmertal/tests/phase2-pruefen.py --phase 7 2026-12-07-7u-02 unit 7u-editor 0b-u 2b 3ui 3u 6d 7b 7a
```

`3u` und `6d` habe ich ergänzt, weil sie den Dorf-Dialog prüfen. Alle haben Exit 0.

| Tor | Ergebnis | Laufordner |
| --- | --- | --- |
| unit | 766 von 766 | – |
| 7u-editor | 155 von 155 | `7u-editor/2026-12-07-03` |
| 0b-u | 75 von 75 | `0b-u/2026-12-07-7u-02` |
| 2b | 86 von 86 | `2b/2026-12-07-7u-02` |
| 3ui | 29 von 29 | `3ui/2026-12-07-7u-02` |
| 3u | bestanden (Desktop und 390 × 720, keine Browserfehler) | `3u/2026-12-07-7u-02` |
| 6d | 21 von 21 | `6d/2026-12-07-7u-02` |
| 7b | 22 von 22 | `7b/2026-12-07-7u-02` |
| 7a | 101 von 101 (370 s) | `7a/2026-12-07-7u-02` |

Die Laufordner der fremden Tore sind in `<datum>-7u-02` umbenannt, die Verweise in `7i/…/*.txt`, `6d/…/browser.txt` und `7b/…/protokoll.txt` nachgezogen.

## Nicht geprüft

- Echte Geräte: kein Safari, kein iPad, kein Handy. Touch ist simuliert (Chromium `hasTouch`), gerollt wird im Tor mit `scrollIntoViewIfNeeded`, nicht mit einer Wischgeste.
- Höhen zwischen 220 und 626 px Spielfläche (etwa ein kleines Desktop-Fenster oder iPad mit Bildschirmtastatur) sind nicht eigens gemessen. Unter 480 px greift die neue Regel, darüber die alte.
- Die Tastaturfolge am Computer bei geringer Höhe (Fokus unter dem haftenden Kopf) ist nur über `scroll-padding-top` abgesichert, nicht gemessen; Handy quer prüft das Tor nur mit Touch.
- Der Dorf-Dialog hat keinen Vorher-Wert, er kam erst nach dem Vorher-Lauf ins Tor.

## Offen für die Integration

1. Für `play.js`, `session.js`, `hof.js`, `versions.js`, `village.js` und den Store-Katalog ist nichts nötig.
2. Der Punkt „sichtbare Folge vs. Fokusfolge im schmalen Editor“ aus Teil 1 bleibt offen.
