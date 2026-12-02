# 0E · Offline-Start mit Worker · Wiederholung mit Fassung 0.3 · 2026-12-02-06

**Anlass:** Der Baumeister gehört jetzt zum Paket (34 Dateien). **Ergebnis:** bestanden, 13 von 13, Konsole ohne Befund.

```sh
node plan/glimmertal/tests/browser/0e-offline.mjs    # eigener Server auf Port 8019
```

Protokoll: [protokoll.txt](protokoll.txt), [Messwerte](messwerte.json). Ablauf und Begründung stehen im Lauf [2026-12-02-04](../2026-12-02-04/BERICHT.md).

| Schritt | Ergebnis |
| --- | --- |
| Paketcache enthält alle 34 ausgelieferten Dateien, darunter `builder/editor.js` und `render/mesh-worker.js` | bestanden |
| Server beendet, beide Profile neu gestartet, fableOS öffnet aus dem Cache | 1,0 s für beide |
| Glimmertal öffnet über den Store, Einladung, Antwort und Abgleich gelingen | 242 ms |
| Beide Fenster bauen 576 Teilstücke auf, `mode: worker` | bestanden |
| B setzt eine Planke, A sieht sie | bestanden |
