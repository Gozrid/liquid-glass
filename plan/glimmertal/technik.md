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
        │   └── actors.js             Figuren, Tiere, Bewohner und Gesten zeichnen
        ├── sim/
        │   ├── actions.js        [S] Befehle ordnen, prüfen, einmalig anwenden
        │   ├── movement.js       [S] Bewegung und Kollision im festen Zeitschritt
        │   ├── inventory.js      [S] Materialmengen und Gegenstandsübertragungen
        │   ├── clock.js          [S] Uhr, Kalender, Schlaf und Energie
        │   ├── farm.js           [F] Felder, Tiere, Ernte, Wetterfolgen
        │   ├── water.js          [F] Quellen, Gräben und Schleusen
        │   ├── crafting.js       [K] Rezepte, Küche und Werkzeuge
        │   ├── trade.js          [K] Kasse, Läden und Versand
        │   ├── village.js        [D] Tagesabläufe, Wege, Ruf und Aufträge
        │   ├── story.js          [G] Kapitelbedingungen, Entscheidungen und Gaben
        │   ├── encounters.js     [G] Wächter, kooperative Rätsel, friedliche Variante
        │   └── building.js       [S] Bauvorschläge, Mehrblockaktionen und Blaupausen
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
        │   ├── lobby.js          [N] Einladung, Antwort und Verbindungszustand
        │   ├── input.js          [U] Maus, Tastatur und Touch in Absichten übersetzen
        │   ├── hud.js            [U] Werkzeug, Schnellleiste, Energie und Meldungen
        │   ├── avatar.js         [U] Figuren-Editor und Gestenrad
        │   ├── journal.js        [U] Tagebuch, Karte und Kapitelentscheidungen
        │   └── photo.js          [U] Aufnahme auf Wunsch nach fableOS „Bilder“ schreiben
        ├── audio/                [T] erzeugte Klänge und Musik
        │   ├── sounds.js             Spielereignisse und Hörposition
        │   └── music.js              generative Musik für Orte und Tageszeiten
        └── content/
            ├── catalog.js        [I] ausgelieferte Definitionen zusammenstellen
            ├── blocks.js         [W] stabile Blockkennungen und Materialeigenschaften
            ├── farm.js           [F] Pflanzen, Tiere und Jahreszeiten
            ├── recipes.js        [K] Gegenstände, Rezepte und Preise
            ├── people/           [D] je eine Datei pro Person, z. B. hedda.js
            ├── places/               lokale Koordinaten und benannte Spielorte
            │   ├── weidenhang.js [B]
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
| `render/mesh.js` | `buildMesh(input) → {chunkPos,jobId,opaque,transparent}` | Beide Teilnetze enthalten `positions: Float32Array`, `normals: Int8Array` (Achsenwerte −1/0/1), `material: Uint16Array`, `light: Uint8Array` und `indices: Uint32Array`. Positionen sind relativ zum Teilstück. Das Material bestimmt die Atlas-Kachel, die Texturkoordinaten ergeben sich aus Flächennormale und Blockposition. |

**Teilstücke.** Version 1 verwendet 16³ Zellen. `floor(n/16)` liefert die Teilstückkoordinate auch westlich des Ursprungs. Der lokale Index ist `x + 16*(z + 16*y)`. Endliche Weltgrenzen stehen im Spielstand. Die Gastgeberin lehnt Aktionen außerhalb ab. Die Simulationsabfrage soll Rand und Untergrund so begrenzen, dass Figuren die Welt nicht verlassen. Die Mesh-Abfrage darf außerhalb liegenden Raum für sichtbare Außenflächen als Luft lesen.

**Worker.** `world.meshInput(chunkPos,jobId)` liefert zwei zusammenhängende Felder `blocks: Uint16Array` und `light: Uint8Array` mit 18³ Einträgen einschließlich Nachbarrand. Aufbau wie beim Chunk mit Kantenlänge 18 und um eins versetzten Indizes. Das obere Halbbyte von `light` ist Himmelslicht, das untere lokales Licht (je 0–15). Der Renderer sendet Kopien zum Worker und behält die Originaldaten der Welt. Beim Ändern eines Randblocks die betroffenen Nachbarstücke neu einreihen. Aufträge pro sichtbarem Teilstück zusammenfassen. Ein Ergebnis gilt nur für die aktuelle Sitzung, einen noch sichtbaren Chunk und dessen neueste Auftragsnummer. Opake Geometrie zuerst zeichnen, durchsichtige Flächen danach. Bei WebGL-Kontextverlust CPU-Welt behalten und nach Wiederherstellung sichtbare Puffer neu aufbauen.

