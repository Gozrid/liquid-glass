# Glimmertal · Prüfumgebung

Gemeinsamer Unterbau für alle Pakete. Die Seite selbst braucht keine Abhängigkeiten. Die Prüfungen brauchen Node und für Browserläufe Playwright. [Auftragsplan](../arbeitspakete.md) · [Verträge und Festlegungen](../technik.md) · [Ablage im Planordner](../../README.md)

## Einrichten ab frischem Checkout

Geprüft mit Node 26.13.1, Python 3.15.2, Playwright 1.65.1 (Chromium-Build 1255) auf macOS.

```sh
cd plan/glimmertal/tests
npm ci                      # installiert genau die Fassung aus package-lock.json nach node_modules/ (von Git ignoriert)
npx playwright install chromium   # lädt den passenden Browser, falls er unter ~/Library/Caches/ms-playwright/ noch fehlt
```

Liegt der Browser schon im Cache, genügt `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci`. Reine Node-Prüfungen unter `unit/` laufen ohne Installation.

## Server

Jede Arbeitskopie braucht ihren eigenen Server, der genau diese Kopie ausliefert. Im Hintergrund starten, in dieser Form:

```sh
python3 -m http.server <port> --bind 127.0.0.1 --directory <Wurzel der Arbeitskopie>
```

- Integration (Hauptarbeitsstand): **Port 8000**. Die beiden Läufe von 0A am 02.12.2026 liefen auf 8020 und 8008, weil 8000 zu dem Zeitpunkt von einem anderen lokalen Server des Nutzers belegt war. Jeder Laufbericht nennt die verwendete Adresse.
- Ist ein Port belegt, den fremden Prozess stehen lassen, einen freien Port nehmen und die Abweichung im Laufbericht festhalten.
- Pakete in eigenen Arbeitskopien: je ein freier Port ab 8001, vergeben von der Integration.

`lib.mjs` prüft vor jedem Browserlauf, dass unter `GLIMMER_URL` wirklich die Arbeitskopie aus `GLIMMER_ROOT` ausgeliefert wird.

## Aufrufe

Vom Wurzelverzeichnis der jeweiligen Arbeitskopie:

```sh
export GLIMMER_ROOT="$PWD"
export GLIMMER_URL=http://127.0.0.1:8001          # Port der eigenen Arbeitskopie

node --test plan/glimmertal/tests/unit/0b-w.test.mjs     # reine Prüfungen eines Pakets
node --test plan/glimmertal/tests/unit/                  # alle reinen Prüfungen
node --test plan/glimmertal/tests/unit/namen.test.mjs    # fehlende und doppelte Namen in allen Modulen, nach jedem Zusammenführen
node plan/glimmertal/tests/browser/0a.mjs                # Browserprüfung, legt berichte/0a/<lauf>/ an
```

Die Abnahme der Integration läuft im Hauptstand auf Port 8000:

```sh
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs   # Koop über den Store mit zwei Profilen
node plan/glimmertal/tests/browser/0e-offline.mjs                             # Offline-Start mit Worker
```

`0e-offline.mjs` startet einen eigenen Server auf einem freien Port (`GLIMMER_OFFLINE_PORT`, Vorgabe 8019) und beendet ihn vor dem zweiten Start. Die Netzsperre des Testbrowsers (`setOffline`) taugt dafür nicht, sie sperrt auch die Direktverbindung zwischen den Profilen.

| Variable | Bedeutung |
| --- | --- |
| `GLIMMER_ROOT` | Wurzel der Arbeitskopie, deren Code geprüft wird. Vorgabe: die Kopie, in der `lib.mjs` liegt. |
| `GLIMMER_URL` | Adresse des Servers dieser Arbeitskopie. Vorgabe `http://127.0.0.1:8000`. |
| `GLIMMER_PLAYWRIGHT` | Ordner eines installierten `playwright`-Pakets, falls `tests/node_modules` fehlt. |
| `HEADED=1` | Browser sichtbar starten. |
| `GLIMMER_TON=1` | Ton einschalten. Alle Läufe sind sonst stumm. |

## Browserprüfungen mehrerer Arbeitskopien

Laufen mehrere Pakete gleichzeitig, verfehlen Zwei-Profil-Läufe unter Last ihre Wegfristen. Einzelne Browserprüfungen deshalb unter der gemeinsamen Sperre starten, die auch der Treiber `phase2-pruefen.py` verwendet:

