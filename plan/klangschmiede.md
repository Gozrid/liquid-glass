# Plan: Klangschmiede – Soundeffekt-Generator für fableOS

Stand: 30.11.2026 (fertig gebaut, nicht gepusht) · Basis: Branch `main`, Commit `fb2bbc4` · App-Kennung: `sfx` · Anzeigename: „Klangschmiede“

Dieser Plan ist so geschrieben, dass ihn ein anderes Modell ohne Vorwissen umsetzen kann. Zeilenangaben gelten für `fb2bbc4` und verschieben sich mit jeder Änderung: immer zusätzlich nach dem genannten Namen suchen.

## Stand

Nach jedem Paket hier abhaken (macht die Hauptsitzung, nicht die Agenten).

- [x] Phase 0 · Plan, Prüfordner, Server
- [x] Phase 1 · K1 Rechenkern und Sperrzone-Anschluss – Commits `c92d1ec`, `5cbe4f3`, `7e67db9`
- [x] Phase 1 · K2 Patch-Format und Renderer – Commits `2e98ad6`, `b51e8ec`
- [x] Phase 1 · G Gerüst und Store-Unterbau – Commits `7194a53` bis `8ade51f`
- [x] Phase 1 · T Tonfolgen der Apps – Commits `545ec0a` bis `cf31c61`
- [x] Phase 1 · A Analyse, WAV und Ansichten – Commits `b6cf6c7` bis `47a324d`
- [x] Phase 2 · E Schmiede (Editor) – Commits `481513a`, `fb1670d`
- [x] Phase 2 · W Werksklänge und Generatoren – Commits `87a2014`, `b9047a4`, `9af669b` (70 Werksklänge, 35 Zwillinge, 14 Generatoren)
- [x] Phase 2 · B Bibliothek und Quellen – Commits `21f6f21` bis `f9fff81` (241 Klänge, 651 Varianten in 13 Sammlungen)
- [x] Phase 2 · X Export und Einsatz in Sperrzone – Commits `a9be231` bis `067cc7e`
- [x] Phase 3 · Z Zusammenbau, Abnahme, README – Commits `43ebd84` bis `2aeadc7` (25 Commits: 15 Punkte aus Abschnitt 14, neun Befunde der unabhängigen Durchsicht, Texte)

Phase 1 ist am 29.11.2026 durchgesehen: Prüfsummen der 114 Sperrzone-Rezepte gleich (334 Felder), 83 Node-Prüfungen bestanden, `g-app.mjs`, `k1-klang.mjs` und `t-apps.mjs` in Chromium nachgefahren. Die Berichte der Pakete liegen unter `.claude/sfx-tests/out/<paket>/BERICHT.md`. Was sich gegenüber den Verträgen geändert hat, steht in Abschnitt 13 – **er geht den Verträgen in Abschnitt 7 vor.**

Phase 2 ist am 29.11.2026 durchgesehen: `e-editor.mjs` (54), `b-bibliothek.mjs` (73), `x-einsatz.mjs` (26), `x-ausgabe.mjs` (22) in Chromium nachgefahren, 92 Node-Prüfungen bestanden, Prüfsummen der Sperrzone-Rezepte weiter gleich. Was für Phase 3 offen ist, steht in Abschnitt 14. **Alle Prüfungen laufen seit dem 29.11. stumm** (Wunsch des Nutzers; `lib.mjs` schaltet den Ton ab, siehe `LIESMICH.md` im Prüfordner).

Phase 3 ist am 30.11.2026 durchgesehen, die App ist damit fertig gebaut. Was gilt und was offen bleibt, steht in Abschnitt 15. **Nichts davon ist gepusht** – ein Push auf `main` veröffentlicht die Seite.

## 1 · Ziel

Eine App für fableOS, mit der man Soundeffekte für Spiele und Anwendungen entwirft, anhört, vergleicht und ausgibt.

1. **Schmiede:** Ein Klang besteht aus Schichten (Quelle, Kette von Bausteinen, Lage) und einer Kette auf der Summe. Jede Änderung wird sofort neu berechnet, gezeigt (Wellenform, Spektrogramm, Messwerte) und auf Wunsch abgespielt. Varianten, Würfeln, Mutieren, Widerrufen, Vergleich mit einer Referenz.
2. **Bibliothek:** Die Klänge aller Programme an einem Ort zum Anhören: fableOS selbst, Sperrzone (alle Rezepte mit Varianten), Schach, Minenfeld, Lichtspur, Sudoku, Patience, Kamera, Uhr, Fokus, Prisma, Beats. Dazu Werksklänge und eigene Projekte. Mit Suche, Gruppen, „Alle abspielen“ und einem Hörprobe-Protokoll (gut / nacharbeiten / Notiz), das sich als Bericht kopieren lässt.
3. **Sperrzone zuerst:** Ein Rezept des Spiels als Vorlage öffnen, verändern, mit dem Original vergleichen, mit einem Klick ins laufende Spiel einsetzen (bleibt über einen Neustart erhalten, lässt sich zurücknehmen) und als fertigen Rezept-Code für `shooter.js` kopieren.
4. **Ausgabe:** WAV (16/24 Bit, 32 Bit Gleitkomma; 48/44,1/22,05 kHz), alle Varianten als ZIP, Patch als `.klang.json`, Code (Rezept für die Klangschmiede von Sperrzone oder Tonfolge für `tone()`), Ablage im Dateisystem von fableOS.

Alles bleibt im Code erzeugt: keine Tondateien im Projekt, keine Abhängigkeiten, kein Build.

## 2 · Entscheidungen (29.11.2026)

1. **Store-App, nicht fest eingebaut.** Kennung `sfx`, Rubrik „Kreativ“. Der Start von fableOS wird nicht schwerer.
2. **Mehrere Module je Store-App.** Die Klangschmiede besteht aus `store/apps/sfx.js` und Teilen unter `store/apps/sfx/`. Der Store lernt dafür das Feld `parts` im Katalogeintrag (Laden, Aktualisieren, Entfernen, Offline-Bestand aller Teile). Grund: Mehrere Agenten arbeiten gleichzeitig auf `main` und brauchen getrennte Dateien; außerdem bleibt die App so lesbar.
3. **Ein Rechenkern für Spiel und Werkzeug.** `forge()` zieht aus `shooter.js` (Abschnitt 8a) unverändert nach `assets/js/core/forge.js` um und wird dort erweitert. Sperrzone importiert ihn. Tor: jedes Rezept des Spiels liefert danach dieselben Abtastwerte wie vorher.
4. **Klänge sind Daten.** Format `klang/1` (JSON). Der Renderer übersetzt einen Patch in ein Programm aus Aufrufen des Rechenkerns; der Code-Export druckt dasselbe Programm. Gleiches Programm, gleicher Klang.
5. **Eine Quelle der Wahrheit für die Klänge der Apps.** Jede App mit Klängen beschreibt sie in einer Tabelle, spielt sie selbst aus dieser Tabelle ab und gibt sie als `sounds` heraus. Die Bibliothek liest diese Tabellen; nichts wird doppelt gepflegt.
6. **Sperrzone wird nur an drei Stellen berührt** (Import, Abschnitt 8a, neuer Block vor Abschnitt 13). Der Branch `sperrzone-2` (16 Commits vor `main`, Fassung 2.0) ändert keine dieser Stellen und lässt sich später ohne Konflikt zusammenführen. Verboten sind Änderungen an den Zeilen 3–10 (Dateikopf), um `bounce(` (Zeile 5006), um `stage._sz.probe` (Zeile 9743) und am Katalogeintrag `shooter` in `catalog/spiele.js`.
7. **Alles auf `main`,** in der einen Arbeitskopie, ohne Branches und ohne Worktrees. Nicht pushen: ein Push auf `main` veröffentlicht die Seite. Das entscheidet der Nutzer.
8. **Musik (App „Musik“) und der Synthesizer „Klang“ gehören nicht in die Bibliothek** – das sind Stücke und ein Instrument, keine Effekte.

## 3 · Bestand, auf dem der Plan aufsetzt

- `assets/js/core/audio.js` (148 Zeilen): `audio()` liefert `{ ctx, out, analyser }`; an der Summe hängt ein `DynamicsCompressor` (−14 dB, 6:1). `tone({ type, f, f2, dur, vol, attack, when, abs, dest })` baut einen Oszillator mit Hüllkurve 0,0001 → `vol` (in `attack`) → 0,0001 (bei `dur`), jeweils exponentiell. `sfx` (tick, pop, drop, notify, error, chime) und `drums` (kick, snare, hat, pluck) rufen `tone()` und Rauschknoten direkt.
- Apps mit eigenen Klängen über `tone()`: `os/apps/game.js` (Prisma), `store/apps/` `chess.js`, `mines.js`, `trail.js`, `sudoku.js`, `solitaire.js`, `camera.js`, `clock.js`, `focus.js`, `beats.js`. Alle Aufrufe stehen verstreut im Code, teils mit Parametern (`f: 330 * 2 ** (rank / 12)`).
- `assets/js/os/store/apps/shooter.js` (9.823 Zeilen), Abschnitt 8:
  - 8a `forge(sr = KSR)` (Zeilen 2843–3059, dazu `KSR`, `WAVE_K`): `K.rng, buf, noise, sine, tone, lp, hp, bp, burst, env, decay, friedlander, click, drive, modal, pluck, comb, mix, fade, peak, rms, norm, dc`. Reines JS auf `Float32Array`, mono, 48 kHz, ohne `AudioContext`.
  - 8b Rezepte: `rezept(name, { n, bus, gain, prio, cap, reach, send, sendD, loop, later, make })`, `make(K, rnd, v)` liefert `Float32Array` oder `{ ch: [links, rechts] }`, darf ein Generator sein. Register `KLANG`, Gruppen `KLANG_GRUPPEN` und `klangGruppe(name)`, Bank `BANK` (Spitze 0,9, Faktor `lvl`), `klangGet`, `klangMake`, `klangFinish`, `klangLater(names)` (rechnet in Scheiben, Promise), `klangBake`.
  - 8c `createSound`: Mischpult mit Bussen `BUSSE = { waffe: 0, welt: -3, foley: -8, ui: -10, amb: -18, musik: -14 }`, Begrenzer, Raumzonen `RAUM` (hof, halle, gasse, raum) mit `raumIR(sr, zone)`, Entfernungsmodell `place()` (Zeile 4617): `vol = (1 − 0,4·d/reach) / (1 + (d / (0,16·reach))²)`, `fc = max(700, 18000·exp(−d / (0,35·reach)))`.
  - Prüfhaken `stage._sz.klang` (Zeile 9749): `names, data, fresh, meta, forge, reset, …`.
- Store: `registry.js` lädt je App genau `store/apps/<id>.js` (`moduleUrl`), legt es im Cache `fableos-apps` ab (`cacheModule`), `install` lädt mit Fortschritt, `update`, `uninstall`. Katalog in `store/catalog/*.js`. `os.html?dev=<id>` öffnet eine Store-App direkt (`devApp` in `main.js`).
- `sw.js`: Der Service Worker folgt beim Installieren von `ENTRIES` aus allen Importen, **lässt aber alles unter `/store/apps/` aus**. Ein Modul in `core/`, das nur Store-Apps importieren, würde er nie finden und nie aktualisieren. Deshalb kommen `core/forge.js` und `core/patch.js` in `ENTRIES`. Dateien unter `/store/apps/` landen beim ersten Abruf im Cache `fableos-apps` und werden von `checkAll` einzeln aktuell gehalten.
- Baukasten für Apps: `os/kit.js` (`style, appStore, toolBtn, emptyState, toast, sheet, confirmSheet, promptSheet, openDialog, saveDialog, importFiles, download, readFile`), `os/ui.js` (`openMenu(items, { anchor, align, x, y, onClose })`), `core/controls.js` (`initSlider, initSeg, initSwitch`), `core/util.js` (`h, clamp, lerp, ticker, debounce, drag, store`), `core/icons.js` (`icon(name)`), `os/vfs.js` (`vfs.read/write/mkdir/list/exists/unique`, `HOME = '/Benutzer/gast'`; Dateien sind Zeichenketten, Binäres als Data-URL), `css/kit.css` (`kit-app, kit-split, kit-side, kit-bar, kit-btn, kit-field, kit-chip, kit-row, kit-empty, kit-sheet`), Farb-Tokens in `css/core.css` (`--fg, --fg-2, --fg-3, --fg-4, --line, --well, --raise, --raise-2, --accent, --c-amber, --c-coral, --c-violet, --c-cyan, --c-mint, --grad, --solid, --mono`).
- Fenster: `mount(win, args)` bekommt `win.body`, `win.tools`, `win.el`, `win.min`, `win.setTitle(t)`; Rückgabe `{ onFocus, onClose, onArgs, menus }`. `args.path` trägt eine Datei, wenn die App über „Öffnen mit“ startet (`accepts` im Katalogeintrag, zusammengesetzte Endungen wie `klang.json` sind erlaubt).
- Tastenkürzel des Systems, die eine App nicht belegen darf (`main.js`, Zeile 315): ⌘/Strg+K, Strg+Leertaste, ⌥+Leertaste, ⌘/Strg+Komma, F3, F4, Strg+1…6, Strg+⌥+…, ⌥+W/M/H/Q/Tab. Der Browser behält ⌘N, ⌘O, ⌘W, ⌘T.

## 4 · Architektur

```
assets/js/core/forge.js             Rechenkern (aus shooter.js, erweitert) – rein, ohne DOM            [K1]
assets/js/core/patch.js             Format klang/1: Schema, Prüfen, Übersetzen, Rechnen – rein          [K2]
assets/js/core/audio.js             + playTones, SFX-Tabelle, tone({ ctx }), sounds                     [T]
assets/js/os/registry.js            + parts (mehrteilige Store-Apps)                                     [G]
assets/js/os/apps/store.js          Größe einer App = Summe ihrer Teile                                  [G]
assets/js/os/store/catalog/kreativ.js   Eintrag „Klangschmiede“                                          [G]
sw.js                               ENTRIES + core/forge.js, core/patch.js                               [G]
assets/js/os/store/apps/shooter.js  importiert forge; Export klang; Ersatz-Klänge beim Laden             [K1]
assets/js/os/store/apps/<app>.js    Tabelle der Klänge + Export sounds (10 Apps, siehe Paket T)          [T]
assets/js/os/store/apps/sfx.js      App: Gerüst, Befehle, Menüs, Transportleiste, Dokument               [G]
assets/js/os/store/apps/sfx/
  state.js      Dokument, Auswahl, Verlauf (Widerrufen), Ereignisse                                      [G]
  render.js     Rechendienst (Worker, sonst Hauptfaden)                                                  [G]
  worker.js     Worker: ruft core/patch.js                                                               [G]
  player.js     Wiedergabe, Abhörweg, Raum, Entfernung, Offline-Aufnahme                                 [G]
  ui.js         Bausteine der Oberfläche: Regler, Felder, Segmente, Zahlenformat, Symbole                [G]
  dsp.js        Analyse: FFT, Spektrogramm, Spektrum, Messwerte, Vergleich – rein                        [A]
  wav.js        WAV, Umrechnen der Abtastrate, ZIP, Data-URL – rein                                      [A]
  views.js      Zeichenflächen: Wellenform, Spektrogramm, Spektrum, Pegel, Hüllkurve, Tabellen           [A]
  presets.js    Werksklänge, Zufallsgeneratoren, Zwillinge der Sperrzone-Rezepte – rein                  [W]
  editor.js     Ansicht „Schmiede“                                                                       [E]
  sources.js    Sammlungen: Klänge der Programme als einheitliche Einträge                               [B]
  library.js    Ansicht „Bibliothek“, Hörprobe-Protokoll                                                 [B]
  export.js     Ausgabe-Dialog, Code-Erzeugung, Ablage, Einsatz in Sperrzone, Feld „Ziel“                [X]
plan/klangschmiede.md               dieser Plan
```

