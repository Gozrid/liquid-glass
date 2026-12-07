# Auftrag 6FIN · Himmelsinseln und Finale

Rahmen, Prüfen und Liefern: [README](README.md). Rolle G (Geschichte). Vertrag: [technik.md](../../technik.md) 15.1 und 15.2.

- **Arbeitskopie:** `plan/glimmertal/.lokal/worktrees/6fin`, Branch `glimmer/6fin`, Port **8023**.
- **Deine Dateien:** `content/places/himmelsinseln.js` (neu), `content/chapters/finale.js` (neu), `sim/story.js`, `sim/encounters.js`. In `sim/actions.js` ausschließlich das Ergebnisfeld `move` samt Kopfkommentar (15.1). An `content/blocks.js` und `render/atlas.js` nur neue Blöcke und ihre Kacheln anhängen. Dazu `plan/glimmertal/tests/unit/6fin.test.mjs`, `plan/glimmertal/tests/browser/6fin.mjs` mit Testseite unter `browser/pages/` und dein Bericht unter `plan/glimmertal/berichte/6fin/`.

## Ziel

Das letzte Kapitel der Hauptgeschichte: Mit dem reparierten Ballon steigen beide zur Krone des Leuchtbaums auf. Die beiden Hälften des Glimmsteins werden wieder eins. Danach leuchtet das Tal, und die Fahrt zu den Inseln bleibt offen.

1. **Ort `himmelsinseln`.** Schwebende Inseln mit Landeplatz, einem Rätsel für zwei, dem Platz des Wächters und der Krone des Leuchtbaums. Der Ort soll sich von Wald, See, Mine und Moor deutlich unterscheiden (Wolken, Licht, Weite, Abgründe mit sicheren Wegen). Benannte Anker für alle Marken des Kapitels. Lege den Ursprung in der Standardwelt fest (Weltgrenzen in `content/catalog.js`, y bis 64) und melde ihn samt Größe im Bericht. Vorbild für Aufbau und Prüfung sind `content/places/daemmermoor.js` und `kammgebirge.js`.
2. **Ortswechsel.** Ergebnisfeld `move` in `sim/actions.js`, Kapitelfolge `travel` und die wiederholbare Aktion `story.travel` nach 15.1, dazu die reine Hilfe für die Partie. Lege fest, wo der Ballon im Tal steht (ein vorhandener Anker des Prologs bietet sich an) und wie der Korb als Blockgruppe erkennbar ist. Beschreibe im Bericht genau, was die Integration in `play.js` anschließen muss.
3. **Kapitel `finale`.** Die Schritte aus 15.2 mit Texten, Ankern, Reparaturbedarf, Stationenrätsel, fünftem Wächter (regulär und friedlich führen zur selben Gabe), Vereinigung der Steinhälften, Gabe `freiform` und Abspann. Hänge `freiform` an `ABILITIES` an.
4. **Paketszene.** Eine Testseite mit zwei Figuren, in der das Kapitel in beiden Spielweisen von `start` bis `frei` durchläuft, wie bei `browser/5moor.mjs` und `pages/4g.html`.

## Prüftor

- Rein: Ort ist gültig und kanonisch, Kapitel ist gültig, `move` wirkt in einer Revision und wird bei ungültigem Ziel als Ganzes verworfen, beide Geräte kommen nach derselben Folge zum selben Stand. Abweichende Wahlen, Unterbrechung nach der ersten Zustimmung und doppelte Zustimmung ergeben genau einen Abschluss und genau eine Gabe.
- Browser: Paketszene in beiden Spielweisen bis `frei`, Fahrt zu den Inseln und zurück ins Tal, erneute Fahrt nach dem Finale. Bilder von Landeplatz, Rätsel, Krone und der Rückkehr.
- Mit vertauschten Rollen neu laden: Kapitelstand und Aufenthaltsort beider Figuren stimmen.
