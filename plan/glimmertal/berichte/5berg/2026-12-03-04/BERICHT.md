# 5BERG · Tiefmine und Herz aus Stein · 03.12.2026

Der begehbare Zugang beginnt auf der Höhe des östlichen Seeufers. Die Treppe führt sieben Blöcke hinab zur Glimmererzader. Für Branniks Auftrag baut eine Figur Erz ab. Anschließend bedienen beide getrennt Winde und Gegengewicht. Das Gatter zur Formerhalle öffnet sich in derselben Revision wie der Fortschritt. Der Steinwächter nimmt abwechselnde Treffer oder die gemeinsame Rätselantwort „entlasten“ an. Beide Lösungen führen zur gemeinsamen Freischaltung von Steinruf.

| Bezug | Position |
| --- | --- |
| Ortsursprung und Ausdehnung | `[13,8,16]`, `[26,29,28]` |
| Stegkante am See und Weg zur Treppe | Vom Seeufer bei `[12,20,22]` nach Osten bis `[21,20,22]`, dann nach Süden |
| Story-Stein und Erzader | `[17,20,22]`, `[21,13,32]` |
| Winde und Gegengewicht | `[29,13,33]`, `[22,13,32]` |
| Wächterbild und Kapitelziel | Zielanker `[29,13,40]` |

## Prüfung

Kapitelformat 2, Basis `1928075` mit Kapitelvertrag und Palette aus `e28ee95`. Gemeinsame [0.8-Musterwelt mit Formstab](../../4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world), Revision 36. Node v26.13.1 auf Darwin arm64. Die vier [Pakettests](unit.txt) prüfen Orts- und Kapitelvalidierung, beide Richtungen der Treppe mit dem Produktions-Bewegungsmodul, die Kapitelsperre vor dem Seeabschluss, Erzabbau, getrennte Stationen, atomare Öffnung und beide Wege zur einmaligen Gabe. Der Test modelliert den Seeabschluss mit dessen Endschritt.

Headless Chromium 159.0.8154.6 in eigenem Profil. Die Prüfszene lädt die Musterwelt mit dem neuen Ort in den echten Spiele-Renderer, verwendet WASD und Kollision und öffnet das Gatter über einen Prüfschalter. Nach dem Öffnen wurde der Durchgang mit der W-Taste durchlaufen. Die Mine hat am Prüfpunkt Himmelslicht 0 und Laternenlicht 10. Das angrenzende Gestein hat 0 und 0. An der Erzader fällt das lokale Licht durch Entfernen der nächsten Laterne von 11 auf 8. Das Zentrum desselben Bildausschnitts fällt von RGB 112/122/107 auf 102/113/101. Der Blickstrahl trifft die Ader in der linken Felswand. [Messwerte](renderer.json) · [Fördergang](01-foerdergang.png) · [Erzader](02-erzader.png) · [Erzader ohne nächste Laterne](03-erzader-ohne-naechste-laterne.png) · [Gatter](04-gatter.png) · [Formerhalle](05-formerhalle.png)

Die ersten beiden Browserläufe fanden Fehler im Prüfprogramm. Lauf 01 hatte den Namen des WebGL-Kontexts mit dem des Mesh-Modus gleichgesetzt. Lauf 02 schrieb den Ergebnisstrahl in dasselbe Feld wie den gemessenen Farbwert. Lauf 03 bestätigte den korrigierten Test. Lauf 04 ergänzt die gemessene Reaktion auf die entfernte Laterne. Die Laufordner enthalten die jeweiligen Messwerte.

## Wiederholen

Im 5BERG-Checkout auf Port 8002 und mit Playwright 1.65.1 aus dem Prüfwerkzeug.

```sh
python3 -m http.server 8002 --bind 127.0.0.1 --directory .
node --test plan/glimmertal/tests/unit/5berg.test.mjs
GLIMMER_URL=http://127.0.0.1:8002 GLIMMER_PLAYWRIGHT="<Hauptarbeitskopie>/plan/glimmertal/tests/node_modules/playwright" \
  node plan/glimmertal/tests/browser/5berg.mjs
```

Die Prüfszene liegt unter `/plan/glimmertal/tests/browser/pages/5berg.html`. Vom Ausgangspunkt nach Osten auf die Treppenachse gehen, nach Süden drehen und absteigen. Am Fuß der Treppe nach Osten zum Gatter abbiegen. Der Store-Anschluss mit Tagebuch und zwei Profilen, Steinruf am Hof und Laden mit getauschten Gastgeberrollen folgen in der Integration.
