# 3U · Dorf-Dialog · 3. Dezember 2026

`ui/village.js` setzt Gespräch, Geschenk, Auftrag, Fest und Laden in eine gemeinsame Tafel. Sie nutzt Fokus und Modalstil der bestehenden Hof-Tafeln. Gespräch und Angebot zeigen den gemeinsamen Ruf, gesperrte Waren nennen den nötigen Ruf. Der Kauf oder Verkauf übergibt je Klick ein Stück. Bestätigte Aktionsdaten ersetzen den bisherigen Stand über `update`.

`mountVillagePanel(root, {onAct, onClose, blocks})` liefert `open(data)`, `update(data)`, `close()`, `isOpen()` und `dispose()`. Daten sind `{conversation, festival, shop, items, coins, festivalParticipated?, notice?}`. Klicken, Enter oder Leertaste aktivieren die fokussierte Schaltfläche. Escape oder das Kreuz schließt die Tafel. Pfeiltasten und Tab bewegen den Fokus darin. Die Tafel gibt die Eingabe nach dem Schließen wieder an das Spiel zurück.

Der isolierte Test unter `tests/browser/3u.mjs` verwendet das echte UI-Modul und das echte Sortiment. Ein festes Gespräch und ein Fest simulieren die Bestätigung über `update`. Er prüft Meldungen und Payloads, Fokus, das Abfangen von Spieltasten, einen Kauf per Touch und die Meldung bei zu großer Entfernung.

- [Lauf 01](2026-12-03-01/browser.log) bestand die Bedienprüfung. Die Screenshots zeigten falsch dekodierte Umlaute in den HTML-Prüfdaten.
- [Lauf 02](2026-12-03-02/browser.log) bestand die Prüfungen mit UTF-8-Deklaration und überprüftem Umlaut im Gespräch.
- [Lauf 03](2026-12-03-03/browser.log) bestand nach dem Abgleich mit 3D. Der Dank für ein Geschenk erscheint erst nach der bestätigten Aktion. [Desktop](2026-12-03-03/desktop.png) · [Touch](2026-12-03-03/touch.png)

Die Integration bindet die Tafel an die echten Personen und an den Netzwerktransport an.
