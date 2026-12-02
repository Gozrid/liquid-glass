# 0A · Store und Prüfbasis · Lauf 2026-12-02-01

**Paket:** 0A (Integration) · **Basis:** `main` bei `126e81c` · **Ergebnis:** Glimmertal 0.1 lässt sich im frischen Profil aus dem lokalen Store laden, öffnen, schließen und erneut öffnen. Der gemeinsame Prüfunterbau liegt unter `plan/glimmertal/tests/`.

## Geänderte und neue Dateien

| Datei | Inhalt |
| --- | --- |
| `assets/js/os/store/apps/glimmer.js` | Einstieg für fableOS: `{ singleton, mount(win, args) }`, `onClose()` beendet die Sitzung. Prüfhaken `.glim._glimmer = { session }`. |
| `assets/js/os/store/apps/glimmer/versions.js` | `VERSIONS`, `SUPPORTED`, `STAGE`, `compatible(hello)`. |
| `assets/js/os/store/apps/glimmer/session.js` | `createSession({ win, root, args })` mit den Zuständen aus technik.md Abschnitt 4, `alive(token)` für verspätete Zusagen, `features` für die freigeschalteten Wege. |
| `assets/js/os/store/apps/glimmer/ui/start.js` | `mountStart(root, { onOpen, onJoin, onBuild, stage }) → dispose`. Ein Weg ohne Rückruf ist gesperrt und trägt „folgt“. |
| `assets/js/os/store/catalog/spiele.js` | Eintrag `glimmer`, Rubrik Spiele, Version 0.1, `parts` mit den drei Teilen. |
| `plan/glimmertal/tests/` | `README.md`, `package.json`, `package-lock.json`, `lib.mjs`, `fixtures/` (Testpalette, Testort, Aktionsfolge, Testtransport, Ladehelfer), `unit/0a.test.mjs`, `browser/0a.mjs`. |
| `plan/glimmertal/technik.md` | Neuer Abschnitt 8 mit den Festlegungen für die parallelen Pakete. |
| `plan/glimmertal.md`, `plan/glimmertal/arbeitspakete.md` | Stand, Paketstand und Kästchen für Pakete und Nachweise. |

`parts` im Katalog: `glimmer/versions.js`, `glimmer/session.js`, `glimmer/ui/start.js`.

## Prüfungen

Umgebung: macOS (Darwin 27.2.0), Node 26.13.1, Python 3.15.2, Playwright 1.65.1 mit Chromium-Build 1255, ohne Fenster, stumm.

```sh
node --test plan/glimmertal/tests/unit/0a.test.mjs
python3 -m http.server 8020 --bind 127.0.0.1 --directory "$PWD"      # im Hintergrund
GLIMMER_URL=http://127.0.0.1:8020 node plan/glimmertal/tests/browser/0a.mjs
```

| Prüfung | Ergebnis |
| --- | --- |
| `unit/0a.test.mjs` | 6 von 6 bestanden: `parts` gegen Dateibestand, Fassungen, Testpalette, Testort, Aktionsfolge, Testtransport. |
| `browser/0a.mjs` | 17 von 17 bestanden, keine unerwarteten Konsolenmeldungen. [Protokoll](protokoll.txt) |

Der Browserlauf deckt das Prüftor ab: frisches Profil, Store → Spiele → „Laden“ → „Öffnen“, Startmenü im Zustand `menu`, `registry.files('glimmer')` gleich den vier ausgelieferten Dateien, alle im Cache `fableos-apps`, Größe im Store gleich der Summe der Dateien (10 042 Bytes), Schließen beendet die Sitzung und entfernt die Ansicht, erneutes Öffnen legt eine neue Sitzung an, ein zweiter Aufruf öffnet kein zweites Fenster. Danach wurde das Profil geschlossen und wieder geöffnet: Die App ist noch installiert und startet.

Sichtbelege: [Startmenü nach dem Laden](1-startmenue.png), [nach Neustart des Profils](2-nach-neustart.png).

Die Prüfung aus einer frischen Arbeitskopie nach der gespeicherten Anleitung steht im [Folgelauf](../2026-12-02-02/BERICHT.md).

## Beobachtungen

- **Port 8000 belegt.** Auf `*:8000` lief ein Server des Nutzers für ein anderes Projekt. Er wurde nicht angefasst. Die Integration nutzt Port 8020. Der Plan nennt weiterhin 8000 als Ziel. Der Wechsel ist eine Entscheidung des Nutzers.
- **Store verdeckt.** Ein offenes Glimmertal-Fenster liegt über dem Store. `storeInstall` in `lib.mjs` holt den Store vor dem Klick nach vorn.

## Offen für die Integration

- Die drei Wege im Startmenü sind gesperrt, bis die Lieferungen aus 0B bis 0D zusammengeführt sind.
- Offline-Start aus dem Cache mit Worker folgt in 0E, sobald `render/mesh-worker.js` zum Paket gehört.
- `content/catalog.js` entsteht in 0E.
