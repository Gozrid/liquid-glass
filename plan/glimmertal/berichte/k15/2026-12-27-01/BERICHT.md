# K15 · Hof und Alltag: H19, H16, H18, H20, H17, H22 (2026-12-27-01)

Geprüft: Zweig `glimmer/k15` mit k11 aus dem Ziel (4035adc1) und `glimmer/k13` bei 3ea30ebb. Aufruf und Teile stehen im Kopf von `tests/browser/k15.mjs`.

| Prüfung | bestanden / fehlgeschlagen |
| --- | --- |
| Reine Prüfungen | 1019 / 0 |
| `szenen/pruefen.mjs alle` | in Ordnung |
| `k15` (neu, alle neun Teile in einem Aufruf) | 113 / 0 |
| `k13` | 137 / 0 |
| `k11` | 46 / 0 |
| `2u` | 155 / 0 |
| `k14` | 51 / 0 |
| `k10` | 71 / 0 |
| `7f` | 17 / 0 |
| `7q` | 57 / 0 |
| `2i-wasser` | 36 / 0 |
| `2i-hof` | 23 / 1, bricht ab |
| `k17` | fünf Läufe, einer ganz grün, siehe unten |

**`2i-hof`** bricht am unveränderten Ziel (4035adc1) an derselben Stelle ab: An der Versandkiste nimmt „Benutzen“ den Leuchtpunkt am Landeplatz. Das kommt aus G1 und ist hier nicht geändert, weil G1 die Reihenfolge so verlangt. Was im Tor danach käme, ist auf diesem Zweig ungeprüft.

**`k17`**, fünf Läufe am Zweig und vier am Ziel:

- Nachgleiten bei 100 ms Laufzeit, Grenze 0,1 Blöcke: am Zweig dreimal darüber (0,104 bis 0,161), am Ziel ebenfalls dreimal (0,105 bis 0,162). Der Wert schwankt also auf beiden Ständen um die Grenze.
- Sprung auf der Treppe: am Zweig in zwei von fünf Läufen (1,29 und 1,71 Blöcke), beide bei hoher Rechnerlast, am Ziel nie. Danach blieb er aus, in zwei ganzen Läufen und sechsmal nur mit dem Teil `treppe`. Eine Ursache im Zweig ist nicht gefunden, aber auch nicht ausgeschlossen.

## Was die Läufe gefunden haben

Diese Fehler steckten in k15 und sind behoben:

- Die Morgenkarte nannte in der Partie nie ein hungriges Tier, weil `farmday` nicht gespiegelt wurde. Die reinen Prüfungen sahen das nicht.
- Am Handy brach der Hinweis mitten im Wort um.

Drei rote Punkte lagen an der Prüfung selbst: Fabius stand vor der Pflanze, eine Mahlzeit lag im Spiel noch keine 30 Sekunden zurück, und einmal drückte die Prüfung vor dem Zielen.

Im ersten Lauf kam im fünften und sechsten Teil keine Verbindung zustande. Das liegt nicht an der Zahl der Teile: Später liefen alle neun in einem Browser, dazu je zehn Verbindungen ohne Spiel, mit frischen Kontexten und in derselben Partie nach dem Neuladen des Gastes. Bei der Gastgeberin blieb dabei immer genau eine Verbindung offen, und die Zahl der Takte wuchs nicht. In der Minute des Ausfalls verzeichnet die Firewall des Testrechners keinen Datenfluss des Browsers, bei gelungenen Verbindungen schon. Das deutet auf den Rechner, bewiesen ist es nicht.

## Bilder

- `mittag-meldung-B.jpg`, `mittag-hinweis-handy.jpg`, `mittag-karte-hoch.jpg`: Ausruhen ab Mittag (H17)
- `tisch-herz-A.jpg`, `tisch-herz-B.jpg`, `tisch-meldung-handy.jpg`: gemeinsames Essen (H22)
- `abend-karte-B.jpg`, `karte-handy.jpg`: Morgenkarte mit „Gut zu wissen“ (H19, H16, H18)
- `wesen-nacht-A.jpg`: zweite Zeile an der Glimmerpflanze (H16)
- `trog-leer.jpg`, `trog-voll.jpg`: Futter im Trog (H18)
- `vorrang-saat-B.jpg`, `vorrang-streicheln-B.jpg`: der Fuchs vor dem Beet (H20)