```sh
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/5i.mjs
```

Reine Node-Prüfungen unter `unit/` brauchen die Sperre nicht.

## Abnahme der Phase 2

Vom Wurzelverzeichnis der geprüften Arbeitskopie führt dieser Aufruf die Node-Prüfungen und alle Browserprüfungen nacheinander aus. Der lokale HTTP-Server muss laufen. In einer Nebenarbeitskopie kann `GLIMMER_PLAYWRIGHT` auf das installierte Paket im Hauptverzeichnis zeigen.

```sh
GLIMMER_URL=http://127.0.0.1:8011 python3 plan/glimmertal/tests/phase2-pruefen.py JJJJ-MM-TT-01
GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/phase2-pruefen.py JJJJ-MM-TT-02
```

Eine neue Laufkennung angeben. Dahinter lassen sich einzelne Prüfungen auswählen, etwa `unit 2i-wasser 2i-hof`. Jeder Lauf sammelt Aufrufe, Dauer, Ausgaben und Exitcodes unter `berichte/2i/<Laufkennung>/`. Die Browserprogramme schreiben Fotos und Messwerte zusätzlich unter ihrer Paketkennung. Eine gemeinsame Dateisperre lässt die Browserprüfungen der Arbeitskopien nacheinander laufen. `1n-idb` prüft die Wiederaufnahme mit IndexedDB, `0e-offline` startet seinen eigenen Server auf Port 8019.

## Prüfreihe für Phase 3

Für Phase 3 führt derselbe Treiber die bisherigen Browsertore und die vier neuen Prüfungen aus. Der folgende Aufruf wählt den Dorf-Rundgang mit Gastgeberwechsel, das Blütenfest, die Gemeinschaftstruhe und die Bedienprüfung für Desktop und Touch. Ohne die einzelnen Prüfungsnamen läuft die gesamte Reihe samt Hofjahr, Wasser und Modultests. Jeder Aufruf braucht eine freie Laufkennung unter `berichte/3i/`.

```sh
python3 plan/glimmertal/tests/phase2-pruefen.py --phase 3 JJJJ-MM-TT-01 3i-dorf 3i-fest 3m 3u
node plan/glimmertal/tests/browser/3i-update.mjs 61c83bd
```

Der zweite Aufruf installiert zuerst die Fassung 0.6 aus `beebe47` und dann die angegebene 0.7-Fassung. Dafür startet das Programm seinen eigenen Server auf Port 8037 und beendet ihn vor dem Offline-Neustart. [Abnahme und Belege](../berichte/3i/2026-12-03-05/BERICHT.md) · [Wiederholung des Updates](../berichte/3i-update/README.md)

Danach prüft dasselbe Programm den Tausch über den Service Worker auf einer nicht lokalen Adresse (`glimmer.test`, eigener freier Port): Übergang vom früheren Worker, Netzabriss, fehlende Datei, vollständige Suche, voller Speicher und Abbruch beim Tausch, zweites Fenster. Nur dieser Teil, ohne Sperre und mit einem Profil: `GLIMMER_3I_NUR=tausch node plan/glimmertal/tests/browser/3i-update.mjs <Zielcommit> [Ausgangscommit]`.

## Pixeloberfläche 3UI

```sh
node plan/glimmertal/tests/browser/3ui.mjs
node plan/glimmertal/tests/browser/3ui.mjs --hochformat
node plan/glimmertal/tests/browser/3i-update.mjs 68659d0 714fd75
```

Der lokale Store auf Port 8000 installiert die App in zwei frische Prüfprofile. Der Lauf lädt den [Hofexport aus 0.7](fixtures/saves/lindhain-0.7.glimmertal.world), verbindet die Profile und bedient Baumeister, Inventar und Dorfgespräch. Desktop und simuliertes Tablet erhalten eigene Bilder und Messwerte unter `berichte/3ui/<Laufkennung>/`. Die Option `--hochformat` dreht die simulierte Tablet-Fläche von 1180 × 820 auf 820 × 1180 CSS-Pixel. Die Phase-3-Prüfreihe enthält den Durchlauf im Querformat. Der dritte Aufruf spielt das Store-Update von 0.7 auf 0.7.1 an einem eigenen Ursprung durch und startet den bebauten Hof anschließend mit beiden Profilen offline.

