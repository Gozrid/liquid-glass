# 4P · Bestehende Höfe

Der Spielstand behält Weltformat 1. Inhaltsstand 3 trägt die Kapitelstarts unter `records.story` und die Platzierung des Altwalds unter `records.storyPlace.altwald` ein. Die Spielpartie leitet die Ortsauflage vor dem ersten Simulationstick aus demselben Stand ab. `checkpoint.places` bleibt unverändert. Platzierung und beide Kapitelstarts gehen gemeinsam als eine Revision ins Journal. Inhaltsstand 1 bekommt dabei auch die Hofausstattung von Inhalt 2. Ein bereits auf Inhalt 2 angehobener Hof erhält sie kein zweites Mal.

Die Suche bevorzugt den vorgesehenen Altwald-Standort und anschließend freie Plätze auf derselben Höhe. Sie berücksichtigt Ortsumfänge, die Figurenkörper und sämtliche expliziten Blockänderungen einschließlich Luft. Fehlende Prologmarken erhalten sichere Ersatzpositionen. Für Höfe ohne geeignete Fläche bleibt Inhalt 2 verfügbar. Werkstattwelten mit Weidenhang sind eingeschlossen. Die Hofprobe behält ihren eigenen Kapitelstand.

## Wiederholen

```sh
node --test plan/glimmertal/tests/unit/4p.test.mjs plan/glimmertal/tests/unit/2p.test.mjs
GLIMMER_URL=http://127.0.0.1:8017 node plan/glimmertal/tests/browser/4p.mjs
```

Der Browserlauf benötigt den [lokalen Server und Playwright](../../tests/README.md). Er öffnet den echten [0.7-Hof aus Lindhain](../../tests/fixtures/saves/lindhain-0.7.glimmertal.world) und einen [abgeleiteten 2er-Musterhof mit eigenem Stall](../../tests/fixtures/saves/4p-hof.mjs) jeweils zweimal mit zwei getrennten Profilen. Im bebauten Hof spielt er anschließend die Bruchlandung bis zur Freigabe des Altwalds durch. Derselbe ältere Musterhof dient zur Prüfung der Sonderfälle in Node.

[Store-Abnahme](2026-12-03-03-main/BERICHT.md) · [Gesamter Node-Lauf](2026-12-03-node-04/BERICHT.md)
