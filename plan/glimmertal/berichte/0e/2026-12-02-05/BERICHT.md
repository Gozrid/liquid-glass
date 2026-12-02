# 0E · Zusammenspiel im lokalen Store · Abnahmelauf · 2026-12-02-05

**Anlass:** Alle Lieferungen der Phase 0 sind zusammengeführt, der Baumeister ist an die Sitzung angeschlossen, Store-Fassung 0.3. **Ergebnis:** bestanden, 75 von 75, Konsole ohne Befund. Damit ist das Prüftor von 0E lokal erfüllt.

Geprüfter Stand: Hauptstand nach Merge `98e40c6` mit Anschluss des Baumeisters. Integrationsadresse `http://127.0.0.1:8000`.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                        # 100 von 100
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs    # 75 von 75
node plan/glimmertal/tests/browser/0e-offline.mjs                              # 13 von 13, Lauf 2026-12-02-06
```

Protokolle: [Koop-Prüfung](protokoll.txt), [reine Prüfungen](unit-protokoll.txt), [Messwerte](messwerte.json), [Offline-Start](../2026-12-02-06/BERICHT.md).

Die Teile 1 bis 6 sind dieselben wie im Lauf [2026-12-02-03](../2026-12-02-03/BERICHT.md) und wieder bestanden. Das Startmenü bietet jetzt auch „Baumeister“ an. Neu ist Teil 7.

## Teil 7 · Hof im Baumeister ändern und zu zweit betreten

| Schritt | Ergebnis |
| --- | --- |
| A öffnet im Startmenü „Baumeister“, der Editor zeigt den mitgelieferten Hof Weidenhang, Zustand „unverändert“ | bestanden |
| A versetzt den Hofweg um einen Block nach Osten: Wegstück `[14,0,12]` abbauen (Gras erscheint), Wiese `[15,0,12]` abbauen, Stein in die Lücke setzen. Alles über Zielen und die Aktionen des Editors | bestanden, Anzeige „geändert“ |
| Zurücknehmen über die Leiste, Wiederholen über Umschalt+Strg+Z | bestanden |
| „Sichern“ meldet „Gesichert“ | bestanden |
| „Menü“ führt ohne Nachfrage zurück. Keine Fläche, keine Zeichenfläche und kein Editor bleiben stehen | bestanden |
| Browser von A geschlossen, Profil neu geöffnet, App über den Store geöffnet, „Baumeister“: der Weg liegt an der gesicherten Stelle, Zustand „Gesichert“ | bestanden |
| „Testwelt“ führt in die Lobby. B tritt mit eigenem Speicher bei, gleicher Kopf | 133 ms |
| A und B sehen in der Testwelt Gras bei `[-2,19,-4]` und Stein bei `[-1,19,-4]`, der Rest des Wegs ist unverändert | bestanden |
| Der Stand im Speicher von B enthält die Ortsfassung des Entwurfs | bestanden |
| B setzt eine Planke auf das versetzte Wegstück, A sieht sie | bestanden |

Belege: [Editor mit versetztem Weg](7-baumeister-weg-versetzt.png), [Testwelt im Fenster von B](7-testwelt-B.png).

## Messwerte dieses Rechners

| Größe | Wert |
| --- | --- |
| Einladung einfügen bis beide spielen | 244 ms, Wiederbeitritt 119 ms, Rollentausch 136 ms, Testwelt 133 ms |
| Welt aufbauen (576 Teilstücke, Worker) | 3,2 s |
| Zeichenroutine je Bild | 0,18 ms bei rund 20 000 Dreiecken |
| Verbindungsverlust erkannt | 265 ms |

Die Werte gelten für zwei Profile auf demselben Rechner über die Loopback-Adresse. Geräte und Internetanschlüsse misst 0T.

## Stand von 0E

| Teilschritt | Nachweis |
| --- | --- |
| Hof begehen und bauen | Teile 2 bis 4, Lauf 2026-12-02-03 und dieser Lauf |
| Hofentwurf sichern und öffnen | Teil 7, dazu [Editorprüfung](../../0c-b/2026-12-02-03/BERICHT.md) und [Ablage](../2026-12-02-01/BERICHT.md) |
| Zu zweit bauen | Teile 3 und 5 |
| Geänderten Hof im Koop prüfen | Teil 7 |
| Rollen tauschen | Teil 6 |
| Offline-Start mit Worker | [Lauf 2026-12-02-06](../2026-12-02-06/BERICHT.md) |

## Offen

- 0T: Geräteprobe auf Desktop-Chrome und iPad Air mit zwei Internetanschlüssen. Sie wartet auf einen Gerätetermin.
- Desktop-Firefox ist noch nicht ausprobiert.
- Welten leben bis zum Schließen der Gastgeberin. Dauerhaftes Speichern ist Phase 1.
