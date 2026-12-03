# 4G · Prüfszene für zwei Figuren

## Spielen

Im integrierten Stand einen lokalen Server aus der Arbeitskopie starten und die Prüfszene öffnen.

```sh
python3 -m http.server 8014 --bind 127.0.0.1 --directory "$PWD"
```

[Prüfszene öffnen](http://127.0.0.1:8014/plan/glimmertal/tests/browser/pages/4g.html). Beide Figuren werden in demselben Tab bedient. Die Ortsansicht zeigt einen Ausschnitt der echten Blockwelt. **Zur Ortsansicht** setzt die jeweilige Prüffigur neben den gewählten Anker. Mit den Pfeilen bewegt sie sich nach den Kollisionsregeln der Simulation. Der Marker **Z** zeigt das aktuelle Kapitelziel, **S** den Story-Stein und **X** das gewählte Ruf- oder Bauziel.

1. In der Bruchlandung beide Figuren zum aktuellen Ziel setzen und jeweils zustimmen. Bei **Ein Hof für euch beide** mit einer Figur zu Hedda reisen, den Auftrag annehmen und vier Planken geben. Beide Figuren anschließend am aktuellen Ziel zustimmen lassen.
2. Im Altwald können beide den Story-Stein an einen anderen Ort rufen. Dazu ein freies Feld auf der Karte wählen oder **Freies Rufziel wählen** benutzen. Zum Einmauern zuerst den Steinblock auf das ursprüngliche Feld setzen. Beide stimmen am neuen Standort dem Start zu.
3. Die Brücke gemeinsam reparieren und den Schrein besuchen. Am Ziel mit einer Figur **Faden zum Ziel halten** wählen und mit beiden zustimmen. Für einen selbst gebauten Übergang die Ortsansicht der Brücke wählen, **Bauziel auf Bodenhöhe** einschalten und drei Steinblöcke zwischen die Brückenköpfe setzen. Die Pfeiltasten im Figurenbereich bewegen die Figur über den Übergang.
4. Am Wurzelwächter im friedlichen Modus unterschiedliche Antworten wählen, den Stand mit **Unterbrechen und laden** neu öffnen und sich auf eine Antwort einigen. Ohne friedlichen Modus schlagen die Figuren abwechselnd zu. Zum Schluss nehmen beide den Formstab an.

Die Ortswechsel setzen die Figuren für die Einzelproben an freie Standplätze. Aktionen, Sicht, Reichweite, Bauen, Dorfauftrag und Kapitelzustand laufen über die Produktionsmodule. Für die Unterbrechung speichert die Seite den bestätigten Stand im Weltdateiformat, lädt den Tab neu und rekonstruiert Welt und Simulation aus der dekodierten Datei. Der Lauf prüft die Kapitelübergabe für 4U, 4S und 4P in einem Browserkontext. Die [4I-Abnahme](../4i-store/2026-12-03-04/BERICHT.md) belegt Store, echte Koop-Verbindung und Rollenwechsel.

## Automatischer Lauf

```sh
GLIMMER_URL=http://127.0.0.1:8014 node plan/glimmertal/tests/browser/4g.mjs
```

Voraussetzungen und Ausweichpfad für das Playwright-Paket stehen in der [Prüfumgebung](../../tests/README.md). Der Lauf startet Chromium stumm und ohne Fenster. Pro Wächterpfad verwendet er einen frischen Browserkontext. Messwerte, Klickprotokoll und Screenshots liegen im jeweiligen Laufordner.
