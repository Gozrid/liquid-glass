# 6S · Freies Formen · 07.12.2026

Basis `482faeb` auf Branch `glimmer/6s`. `main` stand bei der Lieferung unverändert auf `482faeb`, also gab es nichts zusammenzuführen. Node v26.14.0 auf Darwin arm64. Alle 539 reinen Prüfungen bestanden, davon 9 neue in `6s.test.mjs`. [Protokoll](unit.txt)

## Dateien

| Datei | `parts`-Pfad | Änderung |
| --- | --- | --- |
| `sim/building.js` | `glimmer/sim/building.js` | `blueprintRules` und reine Hilfen ergänzt, Kopfkommentar mit Datensatz und Ablehnungsgründen |
| `plan/glimmertal/tests/unit/6s.test.mjs` | – | neu |

`sim/actions.js` ist unverändert. `blueprintRules` wird direkt aus `sim/building.js` importiert. Neue Ablehnungsgründe gibt es nicht, alle stehen schon in `REASONS`. Es gibt auch keine neue Datei im Paket.

## Signaturen

```js
import { blueprintRules, blueprintCells, blueprintNeed, blueprintMissing, blueprintSkips,
  BLUEPRINT_LIMIT, BLUEPRINT_EDGE, BLUEPRINT_NAME, BLUEPRINT_CELLS, BLUEPRINT_BOUND } from './sim/building.js';

blueprintCells(blueprint, { turn = 0, mirror = null } = {}) → { size: [w, h, d], cells: [[dx, dy, dz, blockId]…] }
blueprintNeed(blueprint) → { [itemId]: anzahl }            // Schlüssel sortiert
blueprintMissing(blueprint, inventar) → { [itemId]: fehlend } // inventar = { items }, {} heißt: reicht
blueprintSkips(blocks) → Set<blockId>                      // blocks = { list, index }
```

- **Spiegeln vor Drehen.** `mirror: 'x'` spiegelt innerhalb von `size` entlang x, `'z'` entlang z. Danach dreht `turn` in Vierteldrehungen um die Hochachse, und zwar im Drehsinn von `yaw`, also von oben gesehen gegen den Uhrzeigersinn: `[x, z] → [z, −x]`.
- **Ergebnis.** Die umgeformten Zellen beginnen wieder bei `[0, 0, 0]` und stehen in der Reihenfolge y, z, x. Bei ungeradem `turn` tauschen Breite und Tiefe.
- **Gerichtete Blöcke.** Die Blocktabelle kennt keine, deshalb bleibt die `blockId` beim Drehen gleich.
- **Fehler.** Eine falsche Blaupause wirft `TypeError`, falsche Optionen werfen `RangeError`.
- **Grenzwerte.** `BLUEPRINT_LIMIT = 12`, `BLUEPRINT_EDGE = 16`, `BLUEPRINT_NAME = 24`, `BLUEPRINT_CELLS = 2048`.

Datensatz, Beispiel aus dem Prüfhaus (gekürzt):

```json
{ "collection": "blueprint", "id": "bp1",
  "value": { "id": "bp1", "name": "Unser Haus", "size": [6, 6, 5], "by": "p-…", "tick": 0,
             "cells": [[0, 0, 0, "block.cobble"], [1, 0, 0, "block.cobble"], …, [4, 4, 0, "block.brick"], …] } }
```

- **Kennung.** `id` ist `'bp' + Revision der Kopie`. Sie ist eindeutig und wird nach dem Löschen nicht wieder vergeben.
- **Name.** Der Rand wird entfernt. Danach muss der Name 1 bis 24 Zeichen lang sein, gezählt in Codepunkten, und darf keine Steuerzeichen enthalten.
- **Größe.** `size` ist der umschließende Quader der gespeicherten Blöcke, siehe Abweichungen.

## Aktionen und Ablehnungsgründe

Die Prüfreihenfolge entspricht der von `form.place`. Abgelehnte Aktionen ändern nur `lastActions`.