## Vollbild

```sh
GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/vollbild.mjs
```

`browser/fenster.mjs` prüft die Fenster von fableOS beim Drehen und auf der Handyfläche, dazu alle Touch-Flächen einer Partie am iPad in beiden Lagen:

```sh
GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/fenster.mjs
```

`browser/b6-entwurf.mjs` prüft im Baumeister die Fragen bei „Testwelt“ und „Menü“ und das stille Sichern beim Schließen des Fensters, mit einem Profil.

Drei Teile mit eigenen Profilen laufen gleichzeitig: Menüs und System, Partie zu zweit mit Touch, Ablehnung durch den Browser. Wie der Browser selbst auf Esc reagiert, lässt sich mit Playwright nicht prüfen. [Bericht](../berichte/vollbild/2026-12-22-01/BERICHT.md)

## Tafeln und Spielmenü (Korrekturen B2, B5, B11, B20)

```sh
node plan/glimmertal/tests/browser/k04-tafeln.mjs                                                              # ein Profil, gut eine Minute
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k04-partie.mjs [b2] [gegenprobe] [b20] [b5] [sichern] [szene] [abspann]   # zwei Profile
```

Beide drücken Knöpfe, während die Tafel neu zeichnet. Die Gegenprobe ersetzt `ui/patch.js` durch einen Neubau wie vor der Korrektur und muss Klicks verlieren. „szene“ öffnet das Menü vor und während einer Szene, auf beiden Seiten, im Fenster und im Vollbild. „sichern“ lässt die andere sichern, während das Menü offen ist, danach folgen Pause, Verbindungsende und Verlassen. „abspann“ beginnt den Abspann über dem offenen Menü.

## Bedienung lernen (Korrekturen B17, B9, B12, B4, B10, B7)

```sh
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k10.mjs [b17] [b9] [b12] [b4] [b10] [b7]   # Computer und Tablet, rund zehn Minuten
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k11.mjs [g1] [b1] [b16] [g24] [g7] [hut] [bild]   # Computer und Tablet, rund zehn Minuten
```

Spielt die sechs Hinweise mit Tastatur und mit Touch durch, lädt neu, öffnet die Seite „Steuerung“ und liest den Schritt im Altwald. Dazu der Figuren-Editor beim ersten Betreten, auch nach der Ankunftsszene, die Morgenkarte mit gehaltenem W und bei offenem Menü und der Abspann nach einer Szene. Alle anderen Tore setzen `glimmer.hilfe` auf `off` (`lib.mjs`). Wer Hinweise und Editor sehen will, öffnet den Kontext mit `hints: true`.

## Dorf, Auftakt und Heimkehr (Korrekturen G8, G4, G11, G19)

```sh
node --test plan/glimmertal/tests/unit/k28.test.mjs                                                            # ohne Browser, rund 20 Sekunden
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k28.mjs [ole] [brannik] [fest] [jahr]   # Computer und Tablet
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k29.mjs [prolog] [abend] [probe] [loch] [boden] [nacht] [stoff] [flicken] [karte]   # Computer und Tablet
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k32.mjs [feste] [danach] [linden] [woche]   # Computer und Tablet
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k33.mjs [fahrt] [erste] [ruhe] [szene] [dorf]   # Computer und Tablet
```

Wer in einem Browsertor durch ein Kapitel geht, löst Auftakt und Heimkehr mit `visit(pair, kapitel, schritt)` aus `browser/dorf-hilfen.mjs`. Für reine Prüfungen spielt `partie()` aus `fixtures/geschichte.mjs` die ganze Geschichte mit den echten Regeln, `atStep(kapitel, schritt)` liefert den Stand mittendrin.

## Rätsel zu zweit (Korrekturen G2)

```sh
node --test plan/glimmertal/tests/unit/k30.test.mjs                                                            # ohne Browser
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k30.mjs [pegel] [gatter] [irrlicht] [szene] [akkord]   # Computer und Tablet
```

Wer an einem der vier Rätsel vorbei muss, löst es in reinen Prüfungen mit `solvePuzzle(run)` aus `raetsel.mjs` und im Browser mit `puzzleTogether(pair, …)` aus `browser/raetsel-hilfen.mjs`. Beide senden echte Aktionen. Eine Simulation mit Rätselschritten braucht `createPuzzleSystem` in `systems`.

