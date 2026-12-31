# K26 · Leuchtbaum, Herz der Krone, Brunnen, Bauten: P2, G17, G15, G14 (2026-12-31-01)

Geprüft: Zweig `glimmer/k26`, abgezweigt von `glimmer/k21` (9f2299b6). Aufruf und Teile stehen im Kopf von `tests/browser/k26.mjs`, der Lauf in [messwerte.txt](messwerte.txt).

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1071 / 0 (vorher 1053) |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k26` (neu, zwei Profile) | 11 / 0 |
| `szene`: 4 Festszenen · S07 und 5 Nebengeschichten · `neben.hedda` nach der letzten Änderung | 72 / 0 · 108 / 0 · 18 / 0 |
| `szene`: `finale.tal`, `finale.stein`, `finale.gabe` | alle Punkte grün, im selben Aufruf fielen die zwei Festszenen aus (59 / 2, siehe unten) |
| `7q` | 60 / 0 |
| `cs-finale` | 86 / 0 |
| `7b` · `6d` · `k21` · `6i` | 22 / 0 · 21 / 0 · 19 / 0 · 16 / 0 |
| `3i-dorf` · `3i-fest` · `6p` · `6fin` | 9 / 0 · 9 / 0 · 4 / 0 · 3 / 0 |
| `cs-abnahme --weg kampf` | Prolog bis Moor ohne Fehler, dann Zeitgrenze · Finale grün · Nebengeschichten und Feste 116 / 0 |

Danach das Ziel mit k20, k21 und k23 hineingemergt (a51dc51e) und dort wiederholt: reine Prüfungen 1106 / 0, `pruefen.mjs alle` in Ordnung, `k26` 11 / 0, `k23` 38 / 0, `3i-fest` 9 / 0, `3i-dorf` 9 / 0. Mit k20 und k21, noch ohne k23: `szene` für `neben.hedda`, `fest.winter` und die drei Finaleszenen 89 / 0. Alle übrigen Zahlen der Tabelle stammen vom Stand vor dem Mergen.

Zuerst rot, dann geklärt:

- `szene` für `fest.fruehling` und `fest.sommer`: einmal Abbruch durch „Bitte hochkant“, einmal Zeitüberschreitung bei hoher Rechnerlast (313 s statt 53 s). In Ruhe wiederholt: 36 / 0.
- `3i-fest`: Wegen des Brunnens stehen einige Gäste woanders, und der alte Laufweg führte über ihn. Das Tor geht jetzt außen herum.
- `7q`: Am Fest grüßt Pim mit der Festbeschreibung. Das Tor prüft die Anrede beim Namen jetzt am Tag davor.
- `cs-abnahme`: Vor Pims letztem Schritt lief er gerade vom Marktplatz zurück, die Partnerfigur stand nicht mehr bei ihm. Sein Tagesablauf ist an k21 auf die Minute gleich. Das Tor stellt die Uhr mittags nun auf 14 Uhr. Der Weg „kampf“ lief in drei Teilen über die gespeicherten Stände, „friedlich“ und „alt“ liefen nicht.

## Bilder

| Bild | zeigt |
| --- | --- |
| [leuchtbaum-tag](leuchtbaum-tag.jpg), [leuchtbaum-nacht](leuchtbaum-nacht.jpg) | P2: Blick vom Hofplateau nach dem Finale. Stamm und Krone sind trotz Nebel zu erkennen, nachts leuchten die Adern |
| [fest-bluete](fest-bluete.jpg), [bluetenfest-partie](bluetenfest-partie.jpg) | G15: Blütenfest nach dem Finale, in der Prüfseite und in der Partie zu zweit |
| [alte-welt-brunnen](alte-welt-brunnen.jpg) | G15: Brunnen in der gehobenen Welt `tal-frueh-1.1` |
| [tafel-mit-namen](tafel-mit-namen.jpg), [pims-drache](pims-drache.jpg) | G14: Tafel mit beiden Namen am Fadenkreuz, „Glimmer Zwei“ am Himmel |

## Unterwegs gefunden

- **Schwarze Tafel.** Im ersten Lauf war das Tor grün, die Schrift auf Heddas Tafel aber fast schwarz und halb von der Bank verdeckt. Gegenstände nehmen ihr Licht aus der Zelle 0,6 über dem Fuß, und die lag in der Bank. Die Schrift hängt jetzt darüber, im Spiel und in S30. Eine reine Prüfung hält das für alle Gegenstände des Dorfs fest.
- **Szenentor im Querformat.** `szene.mjs` brach beim Wiedersehen ab, weil seit B15 „Bitte hochkant“ über dem Spiel steht. Das Tor tippt nun „Trotzdem weiter“ an, mit denselben zwei Zeilen wie k24 und k28.

## Offen

Auf den beiden echten Geräten hat das noch niemand angesehen.
