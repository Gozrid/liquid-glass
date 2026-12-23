# Cutscenes, Stufe D · Spiegelsee

Lauf `2026-12-23-cs-d-1`, Zweig `glimmer/cs-d` ab `10d89179`. Server auf Port 8074, Browser stumm und ohne Fenster.

S12 bis S14 sind im Spiel. S14 ist die erste echte Entscheidung in einer Szene.

![S12 · Die Glocke unter Wasser](1-glocke.jpg)
![S13 · Das Schütz hebt sich](2-schleuse.jpg)
![S14 · Der Wächter steigt aus dem Wasser](3-aufstieg.jpg)
![S14 · Seine Frage](4-frage.jpg)

Alle Abschnitte am Computer und auf dem Handy hoch: [Bilderbögen](szenentor/)

## Die Szenen

- **S12 · Oles Nachricht**, nach `start`: Ole liest den Zettel vor, die Kamera taucht vom Steg zur Glocke hinab und endet am geschlossenen Schütz.
- **S13 · Die Schleuse**, nach `schleuse`: jede am eigenen Hebel. Das Bild zeigt zuerst das geschlossene Schütz und das ruhige Becken, dann hebt es sich und das Wasser strömt ein.
- **S14 · Der Schleusenwächter fragt**, direkt nach S13: Er steigt aus dem Wasser. Friedlich antworten beide in der Szene mit den bisherigen Antworten. Mit Gefahren fordert er sie heraus, danach beginnt der Kampf. Die Gabe folgt in beiden Fällen über `spiegelsee.gabe`.

## Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 822 von 822 |
| `pruefen.mjs alle` | alles in Ordnung. Bildhinweise nur zur Fahrt unter Wasser in S12, das ist gewollt. |
| Szenentor, drei Szenen | [57 von 57](szenentor/szenentor-2026-12-23-22-58-07.txt) |
| [Spiegelseetor `cs-spiegelsee`](../../cs-spiegelsee/2026-12-23-cs-d-2/protokoll.txt) (neu) | 52 von 52: ganzes Kapitel mit Szenen, friedlich (verschiedene Antworten, gemeinsame falsche, richtige) und mit Gefahren (keine Frage, Schläge im Wechsel), jeweils bis zur Gabe |
| Kapiteltor `5i` mit `GLIMMER_SZENEN=1` | [7 von 7](mit-szenen/5i.txt) ([Lauf](../../5i-store/2026-12-24-cs-d-3/protokoll.txt)) |

Alle Abschnitte sind am Computer, auf dem Tablet und auf dem Handy hoch und quer angesehen, der Weg mit Gefahren ebenso.

## Änderungen am System

- **Szenenlotse** (`lib.mjs`): Mit `GLIMMER_SZENEN=1` überspringt er auch Szenen mit einer Entscheidung. Vorher beantwortete er S14 selbst, und `5i` [wartete danach vergeblich](../../5i-store/2026-12-23-cs-d-1/protokoll.txt) auf den Schritt `waechter`. Mit `GLIMMER_SZENEN=ganz` antwortet er weiter selbst. `5i` ist damit nicht erprobt und wartet dort voraussichtlich wieder vergeblich.
- **Schleusenwächter** (`actors.js`): Die Augen folgen dem Kopf, sonst verschwanden sie beim Aufrichten.
- **Werkstatt:** Sie rechnet fließendes Wasser wie das Spiel.
- **`szene-hilfen.mjs`:** Die Prüfung der falschen Antwort wartet, bis beide Stimmen angekommen sind.
- **Prüfreihe:** `cs-spiegelsee` läuft in `--phase 8` mit.

## Festlegungen

- Der Wächter des Spiels ist in S13 ausgeblendet, damit er erst in S14 erscheint.
- Beim Wiedersehen zeigt S14 die Frage nicht, weil der Schritt erledigt ist. Die Schlussworte sind auch ohne sie verständlich.
- Aus dem Korrekturplan ist nichts umgesetzt.

## Grenzen und offen

- Hör- und Sichtprobe durch euch stehen aus. Alle Läufe waren stumm.
- Nur Chromium auf einem Rechner. Echte Handys und Tablets, Safari und Firefox sind ungeprüft.
- `cs-spiegelsee` lief vor der Änderung am Szenenlotsen und vor dem letzten Zusammenführen mit E und H. Das Tor bedient die Szenen selbst, danach kamen Szenentor und `5i` neu.
- Die volle Prüfreihe `--phase 8` lief nicht, sie gehört zu Stufe J.
