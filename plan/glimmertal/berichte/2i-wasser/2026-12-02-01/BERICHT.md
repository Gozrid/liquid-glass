# 2I-W · Wasserprobe am Hof · 02.12.2026

Basis `dba652e`, Branch `glimmer/2i-wasser`. Getrennte frische Profile `2i-wasser-a` und `2i-wasser-b`. macOS arm64, Node 26.13.1, Python 3.15.2 und Playwright 1.65.1 mit Chromium. Browser kopflos und stumm. Installation und Koop über die Store-App.

```sh
python3 -m http.server 8012 --bind 127.0.0.1 --directory "$PWD"
GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8012 \
  GLIMMER_PLAYWRIGHT="$(git rev-parse --path-format=absolute --git-common-dir)/../plan/glimmertal/tests/node_modules/playwright" \
  python3 -c 'import fcntl,subprocess,sys; f=open("/private/tmp/glimmertal-browser-2i.lock","a"); fcntl.flock(f,fcntl.LOCK_EX); sys.exit(subprocess.call(sys.argv[1:]))' \
  node plan/glimmertal/tests/browser/2i-wasser.mjs
node --test plan/glimmertal/tests/unit/
```

## Ergebnis

Zwei aufeinanderfolgende vollständige Browserläufe mit je 36/36 Prüfungen in 75,8 s und 75,5 s. Unit-Tests 446/446. Beide Browserkonsolen blieben ohne unerwartete Meldungen. Im letzten vollständigen Lauf benötigte das Gastprofil 48 ms vom letzten Klick am Fuß des Gefälles bis zum ersten gelesenen Ruhestand. Darin liegen die Übertragung des Blocks sowie bis zu etwa 40 ms Abfrageintervall. Anfangs je 54 Quellen in drei Teilstücken, 112 Wasserquads und ein gezählter Einsatz des Bachklangs mit Schleifenpegel 0,35.

| Verlauf | Weltzellen und Stufen | Wasserhash beider Geräte |
| --- | --- | --- |
| Bach | `(-10,19,12)` hat Stufe 8, künftige Grabenstrecke trocken | `w54-a60d0b18` |
| Obere Strecke | `x=-10, y=19, z=11…8` mit `7,6,5,4` | `w58-5505bb38` |
| Gefälle | Darunter `(-10,18,8)` mit Stufe 8 | `w59-a3831e07` |
| Langer Auslauf | `x=-11…-19, y=18, z=8` mit `7,6,5,4,3,2,1,0,0`. Über die Teilstückgrenze bei x = −16/−17. Die neun Zellen direkt darüber sind trocken. | `w66-256fe268` |
| Seitenarm durch B | `(-9,19,9)` und `(-8,19,9)` mit `4,3` | `w68-f021b528` |
| Grasblock im Einlass | `(-10,19,11)` verschlossen. Graben und Arm trocken, Bach wieder im Ausgangszustand. | `w54-a60d0b18` |
| Wieder offen, B lädt neu, B eröffnet an Tag 2 | Der offene Verlauf samt Arm bleibt erhalten. A und B haben je Zwischenstand denselben laufenden Fingerabdruck. | `w68-f021b528` |

A hackte und säte mit Q an `(-13,19,7)` und `(-10,19,0)` am sonnigen Tag 1. Beide legten sich in getrennte Betten und sahen die Morgenkarte. Auf beiden Geräten hatte nur die Karotte am Graben an Tag 2 einen Wachstumstag. Das Feld weitab blieb bei null. Die Tagesabrechnung rechnet die Nähe zu Wasser direkt als Wachstumsbedingung. Beide Datensätze blieben ohne den Kannenmarker `wet`.

Die Bilder `03-auslauf-A/B.jpg` zeigen den Zulauf und den Höhenwechsel an der Ecke. Im Blick von A ist das tiefer liegende Wasser am Steinbett entlang zu erkennen. Der direkte Bildvergleich `05-offen-A/B.jpg` zu `06-verschlossen-A/B.jpg` zeigt nach dem Setzen des Grasblocks ein trockenes Grabenbett und weiterhin den blauen Bach. In `08-gastgeberwechsel-A/B.jpg` sind Graben und Seitenarm wieder sichtbar. Die beiden trockenen Endzellen sind aus diesen Blickwinkeln nur eingeschränkt zu sehen. Ihre Stufe und ihre ausgeräumten Blöcke sind gemessen.

Keine Produktbefunde. Nicht geprüft wurden getrennte physische Geräte, hörbare Klangqualität und ein selbst gegrabener Kanal unter einem Steg. Der vorhandene Steg ist in der Bachaufnahme zu sehen. Rohdaten und Konsolenauswertung stehen in [messwerte.json](messwerte.json) und [protokoll.txt](protokoll.txt).
