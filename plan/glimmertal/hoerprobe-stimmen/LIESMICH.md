# Hörprobe: Stimmen für Lindhain

Angelegt am 22.12.2026. Probiert die Idee [Gebrabbel für die Bewohner](../../glimmertal-ideen.md#gebrabbel-für-die-bewohner) aus. Das Spiel selbst ist unverändert.

## Starten

Vom Wurzelverzeichnis der Arbeitskopie:

```sh
python3 -m http.server 8070 --bind 127.0.0.1 --directory "$PWD"
```

Dann <http://127.0.0.1:8070/plan/glimmertal/hoerprobe-stimmen/index.html> öffnen. Mit `?stumm` am Ende läuft alles ohne Ton.

## Dateien

- `stimme.js`: Text zu Lauten, Zeiten und Melodie, beide Klangarten, Werte je Stimme
- `index.html`: Bedienung. Eingestellte Werte merkt sich der Browser.
- `stimme.test.mjs`: reine Prüfungen, `node --test plan/glimmertal/hoerprobe-stimmen/stimme.test.mjs`
- `vendor/klatt-syn.js`: [klatt-syn](https://github.com/chdh/klatt-syn) 1.0.9 mit Teilen aus dsp-collection 1.0.1, MIT-Lizenz, mit esbuild zu einer Datei gebündelt (17 KB)

## Klangarten

| | Fließend (`klatt`) | Einzellaute (`forge`) |
|---|---|---|
| Erzeugung | Sprachsynthesizer, die Laute gehen ineinander über | je Laut ein kurzer Puffer aus `core/forge.js` |
| Fremder Code | klatt-syn | keiner |

## Geprüfter Stand am 22.12.2026

- 6 von 6 reinen Prüfungen bestanden: Lautregeln, lückenloser Text, Frage und Aussage, Pegel, Grenzwerte der Regler, Rauschen.
- Stumm in Chromium durchgespielt: Text läuft mit, Überspringen, Stimmen- und Klangwechsel, Regler, gemerkte Werte, Breite 390 px. Keine Fehlermeldungen.
- Ein Satz von knapp 5 Sekunden war in etwa 15 bis 20 ms berechnet.
- Der Klang wurde beim Bauen nur gemessen (Pegel je Laut, Spektrogramme). Angehört hat ihn die Person, die den Auftrag gab, siehe Rückmeldungen.

## Rückmeldungen

- 22.12.2026, „das hat so ein Rauschen mit dabei“: Ursache waren vor allem Zischlaute und Platzer (s, sch, ch, f, t, k), etwa ein Drittel der Sprechzeit, dazu leichter Hauch in der fließenden Stimme. Neuer Regler „Rauschen“ (`hiss`), Vorgabe 15 %, also gut 16 dB leiser als vorher. Weiche Stimme füllt die Zischlaute. Danach angehört: „so ist gut“.
