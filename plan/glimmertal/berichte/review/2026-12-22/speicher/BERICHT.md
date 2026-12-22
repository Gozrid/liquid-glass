# Review `speicher` · Speichern, Migration, Store, Offline (22.12.2026)

Geprüft auf `main` ab `8b41cec` (Store 1.0, Protokoll 9, Inhaltsstand 5). Kürzel SPEI, Port 8052.

## Gesamturteil

Der Kern hält: In keinem nachgestellten Ablauf ging ein schon gesicherter Stand verloren, und keine auf normalem Weg entstandene Welt ließ sich nicht mehr öffnen. Beide Geräte tragen die ganze Welt, deshalb fängt die Partnerin fast jeden Ausfall auf. Die Schwächen liegen in der Sitzung darüber. Sie erholt sich nicht, wenn der Browser die Datenbank trennt oder ein zweiter Tab dazwischenschreibt, meldet Speicherfehler unzuverlässig und verspricht in einem Fall eine Sicherung auf beiden Geräten, die es nicht gibt. Für das iPad fehlt jede Vorsorge gegen das Aufräumen durch Safari.

**Befunde:** kritisch 0 · hoch 3 · mittel 6 · niedrig 5

### Was gut ist

- **Schreiben ist unteilbar.** Journal, Schnappschuss und Kopf wechseln in einer Transaktion. 40 Zufallsfolgen zu je 100 Schritten (Anhängen, Schreiben, Störung beim Schreiben, Neustart mit und ohne Verlust, Abgleich) blieben ohne Auffälligkeit. Nach jedem Schritt bestand auch die Systemsicherung ihre eigene Prüfung ([Skript](zufall-speicher.mjs), [Ausgabe](lauf-zufall.txt)).
- **Heben alter Welten.** Alle fünf älteren Musterwelten (Inhaltsstand 1, 2 und 4) kommen auf den aktuellen Stand, soweit er für sie gilt. Wiederholtes Heben ergibt dieselbe Änderung, zweimal Heben ändert nichts, ein Abbruch davor schadet nicht ([Ausgabe](lauf-heben.txt)).
- **Wachstum ist unkritisch.** Bei 60 000 geänderten Zellen ist die Welt 3 MB groß, der Fingerabdruck braucht 43 ms, 400 Deltas nachzuspielen 26 ms ([Ausgabe](lauf-wachstum.txt), nur Rechenanteil in Node auf diesem Rechner).
- **Wer gewinnt, ist geregelt.** Ein nachweisbar älterer Stand holt auf. Bei einer Verzweigung wird gefragt, und der unterlegene Stand wird vor dem Ersetzen als Kopie geschrieben.
- **HTML im Weltnamen** erscheint in Liste und Meldung als Text ([Ausgabe](lauf-datei.txt)).

### Geprüft

Ganz gelesen: `save/*.js`, `state.js`, `place-format.js`, `versions.js`, `content/catalog.js`, `glimmer.js`, `ui/start.js`, `session.js`, `net/sync.js`, `sw.js`, `pwa.js`. In Teilen: `registry.js`, `ui/lobby.js`, `play.js`, `os/apps/settings.js` und `store.js`. Nachgestellt mit zwei Browserkontexten und in Node, Skripte und Ausgaben liegen in diesem Ordner.

### Nicht geprüft

- Safari und iPad. Aussagen dazu stützen sich auf den Code und auf bekanntes Verhalten von WebKit, nicht auf eine Messung.
- Ein echtes volles Kontingent. Die Vorgabe über die Entwicklerschnittstelle griff bei IndexedDB nicht, deshalb brach die Probe jede Schreibtransaktion ab.
- Dauer des Schreibens in IndexedDB bei großen Welten, sehr große Importdateien (es gibt keine Obergrenze), der Datei-Download aus der installierten App auf dem iPad.
- Baumeister-Entwürfe nur über die Ablage, nicht in der Bedienung.

## Befunde

### SPEI-01 · Trennt der Browser die Datenbank, sichert das Gerät bis zum Neuladen nichts mehr und die Weltliste verschwindet

