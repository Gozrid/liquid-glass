# Review Glimmertal 1.0 · Bedienung und Baumeister

Kürzel BED, 22.12.2026, Stand `main` (Vollversion 1.0).

## Gesamturteil

Die Oberfläche ist sorgfältig gestaltet. Tafeln, Startmenü und Tagebuch sind lesbar, die Flächen meist groß genug, und fast jede Ablehnung hat einen eigenen Satz. Es fehlen zwei Dinge für Neulinge: eine Erklärung der Steuerung und der Hinweis, dass die Geschichte nur über einen Knopf im Tagebuch weitergeht. Technisch stören vor allem zwei Fehler: Am Computer gehen Klicks in Tafeln verloren, während die andere läuft oder baut, und nach dem Drehen des iPads liegen fast alle Aktionsflächen außerhalb des Bildes.

19 Befunde: 0 kritisch, 5 hoch, 7 mittel, 7 niedrig.

## Was gut ist

- Im Startmenü, in der Lobby und in den Tafeln sind die Bedienflächen mindestens 44 Pixel groß. Ausnahmen sind die Fensterknöpfe von fableOS (13 × 13) und die Plätze der Schnellleiste auf dem Handy (32 × 32).
- Kontraste: Im dunklen Thema liegt fast jeder gemessene Text über 4,5 zu 1. Knapp darunter liegen nur drei Texte im Inventar (4,24 bis 4,49).
- Die Lobby erklärt den Codetausch in zwei nummerierten Schritten.
- Weltnamen, Figurennamen und Markierungen kommen als Text ins Bild. Die Draufsicht der Blaupausen baut SVG nur aus geprüften ganzen Zahlen (`sim/building.js:268`). Eine HTML-Einschleusung habe ich nicht gefunden.
- Ist das Fenster vergrößert, passt es sich dem Drehen richtig an.
- Ein Tippen mit dem Finger geht in Chromium auch dann nicht verloren, wenn die Seite gerade neu gebaut wird (60 von 60).

## Geprüft

- Gelesen: alle Dateien in `ui/` und `builder/`, dazu `session.js`, `play.js` und `glimmer.js`.
- Bedient, in Chromium ohne Fenster und stumm: Startmenü und Lobby, eine neue Welt und die Musterwelt der Vollversion zu zweit, Spielmenü, Inventar, Werkbank, Tagebuch mit allen Seiten, Figuren-Editor, Abspann, Morgenkarte, Baumeister.
- Größen: Computer 1440 × 900 und 900 × 600, iPad Air quer und hoch, Handy hoch und quer. Touch ist simuliert.
- Helles und dunkles Thema: Das Spiel selbst bleibt dunkel, nur der Fensterrahmen wechselt.

## Nicht geprüft

- Echte Geräte, Safari und Firefox. Bildschirmtastatur, Kerbe und Home-Balken des iPads sind nur am Code angesehen.
- Trackpad-Gesten, andere Tastaturlayouts, Vorleseprogramme.
- Gestenrad, Dorfgespräch und Laden sind nur gelesen, nicht im Bild geprüft. Dasselbe gilt für Karten beim Hinfallen und im Bett.
- Wahl zwischen zwei Ständen: nur gelesen, siehe SPEI-10.

Skripte liegen in `skripte/`, Ausgaben in `ausgaben/`, Bilder in `bilder/`.

## Hoch

### BED-01 · Nach dem Drehen des iPads liegen Abbauen, Setzen, Springen und Menü außerhalb des Bildes

- **Schwere:** hoch · **Art:** technisch · **Beleg:** nachgestellt
- **Fundstelle:** `assets/js/os/wm.js:312` (`onViewport` verschiebt ein normales Fenster nur, statt es zu verkleinern), `glimmer.js:22` (Fenster 1100 × 720)
- **Was passiert:** Spiel auf dem iPad quer öffnen und das Gerät hochkant drehen. Das Fenster bleibt 1100 Pixel breit, das Bild ist nur noch 820 breit. Neun Flächen sind nicht mehr zu erreichen: Abbauen, Setzen, Springen, Kamera, Annehmen, Vorschlag, Benutzen, Faden und Menü. Abhilfe schafft nur der grüne Fensterknopf mit 13 × 13 Pixeln. Bild: `bilder/drehen-hochkant.jpg`, Ausgabe `07.txt`.
- **Vorschlag:** `onViewport` begrenzt Breite und Höhe auf die freie Fläche. Oder Glimmertal öffnet auf Touch-Geräten gleich vergrößert, das nutzt auch den Bildschirm besser.

