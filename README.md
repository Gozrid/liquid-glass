# Fable 5.2 — Liquid Glass zum Anfassen

Ein interaktiver Liquid-Glass-Showcase und ein komplettes Betriebssystem im Browser – im Geist von macOS, mit eigenem Namen, eigenem Zeichen und eigenen Symbolen.
Reines HTML, CSS und JavaScript: kein Framework, kein Build-Schritt, nichts zu installieren. Einziger fremder Code ist der kleine Sprachsynthesizer [klatt-syn](https://github.com/chdh/klatt-syn) (MIT) für die Stimmen in Glimmertal, er liegt samt Lizenztext bei.

**Live:** <https://gozrid.github.io/liquid-glass/> · **fableOS direkt:** <https://gozrid.github.io/liquid-glass/os.html>

Entworfen und programmiert von Claude Fable 5.2 (Anthropic) in Claude Code.

## Was drin ist

### Showcase (`index.html`)

- **Hero** – Glastropfen folgen dem Zeiger, verschmelzen miteinander und brechen die Überschrift (WebGL2-Shader mit SDF-Formen, Dispersion und Glanzlichtern).
- **Material-Labor** – ziehbare Linsen mit Reglern für Brechung, Dispersion, Frost, Glanz und Verschmelzung.
- **Komponenten** – Schalter, Regler, Segmente, Morph-Menü, Morph-Kapsel, Neigekarte, Tab-Leiste, Mitteilungen.
- **Experimente** – Partikel-Strömung, Sequencer mit synthetisierten Klängen, Stoffsimulation, Live-GLSL-Editor, Live-Diagramm, federnde Buchstaben.
- **Drumherum** – Befehlspalette (<kbd>⌘</kbd>/<kbd>Strg</kbd> + <kbd>K</kbd>), Hell/Dunkel-Wechsel, Glas-Zeiger.

### fableOS (`os.html`)

**Als App installierbar (PWA).** Menü mit dem Tropfen → „fableOS installieren …“ (oder App Store, Einstellungen, Installieren-Symbol des Browsers). Danach hat fableOS ein eigenes Fenster und Symbol, startet ohne Netz, öffnet Text- und Bilddateien deines Computers, bietet Kurzbefehle am App-Symbol und zeigt ungelesene Mitteilungen als Zähler. Ein Service Worker speichert alles für unterwegs und meldet neue Versionen unter *Einstellungen → Allgemein → Softwareupdate*.

**App Store.** 23 Apps zum Laden – jede wird beim Klick auf „Laden“ wirklich heruntergeladen, läuft danach offline und lässt sich wieder entfernen. Dazu Updates, Datenschutz-Angaben pro App und **Web-Apps**: jede Adresse wird auf Wunsch zur App mit eigenem Symbol und Fenster.

| Rubrik | Apps |
| --- | --- |
| Alltag | Kalender · Erinnerungen · Uhr (Weltuhr, Wecker, Stoppuhr, Timer) · Wetter · Karten |
| Kreativ | Fotos · Musik (generativer Player) · Kamera · Sprachmemos · Beats · Pixel · Klangschmiede (Soundeffekte) |
| Spiele | Schach · Sudoku · Minenfeld · Lichtspur · Patience · Sperrzone (3D-Shooter) · Glimmertal (Koop-Blockwelt für zwei) |
| Werkzeuge | Tafel (Kanban) · Fokus · Farben |
| Entwicklung | Code (Editor mit Ausführen in der Sandbox) |

**Sperrzone** ist ein Shooter aus der Ich-Perspektive mit eigenem WebGL2-Renderer (Schatten der Sonne, erzeugte Texturen, Figuren aus Quadern): zwei Karten, sieben Waffen, Team-Deathmatch, Frei für alle und Herrschaft, Bots mit Wegesuche in drei Stufen, Laufbahn mit Rängen – und Mehrspieler für bis zu acht Spieler, die sich über Einladungscodes direkt von Gerät zu Gerät verbinden (WebRTC, kein Server). Ab Sperrzone 2.0 prüfen Mitspieler die Protokollversion des Gastgebers und lehnen eine andere ab; ältere Fassungen kennen diese Prüfung noch nicht – darum spielen alle mit frisch geladener Seite.

**Glimmertal** ist ein Koop-Spiel für genau zwei in einer Welt aus Blöcken, mit eigenem WebGL2-Renderer und einer Simulation, bei der das Gerät der Gastgeberin entscheidet. Nach einer Bruchlandung übernehmen die beiden einen verwilderten Hof, bestellen Felder durch vier Jahreszeiten, kochen, bauen mit über hundert Blockarten und besuchen das Dorf Lindhain mit zwölf Bewohnern, Läden und Festen. Die Geschichte führt in sieben Kapiteln zu den Himmelsinseln, den Wächtern begegnet man friedlich oder im Kampf, und nach dem Abspann geht das Jahr mit Nebengeschichten, Glimmerwesen und einer Wildnis weiter. 41 gemeinsam erlebte Filmszenen mit Kamerafahrten und Kauderwelsch-Stimmen erzählen die Wendepunkte, vom Absturz des Ballons bis zu den Festen im Jahr danach, und lassen sich im Tagebuch noch einmal ansehen. Die beiden verbinden sich über Einladungscodes direkt von Gerät zu Gerät (WebRTC, kein Server). Jede führt ihren eigenen Spielstand, Welten lassen sich als Datei weitergeben, und nach einem Update öffnen ältere Welten weiter. Bilder, Klänge und Musik entstehen im Code. Geprüft ist Glimmertal bisher mit zwei Chromium-Profilen auf einem Rechner, der Durchlauf auf zwei echten Geräten steht aus.

**Klangschmiede** entwirft Soundeffekte aus Schichten: Oszillatoren, Rauschen, Klicks, Druckstöße, Resonanzen, Saiten und Körner laufen durch Ketten aus Filtern, Hüllkurven, Verzerrung, Echo, Hall und Modulation. Jede Änderung wird sofort im Hintergrund (Web Worker) neu gerechnet, als Wellenform, Spektrogramm und Messwerte gezeigt und auf Wunsch gespielt; dazu Varianten, Würfeln aus 14 Generatoren, Mutieren, Widerrufen, Vergleich mit einem gemerkten Stand und mit einer Referenz. 70 Werksklänge liegen bei. Die **Bibliothek** versammelt die Klänge von fableOS, Sperrzone (alle 114 Rezepte) und zehn weiteren Apps zum Anhören, mit Suche, „Alle abspielen“ und einem Hörprobe-Protokoll (gut / nacharbeiten / Notiz), das sich als Markdown-Bericht kopieren lässt. Ein Rezept von Sperrzone lässt sich als Vorlage öffnen, mit dem Original vergleichen und mit einem Klick ins Spiel einsetzen – das bleibt über einen Neustart erhalten und lässt sich zurücknehmen. Ausgabe als WAV (16/24 Bit, 32 Bit Gleitkomma; 48/44,1/22,05 kHz), alle Varianten als ZIP, Patch (`.klang.json`) oder fertiger Code: ein Rezept für `shooter.js` oder eine Tonfolge für `tone()`. Alle Klänge entstehen im Code – es gibt keine Tondateien.

Fest eingebaut sind Dateien, Web, Notizen, Terminal, Rechner, Malen, Klang, Prisma (Spiel), Aktivität, Einstellungen und der App Store. Kalender, Fotos, Musik, Wetter und Uhr sind vorinstalliert.

**Schreibtisch und Fenster**

- Menüleiste mit System-, App-, Ablage-, Bearbeiten- und Fenster-Menü, Statussymbolen (Netz, Akku, „Läuft gerade“), Kontrollzentrum und Mitteilungszentrale.
- Dock mit Lupe, Umsortieren per Ziehen, Zählern und Papierkorb; **Apps** (<kbd>F4</kbd>) zeigt alle Programme als Raster mit Suche und Entfernen-Modus.
- Fenster-Manager: Ziehen, Skalieren, Einrasten an Rändern und Ecken, Kachel-Auswahl am grünen Knopf, **mehrere Schreibtische**, Übersicht (<kbd>F3</kbd>), App-Umschalter (<kbd>⌥</kbd> <kbd>Tab</kbd>), Fenster der letzten Sitzung kommen nach dem Neustart wieder.
- **Suche** (<kbd>⌘</kbd>/<kbd>Strg</kbd> + <kbd>K</kbd>): Apps, Dateien nach Name und Inhalt, Einstellungen, Store, Befehle, Rechnen, Umrechnen (`5 km in mi`), Zwischenablage.
- **Fable** (<kbd>⌥</kbd> <kbd>Leertaste</kbd>): ein Assistent, der fableOS auf Zuruf bedient – „Installiere Schach“, „Timer 5 Minuten“, „Notiz: Milch kaufen“. Getippt oder gesprochen, mit festen Mustern, komplett auf dem Gerät.
- Widgets auf dem Schreibtisch (Uhr, Kalender, Merkzettel, Speicher, Akku und die Widgets installierter Apps), acht Live-Hintergründe oder ein eigenes Bild, Bildschirmschoner, aktive Ecken, Nachtlicht, Sperrbildschirm mit optionalem Passwort.
- Einrichtungsassistent beim allerersten Start („Hallo“ – Name, Design, Akzentfarbe) und **Bildschirmfoto** (<kbd>⌃</kbd> <kbd>⌥</kbd> <kbd>S</kbd>), das als PNG in „Bilder“ landet.

**Dateien**

- Virtuelles Dateisystem in IndexedDB – genug Platz für Fotos und Aufnahmen. Nichts verlässt das Gerät.
- Dateimanager mit Symbol-, Listen- und Spaltenansicht, Mehrfachauswahl, Ziehen & Ablegen (auch auf den Papierkorb im Dock), Vorschau mit der <kbd>Leertaste</kbd>, „Öffnen mit“.
- Echte Dateien hinein und hinaus: vom Computer auf den Schreibtisch oder in ein Fenster ziehen; „Auf dieses Gerät laden“ und „Teilen …“ im Kontextmenü.
- Sicherung: alles (Dateien, Einstellungen, App-Daten) als eine Datei exportieren und wieder einspielen.

## Lokal starten

Die Seite nutzt ES-Module und braucht deshalb einen kleinen Webserver (ein Doppelklick auf `index.html` reicht nicht):

```sh
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

Auf `localhost` holt der Service Worker jede Datei frisch vom Server (Änderungen sind sofort sichtbar) und nutzt den Cache nur, wenn kein Server läuft.

## Aufbau

```
index.html              Showcase
os.html                 fableOS
404.html                Fehlerseite für GitHub Pages (eigenständig, alles inline)
manifest.webmanifest    Angaben für die installierte App (Name, Symbole, Kurzbefehle, Datei-Handler)
sw.js                   Service Worker: offline nutzbar, erkennt neue Versionen
assets/css/             core.css (Tokens, Glas-Material, Bedienelemente), site.css, os.css, kit.css (Bausteine für Apps)
assets/icons/           Symbole der installierten App (die einzigen Bilddateien – der Rest ist Code)
assets/js/core/         gemeinsame Bausteine: WebGL-Bühne, Glas-Effekte, Federn, Audio, Icons, Rechen-Parser – dazu
                        forge.js (Rechenkern für Klänge: reines JS auf Float32Array, ohne AudioContext; Sperrzone und
                        Klangschmiede rechnen damit) und patch.js (Klangformat klang/1: Schema, Prüfen, Rechnen)
assets/js/site/         Showcase: Hero, Labor, Komponenten, Demos, Befehlspalette
assets/js/os/           fableOS: Fenster-Manager, Dateisystem, Registry, PWA, Schreibtisch
assets/js/os/shell/     Menüleiste, Dock, Apps-Übersicht, Suche, Mitteilungen, Assistent, Bildschirmschoner
assets/js/os/apps/      fest eingebaute Apps
assets/js/os/store/     App Store: catalog/ (Einträge je Rubrik) und apps/ (ein Modul je App; größere Apps mit
                        Teilen in einem Unterordner, z. B. apps/sfx/ für die Klangschmiede und apps/glimmer/ für Glimmertal)
.nojekyll               GitHub Pages liefert die Dateien unverändert aus
```

## Eine App schreiben

Eine Store-App ist **eine Datei** `assets/js/os/store/apps/<id>.js` plus ein Katalogeintrag in `assets/js/os/store/catalog/<rubrik>.js`:

```js
// store/apps/hallo.js
import { h } from '../../../core/util.js';
import { style, appStore } from '../../kit.js';

style('hallo', `.hallo-box { padding: 24px; font-size: 1.4rem; }`);

export default {
  width: 420, height: 300,
  mount(win) {
    const db = appStore('hallo');                       // dauerhafter Speicher der App
    const n = db.get('besuche', 0) + 1;
    db.set('besuche', n);
    win.body.append(h('div.hallo-box', `Hallo! Besuch Nr. ${n}.`));
    return { onClose() { /* aufräumen */ } };
  },
};
```

```js
// store/catalog/werkzeuge.js – Eintrag
{ id: 'hallo', name: 'Hallo', tagline: 'Sagt freundlich Hallo', category: 'Werkzeuge', version: '1.0',
  colors: ['#62e0ff', '#2f7cf6'], icon: 'sparkles', description: '…', features: ['…'], privacy: [] }
```

`os.html?dev=hallo` startet das System und öffnet die App direkt. `kit.js` bringt Dialoge, Dateidialoge, Import/Export und Layout-Klassen mit; Apps können außerdem Widgets (`widgets`), einen Hintergrunddienst (`background`) und Dateitypen (`accepts`) anmelden.

**Mehrere Dateien (`parts`).** Wird eine App groß, verteilt sie sich auf Teile in einem Unterordner. Der Katalogeintrag nennt sie – Pfade relativ zu `store/apps/` –, und der Store lädt, cacht (offline), aktualisiert und entfernt sie zusammen mit dem Hauptmodul; die Größe im Store ist die Summe aller Dateien:

```js
{ id: 'sfx', name: 'Klangschmiede', …, parts: ['sfx/state.js', 'sfx/editor.js', 'sfx/worker.js' /* … */] }
```

Das Hauptmodul importiert seine Teile ganz normal (`import { mountEditor } from './sfx/editor.js';`). Auch Dateien, die nur zur Laufzeit gebraucht werden (ein Worker), gehören in `parts`, damit sie offline da sind.

**Was beim Entfernen bleibt (`keeps`).** Beim Entfernen löscht der Store alles, was die App über `appStore` abgelegt hat, und sagt das auch. Bleibt etwas absichtlich liegen, etwa Spielwelten in einer eigenen Datenbank, nennt der Katalogeintrag in `keeps` den ganzen Satz, der dann im Dialog steht.

**Klänge (`sounds`).** Eine App mit Klängen beschreibt sie in einer Tabelle auf Modulebene, spielt sie selbst daraus ab und gibt sie heraus – die Bibliothek der Klangschmiede liest diese Tabellen, nichts wird doppelt gepflegt:

```js
import { playTones } from '../../../core/audio.js';

export const sounds = {
  zug: { label: 'Zug', tones: [{ type: 'triangle', f: 520, dur: 0.06, vol: 0.12 }] },          // feste Tonfolge
  ziffer: { label: 'Ziffer setzen', make: (d) => [{ f: 520 + d * 34, dur: 0.06 }], demo: [1, 5, 9], demoLabel: (d) => `Ziffer ${d}` },   // mit Parameter
  bass: { label: 'Bass', dur: 0.4, play: ({ ctx, dest, when }) => { /* beliebiger WebAudio-Aufbau */ } },
};
// in der App: playTones(sounds.zug.tones);  bzw.  playTones(sounds.ziffer.make(d));
```

`demo` sind die Werte, die die Bibliothek als Varianten zeigt (`demoLabel` beschriftet sie). Ein Ton hat genau die Parameter von `tone()` aus `core/audio.js`: `type, f, f2, dur, vol, attack, when`. `play`-Einträge bekommen einen fremden `AudioContext` (`ctx`, `dest`), damit die Klangschmiede sie offline aufnehmen kann.

## Veröffentlichung

GitHub Pages liefert den Branch `main` aus dem Wurzelverzeichnis aus (Settings → Pages → „Deploy from a branch“).
Alle Pfade sind relativ, ein Push auf `main` genügt für eine neue Version. Installierte Apps bemerken die neue Version beim nächsten Start und bieten einen Neustart an.

## Browser

- Entwickelt in Chrome; fableOS samt 22 der 23 Store-Apps ist zusätzlich automatisiert in WebKit (der Engine von Safari) und Firefox durchgespielt. Glimmertal ist bisher nur in Chromium geprüft. Die Lichtbrechung an den Rändern von Navigation und Dock nutzt eine Chromium-Funktion; andere Browser zeigen dort Unschärfe.
- Installieren: Chrome und Edge bieten es direkt an; in Safari über *Ablage → Zum Dock hinzufügen* (Mac) bzw. *Teilen → Zum Home-Bildschirm* (iPhone/iPad). Datei-Handler, Kurzbefehle und der Zähler am Symbol sind Chromium-Funktionen.
- Die Glastropfen im Hero und im Labor brauchen WebGL2. Ohne WebGL2 erscheint ein statischer Hintergrund.
- Externe Anfragen gibt es nur auf ausdrücklichen Wunsch: Wetter lädt Daten von open-meteo.com, Karten von openstreetmap.org (Ortssuche über nominatim.openstreetmap.org), „Im Web suchen“ öffnet DuckDuckGo in einem neuen Tab, Web-Apps laden ihre jeweilige Adresse, und Sperrzone und Glimmertal fragen beim Eröffnen oder Beitreten einer Partie zu mehreren stun.l.google.com, um die Geräte zusammenzubringen (die Partie selbst läuft direkt zwischen den Geräten).
