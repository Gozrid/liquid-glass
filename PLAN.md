# Plan: Sperrzone 2.0 – Klang, Bild und Spielgefühl

Stand: 23.11.2026 · Basis: Branch `sperrzone`, Commit `a0c572f` · Datei: `assets/js/os/store/apps/shooter.js` (5.963 Zeilen)

Dieser Plan ist so geschrieben, dass ihn ein anderes Modell ohne Vorwissen umsetzen kann. Zeilenangaben gelten für `a0c572f` und verschieben sich mit jeder Änderung: immer zusätzlich nach dem genannten Namen suchen.

## Stand

Nach jedem Schritt hier abhaken und den letzten fertigen Schritt eintragen.

- [x] Phase 0 · Vorbereitung (0.1–0.5)
- [x] Phase 1 · Klang-Fundament (1.1–1.8) – auf `sz2-klang`, Commits `0ea6f0d` bis `d39ee8a`
- [x] Phase 2 · Waffen und Taktilität (2.1–2.8) – auf `sz2-klang`, Commits `8869eb7` bis `0bb36fe`; Firefox-Läufe werden zu Beginn von Phase 7 nachgeholt
- [x] Phase 3 · Bild-Fundament (3.1–3.6) – auf `sz2-bild`, Commits `92ddc85` bis `0b559cd`
- [x] Phase 4 · Oberflächen und Licht (4.1–4.7) – auf `sz2-bild`, Commits `b5bcd53` bis `2761e80`
- [x] Phase 5 · Effekte (5.1–5.7) – auf `sz2-bild`, Commits `d533b20` bis `61ce96f`; Abschlussläufe (Firefox, WebKit, Mehrspieler, Dauerlauf, Bildzeit mit Explosionen) erfolgen nach der Zusammenführung
- [x] Phase 6 · Figuren und Waffen (6.1–6.6) – auf `sperrzone-2`, Commits `bcad91a` bis `e68a581`; Bericht `out/phase6/BERICHT.md`, Galerie `out/phase6/galerie/`
- [x] Phase 7 · Atmosphäre (7.1–7.6, dazu 7.7 Klänge für das Spaß-Paket) – auf `sz2-klang`, Commits `e4adc49` bis `791ed36`; Abschlussläufe erfolgen nach der Zusammenführung
- [x] Zusammenführung der drei Stränge nach `sperrzone-2` mit voller Prüfung – Commits `c96b55c`, `11c4f5b`, `6aaee28`, `e2a93e4`, `3bd5877`; Bericht `out/zusammen/BERICHT.md` in der Arbeitskopie `sz2`
- [ ] Phase 8 · Spaß-Paket (8.1–8.5) – Spiellogik und Klänge fertig und zusammengeführt; offen: sichtbare Rauchsäule des Luftschlags, Bots rutschen, Fadenkreuz beim Rutschen, `soak` in `gg`/`ffa`/`dom` (läuft auf `sz2-fest`), Rutsch-Haltung (in Phase 6)
- [ ] Offene Befunde aus der Zusammenführung (Bus-Regler, Mehrspieler in Firefox, Wackler, „steckt im Quader") – **nicht fortsetzen (Entscheidung des Nutzers vom 24.11.)**; der Agent wurde nach 24 Minuten angehalten. In `fest` liegt eine ungeprüfte, nicht committete Behebung des Regler-Fehlers (`easeTo` in `createSound`, 24 Zeilen). Nur auf ausdrücklichen Wunsch wieder aufnehmen.
- [ ] Phase 9 · Abschluss – umgesetzt auf `sperrzone-2`, Commits `85ec8f9` bis `349c974`, Bericht `out/abschluss/BERICHT.md`. **Offen, deshalb kein Haken:** die drei Hörproben des Nutzers (Anleitung im Bericht). Die Messung im echten Safari ist am 25.11., 03:04 Uhr nachgeholt.

Letzter fertiger Schritt: Phase 9 ohne Hörproben (`349c974` auf `sperrzone-2`, `shooter.js` 10.277 Zeilen, Store-Version 2.0). Dieser Stand ist **nicht** auf `main`; dort liegt weiter `3bd5877` mit Version 1.0.
**Veröffentlicht:** Der Stand `3bd5877` ist seit 24.11., 22:20 Uhr auf `main` (Merge-Commit `fb2bbc4`, auf Wunsch des Nutzers direkt gepusht). Die Store-Version steht weiter auf 1.0: installierte Fassungen bekommen kein Update angeboten, bis Phase 9 die Version hebt.
**Pause beendet:** Am 25.11., 00:11 Uhr kam das Zeichen des Nutzers („continue"). Ein neuer Opus-Agent übernimmt Phase 6 ab Schritt 6.2 in der Arbeitskopie `sz2` (prüft zuerst 6.1 in Firefox, WebKit und allen Stufen nach). Die Befunde in `fest` bleiben liegen.
Offene Hörproben: Hörprobe 1 (Phase 1), Hörprobe 2 (Phase 2) und Hörprobe 3 (Phase 7) – beim Nutzer angefragt am 24.11. und 25.11. Fester Stand zum Hören: Arbeitskopie `hoer` (losgelöst, seit 25.11. auf dem Endstand `349c974`), `http://localhost:8780/os.html?dev=shooter`, Einstellungen → Ton → Hörprobe. Eine gemeinsame Anleitung für alle drei steht in `out/abschluss/BERICHT.md` der Arbeitskopie `sz2` („Anleitung für die Hörproben des Nutzers").

Umsetzung seit 24.11.2026 durch Opus-Agenten in eigenen Arbeitskopien unter `.claude/worktrees/`; die Hauptsitzung prüft nur und pflegt diesen Abschnitt.

| Arbeitskopie | Branch | Port | Inhalt |
| --- | --- | --- | --- |
| `sz2` | `sperrzone-2` | 8771 | Phase 0, später Zusammenführung, Phasen 6, 8, 9 |
| `klang` | `sz2-klang` | 8772 | Phasen 1, 2, 7 |
| `bild` | `sz2-bild` | 8773 | Phasen 3, 4, 5 |
| `spass` | `sz2-spass` | 8774 | Phase 8 (Spiellogik, vorgezogen; Klänge und Feinschliff nach der Zusammenführung) |
| `fest` | `sz2-fest` | 8775 | offene Befunde aus der Zusammenführung, Rest von Phase 8 (ab `3bd5877`) |
| `hoer` | losgelöst auf `349c974` (Endstand) | 8780 | unveränderter Stand für die Hörproben des Nutzers |

Jede Arbeitskopie hat ihren eigenen Prüfordner `.claude/sperrzone-tests/`. Berichte der Phasen liegen dort unter `out/phaseN/BERICHT.md`.

## Ziel

- Klang, den man spürt: jede Handlung hat ein Geräusch mit Gewicht, Raum und Mechanik.
- Ein Bild mit HDR, Glühen, echten Oberflächen, weichen Schatten und kräftigen Effekten.
- Mehr Spaß: besseres Waffengefühl, eine reaktive Welt, ein neuer Modus, eine neue Abschussserie.

## Entscheidungen (23.11.2026)

1. **Alles bleibt im Code erzeugt.** Keine Tondateien, keine Bilddateien, keine KI-Samples.
2. **Spaß-Paket:** Rutschen, explosive Fässer, Modus „Waffenmeister", Abschussserie „Luftschlag". Alles Weitere steht unter „Kür" und gehört nicht zum Umfang.
3. **Blut:** dezent, mit Schalter in den Einstellungen.
4. **Eingriff in `core/audio.js` ist freigegeben**, falls die Messung in Schritt 1.7 zeigt, dass der systemweite Kompressor die Schüsse plattdrückt.
5. **Ein Modell setzt alles um.** Deshalb stehen Schnittstellen, Zahlen und Prüftore in diesem Plan.

## Arbeitsregeln

1. **Branch:** `sperrzone-2`, abgezweigt von `sperrzone`. Ein Commit je Schritt, Nachricht im Stil des Projekts (deutsch, beschreibend). Nicht pushen und nicht nach `main` zusammenführen, solange der Nutzer es nicht sagt. `PLAN.md` nicht committen: ein Push auf `main` veröffentlicht die Seite.
2. **Eine Datei:** Alles bleibt in `shooter.js`. Der Store lädt und speichert je App genau ein Modul. Kommentare deutsch, Stil und Namen wie im Bestand, keine Abhängigkeiten, kein Build. Die Inhaltsübersicht am Dateianfang mitführen.
3. **Vor jedem Schritt** die unter „Lesen" genannten Stellen ganz lesen. Nichts aus der Erinnerung ändern.
4. **Nach jedem Schritt** den Schnelllauf ausführen: `node solo.mjs chromium` in `.claude/sperrzone-tests/` plus die neuen Prüfungen der Phase. Am Phasenende zusätzlich Firefox, `mp.mjs` und `soak.mjs` (Aufrufe stehen in den Kopfzeilen der Dateien und in `LIESMICH.md` dort).
5. **Spiellogik bleibt in den Phasen 1 bis 7 unberührt**, außer an den Stellen, die der Plan ausdrücklich nennt („Berührungspunkte").
6. **Tore werden nicht still gesenkt.** Wird ein Tor nicht erreicht: Messwert unter „Abweichungen" eintragen und den Nutzer fragen.
7. **Hören kann nur der Mensch.** Nie behaupten, etwas klinge gut. Geprüft werden Zahlen und Spektrogramme. An den markierten Stellen den Nutzer um eine Hörprobe bitten und sie unter „Stand" als offen eintragen. Eine offene Hörprobe hält die nächste Phase nicht auf, Phase 9 aber schon.
8. **Parallele Agenten** liefern Fragmente (Funktionen, Tabellen) in eigenen Dateien im Scratchpad, mit der im Plan festgelegten Signatur. Eingefügt wird nur in der Hauptsitzung.
9. **Server für Prüfungen:** `python3 -m http.server 8765 --bind 127.0.0.1 --directory <Projektordner>` als Hintergrundaufgabe, genau in dieser Form.

## Ausgangslage

| Bereich | Befund | Stelle |
| --- | --- | --- |
| Klang | 16 Geräusche, jedes live aus 1–4 Rauschstößen und Schwingern gebaut. Kein Hall, keine Varianten, keine Umgebung, keine Musik. | `createSound`, Zeile 1835 |
| Klang | Ferne Schüsse werden hart gekappt (höchstens 3 je 100 ms). | Zeile 1896 |
| Klang | Alles läuft durch den systemweiten Kompressor (−14 dB, 6:1). | `assets/js/core/audio.js` |
| Bild | Es wird direkt auf die Fläche gezeichnet. Die Tonwertkurve steckt in `shade()` und im Himmel, also gibt es kein HDR, kein Glühen, keine Nachbearbeitung. | Zeilen 381, 487 |
| Bild | Texturen sind 256² und nur Farbe (Alpha = Glanzstärke), ohne Normalen. | Zeile 128, Malfunktionen ab 157 |
| Bild | Umgebungsverdeckung ist ein Höhenverlauf. Eine Schattenkarte mit 4 Abtastungen. Acht Punktlichter ohne Schatten. | Zeilen 420, 371, 356 |
| Bild | Figuren und Waffen sind glatte Quader. Effekte sind höchstens 1.600 einfache Vierecke ohne weiche Kanten. Die eigene Figur wirft keinen Schatten. | Zeilen 2174, 1999, 3228 |
| Bild | Trefferrahmen und Zielfernrohr sind DOM-Auflagen. | Zeilen 5644, 5099 |
| Gefühl | Rückstoß ist reines Ausdämpfen, Wackeln eine Sinuskurve. | Zeilen 2677, 3184 |
| Gefühl | Beim Nachladen kippt nur die Waffe. Keine Hülsen, kein bewegter Verschluss. | Zeile 2229 |
| Bots | Bots hören Schüsse im Umkreis von 36 m, aber keine Schritte. | Zeilen 2832–2837 |
| Netz | Nachrichten sind JSON. Die Zustandsbits sind eine gewöhnliche Zahl (Bits 1–128 belegt, weitere sind frei). Es gibt keine Protokollversion. | `bits()` Zeile 3001, `remoteCfg` Zeile 5260 |

---

## Verträge

Diese Schnittstellen entstehen in den Phasen 0, 1 und 3. Alle späteren Phasen bauen darauf.

### V1 · Rechenkern der Klangschmiede

Neuer Abschnitt „8a · Klangschmiede: Rechenkern". Reines JS auf `Float32Array`, mono, feste Abtastrate **48.000 Hz** (der Browser rechnet beim Abspielen um). Kein `AudioContext` nötig, also läuft das Berechnen schon vor der ersten Nutzergeste.

Alle Funktionen arbeiten an Ort und Stelle und geben das Feld zurück. Zeiten in Sekunden.

```js
const K = forge();                    // SR = 48000
K.rng(seed)                           // → () => 0…1, gleiche Formel wie noiseSet (Zeile 136)
K.buf(sec)                            // → Float32Array
K.noise(a, rnd, color)                // füllt: 'white' | 'pink' | 'brown'
K.sine(a, { f, f2, at, dur, gain, phase })        // addiert, Frequenz gleitet exponentiell von f nach f2
K.tone(a, { type, f, f2, at, dur, gain, attack }) // addiert Sinus/Dreieck/Rechteck mit Hüllkurve wie das alte osc()
K.burst(a, rnd, { type, f, f2, q, at, dur, gain, attack, rate }) // addiert gefilterten Rauschstoß wie das alte burst()
K.env(a, [[t, pegel], …])             // multipliziert, exponentiell zwischen den Punkten
K.decay(a, { at, attack, tau })       // multipliziert mit exp(−t/tau)
K.friedlander(a, { at, T, b, gain })  // addiert p(t) = gain·(1 − t/T)·exp(−b·t/T) für 0 ≤ t ≤ 4T
K.click(a, rnd, { at, dur, gain })    // addiert differenzierten Rauschstoß
K.lp(a, { f, f2, q }) · K.hp(…) · K.bp(…)   // Biquad nach RBJ, Eckfrequenz gleitet über die Feldlänge
K.drive(a, k)                         // a = tanh(a·k) / tanh(k)
K.modal(a, { at, modes: [[f, tau, gain], …] })   // addiert abklingende Sinustöne
K.pluck(a, rnd, { at, f, tau, bright })          // Karplus-Strong
K.comb(a, { delay, fb, damp })
K.mix(ziel, quelle, { at, gain })
K.fade(a, { inT, outT })
K.norm(a, peak) · K.peak(a) · K.rms(a)
```

### V2 · Rezept-Register

Neuer Abschnitt „8b · Klangschmiede: Rezepte".

```js
KLANG['schuss.rifle.ich'] = {
  n: 4,            // Varianten
  bus: 'waffe',    // waffe | welt | foley | ui | amb | musik
  gain: 0,         // dB vor dem Bus
  prio: 9,         // 0…9, höher gewinnt beim Stimmenklau
  cap: 3,          // gleichzeitige Stimmen dieses Rezepts
  reach: 0,        // Hörweite in m; 0 = nicht ortsgebunden
  send: 0.5,       // Anteil in den Hall
  loop: false,
  make(K, rnd, v)  // → Float32Array oder { ch: [links, rechts] }
};
```

Jede Variante bekommt die Saat `hash(name) + v`. Gleiche Saat ergibt gleiche Samples.

### V3 · Mischpult

Neuer Abschnitt „8c · Mischpult". `createSound(getPrefs)` behält alle heutigen Methoden mit denselben Signaturen. Neu:

```js
S.play(name, { x, y, z, gain, rate, when, own })  // ohne x/y/z: nicht ortsgebunden
S.setWorld(phys, world)   // nach createPhysics in createMatch aufrufen
S.listen(L, dt)           // einmal je Bild am Ende von M.aim
S.bake(onProgress)        // berechnet in Scheiben
S.voices()                // Zahl klingender Stimmen
S.state({ hp, boom })     // Zustände: wenig Leben, nahe Explosion (ab Phase 7)
```

Signalweg je Stimme: `BufferSource → Tiefpass → Gain → StereoPanner → Bus`, dazu `Gain → Hall-Eingang`.

Busse und Startpegel:

| Bus | Pegel | Inhalt |
| --- | --- | --- |
| `waffe` | 0 dB | eigene Waffe |
| `welt` | −3 dB | alles Ortsgebundene |
| `foley` | −8 dB | eigene Bewegung, Ausrüstung |
| `ui` | −10 dB | Oberfläche, Treffer-Bestätigung |
| `amb` | −18 dB | Umgebung |
| `musik` | −14 dB | Musik und Motive |

Alle Busse münden in die Summe (`prefs.volume`), dann in den Begrenzer (`DynamicsCompressor`: Schwelle −4 dB, Knie 2, Verhältnis 20, Anstieg 2 ms, Abfall 90 ms), dann nach `audio().out`.

Die Sperre `ok()` bleibt: kein Ton, solange `sfx.enabled` aus ist, `audioReady()` falsch ist oder die Lautstärke null ist.

### V4 · Bild: Durchgänge und Zwischenbilder

| Nr. | Durchgang | Ziel | Bemerkung |
| --- | --- | --- | --- |
| 1 | Schatten | Schattenkarte | wie heute, zusätzlich die eigene Figur |
| 2 | Szene | `fboSzene` (RGBA16F + Tiefe, 4-fach abgetastet auf „Hoch") | Welt, Figuren, Himmel mit `depthRange(0.1, 1)`; Waffe in der Hand mit `depthRange(0, 0.1)` und eigener Projektion |
| 3 | Auflösen | `texFarbe`, `texTiefe` | `blitFramebuffer` für Farbe und Tiefe |
| 4 | Durchsichtiges | `fboFx` (nur `texFarbe`, keine Tiefe) | Tiefentest und weiche Kanten im Shader gegen `texTiefe` |
| 5 | SSAO | halbe Auflösung, R8 | aus `texTiefe` |
| 6 | Glühen | 5 Stufen ab halber Auflösung, RGBA16F | Schwelle 1,0, weiches Knie 0,5 |
| 7 | Sonnenstrahlen | Viertelauflösung | nur wenn die Sonne vor der Kamera steht |
| 8 | Belichtung | 64×64 mit Mip-Kette, dann 1×1 im Wechsel | keine Rücklesung auf die CPU |
| 9 | Schluss | Bildfläche (bei FXAA erst RGBA8, dann Bildfläche) | Verzerrung, Glühen, Strahlen, SSAO, Belichtung, ACES, Farbstimmung, Bildwirkungen, Vignette, Korn, Rasterung |

Tiefe linear machen (nah 0,07, fern 500 wie in Zeile 709):

```glsl
float linZ(float d) { float z = (d - .1) / .9 * 2. - 1.; return 2. * .07 * 500. / (500.07 - z * 499.93); }
```

Pixel mit `d < 0.1` gehören zur Waffe in der Hand, Pixel mit `d == 1.0` zum Himmel. SSAO und Sonnenstrahlen lassen beide aus.

Erweiterung der Bild-Daten, die `M.frame` liefert:

```js
f.instShadowCount   // ≥ instCount: Quader nur für die Schattenkarte (eigene Figur)
f.post = { hurt, lowHp, chroma, flash, scope, ripples: [[sx, sy, r, k], …], dt }
```

Qualitätsstufen:

| Merkmal | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Auflösung | 0,6 | 0,8 | 1,0 |
| Kantenglättung | FXAA | FXAA | 4-fach abgetastet |
| Glühen | 3 Stufen | 5 Stufen | 5 Stufen |
| SSAO | aus | 6 Proben | 10 Proben |
| Schatten-Abtastungen | 4 | 9 | 16 |
| Sonnenstrahlen | aus | an | an |
| Detail-Texturen | 256² | 256² | 512² |
| Partikel-Obergrenze | 60 % | 100 % | 100 % |
| Schwebstaub | aus | an | an |

„Auto" beginnt auf „Mittel" mit voller Auflösung. Es senkt zuerst die Auflösung bis 0,7, schaltet dann SSAO und Sonnenstrahlen ab und senkt erst danach weiter.

### V5 · Prüfhaken

`stage._sz` (Zeile 5919) bekommt:

```js
_sz.probe = { cam(pose | null), freeze(on) }             // feste Kamera [x, y, z, yaw, pitch, fov]; Partie im Aufwärmen halten
_sz.klang = { names(), data(name, v), bakeMs, voices(), play(name, o) }
_sz.bild  = { tier(name), ldr(on), stats() }             // stats: { tier, hdr, msaa, drawMs }
```

Neue Prüfdateien in `.claude/sperrzone-tests/`: `klang.mjs`, `bild.mjs`, `spass.mjs`. Sie nutzen `lib.mjs` wie die vorhandenen.

---

## Phase 0 · Vorbereitung

**Lesen:** `LIESMICH.md` und `lib.mjs` im Prüfordner, Kopf von `solo.mjs`, die Projekt-Notiz „Local browser testing".

| Schritt | Inhalt |
| --- | --- |
| 0.1 | Branch `sperrzone-2` anlegen. Alle vorhandenen Prüfläufe einmal unverändert ausführen und das Ergebnis unter „Abweichungen" notieren. Was hier schon scheitert, ist kein Fehler der Umsetzung. |
| 0.2 | `_sz.probe` einbauen. `cam(pose)` setzt `M.fixedCam`; `M.aim` nimmt sie, wenn gesetzt, und `M.frame` zeichnet dann keine Waffe. `freeze(true)` setzt `M.warm = 999`. |
| 0.3 | `bild.mjs`: zwölf Kamerapunkte, sechs je Karte: Überblick vom Einstieg, Innenraum, enge Gasse, lange Sichtlinie, Lampe an der Schattengrenze, Blick zur Sonne. Je Punkt ein Bildschirmfoto und die mittlere Helligkeit (Helfer `pixels` aus `solo.mjs`). Ablage unter `out/vorher/`. |
| 0.4 | `klang.mjs`: Aufnahmehelfer, der in der Seite für eine Dauer am gemeinsamen Ausgang (`audio().out`) mitschneidet (`ScriptProcessor`), WAV schreibt und ein Spektrogramm auf eine Zeichenfläche malt und als PNG sichert. Damit alle 16 heutigen Geräusche einzeln auslösen und sichern. |
| 0.5 | Bildzeiten im sichtbaren Fenster messen: Chromium und Firefox, 1440×900, „Hoch" und „Mittel", Gefecht mit zwölf Bots, 30 s. Mittelwert und 95-%-Wert notieren. |

**Tor:** Galerie, Helligkeitswerte, 16 WAV-Dateien mit Spektrogramm und Bildzeiten liegen unter `out/vorher/`.

---

## Phase 1 · Klang-Fundament

**Lesen:** Abschnitt 8 ganz (Zeilen 1822–1993), `assets/js/core/audio.js` ganz, alle Aufrufer von `S.` (suchen nach `S\.[a-z]+\(`), `createPhysics` (Zeile 1444), `M.aim` (Zeile 3181), `startMatch` (Zeile 5281).

**Berührungspunkte:** `createMatch` ruft nach `createPhysics` einmal `hooks.snd.setWorld?.(phys, world)`. `M.aim` ruft am Ende `S.listen(L, dt)`. Sonst keine Änderung außerhalb von Abschnitt 8 und der App.

| Schritt | Inhalt |
| --- | --- |
| 1.1 | Rechenkern nach V1. Selbsttest in `klang.mjs`: Sinus 1 kHz hat Spitze 1 und RMS 0,707; Tiefpass 1 kHz dämpft 8 kHz um mehr als 30 dB; gleiche Saat ergibt gleiche Samples. |
| 1.2 | Register nach V2. Die 16 alten Geräusche werden mit `K.burst` und `K.tone` und **denselben Zahlen** als Rezepte nachgebaut, je 3 Varianten über die Saat. |
| 1.3 | Mischpult nach V3 mit Bussen, Begrenzer und Stimmen-Pool. Alle `S.*`-Methoden rufen `S.play`. Die alten Funktionen `chain`, `burst`, `osc`, `place` und die Kappung in Zeile 1896 entfallen. |
| 1.4 | Entfernungsmodell (Tabelle unten). |
| 1.5 | Raumantworten, Zonen-Erkennung, Hall-Anteile (Tabellen unten). |
| 1.6 | Berechnen in Scheiben und Fortschritt im Ladebild. |
| 1.7 | Kompressor-Messung und gegebenenfalls der eigene Ausgang. |
| 1.8 | Hörprobe-Seite: Einstellungen → Ton → „Hörprobe". Liste aller Rezepte aus dem Register, je Variante ein Knopf, Schalter für Raum und Entfernung (5, 30, 80 m). |

### Stimmen-Pool

Höchstens 28 Stimmen. Ist der Pool voll oder die Obergrenze `cap` eines Rezepts erreicht, weicht zuerst die Stimme mit der niedrigsten Priorität, bei Gleichstand die leiseste, dann die älteste. Ein eigener Schuss wird nie verdrängt. Jede Stimme trennt bei `onended` alle Knoten.

### Entfernungsmodell

Für ortsgebundene Stimmen, `d` = Abstand zum Hörer, `reach` aus dem Rezept (Schuss 110, Explosion 140, Einschlag 26, Schritt 18, Granaten-Aufprall 30 wie heute):

| Größe | Formel |
| --- | --- |
| Hörbar | nur wenn `d ≤ reach` |
| Pegel | `(1 − 0,4·d/reach) / (1 + (d / (0,16·reach))²)` (wie heute) |
| Tiefpass | `fc = max(700, 18000·exp(−d / (0,35·reach)))` Hz |
| Laufzeit | `min(d / 343, 0,35)` s als Startverzögerung |
| Verdeckung | kein freier Weg (`phys.los` vom Auge des Hörers zur Quelle): `fc · 0,25` (mindestens 500 Hz) und −6 dB |
| Von hinten | `k` = Anteil hinter dem Hörer (0…1): −1,5 dB·k und `fc · (1 − 0,3·k)` |
| Stereo | Seitenanteil · 0,85 (wie heute) |

### Raumantworten

Vier `ConvolverNode` mit erzeugter Stereo-Antwort, linker und rechter Kanal aus verschiedenen Saaten. Grundlage ist dünnes Impulsrauschen (zufällige ±1-Impulse mit der angegebenen Dichte), mal Abklingkurve mit `tau = RT60 / 6,91`.

| Name | Länge | Dichte | RT60 | Filter | Frühe Echos (ms / dB) | Rückweg |
| --- | --- | --- | --- | --- | --- | --- |
| `hof` | 1,6 s | 1500/s fallend auf 300/s | 1,3 s | Bandpass 250–3000 Hz | 47/−8, 83/−11, 131/−13, 197/−16, 263/−19 (je Tiefpass 2,5 kHz, links und rechts ±4 ms versetzt) | −10 dB |
| `halle` | 1,0 s | 3000/s | 0,9 s | Tiefpass gleitend 9000 → 2200 Hz | 9/−4, 14/−6, 22/−7, 31/−9, 43/−11 | −7 dB |
| `gasse` | 0,7 s | 2000/s | 0,55 s | Bandpass 400–5000 Hz | Flatterecho: Kammfilter 17 ms links, 21 ms rechts, Rückkopplung 0,55 | −9 dB |
| `raum` | 0,35 s | 4000/s | 0,28 s | Tiefpass gleitend 6000 → 3000 Hz | 4/−3, 7/−5, 11/−7 | −8 dB |

Zonen-Erkennung `zoneAt(x, y, z)`:

1. Strahl nach oben: `phys.raycast(x, y + 1.7, z, 0, 1, 0, 14)`. Ein Treffer heißt überdacht.
2. Acht waagerechte Strahlen in Augenhöhe, Länge 30. `w` = mittlere Entfernung (kein Treffer zählt als 30).
3. Überdacht und `w < 5`: `raum`. Überdacht sonst: `halle`. Offen und `w < 7`: `gasse`. Sonst `hof`.

Korrektur vom 24.11.: `w` ist der **Median** der acht Strahlen, nicht der Mittelwert. Mit dem Mittelwert wird eine Gasse als Hof erkannt, weil die zwei Strahlen längs der Gasse das Mittel hochziehen (Messung in Phase 1: 19,1 m in der Gasse des Frachthofs). Umzustellen in Phase 2.

Zweite Korrektur vom 24.11.: Der Median löst es auch nicht (Frachthof-Gasse bleibt „hof", Oase-Gasse kippt mit 7,1 m auf „hof"). Neue Regel für offene Orte, umzusetzen zu Beginn von Phase 7: Die acht Strahlen bilden vier gegenüberliegende Paare; die **Breite** eines Paars ist die Summe seiner zwei Entfernungen. Ist die kleinste Breite unter 8 m, gilt `gasse`, sonst `hof`. Für überdachte Orte bleibt es beim Median (`raum` unter 5 m, sonst `halle`).

Die Zone des Hörers wird alle 0,25 s neu bestimmt und über 0,3 s überblendet. Die Zone einer Quelle wird beim Start der Stimme bestimmt.

Hall-Anteil: Die Stimme sendet in den Hall der Quellen-Zone. Liegt der Hörer in einer anderen Zone, geht die Hälfte zusätzlich in dessen Hall. Anteile: eigener Schuss 0,5; fremder Schuss `0,4 + 0,5·d/reach`; Einschlag 0,3; Schritt 0,15; Explosion 0,9; Oberfläche 0.

### Berechnen in Scheiben

`S.bake` läuft ab App-Start, höchstens 8 ms je Scheibe, dann weiter per `setTimeout(0)`. Reihenfolge: Oberfläche, eigene Waffe der Ausrüstung, Rest. Wird ein Rezept verlangt, das noch fehlt, wird diese eine Variante sofort berechnet. Umgebungsschleifen und Musik (Phase 7) werden erst beim Laden der Karte berechnet.

### Kompressor-Messung (Schritt 1.7)

`schuss.rifle.ich` einmal abspielen und an zwei Stellen mitschneiden: an der Spiel-Summe und hinter dem System-Kompressor (`audio().analyser`). Je Stelle Spitze und RMS über 50 ms.

Sinkt die Spitze um mehr als 4 dB oder das Verhältnis Spitze zu RMS um mehr als 3 dB, dann in `core/audio.js`:

- neuer `GainNode direct`, verbunden mit `analyserNode` (also hinter dem Kompressor),
- `direct.gain` folgt in `setVolume` demselben Wert wie `master.gain`,
- `audio()` liefert zusätzlich `direct`.

Das Spiel hängt seine Summe dann an `direct`. Alle anderen Apps bleiben an `out`.

### Prüftore für Klang (`klang.mjs`)

| Gilt für | Bedingung |
| --- | --- |
| alle Rezepte | kein NaN; Gleichanteil unter 0,003; Spitze zwischen 0,5 und 1,0; die letzten 5 ms unter −50 dBFS |
| Varianten | normierte Kreuzkorrelation zweier Varianten unter 0,9 |
| Berechnung | Summe unter 800 ms (ohne Umgebung und Musik); im Menü keine Scheibe über 10 ms |
| Mischpult | im 60-s-Gefecht nie mehr als 28 Stimmen; 3 s nach Verlassen der Partie 0 Stimmen; Spitze an der Summe unter 0,89; keine Konsolenfehler |

**Tor Phase 1:** alle Tore der Tabelle, Schnelllauf grün, Spektrogramme alt gegen neu je Geräusch nebeneinander unter `out/phase1/`. **Hörprobe 1** beim Nutzer anfragen: klingt alles mindestens so wie vorher, stimmen Raum und Entfernung?

---

## Phase 2 · Waffen und Taktilität

**Lesen:** `SHOT_SND` (Zeile 1825), `fire` (2532), `shotFx` (2595), `melee` (2605), `stepNades` (2647), `stepSoldier` (2672–2791), `fall` (2461), `emit` in der App (5448), `drawView` (2225), `M.aim` (3181).

**Berührungspunkte:**

- `createPhysics` bekommt `surface(x, y, z, r)`: Trefferart (`MAT_DEF[…].hit`) der höchsten Standfläche unter den Füßen, sonst `world.groundHit`. Aufbau wie `floorBelow` (Zeile 1487).
- `S.shot(kind, L, x, y, z, own, magK)`: `fire` übergibt `gun.mag / w.mag`.
- `S.step(L, x, y, z, own, loud, surf)`, `S.land(surf, stärke)`, `S.bounce(L, x, y, z, surf)`.
- `S.reload(part, kind)`; neue Stufe 2 in `stepSoldier`: der Verschluss-Klang kommt bei 90 % der Nachladezeit, die Munition wie bisher am Ende.
- `S.whiz(pan, kind)`; neu `S.ads(an)`, `S.jump()`, `S.mantle()`, `S.cloth()`, `S.bodyfall(L, x, y, z)`, `S.pickup()`, `S.knife(art)`.
- Hülsen: `fire` ruft für die eigene Figur `S.shell(surf, kind)`.

| Schritt | Inhalt |
| --- | --- |
| 2.1 | Schuss-Schichtmodell: 7 Arten × 3 Perspektiven × 4 Varianten, Überblendung nah/fern. |
| 2.2 | Mechanik (Vorderschaft, Kammerstängel), Ausklang, Magazin-Hinweis. |
| 2.3 | `phys.surface`, Hülsen, Schritte, Landung und Granaten-Aufprall je Untergrund. |
| 2.4 | Einschläge je Material, Querschläger, Überschallknall und Pfeifen. |
| 2.5 | Treffer, Kopfschuss, Abschuss, Schaden, Tonhöhen-Leiter. |
| 2.6 | Nachladen je Waffenklasse, leer, Wechsel, Anlegen, Foley, Messer, fallender Körper, Munition. |
| 2.7 | Explosion in Schichten, nah und fern. |
| 2.8 | Bildseite: Federn, Sichtfeld-Stoß, Wackeln, Landung. |

### Schuss: Zahlen je Art

| Art | Puls T | Knall | Körper f → f2 | Körper-Dauer | Körper-Drive | Rauschen Tiefpass | Rausch-Dauer (tau tief / hoch) | Mechanik bei | Sub |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `rifle` | 3,5 ms | 1,5 ms | 170 → 58 Hz | 90 ms | 2,5 | 7000 → 600 Hz | 180 ms (55 / 14 ms) | `bolt` 38 und 78 ms | 0,5 |
| `smg` | 2,5 ms | 1,0 ms | 230 → 90 Hz | 60 ms | 2,0 | 8000 → 900 Hz | 110 ms (35 / 10 ms) | `bolt` 28 und 58 ms | 0,3 |
| `shotgun` | 6,0 ms | 2,5 ms | 110 → 42 Hz | 160 ms | 3,5 | 4500 → 300 Hz | 380 ms (110 / 22 ms) | keine (eigener Klang `mech.pump` nach 0,28 s) | 0,9 |
| `dmr` | 4,5 ms | 1,8 ms | 150 → 52 Hz | 120 ms | 3,0 | 6000 → 450 Hz | 260 ms (75 / 16 ms) | `bolt` 45 und 95 ms | 0,7 |
| `sniper` | 5,5 ms | 2,0 ms | 95 → 38 Hz | 180 ms | 3,5 | 5000 → 350 Hz | 500 ms (140 / 20 ms) | keine (eigener Klang `mech.bolt` nach 0,35 s) | 1,0 |
| `lmg` | 4,2 ms | 1,6 ms | 135 → 50 Hz | 110 ms | 3,0 | 5500 → 500 Hz | 220 ms (65 / 15 ms) | `heavy` 40 und 85 ms | 0,7 |
| `pistol` | 2,2 ms | 1,0 ms | 250 → 95 Hz | 50 ms | 2,0 | 7500 → 1000 Hz | 100 ms (30 / 9 ms) | `slide` 22 und 48 ms | 0,2 |

Mechanik-Resonanzen als `[Hz, tau ms, Pegel]`:

- `bolt`: `[1850, 9, 1]`, `[3120, 6, 0.7]`, `[4780, 4, 0.5]`, `[640, 14, 0.6]`
- `heavy`: `[1320, 12, 1]`, `[2450, 8, 0.7]`, `[3900, 5, 0.4]`, `[420, 20, 0.8]`
- `slide`: `[2300, 7, 1]`, `[3650, 5, 0.6]`, `[5400, 3, 0.4]`, `[900, 10, 0.5]`

Je Variante streuen alle Frequenzen um ±4 %, alle Zeiten um ±8 %.

### Schuss: Aufbau (Muster für alle Rezepte)

```js
function makeShot(K, rnd, P, persp) {
  const a = K.buf(P.noiseDur + 0.06 + (persp === 'fern' ? 0.35 : 0));
  if (persp !== 'fern') K.click(a, rnd, { at: 0, dur: P.crack, gain: 0.9 });
  K.friedlander(a, { at: 0, T: P.T, b: 1.2, gain: 1 });
  const body = K.buf(P.bodyDur);                                   // Körper getrennt sättigen
  K.sine(body, { f: P.f, f2: P.f2, dur: P.bodyDur, gain: 1 });
  K.decay(body, { attack: 0.001, tau: P.bodyDur / 3 }); K.drive(body, P.drive);
  K.mix(a, body, { gain: 0.9 });
  const lo = K.noise(K.buf(P.noiseDur), rnd, 'pink'), hi = K.noise(K.buf(P.noiseDur), rnd, 'white');
  K.lp(lo, { f: P.cut0 * 0.4, f2: P.cut1 }); K.decay(lo, { tau: P.tauLo });
  K.hp(hi, { f: 2500 }); K.lp(hi, { f: P.cut0, f2: P.cut0 * 0.5 }); K.decay(hi, { tau: P.tauHi });
  K.mix(a, lo, { gain: 0.8 }); K.mix(a, hi, { gain: 0.6 });
  if (persp === 'ich') {
    for (const t of P.mechAt) K.modal(a, { at: t, modes: scale(MECH[P.mech], 0.35) });
    K.sine(a, { f: 55, f2: 45, dur: 0.08, gain: P.sub });
  }
  if (persp === 'nah') echoes(a, [[rnd() * 0.008 + 0.011, -9], [rnd() * 0.014 + 0.023, -13]], 3000);
  if (persp === 'fern') { K.lp(a, { f: 1800, f2: P.cut1 * 0.5 }); K.hp(a, { f: 60 }); echoes(a, [[rnd() * 0.1 + 0.12, -8]], 900); }
  K.drive(a, 1.6); K.fade(a, { outT: 0.02 });
  return K.norm(a, 0.98);
}
```

Perspektiven:

- `ich`: alle Schichten, Bus `waffe`.
- `nah`: ohne Sub, Mechanik mal 0,4, Tiefpass 9 kHz, zwei frühe Echos.
- `fern`: ohne Knall und Mechanik, dumpf, ein Echo nach 120–220 ms.

Für fremde Schüsse spielen `nah` und `fern` zugleich: Pegel `nah = 1 − smoothstep(25, 60, d)`, `fern = smoothstep(25, 60, d)`.

**Ausklang:** Endet ein eigener Feuerstoß aus mindestens 3 Schüssen einer automatischen Waffe (kein Schuss für das 1,6-Fache des Schussabstands), spielt `ausklang.<art>`: 0,9 s Rauschen, Bandpass 500–2200 Hz, Anstieg 30 ms, tau 280 ms, Echos bei 140 und 260 ms, voll in den Hall.

**Magazin-Hinweis:** Bei `magK < 0.3` spielt zum eigenen Schuss zusätzlich `leer`, Pegel von −18 dB (bei 0,3) auf −8 dB (letzter Schuss), Abspielrate von 1,0 auf 1,25.

### Weitere Rezepte

Schreibweise der Resonanzen: `[Hz, tau ms, Pegel]`.

| Name | Var. | Dauer | Aufbau |
| --- | --- | --- | --- |
| `mech.pump` | 3 | 0,42 s | Zwei Schläge bei 0 und 0,17 s. Je Schlag: Schabe-Rauschen (Bandpass 1100 Hz, q 1,5, 60 ms), Resonanzen `[780, 18, 1]` `[1650, 10, .6]` `[2900, 6, .4]`, Sinus 190 → 120 Hz über 30 ms. |
| `mech.bolt` | 3 | 0,75 s | Vier Klicks bei 0, 0,16, 0,42, 0,55 s aus `heavy`; dazwischen (0,16–0,42 s) Schabe-Rauschen, Bandpass 2 kHz, −18 dB. |
| `huelse.stein` | 4 | 0,3 s | Drei Aufpraller bei 0, 90, 150 ms (Pegel 1, 0,5, 0,25): `[4200, 30, 1]` `[6100, 22, .7]` `[8700, 14, .4]` plus Klick. |
| `huelse.metall` | 4 | 0,35 s | Wie `stein`, dazu `[1900, 60, .5]`. |
| `huelse.holz` | 4 | 0,25 s | Wie `stein` mit halbem Pegel, dazu dumpfer Schlag (Bandpass 500 Hz, tau 15 ms). |
| `huelse.sand` | 3 | 0,08 s | Nur weiches Rauschen, Tiefpass 2 kHz, tau 20 ms. |
| `nachladen.raus` | 3 | 0,18 s | Klick (`bolt` mal 0,8), Schabe-Rauschen (Bandpass 1500 Hz, 80 ms abfallend), Sinus 300 → 180 Hz über 25 ms. |
| `nachladen.rein` | 3 | 0,2 s | Schabe-Rauschen 60 ms ansteigend, bei 70 ms `[950, 14, 1]` `[2100, 9, .7]` `[3400, 5, .4]` und Sinus 220 → 140 Hz über 35 ms. |
| `nachladen.verschluss` | 3 | 0,22 s | Zwei Klicks bei 0 und 85 ms aus `bolt`, der zweite lauter und mit Sinus 160 Hz. |
| `nachladen.patrone` | 3 | 0,14 s | Schabe-Rauschen 40 ms (Bandpass 2,2 kHz), bei 45 ms `[1200, 10, 1]` `[2600, 6, .5]`. |
| `leer` | 2 | 0,06 s | `[3300, 5, 1]` `[5200, 3, .5]` `[1400, 8, .4]` plus Klick. |
| `wechsel` | 3 | 0,3 s | Stoff-Rauschen (Bandpass 900 Hz, q 0,8, Anstieg 60 ms, Abfall 180 ms), leises Klappern `[2400, 8, .3]` bei 120 und 190 ms. |
| `anlegen` / `absetzen` | 2 | 0,16 s | Stoff-Rauschen, Bandpass 1400 → 700 Hz (umgekehrt beim Absetzen), −6 dB, kleiner Klick am Ende (am Anfang). |
| `schritt.stein` | 5 | 0,12 s | Rauschen Tiefpass 320 → 110 Hz, tau 28 ms; nach 8 ms Schleifen (Bandpass 2200 Hz, tau 12 ms, −14 dB). |
| `schritt.metall` | 5 | 0,3 s | Wie `stein`, dazu `[210, 90, 1]` `[480, 60, .6]` `[1130, 40, .35]` `[2650, 20, .2]`. |
| `schritt.holz` | 5 | 0,18 s | Wie `stein`, dazu `[160, 45, 1]` `[390, 30, .5]` und Klopfen (Bandpass 800 Hz, tau 10 ms). |
| `schritt.sand` | 5 | 0,2 s | Rauschen Bandpass 900 → 400 Hz, Anstieg 12 ms, tau 60 ms, zerhackt in 6 Körner von 4–9 ms. |
| `landung.<grund>` | 3 | doppelte Schrittlänge | Der Schritt des Untergrunds, dazu Sinus 90 → 45 Hz über 140 ms. |
| `einschlag.beton` | 4 | 0,2 s | Klick, Rauschen (Bandpass 1800 Hz, tau 18 ms), 5 Trümmerkörner (Bandpass 3–6 kHz, je 3 ms) zwischen 20 und 140 ms, −12 dB. |
| `einschlag.metall` | 4 | 0,25 s | Klick, Grundton `f` zufällig 1500–2600 Hz: `[f, 45, 1]` `[1.47f, 30, .6]` `[2.09f, 20, .4]` `[2.93f, 12, .25]`. |
| `einschlag.holz` | 4 | 0,15 s | `[420, 30, 1]` `[760, 18, .6]`, Knack-Rauschen (Bandpass 1200 Hz, tau 10 ms), Splitterkörner. |
| `einschlag.sand` | 4 | 0,15 s | Rauschen Tiefpass 1500 → 500 Hz, Anstieg 3 ms, tau 50 ms. |
| `einschlag.stoff` | 3 | 0,08 s | Rauschen Tiefpass 900 Hz, tau 25 ms. |
| `einschlag.koerper` | 4 | 0,12 s | Rauschen Tiefpass 500 Hz, tau 30 ms, Sinus 140 → 70 Hz über 60 ms. |
| `querschlaeger` | 4 | 0,4 s | Sinus von 1800–3200 Hz auf 900 Hz, Vibrato 35 Hz mit 6 % Hub, tau 120 ms, davor Metallklick. Bei Metall-Einschlägen mit 15 % Wahrscheinlichkeit. |
| `knall` | 3 | 0,02 s | N-Welle (+1 nach −1 über 0,25 ms), Hochpass 800 Hz, Rauschfahne tau 4 ms. Nur für `rifle`, `dmr`, `sniper`, `lmg`. |
| `pfeifen` | 3 | 0,11 s | Rauschen Bandpass von 3600/2800/2200 Hz auf 900 Hz, q 3, Anstieg 20 ms. Startet 20 ms nach dem Knall. |
| `treffer` | 2 | 0,05 s | `[2500, 9, 1]` `[3900, 6, .5]` plus Klick. Leiter: jeder weitere Treffer binnen 0,4 s hebt die Abspielrate um 6 %, höchstens fünfmal. |
| `kopfschuss` | 2 | 0,12 s | `[3600, 28, 1]` `[5450, 18, .6]` `[7900, 10, .35]` plus Klick. |
| `abschuss` | 2 | 0,22 s | Sinus 160 → 70 Hz über 90 ms mit Drive 2, dazu `[880, 60, .5]` `[1320, 80, .45]`. |
| `schaden` | 3 | 0,16 s | Rauschen Tiefpass 420 → 120 Hz, tau 45 ms, Sinus 120 → 60 Hz über 130 ms. |
| `explosion.nah` | 3 | 1,8 s | Klick 3 ms; Friedlander T 12 ms mit Drive 4; Sinus 70 → 28 Hz über 600 ms; Rauschen Tiefpass 2500 → 90 Hz, tau 350 ms; Sub 38 Hz über 400 ms; Trümmerregen aus Körnern (Bandpass 1,5–5 kHz, 4–10 ms) von 0,3 bis 1,4 s mit fallender Dichte. |
| `explosion.fern` | 3 | 2,4 s | Ohne Klick und Trümmer, Tiefpass 600 Hz, tau 700 ms, Echo nach 250 ms. Überblendung nah/fern zwischen 30 und 70 m. |
| `granate.splint` | 2 | 0,3 s | `[2400, 12, 1]` `[4100, 7, .5]`; nach 60 ms der Bügel: `[3100, 90, .8]` `[4650, 60, .4]`. |
| `granate.aufprall.<grund>` | 3 | 0,12 s | Sinus 220 → 140 Hz über 30 ms, `[1100, 14, .6]` `[1900, 9, .3]`, dazu der Schritt des Untergrunds mit halbem Pegel. |
| `messer.schwung` | 3 | 0,16 s | Rauschen Bandpass 1200 → 3200 Hz, q 1,2, Anstieg 40 ms. |
| `messer.treffer` | 3 | 0,15 s | `einschlag.koerper` plus Rauschen Tiefpass 2 kHz, tau 40 ms. |
| `messer.wand` | 3 | 0,2 s | `[2100, 40, 1]` `[3350, 25, .6]` `[5100, 14, .3]` plus Klick. |
| `koerper.fall` | 3 | 0,5 s | Schlag (Tiefpass 200 Hz, tau 60 ms), drei Klapper-Klicks (1,5–3 kHz) bei 40–120 ms mit −14 dB, Stoff-Rauschen. |
| `klappern` | 4 | 0,08 s | Zwei Klicks `[1700–2600, 6, 1]` mit −20 dB und Stoff-Rauschen. Bei jedem zweiten Sprintschritt. |
| `munition` | 2 | 0,3 s | Drei Klicks mit steigender Tonhöhe, dazu `klappern`. |

Die Abspielrate je Waffenklasse für alle Nachlade-Klänge: Pistole 1,25, MP 1,1, Sturmgewehr 1,0, Selbstlader 0,95, MG 0,8.

### Bildseite (Schritt 2.8)

- **Federn:** `view.gun = { z, zv, rx, rxv, ry, ryv, rz, rzv }`. Je Schuss: `zv += 1.8·k`, `rxv += 3.5·k`, `ryv += rnd(−1, 1)·1.2·k`, `rzv += rnd(−1, 1)·0.8·k`, mit `k` = der Wert, der heute auf `kickAnim` addiert wird (Zeile 2584). Bewegungsgleichung `a = −K·x − C·v` mit `K = 260, C = 18` für `z` und `K = 300, C = 20` für die Drehungen, in Teilschritten von höchstens 1/120 s. `drawView` nutzt die Federn statt `s.kickAnim`. `s.kickAnim` bleibt für fremde Figuren und das Netz.
- **Sichtfeld-Stoß:** `view.punch += 0.45` Grad je Schuss (höchstens 1,5), klingt mit Rate 18 ab, wird auf `cam.fov` addiert.
- **Wackeln:** Stärke = `shake²`. Drei Werte aus weichem 1-D-Rauschen bei `M.time · 22` statt der Sinusse in Zeile 3184. Ausschlag bei Stärke 1: Gier 0,02, Nick 0,02, Rollen 0,016 rad.
- **Landung:** Stoß in die Federn und Kamera bis 6 cm tiefer, abhängig von `s.landed`.
- **Rückstoßmuster:** nicht ändern. Zielverhalten und Balance bleiben wie sie sind.

**Tor Phase 2:** Klang-Tore wie in Phase 1 für alle neuen Rezepte. Zusätzlich:

| Gilt für | Bedingung |
| --- | --- |
| `schuss.*.ich` | Anstieg 10–90 % unter 1 ms; mindestens 18 % der Energie unter 150 Hz; Schwerpunkt des Spektrums zwischen 900 und 3500 Hz; Dauer nach Tabelle ±20 % |
| `schuss.*.fern` | Schwerpunkt unter 900 Hz; unter 1 % der Energie über 6 kHz |
| Abstand | eigener Gewehrschuss an der Summe mindestens 8 dB lauter als eigene Schritte |
| Vollständigkeit | jedes Rezept der Tabellen ist im Spiel an ein Ereignis gebunden (Prüfung: Ereignis auslösen, `S.voices()` steigt) |

**Hörprobe 2** beim Nutzer anfragen: Wucht der sieben Waffen, Unterscheidbarkeit, Treffer-Rückmeldung, Schritte.

---

## Phase 3 · Bild-Fundament

**Lesen:** Abschnitt 4 ganz (Zeilen 353–846), `M.frame` (3226), `draw` und `size` in der App (5863, 5193), Kontextverlust (5814–5830), `applyPrefs` (5187).

| Schritt | Inhalt |
| --- | --- |
| 3.1 | Zwischenbilder anlegen (bei jeder Größenänderung neu, alte löschen). Szene in `fboSzene`, Schlussschritt nur mit Belichtung, ACES und Gamma. `shade()` und der Himmel geben linearen HDR-Wert aus. Das Bild muss danach aussehen wie vorher. |
| 3.2 | `depthRange`-Trennung; Waffe in der Hand im selben Durchgang; durchsichtiger Durchgang in `fboFx` mit Tiefentest im Shader. |
| 3.3 | Kantenglättung: mehrfach abgetasteter Puffer mit Auflösen, sonst FXAA. |
| 3.4 | Glühen; leuchtende Effekte geben HDR-Werte aus. |
| 3.5 | Belichtung, Farbstimmung je Karte, Vignette, Korn, Rasterung. |
| 3.6 | Qualitätsstufen nach V4, Rückfall ohne Float-Ziele, Kontextverlust. |

Einzelheiten:

- **Kontext:** `antialias: false` beim Anlegen des Kontexts (Zeile 517). Alle neuen GL-Objekte entstehen innerhalb von `createRenderer`, weil er nach einem Kontextverlust neu aufgerufen wird.
- **Float-Ziele:** `EXT_color_buffer_float` oder `EXT_color_buffer_half_float` anfordern. RGBA16F verwenden, nie RGBA32F. Nach dem Anlegen `checkFramebufferStatus` prüfen.
- **Mehrfachabtastung:** nur wenn `gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)` 4 anbietet und der Framebuffer vollständig ist. Sonst FXAA.
- **Rückfall (LDR):** Fehlen Float-Ziele, ist das Ziel RGBA8 und `uLdr = 1`: `shade()` wendet die Tonwertkurve wie heute selbst an, der Schlussschritt überspringt sie, Glühen nutzt die Schwelle 0,8. Über `_sz.bild.ldr(true)` erzwingbar.
- **Durchsichtiges:** Die Tiefentextur darf nie gelesen werden, während sie am gebundenen Framebuffer hängt. Deshalb hat `fboFx` keine Tiefe. Im Shader `FS_QUAD`: `szene = linZ(texelFetch(uTiefe, ivec2(gl_FragCoord.xy), 0).r)`, `ich = linZ(gl_FragCoord.z)`.
  - Rauch, Staub, Glühen: `alpha *= clamp((szene − ich) / 0.4, 0, 1)`.
  - Einschusslöcher: sichtbar, wenn `ich < szene + 0.02 + 0.0005·ich`.
  - Mündungsfeuer der eigenen Waffe: ohne Tiefentest.
- **HDR-Faktoren** in `FS_QUAD`: Glühen mal 3, Mündungsfeuer mal 8, Leuchtspur mal 5. Leuchtende Quader (`K_GLOW`): Faktor von 2,4 auf 1,4 senken, damit Teamzeichen nicht überstrahlen.
- **Glühen:** Vorfilter bei halber Auflösung, fünfmal halbieren, mit 3×3-Zelt wieder hoch. Im Schlussschritt `farbe += glühen · 0.10`.
- **Belichtung:** Leuchtdichte in 64×64 (RGBA16F, Mip-Kette per `generateMipmap`), oberste Stufe lesen. `ziel = clamp(0.18 / (mittel + 1e-4), 0.66, 1.5) · env.exposure`. Anpassung: heller werdend in 0,35 s, dunkler werdend in 1,2 s.
- **Farbstimmung** in `W.env.grade`:

| Karte | Schatten-Tönung | Lichter-Tönung | Sättigung | Kontrast | Strahlen |
| --- | --- | --- | --- | --- | --- |
| Frachthof | `[0.96, 1.0, 1.06]` | `[1.06, 1.0, 0.94]` | 1,05 | 1,06 | 0,5 |
| Oase | `[1.0, 0.98, 1.04]` | `[1.08, 1.02, 0.92]` | 1,10 | 1,04 | 0,8 |

- **Abschluss:** Vignette 0,22; Korn 0,018 (bewegt, an der Helligkeit gewichtet); Rasterung ±0,5/255.

**Tor Phase 3** (`bild.mjs`):

| Prüfung | Bedingung |
| --- | --- |
| Gleichstand nach 3.1 | mittlere Helligkeit aller zwölf Kamerapunkte innerhalb ±3 % der Vorher-Werte |
| Nach 3.5 | mittlere Helligkeit innerhalb ±20 % der Vorher-Werte (am 24.11. von ±12 % angehoben, siehe „Abweichungen") |
| Fehler | `gl.getError()` ist 0 nach 300 Bildern, in jeder Stufe und im Rückfall |
| Kontextverlust | Verlust und Wiederherstellung über `WEBGL_lose_context`: Bild kommt zurück |
| Bildzeit | Chromium sichtbar, 1440×900, „Hoch", Gefecht mit zwölf Bots: 95 % der Bilder unter 16,9 ms. Firefox sichtbar, „Mittel": mindestens 45 Bilder je Sekunde |
| Galerie | zwölf Kamerapunkte unter `out/phase3/`, selbst ansehen und mit `out/vorher/` vergleichen |

---

## Phase 4 · Oberflächen und Licht

**Lesen:** Abschnitt 2 ganz (Zeilen 125–262), `GLSL_LIGHT` und `FS_WORLD` (363–422), `meshBuilder` (278), Schattenkarte (560–583, 730–750), `W.lamp` (913), beide `W.env` (979, 1198).

| Schritt | Inhalt |
| --- | --- |
| 4.1 | Höhe und Rauheit je Material, zweites Textur-Array. |
| 4.2 | Normalen, GGX-Glanz, Himmelsspiegelung. |
| 4.3 | Nässe, Großvariation, Schmutz. |
| 4.4 | Schatten: gedrehte Scheibe, eigener Schatten. |
| 4.5 | SSAO. |
| 4.6 | Lampen: Leuchtfleck, Lichtkegel, Flackern. |
| 4.7 | Sonnenstrahlen, Nebeltönung. |

### Detail-Texturen (4.1)

Jede Malfunktion schreibt zusätzlich `o[4]` = Höhe (0…1, Vorgabe 0,5) und `o[5]` = Rauheit.

**Achtung:** Die Malfunktionen ziehen mit `N.white()` fortlaufende Zufallszahlen. Jede Funktion darf je Texel nur **einmal** laufen. Also im selben Durchlauf Farbe schreiben und die Höhe in ein `Float32Array` legen; die Normalen entstehen danach aus diesem Feld (zentrale Differenzen mit Umlauf an den Rändern, damit die Kachel nahtlos bleibt).

Zweites Array, RGBA8 ohne sRGB: R, G = Normale x, y (`·0.5 + 0.5`), B = Rauheit, A = Vertiefung (`0.5 + (h − h_weich)·4`, `h_weich` = 5×5-Mittel).

| Material | Höhe aus | Normalen-Stärke | Rauheit | Glanzstärke (Alpha der Farbe) |
| --- | --- | --- | --- | --- |
| `plain` | flach | 0 | 0,90 | wie heute |
| `concrete` | Rauschen; Poren (`w > 0.985`) −0,6; Plattenfugen −1 | 0,6 | 0,88 | wie heute |
| `asphalt` | Korn; Risse −1 | 0,8 | 0,82 | wie heute |
| `rib` | Rippenprofil `w` | 1,6 | 0,50 | wie heute |
| `plate` | Kanten −1, Nieten +1 | 1,0 | 0,40 | wie heute |
| `wood` | Brettfugen −1, Rahmen +0,5, Maserung · 0,2 | 1,0 | 0,75 | wie heute |
| `brick` | Mörtel −1, Stein mit Rauschen · 0,2 | 1,4 | 0,85 | wie heute |
| `plaster` | Rauschen · 0,3, Riss −0,6 | 0,4 | 0,92 | wie heute |
| `sand` | Rippel und Rauschen | 0,7 | 0,95 | wie heute |
| `tile` | Fugen −1 | 1,0 | 0,25 | wie heute |
| `roof` | Nähte −1, Rauschen · 0,2 | 0,6 | 0,70 | wie heute |
| `hazard` | Abplatzer −0,4 | 0,4 | 0,50 | wie heute |
| `cloth` | Gewebestreifen | 0,5 | 0,95 | wie heute |
| `gravel` | Kiesel `p` | 1,3 | 0,90 | wie heute |
| `planks` | Fugen −1, Maserung · 0,25 | 1,0 | 0,78 | wie heute |

Die Rauheit schwankt zusätzlich um ±0,1 mit dem Rauschen des Materials.

### Shader (4.2, 4.3)

Tangentenraum aus Ableitungen, kein neues Attribut:

```glsl
mat3 tbn(vec3 N, vec3 p, vec2 uv) {
  vec3 dp1 = dFdx(p), dp2 = dFdy(p); vec2 d1 = dFdx(uv), d2 = dFdy(uv);
  vec3 a = cross(dp2, N), b = cross(N, dp1), T = a * d1.x + b * d2.x, B = a * d1.y + b * d2.y;
  return mat3(T * inversesqrt(max(dot(T, T), dot(B, B))), B * inversesqrt(max(dot(T, T), dot(B, B))), N);
}
```

- **Glanz:** GGX-Verteilung, Smith-Näherung nach Schlick, Fresnel nach Schlick. `F0 = mix(0.04, 0.6, glanzstärke)`. Ersetzt den festen Exponenten 48 in Zeile 400.
- **Himmelsspiegelung:** gemeinsame GLSL-Funktion `himmel(richtung)` (Verlauf und Sonnenhof wie in `FS_SKY`, ohne Wolken). Anteil `himmel(reflect(−V, N)) · F · Vertiefung · (1 − Rauheit)²`.
- **Punktlichter:** bekommen einen einfachen Glanzanteil (Blinn mit Exponent aus der Rauheit).
- **Nässe:** nur auf dem Material `asphalt`, Stärke `env.wet` (Frachthof 0,8, Oase 0). Maske `m = smoothstep(.55, .7, rauschen(wp.xz · 0.12)) · env.wet`. In Pfützen: Rauheit gegen 0,05, Normale gegen die Flächennormale, Farbe mal 0,6.
- **Großvariation:** Farbe mal `0.9 + 0.2 · rauschen(wp.xz · 0.07)`.
- **Schmutz:** an Wandfüßen dunkler über die vorhandene Höhe `vH`: `mix(0.78, 1, smoothstep(0, 0.6, vH))` zusätzlich zum bisherigen Verlauf.

### Schatten (4.4)

- Abtastmuster: Poisson-Scheibe (4, 9 oder 16 Punkte je Stufe), je Pixel gedreht mit `fract(52.9829189 · fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))`. Radius 1,6 Texel („Mittel"), 2,2 Texel („Hoch").
- Eigener Schatten: `M.frame` zeichnet nach den sichtbaren Figuren `drawSoldier(I, me, PAL.friend)` und meldet `instShadowCount`. Der Schattendurchgang zeichnet alle, die Szene nur `instCount`. Reihenfolge beachten: dieser Aufruf muss **vor** `drawView` stehen, weil beide die Mündung `s.mx/my/mzz` setzen.
- Weichere Schatten mit Abstand zum Schattenwerfer sind Kür innerhalb dieses Schritts und kein Tor.

### SSAO (4.5)

Halbe Auflösung. Position aus `texTiefe`, Normale aus den Ableitungen der Position. Halbkugel mit Radius 0,5 m, 6 oder 10 Proben, je Pixel gedreht, mit Reichweitenprüfung. Ergebnis hoch 1,5, dann 5-Punkt-Weichzeichner in zwei Richtungen, der Tiefensprünge achtet.

Anwendung im Schlussschritt, vor der Tonwertkurve: `farbe *= mix(1, ao, 0.8 · (1 − smoothstep(0.4, 1.5, leuchtdichte)))`. So wirkt die Verdeckung im Schatten und kaum im Sonnenlicht.

### Lampen und Strahlen (4.6, 4.7)

- Je Lampe ein leuchtender Fleck (Viereck, Größe 0,35, HDR-Farbe) und ein Lichtkegel aus zwei gekreuzten senkrechten Vierecken (neue Art `Q_CONE`, Länge `min(y, 4)` m, Verlauf nach unten).
- Je Karte flackert eine Lampe: achter Wert im Lampen-Eintrag. Helligkeit mal `0.6 + 0.4 · stufe(rauschen(zeit · 9))`.
- Sonnenstrahlen: Maske aus Himmelspixeln (`d == 1`) mal Helligkeit; 24 Proben zur Sonnenposition im Bild, Abklingen 0,96; im Schlussschritt mal `env.grade.rays` addiert. Blendet aus, wenn `dot(blick, sonne) < 0.1`.
- Nebel: Nebelfarbe zur Sonne hin um bis zu 25 % in Richtung Sonnenfarbe.

**Tor Phase 4:** Fehlerfreiheit und Bildzeit wie in Phase 3. Galerie unter `out/phase4/`. Sichtprüfung an der Galerie: Fugen und Rippen sind im Streiflicht plastisch; Pfützen spiegeln den Himmel; die eigene Figur wirft einen Schatten; Innenecken sind dunkler als freie Flächen.

---

## Phase 5 · Effekte

**Lesen:** `createFx` ganz (Zeilen 1999–2122), `FS_QUAD` (496), `fire` (2532), `boom` und `explode` (2630–2646), `M.frame` (3226), `drawHud`-Teil mit `hurtEl` und `scopeEl` (5643–5645), CSS `.szh-hurt` und `.szh-scope`.

**Berührungspunkte:** `createMatch` reicht `hooks.prefs` an `createFx` weiter (für den Blut-Schalter). `M.frame` füllt `f.post`.

| Schritt | Inhalt |
| --- | --- |
| 5.1 | Weiche, beleuchtete Partikel; neue Arten. |
| 5.2 | Mündungsfeuer je Waffenart, Rauch, Leuchtspur. |
| 5.3 | Trümmerstücke und Einschusslöcher je Material. |
| 5.4 | Blut und Schalter. |
| 5.5 | Explosion und Bildwellen. |
| 5.6 | Schwebstaub. |
| 5.7 | Bildwirkungen im Schlussschritt. |

Neue Arten (zu `Q_GLOW` 0 bis `Q_DUST` 5): `Q_SPARK` 6 (in Flugrichtung gestreckt), `Q_FIRE` 7 (Feuerball mit Rausch-Erosion), `Q_RING` 8 (Druckring am Boden), `Q_CONE` 9 (Lichtkegel), `Q_BLOOD` 10, `Q_CRACK` 11 (Risse und Dellen, Variante über `vCol.a`).

Obergrenzen: Partikel 520 → 900, `MAX_QUADS` 1600 → 2600 (der Index ist 16 Bit: vier Ecken je Viereck, also nie über 16.384 Vierecke), Einschusslöcher 170 → 300, Trümmerstücke 60.

- **Beleuchteter Rauch:** Scheinnormale aus der Viereck-Koordinate `n = normalize(vec3(p, sqrt(1 − d²)))` im Blickraum, Sonnenrichtung als Uniform im Blickraum. Farbe mal `himmelsfarbe + sonnenfarbe · (0.35 + 0.65 · max(dot(n, sonne), 0))`.
- **Funken:** Länge = Geschwindigkeit · 0,03 s, höchstens 0,25 m.
- **Trümmerstücke:** kleine Quader über den Instanz-Schreiber `I`, Liste `fx.chunks`, gezeichnet in `M.frame`. Lebensdauer 0,6–1,2 s, Schwerkraft 14, ein Aufprall mit `vy · −0.3` auf der Höhe, die beim Entstehen einmal mit `phys.floorBelow` bestimmt wurde.

| Material | Trümmer | Loch |
| --- | --- | --- |
| Beton | 3–5 graue Splitter, Staubwolke | heller Ausbruch mit dunklem Kern, 2 Risse |
| Metall | 6–8 Funken, kein Splitter | dunkle Delle mit hellem Rand |
| Holz | 3–4 längliche helle Splitter | ausgefranstes helles Loch |
| Sand | Sandfontäne (5 Staubteilchen nach oben) | flache dunkle Mulde, verblasst nach 8 s |
| Stoff | 2 Fasern | kleines dunkles Loch |

Mündungsfeuer (Größe des Sterns, Zusatz, Lichtradius):

| Art | Größe | Zusatz | Lichtradius |
| --- | --- | --- | --- |
| `pistol` | 0,06 | – | 5 |
| `smg` | 0,07 | – | 6 |
| `rifle` | 0,085 | zwei Seitenflammen | 7 |
| `lmg` | 0,095 | zwei Seitenflammen | 8 |
| `dmr` | 0,10 | zwei Seitenflammen | 8 |
| `sniper` | 0,12 | zwei Seitenflammen, Staubstoß am Boden unter der Mündung | 10 |
| `shotgun` | 0,14 | sechs Funken | 10 |

Nach jedem Schuss eine kleine Rauchwolke an der Mündung (Lebensdauer 0,4–0,7 s).

- **Blut (5.4):** Vorgabe an, Einstellung `prefs.blood`. Nebel wie heute (`fx.flesh`). Zusätzlich ein Strahl in Schussrichtung hinter dem Getroffenen (höchstens 2,5 m): trifft er eine Fläche, entsteht dort ein Fleck von 8–16 cm. Bei einem Abschuss ein Fleck von 25–40 cm am Boden. Flecken verblassen nach 20 s, höchstens 24 gleichzeitig. Mit Schalter aus: weder Nebel noch Flecken, stattdessen eine helle Staubwolke.
- **Explosion (5.5):** zwei Bilder lang ein weißer Blitz (HDR 12); Feuerball `Q_FIRE` (wächst in 0,25 s auf 3 m, Erosion steigt mit dem Alter); Druckring `Q_RING` am Boden (0 → 7 m in 0,3 s); 24 Funken; 8–12 Trümmerstücke; Staubring; Rauchsäule über 4–6 s; Brandfleck. In `f.post.ripples` eine Welle: Mittelpunkt = Explosionsort im Bild, Radius wächst über 0,5 s, Stärke nach Abstand. Näher als 12 m: `f.post.chroma = 1` und Glühen für 0,3 s mal 2.
- **Schwebstaub (5.6):** 160 Vierecke in einem 12-m-Würfel um die Kamera, Positionen aus einer Streufunktion mit Umlauf, Deckkraft 0,05–0,12. In der Oase zusätzlich bodennahe Sandschleier.
- **Bildwirkungen (5.7):**
  - Schaden: `f.post.hurt` (0…1) färbt den Rand rot (`mix(farbe, farbe · vec3(1, .25, .2), randmaske · hurt)`).
  - Wenig Leben: `f.post.lowHp` entsättigt bis 60 % und lässt die Vignette im Takt des Herzschlags pulsieren.
  - Farbsaum: `f.post.chroma` versetzt Rot und Blau um 0,002–0,006 der Bildbreite, klingt in 0,4 s ab.
  - Zielfernrohr: `f.post.scope`: Kreis mit Radius 0,42 der Bildhöhe, außerhalb schwarz, Rand über 3 % unscharf mit Farbsaum, Fadenkreuz 1,5 Pixel.
  - Die DOM-Elemente `.szh-hurt` und `.szh-scope` bleiben leer im Baum, falls Prüfungen sie abfragen. Vorher im Prüfordner nach beiden Namen suchen.

**Tor Phase 5:** Fehlerfreiheit wie in Phase 3. Bildzeit auch mit drei Explosionen binnen einer Sekunde im Gefecht gehalten. Galerie unter `out/phase5/` mit je einem Bild von Mündungsfeuer, Einschlägen auf jedem Material und Explosion. Mit Schalter „Blut" aus entsteht kein roter Fleck (Prüfung über die Zahl der `Q_BLOOD`-Vierecke).

---

## Phase 6 · Figuren und Waffen

**Lesen:** `VS_INST` und `FS_INST` (Zeilen 423–449), `GUN` und `WEAPONS` (1703–1795), `part`, `limb`, `arm`, `drawGun`, `drawSoldier`, `drawView` (2145–2269), Nachladen in `stepSoldier` (2750–2764), `fall` und `stepCorpses` (2461, 3141).

| Schritt | Inhalt |
| --- | --- |
| 6.1 | Kantenschliff und neue Materialarten. |
| 6.2 | Waffenmodelle mit rund doppelt so vielen Teilen, Teilegruppen. |
| 6.3 | Verschluss, Magazin, Zeitleiste des Nachladens. |
| 6.4 | Sichtbare Hülsen. |
| 6.5 | Figuren: mehr Teile, Bewegungen. |
| 6.6 | Sterben in Varianten. |

- **Kantenschliff (6.1):** `VS_INST` reicht die halbe Kantenlänge `vHalf` und die drei normierten Achsen des Quaders an `FS_INST`. Dort:

```glsl
float r = min(.012, .25 * min(vHalf.x, min(vHalf.y, vHalf.z)));
vec3 e = clamp((abs(vLocal) - (vHalf - r)) / r, 0., 1.) * sign(vLocal);
vec3 n = normalize(nFläche + (vAx * e.x + vAy * e.y + vAz * e.z) * .8);
float kante = max(abs(e.x), max(abs(e.y), abs(e.z)));     // die Achse der Fläche selbst ausnehmen
```

  Auf Metall hellt `kante` die Farbe auf (abgegriffene Kanten). Neue Arten nach `K_GLOW` 3: Haut 4 (weicher Glanz), Gummi 5 (matt), Holz 6 (Maserung entlang der längsten Achse), Glas 7 (starke Himmelsspiegelung, für Optiken).

- **Teilegruppen (6.2):** Ein Modellteil bekommt ein neuntes Feld: `[x, y, z, Breite, Höhe, Länge, Farbe, Neigung, Gruppe]` mit Gruppe `'b'` (Verschluss), `'m'` (Magazin), `'h'` (Ladehebel). `drawGun(I, M, model, anim)` verschiebt die Gruppen. Jede Waffe bekommt `anim: { boltWeg, auswurf: [x, y, z], auswurfRichtung: [x, y, z] }`. Je Waffe zusätzlich: Schienen, Verschlusshebel, Auswurffenster, Riemenösen, Magazin als eigene Teile, feinere Visierung. Obergrenze des Instanz-Schreibers für die Ansicht (`instWriter(160)`, Zeile 2320) auf 320 heben.
- **Verschluss (6.3):** Fährt nach jedem Schuss über 35 % des Schussabstands zurück und wieder vor (aus `M.time − s.shotAt`). Beim letzten Schuss bleibt er hinten, bis nachgeladen ist.
- **Zeitleiste des Nachladens** (Anteil der Nachladezeit, für Waffen mit Magazin):

| Anteil | Bewegung | Klang |
| --- | --- | --- |
| 0–0,12 | Waffe kippt, linke Hand zum Magazin | – |
| 0,12 | Magazin löst sich | `nachladen.raus` (heute schon beim Start: dorthin verschieben) |
| 0,12–0,30 | Magazin fällt 25 cm nach unten und verschwindet | – |
| 0,30–0,55 | neues Magazin kommt von unten | – |
| 0,55 | Magazin sitzt | `nachladen.rein` (vorhandene Stufe 1) |
| 0,55–0,85 | Hand zurück zum Vorderschaft | – |
| 0,90 | Verschluss schnellt vor | `nachladen.verschluss` (neue Stufe 2) |
| 1,00 | Munition ist da | – |

  Schrotflinte und Scharfschützengewehr behalten ihren Ablauf, bekommen aber die Bewegung von Vorderschaft und Kammerstängel passend zu `mech.pump` und `mech.bolt`.

- **Hülsen (6.4):** Je Schuss der eigenen Figur ein Quader (2 × 0,6 × 0,6 cm, Metall, messingfarben) am Auswurffenster, Startgeschwindigkeit 2–3 m/s in Auswurfrichtung plus Drall, Schwerkraft, ein Aufprall, Lebensdauer 1,5 s, höchstens 40. Der Aufprall löst `S.shell` aus (ersetzt die feste Verzögerung aus Phase 2).
- **Figuren (6.5):** zusätzliche Teile (Schulterpolster, Taschen, Rucksack, Knieschoner, Brille). Bewegungen: Armschwung im Sprint mit gesenkter Waffe; Ruck in der Schulter für 80 ms nach `s.shotAt`; Zucken bei Treffern (`s.flinch = 1`, klingt mit Rate 8 ab, Oberkörper bis 0,25 rad weg vom Treffer; bei fremden Figuren ausgelöst, wenn die gemeldeten Lebenspunkte sinken); Haltung in der Luft (Beine angezogen); Neigung beim seitlichen Laufen.
- **Sterben (6.6):** `corpse.kind` zufällig 0–2 in `fall()`: nach hinten kippen, nach vorn auf die Knie und fallen, zur Seite drehen. Die Waffe fällt als eigenes Objekt mit einem Aufprall. Die Zufallswahl darf je Gerät verschieden sein.
- Gegner bekommen ein Randlicht (`pow(1 − dot(n, blick), 3) · 0.25` auf die Farbe), damit sie sich vom Hintergrund lösen.

**Tor Phase 6:** Fehlerfreiheit und Bildzeit wie in Phase 3. Prüfung: Nach `press('KeyR')` liegen `nachladen.raus`, `rein` und `verschluss` bei 12 %, 55 % und 90 % der Nachladezeit (±30 ms). Galerie unter `out/phase6/`: jede Waffe in der Hand, je eine Figur in Lauf, Sprint, Treffer und Fall.

---

## Phase 7 · Atmosphäre

**Lesen:** `S.ui` und `S.jingle` (Zeilen 1956–1983) samt allen Aufrufern, `emit` in der App (5448), Einstellungen (`pageSettings`, 4726), Vorgaben `DEFAULTS` (4352) und `PREFS` (5128) samt Prüfung (5130–5133), Countdown (HUD, Zeile mit `lastWarm`).

| Schritt | Inhalt |
| --- | --- |
| 7.1 | Umgebungsschleifen je Karte. |
| 7.2 | Ortsfeste Quellen. |
| 7.3 | Funk-Signale statt Piepser. |
| 7.4 | Musik und Motive. |
| 7.5 | Zustände: nahe Explosion, wenig Leben. |
| 7.6 | Einstellungen. |

- **Umgebung (7.1):** je Karte zwei Stereo-Schleifen von 12 s, die zweite um 5 s versetzt gestartet. Nahtlos durch Überblenden der letzten 0,5 s in den Anfang. Berechnet beim Laden der Karte. Innen (Zone `halle` oder `raum`) Tiefpass 1,2 kHz und −5 dB, überblendet in 0,4 s.

| Karte | Schichten |
| --- | --- |
| Frachthof | Hafenbrummen: braunes Rauschen, Tiefpass 140 Hz. Wind: rosa Rauschen, Bandpass 300–900 Hz, langsam in Stärke und Tonhöhe schwankend (0,07 und 0,11 Hz). Einzelklänge mit eigenem Ort, alle 6–20 s: Kranschlag (Metall-Resonanzen 180/410/960 Hz, tau 400 ms), Möwe (zwei gleitende Töne 1800 → 1200 Hz, je 180 ms), Schiffshorn (zwei Sägezahntöne 110 und 165 Hz, 2 s, Tiefpass 500 Hz, sehr leise). |
| Oase | Wüstenwind: rosa Rauschen, Bandpass 400–1500 Hz, böig. Zikaden: Rauschen, Bandpass 5,5 kHz (q 6), mit 38 Hz in der Lautstärke gepulst, in Wellen von 3–6 s. Einzelklänge: Palmenrascheln (Rauschstöße über 3 kHz), Markise (dumpfe Schläge, Tiefpass 300 Hz). |

- **Ortsfeste Quellen (7.2):** flackernde Lampe summt (Sägezahn 100 Hz und Oberton, Reichweite 8 m); Fahnen in „Herrschaft" flattern (Reichweite 10 m); Brunnen der Oase plätschert (viele kurze Sinustöne 1–4 kHz, Reichweite 14 m). Schleifen von 4 s mit dem Entfernungsmodell aus Phase 1.
- **Funk-Signale (7.3):** Alle Ereignistöne laufen durch denselben Charakter: Bandpass 500–3000 Hz, Drive 1,5, am Ende 40 ms Rauschschwanz. Tonfolgen bleiben wie in `jingle` (Zeile 1969), nur neu vertont. `ui`: `tick`, `ok`, `back` als kurze Klicks mit Resonanz (`[1500, 6, 1]`, `[900 → 1400]`, `[1400 → 900]`); `beep` und `go` als Funkton. Eroberungs-Fortschritt: Klick je 10 %, Tonhöhe steigt.
- **Musik (7.4):** d-Moll, 84 Schläge je Minute.
  - `musik.menue`: 8 Takte als Schleife. Fläche aus zwei leicht verstimmten Sägezähnen, Tiefpass 600 Hz, Akkord D2–A2–F3–C4–E4; Puls: Sinus 55 Hz auf jedem Schlag, −12 dB; Sechzehntel-Ticken (Rauschen über 7 kHz, −24 dB); Bass D1–D1–F1–C1 je Takt.
  - `musik.start`: steigende Quinte und Schlag, 1,2 s.
  - `musik.spannung`: 4 Takte bei 100 Schlägen je Minute, tiefe Trommel und Anstieg. Läuft, wenn die Uhr unter 60 s fällt oder ein Stand 90 % des Ziels erreicht.
  - `musik.sieg` (D-Dur, aufwärts), `musik.niederlage` (D–C–B–A abwärts, dunkel), `musik.stufe`.
  - Im Einsatz keine Dauermusik.
- **Zustände (7.5):** `S.state({ boom })` bei einer Explosion näher als 10 m: alle Busse außer `ui` für 1,2 s um bis zu 12 dB senken und mit Tiefpass 900 Hz belegen, dazu Sinus 4,2 kHz mit tau 1,5 s. `S.state({ hp })` unter 40: Herzschlag-Schleife (Doppelschlag, 70 Schläge je Minute bei 40, 130 bei 10), Bus `welt` mit Tiefpass von 8 kHz bis 2,5 kHz, leises Atmen.
- **Einstellungen (7.6):** neue Werte `volFx: 1`, `volAmb: 0.7`, `volMusic: 0.6`, `hrtf: false`, `night: false`, `blood: true`. In **beiden** Vorgaben eintragen (`DEFAULTS` in den Menüs, `PREFS` in der App) und in der Prüfung ergänzen (Zahlen 0…1, Wahrheitswerte in der Liste). Abschnitt „Ton": Lautstärke, Effekte, Umgebung, Musik, Kopfhörer-Modus (`PannerNode` mit `panningModel: 'HRTF'` statt `StereoPanner`), Nachtmodus (Begrenzer mit Schwelle −14 dB und Verhältnis 8), Hörprobe. Abschnitt „Bild": Schalter „Blut".

**Tor Phase 7:** Klang-Tore wie in Phase 1. Zusätzlich für Schleifen: Sprung an der Naht unter 0,02; RMS der ersten und letzten 100 ms höchstens 1,5 dB auseinander. Jede Einstellung übersteht Neuladen und „Standard wiederherstellen". **Hörprobe 3** beim Nutzer anfragen: Umgebung beider Karten, Musik, Funk-Signale.

---

## Phase 8 · Spaß-Paket

**Lesen:** `MODES` (Zeile 1816), `makeRoster` (2292), `createMatch` von `soldier` bis `checkEnd` (2336–2522), `fire`, `explode`, `stepSoldier`, `botThink`, `botStep` (2532–2950), Netz ganz (2980–3137), `remoteCfg` und `startMatch` (5260–5342), `readInput` und `press` (5714–5747), HUD-Teil mit `streakEl` (5676).

Jede Neuerung braucht Netzabgleich, Bot-Verhalten und Prüfungen in `spass.mjs` (allein) und `mp.mjs` (zu zweit). Alles aus dem Netz wird wie im Bestand geprüft (`fin`, `vec3`, `Number.isInteger`).

| Schritt | Inhalt |
| --- | --- |
| 8.1 | Protokollversion. |
| 8.2 | Rutschen. |
| 8.3 | Explosive Fässer. |
| 8.4 | Modus „Waffenmeister". |
| 8.5 | Serie „Luftschlag". |

### 8.1 · Protokollversion

`const NET_V = 2`. Der Gastgeber schickt `v: NET_V` in den Vorgaben der Nachricht `start`. `remoteCfg` liefert `null` und zeigt eine Mitteilung, wenn `c.v !== NET_V`: „Der Gastgeber nutzt eine andere Version von Sperrzone. Ladet beide die Seite neu." Alte Mitspieler kennen die Prüfung nicht; das ist hinzunehmen und kommt ins README.

### 8.2 · Rutschen

- **Auslöser:** In `stepSoldier`, wenn `inp.crouch` gerade von falsch auf wahr wechselt, die Figur sprintet (oder `sprintOut > 0.1` und `speed > 5.5`), am Boden steht und `slideCd ≤ 0`. Mit „Ducken umschalten" ist `inp.crouch` im Sprint nur ein Bild lang wahr (Zeile 5722): das genügt als Flanke.
- **Verlauf:** Dauer 0,75 s. Richtung beim Start festgehalten. Tempo von 8,0 m/s (mal `w.move`) auf 4,0 m/s. Trefferfläche und Augenhöhe wie geduckt. Schießen erlaubt, Streuung aus der Hüfte mal 1,3. Springen bricht ab und behält 85 % des Tempos. Ende auch bei Tempo unter 3,2 m/s oder Anstoßen (`s.bump`). Danach 0,6 s Sperre.
- **Bild und Ton:** Kamera rollt um 0,06 rad, Sichtfeld plus 3 Grad, Staub alle 0,08 s, Schleife `rutschen.<grund>` (Rauschen, Bandpass je Untergrund, 0,75 s).
- **Netz:** Bit 256 in `bits()` = rutscht. Empfänger setzen `s.sliding` und zeigen die Haltung (Beine vorn, Oberkörper zurück).
- **Bots:** Im Sprint mit mehr als 6 Wegpunkten voraus und freier Strecke (`nav.walkable`) mit Rate 0,25 je Sekunde ein Bild lang `inp.crouch = true`. Ebenso beim Ausweichen vor Granaten.

### 8.3 · Explosive Fässer

- **Welt:** Neu `W.fass(x, z)`: legt die Kollisionsbox an wie `W.cyl` (Zeile 879) und trägt `{ x, y, z, col }` in `W.barrels` ein, baut aber **keine** feste Geometrie. `finish()` liefert `barrels` und `barrelOf` (Kollisionsindex → Fass-Index). Umgewandelt werden vorhandene Aufrufe von `barrel(…)`, damit Kollision und Wegenetz gleich bleiben: im Frachthof die roten (`C_RED`), in der Oase die mit `OASE_TERRA`. Mindestens sechs je Karte, keines näher als 8 m an einem Einstiegspunkt.
- **Zeichnen:** je Fass vier Quader über den Instanz-Schreiber (zwei um 45° verdrehte Körper, zwei Ringe), rot mit gelbem Warnband. Nach der Explosion: dunkel, Höhe mal 0,7, um 0,2 rad gekippt, 10 s Rauch.
- **Regeln:** 60 Lebenspunkte. Kugeln ziehen ihren Waffenschaden ab; eine Explosion in Reichweite zieht 100 ab. Bei null zischt das Fass 0,12–0,22 s und explodiert dann: Radius 5,5 m, Schaden 130, Waffe `'fass'` (in `WNAME` als „Fass" eintragen). Abschüsse zählen für den, der das Fass zuletzt getroffen hat. `explode(g)` wird dafür zu `blast(x, y, z, owner, { radius, dmg }, weapon)` verallgemeinert. Nach 45 s steht ein neues Fass da.
- **Netz:** Der Gastgeber entscheidet. Mitspieler melden in `fire` zusätzlich `b` = Fass-Index, wenn die erste Kugel ein Fass trifft; der Gastgeber prüft (Fass lebt, Endpunkt `e` näher als 2 m am Fass). Der Gastgeber sendet `{ t: 'fass', i, s }` mit `s` = 1 zischt, 2 explodiert, 0 neu. Die Explosion selbst läuft über das vorhandene `boom`.
- **Bots:** Steht das Ziel näher als 4 m an einem Fass, hat der Bot freie Sicht darauf und ist selbst mehr als 7 m entfernt, zielt er mit 50 % Wahrscheinlichkeit auf das Fass.

### 8.4 · Modus „Waffenmeister"

- `MODES.gg = { name: 'Waffenmeister', about: 'Jeder Abschuss bringt die nächste Waffe. Wer mit der letzten trifft, gewinnt.', limits: [7], teams: false }`.
- **Leiter:** `wespe`, `falke`, `amboss`, `rammbock`, `luchs`, `habicht`, `marder`. Die Figur trägt nur diese eine Waffe; Wechseln und Granaten sind aus. Ist die Reserve leer, wird sie auf zwei Magazine aufgefüllt.
- **Regeln:** Jeder Abschuss mit der Waffe hebt `s.gg` um eins und gibt sofort die nächste Waffe. Ein Messer-Abschuss hebt den Angreifer ebenfalls und setzt das Opfer eine Stufe zurück (nie unter null). Sieg mit dem Abschuss auf der letzten Stufe: `checkEnd` prüft `s.gg >= 7`. Tabelle und Anzeige oben ordnen nach `gg`, dann nach Abschüssen.
- **Einstieg:** `spawn` gibt in diesem Modus nur die Waffe der Stufe. Die Ausrüstungs-Nachricht `lo` wird ignoriert.
- **Netz:** `{ t: 'gg', id, l }` vom Gastgeber an alle, zuverlässig. Empfänger setzen Stufe und Waffe. Die vorhandene Prüfung in `fire` (nur Waffen, die die Figur trägt) greift damit von selbst.
- **Menü:** Der Modus erscheint über `MODES` von selbst. Prüfen, dass Ziel-Auswahl und Größe (4–12) passen.

### 8.5 · Serie „Luftschlag"

- **Bereit** bei fünf Abschüssen in Folge (`a.strikeReady`, neben `uavReady` in Zeile 2490). Taste `4` oder `X`. Anzeige wie bei der Aufklärung („Luftschlag bereit" mit Taste). Bit 512 in `bits()`.
- **Ziel:** Strahl aus der Kamera, höchstens 120 m. Kein Treffer: nichts passiert, die Serie bleibt bereit.
- **Ablauf:** Sofort ein roter Leuchtfleck mit Rauchsäule am Ziel, für alle sichtbar. Nach 1,2 s der Überflug `jet` (2,6 s, Rauschen mit Bandpass 600 → 2400 → 300 Hz, Stereo wandert quer). Nach 3,0 s fünf Bomben im Abstand von 0,18 s, in einer Linie durch das Ziel in Blickrichtung des Rufers, 5 m auseinander. Jede Bombe fällt per Strahl von 40 m Höhe senkrecht: Dächer schützen. Je Bombe `blast` mit Radius 7,5 m, Schaden 180, Waffe `'luft'` („Luftschlag" in `WNAME`). Eigenbeschuss wie bei Granaten.
- **Netz:** Mitspieler senden `{ t: 'luft', p, yaw }`; der Gastgeber prüft (bereit, lebt, Ziel in den Kartengrenzen, höchstens 130 m entfernt) und sendet `{ t: 'luft', id, p, yaw }` an alle für Fleck und Klang. Bomben und Schaden rechnet der Gastgeber, sichtbar über `boom`.
- **Bots:** Ist die Serie bereit und eine letzte Gegnerposition bekannt (`b.last`), rufen sie nach 1–4 s dorthin, sofern das Ziel mehr als 10 m entfernt ist.

**Tor Phase 8:**

| Prüfung | Bedingung |
| --- | --- |
| Rutschen | Sprint plus Ducken: Tempo über 7,5 m/s binnen 0,2 s, Höhe geduckt, nach 0,75 s wieder normal, danach 0,6 s gesperrt |
| Fässer | Beschuss bis zur Explosion: Fass tot, Bot in 3 m Abstand nimmt Schaden, zweites Fass in 4 m folgt, nach 45 s neu |
| Waffenmeister | Abschuss hebt die Stufe und wechselt die Waffe; Messer setzt das Opfer zurück; Stufe 7 beendet die Partie |
| Luftschlag | fünf Abschüsse machen bereit; Auslösen erzeugt fünf Explosionen in einer Linie; unter einem Dach kein Schaden |
| Zu zweit | Rutsch-Bit, Fass-Zustand, Stufe und Luftschlag kommen beim anderen Gerät an; falsche Version wird mit Mitteilung abgewiesen |
| Bestand | alle bisherigen Prüfläufe grün |

---

## Phase 9 · Abschluss

- Lautheits-Abgleich: alle Rezepte über die Hörprobe-Seite an der Summe messen, Tabelle der Pegel unter `out/abschluss/`.
- Leistung auf „Niedrig", in Firefox und im echten Safari (Vorgehen in der Projekt-Notiz „Local browser testing").
- Volle Prüfläufe: `solo` in Chromium, Firefox und WebKit; `mp`; `soak` auf beiden Karten; `klang`, `bild`, `spass`.
- README, Store-Text (`catalog/spiele.js`: Beschreibung, Merkmale, Version 2.0), Tipps im Menü (Rutschen, Fässer, Luftschlag), Tastenbelegung.
- Alle drei Hörproben müssen abgenommen sein.

---

## Kür (nicht im Umfang)

- Atem anhalten beim Scharfschützengewehr
- Ausschießbare Lampen
- Bots hören auch Schritte (Schüsse hören sie schon)
- Zeitlupe beim letzten Abschuss
- Weichere Schatten mit Abstand zum Schattenwerfer

## Abhängigkeiten

- Reihenfolge für ein einzelnes Modell: 0, 1, 2, 3, 4, 5, 6, 7, 8, 9.
- Klang (1, 2, 7) und Bild (3, 4, 5) hängen nicht voneinander ab. Mit Agenten können sie parallel vorbereitet werden.
- Phase 6 braucht 3 und 4. Phase 8 kommt zuletzt.

## Stolpersteine

- Der Renderer wird nach einem Kontextverlust neu gebaut. Kein GL-Zustand außerhalb von `createRenderer`.
- `S.*` wird auch gerufen, während das Fenster verdeckt ist (der Gastgeber rechnet im Hintergrund weiter). Der Stimmen-Pool muss das aushalten.
- Der gemeinsame Zeitgeber reicht höchstens 50 ms je Bild durch. Für Abläufe die echte Zeit aus `elapsed()` nehmen.
- Das Fadenkreuz liegt auf einer eigenen 2-D-Fläche (`fxc`) und ist von der Nachbearbeitung nicht betroffen. Namensschilder nutzen `R.project`: die Matrix `vp` muss gültig bleiben.
- Nicht benutzte Uniforms optimiert der Compiler weg. `gl.uniform…(undefined, …)` ist erlaubt und wird ignoriert.
- Prüfungen lesen das Bild nur innerhalb eines `requestAnimationFrame`. Text auf dem Bildschirm ist per CSS in Großbuchstaben.
- Kopfloser Firefox zeichnet nur 16–20 Bilder je Sekunde: Bildzeiten immer im sichtbaren Fenster messen.
- In zsh bricht ein Muster ohne Treffer die ganze Befehlskette ab.

## Risiken

| Risiko | Gegenmaßnahme |
| --- | --- |
| Die Klangberechnung verlängert den Start. | In Scheiben rechnen, Wichtiges zuerst; Tor 800 ms. Notfalls Worker aus einem Blob (wie `bgStart`, Zeile 5898) oder Zwischenspeicher in IndexedDB. |
| Der System-Kompressor drückt die Schüsse. | Messung in 1.7, eigener Ausgang ist freigegeben. |
| Float-Ziele oder Mehrfachabtastung fehlen. | Rückfall in 3.6, eigens geprüft. |
| Die Bildzeit reicht nicht. | Merkmale je Stufe, „Auto" nimmt sie zurück. |
| Der Klang trifft den Geschmack nicht. | Drei Hörproben; alle Zahlen stehen in Tabellen und sind schnell geändert. |
| Die Datei wird unhandlich (rund 10.000 Zeilen). | Abschnitte und Inhaltsübersicht pflegen; je Schritt nur die genannten Stellen anfassen. |

## Abweichungen

Hier einträgt, wer umsetzt: Datum, Schritt, was anders gemacht oder gemessen wurde und warum.

- 24.11., Phase 0, Grundlauf auf unverändertem Code: `solo` Chromium 56/56, Firefox 56/56, WebKit 1 Fehler (t4, Versinken der Gefallenen). `mp` Chromium 25/25, Firefox 1 Fehler (Schrotflinte trifft nie). `soak` Frachthof sauber, Oase abgebrochen („B2 wird nicht live"). `noway` 2 Fehler (WebKit), `bgraw` 2 und `freeze-raw` 5 Fehler (Tab wird nicht wirklich verborgen), `public-only` Zeitüberschreitung.
- 24.11., Phase 0, **bekannter Wackler im Bestand:** `solo` t2 und t3 scheitern gelegentlich an Zeitüberschreitungen (Partie wird nicht „live" oder das Abschlussbild kommt nicht), in der Messung 1 von 3 Läufen, auch ohne jede Änderung. Ursache nicht untersucht. Regel für alle Phasen: bei solchen Zeitüberschreitungen `node solo.mjs chromium t2 t3` bis zu zweimal wiederholen; läuft es dann grün, als Wackler notieren und weitermachen. Die Ursache wird nach der Zusammenführung untersucht.
- 24.11., Schritt 0.4: zusätzlicher Haken `_sz.snd` (das Klang-Objekt), sonst lassen sich Geräusche nicht einzeln auslösen. 45 statt 16 Aufnahmen (jede Spielart). Aufnahmen brauchen im Chromium des Testtreibers den Startschalter `--disable-audio-output` (`AUDIO_ARGS` in `klang.mjs`), sonst steht die Audio-Uhr.
- 24.11., Schritt 0.4, Messwert für 1.7: schon vor dem System-Kompressor liegen die Explosion bei +3,4 dBFS und der Scharfschützen-Schuss bei +0,2 dBFS Spitze; der Gewehrschuss bei −7 dBFS.
- 24.11., Schritt 0.5, Bildzeiten vorher (1440×900, Frachthof 6 gegen 6): Chromium „Hoch" Mittel 10,4 ms, 95 % 16,8 ms (Bildschirm mit 120 Hz, Bildzeiten rasten auf Vielfache von 8,3 ms ein); „Mittel" gleich schnell. Firefox 16,7 ms (auf 60 Hz begrenzt). Das Tor „95 % unter 16,9 ms" liegt damit schon vorher an der Grenze: ab Phase 3 zusätzlich Mittelwert und Anteil der Bilder über 17 ms berichten.
- 24.11., Phase 3 abgeschlossen (`sz2-bild`). Gleichstand nach 3.1: größte Abweichung 0,08 %. Bildzeit Chromium „Hoch": 8,33 ms im Mittel, 95 % unter 9,0 ms, kein Bild über 17 ms; der alte Code am selben Tag neu gemessen: ebenfalls 8,33 ms. Firefox „Mittel": 111 Bilder je Sekunde. Auf dieser Maschine laufen RGBA16F und 4-fache Abtastung. `solo` Chromium und Firefox 56/56, `mp` beide 25/25, `soak` beide Karten sauber.
- 24.11., Schritt 3.5, **Tor geändert (Entscheidung der Hauptsitzung):** Der Plan widersprach sich. Die Belichtung darf laut Plan zwischen 0,66 und 1,5 regeln, das Tor erlaubte aber nur ±12 % Helligkeit. Gemessen: Innenräume +18 bis +19,5 %, Blicke zur Sonne −12,6 bis −14,9 %. Das ist die gewollte Wirkung der Belichtungsanpassung (Halle heller, Himmel satter); die Galerie wurde angesehen und für besser befunden. Der Regelbereich bleibt, das Tor ist auf ±20 % angehoben. Vergleichsbasis für die Phasen 4 bis 6 ist ab jetzt `out/phase3/bild.json`.
- 24.11., Phase 3, Abweichungen in der Umsetzung: Belichtung misst das geometrische Mittel ohne die Waffe in der Hand; bei Kamerasprung über 3 m springt sie sofort. Neue Kennung `Q_FLAT` für flache Bodenzeichen (harter Tiefentest). Leuchtspur und fremdes Mündungsfeuer mit hartem Tiefentest. Korn und Rasterung bei FXAA erst nach der Glättung. Offen: eigenes Mündungsfeuer ist mit Faktor 8 zu grell (Phase 5); Rauch der Explosion ist sehr dunkel (Phase 5); prüfen, ob die Belichtung bei Dauerfeuer pumpt (Phase 4).
- 24.11., Phase 1 abgeschlossen (`sz2-klang`). Alle 29 Klang-Prüfungen grün: 144 Varianten ohne NaN und Gleichanteil; höchste Kreuzkorrelation zweier Varianten 0,877; Berechnung 247 ms Rechenzeit; längste Scheibe 9,5 ms (Tor 10 ms, knapp); im 60-s-Gefecht höchstens 28 Stimmen, danach 0; Spitze an der Summe −2,3 dBFS. `solo` Chromium und Firefox 56/56, `mp` beide 25/25.
- 24.11., Schritt 1.7: Kompressor-Messung **ohne Befund**. Der System-Kompressor ändert die Spitze des Gewehrschusses um höchstens 0,73 dB und das Verhältnis Spitze zu RMS um 0,05 dB. `core/audio.js` bleibt unverändert.
- 24.11., Phase 1, Abweichungen in der Umsetzung: Rezepte tragen die alte Lautstärke minus Bus-Pegel, damit die Summe gleich laut bleibt wie vorher; Ausgleich von −1,94 dB hinter dem Begrenzer (der `DynamicsCompressor` hebt sonst an); jede Variante wird auf Spitze 0,9 normiert und mit gespeichertem Faktor abgespielt; Tonhöhen streuen zwischen den Varianten; `K.modal` nimmt tau in ms; ein eigener Schuss wird nie von fremden Klängen verdrängt. Alle 16 Abweichungen stehen im Bericht der Phase.
- 24.11., Phase 1, offen: Ort, Pegel und Tiefpass einer laufenden ortsgebundenen Schleife werden noch nicht nachgeführt (nötig für 7.2). Ein frisch angelegter Begrenzer regelt in den ersten paar hundert Millisekunden stark herunter (betrifft die allerersten Klänge; Phase 2). Klang-Prüfungen liefen nur in Chromium.
- 24.11., Dauerlauf Oase im Klang-Strang: läuft durch, meldet aber zweimal „steckt im Quader: Haas bei (−8.7, 0, 9.9)". Im Bild-Strang am selben Tag 0 Verletzungen. Vermutlich seltener Fehler im Bestand; wird nach der Zusammenführung zusammen mit dem Wackler untersucht.
- 24.11., Phase 8 (Spiellogik) abgeschlossen auf `sz2-spass`, Stand nach Phase 0. `spass.mjs` (39 Prüfungen) grün in Chromium und Firefox, `mp.mjs` 32/32 in beiden, `solo` Chromium 56/56 nach jedem Schritt, `soak` beide Karten sauber. Gemessen: Rutschen 7,68 m/s im ersten Bild, Ende nach 0,75–0,77 s; Fass nach zwei Treffern und 0,22 s Zischen tot, Bot in 3 m von 100 auf 11 Lebenspunkte, Kettenreaktion nach 0,15 s; Luftschlag fünf Explosionen im Abstand von 0,18 s, die erste nach 3,00 s, unter dem Hallendach kein Schaden.
- 24.11., Phase 8, Abweichungen: Im Frachthof sind auch die blauen Nachbarfässer explosiv (es gibt nur vier rote), je Karte jetzt 8. Mit „Ducken umschalten" wird `inp.crouch` im Sprint nie wahr, anders als der Plan annahm; ein eigener Anstoß (`slideTap`) löst das Rutschen aus. Rutschen endet zusätzlich ohne Boden. Beim Luftschlag schützt ein Dach ganz, bei Granaten und Fässern bleibt der bisherige Rest von 12 %. Neue `fx`-Funktionen `dust`, `smoke`, `glow` (nur über `puff` gebaut). `fire` vom Mitspieler trägt zusätzlich `bn` (Kugeln auf das Fass).
- 24.11., Phase 8, offen: Bots rutschen selten (nur ohne Gegner im Sprint). Die Rauchsäule des Luftschlags ist kaum sichtbar. Die Rutsch-Streuung zeigt das Fadenkreuz nicht. Unentschieden im Waffenmeister wird nach Abschüssen gewertet. `soak` im Waffenmeister meldet eine „Verletzung", weil die Partie nach 41 s regulär endet (die Prüfung erwartet 45 s). Firefox `solo` t4 „versinkt" scheiterte in 2 von 5 Läufen (als Wackler notiert, Zusammenhang nicht ausgeschlossen).
- 24.11., Unterbrechung: Die Agenten für Phase 2 und Phase 4 wurden gegen 08:20 Uhr angehalten und ließen sich nicht fortsetzen. Ab 15:40 Uhr haben zwei neue Agenten die Stände übernommen, gegen den Plan abgeglichen und alle Tore neu gemessen.
- 24.11., Phase 2 abgeschlossen (`sz2-klang`). 86 Rezepte mit 289 Varianten, alle Phase-1-Tore grün (höchste Kreuzkorrelation 0,877). `schuss.*.ich` aller sieben Waffen: Anstieg 0,02–0,08 ms, Energie unter 150 Hz 24–39 %, Schwerpunkt 1033–1440 Hz, Dauer −6 bis −17 % unter dem Tabellenwert (im Tor ±20 %). `schuss.*.fern`: Schwerpunkt 200–507 Hz, nichts über 6 kHz. Eigener Gewehrschuss 18,4 dB über eigenen Schritten. 73 von 73 Rezepten hängen an einem Ereignis. Berechnung 386 ms, längste Scheibe 8,0 ms. Gefecht: höchstens 28 Stimmen, Spitze −2,6 dBFS. `solo` Chromium 56/56, `mp` Chromium 25/25, `soak` beide Karten sauber. **Firefox nicht gelaufen** (der Test-Firefox fehlte zeitweise im gemeinsamen Speicher, siehe unten).
- 24.11., Phase 2, Abweichungen: Schichtpegel im Schuss geändert (Rauschfahne lauter, Körper und Sub leiser, tiefe Rauschfahne mit Hochpass 150 Hz); mit den Plan-Werten wären 10 von 35 Schuss-Toren rot gewesen. `einschlag.stoff` 0,1 s, `knall` 0,03 s. Hülsen mit fester Fallzeit (0,5 s, Schrotflinte 0,75 s, Scharfschützengewehr 0,95 s). Neues Rezept `stoff`. Die Prüfungen für Raum und Entfernung in `klang.mjs` wurden angepasst, weil der neue Schuss den Hall überdeckte.
- 24.11., Phase 2, offen: Die ersten 0,15 s nach dem Anlegen des Mischpults ist die Summe unbegrenzt (Preis dafür, dass der frische Begrenzer die ersten Klänge nicht mehr um 13 dB drückt). Der Sichtfeld-Stoß erreicht im ersten gezeichneten Bild nur 0,25–0,33° statt 0,45°. Die Treffer-Leiter ist nur im Spiel hörbar, nicht auf der Hörprobe-Seite. Im Spektrogramm des Gewehrschusses ist der zweite Mechanik-Schlag bei 78 ms deutlich zu sehen: in Hörprobe 2 gezielt darauf achten, ob der Schuss „doppelt" klingt.
- 24.11., Umgebung: Im gemeinsamen Speicher `~/Library/Caches/ms-playwright` sind seit 13:08 Uhr neuere Browser einer anderen Sitzung (`chromium-1255`, `webkit-2388`); der Test-Firefox (`firefox-1572`) fehlte zeitweise. Der Agent des Bild-Strangs hat ihn um 16:01 Uhr mit `PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install firefox` neu geladen – außerhalb seiner Arbeitskopie und damit gegen den Auftrag, aber offen gemeldet und ohne andere Browser zu löschen.
- 24.11., Phase 4 abgeschlossen (`sz2-bild`). Farbtexturen byte-gleich zum Stand vor Phase 4 (0 abweichende Bytes in 15 Lagen). `gl.getError()` 0 in allen Stufen, mit und ohne Rückfall, beide Karten, Chromium und Firefox. Bildzeit Chromium „Hoch" 6,07 ms im Mittel, 95 % unter 6,7 ms, kein Bild über 17 ms (Bildschirm heute 165 Hz; der Phase-3-Code am selben Tag gleich schnell). Firefox „Mittel" 164 Bilder je Sekunde. Helligkeit gegen Phase 3 höchstens +7,4 %. `solo` Chromium und WebKit 56/56, Firefox 55/56 (Wackler t4, Wiederholung grün), `mp` beide 25/25, `soak` beide Karten sauber.
- 24.11., Phase 4, drei Nachbesserungen des übernehmenden Agenten: Pfützen waren aus Augenhöhe kaum zu sehen (jetzt scharfer Rand, feuchter Saum, Spiegelung mit mittlerer Wolkenhelligkeit); Belichtung bei Dauerfeuer (siehe nächster Punkt); Sonnenstrahlen im Rückfall brannten den Himmel aus.
- 24.11., Belichtung bei Dauerfeuer: In der Halle 0 % Schwankung (Belichtung steht dort an der oberen Grenze), in der Hallenecke −8,2 %, im Hof −4,3 %. Ursache ist das Punktlicht des Mündungsfeuers, nicht seine hellen Pixel; die von der Hauptsitzung vorgeschlagene Obergrenze in `FS_LUM` wirkte nicht. Lösung: `FS_ADAPT` regelt auf ein gedämpftes Mittel, das in 0,15 s steigt und sofort fällt. Danach 0 % in der Ecke, −1,2 % im Hof; Explosionen blenden weiter kurz.
- 24.11., Phase 4, Abweichungen: Ziegel 40 % höher über dem Mörtel; Risse in Asphalt und Putz als weiche Rinnen; Normalen aus geglätteter Höhe; Mindestrauheit 0,3 für den Sonnenglanz; Himmelsspiegelung drinnen über drei Schattenkarten-Abfragen gedämpft; die Waffe in der Hand prüft den Schatten 1,2 m zur Sonne hin versetzt; Lampen-Eintrag hat neun Werte (`flackert`, `Fleckhöhe`). Der 512²-Detailaufbau kostet einmalig 370 ms beim Wechsel auf „Hoch".
- 24.11., Phase 4, Befund der Hauptsitzung an den Belegbildern (Auftrag an Phase 5): (1) An der Waffe in der Hand sind zwei Flächen cremeweiß (`belege/waffe-ecke.png`, `belege/eigener-schatten-fh.png`), in Phase 3 nicht vorhanden – Ursache klären und beheben. (2) Die Asphaltrisse sind zu dick und zu dunkel und wirken wie aufgemalte Schlingen – dünner und flacher machen. (3) In `FS_QUAD` fängt der Zweig für den Lichtkegel alle Arten ab 9 ab und muss auf genau 9 begrenzt werden, bevor Phase 5 neue Arten anlegt.
- 24.11., zweite und dritte Unterbrechung (gegen 17:06 und 17:58 Uhr): Die Agenten für Phase 5 und Phase 7 wurden je zweimal angehalten. Seit dem zweiten Mal führen die Agenten ihren Bericht fortlaufend. Beim dritten Stopp waren alle Schritte beider Phasen committet und einzeln gemessen; es fehlten nur die Abschlussläufe und die Zusammenfassungen. Entscheidung der Hauptsitzung: keine eigenen Abschluss-Agenten mehr je Strang, die Abschlussläufe finden auf dem zusammengeführten Stand statt.
- 24.11., Phase 5 (`sz2-bild`), laut fortlaufendem Bericht: Ursache der cremeweißen Flächen war Glanz von hinten auf kamerafesten Flächen der Waffe (gedämpft, Metall matter); Asphaltrisse fein. Arten 6–11 wie geplant, `QSTRIDE` 12, `MAX_QUADS` 2600. `fx.shot(…)` ersetzt `fx.light` + `fx.muzzle` in `fire` und `shotFx`. Blut: mit Schalter aus 0 `Q_BLOOD`-Vierecke. Fehler-Tor 0 in allen Stufen, mit und ohne Rückfall, beide Karten (Chromium). Kontextverlust geprüft. `solo` Chromium 56/56 nach jedem Schritt. Abweichungen: Schwebstaub mit Deckkraft 0,25–0,45 statt 0,05–0,12 (sonst unsichtbar); roter Zusatz im Trefferrahmen; Zielfernrohr-Kreis 0,42 statt 0,46 der Bildhöhe; `blood` als eigene Zeilen in den Vorgaben; Stoff ist im Spiel nie treffbar (alle Stoff-Quader sind nur sichtbar). Von der Hauptsitzung angesehen: Explosionsfolge im Hof und Mündungsfeuer – in Ordnung.
- 24.11., Phase 7 (`sz2-klang`), laut fortlaufendem Bericht: 114 Rezepte mit 344 Varianten. Einzelprüfungen grün: Quellen 4/4, Funk 2/2, Musik 8/8, Zustände 5/5, Einstellungen und Umschalten 12/12, Spaß-Klänge 3/3, Hörprobe 3/3; Firefox-Läufe für Phase 2 nachgeholt. Sechs Korrekturen am Stand des ersten Agenten (kürzere Rechenschritte, Menü-Musik endet beim Start, Nachtmodus ohne Pegelsprung, Funk-Schwanz, Zischen). Neu außerhalb des Plans: `S.flags`, `S.progress`, `S.music`, `S.motif`, Rezepte `zustand.*`, `ui.fortschritt`, `signal.*`.
- 24.11., Reihenfolge geändert: Die Spiellogik von Phase 8 wird in einer eigenen Arbeitskopie parallel vorgezogen, auf dem Stand von Phase 0. Neue Klänge ruft sie nur über optionale Haken auf; Rezepte und Feinschliff folgen nach der Zusammenführung.
- 24.11., Zusammenführung abgeschlossen (`sperrzone-2`, `shooter.js` 9.823 Zeilen). Klang-Strang ohne Konflikte, Bild-Strang 5, Spaß-Strang 3 Konflikte, alle von Hand gelöst (`fire`: `fx.shot` aus dem Bild-Strang, `viewKick`/`S.shot`/`S.shell` aus dem Klang-Strang). Verdrahtung `e2a93e4`: Rutschen nimmt den Untergrund aus `phys.surface`, sein Klang wird bei frühem Ende ausgeblendet. Gemessen auf dem gemeinsamen Stand: `solo` Chromium, Firefox, WebKit je 56/56; `mp` Chromium 32/32; `spass` Chromium und Firefox je 39/39; `soak` beide Karten sauber; Klang 29/29 (114 Rezepte, 344 Varianten, Berechnung 494 ms, längste Scheibe 7,9 ms, höchstens 28 Stimmen, Spitze −2,4 dBFS); `getError` 0 in 16 Fällen (Chromium); Bildzeit Chromium „Hoch" mit Explosionen 6,07 ms im Mittel, 95 % bei 7,0 ms; Firefox „Mittel" 164 Bilder je Sekunde; Helligkeit gegen Phase 4 höchstens 0,08 % abweichend.
- 24.11., Zusammenführung, Fehler aus dem Bild-Strang behoben (`3bd5877`): Jede Leuchtspur begann eine halbe Länge hinter der Mündung (`streak()` erwartet den Kopf, bekam die Mitte); bei eigenen Schüssen ein gelber Strich zur rechten unteren Bildecke.
- 24.11., Zusammenführung, offen: (1) `mp` in Firefox nicht sauber belegt – zweimal 31/32 am Wackler „Schrotflinte trifft nie", einmal scheiterte „8.2 Rutsch-Bit geht wieder aus" und der Lauf hing danach. (2) `klang7.mjs` im Gesamtlauf: die Regler für Effekte und Umgebung bewegen `welt` und `amb` nicht, wenn der Teil nach „musik" und „zustand" läuft; allein grün. Ob das im Spiel auftritt, ist ungeklärt. (3) Nicht gelaufen: Bild-Fehler-Tor in Firefox und WebKit, echtes Safari, `soak` in `gg`/`ffa`/`dom`. Die Punkte 1 und 2 untersucht ein eigener Agent auf `sz2-fest`.
- 24.11., Befund der Hauptsitzung an den Belegbildern der Zusammenführung (Auftrag an Phase 6): Bei mehreren Waffen liegt in der Ansicht aus eigener Sicht ein großer schwarzer Quader des Modells am rechten unteren Bildrand neben der Munitionsanzeige und liest sich wie ein Bildfehler. Die Rutsch-Haltung fremder Figuren ist eine Notlösung. Der Leuchtfleck des Luftschlags ist aus mehr als 20 m kaum zu sehen (Auftrag an `sz2-fest`).
- 24.11., Aufteilung nach der Zusammenführung: Phase 6 in der Arbeitskopie `sz2`, parallel dazu Fehlersuche und Rest von Phase 8 in der neuen Arbeitskopie `fest`. Danach Zusammenführung und Phase 9.
- 24.11., 22:12 Uhr: Der Agent in `fest` wurde angehalten; der Nutzer entschied „Nicht fortsetzen". Befund bis dahin (ungeprüft): Chromium rechnet die Automation eines Bus-Reglers nur, solange etwas durch den Knoten klingt. Wird ein Regler in der Stille bewegt, beginnt der nächste Klang mit dem alten Pegel und gleitet erst dann hinüber (gemessen laut Kommentar im Code: Effekte auf 0 im Menü, danach die ersten 80 ms einer Explosion fast ungedämpft). Es ist also ein Fehler im Spiel, nicht nur in der Prüfung. Der Hall-Anteil zweigt außerdem vor dem Bus ab und folgte dem Regler nicht.
- 24.11., 22:15 Uhr: Auf Wunsch des Nutzers alle Hintergrundaufgaben beendet (Agent für Phase 6, Server 8771 und 8780) und den geprüften Stand `3bd5877` nach `main` gebracht. `main` hatte auf GitHub inzwischen den Merge des PR #9 (`ddb4c0d`, Sperrzone 1.0); deshalb ein Merge-Commit `fb2bbc4`, dessen Inhalt genau `3bd5877` entspricht (nur `shooter.js` und `README.md` ändern sich). Nicht veröffentlicht: `bcad91a` (6.1, neuer Shader-Code nur in Chromium geprüft) und alles Uncommittete. Die Branches `sperrzone-2`, `sz2-*` liegen weiter nur lokal.
- 25.11., Phase 6 abgeschlossen (`sperrzone-2`, `shooter.js` 10.252 Zeilen). Zwei Agenten: der erste bis 6.1 und ein uncommittetes 6.2, der zweite ab 00:15 Uhr bis zum Ende. Gemessen: `getError` 0 in 16 Fällen in Chromium und Firefox; Bildzeit Chromium „Hoch" mit Explosionen 8,33 ms im Mittel, 95 % bei 10,3 ms, nichts über 17 ms (Bildschirm an diesem Tag 120 Hz; der Stand vor Phase 6 in derselben Sitzung ebenfalls 8,33 ms); Firefox „Mittel" 110,9 Bilder je Sekunde; Nachlade-Klänge bei 12,4 %, 55,3 % und 90,2 % (+8 bis +13 ms); je Schuss genau ein Hülsen-Klang bei allen sieben Waffen; `solo` in drei Browsern je 56/56, `mp` Chromium und Firefox je 32/32, `spass` 39/39, `soak` beide Karten sauber.
- 25.11., Phase 6, Abweichungen: `MAX_INST` 2.400 statt 1.400 (ein Gefecht erreichte 1.381 Quader, der ungünstigste Fall 1.746). Kennzeichen `'f'` im Gruppentext für feine Teile, die fremde Figuren über 14 m weglassen. Neue Ruhelage der Waffe aus der Hüfte (`VIEW_REST`) und gehobene, gekippte Haltung beim Nachladen – nicht im Plan, aber nötig, damit Schaft und Magazin zu sehen sind; der schwarze Klotz am Bildrand ist damit weg (von der Hauptsitzung an der Galerie geprüft). Hülsen leben in der Partie statt in `createFx`; Schrotflinte und Scharfschützengewehr werfen beim Repetieren aus. `s.reloadStage` hat vier Stufen. Neue Prüfhaken `_sz.probe.eject()`, `M.eject`, `M.die`, `M.shells`.
- 25.11., Phase 6, offen (laut Agent „nicht überzeugend"): Bei der Pistole folgt die linke Hand der Nachlade-Zeitleiste nicht und das Magazin ist kaum zu sehen; der rechte Ärmel ist ein glatter Quader; der Vorderschaft der Schrotflinte fährt nur 9 cm; Zucken und Schulterruck sind schwach; Gefallene kippen durch Wände (wie vorher); die fallende Waffe hat keinen Aufprall-Klang; `koerper.fall` klingt beim Tod statt beim Aufschlag rund 0,5 s später. Auftrag an Phase 9, soweit mit kleinem Eingriff möglich.
- 24.11., Beobachtung beim Veröffentlichen: Der Store bietet ein Update nur an, wenn die Version im Katalog von der installierten abweicht (`registry.updates()`); `catalog/spiele.js` nannte für Sperrzone weiter 1.0. **Berichtigt am 25.11.:** Die Folgerung „wer das Spiel schon installiert hat, behält die alte Datei" war falsch. Der Service Worker prüft beim Öffnen einer Datei aus dem Cache im Hintergrund (höchstens einmal je Minute) auf Änderungen und ersetzt dann auch die App-Dateien (`revalidate` → `checkAll` in `sw.js`); der Store hebt nur die angezeigte Versionsnummer. Installierte Fassungen bekommen die neue Datei also von selbst, wirksam beim nächsten Laden.
- 25.11., Phase 9 umgesetzt (`sperrzone-2`, Commits `85ec8f9` bis `349c974`). Nachbesserungen aus Phase 6: Pistole mit sichtbarem Magazin beim Nachladen; `koerper.fall` beim Aufschlag (0,55 s, auf die Knie 0,80 s nach dem Tod); die fallende Waffe schlägt mit `granate.aufprall.<grund>` in halber Lautstärke auf; Ärmel mit Manschette und Falte. Texte: Store-Eintrag 2.0, README, Tastenbelegung vollständig, Inhaltsübersicht. Store-Update im Browser geprüft (11/11): eine installierte 1.0 bekommt „1.0 → 2.0" angeboten, das Spiel startet aus dem Store als 2.0.
- 25.11., Phase 9, Lautheits-Abgleich: alle 114 Rezepte gemessen (`out/abschluss/lautheit.md`), **kein Pegel geändert**. Neun Rezepte liegen mehr als 6 dB neben dem Band ihrer Gruppe, keines als klarer Ausreißer (gemischte Gruppen, kurze Klicks). Für die Hörprobe vorgemerkt: `zustand.piepen` (1,3 LU über der Pistole), `jet` (so laut wie ein Schuss), `leer` (10 LU unter der übrigen Mechanik), Zikaden (7 LU unter der übrigen Umgebung).
- 25.11., Phase 9, Leistung (Bildschirm 120 Hz, Gefecht mit Explosionen): Chromium „Hoch" und „Niedrig" auf beiden Karten 8,33 ms im Mittel, 95 % bei 9,9–10,3 ms, nichts über 17 ms. Firefox „Mittel" 104 (Frachthof) und 116 (Oase) Bilder je Sekunde, „Niedrig" 115 und 120. Echtes Safari: nicht gemessen, weil der Hilfsserver des Agenten beide erlaubten Tabs mit 403 beantwortete (zwei Tabs stehen offen); wird nachgeholt.
- 25.11., 03:04 Uhr, echtes Safari nachgemessen (ein neuer Tab, Fenster 1291×797 bei dpr 2, „Apple GPU"): in allen sechs Fällen (Hoch, Mittel, Niedrig × Frachthof, Oase) 60,0 Bilder je Sekunde, 16,67 ms im Mittel, `getError` 0, Konsole sauber, ein einziges verlorenes Bild (34 ms, Frachthof „Hoch"). Safari zeichnet die Seite auch auf dem 120-Hz-Bildschirm nur mit 60 Hz und rundet Zeitstempel auf ganze Millisekunden: das Tor „95 % unter 16,9 ms" lässt sich dort nicht anwenden (gemessen 18 ms durch die Rundung), das Tor „mindestens 45 Bilder je Sekunde" ist erfüllt. In Safari stehen drei Tabs „Sperrzone – Bildzeit (Selbsttest)" offen, die der Nutzer von Hand schließt.
- 25.11., Phase 9, Prüfläufe auf dem Endstand: `solo` Chromium, Firefox, WebKit je 56/56 (Firefox t4 im zweiten Versuch); `mp` Chromium und Firefox je 32/32; `spass` beide 39/39 (Firefox „rutschen" einmal rot, allein grün); `klang pruef` 29/29, `klang2` 44/44, `extra2` 6/6, `hoerprobe7` 3/3; `klang7` 42/44 (bekannter Bus-Regler-Fehler, dazu einmal Herzschlag 60 statt 75 je Minute, allein 5/5); `soak` Frachthof tdm/ffa/gg und Oase tdm/dom ohne Verletzungen; `bild5 fehler` Chromium und Firefox je 16/16; Galerie höchstens 0,08 % neben Phase 4; `noway`, `bgraw`, `freeze-raw`, `public-only` nicht schlechter als im Grundlauf.
- 25.11., Prüfordner: Der endgültige Prüfordner liegt in der Arbeitskopie `sz2` und passt zum Endstand (zum Beispiel erwartet `extra2.mjs` `nachladen.raus` bei 12 %). Er wird erst in den Hauptordner kopiert, wenn der Endstand auf `main` liegt.
