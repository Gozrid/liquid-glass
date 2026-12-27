# K15 · Hof und Alltag: H19, H16, H18, H20, H17, H22 (2026-12-27-01)

Geprüft: Zweig `glimmer/k15` bei b2e1197b, mit k11 aus dem Ziel (4035adc1) und `glimmer/k13` bei 3ea30ebb. Aufruf und Teile stehen im Kopf von `tests/browser/k15.mjs`, alle Einzelprüfungen in den beiden Messwertdateien.

Am Endstand:

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 1019 von 1019 |
| `k15.mjs` (neu, alle acht Teile, zwei Aufrufe) | 98 / 0 |
| `k13.mjs` | 137 / 0 |
| `k11.mjs` | 46 / 0 |

`szenen/pruefen.mjs alle` war in Ordnung, zuletzt vor dem letzten Hineinmergen von k13. Szenen hat dieses Paket nicht geändert.

Vor dem Hineinmergen von k11 und den letzten beiden Commits von k13, danach nicht wiederholt:

| Tor | bestanden / fehlgeschlagen |
| --- | --- |
| `2u` | 155 / 0 |
| `k14` | 51 / 0 |
| `7f` | 17 / 0 |
| `k10` | 71 / 0 |
| `2i-hof` | 23 / 1, bricht ab |

`2i-hof` bricht am unveränderten Ziel (4035adc1) an derselben Stelle ab: An der Versandkiste nimmt „Benutzen“ den Leuchtpunkt am Landeplatz. Alles, was dort nach diesem Punkt käme, ist damit ungeprüft. Nicht gelaufen sind `2i-wasser`, `7q` und `k17`, die auch schlafen.

## Was die Läufe gefunden haben

Diese Fehler steckten in k15 und sind behoben:

- Die Morgenkarte nannte in der Partie nie ein hungriges Tier, weil `farmday` nicht gespiegelt wurde. Die reinen Prüfungen sahen das nicht.
- Am Handy brach der Hinweis mitten im Wort um.

Drei rote Punkte lagen an der Prüfung selbst: Fabius stand vor der Pflanze, eine Mahlzeit lag im Spiel noch keine 30 Sekunden zurück, und einmal drückte die Prüfung vor dem Zielen. Nach vier Teilen kam im selben Browser keine weitere Verbindung zustande, die Ursache ist nicht untersucht. Das Tor läuft deshalb in zwei Aufrufen.

## Bilder

- `mittag-meldung-B.jpg`, `mittag-hinweis-handy.jpg`, `mittag-karte-hoch.jpg`: Ausruhen ab Mittag (H17)
- `tisch-herz-A.jpg`, `tisch-herz-B.jpg`, `tisch-meldung-handy.jpg`: gemeinsames Essen (H22)
- `abend-karte-B.jpg`, `karte-handy.jpg`: Morgenkarte mit „Gut zu wissen“ (H19, H16, H18)
- `wesen-nacht-A.jpg`: zweite Zeile an der Glimmerpflanze (H16)
- `trog-leer.jpg`, `trog-voll.jpg`: Futter im Trog (H18)
