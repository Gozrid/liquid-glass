# 3D · Dorfbewohner und Alltag

Lauf vom 03.12.2026 auf Darwin arm64 mit Node.js v26.13.1. Paketbasis `beebe47`, Ortsentwurf aus Glimmertal 3B `379f488`. Sechs Tests bestanden. [Ausgabe](unit.txt)

```sh
GLIMMER_LINDHAIN=../3b/assets/js/os/store/apps/glimmer/content/places/lindhain.js node --test plan/glimmertal/tests/unit/3d.test.mjs
```

Nach der Zusammenführung genügt der Aufruf ohne `GLIMMER_LINDHAIN`. Die Prüfung verwendet dann den ausgelieferten Ort aus derselben Arbeitskopie.

- Zwölf Personen erreichen morgens den Arbeitsplatz, besuchen zeitversetzt den Markt und kehren abends an die Tür zurück. Die Prüfung kontrolliert alle fünf Ticks den jeweils aktuellen Fußpunkt, die Bewegung und die Kopffreiheit. Eine zweite Runde benutzt Heddas im Baumeister versetztes Haus nach dem Export und Import des Entwurfs. Eine Blockänderung am Arbeitsanker und der anschließende Abbau prüfen die Wegaktualisierung.
- Der fahrende Händler ist am 3., 8. und 12. jeder Jahreszeit im Ort. Am 12. findet von 11 bis 17 Uhr das jeweilige Jahreszeitenfest statt. Alle zwölf kommen zur gleichen Zeit an unterschiedliche Plätze am Markt.
- Gespräche und Geschenke zählen je Bewohner und Spieltag einmal für den gemeinsamen Ruf. Beide können denselben Auftrag annehmen beziehungsweise abschließen. Beim Abschluss erhält die handelnde Figur die Ware. Wiederholte Anfragen verbuchen weder Geschenke noch Belohnung erneut.
- Zwei Simulationsinstanzen mit getrennten Weltkopien, das Abspielen bestätigter Änderungen und ein exportierter und erneut geöffneter Spielstand stimmen überein. Die Positionen entstehen lokal aus Uhr und begehbaren Zellen. Nach Änderungen an den Blöcken aktualisiert die Sitzung die Routen über `village.changed(delta.blocks)`. Browserdarstellung, Koop und Handel folgen im integrierten Phasenlauf.
