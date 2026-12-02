# Auftrag 2I-H · Prüftor Hof im Browser

Du übernimmst ein Arbeitspaket des Spiels „Glimmertal“: ein Koop-3D-Blockspiel für genau zwei, gebaut als mehrteilige fableOS-Store-App ohne Framework, ohne Build, ohne Bild- und Klangdateien. Alle Lieferungen der Phase 2 (Hof) sind zusammengeführt und in die Partie verdrahtet. Du schreibst für die Integration (I) das Prüftor „Hof“ im Browser: ein gerafftes Spieljahr zu zweit über den Store. Arbeite selbständig bis zum Ergebnis.

## Rahmen

- **Paket:** 2I-H · Prüftor `browser/2i-hof.mjs` · Vertrag: [technik.md](../../technik.md), Abschnitt 11 ganz (vor allem 11.2, 11.3, 11.5, 11.8, 11.9, 11.10 bis 11.13), dazu die Abnahme der Phase 2 im [Spielplan](../../../glimmertal.md), Abschnitt 7.
- **Basis:** der Commit, an dem diese Datei liegt (Branch `glimmer/2`). Die Integration nennt dir den SHA. Lege davon den Branch `glimmer/2i-hof` in einer eigenen Arbeitskopie an (vom Wurzelverzeichnis des Projekts):
  `git worktree add plan/glimmertal/.lokal/worktrees/2i-hof -b glimmer/2i-hof <SHA>`
  Arbeite nur in dieser Arbeitskopie. Die Hauptarbeitskopie, andere Arbeitskopien (auch `.claude/worktrees/*`) und fremde Prozesse fasst du nie an.
- **Deine Dateien** (nur diese anlegen): `plan/glimmertal/tests/browser/2i-hof.mjs`, bei Bedarf eine Hilfsdatei `plan/glimmertal/tests/browser/2i-hof-hilfen.mjs`, und dein Bericht unter `plan/glimmertal/berichte/2i-hof/2026-12-02-01/`. **Keine Produktivdatei** unter `assets/` und keine fremde Prüfung ändern.
- **Lesen:** `plan/glimmertal/tests/README.md`, `tests/lib.mjs`, als Vorbild `tests/browser/1k.mjs`, `tests/browser/0e.mjs`, `tests/browser/2b.mjs` (Musterwelt aus einer Datei öffnen) und `tests/browser/1i-licht-mess.mjs` (Hilfen für zwei Profile, Verbinden, Laufen, Zielen, gemeinsames Sichern, Gastgeberwechsel). Dazu die Kopfkommentare von `hof.js`, `sim/clock.js`, `sim/farm.js`, `content/farm.js`, `sim/crafting.js`, `sim/trade.js`, `content/recipes.js`, `ui/hud.js`, `ui/panels.js`, `content/places/weidenhang.js` (Lageplan) und in `play.js` die Prüfhaken (`debug`) und „Benutzen“ (`useAct`, `useNow`).
- **Testserver:** Port 8013, gebunden an 127.0.0.1, als Hintergrundprozess aus deiner Arbeitskopie (`python3 -m http.server 8013 --bind 127.0.0.1 --directory "$PWD"`). Beende ihn am Ende. Fremde Ports fasst du nie an (belegt sind unter anderem 8000, 8011, 8012 und 8080 bis 8083).
- **Profile:** nimm eigene Namen (`2i-hof-a`, `2i-hof-b`), damit sich die Läufe der Pakete nicht stören.

## Prüfen

- Browser (Playwright ist installiert, nichts nachinstallieren):
  `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8013 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright node plan/glimmertal/tests/browser/2i-hof.mjs`
  Browserläufe sind stumm und kopflos. Lass nie zwei Browserprüfungen gleichzeitig laufen. Gleichzeitig arbeiten zwei weitere Pakete auf diesem Rechner: Wähle Wartezeiten so, dass der Lauf auch unter Last hält (auf Zustände warten statt auf feste Zeiten).
- `node --test plan/glimmertal/tests/unit/` bleibt grün (446 Prüfungen am Basisstand).
- Dein Lauf schreibt Protokoll und Fotos über `runDir('2i-hof')` und `tally` wie die anderen Prüftore. Sieh dir die Fotos selbst an und beurteile sie wie eine Spielerin: Sind Felder, Pflanzenstufen, Tiere, Wetter, Jahreszeit, Anzeigen und Tafeln zu erkennen und lesbar?
- Das Prüftor läuft zweimal hintereinander grün und bleibt unter zehn Minuten. Nenne die Laufzeit.

## Liefern

- Ein Commit auf deinem Branch mit Prüfung und Bericht. Letzte Zeile der Commit-Nachricht: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nichts pushen, nichts veröffentlichen, kein Zugriff auf Dienste außerhalb dieses Rechners.
- Kein eingecheckter Text enthält den absoluten Heimatpfad (nimm `WHERE` aus `lib.mjs` oder relative Pfade). Probeläufe legen Ordner unter `plan/glimmertal/berichte/` an: Behalte nur deinen Berichtsordner `2026-12-02-01` mit dem letzten grünen Lauf und lösche die übrigen vor dem Commit.
- `BERICHT.md` (Deutsch, knapp): Basisstand, Aufruf, Ergebnis in Zahlen, was das Jahr im Einzelnen spielt (Tabelle), Messwerte, jeder Befund an einer Produktivdatei mit Datei, Zeile und kleinstem Fall, was dir als Spielerin aufgefallen ist (Bedienung, Lesbarkeit, Tempo), offene Punkte, was nicht geprüft ist.
- **Befunde.** Findest du einen Fehler in einer Produktivdatei, dann ändere sie nicht. Beschreibe ihn im Bericht so, dass die Integration ihn in Minuten nachstellen kann (Schritte, erwartet, beobachtet, vermutete Stelle). Die betroffene Prüfung bleibt im Tor stehen und darf rot sein: Markiere sie im Protokoll als Befund. Spiele, wenn möglich, um den Fehler herum weiter.
- Deine Schlussmeldung nennt Commit, Dateien, Prüfergebnisse in Zahlen, alle Befunde und was nicht geprüft ist.

