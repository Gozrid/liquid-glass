# Ideen für Glimmertal

Hier stehen Ideen, die noch nicht entschieden sind. Sobald eine Idee entschieden und einer Phase zugeordnet ist, wird sie in den [Hauptplan](glimmertal.md) übernommen und hier als übernommen markiert.

## Animierte Gesprächsszenen mit Bewohnern

Eingetragen am 07.12.2026 · offen

Wichtige Begegnungen mit Bewohnern laufen als kleine animierte Szene statt nur im Dialogfenster. Die Kamera löst sich von der Spielfigur und setzt das Gespräch in Szene, die Figuren bewegen sich und reagieren.

**Mögliche Bausteine**

- **Kameraführung.** Schnitt und Gegenschnitt zwischen Bewohnerin und Spielerinnen, eine Halbtotale auf alle Beteiligten, eine langsame Fahrt zum Ort des Geschehens und ein Schwenk auf Story-Stein oder Schrein. Weil der Baumeister Häuser versetzen kann, hängen die Kamerapunkte an benannten Punkten des Orts. Verdeckt ein Block die Sicht, weicht die Kamera aus.
- **Figuren.** Die Beteiligten drehen sich einander zu, gehen auf ihre Plätze und nutzen die vorhandenen Gesten. Haltung, Blinzeln und kleine Partikel wie Glimmerfunken zeigen Stimmungen.
- **Bühne.** Während der Szene verschwindet das HUD, schmale Balken oben und unten zeigen den Szenenmodus. Licht und Tageszeit lassen sich für die Szene festlegen.
- **Koop.** Beide sehen die Szene gleichzeitig, die Gastgeberin gibt den Takt vor. Weiter geht es, wenn beide bereit sind. Übersprungen wird nur mit Zustimmung beider. Gemeinsame Entscheidungen können direkt in der Szene fallen.
- **Einsatz.** Kapitelanfänge, Begegnungen mit Wächtern, Stufen der Freundschaft und Nebengeschichten, Feste und Finale. Alltagsgespräche bleiben kurz im Dialogfenster.
- **Daten.** Szenen sind wie Dialoge und Kapitel JS-Datentabellen mit Schritten: Kamera, Bewegung, Geste, Text, Warten, Entscheidung. Alles entsteht im Code, ohne Bild- oder Tondateien.
- **Geräte.** Auf Tablet und Handy bleibt der Text lesbar, ein Tippen führt weiter.

**Entschieden am 07.12.2026**

- Ist eine Spielerin beim Start einer Szene weit weg, wird sie an den Ort der Szene teleportiert.
- Gesehene Szenen lassen sich im Tagebuch wiederholen.

**Offene Fragen**

- Mit welchen Szenen fangen wir an, etwa Heddas Empfang in der Bruchlandung oder der Wurzelwächter? Eine Auswahl mit vorgeschlagener Reihenfolge steht in [Mögliche Cutscenes](glimmertal/cutscenes.md).
- Wie bauen wir es? Vorschlag für ein zentrales System: [Konzept Cutscene-System](glimmertal/cutscene-system.md).

## Gebrabbel für die Bewohner

Eingetragen am 22.12.2026 · offen

Die Bewohner sprechen wie in Animal Crossing: Der Text erscheint Buchstabe für Buchstabe, dazu erklingen im Takt kurze Laute mit eigener Stimme je Person. Heute spielt das Spiel beim Reden für alle dasselbe „hm-hm“.

Zum Anhören gibt es eine [Hörprobe](glimmertal/hoerprobe-stimmen/LIESMICH.md) mit Hedda, Brannik und Pim in zwei Klangarten.

**Offene Fragen**

- Der Klang gefällt nach dem Senken des Rauschens (22.12.2026). Welche Klangart nehmen wir: fließend mit `klatt-syn` oder Einzellaute aus dem eigenen Klangkern?
- `klatt-syn` wäre die erste fremde Bibliothek im Spiel. Der Hauptplan und die README nennen bisher „keine Abhängigkeiten“.
