# k23 · Hof und Umbau (H7, H8, H9, H11 bis H14)

Browsertor `k23.mjs`, zwei Geräte in einer Partie: A mit Maus und Tasten (1280 × 800), B mit Fingern (1180 × 820).
38 Prüfungen bestanden, 0 fehlgeschlagen, 36 Bedienschritte beim ersten Versuch, Konsole sauber. Einzelheiten in `protokoll.txt`.

| Eintrag | Beleg im Lauf | Bild |
| --- | --- | --- |
| H7 | Trog, Fass und Bienenstock geben ihren Inhalt beim Abbau zurück und melden ihn. Am Morgen fressen Kuh und Ziege am versetzten Trog. | `umbau-trog-A`, `umbau-sucht-B`, `umbau-hungrig-A` |
| H8 | Erst beim zweiten Abbauen binnen drei Sekunden wird ausgegraben, genau ein Setzling kommt zurück, das Beet ist sofort wieder besäbar. | `graben-weg-B` |
| H9 | Vier Stöcke an drei Blumen: drei sammeln, der vierte sagt, dass Blumen fehlen. | `hof-bienen-B` |
| H11 | Eisenhacke 3 Felder in einer Reihe, Glimmerhacke 9 Felder, mit Saat in der Hand ein Feld. | `hof-eisen-A`, `hof-glimmer-B` |
| H12 | Am ausgewachsenen Baum kein Angebot zum Gießen, an der wachsenden Möhre schon. | – |

H13 und H14 ändern nichts am Spiel. Sie stehen als Entscheidung in `technik.md` 11.3 und 11.2.
Die reinen Prüfungen zu H7 bis H12 stehen in `tests/unit/k23.test.mjs`.

Die Rückfrage zum Ausgraben blendet in `graben-weg-B` gerade aus. Dass sie erscheint, prüft das Tor am Text.
Echte Geräte sind nicht geprüft.
