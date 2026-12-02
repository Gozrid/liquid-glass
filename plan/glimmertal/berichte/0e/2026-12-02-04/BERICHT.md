# 0E · Offline-Start mit Worker · Integrationslauf · 2026-12-02-04

**Anlass:** Der Mesh-Worker gehört seit 0B-R zum Paket. Abschnitt 9.4 verlangt den Start aus dem Offline-Cache mit Worker. **Ergebnis:** bestanden, 13 von 13, Konsole ohne Befund.

## Lauf

```sh
node plan/glimmertal/tests/browser/0e-offline.mjs    # eigener Server auf Port 8019, 13 von 13
```

Protokoll: [protokoll.txt](protokoll.txt), [Messwerte](messwerte.json), Beleg: [Fenster B ohne Server](offline-B.png).

`browser/0e-offline.mjs` ist neu. Die Prüfung startet einen eigenen Server auf einem freien Port (`GLIMMER_OFFLINE_PORT`, Vorgabe 8019) und beendet ihn vor dem zweiten Start. Der Integrationsserver auf 8000 bleibt unberührt.

| Schritt | Ergebnis |
| --- | --- |
| Mit Server: zwei frische Profile laden Glimmertal aus dem Store und öffnen das Startmenü | bestanden |
| Paketcache `fableos-apps` enthält alle 33 ausgelieferten Dateien, darunter `render/mesh-worker.js` | bestanden |
| Bis hierher lief keine Partie, der Worker wurde mit Server nie gestartet | bestanden |
| Beide Browser geschlossen, Server beendet, unter der Adresse antwortet nichts mehr | bestanden |
| Ohne Server: beide Profile neu gestartet, fableOS öffnet aus dem Cache | 1,0 s für beide |
| Ohne Server: Glimmertal öffnet über den Store, Einladung, Antwort und Abgleich gelingen | 240 ms |
| Ohne Server: beide Fenster bauen 576 Teilstücke auf, `mode: worker` | bestanden |
| Ohne Server: B setzt eine Planke, A sieht sie | bestanden |

## Warum eine eigene Prüfung

Die Netzsperre des Testbrowsers (`setOffline(true)`) sperrt auch die Direktverbindung zwischen den beiden Profilen. Einladung und Antwort entstehen noch, der Verbindungsaufbau scheitert im Schritt „Verbindung herstellen“. Mit beendetem Server kommt die Seite nur noch aus dem Cache, und die beiden Browser erreichen einander weiter über die Loopback-Adresse. Das entspricht dem Fall, den die Spielerinnen erleben: Die Seite ist nicht erreichbar, das eigene Netz steht.

## Offen

- Auf einem Gerät ganz ohne Netz kann keine Direktverbindung entstehen. Der Fall gehört zur Geräteprobe 0T.
- Ein Store-Update von einer älteren Fassung prüft 7Q.
