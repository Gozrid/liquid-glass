# K15 · Hof und Alltag: H19, H16, H18, H20, H17, H22 (2026-12-27-01)

Geprüft: Zweig `glimmer/k15` mit dem Ziel 29a57eaf, das k11 und k13 enthält. Aufruf und Teile stehen im Kopf von `tests/browser/k15.mjs`.

Nach dem letzten Hineinmergen des Ziels:

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1021 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k15` (neu, alle zehn Teile in einem Aufruf) | 125 / 0 |

Kurz davor, am selben Spielcode:

| Tor | bestanden / fehlgeschlagen |
| --- | --- |
| `k13` | 436 / 0 |
| `2i-hof` | 188 / 0 |
| `2u` | 155 / 0 |
| `k10` | 71 / 0 |
| `k14` | 51 / 0 |

Vor der letzten Nachbesserung von k13 und vor `fitHint`, danach nicht wiederholt: `7q` 57 / 0, `2i-wasser` 36 / 0, `7f` 17 / 0. Dazu, auch vor der Änderung an der Bettzeile: `k17` 66 / 0, `k11` 46 / 0, `6i` 16 / 0, `echt-maus` 11 / 0, `5i` 7 / 0.

**Außerhalb der sechs Einträge: G1.** `2i-hof` brach vorher ab, auch am unveränderten Ziel: Am Landeplatz stimmte „Benutzen“ zu, obwohl der Blick auf der Versandkiste lag. Jetzt gehen Kiste, Truhe, Herstellplatz, Bett, Trog, Bienenstock, Uhr und Saatquelle vor, wenn sie direkt im Blick und außerhalb des Kastens um den Leuchtpunkt stehen.

**`k17`, Sprung auf der Treppe.** Das Tor verliert absichtlich 1 % der Nachrichten.

| Messung | Zweig | Ziel |
| --- | --- | --- |
| nur der Teil `treppe`, abwechselnd, Rechner ruhig | 0 von 10 mit Sprung | 1 von 10 (1,55 Blöcke) |
| derselbe Teil, frühere Reihe | 0 von 6 | 0 von 6 |
| ganzes Tor, alle Läufe | 2 von 6 (1,29 und 1,71 Blöcke, beide bei hoher Rechnerlast) | 0 von 4 |

Der Sprung kommt also auch ohne k15 vor. Für einen Unterschied zwischen den Ständen sind es zu wenige Läufe.

**`k17`, Nachgleiten bei 100 ms Laufzeit.** Der Median lag in drei von sechs Läufen am Zweig und in drei von vier am Ziel über der Grenze von 0,1 Blöcken. Das klärt k20.

## Nachbesserung nach der Prüfung (28.12.2026)

- **H16:** Ein wildes Glimmerwesen im Blick sperrt nichts mehr, was dahinter liegt (`hof.js` · `usePlain`). Die reine Prüfung dazu war ohne die Änderung rot.
- **Tablet hochkant:** Der Hinweis am Fadenkreuz weicht den Touch-Flächen aus (`ui/hud.js` · `dodgeFaces`). Der neue Teil `tablet` in `k15.mjs` misst sechs Texte bei 820 × 1180 und 768 × 1024, mit langem Schritt, mit und ohne Meldung und Gabe. Ohne die Änderung war er in beiden Größen rot.

| Prüfung nach der Nachbesserung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1022 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k15`, alle elf Teile | 229 / 0 |
| `k13` | 436 / 0 |
| `2u` | 155 / 0 |
| `echt-touch` | 24 / 0 |
| `7f` | 17 / 0 |

## Was die Läufe gefunden haben

Diese Fehler steckten in k15 und sind behoben:

- Die Morgenkarte nannte in der Partie nie ein hungriges Tier, weil `farmday` nicht gespiegelt wurde. Die reinen Prüfungen sahen das nicht.
- Am Handy brach der Hinweis mitten im Wort um.
- Am Handy lag der Hinweis mit einer Gabe in der Hand auf der Zeile der Gabe, mit zweiter Zeile (H16) und bei 375 Pixeln auch ohne. Gefunden hat es der ergänzte Teil `schritt` in `k13.mjs`.

Drei rote Punkte lagen an der Prüfung selbst: Fabius stand vor der Pflanze, eine Mahlzeit lag im Spiel noch keine 30 Sekunden zurück, und einmal drückte die Prüfung vor dem Zielen.

Im ersten Lauf kam im fünften und sechsten Teil keine Verbindung zustande. Das liegt nicht an der Zahl der Teile: Später liefen alle neun in einem Browser, dazu je zehn Verbindungen ohne Spiel, mit frischen Kontexten und in derselben Partie nach dem Neuladen des Gastes. Bei der Gastgeberin blieb dabei immer genau eine Verbindung offen, und die Zahl der Takte wuchs nicht. In der Minute des Ausfalls verzeichnet die Firewall des Testrechners keinen Datenfluss des Browsers, bei gelungenen Verbindungen schon. Das deutet auf den Rechner, bewiesen ist es nicht.

## Bilder

- `mittag-hinweis-handy.jpg`, `mittag-karte-hoch.jpg`: Ausruhen ab Mittag (H17)
- `tisch-herz-A.jpg`, `tisch-herz-B.jpg`, `tisch-meldung-handy.jpg`: gemeinsames Essen (H22)
- `abend-karte-B.jpg`, `karte-handy.jpg`: Morgenkarte mit „Gut zu wissen“ (H19, H16, H18)
- `wesen-nacht-A.jpg`: zweite Zeile an der Glimmerpflanze (H16)
- `trog-leer.jpg`, `trog-voll.jpg`: Futter im Trog (H18)
- `vorrang-saat-B.jpg`, `vorrang-streicheln-B.jpg`: der Fuchs vor dem Beet (H20)
- `mittag-meldung-B.jpg`, `mittag-zeile-B.jpg`: erst die Meldung, nach zwölf Sekunden die Zeile bei der Uhr (H17, B25)
- `kiste-hinweis-A.jpg`, `kiste-hinweis-B.jpg`: Kiste am Landeplatz, Hinweis an Computer und Tablet (G1)
- `schritt-375-freiform-zeilen.jpg`, `schritt-375-freiform-zeilen-satz.jpg`: Hinweis und Zeile der Gabe am Handy, ohne und mit Meldung
- `tablet-schmal-bett.jpg`, `tablet-schmal-bett-gabe.jpg`: Hinweis am Tablet hochkant, ohne und mit Gabe in der Hand
