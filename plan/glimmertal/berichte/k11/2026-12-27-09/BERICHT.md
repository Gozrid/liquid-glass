# K11 · Geschichte in der Welt (2026-12-27-09)

Geprüft: Arbeitskopie k11 nach dem Hineinmergen von `glimmer/korrekturen` (Stand mit k08, k09, k14 und k17), über http://127.0.0.1:8111. Aufruf und Teile stehen im Kopf von `tests/browser/k11.mjs`, alle Einzelprüfungen in `protokoll.txt`.

Am Endstand:

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 990 von 990 |
| `szenen/pruefen.mjs alle` | alles in Ordnung |
| `k11.mjs` (neu, alle Teile) | 46 / 0 |
| `5i.mjs` | 7 / 0 |

Am Stand ohne k09, das nur Prüfdateien bringt. Der Spielcode ist derselbe:

| Tor | bestanden / fehlgeschlagen |
| --- | --- |
| `6i` | 16 / 0 |
| `7q` | 57 / 0 |
| `k10` | 71 / 0 |
| `k14` | 51 / 0 |
| `k16-partie` | 38 / 0 |
| `4g` | 38 / 0 |
| `4i` | 16 / 0 |
| `4u` | 38 / 0 |
| `6fin` | 3 / 0 |
| `6u` | 139 / 0 |
| `7m` | 64 / 0 |
| `7n` | 49 / 0 |
| `cs-prolog` | 32 / 0 |

## Was die Läufe gefunden haben

Diese Fehler steckten in k11 und sind behoben:

- Ein zweites „Benutzen“ am Leuchtpunkt wirkte auf den Boden darunter.
- Kleidung hatte in ihrer neuen Gruppe kein Zeichen.
- Neben dem Schritt fehlte bei der Fadentaste das Wort „Faden“.
- Am Handy im Hochformat verdeckte der Schritt den Hinweis am Fadenkreuz.

Frühere Läufe waren zum Teil rot, weil der Rechner dabei schlief, und weil das Tor die mit k08 neue Frage nach der Figur nicht beantwortete. Sie sind nicht eingecheckt.

## Bilder

- `g1-niemand-computer.jpg`, `g1-schritt-tablet.jpg`, `g1-schritt-hoch.jpg`, `g1-schritt-quer.jpg`: Zeile am Schritt in den vier Formaten
- `g1-laengster-text-hoch.jpg`: 120 Zeichen im Hochformat, eingesetzt
- `b1-abwechselnd.jpg`, `b1-station-zu.jpg`: Gründe am Wächter und an der Station
- `b16-hoch.jpg`: Tagebuch mit Namen
- `g24-andere.jpg`: „Lena steht noch im Korb.“
- `g7-karte-hoch.jpg`, `g7-karte-quer.jpg`, `g7-prolog.jpg`: Karte am Kapitelende
- `g7-anhaenger.jpg`, `g7-inventar.jpg`, `g7-strohhut.jpg`: Anhänger, Kleidung im Inventar, Editor mit Auswahl
- `zusatz-bild-weg.jpg`: „Das Bild ist weg“ bleibt oben

## Offen

- Handy quer im Fenster: Der Kasten mit dem Schritt ragt unten aus dem Bild, die neue Zeile ist dort nicht zu sehen. Die Meldung und der Hinweis am Fadenkreuz sind es.
- `cs-abnahme.mjs` (rund 80 Minuten) ist nicht gelaufen, dort hat sich ein erwarteter Satz geändert.
- Echte Geräte (0T).
