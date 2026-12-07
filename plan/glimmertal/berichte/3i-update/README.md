# 3I · Store-Update 0.6 auf 0.7 · 3. Dezember 2026

Der Test verwendet unter derselben Loopback-Adresse zwei unveränderliche Git-Snapshots. Chromium öffnet die beiden Testprofile zunächst mit `beebe47` (0.6). Die Installation, das Anlegen der Welt und das Setzen einer Planke erfolgen über Store, Lobby und bestätigte Spielaktion. Danach liefert derselbe Port den neueren Snapshot. Beide Profile aktualisieren Glimmertal im Store. Der Test vergleicht Store-Dateiliste und SHA-256 aller Paketdateien im Cache Storage mit dem ausgelieferten Snapshot. Er beendet den HTTP-Server, startet Chromium erneut und öffnet dieselbe Welt zu zweit weiter. Weltkennung, Saatwert, Blockänderung, gespeicherte Orte und Dorfanker werden auf beiden Geräten geprüft.

Aufruf aus der Prüfarbeitskopie mit installiertem Playwright. Standardport 8037, überschreibbar über `GLIMMER_UPDATE_PORT`.

```sh
node plan/glimmertal/tests/browser/3i-update.mjs <freigegebener-0.7-Commit>
```

Der lokale Snapshotserver fordert HTTP-Revalidierung an. Das beschleunigt den Wechsel des ausgelieferten Store-Katalogs. Die Store-Installation, Cache Storage, der Service Worker und der Browser-Neustart verwenden den normalen Produktpfad.

| Lauf | Ergebnis |
| --- | --- |
| [01](2026-12-03-01/protokoll.txt) | Phase-2-Ausgangswelt bestätigt. Chromium hielt den alten HTTP-Katalog nach dem Snapshotwechsel. |
| [02](2026-12-03-02/protokoll.txt) | Die sichtbare fableOS-Suche mit Neustart übernahm den neuen Katalog unter den Cache-Vorgaben des einfachen Python-Testservers zu diesem Zeitpunkt nicht. |
| [03](2026-12-03-03/protokoll.txt) | Gegen `6f373de` lief das Store-Update nach der HTTP-Revalidierung durch. 69 Paketdateien je Profil wurden bytegenau bestätigt. Beide Mesh-Worker und die ursprüngliche Koop-Welt starteten offline. Die zusätzliche Dorfprüfung las noch die gespeicherten Orte. Die korrigierte Prüfung liest die im laufenden Spiel eingeblendeten Dorfanker und vergleicht die gespeicherten Orte weiterhin mit 0.6. |
| [04](2026-12-03-04/protokoll.txt) | **21/21 bestanden** von `beebe47` auf den Paketcommit `f436d0f` einschließlich Gemeinschaftstruhen. 69 Paketdateien je Profil waren bytegenau. Die alte Welt war nach dem Offline-Neustart zu zweit spielbar. Die gespeicherten Orte und die Planke blieben erhalten. Beide Profile sahen die Dorfanker. |
| [05](2026-12-03-05/protokoll.txt) | **21/21 bestanden** von `beebe47` auf den endgültig integrierten Stand `61c83bd` auf Port 8037. Beide Profile hatten alle 69 Paketdateien bytegenau im Cache und öffneten dieselbe Welt offline gemeinsam. Die Planke, die gespeicherten Orte und die Dorfanker wurden bestätigt. [Messwerte](2026-12-03-05/messwerte.json) · [Offline-Bild](2026-12-03-05/03-welt-in-0.7-offline.png) |

## Store-Update 0.9 auf 0.95 · 7. Dezember 2026

Ausgangsstand ist `48256ef` (0.9). Aufruf mit beiden Commits: `node plan/glimmertal/tests/browser/3i-update.mjs <0.95-Commit> 48256ef`.

| Lauf | Ergebnis |
| --- | --- |
| [6i-01](2026-12-07-6i-01/protokoll.txt) | 25/26 auf `43c5b85`. In Profil B lag direkt nach dem Update eine abweichende `glimmer/audio/music.js` im Cache. Ursache siehe 7i-01 bis 7i-03. |
| [int-01](2026-12-07-int-01/protokoll.txt) | **26/26 bestanden** auf `4858b48`. |
| [int-02](2026-12-07-int-02/protokoll.txt) | **26/26 bestanden** auf den abgenommenen Stand `68fb482`. 91 Paketdateien je Profil bytegenau, die 0.9-Welt öffnet offline zu zweit auf Inhaltsstand 5. |
| [7i-01](2026-12-07-7i-01/protokoll.txt) | 25/26. Abweichung wiederholt: In Profil B lagen direkt nach dem Update `audio/music.js` und `audio/sounds.js` mit dem Inhalt von 0.9 im Cache, nach dem Offline-Neustart stimmten beide Profile. |
| [7i-02](2026-12-07-7i-02/protokoll.txt), [7i-03](2026-12-07-7i-03/protokoll.txt) | Läufe mit Spur. Der Store lädt den neuen Inhalt und schreibt ihn in den Cache. Die Prüfung begann ihren Vergleich davor: `waitForFunction` wartet eine asynchrone Bedingung nicht ab. |
| [7i-04](2026-12-07-7i-04/protokoll.txt) | **26/26 bestanden** mit der Korrektur, zwei weitere Läufe ebenso. Die Prüfung fragt ab, bis der Store die neue Fassung einträgt, und vergleicht nach dem Offline-Neustart beide Profile. |
