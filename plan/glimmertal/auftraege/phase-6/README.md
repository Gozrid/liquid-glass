# Aufträge der Phase 6 · Finale und danach

Du übernimmst ein Arbeitspaket des Spiels „Glimmertal“: ein Koop-3D-Blockspiel für genau zwei, gebaut als mehrteilige fableOS-Store-App ohne Framework, ohne Build, ohne Bild- und Klangdateien. Alles Sichtbare und Hörbare entsteht aus Code. Die Integration (I, die Hauptsitzung) führt deine Lieferung zusammen. Arbeite selbständig bis zum Prüftor deines Pakets.

Pakete: [6FIN](6fin.md) · [6S](6s.md) · [6D](6d.md) · [6U](6u.md) · [6P](6p.md) · [6I-Store](6i-store.md)

## Rahmen für alle Pakete

- **Vertrag.** [technik.md](../../technik.md) Abschnitt 15, dazu 13 und 14 (Kapitelformat 2, Stationen, Gaben) und die Kopfkommentare der Module, die du benutzt. Spielziele: [Spielplan](../../../glimmertal.md) Abschnitte 3, 4 und 7. Deine Zeile im [Auftragsplan](../../arbeitspakete.md) Abschnitt 4. Prüfumgebung: `plan/glimmertal/tests/README.md`. Ablage: `plan/README.md`.
- **Basis.** Die Integration nennt dir den Basis-Commit und hat deine Arbeitskopie unter `plan/glimmertal/.lokal/worktrees/<paket>/` mit dem Branch `glimmer/<paket>` angelegt. Arbeite nur dort. Die Hauptarbeitskopie, andere Arbeitskopien (auch `.claude/worktrees/*`) und fremde Prozesse fasst du nie an.
- **Dateien.** Nur die Dateien deines Auftrags ändern oder anlegen. Pfade ohne anderen Ausgangspunkt beziehen sich auf `assets/js/os/store/apps/glimmer/`. Der Integration gehören `versions.js`, `content/catalog.js`, `session.js`, `play.js`, `hof.js`, `../glimmer.js` und `assets/js/os/store/catalog/spiele.js`. Was dort nötig ist, steht mit genauer Signatur und Beispiel als offener Punkt in deinem Bericht. Für deine eigene Paketszene darfst du Ort und Kapitel in einer Testseite selbst zusammenstecken.
- **Inhalt.** Welt, Figuren, Namen, Gegenstände und Geschichte sind eigene Entwürfe von Glimmertal. Texte auf Deutsch, in Ton und Länge wie die bestehenden Kapitel und Dorfgespräche. Die Längengrenzen der Formate gelten.
- **Reine Module.** `sim/`, `content/`, `world/` und `save/` laufen ohne DOM in Node, ohne Zufall und ohne Wanduhr. Dieselben Eingaben ergeben auf beiden Geräten dasselbe.

## Prüfen

- Node 26: `node --test plan/glimmertal/tests/unit/` aus deiner Arbeitskopie. Alle bestehenden Prüfungen bleiben grün. Passt du eine bestehende Prüfung an, dann so wenig wie nötig und mit Begründung im Bericht.
- Testserver deines Pakets als Hintergrundprozess, genau in dieser Form: `python3 -m http.server <port> --bind 127.0.0.1 --directory <deine Arbeitskopie>`. Am Ende beenden. Port 8000 gehört der Integration.
- Browser (Playwright ist installiert, nichts nachinstallieren), vom Wurzelverzeichnis deiner Arbeitskopie:
  `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/<prüfung>.mjs`
  `sperre.py` lässt die Browserläufe aller Pakete nacheinander laufen. Ohne sie verfehlen Zwei-Profil-Läufe unter Last ihre Fristen.
- Browserläufe bleiben ohne sichtbares Fenster (`HEADED` ungesetzt) und stumm. Der Mauszeiger des Nutzers bleibt frei.
- Fehlt ein Nachbarpaket, nimm in deinen Prüfungen einen kleinen Ersatz mit der Schnittstelle aus dem Vertrag. Produktivdateien importieren nur Module, die es am Basis-Commit gibt oder die du selbst lieferst.
- Sieh dir bei allem Sichtbaren die Bildschirmfotos selbst an und beurteile sie wie eine Spielerin.

## Liefern

- **Zwischenstände committen.** Committe jeden abgeschlossenen Teilschritt selbst auf deinem Branch (Regeln fertig und rein geprüft, Darstellung fertig, Browserlauf mit Belegen), nicht erst zur Lieferung. Die Integration committet ihre Schritte ebenso laufend.
- **Laufordner bestehender Prüfungen.** Wiederholst du ein Tor, das nicht zu deinem Paket gehört (etwa `2u`, `4u`, `3ui`), benenne seinen Laufordner vor dem Commit in `<datum>-<paket>-<nr>` um (Beispiel `berichte/4u/2026-12-07-6u-01`). Die Prüfreihe der Integration vergibt dieselben laufenden Nummern, gleichnamige Ordner stoßen beim Zusammenführen zusammen.
- Vor der Lieferung den aktuellen `main` in deinen Branch zusammenführen und die Prüfungen wiederholen.
- Commit(s) auf deinem Branch mit Lieferung, Prüfungen, Prüfdaten, Belegen und Bericht. Nichts pushen, nichts veröffentlichen, kein Zugriff auf Dienste außerhalb dieses Rechners.
- Kein eingecheckter Text enthält den absoluten Heimatpfad (`~` oder relative Pfade). Jeder ausgeführte Lauf behält seinen Ordner unter `plan/glimmertal/berichte/<paket>/<laufkennung>/`.
- `BERICHT.md` im Ordner des letzten Laufs (Deutsch, knapp): Basisstand, geänderte und neue Dateien mit `parts`-Pfad, tatsächliche Signaturen und Datensätze, genaue Aufrufe mit Ergebnis und Umgebung, Abweichungen vom Vertrag mit Begründung, offene Punkte für die Integration.
- Musst du vom Vertrag abweichen: rückwärtsverträglich, mit Begründung und Datenbeispiel im Bericht.
- Deine Schlussmeldung nennt Ergebnis-Commit, Dateien, Prüfergebnisse in Zahlen, Abweichungen vom Vertrag und offene Punkte. Sag klar, was nicht geprüft ist.
