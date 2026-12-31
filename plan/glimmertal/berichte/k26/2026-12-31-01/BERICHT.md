# K26 · Leuchtbaum, Herz der Krone, Brunnen, Bauten: P2, G17, G15, G14 (2026-12-31-01)

Geprüft: Zweig `glimmer/k26`, abgezweigt von `glimmer/k21` (9f2299b6), danach das Ziel hineingemergt. Aufruf und Teile stehen im Kopf von `tests/browser/k26.mjs`, der Lauf in [messwerte.txt](messwerte.txt).

**Am Endstand (00298b74, Ziel 4d0ef016 mit k20 bis k25 und k28 hineingemergt):**

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1197 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k26` (neu, zwei Profile) | 11 / 0 |
| `7q` | 64 / 0 |
| `cs-finale` · `6fin` | 86 / 0 · 3 / 0 |
| `k25` · `3i-fest` | 34 / 0 · 9 / 0 |

**Auf früheren Ständen des Zweigs, danach nicht wiederholt:**

| Prüfung | Stand | bestanden / fehlgeschlagen |
| --- | --- | --- |
| `k28` | mit k24 und k28 | 35 / 0 |
| `k23` · `3i-dorf` | mit k23 | 38 / 0 · 9 / 0 |
| `szene`: `neben.hedda`, `fest.winter`, `finale.tal`, `finale.stein`, `finale.gabe` | mit k20 und k21 | 89 / 0 |
| `szene`: die übrigen drei Festszenen, S07 und fünf Nebengeschichten | vor dem Mergen | alle grün |
| `7b` · `6d` · `k21` · `6i` · `6p` | vor dem Mergen | 22 / 0 · 21 / 0 · 19 / 0 · 16 / 0 · 4 / 0 |
| `cs-abnahme --weg kampf` | vor dem Mergen | Prolog bis Moor ohne Fehler, dann Zeitgrenze · Finale grün · Nebengeschichten und Feste 116 / 0 |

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
