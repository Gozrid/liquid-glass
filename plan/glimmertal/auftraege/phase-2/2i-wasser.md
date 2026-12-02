# Auftrag 2I-W · Prüftor Wasserprobe

Du übernimmst ein Arbeitspaket des Spiels „Glimmertal“: ein Koop-3D-Blockspiel für genau zwei, gebaut als mehrteilige fableOS-Store-App ohne Framework, ohne Build, ohne Bild- und Klangdateien. Alle Lieferungen der Phase 2 (Hof) sind zusammengeführt und in die Partie verdrahtet. Du schreibst für die Integration (I) das Prüftor „Wasserprobe“ im Browser. Arbeite selbständig bis zum Ergebnis.

## Rahmen

- **Paket:** 2I-W · Prüftor `browser/2i-wasser.mjs` · Vertrag: [technik.md](../../technik.md) 11.4 (Wasser), 11.9 (Darstellung), 11.11 und 11.12, dazu der Abnahmepunkt „Wasserprobe am Hof“ im [Spielplan](../../../glimmertal.md), Abschnitt 7, Phase 2.
- **Basis:** der Commit, an dem diese Datei liegt (Branch `glimmer/2`). Die Integration nennt dir den SHA. Lege davon den Branch `glimmer/2i-wasser` in einer eigenen Arbeitskopie an (vom Wurzelverzeichnis des Projekts):
  `git worktree add plan/glimmertal/.lokal/worktrees/2i-wasser -b glimmer/2i-wasser <SHA>`
  Arbeite nur in dieser Arbeitskopie. Die Hauptarbeitskopie, andere Arbeitskopien (auch `.claude/worktrees/*`) und fremde Prozesse fasst du nie an.
- **Deine Dateien** (nur diese anlegen): `plan/glimmertal/tests/browser/2i-wasser.mjs`, bei Bedarf eine Hilfsdatei `plan/glimmertal/tests/browser/2i-wasser-hilfen.mjs`, und dein Bericht unter `plan/glimmertal/berichte/2i-wasser/2026-12-02-01/`. **Keine Produktivdatei** unter `assets/` und keine fremde Prüfung ändern.
- **Lesen:** `plan/glimmertal/tests/README.md`, `tests/lib.mjs`, als Vorbild `tests/browser/1k.mjs`, `tests/browser/0e.mjs` und `tests/browser/1i-licht-mess.mjs` (Hilfen für zwei Profile, Verbinden, Laufen, Zielen, gemeinsames Sichern, Gastgeberwechsel). Dazu die Kopfkommentare von `sim/water.js`, `hof.js`, `stage.js`, `content/places/weidenhang.js` (Lageplan des Hofs mit Bach und Grabenstelle) und in `play.js` die Prüfhaken (`debug`: `water()`, `waterAt`, `settleWater`, `use()`, `sight()`, `records()`, `scene()`, `stats()`, `setClock`, …).
- **Testserver:** Port 8012, gebunden an 127.0.0.1, als Hintergrundprozess aus deiner Arbeitskopie (`python3 -m http.server 8012 --bind 127.0.0.1 --directory "$PWD"`). Beende ihn am Ende. Fremde Ports fasst du nie an (belegt sind unter anderem 8000, 8011, 8013 und 8080 bis 8083).
- **Profile:** nimm eigene Namen (`2i-wasser-a`, `2i-wasser-b`), damit sich die Läufe der Pakete nicht stören.

## Prüfen

- Browser (Playwright ist installiert, nichts nachinstallieren):
  `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8012 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright node plan/glimmertal/tests/browser/2i-wasser.mjs`
  Browserläufe sind stumm und kopflos. Lass nie zwei Browserprüfungen gleichzeitig laufen. Gleichzeitig arbeiten zwei weitere Pakete auf diesem Rechner: Wähle Wartezeiten so, dass der Lauf auch unter Last hält (auf Zustände warten statt auf feste Zeiten).
- `node --test plan/glimmertal/tests/unit/` bleibt grün (446 Prüfungen am Basisstand).
- Dein Lauf schreibt Protokoll und Fotos über `runDir('2i-wasser')` und `tally` wie die anderen Prüftore. Sieh dir die Fotos selbst an und beurteile sie wie eine Spielerin: Sieht man das Wasser im Graben, wirkt der Übergang am Gefälle richtig, verschwindet es nach dem Verschließen?
- Das Prüftor läuft zweimal hintereinander grün und bleibt unter sechs Minuten. Nenne die Laufzeit.

## Liefern

