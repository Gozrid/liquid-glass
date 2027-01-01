# K32 · Nebengeschichten, Feste, Freundschaft: G22, G21, G23 (2027-01-01-03)

Geprüft: Zweig `glimmer/k32` mit `glimmer/k29` bis 9d37e61c und dem Ziel `glimmer/korrekturen` bis ea5e1f5b (k26). Aufruf und Teile stehen im Kopf von `tests/browser/k32.mjs`.

Am Endstand, nach dem Merge von k29:

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1240 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k32` (neu, vier Teile) | 58 / 0 |
| `k13` | 466 / 0 |
| `7q` | 64 / 0 |
| `k29` | 39 / 0 |
| `cs-abnahme --weg alt` (Welten aus 1.0 und 0.8) | 27 / 0 |
| `7n` | 50 / 0 |
| Szenentor S55, S35, S26 | 54 / 0 |

Davor, mit allen drei Einträgen und dem ersten Stand von k29, danach nicht wiederholt:

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| `6d` · `6i` · `3i-fest` · `7m` | 25 / 0 · 16 / 0 · 9 / 0 · 64 / 0 |
| `k22` · `k26` · `k28` | 54 / 0 · 11 / 0 · 35 / 0 |
| Szenentor S26 bis S29 | 72 / 0 |
| `cs-abnahme --weg friedlich`, Feste und Wiedersehen | 40 / 0 |
| `cs-abnahme --weg kampf`, Nebengeschichten mit S55 | 85 / 0 |

Das Szenentor für S39 lief am Stand von G22, zusammen mit S55 und S35 (54 / 0).

`cs-abnahme --weg friedlich` lief nicht in einem Zug. Prolog bis Finale war grün, dann fehlte dem Tor die neue Öffnung der Nebengeschichten. Nach der Anpassung liefen die Nebengeschichten vom gespeicherten Stand aus durch, drei Feste ebenso. Am Lichterabend warf das Tor den Faden vor dem Umdrehen. Nach dem Beheben liefen Feste und Wiedersehen ohne Fehler.

Nicht gelaufen: `6p`, `3i-dorf`, `cs-finale` und `cs-abnahme --weg kampf` außerhalb der Nebengeschichten. An echten Geräten ist nichts geprüft.

## Szenen

Neu ist S55 `neben.jorin.hof`. Geändert sind S26 (ein Satz) und S35 (zwei Fassungen), S39 hat eine Bedingung bekommen. Die Bilderbögen von S55, S26 und S35 sind in allen vier Formaten angesehen.

## Gefunden und behoben

- Der Satz zum gemeinsamen Moment blieb hinter älteren Sätzen hängen: An der Sommertafel stand noch „Eure Blüten leuchten auf“. Jetzt steht er sofort da, und veraltete Festsätze kommen nicht wieder. `k32` prüft den Wortlaut je Fest.
- „Es fehlt noch deine drei Ernten“ heißt jetzt „Es fehlen noch …“.
- `k32` spielte den Lichterabend erst um halb acht, bei hellem Abendhimmel. Jetzt beginnt er nach Sonnenuntergang, und die Prüfung verlangt Sterne.

## Offen

- Der Lichterabend beginnt laut Eintrag um 17 Uhr, die Sonne geht um 20:30 Uhr unter. Wer gleich um 17 Uhr kommt, feiert im Hellen.
- Heddas dritte Stufe (drei Wünsche zugleich) wirkt erst mit G25.

## Bilder

- `spring-1-fadenkreuz.jpg`: Beitrag am Fadenkreuz
- `autumn-2-was-fehlt.jpg`: Mira sagt, was noch fehlt
- `summer-6-moment.jpg`: der Satz zum gemeinsamen Moment
- `winter-4-dunkel.jpg`, `winter-7-alle-lichter.jpg`: Lichterabend vor und nach dem Faden
- `linden-verschieden.jpg`: zwei verschiedene Antworten (G22)
- `s55-bogen.jpg`: S55 am Computer
- `woche-beschenkt-A.jpg`, `woche-tagebuch.jpg`: Geschenk der Woche, drei Stufen (G23)
