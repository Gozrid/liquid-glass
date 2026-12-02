# Auftrag 2U-N · Symbole der Gegenstände

Du übernimmst ein Arbeitspaket des Spiels „Glimmertal“: ein Koop-3D-Blockspiel für genau zwei, gebaut als mehrteilige fableOS-Store-App ohne Framework, ohne Build, ohne Bild- und Klangdateien. Die Integration (I) führt deine Lieferung zusammen. Arbeite selbständig bis zum Prüftor deines Pakets.

## Anlass

Beim Anschluss der Phase 2 fiel auf: Holzhacke, Kanne und Möhrensaat liegen in der Schnellleiste nebeneinander und sehen gleich aus, drei runde bräunliche Marken. Wer spielt, muss jeden Platz anwählen, um zu lesen, was dort liegt. Das Spiel kennt 70 Gegenstände in acht Arten (Saat, Ernte, Tierprodukte, Futter, Tiere, Werkzeuge, Material, Gerichte). Jeder soll auf einen Blick erkennbar sein.

## Rahmen

- **Paket:** 2U-N · Rolle U (Bedienung) · Vertrag: [technik.md](../../technik.md) 11.8, dazu 9.7 (Inventar und Leiste) und 11.14.
- **Basis:** der Commit, an dem diese Datei liegt (Branch `glimmer/2`). Die Integration nennt dir den SHA. Lege davon den Branch `glimmer/2u-symbole` in einer eigenen Arbeitskopie an (vom Wurzelverzeichnis des Projekts):
  `git worktree add plan/glimmertal/.lokal/worktrees/2u-symbole -b glimmer/2u-symbole <SHA>`
  Arbeite nur in dieser Arbeitskopie. Die Hauptarbeitskopie, andere Arbeitskopien (auch `.claude/worktrees/*`) und fremde Prozesse fasst du nie an.
- **Deine Dateien** (Pfade relativ zu `assets/js/os/store/apps/glimmer/`): neu `ui/item-icons.js`, dazu `ui/hud.js` und `ui/panels.js` nur so weit, wie die Symbole es brauchen. Dazu deine Prüfungen unter `plan/glimmertal/tests/` (`unit/2u-symbole.test.mjs`, `browser/2u-symbole.mjs` mit eigener Seite unter `tests/browser/pages/`) und dein Bericht unter `plan/glimmertal/berichte/2u-symbole/2026-12-02-01/`. Den Katalog (`parts`) ergänzt die Integration.
- **Lesen:** Kopfkommentare von `ui/hud.js`, `ui/panels.js`, `content/items.js`, `content/farm.js`, `content/recipes.js`, als Vorbild `tests/browser/2u.mjs` mit seiner Seite und `plan/glimmertal/tests/README.md`.
- **Testserver:** Port 8014, gebunden an 127.0.0.1, als Hintergrundprozess aus deiner Arbeitskopie (`python3 -m http.server 8014 --bind 127.0.0.1 --directory "$PWD"`). Beende ihn am Ende. Fremde Ports fasst du nie an (belegt sind unter anderem 8000, 8011, 8012, 8013 und 8080 bis 8083).

## Prüfen

- Node 26: `node --test plan/glimmertal/tests/unit/` aus deiner Arbeitskopie bleibt grün (446 Prüfungen am Basisstand). `unit/0a.test.mjs` vergleicht `parts` mit den Dateien: Für deine neue Datei darfst du die eine Zeile in `assets/js/os/store/catalog/spiele.js` ergänzen.
- Browser (Playwright ist installiert, nichts nachinstallieren):
  `GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8014 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright node plan/glimmertal/tests/browser/<prüfung>.mjs`
  Stumm und kopflos. Lass nie zwei Browserprüfungen gleichzeitig laufen. `browser/2u.mjs`, `browser/1u.mjs` und `browser/1k-u.mjs` bleiben grün.
- Sieh dir die Bildschirmfotos selbst an, in der Größe der Schnellleiste: Erkennt man jede Art, und innerhalb der Werkzeuge Hacke gegen Kanne, ohne den Namen zu lesen?

