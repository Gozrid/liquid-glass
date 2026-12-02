# 1K · Hofprobe zusammengeführt und lokal abgenommen · 2026-12-02-01

**Anlass:** Die fünf Lieferungen der Hofprobe (S, F, G, U, R), ihre Verdrahtung und das Prüftor über den Store in den Hauptstand nehmen und dort wiederholen. **Ergebnis:** bestanden. Der lokale Store-Test beider Rollen ist erledigt, die Store-Fassung ist 0.5 mit Protokoll 3. Offen bleibt die Rückmeldung der Spielerinnen nach einem echten Spielabend.

Zusammengeführt: `glimmer/1k` bei `447442d` in `main` als `605af9d` (`--no-ff`). Integrationsadresse `http://127.0.0.1:8000`, Chromium aus Playwright, stumm.

## Was dazukam

- **Faden** (S, `sim/thread.js`): `thread.hold` und `thread.release`, der Faden erlischt, wenn die Halterin weggeht.
- **Saat und Beet** (F, `sim/farm.js`, `content/farm.js`): Saatgut aus dem Bündel nehmen, hacken, säen. Das Bündel wirkt genau einmal und gibt beiden je drei Samen.
- **Schrittfolge** (G, `sim/story.js`, `content/chapters/fadenprobe.js`): fünf Schritte, die in derselben Revision vorrücken wie die Aktion.
- **Bedienung** (U): Tasten Q und T, Touch-Flächen, Schrittanzeige mit Rolle und Taste, Meldungen für alle Ablehnungsgründe.
- **Darstellung** (R): Fadenband, Leuchtpunkt am Ziel, Schimmer um beleuchtetes Saatgut, drei neue Blockstile.
- **Verdrahtung** (I): Weg „Hofprobe“ im Startmenü, Kapitelwelt aus dem Katalog, Regeln aus allen Kapiteln, Fassung 0.5.

Die Berichte der Lieferungen: [1K-S](../../1k-s/2026-12-02-01/BERICHT.md), [1K-F](../../1k-f/2026-12-02-01/BERICHT.md), [1K-G](../../1k-g/2026-12-02-01/BERICHT.md), [1K-U](../../1k-u/2026-12-02-01/BERICHT.md), [1K-R](../../1k-r/2026-12-02-01/BERICHT.md).

## Prüftor `browser/1k.mjs`

Zwei dauerhafte Profile spielen die Hofprobe über den Store, jede Rolle einmal:

1. A eröffnet, B tritt bei, gleicher Stand nach dem Abgleich.
2. A hält den Faden auf das Bündel, B holt die Saat. Vorher lehnt die Regel mit `not_lit` ab.
3. Verbindung trennen, während B zugreift, neu verbinden: Saat genau einmal je Figur.
4. Beide hacken und säen sechs Felder, die Schritte rücken vor, Abschluss auf beiden Geräten.
5. Neustart beider Browser, die abgeschlossene Hofprobe steht in der Weltliste und zeigt keinen Schritt mehr.
6. Zweite Hofprobe mit vertauschten Rollen. Diesmal trennt A vor dem Senden: Das Bündel bleibt, nach dem Neuverbinden gibt es die Saat genau einmal.
7. Mitten im Schritt „Beet“ Neustart mit Gastgeberwechsel, dann zu Ende spielen.
8. Eine gewöhnliche Welt: Faden und Hof bleiben gesperrt, auch die Regel selbst lehnt ab.

Ergebnis im Hauptstand: **76 von 76**, Gesamtdauer 195 Sekunden. Abgleich beim ersten Verbinden 389 ms, nach dem Trennen 141 ms. [Protokoll](protokoll.txt), [Messwerte](messwerte.json), 18 Bildschirmfotos in diesem Ordner.

## Korrekturen der Integration

- **Kameraabstand** (`render/camera.js`, Eigentümer R): Die Schulterkamera hält ihr Auge jetzt auch seitlich, oben und unten 0,3 Blöcke von Wänden fern (`CLEAR`). Im Bild `2-faden-A.jpg` des ersten Laufs schnitt die nahe Ebene durch die Stollenwand. Das Tor misst den Abstand im engen Gang.
- **Zielanzeige** (`ui/hud.js`, Eigentümer U, und `play.js`): Am Saatgutbündel und am Ackerboden stand „Abbauen“, obwohl sich beides nicht abbauen lässt. Jetzt steht dort „Benutzen“ (`ziel.verb`, `data-verb`).
- **Prüftor.** Der erste Vergleich „gleicher Fingerabdruck“ las während des Spielens den Kopf vom letzten Abgleich und war damit schwächer als sein Name. Das Tor vergleicht jetzt den laufenden Stand beider Geräte (`liveHead`, `sameLive`). Die übrigen Tore vergleichen direkt nach dem Verbinden und sind nicht betroffen.
- **Musterwelt.** Der erste Export griff den gespeicherten Stand vor dem letzten Journalschreiben ab. Das Tor exportiert jetzt nach dem Verlassen der Welt.

## Musterwelt

