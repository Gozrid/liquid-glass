# Eine Szene schreiben

Kurze Anleitung für eine neue Cutscene in Glimmertal. Alle Felder stehen im [Vertrag, Abschnitt 17](technik.md#17--cutscenes-23122026), was erzählt wird, im [Cutscene-Plan](cutscenes.md). Wie Szenen aussehen, klingen und sprechen, legt der [Szenen-Stil](szenen-stil.md) fest: vor dem Schreiben lesen.

## In fünf Schritten

1. **Datei anlegen:** Vorlage unten nach `assets/js/os/store/apps/glimmer/content/scenes/<kennung>.js` kopieren. Der Dateiname nimmt Bindestriche statt Punkte: `altwald.erwachen` liegt in `altwald-erwachen.js`.
2. **Anmelden:** zwei Zeilen, jeweils unter der Kommentarzeile der eigenen Stufe.
   - in `content/scenes/index.js`: `export { default as altwaldErwachen } from './altwald-erwachen.js';`
   - in `assets/js/os/store/catalog/spiele.js` bei `parts`: `'glimmer/content/scenes/altwald-erwachen.js',`
3. **Prüfen:** `node plan/glimmertal/tests/szenen/pruefen.mjs altwald.erwachen`. `FEHLER` muss weg, `Bild` ist ein Hinweis zum Ansehen.
4. **Ansehen:** in der Werkstatt spulen, alle vier Bildformate durchschalten, Kameras nachstellen.
5. **Abnehmen:** Szenentor laufen lassen und **jeden Bilderbogen selbst ansehen**.

Am Spielcode, an Kapiteln und am Spielstand ändert sich dabei nichts. Fehlt dem System ein Baustein, gehört das in den Bericht.

## Vorlage

Diese Szene ist vollständig und läuft so. Zeilen streichen, die nicht gebraucht werden.

```js
// altwald-erwachen.js — Glimmertal: Der Wurzelwächter erwacht. Format: technik.md 17.2.
export default {
  id: 'altwald.erwachen', name: 'Der Wurzelwächter erwacht', place: 'altwald',
  after: { chapter: 'altwald', step: 'schrein' },
  cast: {
    ich: { at: ['waechter', [2, 0, 1]], face: 'wurzelwaechter' },
    du: { at: ['waechter', [2, 0, -1]], face: 'wurzelwaechter' },
    wurzelwaechter: { at: 'waechter', face: 'ich', gesture: 'schlafen' },
  },
  sky: { hour: 19 },
  music: 'still',
  beats: [
    // Ankommen: eine Fahrt, kein Text
    { camera: { shot: 'fahrt', from: ['waechter', [6, 5, 8]], to: ['waechter', [4, 3, 6]], look: 'wurzelwaechter', time: 3.5 } },
    // Etwas passiert: Geste, Klang, Teilchen, Wackeln
    { camera: { shot: 'fest', at: ['waechter', [4, 2, 5]], look: 'wurzelwaechter', shake: { strength: 0.5, start: 0.6 } },
      gesture: { wurzelwaechter: { kind: 'erwachen', start: 0.4 }, ich: { kind: 'startle', start: 0.9 }, du: { kind: 'startle', start: 1.1 } },
      sound: { name: 'scene.rock', start: 0.6, at: 'wurzelwaechter' }, particles: { kind: 'staub', at: 'wurzelwaechter', start: 0.5, time: 2 } },
    // Gespräch: Text wartet auf beide
    { say: 'wurzelwaechter', text: 'Wer weckt mich? {@ und &, ich|Ich} kenne euer Licht.', camera: { shot: 'nah', on: 'wurzelwaechter' }, music: 'altwald' },
    // Entscheidung, nur im friedlichen Weg
    { when: { peaceful: true }, say: 'wurzelwaechter', text: 'Was hilft einer Wurzel, die gerissen ist?', camera: { shot: 'schulter', from: 'ich', on: 'wurzelwaechter' },
      choice: { chapter: 'altwald', step: 'waechter', options: { verbinden: 'Wieder verbinden', trennen: 'Ganz trennen' }, wrong: { trennen: 'Dann stirbt sie. Denkt noch einmal nach.' } } },
    // Ausklang
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], angle: 70, time: 4 }, gesture: { wurzelwaechter: 'beruhigen', ich: 'nod', du: 'nod' } },
  ],
};
```

Mehrere ähnliche Szenen teilen sich eine Datei:

```js
export default {
  name: '$gabe', place: '$ort', after: { chapter: '$ort', step: 'gabe' },
  cast: { ich: { at: 'waechter' }, du: { at: ['waechter', [1, 0, 0]] } },
  beats: [{ title: '$gabe', camera: { shot: 'umkreisen', around: ['ich', 'du'], angle: 160 }, gesture: { ich: 'lift', du: 'lift' } }],
  instances: [
    { id: 'altwald.gabe', values: { gabe: 'Formstab', ort: 'altwald' } },
    { id: 'spiegelsee.gabe', values: { gabe: 'Wasserform', ort: 'spiegelsee' } },
  ],
};
```

Braucht eine Variante eigene Abschnitte, darf ein Wert auch eine ganze Liste sein (`beats: '$abschnitte'`), oder der Eintrag überschreibt das Feld: `{ id, values, beats: [ … ] }`.

## Rezepte

| Ich möchte | So |
| --- | --- |
| Eine Brücke entsteht vor unseren Augen | `blocks: { bruecke: { at: 'bruecke', cells: ALTWALD_BRIDGE_OFFSETS.map((c) => [...c]), show: 'block.air' } }`, dann im Abschnitt `build: { bruecke: { time: 3, order: 'liste', sound: 'block.set' } }`. Die Versätze kommen per Import aus `content/places/`. Haben Spielerinnen dort vorher selbst gebaut, hält `only: 'block.plank'` ihre Blöcke im Bild. |
| Ein Tor öffnet sich | dieselben Zellen mit `show: 'block.fence'` (Baumstämme: `block.log`, Sturmwand: `block.storm`) und `build`, denn in der Welt ist es schon offen |
| Jemand kommt dazu | `cast: { jorin: { at: …, hidden: true } }`, im Abschnitt `show: { jorin: true }, move: { jorin: { to: 'ich' } }` |
| Jede steht an ihrer Station (Winde, Schleuse, Harfe) | `swap: true` an der Szene, `cast: { ich: { at: 'winde' }, du: { at: 'gegengewicht' } }`. Steht es im Spiel andersherum, tauschen die Rollen von selbst. |
| Beide umarmen sich | nebeneinander stellen (höchstens 2,5 Blöcke), `gesture: { ich: 'hug', du: 'hug' }` |
| Der Ballon fliegt mit uns | `props: { ballon: { kind: 'ballon', at: …, to: …, time: 5, riders: ['ich', 'du'] } }`, in `cast` beide mit `free: true` |
| Es wird Abend | `sky: { hour: 21, time: 4 }` im Abschnitt. Über Mitternacht weiterzählen: 25 ist ein Uhr. |
| Es ist immer Winter, auch beim Wiedersehen im Sommer | `season: 'winter'` bei der Szene, dazu `start: 'blende', end: 'blende'` |
| Volle Körbe, Laternen, Girlanden, eine gedeckte Tafel | `props` mit `korb`, `laterne`, `girlande`, `festtafel` (Arten im [Vertrag 17.6](technik.md)), Beispiele in `fest-*.js` |
| Zwei Sichten nacheinander | `camera: [{ shot: 'fest', …, time: 2 }, { shot: 'nah', …, blend: 0.8 }]` |
| Weiter Blick übers Tal oder zu den Inseln | `wide: true` bei der Szene, sonst verschluckt der Dunst auf dem Handy das Motiv. Beispiele: `absturz.js`, `finale-tal.js` |
| Stille vor einem Klang | `music: 'still'`, dann `sound: { name: 'scene.crash', start: 1 }` |
| Kurzer Moment ohne Tippen | `agree: false`, `bars: false`, höchstens zehn Sekunden. Tippen beendet ihn frühestens nach zwei Sekunden. |
| Nur beim ersten Fest anders | zwei Szenen mit `when` oder ein Abschnitt mit `when: { open: 'folgejahr/jahr' }` |
| Je nach Wahl in einer Nebengeschichte anders | zwei Szenen mit `when: { unchosen: 'jorin/hof' }` und `{ chosen: 'jorin/hof' }`: `neben-jorin.js`, `neben-jorin-hof.js` |

## Anschluss an S01 und S02

Die Gaben (S01, `gabe.js`) und die Ankünfte (S02, `gebiet.js`) sind für alle Kapitel fertig. **Beide Dateien nicht mehr anfassen.** Sie beginnen von selbst.

| Stufe | Was schon da ist | Was das für die eigenen Szenen heißt |
| --- | --- | --- |
| C bis F | `<ort>.ankunft` beim ersten Betreten des Gebiets, `order: -1` | Sind die Ankunft und S08, S12, S15 oder S18 zugleich fällig, spielt die Ankunft zuerst. Sie zeigt schon den Schwenk mit Ortsnamen. Die eigene Szene beginnt also gleich mit ihrem Motiv, ohne Titel. |
| C, E, F | `altwald.gabe`, `kammgebirge.gabe`, `daemmermoor.gabe` nach dem Schritt `gabe` | S11, S17 und S19 hängen am Schritt davor (`waechter`, `waechterin`) und zeigen die Gabe nicht. Sie enden bei Wächter und Paar, die Gabe folgt nach der gemeinsamen Zustimmung am Schritt `gabe`. |
| D | `spiegelsee.gabe` nach `gabe` | S14 endet ebenso ohne Gabe, S46 nach dem Schritt `waechter` auch. |
| G | `finale.gabe` nach `gabe` | S24 (`vereint`) endet mit dem Stein. S25 kommt nach S01: `after: { scene: 'finale.gabe' }`. Der Abspann wartet, bis keine Szene mehr fällig ist. |
| G | `himmelsinseln.ankunft` nach `aufstieg`, `order: 1` | S20 hängt am selben Schritt und spielt mit `order: 0` (Vorgabe) davor. Sie endet am Korb auf den Inseln (`himmelsinseln/korb-inseln`), dann folgt der Schwenk. |

Das Gebiet `himmelsinseln` reicht bis zur Ballonwiese im Tal. `after: { region: 'himmelsinseln' }` gilt deshalb schon am Hof und taugt nicht als Auslöser.

Auf der Wiese hinter dem Hof steht der Ballon als Blöcke. Wo er stört, blendet ihn `VALLEY_BALLOON_GONE` aus `content/places/himmelsinseln.js` aus. Beispiel in `absturz.js`.

## Worauf es ankommt

- **Kurz.** Ein Abschnitt zeigt eine Sache. Zwei bis vier Sekunden ohne Text, ein bis zwei Sätze je Text. Gesten und Kamera erzählen mit.
- **Die Szene spielt nach dem Schritt.** Die Welt ist schon verändert. Was vorher anders war, zeigst du mit `blocks`.
- **`ich` und `du` tauschen je Gerät.** Beide sollen gleich stehen können, also symmetrisch stellen. Muss eine bestimmte Figur links stehen, nimm `eins` und `zwei`. Spielfiguren sagen möglichst nichts, sie haben keine Stimme.
- **Entscheidungen** brauchen die Antworten des Kapitelschritts und beide nah am Ziel: `cast.ich.at` höchstens zwei Blöcke von der Marke des Schritts, mit freier Sicht. `pruefen.mjs` meldet beides. Mit Gefahren statt friedlich entfällt der Abschnitt. Die Szene muss auch ohne ihn verständlich sein, und ein Text danach darf keine Antwort voraussetzen. Nach der richtigen Antwort steht der Wächter noch: Erst zeigen beide im Spiel, was sie geantwortet haben. Die Szene endet deshalb mit seiner Bitte, die Lösung zeigt die Szene nach dem Schritt.
- **Weg vom Rand.** Kopf und Hände der Figuren nicht in Blätter und Wände stellen. Das Spiel sucht freie Sicht, aber ein guter Platz ist besser.
- **Gegenstände** aus `props` weichen der Kamera nicht aus. Steht einer davor, meldet `pruefen.mjs` einen Bildhinweis. Trotzdem im Bogen nachsehen.
- **Dorfbauten** kommen mit der Zeit dazu (Bank, Linden, Beete, Pavillon). `pruefen.mjs` spielt jede Szene auch mit allen Bauten und meldet `Dorfbauten im Weg`. Ansehen: `bilder.mjs <szene> --welt gebaut`, in der Partie `szene.mjs <szene> --bauten`.
- **Alte und bebaute Welten.** Rechne damit, dass Spielerinnen am Ort gebaut haben. Prüfe Kameras nah am Boden besonders.
- **Texte** auf Deutsch, im Ton der Person, höchstens 140 Zeichen. Keine Insider des Paares und keine angenommenen Vorlieben.

Antworten der Wächter, die Texte stehen in `GUARDIANS` (`content/creatures.js`):

| Schritt | Antworten (die richtige zuerst) |
| --- | --- |
| `altwald/waechter` | `verbinden`, `trennen`, `begiessen` |
| `spiegelsee/waechter` | `wasser-ableiten`, `wasser-stauen`, `mauer-erhoehen` |
| `kammgebirge/waechter` | `entlasten`, `belasten`, `festhalten` |
| `daemmermoor/waechterin` | `heimleuchten`, `verbergen`, `rufen` |
| `finale/krone` | `zusammenstehen`, `vorauseilen`, `warten` |

## Werkstatt

Server der Arbeitskopie starten und `http://127.0.0.1:<port>/plan/glimmertal/werkstatt/index.html` öffnen. Die Seite wird nicht ausgeliefert.

- **Szene und Welt** wählen. „Passend zur Szene“ baut die Welt, in der ihr Auslöser gerade gilt. Dazu gibt es die Musterwelten und eigene Weltdateien.
- **Zeitleiste:** Klicken und Ziehen spult. Leertaste spielt ab, Pfeile gehen zehntelsekundenweise.
- **Kamera hier übernehmen:** F fliegt frei (Ziehen dreht, W A S D läuft, Leertaste und C heben und senken). K kopiert die Stelle als fertige Zeile, relativ zum nächsten Anker oder zur gewählten Figur. B kopiert die Stelle am Boden für `at` oder `move`. „Fahrt: Anfang“ und „Fahrt: Ende“ ergeben zusammen eine Fahrt.
- **Einblenden:** Anker, Laufwege, Kamerabahn.
- **Prüfung:** Fehler mit Stelle, ein Klick springt hin. „Bild in allen Formaten prüfen“ sucht verdeckte Motive. „Erlaubte Namen“ nennt Anker, Gesten, Klänge und Gegenstände.
- Eine gespeicherte Szenendatei lädt von selbst neu und bleibt an derselben Stelle.

Wer ohne sichtbaren Browser arbeitet, nimmt `pruefen.mjs` und `bilder.mjs`: `python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/szenen/bilder.mjs altwald.erwachen --format hoch,quer --abschnitt 2,3 --zeit 0.1,0.6,1` legt in Sekunden einen Bogen nach `.lokal/bilder/`. `quer` ist das fableOS-Fenster auf dem Handy (832 × 220, der Text steht daneben), `vollquer` das Vollbild (844 × 390). `hoch` zuerst ansehen: Dort ist das Bild nur etwa so breit wie 0,9 mal der Abstand, zwei Personen brauchen rund fünf Blöcke. Zum Nachstellen einzelner Bilder lässt sich die Werkstatt mit Playwright steuern: `window.werkstatt.springe(abschnitt, sekunde)`, warten bis `stand().geladen`, dann ein Foto von `#schau`. [Beispiel im Werkstatttor](tests/browser/cs-werkstatt.mjs).

## Szenentor

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<ordner des playwright-pakets>
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/szene.mjs altwald.erwachen altwald.bruecke
```

- Zwei Profile spielen jede Szene in einer echten Partie: Beginn über den echten Auslöser, Warten auf die andere, falsche und richtige Antwort, Weiterlauf des Spiels, Wiedersehen im Tagebuch, Überspringen.
- Bilder und Bögen liegen in `plan/glimmertal/.lokal/szenen/<zeit>/<szene>/bogen-<format>.jpg` für `computer`, `tablet`, `hoch` und `quer`. `--bericht <ordner>` legt sie zusätzlich dort ab. `--kurz` lässt Wiedersehen und Überspringen weg, `--gefahren` spielt in einer Welt mit Gefahren statt friedlich.
- Alle Agents teilen sich **eine Browsersperre**. Mehrere Szenen in einem Aufruf bündeln, vorher mit `pruefen.mjs` aufräumen und den Browser nicht zum Ausprobieren benutzen.
- Reihenfolge der Kommandos für eine Lieferung: `pruefen.mjs` für die eigenen Szenen, `node --test plan/glimmertal/tests/unit/`, dann das Szenentor.
- **Bestehende Tore** laufen ohne Szenen und bleiben unverändert. Ob das Kapitel mit den neuen Szenen durchläuft, zeigt dasselbe Tor mit `GLIMMER_SZENEN=1` davor (für Altwald `4i.mjs`, für die übrigen Kapitel `5i.mjs`, für das Finale `6i.mjs`).

## Fertig ist eine Szene, wenn

- `pruefen.mjs` und das Szenentor ohne Fehler durchlaufen,
- du alle vier Bilderbögen angesehen hast: Gesichter frei, Motiv im Bild, Text nicht über dem Gesicht, keine Figur in einer Wand,
- sie auch mit Gefahren statt friedlich und beim Wiedersehen verständlich ist,
- ihre Punkte in [cutscenes.md](cutscenes.md) abgehakt sind.
