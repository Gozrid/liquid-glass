# Review Netz · Verbindung, Abgleich, Sitzung (22.12.2026)

Geprüft: `main` ab `2d88dda` (Store 1.0, Protokoll 9). Pfade relativ zu `assets/js/os/store/apps/glimmer/`. [Auftrag](../../../../auftraege/review/2026-12-22.md)

## Gesamturteil

Der Abgleich selbst ist solide: In 36 zufälligen Partien ohne Browser liefen die beiden Welten nie auseinander, auch nicht nach Trennungen an beliebiger Stelle und Gastgeberwechseln. Der Weg dorthin ist die Schwachstelle. Über zwei Internetanschlüsse verfällt der Antwortcode auf dem Gastgerät nach rund 15 Sekunden, das reicht für den Weg durch einen Messenger kaum. Im Spiel stören zwei Dinge: Wechselt die Gastgeberin den Tab, friert die Welt der anderen ohne Erklärung ein, und „Gemeinsam sichern“ meldet falschen Alarm, sobald der Gast dabei weiterarbeitet.

| Schwere | Zahl | Befunde |
| --- | --- | --- |
| kritisch | 1 | NETZ-01 |
| hoch | 2 | NETZ-02, NETZ-03 |
| mittel | 4 | NETZ-04 bis NETZ-07 |
| niedrig | 5 | NETZ-08 bis NETZ-12 |

## Befunde

### NETZ-01 · Über zwei Internetanschlüsse verfällt der Antwortcode nach rund 15 Sekunden

- **Schwere:** kritisch (über das Internet kommt praktisch keine Partie zustande) · **Art:** technisch
- **Fundstelle:** `net/peer.js:153-154`
- **Was passiert:** Die Gastgeberin schickt die Einladung, der Gast fügt sie ein und schickt den Antwortcode zurück. Sein Browser sucht ab diesem Moment schon nach der Gastgeberin. Deren Router lässt aber nichts durch, bis sie den Antwortcode eingelöst hat. Chromium gibt nach 15 s auf, Firefox nach 11 s. `peer.js` wertet das als Ende des Versuchs, obwohl die eigene Wartefrist fünf Minuten beträgt. Der Gast sieht „Die Verbindung kam nicht zustande“, die Gastgeberin wartet nach dem Einfügen 20 s und sieht dasselbe. Beide fangen von vorn an, mit demselben Ergebnis.
- **Beleg:** nachgestellt mit einem örtlichen UDP-Vermittler, der wie ein Router erst nach dem ersten Paket der Gastgeberin öffnet: [antwort-hinter-nat.mjs](antwort-hinter-nat.mjs), [Chromium](antwort-hinter-nat-chromium.txt), [Firefox](antwort-hinter-nat-firefox.txt). Nach 2 und 10 s klappt es, ab 15 s nicht mehr. Bei 15 s meldete die Gastgeberin sogar „verbunden“, während der Gast schon aufgegeben hatte.
- **Grenze:** Erreichen sich die Geräte direkt (dasselbe WLAN), hält der Code: in beiden Browsern bis 60 s, in Chromium bis 120 s geprüft ([Chromium](antwort-chromium.txt), [Firefox](antwort-firefox.txt)). Deshalb sehen die bisherigen Prüfungen den Fehler nicht. Router, die fremde Pakete an einen offenen Anschluss durchlassen, sind ebenfalls nicht betroffen. Safari ist nicht geprüft.
- **Vorschlag:** Beim Gast `failed` nicht als Ende werten, solange er auf das Einlösen wartet. Als Gegenprobe im Prüfbrowser verband Chromium damit noch nach 200 s ([Ausgabe](antwort-hinter-nat-chromium-variante.txt)). Firefox beendet den Versuch selbst, dort hilft das nicht ([Ausgabe](antwort-hinter-nat-firefox-variante.txt)). Die Gegenprobe bildet nur den Router der Gastgeberin nach, die Bestätigung gehört in die Geräteprobe 0T.

### NETZ-02 · Wechselt die Gastgeberin den Tab, friert die Welt des Gasts ohne Hinweis ein