### BED-02 · Am Computer gehen Klicks in Tafeln verloren, während die andere läuft oder baut

- **Schwere:** hoch · **Art:** technisch · **Beleg:** nachgestellt
- **Fundstelle:** `play.js:1349` und `ui/journal.js:777` (Karte wird bei jeder Bewegung neu gebaut), `play.js:297`, `play.js:303` und `ui/hud.js:1607` (Inventar und Tafeln bei jeder Bestandsänderung, auch der anderen)
- **Was passiert:** Zwischen Drücken und Loslassen ersetzt das Spiel den Knopf, der Klick trifft dann nichts. Eine Rückmeldung gibt es nicht. Gemessen mit „Meine Position“ auf der Karte, je 20 Klicks, und mit einem Gegenstand im Inventar:

| Lage | Dauer des Klicks | angekommen |
|---|---|---|
| Karte, andere steht | 80 und 150 ms | 40 von 40 |
| Karte, andere läuft | 40 ms | 19 von 20 |
| Karte, andere läuft | 80 ms | 14 von 20 |
| Karte, andere läuft | 150 ms | 10 von 20 |
| Karte, andere läuft | 250 ms | 2 von 20 |
| Inventar, andere steht | 150 ms | 15 von 15 |
| Inventar, andere setzt und baut ab (3,7 Änderungen je Sekunde) | 150 ms | 9 von 30 |

  Auch das Namensfeld für Markierungen wird dabei etwa fünfmal je Sekunde ersetzt. In Chromium bleiben Text und Fokus erhalten. Ob die Bildschirmtastatur des iPads das mitmacht, ist offen (Vermutung).
- **Vorschlag:** Nur geänderte Teile aktualisieren: Figurenpunkte auf der Karte verschieben, Mengen im Inventar austauschen. Als kleine Lösung den Neubau aufschieben, solange ein Zeiger gedrückt ist.

### BED-03 · Das Spiel erklärt seine Steuerung nirgends

- **Schwere:** hoch · **Art:** fachlich · **Beleg:** nachgestellt · deckt sich mit GES-10
- **Fundstelle:** `session.js:678` (Spielmenü ohne Hilfe), `ui/start.js:97`; die einzige Hilfezeile steht im Baumeister (`builder/editor.js:224`)
- **Was passiert:** Eine neue Welt beginnt mit dem Spielbild. WASD, Leertaste, E, Q, F, R, T, V, G und P stehen weder im Startmenü noch in der Lobby, im Spielbild oder im Spielmenü. Eine Ausnahme ist „J“ am Tagebuch, dazu kommen Hinweise am Fadenkreuz, sobald man etwas anvisiert. H und F1 bewirken nichts. Am Tablet tragen die Flächen Namen, aber „Vorschlag“, „Annehmen“ und „Faden“ sagen Neulingen nichts.
- **Vorschlag:** Punkt „Steuerung“ im Spielmenü, je nach Gerät mit Tasten oder Flächen. Beim ersten Start einmal kurz einblenden.

### BED-04 · Niemand sagt, dass die Geschichte nur über einen Knopf im Tagebuch weitergeht

- **Schwere:** hoch · **Art:** fachlich · **Beleg:** nachgestellt · deckt sich mit GESCH-03
- **Fundstelle:** `play.js:1348`, `content/chapters/prolog.js:19` und `:28`, `ui/journal.js:471`
- **Was passiert:** Das Spielbild sagt „Trefft euch am Landeplatz“. Beide stehen dort, und es geschieht nichts. Weiter geht es erst, wenn beide im Tagebuch „Kapitel beginnen“ drücken.
  - Stimmt eine zu, erscheint bei der anderen im Spielbild nichts. Den Stand sieht sie nur im eigenen Tagebuch (`09.txt`).
  - Schritt 2 führt in die Irre: „Haltet die Hälften zusammen: Ein heller Faden verbindet euch“ klingt nach der Taste T oder der Fläche „Faden“. Der Faden ist da noch gesperrt. Die Sperre meldet: „Den Glimmerfaden erhaltet ihr im Prolog auf Weidenhang.“ Auch hier hilft nur „Zustimmen“ im Tagebuch.
- **Vorschlag:** Am Schritt im Spielbild steht „Im Tagebuch zustimmen“ mit Taste oder Fläche. Nach der ersten Zustimmung zeigt es „Die andere ist bereit, du fehlst noch“.