## Ton nach Unterbrechungen (D1)

```sh
GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/d1.mjs
```

Zwei frische Profile, stumm. Hält den Audiokontext von außen an und holt ihn mit Taste, Tipp und Rückkehr zurück, misst den Pegel in Pause, beim Sichern (`keep`) und nach einem Verbindungsverlust. Der Messknoten sitzt vor der Stummschaltung. Hintergrund ist nachgestellt, Anruf und Bildschirmsperre brauchen echte Geräte. [Bericht](../berichte/d1/2026-12-24-01/BERICHT.md)

## Bild und Grafik (D3, D4, D7 bis D10, D12)

```sh
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/k16-bild.mjs                                          # ein Profil; größe | seite wählt einen Teil
GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k16-partie.mjs  # zwei Profile
```

`k16-bild` misst am Fenster das Flackern beim Ziehen und auf der Prüfseite Dunst, Unterwasserbild, stillen Worker, Figuren und Sichtweite. `K16_APP=<Wurzel>` lädt eine andere Fassung der App für den Vergleich vorher und nachher. `k16-partie` spielt zu zweit, B als nachgestelltes Handy: Sichtweite im Spielmenü und nach dem Neustart, weite Sicht in Szenen samt Rückkehr zum Gerätewert, Grafikverlust mit Rückkehr, Tafel, Hintergrund und Neuladen. Die Bildrate auf echten Geräten misst beides nicht.

## Ton aus dem Worker, Regen und Donner (D2, D11)

```sh
GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/d2.mjs
GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/d11.mjs
```

`d2` misst mit dem Profiler, wie lange der Hauptfaden am Ton rechnet, und die Bildlücken bei der ersten Eingabe und auf dem Weg in den Stollen (`D2_NUR_MESSEN=1`: nur messen, auch auf einem alten Stand). Dazu ein Gastgerät ohne Worker und ein Rundgang durch alle Musikorte. `d11` zählt an einem Gewittertag Blitze im Bild und Donner im Ton. Die Last des Rechners steht bei den Messwerten. Berichte: [D2](../berichte/d2/2026-12-24-02/BERICHT.md), [D11](../berichte/d11/2026-12-24-01/BERICHT.md)

## Cutscenes

```sh
node plan/glimmertal/tests/szenen/pruefen.mjs alle                                                    # Sekunden, ohne Browser
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/szene.mjs <szene>…          # Szenentor
python3 plan/glimmertal/tests/phase2-pruefen.py --phase 8 JJJJ-MM-TT-01                                # alles, dazu cs-system, cs-werkstatt, cs-prolog, cs-spiegelsee, cs-finale, cs-abnahme, szene probe, vollbild und die Tore mit echter Bedienung
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/cs-abnahme.mjs                # Gesamtabnahme: Kampf, friedlich, alte Welten, etwa 80 Minuten
node plan/glimmertal/tests/szenen/texte.mjs                                                            # alle gesprochenen Texte am Stück
GLIMMER_SZENEN=1 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/4i.mjs      # ein beliebiges Tor mit laufenden Szenen
```