„Rein“ heißt: kein `document`, kein `window`, kein `AudioContext`, keine Importe außer anderen reinen Modulen. Solche Module laufen auch in Node und im Worker. `core/util.js` ist **nicht** rein (ruft `matchMedia` beim Laden) und darf von reinen Modulen nicht importiert werden.

Datenfluss: `state` hält den Patch → `render` rechnet ihn im Worker zu Kanälen → `state.result` → Ansichten zeichnen, `player` spielt. Die Bibliothek liefert über `sources` Einträge, die auf Verlangen Kanäle liefern (gleiche Form wie ein Rechenergebnis), und übergibt Patches an `state`.

## 5 · Arbeitsregeln für alle Agenten

1. **Arbeitsort:** `/Users/fsenftleben/Projekte/Privat/Fable5_2Test`, Branch `main`. Kein `git switch`, `checkout`, `stash`, `reset`, `rebase`, `worktree`, `push`. Mehrere Agenten arbeiten gleichzeitig im selben Ordner.
2. **Eigentum:** Jedes Paket nennt seine Dateien. Nur diese anlegen oder ändern. Fremde Dateien lesen ist erwünscht, ändern verboten. Fehlt in einer fremden Datei etwas, steht es im Abschlussbericht unter „Wünsche an andere Pakete“ – mit Datei, Stelle und genauem Wortlaut.
3. **Commits:** je abgeschlossenem Schritt einer, nur mit den eigenen Dateien: `git add -- <Pfade>` und dann `git commit -m "…" -- <Pfade>`. Nie `git add -A`, `git add .` oder `git commit -a`. Meldet Git `index.lock`, 2 s warten und wiederholen (bis zu fünfmal). Nachricht deutsch und beschreibend, beginnt mit `Klangschmiede: ` (bei Paket T mit dem Namen der App oder `Klang: `), danach die Attributionszeile deines Modells.
4. **Stil:** wie der Bestand. ES-Module, zwei Leerzeichen, einfache Anführungszeichen, Semikolons, Kommentare deutsch, Kopfzeile `// datei.js — Zweck`. Texte der Oberfläche deutsch mit „typografischen“ Anführungszeichen, Gedankenstrich –, Auslassung …, Dezimalkomma in der Anzeige. Keine Abhängigkeiten, kein Build, keine Bild- oder Tondateien.
5. **Vor dem Schreiben lesen:** die unter „Lesen“ genannten Stellen ganz. Nichts aus der Erinnerung ändern. Die Verträge in Abschnitt 7 gelten wörtlich: Namen, Parameter, Rückgaben. Wer abweichen muss, begründet es im Bericht und nennt, wen es betrifft.
6. **Prüfen:** Jedes Paket hat Tore. Ein Tor gilt erst als bestanden, wenn der Lauf wirklich gemacht wurde; die Ausgabe (gekürzt) gehört in den Bericht. Scheitert ein Tor an einer fremden Datei, die gerade jemand bearbeitet: 60 s warten, einmal wiederholen, dann im Bericht nennen – nicht selbst reparieren.
7. **Prüfordner:** `.claude/sfx-tests/` (von Git ignoriert). Unterbau `lib.mjs` und `LIESMICH.md` liegen dort. Eigene Prüfungen heißen `<paket>-<thema>.mjs` (Browser) und `unit/<paket>-<thema>.test.mjs` (Node, `node --test`). Nichts unter `/tmp` ablegen.
8. **Server:** `http://localhost:8765/` liefert das Projekt aus (läuft in der Hauptsitzung). Fehlt er: `python3 -m http.server 8765 --bind 127.0.0.1 --directory /Users/fsenftleben/Projekte/Privat/Fable5_2Test` als Hintergrundaufgabe starten, genau in dieser Form, ohne Umleitung der Ausgabe.
9. **Bericht:** am Ende in `.claude/sfx-tests/out/<paket>/BERICHT.md` und als Antwort: was gebaut ist, Tore mit Zahlen, Abweichungen vom Vertrag, offene Punkte, Wünsche an andere Pakete, Commits.
10. **Nicht tun:** keine Fassade. Ein Knopf ohne Wirkung, ein Tor ohne Lauf, ein „geht bestimmt“ sind Fehler. Was nicht fertig wird, steht als offen im Bericht.

## 6 · Prüfwerkzeug

- `.claude/sfx-tests/lib.mjs`: `launch(which)`, `openApp(browser, { id = 'sfx', url, init })` → `{ page, ctx, app(fn, arg), logs, shot }`, `tally()`, `closeAll()`. Playwright kommt aus `.claude/sperrzone-tests/node_modules` (1.65.1), die Browser aus `~/Library/Caches/ms-playwright/`.
- Die App hängt unter `document.querySelector('.sfx')._sfx` (Prüfhaken, siehe 7.6).
- Reine Module direkt in Node: `node --test .claude/sfx-tests/unit/` (Node 26).
- Bestandsschutz Sperrzone: `cd .claude/sperrzone-tests && node solo.mjs chromium base` (öffnet das Spiel, läuft, feuert).

## 7 · Verträge

### 7.1 `core/forge.js` (K1)

```js
export const KSR = 48000;
export function forge(sr = KSR)            // → K (wie bisher in shooter.js)
export function fft(re, im, inverse = false)   // an Ort und Stelle, Länge Zweierpotenz
export const hashStr = (s) => …            // FNV-1a wie klangHash in shooter.js, uint32
```

Bestand, **unverändert bis aufs letzte Bit**: `K.SR, K.rng, K.buf, K.noise, K.sine, K.tone, K.lp, K.hp, K.bp, K.burst, K.env, K.decay, K.friedlander, K.click, K.drive, K.modal, K.pluck, K.comb, K.mix, K.fade, K.peak, K.rms, K.norm, K.dc`. Die innere Funktion `biquad` bleibt, wie sie ist; neue Filterarten bekommen eine eigene Funktion.

Neu (alle arbeiten an Ort und Stelle und geben das Feld zurück, Zeiten in Sekunden):

| Aufruf | Bedeutung |
| --- | --- |
| `K.osc(a, { type = 'sine', f = 440, f2 = 0, lin = false, glide = 0, at = 0, dur = 0, gain = 1, phase = 0, duty = 0.5, vib = 0, vibF = 6, fm = 0, fmRatio = 2, fmTau = 0 })` | Addiert einen bandbegrenzten Oszillator ohne Hüllkurve. `type`: sine, triangle, square, sawtooth, pulse. Frequenz gleitet von `f` nach `f2` (0 = nicht) über `glide` s (0 = ganze Dauer), exponentiell oder linear (`lin`). Vibrato: Frequenz × (1 + `vib`·sin(2π·`vibF`·t)). FM: Phase + `fm`·e(t)·sin(Phase des Modulators), Modulator bei Frequenz × `fmRatio`, e(t) = exp(−t/`fmTau`) oder 1 bei `fmTau` = 0. Obertöne wie in `K.tone` (Dreieck bis 31, sonst bis 63, unter 0,45·sr). `pulse` = 0,5·(Säge(φ) − Säge(φ + 2π·`duty`)). `dur` 0 = bis Feldende. |
| `K.nwave(a, { at = 0, dur = 0.00025, gain = 1 })` | N-Welle: von +gain linear nach −gain. |
| `K.grains(a, rnd, { n = 20, t0 = 0, t1 = 0.3, f0 = 1500, f1 = 5000, d0 = 0.004, d1 = 0.01, q = 2.5, gain = 1, dens = 1 })` | Körner wie `grains()` in shooter.js (Zeile 3300), `g` heißt hier `gain`. |
| `K.notch(a, { f, f2 = 0, q = 4 })`, `K.bell(a, { f, q = 1, db = 6 })`, `K.loShelf(a, { f, db })`, `K.hiShelf(a, { f, db })` | Weitere Biquads nach RBJ. |
| `K.adsr(a, { att = 0.002, dec = 0.08, sus = 0, rel = 0.02 })` | Hüllkurve: linear auf 1 in `att`, dann exponentiell gegen `sus` (Zeitkonstante `dec`/4), die letzten `rel` s als Kosinus auf 0. |
| `K.fold(a, k = 1.5)` | a = sin(a·k·π/2). |
| `K.crush(a, { bits = 8, down = 4 })` | Auf 2^bits Stufen runden, jeden Wert `down` Abtastwerte halten (`down` darf gebrochen sein). |
| `K.clip(a, level = 0.6)`, `K.gain(a, g)`, `K.reverse(a)` | Hart begrenzen, Pegel, umdrehen. |
| `K.speed(a, k = 1)` | Mit Faktor k neu abtasten (linear), Länge bleibt; Rest null. |
| `K.delay(a, { time = 0.18, fb = 0.35, mix = 0.3, lp = 0 })` | Echo-Schleife: Ausgang = Eingang + mix·Schleife; in die Schleife geht Eingang + fb·Schleife; `lp` > 0: Tiefpass 1. Ordnung im Rückweg. Was über das Feldende reicht, fällt weg. |
| `K.echo(a, { taps = [[0.14, -6], [0.26, -10]], lp = 0 })` | Einzelne Kopien `[Zeit s, dB]`, optional mit Tiefpass – wie `echoes()` in shooter.js (Zeile 3117). |
| `K.chorus(a, { rate = 0.8, depth = 0.003, delay = 0.012, fb = 0, mix = 0.5 })` | Schwankende Verzögerung, linear interpoliert. |
| `K.trem(a, { f = 8, depth = 0.5, shape = 'sine' })`, `K.ring(a, { f = 300, f2 = 0, mix = 1 })`, `K.flutter(a, rnd, { rate = 12, depth = 0.4 })` | Tremolo, Ringmodulator, unruhiges Flattern (geglättetes Zufallssignal mit `rate` Stützstellen je s). |
| `K.comp(a, { thr = -18, ratio = 4, attack = 0.003, release = 0.08, makeup = 0 })`, `K.limit(a, { ceil = 0.98, release = 0.05 })` | Kompressor (Spitzenmessung, dB) und Begrenzer (sofortiger Angriff). |
| `K.room({ len = 1, dens = [2000, 2000], rt = 0.8, bp, lp = [6000, 3000], early = [], earlyLp = 0, spread = 0, comb = null, seed = 1 })` → `[links, rechts]` | Raumantwort nach dem Verfahren von `raumAntwortGen` in shooter.js (Zeile 4407), Energie 1 je Kanal. |
| `K.convolve(a, ir, { mix = 1 })` | a += mix·(a ⊛ ir), über `fft`; Ergebnis auf die Länge von a gekürzt. |
| `K.variant(seed, v, n, { pitch = 0, time = 0, gain = 0 })` → `{ fk, tk, gk, rng(salt) }` | Streuung der Variante v von n. Variante 0 ist immer genau der eingestellte Klang (alle Faktoren 1). Für v > 0: `dev(i) = clamp(((i % 2 ? 1 : −1)·ceil(i/2) / max(1, ceil((n−1)/2)))·0,8 + (r() − 0,5)·0,4, −1, 1)` mit `r = K.rng((seed + v) >>> 0)`; `fk = 1 + pitch·dev(v)`, `tk = 1 + time·dev(v % (n−1) + 1)`, `gk = 10^(gain·dev((v+1) % (n−1) + 1) / 20)` (`gain` in dB; bei n < 3 ohne Versatz). `rng(salt)` = `K.rng((hashStr(salt) ^ Math.imul((seed + v + 1) >>> 0, 2654435761)) >>> 0)`. |
| `K.place(out, src, { at = 0, gain = 1, pan = 0 })` | Mischt `src` in `out`. `out` ist ein Feld (mono, wie `K.mix`) oder `[links, rechts]` (gleiche Leistung: links·cos((pan+1)·π/4), rechts·sin(…)). |

### 7.2 `core/patch.js` (K2)

```js
export const FORMAT = 'klang/1';
export const LIMITS = { layers: 16, fx: 12, len: 12, n: 8, modes: 12, pts: 16, taps: 8 };
export const CATEGORIES = [{ id, label }, …];   // waffe Waffen · explosion Explosionen · einschlag Einschläge · schritt Schritte · mechanik Mechanik · ui Oberfläche · signal Signale · retro Retro · natur Natur · bewegung Bewegung · sonst Sonstiges
export const SOURCES = { <art>: { label, hint, params: { <name>: ParamDef } } };
export const EFFECTS = { <art>: { label, group, hint, params: { <name>: ParamDef }, tail(p) } };   // group: 'Filter' | 'Hüllkurve' | 'Verzerrung' | 'Zeit' | 'Modulation' | 'Pegel'
export const LAYER = { <name>: ParamDef };     // at, len, gain, pan, vary, rep.n, rep.dt, rep.dtK, rep.gainK
export const TOP = { <name>: ParamDef };       // len, n, seed, peak, vary.pitch, vary.time, vary.gain
export const ROOMS = { hof, halle, gasse, raum };   // Vorgaben für K.room, Zahlen aus RAUM in shooter.js (Zeile 4392)
export const vary = …                          // nur Weitergabe von K.variant für Prüfungen
export function blankPatch(name = 'Unbenannt')  // → Patch mit einer Schicht (osc)
export function blankLayer(type, id)            // → Schicht mit Vorgabewerten
export function blankFx(type)                   // → Baustein mit Vorgabewerten
export function normalize(input)                // → Patch: ergänzt Vorgaben, klemmt Werte, verwirft Unbekanntes, vergibt fehlende ids. Wirft TypeError, wenn input kein Objekt ist oder format nicht 'klang/1' (fehlendes format gilt als klang/1)
export function compile(patch)                  // → Programm (siehe unten); patch muss normalisiert sein
export function run(program, K, variant = 0, { solo = null, keepLayers = false } = {})   // → { ch, sr, len, peak, layers? }
export function renderPatch(patch, { variant = 0, K = null, sr = 48000, solo = null, keepLayers = false } = {})   // normalize + compile + run
export function patchLength(patch)              // Sekunden ohne Streuung, mit Ausklang der Ketten
export function tonesToPatch(tones, name)       // Tonfolge → Patch (je Ton eine Schicht der Art tone)
export function patchToTones(patch)             // → Tonfolge oder null (nur Schichten der Art tone, keine Bausteine, leere Summe)
export function mutate(patch, amount, rnd)      // → neuer Patch: Zahlenwerte um ±amount ihres Bereichs versetzt (log-Regler im Logarithmus)
```

