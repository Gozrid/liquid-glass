# 4G · Orts- und Kapitelinhalte · 03.12.2026

Der Altwald liegt westlich von Weidenhang. Die Kapitelmodule liefern reine Daten des Formats 2. Der Prolog benutzt den Hof und Lindhain. Der Abschluss von Heddas vorhandenem Dorfauftrag zählt auch dann, wenn er vor dem Prolog gespeichert wurde. Die erste Nacht und das Zerbrechen des Glimmsteins sind als Kapiteltext umgesetzt. Die gemeinsame Zustimmung an der zweiten Prologstation gibt beiden Figuren den Glimmerfaden.

## Schnittstellen

| Zweck | Kennung oder Position |
| --- | --- |
| Prologfolge | `prolog/bruchlandung`, `glimmerfaden`, `ankunft`, `frei` |
| Prologanker | `weidenhang/spawn.1` bei `[-3,20,-3]`, `weidenhang/path.start` bei `[-2,20,-5]`, `lindhain/market` bei `[-1,20,-33]` |
| Altwaldfolge | `altwald/start`, `bruecke`, `schrein`, `waechter`, `gabe`, `frei` |
| Weltverankerung | `ALTWALD_ORIGIN = [-42,11,-11]` |
| Versetzbarer Kapitelstart | `altwald/story-stein` bei `[-20,20,1]` |
| Brückenreparatur | `altwald/bruecke` bei `[-23,20,1]`, neun Zellen bei `x=-28…-26`, `y=19`, `z=0…2`, Kosten fünf Planken je Figur |
| Gegenüberliegendes Ufer | `altwald/schrein` bei `[-34,20,1]`, `altwald/waechter` bei `[-38,20,1]`, freie Anker `wurzel-links` und `wurzel-rechts` |
| Rätsel und Gabe | `wurzelwaechter`, zwei abwechselnde Treffer oder gemeinsame Wahl `verbinden`, anschließend gemeinsame Annahme von `formstab` |

4P kann bei bearbeiteten Hofplänen ausgehend von den geprüften Standardkoordinaten nach freien Ersatzplätzen auf festem Boden suchen. Die Kapitel verweisen auf Orte im Katalog. Ihre `world.places` bleiben leer, damit bei einer Kapitelwelt keine Ortskennung doppelt geladen wird.

## Lauf

Geprüfter Basisstand `8970878` mit dem 4G-Inhaltsdiff, macOS auf arm64, Node `v26.13.1`. Der Lauf benutzt echte Orts-, Welt- und Bewegungsmodule ohne Browser. Aufruf im Worktree und [Originalausgabe](node-test.log).

```sh
node --test plan/glimmertal/tests/unit/4g-inhalt.test.mjs
```

Sechs Prüfungen erfolgreich. Der Bauplan enthält 13 156 Zellen und benötigt im menschenlesbaren Ortsdateiformat 247 204 UTF-8-Bytes. Fünf Generator-Startwerte haben freie Anker und begehbare Abschnitte. Ohne Reparatur scheitert der Sprung über die Brückenlücke, eine seitlich gebaute Reihe überquert sie. Mit geschlossenen Reparaturzellen führt derselbe Weg vom Waldeingang bis zum Wächter. Nach einem Fall in die Schlucht gelangen die Figuren über die Gerölltreppe wieder auf das Hofufer.

Am Gesamtstand folgen die gemeinsame Validierung der Kapitel und die Prüfung von Zustimmung, Inventarabbuchung, alternierenden Treffern und dauerhaftem Kapitelstand. Die Ortsprüfungen belegen diese Spielregeln nur über die Positionen und Daten, die sie auswerten.
