# Auftrag 6I-Store · Store-Prüftor der Phase 6 und Musterwelt 0.95

Rahmen, Prüfen und Liefern: [README](README.md). Rolle Q (Prüfung) im Auftrag der Integration. Vertrag: [technik.md](../../technik.md) 15 (ganz), 16.2 und 16.11, dazu die Berichte der Lieferungen [6FIN](../../berichte/6fin), [6D](../../berichte/6d), [6S](../../berichte/6s), [6U](../../berichte/6u), [6P](../../berichte/6p/2026-12-07-03/BERICHT.md), [7W](../../berichte/7w/2026-12-07-02/BERICHT.md).

- **Arbeitskopie:** `plan/glimmertal/.lokal/worktrees/6i`, Branch `glimmer/6i`, Port **8036**. Für `3i-update.mjs` zusätzlich `GLIMMER_UPDATE_PORT=8038`.
- **Stand:** Der Basis-Commit enthält Phase 5, 6S, 6D, 6FIN, 6U, 6P, 7T und 7W an Partie und Katalog angeschlossen, Fassung `0.95`, Protokoll 8, Inhaltsstand 5. Neue Geschichtswelten aus dem Startmenü entstehen mit Generator 2 (Wildnis), alle anderen Welten mit Generator 1.
- **Deine Dateien:** `plan/glimmertal/tests/browser/6i.mjs`, bei Bedarf `plan/glimmertal/tests/browser/6i-hilfen.mjs`, die Musterwelt unter `plan/glimmertal/tests/fixtures/saves/` und dein Bericht unter `plan/glimmertal/berichte/6i-store/`. `plan/glimmertal/tests/browser/3i-update.mjs` nur, soweit der Schritt 0.9 → 0.95 es verlangt.

## Ziel

Die Abnahme der Phase 6 aus dem [Spielplan](../../../glimmertal.md): „Die ganze Geschichte ist von der Bruchlandung bis zum Leuchtbaum spielbar, und danach gibt es weiter etwas zu tun.“ Dazu das Prüftor der Zeile 6 in Abschnitt 9.4: „Ein Bauwerk kopieren und spiegeln. Nach dem Abspann die Gastgeberrolle wechseln, Hof und Himmelsinseln besuchen und ein Fest auslösen.“ Vorbild für Aufbau, Profile, Einladung und Belege ist `browser/5i.mjs`. Hilfen findest du in `6fin.mjs`, `6u.mjs`, `6d.mjs`, `6p.mjs` und `7w.mjs`.

`browser/6i.mjs` prüft mit zwei frischen Store-Profilen und echter Verbindung zwischen ihnen:

1. **Store.** Beide Profile installieren Glimmertal aus dem lokalen Store. Installiert ist `0.95`, das Paket ist offline vollständig.
2. **Finale, friedlich.** A importiert die Musterwelt `fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world` (hebt beim Öffnen auf Inhaltsstand 5) und lädt ein, B tritt bei. Beide spielen das Kapitel `finale` vom Schritt `start` bis `abspann`: Ballon ausrüsten, Fahrt zu den Inseln, Harfen, Wächter auf dem friedlichen Weg, Krone, Herz. Jeder Schritt wird über die Bedienung der Partie ausgelöst, die die Spielerinnen nutzen (Benutzen, Zustimmen, Gaben). Prüfhilfen dürfen Figuren versetzen und Material geben, wie `5i.mjs` es tut. Der Abspann erscheint auf beiden Geräten genau einmal und lässt sich danach im Tagebuch wiedersehen.
3. **Finale, im Kampf.** Dieselbe Musterwelt ein zweites Mal als eigene Welt, diesmal der Weg mit Kampf. Beide Wege enden mit denselben Fortschrittskennungen.
4. **Freies Formen.** Nach dem Abspann am Hof ein kleines, unsymmetrisches Bauwerk errichten, mit zwei Ecken kopieren, als Blaupause speichern, daneben gedreht und gespiegelt setzen. Zellen und Materialverbrauch stimmen auf beiden Geräten, die Blaupause steht im Tagebuch, Löschen fragt nach.
5. **Rollenwechsel.** Gemeinsam sichern, beide ins Menü, B öffnet als Gastgeberin, A tritt bei. Gleicher Fingerabdruck, Kapitel `folgejahr` läuft, die Blaupause ist da. Beide besuchen den Hof und (mit dem Ballon) die Himmelsinseln.
6. **Folgejahr.** Ein Fest auslösen (Uhr über die Prüfhilfe vorstellen wie `3i-fest.mjs` und `6d.mjs`), ein Schritt einer Nebengeschichte, die Musik wechselt zum Fest.
7. **Musterwelt 0.95.** Die Welt nach Schritt 6 exportieren und als `fixtures/saves/lindhain-nach-dem-abspann-0.95.glimmertal.world` mit `.expect.json` (Revision, Hash, Kapitelstände, Blaupause) ablegen.
8. **Neue Welt.** A legt im Startmenü eine neue Welt an, B tritt bei: Generator 2, Inhaltsstand 5, beide stehen am Hof, der Prolog beginnt. Eine Schatzkiste der Wildnis öffnen und eine Inschrift lesen: Beute und Datensatz auf beiden Geräten, die Meldung ist lesbar, nach Sichern und erneutem Öffnen bleibt beides.
9. Die Konsole beider Profile bleibt ohne Unerwartetes. Bildschirmfotos an jeder Station, von dir angesehen.

Dazu das **Offline-Update:** `GLIMMER_UPDATE_PORT=8038 … node plan/glimmertal/tests/browser/3i-update.mjs <dein HEAD> 48256ef` (0.9 aus `main` → 0.95): bestehende Koop-Welt, Store aktualisieren, offline starten, Welt öffnet auf Inhaltsstand 5.

## Fehler im Spiel

Dieses Tor ist der erste echte Durchlauf der Phase 6 mit Store, zwei Geräten und echten Regeln. Rechne mit Fehlern im Zusammenspiel.

- Fehler in Fachdateien (`sim/`, `content/`, `ui/`, `world/`, `render/`, `audio/`, `save/`) behebst du mit der kleinsten Änderung, einer reinen Prüfung dazu und einem eigenen Commit je Fehler.
- Fehler in den Dateien der Integration (`play.js`, `session.js`, `hof.js`, `state.js`, `versions.js`, `content/catalog.js`, `spiele.js`) behebst du ebenfalls auf deinem Branch in einem eigenen Commit je Fehler und nennst im Bericht Fundstelle, Ursache und Beleg. Die Integration prüft diese Commits einzeln.
- Schwäche keine Erwartung ab, um einen Lauf grün zu bekommen. Eine Prüfung, die an einer Frist unter Last scheitert, ist ein Befund zur Prüfung, kein Fehler im Spiel. Benenne den Unterschied.

## Prüftor

- `6i.mjs` läuft zweimal hintereinander vollständig grün, kopflos und stumm.
- `3i-update.mjs` 0.9 → 0.95 grün.
- `node --test plan/glimmertal/tests/unit/` grün (am Basis-Commit 634 von 634).
- Vor der Lieferung `glimmer/int` in deinen Branch zusammenführen und beides wiederholen.
- Der Bericht nennt je Station, was geprüft ist und was nicht, und jede Stelle, an der eine Prüfhilfe statt der Bedienung benutzt wurde.