**Patch**

```js
{ format: 'klang/1', name: 'Gewehrschuss', cat: 'waffe', note: '', gen: '',      // gen: Kennung des Generators, aus dem er stammt
  len: 0,            // s; 0 = selbsttätig (Ende der letzten Schicht + Ausklang), höchstens 12
  ch: 1,             // 1 mono, 2 stereo
  n: 3, seed: 1,     // Varianten 1…8, Saat (uint32)
  vary: { pitch: 0.04, time: 0.06, gain: 0 },   // Streuung: Anteil (0…0,3), Anteil (0…0,3), dB (0…6)
  peak: 0.98,        // Ziel-Spitze nach der Summe; 0 = nicht normieren
  dc: true,          // Gleichanteil am Ende entfernen
  layers: [Schicht], master: [Baustein],
  use: { }           // frei für das Ziel: { shooter: { name, bus, gain, prio, cap, reach, send, sendD } }; wird durchgereicht
}
Schicht  = { id: 'l1', name: 'Körper', on: true, solo: false, src: { type, …Parameter }, fx: [Baustein],
             at: 0, len: 0.3, gain: 1, pan: 0, vary: 1, rep: { n: 1, dt: 0.1, dtK: 1, gainK: 0.6 } }
Baustein = { type, on: true, …Parameter }
```

`ParamDef = { label, kind, min, max, def, step?, scale: 'lin' | 'log', unit: 'Hz' | 's' | 'dB' | '%' | '×' | '', options?: [[wert, text]], zero?: 'Text für 0', vary?: 'pitch' | 'time' | null }` mit `kind`: `freq, time, gain, db, q, ratio, unit, int, enum, bool, modes, points, taps`. Ohne Angabe streuen `freq` mit der Tonhöhe und `time` mit der Zeit. `zero` kennzeichnet Regler, deren 0 „aus“ bedeutet (`f2`, `lp`, `fmTau`); 0 liegt dann unter `min` und ist trotzdem gültig.

**Quellen** (`src.type`, in Klammern: Bereich, Vorgabe)

| Art | Anzeige | Parameter | Rechenkern |
| --- | --- | --- | --- |
| `osc` | Oszillator | `wave` (sine, triangle, sawtooth, square, pulse; sine) · `f` (20–16000 log, 440) · `f2` (0 „kein Gleiten“ oder 20–16000, 0) · `lin` (bool, false) · `glide` (0 „ganze Länge“ – 4 s, 0) · `duty` (0,05–0,95, 0,5) · `vib` (0–0,5, 0) · `vibF` (0,5–60 log, 6, streut nicht) · `fm` (0–20, 0) · `fmRatio` (0,1–16 log, 2) · `fmTau` (0 „gleichbleibend“ – 2 s, 0) · `phase` (0–1, 0) | `K.osc` |
| `noise` | Rauschen | `color` (white, pink, brown; white) · `rate` (0,02–1 log, 1; unter 1 gröber und dunkler, Halten und Interpolieren wie in `K.burst`) | `K.noise` bzw. eigene Schleife für `rate` < 1 |
| `click` | Klick | `dur` (0,0005–0,02 log, 0,002) | `K.click` |
| `pulse` | Druckstoß | `shape` (friedlander, nwave) · `T` (0,0002–0,05 log, 0,004) · `b` (0,2–4, 1,2) | `K.friedlander`, `K.nwave` |
| `modal` | Resonanzen | `modes` (bis 12 Zeilen `[Hz, ms, Pegel]`; Vorgabe `[[800, 60, 1], [1250, 40, 0.6], [2100, 25, 0.35]]`) · `strike` (0–1, 0,3: Klick von 1,5 ms am Anfang) | `K.click`, `K.modal` |
| `pluck` | Saite | `f` (30–4000 log, 220) · `tau` (0,02–4 log, 0,5) · `bright` (0–1, 0,5) | `K.pluck` |
| `grains` | Körner | `n` (1–200, 20) · `t0` (0–5, 0) · `t1` (0,01–10, 0,3) · `f0`, `f1` (100–12000 log; 1500, 5000) · `d0`, `d1` (0,001–0,1 log; 0,004, 0,01) · `q` (0,3–20 log, 2,5) · `dens` (0,2–5, 1) | `K.grains` |
| `tone` | Ton wie `tone()` | `wave` (sine, triangle, square, sawtooth) · `f` · `f2` (0 = keins) · `dur` (0,005–4, 0,12) · `vol` (0,0001–1 log, 0,2) · `attack` (0,0005–0,5 log, 0,004) | `K.tone` |
| `burst` | Rauschstoß wie `burst()` | `ftype` (lowpass, highpass, bandpass) · `f`, `f2`, `q` · `dur` · `vol` · `attack` · `rate` | `K.burst` |

Bei `tone` und `burst` trägt die Quelle ihre Hüllkurve selbst; die Schicht ist `dur` + 0,03 s lang.

**Bausteine** (`fx.type`)

| Gruppe | Art | Anzeige | Parameter | Ausklang |
| --- | --- | --- | --- | --- |
| Filter | `lp`, `hp`, `bp`, `notch` | Tiefpass, Hochpass, Bandpass, Kerbfilter | `f` (20–20000 log; 2000, 200, 1000, 1000) · `f2` (0 „fest“ oder 20–20000, 0) · `q` (0,3–20 log; 0,707, 0,707, 1,5, 4) · `poles` (2, 4; 2 – bei 4 zweimal anwenden; nicht bei notch) | – |
| Filter | `bell` | Glocke | `f` (1000) · `q` (1) · `db` (−24…24, 6) | – |
| Filter | `shelf` | Kuhschwanz | `side` (low, high) · `f` (200) · `db` (6) | – |
| Hüllkurve | `adsr` | Hüllkurve (ADSR) | `att` (0–2, 0,002) · `dec` (0,001–4 log, 0,08) · `sus` (0–1, 0) · `rel` (0–4, 0,02) | – |
| Hüllkurve | `decay` | Abklingen | `attack` (0–0,5, 0,001) · `tau` (0,001–4 log, 0,1) | – |
| Hüllkurve | `env` | Hüllkurve (Punkte) | `pts` (2–16 Punkte `[t, Pegel]`, Pegel 0,00001–1; Vorgabe `[[0, 0.02], [0.02, 1], [0.3, 0.003]]`) | – |
| Hüllkurve | `fade` | Blenden | `inT` (0–2, 0) · `outT` (0–4, 0,02) | – |
| Verzerrung | `drive` | Sättigung | `k` (0,1–20 log, 2) | – |
| Verzerrung | `fold` | Faltung | `k` (0,2–8 log, 1,5) | – |
| Verzerrung | `crush` | Bitbrecher | `bits` (1–16, 8) · `down` (1–64 log, 4) | – |
| Verzerrung | `clip` | Hart begrenzen | `level` (0,05–1, 0,6) | – |
| Zeit | `comb` | Kamm | `delay` (0,0005–0,1 log, 0,02) · `fb` (−0,98…0,98, 0,5) · `damp` (0–1, 0) | `delay·log(0,001)/log(|fb|)`, höchstens 2 s |
| Zeit | `delay` | Echo (Schleife) | `time` (0,01–1,5 log, 0,18) · `fb` (0–0,95, 0,35) · `mix` (0–1, 0,3) · `lp` (0 „aus“ oder 200–12000, 0) | wie comb, höchstens 6 s |
| Zeit | `echo` | Echos (einzeln) | `taps` (1–8 Zeilen `[s, dB]`) · `lp` (0 „aus“) | größte Zeit |
| Zeit | `reverb` | Hall | `room` (hof, halle, gasse, raum, eigen; halle) · `mix` (0–1, 0,25) · bei eigen: `len` (0,1–4, 1) · `rt` (0,05–4, 0,9) · `tone` (500–16000 log, 6000) | Länge der Raumantwort |
| Zeit | `chorus` | Chorus | `rate` (0,05–10 log, 0,8, streut nicht) · `depth` (0,0001–0,01 log, 0,003) · `delay` (0,0005–0,03 log, 0,012) · `fb` (−0,9…0,9, 0) · `mix` (0–1, 0,5) | – |
| Zeit | `speed` | Tempo | `k` (0,25–4 log, 1) | – |
| Zeit | `reverse` | Rückwärts | – | – |
| Modulation | `trem` | Tremolo | `f` (0,5–200 log, 8, streut nicht) · `depth` (0–1, 0,5) · `shape` (sine, square) | – |
| Modulation | `ring` | Ringmodulator | `f` (1–8000 log, 300) · `f2` (0 „fest“) · `mix` (0–1, 1) | – |
| Modulation | `flutter` | Flattern | `rate` (0,5–200 log, 12) · `depth` (0–1, 0,4) | – |
| Pegel | `gain` | Pegel | `db` (−40…24, 0) | – |
| Pegel | `comp` | Kompressor | `thr` (−60…0, −18) · `ratio` (1–20 log, 4) · `attack` (0,0001–0,1 log, 0,003) · `release` (0,005–1 log, 0,08) · `makeup` (0–24, 0) | – |
| Pegel | `limit` | Begrenzer | `ceil` (0,1–1, 0,98) · `release` (0,005–0,5 log, 0,05) | – |
| Pegel | `dc`, `norm` | Gleichanteil weg, Normieren | – / `peak` (0,05–1, 1) | – |

Schicht: `at` (0–10 s, 0) · `len` (0,005–12 s log, 0,3) · `gain` (0–4 linear, in der Anzeige dB von −60 bis +12, 1) · `pan` (−1…1, 0) · `vary` (0–2, 1: wie stark die Streuung des Patches auf diese Schicht wirkt) · `rep.n` (1–12, 1) · `rep.dt` (0,005–2 log, 0,1) · `rep.dtK` (0,3–1,5, 1: jeder Abstand mal diesem Faktor) · `rep.gainK` (0,1–1,2, 0,6).

**Rechnen** (`run`)

1. `V = K.variant(seed, v, n, vary)`. Je Schicht wirksame Faktoren `F = 1 + (V.fk − 1)·schicht.vary`, `T = 1 + (V.tk − 1)·schicht.vary`, Pegel `V.gk`.
2. Je hörbare Schicht (`on`; ist irgendwo `solo` gesetzt oder `solo` übergeben, nur diese): Feld der Länge `len·T` + Ausklang ihrer Bausteine; Zufall `V.rng(schicht.id)`; Quelle hineinrechnen; Bausteine in Reihenfolge (nur `on`). Alle Frequenz-Parameter mal F, alle Zeit-Parameter mal T.
3. Einmischen mit `K.place` bei `at·T`, Pegel `gain·V.gk`, `pan`; Wiederholungen: Einsatz k bei `(at + Σ_{i<k} dt·dtK^i)·T` mit Pegel mal `gainK^k`.
4. Länge der Summe: `len·V.tk`, wenn `len` > 0, sonst spätestes Ende aller Schichten plus Ausklang der Summen-Kette; mindestens 0,005 s, höchstens 12 s.
5. Kette der Summe je Kanal (Hall bei Stereo mit beiden Kanälen der Raumantwort, `norm` mit gemeinsamer Spitze).
6. `dc` → `K.dc` je Kanal. `peak` > 0 → gemeinsam auf `peak` normieren. Rückgabe `{ ch, sr, len, peak }` (`peak` = Spitze vor dem Normieren); mit `keepLayers` zusätzlich `layers: [{ id, data }]` (jede Schicht für sich, vor dem Einmischen).

**Programm** (`compile`): eine Liste von Schritten, die `run` ausführt und der Code-Export druckt. Jeder Zahlenwert ist eine Zahl oder `{ v, k, w }` (Grundwert, Faktor `'f' | 't' | 'g'`, Gewicht der Schicht). Schritte: `buf` (Feld anlegen), `rng` (Zufall der Schicht), `call` (Aufruf `K.<fn>(feld, [rnd,] args)`), `place` (einmischen), `master` (Aufruf auf jedem Kanal der Summe), dazu Kopf `{ ch, n, seed, vary, len, peak, dc }`. Die genaue Form legt K2 fest und beschreibt sie im Kopf von `patch.js`; Paket X druckt daraus Code. **Tor:** Der gedruckte Code liefert dieselben Abtastwerte wie `run`.

### 7.3 `core/audio.js` und die Klang-Tabellen der Apps (T)

```js
export function tone({ type, f, f2, dur, vol, attack, when, abs, dest, ctx } = {})   // ctx: anderer AudioContext (dann ist dest Pflicht)
export function playTones(tones, { ctx, dest, when = 0, abs = false, gain = 1, rate = 1 } = {})   // gain auf vol, rate auf f und f2; when zählt zu jedem tone.when
export const SFX = { tick: { label: 'Tick', tones: […] }, pop, drop, notify, error, chime };
export const sounds = { … };     // SFX und das Schlagzeug aus drums (als play-Einträge)
```

`sfx.tick()` usw. spielen `playTones(SFX.tick.tones)`; Verhalten und Zahlen bleiben gleich. `drums.kick(t, out)`, `snare`, `hat(t, open, out)`, `pluck(t, freq, opts, out)` nehmen als letzten, freiwilligen Parameter `out = { ctx, dest }`.

Jede App mit Klängen gibt heraus:

```js
export const sounds = { <kennung>: Klang, … };
Klang = { label, group?, tones: [Ton, …] }                                        // feste Tonfolge
      | { label, group?, make: (x) => [Ton, …], demo: [x, …], demoLabel?: (x) => 'Text' }   // Tonfolge mit Parameter; demo-Werte erscheinen als Varianten
      | { label, group?, dur, play: ({ ctx, dest, when }) => void }                // beliebiger WebAudio-Aufbau; when ist eine Zeit auf ctx
Ton   = { type?, f, f2?, dur?, vol?, attack?, when? }                              // genau die Parameter von tone()
```

Die App spielt ihre Klänge selbst aus dieser Tabelle (`playTones(T.zug)`), nicht mehr über verstreute `tone()`-Aufrufe.

### 7.4 `shooter.js`: Export `klang` (K1)

Neuer Block unmittelbar vor `// 13 · App` (Zeile 9816):

