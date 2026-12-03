# 4U · Tagebuch und Karte · 03.12.2026

Das Tagebuch zeigt aktuelle Kapitelstationen, die jeweilige Wahl beider Figuren und bereits erzählte Stationen. Die schematische Karte zeigt Hof, Dorf, Wald und Stollen, die Figuren, das aktuelle Ziel und vorgeschlagene Rufziele. Der bestätigte Zielpunkt kommt aus `storyView`; dadurch erscheint ein versetzter Stein an seinem neuen Ort. Der Verlauf öffnet gespeicherte Stationen zum Nachlesen. Bei Wiederaufnahme kann die Partie direkt auf „Erlebnisse wiederholen“ öffnen.

`mountJournal(root, { onAct, onClose, onForm })` liefert `open(data)`, `update(data)`, `close()`, `isOpen()` und `dispose()`. Es sendet die einzelnen Entscheidungen, Rufziele, Rätselwahlen, Treffer und den Schalter „Friedlich“ als Spielaktionen an die Partie. `data.view` kommt aus `storyView`. `data.records`, `data.chapters`, `data.actors`, `data.actorId`, `data.anchors` und `data.target` geben gemeinsamen Weltstand, Perspektive und das anvisierte Rufziel. `data.recap` öffnet beim Einstieg die Wiederholung. `data.peaceful` gilt als Rückfallwert ohne aktives Kapitel, `data.feedback` zeigt eine lokalisierte Rückmeldung. Für den Formstab zeigt `data.formActive` den Betriebszustand; nach Freigabe übergibt der Knopf das Benutzen oder Ablegen an `onForm()`. `mountHud` nimmt optional `onJournal` für den 44 Pixel hohen Einstieg an.

## Prüflauf

Inhaltsstand `d89460e` mit dem 4U-Diff, macOS arm64, Node `v26.13.1`, Playwright `1.65.1`, Chromium `159.0.8154.6`, headless. HTTP-Server aus dem Worktree und zwei getrennte Aufrufe.

```sh
python3 -m http.server 8015 --bind 127.0.0.1
GLIMMER_URL=http://127.0.0.1:8015 node plan/glimmertal/tests/browser/4u.mjs
```

38 Prüfungen bestanden in Desktop-, Touch-Hoch- und Touch-Querformat. Sie benutzen die ausgelieferten HUD-, Tagebuch-, Katalog-, Welt- und Story-Module sowie vorgegebene Weltzustände. Die Store-Integration prüft anschließend, dass die an diesen Bedienpunkten gesendeten Aktionen den echten Spielstand auf beiden Geräten ändern.

[Originalausgabe](browser.log) · [Messwerte](messwerte.json) · [Karte in Touch-Hochformat](karte-touch.png) · [Rätsel auf Desktop](raetsel-desktop.png)