## Stil

Deutsch in Kommentaren, Prüfnamen und Bericht. Die Datei beginnt mit `// 2I · Prüftor Hof …` und dem Aufruf. Eingaben wie eine Spielerin: Tasten und Maus in der Welt, Klicks in den Tafeln (Herstellen, Versandkiste, Morgenkarte, Spielmenü). Prüfhaken nur zum Lesen, zum Stellen der Uhr (`setClock`, nur Gastgeberin) und zum Ausrichten des Blicks. Was sich nur mit sehr viel Laufzeit über Eingaben erreichen ließe (zum Beispiel viele Tage Wachstum), raffst du über Uhr und Schlaf.

## Auftrag

Zwei Profile A und B installieren die App aus dem Store, A eröffnet eine neue Welt, B tritt über die Codes bei. Dann spielt das Tor ein gerafftes Jahr und prüft nach jedem Abschnitt: gleicher Fingerabdruck des Stands auf beiden Geräten (`liveHead`), gleiche Anzeigen (Kraft, Münzen, Datum, Wetter), keine unerwarteten Meldungen in der Konsole.

**Was das Jahr spielt** (mindestens, in sinnvoller Reihenfolge)

- **Erster Tag.** Startausstattung in Leiste und Inventar, Fassung 0.6 und Protokoll 4, Anzeigen für Kraft, Münzen und Datum. Hacken, säen und gießen mit „Benutzen“ (Q): der Hinweis am Fadenkreuz nennt die Aktion, Kraft sinkt, die Kanne füllt sich am Bach und leert sich, beide Geräte zeigen Feld und Pflanze (`scene().props`). Ablehnungen zeigen einen verständlichen Satz (kein Wasser, falsche Jahreszeit, zu früh fürs Bett).
- **Versandkiste.** Tafel mit der Maus bedienen: verkaufen (hineinlegen, zurücknehmen), bestellen (Saat und ein Tier), Geld sinkt sofort, die Lieferung liegt am nächsten Morgen bereit und wird abgeholt. Beide öffnen die Tafel gleichzeitig: Jede Aktion wirkt genau einmal, die Anzeige der anderen zieht nach.
- **Schlafen.** Bett erst ab 18 Uhr, Anzeige „liegt / noch wach“ auf beiden Geräten, Aufstehen, beide liegen: neuer Tag in einer Revision, Morgenkarte auf beiden Geräten mit Erlös, Wetter und Kraft, Klang am Morgen. Einmal bleibt eine wach (Kraft am Morgen 60 und der passende Satz).
- **Wachsen und ernten.** Pflanze über Tage bis zur Reife (Stufen im Bild), ernten, Ertrag im Inventar, verkaufen, Erlös auf der Morgenkarte und in der Kasse genau einmal.
- **Tiere.** Bestelltes Tier am Trog aussetzen, füttern, streicheln, am nächsten Tag das Produkt einsammeln. Beide Geräte zeigen das Tier an derselben Stelle (`scene().props`), der Hinweis nennt die Aktion.
- **Herstellen und Küche.** Von Hand (Q ohne Ziel), an der Werkbank und am Kochherd: ein Rezept mit der Maus wählen und herstellen, ein Gericht essen (Kraft steigt). Etwas mit Wartezeit ansetzen und später entnehmen, wenn der Hof es hergibt.
- **Jahreszeit.** Wechsel von Frühling zu Sommer (Tag 15): Datum, Bildton der Landschaft, Musikszene (`audio().music.scene`), was noch steht, stirbt und lässt sich abräumen. Dazu ein Regentag: Felder nass ohne Kanne, Regen im Bild und im Klang. Raffe weitere Wechsel bis in den Winter, soweit die Laufzeit reicht, und prüfe den 1. Frühling im Jahr 2.
- **Klang.** Jede Revision spielt ihren Klang auf beiden Geräten genau einmal (Zähler aus `audio().sounds`), eine Ablehnung nur bei der Handelnden. Lautstärke im Spielmenü ändern und nach neuem Laden wiederfinden.
- **Unterbrechung.** B lädt mitten am Tag die Seite neu, während A weiterarbeitet, und tritt wieder bei: gleicher Stand, B läuft sofort wieder (Bewegung kommt bei A an), offene Tafeln und Anzeigen stimmen. Dasselbe einmal mit A als neu ladender Gastgeberin, wenn die Partie das vorsieht.
- **Gastgeberwechsel.** Gemeinsam sichern, beide beenden. B eröffnet aus ihrer Kopie, A tritt bei: Datum, Felder, Tiere, Kasse, Kiste und Lieferung wie vorher, der nächste Tag rechnet richtig ab.
- **Ältere Welt.** Eine Musterwelt mit Inhaltsstand 1 aus `tests/fixtures/saves/` öffnen (wie `2b.mjs` es mit `world-v1` zeigt): Die Gastgeberin hebt sie beim Start, der Bach ist da, die Startausstattung des Hofs liegt im Inventar, das Gastgerät sieht denselben Stand, ein Tag mit Feld und Schlaf läuft durch. Eine Welt, die schon gehoben ist, wird beim zweiten Öffnen nicht noch einmal gehoben.

Halte fest und berichte: Revisionen im Lauf, Zeit für Verbinden und Wiederbeitritt, Zeichenzeit mit vollem Hof (`stats().frameMs`), Laufzeit des Tors.