```js
export const klang = {
  SR: KSR, groups: KLANG_GRUPPEN, zones: ZONEN, busse: BUSSE,
  names(),                              // alle Rezeptnamen
  group(name),                          // klangGruppe(name)
  meta(name),                           // → { n, bus, gain, prio, cap, reach, send, sendD, loop, later, replaced } oder null (ohne make)
  get(name, v = 0),                     // → Promise<{ ch: [Float32Array…], sr, lvl }> aus der Bank (Spitze 0,9; nicht verändern). Schleifen und „later“ über klangLater.
  original(name, v = 0),                // → dasselbe, aber immer aus dem ursprünglichen Rezept und ohne die Bank zu berühren
  replace(name, make, { gain } = {}),   // Rezept ersetzen (make wie im Register; null stellt das Original her); gain = Versatz in dB auf den Pegel des Rezepts. Berechnete Varianten des Rezepts verfallen. → boolean
  replaced(),                           // → Namen der ersetzten Rezepte
  patchMake(renderPatch, patch, n),     // → make(K, rnd, v), das den Patch mit n Varianten rechnet (mono: Feld, stereo: { ch })
  room(zone, sr),                       // → { ir: [links, rechts], ret } (ret in dB) für die Vorschau
};
```

Danach, ebenfalls auf Modulebene: Ersatz-Klänge wieder einsetzen. `appStore('sfx').get('einsatz', null)?.shooter` hat die Form `{ <rezept>: { patch, gain, at } }`. Ist es nicht leer: `import('../../../core/patch.js')`, dann je Eintrag `klang.replace(name, klang.patchMake(renderPatch, patch, KLANG[name].n), { gain })`; danach einmal `sys.notify({ title: 'Sperrzone', body: '<n> Klänge kommen aus der Klangschmiede.', app: 'shooter' })`. Fehler dabei dürfen das Spiel nie am Start hindern (`catch`, `console.warn`).

`replace` muss mit dem laufenden Backen zurechtkommen: Rechnet `bakeJob` gerade an genau diesem Rezept (`job.gen`), wird der Schritt verworfen; `BANK.delete(name)`, `loopWait.delete(name)`.

### 7.5 Store: `parts`, `sw.js`, Katalog (G)

- Katalogeintrag: `parts: ['sfx/state.js', …]` – Pfade relativ zu `store/apps/`.
- `registry.js`: `install` lädt Hauptmodul und Teile (Fortschritt über alle Dateien), legt alle im Cache `fableos-apps` ab, `size` = Summe. `update` ebenso. `warm`/`cacheModule` holen fehlende Teile nach. `uninstall` löscht alle. Apps ohne `parts` verhalten sich wie bisher.
- `apps/store.js`, `sizeOf`: Größe einer nicht geladenen App = Summe der `content-length` von Hauptmodul und Teilen.
- `sw.js`: `ENTRIES` um `'assets/js/core/forge.js', 'assets/js/core/patch.js'` ergänzen. Sonst nichts ändern.
- Katalog (`catalog/kreativ.js`): `id: 'sfx'`, `name: 'Klangschmiede'`, `tagline: 'Soundeffekte entwerfen und anhören'`, `category: 'Kreativ'`, `version: '1.0'`, `colors: ['#ffb65c', '#e0325a']`, eigenes `glyph` (Amboss mit Funke oder Wellenform mit Funke, 24er-Raster wie die anderen), `keywords`, `description`, fünf bis sechs `features`, `privacy: []`, `accepts: ['klang.json']`, `parts`.

### 7.6 Module der App

**`sfx.js` (G)** – `export default { singleton: true, width: 1180, height: 740, minW: 760, minH: 520, mount(win, args) }`. Baut das Gerüst, legt `app` an, hängt die Ansichten ein, führt die Transportleiste, kennt das Dokument.

```js
app = {
  win, root,                      // Fenster, Wurzel-Element .sfx
  db,                             // appStore('sfx')
  prefs, setPref(key, value),     // { view, monitor, auto, loop, room, dist, vol, spectro, mutate } – gespeichert unter 'prefs'
  S, R, P,                        // state, render, player
  toast(text), menu(items, pos),  // kit.toast; ui.openMenu, das danach dem Fenster die Tastatur zurückgibt
  command(id, fn, { label, keys, menu }),   // Befehl anmelden; Tasten und Menüs rufen ihn. keys z. B. 'mod+s', 'space', 'w'
  run(id, …args), view(name),     // Befehl ausführen; Ansicht lesen oder wechseln ('editor' | 'library')
  openPatch(patch, doc), openFile(path), save(), saveAs(),
  audition(source, opts),         // spielt { ch, sr } oder ein Promise darauf, zeigt Namen und Dauer in der Transportleiste; opts wie P.play, dazu name
  sheet, confirm, prompt,         // kit-Dialoge, an win gebunden
}
```

Prüfhaken: `root._sfx = { app, S, R, P, patch: () => S.patch, result: () => S.result }`.

Das Gerüst rechnet neu, sobald sich Patch oder Variante ändern (`R.render` → `S.setResult`), und spielt danach, wenn `prefs.auto` gesetzt ist und die Änderung abgeschlossen ist (kein laufendes Ziehen). Es merkt sich die Sitzung (`db` Schlüssel `session`: Patch, Pfad, Ansicht, Variante) und stellt sie beim nächsten Öffnen wieder her. `args.path` und `onArgs({ path })` öffnen eine `.klang.json`.

**`sfx/state.js` (G)** – `export function createState()` → `S`

```js
S.patch                      // gültiger Patch (normalisiert); nie verändern, immer ersetzen
S.sel                        // { layer: id | 'master', fx: Index oder −1 }
S.variant                    // 0 … n−1
S.result                     // { ch, sr, len, peak, layers?, ms } oder null
S.ref                        // { name, ch, sr } oder null
S.doc                        // { path, dirty, origin: { kind: 'new' | 'preset' | 'file' | 'shooter' | 'tones', id } }
S.on(event, fn) → abmelden   // 'patch' ({ reason, live }), 'sel', 'variant', 'result', 'ref', 'doc'
S.set(patch, { reason = '', live = false, key = '' })   // live: Zwischenstand beim Ziehen (kein Eintrag im Verlauf); key: gleiche Schlüssel binnen 800 ms ergeben einen Eintrag
S.update(fn, opts)           // fn(kopie) verändert eine tiefe Kopie, danach S.set
S.undo(), S.redo(), S.canUndo(), S.canRedo()
S.load(patch, doc)           // neues Dokument, leerer Verlauf
S.select(layer, fx = -1), S.setVariant(v), S.setResult(r), S.setRef(ref), S.markSaved(path)
```

Verlauf: höchstens 200 Stände.

**`sfx/render.js`, `sfx/worker.js` (G)** – `export function createRenderer()` → `R`

```js
R.render(patch, { variant = 0, keepLayers = false })   // → Promise<Ergebnis | null>; nur der jüngste Auftrag zählt, ältere liefern null
R.renderAll(patch)                                     // → Promise<[Ergebnis je Variante]> (für die Ausgabe, wird nie verworfen)
R.dispose()
```

Der Worker (`new Worker(url, { type: 'module' })`) importiert `core/patch.js`, rechnet und gibt die Felder als übertragbare Puffer zurück; `ms` ist die Rechenzeit. Lässt sich der Worker nicht starten oder antwortet er 2 s lang nicht auf den ersten Auftrag, rechnet `render.js` im Hauptfaden weiter (dynamischer Import von `core/patch.js`).

**`sfx/player.js` (G)** – `export function createPlayer()` → `P`

```js
P.play(buf, { loop = false, gain = 1, rate = 1, lp = 0, send = null, onEnd } = {})   // buf = { ch, sr }; → Stimme { stop(fade = 0.02), ended }
P.stop(fade)                          // alles, was dieser Spieler spielt
P.playing()                           // läuft etwas? Für die Marke im Bild: P.position() → { t, len } der jüngsten Stimme oder null
P.setMonitor('direct' | 'system')     // direct: am Kompressor von fableOS vorbei zum Ausgang (Lautstärke des Systems gilt trotzdem); system: über audio().out
P.setVolume(v)                        // 0…1, eigene Lautstärke der App
P.setRoom(null | { ir: [links, rechts], ret, send })   // Vorschau-Raum; ir in der Abtastrate des AudioContext
P.setDistance(d, reach)               // 0 = direkt; sonst Pegel und Tiefpass nach dem Modell von place() in shooter.js
P.level()                             // → { peak, rms } aus dem Analyser der App (für die Pegelanzeige)
P.capture(fn, dur, { sr = 48000, channels = 2 } = {})   // OfflineAudioContext: fn({ ctx, dest, when: 0 }) baut Knoten; → Promise<{ ch, sr }>
P.ctx()                               // der AudioContext (legt ihn an)
P.dispose()
```

Die Wiedergabe hängt nicht an `sfx.enabled` (das sind die Töne der Oberfläche), aber an der Lautstärke des Systems.

**`sfx/ui.js` (G)**

```js
export function param(def, value, { onInput(v), onCommit(v), label } = {})   // → Element; ein Regler nach ParamDef (lin/log, Einheit, „aus“ bei zero, enum als Auswahl, bool als Schalter). el.value setzbar.
export function dbParam(value, { min = -60, max = 12, onInput, onCommit, label })   // linearer Faktor, Anzeige in dB
export function seg(options, value, onChange, label)    // .gseg mit initSeg
export function iconBtn(icon, label, onClick, cls = '') // .tool mit aria-label
export function section(title, …kinder)                 // Abschnitt mit Überschrift
export function fitCanvas(canvas)                       // → { ctx, w, h, dpr }; passt die Auflösung an die Größe an
export const fmt = { hz, s, db, pct, num };             // „1,2 kHz“, „35 ms“, „−6,0 dB“, „42 %“
export const IC = { … };                                // eigene Symbole (SVG-Text): Würfel, Mutieren, Schleife, Solo, Stumm, Referenz, Vergleich, Schicht, Kette, Ausgabe, Fadenkreuz …
export function themeColors(el)                         // → { fg, fg2, fg3, line, well, accent, … } aus den CSS-Variablen (hell und dunkel)
```

Regler: schmale Zeile (Name, Balken mit Füllung, Wert). Ziehen waagerecht, Umschalt = fein, Mausrad, Pfeiltasten, Doppelklick auf den Wert = eintippen, Doppelklick auf den Balken = Vorgabe. `role="slider"` mit `aria-valuetext`. `onInput` während des Ziehens, `onCommit` am Ende.

**`sfx/dsp.js` (A)** – rein

```js
export function fft(re, im)                                        // eigene FFT (nicht aus core, damit das Modul allein steht)
export function spectrogram(x, sr, { size = 1024, hop = 256 } = {})   // → { frames, bins, data: Float32Array (dB, frames × bins), size, hop, sr }
export function spectrum(x, sr, { size = 4096 } = {})              // → Float32Array dB je Linie (Hann, gemittelt)
export function peaks(x, columns)                                  // → { min: Float32Array, max: Float32Array } für die Wellenform
export function measure(ch, sr)   // → { dur, peak, peakDb, rms, rmsDb, lufs, crest, dc, centroid, bands: { low, mid, high }, tailDb, attackMs, clipped }
export function compare(a, b, sr) // → { dDur, centroidRatio, dBands: { low, mid, high }, dLufs } – Maße zweier Klänge gegeneinander
```

`bands`: Anteile der Energie unter 150 Hz, 150–2000 Hz, über 2000 Hz (Summe 1). `tailDb`: Spitze der letzten 5 ms. `lufs`: K-Bewertung nach BS.1770 ohne Tor. `attackMs`: Zeit bis 90 % der Spitze. `clipped`: Zahl der Werte ab 0,999.

**`sfx/wav.js` (A)** – rein

```js
export function encodeWav(ch, sr, { bits = 16, dither = true } = {})   // bits 16 | 24 | 32 (32 = Gleitkomma) → Uint8Array
export function decodeWav(bytes)                                       // → { ch, sr } (PCM 16/24, Gleitkomma 32)
export function resample(x, from, to)                                  // gefenstertes sinc; → Float32Array
export function zip(files)                                             // [{ name, data: Uint8Array }] → Uint8Array (ohne Verdichtung, CRC-32, UTF-8-Namen)
export function toDataUrl(bytes, mime)                                 // base64
export function crc32(bytes)
```

**`sfx/views.js` (A)** – jede Ansicht: `(host, opts) → { set(…), destroy() }`, zeichnet in ein `canvas`, folgt der Größe (`ResizeObserver`) und dem Design (hell, dunkel).

```js
export function waveView(host, { onSeek } = {})     // set({ ch, sr }, { ref, cursor: () => Sekunden oder null }); Mausrad zoomt, Ziehen verschiebt, Doppelklick = alles
export function spectroView(host)                   // set({ ch, sr }); Frequenz logarithmisch 40 Hz – 20 kHz, −90…0 dB
export function spectrumView(host)                  // set({ ch, sr }, { ref })
export function meterView(host, getLevel)           // Pegel (Spitze, RMS) mit Haltemarke; getLevel = () => { peak, rms }
export function thumb(canvas, data)                 // kleine Wellenform (für Listen); data = Float32Array
export function envEditor(host, { pts, len, onInput, onCommit })      // Punkte ziehen, Doppelklick setzt, Rechtsklick oder Rücktaste löscht
export function modesEditor(host, { modes, onInput, onCommit })       // Tabelle Hz · ms · Pegel, Zeilen hinzufügen und entfernen
export function tapsEditor(host, { taps, onInput, onCommit })         // Tabelle s · dB
```

**`sfx/presets.js` (W)** – rein

```js
export const PRESETS = [{ id, name, cat, tags, twin?, patch }];     // Werksklänge; twin = Name des Sperrzone-Rezepts, dem er nachgebaut ist
export const GENERATORS = [{ id, name, cat, hint, make(rnd) }];     // make → Patch; rnd liefert 0…1
export const TWINS = { <rezept>: <preset-id> };
export function presetById(id), generatorById(id)
```

**`sfx/editor.js` (E)** – `export function mountEditor(host, app)` → `{ show(), hide(), destroy(), focus() }`

**`sfx/sources.js` (B)**

```js
export const COLLECTIONS = [{ id, name, kind, appId?, hint }];      // kind: 'presets' | 'app' | 'shooter' | 'project'
export function loadCollection(id, app)                              // → Promise<{ items: [Eintrag], groups: [Name] }>
Eintrag = { id, label, group, variants, variantLabel?(v), meta: { … }, loop, patch?: () => Patch | null, get(v) → Promise<{ ch, sr }> }
```

`patch()` liefert einen bearbeitbaren Patch, wo es einen gibt (Werksklang, eigene Datei, Tonfolge über `tonesToPatch`, Sperrzone-Rezept mit Zwilling), sonst `null`.

**`sfx/library.js` (B)** – `export function mountLibrary(host, app)` → `{ show(), hide(), destroy(), focus() }`

**`sfx/export.js` (X)**

