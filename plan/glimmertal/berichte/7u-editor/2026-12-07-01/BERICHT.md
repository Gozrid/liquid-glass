# Bericht 7U-Editor · Figuren-Editor und Gruppenreihe passen ins Fenster

Stand 07.12.2026. Branch `glimmer/7u`, Basis-Commit `a61018f` (`glimmer/int-next`, Fassung 1.0). Auftrag: [7u-editor.md](../../../auftraege/phase-7/7u-editor.md). Port 8044, Chromium ohne Fenster, stumm, alle Browserläufe unter der gemeinsamen Sperre.

Seit der Basis kam auf `glimmer/int-next` nur `ef60333` dazu (Laufbelege 7I, kein Code). `main` hat nichts Neues. Deshalb ist nichts zusammengeführt.

## Ergebnis

- **Figuren-Editor.** „Zufall“, „Abbrechen“ und „Speichern“ sind in allen fünf geprüften Fenstern ohne Rollen ganz sichtbar und bedienbar. Das gilt auch nach dem Tipp auf ein gesperrtes Stück und nach der Wahl der Weste aus dem Gepäck. Beide Hinweise sind ganz lesbar: der zur Strickjacke und der längste, der zum Gepäck.
- **Werkbank.** Die Gruppenreihe ist jetzt ein Raster aus gleich breiten Feldern:
  - Desktop, iPad und Handy quer: 4 + 3 Felder je 150 px.
  - Handy hochkant: 2 + 2 + 2 + 1 Felder je 153 px.
  - Kein Knopf zieht sich mehr über die ganze Breite.
- **Unverändert:** Auswahl, gesperrte Stücke (16 Schlüssel wie im Basisstand), gespeicherte Datensätze, Tastaturbedienung und Fokusfolge. Die DOM-Reihenfolge ist dieselbe wie vorher.

## Geänderte Dateien

Es gibt keine neuen Dateien der App. `parts` im Store-Katalog bleibt gleich.

- `glimmer/ui/avatar.js`
  - DOM: `.glim-av-side` hält jetzt zwei Hüllen.
    - `.glim-av-intro`: Titel, Name, Vorschau, Bildunterschrift.
    - `.glim-av-dock`: Hinweis `.glim-av-hint` und Fußzeile `.glim-av-foot`.
  - Klassen, `data-act`, `data-field`, Rollen und die Reihenfolge der Bedienelemente sind unverändert. Der Name `.glim-av-top` war schon vergeben (Rumpf der Ersatzfigur), daher heißt die obere Hülle `intro`.
  - Breites Fenster (Editor ab 701 px):
    - zwei Spalten, die Zeile ist auf 100 % begrenzt;
    - links rollt `.glim-av-intro`; die Vorschau schrumpft zuerst (`flex: 0 1 auto`, mindestens 96 px, höchstens 47cqh);
    - darunter steht `.glim-av-dock` fest;
    - rechts rollt die Auswahl;
    - bei Höhe ≤ 460 px gibt es weniger Innenabstand.
  - Schmales Fenster (Editor bis 700 px):
    - eine Spalte, die als Ganzes rollt; `.glim-av-side` ist `display: contents`;
    - `.glim-av-dock` haftet unten (`position: sticky`, `order: 2`) und hat einen deckenden Hintergrund;
    - `scroll-padding-bottom` hält den Tastaturfokus über der Leiste;
    - die Vorschau ist `clamp(160px, 40cqh, 260px)` hoch.
  - Der Hinweis wird nicht mehr auf eine Zeile gestaucht. Vorher war das so wegen `min-height: 1.35em` in einer schrumpfenden Flex-Spalte.
  - Die drei Knöpfe stehen in einer Reihe (`flex: 1 1 0; min-width: min-content`). Nur wenn der Platz nicht reicht, brechen sie um.
- `glimmer/ui/panels.js`, nur die Gruppenreihe:
  - `.glim-pan-groups` ist `display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.5em), 1fr))`.
  - Die Knöpfe sind gleich breit. Wird es zu eng, rückt die Zahl unter den Namen (`flex-wrap`, `overflow-wrap`).
  - Der Kopfkommentar ist nachgezogen.
- `glimmer/ui/theme.js`: eine Regel für den Pixelstil der haftenden Leiste im schmalen Editor (Hintergrund, goldene Trennlinie oben).
- `plan/glimmertal/tests/browser/7u-editor.mjs` (neu) und der Eintrag `7u-editor` bei Phase 7 in `phase2-pruefen.py`.
- `plan/glimmertal/tests/unit/7a.test.mjs`: Eine Erwartung habe ich angepasst, ohne sie abzuschwächen.
  - Vorher prüfte sie den Text `.glim-pan-groups { flex: none; display: flex; flex-wrap: wrap;`.
  - Jetzt prüft sie das Raster `display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, <n>em), 1fr));`.
  - Die Aussage bleibt: Die Reihe bricht um und läuft nicht waagrecht über. Die Mindestbreite ist auf die Reihe begrenzt. Neu dazu kommt: gleich breite Felder.
