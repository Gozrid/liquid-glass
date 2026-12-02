# 0D-N · Verbindung · Lauf 2026-12-02-02

Zweierverbindung über WebRTC mit Einladungs- und Antwortcode, Protokollprüfung, Abgleich des Zwischenstands und Lobby. Das Prüftor ist lokal bestanden. [Auftrag](../../../arbeitspakete.md) · [Verträge 4 und 8.7](../../../technik.md) · [Protokoll](protokoll.txt) · [Messwerte](messwerte.json) · [Vorlauf 2026-12-02-01](../2026-12-02-01/protokoll.txt)

## Basisstand und Umgebung

- Basis-Commit `ed95f76`, Branch `glimmer/0d-n`, Arbeitskopie `plan/glimmertal/.lokal/worktrees/0d-n`
- Server `http://127.0.0.1:8003` liefert die Wurzel dieser Arbeitskopie aus
- Node 26.13.1, Playwright 1.65.1 mit Chromium ohne Fenster und stumm (`lib.mjs`), macOS auf Apple M4 Pro

## Geänderte Dateien

Alle Dateien sind neu, bestehende Dateien wurden nicht geändert.

| Datei | Zweck |
| --- | --- |
| `assets/js/os/store/apps/glimmer/net/protocol.js` | Nachrichtenarten, Kanalzuordnung, Feldprüfung, `hello`, benannte Fehler (rein) |
| `assets/js/os/store/apps/glimmer/net/invite.js` | Einladungs- und Antwortcodes codieren, lesen, zuordnen (rein) |
| `assets/js/os/store/apps/glimmer/net/peer.js` | WebRTC-Verbindung mit den Kanälen `reliable` und `fast` |
| `assets/js/os/store/apps/glimmer/net/sync.js` | `hello`, Abgleich über den vollständigen Zwischenstand, `ready`, Figurenzuordnung |
| `assets/js/os/store/apps/glimmer/ui/lobby.js` | Lobby für Gastgeberin und Gast |
| `plan/glimmertal/tests/unit/0d-n.test.mjs` | Prüfungen in Node |
| `plan/glimmertal/tests/browser/0d-n.mjs` | Browserprüfung mit zwei Kontexten |
| `plan/glimmertal/tests/browser/pages/0d-n.html` | Testseite mit Lobby, echtem Peer (`iceServers: []`) und flüchtigem Speicher |
| `plan/glimmertal/berichte/0d-n/2026-12-02-01/`, `…-02/` | zwei vollständige, grüne Läufe mit Protokoll, Messwerten und Bildschirmfotos |

**`parts`** (relativ zu `store/apps/`, für den Katalog durch I):

```text
glimmer/net/invite.js
glimmer/net/peer.js
glimmer/net/protocol.js
glimmer/net/sync.js
glimmer/ui/lobby.js
```

## Exporte

```text
net/protocol.js
  PART_BYTES = 12288 · CHANNEL { [type]: 'reliable'|'fast' } · TYPES · SYNC_TYPES · REQUEST_MODES ['full','delta']
  channelOf(type) → 'reliable' | 'fast' | null
  check(message, channel?) → { ok: true, type, channel } | { ok: false, error: 'not_object'|'unknown_type'|'wrong_channel'|'bad_field', field }
  hello({ actorId, head }, versions = { VERSIONS }) → { type: 'hello', protocol, format, generator, actorId, head }
  isHead(v) · sameHead(a, b) · class NetError { code } · netError(code, message, extra)

net/invite.js
  newInviteId() → 8 Zeichen [a-z0-9]
  encodeCode({ kind: 'invite'|'answer', id, sdp }) → Promise<'GLIM1-E|A-<id>-<d|j><base64url>='>
  decodeCode(text, { expect }) → Promise<{ kind, id, version, sdp }>   NetError: empty · foreign · broken · version · kind
  peekCode(text) → { version, kind, id } | null
  matchAnswer(answer, inviteId)                                       NetError: mismatch
  MESSAGES

net/peer.js
  createPeer({ iceServers = [], onMessage, onState, timeouts }) →
    { createInvite(), join(invite), acceptAnswer(answer), send(channel, message) → boolean, close(), state,
      drain(channel), info, failure, watch(fn) → unwatch }
  STEPS · TIMEOUTS { gather: 3000, invite: 900000, wait: 300000, connect: 20000, lost: 3000 } · PEER_MESSAGES
  Fehlercodes: no_webrtc · no_route · bad_offer · bad_answer · full · no_invite · busy · expired · timeout · failed · aborted · closed

net/sync.js
  createSync({ peer, store, versions, onReady, onPause, partBytes = 12288, retries = 2 }) →
    { begin(role), receive(channel, message) → boolean, dispose(), connection(state), status }
  utf8Length(s) · splitUtf8(s, max) · assignActors(actors, hostWants, guestWants) → { host, guest }

ui/lobby.js
  mountLobby(root, { peer, role, onConnected, onBack, notice }) → dispose      dispose.notice(info)
  describePause(info, role) → Text
```

