# 3D · Blickrichtung auf Tagesrouten

Wiederholung des [3D-Modullaufs](../2026-12-03-01/BERICHT.md) mit Prüfung, ob die Figur beim Gehen in Bewegungsrichtung blickt. Die Darstellung verwendet bei Gierwinkel 0 die Richtung −Z. Die Wegprüfung benutzt dieselbe Konvention und untersucht die Blickrichtung während der regulären und der Festwege.

Darwin arm64, Node.js v26.13.1. Lindhain aus 3B `379f488`. Sechs Tests bestanden. [Ausgabe](unit.txt)

```sh
GLIMMER_LINDHAIN=../3b/assets/js/os/store/apps/glimmer/content/places/lindhain.js node --test plan/glimmertal/tests/unit/3d.test.mjs
```
