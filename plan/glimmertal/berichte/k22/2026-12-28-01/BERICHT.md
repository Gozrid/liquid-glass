# K22 · Preise, Küche und verdiente Rezepte: H1, H6, H4, H5 (2026-12-28-01)

Geprüft: Zweig `glimmer/k22` mit dem nachgebesserten k21 (9f2299b6) und k20 (295cc375), damit auch dem Ziel samt k15. Aufruf und Teile stehen im Kopf von `tests/browser/k22.mjs`.

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1069 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k22` (neu, vier Teile) | 54 / 0 |
| `k14` | 51 / 0 |
| `k15` | 229 / 0 |
| `2i-hof` (Zahl schwankt mit dem Wetter der Welt: bei Regen entfällt ein Gießen) | 186 / 0 |
| `k13`, Teil `einladen-a` | 32 / 0 |
| `3u` | grün |
| `2u`, vor dem letzten Stand von k21, `ui/` seither unverändert | 155 / 0 |

## Je Eintrag

- **H1.** `preise.test.mjs` findet keine Gewinnkette, weder ohne noch mit vollem Ruf. `schleifen.mjs` zeigt in allen drei Fällen „keine“. `ship.put` meldet für den Wanderstab `not_for_sale`. Jedes Erz mit jeder Spitzhacke und die drei Ausnahmen prüft `k22.test.mjs`, die Meldung am gewachsenen Erz das Browsertor.
- **H6.** Alle 60 Gerichte liegen zwischen 1,25 und 1,75 × Zutatenwert.
- **H4.** `abhaengig.mjs` zeigt jede der 24 Ernten in einem Rezept oder im Dorf gefragt. Tulpe, Aster und Schneeglöckchen sind nur im Dorf gefragt.
- **H5.** Jede Zeile ist einmal vorher (`recipe_locked`, nichts verbraucht) und einmal danach (hergestellt) geprüft, jede Bedingung ist erreichbar. „Neues Rezept: Lavendelhonig“ lesen beide, wenn eine den Auftrag abschließt.

## Jahresrechnung

`jahr.mjs` aus dem Hof-Review, Münzen nach einem Jahr. Seit H18 legt einmal Füttern nur fünf Futter ein. Dafür lief eine Kopie mit einer Füllschleife, das Original blieb unverändert.

| Spielweise | vorher (k21) | nachher | Plan |
| --- | --- | --- | --- |
| gemütlich | 3354 | 3354 | 3354 |
| wie ein Hofspiel | 4584 | 3729 | 3729 |
| fleißig | 20 750 | 13 530 | 13 530 |

## Abweichungen und Beobachtungen

- Auch `craft.start` lehnt gesperrte Rezepte ab. Im Plan steht nur `craft.make`.
- Der Satz zum Werkzeug steht in `ui/item-info.js` (`oreText`), weil `ui/hud.js` ohne Browser nicht ladbar ist.
- Unverkäufliches in der Versandkiste trägt den Zusatz „unverkäuflich, nehmt es zurück“.
- `7g.test.mjs` erlaubt Stärken bis 9600 Schritte (vorher 7200), das verlangt die Tabelle in H4.
- Keine Szene nennt Miras Stoffmenge oder die beiden geänderten Aufträge, deshalb ändert sich keine.
- Handy hochkant mit langem Schritt: Der Hinweis „Abbauen · Eisenerz“ liegt zum Teil unter der Schrittkarte und dem Knopf „Faden“. k22 ändert daran nichts, die Meldung zum Werkzeug bleibt lesbar.
- Das Handy quer zeigt zuerst „Bitte hochkant“ (B15). Die Bilder quer entstehen nach „Trotzdem weiter“.
