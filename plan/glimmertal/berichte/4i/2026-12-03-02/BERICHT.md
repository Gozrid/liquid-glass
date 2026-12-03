# Glimmertal 0.8 · Lokale Abnahme der Phase 4

Spielstand `e139002` auf `main`, Protokoll 6, Weltformat 1 und Inhaltsstand 3. Am 03.12.2026 haben zwei frische Chromium-Profile die App aus dem lokalen Store installiert und die Geschichte über WebRTC gespielt. Geprüft wurde auf macOS arm64 mit Node 26.13.1, Playwright 1.65.1 und Headless-Chromium 159.0.8154.6. Browseraktionen liefen in eigenen Prüfprofilen.

| Prüfung | Beobachtung |
| --- | --- |
| Neue Welt | Die Bruchlandung begann auf Weidenhang. Beide Figuren erhielten den Faden, erfüllten Heddas Auftrag und erreichten den Altwald. [Store-Durchlauf](../../4i-store/2026-12-03-04/BERICHT.md) |
| Stein und Wiederaufnahme | Der verbaute Startstein zog an den gemeinsam bestätigten Platz. Die spätere erste Startstimme blieb beim Gastgeberwechsel sichtbar. Die ursprüngliche Bebauung blieb erhalten. [Karte](../../4i-store/2026-12-03-04/01-versetzter-stein.png) |
| Brücke, Schrein und Wächter | Ein eigener Übergang war vor der Reparatur begehbar. Die Reparatur erhielt die drei selbst gesetzten Steinblöcke und kostete jede Figur fünf Planken. Erst nach Fadenlicht und beiden Stimmen am Schrein war der Wächter erreichbar. Der Store-Lauf löste das friedliche Rätsel. Die separate Prüfszene schloss denselben Schritt auch mit abwechselnden Treffern ab. [Überquerung](../../4i-store/2026-12-03-04/02-eigener-uebergang.png) · [Beide Wächterwege](../../4g-szene/2026-12-03-05/BERICHT.md) |
| Formstab | Die erste Stimme allein vergab keine Gabe. Beide nahmen gemeinsam den Formstab an und bauten eine Dreierlinie. Gabe und Bauwerk waren nach dem zweiten Gastgeberwechsel erhalten. Die Modultests decken auch Flächen und die vollständige Rückweisung bei einem Hindernis in der letzten Zelle ab. [Store-Nachweis](../../4i-store/2026-12-03-04/protokoll.txt) · [Bauregeln](../../4s/2026-12-03-01/BERICHT.md) |
| Bestehende Höfe | Der 0.7-Hof behielt beide Truhen, Inhalt und Dorfauftrag. Ein älterer Hof mit einem Stall im geplanten Waldgebiet erhielt einen freien Ersatzstandort. Beide Figuren spielten darin bis zum Ende des Prologs. [Bestandsprüfung](../../4p/2026-12-03-03-main/BERICHT.md) |
| Bedienung und Offline-Update | Tagebuch, Karte und Kapitelanzeige bestanden die Desktop- und simulierten Touch-Prüfungen. Beide Profile öffneten nach dem Store-Update von 0.7.1 auf 0.8 den bebauten Hof ohne Server. [Tagebuch](../../4u/2026-12-03-05/BERICHT.md) · [Store-Oberfläche](../../3ui/2026-12-03-05/BERICHT.md) · [Offline-Neustart](../../3i-update/2026-12-03-07/BERICHT.md) |

Der gemeinsame Musterhof steht auf Revision 36 mit abgeschlossenem Prolog, Formstab und gespeichertem Steinstandort. Der mit dem Weltcodec ermittelte SHA-256 stimmt mit dem gemeinsam bestätigten Kopf überein. [Spielbarer Export](../../4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world) · [Erwartete Eigenschaften](../../4i-store/2026-12-03-04/lindhain-altwald-0.8.expect.json)

## Regression und offene Beobachtungen

Alle 508 Node-Prüfungen und 186 Prüfpunkte zum Hofjahr bestanden am Spielstand `e139002`. Der erste Hofprobe-Lauf enthielt eine Erwartung aus 0.7.1, nach der eine reguläre Welt keine Schrittanzeige hatte. Seit 0.8 müssen beide Profile dort die Bruchlandung sehen. Beide Profile zeigten die Bruchlandung wie erwartet. Die wiederholte Hofprobe bestand alle 82 Prüfpunkte. [Aufrufe und Dauer](messwerte.json) · [Node-Ausgabe](unit.txt) · [Hofjahr](2i-hof.txt) · [Ursprünglicher Hofprobe-Befund](1k.txt) · [Wiederholung](../2026-12-03-03/1k.txt)

Die Nacht des Absturzes wird im Prolog erzählt. Die Spielerinnen können unabhängig von der laufenden Hofuhr zustimmen. Ihre Rückmeldung zur Länge des ersten gemeinsamen Spielabends und die Messung auf dem echten iPad Air bleiben offen. Die drei folgenden Gebietspakete können mit der exportierten Welt beginnen.
