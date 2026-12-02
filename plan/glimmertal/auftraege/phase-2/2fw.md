# Auftrag 2FW · Wasser

Du übernimmst ein Arbeitspaket des Spiels „Glimmertal“: ein Koop-3D-Blockspiel für genau zwei, gebaut als mehrteilige fableOS-Store-App ohne Framework, ohne Build, ohne Bild- und Klangdateien. Die Integration (I) führt deine Lieferung zusammen. Arbeite selbständig bis zum Prüftor deines Pakets.

## Rahmen

- **Paket:** 2FW · Rolle FW (Wasser) · Vertrag: [technik.md](../../technik.md), Abschnitt 11.4 (dein Teil), dazu 11.1, 11.11 bis 11.13 und die dort genannten älteren Abschnitte.
- **Basis:** der Commit, an dem diese Datei liegt (Branch `glimmer/2`). Die Integration nennt dir den SHA. Lege davon den Branch `glimmer/2fw` in einer eigenen Arbeitskopie an (vom Wurzelverzeichnis des Projekts):
  `git worktree add plan/glimmertal/.lokal/worktrees/2fw -b glimmer/2fw <SHA>`
  Arbeite nur in dieser Arbeitskopie. Die Hauptarbeitskopie, andere Arbeitskopien (auch `.claude/worktrees/*`) und fremde Prozesse fasst du nie an.
- **Deine Dateien** (nur diese ändern oder anlegen, Pfade relativ zu `assets/js/os/store/apps/glimmer/`): `sim/water.js` (neu). Dazu deine Prüfungen unter `plan/glimmertal/tests/` und dein Bericht unter `plan/glimmertal/berichte/2fw/2026-12-02-01/`.
- **Lesen:** die Kopfkommentare der Module, die du benutzt, [Spielplan](../../../glimmertal.md) Abschnitt 4, deine Zeile im [Auftragsplan](../../arbeitspakete.md) Abschnitt 4 und `plan/glimmertal/tests/README.md`.
- **Testserver:** Port 8003, gebunden an 127.0.0.1, als Hintergrundprozess aus deiner Arbeitskopie (`python3 -m http.server 8003 --bind 127.0.0.1 --directory "$PWD"`). Beende ihn am Ende. Fremde Ports fasst du nie an (belegt sind unter anderem 8000, 8004, 8011 und 8080 bis 8083).

## Prüfen

- Node 26: `node --test plan/glimmertal/tests/unit/` aus deiner Arbeitskopie. Alle bestehenden Prüfungen bleiben grün. Ändert dein Paket eine bestehende Prüfung, dann nur so weit wie nötig und mit Begründung im Bericht.
- Browser (Playwright ist installiert, nichts nachinstallieren):
  `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8003 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright node plan/glimmertal/tests/browser/<prüfung>.mjs`
  Hilfen stehen in `plan/glimmertal/tests/lib.mjs`. Browserläufe sind stumm und kopflos. Lass nie zwei Browserprüfungen gleichzeitig laufen.
- Fehlt ein Nachbarpaket, nimm in deinen Prüfungen einen kleinen Ersatz mit der Schnittstelle aus dem Vertrag. Produktivdateien importieren nur Module, die es am Basis-Commit gibt oder die du selbst lieferst.
- Sieh dir bei allem Sichtbaren die Bildschirmfotos selbst an und beurteile sie wie eine Spielerin.

## Liefern

- Ein Commit auf deinem Branch mit Lieferung, Prüfungen und Bericht. Letzte Zeile der Commit-Nachricht: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nichts pushen, nichts veröffentlichen, kein Zugriff auf Dienste außerhalb dieses Rechners.
- Kein eingecheckter Text enthält den absoluten Heimatpfad (nimm `WHERE` aus `lib.mjs` oder relative Pfade). Probeläufe legen Ordner unter `plan/glimmertal/berichte/` an: Behalte nur deinen eigenen Berichtsordner und lösche die übrigen vor dem Commit.
- `BERICHT.md` (Deutsch, knapp): Basisstand, geänderte und neue Dateien mit `parts`-Pfad, tatsächliche Signaturen und Datensätze, genaue Aufrufe mit Ergebnis, Abweichungen vom Vertrag mit Begründung, offene Punkte für die Integration.
- Deine Schlussmeldung nennt Commit, Dateien, Prüfergebnisse in Zahlen, Abweichungen vom Vertrag und offene Punkte. Sag klar, was nicht geprüft ist.
- Musst du vom Vertrag abweichen: rückwärtsverträglich, mit Begründung im Bericht, ohne fremde Dateien zu ändern. Was eine fremde Datei braucht, steht als offener Punkt mit genauer Signatur im Bericht.

## Stil

Deutsch in Texten für Spielerinnen, Kommentaren und Bericht. Jede Datei beginnt mit `// <datei> — Glimmertal: …` und nennt Eigentümer, Vertrag und Exporte. Code wie in den Nachbardateien: reine Funktionen, wo es geht, keine Abhängigkeiten. Keine Zufallszahlen und keine Wanduhr in Regeln und Systemen. Kennungen in Spielständen sind dauerhaft: Tabellen wachsen nur am Ende.

## Auftrag

Liefere `sim/water.js` nach 11.4: `createWater` mit `levelAt`, `near`, `changed`, `step`, `settle`, `cells`, `hash`.

- Das Modul importiert nichts aus `world/`. Es liest Blöcke nur über `world.getBlock`/`world.inBounds` und die Blocktabelle (`solid`). So läuft es auf Gastgeberin und Gast und in Node mit einer Ersatzwelt.
- Der Ruhestand ist eindeutig: gleiches Ergebnis für jede Reihenfolge und Stückelung der Arbeit, für `changed` nach und nach wie für ein frisches `createWater`. Halte das mit zufällig (aber fest gesät) gemischten Reihenfolgen in den Prüfungen fest.
- Arbeit je `step` ist durch `budget` begrenzt, der Speicher wächst nur mit der Zahl der Wasserzellen. `cells(chunk)` ist billig (je Teilstück geführt).
- Achte auf das Zurückgehen: Wird eine Zelle verschlossen, darf dahinter kein Wasser stehen bleiben, das sich nur noch gegenseitig stützt.

Prüfungen in `unit/2fw.test.mjs` mit einer Ersatzwelt und mit der echten Welt (`world/chunks.js` samt Hof, dort einen Graben über eine Teilstückgrenze bauen): Gefälle, ebener Auslauf endet nach `WATER_REACH` Zellen, Fall über eine Kante, zwei Quellen, Öffnen und Verschließen, Quelle entfernen, Weltgrenze, `hash` gleich über gemischte Reihenfolgen, Messwerte für einen 60 Zellen langen Graben (Zellen je Millisekunde, Schritte bis zum Ruhestand bei `budget` 256). Schreibe die Messwerte in den Bericht.