- **Schwere:** hoch · **Art:** technisch
- **Fundstelle:** `session.js:157-175` (nur `onVersionChange` verwirft die alte Verbindung), `save/db.js:128` (`connection_lost`), `session.js:280-288`
- **Was passiert:** Während der Partie beendet der Browser die Verbindung zu IndexedDB. Das ist von Safari nach längerer Zeit im Hintergrund bekannt. Ab da scheitert jedes Schreiben. Die Anzeige nennt „Sichern fehlgeschlagen“, aber keinen Ausweg. Im Startmenü fehlen alle Welten, dort steht „Der Speicher dieses Browsers ist nicht erreichbar. Welten bleiben nur bis zum Schließen bestehen.“ „Welt öffnen“ legt dann eine flüchtige Welt an. Erst Neuladen hilft, und das sagt niemand.
- **Folge:** In der Probe spielte A bis Revision 7, gesichert blieb Revision 3. B hatte alles. Verloren ist der Fortschritt nur, wenn auch B ausfällt. Die leere Liste liest sich aber wie ein Totalverlust.
- **Beleg:** nachgestellt durch das `close`-Ereignis der Datenbank ([Ausgabe](lauf-verbindung.txt), [Bild](SPEI-verbindung-menue.jpg)). Wie oft es auf dem iPad vorkommt, ist nicht gemessen.
- **Vorschlag:** Bei `closed` und `connection_lost` die Datenbank neu öffnen, den Speicher wieder an die Welt binden und den laufenden Stand mit `put` schreiben. Misslingt das, „Seite neu laden, eure Welten sind noch da“ anzeigen.

### SPEI-02 · Glimmertal bittet nie um dauerhaften Speicher, Safari kann die Welten nach einer Spielpause löschen

- **Schwere:** hoch · **Art:** technisch
- **Fundstelle:** `os/pwa.js:38` und `:158` (nur bei installierter App), `os/apps/settings.js:201` (Knopf in den Einstellungen), in `glimmer/` kein Aufruf. Leere Liste: `ui/start.js:196`
- **Was passiert:** Wer im Browser-Tab spielt, behält löschbaren Speicher. Safari räumt Daten von Seiten, die sieben Nutzungstage lang nicht besucht wurden. Nach einer Pause ist die Liste dann leer: „Noch keine Welt auf diesem Gerät. Lege eine neue an …“. Weder im Spiel noch im Menü steht, dass die Installation oder eine Datei davor schützt. Spielen beide im Safari-Tab, kann die Welt auf beiden Geräten weg sein.
- **Beleg:** am Code belegt (fehlende Anfrage, fehlender Hinweis). Die Löschregel ist bekanntes WebKit-Verhalten und hier nicht nachgestellt. Im Spielplan und in den offenen Punkten steht dazu nichts.
- **Vorschlag:** Beim Anlegen und beim ersten Beitritt `navigator.storage.persist()` rufen. Wird es abgelehnt, einmal zur Installation auf dem Home-Bildschirm raten. In der leeren Liste erwähnen, dass eine Einladung der Partnerin die gemeinsame Welt zurückbringt.

### SPEI-03 · „Auf beiden Geräten gesichert“ stimmt nicht, wenn ein Gerät keinen dauerhaften Speicher hat

- **Schwere:** hoch · **Art:** technisch
- **Fundstelle:** `session.js:436` (flüchtiger Speicher für den Gast), `session.js:623-668`, `state.js:140-163`
- **Was passiert:** B tritt bei, während IndexedDB nicht verfügbar ist (privater Modus, gesperrt, oder nach SPEI-01). „Gemeinsam sichern“ meldet auf beiden Geräten „Auf beiden Geräten gesichert.“ Bei B liegt der Stand nur im Arbeitsspeicher und ist nach dem Schließen weg. A verlässt sich auf eine zweite Kopie, die es nicht gibt, und die Weltliste nennt die Welt „gemeinsam gesichert“. In der Partie weist nichts darauf hin.
- **Beleg:** nachgestellt ([Ausgabe](lauf-privat.txt), [Bild vom Gerät ohne Speicher](SPEI-privat-gast.jpg))
- **Vorschlag:** Der flüchtige Speicher soll sich zu erkennen geben, `onSaveAt` dann mit einem Fehler antworten. Text auf beiden Seiten: „Nur auf einem Gerät gesichert“. Dazu ein dauerhafter Hinweis im HUD des flüchtigen Geräts.

### SPEI-04 · Bei vollem Speicher verschwindet die Fehleranzeige sofort wieder

- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `session.js:212-217` (`showSave('idle')` nach jedem `append`), `session.js:301`, `save/world-store.js:417-427`
- **Was passiert:** Jede Schreibtransaktion scheitert. Die feste Anzeige „Sichern fehlgeschlagen“ wird von der nächsten Handlung gelöscht. In 50 Ablesungen über 10 Sekunden war sie nie zu sehen. Stattdessen erscheint bei jeder Revision die Meldung „Der Stand ließ sich nicht sichern.“ und überdeckt andere Meldungen. Sie nennt weder Ursache noch Abhilfe. Das Vorgemerkte bleibt erhalten und wird geschrieben, sobald wieder Platz ist.
- **Beleg:** nachgestellt mit abgebrochenen Transaktionen ([Ausgabe](lauf-kontingent.txt))
- **Vorschlag:** Den Fehlerstand halten, bis ein Schreibvorgang gelingt, und die Meldung nur beim Wechsel zeigen. Bei `QuotaExceededError` auf vollen Speicher und „Datei“ hinweisen.