### BED-05 · „Testwelt“ im Baumeister wirft ungesicherte Änderungen ohne Warnung weg

- **Schwere:** hoch · **Art:** technisch · **Beleg:** nachgestellt
- **Fundstelle:** `builder/editor.js:636`, `session.js:487`
- **Was passiert:** Hof öffnen, umbauen, nicht sichern, „Testwelt“ drücken. Der Baumeister schließt sofort. Beim nächsten Öffnen steht der alte Entwurf da, Status „unverändert“ (`06.txt`). „Menü“ fragt in derselben Lage nach. Die Änderungen stecken nur noch in der Testwelt, und die löscht der nächste Testlauf (`session.js:430`). Auch beim Schließen des Fensters fragt niemand nach (am Code belegt, `glimmer.js` · `onClose`).
- **Vorschlag:** Vor der Testwelt den Entwurf sichern oder dieselbe Frage wie bei „Menü“ stellen.

## Mittel

### BED-06 · Das Spielmenü ist nur halb offen: Esc schließt es nicht, und die Figur läuft weiter

- **Schwere:** mittel · **Art:** technisch · **Beleg:** nachgestellt
- **Fundstelle:** `session.js:679`, `ui/input.js:231`
- **Was passiert:** Ein zweites Esc bleibt ohne Wirkung. W bewegt die Figur hinter dem Menü (im Versuch rund drei Blöcke). Die Leertaste löst den markierten Knopf „Weiter“ nicht aus. E öffnet das Inventar unter dem Menü (`bilder/menue-ueber-inventar.jpg`). Alle anderen Tafeln halten die Tasten fest.
- **Vorschlag:** Das Spielmenü nutzt wie die anderen Flächen `panelKeys`, Esc schließt es.

### BED-07 · Die Morgenkarte verschwindet beim Laufen sofort, und ein Klick darauf baut das Haus ab

- **Schwere:** mittel · **Art:** technisch · **Beleg:** nachgestellt (Abspann: am Code belegt)
- **Fundstelle:** `ui/hud.js:1157`, `ui/hud.js:1161`, `play.js:585`; Abspann `play.js:1346`
- **Was passiert:**
  - Wer am Morgen eine Lauftaste hält, sieht die Karte 18 Millisekunden statt 12 Sekunden. Die Tastenwiederholung schließt sie (`10.txt`).
  - Bei eingefangenem Mauszeiger trifft der Klick die Welt. Im Versuch verschwand eine Holzplanke der Hauswand, die Karte blieb stehen (`07.txt`).
  - Der Abspann öffnet sich ebenfalls von selbst, ohne den Zeiger freizugeben. Seine Knöpfe sind dann mit der Maus nicht erreichbar.
- **Vorschlag:** Beide Flächen geben beim Öffnen den Zeiger frei (`calm()`), wiederholte Tasten zählen nicht. Die Morgenkarte gehört in `viewOpen`.

### BED-08 · Sichert die andere, schließen sich bei der Gastgeberin Figuren-Editor und Tafeln

- **Schwere:** mittel · **Art:** technisch · **Beleg:** nachgestellt
- **Fundstelle:** `session.js:628`, `play.js:1410`
- **Was passiert:** Die Gastgeberin gestaltet ihre Figur, die andere drückt „Gemeinsam sichern“. Der Editor verschwindet ohne Hinweis, die Auswahl ist verloren (`05.txt`).
- **Vorschlag:** Beim Sichern nur die Uhr anhalten und offene Flächen stehen lassen.

### BED-09 · Auf dem Handy im Querformat ist das Spiel nicht bedienbar

- **Schwere:** mittel (das Handy ist laut Plan nur Nebengerät) · **Art:** technisch · **Beleg:** nachgestellt
- **Fundstelle:** `glimmer.js:22` (`minH: 440`), Lage der Touch-Flächen in `ui/input.js`
- **Was passiert:** Bei 844 × 390 liegt die Schnellleiste unter dem Bildrand, das Dock verdeckt Abbauen und Springen. Im Startmenü lässt sich „Anlegen“ nicht erreichen. Auch vergrößert ragen Faden und Vorschlag oben aus dem Bild. Hochkant ist alles erreichbar. Bilder: `handy-quer-frisch.jpg`, `handy-quer-neue-welt.jpg`, `handy-quer-vergroessert.jpg`.
- **Vorschlag:** Unter 500 Pixeln Höhe vergrößert öffnen und die Flächen in zwei niedrigen Reihen anordnen. Oder einen Hinweis „Bitte hochkant halten“ zeigen.

