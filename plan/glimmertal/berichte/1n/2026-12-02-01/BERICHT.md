# 1N · Dauerhafte Wiederaufnahme · Lauf 2026-12-02-01

[Verträge 9.9](../../../technik.md) · [Arbeitsaufträge](../../../arbeitspakete.md) · [Prüfumgebung](../../../tests/README.md)

- **Basisstand:** `632239e` (Glimmertal Phase 1: Verträge und gemeinsame Bausteine), Branch `glimmer/1n`
- **Testserver:** `http://127.0.0.1:8002`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/1n`
- **Umgebung:** Node 26.13.1, Playwright aus `plan/glimmertal/tests/node_modules` (Chromium, kopflos, stumm), macOS

## Geänderte und neue Dateien

| Datei | Art |
| --- | --- |
| `assets/js/os/store/apps/glimmer/net/sync.js` | Abgleich über den Verlauf, Wahl, gemeinsames Sichern, Herzschlag, Teilübertragung in beide Richtungen |
| `assets/js/os/store/apps/glimmer/net/protocol.js` | Arten `choose`, `saveAsk`, `ping`, `pong`, wahlfreie Felder, Feldprüfung der Vorgänger |
| `assets/js/os/store/apps/glimmer/ui/lobby.js` | `mountChoice`, neue Gründe in `describePause` |
| `plan/glimmertal/tests/unit/1n.test.mjs` | neu, 22 reine Prüfungen |
| `plan/glimmertal/tests/browser/1n.mjs`, `browser/pages/1n.html` | neu, Browserlauf mit echter WebRTC-Verbindung |
| `plan/glimmertal/tests/unit/0d-n.test.mjs` | bewusst angepasst: `ping`/`pong` laufen über den schnellen Kanal, `onReady` nennt zusätzlich `how` und `received` |

Keine neuen Quelldateien, `parts` bleibt unverändert. `peer.js`, `session.js`, `play.js`, `state.js`, `versions.js` und `technik.md` sind unberührt.

## Exporte

- `net/sync.js`: `createSync`, `hasHistory(store)` (neu), `utf8Length`, `splitUtf8`, `assignActors`
- `net/protocol.js`: zusätzlich `PICKS`, `MAX_ANCESTORS` (256)
- `ui/lobby.js`: zusätzlich `mountChoice`

```text
createSync({ peer, store, versions, onReady, onPause, onChoice, onSaveAt, onSaved, onSaveAsk,
             partBytes = 12288, retries = 2, heartbeat = 2000, silence = 7000, saveTimeout = 10000, clock })
