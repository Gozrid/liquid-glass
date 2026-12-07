# Auftrag 7A · Fortsetzung nach dem Abbruch (07.12.2026)

Dieser Auftrag setzt [7A](7a.md) fort. Der erste Subagent endete am 07.12.2026 gegen 15:53 Uhr ohne Übergabe. Rahmen, Dateien, Regeln für den Anschluss und Prüftor aus [7a.md](7a.md) gelten unverändert, ebenso [README](README.md), der [Rahmen der Phase 6](../phase-6/README.md) und [technik.md](../../technik.md) Abschnitt 16.

- **Arbeitskopie:** `plan/glimmertal/.lokal/worktrees/7a`, Branch `glimmer/7a`, Port **8042** (der Server läuft nicht mehr, neu starten).
- **Basis:** Führe zuerst `glimmer/int-next` in `glimmer/7a` zusammen, nicht umgekehrt. `glimmer/int-next` enthält die abgenommene Fassung 0.95, das Store-Tor `browser/6i.mjs`, die Musterwelt `lindhain-nach-dem-abspann-0.95` und alle sechs Pakete der Phase 7. Dort sind 743 von 743 reinen Prüfungen grün.

## Stand bei der Übernahme

Lies `git log glimmer/int-next..glimmer/7a` und die Laufordner unter `berichte/7a/`.

| Paket | Anschluss | Szene in `browser/7a.mjs` |
| --- | --- | --- |
| 7K · Gefahr und Kampf | `a51eabc`, Korrektur `91adb5a` | grün, Lauf `2026-12-07-01`, 23 von 23 |
| 7F · Pflanzen und Glimmerwesen | `87e6931`, Korrektur `ddcfddf` | grün, Lauf `2026-12-07-02`, 28 von 28 |
| 7N · Namen, Kleidung, Tageslänge | `ef958e3`, `33478bb` | geschrieben (`692faaa`), nicht gelaufen |
| 7B · Baustoffe und Möbel | `ef958e3` | geschrieben (`692faaa`), nicht gelaufen |
| 7G · Küche, Werkzeug, Vorkommen | `91a263b` | geschrieben (`b7ef5d6`), nicht gelaufen |
| 7M · Karte und Geschichte | `91a263b` | geschrieben (`b7ef5d6`), nicht gelaufen |

`b7ef5d6` ist der uncommittete Stand beim Abbruch, von der Integration gesichert und ungeprüft: Prüfhaken `lights` und `stone` in `play.js`, Szenen 7G und 7M, Leiste je Blockgruppe in `browser/2b.mjs`. Nur die Syntax ist geprüft.

## Was fehlt

1. **Anschluss gegenlesen.** Vergleiche für 7N, 7B, 7G und 7M den Abschnitt „Für die Integration“ im Bericht des Pakets mit dem, was in `play.js`, `hof.js` und `ui/hud.js` steht. Berichte: [7N](../../berichte/7n/2026-12-07-01/BERICHT.md) · [7B](../../berichte/7b/2026-12-07-03/BERICHT.md) · [7G](../../berichte/7g/2026-12-07-01/BERICHT.md) · [7M](../../berichte/7m/2026-12-07-01/BERICHT.md). Die Listen der Integration:
   - **7G:** `tempoOf` an `stepActor` in `sim/actions.js`; `'buff'` in `MIRRORED` und `buffLight` in der Lichtschleife; Anzeige der Stärke mit Restzeit im HUD (`setBuff`); Ausdauer über `effort` für Hacke und Gießkanne in `sim/farm.js`; `no_energy` bei `block.remove` als Meldung; optional `pos` für `food.eat`.
   - **7F, nachgezogen:** Ladenfilter `offerOpen` aus `sim/farm.js` in `sim/trade.js` (Saat nur in der passenden Jahreszeit).
   - **7M:** `mapSeen` und `mapMark` in `MIRRORED`; Systeme `createMapSystem({ places })` und `friendshipSystem`; `mapRules` in `RULES`; Karte im Tagebuch (`createValleyMap`, `valley.changed(delta.blocks)`, `lore` nur in Welten mit Wildnis); `stone: stoneGlow(…)` je Figur; `recipeLock(id, rec) || friendRecipeLock(id, rec)` in `sim/crafting.js` und in der Werkbankliste; `friendNews` als Meldung im HUD.
   - **7N:** Tageslänge der Welt (`clockFor`, `dayLengthOf`) überall, wo die Partie die Uhr liest; Namen (`playerNames`, `addressText`, `mountNameTag`); Garderobe mit gesperrten Teilen (`look.set` lehnt mit `locked` ab).
   - **7B:** Uhr-Block (`isClock`, `clockReading`), Gruppen der Leiste und der Werkbank (`BLOCK_GROUPS`, `groupOf`), Färben (`dyedBlock`), Schnittarten im Netz (`CUT_STYLES`).
   - **Wunsch aus 7M:** Zeilen in `FRIEND_UNLOCKS` (`content/people/unlocks.js`) für Inhalte aus 7G, 7F und 7B. Nur wenn die Tore `7g`, `7f` und `7b` grün bleiben, sonst im Bericht als offen nennen.
2. **Szenen 7N, 7B, 7G und 7M laufen lassen** und korrigieren, bis sie in der echten Partie mit zwei Store-Profilen grün sind. Fehler in einem Fachmodul: kleinste Änderung, eigener Commit, Fundstelle im Bericht. Zum Schluss läuft das ganze Tor `7a` einmal vollständig auf dem Endstand.
3. **Bestehende Tore auf dem Endstand.** Trage `7a` in `phase2-pruefen.py` bei Phase 7 ein und lass die ganze Reihe laufen: `env -u HEADED GLIMMER_URL=http://127.0.0.1:8042 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright python3 plan/glimmertal/tests/phase2-pruefen.py --phase 7 <lauf>`. Ohne Last dauert sie etwa 45 Minuten. Rote Tore untersuchen: Fehler im Spiel beheben, veraltete Erwartungen einer Prüfung begründet anpassen. Laufordner fremder Tore in `<datum>-7a-<nr>` umbenennen.
4. **Bericht** `berichte/7a/<lauf>/BERICHT.md`: je Paket, was angeschlossen ist und was nicht, Ergebnis je Tor, gefundene Fehler der Pakete, neue Dateien (für `parts` im Store-Katalog), was nur über Prüfhilfen erreicht wurde, was nicht geprüft ist. Sieh dir die Bildschirmfotos an, bevor du sie als Nachweis nennst.
5. **Übergabe:** alles committet auf `glimmer/7a`, Ergebnis-Commit und offene Punkte in der Übergabe.

## Arbeitsweise

- Jeden Teilschritt selbst auf `glimmer/7a` committen. Kein Push.
- Browser nur kopflos (`HEADED` nicht gesetzt) und stumm, einzelne Tore unter `python3 plan/glimmertal/tests/sperre.py`.
- Keine absoluten Home-Pfade in committeten Dateien, `~` verwenden.
- Unter Last können `unit/2i-jahr` und `unit/1w` an ihren Zeitgrenzen scheitern. Einzeln wiederholen, bevor du das als Fehler wertest.
- Es laufen keine anderen Pakete. Die Browsersperre ist frei.