### SPEI-05 · Öffnet ein zweiter Tab dieselbe Welt, sichert der spielende Tab nie wieder, der Rat dazu hilft nicht

- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `save/world-store.js:275-283` und `:541-549`, `session.js:90`
- **Was passiert:** Schon „Öffnen“ im zweiten Tab schreibt einen Schnappschuss. Der spielende Tab erhält danach bei jedem Schreiben `conflict`. Die Meldung rät: „Schließe es und versuche es erneut.“ Nach dem Schließen des zweiten Tabs bleibt der Fehler bestehen. In der Probe standen 9 Revisionen nur im Arbeitsspeicher, nach dem Verlassen lag bei A Revision 5, bei B Revision 15.
- **Folge:** Der Fortschritt kommt beim nächsten Abgleich von B zurück. Fällt B aus, ist er weg.
- **Beleg:** nachgestellt ([Ausgabe](lauf-tabs.txt))
- **Vorschlag:** Eine geöffnete Welt mit `navigator.locks` sperren und im zweiten Tab „ist schon geöffnet“ zeigen. Mindestens bei `conflict` den gespeicherten Kopf neu lesen: Ist er ein Vorgänger des laufenden Stands, weiterschreiben.

### SPEI-06 · Eine Welt aus der Datei zurückholen heißt erst löschen, danach können die Figuren dauerhaft vertauscht sein

- **Schwere:** mittel · **Art:** technisch und fachlich
- **Fundstelle:** `session.js:87`, `:376-386`, `:351`, `save/world-store.js:579-583`, `net/sync.js:101-106`
- **Was passiert:** Gibt es die Welt schon, verlangt das Menü: „Lösche sie zuerst“. Es vergleicht nicht, ob die Datei älter ist. Beim Löschen geht auch verloren, welche Figur zu diesem Gerät gehört. Lädt danach die bisherige zweite Spielerin ein, bekommt sie Figur 1 samt Inventar und Aussehen ihrer Partnerin. Beide Geräte merken sich das. Auch wenn danach wieder die erste einlädt, bleibt der Tausch. Einen Weg, die Figur zu wählen, gibt es nicht.
- **Beleg:** nachgestellt: Plätze A 1, B 2 → nach dem Import A 2, B 1 → bleibt so ([Ausgabe](lauf-figuren.txt))
- **Vorschlag:** `importWorld(text, { replace: true })` gibt es schon und behält die Figur. Im Menü beide Stände mit Datum nennen und „Ersetzen“ oder „Als Kopie laden“ anbieten. Bei einer Welt ohne Zuordnung fragen, wer man ist.

### SPEI-07 · Scheitert der Aufbau der Partie, bleiben beide bei „Spielstände werden abgeglichen“ ohne Knopf hängen

- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `session.js:571-598` (`ready` ohne Fehlerbehandlung), `session.js:541`, `render/renderer.js:321`
- **Was passiert:** Wirft `createPlay`, wechselt der Zustand nicht. Die Ansicht hat keinen Knopf, nur das Schließen des Fensters hilft. Auslöser in der Probe war eine Welt mit unmöglichen Grenzen (SPEI-12). Nach dem Code gilt dasselbe, wenn das Gerät kein WebGL 2 liefert.
- **Beleg:** nachgestellt mit der Welt, für WebGL am Code belegt ([Ausgabe](lauf-datei.txt), [Bild](SPEI-haengt.jpg))
- **Vorschlag:** Fehler in `ready` abfangen, Verbindung lösen und mit einer Meldung ins Startmenü führen.

### SPEI-08 · Bricht das Netz beim Update ab, bleibt eine gemischte Fassung liegen und Glimmertal startet nicht

- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `sw.js:90-99` (App-Dateien werden einzeln ersetzt, Fehler übergangen)
- **Was passiert:** Der Service Worker ersetzt App-Dateien nacheinander im laufenden Bestand. Reißt das Netz ab oder hält das iPad ihn an, liegen neue und alte Module nebeneinander. fableOS meldet trotzdem „Update bereit“. Nach dem Neustart öffnet sich Glimmertal nicht, auch beim ersten Start mit Netz noch nicht. Erst eine weitere Suche und ein weiterer Neustart heilen es. Welten sind nicht betroffen.
- **Beleg:** nachgestellt mit eigenem Server und zwei geänderten Modulen ([Skript](update-abbruch.mjs), [Ausgabe](lauf-update-abbruch.txt)). Am Code belegt ist eine Nebenfolge: Eine laufende Partie lädt `render/mesh-worker.js` beim Neuaufbau aus dem schon ersetzten Bestand.
- **Vorschlag:** App-Dateien wie den Kern erst vollständig in einen zweiten Zwischenspeicher laden, dann gemeinsam übernehmen. Fehlt eine, den alten Bestand behalten.