## Zusätze zum Vertrag (Formen aus 8.7 unverändert)

- **peer.** `info`, `failure`, `watch(fn)` und `drain(channel)` kommen hinzu. `onState(state, info)` erhält als zweites Argument bei `failed` den Fehler `{ step, code, message }` und bei `closed` `{ reason: 'lost' | 'local' }`. Nach `close()` oder `failed` beginnt `createInvite()`/`join()` einen neuen Versuch auf demselben Objekt, deshalb kann „Neue Einladung“ den übergebenen Peer weiterverwenden. Beim Verlassen der Seite (`pagehide`) schließt der Peer seine Kanäle, damit die Gegenseite den Abbruch sofort bemerkt.
- **sync.** Neu sind `connection(state)` und `status`. Die Sitzung reicht jeden `onState` des Peers an `connection` weiter. `closed` und `failed` beenden den Durchlauf mit `onPause({ reason: 'closed' })`, auch während des Spiels. Ohne diese Weiterleitung bemerkt der Abgleich den Verlust erst, wenn `send` fehlschlägt. `onPause` liefert diese Gründe: `closed`, `version` (mit `field, mine, theirs, update: 'self'|'other'`), `no_world`, `transfer`, `mismatch`, `store` sowie Gründe aus einem empfangenen `bye` mit `remote: true`.
- **lobby.** `notice` (Grund aus `onPause`) öffnet die Lobby mit Meldung und „Neue Einladung“. `dispose.notice(info)` zeigt eine solche Meldung nachträglich an. `describePause` liefert den Meldungstext. Die Gastgeberin erzeugt die Einladung beim Öffnen sofort. Eine neu aufgebaute Lobby übernimmt einen noch laufenden Versuch samt Code über `peer.info`.
- **Prüfhaken am Wurzelelement.** `data-state` = `idle · preparing · waiting · connecting · open · error`, `data-error` = Fehlercode, Textfelder `data-field`, Knöpfe `data-act`.

## Vertragsänderung

**Neue Nachrichtenart `bye { reason, field?, mine?, theirs?, update? }` auf `reliable`.**

- **Anlass:** Eine neuere Fassung, die die ältere noch versteht, hält `compatible()` für erfüllt. Ohne Nachricht würde sie nur einen Verbindungsabbruch sehen. Der Abgleich schickt deshalb vor `onPause` ein `bye` mit dem Grund. Die Gegenseite dreht die Sicht um (`mine`/`theirs`, `update`) und meldet den Grund ebenfalls.
- **Beispiel:** `{ type: 'bye', reason: 'version', field: 'protocol', mine: [1], theirs: 2, update: 'self' }`
- **Stand:** Die Art ist in `protocol.js` als Zusatz umgesetzt. Bitte in die Liste von 8.7 aufnehmen.
- **Betroffen:** nur N und die Sitzung (I). Andere Pakete senden keine Abgleichnachrichten.

**Vorschlag: `actorId` beim Gast festhalten.** Die 8.7-Schnittstelle `store` hat kein `setActorId`. Die Sitzung soll die Figur aus `onReady({ actorId })` dem Profil zuordnen, damit der Gast beim nächsten Beitritt dieselbe Figur meldet. Die Testseite macht das mit `store.setActorId`. Betroffen sind I und ab Phase 1 P.

## Testaufrufe

