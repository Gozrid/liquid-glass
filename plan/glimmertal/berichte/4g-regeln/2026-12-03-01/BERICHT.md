# 4G · Hostregeln · Lauf 2026-12-03-01

Lokale Prüfung auf Darwin arm64 mit Node v26.13.1 gegen Basis `8970878`. Die Tests befüllen eine eigene Rasterwelt und verwenden den Blickstrahl und den Aktionspfad der Spielsimulation. Ein zweites Simulationsobjekt übernimmt jedes Delta und prüft auf denselben bestätigten Stand.

- `node --test plan/glimmertal/tests/unit/4g-regeln.test.mjs`: 6 von 6 bestanden. [Laufprotokoll](4g.log)
- `node --test --test-name-pattern 'Kapitel:|validateChapter: fadenprobe|withChapter:|chapterView:|Ort hofprobe:|Echte Welt:' plan/glimmertal/tests/unit/1k-g.test.mjs`: 13 von 13 bestanden. Die ausgeschlossene Negativprobe für unbekannte Formate verwendet aus 1K noch die inzwischen belegte Fassung 2. Die Integrationsänderung zieht sie auf eine unbelegte Fassung um. [Laufprotokoll](1k-g.log)

## Schnittstelle

`withStory(rules, chapters, { anchor, peaceful })` registriert Kapitelaktionen der Fassung 2 und behält die Hofprobe der Fassung 1 bei. `chapters` ist eine Liste oder ein Katalog. `anchor(placeId, anchorId)` liefert eine absolute Weltzelle. Die Simulation reicht den Weltblickstrahl als `physics.raycast` hinein. `peaceful` ist ein Boolean oder ein Getter der aktuellen Spielweise. Bei `validateChapter(chapter, { blocks, validatePlace, places })` kann `places` die bereits vorhandenen Weltorte für Ankerverweise enthalten.

- `story.agree` mit `{ chapterId, stepId, purpose }` nimmt die Einzelwahl der handelnden Figur. `step` bestätigt den regulären Kapitelschritt und `start` startet das Kapitel. `relocate` verlangt zusätzlich `target: [x, y, z]`. `riddle` verlangt `choice` aus den Wächterdaten.
- `story.strike` mit `{ chapterId, stepId }` zählt einen Treffer bei alternierender Rollenfolge, solange beide den Wächter erreichen und sehen. Im friedlichen Modus schließen beide mit übereinstimmender richtiger Wahl denselben Wächterschritt ab.
- Die Sitzung legt `records.story[chapterId] = { step, done: [] }` an. Wahlen stehen als `votes[purpose][actorId]` im Datensatz. Die Versetzung speichert `stone` und leert die Wahlen. Der Start erhält damit zwei neue Zustimmungen. Die bestätigte Revision enthält die laufenden Figurenpositionen.
- `storyView(chapters, state, actorId, { anchor, peaceful })` liefert den sichtbaren Schritt inklusive absoluter Markierung, Wahlen und Wächterstand. Für die Hofprobe steht weiterhin `chapterView` bereit. Die Wächtersicht enthält die auswählbaren Antworten.
- `bridge` setzt vereinbarte feste Brückenblöcke in freie Zellen relativ zum Anker. Vorhandene feste Bauzellen bleiben belegt. Fremde nichtfeste Blöcke und Figuren in zu füllenden Zellen verhindern die gesamte Änderung. Die im Kapitel ausgewiesenen Plankenkosten pro Figur gelten als fester Reparaturbeitrag. Brückenzellen, Bestände und Fortschritt kommen in dieselbe Revision.
- Glimmerfaden und Formstab stehen einmalig als gemeinsamer Datensatz `ability` für beide Figuren zur Verfügung. Beim Laden bleibt eine offene Wahl oder ein erster Treffer erhalten. Alte Aktionsnummern sowie neue Aktionen für einen beendeten Schritt wiederholen die Gabe nicht.

Die Läufe verwenden eigene Kapiteldaten. Die Prüfung mit den auslieferbaren Ortsdaten und in der spielbaren Szene erfolgt im Integrationslauf.
