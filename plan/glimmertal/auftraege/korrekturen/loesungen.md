# Lösungen zum Review vom 22.12.2026 ausarbeiten

Anlass (23.12.2026): Der Nutzer möchte ein einziges, abhakbares Dokument mit einer Lösung zu jedem Befund aus dem [Review](../../berichte/review/2026-12-22/BERICHT.md). **Jetzt entstehen nur die Lösungen. Umgesetzt wird nichts:** kein Spielcode, keine Prüfungen, keine anderen Pläne.

Ergebnis ist `plan/glimmertal/korrekturen.md`, zusammengesetzt aus den Teilen der Bearbeiter. Jeder schreibt genau eine Datei: `plan/glimmertal/.lokal/korrekturen/<teil>.md` (von Git ignoriert, nicht committen).

## Zuteilung

Jeder Befund gehört genau einem Teil. Gleiche Befunde aus mehreren Berichten bekommen **eine** gemeinsame Lösung.

| Teil | Kürzel | Befunde |
| --- | --- | --- |
| `netz` | N | NETZ-01 bis NETZ-07, NETZ-09 bis NETZ-12, SPEI-07 |
| `speicher` | S | SPEI-01 bis SPEI-06, SPEI-08 bis SPEI-14, NETZ-08 |
| `bedienung` | B | BED-01 bis BED-03, BED-05 bis BED-19, GES-10, GES-12, GESCH-06, GESCH-10, GESCH-15, GESCH-22, GESCH-25, SP1-01 bis SP1-04, SP1-06, SP1-10, SP1-17, SP1-20, SP1-21, SP1-23 |
| `geschichte` | G | GESCH-01 bis GESCH-05, GESCH-07, GESCH-09, GESCH-12 bis GESCH-14, GESCH-16 bis GESCH-21, GESCH-23, GESCH-24, BED-04, GES-01, GES-02, GES-05, GES-06, GES-14, SP1-05, SP1-07, SP1-09, SP1-11, SP1-14 bis SP1-16, SP1-22, SP1-25, SP1-26 |
| `hof` | H | HOF-01 bis HOF-15, GES-04, GES-07, GES-13, GESCH-11, SP1-19, SP1-24, SP1-27 |
| `welt` | W | WELT-01 bis WELT-11, GES-03, GESCH-08, SP1-08, SP1-13, SP1-28, SP1-12, BILD-14 |
| `bild-ton` | D | BILD-01 bis BILD-13, BILD-15, GES-09, SP1-18 |
| `gesamt` | P | GES-08, GES-11, GES-15 |

Befunde aus `spiel-2` und `spass` kommen später dazu.

## Form

Die Datei enthält nur Einträge, keine Einleitung und keine Überschriften. Reihenfolge: das Wichtigste zuerst.

```md
- [ ] **N1 · Der Antwortcode gilt fünf Minuten, auch über zwei Internetanschlüsse**
  - **Behebt:** NETZ-01 (kritisch)
  - **Lösung:** Was sich ändert und wie, so genau, dass ein anderes Modell es ohne Rückfrage umsetzen kann: Funktion, Regel, neue Werte, Texte im Wortlaut.
  - **Dateien:** `net/peer.js:153`, `ui/lobby.js`
  - **Fertig, wenn:** beobachtbares Verhalten und die Prüfung, die es belegt.
  - **Umfang:** klein · **Braucht:** nichts
```

- Titel: was danach gilt, nicht was heute falsch ist.
- **Umfang:** `klein` (eine Stelle), `mittel` (mehrere Dateien, ein Paket), `groß` (neues System oder viel Inhalt). Keine Zeitangaben. Ein großer Eintrag darf Teilschritte als eingerückte `- [ ]` tragen.
- **Braucht:** Kürzel anderer Einträge oder Pakete aus [cutscenes.md](../../cutscenes.md), sonst `nichts`.
- **Verträglichkeit:** nur wenn Spielstand, Netzprotokoll, Inhaltsstand oder Generator betroffen sind. Dann: Was passiert mit bestehenden Welten, welche Zahl in `versions.js` steigt, ist eine Migration nötig? Bestehende Welten müssen weiter funktionieren.
- **Entscheidung:** nur wenn der Nutzer etwas entscheiden muss, weil es das Spiel spürbar verändert oder viel Umfang hat. Höchstens drei Möglichkeiten, die empfohlene zuerst und begründet. Die Lösung beschreibt die empfohlene.
- Kennungen der Befunde ausschreiben, keine Bereiche (`HOF-01, HOF-02`), damit ein Programm die Vollständigkeit prüfen kann. Die Schwere des höchsten Befunds in Klammern dahinter.

## Regeln

- **Jeder zugeteilte Befund steht in genau einem Eintrag.** Auch niedrige. Soll etwas bewusst so bleiben, steht das als Lösung mit Begründung da.
- Die Ursache beheben, nicht das Symptom. Die kleinste Lösung nehmen, die das Problem wirklich löst. Vorhandenes im Code nutzen, vorher nachsehen.
- Die Lösung am heutigen Code prüfen: Gibt es die Funktion, trägt der Aufrufer das, bricht eine bestehende Prüfung (`tests/unit`, `tests/browser`)? Vermutungen als solche kennzeichnen. Kleine Proben in eigenen Skripten unter `.lokal/korrekturen/` sind erlaubt, wenn die Lösung davon abhängt. Kein Browserlauf mit zwei Profilen: Durchlauf 2 läuft noch.
- Zwei laufende Vorhaben beachten: [cutscenes.md](../../cutscenes.md) ist beschlossen (Kamera, Stimmen, 32 Szenen). Was dort gelöst wird, nicht doppelt bauen, sondern verweisen und nur die Lücke füllen. Der Branch `glimmer/vollbild` (1.0.1) ändert `glimmer.js`, `session.js`, `ui/input.js`, `ui/start.js`, `versions.js` und bringt `ui/fullscreen.js`: `git diff main...glimmer/vollbild -- assets`.
- Eckpunkte des Spiels stehen fest: nur zu zweit, Computer und Tablet gleichwertig, Wer fällt, verliert nie Gegenstände, „Friedlich“ jederzeit umschaltbar, Gespräche laufen am Telefon.
- Deutsch, klare kurze Sätze.
- Berührt eine Lösung den Bereich eines anderen Teils, dort nachsehen und den Eintrag nennen, sonst in der Übergabe erwähnen.

Übergabe: Zahl der Einträge, die Einträge mit **Entscheidung** in je einer Zeile, Überschneidungen mit anderen Teilen, unsichere Lösungen. Kurz.
