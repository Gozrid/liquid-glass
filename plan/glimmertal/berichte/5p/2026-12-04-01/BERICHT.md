# 5P · Migration der Gebiete aus Phase 5 · 04.12.2026

Der Test verwendet den [abgeschlossenen 0.8-Musterhof](../../4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world) mit Formstab. Er ergänzt ein kleines Holzbauwerk bei `[0,20,36]` samt expliziter Luftzelle. Beide Datentypen zählen als Belegung. Ein Standardhof kann die bevorzugten Ursprünge verwenden. Bei belegtem See-Standort geht der Spiegelsee auf einen freien Ersatzplatz. Ein Upgrade schreibt die drei Regionen und Kapitel gemeinsam in einer Revision. Figuren, Inventare, Bauwerk und der bisherige Story-Fortschritt bleiben erhalten.

Die Tests öffnen das Journal zweimal über neue Verbindungen mit einer speicherinternen Datenbank. Beide Wiederaufnahmen haben denselben Fingerabdruck. Ein zweites Upgrade ergibt keine Änderung. Ein simulierter Rückbau des Hindernisses verschiebt den gespeicherten Ursprung ebenfalls nicht. Die Kapitel werden in der Reihenfolge Prolog, Altwald, Spiegelsee, Kammgebirge, Dämmermoor aktiv. Jede Ortsmarke der drei Gebiete besitzt freien Standraum auf festem Boden. Die Hofprobe behält ihren eigenen Ablauf. Eine neue Standardwelt und ein vergrößerter Hofentwurf erhalten alle drei Orte und Kapitel. Der Entwurf behält seine Bauplandaten.

```sh
node --test plan/glimmertal/tests/unit/5p.test.mjs
```

Der Lauf aus einer Paket-Arbeitskopie setzt `GLIMMER_ROOT` auf die Hauptarbeitskopie mit den 0.9-Produktmodulen. Der [Laufnachweis](unit.txt) dokumentiert die geprüfte Fassung. Der [Moor-Pakettest](../../5moor/2026-12-04-02/BERICHT.md) belegt ergänzend, dass nach dem Fortgehen der ersten Figur die zweite Stimme am anderen Moorlicht zurückgewiesen wird. 5I prüft die Store-Oberfläche und die Wiederaufnahme über zwei Browserprofile.