```js
export function openExport(app, { items = null } = {})   // Dialog „Ausgeben“; ohne items der aktuelle Klang, sonst Einträge der Bibliothek
export function patchToCode(patch, { as = 'rezept', name, meta })   // → Text: 'rezept' (Aufruf rezept(…) für shooter.js), 'make' (nur die Funktion), 'tones' (Tabelle für tone(), nur wenn patchToTones nicht null)
export function mountTarget(host, app)                    // Feld „Ziel“ im Editor: Datei · Sperrzone · Tonfolge → { destroy() }
export const einsatz = { list(), set(name, patch, gain = 0), remove(name), clear() }   // gespeichert unter db 'einsatz' als { shooter: { … } }; wirkt sofort auf das geladene Spiel (klang.replace)
```

## 8 · Oberfläche

Fenster 1180 × 740, mindestens 760 × 520. Unter 900 px Breite rutscht die rechte Spalte unter die Mitte (`@container win`).

```
┌ Titelleiste ─────────────────────────────────────────────────────────── [Schmiede | Bibliothek] ⟲ ⟳ ⚄ ⤓ ┐
│ SCHMIEDE                                                                                               │
│ ┌ Schichten ──────┐ ┌ Bild ─────────────────────────────────────────────┐ ┌ Messwerte ─────────────┐   │
│ │ ● Knall    M S  │ │ Wellenform (Referenz als Schatten, Abspielmarke)  │ │ Dauer      0,24 s      │   │
│ │ ● Körper   M S  │ │ Spektrogramm (ein- und ausblendbar)               │ │ Spitze    −0,2 dBFS    │   │
│ │ ● Rauschen M S  │ └───────────────────────────────────────────────────┘ │ Lautheit  −14,1 LUFS   │   │
│ │ + Schicht       │ ┌ Schicht „Körper“ ─────────────────────────────────┐ │ Schwerpunkt 1,8 kHz    │   │
│ │ ─────────────   │ │ Quelle: Oszillator  [Regler …]                    │ │ Tiefen/Mitten/Höhen    │   │
│ │ Σ Summe         │ │ Kette: [Abklingen] [Sättigung] [+ Baustein]       │ │ Ende      −63 dBFS ✓   │   │
│ └─────────────────┘ │ Lage: Einsatz · Länge · Pegel · Seite · Wiederh.  │ ├ Ziel ──────────────────┤   │
│                     └───────────────────────────────────────────────────┘ │ Datei · Sperrzone · Ton│   │
│                                                                           └────────────────────────┘   │
├ Transport ─────────────────────────────────────────────────────────────────────────────────────────────┤
│ ▶  ⟳ Schleife  Auto   Variante 1 2 3 4   Raum [Aus Hof Halle Gasse Raum]  Entfernung [direkt 5 30 80 m]  🔊 │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Schmiede**

- Schichtenliste: Farbpunkt, Name (Doppelklick benennt um), kleine Wellenform der Schicht, Stumm, Solo; Ziehen sortiert um; Kontextmenü: Duplizieren, Löschen, Nach oben, Nach unten. „+ Schicht“ öffnet ein Menü mit den neun Quellen. Darunter „Summe“.
- Feld der gewählten Schicht: Quelle (Art umschaltbar, Regler aus `SOURCES`), Kette als Karten nebeneinander (Schalter an/aus, Regler aus `EFFECTS`, Entfernen, Ziehen ordnet um), „+ Baustein“ mit Menü nach Gruppen, Lage (aus `LAYER`). Punkte, Resonanzen und Echos über `envEditor`, `modesEditor`, `tapsEditor`.
- Summe: Kette der Summe, Länge, Spitze, Kanäle, Varianten, Saat (mit Würfel), Streuung, Name, Rubrik, Notiz.
- Bild: Wellenform immer, Spektrogramm umschaltbar; Klick setzt die Abspielstelle nicht (kurze Klänge), sondern spielt ab.
- Messwerte: aus `measure`. Hinweise in Klartext, wenn etwas auffällt: Ende lauter als −50 dBFS („Der Klang endet nicht still – länger ausblenden“), Übersteuerung, Gleichanteil über 0,005, Dauer über 6 s.
- Werkzeuge in der Titelleiste: Widerrufen, Wiederholen, Würfeln (neuer Klang aus dem Generator der Rubrik), Mutieren (Menü: leicht 5 %, mittel 15 %, stark 35 %), Vergleich (Stand merken, zwischen gemerktem und aktuellem Stand umschalten), Referenz (aus Bibliothek gesetzt oder „Aus Datei …“; abspielen mit R), Ausgeben.
- Neu: „Leer“, „Aus Werksklang …“, „Zufall aus Rubrik …“.

**Bibliothek**

- Links die Sammlungen: Werksklänge (nach Rubrik) · Programme (fableOS, Sperrzone, Schach, Minenfeld, Lichtspur, Sudoku, Patience, Kamera, Uhr, Fokus, Prisma, Beats – mit dem Symbol der App) · Eigene Projekte (Ordner unter `~/Dokumente/Klangschmiede`, „Neues Projekt“).
- Rechts die Einträge der Sammlung: Abspielknopf, Name, kleine Wellenform, Dauer, je Variante ein Knopf, Angaben (bei Sperrzone Bus, Hörweite, Schleife; Marke „ersetzt“), Marke aus dem Hörprobe-Protokoll. Suche und Gruppen als Chips (bei Sperrzone die 13 Gruppen aus `KLANG_GRUPPEN`).
- Aktionen je Eintrag: Anhören, In der Schmiede öffnen (wenn `patch()` etwas liefert; bei Sperrzone „Als Vorlage öffnen“), Als Referenz, Ausgeben, bei eigenen Dateien Umbenennen, Duplizieren, Löschen.
- „Alle abspielen“: spielt die sichtbaren Einträge nacheinander (alle Varianten, 350 ms Pause), mit Leertaste anhalten, ← → springen, G = gut, N = nacharbeiten.
- Hörprobe-Protokoll: je Eintrag und Variante `gut`, `nacharbeiten` oder nichts, dazu eine Notiz (`db` Schlüssel `marks`). Filter: Alle · Offen · Gut · Nacharbeiten. „Bericht kopieren“ legt eine Markdown-Liste der Sammlung in die Zwischenablage (Gruppe, Name, Variante, Urteil, Notiz, Datum).
- Sperrzone-Sammlung: Schalter „Pegel wie im Spiel“ (Pegel des Rezepts und des Busses) gegen „gleich laut“; Raum und Entfernung der Transportleiste nutzen die Raumantworten und die Hörweite des Spiels. Ersetzte Rezepte: „Original“ und „Ersatz“ einzeln anhörbar, „Zurücknehmen“.

**Transportleiste** (für beide Ansichten): Abspielen/Stopp, Schleife, Auto (nach jeder Änderung spielen), Variante, Raum, Entfernung, Abhörweg (direkt oder über fableOS), Lautstärke, Pegelanzeige, Name und Dauer des gerade Gespielten.

**Tasten** (nicht, solange ein Textfeld den Fokus hat): Leertaste abspielen/stoppen · 1–8 Variante · W würfeln · M mutieren (mittel) · L Schleife · R Referenz · V Vergleich umschalten · B Ansicht wechseln · Entf/Rücktaste gewählte Schicht oder gewählten Baustein löschen · ⌘/Strg+Z, ⇧⌘Z · ⌘/Strg+S sichern · ⌘/Strg+E ausgeben · ⌘/Strg+D Schicht duplizieren.

**Menüs** (`menus()`): Ablage (Neu ▸, Öffnen …, Sichern, Sichern unter …, Ausgeben …) · Bearbeiten (Widerrufen, Wiederholen, Schicht duplizieren, Schicht löschen) · Klang (Abspielen, Schleife, Würfeln, Mutieren ▸, Referenz ▸, Vergleich) · Darstellung (Schmiede, Bibliothek, Spektrogramm).

**Ablage:** Patches als `<Name>.klang.json` (JSON mit zwei Leerzeichen Einzug, MIME `application/json`) unter `~/Dokumente/Klangschmiede/<Projekt>/`; erstes Projekt „Eigene“. WAV-Dateien unter `~/Musik/Klangschmiede/` (Data-URL, MIME `audio/wav`; die Vorschau von fableOS spielt sie ab).

**Aussehen:** Flächen und Schrift aus den Tokens; Zeichenflächen in `--well`; Wellenform im Verlauf `--grad`, Referenz in `--fg-4`; Schichtfarben der Reihe nach `--c-amber, --c-coral, --c-violet, --c-cyan, --c-mint, --accent`; Zahlen in `--mono` mit `tabular-nums`. Dichte wie ein Werkzeug, nicht wie eine Einstellungsseite: Regler 24 px hoch, Abschnitte ohne schwere Rahmen.

## 9 · Pakete

### Phase 1 (fünf Agenten gleichzeitig)

#### K1 · Rechenkern und Sperrzone-Anschluss

Dateien: `assets/js/core/forge.js` (neu), `assets/js/os/store/apps/shooter.js` (drei Stellen).
Lesen: `shooter.js` Zeilen 2833–3170, 3298–3310, 4202–4360, 4388–4442, 9740–9771; Abschnitte 2, 3, 7.1, 7.4 dieses Plans.

1. **Vorher messen.** Prüfung `k1-hash.mjs`: öffnet `os.html?dev=shooter`, rechnet über `stage._sz.klang.fresh(name, v)` jede Variante jedes Rezepts ohne `later` und ohne `loop` (für die mit `later` oder `loop`: Variante 0), bildet je Feld eine Prüfsumme (FNV-1a über die Bytes) und schreibt `out/k1/vorher.json`. Dieser Lauf kommt **vor** jeder Änderung an `shooter.js`.
2. **Umzug.** `forge.js` anlegen: `KSR`, `WAVE_K`, `forge` wortgleich aus Abschnitt 8a, dazu `fft`, `hashStr`. In `shooter.js`: nach der Zeile `import { style, appStore } from '../../kit.js';` den Import `import { forge, KSR } from '../../../core/forge.js';` einfügen; in 8a `KSR`, `WAVE_K` und die Funktion `forge` entfernen, den Kommentarkopf von 8a stehen lassen und um einen Satz ergänzen („Der Rechenkern liegt in core/forge.js“). Sonst nichts verschieben.
3. **Nachher messen.** `k1-hash.mjs nachher` → `out/k1/nachher.json`. **Tor K1-1:** alle Prüfsummen gleich. **Tor K1-2:** `cd .claude/sperrzone-tests && node solo.mjs chromium base` besteht wie vor der Änderung (vorher einmal laufen lassen und das Ergebnis festhalten). Commit.
4. **Erweitern.** Die neuen Aufrufe aus 7.1. Bestehende Funktionen nicht anfassen. **Tor K1-3:** Prüfsummen weiter gleich. **Tor K1-4:** `unit/k1-forge.test.mjs` – je neuem Aufruf mindestens eine Prüfung auf sein Verhalten, darunter: `K.osc` Sinus 1 kHz hat sein Maximum im Spektrum bei 1 kHz ± 1 Linie und Spitze 1 ± 0,01; Rechteck und Säge bleiben unter 0,45·sr frei von Spiegelungen (keine Linie über −60 dB zwischen den Obertönen bei f = 1 kHz, 5 kHz); `K.variant(s, 0, n, …)` liefert genau 1, 1, 1; gleiche Saat ergibt gleiche Felder; `K.convolve` mit Einheitsimpuls verdoppelt bei `mix` 1 das Signal; `K.room` liefert zwei Kanäle mit Energie 1 ± 0,02 (ohne frühe Echos); `K.delay` setzt die erste Wiederholung auf den Abtastwert genau; `K.limit` überschreitet `ceil` nie; `K.crush`, `K.fold`, `K.clip` bleiben in ±1; kein Aufruf erzeugt `NaN` bei Grenzwerten (Länge 1, f = 20 und 20000, q = 0,3 und 20). Commit.
5. **Anschluss.** Block `klang` und das Wiedereinsetzen nach 7.4. **Tor K1-5** (`k1-klang.mjs`): `klang.names()` gleich `Object.keys(KLANG)`; `klang.get('schuss.rifle.ich', 0)` liefert dieselben Werte wie `_sz.klang.data(…)`; nach `replace` mit einem `make`, das einen Sinus liefert, ist `meta().replaced` wahr, `_sz.klang.data` liefert den Sinus (Spitze 0,9), `original()` weiter das Original, und das Spiel spielt ihn (`_sz.snd.play(name)` liefert eine Stimme); `replace(name, null)` stellt die alte Prüfsumme her; ein Eintrag unter `fableos.app.sfx.einsatz` mit einem gültigen Patch ist nach dem Neuladen eingesetzt (sobald `core/patch.js` von K2 vorliegt – sonst mit einem Ersatzmodul prüfen und das im Bericht sagen); ein kaputter Eintrag hindert das Spiel nicht am Start. Tore K1-1 und K1-2 erneut. Commit.

#### K2 · Patch-Format und Renderer

Dateien: `assets/js/core/patch.js` (neu).
Lesen: Abschnitte 7.1, 7.2; `shooter.js` Zeilen 3083–3170 (Schuss in Schichten), 3513–3547 (Explosion), 4392–4434 (Räume).

1. Schema (`SOURCES`, `EFFECTS`, `LAYER`, `TOP`, `CATEGORIES`, `ROOMS`, `LIMITS`), `blankPatch`, `blankLayer`, `blankFx`, `normalize`, `patchLength`. **Tor K2-1** (`unit/k2-schema.test.mjs`): jeder Parameter jeder Quelle und jedes Bausteins hat `label, kind, def` und bei Zahlen `min < max`, `min ≤ def ≤ max` (oder `def` = 0 mit `zero`); `normalize(normalize(x))` ist gleich `normalize(x)`; Müll (falsche Arten, `NaN`, zu lange Listen, fremde Schlüssel, 40 Schichten) ergibt einen gültigen Patch; `normalize(null)` wirft.
2. `compile`, `run`, `renderPatch` – sobald `core/forge.js` die neuen Aufrufe hat (K1, Schritt 4). Bis dahin gegen den Vertrag 7.1 schreiben und mit dem vorhandenen Teil prüfen. **Tor K2-2** (`unit/k2-render.test.mjs`): jede Quelle allein und jeder Baustein allein (hinter einem Oszillator und hinter Rauschen) rechnet ohne `NaN`, mit Vorgabewerten und an beiden Enden jedes Zahlenbereichs; gleiche Eingabe ergibt gleiche Ausgabe; Variante 0 ändert sich nicht, wenn `n` oder `vary` sich ändern; Varianten 1…n−1 unterscheiden sich voneinander; eine zweite Schicht hinzuzufügen ändert die Abtastwerte der ersten nicht (`keepLayers`); `solo` und `on` wirken; `peak` wird auf 0,001 genau getroffen; `len` selbsttätig = Ende der letzten Schicht plus Ausklang; Stereo mit `pan` −1 legt alles nach links.
3. `tonesToPatch`, `patchToTones`, `mutate`. **Tor K2-3:** Für `[{ f: 880, dur: 0.16, vol: 0.08 }, { f: 1318.5, dur: 0.26, vol: 0.07, when: 0.09 }]` ist das Ergebnis von `renderPatch(tonesToPatch(…))` gleich der Summe zweier `K.tone`-Aufrufe (größte Abweichung unter 1e-6) und `patchToTones(tonesToPatch(t))` gleich `t` (mit Vorgaben ergänzt); `mutate` bleibt in den Bereichen und ändert bei `amount` 0 nichts.
4. **Tor K2-4:** Ein Nachbau des Gewehrschusses (`schuss.rifle.ich`) aus sechs Schichten (Klick, Druckstoß, Körper, tiefes Rauschen, hohes Rauschen, Sub; Zahlen aus `SCHUSS.rifle` und `SCHICHT`) rechnet in unter 25 ms, und eine Explosion mit Körnern (70 Körner, 1,8 s) in unter 120 ms (Mittel aus 20 Läufen in Node auf diesem Rechner). Beide Patches liegen als `out/k2/gewehr.klang.json` und `out/k2/explosion.klang.json` für Paket W bereit.
5. Kopf von `patch.js`: Beschreibung des Formats und des Programms (für Paket X). Commit je Schritt.

#### G · Gerüst und Store-Unterbau

Dateien: `assets/js/os/registry.js`, `assets/js/os/apps/store.js` (nur `sizeOf`), `sw.js` (nur `ENTRIES`), `assets/js/os/store/catalog/kreativ.js`, `assets/js/os/store/apps/sfx.js`, `assets/js/os/store/apps/sfx/` `state.js`, `render.js`, `worker.js`, `player.js`, `ui.js`, dazu **Platzhalter** für `editor.js`, `library.js`, `export.js`, `sources.js`, `presets.js` (die Pakete E, B, X, W ersetzen sie in Phase 2 ganz).
Lesen: `registry.js`, `sw.js`, `os/apps/store.js`, `os/kit.js`, `css/kit.css`, `core/controls.js`, `store/apps/beats.js` (Aufbau einer Audio-App), `os/wm.js` Zeilen 370–455, `os/ui.js` Zeilen 36–110; Abschnitte 7.5, 7.6, 8.

1. Store: `parts` nach 7.5. **Tor G-1** (`g-store.mjs`): Die App lässt sich im App Store laden (Knopf „Laden“), der Fortschritt läuft, danach liegen Hauptmodul und alle Teile im Cache `fableos-apps`; `registry.info('sfx').size` ist die Summe; Entfernen löscht alle; eine App ohne `parts` (z. B. `chess`) lädt wie bisher; `os.html?dev=sfx` öffnet die App. Offline: nach dem Laden `ctx.setOffline(true)`, Seite neu laden, App öffnet sich.
2. `ui.js`, `state.js`. **Tor G-2** (`g-state.mjs`, in der Seite ausgeführt): Verlauf mit `key` fasst zusammen, `live` legt nichts ab, `undo`/`redo` stellen Stände her, höchstens 200, Ereignisse feuern genau einmal je Änderung. Regler: Maus, Tastatur, Rad, Eintippen, log und lin, „aus“-Stellung; `aria-valuetext` stimmt.
3. `player.js`. **Tor G-3** (`g-player.mjs`): Ein Sinus von 0,2 s spielt (Analyser zeigt Pegel), `stop` endet ohne Knack (Ausblenden), Schleife läuft bis `stop`, `capture` nimmt `playTones` auf (Ergebnis nicht still, Länge stimmt), beide Abhörwege liefern Pegel, Raum mit einer Raumantwort aus `K.room` ist hörbar länger (Energie nach dem Ende des Klangs > 0), `dispose` trennt alles.
4. `render.js`, `worker.js`. **Tor G-4** (`g-render.mjs`): Worker rechnet (`ms` > 0, Felder kommen an), von drei schnell aufeinander folgenden Aufträgen liefern die ersten beiden `null`, `renderAll` liefert `n` Ergebnisse; mit abgeschaltetem Worker (`window.Worker = undefined` vor dem Start) rechnet der Hauptfaden. Solange `core/patch.js` fehlt: gegen ein Ersatzmodul unter `.claude/sfx-tests/` prüfen und vor dem Abschluss mit dem echten wiederholen.
5. `sfx.js`: Gerüst nach 7.6 und 8 – Ansichtswechsel, Transportleiste, Befehle, Tasten, Menüs, Dokument (Neu, Öffnen, Sichern, Sichern unter), Sitzung, `args.path`, Prüfhaken. Die Platzhalter-Ansichten zeigen, dass die Kette trägt: der Platzhalter-Editor hat einen Knopf „Testklang“ (lädt einen kleinen Patch, rechnet, spielt, zeichnet nichts weiter). **Tor G-5** (`g-app.mjs`, Chromium, Firefox, WebKit): App öffnet ohne Meldung in der Konsole; Leertaste spielt; Sichern legt eine `.klang.json` im Dateisystem ab, Öffnen lädt sie; Doppelklick auf die Datei in „Dateien“ öffnet sie in der Klangschmiede; Schließen räumt auf (keine laufenden Töne, Worker beendet, keine Listener am Fenster-Objekt des Browsers); Fenster 760 × 520 und 1180 × 740 ohne abgeschnittene Bedienelemente; helles und dunkles Design.

#### T · Tonfolgen der Apps

Dateien: `assets/js/core/audio.js`, `assets/js/os/apps/game.js`, `assets/js/os/store/apps/` `chess.js`, `mines.js`, `trail.js`, `sudoku.js`, `solitaire.js`, `camera.js`, `clock.js`, `focus.js`, `beats.js`.
Lesen: jede dieser Dateien rund um ihre `tone(`-Aufrufe (`grep -n "tone(\|sfx\.\|audio()"`), `site/demos.js` (Nutzer von `drums`); Abschnitt 7.3.

1. **Vorher festhalten** (`t-vorher.mjs`): In der Seite `AudioContext.prototype.createOscillator`, `createGain`, `createBiquadFilter`, `createBufferSource` so umhüllen, dass jeder geplante Wert (`type`, `frequency`-, `gain`-, `Q`-Aufrufe mit Zeit relativ zum Start, `start`, `stop`) mitgeschrieben wird. Für `sfx.tick/pop/drop/notify/error/chime` und `drums.kick/snare/hat/hat offen/pluck` das Protokoll in `out/t/vorher.json` ablegen. Für die Apps die Liste aller `tone(`-Aufrufe mit ihren Zahlen aus dem Quelltext ziehen (`out/t/aufrufe-vorher.txt`).
2. `audio.js` nach 7.3 (zuerst, rein ergänzend: `ctx` in `tone`, `playTones`, `SFX`, `out` bei `drums`, `sounds`). **Tor T-1:** Protokoll nachher gleich vorher (Zeiten auf 1e-6).
3. Je App: Tabelle der Klänge auf Modulebene, `export const sounds`, Aufrufe umstellen. Zahlen nicht ändern. Bezeichnungen (`label`) deutsch und so, wie ein Nutzer das Ereignis nennt („Zug“, „Schlagen“, „Schach“, „Mine“, „Fahne setzen“). Parametrische Klänge als `make` mit drei bis fünf `demo`-Werten. `beats.js`: die acht Spuren als `play`-Einträge (`hit`, `burst`, `synth` nehmen den `AudioContext` entgegen, der Rauschpuffer je Kontext). `focus.js`: Schlussklang; die vier Klangkulissen als `play`-Einträge von 5 s, wenn das mit höchstens 30 geänderten Zeilen geht – sonst weglassen und im Bericht nennen. `clock.js`: Wecker und Timer.
4. **Tor T-2** (`t-apps.mjs`): Jede der zehn Apps öffnet (`?dev=<id>` bzw. `sys.open('game')`) ohne Meldung in der Konsole; `import('<modul>')` liefert `sounds` mit mindestens einem Eintrag; jeder Eintrag lässt sich mit einem `OfflineAudioContext` aufnehmen (für `tones`/`make` über `playTones`, für `play` direkt) und ist nicht still; die Liste der Töne aus den Tabellen deckt sich mit `aufrufe-vorher.txt` (jede Zahl von vorher kommt vor; Abweichungen einzeln begründet). In Schach einen Zug machen, in Minenfeld ein Feld öffnen, in Sudoku eine Ziffer setzen: das Protokoll der Oszillatoren zeigt den erwarteten Klang. **Tor T-3:** Die Startseite (`index.html`, Sequencer in den Experimenten) spielt weiter (`drums` ohne den neuen Parameter). Commit je App.

#### A · Analyse, WAV und Ansichten

Dateien: `assets/js/os/store/apps/sfx/dsp.js`, `wav.js`, `views.js`.
Lesen: Abschnitte 7.6 (dsp, wav, views), 8 (Aussehen); `os/apps/synth.js` Zeilen 164–195 (Zeichnen mit `devicePixelRatio`), `css/core.css` (Tokens).

1. `dsp.js`. **Tor A-1** (`unit/a-dsp.test.mjs`): FFT gegen eine direkte DFT (64 Punkte, Abweichung < 1e-9 mit Float64); Sinus 1 kHz, Spitze 0,5: `peakDb` −6,02 ± 0,05, `rmsDb` −9,03 ± 0,05, `centroid` 1000 ± 15 Hz, `bands.mid` > 0,99; Sinus 997 Hz mit Spitze 1 (0 dBFS): `lufs` −3,01 ± 0,15; weißes Rauschen: `centroid` 12 kHz ± 1 kHz; `tailDb` eines Klangs mit hartem Ende gleich seiner Spitze, nach 20 ms Ausblenden unter −60; `spectrogram` hat `frames` = ceil((n − size) / hop) + 1 und sein Maximum in der richtigen Linie; `compare(a, a)` ergibt 0, 1, 0, 0.
2. `wav.js`. **Tor A-2** (`unit/a-wav.test.mjs`): `decodeWav(encodeWav(x))` gleich x auf 1 LSB (16 Bit ohne Dither, 24 Bit) bzw. genau (32); Kopf nach Norm (RIFF, fmt 16 Bytes, Format 1 bzw. 3, Blockgröße, Datenlänge); `afinfo` (macOS) liest eine geschriebene Datei mit der richtigen Rate und Dauer; `resample` 48000 → 44100 → 48000 erhält einen Sinus von 1 kHz auf 0,1 dB und dämpft 23 kHz vor dem Abwärtsrechnen um mindestens 60 dB; `zip` aus drei Dateien besteht `unzip -t`; `crc32('123456789')` = `0xCBF43926`.
3. `views.js`. **Tor A-3** (`a-views.mjs`, eigene Prüfseite unter `.claude/sfx-tests/`, die die Module lädt): Jede Ansicht zeichnet (Bildpunkte nicht leer) in hell und dunkel, folgt einer Größenänderung, `destroy` löst `ResizeObserver` und Listener; Wellenform einer Sekunde Rauschen in unter 4 ms je Bild (Mittel), Spektrogramm von 2 s in unter 60 ms; `envEditor`: Punkt ziehen ruft `onInput` mit sortierten, geklemmten Punkten, Doppelklick fügt ein, Rücktaste löscht (nie unter zwei Punkte); `modesEditor` und `tapsEditor` halten die Grenzen aus `LIMITS` ein (12 bzw. 8 Zeilen). Bildschirmfotos nach `out/a/`.

### Phase 2 (vier Agenten gleichzeitig, nach der Durchsicht von Phase 1)

#### E · Schmiede

Dateien: `assets/js/os/store/apps/sfx/editor.js`.
Lesen: `sfx.js`, `state.js`, `ui.js`, `views.js`, `core/patch.js` (Kopf und Schema), Platzhalter `export.js` (für `mountTarget`); Abschnitte 7.6, 8.

Alles aus „Schmiede“ in Abschnitt 8. Die Regler entstehen aus dem Schema – keine von Hand gebaute Liste je Art. Jede Änderung geht über `S.update` (`live` beim Ziehen, `key` je Regler). Befehle und Tasten über `app.command`. Das Feld „Ziel“ füllt `mountTarget` aus `export.js`.

**Tore** (`e-editor.mjs`, Chromium, Firefox, WebKit): E-1 Jede der neun Quellen lässt sich anlegen, jeder der 29 Bausteine in Schicht und Summe einfügen; alle Regler aus dem Schema sind da (Zahl der Regler = Zahl der Parameter) und ändern den Patch. E-2 Ziehen eines Reglers: genau ein Eintrag im Verlauf, das Bild folgt während des Ziehens (mindestens fünf neue Ergebnisse je Sekunde bei einem Klang von 0,3 s), Widerrufen stellt den Stand her (Prüfsumme des Ergebnisses gleich). E-3 Umsortieren, Duplizieren, Löschen, Umbenennen, Stumm, Solo für Schichten; Umsortieren, Schalten, Entfernen für Bausteine – jeweils mit Maus und über Tastatur/Menü. E-4 Würfeln liefert für jede Rubrik einen gültigen, nicht stillen Klang; Mutieren ändert Zahlen und bleibt gültig; Vergleich schaltet zwischen zwei Ständen, ohne den Verlauf zu verändern. E-5 Hinweise der Messwerte erscheinen (Klang mit hartem Ende, übersteuerter Klang) und verschwinden. E-6 Fenster 760 × 520: alles erreichbar; Tastatur allein reicht für: Schicht anlegen, Regler ändern, abspielen, sichern. E-7 100 zufällige Bedienschritte (Regler, Menüs, Tasten) ohne Meldung in der Konsole.

#### W · Werksklänge und Generatoren

Dateien: `assets/js/os/store/apps/sfx/presets.js`.
Lesen: `core/patch.js` (Schema), `out/k2/*.klang.json`, `shooter.js` Abschnitt 8b ganz (Zeilen 3061–4200) – die Rezepte sind die Vorlage für die Zwillinge.

Mindestens 68 Werksklänge: Waffen 10 (sieben Zwillinge `schuss.<art>.ich`, dazu Schalldämpfer, Laser, Plasma) · Explosionen 5 (Zwillinge `explosion.nah`, `explosion.fern`, dazu dumpfe Granate, Feuerwerk, Zischen) · Einschläge 7 (Zwillinge `einschlag.*`, `querschlaeger`) · Schritte 6 (Zwillinge `schritt.*`, dazu Landung, Rutschen) · Mechanik 8 (`mech.pump`, `mech.bolt`, `nachladen.raus`, `nachladen.rein`, `nachladen.verschluss`, `leer`, `huelse.stein`, `huelse.metall`) · Oberfläche 10 (Tick, OK, Zurück, Fehler, Mitteilung, Schalter, Taste, Zeigen, Öffnen, Schließen) · Signale 6 (Sieg, Niederlage, Stufe, Münze, Verstärkung, Alarm) · Retro 8 (Sprung, Laser, Explosion, Münze, Treffer, Verstärkung, Piep, Spielende) · Natur 4 (Windstoß, Tropfen, Knistern, Donner) · Bewegung 4 (Wusch, Messerschwung, Stoff, Tür). Zwölf Generatoren: Schuss, Explosion, Einschlag, Schritt, Mechanik, Klick, Signal, Münze, Laser, Sprung, Verstärkung, Wusch – je Rubrik mindestens einer.

**Tore:** W-1 (`unit/w-presets.test.mjs`): jeder Werksklang ist nach `normalize` unverändert, rechnet in allen Varianten ohne `NaN`, Spitze = `peak` ± 0,001, `tailDb` unter −50, Gleichanteil unter 0,005, Dauer 0,02–6 s, Rechenzeit unter 150 ms (Liste mit Zeiten in den Bericht); Kennungen eindeutig; jede Rubrik besetzt. W-2: jeder Generator liefert bei 200 Saaten gültige, nicht stille Klänge mit denselben Grenzen; zwei Saaten ergeben verschiedene Klänge. W-3 (`w-zwillinge.mjs`, im Browser gegen `klang.original`): je Zwilling `compare` mit dem Original (beide auf Spitze 1): Dauer ±20 %, Schwerpunkt-Verhältnis 0,7–1,4, Anteile Tiefen/Mitten/Höhen je ±12 Prozentpunkte, Lautheit ±4 LU. Mindestens 80 % der Zwillinge erfüllen alle vier; jeder Ausreißer steht mit Zahlen im Bericht. W-4: Hörliste – eine Seite `out/w/hoerliste.html`, die jeden Zwilling neben seinem Original abspielt (für die Hörprobe des Nutzers).

#### B · Bibliothek und Quellen

Dateien: `assets/js/os/store/apps/sfx/sources.js`, `library.js`.
Lesen: `sfx.js`, `state.js`, `player.js`, `ui.js`, `views.js` (`thumb`), `presets.js` (Platzhalter oder Stand von W), `core/audio.js` und die Apps aus Paket T (`sounds`), `shooter.js` Export `klang` und `hearing()` (Zeile 8237), `os/vfs.js`, `os/registry.js` (`entry`), `os/sys.js` (`appIcon`); Abschnitte 7.3, 7.4, 7.6, 8.

`sources.js` lädt App-Module erst, wenn ihre Sammlung geöffnet wird (dynamischer Import unter genau der Adresse, unter der auch der Store sie lädt – sonst gäbe es zwei Exemplare von `shooter.js`). Einträge aus `tones` und `make` rechnet `renderPatch(tonesToPatch(…))`; `play`-Einträge nimmt `P.capture` auf. Ergebnisse und kleine Wellenformen werden je Eintrag und Variante gemerkt. Lädt ein Modul nicht (offline, nicht geladen), zeigt die Sammlung das in Klartext mit einem Knopf „Erneut versuchen“.

**Tore** (`b-bibliothek.mjs`): B-1 Jede Sammlung lädt; Zahl der Einträge = Zahl der Einträge der Quelle (Sperrzone: `klang.names().length`; Apps: Schlüssel von `sounds`; Werksklänge: `PRESETS.length`). B-2 Jeder Eintrag jeder Sammlung liefert für Variante 0 Kanäle, die nicht still sind (Sperrzone: alle ohne `later`, von denen mit `later` drei). B-3 „In der Schmiede öffnen“ lädt Werksklänge, eigene Dateien, Tonfolgen (Ergebnis in der Schmiede = Ergebnis in der Bibliothek, Abweichung unter 1e-6) und Sperrzone-Rezepte mit Zwilling. B-4 Eigene Projekte: anlegen, Klang sichern, umbenennen, duplizieren, löschen; Änderungen im Dateisystem (App „Dateien“) erscheinen ohne Neustart. B-5 Suche und Gruppen filtern; „Alle abspielen“ läuft durch, hält an, springt; G und N setzen Marken; Filter nach Marke; „Bericht kopieren“ liefert die erwartete Liste. B-6 Sperrzone: „Pegel wie im Spiel“ ändert den Pegel um den erwarteten Faktor (`10^((gain + Bus)/20)·lvl`); Raum und Entfernung wirken; läuft das Spiel im selben Tab, bleibt es unberührt (Zahl seiner Stimmen ändert sich nicht). B-7 Liste mit 300 Einträgen rollt flüssig (kleine Wellenformen erst, wenn sichtbar). Chromium, Firefox, WebKit.

#### X · Export und Einsatz in Sperrzone

Dateien: `assets/js/os/store/apps/sfx/export.js`.
Lesen: `core/patch.js` (Kopf: Programm), `core/forge.js`, `sfx.js`, `wav.js`, `player.js`, `os/kit.js` (`sheet`, `saveDialog`, `download`), `os/vfs.js`, `shooter.js` (`rezept`, `spitze`, Export `klang`, Zeilen 3066–3082); Abschnitte 7.2 (Programm), 7.4, 7.6, 8.

1. Dialog „Ausgeben“: Was (dieser Klang · alle Varianten · bei Aufruf aus der Bibliothek die gewählten Einträge), Format (WAV 16 · 24 · 32 Bit, Rate 48 · 44,1 · 22,05 kHz, Mono erzwingen, Hall der Vorschau einrechnen), Wohin (Auf dieses Gerät · In fableOS unter Musik › Klangschmiede), Name. Mehrere Dateien auf das Gerät als ZIP. Daneben „Patch (.klang.json)“ und „Code kopieren“.
2. `patchToCode` aus dem Programm von `compile`. Der Rezept-Text hat die Form der Rezepte in `shooter.js` (Zeilenlänge, Kommentar mit Namen und Datum, `spitze(db, bus)` für den Pegel). **Tor X-1** (`unit/x-code.test.mjs`): Für jeden Werksklang (Stand von W, mindestens die Patches aus `out/k2/`) und zehn zufällige Patches je Generator wird der gedruckte `make`-Text mit `new Function` ausgeführt und liefert in allen Varianten dieselben Abtastwerte wie `run` (Abweichung 0). `tones`-Text ergibt über `playTones` dieselbe Tonfolge.
3. `einsatz` und `mountTarget`. Ziel „Sperrzone“: Rezept wählen (Suche über `klang.names()`, vorbelegt mit dem Zwilling oder `use.shooter.name`), Angaben des Rezepts zeigen (Bus, Pegel, Varianten, Hörweite), Pegelversatz in dB, Knöpfe „Einsetzen“, „Zurücknehmen“, „Original anhören“, „Rezept-Code kopieren“. Ziel „Tonfolge“: nur wenn `patchToTones` nicht `null` ist – Tabelle kopieren. Ziel „Datei“: öffnet den Dialog. **Tor X-2** (`x-einsatz.mjs`): Einsetzen bei geöffnetem Spiel im selben Tab – `_sz.klang.meta(name).replaced` wahr, `_sz.klang.data(name, 0)` entspricht dem Patch (auf Spitze 0,9), der nächste Schuss im Spiel spielt ihn; Seite neu laden – wieder eingesetzt, Mitteilung erscheint; Zurücknehmen – Prüfsumme des Originals; `clear()` leert alles; Einsetzen ohne geladenes Spiel speichert nur und lädt `shooter.js` nicht. **Tor X-3** (`x-ausgabe.mjs`): Jede Formatwahl ergibt eine Datei, die `decodeWav` mit der gewählten Rate und Kanalzahl liest; Dauer stimmt auf 1 ms; ZIP mit allen Varianten besteht `unzip -t`; Ablage in fableOS erzeugt die Datei, die Vorschau spielt sie; `.klang.json` lässt sich wieder öffnen und ergibt denselben Klang.

### Phase 3

#### Z · Zusammenbau, Abnahme, README

Dateien: alle unter `assets/js/os/store/apps/sfx*`, `catalog/kreativ.js`, `README.md`. An `core/` und `shooter.js` nur mit ausdrücklicher Begründung im Bericht.
Lesen: alle Berichte unter `.claude/sfx-tests/out/*/BERICHT.md` (besonders „Wünsche an andere Pakete“ und offene Punkte), dann den ganzen Code der App.

1. Wünsche und offene Punkte der Pakete abarbeiten. Nahtstellen prüfen: Editor ↔ Ziel, Bibliothek ↔ Schmiede, Referenz, Ausgabe aus der Bibliothek, Menüs und Tasten vollständig nach Abschnitt 8.
2. **Abnahme** (`z-abnahme.mjs`, Chromium, Firefox, WebKit; alles in einem frischen Profil):
   1. App Store → „Klangschmiede“ laden → öffnen: erster Klang ist da, gerechnet, gezeichnet; keine Meldung in der Konsole.
   2. Regler ändern → neues Ergebnis; Widerrufen → altes Ergebnis.
   3. Alle Werksklänge der Reihe nach öffnen und rechnen.
   4. Jede Sammlung der Bibliothek öffnen, je drei Einträge anhören.
   5. Sperrzone: `schuss.rifle.ich` als Vorlage öffnen, Regler ändern, einsetzen; Spiel öffnen, Partie starten, feuern; Seite neu laden, Spiel öffnen: Ersatz aktiv; zurücknehmen.
   6. Ausgeben als WAV, als ZIP, in fableOS; `.klang.json` aus „Dateien“ per Doppelklick öffnen.
   7. Hörprobe: zehn Einträge bewerten, Bericht kopieren.
   8. Offline neu laden: App öffnet, rechnet, spielt.
   9. Bestandsschutz: `solo.mjs chromium base` (Sperrzone), `t-apps.mjs` (Apps), `k1-hash.mjs nachher` (Prüfsummen), alle `unit/`-Prüfungen.
   10. Leistung: Öffnen der App bis zum ersten Bild unter 600 ms (Chromium, warm); Ziehen eines Reglers hält 50 Bilder je Sekunde; kein Rechenschritt im Hauptfaden über 16 ms beim Bearbeiten.
3. Texte: Katalogeintrag (Beschreibung, fünf bis sechs Merkmale), `README.md` (App-Tabelle: 22 Apps, Klangschmiede unter „Kreativ“; Absatz zur Klangschmiede; im Abschnitt „Eine App schreiben“ `parts` und `sounds` erklären; im Abschnitt „Aufbau“ `core/forge.js` und `core/patch.js` nennen).
4. Durchsicht mit frischem Blick: toter Code, doppelte Helfer zwischen den Modulen, Zugänglichkeit (Namen aller Knöpfe, Fokus sichtbar, Reihenfolge), helles Design, kleine Fenster, lange Namen, leere Zustände, Fehlertexte.
5. Bericht mit allen Zahlen der Abnahme und einer ehrlichen Liste dessen, was offen bleibt.

## 10 · Reihenfolge

```
Phase 0  Plan, Prüfordner, Server                      (Hauptsitzung)
Phase 1  K1 ─┐
         K2 ─┤  K2 braucht für Tor K2-2 die neuen Aufrufe von K1 (Schritt 4)
         G  ─┤  G braucht für Tor G-4 core/patch.js von K2
         T  ─┤
         A  ─┘
         Durchsicht der Hauptsitzung: Berichte, Tore nachgefahren, Verträge gegen den Code
Phase 2  E, W, B, X
         Durchsicht der Hauptsitzung
Phase 3  Z, danach Schlussdurchsicht der Hauptsitzung
```

## 11 · Risiken

- **Zwei Agenten, eine Arbeitskopie.** Getrennte Dateien, Commits nur mit Pfadangabe. Wer beim Prüfen auf einen halb fertigen Stand einer fremden Datei trifft, wartet und wiederholt.
- **Rechenkern im Spiel.** Der Umzug darf keinen Abtastwert ändern; die Prüfsummen vorher/nachher sind das Tor. Neue Aufrufe kommen dazu, alte bleiben unberührt.
- **Versionsmischung im Cache.** Lädt jemand eine neue App-Fassung, während im Tab noch ein älterer Kern läuft, kann ein Import fehlschlagen; nach dem Neuladen stimmt es wieder. Das gilt im Bestand schon heute für jede Erweiterung von `core/` und `kit.js` und wird hier nicht gelöst.
- **`sperrzone-2`.** Die Fassung 2.0 liegt weiter auf ihrem Branch. Die drei Eingriffe in `shooter.js` sind so gelegt, dass eine spätere Zusammenführung sauber durchläuft (Entscheidung 6).
- **Zwillinge sind Nachbauten, keine Kopien.** Sie klingen wie das Rezept, liefern aber andere Abtastwerte (anderer Zufall). Das Original bleibt immer anhörbar und wiederherstellbar.

## 12 · Kür (nicht im Umfang)

- Die Rezepte von Sperrzone selbst auf das Format `klang/1` umstellen.
- Aufnahme über das Mikrofon als Schicht; Import von Tondateien als Schicht (als Referenz geht es).
- Ausgabe als OGG oder MP3.
- Automations-Kurven für beliebige Parameter über die Zeit.
- Klänge der Apps aus der Bibliothek heraus ersetzen (wie bei Sperrzone).

## 13 · Nach Phase 1: was gilt

Ergänzungen und Abweichungen aus Phase 1. Wo dieser Abschnitt und Abschnitt 7 sich widersprechen, gilt dieser. Im Zweifel gilt der Code (Köpfe von `core/patch.js`, `sfx.js`, `sfx/ui.js`, `sfx/views.js`).

**Rechenkern (`core/forge.js`)**
- `K.osc`: `phase` in Perioden (0–1). Obertöne werden zwischen 0,40·sr und 0,45·sr weich ausgeblendet; bei FM wird der Index notfalls verkleinert. `pulse` ist bei `duty` 0,5 halb so laut wie das Rechteck.
- `K.chorus` mischt (1 − mix)·trocken + mix·nass. `K.trem` beginnt bei vollem Pegel. `K.crush` rundet mittig (Stille bleibt still).
- `K.room` mit `seed = hashStr('raum.<zone>')` und den Zahlen aus `ROOMS` ergibt bitgleich die Raumantwort des Spiels.

**Sperrzone (`klang`)**
- `klang.meta(name).replaced` und `_sz.klang.meta(name).replaced` zeigen den Ersatz an. `patchMake` liefert bei einem Fehler Stille mit Warnung statt eines Absturzes.
- `klang.get` liefert die Felder der Bank: nicht verändern, vor dem Schneiden oder Normieren kopieren. `klang.original` rechnet bei jedem Aufruf neu (Musik: 100 ms und mehr) – wer es öfter braucht, merkt sich das Ergebnis.
- Einsatz: `klang.replace(name, klang.patchMake(renderPatch, patch, klang.meta(name).n), { gain })`; der gespeicherte Patch ist normalisiert und liegt unter `einsatz.shooter[name].patch`.

**Patch (`core/patch.js`)**
- Weitere Exporte: `varyOf(def)`, `getAt(obj, pfad)`, `setAt(obj, pfad, wert)` (Pfade wie `'rep.n'`), `normValue`, `LIB`.
- `ParamDef` hat zusätzlich `hint`, `show(params)` (Regler nur zeigen, wenn er wirkt), bei Tabellen `rows: [min, max]` und `cols: [{ label, min, max, unit, scale, vary }]`. `TOP` enthält auch `ch` und `dc`.
- Jede Schicht endet mit 3 ms Ausblenden. Hüllkurve (ADSR), Blenden und Rückwärts wirken nur bis zu ihrer Stelle in der Kette (`span`).
- `blankLayer` gibt Oszillator und Rauschen eine Hüllkurve mit. `mutate` lässt Einsatz, Länge, Wiederholungen und die Summe unverändert. `patchToTones` verlangt `peak` 0.
- `vary.gain` hebt sich beim Normieren auf, wenn alle Schichten gleich gewichtet sind.
- Das Programm steht vollständig im Kopf von `patch.js`; ein geprüfter Drucker liegt als Vorlage in `.claude/sfx-tests/unit/k2-print.test.mjs`.
- Rechenzeiten: Sinus 0,9 ms, Säge und Rechteck 9,5 ms je Sekunde Klang; Hall „Halle“ rund 30 ms je Sekunde.

**Tabellen der Apps (`sounds`)**
- Alle zehn Apps und `core/audio.js` geben `sounds` heraus. `play`-Einträge sind roh gepegelt (Beats „Bass“ erreicht Spitze 1,19) und haben keine Varianten; ihr `dur` ist knapp – bei der Aufnahme 50 ms zugeben.

**Analyse und Ansichten**
- `measure`: Stille ergibt −200 dB (in der Anzeige „still“). Zusätzlich `audible` (hörbare Länge); `crest` in dB.
- `compare`: `dDur` misst die hörbare Länge; für „Dauer ±20 %“ gilt `rDur` (Verhältnis b/a) zwischen 0,8 und 1,2.
- `waveView(host, { onSeek, onZoom })` und `range()`; `spectroView(host, { time })` – mit `{ time: false }` unter der Wellenform und über `onZoom` → `range` gekoppelt. Fehlt `ref` oder `cursor` beim `set`, bleibt der alte Wert; `ref: null` löscht.
- `envEditor`, `modesEditor`, `tapsEditor` nehmen `max`, `min`, `ranges`; `envEditor` braucht `len` (Länge der Schicht). Im Hüllkurven-Editor löschen Rücktaste und Entf einen Punkt.
- `thumb` braucht ein `canvas` mit CSS-Größe. Die Ansichten brauchen eine Höhe vom Aufrufer.

**Gerüst (`sfx.js`, `state.js`, `render.js`, `player.js`, `ui.js`)**
- `S.patch` ist tief eingefroren: nur über `S.update` / `S.set` ändern. Zusätzlich `S.history()`.
- `R.render` wirft bei einem Rechenfehler (Promise lehnt ab) statt `null` zu liefern. `R.mode()` sagt, ob der Worker rechnet.
- Stimme aus `P.play`: `ended` ist ein Promise. Zusätzlich `P.getMonitor()`.
- `app.command(id, fn, { label, keys, menu, icon, hint, checked, enabled, when })` liefert eine Funktion zum Abmelden; Untermenüs heißen `'Klang/Referenz'`. Dazu `app.on('pref' | 'view' | 'audition', fn)`, `app.tools(view)` (Platz in der Titelleiste für die Knöpfe einer Ansicht), `app.playCurrent()`, `app.has(id)`, `app.run('play', true)` (immer starten). `app.audition(source, { name, reach, send, … })`.
- Schon angemeldet: `play, loop, auto, undo, redo, new, open, save, saveAs, export`, Variante 1–8, Ansichtswechsel. **Noch nicht angemeldet** (Sache von E): `dice`, `mutate.light`, `mutate.medium`, `mutate.strong`, `compare`, Referenz (`menu: 'Klang/Referenz'`), `layer.duplicate`, `layer.delete`, `new.preset`, `new.random`, Spektrogramm an/aus.
- Regler (`param`): Ein Klick ohne Ziehen ändert nichts; das Mausrad wirkt nur mit Fokus; Rücktaste/Entf auf einem Regler setzt die Vorgabe. Für `modes`, `points`, `taps` zeigt `param` nur die Zeilenzahl – dafür sind die Editoren aus `views.js` da.
- Transportleiste: Raum, Entfernung und Abhörweg sind Menü-Knöpfe. Der Vorschau-Raum steht in `app.prefs.room` (Kennung aus `ROOMS` oder leer), die Entfernung in `app.prefs.dist`.
- `views.js` und `ui.js` haben je eigene Helfer für Zahlenformat und Farben; Paket Z führt sie zusammen. `meterView` läuft weiter, wenn das Fenster im Dock liegt (Paket Z).

## 14 · Nach Phase 2: Aufgaben für Paket Z

Zusammengetragen aus den Berichten der Pakete E, W, B, X (`.claude/sfx-tests/out/<paket>/BERICHT.md`) und der Durchsicht der Hauptsitzung. Reihenfolge nach Gewicht.

**Fehler**
1. `sfx/player.js`, `applyDistance()`: In Chromium läuft die Rampe auf Pegel und Tiefpass erst los, wenn wieder Ton durch den Knoten geht – nach einem Wechsel der Entfernung klingt der nächste Klang 60–100 ms lang mit dem alten Pegel (Messung: `out/b/b-entfernung.txt`). Spielt nichts, mit `setValueAtTime` setzen statt mit der Rampe.
2. Abspielen je Ansicht: Heute meldet die Schmiede `play` neu an, und die Bibliothek fängt den Abspielknopf mit einem Klick-Lauscher an `app.root` ab; „Klang › Abspielen“ und „Schleife“ spielen in der Bibliothek den Klang der Schmiede. Lösung im Gerüst: `play`, `loop` und `playCurrent` fragen zuerst die sichtbare Ansicht (`views[current].api.play?.(force)` oder `app.setPlaySource(fn)`); danach die Umwege in `editor.js` und `library.js` entfernen. Auto nach einem Variantenwechsel und die Schleife spielen im Vergleich den gemerkten Stand.
3. `sfx.js`, `paintTitle`: lange Namen kürzen (36 Zeichen mit …) – bei 760 px schiebt der Titel sonst „Ausgeben“ aus dem Fenster.
4. `.claude/sfx-tests/g-app.mjs` (Tor G-5) sucht noch den Platzhalter „Testklang“: auf die echte Schmiede umstellen.

**Nahtstellen**
5. `audition(src, { reach: 0 })` heißt „ohne Entfernung“ (heute zeigt das Menü bei Rezepten ohne Ort „Hörweite 100000 m“).
6. Vorschau-Raum: Die Raumantworten des Gerüsts sind bitgleich mit denen des Spiels – den eigenen Austausch in `library.js` streichen.
7. Varianten-Knöpfe der Transportleiste in der Bibliothek im Gerüst ausblenden (statt per `:has()` aus `library.js`).
8. `state.js`: `S.setPath(path)`, ohne `dirty` zu ändern (Umbenennen einer offenen Datei aus der Bibliothek).
9. `library.js`: veralteter Text „Die Werksklänge folgen in Kürze.“; der zusätzliche `klang.replace(e.id, null)` nach `einsatz.remove` entfällt; Marke „ersetzt“ über `einsatz.on`.
10. Feld „Ziel“: Rezeptwahl und Pegelversatz gehen über `S.update` – das ergibt einen Eintrag im Verlauf und bei „Auto“ einen Klang. Beides soll still geschehen (kein Abspielen; Verlauf zusammengefasst).
11. Erster Start ohne gemerkte Sitzung: nicht der leere Klang, sondern der Werksklang „Gewehr“ als ungesichertes Dokument.
12. `meterView` hält seine Bildschleife an, solange das Fenster im Dock liegt oder die Ansicht nicht sichtbar ist.
13. Doppelte Helfer (Zahlenformat, Farben) in `views.js` und `ui.js` zusammenführen.

**Freigegebene Eingriffe außerhalb der App** (mit den genannten Toren)
14. `shooter.js`, nur im Block `klang` vor „13 · App“: `klang.meta()` liefert zusätzlich `offset` (Versatz in dB gegenüber dem Original, 0 ohne Ersatz); das Wiedereinsetzen liest den Speicher erst nach dem `await import(…)`. Danach kann das Warten in `export.js` (`loadShooter`) entfallen. Tore: `k1-hash.mjs nachher`, `k1-klang.mjs`, `x-einsatz.mjs`, `solo.mjs chromium base`, Probelauf `git merge-tree HEAD sperrzone-2`.
15. `core/patch.js`: `LAYER.gain` bis 8 (+18 dB). Tore: alle Prüfungen unter `unit/`, `k1-hash.mjs nachher`.

**Nicht ändern**
- `os/kit.js` (`importFiles`): Das frühe `cancel` zeigt sich nur unter dem Testtreiber in Firefox.
- Ersetzen einer Schleife, während `klangLater` an ihr rechnet (ließe sich nur außerhalb der erlaubten Stellen in `shooter.js` lösen).

**In die Kür verschoben**
- Quelle `osc` mit eigenem Regler „Dauer“, Quelle `modal` mit einstellbarer Dauer des Anschlags, Wiederholungen mit einem Pegel je Einsatz, Unicode-Feld für Namen im ZIP.

## 15 · Nach Phase 3: was gilt, was offen bleibt

Paket Z hat alle 15 Punkte aus Abschnitt 14 und alle neun Befunde einer unabhängigen Durchsicht (`out/r/BEFUNDE.md`) erledigt; jeder Befund ist mit einer Prüfung festgehalten (`unit/z-mutate.test.mjs`, `z-befunde.mjs`, `z-nahtstellen.mjs`). Der Bericht mit allen Zahlen liegt unter `.claude/sfx-tests/out/z/BERICHT.md`. Der Prüfordner ist von Git ignoriert – Prüfungen und Berichte gibt es nur auf diesem Rechner.

**Schlussdurchsicht der Hauptsitzung (30.11.2026, alles stumm)**
- Node: 94 Prüfungen unter `unit/` bestanden.
- Bestandsschutz Sperrzone: `k1-hash.mjs nachher` – 114 Rezepte, 334 Felder gleich wie vor dem Umbau; `k1-klang.mjs` 34; `solo.mjs chromium base` 3; `git merge-tree HEAD sperrzone-2` ohne Konflikt.
- Chromium: `e-editor.mjs` 54, `b-bibliothek.mjs` 73, `x-einsatz.mjs` 26, `x-ausgabe.mjs` 22, `z-befunde.mjs` 9, `z-nahtstellen.mjs` 14, `t-apps.mjs` 100 (ohne Argument aufrufen – ein Argument gilt dort als App-Kennung).
- Abnahme `z-abnahme.mjs` (frisches Profil: Store → laden → öffnen, Regler und Widerrufen, alle 70 Werksklänge, 13 Sammlungen, die ganze Kette mit Sperrzone, WAV/ZIP/fableOS, Hörprobe-Bericht, offline): Chromium, Firefox und WebKit je 20 von 20.
- Die übrigen Prüfungen in Firefox und WebKit hat nur Paket Z gefahren (Liste im Bericht, Abschnitt 6).

**Gegenüber Abschnitt 7.6 neu oder anders**
- `state.js`: `S.setPath(path)`; `S.set`/`S.update` kennen `quiet` (ändert den Klang nicht, spielt nicht) und `merge` (ein Eintrag im Verlauf); „geändert“ ist der Vergleich mit dem gesicherten Stand.
- `sfx.js`: `play`, `loop` und Auto fragen die sichtbare Ansicht (`api.play(force, why)`, `api.loop(on)`); `wake()` weckt Pegelanzeige und Abspielmarke; Hörweite 0 heißt „ohne Ort“.
- `ui.js`: `MAC`, `mkdirs`, `IC.more`, `fmt.fixed`, `onTheme`; `fitCanvas` entfällt. `sources.js`: `klangStem`, `STEM_MAX` (Dateiname höchstens 80 Zeichen samt `.klang.json`).
- `shooter.js`, Block `klang`: `meta()` liefert `offset`; das Wiedereinsetzen liest den Speicher nach dem Import. `core/patch.js`: `LAYER.gain` bis 8, `mutate` behandelt Hüllkurven aus Punkten eigens (`mutatePoints`).

**Offen**
1. **Niemand hat die Klänge gehört.** Alles ist gemessen (Pegel, Länge, Spektrum, Vergleich mit dem Original), nichts mit Ohren beurteilt. Zuerst durchhören: Tür, Schalldämpfer, Plasma, Tropfen, Feuerwerk, Verstärkung (Signale), Schalter/Taste, Schritt Sand, Herzschlag (gegen das Original). Weg: Klangschmiede → Bibliothek → Werksklänge → Hörprobe (Tasten G / N, Bericht als Markdown kopieren) – oder die Hörliste `http://localhost:8765/.claude/sfx-tests/out/w/hoerliste.html`.
2. **Echtes Safari ist ungeprüft.** Kopfloses WebKit spielt keinen Ton (AudioContext angehalten); auch die Zwischenablage ist dort nur über den Rückfall geprüft.
3. Leistung ist nur in Chromium bewertet (60 Bilder je Sekunde beim Ziehen, Werksklang im Median 19 ms bis zum Ergebnis).
4. System, nicht geändert: Nach einem Offline-Neuladen kann `wm.open` ein Fenster verspätet öffnen (`os/wm.js`, um Zeile 79).
5. Ersetzen einer Schleife, während `klangLater` an ihr rechnet (nur außerhalb der erlaubten Stellen in `shooter.js` lösbar).
6. Zwilling `zustand.herz` weicht als einziger hörbar ab (braucht eine Quelle `osc` mit eigener Dauer – Kür).
7. Kür aus Abschnitt 12 und die nach Abschnitt 14 verschobenen Punkte sind nicht gebaut.

**Vor dem Zusammenführen mit `sperrzone-2`**
- Der Zweig lässt sich ohne Konflikt einbinden. Danach erneut fahren: `solo.mjs chromium base`, `k1-klang.mjs`, `x-einsatz.mjs`, `z-abnahme.mjs`.
- Ändert Sperrzone 2.0 Rezepte, dann stimmen die Prüfsummen aus `out/k1/vorher.json` nicht mehr (neu aufnehmen: `k1-hash.mjs vorher` vor, `nachher` nach einer Änderung am Rechenkern) und die 35 Zwillinge in `sfx/presets.js` können vom neuen Original abweichen (`w-zwillinge.mjs` zeigt, welche).

**Veröffentlichen**
- Ein Push auf `main` veröffentlicht die Seite über GitHub Pages, samt diesem Plan unter `/plan/klangschmiede.md`. Bis dahin liegt alles nur lokal.