## Liefern

- Ein Commit auf deinem Branch mit Lieferung, Prüfungen und Bericht. Letzte Zeile der Commit-Nachricht: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nichts pushen, nichts veröffentlichen, kein Zugriff auf Dienste außerhalb dieses Rechners.
- Kein eingecheckter Text enthält den absoluten Heimatpfad. Probeläufe legen Ordner unter `plan/glimmertal/berichte/` an: Behalte nur deinen eigenen Berichtsordner.
- `BERICHT.md` (Deutsch, knapp): Basisstand, Dateien, Signaturen, Aufrufe mit Ergebnis, ein Übersichtsbild aller 70 Symbole, Abweichungen, offene Punkte.
- Deine Schlussmeldung nennt Commit, Dateien, Prüfergebnisse in Zahlen, Abweichungen und offene Punkte.

## Stil

Deutsch in Texten, Kommentaren und Bericht. Jede Datei beginnt mit `// <datei> — Glimmertal: …` und nennt Eigentümer, Vertrag und Exporte. Keine Abhängigkeiten, keine Bilddateien, keine Schriftzeichen als Bild (keine Emoji): Symbole sind kleine SVG-Pfade im Code.

## Auftrag

1. **`ui/item-icons.js`** (rein, ohne DOM-Zugriff beim Laden): `itemIcon(def) → String | null` liefert für einen Gegenstand (`{ id, kind, color, … }` aus `itemDef`) das Innere eines SVG mit `viewBox="0 0 24 24"`, sonst `null` (Blöcke behalten ihr Quadrat). Mindestens:
   - je Art eine eigene, klar unterscheidbare Form: Saat (Tütchen oder Körner), Ernte, Tierprodukt, Futter, Tier, Werkzeug, Material, Gericht (Teller oder Schale),
   - Werkzeuge nach Familie: Hacke und Kanne sehen verschieden aus, die Stufe (Holz, Kupfer, Eisen, Glimmer) zeigt die Farbe aus `def.color`. Kommt eine neue Familie dazu, bekommt sie die allgemeine Werkzeugform,
   - Ernte und Saat derselben Pflanze gehören sichtbar zusammen (gleiche Farbe, andere Form). Wo es mit wenigen Pfaden geht, bekommen auffällige Feldfrüchte eine eigene Form (Möhre, Kürbis, Mais, Erdbeere, Sonnenblume …), der Rest die Form seiner Art,
   - Tiere und Tierprodukte: Huhn, Ziege, Kuh, Schaf und Ei, Milch, Wolle, Honig sind auseinanderzuhalten.
   Farbe kommt über `currentColor` oder `var(--c)` aus der Farbe des Gegenstands, mit dunkler Kontur, damit das Symbol auf heller und dunkler Leiste lesbar bleibt.
2. **Anschluss** überall, wo heute die runde Marke eines Gegenstands steht: Schnellleiste und Inventar (`ui/hud.js`), Liste der Morgenkarte, Tafeln für Herstellen und Versandkiste (`ui/panels.js`, auch die kleinen Marken der Zutaten). Klassen und Datenmerkmale, auf die bestehende Prüfungen schauen, bleiben. Die Marke bleibt als Hintergrund oder entfällt, entscheide nach dem Bild.
3. **Lesbarkeit.** In der Schnellleiste (Platz etwa 52 px, am Telefon kleiner) und in der kleinen Zutatenmarke (18 px) bleibt die Form erkennbar. Bei 18 px darf sie vereinfacht sein.
4. **Prüfungen.** Rein: Jeder Gegenstand aus `ITEMS` hat ein Symbol, je Art und je Werkzeugfamilie ein anderes, gültiges SVG-Innenleben ohne Skript und ohne äußere Verweise, gleiche Eingabe ergibt gleiche Ausgabe. Browser: eine Seite mit allen 70 Symbolen in drei Größen auf heller und dunkler Fläche, dazu Leiste, Inventar und beide Tafeln mit echten Gegenständen in drei Fenstergrößen. Fotos im Bericht.