| Aktion | Gründe in Prüfreihenfolge | Wirkung |
| --- | --- | --- |
| `blueprint.copy { from, to, name }` | `invalid` (Form, Name) · `locked` · `full` (schon 12) · `out_of_bounds` (eine Ecke) · `invalid` (Kante > 16) · `out_of_reach` (nächste Zelle der Auswahl zum Auge) · `nothing_there` (kein kopierbarer Block) · `too_many` (> 2048 Blöcke) | Datensatz `blueprint[id]`, die Welt bleibt unverändert |
| `blueprint.place { id, origin, turn?, mirror? }` | `invalid` (Form, `turn` ∉ 0…3, `mirror` ∉ null/'x'/'z') · `locked` · `nothing_there` (unbekannte id) · `invalid` (gespeicherte Blaupause unlesbar oder mit nicht setzbarem Block) · `out_of_bounds`, `out_of_reach` (origin) · je Zielzelle in der Reihenfolge y, z, x: `out_of_bounds`, `occupied`, `blocked_by_actor` · `no_material` (gesamter Bedarf) | Blöcke, `inventory` und Löschung der Vorschläge auf den Zielzellen in **einer** Revision |
| `blueprint.remove { id }` | `invalid` · `locked` · `nothing_there` | `blueprint[id] = null`. Jede Figur darf löschen. |

## Ausgelassene Blöcke

`blueprintSkips` leitet die Liste aus der Blocktabelle ab. Ausgelassen wird jeder Block mit `!solid || !breakable`, dazu die abbaubaren, ortsgebundenen Blöcke aus `BLUEPRINT_BOUND`.

- **Nicht fest oder nicht abbaubar:** Luft, Wasser (Quellen), Ackerboden, Beet, Saatgutbündel und Lichtsaat. Solche Blöcke gibt es nie im Bestand, deshalb könnte eine Platzierung sie auch nie bezahlen. Neue, nicht abbaubare Ortsblöcke, etwa von 6FIN, fallen ohne Änderung an `building.js` heraus.
- **`BLUEPRINT_BOUND`:** Gemeinschaftstruhe (`records.chest`), Bett (`rest.start`), Versandkiste (`sim/trade.js`), Futtertrog und Bienenstock (`records.trough`, `records.hive`) sowie die sechs Hofgeräte Werkbank, Ofen, Kochherd, Schmiede, Webstuhl und Fass (`records.station`, `STATIONS`).

Story-Marken sind bisher Anker an Positionen und keine eigenen Blöcke. Einen gewöhnlichen Block an einer Markenzelle zu kopieren erzeugt keine neue Marke.

## Messwerte

Diese Werte liefert die Diagnose `MESS` in `unit.txt`. Die Zahlen in Klammern stammen aus dem Einzellauf, die anderen aus dem Gesamtlauf unter Last. Die größte erlaubte Blaupause ist eine Auswahl von 16 × 16 × 16 mit 2048 Blöcken der längsten kopierbaren Kennung `block.ore_glimmer`. Sie liegt an der Ecke `[-96, 40, -96]` der Standardwelt, damit die Koordinaten im Delta dreistellig sind. Gesetzt wurde sie mit `turn 3, mirror 'x'`.

| Form | Kopie | Setzen: Prüfen und Anwenden mit Licht | Gast `applyDelta` | nur Prüfen bis `no_material` | Teilstücke |
| --- | --- | --- | --- | --- | --- |
| Schachbrett | 2,9 ms (3,1) | 25,8 ms (16,4) | 23,1 ms (13,9) | 4,8 ms (2,2) | 16 |
| volle untere Hälfte | 8,4 ms (2,6) | 17,1 ms (13,4) | 17,1 ms (12,4) | 1,2 ms (1,1) | 16 |

Größen und Sichern:

- **Delta einer Platzierung:** 104 802 B als `delta`-Nachricht, das sind 40 % der Nachrichtengrenze des Datenkanals. Die Grenze liegt bei `a=max-message-size:262144` in `net/invite.js`.
- **Delta einer Kopie:** etwa 60 066 B.
- **Ohne Zellgrenze:** Mit 4096 Blöcken wären es 209 076 B, also 80 % der Grenze. Eine um 13 Zeichen längere Blockkennung würde die Grenze überschreiten. `peer.send` wirft dann, und `lost()` beendet die Verbindung. Deshalb gilt `BLUEPRINT_CELLS = 2048`: Eine hohle Hülle von 16³ hat 1352 Zellen und passt ganz hinein, ebenso eine Auswahl mit bis zu acht vollen Lagen Boden.
- **Weltdokument mit zwölf größten Blaupausen:** 718 096 B statt 836 B, je Blaupause 59 763 B. Das sind 59 zusätzliche Abgleichsteile zu je 12 KiB. Schreiben dauert 4,8 ms, Lesen und Prüfen 6,8 ms, der Fingerabdruck 5,7 ms (Einzellauf).

## Prüftor

`node --test plan/glimmertal/tests/unit/6s.test.mjs`: 9 von 9 bestanden. Gastgeberin und Gast laufen als zwei getrennte Simulationen mit eigenen Welten. Nach jeder Aktion wird `readState()` beider Seiten verglichen.

1. Vor `ability.freiform` lehnen alle drei Aktionen für beide Figuren mit `locked` ab. Datensätze und Blöcke bleiben unverändert.
2. **Haus mit Dach:** Das Haus aus Bruchstein, Planken, Fenster, Laterne, Satteldach und Schornstein, mit Bett und Truhe darin, liegt über der Grenze x = 15/16.
   - Figur 2 kopiert es mit vertauschten Ecken und einem Rand aus Luft. Bett und Truhe fehlen in der Blaupause, die Größe ist auf `[6, 6, 5]` zugeschnitten.
   - Figur 1 setzt es mit `turn 1, mirror 'x'` über die Grenzen x = 31/32 und z = 31/32 (vier Teilstücke). Jede Zielzelle auf Gastgeberin und Gast stimmt mit einer unabhängig gerechneten Umformung überein.
   - Inventar, Vorschlag auf der Schornsteinzelle und das Ergebnis liegen in einer Revision (`rev + 1`), die Fingerabdrücke sind gleich.
   - Eine wiederholte Aktions-ID liefert kein Delta, und das Material bleibt. Nachgespielt mit `applyDeltas` ergibt sich derselbe Stand.
3. Fehlt ein einziger Dachziegel, liegt eine Zelle außerhalb der Grenze oder origin außer Reichweite, ist die zuletzt geprüfte Zelle belegt oder steht dort eine Figur, dann kommt der jeweilige Grund. Blöcke und Datensätze bleiben unverändert.
4. Getestet sind Namen (leer, nur Leerzeichen, 25 Zeichen, Zeilenumbruch, Zahl, 24 Umlaute), Kantenlänge 16 und 17, Weltgrenze, Reichweite, eine Auswahl nur aus Luft, ein einzelnes Bett, die 13. Blaupause (`full`), Löschen durch die andere Figur, `turn`/`mirror` falsch oder fehlend, zusätzliche Felder, eine volle Auswahl von 16³ (`too_many`) und genau 2048 Blöcke. Unlesbare gespeicherte Blaupausen und solche mit Bett oder unbekanntem Block ergeben `invalid`.
5. **Rollenwechsel:** Der Stand des Gastgeräts wird mit `encodeWorld` gesichert und mit `decodeWorld` geladen, die frühere Gästin ist danach Gastgeberin. Beide Blaupausen bleiben samt Fingerabdruck erhalten. Danach wird mit `turn 2, mirror 'z'` gesetzt, und nach erneutem Speichern und Laden sind Blaupausen und Haus vorhanden.
6. `blueprintCells` ergibt alle zwölf Kombinationen gegen eine unabhängige Rechnung, und eine unsymmetrische Form hat acht verschiedene Lagen. Weitere Fälle: Der Drehsinn wurde gegen `forwardOf(yaw)` geprüft, `mirror 'x'` mit `turn 2` gleicht `mirror 'z'`, und `blueprintNeed`/`blueprintMissing` sind getestet.
7. Die Liste der ausgelassenen Blöcke folgt aus der Blocktabelle. Ein angehängter, nicht abbaubarer Block fällt automatisch heraus.