- Ein Commit auf deinem Branch mit Prüfung und Bericht. Letzte Zeile der Commit-Nachricht: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nichts pushen, nichts veröffentlichen, kein Zugriff auf Dienste außerhalb dieses Rechners.
- Kein eingecheckter Text enthält den absoluten Heimatpfad (nimm `WHERE` aus `lib.mjs` oder relative Pfade). Probeläufe legen Ordner unter `plan/glimmertal/berichte/` an: Behalte nur deinen Berichtsordner `2026-12-02-01` mit dem letzten grünen Lauf und lösche die übrigen vor dem Commit.
- `BERICHT.md` (Deutsch, knapp): Basisstand, Aufruf, Ergebnis in Zahlen, Verlauf des Grabens (Zellen, Stufen), Messwerte, jeder Befund an einer Produktivdatei mit Datei, Zeile und kleinstem Fall, offene Punkte, was nicht geprüft ist.
- **Befunde.** Findest du einen Fehler in einer Produktivdatei, dann ändere sie nicht. Beschreibe ihn im Bericht so, dass die Integration ihn in Minuten nachstellen kann (Schritte, erwartet, beobachtet, vermutete Stelle). Die betroffene Prüfung bleibt im Tor stehen und darf rot sein: Markiere sie im Protokoll als Befund. Spiele, wenn möglich, um den Fehler herum weiter.
- Deine Schlussmeldung nennt Commit, Dateien, Prüfergebnisse in Zahlen, alle Befunde und was nicht geprüft ist.

## Stil

Deutsch in Kommentaren, Prüfnamen und Bericht. Die Datei beginnt mit `// 2I · Prüftor Wasserprobe …` und dem Aufruf. Eingaben wie eine Spielerin (Tasten, Maus), Prüfhaken nur zum Lesen, zum Stellen der Uhr und zum Ausrichten des Blicks.

## Auftrag

Abnahmepunkt des Spielplans: „Eine Spielerin öffnet am Bach einen Graben mit Gefälle und einem langen ebenen Auslauf. Auf beiden Geräten nimmt das Wasser denselben Weg und endet am selben Block. Am nächsten Tag eröffnet die andere Spielerin die Welt und der Graben führt wieder genauso weit Wasser.“

**Ablauf** (zwei Profile A und B, App aus dem Store installiert, neue Welt von A, B tritt über die Codes bei)

1. **Ausgangslage.** Beide Geräte zeigen den Bach: gleiche Zahl der Quellen, gleicher `water().hash`, Wasserflächen im Bild (Zahlen aus `stats()`), Rauschen des Bachs in der Nähe (`audio().sounds`, stumm gezählt). Merke dir den Wasserstand als Vergleich für später.
2. **Graben öffnen.** A gräbt mit echten Eingaben vom Bach weg einen Graben: zuerst einige Zellen auf Höhe des Bachs, dann eine Stufe tiefer (Gefälle: das Wasser fällt und trägt unten wieder die volle Stufe), dann ein ebener Auslauf, der länger ist, als das Wasser reicht. Das Wasser endet also von selbst, nicht an einer Wand. Lies den Lageplan in `weidenhang.js` und wähle eine Strecke, auf der nichts im Weg steht (die Grabenstelle bei x -10 führt nach sechs Zellen ans Beet, für den langen Auslauf brauchst du einen Knick oder eine andere Stelle). Was die Spielerin dafür in der Hand braucht und wie lange Abbauen dauert, zeigt dir die Partie.
3. **Gleicher Weg, gleiches Ende.** Nach jedem Abschnitt und am Ende: Auf beiden Geräten dieselbe Stufe in jeder Zelle des Grabens (nach den Regeln aus 11.4 vorhergesagt: 7 abwärts auf ebenem Grund, 8 im Fall), dieselbe letzte nasse Zelle, die Zelle dahinter trocken, gleicher `water().hash`, gleicher Fingerabdruck des Stands (`liveHead`). Miss die Zeit vom Abbauen der letzten Zelle bis zum Ruhestand auf dem Gastgerät. Fotos von beiden Geräten.
4. **B gräbt mit.** Auch das Gastgerät öffnet einen Seitenarm: gleiches Ergebnis auf beiden Seiten.
5. **Feld am Graben.** Ein gehacktes und besätes Feld neben dem Graben ist am nächsten Morgen gegossen, ohne Kanne (Tagesabrechnung der Gastgeberin liest das Wasser), eines weit weg vom Wasser nicht.
6. **Verschließen und wieder öffnen.** Ein Block in der ersten Grabenzelle: Das Wasser geht auf beiden Geräten zurück, der Wasserstand gleicht dem vor dem Graben (bis auf abgebaute Zellen: gleicher `hash` wie in der Ausgangslage). Wieder öffnen: derselbe Stand wie in Schritt 3.
7. **Gast lädt neu.** B lädt mitten im Spiel die Seite neu und tritt wieder bei: gleiches Wasser, gleicher Fingerabdruck, B kann sofort laufen.
8. **Nächster Tag, andere Gastgeberin.** Gemeinsam sichern, beide schlafen (die Uhr darfst du auf den Abend stellen), Morgenkarte. Dann beenden beide die Partie. B eröffnet die Welt aus ihrer Kopie, A tritt bei: Der Graben führt genauso weit Wasser wie in Schritt 3 (dieselben Stufen, dieselbe letzte Zelle, gleicher `hash`), auf beiden Geräten, und das Bild zeigt es.
9. **Konsole.** Am Ende keine unerwarteten Meldungen in beiden Profilen.

Wo ein Schritt mehr hergibt (zum Beispiel Wasser über eine Teilstückgrenze, ein Graben unter einem Steg, Klang am Graben), nimm es mit, solange das Tor unter sechs Minuten bleibt.
