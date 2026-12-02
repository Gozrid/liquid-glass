# 1I · Phase 1 zusammengeführt und abgenommen · 2026-12-02-10

**Anlass:** Verdrahtung der Phase 1 und die drei Prüftore aus dem Spielplan (Lichtprobe, Abnahme über zwei Tage, Systemsicherung) in den Hauptstand nehmen und dort wiederholen. **Ergebnis:** bestanden. Phase 1 ist lokal abgenommen, die Store-Fassung ist 0.4. Offen bleibt die Wiederholung auf dem Gerätepaar (0T).

Zusammengeführt: `glimmer/1i` bei `d7993e3` in `main` als `9a30ba1` (`--no-ff`). Integrationsadresse `http://127.0.0.1:8000`, Chromium aus Playwright, stumm.

## Was dazukam

- **Sitzung und Partie.** Weltliste im Startmenü mit dauerhaftem Speicher, Journal bei jedem Delta, Schnappschuss bei Pause und Verlassen, „Gemeinsam sichern“, Wahl bei auseinandergelaufenen Ständen, Figuren-Editor, Uhr, Himmel, Punktlichter, Gesten, Inventar, Bauvorschläge, Foto.
- **fableOS-Sicherung.** `assets/js/os/apps/settings.js` legt den Glimmertal-Abschnitt in die Sicherung und spielt ihn vor dem Neustart ein. Der Dialog nennt, was ersetzt und was gelöscht wird.
- **Probestollen** als zweiter Ort am Ende des Hofwegs, für die Lichtprobe.
- **Drei Prüftore** als eigene Pakete: [Lichtprobe](../../1i-licht/2026-12-02-01/BERICHT.md), [Abnahme](../../1i-abnahme/2026-12-02-01/BERICHT.md), [Systemsicherung](../../1i-sicherung/2026-12-02-01/BERICHT.md).

## Korrekturen aus den Prüftoren

- **Licht an der eigenen Figur** auf Radius 6 und Stärke 0,45 angehoben. Mit 4,5 und 0,3 blieben Boden und Wand des Stollens in Griffweite unter der geforderten Helligkeit.
- **Eigene Figur verbergen.** Steht die Schulterkamera näher als 1,2 Blöcke am Kopf, zeichnet die Partie die eigene Figur nicht. Vorher verdeckte sie im engen Gang das Bild.
- **Weltliste.** Eine Welt, die gemeinsam gesichert und danach allein weitergespielt wurde, heißt jetzt „gemeinsam gesichert, danach hier weitergespielt“. Vorher stand dort „nur auf diesem Gerät“. Beide Prüftore fanden den Fehler unabhängig, übernommen ist die Fassung der Abnahme.
- **Einstellungen.** Hinweise zur Sicherung bleiben 12 Sekunden stehen, technische Einzelheiten gehen in die Konsole. Der Export warnt nur bei installiertem Glimmertal vor einem nicht ladbaren Modul.
- **Umarmung.** Sie findet die Partnerin auch, wenn diese in der Ich-Sicht verborgen ist. Dafür sind je zwei Zeilen in `render/actors.js` und `render/renderer.js` (Eigentümer R) geändert, geprüft in `browser/1r.mjs`.

## Prüfumgebung

Am Abend des 02.12.2026 kamen plötzlich keine Verbindungen zwischen zwei Profilen mehr zustande, auch im unveränderten Hauptstand. Ursache: Chromium versteckt lokale WebRTC-Adressen hinter mDNS-Namen, und dieser Rechner löste sie nicht mehr auf. Die Prüfungen starten Chromium seitdem mit echten lokalen Adressen (`tests/lib.mjs`, abschaltbar mit `GLIMMER_MDNS=1`). Das Spiel selbst ist unverändert. Ob mDNS zwischen zwei echten Geräten trägt, klärt 0T.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/        # 226 von 226
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/<prüfung>.mjs
```

| Prüfung | Ergebnis | Lauf |
| --- | --- | --- |
| `1i-licht.mjs` Lichtprobe | 79 von 79 | [1i-licht/2026-12-02-02](../../1i-licht/2026-12-02-02/protokoll.txt) |
| `1i-abnahme.mjs` Abnahme über zwei Tage | 92 von 92 | [1i-abnahme/2026-12-02-02](../../1i-abnahme/2026-12-02-02/protokoll.txt) |
| `1i-sicherung.mjs` Systemsicherung | 67 von 67 | [1i-sicherung/2026-12-02-02](../../1i-sicherung/2026-12-02-02/protokoll.txt) |
| `0e.mjs` Koop über den Store | 75 von 75 | [0e/2026-12-02-16](../../0e/2026-12-02-16/protokoll.txt) |
| `0e-offline.mjs` | 13 von 13 | 0e/2026-12-02-17 |
| `0e-ablage.mjs` | 19 von 19 | 0e/2026-12-02-18 |
| `0d-n.mjs` Verbindung | 54 von 54 | 0d-n/2026-12-02-05 |
| `1n.mjs` Wiederaufnahme, flüchtiger Speicher | 27 von 27 | 1n/2026-12-02-03 |
| `1n.mjs` mit `GLIMMER_STORE=idb` | 27 von 27 | 1n/2026-12-02-04 |
| `1u.mjs` Bedienung | 130 von 130 | 1u/2026-12-02-03 |
| `1r.mjs` Darstellung | 33 von 33 | 1r/2026-12-02-03 |
| `1p.mjs` Weltspeicher | 58 von 58 | 1p/2026-12-02-04 |
| `1b.mjs` Sicherung | 43 von 43 | 1b/2026-12-02-03 |
| `1i-start.mjs` Startmenü | 24 von 24 | [dieser Ordner](protokoll.txt) |
| `0a.mjs` Store | 17 von 17 | 0a/2026-12-02-07 |
| `0b-r.mjs`, `0b-u.mjs` | 36 von 36, 75 von 75 | 0b-r/2026-12-02-07, 0b-u/2026-12-02-05 |
| `0c-b.mjs`, `0c-p.mjs` | 84 von 84, 64 von 64 | 0c-b/2026-12-02-09, 0c-p/2026-12-02-06 |

Zusammen 1017 Einzelprüfungen im Browser, keine fehlgeschlagen.

## Vertrag

Nachgeführt in [technik.md](../../../technik.md): 9.4 (Licht an der eigenen Figur, `actors[].hidden`, Prüfhaken `view` und `scene`), 9.11 (Weltliste, Einstellungen, Prüfungen, offene Punkte).

## Offen

- **Geräte.** iPad, Touch am echten Gerät, WebKit, Firefox und zwei getrennte Rechner sind nicht geprüft (0T).
- **Nicht allein spielbar.** Eine Welt läuft nur zu zweit. Das ist so entschieden, fällt beim ersten Start aber auf.
- **Einstellungen.** Der Dialog warnt nicht eigens, wenn das Gerät einen neueren Stand hält als die Sicherung. Fehlt der Glimmertal-Abschnitt, bleiben die Welten des Geräts. Ein leerer Abschnitt löscht sie. Ob das so bleiben soll, ist eine Frage an die Nutzerin.
- **Zweites Tab.** Ein zweites Tab desselben Profils kann eingespielte fableOS-Daten überschreiben. Das betrifft fableOS, nicht Glimmertal.
- **Kleinigkeiten.** Bis zu 30 Sekunden Uhrzeit gehen bei hartem Schließen verloren. `resync()` verwirft einen offenen Bauwunsch. Im zwei Blöcke breiten Gang verdeckt die Schulterkamera die Biegung. `minLight` lässt im Stollen nur knappen Abstand zur Forderung (1,30 gegen 1,25).