- `1u.mjs` und `7n.mjs` brauchten keine Anpassung.

## Das Tor `7u-editor`

Aufbau: ein Store-Profil.

1. Ohne Touch bei 1280 × 800: Der Store lädt und öffnet Glimmertal. Das Fenster bleibt so, wie der Store es öffnet.
2. Dasselbe Profil mit Touch: iPad Air quer 1180 × 820, einmal im geöffneten Fenster und einmal maximiert.
3. Handy hochkant 390 × 844: fableOS öffnet unter 720 px maximiert.
4. Handy quer 844 × 390: maximiert, wie nach dem Drehen.

Prüfhilfe: Editor und Werkbank hängen mit den Modulen der App dort, wo `play.js` sie einhängt (`.glim-stage > .glim-play`).

- Datensätze aus `lindhain-drei-gaben-inhalt5`, mit echter Figurenvorschau.
- Weste im Gepäck, Werkbank mit `recipesAt('workbench')` und dem Gepäck aus 7a.
- Das Startmenü ist solange verborgen.
- Die echte Partie mit zwei Profilen zeigt 7a. Sein Lauf unten bestätigt die neue Darstellung in der Partie: `editor-gesperrt.png`, `werkbank-gruppen.png`, `werkbank-touch-hoch.png` und `werkbank-touch-quer.png`.

Geprüft je Größe:

- **Fußzeile:** ganz im sichtbaren Bereich und zuoberst, gemessen mit `elementFromPoint` an Mitte und vier Punkten nahe den Ecken. Gemessen beim Öffnen, nach dem Tipp auf die Strickjacke und nach der Wahl der Weste.
- **Namensfeld und Auswahl:** Das Namensfeld ist beim Öffnen sichtbar. Titel, Name und Vorschau überdecken die Auswahl nicht.
- **Hinweis:** Text wie erwartet, `scrollHeight ≤ clientHeight`, jede Textzeile (Range-Rechtecke) sichtbar und zuoberst.
- **Ziele und Überlauf:** kein waagrechter Überlauf, alle Ziele ≥ 44 × 44.
- **Speichern:** Klick oder Tipp an der gemessenen Stelle, ohne zu rollen. Das meldet `{ …Ausgangsaussehen, top: 'weste' }` und schließt den Editor.
- **Werkbank:**
  - sieben Gruppen in fester Folge; „Licht“ filtert;
  - Knöpfe ≥ 44 × 44, Beschriftung nicht abgeschnitten;
  - kein Knopf breiter als die halbe Reihe, solange zwei natürliche Knöpfe nebeneinander passen;
  - kein waagrechter Überlauf.
- **Am Computer zusätzlich:**
  - Fokusfolge mit Tab: Name, Zufall, Abbrechen, Speichern, dann neun Gruppen;
  - Pfeile wählen und halten den Fokus, Esc bricht ab;
  - Werkbank: Tab durch die Gruppen, Pfeil rechts von „Alle“ zu „Natur“, Eingabe wählt.

## Vorher und nachher

Das Tor ist dasselbe, Stand `0e0f0dc`:

- **Vorher:** auf den drei UI-Dateien der Basis `a61018f`, Lauf [`2026-12-07-vorher`](../2026-12-07-vorher/): **46 bestanden, 29 fehlgeschlagen**.
- **Nachher:** Lauf `2026-12-07-01` (dieser Ordner) über den Treiber: **75 bestanden, 0 fehlgeschlagen**, Konsole sauber.

| Größe (Spielfläche) | „Speichern“ vorher | nachher | Hinweis Strickjacke scrollH/clientH (Zeilen sichtbar) vorher → nachher | Hinweis Gepäck vorher → nachher | Gruppenknöpfe vorher → nachher |
| --- | --- | --- | --- | --- | --- |
| Desktop 1280 × 800 (1100 × 626) | 686–734, Editor endet bei 710: verdeckt | 644–692 sichtbar | 36/18 → 36/36 (2/2) | 36/18 → 36/36 (2/2) | 6 + 1, „Gegenstände“ 618 von 618 → 4 + 3, je 150 |
| iPad quer, Fenster (1100 × 626) | wie Desktop: verdeckt | 644–692 sichtbar | 36/18 → 36/36 | 36/18 → 36/36 | wie Desktop |
| iPad quer, maximiert (1168 × 650) | 695–743, Editor endet bei 732: verdeckt | 666–714 sichtbar | 36/18 → 36/36 | 36/18 → 36/36 | wie Desktop |
| Handy hochkant (378 × 682) | nach dem Tipp aus dem Bild gerollt (−691) | 704–752 sichtbar, haftet unten | Zeilen 0/2 → 2/2 | 0/2 → 2/2 | 3 + 3 + 1, „Gegenstände“ 312 von 312 → 2 + 2 + 2 + 1, je 153 |
| Handy quer (832 × 220) | 493–541, Editor endet bei 302: verdeckt | 244–292 sichtbar | 36/18, 0/2 → 36/36, 2/2 | 55/18, 0/3 → 55/55, 3/3 | 6 + 1 → 4 + 3, je 150 |

