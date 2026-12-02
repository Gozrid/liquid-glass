# 0D-N · Integrationslauf · 2026-12-02-03

**Anlass:** Lieferung 0D-N (Commit `a8c676e`, [Übergabebericht](../2026-12-02-02/BERICHT.md), Merge `212e0e3`) in den Hauptstand zusammengeführt. **Ergebnis:** bestanden, 54 von 54 im Browser, Konsole ohne Befund.

## Prüfung der Lieferung

- Der Commit ändert nur Dateien aus dem Schreibbereich von N: `net/*`, `ui/lobby.js`, die eigenen Tests mit Testseite und die Berichte.
- Abgleich gelesen. Jede asynchrone Fortsetzung prüft, ob ihr Durchlauf noch gilt. Ein empfangener Stand wird erst nach Vollständigkeit, Länge und Fingerabdruck installiert.
- `net/protocol.js` und `net/invite.js` sind rein und laden in Node.
- `parts` im Katalog um die fünf Dateien ergänzt.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                        # 97 von 97
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0d-n.mjs  # 54 von 54
```

[Protokoll](protokoll.txt) · [Messwerte](messwerte.json). Die Bildschirmfotos entsprechen denen des [Übergabelaufs](../2026-12-02-02/BERICHT.md) und sind hier nicht doppelt abgelegt.

| Messung im Hauptstand | Wert |
| --- | --- |
| Einladung erzeugt → beide Kanäle offen | 671 ms |
| Einladung erzeugt → beide bereit | 683 ms |
| Rollentausch → bereit | 257 ms |
| Antwort eingefügt → bereit nach Abbruch | 64 ms |
| Abbruch durch Schließen der Seite erkannt | 2 ms |
| harter Verlust erkannt | 10,5 s |

Die Zeiten stammen aus dem Testtreiber, ohne Messenger-Wechsel und Tippzeit.

## Übernommen

- technik.md 8.7: Nachricht `bye`, Form der Codes, Zusätze an Peer, Abgleich und Lobby, Zuordnung der Figuren, Verdrahtung in der Sitzung, Fristen.

## Verbleibend

- Verdrahtung in `session.js` mit echter Partie, Trennen und erneutem Beitreten: 0E, Teilschritt „Zu zweit bauen“.
- STUN-Dienst und Wartefristen beim Messenger-Wechsel auf dem iPad: 0T.
- Herzschlag für schnelleres Erkennen eines harten Verlusts, `history` und Abgleich über Deltas: Phase 1 (1N).
