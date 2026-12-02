# Glimmertal · Prüftor Hof

02.12.2026 · Auftragsbasis `dba652e`, Produktstand `3a9ab51` mit den integrierten Korrekturen für Regen und Klang sowie den neuen Gegenstandssymbolen.

## Aufruf aus dem Paket-Worktree

```sh
python3 -m http.server 8013 --bind 127.0.0.1 --directory "$PWD"
GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8013 \
  GLIMMER_PLAYWRIGHT="$PWD/../../../../../plan/glimmertal/tests/node_modules/playwright" \
  node plan/glimmertal/tests/browser/2i-hof.mjs
node --test plan/glimmertal/tests/unit/
```

Zwei frische, getrennte Chromium-Profile, stumm und kopflos, je 1280 × 800. Node 26.13.1 auf macOS arm64. Browserläufe über die gemeinsame lokale Prozesssperre. Einheitstests auf der Auftragsbasis 446/446 und auf dem geprüften Integrationsstand 452/452 bestanden.

## Ergebnis

| Lauf | Browserprüfungen | Laufzeit | Erstbeitritt | Gast lädt neu | Gastgeberin lädt neu | B übernimmt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 07 | 184/184 | 132,2 s | 240 ms | 158 ms | 149 ms | 157 ms |
| 08 | 184/184 | 131,8 s | 262 ms | 151 ms | 144 ms | 156 ms |

Beide Läufe hatten keine unerwarteten Konsolenmeldungen. Der letzte abgeglichene Kopf des Hofjahrs lag in beiden Läufen bei Revision 152. Beim Import ging die Musterwelt von Revision 40 auf 41, beim erneuten Öffnen war ihr Inhalt auf Revision 42 gleich und nach der Schlafprobe hatten beide Geräte Revision 51. Die Zeichenzeit `stats().frameMs` an den gespeicherten Bildern lag im letzten Lauf bei 0,19–0,33 ms, beim Huhn im Stall bei 0,23 ms und am Regenacker bei 0,29 ms. Die Landschaftsprobe maß am selben Weltpunkt die mittlere RGB-Farbe im Bild. Beim Wechsel von Frühling mit Nebel zu Sommer mit Regen änderte sie sich von [82,9 / 150 / 60,1] auf [61,1 / 124 / 41,1].

Die Bilder, Messwerte und das Protokoll aus Lauf 08 liegen in diesem Berichtsordner. [Messwerte](messwerte.json) · [Prüfprotokoll](protokoll.txt)

## Das geraffte Jahr

| Abschnitt | Handlung und Beobachtung |
| --- | --- |
| 1. Frühling | Im Store laden und über die Lobby beitreten. Hacken, säen, am Bach auffüllen und gießen. Verständliche Ablehnungen für leere Kanne und zu frühes Schlafen. |
| Erste Nacht | Beide öffnen die Versandkiste und bestellen gleichzeitig. Die Tafeln übernehmen die Abbuchung. Einmal aufstehen, in zwei Betten schlafen, Morgenkarten vergleichen und Saat sowie Futter abholen. |
| Wachstum und Verkauf | Den Acker am Bach über vier Wachstumstage verfolgen. Möhren ernten, vier Stück zur Kiste bringen, eine zurücknehmen und wieder hineinlegen. Die nächste Morgenkarte gleicht mit dem Guthaben ab. |
| Küche und Handwerk | Von Hand eine Werkbank und an einer Werkbank Zaun herstellen. Möhrensuppe am Herd kochen und nach Kraftverbrauch über das Inventar essen. |
| Tier und Wachnacht | Vom Erlös ein Huhn kaufen, am Trog aussetzen, füttern und streicheln. Eine Figur schläft, eine bleibt wach. Morgens das Ei einsammeln. |
| Jahreszeiten | Regen samt Nässe, Bildpartikeln und Klangschleife. Sommerwechsel mit Landschaftston, Musik und abgestorbener Möhre. Kalender über Herbst und Winter bis zum ersten Frühling im zweiten Jahr. |
| Unterbrechungen | Lautstärke einstellen, Gastprofil neu laden und wieder bewegen. Gemeinsam sichern und Gastgeberin neu laden. Die Kopie des bisherigen Gasts eröffnen, mit befüllter Versandkiste und Lieferung. |
| Ältere Welt | Weltdatei mit Inhaltsstand 1 importieren, Bach und Hofausstattung nach der Inhaltshebung prüfen. Aus derselben Kopie erneut eröffnen und einen Tag mit Ackern und Schlafen spielen. |

