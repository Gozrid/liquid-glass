# Auftrag 2I-J · Hofjahr als reine Prüfung

Du übernimmst ein Arbeitspaket des Spiels „Glimmertal“: ein Koop-3D-Blockspiel für genau zwei, gebaut als mehrteilige fableOS-Store-App ohne Framework, ohne Build, ohne Bild- und Klangdateien. Alle Lieferungen der Phase 2 (Hof) sind zusammengeführt. Du schreibst für die Integration (I) das reine Prüftor, das ein ganzes Spieljahr mit den echten Regeln aller Rollen durchspielt. Arbeite selbständig bis zum Ergebnis.

## Rahmen

- **Paket:** 2I-J · Prüftor „Hofjahr“ ohne Browser · Vertrag: [technik.md](../../technik.md), Abschnitt 11 ganz (vor allem 11.2 bis 11.5, 11.10 bis 11.13), dazu 8.4 (Aktionen und Revisionen) und 9.2 (Journal).
- **Basis:** der Commit, an dem diese Datei liegt (Branch `glimmer/2`). Die Integration nennt dir den SHA. Lege davon den Branch `glimmer/2i-jahr` in einer eigenen Arbeitskopie an (vom Wurzelverzeichnis des Projekts):
  `git worktree add plan/glimmertal/.lokal/worktrees/2i-jahr -b glimmer/2i-jahr <SHA>`
  Arbeite nur in dieser Arbeitskopie. Die Hauptarbeitskopie, andere Arbeitskopien (auch `.claude/worktrees/*`) und fremde Prozesse fasst du nie an.
- **Deine Dateien** (nur diese anlegen): `plan/glimmertal/tests/unit/2i-jahr.test.mjs`, Hilfen dazu unter `plan/glimmertal/tests/fixtures/` (zum Beispiel `jahr.mjs` für den Spielablauf) und dein Bericht unter `plan/glimmertal/berichte/2i-jahr/2026-12-02-01/`. **Keine Produktivdatei** unter `assets/` ändern.
- **Lesen:** die Kopfkommentare von `sim/actions.js`, `sim/clock.js`, `sim/farm.js`, `sim/water.js`, `sim/crafting.js`, `sim/trade.js`, `sim/inventory.js`, `content/farm.js`, `content/recipes.js`, `content/catalog.js`, `hof.js`, `state.js`, `save/migrations.js`, `save/codec.js`, `world/chunks.js`. Wie die Partie alles zusammensetzt, steht in `play.js` (Regeln, Systeme, Wasser, „Benutzen“). Als Vorbild für Prüfungen mit der echten Welt: `unit/2f.test.mjs`, `unit/2fw.test.mjs`, `unit/1k-i.test.mjs`, dazu `plan/glimmertal/tests/README.md`.
- **Kein Browser, kein Server.** Diese Prüfung läuft nur in Node.

## Prüfen

- Node 26: `node --test plan/glimmertal/tests/unit/` aus deiner Arbeitskopie. Alle bestehenden Prüfungen bleiben grün.
- Deine Datei läuft allein mit `node --test plan/glimmertal/tests/unit/2i-jahr.test.mjs` und bleibt unter einer Minute. Nenne die Laufzeit im Bericht.

## Liefern

- Ein Commit auf deinem Branch mit Prüfung, Hilfen und Bericht. Letzte Zeile der Commit-Nachricht: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nichts pushen, nichts veröffentlichen, kein Zugriff auf Dienste außerhalb dieses Rechners.
- Kein eingecheckter Text enthält den absoluten Heimatpfad (nimm `WHERE` aus `lib.mjs` oder relative Pfade).
- `BERICHT.md` (Deutsch, knapp): Basisstand, neue Dateien, was das Jahr im Einzelnen spielt (Tabelle je Jahreszeit), Zahlen (Revisionen, Erlös, Ernten, Tierprodukte, Laufzeit), jeder Befund an einer Produktivdatei mit Datei, Zeile und kleinstem Fall, offene Punkte.
- **Befunde.** Findest du einen Fehler oder eine Lücke in einer Produktivdatei, dann ändere sie nicht. Halte den Fall als eigene kleine Prüfung fest (`test(..., { todo: '…' })`, damit der Lauf grün bleibt und der Befund sichtbar ist), beschreibe ihn im Bericht und spiele um ihn herum weiter.
- Deine Schlussmeldung nennt Commit, Dateien, Prüfergebnisse in Zahlen, alle Befunde und was nicht geprüft ist.

## Stil

Deutsch in Kommentaren, Prüfnamen und Bericht. Die Datei beginnt mit `// 2I · Prüftor Hofjahr …` und einem Aufruf. Keine Zufallszahlen und keine Wanduhr im Ablauf: Derselbe Lauf ergibt immer dieselben Revisionen.

## Auftrag

Schreibe `unit/2i-jahr.test.mjs`: Zwei Figuren verbringen auf dem mitgelieferten Hof ein ganzes Spieljahr (56 Tage, vier Jahreszeiten) mit Anbau, Wasser, Tieren, Küche, Verkauf und Schlaf. Alles läuft über die echten Module, so wie `play.js` sie zusammensetzt.

**Aufbau wie in der Partie**

