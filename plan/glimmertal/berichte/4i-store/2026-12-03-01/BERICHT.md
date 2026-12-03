# 4I · Store- und Koop-Prüfprogramm · Übergabe 2026-12-03-01

Die Prüfung läuft in zwei frischen Chromium-Profilen im Headless-Modus. Sie installiert Glimmertal im Store, eröffnet eine neue 0.8-Welt und verbindet das zweite Profil über den Einladungs- und Antwortcode. Beide Profile öffnen die Welt nach der gemeinsamen Sicherung mit vertauschten Rollen aus der Weltliste.

- Journal und Karte zeigen die Startmarke und die Wahl der anderen Figur. Der Test spielt den Prolog und Heddas Auftrag.
- Ein gesetzter Block verdeckt den Story-Stein. Beide wählen einen Ersatzplatz. Der erste unabhängige Startentscheid bleibt beim Rollenwechsel erhalten.
- Ein eigener Steinübergang führt vor der Brückenreparatur zum Schrein. Danach prüft der Lauf die regulären Kosten, den Erhalt der eigenen Blöcke und die gemeinsame Fadenhandlung beim Schrein.
- Abweichende friedliche Rätselwahlen lassen den Wächter offen. Nach erfolgreicher gemeinsamer Wahl und zwei weiteren Zustimmungen entsteht die Gabe. Zwei Setz-Eingaben für eine Dreierlinie prüfen den Formstab in der Bedienoberfläche. Ein zweiter Rollenwechsel prüft Gabe und Bauwerk auf beiden Geräten.

Der Test setzt nur die Blickrichtung über den bestehenden Prüfhaken. Wegpunkte werden aus dem begehbaren echten Gelände berechnet, die Figuren laufen mit der W-Taste. Für die drei Steinblöcke am Rand der Schlucht löst der Aktionsprüfhaken das normale Blocksetzen über die verbundene Partie aus. Das Einmauern und das anschließende Bauen mit Formstab verwenden die reguläre Eingabe.

`node --check plan/glimmertal/tests/browser/4i.mjs` und `git diff --check` bestanden auf Darwin arm64 und Node v26.13.1. Die Anker und ebenen Wege wurden mit der Blockwelt aus `storyWorld()` geprüft. Der Browserlauf benötigt die zusammengeführte Version 0.8 mit Journal und Speicheranbindung. Im Paket-Worktree liegt Version 0.7.1. Die tatsächliche Laufabnahme folgt auf dem integrierten Stand.

```sh
GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8000 \
  node plan/glimmertal/tests/browser/4i.mjs
```

Der lokale Server muss dieselbe Arbeitskopie ausliefern. Ein Lauf schreibt Mitschnitt, Messwerte und Bildschirmfotos unter `berichte/4i-store/<Laufkennung>/`.
