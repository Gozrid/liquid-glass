# K13 · Gaben in der Hand und Einladungen (2026-12-27-01)

Geprüft: Arbeitskopie k13 nach dem Hineinmergen von `glimmer/korrekturen` (`4035adc1`, mit k11 und k19), über http://127.0.0.1:8113. Aufruf und Teile stehen im Kopf von `tests/browser/k13.mjs`, alle Einzelprüfungen in `protokoll.txt`.

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1002 / 0 |
| `szenen/pruefen.mjs alle` | alles in Ordnung |
| `k13.mjs` (neu, alle Teile) | 137 / 0 |
| `0b-u` · `1k-u` · `1r` | 75 / 0 · 104 / 0 · 33 / 0 |
| `2u` · `3i-dorf` · `3i-fest` | 155 / 0 · 9 / 0 · 9 / 0 |
| `4i` · `4u` · `5i` | 16 / 0 · 38 / 0 · 7 / 0 |
| `6i` · `7m` · `7q` | 16 / 0 · 64 / 0 · 57 / 0 (siehe unten) |
| `k02` · `k10` · `k11` | 162 / 0 · 71 / 0 · 46 / 0 |
| `k12` · `k14` · `k16-partie` | 31 / 0 · 51 / 0 · 38 / 0 |
| `1u` · `6u` | 130 / 0 · 139 / 0 |

Meldungen auf dem anderen Gerät: 4 bis 22 ms nach dem Auslöser, beide Fenster auf einem Rechner (`messwerte.json`).

## Was die Läufe gefunden haben

- Mit der Zeile einer Gabe lag die Meldung am Tablet auf „Geste“, am Handy auf mehreren Flächen. Jetzt macht der Schritt ihr Platz.
- Lange Sätze der Freundschaftsstufen lagen im 1100 Pixel breiten Fenster auf dem Datum. Sie stehen dort jetzt rechts oben.
- Am Handy hochkant verdeckte der Hinweis am Fadenkreuz „Faden“ und „Vorschlag“. Er steht jetzt darüber.
- Die Meldung zum Ausruhen war zunächst rot, der Fehler lag im Prüftor: Sein Ersatz für `BED_FROM` traf einen Kommentar, und der Service Worker lieferte das Modul am Ersatz vorbei.

## Zu 7q

Zwei Läufe brachen nach dem Abspann ab, weil Esc das Spielmenü nicht öffnete, am unveränderten Ziel lief 7q einmal ganz durch (57 / 0). Vermutete Ursache: Die Karte am Kapitelende erscheint genau dann und schließt mit diesem Esc. Nachgewiesen ist das nicht. Die Hilfe `save` drückt Esc jetzt noch einmal, wie `leave` es schon tat, und schreibt mit, ob eine Karte offen war. Danach: zwei Läufe mit 57 / 0, beide ohne das zweite Esc.

## Nicht im Browser geprüft

- Bett vor 18 Uhr geht erst mit H17 (k15). Das Tor liefert dafür `sim/clock.js` mit früherer Bettzeit aus.
- Echte Geräte (0T).

## Bilder

- `zeile-steinruf-A.jpg`, `zeile-steinruf-B.jpg`: Zeile der Gabe am Computer und Tablet
- `steinruf-trog-A.jpg`: mit Steinruf am Trog steht „Füttern“ · `formstab-ecke-A.jpg`: erste Ecke gesetzt
- `einladen-a-gesture.jpg`, `einladen-a-rest.jpg`, `einladen-b-pfeil.jpg`: Meldungen und Pfeil
- `einladen-b-freundschaft.jpg`, `bild-freiform-tablet-satz.jpg`: Satz zu einer Freundschaftsstufe
- `bild-steinruf-hoch.jpg`, `bild-steinruf-quer.jpg`: Handy, quer steht die Bitte ums Drehen (k19) · `karte-B.jpg`: Karte ohne Probestollen
