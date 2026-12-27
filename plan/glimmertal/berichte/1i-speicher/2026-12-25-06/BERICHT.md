# k08 · Nachbesserung nach Prüfrunde 1 (S6, S12, S3), Lauf 2026-12-25-06

`tests/browser/1i-speicher.mjs`, alle Teile, am Stand mit k05, k12 und k16: **71 bestanden, 0 fehlgeschlagen**. Alle Zeilen stehen in `protokoll.txt`.

| Mangel | Was belegt ist | Bild |
|---|---|---|
| 1 | Die Löschfrage nennt den Stand auf der Platte. Ändert er sich, solange sie offen ist, löscht „Löschen“ nichts, sie kommt mit neuem Text und Grund wieder | `10-loeschfrage-neuer-stand.jpg` |
| 2 | „Ersetzen“ überschreibt keinen Stand, den die Tafel nicht gezeigt hat, sie fragt mit den neuen Angaben noch einmal | `10-ersetzen-neuer-stand.jpg` |
| 3 | Doppelt gedrückt entsteht eine Kopie, „Abbrechen“ nimmt nach „Ersetzen“ nichts mehr an | |

Dazu S3 (Teil `fluechtig`): Bittet der Gast eine Gastgeberin ohne Speicher ums Sichern, erfährt er den Grund.
