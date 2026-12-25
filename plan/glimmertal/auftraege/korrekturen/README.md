# Korrekturen umsetzen · Auftrag, Prüfung, Merge

Anlass (24.12.2026): Der Nutzer hat beauftragt, alles aus [korrekturen.md](../../korrekturen.md) umzusetzen. Subagents bauen, je ein zweiter Subagent prüft den PR und vergibt 1 bis 3 Sterne. Bei 3 Sternen wird gemergt, sonst behebt ein neuer Subagent die Mängel, danach wird neu geprüft. Bei Einträgen mit „Entscheidung“ gilt die empfohlene Möglichkeit, bis der Nutzer etwas anderes sagt.

## Zweige

- **Ziel aller PRs ist `glimmer/korrekturen`, nie `main`.** `main` auf GitHub ist zugleich die öffentliche Seite. Niemand pusht oder mergt dorthin.
- Je Paket ein Zweig `glimmer/k<nr>` und eine Arbeitskopie `plan/glimmertal/.lokal/worktrees/k<nr>` unter dem Hauptverzeichnis, angelegt mit `git fetch origin && git worktree add -b glimmer/k<nr> <pfad> origin/glimmer/korrekturen`. Prüfer und Nachbesserer arbeiten in derselben Arbeitskopie weiter.
- Der Hauptcheckout, fremde Arbeitskopien und fremde Prozesse bleiben unangetastet.
- Kein Rebase, kein Force-Push: Commit-Kennungen stehen im Plan. Neuen Stand des Ziels mit `git merge origin/glimmer/korrekturen` holen.

## Umsetzen

1. Lies in `korrekturen.md` „Gemeinsame Regeln für die Umsetzung“ und deine Einträge vollständig, dazu die verlinkten Befunde und die passenden Abschnitte in `technik.md`. Zeilenangaben gelten für 1.0.1, inzwischen sind die Cutscenes (1.1, Protokoll 10) enthalten. Es zählen die Funktionsnamen. Bei Änderungen an der Geschichte gilt zusätzlich die `CLAUDE.md` im Wurzelverzeichnis.
2. Baue jeden Eintrag ganz, mit den Texten im Wortlaut. Weicht der Code vom Eintrag ab oder ist eine Angabe falsch, erfülle die Absicht und nenne die Abweichung im PR. Lass nichts still weg.
3. Neue Dateien der App gehören in `parts` in `assets/js/os/store/catalog/spiele.js`. Tabellen (Blöcke, Gegenstände, Klänge, Kacheln) wachsen nur am Ende. Die Zahlen in `versions.js` ändert nur das Paket, dessen Auftrag das ausdrücklich nennt.
4. Halte Änderungen eng. Andere Pakete arbeiten gleichzeitig an `play.js`, `session.js` und `ui/hud.js`: nichts umsortieren, nichts umformatieren.
5. Committe jeden fertigen Eintrag einzeln, Betreff `Korrekturen <Kennung>: <was jetzt gilt>`.
6. Die unter „Fertig, wenn“ genannten Prüfungen gehören dazu. Eine Prüfung, die es nur an echten Geräten gibt (0T), wird als offen genannt und nicht behauptet.
7. Setze keine Haken in `korrekturen.md`. Das tut der Prüfer.
8. Zum Schluss: Ziel hineinmergen, alles aus „Prüfen“ laufen lassen, pushen, PR gegen `glimmer/korrekturen` öffnen. Der PR nennt je Eintrag, was gebaut ist, den Beleg für jeden Punkt aus „Fertig, wenn“, Abweichungen und Offenes.

## Prüfen

- `node --test plan/glimmertal/tests/unit/` und `node plan/glimmertal/tests/szenen/pruefen.mjs alle` sind immer grün.
- Dazu die neuen Browserprüfungen und die vorhandenen Tore, deren Bereich der Zweig ändert. Die ganze Prüfreihe läuft nur in der Abnahme je Stufe.
- Eigener Server auf dem zugeteilten Port, als Hintergrundaufgabe in genau dieser Form: `python3 -m http.server <port> --bind 127.0.0.1 --directory <Arbeitskopie>`. Am Ende nur diesen eigenen Server beenden.
- `GLIMMER_ROOT` ist die Arbeitskopie, `GLIMMER_URL` der eigene Port, `GLIMMER_PLAYWRIGHT=/Users/fsenftleben/Projekte/Privat/Fable5_2Test/plan/glimmertal/tests/node_modules/playwright`.
- Läufe mit zwei Profilen oder Zeitmessung immer unter `tests/sperre.py`. Kurze Läufe mit einem Profil gehen ohne. Alles bleibt stumm (`GLIMMER_TON` nicht setzen).
- Lange Läufe im Vordergrund abwarten (Bash mit `timeout` bis 600000 ms, sonst im Hintergrund mit Protokolldatei starten und in Vordergrundaufrufen auf das Ende warten). Erst mit fertigem Ergebnis übergeben.
- **Last begrenzen.** Mehrere Pakete teilen sich den Rechner, bei Last über 40 reißen Zeitgrenzen und Läufe müssen wiederholt werden. Reine Prüfungen deshalb mit `node --test --test-concurrency=4 plan/glimmertal/tests/unit/`, je Arbeitskopie höchstens ein Prüflauf zugleich, und alle Tore eines Durchgangs gebündelt in einem einzigen Aufruf unter der Sperre. Das Ziel nur einmal kurz vor dem PR hineinmergen und danach nur Tore wiederholen, deren Bereich sich dadurch geändert hat.
- Prozesse nur über die eigene Prozessnummer beenden, Dateien nur mit vollständigem Pfad löschen.
- Ist ein Tor rot, erst am unveränderten Ziel gegenprüfen, ob es dort auch rot ist. Prüfungen werden nur angepasst, wenn der Eintrag das Verhalten ändert, und nie abgeschwächt.
- Von neuen Laufbelegen nur `BERICHT.md`, Messwerte und wenige aussagekräftige Bilder committen.

