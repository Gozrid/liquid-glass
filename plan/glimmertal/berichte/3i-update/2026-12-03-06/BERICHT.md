# 3UI · Store-Update von 0.7 auf 0.7.1 am 03.12.2026

Zwei getrennte lokale Chromium-Profile installierten zuerst den Hauptstand `714fd75` und setzten im gemeinsamen Hof eine Planke. Nach dem Wechsel auf `68659d0` bot der Store in beiden Profilen das Update an. Alle 72 Paketdateien der installierten 0.7.1 stimmten bytegenau mit dem neuen Commit überein.

Nach Beenden des Servers öffneten beide Profile den Hof erneut über den Store. Der Mesh-Worker lief auf beiden Seiten, der Hof behielt Kennung, Saatwert und Planke. Die Dorfanker einschließlich Heddas Tür blieben erreichbar. 21 Prüfpunkte bestanden. Der Aufruf `node plan/glimmertal/tests/browser/3i-update.mjs 68659d0 714fd75` startet den eigenen Loopback-Server auf Port 8037. [Protokoll](protokoll.txt) · [Messwerte](messwerte.json) · [Aktualisierter Store](02-store-aktualisiert.png) · [Welt nach Offline-Neustart](03-welt-in-0.7.1-offline.png)