## Abweichungen vom Vertrag (rückwärtsverträglich)

- **`size` zugeschnitten.** Leere Randschichten der Auswahl werden nicht gespeichert, und die kleinste Blockecke liegt bei `[0, 0, 0]`. So setzt `origin` die Ecke des Bauwerks und nicht die eines Luftrands. Die Form bleibt `[w, h, d]` mit Kanten ≤ 16.
- **Reichweite bei `blueprint.copy`.** Der Vertrag nennt keine. Die nächste Zelle der Auswahl muss in Reichweite des Auges liegen. Markiert die Figur die zweite Ecke per Zielstrahl und sendet gleich, ist das immer erfüllt.
- **`turn` und `mirror` sind bei `blueprint.place` wahlfrei** (Vorgabe 0 und `null`). Ein Aufruf mit allen vier Feldern wie in 15.3 wirkt unverändert.
- **Neue Grenze:** `BLUEPRINT_CELLS = 2048` Blöcke je Blaupause, Ablehnung mit `too_many` (Begründung unter Messwerte).
- **Gründe aus `REASONS` wiederverwendet:** `full` bei zwölf vorhandenen Blaupausen, `too_many` bei zu vielen Blöcken, `nothing_there` bei unbekannter Blaupause oder einer Auswahl ohne kopierbaren Block.

## Offene Punkte für die Integration

- **`play.js`:** `import { blueprintRules } from './sim/building.js';` ergänzen und in `RULES` nach `...giftRules` die Angabe `...blueprintRules` einfügen:
  `const RULES = { ...baseRules, ...formRules, ...giftRules, ...blueprintRules, ...farmRules, ...craftRules, ...tradeRules, ...chestRules, ...shopRules, ...villageRules };`
- **`sim/story.js`:** `ABILITIES` kennt `freiform` noch nicht. `grant` mit `abilityId: 'freiform'` braucht den Eintrag (6FIN oder I).
- **`ui/hud.js` (6U oder I):** Mehrere Texte passen nicht zu Blaupausen.
  - `too_many` lautet „Schon sehr viele Vorschläge – nimm erst welche an.“ Im Blaupausenkontext passt etwa „Zu viele Blöcke für eine Blaupause (höchstens 2048).“
  - `locked` verweist auf die Hofprobe.
  - `full` („Schon voll – mehr passt gerade nicht.“) und `nothing_there` passen.
- **Bedienung (6U):** Vorschau mit `blueprintCells(bp, { turn, mirror })` plus `origin`, Bedarf mit `blueprintNeed`, Fehlmengen mit `blueprintMissing(bp, inventoryOf(state, actorId))`. Kanten über 16 und mehr als 2048 Blöcke sollte die Bedienung vor dem Senden abfangen.
- **Darstellung:** Eine Platzierung meldet bis zu 16 Teilstücke auf einmal. Das Auftragsziel „große Bauaktionen in begrenzten Gruppen darstellen“ liegt in der Darstellung (`stage.dirty`) und ist hier nicht bearbeitet.
- `arbeitspakete.md` (Zeile 6S) ist nicht abgehakt, weil die Datei der Integration gehört.

## Nicht geprüft

- Es gibt keinen Browserlauf und keine echte WebRTC-Verbindung. Die Nachrichtengröße ist gemessen, aber nicht über einen Datenkanal gesendet.
- Der Anschluss an `play.js`, Tagebuch und Vorschau ist nicht geprüft, ebenso die Freischaltung über das Finale.
- Die Messwerte stammen aus Node (V8) auf einem schnellen Rechner. Auf Tablets und mit Mesh-Neubau im Worker dauert es länger.
- Die IndexedDB-Ablage großer Deltas ist nur über die Textgröße abgeschätzt.

## Wiederholen

```sh
node --test plan/glimmertal/tests/unit/6s.test.mjs
node --test plan/glimmertal/tests/unit/
```
