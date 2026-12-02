# 1I · Lieferung 1U zusammengeführt · 2026-12-02-05

**Anlass:** Lieferung 1U (Figuren und Oberfläche) prüfen und in den Hauptstand nehmen. **Ergebnis:** bestanden, zusammengeführt.

Geprüfte Lieferung: Commit `85b5cea` auf `glimmer/1u` (Basis `632239e`), [Bericht des Pakets](../../1u/2026-12-02-01/BERICHT.md) mit acht Bildern. Integrationsadresse `http://127.0.0.1:8000`.

## Prüfung der Lieferung

- Geändert sind `ui/input.js` und `ui/hud.js`, neu `ui/avatar.js` (Figuren-Editor und Gestenrad) und `ui/photo.js`, dazu Prüfungen, Testseite und Bericht.
- Bisherige Aufrufe laufen unverändert: Partie, Baumeister und Sitzung der Phase 0 bestehen ihre Prüfungen mit der neuen Bedienung.
- Touch-Flächen lösen jetzt beim Loslassen aus. Wandert der Finger weiter als 14 Pixel, wird daraus Blickdrehen ohne Aktion.

## Vertrag

Ergänzungen des Pakets, alle rückwärtsverträglich, übernommen in [technik.md 9.10](../../../technik.md):

- `attachInput`: Option `off` schaltet einzelne neue Auslöser ab, `dispose.setSuggest(on)` zeigt die Vorschlagsart an der Touch-Fläche.
- Rückrufe der Flächen: `onClose` kommt nur, wenn die Spielerin schließt. Nach einer Wahl im Gestenrad kommt nur `onPick`. Der Figuren-Editor räumt sich nach Speichern oder Abbrechen selbst ab.
- Solange eine Fläche offen ist, fängt sie Tasten am Fenster ab. Die Figur bewegt sich dann nicht.
- Das Foto hat keine eigene Touch-Fläche. Auf dem iPad bietet es das Spielmenü an.
- Fotos liegen unter `Bilder/Glimmertal/`, der Name trägt Datum und Uhrzeit.

## Zusammenführung

`parts` nennt jetzt `glimmer/ui/avatar.js` und `glimmer/ui/photo.js` (42 Dateien).

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                          # 153 von 153
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/1u.mjs      # 130 von 130, Lauf 1u/2026-12-02-02
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0b-u.mjs    # 75 von 75, Lauf 0b-u/2026-12-02-04
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0c-b.mjs    # 84 von 84, Lauf 0c-b/2026-12-02-06
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs      # 75 von 75, Lauf 0e/2026-12-02-11
```

Protokolle: [Bedienung der Phase 1](../../1u/2026-12-02-02/protokoll.txt), [Eingabe](../../0b-u/2026-12-02-04/protokoll.txt), [Baumeister](../../0c-b/2026-12-02-06/protokoll.txt), [Koop über den Store](../../0e/2026-12-02-11/protokoll.txt). Die Bilder dieser Wiederholungen sind nicht abgelegt, die Bilder der Lieferung liegen im Bericht des Pakets.

## Offen

- Anschluss an Partie und Sitzung in 1I: Inventar, Gestenrad, Vorschlagsart, Uhr, Sicherungsstand, Foto, Figuren-Editor mit der Vorschau aus 1R.
- Geräteprobe auf dem iPad (0T): Touch ist nur im Testbrowser nachgestellt, sichere Ränder sind ohne Gerät nicht geprüft.
