# Aufträge für die Cutscenes

Anlass (23.12.2026): Der Nutzer lässt [cutscenes.md](../../cutscenes.md) komplett umsetzen. Ein Subagent je Stufe, jeder committet selbst, die Hauptsitzung sieht sich am Schluss das Endergebnis an. Es gibt also keine Integration, die hinter dir aufräumt: Deine Stufe ist erst fertig, wenn sie in der echten Partie läuft.

**Rahmen, Prüfen und Liefern gelten wie in Phase 6:** [Aufträge der Phase 6 · README](../phase-6/README.md), dazu die Zusätze der [Phase 7](../phase-7/README.md) („Nur anhängen“, „Bestehende Welten“, „Aufzählungen in Prüfungen“). Lies beide zuerst. Abweichend davon gilt das Folgende.

## Zweige und Reihenfolge

| Stufe | Zweig | Arbeitskopie unter `plan/glimmertal/.lokal/worktrees/` | Port | Startet nach |
| --- | --- | --- | --- | --- |
| A · System | `glimmer/cutscenes` | `cutscenes` | 8071 | – |
| B · Vorlagen und Prolog | `glimmer/cutscenes` | `cutscenes` | 8071 | A |
| C · Altwald | `glimmer/cs-c` | `cs-c` | 8073 | B |
| D · Spiegelsee | `glimmer/cs-d` | `cs-d` | 8074 | B |
| E · Kammgebirge | `glimmer/cs-e` | `cs-e` | 8075 | B |
| F · Dämmermoor | `glimmer/cs-f` | `cs-f` | 8076 | B |
| G · Finale | `glimmer/cs-g` | `cs-g` | 8077 | B |
| H · Feste | `glimmer/cs-h` | `cs-h` | 8078 | B |
| I · Nebengeschichten | `glimmer/cs-i` | `cs-i` | 8079 | B |
| J · Gesamtabnahme | `glimmer/cutscenes` | `cutscenes` | 8071 | C bis I |

- `glimmer/cutscenes` ist der gemeinsame Stand. Wer C bis I bearbeitet, legt Zweig und Arbeitskopie selbst davon an: `git worktree add plan/glimmertal/.lokal/worktrees/cs-c -b glimmer/cs-c glimmer/cutscenes`.
- **Zusammenführen (C bis I), selbst:** `glimmer/cutscenes` in den eigenen Zweig mergen, Konflikte so lösen, dass beide Seiten erhalten bleiben, reine Prüfungen und eigenes Tor wiederholen. Dann `git -C <Arbeitskopie cutscenes> merge --ff-only glimmer/cs-c`. Schlägt das fehl, war jemand schneller: von vorn. In der Arbeitskopie `cutscenes` sonst nichts ändern.
- `main` bekommt während der Arbeit keinen Spielcode. Dort arbeitet gleichzeitig eine andere Sitzung (Review und Korrekturplan) und spielt den Stand von `main`. Den Schluss-Merge nach `main` macht die Hauptsitzung.
- Ein belegter Port ist kein Grund, den fremden Prozess zu beenden. Nimm einen freien ab 8080 und nenne ihn im Bericht.

## Wer welche Dateien ändert

- **A** darf alles ändern, was das System braucht, auch `play.js`, `session.js`, `versions.js`, `content/catalog.js`, `../glimmer.js` und den Store-Katalog. A legt fest, wie eine Szene angemeldet wird, möglichst mit einer Zeile je Szene, damit sieben Stufen gleichzeitig arbeiten können.
- **B bis I** schreiben Szenen unter `content/scenes/`, ihre Anmeldung, den `parts`-Eintrag und ihre Prüfungen. Fehlt dem System etwas oder hat es einen Fehler, behebst du das dort selbst: klein, allgemein, rückwärtsverträglich, in einem eigenen Commit und mit einer Prüfung. Eine Szene bekommt keinen Sonderweg im System.
- Kapitelregeln und Spielstand bleiben unverändert (Grundregel 3).

## Verhältnis zum Korrekturplan

[korrekturen.md](../../korrekturen.md) enthält Lösungen aus dem Review. Der Nutzer hat sie noch nicht freigegeben, umgesetzt ist nichts. Deshalb gilt für alle Stufen:

