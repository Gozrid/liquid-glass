// content-6/index.js — Glimmertal: die Schritte von Inhaltsstand 5 auf 6, je Eintrag des Korrekturplans eine Datei.
// Rein, wie save/migrations.js. Anleitung mit Beispiel und Prüfungen: technik.md 18.
//
// Diese Liste legt die Reihenfolge fest. Ein Paket füllt nur `run` in seiner eigenen Datei und ändert hier nichts. Braucht ein
// weiterer Eintrag einen Schritt, bekommt er eine eigene Datei, eine Zeile hier (am Ende) und einen Platz in `parts`
// (catalog/spiele.js).
//
// Schritt = { id, needs, run }
//   id     Kennung des Eintrags in Kleinbuchstaben. Sie steht nach dem Heben in world.info.patched und bleibt deshalb für immer.
//   needs  Orte, die in der Welt liegen müssen, zum Beispiel ['himmelsinseln']. Fehlt einer, wartet der Schritt, bis er da ist.
//   run    null, solange das Paket nicht gebaut ist: Der Schritt gilt dann als offen und läuft beim nächsten Öffnen nach.
//          Sonst run(ctx) → { blocks?: [{ pos, blockId }], records?: [{ collection, id, value }] } oder null (hier nichts zu tun)
//          oder { later: true }: Gerade steht etwas im Weg. Der Schritt bleibt offen und läuft beim nächsten Öffnen noch einmal.
//
// ctx = {
//   state               der Stand mit allem, was frühere Schritte dieser Umstellung geschrieben haben. blockEdits: die Blockänderungen
//                       der Welt vor der Umstellung. Eine tief eingefrorene Kopie: Wer hineinschreibt, bekommt einen TypeError, auch
//                       mit sort() oder push(). Geänderte Datensätze baut ein Schritt neu, { ...alt, step: 'saat' }.
//   blocks              Blocktabelle { list, index }, eingefroren
//   getBlock(x, y, z)   → blockId, frühere Schritte eingerechnet
//   edited(x, y, z)     Hat die Welt hier eine eigene Änderung, auch Luft? Dort darf kein Schritt schreiben.
//   placeOf(placeId)    → { origin, place } oder null, eingefroren
//   figures             [{ min, max }…] Zellen, die die Figuren belegen (max ausgeschlossen)
// }
//
// Datensätze sind reine JSON-Daten. actors, clock und lastActions schreibt allein die Simulation, world.info die Umstellung: Eine
// Figur versetzt kein Schritt, er räumt ihre Zelle frei.
//
// Regeln: keine Uhr, kein Zufall, gleiche Eingabe ergibt gleiche Ausgabe. Ein zweiter Lauf auf dem Ergebnis ändert nichts. Zwei
// Schritte schreiben nie dieselbe Zelle oder denselben Datensatz. Ein Verstoß bricht die ganze Umstellung ab, die Welt bleibt, wie
// sie war.

import p2 from './p2.js';
import g15 from './g15.js';
import g6 from './g6.js';
import w1 from './w1.js';
import w3 from './w3.js';
import g2 from './g2.js';

export const CONTENT_6 = Object.freeze([p2, g15, g6, w1, w3, g2]);