sync.begin(role) · receive(channel, message) · connection(state) · dispose()
sync.choose(pick) → boolean · sync.save(head) → Promise<Head> · sync.askSave() → boolean
sync.status → { run, role, phase, transfers, how, transfer: { dir, mode, bytes, parts, done, ms } }
onReady({ role, head, actorId, how, received }) · onChoice({ role, mine, theirs, picked, agreed })
mountChoice(root, { role, mine, theirs, picked, agreed?, names?, onPick, onBack }) → { update(info), dispose }
```

## Nachrichtenfolge

Jede Seite arbeitet die Nachrichten eines Durchlaufs der Reihe nach ab. G = Gastgeberin, A = Gastgerät. Die vollständige Beschreibung steht im Kopf von `net/sync.js`, die Felder im Kopf von `net/protocol.js`.

| Fall | Folge auf dem zuverlässigen Kanal | onReady.how |
| --- | --- | --- |
| gleiche Köpfe | G:hello · A:hello · G:history · A:history · A:ready · G:ready | `same` |
| A liegt zurück | … history ×2 · A:request(delta) · G:syncBegin(delta) · G:syncPart… · G:syncEnd · A:ready · G:ready | `delta` |
| G liegt zurück | … history ×2 · G:request(delta) · A:syncBegin(delta) · A:syncPart… · A:syncEnd · G:ready · A:ready | `delta` |
| A ohne Welt, Journal fehlt | wie oben, `syncBegin { mode: 'full', ancestors }` | `full` |
| auseinandergelaufen | … history ×2 · request ×2 (beide liegen nicht vorn) · choose… · unterlegenes Gerät: `store.fork()`, request(full) · Gewinnerin: syncBegin(full)… · ready ×2 | `chosen` |
| ohne onChoice | … request ×2 · bye(diverged) | onPause `diverged` |
| Speicher ohne Verlauf (Phase 0) | G:hello · A:hello · A:request(full) · G:syncBegin… · A:ready · G:ready | `full` / `same` |
| gemeinsam sichern | G:saveAt · G:saved · A:saved | – |
| Bitte des Gastgeräts | A:saveAsk · dann wie gemeinsam sichern | – |
| Herzschlag (schnell) | ping { t } ↔ pong { t } alle 2 s im Zustand ready | – |

**Urteil.** Jede Seite führt nur den eigenen Nachweis: sie liegt vorn, wenn beide Köpfe zur selben Welt gehören, die Revision der anderen niedriger ist und `store.hashAt(andere.rev)` oder die eigene gesendete Vorgängerliste deren Fingerabdruck belegt (ohne Kopf der anderen liegt G vorn). Wer nicht vorn liegt, sendet `request`. Wer vorn liegt, wartet darauf. Erhält eine Seite ein `request`, obwohl sie selbst eines gesendet hat, liegt keine vorn. So kommen beide zum selben Urteil, auch wenn nur eine den Nachweis führen kann.

**Einigung bei der Wahl.** `choose { pick, n, seen }`: `n` zählt die eigenen Wahlen, `seen` ist das `n` der zuletzt erhaltenen Wahl. Auf eine neue Wahl antwortet eine Seite, die schon gewählt hat, mit ihrer Wahl und neuem `seen`. Stimmen beide Wahlen aus eigener Sicht überein, ist die Wahl gesperrt. Einig ist eine Seite, wenn eine erhaltene Wahl gleich der eigenen ist und ihr `seen` die eigene letzte Wahl nennt. Gekreuzte Umentscheidungen führen deshalb nie dazu, dass beide Geräte verschiedene Stände übernehmen (Prüfung „gleichzeitige Wahlen“).

## Testaufrufe

Aus der Wurzel der Arbeitskopie, Server wie oben:

```sh
export GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8002 GLIMMER_PLAYWRIGHT=<Hauptstand>/plan/glimmertal/tests/node_modules/playwright
node --test plan/glimmertal/tests/unit/            # alle reinen Prüfungen
node --test plan/glimmertal/tests/unit/1n.test.mjs  # nur 1N
node plan/glimmertal/tests/browser/1n.mjs
node plan/glimmertal/tests/browser/0d-n.mjs
node plan/glimmertal/tests/browser/0e.mjs
```

## Ergebnisse

| Prüfung | Ergebnis | Protokoll |
| --- | --- | --- |
| `node --test plan/glimmertal/tests/unit/` | 138 bestanden, 0 fehlgeschlagen (116 am Basisstand + 22 aus 1N) | [unit-protokoll.txt](unit-protokoll.txt) |
| `browser/1n.mjs` | 27 bestanden, 0 fehlgeschlagen, Konsole ohne Unerwartetes | [protokoll.txt](protokoll.txt), [messwerte.json](messwerte.json) |
| `browser/0d-n.mjs` | 54 bestanden, 0 fehlgeschlagen | [0d-n-protokoll.txt](0d-n-protokoll.txt) |
| `browser/0e.mjs` (Koop über den Store, flüchtiger Speicher) | 75 bestanden, 0 fehlgeschlagen | [0e-protokoll.txt](0e-protokoll.txt), [0e-messwerte.json](0e-messwerte.json) |

Die Läufe von 0d-n und 0e legen eigene Ordner unter `berichte/0d-n/` und `berichte/0e/` an. Deren Protokolle liegen hier (Heimatordner durch `~` ersetzt), die Ordner selbst sind nicht eingecheckt.

Reine Prüfungen in `unit/1n.test.mjs`: Protokoll der neuen Arten, `hasHistory`, gleiche Köpfe, Gast ohne Welt (`store.use` → null, vollständiger Stand samt Vorgängern), Gast liegt zurück (genau die Deltas 6 bis 12), Gastgeberin liegt zurück (erhält Deltas, bleibt Gastgeberin), Journal fehlt (Deltas erbeten, vollständiger Stand folgt), Abstammung nur über `hashAt` (Schnappschüsse an 0/12 und 7), fremde Welt im Gastprofil, auseinandergelaufen mit gleicher Wahl (Kopie im Gastprofil), mit verschiedener Wahl und Einigung auf den Gaststand (Kopie im Profil der Gastgeberin), gleichzeitige und gekreuzte Wahlen, ohne `onChoice`, großer Stand ≥ 1 MiB unterbrochen und neu (nichts Halbes in der Bibliothek), falscher Kopf nach Deltas (einmal vollständig, danach `mismatch`), gemeinsames Sichern mit Erfolg samt `store.confirm`, Frist (gesteuerte Zeit, offen bei 9 999 ms, `save_timeout` bei 10 000 ms), `save_busy`, `save_mismatch`, `save_failed`, `save_closed`, Bitte des Gastgeräts, Herzschlag mit Stille (Pause genau nach 7 s, kein Zeitgeber danach), eigener Aussetzer (12 s Sprung, keine Pause), flüchtiger Speicher (Phase-0-Folge, gemischte Speicher, kein `history`), eigenes `versions`-Modul mit Protokoll 2.

## Messwerte (Browserlauf, ein Rechner, zwei Kontexte)

| Messung | Wert |
| --- | --- |
| älteres Profil eröffnet, 8 Deltas (2 169 Bytes, 1 Teil) | open → bereit 3 ms |
| großer Stand | 1 056 990 Bytes in 87 Teilen, Empfang 68 ms (14,8 MiB/s), open → bereit 79 ms |
| Unterbrechung | nach 30 von 87 Teilen getrennt, Neuanfang mit neuer Übertragungs-ID |
| gemeinsam sichern | 1 ms bis zu beiden Quittungen |
| Herzschlag | Stille 6 529 ms nach Beginn des Stillstands erkannt (Frist 7 000 ms ab der letzten Nachricht), der Peer meldete zu dem Zeitpunkt noch `open` |
| eigener Aussetzer | B stand 11 s still, danach keine Pause auf B |

Zum Vergleich der harte Verlust in 0d-n: der Peer allein erkennt ihn nach 10 384 ms.

**Stillstand im Browser.** `Page.setWebLifecycleState('frozen')` hält im kopflosen Testbrowser die Zeitgeber nicht an (geprüft: 7 Zeitgeberläufe während 3,5 s „frozen“). Der Lauf blockiert deshalb den Hauptfaden von B mit einer Warteschleife. Das bildet einen angehaltenen Tab nach: keine Zeitgeber, keine Nachrichten, die Verbindung bleibt bestehen.

## Belege

- [1-wahl-verschieden-gast.png](1-wahl-verschieden-gast.png): Wahlfläche beim Gast, verschiedene Wahl sichtbar
- [2-wahl-gastgeberin.png](2-wahl-gastgeberin.png): Wahlfläche bei der Gastgeberin, die Mitspielerin hat schon gewählt

## Entscheidungen

- **Fähigkeit im hello.** Der Abgleich über den Verlauf läuft nur, wenn beide `hello` `history: true` tragen. Das setzt `createSync`, sobald der Speicher `use`, `ancestors`, `hashAt`, `deltas`, `importDeltas` und `fork` hat. Gemischte Paare (ein Speicher mit Verlauf, einer ohne) gleichen deshalb wie in Phase 0 ab, statt aneinander vorbeizureden.
- **Pull statt Push.** Die vordere Seite überträgt erst auf ein `request`. Dasselbe `request` dient als Urteil „ich liege nicht vorn“. Eine eigene Urteilsnachricht ist nicht nötig.
- **Bereitschaft.** Wer einen Stand übernommen hat (bei gleichen Köpfen das Gastgerät), sendet `ready` zuerst. Die andere Seite bestätigt. Passt der Kopf nicht, überträgt die sendende Seite bis zu `retries`-mal neu, dann `mismatch`.
- **save_busy.** Läuft eine Sicherung, liefert `sync.save` für denselben Kopf dasselbe Versprechen und lehnt einen anderen Kopf mit `save_busy` ab. Die laufende Sicherung bleibt unberührt. Mehrere `saveAsk` kurz hintereinander führen so nie zu überlappenden Sicherungen.
- **Stille.** Jede eingehende Nachricht zählt als Lebenszeichen, nicht nur `pong`. Der Abgleich schließt den Peer nicht selbst. Das macht die Sitzung nach `onPause`, wie bei jedem anderen Grund.
- **Name einer Welt.** `mountChoice` zeigt Namen aus `names`. Der Abgleich überträgt keinen Namen, die Sitzung kennt ihren eigenen aus `worldName(store.peek())`.

## Vertragsänderungen

Alle Ergänzungen sind rückwärtsverträglich. Ältere Gegenstellen senden die wahlfreien Felder nicht, und die Prüfung verlangt sie nicht.

1. **`hello.history`** (wahlfrei, Boolean). Beispiel: `{ type: 'hello', protocol: 2, format: 1, generator: 1, actorId: 'a', head, history: true }`. Anlass: beide Seiten müssen wissen, ob die andere über den Verlauf abgleicht, bis die Sitzung den neuen Speicher anschließt.
2. **`history.actorId`** (wahlfrei). Beispiel: `{ type: 'history', head, ancestors: [{ rev: 12, hash }], actorId: 'b' }`. Anlass: das Gastgerät kennt seine Figur erst nach `store.use`, also nach seinem `hello`.
3. **`syncBegin.mode`, `syncBegin.from`, `syncBegin.ancestors`** (wahlfrei, Vorgabe `mode: 'full'`). Beispiel Deltas: `{ type: 'syncBegin', id, head, bytes: 2169, parts: 1, mode: 'delta', from: 4 }`, die Teile ergeben die JSON-Liste der Deltas 5 bis `head.rev`. Beispiel vollständig: `{ …, mode: 'full', ancestors: [{ rev: 12, hash }, { rev: 0, hash }] }`. `ancestors` und die Liste in `history` haben höchstens 256 Einträge.
4. **`choose { pick, n, seen }`.** 9.9 nennt nur die Art. Beispiel: `{ type: 'choose', pick: 'host', n: 2, seen: 1 }`. Anlass: Einigung ohne Wettlauf (siehe oben).
5. **`saved.error`** (wahlfrei) und die Fehlerkennungen `save_failed` (Feld `remote`), `save_closed` und `save_busy` zusätzlich zu `save_timeout` und `save_mismatch`. Beispiel: `{ type: 'saved', head, error: 'write' }` → `save()` lehnt mit `{ code: 'save_failed', remote: 'write' }` ab. Anlass: ein Schreibfehler auf dem Gastgerät soll nicht erst nach 10 s als Frist auffallen.
6. **`saveAsk {}`, `sync.askSave() → boolean`, Rückruf `onSaveAsk()`** (Auftrag der Integration während des Laufs). Das Gastgerät bittet im Zustand ready um eine gemeinsame Sicherung. Auf der Gastgeberin, ohne Verbindung oder vor ready liefert `askSave` false. Fehlt `onSaveAsk`, wird die Nachricht nur verbraucht. Überlappung verhindert `save_busy` (siehe Entscheidungen).
7. **`onChoice` nennt zusätzlich `agreed`**, `mountChoice` nimmt `agreed` entgegen. Prüfattribute der Wahlfläche: `data-view="choice"`, `data-state="choice"`, `data-picked`, `data-their-pick`, `data-agreed="1"`, `data-differ="1"`, Karten mit `data-side="host" | "guest"`.
8. **`createSync`-Optionen `saveTimeout` und `clock`** (`{ now, set, clear }`) machen die Zeit in Prüfungen steuerbar. `sync.choose` liefert einen Boolean. `sync.status` nennt zusätzlich `how` und `transfer`. Neue Phasen: `history`, `choice`.
9. **`onReady` nennt `how` und `received` immer**, auch mit dem flüchtigen Speicher (`same` oder `full`).
10. **`onPause({ reason: 'closed', silent: true })`** bei Stille. `describePause` kennt diesen Fall und `diverged`.

Vom Speicher braucht 1N nichts über 9.2 hinaus. `importState` bekommt immer `{ ancestors }` als zweites Argument, der flüchtige Speicher übergeht es.

## Anschluss in der Sitzung (für 1I)

1. **Speicher.** Gastgeberin: `library.open(worldId)` bzw. `library.create(…)`. Gastgerät: `library.guest()`. Den Rest (`store.use`) erledigt der Abgleich. Nach `onReady` wie bisher `store.bind(actorId)`. Ab dann kündigt `hello` den Verlauf an.
2. **Wahl.** `createSync({ …, onChoice })`. Beim ersten Aufruf die Lobby bzw. Abgleichsansicht abräumen und `mountChoice(over, { ...info, names: { mine: worldName(store.peek()) }, onPick: (p) => sync.choose(p), onBack: () => showMenu() })` einhängen. Jeden weiteren Aufruf an `choice.update(info)` geben. Bei `onReady` (how `chosen`) die Wahlfläche abräumen und wie bisher `ready()` fortsetzen. Die Partie entsteht neu, weil sich der Kopf geändert hat. Die Kopie steht danach in `library.list()`. Bei `onPause` während der Wahl die Fläche abräumen.
3. **Gemeinsam sichern auf der Gastgeberin:** Zustand `saving`, `play.setRunning(false)`, dann `head = await store.put(play.snapshot({ broadcast: true }))`. Das Delta des Schnappschusses muss vor `saveAt` hinausgehen, damit das Gastgerät denselben Stand schreibt. Danach `await store.flush()`, `got = await sync.save(head)`, `await store.confirm(got)`, HUD `setSave('both')`, zurück nach `playing` und `setRunning(true)`. Bei `save_timeout`, `save_mismatch`, `save_failed`, `save_closed` bleibt der eigene Stand gesichert: `setSave('local')` bzw. `'error'` samt Meldung. `save_busy` heißt, dass schon eine Sicherung läuft.
4. **Gemeinsam sichern auf dem Gastgerät:** `onSaveAt: async (head) => { const mine = await store.put(<Stand der Partie ohne neue Revision>); await store.flush(); return mine; }`. Für das Gastgerät muss `play.snapshot` den bestätigten Stand lesen, ohne eine Revision zu erzeugen. Das bitte in `play.js` prüfen. `onSaved: async ({ head }) => { await store.confirm(head); hud.setSave('both'); }`. Der Knopf „Gemeinsam sichern“ ruft auf dem Gastgerät `sync.askSave()`, auf der Gastgeberin direkt Schritt 3. `onSaveAsk` auf der Gastgeberin startet Schritt 3.
5. **Herzschlag.** Nichts zu tun. `onPause({ reason: 'closed', silent: true })` kommt, während der Peer noch `open` ist. Die Sitzung schließt ihn wie bisher in `pause()`. Für den Text der Pausenansicht empfiehlt sich `describePause(info, role)` statt des festen `PAUSE_TEXT.closed`, damit die Stille erklärt wird.
6. **Neue Pausengründe.** `diverged` (nur ohne `onChoice`) führt wie andere Gründe in die Lobby mit Meldung.

## Offene Punkte

- Wiederholung gegen den echten IndexedDB-Speicher aus 1P (9.9 „Speicher“), sobald er integriert ist. `browser/pages/1n.html` lässt sich dafür auf `createWorldLibrary` umstellen, die Prüfschritte bleiben.
- `VERSIONS.protocol` auf 2 heben (Integration). Die Einladungscodes tragen dann `GLIM2-`, `browser/0d-n.mjs` prüft das Präfix `GLIM1-` fest und muss mitgezogen werden.
- Abnahme der Wahl auf dem iPad (Touch, 1180 × 820): die Knöpfe sind mindestens 48 px hoch, die Karten stehen unter etwa 490 px Fensterbreite untereinander. Geprüft ist hier nur 520 px Breite.