`tests/fixtures/saves/hofprobe-0.5.glimmertal.world` ist die abgeschlossene zweite Hofprobe aus dem Tor: Revision 19, sechs gesäte Felder, Schritt „frei“. `unit/1k-i.test.mjs` lädt sie, vergleicht den Fingerabdruck und spielt sie weiter. Jede spätere Fassung muss sie laden.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/        # 283 von 283
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/<prüfung>.mjs
```

| Prüfung | Ergebnis | Lauf |
| --- | --- | --- |
| `browser/1k.mjs` | 76 von 76 | [1k/2026-12-02-01](../../1k/2026-12-02-01/protokoll.txt) |
| `browser/1k-u.mjs` | 104 von 104 |  |
| `browser/1k-r.mjs` | 30 von 30 |  |
| `browser/1i-licht.mjs` | 79 von 79 | [1i-licht/2026-12-02-03](../../1i-licht/2026-12-02-03/protokoll.txt) |
| `browser/1i-abnahme.mjs` | 92 von 92 | [1i-abnahme/2026-12-02-03](../../1i-abnahme/2026-12-02-03/protokoll.txt) |
| `browser/1i-sicherung.mjs` | 67 von 67 | [1i-sicherung/2026-12-02-03](../../1i-sicherung/2026-12-02-03/protokoll.txt) |
| `browser/0e.mjs` | 75 von 75 | [0e/2026-12-02-19](../../0e/2026-12-02-19/protokoll.txt) |
| `browser/0e-offline.mjs` | 13 von 13 | [0e/2026-12-02-20](../../0e/2026-12-02-20/protokoll.txt) |
| `browser/0e-ablage.mjs` | 19 von 19 | [0e/2026-12-02-21](../../0e/2026-12-02-21/ablage-protokoll.txt) |
| `browser/0d-n.mjs` | 54 von 54 | [0d-n/2026-12-02-06](../../0d-n/2026-12-02-06/protokoll.txt) |
| `browser/1n.mjs` | 27 von 27 | [1n/2026-12-02-05](../../1n/2026-12-02-05/protokoll.txt) |
| `browser/1n-idb.mjs` | 27 von 27 | [1n/2026-12-02-06](../../1n/2026-12-02-06/protokoll.txt) |
| `browser/1u.mjs` | 130 von 130 |  |
| `browser/1r.mjs` | 33 von 33 |  |
| `browser/1p.mjs` | 58 von 58 | [1p/2026-12-02-05](../../1p/2026-12-02-05/protokoll.txt) |
| `browser/1b.mjs` | 43 von 43 | [1b/2026-12-02-04](../../1b/2026-12-02-04/protokoll.txt) |
| `browser/1i-start.mjs` | 28 von 28 | [1i/2026-12-02-11](../../1i/2026-12-02-11/protokoll.txt) |
| `browser/0a.mjs` | 17 von 17 | [0a/2026-12-02-08](../../0a/2026-12-02-08/protokoll.txt) |
| `browser/0b-r.mjs` | 36 von 36 |  |
| `browser/0b-u.mjs` | 75 von 75 |  |
| `browser/0c-b.mjs` | 84 von 84 | [0c-b/2026-12-02-10](../../0c-b/2026-12-02-10/protokoll.txt) |
| `browser/0c-p.mjs` | 64 von 64 | [0c-p/2026-12-02-07](../../0c-p/2026-12-02-07/protokoll.txt) |

Zusammen 1231 Einzelprüfungen im Browser, keine fehlgeschlagen. Vorher lief dieselbe Reihe auf dem Zweig (Port 8004): 22 Prüfungen, 1230 Einzelprüfungen, keine fehlgeschlagen.

## Vertrag

Nachgeführt in [technik.md](../../../technik.md): 10.10 (Musterwelt erledigt), 10.11 (Ergänzungen aus den Lieferungen, Kameraabstand, Zielanzeige, Prüftor, Musterwelt).

## Offen

- **Rückmeldung der Spielerinnen.** Der Spielabend steht aus. Erst er zeigt, ob das Teilen des Saatguts, die Wege und die Schrittanzeige tragen. Der Punkt bleibt im Plan offen.
- **Weg aus dem Stollen.** Im Tor braucht die Figur, die das Saatgut holt, für den Aufstieg 49 bis 52 Sekunden, die Halterin 17. Das Tor trennt dabei nicht zwischen Rolle und Weg: Die Holerin war in beiden Durchgängen das Gastgerät und hat den längeren Weg aus der Nische. Die Prüfhilfe springt außerdem erst, wenn sie 1,5 Sekunden nicht vorankommt. Unabhängig davon folgt die eigene Figur auf dem Gastgerät den Ständen der Gastgeberin mit etwa 100 ms Verzug, eine Vorhersage der eigenen Bewegung gibt es nicht. Ob das am echten Gerät stört, klärt der Spielabend.
- **Geräte.** iPad, Touch am echten Gerät, WebKit, Firefox und zwei getrennte Rechner sind nicht geprüft (0T).
- **Kleinigkeiten.** Im Hochformat am Telefon berührt der Ring des Steuerknüppels die Schrittanzeige. `validateChapter` verlangt eine streng lineare Schrittfolge. Die Baumeister-Palette zeigt Bündel und Ackerboden, das ändert 2B.