```sh
cd plan/glimmertal/.lokal/worktrees/0d-n
export GLIMMER_ROOT=$PWD GLIMMER_URL=http://127.0.0.1:8003
node --test plan/glimmertal/tests/unit/0d-n.test.mjs
node plan/glimmertal/tests/browser/0d-n.mjs
node --test plan/glimmertal/tests/unit/          # zusätzlich: alle Unit-Prüfungen der Kopie
```

## Ergebnisse

- **Unit (Node).** 18 von 18 bestanden. Geprüft sind diese Fälle:
  - Protokoll mit gültigen und fehlerhaften Nachrichten sowie falschem Kanal.
  - Codes hin und zurück, auch mit Umbrüchen und Begleittext, dazu leere, fremde, abgeschnittene, verfälschte, vertauschte und unpassende Codes sowie andere Fassungen.
  - Teilung an UTF-8-Grenzen mit höchstens 12 KiB je Teil und die Figurenzuordnung.
  - Abgleich mit neuem Gast in 6 Teilen, mit gleichem und mit anderem Kopf.
  - Trennung nach 3 Teilen ohne Installation, danach neuer Durchlauf mit neuer ID.
  - Ein beschädigter Teil fällt am Fingerabdruck auf und wird erneut angefordert.
  - Eine verspätete `exportState`-Rückmeldung aus Durchlauf 1 sendet nichts mehr.
  - Unverträgliche Fassung, einseitig und beidseitig.
  - `onReady` kommt erst nach beidseitigem `ready`; geprüft im Schrittbetrieb und mit verworfenem `ready`.
- **Alle Unit-Dateien der Kopie.** 23 von 24 bestanden. Der Fehlschlag in `0a.test.mjs` („parts nennt genau die ausgelieferten Dateien“) ist erwartet: Die fünf neuen Dateien stehen noch nicht im Katalog.
- **Browser.** Lauf 01 und Lauf 02 bestanden je 54 von 54 Prüfungen, ohne unerwartete Konsolenmeldungen. Geprüft sind diese Abläufe:
  1. A lädt ein und B tritt ohne Stand bei, mit Kopier- und Einfügen-Knopf über die Zwischenablage. Danach folgen Abgleich in mehreren Teilen, gleicher Kopf, Figuren a/b und je Kanal eine Nachricht in beide Richtungen.
  2. Rollentausch über die Textfelder: Bei gleichem Kopf fällt keine Übertragung an, die Figuren bleiben erhalten, die Nachrichten laufen in beide Richtungen.
  3. A schließt seinen Kontext, B zeigt „abgebrochen“. Die alte Antwort wird mit „andere Einladung“ abgewiesen. Eine neue Einladung verbindet A2, der den Zwischenstand und die freie Figur erhält.
  4. Bei der Gastgeberin werden kein Code, die eigene Einladung, eine abgeschnittene Antwort und eine Antwort zu einer anderen Einladung je mit Meldung und „Neue Einladung“ abgewiesen. Beim Gast gilt das für einen fremden Code, eine Antwort statt einer Einladung und `GLIM9`. Danach verbindet dieselbe Einladung C und D.
  5. Eine dritte Antwort ergibt „schon zu zweit“, die Verbindung C–D bleibt offen. Der dritte Gast meldet nach seiner Wartefrist, dass die Einladung wohl vergeben ist.
  6. Bei unverträglicher Fassung (Protokoll 1 gegen 2) erhält F „Aktualisiere Glimmertal“ und G „Mitspielerin muss aktualisieren“, beide mit „Neue Einladung“.
  7. Gescheiterter Aufbau: Der Gast ist weg, bevor die Antwort eingelöst wird. Die Gastgeberin meldet „kam nicht zustande (Schritt: Verbindung herstellen)“ und bietet eine neue Einladung an.
  8. Harter Verlust durch Absturz der Seite D: C meldet den Abbruch.
  9. `dispose()` der Lobby lässt den Peer offen. `close()` lässt sich mehrfach aufrufen.

## Messwerte (Lauf 02, Lauf 01 in Klammern)

