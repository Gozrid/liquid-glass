# 1I-Abnahme mit den Korrekturen S1, S5, S8, S9 und S11 · 24.12.2026

**Ergebnis:** 123 von 123 Punkten grün, keine unerwartete Konsolenmeldung. Vorher waren es 92 Punkte in elf Teilen.

**Aufruf** (Arbeitskopie k03, Port 8103, stumm, unter der Browsersperre):

```text
GLIMMER_ROOT=<Arbeitskopie> GLIMMER_URL=http://127.0.0.1:8103 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/1i-abnahme.mjs
```

## Was neu geprüft wird

- **Teil 10 (S8, S11):** Die halbe Datei erwartet jetzt den Satz zu `bad_json`. Dazu kommen acht Dateien: höherer Inhaltsstand, unbekannter Generator, neueres Weltformat, unbekannter Block, unbekannter Gegenstand, fremde Datei, unmögliche Grenzen, fehlendes Feld. Jede nennt den passenden Satz, keine legt eine Welt an ([Bild](10-neuere-fassung-C.jpg)).
- **Teil 11** (Speicher gesperrt) ist unverändert und grün.
- **Teil 12 (S1):** `close` an der echten Verbindung mitten in der Partie. Die nächste Revision steht ohne Neuladen auf der Platte, gelesen über eine eigene Verbindung. Dazu: Öffnen scheitert in der Partie ([Bild](12-speicher-getrennt-Partie.jpg)) und im Startmenü ([Bild](12-speicher-antwortet-nicht.jpg)), ein anderes Fenster hebt die Datenbank wirklich an ([Bild](12-speicher-neuer.jpg)), schon das erste Öffnen scheitert.
- **Teil 13 (S5):** 50 Ablesungen in gut 10 Sekunden bei laufenden Aktionen, jede zeigt „Kein Platz zum Sichern“. Eine Meldung, nach der Freigabe genau einmal „Es wird wieder gesichert.“ ([Bild](13-kein-platz.jpg)).

Die Teile 12 und 13 stehen in `browser/1i-speicher.mjs` und laufen dort auch einzeln (`trennung`, `platz`).

## Nachgestellt, nicht echt

- Das Kontingent ist nicht wirklich erschöpft: Jede Schreibtransaktion bricht mit `QuotaExceededError` ab.
- Das `close`-Ereignis löst die Prüfung selbst aus. Ob Safari auf dem iPad die Verbindung im Hintergrund trennt und Glimmertal dort genauso heilt, zeigt nur das Gerät (0T).

[Protokoll](protokoll.txt) · [Messwerte](messwerte.json)