### BED-10 · Fotos lassen sich am iPad nicht aufnehmen

- **Schwere:** mittel · **Art:** fachlich · **Beleg:** am Code belegt
- **Fundstelle:** `ui/input.js:53` und `:391`, `session.js:689`
- **Was passiert:** Fotos gibt es nur über die Taste P. Es fehlen eine Touch-Fläche und ein Menüpunkt. Der Bericht zu 1U sah das Foto für das iPad im Spielmenü vor, das ist nicht umgesetzt. Der Store wirbt mit Fotos.
- **Vorschlag:** „Foto aufnehmen“ ins Spielmenü.

### BED-11 · Die Karte nennt Himmelsrichtungen, das Spielbild kennt keine

- **Schwere:** mittel · **Art:** fachlich · **Beleg:** am Code belegt, Karte im Bild geprüft
- **Fundstelle:** `ui/journal.js:87`, `:263`, `:653`
- **Was passiert:** Eigene Markierungen stehen mit „23 Blöcke Richtung Nordosten“ in der Liste. Im Spielbild gibt es keinen Kompass, und der eigene Punkt auf der Karte zeigt keine Blickrichtung. Orte und Ziele der Geschichte stehen in der Legende nur als Zahlen wie „16 / 24 / -13“. Die eigene Position zeigt das Spielbild nicht.
- **Vorschlag:** Pfeil statt Punkt für die eigene Figur, kleiner Kompass bei der Uhr, Abstand und Richtung auch für Orte und Ziel.

### BED-12 · 73 Rezepte an der Werkbank ohne Suche und ohne „jetzt herstellbar“

- **Schwere:** mittel · **Art:** fachlich · **Beleg:** nachgestellt
- **Fundstelle:** `ui/panels.js`, `content/recipes.js`
- **Was passiert:** Die Liste ist 2111 Pixel hoch, davon sind 444 zu sehen. Es gibt Gruppen, die größte hat 24 Einträge. Herstellbares ist farbig abgesetzt, steht aber verstreut. Das Spiel hat 167 Gegenstände. Auch das Inventar hat keine Suche und keine Beschreibung, wofür etwas gut ist.
- **Vorschlag:** Filter „Herstellbar“ und ein Suchfeld. Beim Antippen ein Satz zur Verwendung.

## Niedrig

### BED-13 · Im Dorfladen geht jeder Tipp nur für ein Stück

- **Schwere:** niedrig · **Art:** fachlich und technisch · **Beleg:** am Code belegt
- **Fundstelle:** `ui/village.js:175`, `play.js:607`
- **Was passiert:** Zwanzig Saaten brauchen zwanzig Tipps, die Versandkiste hat dagegen eine Mengenwahl. Tippt die Gastseite schneller, als die Verbindung antwortet, verfällt ab dem fünften Tipp jeder weitere ohne Meldung.
- **Vorschlag:** Mengenwahl wie an der Versandkiste.

### BED-14 · Der Abspann blättert allein weiter und lässt sich nicht anhalten

- **Schwere:** niedrig · **Art:** fachlich · **Beleg:** nachgestellt
- **Fundstelle:** `ui/credits.js:36`, `:289`
- **Was passiert:** Alle 7 Sekunden kommt die nächste Seite, auch bei „Bewegung reduzieren“ (`08.txt`). „Zurück“ hilft nur für weitere 7 Sekunden.
- **Vorschlag:** Bei reduzierter Bewegung oder nach „Zurück“ nicht mehr von selbst blättern.

### BED-15 · Texte nennen am Tablet Tasten, die es dort nicht gibt

- **Schwere:** niedrig · **Art:** fachlich · **Beleg:** am Code belegt · teils GESCH-25
- **Fundstelle:** `ui/hud.js:1430`, `ui/avatar.js:446`, `ui/hud.js:1440`
- **Was passiert:** „Hol sie mit dem Faden (T)“ erscheint gerade dann, wenn es schnell gehen muss. Im Gestenrad steht „Esc schließt“. Dazu ein Grammatikfehler: „Die andere kann dich … wieder aufhelfen“.
- **Vorschlag:** Bei Touch den Namen der Fläche nennen. „Die andere kann dir … wieder aufhelfen“.

### BED-16 · Was „Friedlich“ bewirkt und ob es an ist, steht nicht da