[Anleitung](../szene-schreiben.md) · [Werkzeuge im Vertrag](../technik.md#17--cutscenes-23122026). Alle übrigen Tore laufen mit ausgeschalteten Szenen (`localStorage['glimmer.scenes'] = 'aus'`, gesetzt in `lib.mjs`), damit keine Szene ihre Abläufe unterbricht. `openContext(browser, { scenes: true })` schaltet sie ein. **Kein Tor muss für Szenen geändert werden:** Mit `GLIMMER_SZENEN=1` laufen sie auch in den übrigen Toren, und der Szenenlotse in `lib.mjs` überspringt sie für beide. Szenen mit einer Entscheidung spielt er mit der richtigen Antwort durch. `GLIMMER_SZENEN=ganz` spielt alles durch und braucht länger.

## Korrekturen: Sichern, Pause, Abschied, Start

```sh
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k02.mjs            # alles, etwa fünf Minuten
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k02.mjs pause szene   # einzelne Teile
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k17.mjs            # Bildrate, Vorausrechnen, Bewohner, Kamera, Gefallene, etwa fünf Minuten
node plan/glimmertal/tests/browser/k20.mjs                                                     # Anzeigen und Touch-Flächen am Handy hochkant in sieben Größen, ein Profil ohne Partie, unter einer Minute
```

Das Tor bildet eine verdeckte Seite nach: `visibilityState`, `visibilitychange` und angehaltene Bildschleife. Teile: `sichern`, `gestalten`, `pause`, `abschied`, `start`, `szene`, `ausfall`, `ausfallszene`. Die letzten beiden trennen die Leitung über `router.mjs`, während gebaut, gesichert oder eine Szene gezeigt wird.

## Echte Bedienung

```sh
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-maus.mjs      # zwei Computer
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-touch.mjs     # Computer und Tablet, mit Drehen
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-kampf.mjs     # fünf Wächter, ein Kampf mit Waffen und eine Nebengeschichte, einzeln: altwald … finale, waffen, nebengeschichte
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-dorf.mjs      # Wunsch, Vorhaben und Einzelstück, mit einer Nacht
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-raetsel.mjs   # vier Rätsel zu zweit, einzeln: spiegelsee, kammgebirge, daemmermoor, finale
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-stoff.mjs     # Langlauf, etwa eine Stunde, nur auf eigenen Aufruf
GLIMMER_GEGENPROBE=ohne python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-maus.mjs   # muss rot enden
python3 plan/glimmertal/tests/phase2-pruefen.py --phase 8 JJJJ-MM-TT-01 vollbild echt-maus echt-touch echt-router echt-kampf echt-dorf echt-raetsel
```

Die Tore `echt-*.mjs` spielen zu zweit wie am Gerät: Maus, Tasten und Klicks am Computer, Finger am Tablet. Grundlage ist `browser/echt.mjs`, die Funktionen stehen dort im Kopf. Ein neues Tor sieht so aus:

```js
import { aim, finish, fromStore, player, press, setBlock, together, tries, view, walk } from './echt.mjs';

const A = await player(browser, { name: 'A' }), B = await player(browser, { name: 'B', touch: true });
await Promise.all([fromStore(A), fromStore(B)]);
await together(A, B, 'Probe');                       // danach stehen beide frei im Bild
await walk(A, [6, 20, -2]);                          // Tasten und Maus am Computer, Knüppel und Daumen am Tablet
await setBlock(A, [6, 19, 0], 'block.plank');
await tries('B: Kiste öffnen', async () => {         // eigener Schritt: fn wirft, wenn er misslingt
  await aim(B, [-4, 20, -5]);
  await press(B, 'use');
  if (!await view(B, 'crate', 4000)) throw new Error('geht nicht auf');
});
process.exit(await finish(t, run, metrics, logs, 'node …') ? 1 : 0);
```

- **Lesen ja, handeln nein.** `read()` und `seen()` geben vom Prüfhaken der Partie nur die Auskünfte aus `READABLE` heraus. Verboten sind `debug.look`, `act`, `request`, `move`, `slot`, `setClock` und die Hilfen, die darauf bauen: `lookAt`, `aimCell`, `go`, `stride`, `walkTo`, `clockTo`, `replaceWorld`, ebenso selbst erzeugte Ereignisse. `unit/echt.test.mjs` durchsucht alle `echt*.mjs` danach. Gelesen wird nur über `read()` und `seen()`, die Auskünfte heißen dort immer `d`. `dbg` und `ses` sind verboten, ebenso `element.click()` in der Seite. Aus anderen Hilfsdateien darf nur kommen, was die Prüfung unter `IMPORTS` nennt. Wer wirklich an `read()` vorbei muss, trägt die Stelle dort wörtlich unter `EXACT` ein, das Router-Tor hat zwei solche `ses`-Aufrufe.
- **Versuche zählen.** Jeder Schritt läuft über `tries()`. Misslingt er dreimal, ist er rot und mit ihm das Tor, auch wenn ein äußerer Schritt oder das Tor selbst den Fehler abfängt. Jedes Tor endet deshalb über `finish()`. `free()` schließt jede Tafel in einem eigenen Schritt. Wiederholungen stehen mit Grund im Protokoll und in `messwerte.json`. Nachziehen des Blicks und Lenken beim Laufen gehören zur Bewegung und zählen nicht.
- **Auf Zustände warten.** Feste Zeiten gibt es nur, wo die Dauer selbst zur Bedienung gehört, etwa die 150 ms eines Mausklicks.
- **Figuren-Editor (B10).** `together()` sieht im ausgelieferten `play.js` nach, ob das Spiel beim ersten Betreten nach der Figur fragt. Wenn ja, muss der Editor in einer neuen Welt auf beiden Geräten kommen, sonst bricht das Tor rot ab. Ohne die Frage laufen nur Gegenproben mit älteren Ständen, das steht dann im Protokoll.
- **Texte ändern sich.** Knöpfe und Tafeln über `data-act`, `data-key` und `data-view` ansprechen, nicht über den Wortlaut.
- `echt-maus` zählt 40 Klicks in Tafeln, während die andere läuft, und wiederholt keinen. Die Pausen dazwischen wechseln, damit die Klicks nicht im Takt des Neuzeichnens liegen, und das Tor ist rot, wenn zu wenige Klicks in ein Neuzeichnen fielen. Es sichert [B2](../korrekturen.md#b2), `echt-touch` mit dem Drehen [B3](../korrekturen.md#b3).
- `echt-kampf` besiegt die Wächter (W2) mit Maus und Fingern: ausweichen über `steer()`, ohne sich umzudrehen, dann „Abbauen“. Wohin die Figuren laufen, entscheidet `moveOf` aus `tests/waechter.mjs`. Es ist rot, wenn jemand fällt, eine der beiden nie trifft, ein Gegenstand fehlt, die Kraft nicht zu Schlägen und Treffern passt oder das Kapitel am Leuchtpunkt danach nicht weitergeht. In fünf Kämpfen schlagen beide mit der bloßen Hand und stehen schon beim Wächter. In der Station `waffen` laufen sie am Spiegelsee 19 Blöcke weit hin und schlagen mit Kupferschwert und Wanderstab. Sie ist auch rot, wenn ein Schlag nicht so viel aus der Schale bricht oder Kraft kostet, wie die Waffe hat. Die letzte Station führt Heddas Nebengeschichte bis zur Belohnung.
- `echt-dorf` erfüllt einen Wunsch aus beiden Taschen, zahlt den Rest für ein Vorhaben ein, kauft Fabius' Einzelstück und sieht nach einer Nacht im Bett, ob die Laternen stehen (G25).
- `echt-raetsel` löst die vier Rätsel (G2) mit Maus und Fingern. Die beiden handeln nach den Anzeigen: Am See sagt jede den Pegel an ihrem Ufer an, im Moor nennt nur die Sehende den Ort des Irrlichts. Es ist auch rot, wenn das Gatter ohne Halterin offen steht oder eine Harfe allein als Akkord zählt.
- `echt-stoff` verdient in der Musterwelt `lindhain-drei-gaben-0.9` zwei Stoff für den Ballon (H2): Saat kaufen, hacken, gießen, ernten, bei Rosweth verkaufen, bei Fabius einkaufen, dazu Jorins Auftrag und ein Geschenk. Die Tage vergehen in echter Zeit und enden im Bett, ab 12 Uhr wie im Spiel (H17). Tag, Münzen und Stoff jedes Abends stehen in `messwerte.json`. Es läuft in keiner Stufe von `phase2-pruefen.py` mit.

Die übrigen Tore kommen über `browser/waechter-hilfen.mjs` an einem Wächter vorbei (`fight`, `vote`, `calmDown`), Paketseiten ohne laufende Uhr über `pages/waechter-seite.mjs`. `browser/k27.mjs` zeigt Kampf, Kopfschütteln und Verneigung auf beiden Geräten.

Echte Finger, Safari, das iPad und zwei Internetanschlüsse gehören weiter zur Geräteabnahme 0T.

## Codetausch und Aussetzer über zwei Router

```sh
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-router.mjs                              # etwa sechs Minuten
GLIMMER_GEGENPROBE=ohne python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-router.mjs      # muss rot enden
```

Zwei Kontexte auf einem Rechner erreichen sich direkt und zeigen deshalb nicht, was zwischen zwei Internetanschlüssen passiert. `router.mjs` bildet beide Router mit örtlichen UDP-Anschlüssen nach: Herein kommt nur, was in den letzten 30 Sekunden von innen angefragt wurde. Teil 1 prüft `createPeer` in Chromium und Firefox mit 5, 20, 90 und 300 Sekunden zwischen Antwortcode und Einlösen, Teil 2 geht über Store und Lobby, danach fällt die Leitung 10 und 150 Sekunden aus. Teil 3 trennt laufende Verbindungen für 5 bis 100 Sekunden, für Firefox zählen nur die Ausfälle bis 20 Sekunden. Alle Wartezeiten laufen nebeneinander. Firefox zählt nur mit, wenn Playwright ihn auf dem Rechner hat. `GLIMMER_WARTEN=5,20` und `GLIMMER_AUSFALL=5,10` kürzen Wartezeiten und Ausfälle, `GLIMMER_TEIL=1`, `2` oder `3` wählt einen Teil, `GLIMMER_GEGENPROBE=<Commit>` nimmt `net/peer.js` aus diesem Commit. Safari, echte Router und das iPad im Messenger gehören weiter zur Geräteprobe 0T.

## Aufbau

```text
browser/echt.mjs               echte Bedienung mit Maus, Tasten und Fingern für die Tore echt-*.mjs
router.mjs                     zwei nachgebildete Internet-Router für den Codetausch
lib.mjs                        Serverprüfung, stumme Browser, Kontexte und Profile, fableOS bedienen, Berichtsordner, Zähler
fixtures/index.mjs             Prüfdaten in Node laden: testBlocks, edgePlace, actionsScript, checkpointFor
fixtures/blocks-v1.json        Testpalette: block.air, block.grass, block.stone, block.plank (mit Feld light)
fixtures/place-edge-v1.json    Ort über zwei Teilstücke mit Anker door, dazu Prüfwelten und erwartete Werte
fixtures/actions-v1.json       konkurrierende und wiederholte Bauwünsche mit erwarteten Ergebnissen
fixtures/transport.mjs         steuerbarer Testtransport mit der Schnittstelle von net/peer.js
fixtures/memory-store.mjs      Speicherersatz mit der Schnittstelle von save/world-store.js (technik.md 9.2)
fixtures/store-contract.mjs    Prüfreihe des Speichervertrags, läuft in Node und im Browser gegen Ersatz und echten Speicher
fixtures/fake-db.mjs           Ersatz-Datenbank für Node mit der tx-Schnittstelle aus save/db.js, Fassung 2 (1B)
fixtures/fake-idb.mjs          Ersatz für indexedDB in Node unter dem echten save/db.js: Verbindung trennen, Öffnen und Schreiben scheitern lassen
fixtures/saves/                ab Phase 1: Musterwelten je Speicherformat (world-v1) und fableOS-Sicherungen (backup-v1)
fixtures/saves/welten-1.1.make.mjs   erzeugt die Musterwelten tal-*-1.1 mit dem Code der Fassung 1.1 (technik.md 18.4)
fixtures/backups/              kleine fableOS-Sicherungen für das Prüftor Systemsicherung: alt-ohne-abschnitt.json, mit-abschnitt.json (make.mjs)
szenen/                        Prüfwelten, reine Szenenprüfung, Bildhinweise und Probeszenen (Cutscenes)
unit/<paket>.test.mjs          reine Funktionen, Serialisierung, deterministische Regeln (node --test)
browser/<paket>.mjs            Prüfungen mit echter App oder Paket-Testseite
browser/pages/<paket>.html     Paket-Testseite, die Produktionsmodule über relative Pfade lädt
../berichte/<paket>/<lauf>/    BERICHT.md, Protokoll, Messwerte, Sichtbelege (Laufkennung JJJJ-MM-TT-NN)
../.lokal/                     Arbeitskopien und Browserprofile, von Git ignoriert
```

## Unterbau in `lib.mjs`

- `assertServer()` bricht mit Startanleitung ab, wenn der Server fehlt oder eine andere Kopie ausliefert.
- `launch()` startet Chromium stumm und mit WebGL 2 ohne Fenster. `openContext(browser, { tag })` liefert einen frischen Kontext mit leerem Speicher. Zwei Kontexte sind zwei getrennte Spielerinnen.
- `openProfile(name, { fresh })` öffnet ein dauerhaftes Profil unter `.lokal/profile/<name>/`. Für Neustartprüfungen das Profil schließen und mit demselben Namen wieder öffnen.
- `desktop(page)` öffnet fableOS. `storeInstall(page)` geht den Weg einer Spielerin: App Store → Spiele → Glimmertal → „Laden“ → „Öffnen“. `devApp(page)` öffnet die App direkt für Paketprüfungen. `closeApp(page)` schließt das Fenster.
- `inApp(page, fn, arg)` führt `fn(haken, arg)` in der Seite aus. `haken` ist `_glimmer` des offenen Fensters (`{ session, … }`). `inRegistry(page, fn, arg)` greift auf die Registry von fableOS zu.
- `shippedParts()` und `catalogEntry()` vergleichen die Dateien unter `store/apps/glimmer/` mit `parts` im Katalog.
- `runDir(paket)` legt den Berichtsordner des Laufs an. `tally()` zählt Prüfungen und wertet gesammelte Konsolenmeldungen aus.
- `mod('glimmer/versions.js')` liefert die Adresse eines App-Moduls für `import()` in Node.

## Regeln für alle Läufe

- **Stumm.** `launch` und `openProfile` starten mit `--mute-audio` und hängen `MUTE` als Init-Skript ein. Wer einen Kontext von Hand anlegt, ruft `ctx.addInitScript(MUTE)` selbst auf.
- **Getrennte Speicher.** A und B sind zwei Kontexte oder zwei Profile. Codes wandern über die Lobby von einem zum anderen.
- **Belege aufbewahren.** Jeder Lauf schreibt Aufruf, Umgebung, Ergebnis und Belege in seinen Berichtsordner und wird mit der Lieferung eingecheckt.
- **Reine Module.** `world/`, die Rechenregeln in `sim/`, `render/mesh.js`, `place-format.js`, `builder/draft.js`, `net/protocol.js` und `versions.js` müssen sich in Node ohne DOM laden lassen.

## Gelerntes aus früheren Vorhaben

- Der Testtreiber hält jede Seite künstlich sichtbar. `document.hidden` und angehaltene Bildschleifen lassen sich damit nicht prüfen.
- Das Bild einer WebGL-Fläche lässt sich nur innerhalb eines `requestAnimationFrame` auslesen.
- WebRTC zwischen zwei Chromium-Kontexten auf demselben Rechner funktioniert mit `iceServers: []`. Das WebKit des Testtreibers findet keine Verbindungswege.
- Chromium nennt lokale Adressen in WebRTC als mDNS-Namen (`….local`). Am Abend des 02.12.2026 löste dieser Rechner sie nicht mehr auf: Jede Prüfung mit zwei Profilen blieb 20 Sekunden in der Lobby, auch am unveränderten Hauptstand, und selbst zwei Verbindungen in einer Seite kamen nicht zustande. `lib.mjs` startet Chromium deshalb mit `--disable-features=WebRtcHideLocalIpsWithMdns` (echte lokale Adressen). `GLIMMER_MDNS=1` prüft mit Chromiums Vorgabe. Ob zwei echte Geräte im selben Netz einander über mDNS finden, gehört zur Geräteprobe 0T.
- In zsh bricht ein Dateimuster ohne Treffer die ganze `&&`-Kette ab. Muster in Anführungszeichen setzen.
- Ein offenes App-Fenster kann den Store verdecken. `storeInstall` holt den Store deshalb nach vorn.

## Prolog und Altwald

Die Paket-Prüfszene für zwei Figuren ist unter `http://127.0.0.1:8000/plan/glimmertal/tests/browser/pages/4g.html` spielbar. Die Ortswahl verkürzt Wege für die Kapitelprüfung. Die Store-Abnahme eröffnet über `os.html` eine reguläre Partie mit eigener Welt und zwei Profilen.

```sh
env -u HEADED python3 plan/glimmertal/tests/phase2-pruefen.py --phase 4 JJJJ-MM-TT-01 unit 4g 4u 4p 4i
env -u HEADED node plan/glimmertal/tests/browser/3i-update.mjs e139002 8970878
```

Der erste Aufruf prüft beide Wächterpfade in der Szene, Tagebuch und Karte, das Öffnen und Spielen bebauter Alt-Höfe sowie die neue Partie über WebRTC. Der zweite installiert 0.7.1 und aktualisiert auf 0.8. Für den Offline-Neustart beendet der Treiber seinen eigenen Server auf Port 8037. [Bedienung der Prüfszene](../berichte/4g-szene/README.md)