Die Fotos liegen in beiden Ordnern unter denselben Namen: `<größe>-editor.jpg`, `-editor-gesperrt.jpg`, `-editor-gepaeck.jpg`, `-werkbank.jpg`.

So habe ich sie als Spielerin beurteilt:

- **Desktop und iPad:** Die linke Spalte ist ruhig. Vorschau in voller Größe, darunter der Hinweis in zwei Zeilen und die drei Knöpfe in einer Reihe; „Speichern“ golden rechts. Die Werkbank wirkt wie eine ordentliche Tabelle, die freie vierte Zelle der zweiten Zeile stört nicht.
- **Handy hochkant:** Titel, Name und große Vorschau oben. Die Auswahl rollt darunter, die Leiste mit Hinweis und Knöpfen bleibt unten, gut mit dem Daumen erreichbar. Nach dem Rollen zur Strickjacke stehen Hinweis und „Speichern“ weiter da. Ohne Hinweis bleibt über den Knöpfen eine leere Zeile frei, damit nichts springt.
- **Handy quer:**
  - Es ist eng (220 px Spielfläche), aber alles ist bedienbar.
  - Links sind Titel und Name zu sehen. Die Vorschau erreicht man durch Rollen der linken Spalte.
  - Hinweis (bis drei Zeilen) und Knöpfe stehen immer unten links, rechts rollt die Auswahl.

## Weitere Tore

Treiberlauf `berichte/7i/2026-12-07-7u-01/`:

```
env -u HEADED GLIMMER_URL=http://127.0.0.1:8044 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright \
  python3 plan/glimmertal/tests/phase2-pruefen.py --phase 7 2026-12-07-7u-01 unit 7u-editor 1u 7n 0b-u 2b 3ui 7b 7a
```

Alle haben Exit 0.

| Tor | Ergebnis | Laufordner |
| --- | --- | --- |
| unit | 766 von 766 | – |
| 7u-editor | 75 von 75 | `7u-editor/2026-12-07-01` |
| 1u | 130 von 130 | `1u/2026-12-07-7u-01` |
| 7n | 49 von 49 | `7n/2026-12-07-7u-01` |
| 0b-u | 75 von 75 | `0b-u/2026-12-07-7u-01` |
| 2b | 86 von 86 | `2b/2026-12-07-7u-01` |
| 3ui | 29 von 29 | `3ui/2026-12-07-7u-01` |
| 7b | 22 von 22 | `7b/2026-12-07-7u-01` |
| 7a | 101 von 101 (373 s) | `7a/2026-12-07-7u-01` |

Die Laufordner der fremden Tore sind in `<datum>-7u-01` umbenannt, die Verweise in `7i/…/*.txt`, `7n/…/ausgabe.txt` und `7b/…/protokoll.txt` nachgezogen.

## Nicht geprüft

- Echte Geräte: kein Safari, kein iPad und kein Handy. Touch ist simuliert (Chromium `hasTouch`), Schriften stammen von macOS.
- Den Editor habe ich bei 820 × 1180 (iPad hochkant) nicht eigens gemessen. Er fällt dort in die schmale Darstellung wie das Handy hochkant.
- Die Bildschirmtastatur auf dem Handy, die beim Tippen des Namens die Höhe weiter verkleinert, ist nicht geprüft.
- Den Fall „Zahl rückt unter den Namen“ (Gruppenreihe zu schmal für die längste Beschriftung) gibt es in keiner geprüften Größe. Er ist nicht gemessen.

## Offen für die Integration

1. **Werkbank bei 844 × 390 (Handy quer) unbenutzbar**, außerhalb meines Auftrags (nur die Gruppenreihe war meine).
   - Messung: Die rollende Liste der Tafel ist 4 px hoch, die Gruppenreihe zu 0 % im Blick. Der Auswahlkasten (`.glim-pan-sel`) und der Kopf füllen die 220 px.
   - Folge: „Herstellen“ und „Fertig“ liegen unter der Fensterkante (`handy-quer-werkbank.jpg` und 7a `werkbank-touch-quer.png`).
   - Das galt schon vor 7U. Das Tor nennt es nur als Auskunft.
   - Vorschlag für ein Folgepaket in `ui/panels.js`: Bei geringer Höhe (`@container (max-height: 360px)`) rollt die ganze Tafel statt nur `.glim-pan-body`, also `.glim-pan-box { overflow-y: auto }` und `.glim-pan-body { flex: none; overflow: visible }`.
2. **Sichtbare Folge vs. Fokusfolge im schmalen Editor.** Die Leiste steht dort sichtbar unten, kommt in der Fokusfolge aber weiter direkt nach dem Namen (wie bisher, DOM unverändert). Mit Tastatur am Handy ist das ungewohnt, am Computer (breit) passen sichtbare Folge und Fokusfolge zusammen.
3. Für `play.js`, `session.js`, `hof.js`, `versions.js` und den Store-Katalog ist nichts nötig.