- **Schwere:** niedrig · **Art:** fachlich · **Beleg:** nachgestellt
- **Fundstelle:** `ui/journal.js:505`, `ui/journal.js:735`
- **Was passiert:** Der Schalter unterscheidet an und aus nur durch einen goldenen Rahmen. Dass er für beide gilt und Kämpfe durch Rätsel ersetzt, steht nicht dabei. Ähnlich im Reiter „Dorf“: Was eine Freischaltung bringt, steht nur im Mauszeiger-Tipp, am Tablet also nirgends.
- **Vorschlag:** „Friedlich: an“ mit einem erklärenden Satz, Freischaltungen mit sichtbarem Text.

### BED-17 · Tab verlässt offene Tafeln und wandert ins Dock

- **Schwere:** niedrig · **Art:** technisch · **Beleg:** nachgestellt (Inventar), am Code belegt (Werkbank und andere)
- **Fundstelle:** `ui/hud.js:1574`, `ui/panels.js:494`
- **Was passiert:** Nach dem letzten Knopf des Inventars springt der Fokus zu „Apps“, „Dateien“ und so weiter, die Eingabetaste öffnet dann eine andere App. Tagebuch, Dorf und Abspann halten den Fokus.
- **Vorschlag:** Dieselbe Fokusfalle wie im Tagebuch.

### BED-18 · Der Baumeister ist auf dem Handy zugestellt und am Tablet ohne Hilfe

- **Schwere:** niedrig · **Art:** fachlich · **Beleg:** nachgestellt
- **Fundstelle:** `builder/editor.js:83`, `:127`
- **Was passiert:** Hochkant wird die Werkzeugleiste zu einer schmalen Spalte über die ganze Höhe. „Zurücksetzen“, „Testwelt“ und „Zurück“ liegen unter dem Bildrand, zwei Plätze der Schnellleiste sind verdeckt (`bilder/baumeister-handy.jpg`). Unter 980 Pixeln Breite fehlen die Beschriftungen und die Hilfezeile, Mauszeiger-Tipps gibt es dort nicht.
- **Vorschlag:** Auf schmalen Geräten eine einklappbare Leiste mit Beschriftung.

### BED-19 · Kleinigkeiten

- **Schwere:** niedrig · **Art:** technisch
- **Mehr als 500 Änderungen im Entwurf** (nachgestellt in Node, `12.txt`): Nach 600 Änderungen und 500-mal Zurücknehmen meldet der Entwurf „unverändert“, obwohl 100 Änderungen bleiben. „Menü“ fragt dann nicht nach. `builder/draft.js:192`. Vorschlag: den gesicherten Stand auch beim Kürzen der Liste mitführen.
- **Helles Thema** (nachgestellt, `11.txt`): Das „J“ am Tagebuchknopf hat einen Kontrast von 1,72 zu 1, die Tasten der Baumeisterhilfe 1,93. Die Farbe kommt aus `assets/css/core.css:106`. Vorschlag: `kbd` im Spiel eigene Farben geben.
- **Abgebrochene Berührung** (am Code belegt): Bricht das System eine Berührung ab, verlieren alle Finger ihre Wirkung, auch der Lauf-Daumen. `ui/input.js:449`. Vorschlag: nur den betroffenen Finger lösen.
- **Cmd-Taste am Mac** (Vermutung, am Mac mit echter Tastatur zu prüfen): Wird W losgelassen, während Cmd gedrückt ist, kommt das Loslassen nicht an, und die Figur läuft weiter. `ui/input.js:246`.
- **Kleine Schrift** (nachgestellt): Ziffern der Schnellleiste 9 Pixel, Beschriftung der kleinen Touch-Flächen 10 Pixel, „Vorschlag“ und „Annehmen“ füllen dort die ganze Breite.

## Geprüft und verworfen

- **Meldung „starte die Hofprobe im Startmenü“ in Geschichtswelten:** Tagebuch und Dorfgespräch setzen für ihre Tafeln eigene Sätze ein, die meisten Aktionen haben eigene Texte. Den verbleibenden Fall am Ballon beschreibt GESCH-06.
- **Figuren-Editor im hellen Thema:** Die Messung meldete schlechte Kontraste, im Bild ist alles gut lesbar. Die Messung sieht das Hintergrundbild nicht.
- **Esc im Namensfeld des Figuren-Editors:** bricht den Editor ab wie überall, so dokumentiert.
