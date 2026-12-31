# K25 · Kampf, Heimleuchten, Ballon und Heimweg: W5, W6, G16, W7, W9 (2026-12-28-01)

Geprüft: Zweig `glimmer/k25` auf b19a4700, mit k20 und dem nachgebesserten k21 (9f2299b6). Aufruf und Teile stehen im Kopf von `tests/browser/k25.mjs`.

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen (27 davon neu in `unit/k25.test.mjs`) | 1080 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k25` (neu: ballon, nacht) | 34 / 0 |
| `7q` | 60 / 0 |
| `k13` | 466 / 0 |
| `7a` | 101 / 0 |
| `cs-finale` | 86 / 0 |
| `6i` | 16 / 0 |
| `7k`, vor dem Hineinmergen von k21 | 8 / 0 |
| `6fin`, vor dem Hineinmergen von k21 | 3 / 0 |

Ein früherer Lauf von `k13` endete rot. Sein Protokoll ging beim Neustart des Rechners verloren, die Ursache ist also offen. Die Wiederholung am selben Stand war vollständig grün. Nicht gelaufen ist `cs-abnahme`, dort ist die Rückfahrt mit dem Ballon an W7 angepasst.

## Kampfwerte

`tests/kampf.mjs mittel`: eine Nacht zu zweit auf offenem Feld, ungeübtes Spiel (0,7 s Reaktion, 65 % Treffer), Mittel über 20 Würfe in drei Welten. Berührungen je Nacht:

| Waffe | Startwert 20261207 | 5 | 77 |
| --- | --- | --- | --- |
| Hand | 13,8 | 10,8 | 13,8 |
| Wanderstab | 3,0 | 1,8 | 3,6 |
| Kupferschwert | 8,0 | 4,5 | 8,1 |
| Schleuder | 0,0 | 0,0 | 0,2 |
| Glimmerlaterne | 2,5 | 1,4 | 2,0 |

Der Eintrag W5 nennt 3 bis 5 Berührungen als Ziel. Das Schwert liegt in zwei von drei Welten darüber, weil es kürzer reicht und die Wesen weniger weit zurückstößt als der Stab (2,4 statt 3,2 Blöcke, Rückstoß 1,2 statt 3). Die Zahlen aus dem Eintrag blieben unverändert.

Wand und Hof (`wand`, `hof`): keine Berührung.

## Bilder

- `meldung-computer`, `meldung-hoch`: Frage zur gemeinsamen Fahrt
- `allein`: „Fahren · zu Lena“
- `satz-inseln`: Satz nach „Zum Hof zurück“, wenn die andere oben ist
- `menue-hoch`: Eintrag im Spielmenü
- `heimgeleuchtet`: der Schatten hat sein Licht wiedergefunden

Tablet quer und hochkant sowie Handy quer („Bitte hochkant“) sind angesehen, aber nicht eingecheckt.
