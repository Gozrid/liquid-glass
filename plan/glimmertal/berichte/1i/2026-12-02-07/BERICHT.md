# 1I · Lieferung 1P zusammengeführt · 2026-12-02-07

**Anlass:** Lieferung 1P (Welt dauerhaft speichern) prüfen und in den Hauptstand nehmen. **Ergebnis:** bestanden, zusammengeführt. 1B ist vergeben.

Geprüfte Lieferung: Commit `e165eb5` auf `glimmer/1p` (Basis `632239e`), [Bericht des Pakets](../../1p/2026-12-02-01/BERICHT.md). Integrationsadresse `http://127.0.0.1:8000`.

## Prüfung der Lieferung

- Neu sind `save/codec.js`, `save/migrations.js` und `save/world-store.js`, erweitert ist `save/db.js` um Fassung 2 der Datenbank (`worlds`, `snapshots`, `events`). Dazu Prüfungen, Testseite, Musterwelt und Bericht.
- Die Editorablage aus Phase 0 bleibt unverändert: Ein Profil mit Entwurf in Fassung 1 wird auf Fassung 2 gehoben und behält den Entwurf samt Zeitstempel.
- Der Speicher besteht die Prüfreihe des Vertrags auf echtem IndexedDB, dazu Neustart des Browsers, Abbruch, zwei Fenster, Verdichtung, Datei-Rundlauf und die Musterwelt.

## Vertrag

Ergänzungen des Pakets, alle rückwärtsverträglich, übernommen in [technik.md 9.2](../../../technik.md): `close()` liefert ein Promise, `status().error` ist `null` oder `{ code, message }`, `decodeWorld` nimmt auch `{ validate }`, `invalid_file` nennt Feld und Grund, die Ablage je Speicher ist beschrieben. Der Vertrag für 1B steht neu in technik.md 9.12.

## Zusammenführung

- `parts` nennt jetzt `glimmer/save/codec.js`, `glimmer/save/migrations.js` und `glimmer/save/world-store.js` (45 Dateien).
- **`applyDeltas` beschleunigt** (`state.js`, Vorschlag aus dem Bericht des Pakets): Die Tabelle der Blockänderungen entsteht einmal je Folge statt je Delta. Das Ergebnis ist bytegleich. Die Verdichtung nach 400 Deltas bei 20 000 Blockänderungen dauert damit 23 ms statt 1 079 ms, das Öffnen mit 50 Deltas im Journal 27 ms statt 168 ms.
- Eine reine Prüfung des Pakets nahm eine Welt mit genau einem Ort an. Der Hauptstand hat Hof und Stollen. Die Erwartung rechnet jetzt mit der Zahl der Orte.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                             # 198 von 198
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/1p.mjs         # 58 von 58, Lauf 1p/2026-12-02-02
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0c-p.mjs       # 64 von 64, Lauf 0c-p/2026-12-02-04
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e-ablage.mjs  # 19 von 19, Lauf 0e/2026-12-02-13
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0c-b.mjs       # 84 von 84, Lauf 0c-b/2026-12-02-07
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs         # 75 von 75, Lauf 0e/2026-12-02-14
```

Protokolle: [Weltspeicher](../../1p/2026-12-02-02/protokoll.txt) mit [Messwerten](../../1p/2026-12-02-02/messwerte.json), [Editorablage](../../0c-p/2026-12-02-04/protokoll.txt), [Ablage im Store](../../0e/2026-12-02-13/ablage-protokoll.txt), [Baumeister](../../0c-b/2026-12-02-07/protokoll.txt), [Koop über den Store](../../0e/2026-12-02-14/protokoll.txt). Die Bilder dieser Wiederholungen sind nicht abgelegt.

| Messung (20 000 Blockänderungen, Chromium kopflos) | Lieferung | Hauptstand |
| --- | --- | --- |
| `flush` von 50 Deltas | 0,8 ms | 0,9 ms |
| `put` (Schnappschuss samt Fingerabdruck) | 24 ms | 24,9 ms |
| Verdichtung nach 400 Deltas | 1 079 ms | 23 ms |
| `open` nach Neustart, Kopf am Ende | 5,5 ms | 3,8 ms |
| `open` nach Neustart mit 50 Deltas im Journal | 168 ms | 27 ms |
| Größe der Weltdatei | 902 223 Bytes | 906 247 Bytes |

## Offen

- Anschluss in der Sitzung (in 1I): Bibliothek im Startmenü, Journal bei jedem Delta, Schnappschuss bei Pause und Verlassen, `await store.close()` vor dem Schließen der Datenbank.
- 1B: `save/backup.js` und der Anschluss in den Systemeinstellungen. Paket vergeben, Arbeitskopie `1b/`, Port 8001.
- Langzeittest der Schreiblast (technik.md 5) steht aus, gemessen sind Einzelvorgänge.
- Fügt ein späteres Paket einer Figur im Zwischenstand ein Feld hinzu, muss `ACTOR_FIELDS` in `save/codec.js` mitwachsen. Sonst lehnt `validateWorld` fremde Stände ab.