## Sichtprüfung

Keime und reife Möhren lassen sich an Größe und orangefarbener Wurzel unterscheiden. In der Schulteransicht kann die Figur ein Feld direkt vor ihr teilweise verdecken. Die Ich-Sicht zeigt sowohl den Acker als auch den Kontexthinweis gut. Das Huhn hebt sich mit hellem Körper und rotem Kamm vom Stall ab. Regen ist durch die Streifen sichtbar, die dunklere Erde fällt im Vergleich auf. Die Blüten auf der Frühlingswiese machen den Wechsel zum Sommer im gleichen Blickwinkel lesbar. Münzen, Datum, Wetter und Kraft bleiben am Fensterrand gut ablesbar. Versandtafel und Morgenkarte sind übersichtlich. Die erste Tierbestellung folgt erst nach dem Verkauf, weil 100 Startmünzen für ein Huhn zu 150 Münzen nicht reichen. [Pflanzenstufen](05-pflanzen-tag-6.jpg) · [Huhn](08-huhn.jpg) · [Morgenkarte mit Erlös](06-erloes.jpg)

## Befunde und Prüfgrenzen

- **Behoben · Regen.** Auf `dba652e` markierte `hof.js:136` nur von Hand gegossene Felder als nass. Kleinstfall ist ein ungegossenes Feld an einem Regentag. Erwartet sind nasse Erde und an diesem Tag kein Wasserverbrauch. `sim/farm.js:176` ließ den Gießversuch vorher zu. Mit `b764042` zeigten beide Profile das Feld am Regentag als nass, ohne die Kanne einzusetzen. Bildpartikel und Klangschleife waren aktiv.
- **Behoben · Herstellklang.** Auf `b764042` öffnet A mit Q ohne Ziel die Herstelltafel und klickt auf Werkbank und „Herstellen“. Der Zähler für `craft.make` soll bei beiden um eins steigen. Im Vorlauf stieg er bei A auf 2 und blieb bei B auf 0, nachdem A zuvor eine Suppe gekocht hatte. Die Revision aus `sim/crafting.js:89` enthält nur das Inventar. `audio/sounds.js:130–137` konnte daraus die Aktion beim Gast nicht bestimmen. Beim Abräumen einer abgestorbenen Möhre stieg vor der Korrektur ebenfalls nur As Ernteklangzähler, da die Gastseite die Revision als Hacken deutete (`audio/sounds.js:123–128`). Mit `3a9ab51` stiegen in beiden Läufen die jeweiligen Zähler auf beiden Geräten genau einmal.
- **Hinweis bei Regen auf dem geprüften Stand.** Auf eine unreife Möhre im Regen zielen. Das Bild zeigt nasse Erde, das Fadenkreuz schlägt weiterhin „Gießen“ vor (`hof.js:111–115`). Die Regel erlaubt den Gießvorgang in dieser Situation bereits nicht mehr (`sim/farm.js:173`). Die Integration hat den Hinweis anschließend in `30612ca` korrigiert. Diese beiden Browserläufe waren auf dem vorigen Stand. [Bildbeleg](10-regen.jpg)
- Beim Neuladen einer Seite pausiert die Gegenseite bis zum Wiederbeitritt. Das Tor prüft den Pausenablauf aus `session.js:582` und die anschließend wieder funktionierende Bewegung.

Der mitgelieferte Hof besitzt keinen Gärbehälter. Aufbau der Kupferkette bis zum Fass und Rezepte mit Wartezeit liefen außerhalb der Browserprobe. Die Regelprobe `unit/2i-jahr.test.mjs` deckt Ansetzen und Entnehmen ab. Weitere Tier- und Pflanzenarten, echte Geräte, Touch und hörbare Ausgabe lagen ebenfalls außerhalb dieses Laufs.
