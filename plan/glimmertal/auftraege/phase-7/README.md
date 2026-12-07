# Aufträge der Phase 7 · Feinschliff zur Vollversion

Die Pakete schließen die Lücken aus dem [Soll-Ist-Abgleich vom 07.12.2026](../../berichte/2026-12-07-soll-ist.md). Vertrag: [technik.md](../../technik.md) Abschnitt 16.

**Rahmen, Prüfen und Liefern gelten wörtlich wie in Phase 6:** [Aufträge der Phase 6 · README](../phase-6/README.md). Lies diese Datei zuerst. Der Integration gehören auch hier `versions.js`, `content/catalog.js`, `session.js`, `play.js`, `hof.js`, `../glimmer.js` und der Store-Katalog.

Zusätzlich für Phase 7:

- **Nur anhängen.** Blocktabelle, Gegenstände, Rezepte, Pflanzen, Klangnamen und Atlaskacheln wachsen am Ende. Bestehende Kennungen und ihre Reihenfolge bleiben, weil ausgelieferte Welten und Musterwelten darauf verweisen. Mehrere Pakete hängen gleichzeitig an dieselben Tabellen an. Halte deine Anhänge als zusammenhängenden Block mit einer Kommentarzeile deines Pakets, damit die Integration sie ohne Rätselraten zusammenführt.
- **Bestehende Welten.** Jede Musterwelt unter `plan/glimmertal/tests/fixtures/saves/` bleibt ladbar und spielbar. Neue Datensätze fehlen in alten Welten: Regeln und Ansichten gehen damit um.
- **Aufzählungen in Prüfungen.** Mehrere bestehende Prüfungen zählen Blöcke, Lichtquellen, Kacheln, Symbole oder Klangnamen ab (etwa `unit/2r.test.mjs`, `unit/2t.test.mjs`, `unit/2u-symbole.test.mjs`). Gleiche sie mit ab und nenne die Anpassung im Bericht.

Pakete: [7W · Wildnis](7w.md) · [7T · Klang und Musik](7t.md) · [7F · Pflanzen und Glimmerwesen](7f.md) · [7G · Küche, Werkzeug und Vorkommen](7g.md) · [7N · Namen, Kleidung und Tageslänge](7n.md) · [7B · Baustoffe und Möbel](7b.md) · [7K · Gefahr und Kampf](7k.md) · [7M · Karte und Geschichte](7m.md). Anschluss und Abnahme: [7A · Anschluss an die Partie](7a.md) mit [Fortsetzung](7a-fortsetzung.md) · [7U-Editor · Figuren-Editor passt ins Fenster](7u-editor.md) · [7Q · Abnahme der Vollversion](7q.md)