- **Maßgeblich ist das Spiel, wie es auf `glimmer/cutscenes` läuft**, mit seinen heutigen Kapitelschritten, Ankern, Rätseln und Antworten. Setze keine Einträge aus dem Korrekturplan um: keine neuen Rätsel (G2), keine neue Prologfolge (G6), keine dritten Antworten oder Regeländerungen (G10), kein Brunnen in der Welt (G15), kein Herzblock (G17), kein Stamm (P2).
- **Texte aus G3** sind ein guter Vorschlag für S05 bis S24. Nimm sie als Ausgangspunkt, soweit sie zum heutigen Spiel und zur Person passen, und kürze oder ändere sie, wo die Szene es braucht. Jede Szene erklärt höchstens eine neue Sache.
- **Reaktionen aus G10** passen zu Entscheidungen in der Szene (S14 und weitere), aber nur für Antworten, die es heute schon gibt.
- **Szenen, die spätere Korrekturen überstehen:** Orte über Anker statt über feste Zellen. S06 und S07 setzen einander nicht voraus, ihre Reihenfolge könnte sich ändern. S16 und S21 nennen das Rätsel nicht im Einzelnen.
- **Brunnen (S26, S32):** Auf dem Marktplatz steht heute keiner. Spielt auf der Platzmitte und erwähnt ihn nicht, oder zeigt Schmuck nur im Bild. Die Abweichung vom Plan kommt in den Bericht.

## Abhaken

- Die Haken stehen auf `main`, denn dort liest der Nutzer den Plan. Bearbeite dafür nur `plan/glimmertal/cutscenes.md` im Hauptcheckout und committe genau diese Datei: `git commit -m "…" -- plan/glimmertal/cutscenes.md`. Auf den Arbeitszweigen bleibt die Datei unberührt, sonst gibt es Konflikte.
- Im Hauptcheckout änderst du sonst nichts. Dort liegen offene Änderungen einer anderen Sitzung: kein `git add -A`, kein `stash`, `reset` oder `checkout`. Bei `index.lock` kurz warten und wiederholen.
- Hake laufend ab, sobald ein Punkt gebaut, geprüft und committet ist, mit Datum und Commit. In der Tabelle „Überblick und Reihenfolge“ pflegst du „Stand“ deiner Stufe (`läuft`, `fertig · Datum · Commit`).
- Ein Haken ist eine Aussage über einen Nachweis. Was nicht geprüft ist, bleibt offen, mit einem halben Satz dahinter, was fehlt. Hör- und Sichtprobe durch die Spielerinnen und alles auf echten Geräten kann nur der Nutzer abhaken. Diese Punkte halten die nächste Stufe nicht auf.

## Arbeiten

- Du bearbeitest die Stufe selbst und startest keine weiteren Subagents.
- Committe jeden Teilschritt sofort auf deinem Zweig, mit der Schlusszeile `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Nichts pushen oder veröffentlichen.
- Lange Prüfläufe wartest du im Vordergrund ab (Bash mit `timeout` bis 600000, bei Bedarf wiederholt). Übergib nie, solange noch ein Lauf offen ist.
- Browserläufe immer über `sperre.py`, stumm und ohne Fenster. Die Sperre teilen sich alle Stufen: Bündele deine Läufe, prüfe vorher rein und in der Szenenwerkstatt, und halte sie nicht länger als nötig.
- Beende nur Prozesse, die du selbst gestartet hast.
- Sieh dir von jeder Szene Bilder aller Abschnitte selbst an, auf Handy hoch und quer, Tablet und Computer. Leg nur die aussagekräftigen Bilder als kleine JPG in den Bericht.
- Bericht unter `plan/glimmertal/berichte/cutscenes-<stufe>/<laufkennung>/BERICHT.md`.
- Texte: Deutsch, kurz, im Ton der Person, wie die bestehenden Kapitel und Dorfgespräche. Lies vorher, wie die Person bisher spricht. Keine Insider des Paares, keine angenommenen Vorlieben.

## Übergabe

Höchstens zwanzig Zeilen: Ergebnis-Commit, was läuft, Prüfungen in Zahlen, was offen oder ungeprüft ist, Entscheidungen, die der Nutzer kennen sollte. Dazu die zwei oder drei Bilder, die das Ergebnis am besten zeigen, als Pfad.
