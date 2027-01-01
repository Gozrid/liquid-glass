# K29 · Prolog, Kapitel und Ballonstoff: G5, G6, H2 (2026-12-31-02)

Geprüft: Zweig `glimmer/k29` mit dem Ziel `glimmer/korrekturen` bis 4d0ef016. Aufruf und Teile stehen im Kopf von `tests/browser/k29.mjs`.

Am Endstand (Ziel mit k20 bis k25 und k28 enthalten):

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1197 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k29` (neu, sieben Teile) | 25 / 0 |
| `7q` | 64 / 0 |
| `cs-finale` | 86 / 0 |
| `k25` | 34 / 0 |
| `k28` | 35 / 0 |
| `k22` | 54 / 0 |
| `k15`, Teile karten-a und karten-b | 15 / 0 |

Vor dem Merge des Ziels, am Spielcode von k29 mit dem fertigen `glimmer/k28`, danach nicht wiederholt:

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| `cs-abnahme --weg friedlich`, vom Absturz bis zum letzten Fest | 354 / 0 |
| `cs-abnahme --weg alt` | 27 / 0 |
| `cs-spiegelsee` | 52 / 0 |
| `k10` · `4i` · `4p` | 71 / 0 · 18 / 0 · 5 / 0 |
| `5i` · `5moor` · `6i` · `6p` · `6fin` | 10 / 0 · 3 / 0 · 16 / 0 · 4 / 0 · 3 / 0 |
| `5see` | ohne Fehler beendet, das Tor zählt nicht |
| Szenentor S05, S06, S07 | 54 / 0 |
| `4g` | 50 / 0 |

`cs-prolog` (33 / 0) und `k11` (46 / 0) liefen am ersten Stand mit allen drei Einträgen, noch vor der Nachbesserung von k28.

Nicht gelaufen: `cs-abnahme --weg kampf`. An echten Geräten ist nichts geprüft.

## Szenen

Keine neue Szene. Der Bilderbogen von S06 ist in allen vier Formaten angesehen, S05 und S07 am Computer. S05 zeigt den Ballon nur einmal, das Wrack aus dem Spiel fehlt dort wie vorgesehen.

## Gefunden und behoben

- Die Nacht im Dämmermoor wäre in einer Welt ohne Bettanker stehen geblieben. Sie braucht die Marke jetzt nicht mehr.
- `7q` fand nach dem Spiegelsee keinen trockenen Rasen am Hof: Die Quelle aus `probe` hatte die Wiese geflutet. Das Tor hält sie jetzt wieder an.

## Offen

Handy quer im Fenster: Der Fensterrand schneidet die Schrittkarte unten ab, bei `probe` fehlt die Zeile zur Bedienung (`probe-quer.jpg`).

## Bilder

- `wrack-A.jpg`: Ballonwrack am Landeplatz bis zur ersten Saat (G6)
- `abend-zu-frueh.jpg`: der Glimmstein flackert, vor 18 Uhr (G6)
- `probe-computer.jpg`, `probe-hoch.jpg`, `probe-quer.jpg`: Wunsch und Bedienung der Gabe (G5)
- `nacht-lichtsaat.jpg`: die Lichtsaat braucht eine Nacht (G5)
- `hedda-stoff.jpg`: Hedda mit „ihr habt zusammen“ auf der Auftragskarte (H2)
- `stoff-fehlt.jpg`: die Karte nennt Fabius' Tage (H2)
