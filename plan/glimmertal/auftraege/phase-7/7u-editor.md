# Auftrag 7U-Editor · Figuren-Editor und Gruppenreihe passen ins Fenster

Rahmen, Prüfen und Liefern: [README](README.md) und [Rahmen der Phase 6](../phase-6/README.md). Rolle U (Bedienung) im Auftrag der Integration. Der Befund stammt aus dem [Bericht 7A](../../berichte/7a/2026-12-07-13/BERICHT.md), Abschnitt „Offen“.

- **Arbeitskopie:** `plan/glimmertal/.lokal/worktrees/7u`, Branch `glimmer/7u`, Port **8044**. Lege den Branch von `glimmer/int-next` an und nenne den Basis-Commit im Bericht.
- **Deine Dateien:** `assets/js/os/store/apps/glimmer/ui/avatar.js`, `assets/js/os/store/apps/glimmer/ui/panels.js` (nur die Gruppenreihe der Herstelltafel), die zugehörigen Stilregeln, `plan/glimmertal/tests/browser/7u-editor.mjs` (neu), bei Bedarf `plan/glimmertal/tests/browser/1u.mjs` und `7n.mjs`, Bericht unter `plan/glimmertal/berichte/7u-editor/`.
- **Nicht deine Dateien:** `play.js`, `hof.js`, `session.js`, `versions.js`, der Store-Katalog. Brauchst du dort etwas, nenne es im Bericht.

## Befund

Bildschirmfotos aus dem Tor `7a`, Fenster der App im fableOS-Desktop bei 1280 × 800:

1. [`editor-gesperrt.png`](../../berichte/7a/2026-12-07-13/editor-gesperrt.png): Im Figuren-Editor („Deine Figur“) liegt „Speichern“ unterhalb der sichtbaren Fläche, von der Fußzeile sind nur „Zufall“ und „Abbrechen“ zu sehen. Der Hinweis „Strickjacke ist noch nicht freigeschaltet. Webstuhl: 3 Wolle.“ ist nach der ersten Zeile abgeschnitten. Die Prüfung erreicht den Knopf nur durch Scrollen.
2. [`werkbank-gruppen.png`](../../berichte/7a/2026-12-07-13/werkbank-gruppen.png): In der Gruppenreihe der Werkbank bricht „Gegenstände“ in eine zweite Zeile um und zieht sich über die ganze Breite.

## Ziel

- Im Figuren-Editor sind „Zufall“, „Abbrechen“ und „Speichern“ in jeder unterstützten Fenstergröße ohne Scrollen sichtbar und bedienbar. Der Hinweis zu einem gesperrten Teil ist ganz lesbar. Lange Auswahllisten scrollen in ihrem eigenen Bereich, die Fußzeile bleibt stehen.
- Die Gruppenreihe der Herstelltafel wirkt geordnet: kein einzelner Knopf über die ganze Breite. Die Reihe darf umbrechen oder waagrecht scrollen, alle Ziele bleiben mindestens 44 × 44 CSS-Pixel groß.
- Geprüfte Größen: Desktop 1280 × 800 (Fenster der App wie im Store geöffnet), iPad Air quer 1180 × 820, Handy hochkant 390 × 844 und quer 844 × 390, die letzten drei mit Touch.
- Nichts anderes ändert sich: gleiche Auswahl, gleiche Datensätze, gleiche Tastaturbedienung und Fokusreihenfolge.

## Prüftor

- `browser/7u-editor.mjs` mit einem Store-Profil (Vorbild `browser/1u.mjs` und die Szene 7N in `browser/7a.mjs`): je Größe liegen die drei Knöpfe der Fußzeile vollständig im sichtbaren Bereich des Editors, der Hinweis zum gesperrten Teil ist nicht abgeschnitten (`scrollHeight` höchstens `clientHeight` oder gleichwertig gemessen), kein waagrechter Überlauf, Ziele mindestens 44 Pixel. Für die Werkbank: kein Gruppenknopf breiter als die halbe Reihe, solange mehr als ein Knopf in seiner Zeile Platz hat.
- Die Tore `1u`, `7n`, `7b`, `7a`, `2b`, `3ui` und `0b-u` bleiben grün, ebenso `node --test plan/glimmertal/tests/unit/`.
- Bildschirmfotos je Größe, von dir angesehen und beurteilt. Vorher und nachher im Bericht.

## Arbeitsweise

- Jeden Teilschritt selbst auf `glimmer/7u` committen. Kein Push.
- Browser nur kopflos (`HEADED` nicht gesetzt) und stumm, jedes Tor unter `python3 plan/glimmertal/tests/sperre.py`. Parallel läuft die Abnahme 7Q und belegt die Sperre oft lange. Warten ist kein Fehler.
- Aufruf eines Tors: `env -u HEADED GLIMMER_URL=http://127.0.0.1:8044 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright python3 plan/glimmertal/tests/phase2-pruefen.py --phase 7 <lauf> <tor …>`. Server: `python3 -m http.server 8044 --bind 127.0.0.1 --directory <Arbeitskopie>`.
- Keine absoluten Home-Pfade in committeten Dateien, `~` verwenden. Laufordner fremder Tore heißen `<datum>-7u-<nr>`.
- Bericht `berichte/7u-editor/<lauf>/BERICHT.md`: was geändert ist, Ergebnis je Tor und Größe, was nicht geprüft ist. Übergabe mit Ergebnis-Commit.
