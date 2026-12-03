# Zusammenführung vom 03.12.2026

Ausgehend von `beebe47` liefen drei Sol-Subagenten auf den lokalen Branches `glimmer/3b`, `glimmer/3d` und `glimmer/3k`. Übernommen sind der [Ortsbauplan](../../3b/2026-12-03-02/README.md), die [Tagesrouten und Spielregeln](../../3d/2026-12-03-02/BERICHT.md), die [Läden](../../3k/uebergabe.md) und die [Dialogtafel](../../3u/uebergabe.md).

Das Store-Paket 0.7 verwendet Protokoll 5 für die neuen Dorfaktionen. Der Baumeister bietet Hof und Dorf an. Beide Figuren beginnen eine Testwelt an den Startankern des gewählten Orts. Bei einem älteren Hof ergänzt das Spiel Lindhain beim Aufbau der Blockwelt. Vorhandene Ortsentwürfe und Blockänderungen haben Vorrang. Der gespeicherte Stand und seine Prüfsumme bleiben beim bloßen Öffnen erhalten.

Aufruf im Hauptverzeichnis unter macOS mit Node 26: `node --test plan/glimmertal/tests/unit/`. Der [erste Lauf](node.txt) meldete zwei veraltete Erwartungen. Das Wasserbecken bringt eine zusätzliche Quelle, und der früher dunkle Wiesenpunkt am nördlichen Hofrand wird jetzt durch das Dorftor beleuchtet. Die Prüfungen zählen Hofquellen und Dorfbecken getrennt und messen auch eine weiterhin dunkle Wiese. Wiederholung und Store-Abnahme folgen.
