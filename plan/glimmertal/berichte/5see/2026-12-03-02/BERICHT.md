# 5SEE · Spiegelsee · 03.12.2026

5SEE liefert den Spiegelsee südlich des Hofs, das Kapitel „Was der See vergisst“ und eine spielbare Draufsicht für zwei Figuren. Fischer Ole führt per Nachricht zum versunkenen Dorf. Zwei Uferwege führen zu gegenüberliegenden Hebeln. Das Gatter öffnet den Steg zum Glockenturm und seinem Wächter. Beide Figuren können die Wasserform annehmen.

## Geprüfter Stand

Paketbranch `glimmer/5see` auf dem gemeinsamen Regelstand `e28ee95`. Eingabe ist die [0.8-Musterwelt mit abgeschlossenem Altwald](../../4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world). Die Prüfszene ergänzt den Ort und den neuen Kapitelstand und stellt beide Figuren einmalig an den Eingang bei `[0,20,16]` und `[1,20,16]`. Danach bewegen sich beide mit der unveränderten Kollisionsphysik. Kapitel, Zustimmungen, Effekte und Speicherformat laufen über die Produktmodule.

Der Pakettest prüft fünf Fälle. Beide Uferwege sind begehbar, zwei Stimmen auf derselben Seite genügen nicht, eine verlassene Station verhindert das Öffnen, und der zweite erreichbare Hebel entfernt alle sechs Gatterzellen in derselben Revision wie der Kapitelwechsel. Der Steg führt danach bis zum Wächter. Falsche Kombinationen im Rätsel und ein unmittelbar wiederholter Treffer im Wechselmodus bleiben ohne Schrittwechsel. Die Gatteröffnung und die gemeinsame Freischaltung überstehen Export und erneutes Laden. [Node-Protokoll](node.txt)

Die Browserprobe steuert beide Figuren per Klick auf der Karte. Nach dem Start stimmen sie an den gegenüberliegenden Ufern zu, laufen über den Steg und wählen im Friedlich-Modus gemeinsam „Wasser ableiten“. Die Gabe ist nach dem Neuaufbau der Simulation verfügbar. Playwright meldete keine Konsolenfehler. [Uferhebel](beide-ufer.png) · [Wasserform](wasserform.png)

## Wiederholen

Umgebung war macOS, Node v26.13.1, Playwright 1.65.1 und dessen Chromium, headless. Der Test legt unter `plan/glimmertal/.lokal/profile/5see/` ein frisches, privates Profil an.

```sh
node --test plan/glimmertal/tests/unit/5see.test.mjs
python3 -m http.server 8001 --bind 127.0.0.1
GLIMMER_URL=http://127.0.0.1:8001 node plan/glimmertal/tests/browser/5see.mjs
```

Der Server läuft in einem eigenen Terminal. Wenn Playwright bereits in einer anderen Arbeitskopie installiert ist, verweist `GLIMMER_PLAYWRIGHT` auf deren Paketordner `node_modules/playwright`. Die Prüfszene liegt unter `/plan/glimmertal/tests/browser/pages/5see.html`.

## Paketübergabe

Der Ortsursprung ist `[-12,12,16]`, die Größe `[25,16,29]`. Kapitel und Ort heißen `spiegelsee`. Das Kapitel verwendet Format 2 und setzt `altwald` voraus. `schleuse-west` liegt auf `[-6,20,28]`, `schleuse-ost` auf `[6,20,28]`. `openPassage` entfernt an sechs relativen Positionen das Material `block.fence`. Der gemeinsame Fortschritt gewährt `ability.wasserform` mit Herkunft `spiegelsee`.

Die Spielauslieferung, die Migration des Hofstands, das Netzzusammenspiel und das Setzen einer Quelle am Hof folgen in der integrierten Fassung und gehören zu deren Abnahme. Die Paketprobe nutzt eine Draufsicht und einen gemeinsamen Browserkontext für beide Figuren.