### SPEI-09 · Eine Datei aus einer neueren Fassung gilt als „beschädigt“

- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** `session.js:88`, `:93`, `:383`, `save/world-store.js:120-126`
- **Was passiert:** Eine hat schon aktualisiert und schickt ihre Welt. Die andere liest „Die Datei ist keine Glimmertal-Welt oder beschädigt.“ und könnte eine gute Sicherung wegwerfen. Der Grund `too_new` liegt vor, die Oberfläche wertet ihn nicht aus.
- **Beleg:** Fehlergrund nachgestellt, Anzeige am Code belegt ([Ausgabe](lauf-zu-neu.txt))
- **Vorschlag:** Bei `too_new` und `unsupported_generator` zum Aktualisieren raten.

### SPEI-10 · Bei zwei verschiedenen Ständen steht zur Wahl nur eine Revisionsnummer

- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** `ui/lobby.js:366-369`, `session.js:562`
- **Was passiert:** Die Karten zeigen „Revision 5012“ und „Revision 4890“. Spieltag, Kapitel oder Speicherzeit fehlen, das Paar muss raten. Der andere Stand bleibt als Kopie erhalten.
- **Beleg:** am Code belegt
- **Vorschlag:** Speicherzeit, Spieltag und Kapitel mitschicken und anzeigen.

### SPEI-11 · Ein Datensatz mit der Sammlung `__proto__` verändert die ganze Seite

- **Schwere:** niedrig · **Art:** technisch
- **Fundstelle:** `state.js:98-104`
- **Was passiert:** `next.records['__proto__'] ??= {}` liefert `Object.prototype`, der Wert landet in jedem Objekt der Seite. Bei einer manipulierten fableOS-Sicherung genügt schon das Prüfen vor der Rückfrage. Im normalen Spiel entsteht so ein Datensatz nicht.
- **Beleg:** nachgestellt ([Skript](sicherung-proto.mjs), [Ausgabe](lauf-sicherung-proto.txt)). Das Netzprotokoll weist ihn nicht ab: `isRecord` in `net/protocol.js:72` verlangt für die Sammlung nur einen Text (am Code belegt).
- **Vorschlag:** `__proto__`, `constructor` und `prototype` als Sammlung und ID in `fold` und `validateWorld` ablehnen.

### SPEI-12 · Weltdateien mit unmöglichen Werten werden angenommen

- **Schwere:** niedrig · **Art:** technisch
- **Fundstelle:** `save/codec.js:104-107` und `:158-162`
- **Was passiert:** Grenzen dürfen beliebig groß sein. Eine solche Welt steht in der Liste, lässt sich aber nicht spielen (SPEI-07). Auch Datensätze wie Münzen, Energie oder Kalender werden nur in der allgemeinen Form geprüft. Die nachgebildete Simulation lief damit 60 Takte, die Oberfläche wurde damit nicht geprüft.
- **Beleg:** nachgestellt ([Skript](import-fremd.mjs), [Ausgabe](lauf-import-fremd.txt))
- **Vorschlag:** Grenzen auf die ausgelieferte Weltgröße beschränken und die wichtigsten Sammlungen auf ihren Typ prüfen.

### SPEI-13 · „Entfernen“ im App Store verspricht das Löschen der Daten, die Welten bleiben aber liegen

- **Schwere:** niedrig · **Art:** technisch
- **Fundstelle:** `os/shell/launchpad.js:22`, `os/registry.js` (`uninstall` leert nur `localStorage`)
- **Was passiert:** Der Dialog sagt, App und gespeicherte Daten würden gelöscht. Die Datenbank `fableos-glimmer` bleibt. Nach erneutem Laden sind die Welten wieder da. Das schützt vor Verlust, die Aussage ist trotzdem falsch.
- **Beleg:** am Code belegt
- **Vorschlag:** Für Glimmertal sagen, dass die Welten bleiben, oder das Löschen eigens anbieten.

### SPEI-14 · Die Löschfrage verschweigt, dass es die einzige Kopie ist

- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** `ui/start.js:176-181`
- **Was passiert:** Die Frage ersetzt die Zeile „nur auf diesem Gerät“ durch „Die Welt verschwindet nur von diesem Gerät.“ Bei einer nie geteilten Welt klingt das nach einer weiteren Kopie.
- **Beleg:** am Code belegt
- **Vorschlag:** Bei nicht geteilten Welten „Das ist die einzige Kopie“ schreiben und „Datei“ daneben anbieten.