- Welt wie `session.js` sie für „Neue Welt“ anlegt: `newWorld({ generator, bounds, places: worldPlaces(), ...worldStart(), name, looks })` mit den Angaben aus `content/catalog.js`, dazu `createWorld` aus `world/chunks.js` und die Blocktabelle.
- Gastgeberin: `createSimulation` mit den Regeln der Partie (`{ ...baseRules, ...farmRules, ...craftRules, ...tradeRules }`, über `withChapter` mit allen `CHAPTERS` wie in `play.js`), den Systemen `[daySystem, farmSystem, tradeSystem]` und einem `createWater` mit `sourcesOf`.
- Gastgerät: eine zweite Welt und Simulation ohne Systeme mit eigenem Wasser. Es spielt jede Revision der Gastgeberin über `applyDelta` ein (Aktionen, `step().deltas`, `flush()`), in ihrer Reihenfolge, und meldet Blockänderungen an sein Wasser.
- Figuren bewegen sich nur über `step(dt, inputs)`. Schreibe eine kleine Laufhilfe (Blickrichtung zum Ziel, vorwärts, springen an Stufen), damit jede Aktion aus Griffweite geschieht. Die Uhr darfst du mit `setClock` vorstellen, um Wartezeit zu überspringen, und mit Schlaf (`rest.start` beider Figuren) den Tag beenden.
- Wo die Spielerin „Benutzen“ drückt, wählt `useOf` aus `hof.js` die Aktion (Ziel, Hand, Saat, Inventar, Datensätze wie in `play.js`). So prüft das Jahr auch, dass die Taste zu den Regeln passt. Aktionen über Tafeln (`craft.*`, `ship.*`, `order.*`) sendet der Ablauf direkt.
- Orte suchst du in der Welt (Anker der Orte, Blöcke wie Bett, Kiste, Werkbank, Trog, Bach), nicht über feste Koordinaten aus dem Kopf.

**Was das Jahr spielt** (mindestens)

- Jeden Tag: aufstehen, arbeiten, schlafen. Einmal bleibt eine Figur wach, einmal geht eine spät ins Bett, einmal arbeitet sich eine bis zur Erschöpfung: Energie am Morgen in allen vier Fällen aus 11.2.
- Frühling bis Winter: Saat über die Versandkiste bestellen und am nächsten Morgen abholen, hacken, säen, gießen (Kanne am Bach füllen), ein Teil der Felder liegt am Wasser und wächst ohne Kanne, ernten. Jede der 16 Pflanzen wächst mindestens einmal in einer ihrer Jahreszeiten bis zur Ernte. Eine Pflanze mit `regrow` wird mehrfach geerntet. Was beim Saisonwechsel noch steht, stirbt und wird abgeräumt. Saat außerhalb der Jahreszeit lehnt die Regel ab.
- Tiere: alle vier Arten bestellen, an Tröge setzen, füttern, streicheln, Produkte einsammeln, einmal das Futter ausgehen lassen. Bienenstock mit Blumen in der Nähe gibt Honig.
- Herstellen und Küche: an der Werkbank die Stationen bauen, die der Hof hergibt, damit kochen und backen, etwas im Fass ansetzen und nach den Tagen entnehmen, essen (auch gemeinsam). Ein besseres Werkzeug herstellen und zeigen, dass es Kraft spart.
- Verkauf: Ernte, Tierprodukte und Gerichte in die Kiste, Erlös am Morgen genau einmal.
- Bauen: einen Graben vom Bach zu einem Feld öffnen und wieder verschließen.

**Was die Prüfung festhält**

- Nach jedem Morgen und am Ende: gleicher Fingerabdruck des Stands auf Gastgeberin und Gast (dieselbe Funktion, mit der der Weltspeicher Stände vergleicht) und gleicher `water.hash()`.
- Geld: Stand der Kasse = Anfang + Summe der Erlöse aus `ledger` − Summe der Bestellungen, an jedem Morgen.
- Kalender: Tag 15, 29, 43 und 57 beginnen eine neue Jahreszeit, Tag 57 ist der 1. Frühling im Jahr 2. Wetter wie `weatherOf`.
- Jede Ablehnung im Ablauf ist erwartet und mit ihrem Grund geprüft, sonst gibt es keine.
- **Zweimal gespielt, gleiches Ergebnis:** derselbe Ablauf ergibt dieselbe Zahl an Revisionen und denselben Fingerabdruck.
- **Unterbrechung:** In der Mitte des Jahres den Stand der Gastgeberin über `save/codec.js` als Weltdatei schreiben, prüfen (`validateWorld`), wieder lesen und mit frischer Welt, frischer Simulation und frischem Wasser weiterspielen. Das Jahresende gleicht dem ununterbrochenen Lauf.
- **Gastgeberwechsel:** An einem anderen Tag tauschen die Geräte die Rollen (der Stand des Gasts wird Gastgeberin mit Systemen). Auch dann gleicht das Jahresende.
- **Ältere Welten:** Jede `*.glimmertal.world` unter `tests/fixtures/saves/` mit Inhaltsstand 1 öffnen, wie `play.js` über ein System `content` mit `upgradeContent` und `HOF_PATCHES` als erste Revision heben, auf einem Gastgerät einspielen und drei Tage mit Feld, Kiste und Schlaf weiterspielen. Gleicher Fingerabdruck auf beiden Seiten.

Miss und berichte: Revisionen im Jahr, Bytes aller Deltas als JSON, größte einzelne Revision, Laufzeit.