| Messung | Wert |
| --- | --- |
| Einladung erzeugt → beide Kanäle offen | 633 ms (662 ms) |
| Einladung erzeugt → beide `ready` (Zwischenstand 69 416 Bytes in 6 Teilen) | 644 ms (675 ms) |
| Rollentausch: Einladung → `ready` ohne Übertragung | 257 ms (256 ms) |
| neue Einladung nach Abbruch: Antwort eingefügt → `ready` | 59 ms (60 ms) |
| Abbruch durch Schließen des Kontexts → `closed` bei der Gegenseite | 1 ms (1 ms), dank `pagehide` |
| harter Verlust ohne `pagehide` → `closed` | 10,4 s (10,5 s): ICE meldet nach rund 7 s `disconnected`, dazu 3 s Nachfrist |
| Länge Einladungs- und Antwortcode | 283–287 Zeichen, einzeilig |

Die Zeiten stammen aus dem Testtreiber, also ohne Messenger-Wechsel und Tippzeit. Der technische Anteil des Minutenziels liegt unter einer Sekunde. Der Gesamtablauf braucht auf dem Rechner drei Bedienschritte: Einladung kopieren, beim Gast „Einfügen“, bei der Gastgeberin „Einfügen“. Das Einfügen startet den nächsten Schritt von selbst.

## Sichtbelege

| Bild | Zustand |
| --- | --- |
| `1-gastgeberin-wartet.png` | Gastgeberin wartet auf Antwort, Code sichtbar |
| `2-gast-antwort.png` | Gast zeigt seinen Antwortcode |
| `3-verbunden-A.png`, `3-verbunden-B.png` | beide verbunden und abgeglichen |
| `4-abgebrochen.png` | Verbindung abgebrochen |
| `5-falsche-antwort.png` | Antwort zu einer anderen Einladung |
| `5-gast-fassung-code.png` | Code einer anderen Fassung |
| `6-dritte-gastgeberin.png` | dritte Antwort bei bestehender Verbindung |
| `6-dritter-gast.png` | dritter Gast nach Ablauf der Wartefrist |
| `7-fassung-gastgeberin.png`, `7-fassung-gast.png` | unverträgliche Fassung auf beiden Seiten |
| `8-gescheitert.png` | gescheiterter Aufbau mit erreichtem Schritt |

## Offene Integrationsfälle

- **Sitzung (I).** Die Sitzung verdrahtet die Teile wie die Testseite:
  - `onMessage` erst an `sync.receive` geben, `onState` an `sync.connection`.
  - `onConnected` startet `sync.begin(role)`.
  - Bei `onPause` mit einem anderen Grund als `closed` erst `lobby.notice(info)`, dann `peer.close()` aufrufen.
  - Die Figur aus `onReady` dem Profil zuordnen.
- **Zwischenstand, Fingerabdruck und `importState` (I und P).** Der Abgleich verlangt, dass `store.hash(exportState())` gleich `store.head().hash` ist. In Phase 0 stellt der flüchtige Speicher der Sitzung das sicher.
- **Gast ohne Rückmeldung.** Die Wartefrist nach dem Antwortcode beträgt 5 Minuten, die Gültigkeit einer Einladung 15 Minuten. Beides lässt sich über `timeouts` einstellen. Ob die Fristen zum Messenger-Wechsel auf dem iPad passen, zeigt erst 0T.
- **STUN für 0T.** Die Lobby übernimmt `iceServers` aus dem Peer. Die Sitzung trägt dort den STUN-Dienst aus dem Spielplan ein, z. B. `[{ urls: 'stun:stun.l.google.com:19302' }]` wie bei Sperrzone. Lokal gilt weiter `[]`.
- **Schneller Verlust.** Ein harter Verlust ohne `pagehide`, etwa WLAN weg oder Absturz, fällt erst nach rund 10 s auf. Ein kürzerer Herzschlag bräuchte eine eigene Nachrichtenart. Das kann Phase 1 entscheiden.
- **Phase 1 (1N).** Bei `hello` des Gasts ist der Platz für `history` vor `request` vorgesehen, bei der Gastgeberin der für `request` mit `mode: 'delta'`. Die ID der Teilübertragung enthält den Durchlauf.
- **Teilen-Knopf.** Er erscheint, wo `navigator.share` vorhanden ist. Auch Chromium ohne Fenster bietet ihn an. Der Test drückt ihn nicht.
