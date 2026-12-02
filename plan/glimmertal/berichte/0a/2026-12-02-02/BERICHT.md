# 0A · Aufbau aus frischer Arbeitskopie · Lauf 2026-12-02-02

**Anlass:** Der Auftragsplan verlangt, dass die Integration den Aufbau von 0A aus einer frischen Arbeitskopie nach der gespeicherten Anleitung prüft. **Geprüfter Stand:** Commit `0dc7a00`. **Ergebnis:** bestanden.

## Ablauf

```sh
git worktree add --detach plan/glimmertal/.lokal/worktrees/0a-frisch 0dc7a00
cd plan/glimmertal/.lokal/worktrees/0a-frisch/plan/glimmertal/tests
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci          # Browser lag schon im Cache
cd ../../..                                        # Wurzel der Arbeitskopie
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8008
node --test plan/glimmertal/tests/unit/0a.test.mjs
python3 -m http.server 8008 --bind 127.0.0.1 --directory "$PWD"      # im Hintergrund
node plan/glimmertal/tests/browser/0a.mjs
```

Umgebung wie im [ersten Lauf](../2026-12-02-01/BERICHT.md).

| Prüfung | Ergebnis |
| --- | --- |
| `npm ci` nach `tests/README.md` | 2 Pakete installiert, Playwright 1.65.1 |
| `unit/0a.test.mjs` | 6 von 6 bestanden |
| `browser/0a.mjs` gegen Port 8008 | 17 von 17 bestanden, keine unerwarteten Konsolenmeldungen. [Protokoll](protokoll.txt) |

Die Arbeitskopie lädt Produktionscode, Tests und Prüfdaten aus sich selbst. `assertServer()` hat bestätigt, dass der Server auf Port 8008 genau diese Kopie ausliefert. Sichtbelege: [Startmenü](1-startmenue.png), [nach Neustart des Profils](2-nach-neustart.png).

## Verbleibend

Keine offenen Punkte für 0A. Die Kontrollkopie `0a-frisch` ist entbehrlich.