## Bewerten

Der Prüfer hat nichts von dem Paket gebaut. Er liest die Einträge, dann den ganzen Diff, lässt die Prüfungen selbst laufen und probiert das Verhalten im Browser aus, wo es sichtbar ist. Er ändert keinen Code.

- **3 Sterne:** Jeder Eintrag ist ganz umgesetzt, jeder lokal prüfbare Punkt aus „Fertig, wenn“ belegt, kein Fehler gefunden, der behoben gehört.
- **2 Sterne:** Im Kern richtig, aber mit Mängeln, die vor dem Merge weg müssen.
- **1 Stern:** Ein Eintrag fehlt, wirkt nicht oder macht Bestehendes kaputt.

Das Ergebnis steht als PR-Kommentar: erste Zeile `Bewertung: ★★★`, `★★☆` oder `★☆☆`, dann je Eintrag ein Satz mit Beleg, dann nummerierte Mängel mit Datei, Zeile, Auslöser und Folge. Geschmacksfragen sind als Hinweis markiert und kosten keinen Stern.

**Bei 3 Sternen** setzt der Prüfer die Haken in `korrekturen.md` (`· TT.MM.JJJJ · <commit>`), lässt `zusammensetzen.py` laufen, holt den neuesten Stand des Ziels, wiederholt bei Änderungen die reinen Prüfungen und mergt mit `gh pr merge <nr> --merge`. Einen Konflikt löst er nur selbst, wenn er bloß Haken oder benachbarte Anhänge betrifft. Sonst nennt er ihn als Mangel und vergibt 2 Sterne. Nach dem Merge entfernt er die Arbeitskopie.

**Bei 1 oder 2 Sternen** wird nicht gemergt. Ein neuer Subagent behebt alle nummerierten Mängel auf demselben Zweig und antwortet im PR je Nummer. Danach prüft wieder ein anderer.

**Alles steht im PR (Vorgabe des Nutzers, 24.12.2026).** Jede Prüfrunde wird als eigener Kommentar gepostet (`gh pr comment <nr> --body-file <datei>`), auch bei 3 Sternen und vor dem Merge. Der Nachbesserer postet nach dem Push einen kurzen Kommentar, was er je Mangel getan hat, mit Commit. Darauf folgt die nächste Prüfrunde als neuer Kommentar, bis 3 Sterne erreicht sind. Dann darf gemergt werden.

## Pakete

| Nr. | Einträge | Port | Nach |
|---|---|---|---|
| k01 | N1, N9, N6, Router-Tor aus P1 | 8101 | |
| k02 | N3, B8, N2, N8, N5 | 8102 | |
| k03 | S1, S5, S8, S9, S11 | 8103 | |
| k04 | B11, B2, B20, B5 | 8104 | |
| k05 | S7, S13, B3, B6, P3 | 8105 | |
| k06 | D1 | 8106 | |
| k07 | N4 | 8107 | k01, k02 |
| k08 | S3, S4, S6, S10, S12, S2 | 8108 | k02, k03 |
| k09 | P1: Hilfsdatei, Maus- und Touch-Tor | 8109 | k04, k05 |
| k10 | B17, B9, B12, B4, B10, B7 | 8110 | k04 |
| k11 | B1, B16, G1, G24, G7 | 8111 | k10 |
| k12 | G13, B13, B19, G12, G20 | 8112 | k04 |
| k13 | B24, B25, B26, B27 | 8113 | k11 |
| k14 | H3, B18, H15, N10, B14, H10, H21 | 8114 | k04, k02 |
| k15 | H19, H16, H17, H18, H20, H22 | 8115 | k13, k14 |
| k16 | D3, D7, D4, D8, D9, D12, D10 | 8116 | |
| k17 | D5, D6, W10, W11, W12, N7 | 8117 | k02 |
| k18 | D2, D11 | 8118 | k06 |
| k19 | B15, B21, B22, B23 | 8119 | k05 |
| k20 | Abnahme der Stufen 1 und 2 | 8120 | k01 bis k19 |
| k21 | Zahlen in `versions.js`, Migration 5 → 6 als Gerüst, Musterwelt 1.1 | 8121 | k20 |
| k22 | H1, H6, H4, H5 | 8122 | k21 |
| k23 | H7, H8, H9, H11, H12, H13, H14 | 8123 | k21 |
| k24 | W1, W4, W8 | 8124 | k21 |
| k25 | W5, W6, G16, W7, W9 | 8125 | k21 |
| k26 | P2, G17, G15, G14 | 8126 | k21 |
| k27 | W2, G10 | 8127 | k24, k25 |
| k28 | G8, G4, G11, G19 | 8128 | k21 |
| k29 | G5, G6, H2 | 8129 | k28 |
| k30 | G2 | 8130 | k27 |
| k31 | G3, W3, G18 | 8131 | k24, k29 |
| k32 | G22, G21, G23 | 8132 | k22, k26, k29 |
| k33 | G9 | 8133 | k32 |
| k34 | G25 | 8134 | k32 |
| k35 | P1: Stoff-, Kampf- und Dorfabläufe, dann Abnahme der Stufen 3 bis 5 | 8135 | alle |
