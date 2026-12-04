# 5MOOR · Dämmermoor · 04.12.2026

Basis `e28ee95` (0.8 mit den gemeinsamen Regeln aus 5G). Die Lichtung liegt südwestlich des Hofs, Ursprung `[-36,12,16]`, Größe `[20,24,20]`. Der Kiesweg bei x = −18 schließt an das Hofplateau an. Gegabelte Bohlenwege führen zu zwei Laternenstationen. Das Gatter öffnet sich erst nach Zustimmung an beiden Stationen. Eine Steinfigur mit Laterne markiert die Begegnung mit der verlorenen Former-Wächterin.

Das Kapitel `daemmermoor` in Format 2 setzt das abgeschlossene Kapitel `kammgebirge` voraus. Bei `moorlichter` sind `mark` und `partnerMark` die Anker `moorlicht-west` und `moorlicht-ost`. `openPassage` entfernt sechs Zaunzellen relativ zum Westanker. Regulär lösen die Figuren den Schatten im Wechsel. Friedlich müssen sich beide auf „Heimleuchten“ einigen. Danach gibt die gemeinsame Annahme einmalig `ability.lichtsaat = { from: 'daemmermoor' }` aus.

Die [Paket-Prüfszene](../../../tests/browser/pages/5moor.html) läuft auf Port 8003. Sie lädt den [abgeschlossenen 0.8-Musterhof](../../4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world), ergänzt die Ortsdaten und verwendet für den Vorgänger einen vorbereiteten Abschluss. Die Ortswahl der Szene setzt die Figuren an die Anker. Der echte Renderer zeigt Nebel vor dem Öffnen und klare Sicht danach. Der Welt-Codec prüft Wiederaufnahme und Haltbarkeit der Gabe. Zwei Spielweisen liefen headless in getrennten frischen Chromium-Kontexten. Beide erreichten denselben Abschluss, siehe [Messwerte](messwerte.json) und [Browserprotokoll](browser.txt).

```sh
python3 -m http.server 8003 --bind 127.0.0.1
env -u HEADED GLIMMER_URL=http://127.0.0.1:8003 node plan/glimmertal/tests/browser/5moor.mjs
node --test plan/glimmertal/tests/unit/5moor.test.mjs
```

Der Browserlauf verwendet Playwright 1.65.1 aus der [Prüfumgebung](../../../tests/README.md). Alternativ kann `GLIMMER_PLAYWRIGHT` auf dessen Paketordner zeigen. Die [vier Pakettests](../2026-12-04-01/unit.txt) liefen mit Node v26.13.1 auf macOS (arm64). Sie prüfen durchgängigen Boden und freien Kopfraum in der Musterwelt, Vorgängersperre, beide Spielweisen, Neuladen, Wiederprüfung der ersten Station vor der zweiten Zustimmung, Revisionsgleichheit beider Simulationen sowie den Erhalt eines eigenen Blocks im Zielbereich.

Der erste Browserlauf vom 03.12. hielt bei der Überprüfung des neu geladenen Stands an. Der Codec sortierte die Mooranker nach ID. Die Quelldaten verwenden seitdem dieselbe Reihenfolge. Der dritte Lauf hielt nach einem falschen Zugriff auf die Weather-Statistik an. Das Ortergebnis vom 04.12. nutzt eine um zwei Blöcke schmalere Grundfläche, damit die Ortsgrenzen des Hofs frei bleiben.

Die Integration übernimmt Katalog, Store, ortsbezogenen Produktnebel, den tatsächlichen Vorgänger und die Anwendung der Lichtsaat am Hof samt Wirkung nach Wiederaufnahme.
