# k04 · Tafeln und Spielmenü · 24.12.2026

**Anlass.** Korrekturen [B11](../../../korrekturen.md#b11), [B2](../../../korrekturen.md#b2), [B20](../../../korrekturen.md#b20) und [B5](../../../korrekturen.md#b5): Klicks gingen verloren, wenn eine Tafel zwischen Drücken und Loslassen neu zeichnete, Tab verließ offene Tafeln, und hinter dem Spielmenü lief das Spiel auf Tasten weiter.

**Ergebnis.** Tafeln, Tagebuch, Dorffenster und Schnellleiste gleichen sich über `ui/patch.js` an, statt neu gebaut zu werden. `trapTab` hält den Fokus in jeder Tafel. Das Spielmenü nimmt Esc, Pfeile und Tab selbst an und hält die Eingaben dahinter an. Vertrag: [technik.md 9.10](../../../technik.md).

**Geprüfter Stand.** Zweig `glimmer/k04`, Port 8104, zwei Profile mit echter Verbindung, ohne Fenster und stumm: [`k04-partie.mjs`](../../../tests/browser/k04-partie.mjs) 50 von 50 ([protokoll.txt](protokoll.txt)). [`k04-tafeln.mjs`](../../../tests/browser/k04-tafeln.mjs) mit einem Profil: 91 von 91.

| Angekommene Klicks ([messwerte.json](messwerte.json)) | gedrückt | mit Angleichen | Gegenprobe ohne |
| --- | --- | --- | --- |
| [Karte](b2-karte.jpg) „An meiner Position“, die andere läuft | 40, 80, 150, 250 ms | je 20 von 20 | 6 von 20 (150 ms) |
| Reiter „Karte“, die andere läuft | 150 ms | 20 von 20 | nicht gemessen |
| Inventar, die andere baut | 40, 80, 150, 250 ms | je 20 von 20 | nicht gemessen |
| Inventar, der eigene Bestand ändert sich | 150 ms | 20 von 20 | 0 von 20 |

Blöcke der Partnerin zeichnen das eigene Inventar gar nicht mehr neu. Den verlorenen Klick zeigt dort deshalb der eigene Bestand.

**Grenzen.** Die Gegenprobe ersetzt nur `ui/patch.js` durch einen Neubau, der übrige Stand ist der neue. Auf dem simulierten Tablet öffnet die Esc-Taste das Menü, weil das Prüfwerkzeug zwei Finger nicht einzeln heben kann.

**Offen.** Geräteprobe auf dem iPad. Esc bei Tastatursperre im echten Vollbild von Chrome: Die Prüfung schickt die Taste an die Seite, was der Browser selbst mit Esc tut, zeigt sie nicht.