**Zeit und Licht.** Startwert für die Simulation sind 20 Schritte/s auf der Gastgeberin. Rendering folgt lokal `requestAnimationFrame`. Auf dem Gastgerät interpoliert der Renderer die empfangenen Positionen. Die Gastgeberin prüft Bauwünsche gegen die gültige Figurenposition. Nach Pause oder Tabwechsel den verstrichenen Zeitraum verwerfen. Grundlicht folgt dem Himmelszugang, lokale Quellen breiten sich bis zu lichtundurchlässigen Blöcken aus. Ein Nachtwechsel ändert die Himmelsfarbe und -intensität. Lampen- und Blockänderungen aktualisieren den betroffenen Bereich. Sichtweite, Renderauflösung und Zahl ausstehender Jobs je Gerät messen. Rätsel und Pflanzen verwenden gemeinsame Simulationswerte.

Die Materialtabelle für Mesh-Aufträge wird beim Worker-Start einmal per `init {materials}` übergeben. Sender und Worker verwenden die Palette aus `content/blocks.js` in identischer Reihenfolge. Die erste Sichtprobe nutzt die dort definierten Eigenschaften für fest, durchsichtig und lichtdurchlässig.

## 4 · Sitzung und Protokoll

`session.js` führt die Zustände `menu → lobby → syncing → playing → paused`. Aus `paused` führt eine neue Verbindung wieder über `syncing`. `saving` friert beim gemeinsamen Beenden die Zielrevision ein. `builder` ist vom Menü allein erreichbar. `closed` beendet jeden Zweig. Jede asynchrone Rückmeldung gehört zu einer Sitzungsinstanz. Verspätete Zusagen eines vorherigen Beitritts oder eines geschlossenen Fensters werden verworfen.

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
| B | `validatePlace(value,blocks) → place`, `createDraft(place) → {apply,undo,redo,toPlace}`, `mountBuilder(root,{place,world,renderer,loadDraft,putDraft,onTestWorld}) → dispose` | Ungültige Dokumente liefern einen Fehler mit Feld und Grund. `toPlace()` gibt eine unabhängige Kopie zurück. `onTestWorld(place)` übergibt den gewählten Entwurf an die Sitzung. |
| N | `mountLobby(root,{peer,onConnected,onBack}) → dispose`, `createSync({peer,store,onReady,onPause}) → {begin,dispose}` | Die Lobby betreut den Codeaustausch. Sobald beide Kanäle offen sind, übernimmt die Sitzung Peer und Synchronisation. Das Entfernen der Lobbyansicht lässt den übergebenen Peer offen. |
| P | Speicheraufrufe aus Abschnitt 5 als Promises | In Phase 0 verwendet die Integration für einen laufenden Koop-Test einen flüchtigen Weltstand und dauerhafte Editorentwürfe. Ab Phase 1 stellt der IndexedDB-Speicher dieselbe Sitzung nach einem Neustart wieder her. |
| I | `mountStart(root,{onOpen,onJoin,onBuild}) → dispose` | Nur bereits integrierte Wege sind im lokalen Store-Stand anwählbar. Aus dem Spiel oder Editor führt der Rückweg wieder ins Startmenü. |

Für die erste Bauprobe reichen `block.air`, `block.grass`, `block.stone` und `block.plank`. Bei `block.set` setzt die Gastgeberin den Zielblock nur, wenn er leer, erreichbar und frei von Figuren ist und Material vorhanden ist. Bei `block.remove` muss das Ziel erreichbar und abbaubar sein. Ungültige oder außerhalb der Welt liegende Positionen liefern ein abgelehntes Ergebnis. R und U testen die Vorschau gegen dieselben Beispielkoordinaten, S den Materialverbrauch gegen denselben Bauwunsch.