- **Schwere:** hoch · **Art:** technisch und fachlich
- **Fundstelle:** `play.js:1213-1224` (Simulation hängt an der Bildschleife), `session.js:710-714` (Tabwechsel sichert nur), `net/sync.js:371-380` (Herzschlag läuft weiter)
- **Was passiert:** Die Gastgeberin schaut kurz in einen anderen Tab. Der Browser hält ihre Bildschleife an, also steht die Simulation. Herzschlag und Nachrichten laufen weiter, die Verbindung gilt als gesund. Der Gast kann sich nicht mehr bewegen und die Uhr steht, sein Bildschirm zeigt aber keinerlei Meldung. Bauen geht weiter, was es noch rätselhafter macht.
- **Beleg:** nachgestellt, 40 s lang ohne Reaktion: [verdeckt.mjs](verdeckt.mjs), [Ausgabe](verdeckt.txt). Der Testtreiber hält Seiten immer sichtbar, deshalb hält das Skript die Bildschleife selbst an.
- **Vorschlag:** Beim Verdecken die andere Seite benachrichtigen und auf beiden Geräten „… ist gerade nicht am Spiel“ anzeigen, beim Zurückkommen von selbst weiterlaufen.

### NETZ-03 · „Gemeinsam sichern“ meldet verschiedene Stände, wenn der Gast dabei weiterarbeitet

- **Schwere:** hoch · **Art:** technisch
- **Fundstelle:** `session.js:634-637`, `play.js:1016-1019`
- **Was passiert:** Die Gastgeberin sichert, während der Gast gräbt oder baut. Ihre Uhr hält an, Wünsche des Gasts nimmt sie aber weiter an. Trifft einer ein, während sie noch schreibt, ist der Gast beim Sichern eine Revision weiter. Es erscheint „Die Stände stimmen nicht überein. Verbindet euch neu, dann wird abgeglichen.“ Das stimmt nicht: Beide Stände sind gleich. Wer dem Rat folgt, tauscht grundlos zwei neue Codes aus.
- **Beleg:** nachgestellt. In drei Läufen scheiterten 10 von 50, 7 von 50 und (Musterwelt der Vollversion) 13 von 60 Sicherungen. Ruht der Gast, gelingen alle. Danach waren die Stände jedes Mal gleich, wo verglichen wurde. [sichern-rennen.mjs](sichern-rennen.mjs), [Ausgabe des zweiten Laufs](sichern-rennen.txt), [große Welt](sichern-grosse-welt.txt)
- **Vorschlag:** Wünsche des Gasts im Zustand `saving` zurückstellen und danach abarbeiten. Bei abweichendem Kopf zuerst still ein zweites Mal sichern.

### NETZ-04 · Ein Aussetzer ab sieben Sekunden kostet zwei neue Codes, obwohl sich die Verbindung selbst erholt

- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `net/sync.js:377`, `session.js:525` und `session.js:609`, `net/peer.js:28` (`lost: 3000`)
- **Was passiert:** WLAN-Wechsel, Router-Schluckauf oder ein kurz gesperrtes Tablet: Nach 7 s Stille beendet die Sitzung die Verbindung endgültig. Weiter geht es nur mit neuer Einladung und neuer Antwort.
- **Beleg:** Die 7-s-Frist ist am Code belegt. Nachgestellt ist die Verbindungsschicht: Sie schließt ausgeliefert nach 8,8 s. Mit längerer Nachfrist lief dieselbe Verbindung nach 12 s Ausfall von selbst weiter, nach 20 s nicht mehr. [aussetzer.mjs](aussetzer.mjs), [Ausgabe](aussetzer.txt). Das Verhalten eines gesperrten iPads ist eine Vermutung.
- **Vorschlag:** Bei Stille die Partie anhalten, die Verbindung aber etwa 15 s offen lassen und bei Lebenszeichen neu abgleichen. Erst danach neue Codes verlangen.

### NETZ-05 · Scheitert der Aufbau der Partie, bleibt der Gast ohne Ausweg bei „Spielstände werden abgeglichen“

- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `session.js:571-598` (`ready` ohne Fehlerbehandlung), `session.js:541` (Ansicht ohne Knopf)
- **Was passiert:** Verweigert der Browser WebGL oder scheitert das Lesen des Stands, bleibt „Gleich geht es los.“ stehen, ohne Meldung und ohne Knopf. Es hilft nur, das Fenster zu schließen. Die Gastgeberin spielt derweil mit einer reglosen Figur.
- **Beleg:** nachgestellt mit gesperrtem WebGL: [ohne-webgl.mjs](ohne-webgl.mjs), [Ausgabe](ohne-webgl.txt), [Bild](ohne-webgl-gast.jpg)
- **Vorschlag:** Fehler in `ready` abfangen, der Gegenseite den Grund nennen und zurück in die Lobby. Die Abgleichansicht braucht „Abbrechen“.

