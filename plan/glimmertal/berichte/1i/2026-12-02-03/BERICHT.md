# 1I · Lieferung 1S zusammengeführt · 2026-12-02-03

**Anlass:** Lieferung 1S (Zeit und Spielzustand) prüfen und in den Hauptstand nehmen. **Ergebnis:** bestanden, zusammengeführt.

Geprüfte Lieferung: Commit `587bce1` auf `glimmer/1s` (Basis `632239e`), [Bericht des Pakets](../../1s/2026-12-02-01/BERICHT.md). Integrationsadresse `http://127.0.0.1:8000`.

## Prüfung der Lieferung

- Geändert sind nur Dateien des Pakets: `sim/actions.js`, `sim/inventory.js`, neu `sim/clock.js` und `sim/building.js`, dazu Prüfung, Prüfdaten und Bericht. `sim/movement.js` ist unverändert.
- Die Regeln sind auf zwei neue Dateien verteilt, weil die Reinheitsprüfung aus 0B-S `actions.js` nur Importe aus `sim/` erlaubt. `actions.js` reicht die Hilfen unter den alten Namen weiter.
- Ohne Leiste schreibt `normalize` Byte für Byte wie in Phase 0. Die Fingerabdrücke der Folge `actions-v1` sind in `unit/1s.test.mjs` festgeschrieben.

## Vertrag

Übernommen in [technik.md, Abschnitt 9](../../../technik.md):

- Ein Regelergebnis darf `flush: true` tragen. Dann stehen Uhr und Figuren des laufenden Stands in derselben Revision. Nur `gesture.show` nutzt das, damit eine Geste im bestätigten Stand beider Geräte aktiv ist.
- Regeln schreiben weder `actors` noch `clock` noch `lastActions`.
- `setClock` wirkt mit dem nächsten Schritt. `tickAt(d, 2)` ist gleich `tickAt(d + 1, 6)`.
- `gesture.stop` ohne Geste wird angenommen, `ghost.clear` ohne eigene Vorschläge ergibt `no_ghost`.

## Zusammenführung

`parts` nennt jetzt `glimmer/sim/clock.js` und `glimmer/sim/building.js` (39 Dateien). Die Partie nutzt die neuen Aktionsarten erst mit dem Anschluss in 1I, bis dahin läuft sie mit der festen Leiste der Phase 0.

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                        # 128 von 128
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs    # 75 von 75, Lauf 0e/2026-12-02-09
```

Bestanden. Die reinen Prüfungen enthalten die elf neuen aus `unit/1s.test.mjs` und die Katalogprüfung aus 0A mit den zwei neuen Dateien. Der Koop-Durchlauf über den Store läuft mit den neuen Regeln unverändert: [Protokoll](../../0e/2026-12-02-09/protokoll.txt). Die Bilder dieser Wiederholung sind nicht abgelegt.

## Offen

- Anschluss an die Partie (Leiste über `barOf`, Uhr, Gesten, Bauvorschläge) folgt in 1I. Der Entwurf dazu liegt auf dem Branch `glimmer/1i`.
- U ergänzt die Meldungen zu `invalid`, `too_many` und `no_ghost`.
