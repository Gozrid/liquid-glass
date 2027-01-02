# Glimmertal · Paketstruktur und Schnittstellen

Diese Spezifikation ist der gemeinsame Ausgangspunkt für die Umsetzung. Fachlicher Umfang und Geräteziele stehen im [Spielplan](../glimmertal.md). Die Kürzel in eckigen Klammern bezeichnen dauerhafte Schreibzuständigkeiten. Ein konkreter Arbeitsauftrag hat zusätzlich eine Phase und ein Prüftor. [Aufträge und Reihenfolge](arbeitspakete.md)

## 1 · Zielstruktur

Alle Pfade unter `glimmer/` sind relativ zu `assets/js/os/store/apps/glimmer/`. Der Baum zeigt den Zielzustand über alle Phasen. Die erste Store-Fassung benötigt nur ihren Einstieg und die tatsächlich verwendeten Teile. Immer wenn eine Funktion hinzukommt, trägt die Integration ihre Dateien in `parts` ein.

```text
assets/js/os/store/
├── catalog/
│   └── spiele.js                 [I] Store-Eintrag, Version, vollständige parts-Liste
└── apps/
    ├── glimmer.js                [I] fableOS-Fenster und Lebenszyklus
    └── glimmer/
        ├── session.js            [I] Sitzungszustände und Verdrahtung
        ├── versions.js           [I] unterstützte Protokoll-, Welt- und Ortsformate
        ├── state.js              [I] Zwischenstand anlegen, kanonische Form, Fingerabdruck, flüchtiger Speicher (bis 1P)
        ├── stage.js              [I] Spielfläche: Zeichenfläche, Renderer, Kamera, Teilstücke nachladen (Partie und Baumeister)
        ├── play.js               [I] laufende Partie: Bildschleife, Eingabe zu Aktionen, Nachrichten
        ├── poses.js              [I] Haltungen zwischen zwei Schritten, was die Kamera davon zeigt (rein)
        ├── place-format.js       [B] reine Ortsprüfung für Editor, Generator und Datei-Import
        ├── world/                [W] Daten und Abfragen der Blockwelt
        │   ├── coords.js             Weltgrenzen, Teilstücke, lokale Indizes
        │   ├── terrain.js            deterministisches Grundgelände je Generatorfassung
        │   ├── chunks.js             Ortsauflagen, Änderungen, Randzellen, Verdrängung aus RAM
        │   ├── collision.js          Bewegung gegen Blöcke und Zielblock im Blickstrahl
        │   └── light.js              Himmelslicht und lokale Lichtquellen
        ├── render/               [R] Darstellung auf dem jeweiligen Gerät
        │   ├── renderer.js           WebGL-2-Kontext, Puffer, Zeichenfolge, Aufräumen
        │   ├── mesh.js               reine Berechnung sichtbarer Flächen
        │   ├── mesh-worker.js        Nachrichtenadapter für mesh.js
        │   ├── atlas.js              erzeugte Materialtexturen
        │   ├── camera.js             Schulterkamera und Ich-Sicht
        │   ├── sky.js                Himmelsfarbe, Sonne, Mond und Lichtstärke je Uhrzeit (ab 1R)
        │   ├── figure.js             Figurenvorschau auf eigener Zeichenfläche (ab 1R)
        │   └── actors.js             Figuren, Tiere, Bewohner und Gesten zeichnen
        ├── sim/
        │   ├── actions.js        [S] Befehle ordnen, prüfen, einmalig anwenden
        │   ├── movement.js       [S] Bewegung und Kollision im festen Zeitschritt
        │   ├── forecast.js       [S] eigene Figur beim Gast vorausrechnen und angleichen
        │   ├── inventory.js      [S] Materialmengen und Gegenstandsübertragungen
        │   ├── clock.js          [S] Uhr, Kalender, Schlaf und Energie
        │   ├── farm.js           [F] Felder, Tiere, Ernte, Wetterfolgen
        │   ├── water.js          [F] Quellen, Gräben und Schleusen
        │   ├── crafting.js       [K] Rezepte, Küche und Werkzeuge
        │   ├── trade.js          [K] Kasse, Läden und Versand
        │   ├── village.js        [D] Tagesabläufe, Wege, Ruf und Aufträge
        │   ├── story.js          [G] Kapitelbedingungen, Entscheidungen und Gaben
        │   ├── encounters.js     [G] Wächter, kooperative Rätsel, friedliche Variante
        │   ├── building.js       [S] Bauvorschläge, Mehrblockaktionen und Blaupausen
        │   └── thread.js         [S] Glimmerfaden halten und loslassen (ab 1K)
        ├── net/                  [N] Verbindung, Nachrichten, Abgleich
        │   ├── peer.js               WebRTC-Verbindung und Kanäle besitzen
        │   ├── invite.js             Angebot und Antwort codieren und lesen
        │   ├── protocol.js           Nachrichten erkennen und prüfen
        │   └── sync.js               Revisionen vergleichen, übertragen, quittieren
        ├── save/                 [P] ausschließlich lokale Dauerhaltung
        │   ├── db.js                 IndexedDB öffnen, Transaktionen und Schema-Upgrades
        │   ├── drafts.js             Entwürfe des Baumeisters
        │   ├── world-store.js        Weltköpfe, Zwischenstände, Änderungsjournal
        │   ├── codec.js              validiertes Dateiformat und Zustandsfingerabdruck
        │   ├── backup.js             vollständigen Profilbestand für die fableOS-Sicherung lesen und einspielen
        │   └── migrations.js         Speicherfassungen und neue Kapitel einfügen
        ├── builder/              [B] Ortseditor
        │   ├── draft.js              Ortsformat, Prüfung und rücknehmbare Änderungen
        │   └── editor.js             Palette, Auswahl, Platzieren und Rundgang
        ├── ui/
        │   ├── start.js          [I] Welt öffnen, beitreten, Baumeister starten
        │   ├── theme.js          [I] gemeinsame Rahmen und Auswahlzustände
        │   ├── pixels.js         [I] Pixelraster für Werkzeug- und Bedienzeichen
        │   ├── valley.js         [I] Titelbild und Titelschrift
        │   ├── lobby.js          [N] Einladung, Antwort und Verbindungszustand
        │   ├── input.js          [U] Maus, Tastatur und Touch in Absichten übersetzen
        │   ├── hud.js            [U] Werkzeug, Schnellleiste, Energie und Meldungen
        │   ├── avatar.js         [U] Figuren-Editor und Gestenrad
        │   ├── compass.js        [U] Himmelsrichtungen für Karte, Schrittanzeige und Kompass
        │   ├── panels.js         [U] Tafeln für Herstellen, Versandkiste und Bestellung (ab Phase 2)
        │   ├── journal.js        [U] Tagebuch, Karte und Kapitelentscheidungen
        │   ├── controls.js       [U] alle Texte zur Bedienung, Hinweise beim ersten Spielen, Seite „Steuerung“
        │   └── photo.js          [U] Aufnahme auf Wunsch nach fableOS „Bilder“ schreiben
        ├── audio/                [T] erzeugte Klänge und Musik
        │   ├── context.js            der eine Audiokontext: anlegen, anhalten, zurückholen
        │   ├── tones.js, tone-worker.js, tone-render.js   Warteschlange und Worker für alles, was der Ton rechnet
        │   ├── weather.js            Regen und Donner passend zum Bild
        │   ├── sounds.js             Spielereignisse und Hörposition
        │   └── music.js              generative Musik für Orte und Tageszeiten
        └── content/
            ├── catalog.js        [I] ausgelieferte Definitionen zusammenstellen
            ├── looks.js          [I] Auswahltabellen für das Aussehen der Figuren
            ├── gestures.js       [I] Gestentabelle
            ├── items.js          [I] Gegenstände, die keine Blöcke sind (ab 1K)
            ├── thread.js         [I] Maße und Prüffunktionen des Glimmerfadens (ab 1K)
            ├── blocks.js         [W] stabile Blockkennungen und Materialeigenschaften
            ├── farm.js           [F] Pflanzen, Tiere und Jahreszeiten
            ├── recipes.js        [K] Gegenstände, Rezepte und Preise
            ├── people/           [D] je eine Datei pro Person, z. B. hedda.js
            ├── places/               lokale Koordinaten und benannte Spielorte
            │   ├── weidenhang.js [B]
            │   ├── stollen.js    [I] Probestollen am Hofplateau für die Lichtprobe (ab 1I)
            │   ├── lindhain.js   [B]
            │   ├── altwald.js    [G]
            │   ├── spiegelsee.js [SEE]
            │   ├── kammgebirge.js [BERG]
            │   ├── daemmermoor.js [MOOR]
            │   └── himmelsinseln.js [FIN]
            └── chapters/             Ziele, Dialoge, Rätsel und Freischaltungen
                ├── fadenprobe.js [G] Hofprobe als eigene Testwelt ab 1K
                ├── prolog.js     [G]
                ├── altwald.js    [G]
                ├── spiegelsee.js [SEE]
                ├── kammgebirge.js [BERG]
                ├── daemmermoor.js [MOOR]
                ├── finale.js     [FIN]
                └── folgejahr.js  [D]
```

Außerhalb des App-Pakets betreut I für 1B den Anschluss in `assets/js/os/apps/settings.js`. Die projektbegleitenden Quellen, Prüfdaten und Ergebnisse folgen der [Ablage im Planordner](../README.md). Jede Arbeitskopie verwendet ihre eigene Fassung von `plan/glimmertal/tests/`; Übergaben und Laufbelege werden mit der Lieferung übernommen.

**Importregeln.** `session.js` erzeugt die Instanzen pro Fenster und verbindet sie über Funktionsparameter. `content/` enthält Daten. `world/` und die Rechenregeln in `sim/` dürfen reine Daten und Funktionen importieren. Sie sind in Node ohne DOM, WebGL, IndexedDB und Netz ladbar. `mesh-worker.js` importiert nur die reine Mesh-Berechnung und deren reine Abhängigkeiten. UI, Netzwerk und Renderer liefern Eingaben oder lesen Zustand über ihre Schnittstellen. Das Schreiben des gemeinsamen Spielzustands erfolgt in der Simulation. Der Baumeister besitzt eine eigene bearbeitbare Weltkopie. Der lokale Testunterbau liegt außerhalb des auszuliefernden Pakets.

**Anschluss an fableOS.** `glimmer.js` exportiert `{ singleton: true, mount(win, args) }`. `mount` liefert mindestens `onClose()`. Fenster, Canvas, Beobachter und Ressourcen gehören zur jeweiligen Instanz. Beim Schließen erst neue Arbeit stoppen, dann Worker, RTC-Kanäle, Audio und GPU-Puffer freigeben. Die Registry lädt Hauptmodul und alle relativen `parts`. Dazu gehören dynamisch geladene Module und `render/mesh-worker.js`. Der Mesh-Worker wird über `new URL('./mesh-worker.js', import.meta.url)` als Modul gestartet. Der Integrator verwendet für den ersten Stand vorhandene fableOS-Schnittstellen. Die Sperrzone liefert das Muster für Einladungen und die Klangschmiede für App-Lebenszyklus und Offline-Paket. [Registry](../../assets/js/os/registry.js) · [Klangschmiede](../../assets/js/os/store/apps/sfx.js) · [Sperrzone](../../assets/js/os/store/apps/shooter.js)

## 2 · Gemeinsame Datentypen

Diese Schreibweise beschreibt Werte in JavaScript. `Pos` ist ein Array ganzer Zahlen in der Reihenfolge `[x,y,z]`, Y zeigt nach oben. Eine Einheit entspricht einer Blockkante. Figurenpositionen sind Gleitkommazahlen am Mittelpunkt der Fußfläche. Alle dauerhaften Inhaltskennungen sind Strings. `block.air` bezeichnet Luft und hat zur Laufzeit den Index 0. Welt- und Figuren-ID werden beim Anlegen einmal vergeben. Eine Figur behält ihre Identität nach dem Wechsel der Gastgeberrolle.

```text
PlaceV1    = { format: 1, id, size: [sx,sy,sz], palette: [blockId,…],
               cells: [[x,y,z,paletteIndex],…], anchors: [{ id, kind, pos }…] }
Action     = { actorId, actionId, kind, payload }
BlockEdit  = { pos, blockId }
Delta      = { worldId, prevRev, rev, cause, blocks: [BlockEdit…],
               records: [{ collection, id, value }…] }
Head       = { worldId, rev, hash }
Checkpoint = { format, generator, worldId, seed, bounds, rev, places,
               blockEdits, actors, clock, records, lastActions }
```

- **Ort.** `size` ist positiv, die lokalen Koordinaten beginnen bei 0. Die Palette startet mit `block.air`. Eine fehlende Zelle lässt den Untergrund stehen, eine explizite Luftzelle räumt ihn frei. Zellen haben eindeutige Positionen, Anker eindeutige IDs innerhalb ihres Orts. Ein Weltentwurf speichert pro Ortsinstanz den Ursprung und die konkrete Ortsfassung. Das Verschieben einer Auswahl bewegt enthaltene Anker mit derselben Differenz.
- **Änderung.** `cause` ist `{actorId,actionId}` oder ein benanntes Simulationsereignis. `records` ersetzt einzelne Datensätze vollständig, `value: null` entfernt sie. Ein Blockeintrag und der neue Materialbestand für eine platzierte Holzplanke teilen **eine** Revision. Die Sammlungen `actors`, `clock` (ID `world`) und `lastActions` aktualisieren die gleichnamigen Felder des Zwischenstands. Fachliche Sammlungen wie `inventory`, `crop` oder `quest` landen in `records[collection][id]`. Jede Änderung erhöht die Revision um eins und darf beim Empfänger nur einmal wirken.
- **Prüfbeispiel für alle Pakete.** Ein Testort der Größe `[3,2,1]` enthält einen begehbaren Boden und den Anker `door` bei `[1,1,0]`. Er liegt mit seinem Ursprung bei `[15,0,0]`. Der Anker landet bei `[16,1,0]` im Nachbarstück. Bauplan-Import, Weltabfrage, Zielauswahl und Mesh-Probe verwenden dieselben Koordinaten. Bei Bedarf weitere Szenen in einem paketbezogenen Test ergänzen.

## 3 · Welt, Eingabe und Darstellung

| Modul | Öffentliche Schnittstelle | Vereinbarung |
| --- | --- | --- |
| `world/terrain.js` | `generateChunk({seed,generator,bounds}, chunkPos) → Uint16Array` | Nur Startwert, Fassung und absolute Koordinaten bestimmen den Untergrund. Feste ganzzahlige Mischung für Pseudozufall. Reihenfolge des Ladens darf denselben Chunk nicht verändern. |
| `world/chunks.js` | `createWorld({meta,places,blocks}) → {getBlock,applyChanges,meshInput}` | `getBlock(x,y,z)` liefert eine Blockkennung. `applyChanges(edits)` übernimmt zuvor vollständig geprüfte Änderungen und liefert betroffene Teilstücke. Abfragereihenfolge: Spieleränderungen, handgebauter Ort, Generator. Innerhalb überlappender Orte gilt die gespeicherte Platzierungsreihenfolge. |
| `world/collision.js` | `raycast(world,origin,direction,maxDistance) → {hit,adjacent} oder null`, `moveBody(world,body,velocity,dt) → body` | Der Blickstrahl schreitet von Blockgrenze zu Blockgrenze. `hit` ist das Abbauziel, `adjacent` die leere Nachbarzelle zum Setzen. Die Figur kollidiert mit den als fest definierten Blöcken. Die Gastgeberin prüft dieselbe Reichweite und Kollision wie die Vorschau. |
| `ui/input.js` | `attachInput(surface,{onMove,onLook,onAction}) → dispose` | Liefert Bewegungsachsen und Blickänderung sowie einmalige Auslöser. Tastatur und Touch verwenden dieselbe Bedeutung. Beim Fokusverlust Bewegung zurücksetzen. |
| `render/renderer.js` | `createRenderer(canvas,{blocks}) → {submitChunk,dropChunk,draw,dispose}` | Liest Kamerazustand, sichtbare Figuren und Chunk-Schnappschüsse. `dropChunk` gibt die betreffenden GPU-Puffer frei. `dispose` beendet ebenfalls offene Worker-Aufträge. |
| `render/mesh.js` | `buildMesh(input, materials, { merge = true }) → {chunkPos,jobId,opaque,transparent,faces}` | `materials` ist `materialsFrom(blocks)` oder die Blocktabelle. `faces = { opaque, transparent, total }` zählt die Blockflächen vor dem Zusammenfassen, jedes Teilnetz nennt zusätzlich `quads` und `faces`. Beide Teilnetze enthalten `positions: Float32Array`, `normals: Int8Array` (Achsenwerte −1/0/1), `material: Uint16Array`, `light: Uint8Array` und `indices: Uint32Array`. Positionen sind relativ zum Teilstück. Das Material bestimmt die Atlas-Kachel, die Texturkoordinaten ergeben sich aus Flächennormale und Blockposition. |

**Teilstücke.** Version 1 verwendet 16³ Zellen. `floor(n/16)` liefert die Teilstückkoordinate auch westlich des Ursprungs. Der lokale Index ist `x + 16*(z + 16*y)`. Endliche Weltgrenzen stehen im Spielstand. Die Gastgeberin lehnt Aktionen außerhalb ab. Die Simulationsabfrage soll Rand und Untergrund so begrenzen, dass Figuren die Welt nicht verlassen. Die Mesh-Abfrage darf außerhalb liegenden Raum für sichtbare Außenflächen als Luft lesen.

**Worker.** `world.meshInput(chunkPos,jobId)` liefert zwei zusammenhängende Felder `blocks: Uint16Array` und `light: Uint8Array` mit 18³ Einträgen einschließlich Nachbarrand. Aufbau wie beim Chunk mit Kantenlänge 18 und um eins versetzten Indizes. Das obere Halbbyte von `light` ist Himmelslicht, das untere lokales Licht (je 0–15). Der Renderer sendet Kopien zum Worker und behält die Originaldaten der Welt. Beim Ändern eines Randblocks die betroffenen Nachbarstücke neu einreihen. Aufträge pro sichtbarem Teilstück zusammenfassen. Ein Ergebnis gilt nur für die aktuelle Sitzung, einen noch sichtbaren Chunk und dessen neueste Auftragsnummer. Opake Geometrie zuerst zeichnen, durchsichtige Flächen danach. Bei WebGL-Kontextverlust CPU-Welt behalten und nach Wiederherstellung sichtbare Puffer neu aufbauen.

**Zeit und Licht.** Startwert für die Simulation sind 20 Schritte/s auf der Gastgeberin. Rendering folgt lokal `requestAnimationFrame`. Auf dem Gastgerät interpoliert der Renderer die empfangenen Positionen. Die Gastgeberin prüft Bauwünsche gegen die gültige Figurenposition. Nach Pause oder Tabwechsel den verstrichenen Zeitraum verwerfen. Grundlicht folgt dem Himmelszugang, lokale Quellen breiten sich bis zu lichtundurchlässigen Blöcken aus. Ein Nachtwechsel ändert die Himmelsfarbe und -intensität. Lampen- und Blockänderungen aktualisieren den betroffenen Bereich. Sichtweite, Renderauflösung und Zahl ausstehender Jobs je Gerät messen. Rätsel und Pflanzen verwenden gemeinsame Simulationswerte.

Die Materialtabelle für Mesh-Aufträge wird beim Worker-Start einmal per `init {materials}` übergeben. Sender und Worker verwenden die Palette aus `content/blocks.js` in identischer Reihenfolge. Die erste Sichtprobe nutzt die dort definierten Eigenschaften für fest, durchsichtig und lichtdurchlässig.

## 4 · Sitzung und Protokoll

`session.js` führt die Zustände `menu → lobby → syncing → playing → paused`. Aus `paused` führt eine neue Verbindung wieder über `syncing`. Bei einer Pause mit offener Verbindung (9.9) geht es ohne Abgleich zurück nach `playing`. `saving` friert beim gemeinsamen Beenden die Zielrevision ein. `builder` ist vom Menü allein erreichbar. `closed` beendet jeden Zweig. Jede asynchrone Rückmeldung gehört zu einer Sitzungsinstanz. Verspätete Zusagen eines vorherigen Beitritts oder eines geschlossenen Fensters werden verworfen.

**Transport.** `createPeer({iceServers,onMessage,onState})` in `peer.js` liefert `createInvite() → Promise<string>`, `join(invite) → Promise<string>`, `acceptAnswer(answer) → Promise<void>`, `send(channel,message)` und `close()`. Beide Kanäle müssen offen sein, bevor `hello` ausgetauscht wird. Manuelle Angebote und Antworten enthalten die gesammelten ICE-Kandidaten, einen Glimmertal-Präfix, Version, Art und Einladungs-ID. Eine Antwort passt nur zur zugehörigen offenen Einladung. Lokale Prüfungen verwenden `iceServers: []` und die beiden Browserprofile auf demselben Rechner.

Für 0T verwendet die Lobby den im Spielplan vorgesehenen STUN-Dienst und misst vom Öffnen der Welt bis zur Steuerbarkeit beider Figuren. Bei abgelaufener Einladung oder gescheitertem Verbindungsaufbau nennt sie den erreichten Schritt, beendet den Versuch und bietet eine neue Einladung an. Nach dem Wechsel von Safari zum Messenger und zurück verwendet die Lobby den noch gültigen Versuch oder zeigt den nötigen Neustart an. Der Bericht hält beide Gastgeberrollen, Netztyp, Browserversion, Touch-Bauprobe, Verbindungszeit und Bildzeiten fest.

| Kanal | Nachrichten und Felder | Verarbeitung |
| --- | --- | --- |
| Zuverlässig, geordnet | `hello {protocol,format,generator,actorId,head}`, `ready {head}` | Ein neues Gastprofil meldet `head: null`. Beim ersten Anlegen die zweite Figur binden, bei Rückkehr ihren gespeicherten Platz prüfen. Eine fremde Welt wird als eigener lokaler Spielstand aufgenommen. Beide müssen denselben Anfangsstand bestätigen. Unverträgliche Versionen führen zurück zur Lobby mit Update-Hinweis. |
| Zuverlässig, geordnet | `action {actorId,actionId,kind,payload}`, `delta {…Delta}`, `result {actionId,accepted,rev,reason}` | Die Gastgeberin ordnet Eingaben beider Figuren. Sie berechnet alle Änderungen einer Aktion vor dem Anwenden, sendet dann Delta und Ergebnis. Ein Gast übernimmt nur `prevRev === localRev`. Bereits empfangene Revisionen ignorieren, bei einer Lücke pausieren und erneut abgleichen. |
| Zuverlässig, geordnet | `history {head,ancestors}`, `request {from,to,mode}`, `syncBegin {id,head,bytes,parts}`, `syncPart {id,index,data}`, `syncEnd {id}` | Die Sitzung vergleicht belegte Vorgänger und fordert fehlende Deltas oder einen Zwischenstand an. In Abschnitte unterhalb der ausgehandelten Nachrichtengröße teilen (Startwert 12 KiB Nutzdaten), Rückstau des Datenkanals beachten. Nach vollständigem Empfang Länge und Fingerabdruck prüfen und atomar installieren. Abgebrochene Übertragungen unter ihrer ID verwerfen. |
| Zuverlässig, geordnet | `saveAt {head}`, `saved {head}` | Bei „Gemeinsam sichern“ friert die Gastgeberin den Schritt ein und fordert die Sicherung an. Jedes Profil sendet seine Quittung nach erfolgreichem lokalem Schreiben. Jeder Bildschirm meldet Erfolg, sobald beide Quittungen für denselben Kopf vorliegen. |
| Unzuverlässig, ungeordnet | `move {seq,axes,yaw,pitch}` vom Gast, `pose {tick,actors}` von der Gastgeberin | Neueste Eingabe je Figur gilt. Fehlende Bewegungsmeldungen führen nach kurzer Frist zum Stillstand. Ältere Folgenummern verwerfen. Wichtige Einzelaktionen wie Blocksetzen oder Kapitelzustimmung laufen über den zuverlässigen Kanal. |

**Doppelte Aktionen.** `actionId` ist ein monotoner Zähler pro Figur, eindeutig zusammen mit `actorId`. Die Oberfläche puffert weitere Bauwünsche, bis die vorangegangene Aktion quittiert ist. Die Gastgeberin speichert pro Figur den letzten abgearbeiteten Zähler und dessen Ergebnis einschließlich Ablehnungen. Ein Wiederholungsversuch liefert dieses Ergebnis, ältere IDs bewirken keine Änderung. Beim Wiederbeitritt klärt der Sitzungsabgleich Zähler und Bestätigung vor dem nächsten Befehl. In Phase 0 reichen `block.set {pos,blockId}` und `block.remove {pos}`. Spätere Pakete liefern eigene Aktionsarten und registrieren ihre Regeln bei der Integration.

Das Ablehnungsergebnis einer erstmals geprüften Aktion wird ebenfalls repliziert. In diesem Fall enthält das Delta nur den Datensatz in `lastActions`. So bleiben Zähler und Zustandsfingerabdruck auf beiden Geräten identisch. Beim Wiederholen einer schon verarbeiteten Aktion wird allein das gespeicherte Ergebnis zurückgeschickt. Vor einem Zwischenstand überführt die Gastgeberin auch den aktuellen Stand von Uhr und Figurenpositionen in ein Delta. Damit hängt der persistente Zustand beider Geräte von derselben Folge von Revisionen ab.

## 5 · Speichern, Export und Abgleich

**Eigene IndexedDB `fableos-glimmer`.** `save/db.js` besitzt Datenbanköffnung, Upgrades und abgeschlossene Transaktionen. Die erste Editorstufe braucht `drafts` mit Schlüssel `placeId`. Phase 1 ergänzt `worlds` (Welt-ID → aktiver Kopf, letzter gemeinsam bestätigter Kopf), `snapshots` (Welt-ID und Hash → vollständiger Zwischenstand) und `events` (Welt-ID, Verlauf und Revision → Delta). Profilbezogene Figurenzuordnung bleibt außerhalb eines exportierten Weltdokuments. Beide Profile erhalten einen vollständigen, selbstständig ladbaren Spielstand.

| Aufruf | Bedeutung |
| --- | --- |
| `loadDraft(placeId)`, `putDraft(place)` | Ortsformat prüfen. „Gesichert“ erst nach Abschluss der Transaktion anzeigen. |
| `loadWorld(worldId)` | Aktiven vollständigen Zwischenstand lesen und lückenlose neuere Deltas anwenden. Liefert `{head,state}` oder `null`. |
| `saveWorld(expectedHead,state,deltas)` | Aktuellen Kopf innerhalb der Schreibtransaktion prüfen, Daten und neuen Kopf zusammen übernehmen. Bei konkurrierendem Tab Konflikt zurückmelden. |
| `encodeWorld(state)`, `decodeWorld(bytes)`, `migrateWorld(state,targetVersion)` | Dasselbe versionierte Weltdokument für Datei und Vollabgleich verwenden. Fremde Versionen, fehlende Anker und ungültige Paletten vor Übernahme melden. Export über fableOS-Dialog bzw. Download, Import über Dateiauswahl. |
| `exportProfileBackup()`, `restoreProfileBackup(section)` | `save/backup.js` liefert bzw. prüft den versionierten Abschnitt `appData.glimmer` der fableOS-Sicherung. Ein Abschnitt kann auch einen leeren Profilbestand abbilden. |

**Systemsicherung (1B).** Der bisherige [Export der Systemeinstellungen](../../assets/js/os/apps/settings.js) umfasst den Dateibaum und die fableOS-Schlüssel aus `localStorage`. I ergänzt Export und Einspielen um den Glimmertal-Abschnitt. P liest alle Welten, aktiven und gemeinsam bestätigten Köpfe, benötigten Zwischenstände, Vorgänger und Deltas, die profilbezogene Figurenzuordnung sowie alle Editorentwürfe in einem konsistenten Lesevorgang. Sicherung und Wiederherstellung funktionieren bei geschlossenem Spielfenster. Der Einzelweltexport behält den bisherigen Vertrag ohne Profilbindung.

Beim Einspielen zuerst Abschnittsversion, Weltköpfe samt Historie, Figurenverweise und Ortsformate prüfen. Erst nach erfolgreicher Prüfung den Glimmertal-Bestand in einer Schreibtransaktion ersetzen, vor der Erfolgsmeldung deren Abschluss abwarten. Gleichzeitige Schreibvorgänge aus dem Spiel müssen als Konflikt erkannt werden. Bei einem Fehler bleiben die bisherigen Glimmertal-Daten ladbar. Ältere fableOS-Sicherungen ohne Glimmertal-Abschnitt spielen die bisherigen Systemdaten ein und lassen einen vorhandenen Glimmertal-Bestand bestehen. Die Systemeinstellungen weisen darauf hin. Ein frisches Profil kann den Abschnitt vor dem ersten Start des Spiels einspielen.

**Wiederanlauf.** `head.hash` ist SHA-256 über die kanonisch serialisierte Welt an dieser Revision (UTF-8, Objektschlüssel sortiert, räumliche Einträge in festgelegter Koordinatenreihenfolge, stabile Personenreihenfolge). Lokale UI-Einstellungen, Geräte-ID und Meshergebnisse bleiben außerhalb. Die Verbindungspartner vergleichen Köpfe und gespeicherte Vorgängerbelege. Der höhere Zähler allein beweist keine Abstammung. Bei passender Historie übernimmt auch eine Gastgeberin mit älterer Kopie den neueren Stand. Bei einer Verzweigung beide Kopien sichern und den gewählten Ausgangsstand auf beide übertragen. Gemeinsames Sichern ist erfolgreich, wenn beide die eingefrorene Revision dauerhaft geschrieben und bestätigt haben. Weltuhr, Positionen und persistente Regeln werden dafür auf einen konsistenten Simulationsschritt eingefroren.

**Schreiblast.** Aktive Deltas im Speicher sammeln und im Spiel regelmäßig in kurzen Transaktionen sichern (erster Versuch alle zwei Sekunden). Für einen vollständigen Zwischenstand das Journal in Abständen verdichten. Den letzten gemeinsam bestätigten Stand und den zur Abstammungsprüfung nötigen Verlauf erhalten. Zeitabstand und Größe am lokalen Langzeittest messen. Bei Schreibfehlern den letzten vollständigen Stand behalten und den Fehler sichtbar melden. Alte Generatorfassungen müssen die Landschaft bestehender Welten weiter erzeugen können. Migrationsdaten und importierte Entwürfe werden vor dem atomaren Umschalten separat geprüft.

## 6 · Fachregeln für spätere Pakete

- **Hofprobe (1K).** `content/chapters/fadenprobe.js` definiert eine eigene Testwelt mit Hof, Nische und Beet. Der kleine Regelsatz führt durch „Fadenlicht halten“, „Saatgut holen“, „Beet vorbereiten“ und „säen“. Nur die jeweils andere Figur kann das beleuchtete Saatgut aufnehmen. Beim Säen werden Saatgut und Beet in einer Revision geändert. Beide Rollen sind frei wählbar. Im regulären Spiel gelten die Freischaltungen des Prologs. Phase 2 übernimmt die Pflanzregel und Phase 4 die Fadenmechanik.
- **Story-Stein und Bauwerke (4G/4S/4U).** Kapitelorte adressieren den Story-Stein über `placeId/anchorId`. „Hierher rufen“ im Tagebuch enthält diesen Schlüssel und den gewählten Platz. Die Gastgeberin prüft beim zweiten Einverständnis erneut den startbereiten Schritt und die gemeinsame Zielposition (freier Standplatz auf festem Boden in Reichweite beider Figuren). Eine bestätigte Aktion speichert den neuen Ankerort als Weltänderung, die Darstellung entfernt den Marker am alten Platz. Nur der Startstein wandert. Die folgende Kapitelzustimmung ist eine eigene Aktion. Selbst gebaute Übergänge sind begehbar. Der Story-Interpreter prüft fachliche Voraussetzungen wie die reparierte Brücke auch dann, wenn beide Figuren schon am anderen Ufer stehen.
- **Bauen, Pflanzen, Handel.** Eine Regel erhält den lesbaren Simulationszustand und liefert eine atomare Gruppe `blocks/records` oder eine begründete Ablehnung. Das gilt auch für Ernte samt Inventar, Kauf samt Geld und Mehrblockbau samt Material. Nur eine Komponente schreibt die Revision. Persistente Zufallsentscheidungen stammen aus dem Weltstartwert und dem gespeicherten Zufallszustand oder aus einem stabilen Ereignisschlüssel.
- **Wasser.** Quellen und bauliche Hindernisse sind dauerhaft. Die Gastgeberin bearbeitet beim Ändern die betroffenen Zellen mit begrenzter Arbeit pro Simulationsschritt, auch über Chunkgrenzen. Wasser fließt bevorzugt abwärts. Auf ebenem Grund verbraucht jeder Schritt Reichweite. Verschließen eines Grabens muss die Versorgung dahinter neu bewerten. Nach einem Laden entstehen Flusszellen wieder aus Gelände, Quellen und Schleusenzuständen. Das Messpaar aus Phase 2 umfasst Öffnen **und** Verschließen.
- **Inhalte.** Personen- und Kapitelmodule exportieren reine Definitionen mit stabiler `id` und verweisen auf Orte durch `placeId/anchorId`. Kapitel bestehen aus Schritten mit eindeutiger ID, Bedingungen, benötigten Zustimmungen und Folgen. Beispiele sind `bothAt`, `bothAgree`, `hasItem`, `unlockAbility` und `openPassage`. Der Story-Interpreter prüft erlaubte Operationen und verbucht Schrittwechsel und Belohnung in derselben Revision. Vor dem Einhängen eines Kapitels im Katalog alle Verweise einschließlich friedlicher Alternative auflösen.
- **Audio und Fotos.** Audio reagiert auf bestätigte Ereignisse und lokale Hörposition. Der Browser-Audiokontext startet nach einer Nutzerinteraktion. Der stille Test kann alle Berechnungen ausführen. `photo.js` speichert auf Wunsch die Aufnahme über `vfs` unter `Bilder/Glimmertal/`. Eine Probe öffnet sie anschließend in der Fotos-App.

## 7 · Einstiegspunkte für die Integration

Die Zusammensetzung bleibt in `session.js`. Subagents können diese Exporte mit den kleinen Testobjekten aus Paket 0A gegen ihre Gegenseite prüfen. Ein `dispose` beendet Abonnements und laufende Arbeit auch bei wiederholtem Aufruf.

| Lieferant | Einstiegspunkt | Verwendung durch die andere Seite |
| --- | --- | --- |
| S | `createSimulation({world,state,rules}) → {step,submitAction,applyDelta,readState}` | `step(dt,inputs)` läuft auf der Gastgeberin. `submitAction(action)` liefert `{result,delta}`, bei Ablehnung entfällt die fachliche Änderung. `applyDelta(delta)` spielt den Übergang auf dem Gast ein. `readState()` liefert den Stand eines abgeschlossenen Schritts. Die Sitzungssteuerung übernimmt Versand und Sicherung. |
| W | `createWorld({meta,places,blocks})`, `raycast` und `moveBody` aus Abschnitt 3 | Simulation und Baumeister erhalten verschiedene Instanzen. `blocks` enthält die geordnete Laufzeitpalette und die Zuordnung zur stabilen Inhaltskennung. `meta` umfasst `seed,generator,bounds`. Weltgrenzen sind halboffen als `{min:[x,y,z],max:[x,y,z]}` angegeben. |
| R | `renderer.submitChunk(input)`, `renderer.draw({camera,actors,sky,time})` | Die Sitzung sortiert sichtbare Chunks nach Entfernung und reicht `meshInput` für geänderte Teilstücke ein. Der Renderer besitzt Worker, Materialpuffer und die Liste eingereichter Auftragsnummern. |
| B | `validatePlace(value,blocks) → place`, `createDraft(place) → {apply,undo,redo,toPlace}`, `mountEditor(root,{blocks,shipped,origin,drafts,meta,onBack,onTestWorld}) → {dispose,debug}` (8.9) | Ungültige Dokumente liefern einen Fehler mit Feld und Grund. `toPlace()` gibt eine unabhängige Kopie zurück. `onTestWorld(place)` übergibt den gewählten Entwurf an die Sitzung. |
| N | `mountLobby(root,{peer,onConnected,onBack}) → dispose`, `createSync({peer,store,onReady,onPause}) → {begin,dispose}` | Die Lobby betreut den Codeaustausch. Sobald beide Kanäle offen sind, übernimmt die Sitzung Peer und Synchronisation. Das Entfernen der Lobbyansicht lässt den übergebenen Peer offen. |
| P | Speicheraufrufe aus Abschnitt 5 als Promises | In Phase 0 verwendet die Integration für einen laufenden Koop-Test einen flüchtigen Weltstand und dauerhafte Editorentwürfe. Ab Phase 1 stellt der IndexedDB-Speicher dieselbe Sitzung nach einem Neustart wieder her. |
| I | `mountStart(root,{onOpen,onJoin,onBuild}) → dispose` | Nur bereits integrierte Wege sind im lokalen Store-Stand anwählbar. Aus dem Spiel oder Editor führt der Rückweg wieder ins Startmenü. |

Für die erste Bauprobe reichen `block.air`, `block.grass`, `block.stone` und `block.plank`. Bei `block.set` setzt die Gastgeberin den Zielblock nur, wenn er leer, erreichbar und frei von Figuren ist und Material vorhanden ist. Bei `block.remove` muss das Ziel erreichbar und abbaubar sein. Ungültige oder außerhalb der Welt liegende Positionen liefern ein abgelehntes Ergebnis. R und U testen die Vorschau gegen dieselben Beispielkoordinaten, S den Materialverbrauch gegen denselben Bauwunsch.

## 8 · Festlegungen der Integration aus 0A

Stand 02.12.2026. Diese Angaben machen die Verträge aus den Abschnitten 2 bis 7 für die erste Umsetzung eindeutig, damit parallel arbeitende Pakete dieselben Formen verwenden. Die Prüfdaten unter [`tests/fixtures/`](tests/README.md) haben genau diese Formen. Wer eine Abweichung braucht, meldet sie nach [Punkt 5 des Auftragsplans](arbeitspakete.md). Eigene Zusatzfunktionen sind erlaubt, solange die hier genannten Namen und Formen gelten. Der Übergabebericht nennt sie.

### 8.1 · Achsen, Blick und Maße

- Rechtshändig, Y nach oben. Eine Zelle `[x,y,z]` füllt den Würfel von `[x,y,z]` bis `[x+1,y+1,z+1]`.
- `yaw` dreht um Y, `pitch` hebt den Blick, beide in Radiant. Blickrichtung `[-sin(yaw)·cos(pitch), sin(pitch), -cos(yaw)·cos(pitch)]`. Bei `yaw = 0` zeigt der Blick nach −Z, positives `yaw` dreht nach links (gegen den Uhrzeigersinn von oben). `pitch` liegt in ±1,55.
- Bewegungsachsen `right` und `forward` liegen in −1…1 relativ zum Blick. Vorwärts ist `[-sin(yaw), 0, -cos(yaw)]`, rechts `[cos(yaw), 0, -sin(yaw)]`.
- Figur: Fußpunkt `pos`, Körper als stehender Quader mit halber Breite 0,3 und Höhe 1,8, Auge 1,62 über dem Fußpunkt. `world/collision.js` exportiert `BODY = { radius: 0.3, height: 1.8, eye: 1.62 }`.
- Der Zielstrahl beginnt in beiden Kameraarten am Auge der Figur und folgt ihrer Blickrichtung. Reichweite `reach = 5` Blockkanten, gemessen vom Auge zur Mitte der Zielzelle. Vorschau und Gastgeberin erhalten denselben Wert von der Sitzung.

### 8.2 · Blocktabelle

`content/blocks.js` [W] exportiert `BLOCKS` (Liste der Definitionen in Laufzeitreihenfolge, nur anhängen) und `createBlocks(defs = BLOCKS) → blocks`.

```text
BlockDef = { id, name, solid, transparent, lightThrough, breakable, color: [r,g,b] 0–255 oder null }
blocks   = { list: [BlockDef…], index: { [id]: n } }        reine Daten, an den Worker übertragbar
```

`solid` kollidiert. `transparent` lässt Nachbarflächen sichtbar (Luft, später Glas und Wasser). `lightThrough` lässt Licht durch. Luft (`index 0`) wird nie gezeichnet. Die ersten vier Einträge sind `block.air`, `block.grass`, `block.stone`, `block.plank` wie in [`blocks-v1.json`](tests/fixtures/blocks-v1.json).

### 8.3 · Welt

```text
createWorld({ meta, places, blocks, edits = [], cache = 1024 }) → world      cache = höchstens so viele Teilstücke im RAM
meta   = { seed: uint32, generator: 0 | 1, bounds: { min: [x,y,z], max: [x,y,z] } }      halboffen
places = [{ origin: [x,y,z], place: PlaceV1 }…]            Platzierungsreihenfolge, spätere überdecken frühere
edits  = [BlockEdit…]                                       Spieleränderungen aus dem Zwischenstand

world.getBlock(x,y,z)  → blockId (String)                   außerhalb der Grenzen 'block.air'
world.getIndex(x,y,z)  → Laufzeitindex                      für heiße Schleifen
world.inBounds(x,y,z)  → boolean
world.applyChanges(edits) → [[cx,cy,cz]…]                   betroffene Teilstücke, bei Randblöcken samt Nachbarn
world.setPlaces(places)   → [[cx,cy,cz]…]                   ersetzt die Ortsauflagen (Baumeister), liefert betroffene Teilstücke
world.edits()          → [BlockEdit…]                       letzte Änderung je Position, sortiert nach y, dann z, dann x
world.meshInput([cx,cy,cz], jobId) → { chunkPos, jobId, blocks: Uint16Array(5832), light: Uint8Array(5832) }
world.anchors()        → [{ placeId, id, kind, pos: [x,y,z] in Weltkoordinaten }…]
world.inPlace(id,x,y,z) → boolean                           Zelle liegt im Quader (origin, size) der Ortsauflage id
world.skyTop(x,z)      → oberste lichtundurchlässige Zelle der Spalte oder null
world.stats()          → { cached, generated, cache, edits, placeCells }
world.meta, world.blocks, world.bounds
```

- Index im Mesh-Feld mit Rand: `(x+1) + 18·((z+1) + 18·(y+1))` für lokale `x,y,z` von −1 bis 16.
- `world/coords.js` exportiert `CHUNK = 16`, `chunkOf(x,y,z)`, `localIndex(x,y,z)` und `chunksIn(bounds)` (sortiert nach y, z, x), dazu `CHUNK_CELLS`, `MESH = 18`, `MESH_CELLS`, `meshIndex`, `inBounds`, `chunkKey` und `chunkRange`.
- `getBlock`, `getIndex` und `inBounds` erwarten ganze Zahlen. `applyChanges` prüft alle Einträge, bevor einer wirkt, und meldet auch Teilstücke, deren Himmelslicht sich ändert. Unter einem hohen Block können das mehrere sein. Die Sitzung reicht nur die geladenen an den Renderer weiter.
- `world/terrain.js` exportiert zusätzlich `terrainHeight(meta, x, z)`, `PLATEAU` und `GENERATORS`. Eine ausgelieferte Generatorfassung bleibt unverändert: `unit/0b-w.test.mjs` hält Generator 1 mit einer Prüfsumme fest.
- `generateChunk(meta, chunkPos, blocks) → Uint16Array(4096)` erhält die Blocktabelle als dritten Parameter und schreibt Laufzeitindizes.
- **Generator 0** ist die leere Prüfwelt (nur Luft). **Generator 1** ist das Tal: Höhen zwischen y = 12 und y = 40, Gras oben, Stein darunter. Um die Weltmitte liegt das Hofplateau. Im Umkreis von 28 Blöcken um `(x,z) = (0,0)` ist die oberste feste Zelle y = 19, eine Figur steht dort auf y = 20. Bis zum Umkreis 44 gleicht sich das Gelände an.
- Weltgrenzen der Phase 0: `min [-96,0,-96]`, `max [96,64,96]`. Die Kollision behandelt den Raum seitlich und unterhalb der Grenzen als fest, oberhalb als offen.
- Phase 0 füllt `light` spaltenweise: Himmelslicht 15 oberhalb der obersten lichtundurchlässigen Zelle, sonst 0, lokales Licht 0. Die Ausbreitung kommt mit 1W. Der Renderer zeichnet mit einem Mindestlicht, damit beschattete Flächen erkennbar bleiben.
- Ankerarten der Phase 0: `spawn`, `door`, `path`. Der Hof Weidenhang (`content/places/weidenhang.js`, Orts-ID `weidenhang`) ist höchstens `[32,16,32]` groß, liegt mit dem Ursprung bei `[-16,19,-16]` und enthält die Anker `spawn.1` und `spawn.2`. Seine unterste Lage (lokal y = 0) ersetzt die Grasdecke des Plateaus.

```text
raycast(world, origin, direction, maxDistance) → { hit: [x,y,z], adjacent: [x,y,z], normal: [nx,ny,nz], distance, blockId } oder null
moveBody(world, body, velocity, dt) → { pos, vel, onGround }
body = { pos: [x,y,z], onGround }       velocity = gewünschte Geschwindigkeit dieses Schritts einschließlich Fallen
```

Der Blickstrahl trifft die erste Zelle, die nicht Luft ist. `maxDistance` begrenzt die Strahllänge bis zur getroffenen Fläche. Die Reichweitenregel aus 8.1 (Auge bis Zellmitte) prüfen Sitzung und Simulation selbst. Beginnt der Strahl schon in einer Zelle, die nicht Luft ist, liefert er `{ hit: diese Zelle, adjacent: null, normal: [0,0,0], distance: 0 }`. Bedienung und Simulation behandeln `adjacent: null` als „hier lässt sich nichts setzen“.

`moveBody` löst die Achsen in der Reihenfolge Y, X, Z auf, setzt blockierte Anteile in `vel` auf 0 und liefert ein neues Objekt. Es steigt keine Stufen und rechnet keine Schwerkraft, die Fallgeschwindigkeit kommt aus `sim/movement.js`. `onGround` ist wahr, wenn die Abwärtsbewegung blockiert wurde oder die Füße ohne Aufwärtsbewegung auf einer festen Zelle liegen. `world/collision.js` exportiert außerdem `solidAt(world, x, y, z)`.

### 8.4 · Zwischenstand, Regeln und Simulation

```text
Checkpoint = {
  format: 1, generator, worldId, seed, bounds, rev,
  places:      [{ origin, place }…],
  blockEdits:  [BlockEdit…],                               sortiert wie world.edits()
  actors:      { [actorId]: { id, slot: 1 | 2, pos, yaw, pitch } },
  clock:       { tick },
  records:     { inventory: { [actorId]: { items: { [blockId]: anzahl } } } },
  lastActions: { [actorId]: { actionId, accepted, reason, rev } }
}

createSimulation({ world, state, rules = baseRules, config, physics, blocks = world.blocks }) → { step, submitAction, applyDelta, flush, readState }
config  = { reach: 5, tickRate: 20 }
physics = { moveBody, BODY }                               aus world/collision.js, von der Sitzung übergeben
rules  = { [kind]: (ctx, action) → { blocks?: [BlockEdit…], records?: [{ collection, id, value }…] } oder { reject: grund } }
ctx    = { world, blocks, state (nur lesen, Figuren und Uhr im laufenden Stand), actor, config, physics }

step(dt, inputs) → { tick, actors }                        inputs = { [actorId]: { right, forward, jump, yaw, pitch } }
submitAction(action) → { result, delta, chunks }           delta ist null bei Wiederholung, überholter ID oder unbekannter Figur
result = { actorId, actionId, accepted, reason, rev }
applyDelta(delta) → { applied, gap, chunks }               rev ≤ lokal: applied false · Lücke: gap true, nichts ändert sich
flush() → delta oder null                                  überführt Uhr und Figurenstände in eine Revision (cause 'sim.flush')
readState() → Checkpoint                                   bestätigter Stand der letzten Revision, unabhängige Kopie in kanonischer Reihenfolge
```

- Die Simulation wendet bestätigte Blockänderungen selbst über `world.applyChanges` an und reicht die betroffenen Teilstücke in `chunks` weiter.
- `sim/` importiert `world/` nicht. Kollision und Körpermaße kommen als `physics` von der Sitzung. So bleibt die Simulation mit einer Ersatzwelt prüfbar.
- `sim/actions.js` [S] exportiert `createSimulation` und `baseRules` mit `block.set` und `block.remove`. `block.set` verbraucht ein Stück des gesetzten Blocks, `block.remove` schreibt den abgebauten Block gut.
- Ablehnungsgründe als feste Kennungen: `unknown_actor`, `unknown_kind`, `stale_action`, `out_of_bounds`, `out_of_reach`, `occupied`, `blocked_by_actor`, `no_material`, `nothing_there`, `not_breakable`. Die Prüfung läuft in dieser Reihenfolge, soweit zutreffend.
- Eine erstmals abgelehnte Aktion erzeugt ein Delta, das nur `lastActions` ändert. Eine wiederholte ID liefert das gespeicherte Ergebnis ohne Delta. Eine ältere ID liefert `stale_action` mit `rev: null` ohne Delta. Die Folge in [`actions-v1.json`](tests/fixtures/actions-v1.json) hält die erwarteten Ergebnisse fest.
- **Laufender und bestätigter Stand.** `step()` liefert den laufenden Stand der Figuren. `readState()` liefert den Stand der letzten Revision. Vor jedem Zwischenstand ruft die Sitzung `flush()`.
- **Reihenfolge am Eingang.** `unknown_actor` liefert `rev: null` ohne Delta. Die Wiederholung der zuletzt verbuchten ID wird vor `unknown_kind` erkannt. Verbucht wird nur eine ID, die größer ist als die zuletzt verarbeitete.
- **Fehlerhafte Daten.** `submitAction` und `applyDelta` werfen bei falsch geformten Daten, fremder Welt oder fehlerhafter Regel und ändern dann nichts. Die Sitzung fängt das ab und gleicht neu ab.
- **Bewegung.** `sim/movement.js` exportiert `WALK_SPEED` 4,3, `JUMP_SPEED` 9, `GRAVITY` 28, `MAX_FALL` 40, `PITCH_LIMIT` 1,55 und `MAX_DT` 0,1, dazu `lookDir`, `forwardOf`, `rightOf`, `eyeOf(pos, BODY)`, `bodyOverlapsCell(pos, cell, BODY)` und `stepActor`. Figuren behindern einander bei der Bewegung nicht.
- **Im Wasser (Korrektur W1).** `stepActor` bekommt als letzten Parameter `wet(x, y, z)`, ohne Angabe überall trocken. Die Simulation und das Vorausrechnen beim Gast übergeben `wetOf(water)`: Eine Zelle trägt ab Wasserstufe 4. Es zählen die Zelle der Füße (`y + 0,05`) und die der Brust (`y + 0,9`). „Springen“ gehalten hebt mit `SWIM_UP` 4,5 Blöcken/s, solange die Brust nass ist oder die Füße mehr als 0,3 unter dem Spiegel sind. Darüber stößt sich die Figur ab, die Füße kommen `SWIM_OUT` 1,35 über den Spiegel. So führt jedes Ufer hinaus, das höchstens einen Block über dem Wasser liegt. Ohne „Springen“ sinkt sie höchstens mit `SINK` 3 Blöcken/s, am Grund läuft sie wie an Land. Der Rundgang im Baumeister kennt kein Wasser. Der Hinweis `tauchen` (`ui/controls.js`) kommt je Gerät einmal.
- **Hilfen für spätere Regeln** aus `sim/actions.js`: `REASONS`, `AIR`, `isCell`, `inReach`, `actorInCell`, `checkTarget`, `blockDef`. `sim/inventory.js` exportiert `inventoryOf`, `countOf`, `normalize`, `take`, `give`, `transfer` und `inventoryRecord`.
- Die Sitzung legt eine neue Welt an: Welt-ID, zwei Figuren an `spawn.1` und `spawn.2`, Startmaterial. Die Gastgeberin spielt die Figur aus ihrem `hello`, das Gastprofil ohne Zuordnung übernimmt die andere.

### 8.5 · Darstellung

```text
createRenderer(canvas, { blocks }) → { submitChunk, dropChunk, draw, resize, stats, dispose }
submitChunk(input)                   input = world.meshInput(chunkPos, jobId)
dropChunk([cx,cy,cz])
draw({ camera, actors, sky, time, marks })
  camera = { eye: [x,y,z], yaw, pitch, fovY }             aus render/camera.js
  actors = [{ id, slot, pos, yaw, pitch }…]               die eigene Figur fehlt in der Ich-Sicht
  sky    = { color: [r,g,b] 0–1, light: 0–1 }
  marks  = [{ pos: [x,y,z], kind: 'hit' | 'adjacent' }…]  Zielvorschau als Rahmen um die Zelle
           [{ pos, kind: 'anchor', anchorKind: 'spawn' | 'door' | 'path', active? }…]  Ankerfähnchen im Baumeister (Farben: ANCHOR_COLORS aus render/actors.js)
resize(width, height, dpr)
stats() → { chunks, pendingJobs, triangles, frameMs, mode, queued, inFlight, discarded, meshed, gpu, gpuBytes, cpuBytes, contextLosses, disposed }
mode() → 'worker' | 'main' | 'off'      meshOf([cx,cy,cz]) → { jobId, faces, quads } oder null
```

Festlegungen aus der Lieferung 0B-R (02.12.2026):

- **Optionen.** `createRenderer(canvas, { blocks, createWorker?, maxInFlight = 4, workerTimeout = 2000, fogFar = 112, minLight = 0.16, mainBudgetMs = 6 })`. Startet der Worker nicht oder antwortet er nicht rechtzeitig, rechnet der Hauptfaden dieselben Flächen.
- **Aufträge.** Je Teilstück gilt nur die zuletzt eingereichte Auftragsnummer. Eine verspätete ältere Antwort wird verworfen, weitere Änderungen fassen sich im wartenden Auftrag zusammen.
- **Zeit.** `draw({ time })` zählt in Sekunden und bewegt nur die Figuren.
- **Kamera und Blickstrahl.** `camera.update(pose, raycast?)` erwartet `raycast(origin, direction, maxDistance) → { distance, … } oder null`. Die Sitzung übergibt `(o, d, m) => raycast(world, o, d, m)`.
- **Pflichten der Sitzung.** Bei jeder Größenänderung `resize(cssBreite, cssHöhe, devicePixelRatio)` aufrufen. Teilstücke außerhalb der Sichtweite mit `dropChunk` freigeben, der Renderer verdrängt nichts von sich aus. `fogFar` passend zur Sichtweite wählen.
- **Kontext.** Der Renderer holt den WebGL-2-Kontext mit Kantenglättung. Nach einem Kontextverlust lädt er die Netze aus dem Hauptspeicher neu hoch.
- **Mit 1W** reicht die Sitzung bei Lichtänderungen über Teilstückgrenzen auch die Nachbarstücke neu ein. `world.applyChanges` meldet sie bereits.

`render/camera.js` exportiert `createCamera({ mode }) → { mode, setMode, update(pose, raycast?) → camera }` mit den Arten `shoulder` (Vorgabe) und `first`. Die Schulterkamera rückt vor Wänden an die Figur heran, wenn sie eine `raycast`-Funktion erhält.

### 8.6 · Bedienung

```text
attachInput(surface, { onMove, onLook, onAction }, optionen?) → dispose
onMove({ right, forward, jump })       bei Fokusverlust { right: 0, forward: 0, jump: false }
onLook({ dyaw, dpitch })               Radiant, Empfindlichkeit schon eingerechnet
onAction(name, detail)                 'break' · 'place' · 'slot' (detail = Platz 0…8) · 'camera' · 'menu'
optionen = { touch: 'auto' | true | false, lock: true, menuOnUnlock: true, mouseSpeed, touchSpeed, slots: 9, editor: false }
           editor: true (Baumeister)  zusätzlich onAction('undo' | 'redo' | 'mode') und onMove({ right, forward, jump, up }) mit up −1…1
dispose.setSlot(n) · dispose.release()  gibt den Zeiger ohne 'menu' frei · dispose.touch  wahr, solange die Touch-Flächen stehen

mountHud(root, { blocks, onSlot? }) → { setSlots(slots, active), setTarget(ziel oder null), setStatus(text), setPending(boolean), dispose }
slots = [{ blockId, count } oder null…]      höchstens 9, count: null = unbegrenzt (Baumeister, ohne Zahl)
ziel  = { hit, adjacent, mode: 'break' | 'place', blockId? }
targetMarks(ziel, mode?) → [{ pos, kind: 'hit' | 'adjacent' }]     marks für renderer.draw
reasonText(code) → Meldung zu einer Ablehnungskennung aus 8.4 · REASONS · KEYS (aus ui/input.js)
```

Am Computer fängt ein Klick in die Fläche den Mauszeiger ein. Linke Taste baut ab, rechte setzt. Auf Touch-Geräten bewegt der linke Daumen, der rechte dreht den Blick, zwei getrennte Flächen bauen ab und setzen.

Festlegungen aus der Lieferung 0B-U (02.12.2026):

- **Belegung.** WASD oder Pfeile bewegen, Leertaste springt, Ziffern 1–9 und Mausrad wählen den Platz, V wechselt die Kamera, Esc öffnet das Menü. Die Belegung richtet sich nach der Lage der Taste und gilt für QWERTZ und QWERTY gleich.
- **Menü.** `menu` kommt von Esc oder von der Freigabe des eingefangenen Zeigers. Chrome liefert Esc bei eingefangenem Zeiger nicht als Taste. Ein Klick innerhalb von 1,5 s nach der Freigabe führt nur zurück ins Spiel und baut nicht ab. Das offene Spielmenü nimmt alle Tasten an sich (`panelKeys`), Esc schließt es, frühestens 400 ms nach dem Öffnen. Solange es offen ist, meldet die Sitzung der Partie `blocked() → true`: Bewegung, Blick und alle Auslöser außer `menu` ruhen, die Welt läuft weiter. Beim gemeinsamen Sichern bleibt es offen und bedienbar, bei jedem anderen Wechsel der Sitzung geht es zu. Beginnt eine Szene oder der Abspann, meldet die Partie `onScene()` und das Menü geht zu. Über einer laufenden Szene geöffnet, behält es Tasten und Fokus, bis es zugeht.
- **Platzwahl.** `onAction('slot', n)` und `onSlot(n)` des HUD gehen in der Sitzung auf denselben Weg. Er ruft `hud.setSlots(…, n)` und `dispose.setSlot(n)`.
- **Ebenen.** Die Touch-Ebene hat z-index 4, das HUD z-index 5. Beide hängen in derselben Fläche. Elemente mit `data-glim-ui` gehören nicht zur Spielfläche, Eingaben dort lösen keine Aktion aus.
- **Anhängen.** Die Sitzung hängt `attachInput` nur im Zustand `playing` an und entscheidet, welche Art (`break` oder `place`) die Zielanzeige zeigt.
- **Editorbelegung (0C-B Stufe 2, 02.12.2026).** `EDITOR_KEYS`: Strg/Cmd+Z nimmt zurück, Umschalt+Strg/Cmd+Z oder Strg/Cmd+Y wiederholt, B wechselt die Art, bei eingefangenem Zeiger auch Tab. Leertaste hebt, Umschalt links senkt. Zurücknehmen und Wiederholen richten sich nach dem Zeichen der Taste, damit Z auf QWERTZ und QWERTY dieselbe beschriftete Taste ist. Die Touch-Ebene zeigt im Editor Hoch, Runter, Zurücknehmen, Wiederholen und Art statt Springen. Leertaste, Eingabe und Tab auf einem Element mit `data-glim-ui` gehören dem Element.

### 8.7 · Verbindung

- Kanäle heißen `'reliable'` und `'fast'`. Jede Nachricht ist ein Objekt mit dem Feld `type` (`hello`, `ready`, `action`, `delta`, `result`, `history`, `request`, `syncBegin`, `syncPart`, `syncEnd`, `saveAt`, `saved`, `move`, `pose`).
- `createPeer({ iceServers, onMessage, onState })`: `onMessage(channel, message)`, `onState(state)` mit `idle`, `inviting`, `joining`, `connecting`, `open`, `closed`, `failed`. Der [Testtransport](tests/fixtures/transport.mjs) bildet `send`, `close`, `onMessage` und `onState` nach.
- `mountLobby(root, { peer, role, onConnected, onBack }) → dispose` mit `role: 'host' | 'guest'`.
- `createSync({ peer, store, versions, onReady, onPause }) → { begin(role), receive(channel, message) → boolean, dispose }`. Die Sitzung besitzt den Peer und reicht jede Nachricht zuerst an `receive`. `true` heißt verbraucht. `onReady({ role, head, actorId })` nennt die eigene Figur, `onPause({ reason })` meldet Verbindungsverlust oder eine Lücke.
- Der Abgleich liest und schreibt über `store = { head() → Head oder null, actorId() → String oder null, exportState() → Promise<Checkpoint>, importState(checkpoint) → Promise<Head>, hash(checkpoint) → Promise<String> }`. In Phase 0 stellt die Sitzung dafür einen flüchtigen Speicher, ab Phase 1 der IndexedDB-Speicher. `protocol.js` importiert die Fassungen aus `versions.js`.
- **Eigene Figur beim Gast (Korrektur N7).** Maßgeblich bleibt die Gastgeberin. Das Gastgerät rechnet je `TICK` einen Schritt seiner Figur mit `stepActor` voraus und sendet danach `move`, also 20 Meldungen je Sekunde. `pose.ack` (wahlfrei) nennt die letzte `seq`, die im Stand steckt. `sim/forecast.js` vergleicht den bestätigten Ort mit dem eigenen nach derselben `seq` und zieht ein Fünftel der Abweichung nach, über 1,5 Blöcken beginnt es am bestätigten Ort neu und rechnet die unbestätigten Eingaben nach. Kein Vorausrechnen in Ruhe, gefallen, bei stehender Uhr, in einer Szene, ohne `ack` oder nach acht Schritten ohne neuen Stand (die andere sichert gerade): Dann gilt wie zuvor der Puffer mit 100 ms. Eine ältere Fassung übergeht `ack`, eine Gastgeberin ohne `ack` lässt den Gast spielen wie bisher. Prüfhaken: `debug.forecast()`. Das Bild gleitet dabei bis zu 4 Blöcke weit aus, mit höchstens 12 Blöcken je Sekunde. Weiter weg wurde die Figur versetzt, dann springt es. Steht ein Block im geraden Weg, etwa der Sturz über einer Treppe, gleitet es bis zu 0,3 Sekunden um ihn herum: erst senkrecht, sonst zur Seite. Die Gastgeberin rechnet je Schritt mit der jüngsten Meldung. Schwankt die Laufzeit, zählt eine Eingabe dort einen Schritt länger oder kürzer: Nach dem Loslassen gleitet das Bild dann höchstens diesen einen Schritt (0,215 Blöcke) nach. Wie oft, hängt an der Lage beider Takte zueinander.

Festlegungen aus der Lieferung 0D-N (02.12.2026):

- **Nachricht `bye`.** `bye { reason, field?, mine?, theirs?, update? }` läuft über den zuverlässigen Kanal. Der Abgleich nennt der Gegenseite damit den Grund, bevor die Sitzung die Verbindung beendet, etwa bei unverträglicher Fassung.
- **Codes.** Einladung und Antwort haben die Form `GLIM<Protokollfassung>-<E|A>-<Einladungs-ID>-<d|j><Inhalt>=`. Sie sind einzeilig, rund 285 Zeichen lang und enthalten alle gesammelten ICE-Kandidaten. Das `=` am Ende zeigt, dass der Code vollständig kopiert wurde. `net/invite.js` exportiert `newInviteId`, `encodeCode`, `decodeCode`, `peekCode`, `matchAnswer` und meldet die Fehler `empty`, `foreign`, `broken`, `version`, `kind`, `mismatch`.
- **Peer.** `createPeer({ iceServers = [], onMessage, onState, timeouts })` liefert `createInvite()`, `join(invite)`, `acceptAnswer(code)`, `send(channel, msg) → boolean`, `close()`, `state`, dazu `info`, `failure`, `watch(fn)` und `drain(channel)`. `onState(state, info)` nennt bei `failed` den erreichten Schritt (`offer`, `gather`, `answer`, `ice`, `channels`) und bei `closed` den Grund `lost` oder `local`. Zuverlässige Nachrichten warten bei Rückstau, schnelle werden verworfen. Nach `close()` ist ein neuer Versuch auf demselben Objekt möglich.
- **Abgleich.** `createSync({ peer, store, versions, onReady, onPause, partBytes = 12288, retries = 2 })`. `versions` ist das Modul `{ VERSIONS, compatible }`, die Vorgabe ist `versions.js`. Zusätze: `connection(state)` und `status`. Gründe für `onPause`: `closed`, `version`, `no_world`, `transfer`, `mismatch`, `store` sowie Gründe aus einem empfangenen `bye`. Phase 0 überträgt immer den vollständigen Zwischenstand in Teilen bis 12 288 Bytes. Der Abgleich setzt voraus, dass `store.hash(await store.exportState())` gleich `store.head().hash` ist.
- **Figuren.** Die Gastgeberin spielt die Figur aus ihrem `hello`. Das Gastgerät behält seine, sofern sie im Stand existiert und frei ist, sonst erhält es die andere. Die Sitzung übernimmt die Figur aus `onReady.actorId` in ihren Speicher (`store.bind`), ab Phase 1 dauerhaft im Profil.
- **Lobby.** `mountLobby(root, { peer, role, onConnected, onBack, notice }) → dispose`, dazu `dispose.notice(info)` und `describePause(info, role)`. Für Prüfungen trägt das Wurzelelement `data-state` (`idle`, `preparing`, `waiting`, `connecting`, `open`, `error`) und `data-error`. Textfelder heißen `data-field="invite" | "answer"`, Knöpfe `data-act` (`copy`, `paste`, `join`, `connect`, `new`, `again`, `back`). `new` heißt bei der Gastgeberin „Neue Einladung“ und beim Gast „Neuen Code einfügen“, `again` bietet dem wartenden Gast dasselbe an (Korrekturen N1 und N9).
- **Verdrahtung in der Sitzung.** `onMessage` geht zuerst an `sync.receive`, `onState` an `sync.connection`. `onConnected` startet `sync.begin(role)`. Meldet `onPause` einen anderen Grund als `closed`, zeigt die Sitzung erst die Meldung und schließt dann den Peer.
- **Fristen.** Sammeln der Kandidaten 3 s, Einladung und Antwort je 15 min (`info.until` nennt den Ablauf, die Lobby zeigt die Restzeit), Aufbau 90 s, Nachfrist bei Verlust 120 s (bis N4: 3 s). Stille merkt der Herzschlag aus 9.9 schon nach 7 s, die Partie hält dann an.
- **Nachschub (Korrektur N1, 24.12.2026).** Alle 5 s (`T.feed`) bieten beide Geräte ihrem Browser die Wege der Gegenseite neu an: `addIceCandidate` je Kandidat mit neuer Kennung und um 256 kleinerer Priorität, denn unveränderte Kandidaten übergeht Chromium. Der Gast beginnt mit der Einladung, die Gastgeberin mit der Antwort. So sucht der Browser über die 15 Minuten weiter, und der eigene Router bleibt offen. `connectionState === 'failed'` beendet den Versuch vor dem Öffnen nicht mehr, das tun nur `wait` beim Gast und `connect` bei der Gastgeberin. Prüftor: `browser/echt-router.mjs`.
- **Aussetzer (Korrektur N4, 25.12.2026).** Meldet der Browser bei offener Verbindung `disconnected` oder `failed`, bleibt der Peer `open` und startet einmal die Nachfrist `T.lost`. `connected` löscht sie. Der Nachschub läuft weiter und weckt die Suche, Zuverlässiges kommt danach vollständig und in seiner Reihenfolge an. Schließt ein Kanal, ist sofort Schluss (`closed`, `lost`). Gemessen über nachgebildete Router: Chromium heilt nach 5 bis 100 s Ausfall binnen etwa 3 s. Ohne Nachschub heilt es ab 20 s nicht mehr. Firefox heilt bis 22 s, mit und ohne Nachschub. Etwa 30 s nach Beginn des Ausfalls schließt es die Verbindung endgültig selbst.
- **Antwortcode zweimal eingelöst (25.12.2026).** Derselbe Code während des Aufbaus wartet still auf den laufenden Versuch. Eine andere Antwort lehnt `acceptAnswer` mit `busy` ab, `full` gilt erst bei offener Verbindung.
- **Weg ins Internet (Korrektur N6, 24.12.2026).** Einen Vermittlungsserver (TURN) gibt es vorerst nicht. `hasWayOut(pc)` sucht im eigenen Code einen Weg vom Typ `srflx` oder `relay` oder eine öffentliche Adresse des Geräts. `info.reach` ist danach `'internet'` oder `'local'`, ohne `iceServers` immer `null`. Bei `'local'` warnt die Lobby unter dem Code, der Code bleibt nutzbar. Ab dem zweiten gescheiterten Aufbau (`failed` bei `ice` oder `channels`) in derselben Lobby ersetzt ein Rat zu WLAN, Hotspot und VPN die allgemeine Meldung.

### 8.8 · Speicher und Baumeister

```text
save/db.js      openDb({ name = 'fableos-glimmer', upgrades, onVersionChange }) → Promise<{ version, stores, closed, tx, close() }>
                openLasting({ …wie openDb }) → dieselbe Schnittstelle, öffnet eine getrennte Verbindung beim nächsten tx neu (9.2)
                tx(stores, mode, fn, { durability = 'strict' }) → Promise      löst erst nach `complete` mit dem Rückgabewert von fn
                fn(t): t = { get, getAll, getAllKeys, count, put, add, delete, clear } je (store, …) → Promise, dazu t.abort()
                UPGRADES[v] hebt das Schema von Fassung v auf v+1: nur anhängen. Fehler: GlimmerDbError mit `code`.
save/drafts.js  createDrafts({ db, validatePlace, blocks }) → { loadDraft, putDraft, listDrafts, deleteDraft }
                putDraft(place) → { placeId, savedAt } · loadDraft(placeId) → PlaceV1 oder null
                listDrafts() → [{ placeId, savedAt }…] · deleteDraft(placeId) → boolean · Fehler: DraftError mit `code`, `field`, `reason`
place-format.js validatePlace(value, blocks) → PlaceV1      unabhängige, normalisierte Kopie; Fehler: PlaceError { field, reason, blockId?, theirs? }
                encodePlace(place) → Text · decodePlace(text, blocks) → PlaceV1 · PLACE_FILE = 'glimmertal.place'
                ANCHOR_KINDS = ['spawn', 'door', 'path'] · MAX_EXTENT = 256 · REASONS
                placeToWorld(origin, pos) · worldToPlace(origin, pos) · placeCells(place, origin) · placeAnchors(place, origin)
builder/draft.js createDraft(place, blocks?) → { apply(change), undo(), redo(), toPlace(), markSaved(), blockAt(pos),
                                                canUndo, canRedo, dirty, id, size }      HISTORY_LIMIT = 500
                apply/undo/redo → { changed, cells: [{ pos, before, after }], anchors: [{ id, before, after }] }
change = { cells?: [{ pos: [x,y,z] lokal, blockId oder null }…], anchors?: [{ id, kind, pos oder null }…] }
content/places/weidenhang.js   default: PlaceV1 (eingefroren) · WEIDENHANG_ORIGIN = [-16, 19, -16]
```

Festlegungen aus der Lieferung 0C-B, Stufe 1 (02.12.2026):

- **Blocktabelle im Entwurf.** `createDraft(place, createBlocks())` lehnt unbekannte Blockkennungen schon beim Setzen ab. Ohne Tabelle prüft erst `validatePlace`. Ungültige Änderungen werfen `PlaceError`, der Entwurf bleibt unverändert.
- **Zustand des Entwurfs.** `canUndo`, `canRedo` und `dirty` sind Eigenschaften. `markSaved()` ruft der Editor erst nach dem aufgelösten `putDraft`.
- **Exportdatei.** `encodePlace` schreibt die Hülle `{ "type": "glimmertal.place", "format": 1, "place": PlaceV1 }`. `decodePlace` liest die Hülle und ein bloßes PlaceV1. Ein Weltdokument lässt sich so nicht mit einer Ortsdatei verwechseln.
- **Anker.** Ein Anker bezeichnet die Zelle, in der eine Figur mit den Füßen steht, auch bei `path`. Erlaubt sind nur die Arten aus `ANCHOR_KINDS`. Ein Paket, das eine neue Art braucht, meldet sie an B. B hängt sie an, die Integration trägt sie hier nach.
- **Ursprung des Hofs.** `WEIDENHANG_ORIGIN` bleibt bei der Ortsdatei. `content/catalog.js` verwendet diesen Export, statt die Zahl zu wiederholen.
- **Für 0C-B Stufe 2 entschieden (02.12.2026).** Der Renderer zeichnet `marks` mit `kind: 'anchor'` und `anchorKind`. Die Bedienung meldet mit der Option `editor: true` zusätzlich `onAction('undo' | 'redo' | 'mode')` und eine senkrechte Achse `up` in `onMove`. Ohne die Option bleibt alles wie in 8.5 und 8.6. Paket B hat beide Erweiterungen mit Stufe 2 geliefert (Commit `93cae1a`), die Einzelheiten stehen jetzt in 8.5 und 8.6.

### 8.9 · Spielfläche und Baumeister-Editor

```text
stage.js [I]        createStage({ root, blocks, world, view = 6, perFrame = 3, mode = 'shoulder', label, dataset }) → stage
                    stage.el · stage.canvas · stage.renderer · stage.camera
                    stage.look(pose) → camera · stage.draw({ actors, marks, sky, time }) · stage.frame({ pose, … }) → camera
                    stage.dirty(chunks) · stage.raycast(origin, direction, max) · stage.stats() · stage.dispose()
builder/editor.js   mountEditor(root, { blocks, shipped, origin, drafts, meta, onBack, onTestWorld }) → { dispose, calm, debug }
  root              Ebene der Sitzung unter Menü und Lobby. Der Editor legt darin über createStage seine Fläche an.
  shipped           mitgelieferter Ort (PlaceV1): Ausgangspunkt ohne gesicherten Entwurf und Ziel von „Zurücksetzen“
  origin            Ursprung des Orts in der Editorwelt, für den Hof WEIDENHANG_ORIGIN
  drafts            Ablage aus createDrafts({ db, validatePlace, blocks })
  meta              { seed, generator, bounds } der Editorwelt
  onBack({ keep })  zurück ins Startmenü; der Editor fragt bei ungesicherten Änderungen vorher nach
  onTestWorld(place, { keep })   „Testwelt mit diesem Entwurf anlegen“: die Sitzung öffnet damit eine neue Welt; fragt vorher ebenso
  dispose({ keep = true }) → Promise   räumt ab; sichert dabei einen geänderten Entwurf still, außer mit keep: false
```

- **Spielfläche.** Partie und Editor zeichnen über `stage.js`. Die Fläche `.glim-play` trägt Zeichenfläche, Touch-Ebene und HUD. `look` führt die Kamera nach und lädt Teilstücke um sie herum, `dirty` reicht geänderte Teilstücke neu ein.
- **Eigene Weltkopie.** Der Editor hält eine Welt aus `createWorld` mit genau einem Ort. Jede Änderung am Entwurf geht über `draft.apply`, danach `world.setPlaces` und `stage.dirty`.
- **Zwei Arten.** `build` ist freies Fliegen ohne Kollision mit senkrechter Achse. `walk` ist der Rundgang mit `stepActor`, `moveBody` und `BODY` wie in der Partie. In beiden lässt sich setzen und abbauen.
- **Abbauen im Editor.** Liegt an der Zelle ein Eintrag des Bauplans, entfernt Abbauen ihn (`blockId: null`), der Untergrund erscheint wieder. Liegt dort nur Untergrund, setzt Abbauen eine ausdrückliche Luftzelle. Zellen außerhalb der Ortsgröße bleiben unverändert und der Editor meldet das.
- **Sichern.** „Entwurf sichern“ zeigt „Gesichert“ erst nach dem aufgelösten `putDraft` und ruft dann `markSaved()`. Export und Import nutzen `encodePlace` und `decodePlace`. Ein Fehler beim Import zeigt `err.message`, der Entwurf bleibt stehen.

Festlegungen aus der Lieferung 0C-B Stufe 2 und ihrem Anschluss (02.12.2026):

- **Fläche und Leiste.** Der Editor zeichnet in `.glim-play[data-view="builder"]` mit `data-state` (`loading`, `ready`) und `data-mode` (`build`, `walk`). Die Werkzeugleiste `.glim-ed-bar` trägt Knöpfe mit `data-act`: `undo`, `redo`, `mode`, `anchor`, `save`, `export`, `import`, `reset`, `test`, `back`, in der Nachfrage `ask-cancel`, `ask-discard`, `ask-save`. Die Ankerwahl ist `select[data-field="anchor"]`. Der Zustand steht in `.glim-ed-state[data-state]`: `loading`, `clean`, `dirty`, `saving`, `saved`.
- **Maße.** `REACH = 8` (Auge bis Zellmitte), `FLY_SPEED = 8`. Der Rundgang beginnt auf festem Grund unter der Kamera, sonst am Anker `spawn.1`. Die Bauart rechnet je Bild, der Rundgang nutzt `stepActor` mit dem verstrichenen Zeitraum.
- **Ein Schritt.** Zurücksetzen und Import ersetzen den ganzen Entwurf als einen zurücknehmbaren Schritt. Ein Import mit fremder Orts-ID oder anderer Größe wird abgelehnt.
- **Palette.** Alle festen Blöcke der Blocktabelle, im HUD ohne Zahl (`count: null`).
- **Sitzung.** `session.openBuilder()` öffnet die Datenbank einmal je Fenster (`openLasting`), legt die Ablage an und hängt den Editor in die Ebene der Partie. Die Sitzung räumt den Editor ab: bei „Menü“ (`onBack`), bei „Testwelt“ (`onTestWorld`) und beim Schließen des Fensters. Die Datenbank schließt mit dem Fenster. Ohne erreichbaren Speicher zeigt die Sitzung eine Meldung statt des Editors. `session.editor` ist der offene Editor (Prüfhaken `editor.debug`).
- **Landschaft.** Editor und Testwelt verwenden denselben festen Startwert (`EDITOR_SEED` in `session.js`). Die Testwelt entsteht über `openWorld({ [place.id]: place }, { seed })`, der Entwurf ersetzt darin den mitgelieferten Ort. Das zweite Profil erhält ihn über den Abgleich.
- **Ungesicherte Änderungen** (Korrektur B6, 24.12.2026). „Menü“ und „Testwelt“ stellen dieselbe Frage mit eigenen Texten. `keep: false` steht für „Verwerfen“ und „Ohne Sichern testen“ und geht über die Sitzung an `dispose` weiter. Beim Schließen des Fensters sichert `dispose` den geänderten Entwurf still, die Datenbank schließt erst danach (`settling`).
- **Offen.** Der Export lädt eine Datei aufs Gerät (`download` aus `os/kit.js`). Ein Werkzeug „Ersetzen“ und die rechteckige Auswahl folgen mit 2B.

`blockId: null` entfernt die Zelle (der Untergrund erscheint wieder), `'block.air'` setzt eine ausdrückliche Luftzelle. `toPlace()` sortiert Zellen nach y, z, x und Anker nach ID. `loadDraft` liefert `null`, wenn es keinen Entwurf gibt. Die Ablage speichert die normalisierte Form von `validatePlace` und prüft sie beim Laden erneut. Die Normalisierung muss deshalb bei wiederholter Anwendung dasselbe Ergebnis liefern. Innerhalb von `fn` nur auf Anfragen der Transaktion warten, sonst endet sie vorzeitig (`tx_inactive`).

## 9 · Festlegungen der Integration für Phase 1

Stand 02.12.2026. Diese Angaben machen die Verträge aus den Abschnitten 2 bis 7 für Phase 1 eindeutig. Sie gelten ab dem Basis-Commit der Phase 1 für alle Pakete. Abschnitt 8 gilt weiter, soweit hier nichts anderes steht. Wer eine Abweichung braucht, meldet sie nach [Punkt 5 des Auftragsplans](arbeitspakete.md). Bereits im Basis-Commit enthalten sind `content/looks.js`, `content/gestures.js`, das Feld `light` samt `block.lantern` in der Blocktabelle, `applyDelta` und `applyDeltas` in `state.js`, der [Speicherersatz](tests/fixtures/memory-store.mjs) und die [Prüfreihe des Speichervertrags](tests/fixtures/store-contract.mjs).

### 9.1 · Fassungen, Datensätze und Aktionsarten

- **Fassungen.** Das Weltformat bleibt 1: Welten der Phase 0 wurden nie dauerhaft gespeichert, Phase 1 schreibt die erste dauerhafte Fassung. Der Generator bleibt 1. Mit der Lieferung 1N hebt die Integration `VERSIONS.protocol` auf 2 und unterstützt nur noch 2.
- **Zwischenstand.** Die Felder aus 8.4 bleiben. Alles Neue liegt in `records`:

```text
records.world.info          = { name }                                      Weltname, 1 bis 40 Zeichen
records.inventory[actorId]  = { items: { [itemId]: anzahl }, bar?: [itemId oder null × 9] }      9.7
records.look[actorId]       = Look                                          9.5
records.gesture[actorId]    = { kind, tick, pos, target?, with? }           9.6
records.ghost['x,y,z']      = { pos: [x,y,z], blockId, by: actorId }        9.8
```

- **Regeln schreiben nie in die Sammlungen `actors`, `clock` und `lastActions`.** Ein Datensatz in `actors` ersetzt die laufende Figur samt Position, die Uhr ändern nur `step`, `setClock` und `flush`. Die Simulation wirft bei einem solchen Datensatz, nichts ändert sich. Was zu einer Figur gehört, bekommt eine eigene Sammlung mit der Figuren-ID als Schlüssel.
- **Regelergebnis `flush: true`** (seit 1S). Eine Regel liefert `{ blocks?, records?, flush? }`. Mit `flush: true` stellt die Simulation den Datensätzen der Regel die von `flush()` voran: `clock/world` und jede Figur, deren laufender Stand vom bestätigten abweicht. Nur `gesture.show` nutzt das. So gilt in der Revision einer Geste auf beiden Geräten `clock.tick === gesture.tick` und `actors[id].pos` gleich `gesture.pos`. Die Form des Deltas bleibt gleich.
- **Rein nachspielen.** `state.js` exportiert `applyDelta(checkpoint, delta)` und `applyDeltas(checkpoint, deltas)`. Beide liefern denselben Stand wie die Simulation (`unit/0e-welt.test.mjs` hält das fest). Speicher und Abgleich bilden damit Stände ohne Welt und Regeln. `newWorld({ …, tick, name, bar, looks })` legt die neuen Datensätze an, `worldName(checkpoint)` liest den Namen.
- **Aktionsarten der Phase 1.** S registriert sie in `baseRules`. Die Nutzdaten prüft jede Regel vollständig, bevor sie etwas liefert. Die Regeln für Bauen und Vorschläge samt den Hilfen für Regeln liegen in `sim/building.js`, die für Aussehen und Gesten in `sim/clock.js`. `sim/actions.js` reicht die Hilfen unter den Namen aus 8.4 weiter. Nutzdaten, Prüfreihenfolge und geschriebene Datensätze je Art: [Bericht 1S](berichte/1s/2026-12-02-01/BERICHT.md).

```text
block.set { pos, blockId } · block.remove { pos }            wie 8.4; liegt auf der Zelle ein Bauvorschlag, entfernt block.set ihn in derselben Revision
                                                              gewachsenes Erz ohne passende Spitzhacke: no_tool, vor no_energy (16.5)
inventory.bar { bar }                                         9.7
look.set { look }                                             9.5
gesture.show { kind, target? } · gesture.stop {}              9.6
ghost.set { pos, blockId } · ghost.remove { pos } · ghost.accept { pos } oder { all: true } · ghost.clear {}      9.8
```

- **Neue Ablehnungsgründe**, an `REASONS` angehängt: `invalid` (Nutzdaten bestehen die Prüfung nicht), `too_many`, `no_ghost`. U ergänzt die Meldungen in `reasonText`.

### 9.2 · Weltspeicher (1P)

```text
save/db.js          UPGRADES um Fassung 2: worlds, snapshots, events. Schlüssel und Indizes legt P fest, drafts bleibt unverändert.
save/codec.js       encodeWorld(checkpoint) → Text · decodeWorld(text, { blocks, validatePlace }) → Checkpoint
                    validateWorld(value, { blocks, validatePlace }) → geprüfte, unabhängige Kopie · WorldError { field, reason }
                    WORLD_FILE = 'glimmertal.world' · Hülle { "type": "glimmertal.world", "format": 1, "world": Checkpoint }
save/migrations.js  migrateWorld(state, target = VERSIONS.world) → Kopie in der Zielfassung · MIGRATIONS[v] hebt Format v auf v+1
save/world-store.js createWorldLibrary({ db, applyDeltas, hashState, validate, locks?, now?, flushEvery = 2000, compactAfter = 400, keepRevs = 2000 }) → library
                    StoreError { code }: exists · no_world · in_use · gap · wrong_world · unknown_head · conflict · changed · open_elsewhere · invalid_file · write · full · closed

library.list()                     → Promise<[{ worldId, name, head, rev, confirmed, savedAt, actorId, stamp }…]>     zuletzt gesicherte zuerst
library.create(checkpoint, { actorId }) → Promise<store>      neue Welt dieses Profils; gibt es sie schon: exists
library.open(worldId)              → Promise<store oder null>  Kopf liegt danach an der letzten gesicherten Revision
library.guest()                    → store                     leer; use() oder importState() füllt ihn
library.remove(worldId, { seen? })  → Promise<boolean>         seen: gezeigter Listeneintrag, gilt er nicht mehr: changed
library.copy(worldId, { name? })   → Promise<Listeneintrag>    unabhängige Welt mit neuer Welt-ID
library.exportWorld(worldId)       → Promise<Text>             encodeWorld des Stands an der letzten Revision, ohne Figurenbindung
library.importWorld(text, { replace = false, copy = false, seen? }) → Promise<Listeneintrag>      geprüft über decodeWorld; actorId null, sonst die bisherige Figur
library.inspect(text)              → Promise<{ worldId, name, rev, day, here }>      Datei ansehen, ohne zu schreiben; here = Listeneintrag samt day oder null
library.close()

store.head() → Head oder null       Kopf des letzten Schnappschusses · store.actorId() · store.bind(actorId)   Figur dieses Profils, dauerhaft
store.hash(checkpoint) → Promise<String> · store.peek() → letzter Schnappschuss oder null (ohne Warten)
store.use(worldId)       → Promise<Head oder null>     Gastspeicher an eine vorhandene Welt dieses Profils binden
store.put(checkpoint)    → Promise<Head>               Schnappschuss des eigenen Spiels
store.importState(checkpoint, { ancestors = [] }) → Promise<Head>     vollständig empfangener Stand samt Vorgängerbelegen der Absenderin
store.aside()            → Listeneintrag oder null     Kopie, die importState vor dem Überschreiben angelegt hat, jede nur einmal (9.9)
store.exportState()      → Promise<Checkpoint>         der Stand zu head()
store.append(delta)                                    merkt ein Delta fürs Journal vor, wirft bei gap oder wrong_world sofort
store.flush()            → Promise<void>               löst erst auf, wenn alles Vorgemerkte dauerhaft steht
store.importDeltas(deltas) → Promise<Head>             lückenlose Folge einspielen, Schnappschuss an ihrem Ende
store.ancestors(limit = 32) → Promise<[{ rev, hash }…]>     belegte Vorgänger, neueste zuerst, der Kopf an erster Stelle
store.hashAt(rev)        → Promise<String oder null>   Fingerabdruck dieses Verlaufs an einer Revision
store.deltas(from, to)   → Promise<[Delta…] oder null> die Revisionen from+1 bis to, null wenn nicht lückenlos vorhanden
store.confirm(head)      → Promise<void>               gemeinsam bestätigter Kopf (muss belegt sein, sonst unknown_head) · store.confirmed()
store.fork({ name? })    → Promise<Listeneintrag>      den eigenen Stand als unabhängige Welt bewahren, bevor ein abweichender ihn ersetzt
store.status() → { worldId, rev, pending, error } · store.watch(fn) → abmelden · store.close()
```

- **Maßgeblich ist die Prüfreihe.** [`store-contract.mjs`](tests/fixtures/store-contract.mjs) beschreibt das Verhalten in Fällen. Der Speicherersatz besteht sie (`unit/1i-basis.test.mjs`), der echte Speicher muss sie im Browser auf IndexedDB bestehen. `rev` in `status()` und im Listeneintrag ist die letzte vorgemerkte Revision, `head()` der letzte Schnappschuss. Es gilt immer `store.hash(await store.exportState()) === store.head().hash`.
- **`put` und der Verlauf.** Liegt der Schnappschuss am Ende des Journals, bleibt der Verlauf lückenlos. Liegt er dahinter, beginnt das Journal neu und die Vorgänger bleiben. Liegt er davor, beginnt der ganze Verlauf mit ihm neu.
- **Schreiben.** Vorgemerkte Deltas schreibt der Speicher alle `flushEvery` Millisekunden in einer kurzen Transaktion. Nach `compactAfter` Deltas seit dem letzten Schnappschuss legt er selbst einen an. `hashAt` und `deltas` müssen für die letzten `keepRevs` Revisionen gelingen, solange der Verlauf dort lückenlos ist. Älteres darf er verwerfen. Der gemeinsam bestätigte Stand und die Vorgängerbelege bleiben.
- **Gleichzeitige Fenster.** Jede Schreibtransaktion prüft, ob die letzte gespeicherte Revision der Welt noch die erwartete ist. Wenn nicht, schreibt sie nichts, wirft `conflict` und `status().error` nennt den Grund. Ein abgebrochener oder fehlgeschlagener Schreibvorgang lässt den letzten vollständigen Stand ladbar.
- **Profil und Datei.** Die Figurenzuordnung (`actorId`) steht im Weltdatensatz des Profils und nie im Weltdokument. `exportWorld` und `importWorld` verwenden dieselbe Hülle wie ein vollständiger Abgleich. `validate` ist die Prüfung eines fremden Stands, die Sitzung übergibt `(cp) => validateWorld(cp, { blocks, validatePlace })`.
- **Musterwelt.** P legt unter `tests/fixtures/saves/` eine Welt im Format 1 samt erwartetem Fingerabdruck ab. Jede spätere Fassung muss sie laden.

**Ergänzungen aus 1P** (geliefert, rückwärtsverträglich):

- **Ablage.** Datenbank `fableos-glimmer`, Fassung 2, ohne Indizes. `worlds` mit Schlüssel `worldId` und Datensatz `{ worldId, name, actorId, head, rev, from, kept, confirmed, savedAt, stamp }`. `snapshots` mit Schlüssel `[worldId, rev, hash]` und `{ worldId, rev, hash, state }`, `state: null` ist ein bloßer Vorgängerbeleg. `events` mit Schlüssel `[worldId, rev]` und `{ worldId, rev, delta }`. Ab `from` ist das Journal lückenlos, bei `from` liegt ein vollständiger Stand. Bereich einer Welt: `IDBKeyRange.bound([worldId], [worldId, []])`.
- **Konflikt.** `stamp` zählt die Schreibvorgänge einer Welt. Jede Schreibtransaktion vergleicht ihn mit dem Stand dieses Fensters, nicht nur die Revision. `open` und `use` schreiben einen Schnappschuss, wenn der Kopf hinter dem Journal liegt.
- **Schließen.** `store.close()` und `library.close()` liefern ein Promise, das auflöst, wenn Vorgemerktes geschrieben ist. Die Sitzung wartet darauf, bevor sie die Datenbank schließt.
- **Fehler.** `status().error` ist `null` oder `{ code, message }`, `watch(fn)` ruft `fn(status())` bei jeder Änderung. `StoreError invalid_file` trägt `field` und `reason` des `WorldError`. `write` steht auch für gescheitertes Lesen, `full` für ein volles Gerät (`QuotaExceededError` in der Kette der `cause`, Korrektur S5), `closed` auch für eine getrennte Datenbank, die sich nicht neu öffnen lässt. `cause` ist dann der `GlimmerDbError` mit dem Grund.
- **Sichern neben laufenden Änderungen (Korrektur S9).** `put` entscheidet beim Aufruf, ob der Stand am Ende des Verlaufs liegt. Treffen danach weitere Deltas ein, bleiben Belege, Journal und gemeinsam bestätigter Kopf erhalten, und das nächste `append` schließt an. Ein echter Rückschritt beginnt den Verlauf weiter neu.
- **Getrennte Verbindung (Korrektur S1).** Die Sitzung öffnet die Datenbank mit `openLasting`. Endet die Verbindung (`close`-Ereignis, `InvalidStateError`, `versionchange`), öffnet der nächste Zugriff einmal neu und wiederholt seinen Vorgang. Weltbibliothek, laufende Partie und Entwürfe behalten ihre Objekte. Die flüchtige Welt ohne Speicher gibt es nur bei `unavailable`. Jeder andere Fehler beim Öffnen führt im Startmenü zur Tafel „Der Speicher antwortet nicht“, weil dort Welten liegen können.
- **Ein Fenster je Welt (Korrektur S4).** Mit `locks` (die Sitzung übergibt `navigator.locks`) hält ein Speicher die Sperre `fableos-glimmer:welt:<worldId>` vom ersten Lesen oder Schreiben bis zum Ende von `close()`. `create`, `open`, `use`, `importState`, `remove` und `importWorld` lehnen mit `open_elsewhere` ab, wenn ein anderes Fenster sie hält, und zwar bevor sie schreiben. `list`, `copy` und `exportWorld` lesen nur. Dieselbe Bibliothek wartet auf eine eigene Sperre, die gerade frei wird. Ohne `locks` gilt allein `stamp`. Beim Gast nennt `onPause({ reason: 'store', code })` den Grund. Fehlt der Weltdatensatz einer offenen Welt (gelöschte Websitedaten), trägt `conflict` den `reason: 'gone'`.
- **Löschen und Ersetzen nur nach dem gezeigten Stand (Korrekturen S6, S12).** Die Fragen übergeben ihren Listeneintrag als `seen` an `remove` und `importWorld`. Weichen `stamp`, `savedAt` oder `head` auf der Platte ab, wirft dieselbe Schreibtransaktion `changed` und ändert nichts. Die Sitzung liest neu und fragt mit den neuen Angaben, ein „Löschen“ oder „Ersetzen“ zählt dann erst nach `AGAIN_MS` (600 ms, zweiter Klick eines Doppelklicks). Vor der Löschfrage liest `onAsk` die Liste frisch.
- **Prüfung fremder Stände.** `importState`, `importWorld` und `importDeltas` prüfen mit `validate`, bevor sie schreiben. `validateWorld` verlangt genau die Felder aus 8.4 und lehnt unbekannte ab: Figuren haben genau `id, slot, pos, yaw, pitch` (`ACTOR_FIELDS` in `save/codec.js`). Welt-IDs folgen `/^[A-Za-z0-9_-]{1,64}$/`, Namen haben 1 bis 40 Zeichen.
- **Unmögliche Werte (Korrektur S11).** Jede Koordinate der Grenzen liegt zwischen −512 und 512, die Höhe beträgt höchstens 128 (`bad_bounds`). Jeder Datensatz ist ein Objekt. `calendar`, `farmday` und `tradeday` brauchen einen ganzen `day` ab 1, `purse` ganze `coins` ab 0, `energy` ein `value` ab 0 und ein `max` über 0 (`bad_record`). Sammlungen und IDs dürfen nicht wie ein Name aus `Object.prototype` heißen (`__proto__`, `constructor` …). Das prüfen `validateWorld`, `applyDeltas`, `check` in `net/protocol.js` und die Simulation, wenn sie ein Delta der Gegenstelle einspielt. Alle übrigen Sammlungen prüft das Spiel beim Lesen.
- **Datei.** `decodeWorld(text, { validate })` nimmt statt `{ blocks, validatePlace }` auch eine fertige Prüffunktion. `encodeWorld` schreibt eine Zeile mit sortierten Schlüsseln, gleicher Stand ergibt gleichen Text. `WorldError` trägt `code` (= `reason`), `WORLD_REASONS` listet die Gründe.
- **Kopien.** `copy` und `fork` vergeben eine neue Welt-ID und den Namen „… (Kopie)“, gekürzt auf 40 Zeichen.
- **`applyDeltas`** (`state.js`) baut die Tabelle der Blockänderungen einmal je Folge. Verdichtung, Öffnen mit Journal, `hashAt` und `importDeltas` hängen daran.

### 9.3 · Licht (1W)

```text
BlockDef.light           0…15 eigenes Leuchten, fehlt es: 0 · block.lantern (Index 4) leuchtet mit 14, ist fest und lichtundurchlässig
world/light.js           reine Ausbreitung, Schnittstelle legt W fest
world.meshInput(…).light oberes Halbbyte Himmelslicht, unteres lokales Licht, beide ausgebreitet (Form wie 8.3)
world.lightAt(x, y, z) → { sky: 0…15, local: 0…15 }
world.applyChanges(edits) → alle Teilstücke, deren Blöcke oder Licht sich geändert haben können
```

- **Himmelslicht.** Jede lichtdurchlässige Zelle mit freier Sicht nach oben hat 15. Von dort fällt es mit einem Verlust von 1 je Schritt in die sechs Nachbarn, soweit sie lichtdurchlässig sind. Außerhalb der Weltgrenzen liegt Luft mit Himmelslicht 15.
- **Lokales Licht.** Eine Zelle mit leuchtendem Block hat dessen Wert. Von dort breitet es sich mit einem Verlust von 1 je Schritt durch lichtdurchlässige Zellen aus. Lichtundurchlässige Zellen ohne eigenes Leuchten haben 0 und 0.
- **Bestimmtheit.** Der Wert einer Zelle hängt nur von den Blöcken im Umkreis von 15 Schritten ab. Ladereihenfolge, Verdrängung aus dem Speicher und die Reihenfolge der Änderungen dürfen ihn nicht ändern. Eine Prüfung vergleicht verschiedene Reihenfolgen.
- **Grenzen.** Eine Lampe oder ein Dach an einer Teilstückgrenze ändert die Felder auf beiden Seiten. `applyChanges` meldet alle betroffenen Teilstücke, die Sitzung reicht die geladenen neu ein.
- **Aufwand.** Phase 0 braucht für alle 576 `meshInput` der Hofwelt zusammen rund 0,25 s. Zielwert mit Licht: höchstens 1,2 s, eine Blockänderung samt neuer Felder der betroffenen Teilstücke höchstens 30 ms. Der Bericht nennt die Messwerte.
- **Testhöhle.** W legt `tests/fixtures/place-cave-v1.json` ab: ein Gang mit Biegung, der eine Teilstückgrenze kreuzt, tief genug für Himmelslicht 0. Der Probestollen der ausgelieferten Welt ist `content/places/stollen.js` (Orts-ID `stollen`, Ursprung `STOLLEN_ORIGIN = [4, 13, 0]`): Vom Ende des Hofwegs führen sieben Stufen nach Osten hinab, der Südgang biegt bei z 11 nach Westen, kreuzt die Teilstückgrenze bei x 16 und endet in einer Nische unter dem Hof. Anker `eingang`, `biegung`, `nische`.

### 9.4 · Uhr, Himmel und Darstellung (1S, 1R)

```text
sim/clock.js [S]    TICKS_PER_MINUTE = 14 · DAY_START = 360 (06:00) · DAY_MINUTES = 1200 (bis 02:00) · DAY_TICKS = 16800
                    timeOf(tick) → { day (ab 1), minute (360…1559 seit Mitternacht des Tagesbeginns), hour, min, label 'HH:MM', phase 0…1 }
                    tickAt(day, hour, min = 0) → tick
simulation.setClock(tick)      stellt die Uhr vor, nie zurück. Wirkt mit dem nächsten Schritt, flush() überführt sie in eine Revision.

render/sky.js [R]   skyAt(minute) → { color: [r,g,b], light: 0…1, sun: [x,y,z] oder null, moon: [x,y,z] oder null, stars: 0…1 }
                    minute = Uhrzeit in Spielminuten seit Mitternacht (0…1440, Bruchteile erlaubt) · NIGHT_LIGHT = kleinster Wert von light
renderer.draw({ camera, actors, sky, time, marks, lights })
  actors = [{ id, slot, pos, yaw, pitch, look?, held?, gesture? }…]
           look     Look (9.5); fehlt es, gilt DEFAULT_LOOKS[slot]
           held     Blockkennung in der Hand oder null
           gesture  { kind, age (Sekunden seit Beginn), target?, with? } oder null (9.6)
  lights = [{ pos: [x,y,z], radius, strength 0…1 }…]      höchstens MAX_LIGHTS = 4 Punktlichter, Wände verdecken sie nicht
  marks  zusätzlich { pos, kind: 'ghost', blockId, mine } (durchscheinender Block) und { pos, kind: 'beacon', slot } (Leuchtpunkt, durch Wände sichtbar)
renderer.capture({ maxWidth = 1600 }) → Promise<Blob>      PNG des nächsten Bilds
render/figure.js [R] mountFigure(canvas, { look, slot }) → { setLook(look), setGesture(kind oder null), dispose }      Vorschau im Figuren-Editor
```

- **Uhr.** Tick 0 ist Tag 1 um 06:00. Ein Spieltag dauert 16 800 Schritte, bei 20 Schritten je Sekunde 14 Minuten. Nach 02:00 folgt 06:00 des nächsten Tags, Schlaf und Energie bringt Phase 2. Die Zeit läuft nur in `step`, eine Pause hält sie an. Das Gastgerät liest sie aus `pose.tick`. `timeOf` liefert `hour` 0…23 und `minute` 360…1559. `tickAt(d, 2)` ist gleich `tickAt(d + 1, 6)`, 02:01 bis 05:59 werfen. `setClock` wirkt erst mit dem nächsten `step`: ein `flush()` davor enthält den gestellten Wert nicht.
- **Helligkeit einer Fläche.** Das Größte aus Himmelslicht mal `sky.light`, lokalem Licht, den Punktlichtern und `minLight`. `sky.light` fällt nachts nicht unter `NIGHT_LIGHT`, damit der unbeleuchtete Hofweg erkennbar bleibt.
- **Punktlichter.** Die Sitzung liefert sie: ein schwaches Licht an der eigenen Figur (Radius 4,5, Stärke 0,3), damit in der Tiefe Boden und Wand in Griffweite erkennbar sind, und je Figur mit leuchtendem Block in der Hand ein Licht mit dem Radius `BlockDef.light` und Stärke 1. Was eine Figur hält, kommt über `move.held` und `pose.actors[id].held`.
- **Figuren.** Der Renderer zeichnet aus dem `Look`: drei Körperformen, acht Frisuren, fünf Oberteile, Farben aus den Listen. Jede Geste aus `GESTURES` hat eine erkennbare Haltung, `look` zeigt am `target` einen Leuchtpunkt.
- **Kameras.** Schulterkamera und Ich-Sicht treffen denselben Zielblock (`play.js` zielt vom Auge). R hält beide Arten ruckfrei, auch beim Wechsel.

**Ergänzungen aus 1R** (geliefert, rückwärtsverträglich):

- **Zielen.** `createCamera({ mode, converge = false, focus = 24, blend = 0.3 })` und `aimFrom(pose, raycast, reach = 5) → { origin, direction, hit }` in `render/camera.js`. Mit `converge: true` blickt die Schulterkamera auf den Punkt, den der Strahl vom Auge trifft, ohne Treffer `focus` Blöcke voraus. Dann liegt in beiden Arten derselbe Zielblock unter dem Fadenkreuz. Bühne (`converge`) und Partie (`aimFrom`) stellen gemeinsam um.
- **Wechsel der Kamera.** `camera.update(pose, raycast, dt)`: mit `dt` (Sekunden seit dem letzten Bild) gleitet der Wechsel der Art in `blend` Sekunden, ohne `dt` wechselt sie sofort.
- **Himmel.** `skyAt` liefert zusätzlich `zenith`, `tint` und `minute`, dazu `SUNRISE = 330` und `SUNSET = 1230`, `NIGHT_LIGHT = 0.4`. Fehlen `sun`, `moon` und `stars`, zeichnet der Renderer nur den Verlauf aus `color`.
- **Auslegung der Helligkeit.** `minLight` gilt voll bis 8 Blöcke vor der Kamera und sinkt bis 30 Blöcke auf 55 %. Lokales Licht und Punktlicht wirken als `x·(2 − x)` statt linear, Himmelslicht bleibt linear. Flächen ohne jedes Licht nehmen nur 15 % der Dunstfarbe an. Es zählen die vier Punktlichter, die der Kamera am nächsten sind.
- **Lichtfeld lesen.** `renderer.lightAt(x, y, z) → { sky, local }`. Figuren erhalten ihr Umgebungslicht daraus.
- **Gesten und Marken.** Den Leuchtpunkt einer `look`-Geste zeichnet der Renderer aus der Geste der Figur. Eine eigene `beacon`-Marke braucht es nur für Ziele ohne gezeichnete Figur. Die Partnerin einer Umarmung muss in `actors` stehen. `mountFigure` kennt zusätzlich `setGesture`.
- **Aufnahme.** `capture()` hängt sich an das nächste `draw()` und löst nach diesem Bild auf.

**Ergänzungen aus 1I** (Lichtprobe, 02.12.2026):

- **Licht an der eigenen Figur.** Radius 6, Stärke 0,45 (`OWN_GLOW` in `play.js`) statt 4,5 und 0,3. Mit den alten Werten blieben Boden und Wand des Stollens in Griffweite unter der geforderten Helligkeit. Nachts liegt dadurch ein schwacher warmer Schein um die eigene Figur.
- **Verborgene eigene Figur.** `actors[i].hidden: true` heißt: Die Figur wird nicht gezeichnet, zählt aber weiter für Gesten und Umarmungen. `play.js` setzt es für die eigene Figur in der Ich-Sicht und in der Schulterkamera, sobald das Auge der Kamera näher als `SELF_HIDE = 1,2` Blöcke am Kopf steht (Wand im Rücken). Die eigene `look`-Geste zeigt dann eine `beacon`-Marke am Ziel.
- **Andere Figur vor der Kamera (Korrektur D5).** Dieselbe Regel gilt für die andere Spielerin und Bewohner: `tooClose(eye, pos, wasHidden, first)` in `poses.js` misst bis zur Körperachse, verbirgt in der Schulteransicht unter 1,2 und zeigt ab 1,4 Blöcken, in der Ich-Sicht 0,5 und 0,7. Namensschild, Faden und Ansprechen bleiben. Enge Räume: `createRoomView()` wechselt nach einer Sekunde unter 1,6 Blöcken in die Ich-Sicht und nach einer Sekunde über 2,4 zurück, `camera.room()` misst den Platz waagrecht und senkrecht zur Wand. Wer selbst umschaltet, behält die Wahl bis draußen. In Szenen gilt beides nicht. Prüfhaken: `debug.camera()`.
- **Prüfhaken.** `play.debug.view()` liefert die Kamera des letzten Bilds (`{ eye, yaw, pitch, fovY }`), `play.debug.scene()` Himmel, Punktlichter und die Kennungen der gezeichneten Figuren. Prüfungen erreichen beide über `root._glimmer.session.play.debug`.
- **Messwerte.** Im Stollen erreicht das Himmelslicht den Südgang bis z 7. Die Lichtprobe misst deshalb im Westgang. `minLight` lässt dort nur knappen Abstand zur Forderung (1,30 gegen 1,25).

### 9.5 · Figuren

`content/looks.js` [I] hält die Auswahltabellen. `Look = { body, skin, hair, hairColor, eyes, top, topColor, bottomColor }`: Formen als Kennung, Farben als Nummer in der gleichnamigen Liste. `validateLook(value)` liefert die geprüfte Kopie oder wirft `LookError { field, reason }`. Die Tabellen wachsen nur am Ende. `look.set { look }` prüft mit `validateLook` und schreibt `look[actorId]`. Beide Geräte zeichnen die Figur aus dem Stand, sie überlebt Neustart und Rollentausch.

### 9.6 · Gesten

`content/gestures.js` [I] hält `GESTURES`, `gestureDef(id)` und `gestureActive(record, tick, pos)`. Sim, Darstellung und Bedienung fragen dieselbe Funktion.

- `gesture.show { kind, target? }` schreibt `gesture[actorId] = { kind, tick, pos, target?, with? }`. `tick` ist der Stand der Uhr, `pos` der Fußpunkt der Figur. `target` (`[x,y,z]`, Gleitkomma, höchstens 64 Blöcke entfernt) gehört nur zu Gesten mit `target: true`.
- **Umarmen.** Zeigt die andere Figur seit höchstens `HUG_WINDOW` Schritten ebenfalls `hug` und stehen beide höchstens `HUG_DISTANCE` auseinander, schreibt die Regel beide Datensätze mit `with` (ID der anderen) und demselben `tick`. Sonst bleibt es ein Angebot ohne `with`.
- `gesture.stop {}` entfernt den Datensatz, ohne Geste wird die Aktion angenommen und ändert nichts. Eine gehaltene Geste endet für alle Betrachter auch ohne Aktion, sobald sich die Figur weiter als `HOLD_RADIUS` bewegt.
- Der Zielpunkt wird vom Auge der Figur gemessen (`TARGET_RANGE = 64`), weiter entfernt: `out_of_reach`. Darstellung und Bedienung prüfen `gestureActive` mit der laufenden Uhr und dem laufenden Fußpunkt.

### 9.7 · Inventar und Leiste

`Inventory = { items: { [itemId]: anzahl }, bar?: [itemId oder null × 9] }`. In Phase 1 sind alle Gegenstände Blöcke. `normalize` behält eine gültige `bar` (neun Plätze, jede Kennung höchstens einmal) und lässt sie sonst weg. `sim/inventory.js` exportiert zusätzlich `BAR_SLOTS`, `isBar(bar)`, `barOf(inv, fallback)` für neun Plätze (die gültige Leiste, sonst `fallback` platzweise) und `toBar(inv, itemId)` (auf den ersten freien Platz, sonst auf den ersten aufgebrauchten, wenn der Gegenstand noch auf keinem liegt). `inventory.bar { bar }` ordnet die Leiste. Ein Platz darf einen Gegenstand mit Menge 0 zeigen. Schreibt `block.remove` einen Block gut, der noch auf keinem Platz liegt, kommt er auf den ersten freien. Neue Welten starten mit dem Material aus `WORLD.startItems` und, sobald 1W und 1S integriert sind, mit vier Laternen.

### 9.8 · Bauvorschläge

`sim/building.js` [S] liefert die Regeln, `GHOST_LIMIT = 64` je Figur.

- `ghost.set { pos, blockId }`: Zelle in den Grenzen, in Reichweite und leer, `blockId` ein fester Block. Kein Material nötig. Ein eigener Vorschlag an derselben Stelle wird ersetzt, ein fremder ergibt `occupied`, der 65. `too_many`.
- `ghost.remove { pos }`: jede der beiden darf jeden Vorschlag entfernen. Ohne Vorschlag `no_ghost`.
- `ghost.accept { pos }`: prüft wie `block.set` (Reichweite, frei, keine Figur, Material der Annehmenden). Block, Material und der entfernte Vorschlag teilen eine Revision.
- `ghost.accept { all: true }`: alle Vorschläge der anderen Figur in einer Revision, ohne Reichweitenprüfung. Das Material muss für alle reichen (`no_material`), steht eine Figur in einer der Zellen: `blocked_by_actor`. Ist eine Zelle inzwischen belegt, verschwindet nur der Vorschlag.
- `ghost.clear {}` entfernt die eigenen Vorschläge, ohne eigene: `no_ghost`. Auch eigene Vorschläge lassen sich mit `ghost.accept { pos }` einzeln annehmen.

### 9.9 · Abgleich, Wiederaufnahme und gemeinsames Sichern (1N)

```text
createSync({ peer, store, versions, onReady, onPause, onQuiet, onChoice, onSaveAt, onSaved, onSaveAsk, describe, partBytes, retries, heartbeat = 2000, silence = 7000, saveTimeout = 10000, clock })
sync.begin(role) · sync.receive(channel, message) · sync.connection(state) · sync.status · sync.dispose()      wie 8.7
sync.choose(pick) → boolean        'host' | 'guest': Wahl dieses Geräts bei auseinandergelaufenen Ständen
sync.save(head) → Promise<Head>    nach dem eigenen Schreiben: sendet saveAt und saved, löst auf, sobald die Gegenseite denselben Kopf quittiert
sync.askSave() → boolean           Gastgerät: bittet die Gastgeberin mit saveAsk um das gemeinsame Sichern
onReady({ role, head, actorId, how, received })      how: 'same' | 'delta' | 'full' | 'chosen' · received: dieses Gerät hat einen Stand übernommen
onQuiet(quiet)                     true nach `silence` ms ohne Nachricht, false mit der nächsten (Korrektur N4)
onChoice({ role, mine: Head, theirs: Head, mineInfo, theirsInfo, picked: { mine, theirs }, agreed })      erneut bei jeder Änderung der Wahl
onSaveAt(head) → Promise<Head>     die Gegenseite fordert die Sicherung: die Sitzung schreibt (store.put) und liefert ihren Kopf
onSaved({ head })                  beide Quittungen für denselben Kopf liegen vor (auf dem Gerät, das nicht save() gerufen hat)
onSaveAsk()                        Gastgeberin: das Gastgerät bittet um das gemeinsame Sichern
describe() → { savedAt, day, chapter }      Beschreibung des eigenen Stands für die Wahl, jeder Wert darf null sein
ui/lobby.js   mountChoice(root, { role, mine, theirs, mineInfo?, theirsInfo?, picked, agreed?, name?, chapters?, onPick(pick), onBack }) → { update(info), dispose }
              Fläche mit data-view="choice" und data-state="choice", Knöpfe data-act="pick-host" | "pick-guest" | "back"
```

- **Speicher.** Der Abgleich liest und schreibt über den Speicher aus 9.2. Bis 1P integriert ist, prüft N gegen den [Speicherersatz](tests/fixtures/memory-store.mjs), danach wiederholt die Integration mit IndexedDB.
- **Welt finden.** Das Gastgerät kennt die Welt erst aus dem `hello` der Gastgeberin. Hat sein Speicher noch keinen Kopf, bindet der Abgleich ihn mit `store.use(worldId)`. Danach tauschen beide `history { head, ancestors }`.
- **Wer vorne liegt, belegt es.** Gleiche Köpfe: sofort `ready`. Sonst gilt ein Gerät als Nachfolger, wenn `store.hashAt(andere.rev)` den Fingerabdruck der anderen ergibt oder ihr Kopf in den eigenen Vorgängern steht. Das höhere `rev` allein beweist nichts. Der Nachfolger überträgt: die fehlenden Deltas, wenn `store.deltas` sie hat, sonst den vollständigen Stand samt `ancestors`. Das gilt in beide Richtungen: eröffnet das Profil mit dem älteren Stand, erhält es den neueren und bleibt Gastgeberin.
- **Empfangen.** Deltas gehen an `store.importDeltas`, ein vollständiger Stand an `store.importState(cp, { ancestors })`. Länge und Fingerabdruck prüfen wie bisher. Passt der Kopf nach eingespielten Deltas nicht, einmal den vollständigen Stand anfordern, danach `mismatch`.
- **Auseinandergelaufen.** Beide haben die Welt, keiner ist Nachfolger: beide erhalten `onChoice`. Jede wählt mit `sync.choose`. Erst wenn beide dasselbe gewählt haben, bewahrt das unterlegene Gerät seinen Stand mit `store.fork()` und übernimmt den gewählten vollständig. Unterschiedliche Wahlen bleiben sichtbar, bis sie sich einigen.
- **Gemeinsam sichern.** Die Gastgeberin hält die Partie an, schreibt (`store.put`) und ruft `sync.save(head)`. Das Gastgerät schreibt in `onSaveAt` und quittiert. Jede Seite ruft nach beiden Quittungen `store.confirm(head)` und zeigt „Auf beiden Geräten gesichert“. Frist 10 s, danach lehnt `save` mit `save_timeout` ab, bei abweichendem Kopf mit `save_mismatch`.
- **Herzschlag.** Im Zustand `ready` sendet der Abgleich alle `heartbeat` Millisekunden `ping { t }` über den schnellen Kanal, die Gegenseite antwortet mit `pong { t }`. Nach `silence` Millisekunden ohne jede Nachricht meldet er einmal `onQuiet(true)` und schlägt weiter. Die nächste Nachricht meldet `onQuiet(false)`, bevor sie wirkt. Ohne `onQuiet` endet der Durchlauf mit `onPause({ reason: 'closed', silent: true })`. Ein eigener Aussetzer (angehaltener Tab) zählt nicht als Stille der Gegenseite.
- **Nachrichten.** Die genaue Folge legt N fest und beschreibt sie im Kopf von `net/protocol.js`. Neue Arten: `choose`, `saveAsk`, `ping`, `pong`. `syncBegin` nennt die Art der Übertragung. Große Stände (Prüfung mit mindestens 1 MiB) laufen in Teilen mit Rückstau, eine unterbrochene Übertragung beginnt nach dem Wiederverbinden neu.

**Ergänzungen aus 1N** (geliefert, rückwärtsverträglich):

- **Fähigkeit im `hello`.** `hello.history: true` kündigt den Abgleich über den Verlauf an. `createSync` setzt es, sobald der Speicher `use`, `ancestors`, `hashAt`, `deltas`, `importDeltas` und `fork` hat (`hasHistory(store)`). Fehlt es auf einer Seite, gleichen beide wie in Phase 0 ab.
- **Urteil ohne eigene Nachricht.** Wer nicht vorn liegt, sendet `request`. Wer vorn liegt, wartet darauf und überträgt erst dann. Erhält eine Seite ein `request`, obwohl sie selbst eines gesendet hat, liegt keine vorn: beide erhalten `onChoice`.
- **Übertragung.** `syncBegin { mode: 'delta', from }` trägt die Deltas ab `from + 1` als JSON-Liste, `syncBegin { mode: 'full', ancestors }` den vollständigen Stand. `ancestors` und die Liste in `history` haben höchstens 256 Einträge (`MAX_ANCESTORS`). `history` darf `actorId` nennen.
- **Beschreibung der Stände** (Korrektur S10). `history` darf `info { savedAt, day, chapter }` tragen: Speicherzeit in Millisekunden aus `store.savedAt()`, Spieltag aus `records.calendar.main.day`, ID des letzten Kapitels aus `journalHistory`. Die Karten der Wahl zeigen sie statt der Revision, „Hier wurde mehr gespielt“ folgt der höheren Revision, nicht der Uhr. Ohne `info` (Fassung 1.0.1) steht dort „Stand ohne nähere Angaben“.
- **Einigung bei der Wahl.** `choose { pick, n, seen }`: `n` zählt die eigenen Wahlen, `seen` nennt die zuletzt erhaltene Wahl der anderen. Einig ist eine Seite erst, wenn die erhaltene Wahl der eigenen gleicht und deren `seen` die eigene letzte Wahl nennt. Gekreuzte Umentscheidungen führen so nie zu zwei verschiedenen Ständen. `agreed` in `onChoice` zeigt die Einigung an.
- **Fehler beim gemeinsamen Sichern.** `sync.save` lehnt mit `{ code }` ab: `save_timeout` (Frist `saveTimeout`), `save_mismatch`, `save_failed` (die Gegenseite meldete `saved.error`, Feld `remote`), `save_closed` (Verbindung weg), `save_busy` (eine Sicherung für einen anderen Kopf läuft schon). Für denselben Kopf liefert ein zweiter Aufruf dasselbe Versprechen.
- **Gerät ohne dauerhaften Speicher** (Korrektur S3). `store.durable` ist `true` bei der Weltbibliothek und `false` beim flüchtigen Speicher. Ein flüchtiges Gastgerät lehnt `onSaveAt` mit `code: 'volatile'` ab, bei der Gastgeberin kommt `save_failed` mit `remote: 'volatile'` an, und niemand ruft `confirm`. Eine flüchtige Gastgeberin beginnt das gemeinsame Sichern nicht. Das HUD zeigt dort immer `none`, die Lobby warnt den Gast mit `unsaved: true`. `hello` trägt dort das wahlfreie `durable: false`, `onReady` meldet es der Gegenseite als `lasting: false`: Sie zeigt nach dem Abgleich kein „Auf beiden Geräten gesichert“, und ein Gast erfährt auf seine Bitte zu sichern, dass die Gastgeberin nichts speichern kann. Fassungen ohne das Feld gelten als dauerhaft und übergehen es.
- **Kein Stand geht beim Gast still verloren.** Lädt eine Gastgeberin ohne Speicher eine ältere Datei, gleichen beide ohne Verlauf ab, und der Gast übernimmt ihren vollen Stand. Liegt auf seinem Gerät schon einer dieser Welt, den kein Beleg als Vorgänger ausweist und der in Revision, Uhr oder Aktionszähler weiter ist, macht `importState` daraus zuerst eine Kopie. Gelingt sie nicht, bleibt der alte Stand, und der Abgleich scheitert. Die Partie nennt dem Gast den Namen der Kopie (`store.aside()`). Grenze: Ein abgezweigter Stand, den der empfangene in allen drei Werten überholt hat, ist ohne Verlauf nicht zu erkennen.
- **Bereitschaft.** Wer einen Stand übernommen hat, sendet `ready` zuerst, bei gleichen Köpfen das Gastgerät. `onReady` nennt `how` und `received` immer, auch mit dem flüchtigen Speicher (`same` oder `full`).
- **Stille.** Jede eingehende Nachricht zählt als Lebenszeichen. Der Abgleich schließt den Peer nicht selbst, das macht die Sitzung nach `onPause`. `describePause(info, role)` kennt `silent` und `diverged` (nur ohne `onChoice`).
- **Wünsche bei stehender Uhr** (Korrekturen N3 und B8). `play.setRunning(on, { keep })`. Steht die Uhr, stellt die Gastgeberin Wünsche der anderen zurück und wendet sie mit `setRunning(true)` der Reihe nach an. So entsteht zwischen ihrer letzten Revision und `saveAt` nichts Neues. `keep: true` gilt beim gemeinsamen Sichern: Tafeln und Eingabe bleiben, höchstens acht eigene Wünsche warten. Sonst schließen die Tafeln, und eigene Wünsche werden abgelehnt.
- **Volle Schlange** (Korrekturen B18 und N10). `request(kind, payload)` liefert `true`, wenn der Wunsch gesendet ist oder wartet, und `false`, wenn er verfällt. Hinter einem gesendeten Wunsch warten bis zu acht (`WAIT_MAX`). Ist kein Platz, sagt `busy(kind)` „Einen Moment, die Verbindung kommt nicht nach.“ im HUD und in der offenen Fläche. Still bleibt, was niemand gedrückt hat: `scene.*` und `combat.carry`. Wer sich merkt, was er gemeldet hat (`carrySent`, `stopAsked`), setzt es nur bei `true`.
- **Pause mit offener Verbindung** (Korrektur N2). `away { away: boolean }` läuft über den zuverlässigen Kanal und meldet, dass die Seite der Absenderin verdeckt oder wieder da ist. Die Sitzung fängt es ab, der Abgleich reicht es durch. Gründe stehen in `net.hold` (`self`, `partner`, `quiet`), gepflegt von `setHold(grund, an)`. Der erste hält beide Partien an (`paused`), der letzte lässt sie ohne Abgleich weiterlaufen. Beim Abgleich und beim Sichern wird ein Grund nur gemerkt. Endet die Verbindung, ist die Menge leer und die Tafel verlangt neue Codes. Ältere Fassungen übergehen `away`. `quiet` setzt der Abgleich über `onQuiet`, wenn die Leitung hängt (Korrektur N4). Die Tafel nennt zuerst `partner`, dann `quiet`.
- **Abschied** (Korrekturen N8 und N5). `sync.leave(reason) → boolean` sendet `bye { reason }`, bevor die Sitzung die Verbindung beendet: `left` bei Startmenü, geschlossenem Fenster und Neuladen, `start_failed`, wenn die Partie auf diesem Gerät nicht startet. `bye` gilt auch nach `ready` und führt zu `onPause({ reason, remote: true })`. `createRenderer` wirft ohne WebGL 2 einen Fehler mit `code: 'no_webgl'`.
- **Zeit in Prüfungen.** `clock: { now, set, clear }` ersetzt Uhr und Zeitgeber. `sync.status` nennt zusätzlich `how` und `transfer: { dir, mode, bytes, parts, done, ms }`, neue Phasen sind `history` und `choice`.
- **Protokollfassung 2.** `VERSIONS.protocol` und `SUPPORTED.protocol` stehen seit der Zusammenführung auf 2, Einladungs- und Antwortcodes beginnen mit `GLIM2-`. Ein Gerät mit Fassung 1 erhält den Update-Hinweis aus 8.7.

### 9.10 · Bedienung (1U)

```text
attachInput    zusätzliche Auslöser onAction('gesture' | 'inventory' | 'photo' | 'suggest' | 'accept')
               Tasten nach Lage: G Geste, E Inventar, P Foto, F Vorschlagsart an/aus, R Vorschlag annehmen
               Touch: eigene Flächen für Geste, Inventar, Vorschlagsart, Annehmen und Kamerawechsel
mountHud       zusätzlich setClock({ label, day, night }) · setMode({ suggest }) · setSave('idle' | 'saving' | 'local' | 'both' | 'error' | 'none', text?)
ui/hud.js      mountInventory(root, { blocks, onBar(bar), onClose }) → { open(inventory), update(inventory), close(), isOpen(), dispose }
ui/avatar.js   mountAvatar(root, { look, slot, figure, onSave(look), onCancel }) → { dispose, debug }
                 figure = (canvas, { look, slot }) → { setLook, dispose } aus render/figure.js; fehlt es, zeigt der Editor Farbfelder
               mountGestureWheel(root, { gestures = GESTURES, onPick(kind), onClose }) → { open(), close(), isOpen(), dispose }
ui/photo.js    savePhoto(blob, { now? }) → Promise<{ path, name }>      schreibt über vfs nach Bilder/Glimmertal/
```

- **Neuzeichnen ohne Neubau (Korrekturen B2).** Flächen zeichnen bei neuem Stand alles neu und übergeben es `patch(parent, kinder)` aus `ui/patch.js` statt `replaceChildren`. Vorhandene Elemente bleiben stehen und übernehmen Attribute, Text und Handler, damit ein Klick auch dann trifft, wenn zwischen Drücken und Loslassen neu gezeichnet wird. Schlüssel sind `data-key`, `data-act`, `data-item`, `data-area`, `data-recipe`, `data-slot`, `data-id`, `data-tab` und `data-group`. Handler auf gezeichneten Elementen gehen über `runs(el, { click })`, eine feste Zeichenfläche steht als `keep(canvas)` im Bild. Die Regeln für Zeichenfunktionen stehen im Kopf der Datei. Was über Knöpfen kommt und geht, darf sie nicht verschieben.
- **Richtungen (Korrekturen G13, B13).** Karte, Schrittanzeige und Kompass rechnen mit `ui/compass.js`: Norden ist −Z, `compass(from, to)` nennt Blöcke und Himmelsrichtung. `hud.setWay(text)` zeigt unter dem Schritttext den Weg zur Marke (`wayTo`, bei zwei Stationen die nähere freie, ab 5 Blöcken Nähe nichts), höchstens zweimal je Sekunde und außerhalb der vorgelesenen Fläche. `hud.setCompass(yaw)` steht neben der Uhr und ändert sich in Schritten von 5 Grad. Auf der Karte ist die eigene Figur ein Pfeil (`data.yaw` in Grad ab Norden, auf 15 gerundet), die Legende nennt zu jedem Ort Richtung und Abstand.
- **Zustimmen am Leuchtpunkt (Korrekturen G1).** `storyTargetAt({ eye, dir, limit, view, actorId })` in `sim/story.js` findet die Marke im Blick (Kasten: ein Block nach jeder Seite, zwei hoch), bei zwei Stationen die getroffene. `useNow()` fragt sie gleich nach der Person im Blick ab, also vor Fest, Korb, Wildnis und Hof. Eine Ausnahme regelt `goalFirst` in `hof.js`: Versandkiste, Truhe, Bett, Herstellplatz, Trog, Bienenstock, Uhr und Saatquelle gehen vor, wenn der Blick direkt auf ihnen liegt und sie außerhalb des Kastens stehen. Im Kasten bleiben sie nachrangig. Dasselbe gilt für das Feld, solange Hacke, Saat oder Kanne in der Hand liegt (K20): Hacken (nur mit der Hacke), Säen, Gießen und Ernten gehen außerhalb des Kastens vor. Wer im Kasten steht, hat den Leuchtpunkt sonst bei jedem Blick vor sich. Mit anderem in der Hand bleibt das Feld nachrangig. Die Aktion ist dieselbe wie am Knopf im Tagebuch. Das Wort dazu trägt der Schritt als `use: { verb, what, partner? }` (je höchstens 24 Zeichen, sonst „Bereit melden · Story-Stein“). Beim friedlichen Wächter öffnet „Benutzen“ die Kapitelseite. `storyReady(view, actorId)` sagt, wer schon zugestimmt hat. Das HUD zeigt es als eigene Zeile unter dem Schritttext (`view.ready`, `readyText`) und setzt einen Punkt an „Tagebuch“, wenn die andere wartet (`setJournalDot`).
- **Karte am Kapitelende (Korrekturen G7).** Erreicht ein Kapitel mit einem Delta seinen letzten Schritt (`chapterEnds` in `ui/chapter-card.js`), zeigt jedes Gerät für sich `hud.showChapter(chapterCard(…))`: Abschlusstext, Gabe mit Bedienung, Andenken mit „Anziehen“ und Wegweiser. Sie wartet auf Szenen, Abspann und offene Tafeln und schließt nie von selbst. Beim Laden erscheint sie nicht. Die Sätze zu den Gaben stehen als `GIFTS` in `ui/controls.js`, `giftText(id, touch)` setzt Taste oder Fläche ein. Als sofortige Meldung kommt einer davon nur, wenn weder die Gabenszene S01 noch die Karte ihn gleich zeigt, dazu immer der Glimmerfaden. `mountAvatar(…, { piece })` öffnet den Figuren-Editor mit einem Stück aus `WARDROBE` schon ausgewählt, auch aus dem Inventar (Gruppe „Kleidung“, `onWear`).
- **Gabe in der Hand (Korrekturen B24, B27).** `giftView({ gift, form, corner, freeform, touch })` in `ui/controls.js` liefert Namen und beide Tasten jeder Gabe, die Sätze stehen in `HAND`. `hud.setGift(view)` zeigt sie unter „Tagebuch“ mit dem Knopf „Ablegen“ (`[data-glim-gift]`), beim Freien Formen mit dessen Knöpfen. Am Fadenkreuz steht, was „Benutzen“ tut, nur beim Freien Formen ohne Ziel der bisherige Satz. Eine neue Gabe braucht eine Zeile in `HAND` und einen Namen in `GIFT_NAME`. `dropGift()` in `play.js` legt ab: „Ablegen“, Hinlegen und Esc, das danach erst das Menü öffnet. Die Wahl eines Leistenplatzes legt die Gabe ab, der Formstab bleibt an, weil die Leiste sein Material wählt. „Abbauen“ verwirft die erste Ecke des Formstabs. `onAction(name, detail, face)` sagt mit `face`, ob eine Touch-Fläche ausgelöst hat: Die Fläche „Menü“ öffnet das Menü sofort, ebenso ein Fensterwechsel, bei dem der Browser die gefangene Maus freigibt. Zeigerfreigabe und Taste desselben Drucks auf Esc melden zusammen ein `menu`, ein zweiter Druck zählt auch gleich danach. Am Handy hochkant stehen Meldungen (`setStatus`) mit einer Gabe in der Hand neben „Tagebuch“, damit „Ablegen“ frei bleibt (`placeStatus` in `ui/hud.js`). Stößt der Hinweis am Fadenkreuz dort an die Zeile der Gabe, macht `fitHint` in drei Stufen Platz: nur der Ring statt der Taste, ohne den Text des Freien Formens, ohne zweite Zeile. Vorgelesen wird der Hinweis immer ganz.
- **Handy hochkant, auch niedrig (Korrekturen K20).** Die Zeile der Gabe lässt Berührungen durch, nur ihre Knöpfe nehmen sie an. `fitStep` kürzt den Schritt mit und ohne Gabe, bis er über den Touch-Flächen und dem Hinweis am Fadenkreuz endet: erst die Kopfzeile, ohne Gabe dann Zeilen des Textes, dann die Richtung, zuletzt der ganze Schritt. Am Tablet kürzt es ebenso, wenn ein sehr langer Schritt auf „Geste“ reicht, am Handy quer nicht. Vorgelesen wird, solange der Schritt zu sehen ist, alles, und das Tagebuch nennt ihn ganz. Mit einer Gabe steht der Hinweis des ersten Spielens an Stelle von Datum, Energie und Münzen. In einer Spielfläche bis 640 px Höhe (390 × 664 mit den Leisten des Browsers) gilt das auch für Meldungen, die dort vor dem Hinweis kommen. „Tagebuch“ steht dann neben dem Kompass, die Zeile der Gabe ist eine Reihe hoch, und `placeHint` setzt den Hinweis am Fadenkreuz über die Flächen: ohne Gabe rechts, mit Gabe links. Unter 340 px Breite zählt nur, dass jede Fläche zu tippen ist. Geprüft in `tests/browser/k20.mjs`.
- **Was die andere anstößt (Korrekturen B25).** `ui/invite.js` (rein) leitet aus Deltas der anderen Figur eine Meldung ab: `INVITES` nennt Satz, Bedienung und wann der Anlass noch besteht, `absorb()` erkennt ihn. Ein neuer Anlass braucht eine Zeile in beidem. Es gibt immer nur eine Meldung, zwölf Sekunden lang, die neuere ersetzt die ältere. `hud.setInvite(view)` zeigt sie unter dem Schritt (`[data-glim-invite]`), dazu klingt `story.agree`. Solange die Bitte um eine Umarmung steht, antwortet „Geste“ ohne Rad. Weiter als `HUG_DISTANCE` entfernt sagt sie „Geh näher hin“ (`far` in `INVITES`), dann bleibt „Geste“ ohne Wirkung (`ready()`). Die Meldung endet erst mit der Umarmung oder ihrer Zeit, nicht mit dem Druck. `hud.setGuide(grad)` zeigt um das Fadenkreuz einen Pfeil zum nächsten Bauvorschlag, wenn er nicht im Bild ist. Vorschläge der anderen schimmern durch Wände. Den ersten Vorschlag erklärt weiter `NEWS.ghost`. Liegt die andere vor 18 Uhr im Bett, steht erst die Meldung und danach die Zeile „Die andere liegt schon im Bett“ bei der Uhr (`setRest` mit `told`), nie beide zugleich. Ab 18 Uhr kommt gleich die Zeile.
- **Meldung mit eigener Dauer (Korrekturen B26).** `hud.setStatus(text, kind, ms)` hält eine Meldung `ms` lang, `hud.statusNow()` nennt den Text, der gerade steht. Neue Freundschaftsstufen (`friendNews`, `friendText`) kommen einzeln, je acht Sekunden, erst wenn nichts offen ist und keine andere Meldung steht.
- **Aufgebraucht (Korrekturen B27).** Ein Platz ohne Vorrat ist blass und trägt keine Zahl. `toBar` gibt bei voller Leiste den ersten aufgebrauchten Platz her. Der Probestollen steht nur in Welten mit `story.fadenprobe` auf der Karte.
- **Flächen.** Rad, Inventar und Figuren-Editor tragen `data-glim-ui` und `data-view` (`gestures`, `inventory`, `avatar`). Solange eine offen ist, gibt die Sitzung den Zeiger frei (`dispose.release()`) und löst keine Bauaktion aus. Esc schließt die oberste.
- **Ergänzungen aus 1U.** `attachInput(…, { off: [...] })` schaltet einzelne neue Auslöser ab (`PLAY_ACTIONS` nennt sie), `dispose.setSuggest(on)` zeigt die Vorschlagsart an der Touch-Fläche. `onClose` einer Fläche kommt nur, wenn die Spielerin schließt, nach einer Wahl im Gestenrad kommt nur `onPick`, `close()` und `dispose()` melden nichts. Der Figuren-Editor räumt sich nach Speichern oder Abbrechen selbst ab. Offene Flächen fangen Tasten am Fenster ab. Touch-Flächen lösen beim Loslassen aus, ab 14 Pixel Weg wird daraus Blickdrehen. `ui/hud.js` exportiert die Leistenhilfen `fullBar`, `placeOnBar`, `swapBar`, `clearBar`, dazu `SAVE_TEXT` und `panelKeys`. `ui/photo.js`: `PHOTO_DIR`, `photoName`. Kennzeichen der Flächen: [Bericht 1U](berichte/1u/2026-12-02-01/BERICHT.md).
- **Vorschlagsart.** Solange sie an ist, erzeugt „Setzen“ einen Bauvorschlag und „Abbauen“ entfernt den Vorschlag im Ziel. „Annehmen“ übernimmt den Vorschlag im Ziel, ohne Ziel alle der anderen. Die Sitzung übersetzt das in die Aktionen aus 9.8.
- **Touch.** Alle Flächen mindestens 44 × 44 CSS-Pixel, mit Daumen erreichbar, bei 1180 × 820 CSS-Pixeln (iPad Air quer) und 820 × 1180 (hoch) ohne Überdeckung von Leiste und Fadenkreuz. Die Geräteprobe auf dem iPad folgt mit 0T. Kleine Flächen sind 66 Pixel breit, damit „Annehmen“ mit 11 Pixeln hineinpasst. Bis 420 Pixel Höhe sind sie 54 breit und zeigen nur ihr Zeichen (Korrekturen B23).
- **Abbruch und Cmd (Korrekturen B23).** Bricht das System eine Berührung ab, endet nur, was dieser Finger tat, ohne Aktion. macOS meldet das Loslassen anderer Tasten nicht, solange Cmd gedrückt ist: Mit dem Loslassen von Cmd gilt deshalb jede Taste als losgelassen, die zuletzt gedrückte kommt mit ihrer Wiederholung zurück, eine weitere gehaltene erst mit neuem Druck. Prüfseite: `tests/browser/pages/k19-cmd.html`.
- **Handy quer (Korrekturen B15).** Bei Touch, höchstens 420 Pixeln Höhe der Spielfläche im Querformat und einer kurzen Bildschirmseite bis 500 Pixel legt `session.js` die Tafel `.glim-turn` (`data-view="turn"`) über alles. Die Partie läuft weiter, Ansichten, Eingaben und Fokus darunter bleiben. Beim Kippen lassen Partie und Baumeister alles Gehaltene los (`calm()`). Ist eine andere App vorn, behält sie den Fokus (`inFront`), das gilt für jede Tafel aus `panel()`. Kommt Glimmertal wieder nach vorn, bekommt ihn die oberste offene Tafel (`focusTop`), ohne Tafel ein offener Abspann. Auch der nimmt ihn nur, wenn Glimmertal vorn liegt. Kam darunter die Pause dazu, liegt er nach dem Zurückdrehen auf ihr. Unter der Tafel gilt `blocked()`: Die Hinweise beim Spielen zählen nicht weiter, Morgenkarte, Figuren-Editor und Abspann warten. Der Abspann darf sonst schon unter der Schlussblende einer Szene beginnen (`player.closing()`) und schließt dabei ein offenes Spielmenü. Dafür nennt `covered()` nur die Tafeln über allem, also „Bitte hochkant“ und „Das Bild ist weg“: Unter ihnen öffnet er sich nicht, und ein offener bleibt auf seiner Seite stehen. „Trotzdem weiter“ gilt, bis Glimmertal neu geöffnet wird.
- **Hilfe im Baumeister (Korrekturen B22).** „?“ (`data-act="help"`) setzt `data-open` an `.glim-ed-help`. Leer ist die Vorgabe: sichtbar nur ohne Touch und ab 980 Pixeln Breite. Der Text richtet sich danach, ob Touch-Flächen da sind.
- **Foto.** `photo` nimmt das nächste Bild ohne HUD (`renderer.capture`) und speichert es über `savePhoto`. Ausgelöst wird es mit P oder im Spielmenü mit „Foto aufnehmen“ (B12). Die Fotos-App von fableOS öffnet die Datei.

- **Taste oder Fläche im Text (Korrekturen B17).** Kein Text nennt eine Taste fest. `touchOn(el)` aus `ui/hud.js` sagt, ob die Spielfläche gerade Touch-Flächen zeigt, `controlText(act, touch)` liefert „Taste T“ oder „Fläche „Faden““. Beide lesen `KEYS` und `faceName(act)` aus `ui/input.js`. Neue Auslöser bekommen dort Taste und Namen.
- **Texte zur Bedienung (B4).** `ui/controls.js` hält sie alle, je für Tastatur und Touch: `TEACH` und `TEACH_END` (Hinweise beim ersten Spielen), `NEWS` (Hinweise zu Neuem: `thread`, `ghost`, `gift`) und `ROWS` (Seite „Steuerung“). Ein neuer Auslöser braucht eine Zeile in `ROWS`, die Unit-Prüfung `k10.test.mjs` gleicht mit `KEYS` ab. Einen neuen Anlass trägt man in `NEWS` ein und meldet ihn in `play.js` mit `teacher.news(id, name)`. Er kommt je Gerät einmal, zwölf Sekunden lang, und wartet, solange etwas den Kasten verdeckt. Was die Spielerin selbst getan hat, meldet `teacher.did(id)`. Das HUD zeigt den Hinweis mit `setTeach({ id, text, done } oder null)`, `**…**` wird fett.
- **Seite „Steuerung“ (B4).** `session.showControls()` öffnet sie über Partie, Startmenü und Lobby, im Baumeister nicht. Solange sie offen ist, gilt `blocked()` der Partie wie beim Spielmenü. Eine Szene, der Abspann und jeder Zustandswechsel schließen sie.
- **Speicher je Gerät.** `glimmer.hilfe` = `{ v: 1, step, seen: [], off }`: step 0 bis 5 der laufende Hinweis, 6 der Schluss, 7 fertig. `glimmer.figur.<worldId>`: Die Frage nach der eigenen Figur ist beantwortet. Mit `off: true` zeigt das Spiel weder Hinweise noch den Editor. So laufen alle Tore, `openContext(…, { hints: true })` schaltet beides ein.
- **Figur beim ersten Betreten (B10).** Hat noch niemand gewählt (`look` fehlt oder gleicht `defaultLook(slot)`), merkt `play.js` den Editor beim ersten `setRunning(true)` einer Geschichtswelt vor. Er öffnet mit `mountAvatar({ first: true })`, sobald keine Fläche offen ist und keine Szene läuft oder ansteht. Schließt ihn eine Pause oder Szene, kommt er danach wieder. Die Hinweise beginnen erst nach ihm.

### 9.11 · Aufgaben der Integration (1I)

- `ui/start.js`: `mountStart(root, { onOpen, onJoin, onBuild, stage, worlds, onNew(name), onWorld(worldId), onAsk(worldId), onRemove(worldId, seen), onExport(worldId), onImport(text, name, lastModified) }) → dispose` mit `dispose.setWorlds(list)`, `dispose.ask(worldId)`, `dispose.setKeep(platform)` und `dispose.notice(text, kind)`. `worlds = [{ worldId, name, savedAt, shared }…]`, `null` heißt „lädt noch“. Ohne `worlds` verhält sich das Menü wie in Phase 0. Kennungen stehen im Kopf der Datei.
- **Löschfrage** (Korrektur S12). Der Text folgt `shared` und `sharedBefore`: einzige Kopie, älterer Stand auf dem anderen Gerät oder auf beiden. In den ersten beiden Fällen steht vor „Löschen“ der Knopf „Erst als Datei sichern“ (`onExport`), die Frage bleibt offen.
- **Dauerhafter Speicher** (Korrektur S2). „Anlegen“, „Beitreten“ und das Laden aus einer Datei rufen `askPersist()`: erst `navigator.storage.persisted()`, bei Nein `persist()`, höchstens einmal je Sitzung. Sagt der Browser Nein, gibt es Welten und läuft fableOS in Safari oder auf dem iPad/iPhone (`sys.pwa.platform()`: `ios`, `safari`, `firefox`, `other`) nicht als installierte App, zeigt das Startmenü mit `setKeep` den Weg auf den Home-Bildschirm. „Später“ gilt sieben Tage (`appStore('glimmer')`, Schlüssel `keepLater`).
- `session.js`: Weltliste im Startmenü (neue Welt mit Namen, öffnen, löschen, Datei-Export und -Import), Speicher aus 9.2 anstelle des flüchtigen, Journal bei jedem Delta, Schnappschuss bei Pause und Verlassen, „Gemeinsam sichern“ im Spielmenü, Wahl bei auseinandergelaufenen Ständen, Figuren-Editor im Spielmenü.
- `play.js`: Uhr, Himmel, Punktlichter, Gesten, Inventar, Vorschlagsart, Foto, Aussehen und gehaltener Block der anderen Figur.
- `content/catalog.js`: Laternen im Startmaterial, Probestollen als zweiter Ort (seit 02.12.2026 enthalten). `versions.js`: Protokoll 2, Ausbaustufe.
- `catalog/spiele.js`: `parts` und Fassung je Lieferung.
- 1B: Anschluss von `save/backup.js` an Export und Einspielen in `assets/js/os/apps/settings.js`.
- Prüftore: Lichtprobe, Abnahme über zwei Tage mit vertauschten Rollen, Systemsicherung (Spielplan Abschnitt 7).

**Ergänzungen aus 1I** (geliefert am 02.12.2026):

- **Weltliste.** `worlds[i].sharedBefore: true` heißt: Die Welt war gemeinsam gesichert und wurde danach auf diesem Gerät weitergespielt. Die Zeile trägt `data-where` mit `both`, `later` oder `local` und den Text „auf beiden Geräten gesichert“, „gemeinsam gesichert, danach hier weitergespielt“ oder „nur auf diesem Gerät“.
- **Einstellungen.** `assets/js/os/apps/settings.js` nennt im Dialog vor dem Einspielen, was aus der Sicherung kommt und was auf dem Gerät ersetzt oder gelöscht wird, und weist auf die Ausnahme hin: Fehlt der Glimmertal-Abschnitt, bleibt der Bestand erhalten. Hinweise zur Sicherung bleiben 12 Sekunden stehen. Technische Einzelheiten eines Fehlers (Code, Feld, Grund, Welt oder Ort) gehen in die Konsole mit dem Präfix `[Sicherung]`. Der Export weist auf ein nicht ladbares Modul nur hin, wenn Glimmertal installiert ist.
- **Welt aus Datei (Korrektur S6).** Gibt es die Welt hier schon, zeigt die Sitzung beide Stände und bietet Kopie und Ersetzen an, beides behält die Figur dieses Geräts. Hat eine Welt hier noch keine Figur (`store.actorId()` ist `null`), fragt `openWorld` danach (`data-act="figure-1"` und `"figure-2"`, in Prüfungen `answerFigure` aus `tests/lib.mjs`).
- **Prüfungen.** `browser/1i-licht.mjs` (mit den Hilfen in `1i-licht-mess.mjs`), `browser/1i-abnahme.mjs` und `browser/1i-sicherung.mjs` (Mustersicherungen unter `tests/fixtures/backups/`). Alle Browserprüfungen starten Chromium mit echten lokalen Adressen für WebRTC (`tests/README.md`, „Gelerntes“).
- **Offen aus den Prüftoren.** Der Dialog der Einstellungen warnt nicht eigens, wenn das Gerät einen neueren Stand hält als die Sicherung. Ein zweites Tab desselben Profils kann eingespielte fableOS-Daten überschreiben (fableOS, nicht Glimmertal). Bei hartem Schließen gehen bis zu 30 Sekunden Uhrzeit verloren. `resync()` verwirft einen offenen Bauwunsch.

### 9.12 · fableOS-Sicherung (1B)

```text
save/backup.js   BACKUP_VERSION = 1 · BackupError { code, message, field?, reason?, worldId?, placeId? }
                 exportProfileBackup({ db? } = {})          → Promise<Section>
                 checkProfileBackup(section)                → Promise<{ worlds: [{ worldId, name, rev, hash, actorId }…], drafts: [placeId…] }>
                 restoreProfileBackup(section, { db? } = {}) → Promise<{ worlds: Anzahl, drafts: Anzahl }>
Section          { app: 'glimmer', version: 1, db: 2, date, worlds: […], snapshots: […], events: […], drafts: […] }
                 Die vier Listen tragen die Datensätze der gleichnamigen Speicher aus 9.2 unverändert. Alles ist JSON-fähig.
BackupError.code not_section · too_new · bad_world · bad_history · bad_actor · bad_place · conflict · unavailable · write
```

- **Lesen.** Ein einziger lesender Vorgang über `worlds`, `snapshots`, `events` und `drafts`. Ohne übergebenes `db` öffnet und schließt `backup.js` die Datenbank selbst. So laufen Sicherung und Einspielen bei geschlossenem Spielfenster und im frischen Profil. Gibt es die Datenbank noch nicht, liefert der Export einen leeren Abschnitt und legt nichts an, sofern der Browser `indexedDB.databases()` kennt.
- **Prüfen vor dem Schreiben.** `checkProfileBackup` prüft, ohne zu schreiben: Kennung und Fassung des Abschnitts (`version` und `db` höchstens die eigenen, sonst `too_new`), je Welt den Datensatz, den vollständigen Stand am Kopf und am gemeinsam bestätigten Kopf, den Fingerabdruck jedes vollständigen Stands (`hashState`), das lückenlose Journal von `from` bis `rev` samt dem Stand, der daraus entsteht (`applyDeltas`), jeden Stand mit `validateWorld`, die Figurenzuordnung (`actorId` ist `null` oder eine Figur der Welt) und jeden Entwurf mit `validatePlace`. Der erste Fehler bricht ab und nennt Welt oder Ort, Feld und Grund.
- **Ersetzen.** `restoreProfileBackup` prüft zuerst und ersetzt dann den ganzen Glimmertal-Bestand in einer schreibenden Transaktion über alle vier Speicher. Es löst erst nach deren Abschluss auf. Scheitert etwas, bleibt der bisherige Bestand unverändert ladbar. `stamp` jeder eingespielten Welt liegt über dem bisherigen Wert derselben Welt. Ein offenes Spielfenster erhält dadurch beim nächsten Schreiben `conflict` (9.2) und überschreibt nichts. Ein leerer Abschnitt leert den Bestand.
- **Anschluss (I).** `assets/js/os/apps/settings.js` legt den Abschnitt unter `appData.glimmer` in die fableOS-Sicherung und spielt ihn beim Einspielen vor dem Neustart ein. Fehlt der Abschnitt in einer älteren Sicherung, bleibt der Glimmertal-Bestand bestehen und die Einstellungen weisen darauf hin. Ist der Abschnitt beschädigt, bricht das Einspielen vor jeder Änderung ab.

**Ergänzungen aus 1B** (geliefert):

- **Kein IndexedDB.** `exportProfileBackup` wirft dann `unavailable` und liefert keinen leeren Abschnitt. Die Einstellungen lassen den Abschnitt weg und weisen darauf hin.
- **Codes.** `conflict`: ein anderes Fenster hält die Datenbank in einer anderen Fassung offen oder hebt sie gerade an. `too_new` gilt auch für eine Datenbank im Browser, die neuer ist als die App. `bad_place` gilt für Entwürfe (`placeId`) und für Orte in einem Weltstand (`worldId`).
- **Prüfergebnis.** `worlds[i].hash` ist der Fingerabdruck an `rev`, so wie `library.open` den Stand lädt, nicht der Kopf.
- **Strenge.** Unbekannte Felder in Abschnitt, Weltdatensatz, Stand, Journaleintrag und Entwurf werden abgelehnt. Journaleinträge vor `from` bleiben erlaubt, Einträge hinter `rev` nicht. `field` nennt die Stelle im Abschnitt (`worlds[1].head`, `snapshots[3].state.blockEdits[0].blockId`), `reason` eine feste Kennung, `message` ist ein ganzer Satz für die Nutzerin.
- **Der Export schreibt nie.** Eine Datenbank älterer Fassung liest er in ihrer Fassung. Ein leerer Abschnitt legt im frischen Profil keine Datenbank an.
- **Mustersicherung.** `tests/fixtures/saves/backup-v1.json` mit erwarteten Fingerabdrücken. Jede spätere Fassung muss sie laden.

## 10 · Festlegungen der Integration für 1K (Hofprobe)

Stand 02.12.2026. Diese Angaben machen Abschnitt 6 („Hofprobe“) für G, S, F, U und R eindeutig. Sie gelten ab dem Basis-Commit von 1K. Abschnitte 8 und 9 gelten weiter, soweit hier nichts anderes steht. Abweichungen nach [Punkt 5 des Auftragsplans](arbeitspakete.md). Prüfdaten: [`hofprobe-v1.json`](tests/fixtures/hofprobe-v1.json), geladen über `hofprobe()`, `probePlace()` und `hofprobeCheckpoint()` aus `tests/fixtures/index.mjs`.

### 10.1 · Basis-Commit, Dateien und Fassungen

I legt vor der Verteilung im Basis-Commit an (wie in 9 die Gesten): die drei Blöcke, `content/items.js`, `content/thread.js` und `newWorld({ …, records })`. So importieren alle Rollen von Anfang an dieselben Kennungen und Prüffunktionen.

```text
content/blocks.js [W, Basis I]   angehängt, Index 5 bis 7, alle solid, nicht transparent, nicht lichtdurchlässig, breakable: false, light 0
  block.soil       'Ackerboden'     color [112,78,52]    style 'soil'
  block.soil_sown  'Besätes Beet'   color [96,70,48]     style 'sown'
  block.seeds      'Saatgutbündel'  color [196,168,110]  style 'seeds'
  BlockDef.style   wahlfrei, Stilname für render/atlas.js. createBlocks übernimmt ihn unverändert.
content/items.js [I]    ITEMS = [{ id: 'item.seed.carrot', name: 'Möhrensaat', color: [226,146,64] }]   nur anhängen
                        itemDef(id) → Definition oder null · knownItem(blocks, id) → Block außer Luft oder Eintrag aus ITEMS
content/thread.js [I]   THREAD_RANGE = 16 (Auge bis Zielpunkt) · THREAD_SLACK = 1 · THREAD_GLOW = 2.5 · SIGHT_SLACK = 0.5
                        THREAD_LIGHT = { radius: 6, strength: 1 }
                        threadActive(record, pos) → boolean         Fußpunkt pos höchstens THREAD_SLACK von record.pos
                        litCells(target) → [[x,y,z]…]               Zellen, deren Mitte höchstens THREAD_GLOW vom Zielpunkt liegt, nach y, z, x
                        lightsCell(record, pos, cell) → boolean     threadActive und cell in litCells(record.target)
                        lightersOf(records, actors, cell) → [actorId…]   sortiert: Figuren, deren aktiver Faden die Zelle beleuchtet
state.js [I]            newWorld({ …, records })                    zusätzliche Sammlungen der neuen Welt, unverändert übernommen
```

- **Neue Dateien je Rolle.** S: `sim/thread.js`. F: `sim/farm.js`, `content/farm.js`. G: `content/chapters/fadenprobe.js`, `sim/story.js`. U und R arbeiten in ihren bestehenden Dateien. I trägt `sim/thread.js [S]`, `content/items.js [I]` und `content/thread.js [I]` in den Baum aus Abschnitt 1 ein.
- **Fassungen.** `VERSIONS.protocol` steigt auf 3, `SUPPORTED.protocol` ist nur 3. Ein Gerät ohne die neuen Blöcke würde Deltas und Stände der Hofprobe erst tief im Abgleich mit `unknown_block` verwerfen, die Fassung im `hello` zeigt stattdessen den Update-Hinweis aus 8.7. Weltformat und Generator bleiben 1, `app` wird 0.5, `STAGE.id` wird `'1K'`.

### 10.2 · Datensätze

```text
records.ability[abilityId] = { from: chapterId }                    'thread', 'farm'; in 1K schreibt nur die Sitzung beim Anlegen
records.thread[actorId]    = { target: [x,y,z], pos: [x,y,z], tick }       S: thread.hold, thread.release
records.field['x,y,z']     = { pos: [x,y,z], tilled: tick, crop?: { id, sown: tick, by: actorId } }      F: farm.till, farm.sow
records.story[chapterId]   = { step: stepId, done: [stepId…] }      G über withChapter, angelegt von der Sitzung
records.inventory[actorId].items['item.seed.carrot']                 F: seed.take gibt, farm.sow nimmt
```

- **Codec.** `validateWorld` verlangt für Sammlungen außer `inventory` und `world.info` nur die allgemeine Form, die neuen Datensätze bestehen. Blockänderungen und Orte prüft es gegen die Blocktabelle der Sitzung, die die neuen Blöcke enthält. `save/codec.js` bleibt unverändert, P hat in 1K nichts zu tun. Eine ältere App lehnt eine Hofprobe-Welt beim Import mit `unknown_block` ab.
- **Rollen ohne Datensatz.** Wer einen aktiven Faden hält, ist die Lichthalterin, die andere holt. Es gibt keine feste Zuordnung, beide Rollen sind in jedem Schritt frei wählbar und tauschbar.

### 10.3 · Aktionen und Regeln

Jede Regel prüft in der genannten Reihenfolge und liefert genau die genannte Gruppe in einer Revision. Ablehnungsgründe hängt S an `REASONS` an: `locked`, `no_sight`, `not_lit`, `own_thread`, `not_tillable`, `not_soil`.

```text
thread.hold { target: [x,y,z] Gleitkomma }   [S, sim/thread.js]
  invalid · locked (kein records.ability.thread) · out_of_reach (Auge bis target > THREAD_RANGE)
  · no_sight (Abstand d > SIGHT_SLACK und ctx.physics.raycast(ctx.world, Auge, Richtung, d − SIGHT_SLACK) trifft)
  → records thread[actorId] = { target, pos: Fußpunkt, tick: Uhr }, flush: true. Ein eigener Faden wird ersetzt.
thread.release {}                            [S]  → entfernt thread[actorId]; ohne Faden angenommen ohne Änderung
seed.take { pos }                            [F, sim/farm.js]
  invalid · out_of_bounds, out_of_reach (checkTarget) · nothing_there (Block ist keine Quelle aus SEED_SOURCES)
  · not_lit (lightersOf leer) · own_thread (lightersOf enthält nur die eigene Figur)
  → blocks [{ pos, 'block.air' }]; records inventory der Nehmenden und der ersten anderen Figur aus lightersOf, je + each,
    über give und toBar, nach Figuren-ID sortiert
farm.till { pos }                            [F]
  invalid · locked (kein records.ability.farm) · checkTarget · not_tillable (kein block.grass oder Zelle darüber nicht Luft)
  → blocks [{ pos, 'block.soil' }]; records field[pos] = { pos, tilled: Uhr }
farm.sow { pos, itemId }                     [F]
  invalid (itemId ist keine Saat aus CROPS) · locked · checkTarget · not_soil (kein block.soil oder kein field-Datensatz)
  · no_material
  → blocks [{ pos, 'block.soil_sown' }]; records field[pos] mit crop = { id, sown: Uhr, by }, inventory der Säenden
content/farm.js [F]  CROPS = [{ id: 'crop.carrot', name: 'Möhre', seed: 'item.seed.carrot' }] · cropOfSeed(itemId) → crop oder null
                     SEED_SOURCES = { 'block.seeds': { itemId: 'item.seed.carrot', each: 3 } }
sim/thread.js [S]    threadRules = { 'thread.hold', 'thread.release' }
sim/farm.js [F]      farmRules = { 'seed.take', 'farm.till', 'farm.sow' }
```

- **Beleuchtet** heißt: `lightsCell` ist wahr. Der Faden hat keine Laufzeit. Er wirkt, solange die Halterin höchstens `THREAD_SLACK` vom gespeicherten Fußpunkt steht, Blick und Kamera sind frei. Weiter weg ist er für alle Geräte ohne Aktion erloschen, der Datensatz bleibt bis `thread.release` oder zum nächsten `thread.hold`. Die Sichtlinie prüft nur `thread.hold`, ein später gesetzter Block unterbricht ihn nicht.
- **Pause, Trennung, Laden.** Nichts davon ändert den Faden: die Uhr steht, der Datensatz bleibt, nach Wiederverbinden, Gastgeberwechsel oder Neustart gilt er weiter, solange die Halterin am Platz steht. `flush: true` sorgt dafür, dass `pos` im Datensatz und `actors[id].pos` derselben Revision übereinstimmen.
- **Genau einmal.** Nach `seed.take` ist das Bündel Luft, ein zweiter Griff ergibt `nothing_there`. Die drei neuen Blöcke sind nicht abbaubar (`block.remove` → `not_breakable`), das Bündel landet nie als Block im Inventar. Saat lässt sich nicht setzen (`block.set` → `no_material`) und nicht ablegen.
- **Gemeinsam säen.** Keine Aktion verlangt zwei Figuren gleichzeitig. Das Bündel teilt sich: Nehmende und Halterin erhalten je drei Samen. Der Schritt „säen“ braucht sechs besäte Felder, also säen beide. So braucht es keine Übergabe-Aktion und keinen Zeitabgleich zweier Eingaben.
- **Registrierung.** S nimmt `threadRules` in `baseRules` auf und ändert dafür nur `sim/actions.js`. F exportiert `farmRules` und importiert Hilfen aus `sim/actions.js`, `sim/inventory.js` und `content/thread.js`. Die Integration setzt in `play.js` zusammen: `withChapter({ ...baseRules, ...farmRules }, fadenprobe)`. Keine Datei hat zwei Eigentümer.
- **S außerdem.** `inventory.bar` akzeptiert jede Kennung mit `knownItem(blocks, id)`. `physics` enthält ab 1K `raycast` aus `world/collision.js`, die Sitzung übergibt ihn. Fehlt er, wirft `thread.hold` wie eine fehlerhafte Regel (8.4). Bestehende Prüfungen 0b-s und 1s bleiben grün.

### 10.4 · Schrittfolge (G)

```text
content/chapters/fadenprobe.js [G]   default: Chapter (tief eingefroren) · HOFPROBE_ORIGIN = [-10, 13, 1]
Chapter = { id: 'fadenprobe', format: 1, name: 'Hofprobe', world, steps: [Step…] }
world   = { name: 'Hofprobe', seed: 20261203, places: [{ origin: HOFPROBE_ORIGIN, place: PlaceV1 'hofprobe' }],
            startItems: { 'block.plank': 48, 'block.stone': 24, 'block.grass': 12, 'block.lantern': 4 }, abilities: ['thread', 'farm'] }
Step    = { id, title, text: { both, light?, fetch? }, when: Cond oder null, next: stepId oder null, mark?: { placeId, anchorId } }
Cond    = { op: 'threadOn', blockId }                          ein aktiver Faden beleuchtet eine Zelle mit diesem Block
        | { op: 'hasItem', itemId, min = 1, who: 'any' | 'both' }
        | { op: 'count', collection, has?, min }               so viele Datensätze, wahlweise nur mit gesetztem Feld has
sim/story.js [G]  STORY_OPS = ['threadOn', 'hasItem', 'count']
                  validateChapter(chapter, { blocks }) → chapter       ChapterError { field, reason }: IDs, Folgen, Operationen, Verweise
                  withChapter(rules, chapter) → rules
                  chapterView(chapter, { records, actors }, actorId) → View oder null
View    = { chapterId, chapterName, id, index (ab 1), count, title, text, role: 'light' | 'fetch' | null, final }
```

| id | Titel | `when` | `mark` |
| --- | --- | --- | --- |
| `faden` | Fadenlicht halten | `threadOn block.seeds` | `hofprobe/saatgut` |
| `holen` | Saatgut holen | `hasItem item.seed.carrot, who: 'both'` | `hofprobe/saatgut` |
| `beet` | Beet vorbereiten | `count field, min 6` | `hofprobe/beet` |
| `saeen` | Säen | `count field, has 'crop', min 6` | `hofprobe/beet` |
| `frei` | Freies Bauen | `null` (Ende) | keins |

- **Ort `hofprobe`.** Größe `[23,8,12]`, Palette `[block.air, block.seeds]`, eine Zelle: das Bündel bei Welt `[4,13,12]` an der Westwand der Nische. Anker, alle `path`: `saatgut` `[5,13,12]`, `licht` `[12,13,11]` im Westgang, `beet` `[-10,20,1]` auf dem Beet von Weidenhang. Das Beet sind dessen 30 Grasfelder x −12…−8, y 19, z −1…4. Die Nische hat ohne Faden Himmels- und lokales Licht 0. Vom Anker `licht` reicht die Sichtlinie auf die Ostseite des Bündels (7,7 Blöcke).
- **Texte.** Deutsch, je höchstens 120 Zeichen, ohne Tastennamen. `light` und `fetch` gibt es für `faden` und `holen`. `both` steht in jedem Schritt und gilt, wenn kein Faden aktiv ist (für `holen`: „Das Licht ist erloschen …“).
- **withChapter.** Ist `records.story[chapter.id]` nicht vorhanden oder steht es auf einem Schritt mit `when: null`, reicht es Regeln unverändert durch, ebenso jede Ablehnung. Nach einer angenommenen Gruppe bildet es die Sicht danach: Datensätze der Gruppe ersetzen die bestehenden, ihre Blöcke überlagern `ctx.world.getBlock`, Figuren aus `ctx.state.actors`. Es prüft den aktuellen Schritt, rückt bei Erfolg zu `next` vor und wiederholt das, bis ein Schritt nicht erfüllt oder das Ende erreicht ist. Bei einer Änderung hängt es `{ collection: 'story', id, value: { step, done } }` an dieselbe Gruppe, `flush` bleibt erhalten. Ein Schritt fällt nie zurück.
- **chapterView.** `role` ist `'light'`, wenn die eigene Figur einen aktiven Faden hat, `'fetch'`, wenn die andere einen hat, sonst `null`. `text` ist `text[role]`, ersatzweise `text.both`. `final` ist wahr bei `when: null`. Ohne Datensatz in `story`: `null`.
- **Teilmenge.** Das Format ist die Teilmenge aus Abschnitt 6: Schritte mit ID, Bedingung (`when`) und Folge (`next`). Zustimmungen (`agree`) und Folgen mit Operationen (`then`) bringt Phase 4. `validateChapter` lehnt sie in 1K mit `unsupported` ab.

### 10.5 · Bedienung (U)

```text
attachInput    zusätzliche Auslöser onAction('use' | 'thread'), an PLAY_ACTIONS angehängt, über off abschaltbar
               Tasten nach Lage: Q Benutzen, T Faden · Touch: Flächen „Benutzen“ und „Faden“ nach den Regeln aus 9.10
               dispose.setThread(on)   zeigt an der Fläche „Faden“, ob die eigene Figur hält (die Sitzung führt den Zustand)
mountHud       zusätzlich setStep(view oder null)     view aus chapterView (10.4); gleiche view zweimal ändert nichts
               Kennung [data-glim-step] mit data-step = view.id und data-role = view.role oder ''
               Neben dem Text die passende Bedienung je Gerät: role 'light' Faden, sonst Benutzen
               final: zeigt den Abschluss und blendet nach 12 s aus. Ein neuer Schritt hebt sich kurz hervor.
reasonText     Meldungen für locked, no_sight, not_lit, own_thread, not_tillable, not_soil
Leiste, Inventar  Plätze dürfen Kennungen aus ITEMS tragen (Feldname bleibt blockId): Name und Farbe aus itemDef
```

### 10.6 · Darstellung (R)

```text
renderer.draw({ camera, actors, sky, time, marks, lights })        wie 9.4, dazu
  actors[i].thread  { target: [x,y,z] } oder fehlt                  nur aktive Fäden, auch bei hidden: true
  actors[i].held    darf eine Kennung aus ITEMS sein                kleiner Beutel in itemDef(id).color
  marks  zusätzlich { pos: [x,y,z] Zelle, kind: 'lit', slot }      beleuchtetes Saatgut: goldener Schimmer um die Zelle
                    { pos: [x,y,z] Punkt, kind: 'goal' }           Ziel des Schritts: ruhiger Leuchtpunkt, durch Wände sichtbar
  lights je aktivem Faden { pos: target, ...THREAD_LIGHT }          liefert play.js
render/atlas.js    styleOf(def): def.style vor der Namensregel · neue Stile 'soil' (Furchen), 'sown' (Furchen mit Saatpunkten),
                   'seeds' (Sackleinen mit Körnern)
render/actors.js   actorParts mit actor.thread: Arm zum Ziel wie bei 'look', Lichtband von der Hand zum Ziel (Farbe des Platzes,
                   leicht wellend mit time), kleiner Glanz am Ziel · markParts für 'lit' und 'goal'
```

- Das Lichtband hat Tiefentest, verborgene Figuren (Ich-Sicht) zeichnen nur das Band. Der Faden ändert kein Blocklicht. Er beleuchtet über das Punktlicht.

### 10.7 · Integration (I)

- **Katalog.** `content/catalog.js`: `CHAPTERS = { fadenprobe }`, `chapterOf(checkpoint) → Chapter oder null` (erstes Kapitel mit Datensatz in `story`). Eine reine Prüfung ruft `validateChapter` für jedes Kapitel.
- **Sitzung.** `session.js` `openProbe()`: `newWorld` mit `seed` und `name` des Kapitels, `places: [...worldPlaces(), ...chapter.world.places]`, `startItems` des Kapitels, `startBar()`, `DEFAULT_LOOKS` und `records = { story: { fadenprobe: { step: 'faden', done: [] } }, ability: { thread, farm } }`, dann `library.create` und Lobby wie bei `createWorld`. Jeder Klick legt eine neue Welt an, bestehende öffnet die Weltliste.
- **Startmenü.** `ui/start.js`: `mountStart(…, { onProbe })`, Weg `[data-way="probe"]` „Hofprobe“ mit einem Satz Erklärung, zwischen „Neue Welt“ und „Beitreten“. Geprüft in `browser/1i-start.mjs`, Abschnitt 1b.
- **Partie.** `play.js`: Regeln wie in 10.3, `physics: { moveBody, BODY, raycast }`, `MIRRORED` um `thread`, `field`, `story`, `ability`. `off` enthält `thread` ohne `ability.thread` und `use` ohne `ability.farm`. Auslöser `thread`: eigener aktiver Faden → `thread.release`, sonst `thread.hold` auf den Blickpunkt bis `THREAD_RANGE`. Auslöser `use` nach Zielblock: `block.seeds` → `seed.take`, `block.grass` → `farm.till`, `block.soil` → `farm.sow` mit der gewählten oder ersten Saat. `place` mit einem Gegenstand ohne Block wirkt wie `use`. Je Bild: `actors[i].thread`, Punktlichter, `lit` für Zellen aus `litCells` mit `block.seeds`, `goal` über dem Anker des Schritts (Anker `[x,y,z]` → `[x + 0.5, y + 1.2, z + 0.5]`), `hud.setStep(chapterView(…))`, `dispose.setThread`. Ist das Kapitel beim Öffnen schon abgeschlossen, erhält das HUD `null`. `move.held` und die Leiste lassen Kennungen aus `ITEMS` zu.
- **Fassungen.** `versions.js` wie 10.1, `catalog/spiele.js` Fassung 0.5 und `parts` mit allen neuen Dateien. `browser/0d-n.mjs` und `unit/1n.test.mjs` auf `GLIM3-` bzw. Protokoll 3 nachziehen.

### 10.8 · Prüfdaten und Prüftore

Die Folge in `hofprobe-v1.json` gilt mit echter Welt, Kollision und Blickstrahl und setzt die Blöcke aus 10.1 voraus. Ihre Geometrie ist mit `world/chunks.js` und `raycast` nachgerechnet. Jede Rolle startet mit dem Basis-Commit und Ersatz für fehlende Nachbarn.

- **S** (`unit/1k-s.test.mjs`): Einträge bis „a hält wieder“ samt `locked`. Bis zur Integration ersetzt ein Stück `seed.take` und `farm.till`, das den in der Folge erwarteten Grund liefert. Abnahme: Ergebnisse, Revisionen und Datensätze `thread` stimmen, `flush` gleicht `pos` und `actors`, Registrierung und `REASONS` wie 10.3, 0b-s und 1s bleiben grün.
- **F** (`unit/1k-f.test.mjs`): die ganze Folge, `thread.hold` und `thread.release` ersetzt durch zwei Zeilen, die `threadRecord` schreiben bzw. entfernen. Abnahme: Blöcke, Bestände und `field` nach jedem Eintrag wie erwartet, Saat und Beet teilen jede Revision, das Bündel wirkt genau einmal.
- **G** (`unit/1k-g.test.mjs`): `withChapter` über kleine Ersatzregeln mit den Gruppen aus 10.3, `step` nach jedem Eintrag der Folge wie erwartet. Dazu `validateChapter` für `fadenprobe`, der Ort besteht `validatePlace`, und in der echten Welt aus `worldPlaces()` plus Ort reicht die Sichtlinie von `licht` zum Bündel. Abnahme: Schritte rücken in derselben Revision vor, nie zurück, `chapterView` liefert die Formen aus `views`.
- **U** (`unit/1k-u.test.mjs`, Testseite): `use` und `thread` per Taste und Touch genau einmal, `setStep` für alle `views` mit Kennungen, neue `reasonText`, Saat in Leiste und Inventar. Abnahme: wie 1U, Flächen ohne Überdeckung bei 1180 × 820 und 820 × 1180.
- **R** (`unit/1k-r.test.mjs`, Testseite): drei unterscheidbare Stile, `actorParts` mit `thread` liefert Band und Arm, `markParts` für `lit` und `goal`, die Szene aus `draw` in einem echten Fenster. Abnahme: Bündel im Dunkel nur mit Faden erkennbar, Band in beiden Kameraarten sichtbar, keine neuen GPU-Lecks.
- **I** (`browser/1k.mjs` über den Store, zwei Profile): die Hofprobe mit jeder Rolle einmal durchspielen. Beim Aufnehmen des Saatguts trennen, neu verbinden, Saat genau einmal je Figur. Rollen tauschen, Beet und Schritt nach Gastgeberwechsel und nach Neustart prüfen, Hash beider Profile gleich.

### 10.9 · Übernahme in Phase 2 und Phase 4

Phase 2 erweitert `content/farm.js` und `sim/farm.js`: weitere `CROPS`, Wachstum, Gießen und Ernte als neue Felder im selben Datensatz `field['x,y,z']`. `block.soil_sown` bleibt die Stufe nach dem Säen. Dann fällt die Prüfung auf `ability.farm` in `sim/farm.js` weg und jede Welt kann anbauen. Phase 4 schreibt mit der Prologoperation `unlockAbility` den Datensatz `ability.thread = { from: 'prolog' }` und lässt `thread.hold` unverändert. 4S erweitert `sim/thread.js` um weitere Wirkungen des Fadens. `sim/story.js` wächst zum Story-Interpreter mit `agree` und `then` auf demselben Datensatz `story[chapterId]`. Bestehende Hofprobe-Welten bleiben ohne Migration gültig.

### 10.10 · Entscheidungen der Integration

Entschieden am 02.12.2026 mit dem Basis-Commit von 1K:

- **Saatgut teilen.** Nehmende und Halterin erhalten je drei Samen. So gilt „gemeinsam säen“ ohne Übergabe-Aktion. Der Spielabend zeigt, ob das trägt.
- **Pflanze.** Möhre: `crop.carrot` und `item.seed.carrot` sind ab Auslieferung dauerhaft.
- **Anbau in regulären Welten** bleibt in 1K gesperrt (`ability.farm`), damit niemand dort unabbaubaren Ackerboden anlegt. Phase 2 hebt die Sperre auf und bringt das Zurückverwandeln.
- **Protokoll 3** mit der Zusammenführung von 1K, wie in 10.1. Die Bausteine des Basis-Commits ändern die Fassung noch nicht.
- **Baumeister-Palette** zeigt alle festen Blöcke, also auch Bündel und Ackerboden. Das bleibt in 1K so, B filtert mit 2B.
- **Hofprobe im Startmenü** legt bei jedem Klick eine neue Welt mit dem Namen „Hofprobe“ an. Eine begonnene steht in der Weltliste direkt darüber, der Knopf sagt „Kurzer Abend zu zweit, neue Welt“. Der Weg erscheint nur, wenn die Sitzung `onProbe` übergibt.
- **Musterwelt.** Nach der Abnahme legt I eine abgeschlossene Hofprobe unter `tests/fixtures/saves/` ab. Jede spätere Fassung muss sie laden. Erledigt, siehe 10.11.

### 10.11 · Ergänzungen aus den Lieferungen

Geliefert am 02.12.2026. Alles ist rückwärtsverträglich, soweit nichts anderes dasteht.

- **S.** `sim/thread.js` reicht `knownItem` weiter. `thread.release` lehnt eine nicht leere Nutzlast mit `invalid` ab. Fehlt `physics.raycast`, wirft `thread.hold` einen `TypeError`. `REASONS` hat 19 Einträge, `threadRules` steht am Ende von `baseRules`.
- **F.** `tilled` und `sown` tragen die laufende Uhr der Simulation, ohne eigenes `flush`.
- **G.** `validateChapter(chapter, { blocks, validatePlace? })`: Mit `validatePlace` prüft es auch die Orte des Kapitels. Weitere Exporte: `ChapterError`, `CHAPTER_REASONS`, `ABILITIES`, `TEXT_MAX = 120`. Die Schrittfolge muss streng linear sein. Die Sichtlinie vom Anker `licht` zur Ostseite des Bündels misst 7,65 Blöcke (oben stehen gerundet 7,7). `role` ist auch in Schritten ohne eigenen Rollentext `'light'` oder `'fetch'`, sobald ein Faden aktiv ist.
- **Katalog (I).** `chapterWorld(chapter) → { seed, name, places, startItems, records }` in `content/catalog.js` liefert die Angaben für `newWorld` einer Kapitelwelt. `session.js` nutzt sie in `openProbe({ volatile = false })`.
- **Bedienung der Schrittanzeige (I, U).** `play.js` ergänzt die Sicht um `control: 'thread' | 'use' | 'both' | null`, abgeleitet aus der Bedingung des Schritts: `threadOn` → Faden, `count` → Benutzen, `hasItem` → nach Rolle (Licht: Faden, Holen: Benutzen, ohne aktiven Faden beide), Abschluss → keine. `ui/hud.js` wertet `view.control` aus und fällt ohne das Feld auf die Rolle zurück (`stepControl(view)`). Die Anzeige trägt `data-step`, `data-role`, `data-control`, `data-final`, `data-chapter`, dazu `data-fresh` für die Hervorhebung und `data-gone` nach dem Ausblenden (`STEP_FADE = 12000`).
- **U außerdem.** `KEYS.use = 'KeyQ'`, `KEYS.thread = 'KeyT'`. Touch-Flächen `.glim-touch-btn[data-act="use"]` und `[data-act="thread"]`. Gegenstände stehen in Leiste und Inventar als runde Marken (`.is-item`).
- **R.** Ein Teil aus `actorParts` oder `markParts` kann `add: true` tragen: Es leuchtet additiv mit Tiefentest und schreibt keine Tiefe. `drawBoxes(parts, frame, { add })`, `frame.view` ist wahlfrei. Neue Exporte in `render/actors.js`: `threadParts(from, to, color, { time, eye })` und `threadStart({ eye, yaw, pitch, fovY, aspect }) → [x,y,z]`. `actorParts(actor, { …, view })`. Verborgene Figuren (Ich-Sicht und Schulterkamera dicht am Kopf, 9.4) zeichnen nur das Band, es beginnt unten rechts im Bild. `lit` nimmt `slot` an, leuchtet aber für beide Plätze golden. `render/` darf zusätzlich `../content/items.js` importieren (`unit/1r.test.mjs`).
- **Partie (I).** Die Regeln entstehen in `play.js` aus allen Kapiteln des Katalogs: `Object.values(CHAPTERS).reduce((rules, chapter) => withChapter(rules, chapter), { ...baseRules, ...farmRules })`. Prüfhaken zusätzlich: `debug.step()`, `debug.thread()`, `debug.goals()`, `debug.chapter()`, und `debug.scene()` nennt `threads` und `marks`. Hinweise ohne Aktion: „Der Faden braucht ein Ziel in Sicht, höchstens 16 Blöcke entfernt.“, „Hier ist schon gesät.“, „Hier gibt es nichts zu benutzen.“
- **Kameraabstand (I in `render/camera.js`).** Die Schulterkamera hält ihr Auge zusätzlich seitlich, nach oben und nach unten `CLEAR = 0.3` Blöcke von Wänden fern (vier kurze Strahlen nach dem Zurückrücken aus 9.4). Vorher schnitt die nahe Ebene bei flachem Winkel durch die Stollenwand. Neuer Export `CLEAR`. `browser/1k.mjs` misst den Abstand im engen Gang.
- **Zielanzeige (I in `ui/hud.js`).** `setTarget(ziel)` nimmt wahlfrei `ziel.verb` (Text) an und zeigt es statt des abgeleiteten Wortes. Ein leerer Text zeigt nur den Namen. Die Anzeige trägt `data-verb`. `play.js` setzt es für nicht abbaubare Blöcke: „Benutzen“ am Saatgutbündel und am Ackerboden, sonst leer. Vorher stand dort „Abbauen“.
- **Prüftor (I).** `browser/1k.mjs` trennt beim Aufnehmen des Saatguts zweimal: einmal gleich nach dem Senden (ob die Aktion noch ankommt, hängt vom Zeitpunkt ab, beide Ausgänge sind geprüft) und einmal vor dem Senden (das Bündel bleibt, nach dem Neuverbinden gibt es die Saat genau einmal). `HOF_BIS=<n>` beendet den Lauf nach Teil n. Während des Spielens vergleicht das Tor den laufenden Stand beider Geräte (`liveHead` und `sameLive` in `browser/1i-licht-mess.mjs`: Welt, Revision und Fingerabdruck aus `sim.readState()`). `head` nennt nur den Kopf des letzten Abgleichs oder Schnappschusses und taugt direkt nach dem Verbinden.
- **Musterwelt (I).** `tests/fixtures/saves/hofprobe-0.5.glimmertal.world` ist die abgeschlossene zweite Hofprobe aus dem Prüftor (Format 1, Protokoll 3, Datensätze `ability`, `field`, `story`, `thread` neben den bekannten). `unit/1k-i.test.mjs` lädt sie, prüft sie mit den Blöcken und Gegenständen der Fassung und vergleicht den Fingerabdruck aus `hofprobe-0.5.expect.json`. Das Journal schreibt verzögert (`flushEvery`), deshalb exportiert das Prüftor erst nach dem Verlassen der Welt.

## 11 · Festlegungen der Integration für Phase 2 (Hof)

Stand 02.12.2026. Diese Angaben machen den Hof aus Abschnitt 4 des Spielplans für S, F, FW, K, T, B, U, R und P eindeutig. Sie gelten ab dem Basis-Commit von Phase 2. Abschnitte 8 bis 10 gelten weiter, soweit hier nichts anderes steht. Abweichungen nach [Punkt 5 des Auftragsplans](arbeitspakete.md): Wer vom Vertrag abweichen muss, liefert die Abweichung mit Begründung im Bericht, rückwärtsverträglich, und ändert keine fremde Datei.

### 11.1 · Basis-Commit, Dateien und Fassungen

I legt vor der Verteilung an: die neuen Blöcke, die Zusammenstellung der Gegenstände, die Werkzeugtabelle und die Gerüste der neuen Dateien. So importieren alle Rollen von Anfang an dieselben Kennungen.

```text
content/blocks.js [W, Basis I]   angehängt ab Index 8. Ohne Angabe: solid, nicht transparent, nicht lichtdurchlässig, breakable, light 0.
  block.water      'Wasser'        nicht solid, transparent, lichtdurchlässig, nicht abbaubar · style 'water'   dauerhafte Quelle (11.4)
  block.dirt 'Erde' · block.sand 'Sand' · block.gravel 'Kies' · block.log 'Stamm' · block.cobble 'Bruchstein'
  block.brick 'Ziegel' · block.roof 'Dachziegel' · block.thatch 'Stroh' · block.hay 'Heuballen'
  block.leaves 'Laub' (transparent, lichtdurchlässig) · block.glass 'Glas' (transparent, lichtdurchlässig) · block.fence 'Zaun' (transparent)
  block.ore_copper 'Kupfererz' · block.ore_iron 'Eisenerz'
  block.bed 'Bett' · block.crate 'Versandkiste' · block.trough 'Futtertrog' · block.hive 'Bienenstock' · block.table 'Tisch'
  block.workbench 'Werkbank' · block.oven 'Ofen' (light 6) · block.stove 'Kochherd' · block.forge 'Schmiede' (light 8)
  block.loom 'Webstuhl' · block.barrel 'Fass'
  style ist der Teil der Kennung nach 'block.' (z. B. 'ore_copper'). Reihenfolge wie hier, Index 8 bis 33.
content/items.js [I]    ITEMS = [...BASE_ITEMS, ...FARM_ITEMS (content/farm.js), ...GOODS (content/recipes.js)]
  ItemDef = { id, name, color: [r,g,b], kind, sell?: Münzen, buy?: Münzen, energy?: Zahl (nur food) }
  kind    'seed' | 'crop' | 'product' | 'feed' | 'animal' | 'tool' | 'material' | 'food'
  itemDef(id), knownItem(blocks, id) wie 10.1. Kennungen sind eindeutig über alle drei Listen, jede Liste wächst nur am Ende.
content/recipes.js [K, Basis I]  TOOLS und toolOf (11.5), GOODS mit den acht Werkzeugen. K ergänzt alles Weitere.
content/farm.js [F]     FARM_ITEMS beginnt mit 'item.seed.carrot' (bestehende Kennung). F ergänzt alles Weitere.
```

- **Neue Dateien je Rolle.** FW: `sim/water.js`. K: `sim/crafting.js`, `sim/trade.js`. T: `audio/sounds.js`, `audio/music.js`. U: `ui/panels.js` (I trägt sie in den Baum aus Abschnitt 1 ein). Alle anderen arbeiten in ihren bestehenden Dateien.
- **Fassungen.** `VERSIONS.protocol` steigt mit der Zusammenführung auf 4 (neue Blöcke und Gegenstände), `SUPPORTED.protocol` ist nur 4. Weltformat und Generator bleiben 1. `app` wird 0.6, `STAGE.id` wird `'2'`. Der Inhaltsstand einer Welt steht in `records.world.info.content` (11.10).
- **Keine Zufallszahlen und keine Wanduhr in Regeln und Systemen.** Was zufällig wirken soll, kommt aus dem Weltstartwert `seed`, dem Tag und einer stabilen Kennung (z. B. `weatherOf`).

### 11.2 · Systeme, Kalender, Schlaf und Energie (S)

```text
createSimulation({ …, systems = [], water = null })                 Zusatz zu 8.4
  System = { id, run(ctx) → { blocks?, records?, clock? } oder null }
  ctx    = { world, blocks, state (laufender Stand), config, physics, water }      Regeln erhalten dasselbe ctx samt actor
  step(dt, inputs) → { tick, actors, deltas: [{ delta, chunks }…] }
  config.systemBudget = 4                                           höchstens so viele System-Revisionen je Schritt
Regel- und Systemergebnis   zusätzlich clock: tick                  stellt die Uhr in derselben Revision vor (nie zurück, sonst wirft die Simulation)
sim/clock.js [S]
  SEASONS = ['spring','summer','autumn','winter'] · SEASON_DAYS = 14 · YEAR_DAYS = 56
  calendarOf(day) → { year (ab 1), season, seasonIndex 0…3, dayOfSeason 1…14, dayOfYear 1…56 }
  dayOf(state) → Spieltag der laufenden Uhr                         „heute“ in allen Regeln und Systemen
  ENERGY_MAX = 100 · BED_FROM = 720 (12:00) · SLEEP_FROM = 1080 (18:00) · LATE_FROM = 1440 (00:00)
  energyOf(state, actorId) → { value, max }                         ohne Datensatz { value: 100, max: 100 }
  spend(state, actorId, n) → { collection: 'energy', id, value } oder null (zu wenig)
  restore(state, actorId, n) → { collection: 'energy', id, value }  höchstens bis max
  restRules = { 'rest.start', 'rest.stop' }                         in baseRules
  daySystem                                                         System 'day'
records.calendar.main      = { day }                                letzter abgerechneter Tag
records.energy[actorId]    = { value, max }
records.rest[actorId]      = { bed: [x,y,z], tick }
```

- **Systeme** laufen nur in `step`, also nur auf der Gastgeberin, nach der Bewegung und in der übergebenen Reihenfolge. Jedes System wird je Schritt höchstens einmal gefragt. Liefert es eine Gruppe, entsteht daraus eine eigene Revision mit `cause: 'sys.<id>'`. Sie trägt wie `flush: true` zuerst Uhr und Figurenstände. `step` reicht diese Revisionen in `deltas` zurück, die Sitzung sendet und sichert sie wie die einer Aktion. Ein System liefert `null`, wenn nichts fällig ist, und prüft das billig an einem Datensatz. Das Gastgerät fragt nie ein System.
- **Kalender.** Tag 1 ist der 1. Frühling im Jahr 1. `calendarOf` ist rein.
- **`rest.start { pos }`.** `invalid` · `out_of_bounds`, `out_of_reach` (`checkTarget`) · `nothing_there` (kein `block.bed`) · `too_early` (vor 12:00, H17) · `occupied` (die andere Figur ruht in diesem Bett). Schreibt `rest[actorId]` mit `flush: true`. Ruht danach auch die andere Figur, stellt dieselbe Revision die Uhr auf 06:00 des nächsten Tags (`clock`). `rest.stop {}` entfernt den Datensatz, ohne Datensatz angenommen ohne Änderung.
- **`daySystem`.** Ist `timeOf(tick).day` größer als `calendar.main.day`: eine Revision mit `calendar.main = { day: heute }`, der Energie jeder Figur und ohne `rest`-Datensätze. Wer ab Mittag schläft, bekommt dieselbe Abrechnung wie nach einem Schlaf um 22 Uhr. Energie am Morgen: 100, wer vor 00:00 im Bett lag. 90, wer danach ins Bett ging. 60, wer um 02:00 nicht im Bett lag. Höchstens 50, wessen Energie am Tagesende 0 war. Gegenstände gehen nie verloren. Fehlt `calendar.main` (ältere Welt), schreibt das System nur den heutigen Tag.
- **Energie.** Regeln, die Kraft kosten, rufen `spend` und lehnen bei `null` mit `no_energy` ab. Der Datensatz gehört in dieselbe Gruppe. Kalender- und Energiehilfen (`calendarOf`, `dayOf`, `energyOf`, `spend`, `restore` samt Konstanten) liegen schon im Basis-Commit, damit F und K dagegen bauen. S ergänzt Ruhe, Tagesabrechnung, Systeme und die Gründe. Kraft bleibt auf dem Hof großzügig, das ist entschieden (H14): Ein gemütlicher Hof mit 30 bis 45 Beeten schickt niemanden früh ins Bett. Sie zählt beim Graben im Berg und gegen Wesen.
- **Neue Ablehnungsgründe** in `REASONS`, angehängt in dieser Reihenfolge: `too_early`, `no_energy`, `no_tool`, `no_water`, `not_needed`, `not_ripe`, `wrong_season`, `not_ready`, `no_room`, `no_station`, `unknown_recipe`, `no_coins`, `not_for_sale`, `full`.
- Bestehende Prüfungen bleiben grün. `step` ohne Systeme liefert `deltas: []`.

### 11.3 · Hofleben (F)

```text
content/farm.js [F]
  CROPS[i]   = { id, name, seed, produce, kind: 'vegetable' | 'fruit' | 'grain' | 'flower' | 'herb', seasons: [season…],
                 days (Wachstumstage bis reif), regrow?: Tage bis zur nächsten Ernte, yield: Stück je Ernte }
  STAGES = 4 · stageOf(crop, days) → 0…3          3 = reif
  FARM_ITEMS = [ItemDef…]                          Saat, Ernte, Tierprodukte, Futter, Tiere
  ANIMALS    = [{ id, name, item, product, every: Tage, eats: Stück Futter je Tag, roam: Radius }]
  WEATHER = ['sun','rain','storm','snow','fog'] · weatherOf(seed, day) → Wetter         rein
  animalPose(animal, tick) → { pos: [x,y,z], yaw }                                     rein, für alle Geräte gleich
  TROUGH_MAX = 20 · TROUGH_ANIMALS = 4 · HIVE_EVERY = 4 · HIVE_FLOWERS = 3 · HIVE_RADIUS = 5
sim/farm.js [F]   farmRules (11.3) · farmSystem (System 'farm')
records.field['x,y,z']   = { pos, tilled: tick, wet?: day, crop?: { id, sown: tick, by, days: Zahl, ripe?: true, dead?: true } }
records.can[actorId]     = { water: 0…Füllmenge }
records.animal[id]       = { id, kind, home: [x,y,z], born: day, fed?: day, since: Zahl (gefütterte Tage seit der letzten Gabe), mood: 0…5, ready?: true, petted?: day }
records.trough['x,y,z']  = { pos, feed: Stück }
records.hive['x,y,z']    = { pos, since: Zahl, ready?: true }
records.farmday.main     = { day }                 letzter vom Hof abgerechneter Tag
```

**Pflanzen** (Kennungen fest, Werte legt F fest): `crop.<n>`, Saat `item.seed.<n>`, Ernte `item.crop.<n>` für
Frühling `carrot` Möhre, `lettuce` Salat, `potato` Kartoffel, `strawberry` Erdbeere (trägt erneut), `marigold` Ringelblume (Blume, auch Sommer) ·
Sommer `tomato` Tomate (trägt erneut), `corn` Mais, `wheat` Weizen (Getreide), `sunflower` Sonnenblume (Blume) ·
Herbst `pumpkin` Kürbis, `beet` Rübe, `leek` Lauch, `cabbage` Kohl ·
Winter `lambs_lettuce` Feldsalat, `kale` Grünkohl · Frühling bis Herbst `mint` Minze (Kraut, trägt erneut).
`crop.carrot` behält `seed: 'item.seed.carrot'`. Wachstum 3 bis 8 Tage, so dass jede Pflanze in ihrer Jahreszeit mindestens einmal reift.

**Tiere:** `animal.chicken` Huhn (`item.egg`, täglich), `animal.goat` Ziege (`item.milk.goat`, alle 2 Tage), `animal.cow` Kuh (`item.milk.cow`, täglich, frisst doppelt), `animal.sheep` Schaf (`item.wool`, alle 4 Tage). Bienen leben im `block.hive` und geben `item.honey`. Futter: `item.feed`. Tiere als Gegenstand: `item.animal.<art>`. Jede Saat und jedes Tier trägt `buy`, jede Ernte und jedes Tierprodukt `sell`.

```text
seed.take { pos }                     unverändert (10.3)
farm.till { pos }                     invalid · checkTarget · not_tillable (kein block.grass und kein block.dirt, oder Zelle darüber nicht Luft) · no_energy
                                      Kraft: Hacke aus toolOf(inventory, 'hoe').energy, ohne Hacke 5. Keine Freischaltung mehr nötig.
                                      → blocks block.soil, field[pos], energy
farm.till { pos, wide: true }         dieselben Prüfungen für das Ziel. Mit derselben Kraft hackt die beste Hacke `power` Felder (H11, `tillCells`):
                                      Eisen (3) eine Reihe von der Figur weg, Glimmer (9) drei mal drei mit dem Ziel in der vorderen Mitte.
                                      Felder auf gleicher Höhe ohne Gras oder Erde, ohne Luft darüber oder außerhalb der Welt fallen weg.
                                      Gesendet wird wide nur mit einer Hacke in der Hand, wenn sie mehr als ein Feld schafft
farm.sow { pos, itemId }              wie 10.3 ohne locked, dazu wrong_season (heutige Jahreszeit nicht in crop.seasons) vor no_material
                                      → crop = { id, sown, by, days: 0 }
farm.water { pos }                    invalid · checkTarget · not_soil (kein Feld) · no_tool (keine Kanne)
                                      · not_needed (Regen, oder reif, verdorrt, ausgewachsener Baum: `needsWater`, H12) · no_water (Kanne leer)
                                      · not_needed (wet ist heute) · no_energy (Kraft 1)   → field.wet = heute, can − 1, energy
can.fill { pos }                      invalid · checkTarget · no_tool · no_water (weder block.water noch ctx.water.levelAt(pos) > 0)
                                      → can.water = toolOf(inventory, 'can').power
farm.harvest { pos }                  invalid · checkTarget · not_soil (kein Feld mit Pflanze) · not_ripe · no_energy (Kraft 1)
                                      reif: Ernte ins Inventar (give, toBar). Trägt sie erneut: days = crop.days − regrow, ripe entfällt.
                                      Sonst und bei dead (ohne Ernte, ohne Kraft): Pflanze weg, Block wieder block.soil.
farm.clear { pos }                    invalid · checkTarget · not_soil (kein Feld oder Feld mit Pflanze)   → Feld weg, Block block.grass
farm.clear { pos, uproot: true }      invalid · checkTarget · not_soil (kein Feld mit Pflanze auf block.soil_sown) · not_needed (reif oder verdorrt)
                                      → Pflanze weg, Block block.soil, tilled und wet bleiben. Ein Baum gibt seinen Setzling zurück (H8).
                                      „Abbauen“ fragt vorher nach und sendet erst beim zweiten Mal binnen drei Sekunden (hof.js · clearOf, askTwice)
animal.place { pos, itemId }          invalid · checkTarget · nothing_there (kein block.trough) · no_material · no_room (schon 4 Tiere an diesem Trog)
                                      → animal['a' + (state.rev + 1)] = { id, kind, home: pos, born: heute, since: 0, mood: 3 }, inventory
animal.feed { pos }                   invalid · checkTarget · nothing_there · no_material (kein item.feed) · full (Trog voll)
                                      → trough.feed + höchstens FEED_STEP (5), so viel wie passt und vorhanden, inventory (H18)
animal.pet { id }                     invalid · nothing_there (kein Tier) · out_of_reach (Auge bis animalPose(…).pos) · not_needed (heute schon)   → mood + 1, petted
animal.collect { id }                 invalid · nothing_there · out_of_reach · not_ready   → Produkt ins Inventar (Laune 5: zwei Stück), ready entfällt, since 0
hive.collect { pos }                  invalid · checkTarget · nothing_there (kein block.hive) · not_ready   → item.honey, ready entfällt, since 0
```

- **`farmSystem`.** Ist `farmday.main.day` kleiner als `calendar.main.day`, rechnet es genau einen Tag ab (den Morgen von `d = farmday.day + 1`) und liefert eine Revision. Fehlt `farmday.main`, schreibt es nur den heutigen Tag. Für den Morgen von `d` zählt der Vortag `d − 1`:
  - **Felder.** Eine Pflanze wächst um einen Tag, wenn sie am Vortag Wasser hatte: `wet === d − 1`, Regen oder Gewitter am Vortag, oder `ctx.water.near(pos, 3)` nach `ctx.water.settle()`. Ab `days ≥ crop.days` ist sie `ripe`. Gehört die Jahreszeit von `d` nicht zu `crop.seasons`, wird sie `dead`. Der Block bleibt `block.soil_sown`.
  - **Tiere.** Liegt im Trog `home` genug Futter (und steht dort ein `block.trough`), frisst das Tier: `fed = d`, `since + 1`, bei `since ≥ every` wird es `ready`. Sonst sinkt `mood` um 1 (nie unter 0). Tiere am selben Trog fressen in der Reihenfolge ihrer Kennung. Laune sinkt nur durch Hunger. Zweimal Streicheln genügt für immer. Das ist entschieden (H13): Tiere verzeihen alles, gestreichelt wird, weil es schön ist.
  - **Bienen.** `since + 1`, wenn am Vortag kein Winter und kein Gewitter war und im Umkreis `HIVE_RADIUS` mindestens `HIVE_FLOWERS` Blumen ab Stufe 2 stehen, die an diesem Morgen noch keine `HIVES_PER_FLOWER` (3) Stöcke versorgen (H9). Die Stöcke belegen ihre Blumen in der Reihenfolge ihrer Zellschlüssel (`hivesFed`). Bei `since ≥ HIVE_EVERY`: `ready`. Ein neu gesetzter Bienenstock erhält seinen Datensatz mit der ersten Abrechnung.
- **Wetter.** `weatherOf` hängt nur von `seed` und `day` ab. Schnee gibt es nur im Winter, Regen und Gewitter nur außerhalb des Winters, je Jahreszeit mindestens zwei Regentage. Der erste Tag einer Welt ist sonnig.
- **Tiere im Bild.** `animalPose` läuft ruhig um `home` (höchstens `roam` Blöcke, auf der Höhe von `home`), `tick` ist die Uhr. Es prüft keine Blöcke: Zäune sind Gestaltung.
- **Abgebaute Einrichtung.** `block.remove` legt den Inhalt in derselben Revision ins Inventar und löscht den Datensatz (H7, `contentsOf` in `sim/building.js`): Futter des Trogs, einen Honig aus dem vollen Stock, vom Auftrag am Hofgerät das fertige Gericht oder vorher seine Zutaten. Die Truhe lehnt weiter ab. Fehlt der Trog, zieht das Tier bei der nächsten Tagesabrechnung vor dem Fressen zum nächsten Trog mit weniger als `TROUGH_ANIMALS` Tieren um, höchstens 16 Blöcke waagrecht (Luftlinie) und 4 senkrecht, bei gleichem Abstand gilt der kleinere Zellschlüssel. Gesucht wird in den Ortsvorlagen (`config.troughs`), in `world.edits()` und in `records.trough`. Ohne Trog in der Nähe hungert es und zieht um, sobald einer steht. Datensätze von Feldern, Trögen und Stöcken ohne passenden Block räumt `farmSystem` bei der Tagesabrechnung ab.

### 11.4 · Wasser (FW)

```text
sim/water.js [FW]   WATER_SOURCE = 8 · WATER_REACH = 7
createWater({ world, blocks, sources: [[x,y,z]…] }) → water
  water.levelAt(x, y, z) → 0…8             8: Quelle oder fallendes Wasser · 7…1: Auslauf auf ebenem Grund · 0: trocken
  water.near(pos, r = 3) → boolean         Wasser in einer Zelle mit |dx| ≤ r, |dz| ≤ r und |dy| ≤ 1
  water.changed(cells oder null)           Zellen, deren Block sich geändert hat; null: alles neu aus sources
  water.step(budget = 256) → { done, chunks: [[cx,cy,cz]…] }      höchstens budget Zellen, Teilstücke mit geändertem Wasser
  water.settle(max = 500000) → boolean     bis zum Ruhestand rechnen (Laden, Tagesabrechnung, Prüfungen); false: abgebrochen
  water.cells([cx,cy,cz]) → [{ pos: [x,y,z], level }…]            Wasser eines Teilstücks, sortiert nach y, z, x
  water.hash() → String                    Fingerabdruck des Ruhestands
```

- **Quellen** sind Zellen mit `block.water`. Sie stehen in Orten und Blockänderungen und sind damit dauerhaft. Die Sitzung übergibt beim Anlegen alle Quellen und meldet danach jede Blockänderung über `changed`.
- **Fließen.** Wasser steht nur in Zellen mit `block.air`. Unter einer Wasserzelle mit Luft darunter fällt es mit Stufe 8 weiter. Eine Wasserzelle der Stufe `L`, die auf einer festen Zelle oder auf einer Quelle ruht, gibt an jede waagrechte Nachbarzelle aus Luft die Stufe `L − 1` ab, wenn die mindestens 1 ist. Eine Quelle zählt als Stufe 8. Jede Zelle trägt die höchste Stufe, die sie so erreicht. Der Ruhestand ist damit eindeutig und hängt nicht von der Reihenfolge der Arbeit ab.
- **Zurückgehen.** Wird ein Graben verschlossen oder eine Quelle entfernt, bewertet `changed` die Zellen dahinter neu. Nach `settle` steht dasselbe Wasser wie nach einem frischen `createWater` mit denselben Blöcken.
- **Abgeleitet, nicht gespeichert.** Auslauf und Fall stehen in keinem Datensatz. Gastgeberin und Gast rechnen jeweils selbst, nach dem Laden entsteht alles neu. Regeln der Gastgeberin lesen Wasser nur über `ctx.water`.
- **Grenzen.** Außerhalb der Weltgrenzen fließt nichts. Teilstückgrenzen spielen für das Ergebnis keine Rolle.
- Abnahme: Graben mit Gefälle und ebenem Auslauf über eine Teilstückgrenze öffnen und verschließen, in beliebiger Arbeitsreihenfolge und Stückelung derselbe `hash`. Arbeit je `step` bleibt unter `budget`.

### 11.5 · Herstellen und Verkaufen (K)

```text
content/recipes.js [K, Basis I]
  TOOLS   = [{ id, kind: 'hoe' | 'can', tier: 'wood' | 'copper' | 'iron' | 'glimmer', energy, power }]        Basis I
            item.tool.hoe.<tier>   energy 3 · 2 · 2 · 1      power (Felder je Schlag) 1 · 1 · 3 · 9 (H11)
            item.tool.can.<tier>   energy 1                  power (Füllmenge) 10 · 20 · 40 · 80
  toolOf(inventory, kind) → bestes Werkzeug dieser Art im Inventar oder null                                Basis I
  GOODS    = [ItemDef…]              Werkzeuge ('tool'), Material ('material'), Gerichte ('food' mit energy)
  STATIONS = { [blockId]: { id, name } }     workbench, oven, stove, forge, loom, barrel
  RECIPES  = [{ id, name, station: Stations-ID oder null (von Hand), in: { [itemId]: n }, out: { [itemId]: n }, days?: n }]
  recipesAt(stationId oder null) → [Recipe…]
  CATALOG  = [itemId…]               bestellbare Waren, alle mit buy
sim/crafting.js [K]  craftRules = { 'craft.make', 'craft.start', 'craft.collect', 'food.eat' }
sim/trade.js [K]     tradeRules = { 'ship.put', 'ship.take', 'order.place', 'order.collect' } · tradeSystem (System 'trade')
records.purse.main     = { coins }              gemeinsames Geld
records.shipping.main  = { items }              liegt in der Versandkiste, wird nachts verkauft
records.order.main     = { items }              bestellt, kommt am nächsten Morgen
records.delivery.main  = { items }              angekommen, liegt in der Kiste bereit
records.ledger.main    = { day, sold: { [itemId]: n }, earned }      Abrechnung des letzten Verkaufs
records.tradeday.main  = { day }
records.station['x,y,z'] = { pos, recipeId, ready: day }
records.meal[actorId]  = { tick, day, shared?: day }
```

```text
craft.make { recipeId, pos?, count = 1 }   invalid · unknown_recipe (auch Rezepte mit days) · recipe_locked (Rezept noch nicht
                                           verdient, 16.9) · no_station (Rezept braucht eine Station: pos fehlt, checkTarget scheitert oder dort steht nicht ihr Block) · no_material
                                           → inventory (alles aus in weg, alles aus out dazu, mal count 1…20)
craft.start { pos, recipeId }              nur Rezepte mit days: invalid · unknown_recipe · recipe_locked · no_station · occupied (dort läuft schon etwas) · no_material
                                           → station[pos] = { pos, recipeId, ready: heute + days }, inventory
craft.collect { pos }                      invalid · no_station · nothing_there (kein Auftrag) · not_ready   → inventory, station[pos] entfällt
food.eat { itemId, pos? }                  invalid (kein 'food') · no_material · full (Energie ist voll, Ausnahme am Tisch in 16.5)
                                           → restore(energy), inventory, meal[actorId]. Hat die andere Figur vor höchstens 600 Schritten
                                             am selben Tisch gegessen (16.5), erhalten beide einmal am Tag 5 Energie dazu (shared).
ship.put { pos, itemId, count }            invalid · checkTarget · nothing_there (kein block.crate) · not_for_sale (kein sell) · no_material
ship.take { pos, itemId, count }           … · no_material (liegt nicht in der Kiste)
order.place { pos, itemId, count }         … · not_for_sale (nicht in CATALOG) · no_coins   → purse − buy · count, order + count
order.collect { pos }                      … · nothing_there (keine Lieferung)   → alles aus delivery ins Inventar der Figur
```

- **`tradeSystem`.** Ist `tradeday.main.day` kleiner als `calendar.main.day`: eine Revision für den Morgen. Alles aus `shipping` ist verkauft (`purse + Σ sell · n`, `ledger`), `order` wandert nach `delivery`, `tradeday` steht auf heute. So wird jeder Erlös genau einmal gutgeschrieben. Fehlt `tradeday.main`, schreibt es nur den heutigen Tag.
- **Umfang.** Mindestens 30 Rezepte, darunter 16 Gerichte (jedes aus Ernte oder Tierprodukten des Hofs, mit `energy` und `sell`), Barren aus `block.ore_copper` und `block.ore_iron` im Ofen, Werkzeuge der Stufen Kupfer und Eisen an der Schmiede, Stoff aus `item.wool` am Webstuhl, `item.feed` aus Getreide von Hand, die Stationen und Einrichtungsblöcke selbst an der Werkbank oder von Hand (die Werkbank von Hand). Glimmer-Werkzeuge stehen in `TOOLS`, ihre Rezepte verdient ihr euch in der Geschichte (16.9).
- **Kennungen der Zutaten** aus 11.1 und 11.3. Braucht K eine Kennung von F, die dort nicht steht, nimmt es eine aus der Pflichtliste.
- **Werkzeuge** wirken aus dem Inventar, sie müssen nicht in der Hand liegen. Sie nutzen sich nicht ab.

### 11.6 · Klang (T)

```text
audio/context.js [T]  createAudioGate({ make, start, visible, now, later }) → { context(), wake({ input }), hide(), stats(), dispose() }
  bindAudioGate(gate, el) → abmelden()     Eingaben, Sichtbarkeit und Rückkehr der Seite · isHeld(ctx) · openContext()
audio/tones.js [T]    createTones({ createWorker, timeout }) → { ask(job, rank, done), cancel(ticket), stats(), dispose() }
  tone-worker.js rechnet, tone-render.js verteilt { art: 'note' | 'sound' | 'voice', … } auf renderNote, renderSound und renderVoice
audio/weather.js [T]  createWeatherSound({ play }) → { step({ weather, time, sky, quiet }), stats() } · roofOf(sky)
audio/sounds.js [T]   SOUNDS = [name…]
  createSounds({ context?, tones? }) → { resume(), play(name, { pos?, gain? }), setListener(pos, yaw), setVolume(0…1), stats(), dispose() }
  soundOf(cause) → name oder null          Klang zu delta.cause, z. B. 'farm.till'
audio/music.js [T]
  createMusic({ context?, tones? }) → { resume(), setScene({ place, season, weather, night }), setVolume(0…1), duck(0…1), hush(an), stats(), dispose() }
  stats() → { running, played: { [name]: n }, voices, ready, direct }  bzw.  { running, scene, voices, waiting, late, bytes }
```

- Alles entsteht aus Code (Oszillatoren, Rauschen, Hüllkurven), es gibt keine Klangdateien. Der Audiokontext entsteht erst mit `resume()` nach einer Nutzereingabe. Ohne Kontext, vor `resume()` und bei Lautstärke 0 zählt `stats()` weiter, es entsteht kein Ton.
- **Ein Kontext.** `audio/context.js` besitzt den einen Kontext für Klänge, Musik und Stimmen. Nur die erste Eingabe legt ihn an. Hält der Browser ihn an (`suspended`, auf iOS `interrupted`), setzt ihn jede Eingabe sofort fort, Rückkehr zur Seite und Zustandswechsel höchstens einmal je Sekunde. Ein abgelehntes Fortsetzen bleibt ohne Meldung. Ist die Seite unsichtbar, steht der Kontext. Solange er steht, legt `sounds.play` keine Stimme an, sonst klänge bei der Rückkehr alles auf einmal.
- **Pause.** `play.setRunning(false)` blendet die Musik mit `music.hush(true)` aus und beendet `rain` und `water`, `setRunning(true)` holt beides zurück. `setRunning(false, { keep: true })` (gemeinsames Sichern) lässt den Ton laufen. `hush` und `duck` wirken unabhängig voneinander. Klänge der Bedienung bleiben hörbar.
- **Worker.** Ein Worker rechnet für Musik, Klänge und Stimmen. Er entsteht mit dem ersten Auftrag nach der ersten Eingabe. Bei ihm liegt immer nur ein Auftrag, der Rest wartet nach Vorrang: gesprochener Satz, erste Phrase eines neuen Stücks und folgender Satz, nächste Phrase, Vorrat der Klänge. Startet er nicht oder antwortet er nicht, rechnet der Hauptfaden höchstens einen Auftrag je `setTimeout`-Scheibe. Ohne `tones`, mit `timers: false` und im `OfflineAudioContext` entsteht jeder Ton sofort (Prüfungen).
- **Musik wartet nie.** `setScene` bestellt die erste Phrase. Das alte Stück spielt weiter, die Überblendung beginnt mit dem letzten Ton der Bestellung, spätestens nach 4 s (`waiting`). Danach ist immer die nächste Phrase vorab bestellt. Fehlt ein Ton zu seiner Zeit, entfällt er (`late`). Flächen entstehen mit 24 kHz. Musikpuffer belegen höchstens 32 MB (`bytes`), der am längsten ungenutzte weicht, Töne der laufenden und der nächsten Phrase bleiben.
- **Klänge** rechnet der Worker nach der ersten Eingabe alle vor (`ready`). Wird einer vorher gebraucht, entsteht er sofort im Hauptfaden (`direct`).
- **Wetter.** `audio/weather.js` hört dasselbe Wetter zur selben Zeit wie das Bild, auch in Szenen. Alle 20 Bilder liest `play.js` das Himmelslicht am Kopf. Bei 15 klingt der Regen voll, darunter mit `(sky / 15)² × 0,6`. Zu jedem Blitz kommt nach 0,6 bis 2,5 s genau ein `thunder`. In der Pause schweigt beides.
- **Mindestumfang** `SOUNDS`: `block.set`, `block.remove`, `farm.till`, `farm.sow`, `farm.water`, `farm.harvest`, `can.fill`, `animal.chicken`, `animal.goat`, `animal.cow`, `animal.sheep`, `animal.feed`, `hive.collect`, `craft.make`, `food.eat`, `ship.put`, `coins`, `rest`, `morning`, `thread.hold`, `thread.release`, `gesture`, `reject`, `ui.tap`, `step`, `rain`, `water`. `soundOf` kennt jede Aktionsart aus 8 bis 11.
- **Ort.** `pos` und die Hörposition bestimmen Lautstärke und Seite, weiter als 24 Blöcke ist ein Klang still. `rain` und `water` sind Dauerklänge: `play(name, { gain })` stellt ihre Stärke, 0 beendet sie.
- **Musik.** Ruhige, erzeugte Stücke für den Hof, je Jahreszeit eine eigene Färbung, nachts leiser und spärlicher, bei Regen zurückhaltend. Übergänge blenden.
- Prüfungen laufen stumm: Sie lesen `stats()`. Höchstens 16 Stimmen gleichzeitig.

### 11.7 · Hofbauplan und Baumeister (B)

- **Hof Weidenhang, Fassung 2.** Dieselbe Orts-ID, derselbe Ursprung `[-16,19,-16]`, Größe höchstens `[48,24,48]`. Hofhaus, Hofweg, Beet, Startplätze und alles, worauf die Prüfungen der Phasen 0 und 1 und der Hofprobe stehen, bleibt Zelle für Zelle, wo es ist: `browser/1i-licht.mjs`, `1i-abnahme.mjs`, `1k.mjs` und die Sichtlinie der Hofprobe bleiben grün. Der Stollen am Ende des Hofwegs gehört I und bleibt unberührt.
- **Neu:** zwei Betten im Hofhaus, Versandkiste am Hofweg, Werkbank, Kochherd und Tisch, ein Stall mit Trog und Zaun, ein Bach aus `block.water` mit festem Bett (er führt nicht durch den Stollen und nicht über Beet und Hofweg), daran eine Stelle, an der sich ein Graben zum Beet öffnen lässt, ein kleiner Steinbruch mit `block.ore_copper`, Bäume aus Stamm und Laub. Anker zusätzlich: `bed.1`, `bed.2`, `crate`, `trough`, `brook` (begehbare Stelle am Bach), alle Art `path`.
- **Ältere Welten** tragen ihren Hof im Spielstand. `content/places/weidenhang.js` exportiert dafür `HOF_PATCHES = [{ id: 'hof-2', cells: [{ pos: [x,y,z] Welt, from: blockId, to: blockId }…] }]`: der Bach und sein Bett als Änderungen gegenüber Fassung 1. P wendet sie nur dort an, wo noch `from` steht (11.10).
- **Baumeister.** Flächenauswahl (Quader aus zwei Ecken), Versetzen der Auswahl samt ihrer Anker, rücknehmbar in einem Schritt. Die Palette zeigt keine Blöcke, die im Spiel nicht setzbar sind (`block.soil`, `block.soil_sown`, `block.seeds`). `block.water` bleibt in der Palette.
- Abnahme: eine Testwelt aus Fassung 1 bewahren, eine neue mit dem vollständigen Hof anlegen. Haus samt Ankern versetzen, im Koop laden.

### 11.8 · Bedienung (U)

```text
mountHud       zusätzlich setEnergy({ value, max } oder null) · setCoins(n oder null)
               setDate({ season, dayOfSeason, year, weather } oder null)       neben der Uhr, mit Namen und Zeichen
               setHint({ text, control: 'use' | 'break' | 'place', note? } oder null) kurzer Hinweis am Fadenkreuz: was die Taste jetzt tut
                                                                               Ab 600 px Breite weicht er den Touch-Flächen aus (dodgeFaces), am Handy hochkant der Zeile der Gabe (fitHint).
               showSummary({ day, date, weather, earned, sold: [{ itemId, n }…], energy, note?, notes? }) → schließt sich selbst oder auf Eingabe
               summaryOpen() → boolean                                         Die Karte nimmt jede Taste an sich, eine neu gedrückte schließt sie (in den ersten 600 ms nur der Knopf).
                                                                               play.js gibt vorher die Maus frei. Ist etwas offen (Szene, Menü, Tafel), kommt sie erst danach.
               closeSummary()                                                  schließt sie, closeTop() der Partie ruft das zuerst
               setRest({ self, other, name, told } oder null)                  Ruhe-Anzeige: „Gute Nacht“, wer schon liegt, Aufstehen
ui/panels.js [U]
  mountPanels(root, { blocks, onAct(kind, payload), onClose }) → { openCraft(data), openCrate(data), update(data), close(), isOpen(), dispose }
    openCraft({ station: { id, name, pos } oder null, recipes: [Recipe…], inventory, job?: { recipeId, ready, today } })
    openCrate({ pos, inventory, shipping, delivery, order, catalog: [itemId…], coins })
    onAct      'craft.make' { recipeId, pos?, count } · 'craft.start' · 'craft.collect' · 'ship.put' · 'ship.take' · 'order.place' · 'order.collect'
mountInventory zusätzlich onUse(itemId): „Essen“ bei Gerichten. Gegenstände nach Art gruppiert, mit Menge.
reasonText     Meldungen für alle Gründe aus 11.2
setSlots       je Platz wahlfrei fill (0…1) und fillText: Balken unten im Platz, bei 0 gestrichelter Rand; fillText ersetzt vorgelesen die Anzahl (H21)
ui/item-info.js [U, rein]
  itemInfo(itemId, { day, records, stalls, actorId }) → { text, state, use }     immer mit allen drei Feldern, '' oder null, wenn es nichts zu sagen gibt
    text       Saat: Jahreszeit und Dauer · Gericht: Energie und Stärke · Tier: freie Plätze · Kanne: Größe
    state      Saat: 'ok' | 'late' | 'off' · Tier: 'full' · sonst null. late und off stehen abgeblendet unter „Wächst gerade nicht“, full rot
    use        „Zutat für Brot, Kuchen und 3 weitere · Verkauf: 12 Münzen“, gerechnet aus RECIPES und sell
    day        Spieltag, für den der Satz gilt (Versandkiste: morgen) · stalls = freeStalls(records, Tröge)
  infoLine(itemId, stand) → text und use in einer Zeile (Inventar). Laden, Versandkiste und Kochfenster zeigen nur text.
  oreText(blockId) → „Dafür braucht ihr eine Eisenspitzhacke.“ für Erz, das eine braucht, sonst ''
  recipeNewsText([recipeId…]) → „Neues Rezept: Apfelkuchen“ · „Neue Rezepte: … und …“ · ''
  searchHit(suche, [name…]) → boolean · seasonSpan(seasons, im?) · SEASON_NAME
```

- **Ein Satz je Ding** (Korrekturen H3, H15, B14, H21). Was ein Gegenstand kann, steht nur in `ui/item-info.js`. Wer eine neue Angabe braucht, ergänzt sie dort aus vorhandenen Tabellen, keinen Text je Gegenstand. Die Datei kennt weder DOM noch Partie und darf nichts aus `ui/hud.js` einführen (Kreis).
- **Laden** (Korrektur B18). Tippen auf eine Ware wählt sie, der feste Kasten unten zeigt Text, Mengenwahl und den Knopf `data-act="trade"`. Er sendet eine einzige Aktion mit `count`. Mengenwahl: `stepper(count, max)` und `stepTo(act, count, max)` aus `ui/panels.js`.
- **Lange Listen** (Korrektur B14). Ab zwölf Einträgen steht über der Liste das Feld „Suchen“ (`searchField` aus `ui/hud.js`), an der Werkbank dazu „Herstellbar“ (`data-act="ready"`). Hat das Feld den Fokus, gibt `onKey` für alles außer Esc und Tab `false` zurück. `say(text)` zeigt in Tafel und Inventar eine Meldung bis zur nächsten Betätigung, denn die Statuszeile des HUD liegt dahinter.

- **Flächen.** Jede Fläche trägt `[data-glim-ui][data-view]`, Bedienelemente `data-act` und die Kennung des Gegenstands oder Rezepts als `data-item` bzw. `data-recipe`. Nicht Herstellbares ist erkennbar gesperrt und sagt, was fehlt. `update(data)` übernimmt den bestätigten Stand, ohne die Auswahl zu verlieren. Esc und „Fertig“ schließen.
- **Anzeige.** Energie als Balken mit Zahl, unter 20 deutlich. Münzen, Datum („3. Frühling, Jahr 1“) und Wetter stehen bei der Uhr. Alle neuen Anzeigen tragen eigene Kennungen `data-glim-energy`, `-coins`, `-date`, `-hint`, `-summary`, `-rest` mit den Werten als `data-`Attributen.
- **Touch.** „Benutzen“ ist immer da. Alle Flächen der Tafeln mindestens 44 × 44 CSS-Pixel, bedienbar bei 1180 × 820 und 820 × 1180 und bei 390 × 844.
- `off` in `attachInput` bleibt. Q tut je nach Ziel das Passende, die Sitzung entscheidet (11.11). Ohne Ziel bleibt Q still (B9). „Von Hand herstellen“ öffnet der Auslöser `craft` (C) oder der Knopf im Kopf des Inventars (`mountInventory`: `onCraft()`).

### 11.9 · Darstellung (R)

```text
renderer.draw({ camera, actors, sky, time, marks, lights, props, weather, season })       Zusatz zu 9.4 und 10.6
  props   = [{ kind: 'field', pos: Zelle des Felds, wet }                             jedes Feld, gegossen dunkler
             | { kind: 'crop', pos: Zelle des Felds, id: cropId, stage: 0…3, dead }  Pflanze auf dem Feld
             | { kind: 'animal', id: 'animal.…', pos: [x,y,z], yaw, mood, ready }
             | { kind: 'job', pos: Zelle der Station, ready }                        Fass in Arbeit oder fertig
             | { kind: 'feed', pos: Trog, level: 1…3 }…]                             Stroh auf dem Trog, leer zeigt er nur Holz (H18)
  weather = { kind: 'sun' | 'rain' | 'storm' | 'snow' | 'fog', strength: 0…1 }
  season  = 'spring' | 'summer' | 'autumn' | 'winter'
  actors[i].heart   Sekunden seit dem gemeinsamen Essen: Herz über dem Kopf, HEART_TIME lang (H22)
  actors[i].rest    { bed: [x,y,z] } oder fehlt        liegende Figur auf dem Bett
  actors[i].held    Werkzeuge ('tool') als kleines Werkzeug in der Hand
renderer.setWater([cx,cy,cz], cells oder null)        Wasserflächen eines Teilstücks aus water.cells (11.4), null entfernt sie
render/atlas.js    ein Stil je neuem Block (Stilname = Kennung ohne 'block.')
render/mesh.js     block.water erzeugt keine Flächen: alles Wasser kommt über setWater
```

- **Pflanzen** stehen auf dem Feld und sind je Art und Stufe unterscheidbar: Keim, Jungpflanze, groß, reif mit sichtbarer Frucht oder Blüte. Gegossene Felder sind dunkler, tote Pflanzen grau und geknickt. Unbekannte Arten erhalten eine neutrale Pflanze.
- **Tiere** als freundliche Blockfiguren je Art, mit Laufbewegung aus der Ortsänderung, Kopfnicken im Stand und einem Zeichen bei `ready`.
- **Wasser** durchscheinend, mit leichter Bewegung, die Höhe der Fläche folgt der Stufe, fallendes Wasser als Wand. Figuren und Gelände dahinter bleiben sichtbar.
- **Wetter und Jahreszeit.** Regen und Schnee als Teilchen um die Kamera, nur unter freiem Himmel, Nebel über die Dunstfarbe, Gewitter mit gelegentlichem Aufhellen. Gras und Laub färben sich je Jahreszeit, im Winter liegt Schnee auf Gras. Das Licht aus `sky` bleibt maßgeblich.
- **Maß.** 200 Pflanzen, 12 Tiere und 600 Wasserzellen im Bild ohne spürbaren Einbruch gegenüber 1K (Messwerte im Bericht), keine neuen GPU-Lecks, Kontextverlust wie bisher.

### 11.10 · Speicher und Inhaltsstand (P)

```text
save/migrations.js [P]   CONTENT = 2
  contentOf(state) → Zahl                          records.world.info.content, ohne Angabe 1
  upgradeContent(state, { patches, kit, getBlock }) → Delta oder null        rein und deterministisch, null: nichts zu tun
    patches  = HOF_PATCHES (11.7) · kit = WORLD.kit aus content/catalog.js (11.11)
    getBlock = (x, y, z) → blockId               Block der Welt dieses Stands, von der Sitzung übergeben
records.world.info = { name, content?: Zahl }
```

- **Inhaltsstand 2.** `upgradeContent` liefert für einen Stand mit `content < 2` genau eine Änderung (`prevRev: rev`, `rev: rev + 1`, `cause: 'content.2'`): Ausstattung je Figur und gemeinsame Ausstattung aus `kit` ins Inventar (mit `toBar`), `purse` mit `kit.coins`, `energy` je Figur, `calendar`, `farmday` und `tradeday` auf den heutigen Tag (`timeOf(clock.tick).day`), die Zellen aus `patches`, an denen `getBlock` noch `from` liefert, und `info.content = 2`. `applyDelta` aus `state.js` bildet daraus den neuen Stand. Zwei Geräte, die denselben Stand getrennt heben, erhalten denselben Fingerabdruck. `save/migrations.js` darf dafür reine Module aus `sim/` und `content/` lesen.
- **Anschluss.** `library.open` und der Import liefern den Stand wie gespeichert. Die Sitzung hebt ihn vor dem Eröffnen und schreibt die Änderung ins Journal wie jede andere (11.11). Der Abgleich aus 9.9 behandelt die Revision wie jede andere.
- **Prüfen.** `validateWorld` nimmt `info.content` an (ganze Zahl von 1 bis `CONTENT`, größer: `too_new`). Inventare dürfen alle Kennungen aus `knownItem` tragen.
- **Musterwelten.** Die Welt aus 1P, die Sicherung aus 1B und die abgeschlossene Hofprobe aus 1K laden und heben sich mit erwartetem Fingerabdruck. P legt eine Musterwelt mit Inhaltsstand 2 ab.

### 11.11 · Integration (I)

- **Katalog.** `WORLD.kit = { each: { [itemId]: n }, shared: { [itemId]: n }, coins }`: je Figur Holzhacke, Holzkanne und sechs Möhrensaat, gemeinsam (im Inventar der Figur auf Platz 1) zwei Betten, Versandkiste, Werkbank und Futtertrog, 100 Münzen. Neue Welten beginnen mit Hof Fassung 2 und Inhaltsstand 2: Betten, Kiste und Werkbank stehen schon, das Inventar bekommt nur `each`, dazu `purse`, `energy`, `calendar`, `farmday` und `tradeday`. Auch eine neue Hofprobe beginnt so.
- **Partie.** `play.js` setzt zusammen: Regeln `{ ...baseRules, ...farmRules, ...craftRules, ...tradeRules }` mit den Kapiteln, Systeme `[daySystem, farmSystem, tradeSystem]`, je Gerät ein `createWater`. Es sendet und sichert `step().deltas`, meldet Blockänderungen an `water.changed`, ruft je Bild `water.step` und reicht geänderte Teilstücke an `renderer.setWater`.
- **Vorrang des Beets (Korrekturen H20).** `play.js` ruft `handUse(view)` aus `hof.js`. Mit Saat, Kanne, Hacke, Dünger oder Futter in der Hand geht das Beet oder der Trog im Blick dem Tier oder Glimmerwesen davor vor. Hat das Tier etwas zu geben, bleibt es beim Einsammeln. `useOf` allein kennt keine Glimmerwesen. Ein wildes Glimmerwesen im Blick sperrt nichts: „Nimm eine Glimmerbeere in die Hand.“ kommt nur, wenn „Benutzen“ sonst nichts täte (H16).
- **Am Bett (Korrekturen H17)** heißt der Hinweis vor `SLEEP_FROM` „Bis morgen ausruhen“ und nennt mit `ahead`, was heute noch ansteht: das Fest (`festivalAhead` aus `sim/village.js`), sonst einen Prologschritt mit der Bedingung `evening` (G6).
- **Benutzen (Q)** nach Ziel, in dieser Reihenfolge: Tier im Blick (`ready`: `animal.collect`, sonst `animal.pet`) · Wasser im Blickstrahl innerhalb der Reichweite: `can.fill` · `block.bed`: `rest.start` · `block.crate`: Kistentafel · Station: Herstelltafel · `block.trough`: mit Tier in der Hand `animal.place`, sonst `animal.feed` · `block.hive`: `hive.collect` · `block.seeds`: `seed.take` · `block.grass`, `block.dirt`: `farm.till` · `block.soil`: mit Saat in der Hand `farm.sow` · `block.soil_sown`: reif oder tot `farm.harvest`, sonst `farm.water` · Gericht in der Hand ohne Ziel: `food.eat`. Abbauen auf `block.soil`: `farm.clear`. `hud.setHint` nennt vorab, was Q tun wird.
- **Anzeige und Klang.** HUD aus `energy`, `purse`, `calendar` und `weatherOf`. Morgens `showSummary` aus `ledger`. Jede bestätigte Revision mit `soundOf(cause)` spielt genau einen Klang je Gerät am Ort der Figur, Ablehnungen der eigenen Aktion `reject`. Lautstärke für Klang und Musik im Spielmenü, gemerkt je Gerät.
- **Ruhe.** Mit `rest[actorId]` hält die Sitzung die eigene Figur an, jede Bewegung sendet `rest.stop`.
- **Fassungen.** Wie 11.1, `catalog/spiele.js` Fassung 0.6 und `parts` mit allen neuen Dateien.
- **Hofprobe.** Hacken braucht keine Freischaltung mehr. Teil 8 von `browser/1k.mjs` (gewöhnliche Welt lehnt `farm.till` ab) passt die Integration an: Dort bleibt nur der Faden gesperrt.

### 11.12 · Prüftore

Jede Rolle startet mit dem Basis-Commit und Ersatz für fehlende Nachbarn. Eigene Prüfungen: `unit/2<rolle>.test.mjs`, für U und R dazu `browser/2<rolle>.mjs` mit eigener Seite. Alle bisherigen Prüfungen bleiben grün.

- **S:** Systeme (Reihenfolge, Budget, `deltas`, Gast ohne Systeme), `clock` in Ergebnissen, Kalender, Ruhe beider Figuren beendet den Tag in einer Revision, Energie am Morgen in allen vier Fällen.
- **F:** ein festes Testjahr über 56 Tage mit Ersatz für Systeme, Wasser und Werkzeuge: jede Pflanze reift in ihrer Jahreszeit, stirbt beim Wechsel, Regen gießt, Tiere geben nach Futter, Bienen nach Blumen, vier Saisonwechsel.
- **FW:** Abnahme aus 11.4, dazu Messwerte für einen 60 Zellen langen Graben.
- **K:** jedes Rezept herstellbar aus dem, was der Hof hergibt, Ernte verarbeiten und verkaufen, Erlös genau einmal, gleichzeitiger Kauf belastet das Geld nur nach Erfolg.
- **T:** jeder Name aus `SOUNDS` spielt stumm und zählt, Stimmenbegrenzung, Musik wechselt die Szene, kein Kontext vor `resume()`.
- **B:** 11.7, dazu `validatePlace` für Fassung 2 und die Prüfungen, die auf festen Koordinaten des Hofs stehen.
- **U:** Tafeln und Anzeigen mit Maus, Tastatur und Touch in drei Fenstergrößen, jede Aktion genau einmal.
- **R:** alle Stile unterscheidbar, Pflanzenstufen, Tiere, Wasser, Wetter im echten Fenster, Messwerte aus 11.9.
- **P:** 11.10 mit allen Musterwelten.
- **I** über den Store mit zwei Profilen: `browser/2i-wasser.mjs` (Wasserprobe des Spielplans: Graben am Bach öffnen, gleiches Ende auf beiden Geräten, verschließen, Neustart mit Gastgeberwechsel) und `browser/2i-hof.mjs` (ein gerafftes Spieljahr: säen, gießen, ernten, Tiere, kochen, verkaufen und bestellen, schlafen, Saisonwechsel, Unterbrechung, Gastgeberwechsel, gleicher Fingerabdruck), dazu `unit/2i-jahr.test.mjs` mit den echten Regeln aller Rollen.

### 11.13 · Entscheidungen der Integration

Entschieden am 02.12.2026 mit dem Basis-Commit von Phase 2. Die Rückmeldung der Spielerinnen zur Hofprobe steht noch aus (Spielplan 1K). Sie kann diese Punkte ändern.

- **Wasser ist abgeleitet.** Nur Quellen sind Blöcke. Auslauf und Fall rechnet jedes Gerät selbst (Abschnitt 6).
- **Tageswechsel als System.** Wachstum, Tiere und Verkauf rechnet die Gastgeberin am Morgen in je einer Revision ab. Nichts davon hängt an einer Aktion der Spielerinnen.
- **Werkzeuge wirken aus dem Inventar** und sparen Kraft. Hacken geht auch von Hand, damit die Hofprobe und ältere Welten ohne Werkzeug spielbar bleiben.
- **Inventar ohne Platzgrenze.** Eine Truhe bringt Phase 3 als Einrichtung, nicht als Notwendigkeit.
- **Tiere kommen per Bestellung** über die Versandkiste, solange es Lindhain nicht gibt. Phase 3 verlegt den Kauf in die Läden.
- **Tiere laufen nur im Bild.** Ihr Ort ist eine reine Funktion der Uhr, es gibt keine Wegsuche und keinen Abgleich.
- **Erze und Stufen.** Kupfer liegt im Steinbruch des Hofs, Eisen folgt mit dem Kammgebirge. Die Tabellen kennen alle vier Stufen.
- **Ältere Welten** behalten ihren Hof und erhalten Bach, Ausstattung und Münzen über den Inhaltsstand 2.

### 11.14 · Stand nach der Zusammenführung (2I)

Festgehalten am 02.12.2026 beim Anschluss aller neun Lieferungen. Wo dieser Abschnitt von 11.1 bis 11.11 abweicht, gilt er.

**Heben älterer Welten (zu 11.10, 11.11)**

- Die Sitzung hebt nicht vor dem Eröffnen. Seit k21 rechnet sie die Umstellung vorher zur Probe (`save/lift.js`, Abschnitt 18.2) und gibt der Partie der Gastgeberin genau dieses Delta: `play.lift(delta)` spielt es als erste Revision ein (`cause: 'sys.content'`), vor jeder Nachricht und jedem Schritt. Das frühere System `content` in `play.js` gibt es nicht mehr. So läuft sie durch Journal, Abgleich und Gastgerät wie jede andere, und ein Gastgerät hebt nie selbst.
- Neue Welten beginnen über `worldStart()` aus `content/catalog.js` mit Inhaltsstand 2: nur `kit.each` je Figur, dazu `purse`, `energy`, `calendar`, `farmday` und `tradeday`. `kit.shared` (zwei Betten, Versandkiste, Werkbank, Futtertrog) bekommen nur gehobene Welten, weil ihr gespeicherter Hof Fassung 1 bleibt.
- `HOF_PATCHES` trägt nur den Bach samt Ufern (105 Zellen). Die neuen Anker von Fassung 2 (`bed.1`, `bed.2`, `crate`, `trough`, `brook`) bekommt eine gehobene Welt nicht. Nichts im Spiel liest sie bisher.

**Benutzen (zu 11.11)**

- Die Auswahl steht in `hof.js` (`useOf`, `clearOf`, `hintOf`), rein und mit `unit/2i-hof.test.mjs` gegen die Regeln aller Rollen geprüft. `play.js` fragt sie je Bild für den Hinweis und beim Tastendruck.
- `useOf` liefert `{ kind, payload, verb, what? }`, `{ panel: 'crate' | 'craft', pos, … }`, `{ none: true }` (hier gibt es heute nichts mehr zu tun, zum Beispiel ein schon gestreicheltes Tier: kein Hinweis, die Taste tut nichts) oder `null`.
- `hint` in einem Use ersetzt den Satz aus Verb und Ziel und steht ohne Taste da. `{ none: true, hint }` tut nichts und sagt, was hilft: Mit einem Tier in der Hand (H15) wird nie gehackt, gesät oder gegossen, der Hinweis führt zum Trog. `{ kind: 'farm.water', hint }` heißt „Kanne leer“ (H21), die Taste fragt trotzdem die Regel.
- Freie Plätze für Tiere: `freeStalls(records, tröge)` (`content/farm.js`), die Tröge der Welt liefert `troughsOf({ world, sites, records })` mit `sites = troughSites(places)` (`sim/farm.js`). `play.js` merkt sie sich, bis sich Blöcke oder Tröge ändern.
- Ohne Ziel öffnet die Taste „Benutzen“ das Herstellen von Hand (`recipesAt(null)`). „Setzen“ mit einem Gegenstand in der Hand benutzt ihn am Ziel, öffnet aber nie die Tafel.
- Wer im Bett liegt, handelt nicht. Jede Bewegung sendet `rest.stop`, der Knopf „Aufstehen“ auch.
- Der Hinweis nennt „Hacken“ nur mit Saat oder Werkzeug in der Hand, sonst stünde er über jedem Stück Wiese.
- Wasserquellen sind Blöcke und lassen sich anvisieren: Q an einer Quelle oder an fließendem Wasser im Blickstrahl füllt die Kanne.

**Sitzung**

- **Frühe Nachrichten.** Verlässliche Nachrichten, die während des Abgleichs eintreffen, hält `session.js` zurück und spielt sie nach `ready()` in ihrer Reihenfolge ein. Sonst ginge die erste Revision der Gastgeberin (das Heben) auf dem Gastgerät verloren.
- **Neu geladenes Gegenüber.** `play.resync()` setzt die Zähler für Bewegung und Stände des Gegenübers zurück. Ohne das bliebe die Figur eines neu geladenen Gastgeräts so lange stehen, wie die vorige Sitzung gedauert hat (Korrektur an 0.5, Bericht `berichte/0e/2026-12-02-22`).
- **Lautstärke.** Das Spielmenü bietet für Klang und Musik die Stufen aus, leise, mittel und laut (0, 0.25, 0.5, 0.8). `play.audio({ sound, music })` merkt sie je Gerät unter `glimmer.audio`. Vorgabe: Klang 0.8, Musik 0.5.

**Klang (zu 11.6, 11.11)**

- Klang und Musik teilen sich einen `AudioContext`, den `audio/context.js` mit der ersten Eingabe anlegt.
- Eine Revision spielt höchstens einen Klang: `soundOfDelta(delta, kind)`. `sys.trade` bleibt stumm, die Münzen klingen mit der Morgenkarte, wenn es einen Erlös gab. Eine abgelehnte Aktion klingt nur bei der Handelnden (`reject`).
- Schritte, Regen und das Rauschen von Wasser in der Nähe kommen aus dem Bild, nicht aus Revisionen.

**Spielfläche und Bild (zu 11.9)**

- `stage.draw` reicht `props`, `weather`, `season` und `skyOpen(x, y, z)` (freier Himmel über der Zelle, aus `world.skyTop`) an den Renderer. Regen und Schnee fallen nur dort.
- `stage.setWater(pos, cells)` merkt sich das Wasser je Teilstück, zeigt es nur an Teilstücken in Sicht und reicht es nach jedem neu eingereichten Teilstück wieder ein.
- `block.water` zeichnet der Renderer nicht mehr als Block. Im Baumeister rechnet keine Simulation: `createStage({ stillWater: true })` liest dort die Wasserzellen der Welt selbst und zeigt jede als volles, stehendes Wasser.
- Tiere laufen im Bild durch Blöcke, ihr Ort ist eine reine Funktion der Uhr (11.13). Als Werkzeug in der Hand zeigt das Bild nur Hacke und Kanne.

**Inhalte**

- **Preise.** Beim Zusammenführen von F und K sind vier Werte aus `content/recipes.js` an die Erntepreise angeglichen, damit Verarbeiten nie weniger bringt als die Zutaten: Stoff 170, Tomatensuppe 80 Münzen und 26 Kraft, Kartoffelpuffer 22, Rübeneintopf 34, Sauerkraut 36 Kraft.
- **Hof Fassung 2** (B): Ort 48 × 24 × 48, 1271 Zellen, zehn Anker. Das Wasser des Bachs liegt auf y 19, sein Bett ist der Stein des Plateaus. Die Versandkiste steht bei (-4, 20, -5).
- **Baumeister.** Zusätzliches Werkzeug „Bis oben“ (H) für die Flächenauswahl. Das Werkzeug „Ersetzen“ aus 8.9 bleibt offen.
- **Bienen.** `farmSystem` findet Bienenstöcke nur in den Änderungen der Spielerinnen (`world.edits()`). Ein Stock, den ein Ort mitbringt, gäbe keinen Honig. Hof Fassung 2 enthält keinen.

### 11.15 · Befunde aus der lokalen Abnahme von Phase 2

- Der Steinbruch der neuen Hofvorlage enthält zehn frei liegende Kupfererzblöcke. Fünf Barren reichen für einen Kochherd, ein Fass und eine Kupferhacke. Bereits gespeicherte Ortsvorlagen bestimmen ihre Blöcke weiterhin selbst.
- Bei Regen und Gewitter zeigt die Partie auch frisch gehackte Felder nass. Die Gießregel meldet `not_needed` und schont Kraft und Kannenfüllung. Die Tagesabrechnung nutzt weiterhin das Wetter des Vortags für das Pflanzenwachstum.
- Bei Aktionsrevisionen sendet die Gastgeberin das optionale Feld `delta.kind` im Live-Protokoll. So spielt auch die andere Figur beim Herstellen mit reiner Inventaränderung den passenden Klang. Das Gastgerät trennt dieses Anzeigefeld vor dem Einspielen und Journalschreiben vom Delta.
- Im Fadenkreuz erscheint „Gießen“ nur bei trockenem Boden. Bei nassem Boden bleiben Säen, Ernten und Abräumen verfügbar, sofern der Feldzustand dies zulässt.
- In Schnellleiste, Inventar, Morgenkarte und Hoftafeln zeigt `ui/item-icons.js` die Art eines Gegenstands mit einer eigenen Form. Ein Korn auf jeder Saatpackung trägt die Farbe ihrer Ernte.

## 12 · Lindhain in Phase 3

### Ort, Entwürfe und ältere Höfe

Lindhain liegt nördlich des Hofs bei Weltursprung `[-21,12,-51]`. Alle Türen, Arbeitsplätze und der Markt liegen auf Standhöhe 20. Der Baumeister lädt den ausgewählten Ort über seine ID. Seine Testwelt übernimmt beide Startplätze dieses Entwurfs. Reguläre Welten beginnen auf dem Hof. [Ortsprüfung](berichte/3b/2026-12-03-01/README.md)

Neue Welten speichern die drei mitgelieferten Orte als PlaceV1. Ältere Höfe behalten ihren ursprünglichen Zwischenstand für den Netz- und Speicherabgleich. `playablePlaces(checkpoint)` legt den Dorfplan unter ihre vorhandenen Orte, sofern die Grenzen des Tals den ganzen Ort aufnehmen. Die Blockänderungen beider Spielerinnen werden zuletzt eingespielt. Mitgelieferte Bienenstöcke, darunter Anselms Stock, folgen denselben Blüten- und Wetterregeln wie selbst gebaute. [Integrationsprüfungen](tests/unit/3i.test.mjs)

### Tageswege und gemeinsame Entscheidungen

`createVillage({ world, places })` bestimmt die begehbaren Verbindungen von `door.<personId>` über `work.<personId>` zum `market` aus dem tatsächlichen Bauplan. `peopleAt(tick)` und `personAt(id, tick)` liefern zeitabhängige Weltpositionen. Nur fürs Bild nehmen beide als letztes Argument den Bruchteil `part` des laufenden Schritts (Korrektur D6), Regeln rechnen mit dem ganzen Schritt. Beide Geräte leiten sie aus denselben Blockdaten und derselben Spieluhr ab. Bei Änderungen an einem begehbaren Standort werden die gespeicherten Wege neu berechnet. Fabius besucht das Dorf am 3., 8. und 12. Tag jeder Jahreszeit. Das Fest der jeweiligen Saison findet am 12. Tag zwischen 11 und 17 Uhr statt. [Bewohnerprüfung](tests/unit/3d.test.mjs)

Die Gastgeberin wertet Gespräche, Geschenke, Aufträge, Festteilnahme und Handel als reguläre Aktionen aus. `villageReputation`, `villageDaily` und `villageQuest` sind nach Person indiziert. `villageTalk` hält die letzte Antwort pro Spielerfigur, `villageFestival` die letzte gemeinsame Teilnahme nach Festkennung. Beide dürfen denselben Auftrag bearbeiten. Jede Person hat zwei Lieblingsgeschenke, `gift` und `alsoLikes` (Korrektur H4), `giftOf(person, itemId)` findet das passende. Ruf bringt je Person ein Gespräch und ein Geschenk in der Woche (Tage 1 bis 7 und 8 bis 14 jeder Jahreszeit, Korrektur G23): 1 und 2. `talkDay` und `giftDay` genügen dafür. Reden geht weiter jeden Tag. Beim Fest bringt der erste Beitrag im Jahr bei allen Gästen einen Ruf. [Koop-Prüfung](berichte/3i-dorf/README.md)

Im Spiel öffnet „Benutzen“ die Tafel der Person im Fadenkreuz. Der Strahl endet am nächsten Block. Die Tafel zeigt Gespräch, Geschenk und Auftrag sowie das Sortiment für die neun Personen mit einem Laden. `shop.buy` und `shop.sell` übernehmen Person, Warenkennung und Menge. Die Gastgeberin bestimmt Preis, Freischaltung, Reichweite, Kassen- und Inventarstand. Neue Tiere werden im Dorf gekauft. Frühere Bestellungen werden noch ausgeliefert. Die App verwendet Store-Version 0.7 mit Protokoll 5, Weltformat 1 und dem bestehenden Hof-Inhaltsstand 2. [Handelsvertrag und Nachweis](berichte/3k/uebergabe.md)

Am Festtag bleiben die Mitte des Marktplatzes und ein Ring von einer Zelle für den Zugang frei. Die zwölf Gäste beziehen erreichbare Standplätze mit einer freien Zelle Abstand. In engeren Baumeister-Entwürfen dürfen die Gäste zusammenrücken. Eine Figur ohne erreichbaren Festplatz wartet an ihrem Ausgangspunkt. [Marktplatz im Koop](berichte/3i-fest/2026-12-03-05/BERICHT.md)

**Gespräche (Korrekturen G8).** Alle Sätze stehen in `content/people/lines.js`: Gruß, Alltag, Jahreszeit, Regen und Schnee, je Kapitel einer, die Zeit nach dem Finale, dazu bei fünf Personen die Sätze zu ihrem Kapitel. Beim Ansprechen zeigt die Tafel den Gruß, am Fest die Festbeschreibung. „Reden“ bringt je Person einen Satz am Tag. Beide Figuren hören ihn, jede einmal, danach lehnt `village.talk` mit `not_needed` ab und der Knopf heißt „Heute schon geredet“ (`villageConversation(…).talkOpen`). Die Auswahl trifft `talkOf` in dieser Reihenfolge: eigener Kapitelschritt der Person (`before`, `home`), Fest, Dank für den Auftrag oder die Nebengeschichte von heute, der Satz, den die andere heute schon gehört hat, das laufende eigene Kapitel (`during`, höchstens jeden zweiten Tag), das zuletzt beendete Kapitel (je Person einmal), Hedda an den zwei Tagen vor einem Fest, sonst Wetter, Jahreszeit und Alltag. Aus dem Vorrat kommt immer der Satz, der am längsten nicht zu hören war. Verlangt ein Kapitelschritt am selben Tag ein zweites Gespräch, ist „Reden“ dafür noch einmal offen, Ruf gibt es nur einmal.

| Datensatz | Inhalt |
| --- | --- |
| `villageDaily[personId]` | `{ talkDay, giftDay, n, told, line, last, during }`: Tag des letzten Gesprächs, Zähler, erzählter Geschichtsschritt, letzter Satz, wann welcher Vorratssatz zuletzt kam |
| `villageHeard[personId]` | `{ chapter, day }`: bis zu welchem beendeten Kapitel die Person sich geäußert hat |
| `villageFestival[festId]` | `{ year, day, first?, by?, sorts?, shared?, given? }`: `first` ist das Jahr des ersten Fests nach dem Finale (G19), die übrigen gehören zu den Festen zu zweit (G21) |

Alle neuen Felder dürfen fehlen. Ältere Welten brauchen keinen Schritt in `save/content-6/`.

**Der Ballon im Dorf (Korrekturen H2).** Vom Ende des Kammgebirges bis der Schritt `finale/ballon` getan ist, sprechen Hedda, Fabius und Jorin davon (`BALLOON` in `content/people/lines.js`, `balloonLine` in `sim/village.js`). Heddas Satz richtet sich nach dem Stoff, den beide zusammen haben, ab zwei Stück entfällt er. Er teilt sich den Platz mit `during`: höchstens jeden zweiten Gesprächstag, abwechselnd, der Ballon zuerst (`during.chapter` ist dann `ballon`). Heddas Auftakt geht vor.

**Beide Taschen (H2).** `village.quest.complete` und der Schritt `bring` in `village.side` nehmen über `takeShared(state, actorId, itemId, count)` zuerst aus der eigenen Tasche, den Rest aus der anderen. Reicht es zusammen nicht: `no_material`, nichts ändert sich. Die Belohnung bekommt, wer abgibt. Die Tafel liest `data.shared` und zeigt „Benötigt Holzplanke ×6 · ihr habt zusammen 5“. Geschenke kommen weiter nur aus der eigenen Tasche.

**Feste (Korrekturen G11, G19).** Jedes Fest in `FESTIVALS` trägt seine Zeiten `from` und `to`, danach richten sich Fahrpläne, Regeln und Texte. `nextFestival(day, records)` nennt das nächste Fest mit Abstand in Tagen, `villageDates(day, records)` die beiden Zeilen der Dorfseite (`data-id="fest"`, `data-id="fabius"`). `dayNotes(day, records, { village: true })` stellt zwei Tage vorher und am Festtag eine Zeile auf die Morgenkarte. Ab dem zweiten Fest nach dem Finale gelten `again.description` und `again.lines` aus `FESTIVALS_AFTER`; fehlt dort ein Satz, bleibt der aus dem ersten Jahr.

**Feste zu zweit (Korrektur G21).** `village.festival { itemId? }` legt einen Beitrag ab, ein eigenes Stück oder ohne `itemId` die Leihgabe der zuständigen Person. Was passt, wie viel es braucht, wer aushilft und welches Andenken es gibt, steht in `FEST_SHARE` (`content/people/festbeitrag.js`).

- `by[actorId]` merkt den Beitrag, beim Erntefest `sorts[actorId]` die drei Ernten. Der erste bringt allen Gästen einen Ruf, mit dem zweiten kommt der gemeinsame Moment: `shared` ist sein Schritt, `given` der Tag, an dem es das Andenken gab. Nach dem Finale kommt dann statt des Andenkens die Gabe mit dem Vermerk `fest.<jahreszeit>`.
- Der Lichterabend geht von 17 bis 22 Uhr. Dort wartet der Moment, bis `festSystem` (Gastgeberin, nach `paceSystem`) einen aktiven Faden an der großen Laterne findet (`festLight`, `litByThread`). Die Laterne steht nur im Bild, deshalb gibt `play.js` dem Faden ihren Punkt auf dem Blickstrahl.
- Damit es dabei dunkel ist, dunkelt der Himmel an diesem Tag früher, nur im Bild: `darkEarly(day)` nennt den Tag, `lanternMinute(minute)` in `render/sky.js` die Uhrzeit, deren Himmel zu sehen ist. Ab 14 Uhr dämmert es, um 17 Uhr ist Nacht, bis 2 Uhr holt die Uhr den Himmel ein. Die Musik außerhalb des Fests, Pims Drache und der Übergang in Szenen folgen diesem Himmel. Uhr, Schlafregel, Wesen und Schatten fragen nie danach.
- Kommt nur eine, zählt das Fest trotzdem. `festSystem` legt am nächsten Morgen das Andenken oder die Gabe in beide Taschen, die Morgenkarte sagt es (`festGiftNote`).
- `festShare(state, actorId, { well })` sagt Fadenkreuz und Tafel, was die Figur beitragen kann und was fehlt. Eindeutiges geht ohne Tafel. In älteren Welten ohne Brunnen (`well: false`) nennen diese Sätze, die Festbeschreibung und die Festsätze der Leute den Marktplatz (`withoutWell`).
- `festGifts(…)` stellt die Beiträge an den Brunnen und zeigt zehn Sekunden den Moment, nur im Bild. Währenddessen klatschen die Gäste, am Erntefest tanzen alle.
- Ein Vermerk ohne `by` stammt aus Fassung 1.1 und gilt als besucht.

[Reine Prüfungen](tests/unit/k32.test.mjs) · [Partie zu zweit](tests/browser/k32.mjs)

### Gemeinschaftstruhe

Heddas abgeschlossener Auftrag oder gemeinsamer Ruf 3 bei ihr schaltet `recipe.chest` für beide frei. Das Rezept verbraucht sechs Planken an der Werkbank. Eine platzierte Truhe verwendet `block.chest` am Ende der Palette. `chest.put` und `chest.take` schreiben das Inventar der handelnden Figur und das Fach in derselben Revision. `records.chest["x,y,z"]` enthält die Gegenstände genau dieser Truhe. Die letzte Entnahme entfernt den Eintrag. Direkter Abbau und bestätigte Bauvorschläge prüfen vor einer Änderung, ob das Fach leer ist. [Herstellung, Einlagerung und Rollenwechsel](berichte/3m/README.md)

### Brunnen und Festschmuck (Korrektur G15)

Der Brunnen steht drei Blöcke östlich der Platzmitte. `WELL_CELLS` und `WELL_FROM_MARKET` in `content/places/lindhain.js` beschreiben ihn: Wasser in der Mitte, acht Bruchsteine, vier Stämme, drei Dachziegel. Der Anker `lindhain/brunnen` liegt in der Wasserzelle. Neue Welten tragen ihn im Ort. In gespeicherten Dörfern leitet `scene/setting.js` ihn bei jeder Abfrage aus den Blöcken ab (Wasser und mindestens sechs Bruchsteine), er fehlt also, wo kein Brunnen steht. Alte Welten bekommen den Brunnen mit `save/content-6/g15.js` ganz oder gar nicht: Eine bebaute Zelle, ein Anker oder eine Figur auf der Fläche genügt, damit er entfällt. Szenen am Marktplatz gehen um seine Fläche herum und hängen nicht vom Anker ab, damit sie auch ohne ihn stimmen.

`content/people/festschmuck.js` hält den Schmuck je Jahreszeit (`FEST_DECOR`) und passt ihn mit `festDecor(…)` in die Welt ein. Er steht nur im Bild: Kleine Blöcke gehen als eigene Ebene an die Fläche (`stage.overlay(cells, 'fest')`, Szenen nutzen die Ebene `'szene'`), Tische, Körbe und Laternen als `props`. Er hängt den ganzen Festtag (`festivalToday`) und ruht, solange eine Szene läuft. Belegte Zellen, die Platzmitte und die Wege der Gäste (`village.festivalWays()`) bleiben frei. Nach dem Finale kommen `after` und sein Licht dazu.

Während des Festes grüßt `villageConversation` mit dem Festsatz, bis die Figur in diesem Fest mit der Person gesprochen hat. [Prüfungen](tests/unit/k26.test.mjs)

### Bauten der Bewohner (Korrektur G14)

Was die Bewohner nach einem Auftrag oder einer Nebengeschichte ankündigen, steht am nächsten Morgen in der Welt. `VILLAGE_BUILDS` in `content/people/builds.js` nennt je Bau Auslöser (`when`), Anker und Zellen. Das System `sys.village` der Gastgeberin (`createBuildSystem` in `sim/village.js`) vergleicht den Spieltag des Auslösers mit `calendar.main.day`. Es setzt höchstens einen Bau je Schritt, nur in Zellen aus Luft mit Boden darunter, und wartet, solange eine Figur dort steht oder der Ort noch fehlt. Mit den Blöcken entsteht der Vermerk `villageBuild[id] = { day, cells }`. Er entsteht einmal, auch wenn nichts Platz hatte: Abgebautes kommt nicht wieder. Welten von früher holen ihre Bauten nach dem Laden nach. Neue Bauten kommen hinten in die Tabelle, ihre `id` bleibt für immer.

Eine Zelle mit einem fünften Wert darf auch diesen Block ersetzen: Der Pavillon öffnet so den Dorfzaun. Kein Bau darf einer Szene, einem Fest oder einem Tagesweg im Weg stehen. `pruefen.mjs` spielt dafür jede Szene zusätzlich mit allen Bauten (`szenen/bauten.mjs`) und meldet verdeckte Köpfe, Figuren in Bauten und Bauten, die dicht vor der Kamera mehr als 15 % des Bilds füllen. Muss ein Bau in einer Szene fehlen, blendet sie ihn über `blocks` aus, wie `LINDEN` in S07 und S41.

Wohin Jorins Linden kommen, liest `sideChoice(records, 'jorin')` aus `sideStory.jorin.choice` (`'dorf'` oder `'hof'`). Die Wahl treffen beide im Schritt `wahl` (G22, 15.4). Ohne Wahl gilt „Dorf“: So endeten alle Geschichten vor G22. Der Schlusssatz folgt der Wahl über `doneBy`, die Szene über `when: { chosen }` und `{ unchosen }` (S39 im Dorf, S55 am Hofweg).

`landmarks(…)` liefert die Gegenstände, die nur im Bild sind: die Glocke unter dem Vordach des Rathauses, die Schrift auf der Tafel und Pims Drachen (nach seiner Geschichte, 7 bis 19 Uhr bei Sonne). Ihre Kennungen beginnen mit `dorf.`. Zeigt eine Szene einen Gegenstand derselben Art, blendet `picture().hides(kind, id)` das Gegenstück des Dorfs aus. Wer die Tafel ansieht, liest am Fadenkreuz `boardText`, mit den Namen beider Figuren in der Reihenfolge ihrer Plätze. [Prüfungen](tests/unit/k26.test.mjs)

### Wünsche, Vorhaben und Einzelstücke (Korrektur G25)

Sobald acht der zwölf ersten Aufträge erledigt sind, legt `sys.wish` (`wishSystem` in `sim/village.js`, einmal je neuem Tag vor `sys.trade`) den Datensatz an. Ab dem nächsten Morgen hängen immer zwei Wünsche aus, mit Heddas dritter Stufe drei (`friendHelps(records, 'wishes')`). `WISHES` in `content/people/wishes.js` nennt drei je Person. Ausgehängt wird nur, was heute gesät noch reif wird und wessen Saat es bei eurem Ruf gibt, nie zwei von derselben Person, und einer der offenen geht das ganze Jahr. Eine Frist gibt es nicht. Erst wenn die Jahreszeit einer Ernte vorbei ist, geht ihr Zettel ab, außer ihr habt sie schon beisammen. Wie lange er hängt, steht dabei (`until`: „Gilt, solange Sommer ist.“). Der Lohn ist das 1,25-Fache des Verkaufswerts, höchstens der Ladenpreis: Sonst wäre gekaufter Stoff eine Gewinnkette (`preise.test.mjs`). Stämme haben keinen Verkaufswert, für sie gilt Jorins Preis.

`FUNDS` nennt die vier Vorhaben der Reihe nach. Das Geld gilt dem ersten offenen, die Wünsche zählen insgesamt. Ist beides beisammen, steht der Tag in `villageFund.main.done`, der Bau am nächsten Morgen (`VILLAGE_BUILDS` mit `when: { fund }`). Mehrere Vorhaben können am selben Tag beisammen sein, dann stehen alle am nächsten Morgen. Das letzte kostet nichts und schließt zugleich mit dem Pavillon, wenn die zwanzig Wünsche schon erfüllt sind. Der Pavillon steht am Ende des Marktwegs (`PAVILION_FROM_MARKET`), hinter dem freien Streifen, auf dem die Kameras der Feste laufen. Das letzte hängt ein `block.painting` über die Rathaustür, `landmarks` legt das Bild der beiden in ihren aktuellen Farben davor (`portraet`), und am Abend beginnt S75.

Fabius' Einzelstücke sind Angebote mit `rare: true` in `SHOPS.fabius`. `rareToday(records, day)` in `sim/trade.js` wählt je Besuch das nächste unverkaufte. Verkauft wird einzeln.

| Datensatz | Inhalt |
| --- | --- |
| `villageWish.main` | `{ n, open: [{ n, id }…], done, day, last }`: laufende Nummer, Aushang, erfüllte Wünsche, letzter Morgen, je Wunsch seine letzte Nummer |
| `villageFund.main` | `{ coins, done: { [id]: Spieltag } }`: Geld fürs laufende Vorhaben, fertige Vorhaben |
| `rareSold[itemId]` | `{ day, by }`: verkauftes Einzelstück |

Aktionen: `village.wish { n }` bei Hedda oder der Person selbst, bezahlt aus beiden Taschen in die gemeinsame Kasse, und `village.fund { amount }` bei Hedda, nimmt höchstens den Rest. Ablehnungen stehen im Kopf von `sim/village.js`. Alle Datensätze dürfen fehlen, ältere Welten brauchen keinen Schritt in `save/content-6/`. [Prüfungen](tests/unit/k34.test.mjs), [Tor](tests/browser/k34.mjs)

### 3UI · Pixeloberfläche (03.12.2026)

Store-Fassung 0.7.1 verwendet Protokoll 5 und Weltformat 1. Das Startbild entsteht einmal beim Öffnen. Die Blockvorschauen in Schnellleiste, Baumeister und Inventar verwenden die Ober- und Seitenkacheln aus `render/atlas.js`. Die UI erzeugt jeden Würfel beim ersten Anzeigen des Materials und verwendet ihn anschließend wieder.

Für Tagebuch und Karte aus 4U stehen innerhalb von `.glim` die Holztafel `.glim-board` und das vertiefte Feld `.glim-inset` zur Verfügung. Bedienelemente in der Tafel bekommen dieselben Materialkanten und denselben Tastaturfokus wie das Inventar. `--lit` bezeichnet den zweifarbigen Glimmerrahmen für die Auswahl. `ui/pixels.js` liefert die Bedienzeichen. Für ein Inventarbild setzen die Ansichten `swatchStyle(def)` auf den Bildträger und verwenden `itemSvg(def)` als Inhalt. [Lokale Store-Prüfung](tests/browser/3ui.mjs)

## 13 · Bruchlandung und Altwald (03.12.2026)

Store-Fassung 0.8 verwendet Protokoll 6, Weltformat 1 und Inhaltsstand 3. `storyWorld()` liefert die Vorlage eines neuen regulären Hofs. `STORY_CHAPTERS` ordnet die Kapitel `prolog` und `altwald`. Die Hofprobe verwendet weiterhin ihre eigene Vorlage und Kapitelfassung 1.

| Gespeicherte Daten | Bedeutung |
| --- | --- |
| `story[chapterId].step`, `done` | Aktueller Schritt und abgeschlossene Schritte. `frei` beendet das jeweilige Kapitel. Erst der abgeschlossene Prolog öffnet den Altwald. |
| `story[chapterId].votes[purpose][actorId]` | Einzelne Zustimmung, gewählte Rätselantwort oder vorgeschlagene absolute Rufzelle. Die zweite übereinstimmende Wahl prüft Voraussetzungen und Reichweite erneut. |
| `story[chapterId].stone` | Gemeinsam versetzter Startstein in Weltkoordinaten. Beim Abschluss des Rufs werden die bisherigen Start- und Rufstimmen verworfen. |
| `storySettings.main.peaceful`, `story[chapterId].encounter` | Gemeinsame Spielweise sowie der Stand am Wächter: gewonnene Runden, Phase, friedliche Antwort (16.8). |
| `ability.thread`, `ability.formstab` | Eine Freischaltung je Welt mit Herkunftskapitel in `from`. Beide Figuren können die Gabe nutzen. |
| `storyPlace.altwald` | Bei einem nachgerüsteten Hof der Ursprung der Ortsauflage sowie Ersatzpositionen für fehlende Prologanker. Die bisherigen Ortsbaupläne bleiben im Zwischenstand. |

Die Simulation nutzt `withStory(rules, chapters, { anchor })`. `anchor(placeId, anchorId)` liefert eine absolute Zelle. `storyView(chapters, state, actorId, { anchor })` liefert den aktuellen Schritt, seine wirksame Marke, Wahlstände und Wächterfortschritt. Das Tagebuch zeigt daraus Kapitel, Karte und Verlauf. Beim Laden eines fortgeschrittenen Stands öffnet der erste Aufruf den Verlauf. Eine Welt ohne offenen Schritt kann beide Gaben und frühere Erlebnisse weiterhin im Tagebuch lesen.

- Schrittfeld `memory` (Korrektur G18): ein Satz, höchstens 200 Zeichen, mit dem der Verlauf den Schritt später nacherzählt. `memory: null` lässt den Schritt dort weg, der letzte Schritt eines Kapitels steht immer mit seinem Text da. Ohne Angabe zeigt der Verlauf `text.both`. Jeder neue Schritt bekommt einen Satz oder ausdrücklich `null` (`k31.test.mjs`), ändert sich ein Rätsel, ändert sich sein Satz mit.
- `story.agree {chapterId, stepId, purpose, target?, choice?}` führt Start, Ruf, Schritt und friedliche Rätselwahl aus. Beim Ruf muss die Zelle mit freiem Kopfraum auf festem Boden liegen und für beide erreichbar sein. Eine Zustimmung zum Kapitelstart ist anschließend separat erforderlich.
- `story.strike {chapterId, stepId, weapon}` schlägt einen Wächter in seiner offenen Phase (16.8), `weapon: null` ist die Hand. Bei der friedlichen Wahl führt die gemeinsame richtige Antwort zur Handlung, erst danach folgt der nächste Schritt. `story.peaceful {enabled}` schaltet die gemeinsame Spielweise auch während des Kapitels um.
- Liegt eine Ablehnung nicht an der handelnden Figur, sondern daran, dass die andere fehlt oder nichts sieht, lautet der Grund `partner_away` (`story.agree`, `story.strike`, `story.travel`). Den Satz wählt `storyReason(reason, { kind, payload, step, view, peaceful, partner, thread })` in `ui/hud.js`, sonst gilt `reasonText(reason, kind)`. `play.js` bildet ihn einmal (`refusal`) und zeigt ihn im Tagebuch, im Gespräch und im Spielbild gleich.
- Die Brückenreparatur kostet je fünf Planken und ergänzt die fehlenden Zellen. Ein vorhandener fester Übergang bleibt stehen. Am Schrein muss ein aktiver Faden die Marke bis zur zweiten Zustimmung beleuchten. Nach dem Wächter nehmen beide den Formstab an.
- `form.place {from, to, blockId}` baut aus dem Bestand der handelnden Figur. Beide Eckzellen beschreiben eine achsenparallele Linie oder Fläche. Alle Zielzellen, Körperüberschneidungen und der gesamte Materialbedarf werden vor dem Setzen geprüft. Vorschläge, Blockänderungen und Verbrauch teilen eine Revision.
- Für alte Höfe berechnet `storyPlacement(checkpoint)` den Standort vor dem ersten Takt auf beiden Geräten. Die Gastgeberin übernimmt das Ergebnis einmalig mit `upgradeContent` ins Journal. Eigene Blöcke, ausdrücklich entfernte Zellen und gespeicherte Ortsflächen haben Vorrang. Fehlt im ganzen Weltbereich Platz, bleibt der Hof auf Inhaltsstand 2 weiter spielbar.

**Prolog (Korrekturen G6).** Die Schritte heißen `bruchlandung`, `saat`, `ankunft`, `glimmerfaden`, `frei`.

- `saat` endet mit dem ersten gelungenen `farm.sow`. `ankunft` braucht Heddas Auftrag und beide auf dem Marktplatz. `glimmerfaden` hat die Bedingung `{ op: 'evening' }`: Spieluhr ab 18 Uhr bis zum Tagesende um zwei, in jeder Tageslänge. Vorher lehnt `story.agree` mit `locked` ab, der Satz dazu steht in `lockedText`. Der Faden kommt also am Ende des Prologs, seine Bedienung steht auf der Karte zum Kapitelende.
- `viewAfter` rechnet mit der Uhr nach der Aktion. Ruhen beide und beginnt damit ein neuer Tag, gilt schon der Morgen.
- **Reihenfolge.** `nextRecord` überspringt Schritte, die schon in `done` stehen. Eine Welt aus 1.1, die den Faden hat und auf `ankunft` steht, geht danach direkt zu `frei`. Wer genau auf `glimmerfaden` steht, geht beim Heben auf `saat` zurück (`save/content-6/g6.js`), eine einzelne Zustimmung verfällt.
- **Wrack.** Bis `saat` liegt der Ballon neben dem Landeplatz: `wreckProps({ records, anchor, world })` in `hof.js`, reine Darstellung an derselben Stelle wie in S04 und S05. Er fehlt, wo gebaut oder gehackt ist, und solange eine Szene ihren eigenen Ballon zeigt.

[Kapitelregeln](berichte/4g-regeln/2026-12-03-01/BERICHT.md) · [Standplatzprüfung](berichte/4g-regeln/2026-12-03-02/BERICHT.md) · [Schrein](berichte/4g-schrein/2026-12-03-01/README.md) · [Bauregeln](berichte/4s/2026-12-03-01/BERICHT.md) · [Alt-Höfe](berichte/4p/README.md)

## 14 · Spiegelsee, Kammgebirge und Dämmermoor (03.12.2026)

Die Gebiete folgen auf den Altwald in der Reihenfolge `spiegelsee`, `kammgebirge`, `daemmermoor`. Jede Gegend liefert einen Bauplan im Ortsformat 1 und ein Kapitel im Format 2. Die gemeinsame [Musterwelt aus 0.8](berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world) hat den Formstab bereits erhalten.

Vier Schritte brauchen zwei Stationen, `mark` und `partnerMark`: `schleuse`, `winde`, `moorlichter` und `inseln`. Ihre Regeln stehen unten unter „Rätsel zu zweit“. `openPassage {blockId, offsets}` entfernt an den angegebenen Versätzen zum Hauptanker das dort noch vorhandene Gattermaterial. Der Übergang und seine Blockänderungen gehören zur selben Revision. Jede Begegnung bietet einen regulären und einen friedlichen Weg zur selben weltweiten Gabe.

**Rätsel zu zweit (Korrekturen G2).** `sim/puzzles.js` ersetzt die frühere Zustimmung `agree: 'stations'`. Der Schritt nennt seine Art in `agree` und die Maße in `puzzle`, alle Versätze gelten zu `mark`. Den Aufbau von `puzzle` und vom Zwischenstand beschreibt der Kopf der Datei.

| Art | Schritt | Regel |
| --- | --- | --- |
| `dials` | `spiegelsee/schleuse` | Jedes Rad hebt den Pegel am anderen Ufer um eine Stufe, nach der obersten beginnt er unten. Gelöst, wenn beide an der Kerbe stehen und an jedem Rad eine Figur ist |
| `hold` | `kammgebirge/winde` | Wer an der Winde „Benutzen“ drückt, hält das Gatter offen, solange sie dort bleibt (`THREAD_SLACK`). Die andere löst dahinter das Gegengewicht |
| `guide` | `daemmermoor/moorlichter` | Ein Irrlicht schwebt nacheinander an vier Stellen. Es zieht weiter, sobald zwei Fäden verschiedener Figuren es treffen. Nur eine sieht es, an jeder Stelle die andere |
| `together` | `finale/inseln` | Beide spielen ihre Harfe binnen `CHORD_WINDOW` (1,5 s, Uhr der Gastgeberin). Jeder Akkord löst eine Reihe der Sturmwand. Nach acht vergeblichen Versuchen gelten 3 s |

- **Aktion.** `story.agree { chapterId, stepId, purpose: <Art>, station: 'mark' | 'partnerMark' }`. `guide` hat keine: `advance` prüft nach jeder angenommenen Aktion mit `guideStep`.
- **Stand.** `story[kapitel].puzzle`, gesichert mit der Welt. Verbindungsabbruch, Weggehen und Gastgeberwechsel verlieren nichts, `nextRecord` lässt ihn beim Weiterrücken fallen. Stimmen aus 1.1 unter `votes.stations` zählen nicht und verschwinden mit der ersten Aktion.
- **System `puzzle`** (`createPuzzleSystem`, nur bei der Gastgeberin, alle 10 Ticks): setzt fehlende Räder und Pegelsteine in freie Zellen, schließt ein losgelassenes Gatter, nie auf eine Figur, und löst fertige Pegel, sobald beide am Rad stehen. Wo jemand gebaut hat, bleibt es stehen, den Pegelstand nennt dann der Hinweis am Rad. Jeder Aufbau einer Simulation mit Rätselschritten braucht es in `systems`.
- **Faden am Irrlicht.** Es zählt der Abstand der Zelle zum ganzen Strahl vom Auge zum Ziel (`THREAD_GLOW`), denn hinter dem Irrlicht ist oft nur Wasser oder Luft. Zieht es weiter, erlöschen beide Fäden. Sonst träfe ein alter Strahl gleich die nächste Stelle.
- **Anzeige.** `puzzleView` liefert Text je Person, Zeile im Tagebuch, Ziele für Kompass und Leuchtpunkt und die zweite Zeile am Rad. `storyReady(view, actorId, { actors, eye, reach })` meldet „ist bereit und wartet“ nur, solange die Person an ihrer Station oder am Story-Stein steht. Die Liste `away` aus B1 entfällt.
- **Klang.** `puzzleSound` in `audio/sounds.js` leitet ihn aus dem Delta ab: `story.solve`, wenn ein Gatter aufgeht oder eine Reihe Sturm verschwindet, `story.step`, wenn das Irrlicht weiterzieht. Ein Gatter, das zufällt, klingt als `block.set`, alles andere als Zustimmung.
- **Prüfen.** `solvePuzzle` aus `tests/raetsel.mjs` löst jede Art mit echten Aktionen, im Browser `puzzleTogether` aus `tests/browser/raetsel-hilfen.mjs`. Alte Welten: Schritt `g2` (18.3).

**Auftakt und Heimkehr (Korrekturen G4).** Altwald, Spiegelsee, Kammgebirge und Dämmermoor beginnen mit dem Schritt `auftakt` und enden vor `frei` mit `heimkehr`, beide bei derselben Person in Lindhain: Jorin, Ole, Brannik, Mira. Das Finale beginnt bei Hedda und endet mit dem Abspann. `visit(id, personId, title, both, next)` aus `content/chapters/besuch.js` baut einen solchen Schritt, `workOf(personId)` die Marke am Arbeitsplatz.

- **Bedingung `did`.** `when: { op: 'did', kind: 'village.talk', personId? }` ist erfüllt, sobald eine Figur diese Aktion gelungen ausführt. Der Schritt braucht kein `agree` und verträgt auch keines. Eine Tat zählt für höchstens einen Schritt, die Marke ist nur Wegweiser. `probe` in `tests/unit` und `partie` in `tests/fixtures/geschichte.mjs` kennen die Bedingung.
- **Gabe ausprobieren (G5).** Zwischen `gabe` und `heimkehr` steht `probe`: `probe(kind, title, both, next)` aus `besuch.js` mit `did` auf `form.place`, `gift.water`, `gift.stone` oder `gift.light`. Jede Anwendung zählt, auch außerhalb des Hofs, der Text ist nur ein Wunsch. Eine führt aus, der Schritt gilt für beide. Die Karte zur Gabe kommt erst am Kapitelende, deshalb zeigt die Schrittanzeige ihre Bedienung (`view.tip`, `giftUse` in `ui/controls.js`). Die Wasserform schickt dabei zuerst zum Graben: Im Loch neben dem Beet bleibt die Quelle eine Zelle, auf ebenem Boden flutet sie den Hof. Läuft eine selbst gesetzte Quelle über (`spillOf` in `hof.js`: Wasser über einem Beet, oder auf dem Hof mehr als 30 Zellen, die offen auslaufen; Teiche und Becken zählen nicht, und Quellen, die schon beim Laden da waren, nur über einem Beet), sagt es beiden Geräten eine Meldung, und in der Schrittanzeige steht, wie man sie fortnimmt (`spillText`, `view.stuck`). Ein Rahmen zeigt die Quelle, bis sie weg ist. Nur „… ist bereit“ geht dem vor.
- **Bedingung `newDay` (G5).** Im Dämmermoor folgt auf `probe` der Schritt `nacht` mit `when: { op: 'newDay' }`. `nextRecord` schreibt beim Betreten den Spieltag als `story[chapterId].day`, erfüllt ist die Bedingung an jedem späteren Tag, beim Weiterrücken fällt `day` weg. Legen sich beide schlafen, rückt der Schritt in derselben Revision vor, sonst bei der nächsten angenommenen Aktion. Kein `agree`, die Marke ist nur Wegweiser.
- **Nächstes Kapitel.** `openNext` setzt am Kapitelende das nächste noch unberührte Kapitel auf seinen ersten Schritt, wie er im Katalog steht. Ein Kapitel, das schon läuft, bleibt an seiner Stelle: Alte Welten auf `start` oder später überspringen den Auftakt und bekommen die Heimkehr. Ein Kapitel, das schon auf `frei` steht, bleibt fertig.
- **Brannik** bekommt sein Glimmererz: `heimkehr` im Kammgebirge ist `agree: 'step'` mit `hasItem` (`who: 'any'`) und verbraucht ein Stück. `handsTo(step, personId, goal, …)` lässt „Geben · Glimmererz“ dem Ansprechen vorgehen, solange jemand das Erz trägt.
- **Szenen.** Jede Heimkehr löst eine aus (S42 bis S45, `<kapitel>.heimkehr`). Der Auftakt ist ein Auftrag und bleibt im Dorffenster. `scene.past` wertet ihn nicht als Betreten des Gebiets.
- **Anker.** Alle gespeicherten Dörfer der Musterwelten tragen die zwölf `work.*`. Die Prologmarken aus `fallbackAnchors` reichen deshalb weiter aus.

Im Store verwendet Fassung 0.9 Protokoll 7 und Inhaltsstand 4. In der Standardwelt liegen die Gebiete bei `[-12,12,32]`, `[13,8,32]` und `[-36,12,16]`. Die ersten beiden schließen an den Südrand des gesamten Hofbauplans an. Beim Aufwerten eines bebauten Hofs platziert die Gastgeberin die drei Ortsboxen gemeinsam. Vorhandene Ortsboxen, Spieleränderungen einschließlich Luft und die Figuren sind belegt. `records.storyPlace[gebiet].origin` hält den gewählten Platz dauerhaft fest. Für eine zu kleine Welt bleibt die bisherige Inhaltsstufe erhalten. Die Ortsblöcke stammen aus dem Store-Paket und eigene Änderungen aus der Weltdatei.

**Maße des Spiegelsees (Korrekturen W1, W4).** Die Ortsbox reicht seit 1.2 bis y 33 statt 27: In älteren Welten hing sonst in jeder fünften ein Hügel über dem See. `REGIONS[].low` ist derselbe Ort in den früheren Maßen. `regionPlacements` sucht den Platz weiter mit ihnen, jedes Gebiet liegt also in jeder Welt dort, wo es 1.1 hingelegt hätte. Erst danach bekommt der Ort seine volle Höhe. Liegt darüber ein anderer Ort oder die Weltdecke, bleibt er niedrig. Zwei Simse an den Längsseiten des Ruinenbeckens führen aus dem Wasser. Stand beim Update jemand dort im Wasser, macht der Schritt `save/content-6/w1.js` die Zellen der Figur und die Simszellen darüber wieder frei: `block.water` bis zum Spiegel (Ortszeile 5), darüber Luft. Luft allein genügt nicht, weil neben den Hausruinen kein Wasser nachliefe. So schwimmt sie aus jeder der 120 Standzellen hinaus.

Im Tagebuch wählt jede Figur ihre Gabe. Setzen und Abbauen lösen die beiden Werkzeugrichtungen aus. Die Gastgeberin prüft Freischaltung, Ziel, Höhe und Reichweite und bestätigt jeden Eingriff als einzelne Revision.

| Aktion | Ziel und Wirkung |
| --- | --- |
| `gift.water {pos, mode}` | `source` setzt eine Quelle in eine freie Zelle. `stop` entfernt die anvisierte Quelle. Beide Geräte leiten den Fluss aus Gelände und Quellen ab. |
| `gift.stone {pos, mode}` | `raise` hebt die oberste natürliche Geländezelle um einen Block. `lower` senkt die Oberfläche. Hauswände, Hofgeräte und bepflanzte Beete sind geschützt. |
| `gift.light {pos, mode}` | `plant` setzt Lichtsaat auf Gras oder Erde, `lift` nimmt sie auf. Bewässerte Pflanzen im Umkreis von drei Blöcken wachsen am Morgen um zwei Wachstumsstufen bis zur Reife. |

Lichtsaat hält sichtbar Schatten fern. Nachts (21:00–6:00), nach der Bruchlandung und ohne „Friedlich“ leiten beide Geräte aus `records.field` und der Blockwelt bis zu drei Darstellungsobjekte `{ kind: 'shadow', pos }` ab (`hof.js` `shadowPropsOf`). Dafür kommen nur freie Hofbeete ohne Lichtsaat im Wirkradius in Frage, in Schlüsselreihenfolge und mindestens drei Blöcke auseinander. Die Schatten haben keinen eigenen Datensatz, keine Aktion und keine Regelwirkung. [Lieferung und Belege](berichte/5f-schatten/2026-12-07-04/BERICHT.md)

## 15 · Himmelsinseln, Finale und Folgejahr (07.12.2026)

Vertrag der Phase 6. Die Pakete beginnen am integrierten Stand 0.9. Die Store-Abnahme 5I läuft parallel zu Ende. Jedes Paket führt vor seiner Lieferung den dann aktuellen `main` zusammen. [Aufträge](auftraege/phase-6/README.md)

**Fassungen.** Die Store-Fassung der Phase 6 heißt `0.95`, Protokoll 8, Inhaltsstand 5, Weltformat 1. Die Fassung `0.95` liegt bei jedem Vergleichsverfahren (Text, Kommazahl, Abschnitte) über `0.9` und unter der Vollversion `1.0`. Die Integration stellt die Fassungen beim Zusammenführen um. Pakete ändern `versions.js` nicht.

**Kennungen.** Bestehende Kennungen bleiben, neue werden angehängt.

| Kennung | Bedeutung |
| --- | --- |
| Kapitel `finale` | „Über den Wolken“, `requires: 'daemmermoor'`, Kapitelformat 2 |
| Ort `himmelsinseln` | Ortsformat 1, liegt in der Standardwelt hoch über dem Tal innerhalb der Weltgrenzen (y bis 64) |
| Freischaltung `ability.freiform` | Gabe des Finales, `from: 'finale'`, für beide Figuren |
| Kapitel `folgejahr` | „Ein Jahr danach“, `requires: 'finale'` |
| Sammlung `blueprint` | Blaupausen der Welt (15.3) |
| Sammlung `sideStory` | Stand der Nebengeschichten je Person (15.4) |

### 15.1 · Ortswechsel (G)

Die Simulation bewegt Figuren bisher nur über Eingaben. Für den Ballon erhält das Regelergebnis in `sim/actions.js` ein Feld `move: { [actorId]: [x, y, z] }`. Es setzt die genannten Figuren in derselben Revision auf diese Fußposition und nimmt ihnen die Geschwindigkeit. Die Revision trägt Uhr und Figurenstände wie bei `flush: true`. Unbekannte Figur, Position außerhalb der Weltgrenzen oder ein Körper, der nach den Blockänderungen derselben Regel in festem Material steht, gelten als fehlerhafte Regel: nichts ändert sich. Das Gastgerät übernimmt den Ortswechsel über dasselbe Delta.

- Kapitelfolge `{ op: 'travel', mark }` in `then` versetzt beide Figuren auf freie Standzellen am genannten Anker. Die Wahl der beiden Zellen ist auf beiden Geräten dieselbe.
- Wiederholbare Fahrt: `story.travel { chapterId: 'finale', to: 'himmelsinseln' | 'tal' }`. Sie verlangt den reparierten Ballon, die handelnde Figur am Korb des jeweiligen Endes und die Zustimmung der anderen, wenn sie in der Nähe steht (Korrektur W7, unten). Beide reisen gemeinsam, in einer Revision. Nach dem Finale bleibt die Fahrt in beide Richtungen offen.
- G liefert eine reine Hilfe, mit der die Partie erkennt, ob die anvisierte Zelle zum Korb gehört und wohin die Fahrt führt. Die Integration schließt sie in `play.js` an „Benutzen“ an und setzt die eigene Figur nach einem Ortswechsel neu auf.

### 15.2 · Finale (G)

Das Kapitel führt vom Ballonplatz zur Krone des Leuchtbaums. Die Schritte tragen diese Kennungen in dieser Reihenfolge. G legt Texte, Anker und Rätseldetails fest.

| Schritt | Inhalt |
| --- | --- |
| `start` | Story-Stein am Ballon, Zustimmung beider |
| `ballon` | Reparatur mit Dingen vom Hof und aus dem Dorf über vorhandene Bedingungen (`hasItem`), die verlangten Gegenstände sind im Spiel herstellbar oder käuflich |
| `aufstieg` | Beide im Korb, Zustimmung, `travel` zu den Inseln |
| `inseln` | Rätsel für zwei (`agree: 'together'`, Abschnitt 14), öffnet den Weg zur Krone |
| `krone` | Fünfter Wächter als Begegnung mit regulärem und friedlichem Weg |
| `vereint` | Beide Steinhälften werden eins: Zustimmung beider bei aktivem Faden an der Marke |
| `gabe` | `grant` der Gabe `freiform` |
| `abspann` | Beide bestätigen den Abspann (`agree: 'step'`). Er öffnet sich nach S25, ohne sie nach zwölf Sekunden Ruhe oder mit „Zusehen“ am Herz (G9, unten) |
| `frei` | Das Tal leuchtet wieder, Ballonfahrt bleibt offen |

`story.finale.done` enthält nach dem Abschluss `abspann`. Daran erkennen Folgejahr, Darstellung und Bedienung das beendete Finale. Neue Blöcke des Orts hängt G an `content/blocks.js` an und ergänzt ihre Kacheln in `render/atlas.js`.

**Zu sehen, bevor der Abspann kommt (Korrektur G9).** Die reinen Regeln dazu stehen in `glimmer/finale.js`, alles wirkt nur im Bild und in keinem Datensatz.

- **Fahrt.** Versetzt `story.travel` oder die Zustimmung in `aufstieg` die eigene Figur an das andere Ende (`rideOf`), schließt `record` in `play.js` Tagebuch und Tafeln. `ui/ride.js` lässt das letzte Bild stehen, blendet es in einer halben Sekunde zu, wartet im Schwarzen auf die Umgebung (höchstens sechs Sekunden) und öffnet mit dem Ortsnamen aus `travel.ends`. Eingaben ruhen, solange etwas verdeckt ist (`ride.busy()`). Am Handy hochkant blendet die Schrittkarte aus, solange der Name zu sehen ist. Steht eine Szene an (S20), bleibt es ohne Ortsnamen schwarz, bis deren Blende deckt. „Zum Hof zurück“ und das Aufwachen zu Hause haben keine Blende.
- **Wetter.** `fairSky` zeigt Sonne, wenn die eigene Figur über den Wolken steht (Ort `himmelsinseln`, ab y 40), und überall ab `vereint` bis zum Ende des Tags in `villagePace.main.day`. Das gilt für Bild, Regenklang und Musik. Regeln, Felder und die Anzeige oben bleiben beim echten Wetter. Eine Szene mit eigenem `weather` geht vor.
- **Abspann.** Nach S25, gespielt oder übersprungen, öffnet er sich unter deren Blende. Lief S25 nicht (Szenen aus, alte Welt, Fehler), wartet `creditsWait` zwölf Sekunden, in denen die Figur steht und nichts offen ist. „Benutzen“ am Herz der Krone („Zusehen“) öffnet ihn sofort auf dem eigenen Gerät. Zugestimmt ist damit noch nicht, das geschieht wie bisher am Ende des Abspanns. Ist eine fertig, nennt die Schrittkarte beiden, auf wen gewartet wird (`readyText`).
- **Dorf.** Am Tag des Abspanns und an den zwei Tagen danach (`feastDay`) hängt `FEST_DECOR.finale` zwischen den Dächern um den Marktplatz, zusätzlich zu einem Fest am selben Tag und wie dieses nicht in Szenen. Gegenstände mit `hooks` hängen an Blöcken: Fehlt das Dach, fehlen sie. Alte Welten ohne `villagePace.main` schmücken nicht. Fällt der Lichterabend in diese Tage, glimmen diese Laternen wie der Festschmuck nur, bis der Faden die große trifft, und gehen dann mit ihm nacheinander an (`festShow` in `content/people/festbeitrag.js`).

[Reine Prüfungen](tests/unit/k33.test.mjs) · [Partie zu zweit](tests/browser/k33.mjs)

**Stand nach der Lieferung 6FIN (`184eba3`).** [Bericht](berichte/6fin/2026-12-07-03/BERICHT.md)

- Ort `himmelsinseln`: Ursprung `HIMMELSINSELN_ORIGIN = [22, 12, -60]`, Größe 48 × 52 × 44. Unten die Ballonwiese mit dem Talkorb (`korb-tal`), oben fünf Inseln ab y 34 mit Landekorb (`korb-inseln`), zwei Windharfen, Sturmplatz und Krone (`herz`). Neue Blöcke an den Indizes 37 bis 43: `block.cloud`, `block.skystone`, `block.storm`, `block.basket`, `block.envelope`, `block.crown_dim`, `block.crown_glow` (leuchtet mit 13).
- `move` wie in 15.1. Nur Regeln dürfen es liefern, Systeme nicht. Die Partie zeichnet einen Sprung von mehr als acht Blöcken zwischen zwei Ständen ohne Gleiten (`POSE_JUMP` in `play.js`).
- `story.travel` lehnt in dieser Reihenfolge ab: `invalid`, `locked` (Kapitel nicht spielbar oder `aufstieg` offen), `not_ready`, `out_of_reach` (handelnde Figur nicht am Korb), `partner_away` (die andere ist weder in der Nähe noch am Ziel), `no_room`. Die erste Fahrt ist die gemeinsame Zustimmung im Schritt `aufstieg`.
- **Frage und Alleinfahrt (Korrektur W7).** Steht die andere höchstens `TRAVEL_NEAR` (6) entfernt, schreibt der erste Druck nur `travelAsk.main = { by, to, tick }`. Drückt die andere binnen `TRAVEL_ASK` (600 Ticks, 30 s), fahren beide und der Datensatz entfällt. Derselbe Druck noch einmal ändert 5 Sekunden lang nichts, danach beginnt die Frist neu. Ist die andere schon am Ziel, fährt die handelnde Figur sofort allein. „Am Ziel“ heißt näher am Zielkorb als am Startkorb, im Raum **und** in der Höhe: Unter den Inseln liegt Tal. `aufstieg` behält seine eigene Zustimmung. Das andere Gerät zeigt die Frage über `INVITES.travel` (`ui/invite.js`), „Benutzen“ stimmt am Korb in jede Blickrichtung zu (`travelJoin`). Wer zu Hause aufwacht, während die andere oben ist, liest einmal den Weg zum Ballon (`travelEnd`). Alte Spielstände haben die Sammlung nicht, ein Migrationsschritt ist nicht nötig.
- `travelUse(chapters, cell, { records, anchor, actorId, actors, tick, partner }) → Use | null` (`sim/story.js`) liefert für „Benutzen“ am Korb die Fahrt, im Schritt `aufstieg` die Zustimmung, sonst `{ none: true }`. `play.js` fragt sie vor `useOf`.
- `sim/story.js` kennt zusätzlich die Bedingung `bothAtMark` und die Folgen `spend`, `swap` und `travel`. Der Ballon verlangt zwei Stoff, die beide zusammen tragen (`hasItem` mit `who: 'team'`, H2), und drei Planken je Figur. Das erste Stück Stoff schenkt der Schritt `gabe` im Kammgebirge: Folge `{ op: 'give', itemId, count }` an die nach Kennung erste Figur. Fehlt Stoff, nennt `storyReason` Fabius' nächsten Tag (`have`, `season`, `fabius`).
- Der Ballon steht auf einer eigenen Wiese im Ort und nicht am Prolog-Anker, damit Hofweg und eigene Bauten frei bleiben. `abspann` wird am Anker `herz` bestätigt.
- Der Schritt `vereint` schreibt 430 Blockänderungen in einer Revision (rund 21 KB).

**Stamm und Wurzeln (Korrektur P2, k26).** Unter der Krone steht der Stamm: von y 50 bis zum Boden der Ortsbox (y 12), im selben Ort, Größe und Ursprung unverändert. Er füllt nur freie Zellen und Wolken. `content/places/himmelsinseln.js` führt dazu aus, alles relativ zu `herz`:

- `TRUNK`: jede Zelle des Stamms samt Wurzeln und Adern (1370)
- `TRUNK_VEINS`: die äußerste Zelle der vier geraden Wurzeln je Höhe (156), vor dem Finale `block.crown_dim`
- `CROWN_LEAVES`: Kronendach und Adern. Der `swap` im Schritt `vereint` färbt beides in einer Revision (430 Zellen).

Bestehende Welten bekommen den Stamm beim Laden mit dem Ort. `save/content-6/p2.js` räumt dort Zellen neben eigenen Bauten (bis y 45), unter deren Dach und um Figuren frei und lässt nach dem Finale die übrigen Adern leuchten.

### 15.3 · Freies Formen (S)

`sim/building.js` exportiert `blueprintRules`. Die Partie ergänzt sie wie `formRules`. Alle drei Aktionen verlangen `ability.freiform`.

| Aktion | Wirkung |
| --- | --- |
| `blueprint.copy { from, to, name }` | Liest den achsenparallelen Quader zwischen beiden Eckzellen (Kantenlänge höchstens 16) und speichert `blueprint[id] = { id, name, size: [w, h, d], cells: [[dx, dy, dz, blockId]…], by, tick }`. Luft wird nicht gespeichert. Blöcke mit eigenem Zustand oder Ortsbindung (etwa Truhen mit Inhalt, Betten, Hofgeräte, Beete, Quellen, Story-Marken) bleiben aus. Die Welt ändert sich nicht. Höchstens 12 Blaupausen je Welt, `name` höchstens 24 Zeichen. |
| `blueprint.place { id, origin, turn, mirror }` | `turn` 0 bis 3 dreht in Vierteldrehungen um die Hochachse, `mirror` ist `null`, `'x'` oder `'z'` und wirkt vor der Drehung. `origin` ist die Zelle der kleinsten Ecke nach der Umformung und liegt in Reichweite. Alle Zielzellen müssen in den Grenzen liegen, Luft sein und frei von Figuren. Der gesamte Materialbedarf kommt aus dem Bestand der handelnden Figur und wird vor dem ersten Block geprüft. Blöcke, Verbrauch und betroffene Bauvorschläge teilen eine Revision. |
| `blueprint.remove { id }` | Löscht die Blaupause. |

Reine Hilfe `blueprintCells(blueprint, { turn, mirror }) → { size, cells }` für Vorschau und Regel. Feste Ablehnungsgründe stehen im Kopfkommentar. Eine große Platzierung bleibt für Inventar, Speichern und Wiederholen eine Aktion.

**Stand nach der Lieferung 6S (`67368a0`).** `size` ist auf die belegten Blöcke zugeschnitten, `origin` setzt die kleinste Ecke des Bauwerks. Eine Blaupause trägt höchstens 2048 Blöcke (`too_many`), damit das Delta einer Platzierung mit rund 105 KB unter der Nachrichtengrenze von 256 KiB bleibt. `blueprint.copy` verlangt die nächste Zelle der Auswahl in Reichweite. `turn` dreht von oben gesehen gegen den Uhrzeigersinn (`[x, z] → [z, −x]`). Die Kennung ist `'bp'` plus Revision der Kopie. Ausgelassen werden nicht feste oder nicht abbaubare Blöcke sowie Truhe, Bett, Versandkiste, Futtertrog, Bienenstock und die Hofgeräte. Weitere Hilfen: `blueprintNeed`, `blueprintMissing`, `blueprintSkips`. [Bericht](berichte/6s/2026-12-07-01/BERICHT.md)

### 15.4 · Folgejahr (D)

Nach dem Abspann beginnt `folgejahr`. `story.folgejahr` hält wie jedes Kapitel `step` und `done`.

- **Feste.** Die vier Feste erhalten nach dem Finale eine eigene Fassung mit neuen Gesprächen und einer gemeinsamen Gabe. Ein besuchtes Fest steht einmalig als `fest.<jahreszeit>` in `story.folgejahr.done`.
- **Nebengeschichten.** Jede der zwölf Personen erhält eine Nebengeschichte in zwei bis drei Schritten, freigeschaltet durch den gemeinsamen Ruf und das Feld `opens` (nächster Punkt). Stand unter `sideStory[personId] = { step, done }`. Der Abschluss gibt eine Belohnung genau einmal.
- **Beginn der Nebengeschichten (Korrektur G22).** `opens: { chapter }` öffnet, sobald dieses Kapitel auf `frei` steht (Pim nach dem Prolog, Jorin, Ole, Brannik nach Altwald, Spiegelsee, Kammgebirge, Rosweth und Mira nach dem Dämmermoor). `opens: { after: n }` öffnet n Tage nach dem Abspann (Hedda und Gerda 0, Lotte 5, Anselm 10, Selma 15, Fabius 20). Den Tag merkt sich `villagePace.main = { day }`. Fehlt er nach dem Finale, stammt die Welt aus 1.1 und alles ist offen. Eine begonnene Geschichte schließt sich nie. Vorher liefert `villageSideStory` `null`, `sideWait` nennt den Grund für die Dorfseite.
- **Ruf aus der Geschichte (G22).** `storyThanks` läuft in `withStory` hinter jeder Regel: `heimkehr` bringt der Person, die dankt, 3 Ruf, `abspann` hebt alle zwölf auf mindestens 4. Beides steht in derselben Revision wie der Kapitelschritt.
- **Wahl zu zweit (G22).** Schrittart `choose` mit `choices: [{ id, label }]`. `village.side` trägt dann zusätzlich `choice`. Stimmen liegen in `sideStory[personId].votes[actorId]`, Umentscheiden geht. Erst dieselbe Antwort beider schließt den Schritt, sie bleibt als `sideStory[personId].choice`.
- **Ankündigung (G22).** `paceSystem` der Gastgeberin schreibt je Morgen `villagePace.news = { day, fresh, known }`, die Morgenkarte liest daraus „Jorin hat etwas mit euch vor.“ Welten ohne `news` beginnen still.
- **Tagesabläufe.** Nach dem Finale dürfen Tagesziele einzelner Personen wechseln. Die Wege bleiben mit dem ausgelieferten Ort begehbar.
- D ergänzt die Gesprächsauswahl in `ui/village.js` um Nebengeschichte und Folgejahr-Fest.

### 15.5 · Bedienung (U)

`ui/journal.js` und `ui/hud.js`: Die Gabe `freiform` ist im Tagebuch wählbar. Mit ihr markiert die Figur zwei Ecken und speichert eine Blaupause. Eine Liste zeigt die Blaupausen mit Größe und Materialbedarf. Vor dem Setzen lässt sich die Vorlage drehen und spiegeln, die Zielzellen erscheinen als Vorschau. Beim Schritt `abspann` zeigt die Bedienung den Abspann und sendet am Ende die Zustimmung. Das Tagebuch bietet ihn danach zum Wiedersehen an. Die Karte zeigt die Himmelsinseln.

**Stand nach der Lieferung 6U (`07878cc`).** [Bericht](berichte/6u/2026-12-07-07/BERICHT.md)

- Hand der Gabe in `play.js`: `{ mode: 'copy', corners: [Zelle…] }` oder `{ mode: 'place', id, turn: 0–3, mirror: null | 'x' | 'z' }`. `freeformNext(hand, event)` (`ui/hud.js`) führt sie rein fort, Ereignisse `copy`, `corner`, `pick`, `turn`, `mirror`, `result`, `sync`.
- „Setzen“ wählt im Kopiermodus eine Ecke am anvisierten Block, nach der zweiten Ecke öffnet sich die Tagebuchseite „Blaupausen“ zum Benennen. Im Vorlagenmodus sendet „Setzen“ `blueprint.place` mit der anvisierten freien Zelle als kleinster Ecke. „Abbauen“ verwirft die Ecken.
- `hud.setGift(view)` zeigt die Zeile der Gabe (bis k13 `setFreeform`, siehe 9.10 „Gabe in der Hand“), `freeformMarks` liefert die Vorschau (über 384 Zellen nur Hülle und Eckrahmen). `reasonText(code, kind)` und `hud.setStatus(text, kind)` kennen eigene Sätze für die drei Blaupausen-Aktionen.
- `ui/credits.js` · `mountCredits(root, { onAct })`: Der Abspann öffnet sich einmal je Partie am Schritt `finale/abspann` und sendet am Ende genau eine Zustimmung. Im Tagebuch steht „Abspann ansehen“, nach dem Finale „Abspann wiedersehen“. Die Figuren heißen „Du“ und „Die andere“, bis 7N Namen liefert (`creditsData({ names })`).
- Karte: Himmelsinseln am Anker `korb-inseln`, Ballon am Anker `korb-tal` (reicht `play.js` als `balloon` herein).

### 15.6 · Bestehende Welten (P)

Inhaltsstand 5 trägt `storyPlace.himmelsinseln.origin` sowie die Kapitelstarts `finale` und `folgejahr` in bestehende Welten ein. Eigene Blöcke im Zielbereich, auch ausdrücklich entfernte, haben Vorrang. Die Gastgeberin wählt dann einen freien Ersatzplatz. Ohne Platz bleibt die Welt auf Inhaltsstand 4 spielbar. Musterwelten jeder Store-Fassung bleiben ladbar.

**Stand nach der Lieferung 6P (`be03049`).** [Bericht](berichte/6p/2026-12-07-03/BERICHT.md). `CONTENT = 5`. `CONTENT_STEPS` nennt je Inhaltsstand ab 4 seine Gebiete und Kapitel (4: Spiegelsee, Kammgebirge, Dämmermoor · 5: Himmelsinseln mit `finale` und `folgejahr`), nur anhängen. `regionPlacements(state, woodland, { target })` platziert die Gebiete eines Stands gemeinsam und endet vor dem ersten Stand ohne Platz. `contentFor(placement, regions)` nennt den Stand, den eine Platzierung trägt. Alle offenen Schritte teilen sich ein Delta mit `cause: 'content.<Stand>'`. Die Himmelsinseln behalten beim Ausweichen ihre Höhe und weichen nur waagrecht aus, ohne Platz auf dieser Höhe bleibt die Welt auf Stand 4. Am Ersatzplatz liegt die Ballonwiese in einer Senke (offen, siehe Bericht). `storyPlacement` läuft für Generator 1 und 2. Musterwelt des neuen Stands: `tests/fixtures/saves/lindhain-drei-gaben-inhalt5.glimmertal.world`. Inhaltsstand 6: Abschnitt 18.

### 15.7 · Integration (I)

Die Integration registriert Ort und Kapitel in `content/catalog.js`, ergänzt `blueprintRules` und die Ballonfahrt in `play.js`, stellt Fassungen und Katalog um und prüft über den Store mit zwei Profilen: Finale in beiden Spielweisen, ein Bauwerk kopieren und gespiegelt setzen, nach dem Abspann die Gastgeberrolle wechseln, Hof und Himmelsinseln besuchen und ein Fest auslösen.

**Fassung 0.95 (07.12.2026).** `VERSIONS = { app: '0.95', protocol: 8, world: 1, place: 1, generator: 2 }`, lesbar sind Protokoll 8 und Generator 0 bis 2. Ein Gerät mit 0.9 und eines mit 0.95 lehnen einander am Protokoll ab. `WORLD.generator = 1` gilt für Kapitelwelten, Baumeister und Prüfwelten, `WORLD.storyGenerator = 2` für neue Geschichtswelten aus dem Startmenü (`createWorld`, `openVolatile` ohne Entwurf). Bestehende Welten behalten ihren Generator. `playablePlaces` ergänzt Lindhain für beide. `hello.generator` nennt weiter `VERSIONS.generator`, also die höchste Fassung, die das Gerät schreibt, nicht die der geladenen Welt. Ein Hofentwurf trägt `contentFor(placement, regions)` als Inhaltsstand. Reine Prüfung `unit/6i.test.mjs`: Kapitelmarken bleiben in der Wildnis bei sechs Saaten frei, beide Generatoren ergeben innerhalb der Orte dieselben Blöcke. Store-Prüftor: [Auftrag 6I-Store](auftraege/phase-6/6i-store.md). Prüfreihe: `phase2-pruefen.py --phase 6`.

## 16 · Feinschliff zur Vollversion (07.12.2026)

Der [Soll-Ist-Abgleich vom 07.12.2026](berichte/2026-12-07-soll-ist.md) stellt den Spielplan dem Code gegenüber. Die Lücken werden als Pakete der Phase 7 geschlossen. Rahmen, Prüfen und Liefern gelten wie in Phase 6. [Aufträge](auftraege/phase-7/README.md) · [Paketstand](arbeitspakete.md)

**Entscheidungen der Integration.** Der Nutzer kann jede davon ändern.

- Bestehende Welten behalten Generator 1 und ihre Landschaft (9.2). Die neue Wildnis gilt für neu angelegte Welten. Damit auch ältere Höfe an Erz und Holz kommen, erhalten die mitgelieferten Orte und Läden eigene Vorkommen (7G).
- Kapitel sind an keine Jahreszeit gebunden. Nichts drängt.
- Der dunkler werdende Leuchtbaum hat vor dem Finale keine spielerischen Nachteile.
- Die Weltgröße bleibt bei 192 × 64 × 192, bis eine Messung mit der neuen Wildnis einen größeren Wert trägt (7W liefert sie).

### 16.1 · Wildnis (7W)

Generator 2 für neue Welten: `GENERATORS = [0, 1, 2]`. Generator 0 und 1 bleiben Zelle für Zelle unverändert. Die Integration stellt `VERSIONS.generator`, `SUPPORTED.generator` und `WORLD.generator` beim Zusammenführen um.

- **Gelände.** Hügel, Wiesen, Wälder, Teiche und Seen, Felsen und Höhlen mit Erzadern (Kupfer, Eisen, in der Tiefe Glimmererz). Jede Zelle hängt allein von Startwert, Fassung und Koordinaten ab. Das Hofplateau und die Flächen der mitgelieferten Orte bleiben wie bei Generator 1 begehbar angeschlossen, am Rand der Ortsflächen gleicht sich das Gelände an.
- **Bäume, Blumen, Ruinen.** Sie entstehen als Teil des Generators aus Blöcken der Blocktabelle. Ein Baum gibt beim Abbauen Stammholz, das sich zu Planken verarbeiten lässt. Ruinen der Former tragen eine Schatzkiste und eine Inschrift.
- **Schatzkiste.** Block `block.former_cache`. `cache.open { pos }` gibt der handelnden Figur einmal je Kiste eine Beute aus einer festen Tabelle, bestimmt aus Startwert und Position. `cache['x,y,z'] = { by, tick }` hält das Öffnen fest. Die Regel liegt in `sim/wild.js`.
- **Inschrift.** Block `block.inscription`. `content/lore.js` liefert die Texte der Vorgeschichte. Welche Inschrift an einer Position steht, folgt aus Startwert und Position. `lore.read { pos }` vermerkt eine gelesene Inschrift einmal unter `lore[id] = { by, tick, pos }`. Eine reine Hilfe liefert Titel und Text für Anzeige und Tagebuch.
- **Inschriften im Hauptweg (Korrektur G3).** Fünf der 14 erzählt die Geschichte selbst: `LORE_BY_CHAPTER` in `content/lore.js` nennt je Inschrift Kapitel und Schritt. Steht der Schritt in `story[…].done`, gilt sie als gelesen (`chapterLore(id, records)`), ein Datensatz entsteht nicht. `journalLore` und `loreJournal` rechnen sie dazu, das Tagebuch nennt dort das Kapitel statt Name und Tag. Die Seite „Inschriften“ gibt es deshalb in jeder Geschichtswelt, auch ohne Wildnis.
- **Steine in den Gebieten (Korrektur W3).** Die übrigen neun stehen auf Steinen. Elf davon gehören fest zu den Orten: je zwei am Spiegelsee und im Kammgebirge, drei im Dämmermoor, vier auf Ballonwiese und Himmelsinseln, jeweils `block.former_stone` mit `block.inscription` darauf. Sie kommen aus dem Code der Orte, stehen also auch in älteren Welten und in solchen ohne Wildnis. Dazu kommen die Ruinen. `stoneLore(state, pos)` entscheidet, was ein Stein zeigt: was hier schon gelesen wurde (`lore[id].pos`), sonst die nächste ungelesene der neun (`STONE_LORE`). Einträge ohne `pos` stammen aus 1.1 und gelten nur in Ruinen, `loreAt` nennt dort ihren Stein. Ist alles gelesen, entscheidet überall `loreAt`. `lore.read` speichert `{ by, tick, pos }`. Stand beim Sichern eine Figur im neuen Stein, räumt ihn `save/content-6/w3.js` weg.
- **Wasser.** Erzeugte Gewässer verhalten sich wie der Bach am Hof (11.4): Beide Geräte leiten denselben Wasserstand ab.
- **Generator 3 (Korrekturen W4 und W8, seit 1.2 für neue Geschichtswelten).** Dieselbe Wildnis mit vier Unterschieden, alle in `V3` in `world/features.js`. Der Spiegelsee hat höchstens Geländezelle 19, das Kammgebirge 25, und bis zum Ende der Angleichung steigt das Gelände ringsum höchstens einen Block je Schritt. Bäume stehen mindestens zwei Blöcke vom Weltrand. Höhlen enden acht Blöcke davor und halten vier Blöcke Abstand zur Hofhöhle. Ruinen versuchen es in 200 statt 100 von 256 Rasterzellen, Höhlen in 190 statt 128. `createWildGenerator` bekommt dafür `version`, je Fassung läuft eine eigene Instanz. Wer wissen will, ob eine Welt eine Wildnis hat, fragt `isWild(generator)`. Generator 0 bis 2 bleiben Zelle für Zelle gleich, `k24.test.mjs` hält die Prüfsummen von 2 und 3. Gerechnet über 400 Welten ([Bericht](berichte/k24/2026-12-28-04/BERICHT.md)): kein Überhang mehr, 3 statt 375 abgeschnittene Höhlen, keine schwebende Krone, im Mittel 5 statt 3 Ruinen, Glimmererz im Median 79 statt 126 Blöcke.
- **Wandernder Fund (Korrektur W8).** An den Tagen 2, 6, 10 … legt das System `find` (`sim/finds.js`) eine Former-Kiste 35 bis 85 Blöcke vom Hof, in jeder Geschichtswelt und jeder Generatorfassung. Das passiert mit dem Tageswechsel, zwischen `farmSystem` und `tradeSystem`, damit die Morgenkarte ihn schon kennt. Datensatz `find.main = { n, pos }`: `n` ist die laufende Nummer, `pos` null, wenn sich kein Platz fand. Steht `n` schon da, legt niemand einen zweiten, auch nicht nach Laden oder Gastgeberwechsel. Die alte Kiste verschwindet mit dem nächsten Fund, offen oder nicht. Geöffnet wird mit `cache.open` wie jede andere, die Beute kommt aus `FIND_LOOT` in `content/lore.js`, reihum nach `n`. `findCircle` liefert der Karte einen Kreis mit 12 Blöcken Radius, dessen Mitte je Achse 2 bis 7 Blöcke danebenliegt. Er verschwindet mit dem Öffnen. Wer den genauen Ort braucht, nimmt `findOf(records)`.
- **Messung.** Zeit je erzeugtem Teilstück und je Rundgang, dazu ein Vorschlag für die Weltgrenzen neuer Welten.

### 16.2 · Klang und Musik (7T)

`audio/music.js` erhält eigene Stücke je Ort (Hof, Dorf, Altwald, Spiegelsee, Kammgebirge und Mine, Dämmermoor, Himmelsinseln, Höhle) und für Feste. `audio/sounds.js` hängt Klänge für Dorf, Geschichte, Gaben, Wächter, Ballon, Blaupausen, Schatzkiste und Inschrift an und ordnet die Aktionsarten der Abschnitte 12 bis 16 in `KIND_SOUND` zu. Eine reine Hilfe `sceneOf({ placeId, festival, cave })` wählt die Szene. Die Integration reicht den Ort der eigenen Figur an `setScene`. Alle Läufe bleiben stumm.

### 16.4 · Pflanzen und Glimmerwesen (7F)

`content/farm.js` wächst auf etwa 40 Pflanzen mit Obstbäumen, Blumen, Kräutern und Glimmerpflanzen. `farm.fertilize { pos }` düngt ein Beet. Glimmerpflanzen und Glimmerwesen öffnen sich mit dem beendeten Finale. `pet[actorId]` hält das Glimmerwesen einer Figur, höchstens eines je Figur. Es folgt seiner Spielerin als Darstellung aus Figurenhaltung und Uhr. `farmUseOf` liefert zum Hinweis eine zweite Zeile `note` oder `{ none, hint }`, wenn nur etwas fehlt (H16).

### 16.5 · Küche, Werkzeug und Vorkommen (7G)

Gerichte wachsen auf etwa 40. `buff[actorId] = { kind, until }` hält eine Stärke auf Zeit (Tempo, eigenes Licht, Ausdauer), `buffOf(records, actorId, tick)` liest sie. Der Essensbonus gilt am gemeinsamen Tisch. Satt darf man dort nur essen, wenn `pos` den Tisch nennt und die andere höchstens `SHARED_DISTANCE` (4) Blöcke von ihm steht oder in den letzten `SHARED_WINDOW` Schritten an ihm gegessen hat, sonst `full` (H22). `sharedMeal(delta)` erkennt die Revision des Bonus, daraus kommen auf beiden Geräten Satz, Herz (`actors[i].heart`) und Klang. Bis dahin sagt der Hinweis am Tisch „zu zweit gibt es mehr“, gemerkt als `tisch` in `glimmer.hilfe`. Die Glimmerstufe der Werkzeuge wird erreichbar, Spitzhacke und Axt kommen hinzu. Das Abbauen gewachsener Blöcke kostet Kraft nach Block und Werkzeugstufe, selbst gesetzte Baustoffe bleiben frei. Die Läden führen Erz, Barren und Stammholz, damit jede Werkzeugstufe auch in Welten mit Generator 1 erreichbar ist.

- **Erz braucht sein Werkzeug (Korrektur H1).** `ORE_NEEDS` nennt die kleinste Spitzhacke: Eisenerz ab Kupfer, Glimmererz ab Eisen, sonst `no_tool`. Es zählt die beste Spitzhacke im Inventar der handelnden Figur. Ausgenommen sind Kupfererz, selbst gesetztes Erz und alles im Ort `kammgebirge` (Ader der Geschichte). Wo der Ort liegt, sagt `world.inPlace`: In `state.places` fehlen die Gebiete der Geschichte.
- **Preise (Korrekturen H1, H6, H4).** Kein Weg aus Kaufen, Herstellen und Verkaufen bringt Gewinn, und jedes der 60 Gerichte bringt das 1,25- bis 1,75-Fache seiner Zutaten. [Preisprüfung](tests/unit/preise.test.mjs) rechnet beides für alle Läden, die Versandkiste und alle Rezepte nach. Wer einen Preis, ein Rezept oder einen Laden ändert, lässt sie laufen. Werkzeuge und Waffen haben kein `sell`.

### 16.6 · Namen, Kleidung und Tageslänge (7N)

Der Name einer Figur gehört zu ihrem Aussehen und reist mit dem Spielstand. Dorftexte sprechen die Spielerinnen damit an und bleiben ohne Namen grammatisch richtig. Zusätzliche Kleidung öffnet sich über Laden, Webstuhl und Kapitelabschlüsse, der Stand liegt in einem gemeinsamen Datensatz der Welt. Die Tageslänge (10, 14 oder 20 Minuten je Spieltag) wird beim Anlegen einer Welt gewählt und steht im Spielstand. 14 verhält sich wie bisher.

**Stand nach der Lieferung 6D (`49cba83`).** `village.side { personId, stepId }` führt den aktuellen Schritt einer Nebengeschichte aus, ein veralteter `stepId` wird mit `not_needed` abgelehnt. Der Abschluss steht als `sideStory[personId] = { step: 'frei', done, reward }`. `village.festival` vermerkt nach dem Finale `fest.<jahreszeit>` und gibt beiden die gemeinsame Gabe. Kapitel `folgejahr` hat die Schritte `jahr`, `geschichten`, `frei`. Hedda, Mira und Pim wechseln nach dem Abspann Tagesziele. [Bericht](berichte/6d/2026-12-07-02/BERICHT.md)

### 16.7 · Baustoffe und Möbel (7B)

Die Blocktabelle wächst am Ende auf etwa 120 Arten. Farben entstehen aus Grundstoff und Farbstoff. Die Uhr ist ein Block mit Anzeige bei „Benutzen“. Neue Lampen leuchten über `world/light.js`. Die Gruppen der Leiste (Natur, Baustoff, Farbe, Möbel, Licht) stehen als Daten bei den Blöcken.

### 16.8 · Gefahr und Kampf (7K)

Schatten und Wesen entstehen auf der Gastgeberseite bestimmt aus Spieluhr und Weltzustand und reisen als gemeinsamer Zustand zum Gastgerät. Licht hält sie fern. Wer fällt, wacht über das Ergebnisfeld `move` (15.1) zu Hause auf und verliert Kraft, nie Gegenstände. Die Partnerin kann vorher mit dem Faden wiederbeleben. Wächter stehen zusätzlich als Figur in der Welt, der Weg über das Tagebuch und alle Fortschrittskennungen bleiben gültig. Bei „Friedlich“ gibt es weder Schatten noch Wesen.

- **Gefallene (Korrektur W11).** `play.js` gibt ihnen in `actors` `fallen: true`, ohne Gegenstand und Geste. `actorParts` zeichnet sie liegend. Solange die Frist läuft, steht über ihr eine `beacon`-Marke in ihrer Farbe.
- **Ruhe am Ziel (Korrektur W10).** `storyMarks(chapters, records, anchor)` in `sim/story.js` nennt die Marken der laufenden Kapitelschritte mit Radius: 6 Blöcke, am Wächterplatz 10, dazu beide Ballonkörbe nach der ersten Fahrt. `play.js` reicht sie als `marks` an `createCreatureSystem`. Wesen beachten Figuren in einem solchen Kreis nicht, und keines entsteht dort.
- **Waffen und Beute (Korrektur W5).** Leben und Schaden stehen in `content/creatures.js`: Schatten 4, Dornigel 5, Nebelkröte 4, Steinkäfer 7, Nebelfalter 3, Böenspatz 3 gegen Hand 1, Stab 2, Schwert 3, Schleuder 2, Glimmerlaterne 4 nur gegen Schatten. Nach einem Treffer berührt ein Wesen `REST_HIT` (1,5 s) lang nicht, eine längere Pause nach einer Berührung (`REST`, 8 s) bleibt. `CREATURES.loot` bekommt, wer den letzten Schlag setzt. Freundliche Wesen (`friendlyOf`: ohne Berührung oder nach ihrem Wächter beruhigt) sind kein Ziel, `combat.hit` lehnt mit `not_needed` ab. Wesen aus einem älteren Stand behalten ihr Leben. Gerechnet wird die Nacht mit `tests/kampf.mjs`. Das Kupferschwert reicht 2,8 statt 2,4 Blöcke, abweichend von „Reichweite bleibt“ im Eintrag: Mit 0,7 s Reaktion und 65 % Treffern gibt es damit im Mittel über 20 Würfe 3,3 / 2,6 / 4,9 Berührungen je Nacht (Welten 20261207 / 5 / 77), mit 2,4 wären es 8,0 / 4,5 / 8,1 statt der verlangten 3 bis 5. Der Stab (3,2) reicht weiter und liegt bei 3,0 / 1,8 / 3,6, die Glimmerlaterne bei 2,5 / 1,4 / 2,0 statt der im Eintrag genannten 1.
- **Wände und Hof (Korrektur W6).** `creatureStep` beachtet Figuren innerhalb der Hofgrenze (`config.creatures.safe`) nicht, der Stollen darunter liegt außerhalb. Eine Berührung zählt nur bei freier Sicht zwischen Wesen und Figur (`sees`, Schritte von 0,25), für alle Wesen. Wechselt ein Schritt schräg die Zelle, muss auch ein Weg über freie Zellen dazwischen führen, sonst berühren sich dort zwei Wände nur über Eck und die Kante ist zu. Dieselbe Abfrage (`reachOf`) gilt für Schwebewege und den Rückstoß. Schwebende Wege (`drift`) prüft `glide`: gerade, sonst einen oder zwei Blöcke höher, sonst bis 0,5 vor den ersten festen Block. Kommt das Wesen dabei weniger als `STUCK` voran, zählt `wary` wie am Rand eines Lichtkreises, nach drei Malen gibt es auf.
- **Heimleuchten (Korrektur G16).** Liegt die Körpermitte eines Schattens bei einer Überlegung höchstens `THREAD_GLOW` vom Zielpunkt eines aktiven Fadens, bleibt er stehen und berührt nicht. Bei der zweiten in Folge (`COMBAT.LIT`) vergeht er, und wer den Faden hält, bekommt seinen Funken. Leuchten beide, zählt der ältere Faden. Der Klang ist `combat.dispel`. Jedes Gerät merkt sich je Welt (`glimmer.schatten.`) die erste Nacht mit Schatten für den Satz auf der Morgenkarte und das erste Heimleuchten für die Meldung.
- **„Zum Hof zurück“ (Korrektur W9).** `travel.home {}` in `combatRules` setzt die eigene Figur über `homeOf` und `move` auf ihren Startplatz, kostenlos und jederzeit. Abgelehnt wird: `invalid`, `locked` (gefallen, oder eine Szene läuft), `not_ready` (Berührung vor weniger als 5 s, oder letzter Treffer an einem Wächter vor weniger als 30 s), `no_room`. Den Wächterkampf erkennt die Regel an `story[kapitel].encounter.at`, der Uhr des Treffers aus `story.strike`. Ältere Spielstände haben `at` nicht, dort sperrt erst der nächste Treffer. Wer im Bett lag, steht dabei auf. Das Spielmenü sendet sie über `play.goHome()`.
- **Wächter in Runden (Korrektur W2).** Der ganze Kampf steht in `story[kapitel].encounter`, die Felder nennt der Kopf von `sim/encounters.js`. `createGuardianSystem` rechnet ihn bei der Gastgeberin vor `createCreatureSystem`: `wartet`, bis beide stehen und höchstens zehn Blöcke entfernt sind → `ruhe` (1,2 s) → `warn` (die Fläche liegt fest) → Einschlag → `offen` → `ruhe` mit der anderen als Zielfigur. Der Einschlag kostet jede in der Fläche einen Mut und Kraft. In `offen` zählt nur der Schlag der Figur, die er nicht ansieht, beim Sturmwächter in der letzten Runde beide. Die Schale einer Runde bleibt stehen, wenn die Zeit abläuft oder jemand geht, gewonnene Runden bleiben immer. Ein Stand aus 1.1 mit `hits: 1` zählt als eine Runde. Zahlen, Flächen und Antworten stehen in `GUARDIANS` (`content/creatures.js`), die Zahl der Runden als `encounter.hits` im Kapitel. Schaden, Takt und Reichweite kommen aus `weaponDef`. `at` ist die Uhr des letzten Treffers oder Phasenbeginns, `travel.home` sperrt damit den Heimweg.
- **Wächter antworten (Korrektur G10).** Wählen beide dasselbe Falsche, leert `story.agree` die Stimmen und zählt `encounter.wrong.n`: Er schüttelt den Kopf, sein Satz steht im Tagebuch und in der Szene. Wählen beide richtig, entsteht `encounter.calm`, und `calmHolds(kind, …)` prüft alle halbe Sekunde die Handlung: `faden`, `seiten`, `nah`, `faeden`, `zusammen`. Nach drei Sekunden verneigt er sich, zwei Sekunden später bucht `completeStep` den Schritt. Weggehen schadet nicht. `story.peaceful` schaltet eine laufende Begegnung um, die Runden bleiben.
- **Anzeige am Wächter.** `guardianProps(chapters, records, anchor, tick)` liefert Phase, Flächen, Zielfigur, Kopfschütteln und Verneigung, `render/actors.js` zeichnet daraus. `guardianLine` ist der Satz im Spielbild (`hud.setFight`), `encounterText` der Text des Schritts im Tagebuch. Angewählt ist ein Wächter ab 5 Blöcken. „Schlagen“ zeigt der Hinweis erst, wenn `inReach` mit derselben Strecke wie `story.strike` (Auge bis Oberfläche) die Waffe reichen lässt, vorher „Näher heran“, und wenn `inView` nichts dazwischen findet, sonst „Etwas steht im Weg“. Für Wesen gilt dasselbe mit `hitGap` (Auge bis Mitte, wie `combat.hit`). Solange der Hinweis nicht „Schlagen“ heißt, bleibt die Taste still.
- **Reihenfolge in `creatureStep`:** vergehen, Faden, Ziel wählen (Hof und ruhige Kreise zählen nicht), berühren (freie Sicht, Pause), Wegstück mit Wandprüfung, entstehen.

### 16.9 · Karte und Geschichte (7M)

Die Karte zeigt ein Geländebild der besuchten Flächen. Eigene Markierungen sind gemeinsamer Zustand mit Obergrenze (Regeln in `sim/map.js`). Die Steinhälften leuchten nach Abstand und Ort. Gelesene Inschriften stehen im Tagebuch. Freundschaftsstufen schalten je Person Rezept, Ware oder Hofhilfe frei.

- **Dritte Stufe (Korrektur G23).** `FRIEND_UNLOCKS` hat 36 Zeilen, die dritte Stufe beginnt bei allen mit Ruf 20 (`STAGE3`). Eine höhere Stufe derselben Hilfeart ersetzt die niedrigere. Neu sind `find` (die Karte zeigt den wandernden Fund genau, `findCircle(records, seed, exact)`), `wishes` (`limit`: Wünsche zugleich, für G25) und `visit: 'all'` (Fabius nach jedem Besuch).

- **Verdiente Rezepte (Korrektur H5).** `RECIPE_GIFTS` in `content/people/unlocks.js` nennt je Zeile Rezepte, einen Hinweis und genau eine Bedingung: `quest` (Auftrag erledigt), `side` (Nebengeschichte zu Ende) oder `chapter: { id, step }` (Schritt in `done`). `storyOnly` lässt das Rezept in Welten ohne `story.kammgebirge` offen. `friendRecipeLock(recipeId, records)` wertet diese Tabelle und die Stufen aus, `craft.make` und `craft.start` lehnen mit `recipe_locked` ab. Gespeichert wird nichts, die Sperre folgt aus vorhandenen Datensätzen. Gesperrt sind nur neue Gerichte und die fünf Glimmerrezepte, bekannte Rezepte kommen nicht dazu.
- **Meldung.** `recipeNews(before, after)` nennt neu offene Rezepte zwischen zwei Ständen. `play.js` vergleicht dafür die Sammlungen aus `EARNING` vor und nach jedem Delta und reiht den Satz hinter die Freundschaftsstufen ein. Beide Geräte melden ihn.

### 16.10 · Stand nach der Lieferung 7T (`43b893e`)

[Bericht](berichte/7t/2026-12-07-01/BERICHT.md). Zehn Szenen: `hof`, `lindhain`, `altwald`, `spiegelsee`, `kammgebirge`, `daemmermoor`, `himmelsinseln`, `hoehle`, `fest`, `abspann`. `sceneOf({ placeId, festival, cave, credits })` wählt die Szene, `placeAt(places, pos)` den Ort. `play.js` bestimmt sie alle zwanzig Bilder für die eigene Figur. Als Höhle gilt die Wildnis außerhalb aller Orte unter einer festen Decke mehr als fünf Blöcke über den Füßen. Zwanzig neue Klangnamen hängen an `SOUNDS`. `KIND_SOUND` kennt alle Aktionsarten der Abschnitte 12 bis 16, `milestoneOf(delta)` erkennt Schritt, Kapitel, Gabe und gelöstes Rätsel aus dem Delta. Ein Fortschritt der Geschichte geht vor den Klang der Aktion. Gehört hat die Klänge noch niemand.

### 16.11 · Stand nach der Lieferung 7W (`44e72eb`)

[Bericht](berichte/7w/2026-12-07-02/BERICHT.md). Generator 2 liegt in `world/features.js` und `world/terrain.js` (`GENERATORS = [0, 1, 2]`). Generator 0 und 1 liefern Zelle für Zelle dasselbe wie zuvor. Die Ortsflächen der Standardwelt samt der Grundfläche der Himmelsinseln stehen fest im Generator, unter den Inseln bleibt das Gelände bis y 33.

- Blöcke hinter denen der Himmelsinseln: `block.former_stone`, `block.former_cache`, `block.former_cache_open`, `block.inscription` und sechs Wiesenpflanzen `block.wild_*`. Spielstände speichern Blockkennungen als Text, die Reihenfolge der Anhänge zwischen Paketen ist für sie unerheblich.
- `sim/wild.js`: `wildRules` mit `cache.open { pos }` (Ablehnungen `invalid`, `out_of_bounds`, `out_of_reach`, `cache_open`, `nothing_there`, Datensatz `cache['x,y,z'] = { by, tick }`) und `lore.read { pos }` (Datensatz `lore[loreId] = { by, tick, pos }`, schon gelesen wird ohne Datensatz angenommen). Hilfen `wildUse`, `cacheLoot`, `lootText`, `loreAt`, `loreText`, `loreJournal`. `content/lore.js` nennt 14 Inschriften und 10 Beutelisten.
- `play.js` fragt `wildUse` bei „Benutzen“, meldet Beute und Inschrifttext am HUD (lange Meldungen bleiben länger stehen) und nimmt `generatedWater(meta)` zu den Wasserquellen. Die Wiesenpflanzen zeichnet der deckende Durchgang als Ausschnitt.
- Neue Welten erhalten Generator 2 erst nach der Lieferung 6P, weil `storyPlacement` in `save/migrations.js` bisher nur Generator 1 annimmt.
- Messung: Erzeugung 0,14 ms je Teilstück bei 192² (Generator 1: 0,02 ms), Rundgang im Browser ohne Bild über 50 ms. Die Grenzen neuer Welten bleiben bei 192 × 64 × 192. 384² ist rechnerisch möglich (5127 Wasserquellen beim Laden, 54 ms), braucht aber vorher einen Lauf mit zwei Geräten.

### 16.12 · Stand nach dem Anschluss 7A und Fassung 1.0

[Bericht 7A](berichte/7a/2026-12-07-13/BERICHT.md), zusammengeführt in `d5282ae`. Die Partie spiegelt zusätzlich die Sammlungen `world`, `buff`, `mapSeen`, `mapMark`, `creature`, `fight` und `pet`. `RULES` enthält `combatRules`, `reviveRules`, `farmExtraRules` und `mapRules`. Nur bei der Gastgeberin laufen zusätzlich `createCreatureSystem()`, `createMapSystem({ places })` und `friendshipSystem`. Die Uhr der Partie liest überall die Tageslänge der Welt (`clockFor(dayLengthOf(records))`). `animalAt` in `hof.js` nimmt `reach` und bietet nur an, was die Regel annimmt.

**Fassung 1.0 (07.12.2026, `e964b26`).** `VERSIONS = { app: '1.0', protocol: 9, world: 1, place: 1, generator: 2 }`, lesbar sind Protokoll 9 und Generator 0 bis 2. Ein Gerät mit 0.95 und eines mit 1.0 lehnen einander am Protokoll ab, weil 1.0 neue Regeln, Sammlungen, Blöcke und Gegenstände spricht. Weltformat und Inhaltsstand 5 bleiben, eine Migration bestehender Welten ist nicht vorgesehen. Den Nachweis mit den Musterwelten aller Fassungen liefert 7Q. `STAGE.id` ist `'7'`, das Startmenü nennt die Fassung „Vollversion“. Einladungscodes beginnen mit `GLIM9-`.

### 16.13 · Stand nach der Abnahme 7Q, Vollversion auf `main`

[Bericht 7Q](berichte/7q/2026-12-07-22/BERICHT.md), zusammengeführt in `fc9ff94`, seit `655a49b` auf `main`.

- **Tageslänge beim Lesen der Uhr.** Seit 7N hat jede Welt ihre Tageslänge (10, 14 oder 20 Minuten). Wer aus einem Schritt Tag oder Uhrzeit liest, nimmt `timeOf(tick, dayLengthOf(records))` oder `clockFor(dayLengthOf(records))`. Ein Aufruf `timeOf(tick)` ohne Tageslänge rechnet mit 14 und ist nur für neue Welten bei Schritt 0 richtig (`worldStart` in `content/catalog.js`). Diese Fehlerklasse trat dreimal auf: `sim/farm.js` und `sim/creatures.js` (behoben in 7A), `ui/journal.js` (behoben in 7Q, `recordDay(tick, records)`).
- **Musterwelt der Vollversion.** `tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world` ist die erste Musterwelt mit Generator 2, Tageslänge 20, Karte, Markierung und Blöcken der Phase 7. Ihre `.expect.json` nennt `generator` und `dayLength`. Die reinen Prüfungen `7b`, `7m`, `7n` und `7w` lesen die Erwartung von dort, ohne Angabe gelten Generator 1 und Tageslänge 14.
- **Unterbrechung.** Die Welt hält an, solange die Verbindung getrennt ist. Ein Alleingang der Gastgeberin ist nicht vorgesehen. Das Tor `7q` prüft deshalb, dass nach einer Unterbrechung nichts doppelt und nichts verloren ist: der Gast geht nach der ersten Zustimmung, die Gastgeberin schließt ohne gemeinsames Sichern.
- **Prüfreihe.** `phase2-pruefen.py --phase 7` führt 59 Tore, am Ende `7a`, `7u-editor` und `7q`. Ein ganzer Lauf dauert knapp eine Stunde, `7q` allein knapp zehn Minuten.

### 16.14 · Vollbild (Fassung 1.0.1)

- **Fläche.** `ui/fullscreen.js`: `createFullscreen({ win, root, onChange, onError }) → { supported, active, label, toggle(), exit(), dispose() }`. Vollbild wird `.glim`, also Partie, Tafeln, Startmenü, Lobby und Baumeister zusammen. Neue Ansichten hängen deshalb innerhalb von `.glim`, sonst sind sie im Vollbild unsichtbar. Meldungen laufen über das HUD, nicht über `sys.notify`.
- **Wege.** Startmenü (`mountStart(…, { fullscreen: { label, run } })`), Spielmenü und Menüleiste „Spiel“. Die Knöpfe tragen `[data-act="fullscreen"]`, die Sitzung zieht ihre Beschriftung nach jedem Wechsel nach. Ohne Unterstützung im Browser fehlen sie.
- **Esc.** Im Vollbild fordert das Spiel `navigator.keyboard.lock(['Escape'])` an (Chrome, Edge). Esc bleibt damit Menü- und Schließtaste, langes Drücken beendet das Vollbild. Weil der Browser den Mauszeiger dann nicht mehr selbst freigibt, tut es `input.js` bei Esc. Ohne die Sperre beendet Esc zuerst das Vollbild.
- **Ende.** Schließen der App, ein anderes Fenster im Vordergrund und jedes Kürzel von fableOS beenden das Vollbild.

### 16.15 · Bild und Grafik (Korrekturen D3, D4, D7 bis D10, D12)

```text
stage.setView(n, haze = n)           Sichtweite in Teilstücken, wirkt sofort und führt fogFar mit, haze stellt den Dunst für sich · stats().view, stats().haze
renderer.setFog(far)                 Dunstgrenze in Blöcken
createStage / createRenderer({ onContext(kind) })     'lost' | 'restored' | 'failed'
stats().underwater                   Kamera steht im Wasser
play.view(next?) → 4 | 5 | 6         Sichtweite dieses Geräts lesen oder stellen, gemerkt unter glimmer.view
```

- **Größe.** Der ResizeObserver merkt nur das neue Maß. Zeichenfläche und Pixeldichte stellt `stage.js` unmittelbar vor dem nächsten Bild ein, sonst löscht die Größenänderung das Bild und es flackert.
- **Unter Wasser.** Liegt das Auge in einer Wasserzelle unter der Oberfläche, gilt `DIVE` aus `renderer.js`: dichter, blauer Dunst ab der Kamera, kein Himmel, kein Regen, kein Schnee. Der Wasserdurchgang zeichnet dann auch die Oberfläche von unten.
- **Grafikverlust.** Ein Verlust lehnt offene Aufnahmen ab, `capture()` lehnt ohne Kontext sofort ab. Bleibt das Bild 3 Sekunden sichtbarer Zeit weg oder scheitert der Neuaufbau, zeigt die Sitzung die Tafel „Das Bild ist weg“ mit `[data-act="reload"]`: sichern, dann Seite neu laden. Dass gesichert wird, steht nur da, wenn dieses Gerät speichern kann, sonst, wo der Stand bleibt oder dass er verloren geht (`reloadText`). Die Tafel gibt über `play.calm()` den gefangenen Mauszeiger frei. Sie liegt über jeder anderen Tafel, auch über der Pause (9.9), ein offenes Spielmenü geht zu. Was darunter liegt, auch die Partie, ist so lange `inert`. Alle Tasten gehören der Tafel (`panelKeys(…, { top: true })`), auch wenn darunter noch eine Szene beginnt. Im Hintergrund zählt die Zeit nicht.
- **Netz-Worker.** Antwortet der Worker bei offenen Aufträgen 5 Sekunden und 60 Bilder lang gar nicht mehr, übernimmt der Hauptfaden. Ein langsamer Worker, der noch antwortet, bleibt.
- **Figuren.** Feste Teile aller Figuren stehen in einem Instanzpuffer und kosten zusammen einen Zeichenaufruf. Durchsichtige und leuchtende Teile laufen weiter einzeln über `frame.later`. Figuren außerhalb des Bilds (Kugel mit `REACH` um die Hüfte) werden nicht gepackt, ihr Bewegungszustand läuft weiter. Wer eine Figur mit weiter ausladenden Teilen baut, prüft `REACH`.
- **Sichtweite.** Das Spielmenü bietet nah, mittel und weit (4, 5, 6 Teilstücke). Vorgabe: 4 auf Handys (grober Zeiger, kurze Bildschirmseite unter 600), sonst 6. Der Baumeister bleibt bei 6. Szenen mit `wide: true` (17.2) zeigen für ihre Dauer mindestens 6. Der gemerkte Wert ändert sich dabei nicht: `play.js` leitet die Sichtweite je Bild aus `player.wide()` ab, nach Ende, Überspringen, Abbruch und Rückkehr gilt also von selbst wieder das Gerät. Gewechselt wird hinter der Blende. Endet die Szene weich, gleitet der Dunst mit der Kamera zurück.

### 16.3 · Weitere Pakete

| Paket | Inhalt | Start |
| --- | --- | --- |
| 7F · Pflanzen und Glimmerwesen | Pflanzen auf etwa 40 mit Obstbäumen, Blumen, Kräutern und Glimmerpflanzen nach dem Finale, Düngen, je Spielerin ein Glimmerwesen | nach 5F-Schatten |
| 7G · Küche, Werkzeug und Vorkommen | Gerichte auf etwa 40 mit Stärken, Glimmerstufe der Werkzeuge, Spitzhacke und Axt, Abbauen kostet Kraft, Essen am Tisch, Erz und Holz für ältere Höfe | nach 6S |
| 7B · Baustoffe und Möbel | Blockarten auf etwa 120: Farben, Möbel, Lampen, Uhr, Tisch mit Funktion | nach 6FIN |
| 7K · Gefahr und Kampf | Schatten nachts und in Höhlen, Wesen je Gegend, Waffen, Fallen mit Aufwachen zu Hause, Wiederbeleben mit dem Faden, Wächter als Wesen, alles abschaltbar über „Friedlich“ | nach 6FIN und 5F-Schatten |
| 7N · Namen, Kleidung, Tageslänge | Namen der Figuren in Gesprächen, Kleidung aus Laden, Geschichte und Webstuhl, Tageslänge 10, 14 oder 20 Minuten, kleinere Sichtweite auf dem Handy | nach 6D |
| 7M · Karte und Geschichte | Karte mit Geländebild und eigenen Markierungen, leuchtende Steinhälften, gelesene Inschriften im Tagebuch, Freundschaft schaltet Rezepte und Hofhilfe frei | nach 6U |

## 17 · Cutscenes (23.12.2026)

Szenen sind Daten. Ein gemeinsames Modul spielt sie auf beiden Geräten ab. Wie man eine schreibt, steht in der Anleitung [Eine Szene schreiben](szene-schreiben.md), der Plan aller Szenen in [cutscenes.md](cutscenes.md). Dieser Abschnitt ist der Vertrag: Format, Datensätze, Aktionen und Schnittstellen.

### 17.1 · Dateien und Grundregeln

| Datei | Aufgabe |
| --- | --- |
| `content/scenes/index.js` | eine Zeile je Szenendatei, dazu dieselbe Datei im Store-Katalog (`catalog/spiele.js` · `parts`) |
| `content/voices.js` | Stimmen der Bewohner und Wächter |
| `scene/format.js` | Format: Vorlagen auflösen, prüfen, Ablauf |
| `scene/list.js` | alle Szenen als Liste, erlaubte Namen (`sceneRefs`, `allowedNames`) |
| `scene/setting.js` | Orte, Anker und Figuren einer Welt für Partie, Werkstatt und Prüfungen |
| `scene/timeline.js` | Zeitleiste: `compileScene`, `sceneAt`, `blockOverlay` |
| `scene/cast.js` | Laufwege über den Boden, Kurven, Drehen |
| `scene/shots.js` | Kameraeinstellungen und freie Sicht |
| `scene/picture.js` | Bild der Zeitleiste als Figuren, Gegenstände und Lichter der Darstellung |
| `scene/player.js` | Abspielen in der Partie und beim Wiedersehen |
| `sim/scenes.js` | Auslöser, Zustimmungen, Gedächtnis (Regeln) |
| `ui/scene.js` | Balken, Blende, Ortsname, Textfeld, Knöpfe |
| `render/props/scene.js`, `render/props/fest.js` | Gegenstände, Statisten, Teilchen, Festschmuck |
| `audio/speech.js`, `audio/voice.js`, `vendor/klatt-syn.js` | Laute und Takt, Klang der Stimmen, Synthesizer (MIT, Lizenztext in der Datei) |

1. **Alles auf der Zeitleiste ist eine Funktion der Zeit.** `sceneAt` liefert zu Abschnitt und Sekunde immer dasselbe Bild. Kein Zufall, keine Wanduhr.
2. **Szenen ändern den Spielstand nicht.** Blöcke, Figuren, Himmel und Wetter einer Szene gibt es nur im Bild. Einzige Wirkung auf die Welt sind der Ortswechsel davor (`move`) und die eigenen Datensätze `scene` und `sceneSeen`. Eine Entscheidung sendet die vorhandene Kapitelaktion.
3. `scene/format.js`, `list.js`, `setting.js`, `timeline.js`, `cast.js`, `shots.js`, `picture.js`, `sim/scenes.js`, `audio/speech.js` und alle Inhalte laden in Node ohne DOM.

### 17.2 · Format

Eine Szenendatei liefert mit `export default` ein Objekt. `validateScene(szene, refs)` prüft alles und nennt jede Stelle mit Grund, zum Beispiel `beats[2].camera.on: „niemand“ steht nicht in cast`. Unbekannte Felder sind Fehler.

**Stellen.** Überall, wo ein Ort steht, gilt eine dieser Formen:

| Form | Bedeutung |
| --- | --- |
| `'waechter'` | Anker am Ort der Szene, Mitte der Zelle, Höhe des Bodens |
| `'lindhain/market'` | Anker an einem anderen Ort |
| `'hedda'` | Person aus `cast`, ihr Fußpunkt im laufenden Bild |
| `['waechter', [2, 0, 1]]` | Stelle mit Versatz in Blöcken: x nach Osten, y nach oben, z nach Süden. Auch Kommazahlen. |
| `['ich', 'du']` | Mitte mehrerer Personen, auch mit Versatz: `[['ich', 'du'], [0, 2, 0]]` |

Als **Blickziel** (`look`, `target`, `thread`, `beacon`) zählt bei Personen die Brusthöhe und bei Ankern ein Block über dem Boden. Mit Versatz gilt genau die Stelle. `face` nimmt eine Stelle oder eine Gradzahl: 0 blickt nach Norden (−z), 90 nach Westen, 180 nach Süden, −90 nach Osten.

**Szene**

| Feld | Bedeutung | Vorgabe |
| --- | --- | --- |
| `id` | Kennung, klein, `a-z 0-9 . _ -`, höchstens 64 Zeichen. Bleibt für immer, sie steht in Spielständen. | Pflicht |
| `name` | Name im Tagebuch, höchstens 40 Zeichen | Pflicht |
| `place` | Ort, dessen Anker ohne Ortsnamen gelten | Pflicht |
| `after` | Auslöser, siehe 17.8 | Pflicht |
| `order` | Reihenfolge, wenn mehrere fällig sind, kleinste zuerst, dann nach `id` | 0 |
| `when` | Bedingung `{ peaceful?: true/false, done?: 'kapitel/schritt' oder Liste, open?: …, chosen?: 'person/antwort' oder Liste, unchosen?: … }`. `chosen` und `unchosen` fragen die Wahl einer Nebengeschichte ab (`'jorin/hof'`) | gilt immer |
| `cast` | Beteiligte: `{ ich: { at, face, hidden, gesture, hold, free }, … }`. Bewohner brauchen `at`: Wer gerade nicht unterwegs ist, hat im Spiel keinen Platz, und die Szene bräche ab. | Pflicht |
| `sky` | `{ hour }` Uhrzeit nur für die Szene | Uhr des Spiels |
| `weather` | `'sun'`, `'rain'`, `'storm'`, `'snow'`, `'fog'` oder `{ kind, strength }`. Stärke 0 bis 1, Nebel bis 2: Dann stehen Figuren und Blöcke als dunkle Umrisse vor einer hellen Wand, auch Laternen werfen kaum noch Schein. | Wetter des Spiels |
| `season` | Jahreszeit im Bild und in der Musik: `'spring'`, `'summer'`, `'autumn'`, `'winter'`. Für Szenen, die auch beim Wiedersehen in ihrer Jahreszeit spielen sollen. Zusammen mit `start` und `end: 'blende'` benutzen, sonst springt die Farbe von Gras und Laub. | Kalender des Spiels |
| `music` | Stück, `'still'` oder `'ort'` | `'ort'` |
| `blocks` | Blockgruppen `{ name: { at, cells: [[x, y, z]…], show, only } }`, siehe 17.6 | keine |
| `props` | Gegenstände, die von Anfang an dastehen | keine |
| `start`, `end` | `'weich'` oder `'blende'` | von selbst: weich, wenn alle Figuren und die Kamera nah an ihrem Platz im Spiel sind |
| `agree` | `false`: läuft ohne Zustimmung durch, ein Tippen überspringt sie (Feste, kurze Szenen) | `true` |
| `bars` | `false`: keine Balken | `true` |
| `alone` | `true`: keine unbeteiligten Bewohner im Bild | `false` |
| `swap` | `true`: Stehen beide im Spiel näher am `at` der anderen, tauschen `ich` und `du` in der ganzen Szene die Rollen. Für Schritte mit zwei Stationen (Rätsel zu zweit, Abschnitt 14): Jede ist im Bild dort, wo sie wirklich steht. | `false` |
| `wide` | `true`: weiter Blick. Die Szene zeigt mindestens sechs Teilstücke, auch auf dem Handy, das sonst vier zeichnet (16.15). Für Szenen, deren Motiv mehr als etwa 40 Blöcke entfernt liegt | `false` |
| `repeat` | `'tag'`: darf an jedem Tag wieder von selbst spielen | einmal |
| `beats` | 1 bis 40 Abschnitte | Pflicht |

**Beteiligte.** `ich` und `du` sind auf jedem Gerät verschieden: `ich` ist die Spielerin an diesem Gerät. `eins` und `zwei` meinen auf beiden Geräten dieselben (Gastgeberin zuerst). In einer Szene gilt entweder `ich`/`du` oder `eins`/`zwei`. Mit `ich`/`du` sehen beide Geräte spiegelverkehrte Rollen, jede sich selbst als `ich`. Dazu kommen die zwölf Bewohner und die fünf Wächter mit ihren Kennungen. Ohne `at` steht eine Figur dort, wo sie im Spiel steht (Spielfigur an ihrem Platz, Bewohner auf dem Tagesweg). Ein Wächter braucht `at`. Mit `free: true` darf eine Figur schweben (Ballon), sonst sucht sie den nächsten Boden. Ohne `face` blickt sie zur Mitte der anderen. `hidden: true` lässt sie erst mit `show` auftreten.

**Abschnitt**

| Feld | Bedeutung |
| --- | --- |
| `camera` | eine Einstellung oder eine Liste (17.4). Fehlt sie, hält die letzte weiter. Der erste Abschnitt braucht eine. |
| `say`, `text` | sprechende Person und Text. `text` ohne `say` ist Erzählung ohne Stimme und Porträt. |
| `as` | zu `say`: Name im Textfeld für jemanden, den man noch nicht erkennt, zum Beispiel `as: 'Stimme im Nebel'`. Die Stimme bleibt die der Person, das Porträt entfällt. |
| `move` | `{ person: stelle }` oder `{ to, via, speed, time, start, face, free, ease, near }`. `via` ist eine Liste von Stellen. `near` hält so viele Blöcke vor dem Ziel an. |
| `show`, `hide` | auftreten `{ person: true / stelle / { at, start, face } }` und verschwinden `['person']` oder `{ person: sekunde }` |
| `face` | sich zuwenden: `{ person: stelle }` oder `{ to, start, time }` |
| `gesture` | `{ person: 'nod' }`, `{ kind, start, target, time }` oder `null` (beenden) |
| `hold` | Gegenstand in der Hand: `{ person: 'block.lantern' }` oder `null`, bleibt bis zur Änderung |
| `sound` | Name, `{ name, start, at, gain }` oder Liste |
| `music`, `sky`, `weather` | wie bei der Szene, `sky: { hour, time }` und `weather: { kind, strength, time }` mit Übergang, `null` zurück zum Spiel |
| `fade` | `'zu'`, `'auf'`, `'weiss'` oder `{ to, start, time }` |
| `title` | Ortsname: Text oder `{ text, sub, start, time, low }`. `low: true` setzt ihn ins untere Drittel, wenn in der Mitte Figuren stehen. `sub` höchstens 40 Zeichen. |
| `build` | Blockgruppe in den echten Zustand bringen (17.6) |
| `props` | Gegenstände setzen, bewegen, mit `null` entfernen |
| `light` | `{ at, radius, strength, start, time }` oder Liste, bleibt bis zur nächsten Angabe |
| `thread` | Glimmerfaden `{ person: stelle }` oder `null` |
| `beacon` | Leuchtpunkt an einer Stelle oder `null` |
| `particles` | `{ kind, at, start, time, count, radius, color, size }` oder Liste, nur in diesem Abschnitt |
| `choice` | Entscheidung `{ chapter, step, options, wrong }`, siehe unten |
| `when` | Bedingung wie oben, der Abschnitt entfällt sonst |
| `time` | Mindestdauer in Sekunden |

**Entscheidung.** `choice: { chapter: 'altwald', step: 'waechter', options: { verbinden: 'Wieder verbinden', trennen: 'Ganz trennen' }, wrong }`. Die Schlüssel von `options` sind die Antworten des Kapitelschritts, die Texte frei. Beide wählen, das Spiel sendet `story.agree` mit `purpose: 'riddle'`. Bei gemeinsamer falscher Antwort steht der Satz aus `wrong` unter den Knöpfen, und beide wählen neu. Die richtige führt die Szene weiter, den Schritt erledigt erst die Handlung danach im Spiel (16.8). Texte und Sätze kommen aus `GUARDIANS[…].riddle`, damit Szene und Tagebuch dasselbe sagen.

- `wrong: 'Satz'` gilt für jede falsche Antwort.
- `wrong: { trennen: 'Dann stirbt sie. Denkt noch einmal nach.' }` gibt je Antwort einen eigenen Satz. Antworten ohne Eintrag bekommen die Vorgabe „Das war es nicht. Überlegt noch einmal gemeinsam.“
- Geprüft wird: Jeder Schlüssel steht in `options` (`unknown_answer`), jeder Satz hat 1 bis 140 Zeichen (`bad_text`), mindestens zwei Antworten, danach folgt noch ein Abschnitt, und die Szene hat Zustimmung.
- Eine Entscheidung gehört in einen Abschnitt mit `when: { peaceful: true }`, wenn es den Schritt nur im friedlichen Weg gibt.
- Ist der Kapitelschritt schon erledigt (Wiedersehen), entfällt der Abschnitt. Spätere Abschnitte dürfen mit `when: { done: … }` auf ihn bauen.

**Text.** Höchstens 140 Zeichen in der längsten Fassung. Anrede wie im Dorf: `{@ und &, kommt|Kommt} her.` setzt die Namen ein (`@` die eigene Figur, `&` die andere) und nimmt ohne Namen den Teil hinter dem Strich.

**Vorlagen.** Eine Datei mit `instances: [{ id, values: { … } }…]` ergibt je Eintrag eine Szene. `$name` in Texten, Schlüsseln und Werten wird ersetzt, eine Zeichenkette nur aus `$name` durch den Wert selbst (auch Liste oder Objekt). `values` neben `instances` sind Vorgaben. Jedes Feld der Szene lässt sich je Eintrag überschreiben.

### 17.3 · Zeitleiste

`compileScene(szene, env) → fertig` löst Stellen, Wege und Dauern auf. `sceneEnv({ world, anchor, raycast, records, actors, actorId, people, minute, reduced })` baut `env`. `sceneAt(fertig, abschnitt, sekunde, { aspect, full }) → Bild` liefert Kamera, Figuren, Text, Titel, Blende, Himmel, Wetter, Musik, Blöcke, Gegenstände und Lichter. Alle Felder stehen im Kopf der Dateien.

- Alles in einem Abschnitt beginnt gleichzeitig, verschoben um `start`. Der Abschnitt endet, wenn das Längste fertig ist: Weg, Geste, Fahrt, Bau, Klang, Titel, Text oder `time`.
- Ein Abschnitt mit Text wartet danach auf beide. Ohne Zustimmung (`agree: false`) bleibt er für die Lesezeit stehen (`readTime`).
- `folgen`, `nah`, `schulter`, `alle` und `fest` haben keine eigene Dauer, `fahrt` dauert 4 und `umkreisen` 5 Sekunden, wenn `time` fehlt. Ein Abschnitt nur mit Standbild dauert 2,5 Sekunden.
- Übergänge (`ease`): `gleich`, `an`, `aus`, `sanft` (Vorgabe).
- Endstand eines Abschnitts ist der Anfang des nächsten: Plätze, Blickrichtung, gehaltene Gesten, Gegenstände, Licht, Himmel, Wetter und Blende.
- Wer spricht, wendet sich den Spielfiguren zu, und sie sich ihm, wenn nichts anderes angegeben ist. Ohne eigene Geste bewegt sich die sprechende Person passend.

### 17.4 · Kamera und Bühne

| Einstellung | Felder | Wirkung |
| --- | --- | --- |
| `fest` | `at`, `look` | steht. Bewegt sich nur mit, wenn `at` oder `look` eine Person nennt. |
| `fahrt` | `from`, `to`, `look`, `via`, `lookTo`, `ease` | gleitet auf einer Kurve, der Blick wandert mit `lookTo` |
| `folgen` | `on`, `offset`, `look` | bleibt im festen Versatz zur Person, Vorgabe `[2.5, 2.4, 4.5]` |
| `umkreisen` | `around`, `angle`, `von`, `distance`, `height`, `look`, `ease` | kreist um Stelle oder Personen, positive Winkel gegen den Uhrzeigersinn |
| `nah` | `on`, `side`, `distance`, `height` | Gesicht |
| `schulter` | `from`, `on`, `side` | über die Schulter von `from` auf `on` |
| `alle` | `on: ['ich', 'du', …]`, `side`, `distance`, `height` | Gruppe im Bild |

Dazu bei jeder: `time`, `zoom` (Zahl oder `[von, bis]`), `shake` (Zahl oder `{ strength, start, time }`), `blend` (Sekunden weicher Übergang aus dem letzten Bild, sonst Schnitt), `side: 'links' | 'rechts'` und `free: true` (kein Heranrücken).

- Abstand und Bildwinkel ergeben sich aus Größe der Figuren und Seitenverhältnis. Eine Einstellung passt für Computer, Tablet, Handy hoch und quer.
- **Freie Sicht.** Gesprächseinstellungen probieren andere Seite, schrägere und höhere Stellen und rücken sonst heran. `umkreisen` sucht einen freien Bogen. `fest`, `fahrt` und `folgen` rücken nur heran, wenn sie auf eine Person blicken. Das Auge steckt nie in einem Block. Gegenstände (`props`) zählen dabei nicht: Ein großes Brot vor der Kamera verdeckt das Bild. `pruefen.mjs` meldet das als Bildhinweis.
- **Handy quer.** Ist die Fläche flach und breit, stehen Text und Antworten neben dem Bild statt darunter. `roomOf({ width, height, left, right }, choice)` in `scene/shots.js` nennt den freien Teil (`side`, `aspect`, `shift`): Alle Einstellungen rechnen mit dessen Seitenverhältnis, und `shift` schiebt die Bildmitte dorthin. Im fableOS-Fenster ist die Fläche nur 832 × 220 groß (Format `quer`), im Vollbild 844 × 390 (`vollquer`).
- **Weniger Bewegung.** Bei `prefers-reduced-motion` gibt es kein Wackeln, Fahrten stehen am Ziel, weiche Übergänge werden kurze Blenden.
- **Bühne.** `stage.look(pose, dt, kamera)` nimmt eine fertige Kamera an. `stage.preload`, `stage.ready`, `stage.boost` laden entfernte Orte hinter der Blende, `stage.overlay` zeigt Zellen nur im Bild anders.

### 17.5 · Figuren und Haltungen

- Gesten des Spiels: `wave`, `heart`, `thumbs`, `come`, `look` (mit `target`), `laugh`, `sit`, `dance`, `hug` (beide gleichzeitig, höchstens 2,5 Blöcke auseinander).
- Nur in Szenen: `talk`, `nod`, `no`, `startle`, `kneel`, `carry` (zu zweit tragen), `lift` (hochhalten), `prost` (im Sitzen den Becher heben, danach sitzt die Figur weiter), `reigen` (beim Gehen Hand in Hand hintereinander). `sit`, `dance`, `kneel`, `carry`, `lift`, `prost` und `reigen` halten bis zur nächsten Geste. Gehen beendet alle außer `carry`, `lift` und `reigen`. `clap` (klatschen, zehn Sekunden) nutzen auch die Gäste eines Fests im Spiel (G21).
- Wächter: `schlafen`, `erwachen`, `aufrichten`, `beruhigen`, `sprechen`. Jede hält ihre Endhaltung.
- Laufwege führen über den Boden um Hindernisse (`findPath`). Gibt es keinen Weg, geht die Figur geradeaus und die Prüfung meldet es. Schritte klingen von selbst. Tempo 2,6 Blöcke je Sekunde. Zu einer Person hin endet der Weg 1,4 Blöcke vor ihr, mit `near` in jedem gewünschten Abstand, auch vor einer Stelle.
- Bewohner, die nicht mitspielen, gehen im Hintergrund ihrem Tag nach. Wer im Weg stünde, fehlt im Bild. Wesen, Schatten und Glimmerwesen des Spiels sind ausgeblendet. Ein Wächter, dessen Schritt gerade ansteht, steht dagegen im Bild an seiner Marke. Soll er noch fehlen, gehört er mit `hidden: true` in `cast` (Beispiel: `spiegelsee-schleuse.js`).

### 17.6 · Fläche, Blöcke und Gegenstände

- **Fläche.** `mountScene(root, { onNext, onSkip, onChoose, onMenu })` zeigt, was `set(bild)` bekommt. Leertaste, Eingabe, Klick und Tippen führen weiter, X überspringt, 1 bis 4 wählen, Esc öffnet das Spielmenü. Auf dem Handy quer stehen Text, Antworten und Knöpfe am Rand neben dem Bild (17.4), damit das Gesicht frei bleibt. Eine Szene ohne Zustimmung (`agree: false`) beendet ein Tippen erst nach zwei Sekunden: Wer springend in ein Gebiet läuft, drückt noch die Leertaste. HUD, Touch-Flächen und Namensschilder sind über `.glim-in-scene` ausgeblendet.
- **Blockgruppen.** `blocks: { bruecke: { at: 'bruecke', cells: […], show: 'block.air' } }` zeigt die Zellen anders als die Welt, hier noch ohne Brücke. `show` gilt für alle, `[x, y, z, 'block.id']` für eine Zelle. Mit `only: 'block.plank'` zählen nur Zellen, in denen in der Welt gerade dieser Block steht. Was Spielerinnen dort selbst gebaut haben, bleibt so im Bild stehen. Weil die Szene **nach** dem Schritt spielt, steht in der Welt schon der neue Zustand. `build: { bruecke: { time: 3, order: 'mitte', sound: 'block.set' } }` geht Zelle für Zelle zum echten Block über, mit `to: 'block.id'` zu einem anderen. Reihenfolgen: `liste`, `zurueck`, `unten`, `oben`, `mitte`, `zugleich`. Die Versätze der Kapitel sind aus `content/places/*.js` importierbar (`ALTWALD_BRIDGE_OFFSETS`, `SPIEGELSEE_GATE_OFFSETS`, `DAEMMERMOOR_GATE_OFFSETS`), weitere stehen in `content/chapters/*.js`.
- **Gegenstände.** `props: { name: { kind, at, to, via, start, time, ease, yaw, turn, size, mode, text, glow, count, radius, color, riders, tie } }`. Der Name bleibt über Abschnitte gleich, spätere Angaben ergänzen ihn. `turn` dreht in Grad je Sekunde. Was schon in `props` der Szene steht, liegt seit einer Weile da: Ein Ballon mit `mode: 'liegen'` ist zusammengefallen. Erst im Abschnitt gesetzt, fällt er vor den Augen der beiden zusammen. `tie: stelle` spannt eine Schnur vom Gegenstand dorthin (`null` löst sie), `glow: [von, bis]` lässt das Leuchten über `time` des Gegenstands gleiten, sonst über den ganzen Abschnitt.

| `kind` | Besonderes |
| --- | --- |
| `ballon` | `mode`: `fliegen` (Vorgabe), `trudeln`, `liegen`. `riders: ['ich', 'du']` stellt beide in den Korb. Danach mit `riders: []` oder ohne den Ballon stehen sie, wo er war: mit `show: { ich: stelle }` neu hinstellen. |
| `kleinerballon` | Pims Ballon |
| `gabe` | `mode`: Kennung der Gabe (`formstab`, `wasserform`, `steinruf`, `lichtsaat`, `freiform`), schwebt und leuchtet mit `glow` |
| `glimmstein`, `glimmhaelfte` | `glow` 0 bis 2, Hälfte mit `mode: 'links'` oder `'rechts'` |
| `brot`, `karte` | `karte` rollt sich auf, `mode: 'gerollt'` bleibt zu, `'oben'` entrollt ein zweites Blatt nach oben mit den Himmelsinseln |
| `glocke` | `mode: 'laeuten'` |
| `tafel` | `mode: 'stein'` für eine Steintafel, `'wand'` hängt ohne Pfosten an einer Wand |
| `vogel`, `fisch` | `count`, `radius`, Vögel mit `mode: 'sitzen'` (einzelne blicken nach `yaw`), Fische mit `mode: 'springen'` |
| `drachen` | Drachen mit Schweif, `mode: 'liegen'` flach im Gras, mit `tie` an der Hand |
| `angel` | Rute in Richtung `yaw`, `tie` ist der Schwimmer, `mode: 'zucken'` zieht `count`-mal |
| `wagen` | Planwagen, Deichsel nach vorn (−z), die Räder drehen sich mit dem Weg. `glow` über 0 hängt eine Laterne an den Bug |
| `schrift` | Zeile aus `count` Former-Zeichen, die nacheinander erscheinen, `mode`: `hell` oder `dunkel` |
| `schale` | dampfende Suppe, `mode: 'leer'` |
| `blume` | Beet aus `count` Ringelblumen im Umkreis `radius`, `glow` 0 bis 2 |
| `biene` | Schwarm mit `count` und `radius`, `mode: 'traube'` hängt als Klumpen |
| `schatten` | verirrte Schatten, `count` bis 24, `radius`. `mode: 'leuchten'`: Einer nach dem anderen steigt als Licht auf |
| `laterne` | `mode`: `stehend` (Vorgabe), `stange`, `haengend` (`at` ist der Haken), `glow` 0 (aus) bis 2 |
| `korb` | `mode`: `aepfel` (Vorgabe), `kuerbis`, `korn`, `kohl`, `blumen`, `brot`, `leer` |
| `girlande` | `at` ist die Mitte zwischen den Enden, `radius` die halbe Länge, `yaw: 0` verläuft von Westen nach Osten. `mode`: `wimpel` (Vorgabe), `blueten`, `laternen`, dazu `count` und `glow` |
| `blumen` | Beet mit `count` Blüten im Ring bis `radius`. `mode: 'leuchten'` lässt sie von der Mitte nach außen aufgehen |
| `festtafel` | gedeckte Tafel mit Bank auf beiden Seiten, `radius` ist die halbe Länge. Wer sitzt, steht mit `free: true` 0,98 neben der Mitte auf y 0,36 und zeigt `sit` |
| `festbaum` | geschmückter Pfahl, `mode`: `blueten` (Vorgabe) oder `ernte`, `glow` |
| `lichtstrom` | läuft von `at` über `via` nach `to`, die Spur bleibt stehen |

Teilchen: `funken`, `staub`, `splitter`, `wolken`, `blueten`, `blasen`, `blaetter`, `nebel` (flache Schwaden). Farben als `[r, g, b]` von 0 bis 255.

### 17.7 · Stimmen und Klang

- `content/voices.js` gibt jeder Person ihre Stimme: `pitch`, `rate`, `swing`, `tract`, `hiss`, `breath`, `tilt`. Hedda, Brannik und Pim tragen die Werte der Hörprobe, Vorgabe sind 15 % Rauschen.
- `audio/speech.js` macht aus Text einen Zeitplan (`planOf`), `shownAt` deckt den Text im selben Takt auf, `audio/voice.js` rechnet den Klang. Text der Spielfiguren und Erzählung bleiben stumm.
- Eigener Kanal: Es spricht höchstens eine Stimme, sie verdrängt keinen Klang. Stimme, Klänge und Musik teilen sich **einen** `AudioContext` (`audio/context.js`).
- Dorfgespräche benutzen dieselben Stimmen. Regler „Stimmen“ im Spielmenü (`audio({ voice })`). Bei 0 kommt das frühere „hm-hm“ zurück.
- Der Worker aus 11.6 rechnet die Sätze, `voice.prepare` bestellt den nächsten. Ein Satz ohne Vorlauf beginnt, sobald er fertig ist.
- Musik wird unter Sprache leiser (`music.duck`).
- Klänge für Szenen: `scene.crash`, `scene.shatter`, `scene.deepbell`, `scene.bell`, `scene.birds`, `scene.rock`, `scene.storm`, dazu alle aus `audio/sounds.js`. Regen und Donner einer Szene kommen von selbst aus ihrem `weather` (11.6). Mit `at` klingt es aus der Richtung der Stelle.

### 17.8 · Auslöser, Regeln und Abspielen

| `after` | Beginnt |
| --- | --- |
| `{ chapter, step }` | wenn der Kapitelschritt erledigt ist |
| `{ world: 'neu' }` | in einer frischen Welt, in der ersten Spielminute |
| `{ region: 'altwald' }` | wenn eine Figur das Gebiet zum ersten Mal betritt |
| `{ scene: 'altwald.erwachen' }` | nach einer anderen Szene, auch wenn diese übersprungen wurde |
| `{ hug: true }` | nach der gemeinsamen Umarmung |
| `{ festival: 'spring' }` | beim Fest der Jahreszeit im Jahr danach, mit dem gemeinsamen Moment (G21), solange jemand am Marktplatz steht |
| `{ side: 'hedda' }` | wenn die Nebengeschichte der Person fertig ist |
| `{ build: 'bild' }` | wenn dieser Bau aus `VILLAGE_BUILDS` steht, ab 18 Uhr, sobald jemand am Ort der Szene ist (G25) |

**Datensätze.** `scene.meta = { run, known }`, `scene.main = { id, run, beat, who, far, moved, open, dark, there, next, skip }` nur während einer Szene, `sceneSeen[id] = { day, how }` mit `how` aus `gespielt`, `uebersprungen`, `alt`, `aus`, `fehler`. Beide Sammlungen sind gespiegelt. Bestehende Welten kennen sie nicht: `scene.sync` vermerkt beim ersten Öffnen jede Szene, deren Auslöser schon gilt, als `alt`. Sie steht im Tagebuch und spielt nie von selbst. Dasselbe gilt für Szenen, die eine spätere Fassung mitbringt.

**Aktionen.** `scene.sync { off? }`, `scene.start { sceneId, who, probe? }`, `scene.resume { who }`, `scene.ready { run, stage }`, `scene.next { run, beat }`, `scene.skip { run, on }`, `scene.fail { run }`. Bedeutung und Ablehnungen stehen im Kopf von `sim/scenes.js`.

**Übergang in den Abspann.** Ist die letzte fällige Szene vorbei, öffnet sich der Abspann schon unter ihrer schwarzen Schlussblende (`player.closing()`). Das Spielbild blitzt dazwischen nicht auf. Liegt „Bitte hochkant“ oder „Das Bild ist weg“ darüber, wartet er, bis die Tafel zugeht (`covered()`, 9.10). Ob noch eine Szene kommt, sagt `sceneRules.ahead`: Sie läuft oder ist fällig. `due` allein genügt nicht, weil es während einer laufenden Szene `null` ist.

**Ablauf.** Die Gastgeberin fragt alle zehn Bilder nach der nächsten fälligen Szene und startet sie. Steht jemand mehr als 24 Blöcke vom Szenenort entfernt, werden beide Bilder schwarz, die Regel versetzt die Figur, beide laden die Umgebung, dann geht die Blende auf. Szenen mit einer Entscheidung versetzen schon ab 2,5 Blöcken, weil die Kapitelaktion echte Nähe verlangt. Der Szenenort ist der Anker aus `cast.ich.at`. Bei einer Entscheidung liegt er deshalb **höchstens zwei Blöcke von der Marke des Kapitelschritts**.

Abschnitte ohne Text spielt jedes Gerät sofort weiter, an einem Text warten beide. Solange `scene.main` besteht, steht die Spieluhr. Nach Neuladen, Abbruch oder Gastgeberwechsel beginnt der laufende Abschnitt neu. Eine Szene, die sich nicht zeigen lässt, endet mit `scene.fail` und einer Meldung, das Spiel läuft weiter. Allein in der Welt genügt die eigene Zustimmung. Beginnt eine Szene in derselben Revision wie ein Ortswechsel (Ballonfahrt) oder gleich danach, übernimmt jedes Gerät alle Figurenplätze aus dem bestätigten Stand, denn bei stehender Uhr kommt kein Schritt mehr nach.

### 17.9 · Tagebuch

Die Seite „Szenen“ zeigt alle gesehenen Szenen, auch die als `alt` vermerkten. „Ansehen“ spielt sie auf diesem Gerät, ohne Datensätze und ohne Wirkung auf die Welt.

### 17.10 · Werkzeuge und Prüfungen

| Werkzeug | Aufruf | Zweck |
| --- | --- | --- |
| Reine Prüfung | `node plan/glimmertal/tests/szenen/pruefen.mjs <id>… \| alle \| probe` | Format, Anker, Wege, Auslöser und Bild in allen Formaten, dazu dieselbe Szene mit allen Dorfbauten, wenige Sekunden je Szene |
| Werkstatt | `/plan/glimmertal/werkstatt/index.html` am Server der Arbeitskopie | ansehen, spulen, Kamera übernehmen |
| Szenentor | `sperre.py node plan/glimmertal/tests/browser/szene.mjs <id>… \| alle \| probe [--bericht <ordner>] [--kurz] [--gefahren] [--bauten]` | echte Partie mit zwei Profilen, Bilderbögen in vier Formaten |
| Systemtor | `browser/cs-system.mjs` | Blende, Uhr, Abbruch, Gastgeberwechsel, alte Welten, Bildrate |
| Werkstatttor | `browser/cs-werkstatt.mjs` | Bedienung der Werkstatt |
| Prologtor | `browser/cs-prolog.mjs` | neue Welt über das Startmenü, ganzer Prolog mit allen Szenen, Umarmung stört nicht |
| Spiegelseetor | `browser/cs-spiegelsee.mjs` | ganzes Kapitel mit allen Szenen, friedlich (verschiedene, falsche und richtige Antwort in der Szene) und mit Gefahren (Kampf nach der Szene) |
| Finaletor | `browser/cs-finale.mjs [--teil ansehen\|springen]` | Ballonfahrt bis Folgejahr am Stück: friedlich angesehen, mit Gefahren übersprungen und unterbrochen, nahtloser Übergang in den Abspann |
| Abnahmetor | `browser/cs-abnahme.mjs [--weg kampf\|friedlich\|alt] [--ab <station>] [--bis <station>] [--stand <Weltdatei>]` | eine neue Welt vom Absturz bis zum letzten Fest: alle Szenen über ihre echten Auslöser, Wächter mit Mausklick und „Abbauen“ besiegt, letztes Gespräch jeder Nebengeschichte im Dorffenster, zwei Gastgeberwechsel, zwei Unterbrechungen, alle Szenen noch einmal aus dem Tagebuch. `alt` setzt Welten früherer Fassungen fort |
| Alle Texte | `node plan/glimmertal/tests/szenen/texte.mjs [datei]` | jeder gesprochene Satz in der Reihenfolge der Geschichte |
| Einzelbilder | `sperre.py node plan/glimmertal/tests/szenen/bilder.mjs <id> [--format hoch,quer] [--abschnitt 2,3] [--zeit 0.1,0.6,1]` | Bogen aus der Werkstatt ohne Partie, nach `.lokal/bilder/`, zum Nachstellen der Kameras |

- `tests/szenen/welt.mjs` baut zu jeder Szene eine Welt, in der ihr Auslöser gerade gilt: `sceneWorld(szene, { scenes, peaceful, day, hour, names })`, `playedWorld(kapitel, schritt)`, `open(stand)`.
- `tests/szenen/sicht.js` · `bildHinweise(fertig)` meldet verdeckte oder abgeschnittene Motive, auch hinter Gegenständen (`props`), und Figuren, die in Blöcken, Gegenständen oder ineinander stehen. Das Szenentor prüft zusätzlich, dass Textfeld, Antworten und Knöpfe das Gesicht der sprechenden Figur frei lassen.
- `tests/szenen/probe.js` enthält die Probeszenen. Sie benutzen jeden Baustein und werden nicht ausgeliefert. `globalThis.glimmerProbe = { scenes: […] }` vor dem Start reicht Prüfszenen in eine Partie.
- **Schalter.** `localStorage['glimmer.scenes'] = 'aus'` bei der Gastgeberin schaltet Szenen ab. `lib.mjs` setzt ihn für alle Prüfungen, damit keine Szene fremde Abläufe unterbricht. Mit `openContext(browser, { scenes: true })` laufen sie.
- **Szenenlotse.** `GLIMMER_SZENEN=1` vor einem beliebigen Tor schaltet die Szenen ein, und der Lotse in `lib.mjs` bedient sie auf beiden Geräten: Er überspringt sie, eine übersprungene Entscheidung trifft das Tor wie bisher im Tagebuch. `GLIMMER_SZENEN=ganz` spielt alle durch und antwortet richtig, der Kapitelschritt ist danach schon erledigt. Tasten der Prüfung warten so lange, gehaltene Tasten und das offene Tagebuch stellt er danach wieder her. Jede Szene steht im Protokoll. So prüft ein Tor, dass Kapitel und Szenen zusammen laufen, ohne dass es dafür geändert wird.
- Prüfhaken der Partie: `film()`, `scenes()`, `viewScene(id)`, `startScene(id)` (nur Gastgeberin, ohne Auslöser).
- Die ganze Reihe: `phase2-pruefen.py --phase 8 <lauf>`.

## 18 · Inhaltsstand 6 und Fassung 1.2 (Korrekturen, k21)

### 18.1 · Zahlen

| Zahl | Wert | Bedeutung |
| --- | --- | --- |
| `VERSIONS.app` | `1.2` | ohne neue Nummer böte der Store kein Update an |
| `VERSIONS.protocol` | `11`, lesbar nur `11` | 1.1 (Protokoll 10) und 1.2 lehnen einander vor dem ersten Weltdatum ab, am Einladungscode (`GLIM10-…`) und an der Nachricht `hello`. Beide Seiten lesen, wer aktualisieren muss |
| `CONTENT`, `WORLD.content` | `6` | Inhaltsstand neuer Welten |
| `VERSIONS.generator` | `3`, lesbar `0` bis `3` | neue Geschichtswelten entstehen mit `WORLD.storyGenerator` 3 (W4, 16.1), bestehende behalten ihren |

Alle Pakete der Stufen 3 und 4 teilen sich diese Zahlen. Kein weiteres Paket ändert `versions.js` oder `CONTENT`.

### 18.2 · Ablauf beim Öffnen einer älteren Welt

1. Beide Geräte gleichen den gespeicherten Stand ab wie immer.
2. Die Gastgeberin rechnet die Umstellung zur Probe (`rehearseLift` in `save/lift.js`): Delta bilden, auf eine Kopie anwenden, wie eine geladene Welt prüfen, dasselbe Delta in einer Simulation wie der der Partie einspielen und denselben Stand verlangen. Ein zweites Heben darf nichts mehr ändern.
3. Dann legt `store.backup()` den alten Stand als eigene Welt „<Name> (vor dem Update)“ ab. Derselbe Stand ergibt keine zweite Kopie, ein Speicher ohne Dauer bekommt keine. Ist der Name schon vergeben, heißt sie „(vor dem Update 2)“ und so weiter. Stellt jemand eine solche Kopie selbst um, heißt die umgestellte Welt in derselben Revision „<Name> (weitergespielt)“ (`store.liftedName()`): „(vor dem Update)“ trägt nur, was es ist.
4. Die Partie beginnt. Ihre erste Revision ist die Umstellung (`sys.content`): genau das geprobte Delta, eingespielt mit `play.lift(delta)` über denselben Weg wie beim Gast. Es geht wie jedes andere ins Journal beider Geräte. Der Gast rechnet nichts selbst.
5. Erst danach gilt, was der Gast inzwischen geschickt hat. Er spielt schon, während die Gastgeberin sichert: Seine Wünsche warten in `net.early` und treffen auf die umgestellte Welt.
6. Die Gastgeberin schreibt sofort einen Schnappschuss. Erst wenn er steht, meldet sie „umgestellt“.

Scheitert Schritt 2 oder 3, beginnt keine Partie, und eine Tafel nennt den Grund (`LIFT_TEXT` in `session.js`). Bricht das Gerät oder die Verbindung zwischen 3 und 4 ab, liegt der alte Stand unverändert da, und das nächste Öffnen holt die Umstellung nach.

### 18.3 · Einen Schritt eintragen

Jeder Eintrag des Korrekturplans, der bestehende Welten ändert, hat eine Datei unter `save/content-6/`. `index.js` legt die Reihenfolge fest: `p2`, `g15`, `g6`, `w1`, `w3`, `g2`. Ein Paket füllt nur `run` in seiner Datei. Zwei Pakete berühren so nie dieselbe Datei. Braucht ein weiterer Eintrag einen Schritt, kommen eine Datei, eine Zeile am Ende der Liste und ein Platz in `parts` (`catalog/spiele.js`) dazu.

```js
export default Object.freeze({
  id: 'g15',                       // bleibt für immer, steht danach in world.info.patched
  needs: Object.freeze(['lindhain']),   // Orte, die da sein müssen; sonst wartet der Schritt
  run(ctx) {
    const at = ctx.placeOf('lindhain').origin;
    const cells = BRUNNEN.map(({ pos, from, to }) => ({ pos: pos.map((n, i) => n + at[i]), from, to }));
    if (cells.some(({ pos, from }) => ctx.edited(...pos) || ctx.getBlock(...pos) !== from)) return null;   // hier nichts zu tun
    return { blocks: cells.map(({ pos, to }) => ({ pos, blockId: to })) };
  },
});
```

- `run: null` heißt: noch nicht gebaut. Der Schritt bleibt offen und läuft nach, sobald es ihn gibt, auch in Welten, die schon auf Stand 6 stehen.
- `ctx` trägt `state`, `blocks`, `getBlock`, `edited`, `placeOf` und `figures`. Frühere Schritte derselben Umstellung sind in `state.records` und `getBlock` eingerechnet. `ctx` ist bis in die Tiefe eingefroren (Kopien): Direktes Schreiben, auch `sort()` oder `push()` auf einer Liste daraus, wirft einen `TypeError` und bricht die Umstellung schon in der Probe ab. Einen Datensatz baut der Schritt neu: `{ ...alt, step: 'saat' }`. Die Felder beschreibt der Kopf von `content-6/index.js`.
- Ergebnis: `{ blocks?: [{ pos, blockId }], records?: [{ collection, id, value }] }` oder `null`. Auch `null` gilt als erledigt. `{ later: true }` lässt den Schritt offen: Gerade steht etwas im Weg, das beim nächsten Öffnen fort sein kann (Figur auf dem Platz des Brunnens, `g15.js`).
- Verboten, und die ganze Umstellung bricht ab (`WorldError` `content.6.<id>`, `bad_step`): eine Zelle mit eigener Änderung der Welt überschreiben, eine Zelle oder einen Datensatz zweimal schreiben, `world.info`, `actors`, `clock` oder `lastActions` schreiben (`reserved`), Werte, die JSON nicht unverändert übersteht (`NaN`, `undefined`, `Date` …), leere oder verbotene Namen, `run` als `async`, unbekannte Blöcke, Zellen außerhalb der Welt.
- Keine Uhr, kein Zufall, nichts Gerätespezifisches.
- `blockEdits` enthält auch, was das Spiel selbst gesetzt hat (Tore, Krone, Wasserläufe). Ein Schritt kann das nicht von Bauten der Spielerinnen unterscheiden und lässt beides stehen.
- Die Baupläne der Orte (`places`) und die Figuren ändert ein Schritt nicht. Steht eine Figur im Weg (`ctx.figures`), bekommt ihre Zelle Luft, unter einem Wasserspiegel Wasser (`w1.js`).

`world.info.patched` ist die sortierte Liste der erledigten Kennungen. Neue Welten beginnen mit Stand 6 ohne `patched`: Sie haben alles schon aus dem Code, dort läuft kein Schritt. Ausnahme: Testwelten des Baumeisters ohne Platz für alle Gebiete beginnen auf einem niedrigeren Stand, dort laufen die Schritte. Was eine Umstellung nicht braucht, ist kein Schritt: Regeln, die einen alten Datensatz weiter verstehen, sind einfacher und gehen vor.

### 18.4 · Einen Schritt prüfen

```bash
node --test plan/glimmertal/tests/unit/k21.test.mjs                 # Vertrag, Abbruch, zweimal heben, alle gebauten Schritte über die Musterwelten 1.1
node --test plan/glimmertal/tests/unit/<paket>.test.mjs             # eigene Prüfung: was der Schritt ändert und wann er nichts tut
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k21.mjs    # Umstellung, Kopie, kein Platz, Code aus 1.1, Gast baut oder geht während der Sicherung
```

In der eigenen Prüfung hebt `liftOf(state, { steps: [schritt] })` nur mit dem eigenen Schritt, `rehearseLift(state, { validate, steps })` mit Prüfung des Ergebnisses. Die anderen Schritte braucht es dafür nicht.

**Musterwelten 1.1** (`tests/fixtures/saves/tal-*-1.1`), geschrieben vom Code des Commits `9709e0c2`:

| Welt | Stand | Darin |
| --- | --- | --- |
| `tal-frueh-1.1` | Tag 3, Prolog auf `glimmerfaden` (G6), Tageslänge 14 | Beete, Truhe, drei Bauvorschläge, offene Lieferung, Heddas Auftrag angenommen, eine Zustimmung am Glimmerfaden |
| `tal-mitte-1.1` | Tag 3, Spiegelsee, Tageslänge 10 | friedlich aus, Schleusenwächter einmal getroffen, eigene Blöcke auf der Brunnenfläche (G15) und auf der Bank vor dem Rathaus (G14), eine Figur am Platz des künftigen Stamms (P2) |
| `tal-weit-1.1` | Tag 53, Folgejahr, Winter, Tageslänge 20 | alle Gaben und Aufträge, sechs Nebengeschichten fertig, zwei mittendrin, drei Feste, fünf eigene Bienenstöcke, Fässer (fertig und laufend), Obstbäume, reife und verdorrte Pflanzen, Tiere ohne Trog, Glimmerwesen, Waffe in Versandkiste und Truhe, Ruine mit Kiste und Inschriften, Blaupause, Haus am Fuß des Leuchtbaums, versetzter Story-Stein |

`node plan/glimmertal/tests/fixtures/saves/welten-1.1.make.mjs` rechnet sie neu und vergleicht Byte für Byte, mit `schreiben` legt es sie neu ab. Die Dateien ändern sich nicht mehr: Fehlt ein Fall, baut die Prüfung ihn aus einer der Welten nach oder der Erzeuger bekommt eine weitere Welt.

### 18.5 · Fallen zwischen den Einträgen

Einzelheiten stehen in [korrekturen.md](korrekturen.md) am jeweiligen Eintrag unter „Hinweis aus k21“. Wo ein Eintrag noch „Protokoll 9 → 10“ oder „Protokoll 10“ nennt, gilt 11.

| Einträge | Worauf achten |
| --- | --- |
| P2, G17 | Figuren in der neuen festen Zelle des Herzblocks (62, 54, −54). Für die Simse am Spiegelsee löst es `w1.js` mit Wasser bis zum Spiegel und Luft darüber |
| G15, G4 | neue Anker in gespeicherten Orten: `fallbackAnchors` greift dort nicht |
| W2, G10 | dieselben `encounter`-Daten. Gelöst in k27: Ein Stand aus 1.1 mit `hits` oder zwei gleichen falschen Stimmen läuft ohne Umstellungsschritt weiter (16.8) |
| G4, G5, G6 | dieselbe Kapitelfolge und `openNext` in `sim/story.js` (vorher `nextRecord`, Abschnitt 14) |
| G22 | Bedingung des Schritts `jahr` gegenüber gespeicherten Ständen: erledigt, `jahr` endet mit dem ersten `village.talk`. Wer auf `jahr` steht, rückt beim nächsten Gespräch vor, auch wenn schon alle zwölf erzählt sind |
| G2 | Figuren an der Stelle neuer Räder und Pegel: `g2.js` macht ihre Zellen frei, das System setzt die Steine später wieder ein. Steht schon ein eigener Block dort, bleibt er (Abschnitt 14) |