### NETZ-06 · Die Figur des Gasts reagiert spürbar später als die der Gastgeberin

- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** `play.js:106` (`POSE_DELAY`), `play.js:1086-1101`
- **Was passiert:** Der Gast sieht auch die eigene Figur erst, wenn die Gastgeberin den Schritt gerechnet hat, und dann noch 100 ms verzögert. Vom Tastendruck bis zur Bewegung vergehen im Median 131 ms, bei der Gastgeberin 32 ms. Auf demselben Rechner gemessen, im Internet kommt die Laufzeit hin und zurück dazu. Beim Anhalten läuft die Figur etwa 100 ms nach, was das Bauen an Kanten erschwert.
- **Beleg:** nachgestellt: [eingabe-verzug.mjs](eingabe-verzug.mjs), [Ausgabe](eingabe-verzug.txt)
- **Vorschlag:** Die eigene Figur auf dem Gastgerät sofort mit `sim/movement.js` mitrechnen und sanft an den bestätigten Stand angleichen.

### NETZ-07 · Fehlt ein Weg ins Internet, rät die Lobby endlos zu neuen Einladungen

- **Schwere:** mittel · **Art:** technisch und fachlich
- **Fundstelle:** `net/peer.js:46`, `net/peer.js:56` und `net/peer.js:177`, `session.js:74`
- **Was passiert:** Der Code gilt als brauchbar, sobald irgendein Weg darin steht, auch wenn der STUN-Dienst nicht geantwortet hat. Dann kann es nur im selben Netz klappen, und niemand erfährt das. Manche Anschlüsse lassen außerdem grundsätzlich keine Direktverbindung zu, eine Vermittlung (TURN) gibt es nicht. In beiden Fällen heißt es jedes Mal „Erstelle eine neue Einladung und versucht es noch einmal“.
- **Beleg:** am Code belegt. Wie häufig es die Spielerinnen trifft, klärt nur die Geräteprobe 0T.
- **Vorschlag:** Beim Erzeugen warnen, wenn kein öffentlicher Weg gefunden wurde. Nach dem zweiten Fehlschlag konkret raten (dasselbe WLAN, Hotspot). Über TURN entscheidet der Nutzer.

### NETZ-08 · Trifft beim Schreiben eine weitere Revision ein, verwirft der Speicher den Verlauf der Welt

- **Schwere:** niedrig (enges Zeitfenster) · **Art:** technisch · gehört auch zum Bereich `speicher`
- **Fundstelle:** `save/world-store.js:382`: `lastRev()` wird erst nach dem Berechnen des Fingerabdrucks gelesen. Aufrufer `session.js:194`, `session.js:634`, `session.js:655`
- **Was passiert:** Dieselbe Lage wie NETZ-03. Der Speicher hält den Stand für einen Rückschritt, löscht Journal, Vorgängerbelege und den gemeinsam bestätigten Kopf und verliert die neue Revision. Die nächste Änderung heilt das Journal, die Belege bleiben weg. Folge kann eine unnötige Wahl „Zwei verschiedene Stände“ sein.
- **Beleg:** nachgestellt am Speicher in Node: [put-rennen.mjs](put-rennen.mjs), [Ausgabe](put-rennen.txt). Im Browser in 60 Sicherungen mit der großen Welt nicht aufgetreten. Die unnötige Wahl ist eine Vermutung.
- **Vorschlag:** `lastRev()` und das Vorgemerkte beim Aufruf von `put` festhalten, spätere Deltas behalten.

### NETZ-09 · Einladung und Antwort haben verschiedene Fristen

- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** `net/peer.js:28`
- **Was passiert:** Die Einladung gilt 15 Minuten, der Gast gibt aber fünf Minuten nach seiner Antwort auf. Löst die Gastgeberin danach ein, wartet sie 20 s und erhält die allgemeine Fehlermeldung statt „abgelaufen“.
- **Beleg:** am Code belegt
- **Vorschlag:** Gleiche Frist auf beiden Seiten und in der Lobby anzeigen.

### NETZ-10 · Der Gast wird aufgefordert, eine Einladung zu erstellen

- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** `net/peer.js:46`, `ui/lobby.js:174`
- **Was passiert:** Beim Fehlschlag liest auch der Gast „Erstelle eine neue Einladung“, darunter der Knopf „Neue Einladung“. Der leert bei ihm nur das Eingabefeld. Einladen kann allein die Gastgeberin.
- **Beleg:** Text nachgestellt (Gastmeldung in den Ausgaben zu NETZ-01), Knopf am Code belegt
- **Vorschlag:** Für den Gast „Bitte um eine neue Einladung“ und „Neuen Code einfügen“.

### NETZ-11 · Absichtliches Verlassen sieht für die andere wie eine Störung aus

- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** `session.js:224-234`, `session.js:82`
- **Was passiert:** Geht eine ins Startmenü oder schließt das Spiel, liest die andere „Die Verbindung ist getrennt“ und versucht womöglich, sich neu zu verbinden.
- **Beleg:** am Code belegt (`dropNet` schließt ohne `bye`)
- **Vorschlag:** Vor dem Schließen `bye { reason: 'left' }` senden und „… hat das Spiel verlassen“ zeigen.

### NETZ-12 · Ab dem fünften schnellen Wunsch gehen Eingaben des Gasts still verloren

- **Schwere:** niedrig · **Art:** technisch
- **Fundstelle:** `play.js:607`, Folge auch in `play.js:808-810`
- **Was passiert:** Ein Wunsch ist unterwegs, drei warten, jeder weitere entfällt ohne Meldung, etwa beim schnellen Klicken auf „Herstellen“ mit hoher Laufzeit. Trifft es das Melden der Laterne in der Hand, holt das Spiel es erst beim nächsten Wechsel nach.
- **Beleg:** am Code belegt
- **Vorschlag:** `request` soll bei voller Schlange `false` liefern, das Licht dann erneut melden.

## Geprüft und in Ordnung

- **Gleichlauf.** 216 Verbindungen, rund 37.600 zufällige Wünsche (auch fehlerhafte und doppelte), 144 Trennungen, zufällige Gastgeberwechsel, neue Welten und drei Musterwelten. Verglichen in den 72 Runden ohne Trennung: Fingerabdruck beider Stände, Stand aus dem Journal, Wasser und Dorfbewohner, die beiden letzten auch gegen einen frisch geladenen Stand. Keine Abweichung, keine Lücke, keine unnötige Wahl. Viele Zufallswünsche wurden abgelehnt, angenommen wurden vor allem Bauen, Gaben, Faden, Ruhe und Feldarbeit. [fuzz.mjs](fuzz.mjs), Ausgaben [1](fuzz-1.txt) [2](fuzz-2.txt) [3](fuzz-3.txt)
- **Freigabe.** Nach 20 Wiederaufnahmen und 20-mal Verlassen und Öffnen sind Worker, Audio und Verbindungen vollständig beendet, Lauscher und Elemente wachsen nicht. WebGL-Kontexte überlässt das Spiel dem Browser, auch nach 42 Stück gab es keine Warnung. [Ausgabe](neu-verbinden.txt)
- **Langsame Geräte.** Auch bei 14-fach gedrosseltem Prozessor startet die Vollversionswelt in gut einer Sekunde, der Herzschlag bricht nicht ab. [Ausgabe](langsames-geraet.txt)
- **Große Nachrichten.** Die erste Revision alter Musterwelten bleibt unter 7 KB, weit unter der Grenze von 256 KiB. [Ausgabe](erste-revision.txt)
- **Prüfung der Wünsche.** Position und Bewegung rechnet allein die Gastgeberin, falsch geformte Wünsche lehnt sie ab, ohne den Stand zu ändern.
- **Zustimmung zu zweit** (am Code gelesen): Stimmen stehen im gespeicherten Stand und überleben eine Trennung. Beim Abschluss prüft die Regel beide Figuren noch einmal vor Ort.

## Nicht geprüft

- Echte Geräte, zwei echte Internetanschlüsse, STUN, Safari und iPad (Sperren, App-Wechsel, Ton nach dem Aufwachen). Das WebKit des Testtreibers findet hier keine Verbindungswege.
- Trennung genau während Schlaf oder Ballonfahrt im Browser. Beide sind je eine Revision und damit nur über den Zufallslauf und das Lesen abgedeckt.
- Voller Sendepuffer mit gebremster Leitung (nur gelesen).
- Speicherformate und Spielregeln (andere Bereiche).

Skripte laufen mit `GLIMMER_URL=http://127.0.0.1:<port> node <skript>`, `fuzz.mjs`, `put-rennen.mjs` und `erste-revision.mjs` ohne Server.
