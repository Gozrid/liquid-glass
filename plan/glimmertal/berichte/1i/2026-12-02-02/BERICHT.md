# 1I · Probestollen und Startmenü mit Weltliste · 2026-12-02-02

**Anlass:** Vorarbeit der Integration, während die sechs Pakete der Phase 1 laufen. **Ergebnis:** bestanden.

Geprüfter Stand: Hauptstand nach `632239e` mit den Änderungen dieses Commits. Integrationsadresse `http://127.0.0.1:8000`.

## Probestollen

`content/places/stollen.js` ist der zweite Ort jeder neuen Welt (Orts-ID `stollen`, Ursprung `[4, 13, 0]`, 334 Zellen). Der Hofweg endet am Tor. Sieben Stufen führen nach Osten hinab, der Südgang biegt nach Westen, kreuzt die Teilstückgrenze bei x 16 und endet in einer Nische unter dem Hof. Der Stollen ist die Strecke für die Lichtprobe und der Ort der Nische aus der Hofprobe 1K.

Die reine Prüfung in `unit/1i-basis.test.mjs` hält fest: Der Bauplan ist gültig, jede Luftzelle räumt Fels frei, keine Zelle gehört schon zum Hof, Eingang, Biegung und Nische sind vom Ende des Hofwegs aus zu Fuß erreichbar, über den Gängen liegt die Plateaudecke.

## Startmenü

`ui/start.js` zeigt mit `worlds` die Welten dieses Profils: öffnen, als Datei sichern, löschen mit Rückfrage, neue Welt mit Namen, Welt aus Datei laden. Ohne `worlds` verhält es sich wie in Phase 0. Die Sitzung übergibt die Liste, sobald der Weltspeicher (1P) integriert ist.

Belege: [Weltliste](1-weltliste.png), [schmale Fläche](2-schmal.png).

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                            # 117 von 117
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/1i-start.mjs  # 24 von 24
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0a.mjs        # 17 von 17, Lauf 0a/2026-12-02-06
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs        # 75 von 75, Lauf 0e/2026-12-02-08
```

Protokolle: [Startmenü](protokoll.txt), [Store-Einstieg](../../0a/2026-12-02-06/protokoll.txt), [Koop über den Store](../../0e/2026-12-02-08/protokoll.txt). `parts` enthält jetzt 37 Dateien.

Zwei Erwartungen in `unit/0e-welt.test.mjs` gingen von genau einem Ort aus. Sie prüfen jetzt den Hof als ersten Ort und seine Anker.

## Vertrag

- technik.md 9.3 nennt Lage und Anker des Stollens, 9.11 die Schnittstelle des Startmenüs.
- technik.md 9.9: Auch das Gastgerät kann das gemeinsame Sichern anstoßen (`sync.askSave()`, `onSaveAsk()`, Nachricht `saveAsk`). Paket 1N hat die Ergänzung während der Arbeit erhalten.

## Offen

- Sichtprüfung des Stollens im Spiel folgt mit der Lichtprobe.
