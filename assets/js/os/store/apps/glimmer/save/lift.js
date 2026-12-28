// lift.js — Glimmertal: eine ältere Welt zur Probe auf den aktuellen Inhaltsstand heben, bevor die Partie beginnt (technik.md 18).
// Rein, in Node ladbar. Schreibt nichts: Das eigentliche Heben ist die erste Revision der Partie (play.js, contentSystem), sie geht wie
// jede andere über das Journal an beide Geräte.
//
// liftOf(checkpoint, options?) → Delta oder null      upgradeContent mit Orten, Welt und Ausstattung der Partie. options wie dort
// rehearseLift(checkpoint, { validate, ...options }) → { delta, state } oder null, wenn nichts zu tun ist
//   rechnet das Delta, wendet es auf eine Kopie an und prüft das Ergebnis: mit validate (wie jede geladene Welt), und ob ein zweites
//   Heben nichts mehr ändert. Wirft Error { code: 'lift_failed', cause }. checkpoint bleibt unverändert.

import { applyDelta } from '../state.js';
import { blockTable, WORLD } from '../content/catalog.js';
import { HOF_PATCHES } from '../content/places/weidenhang.js';
import { createWorld } from '../world/chunks.js';
import { settingOf } from '../scene/setting.js';
import { liftDue, upgradeContent } from './migrations.js';

export function liftOf(checkpoint, options = {}) {
  const blocks = blockTable();
  const { places, placement, regions } = settingOf(checkpoint);
  const world = createWorld({ meta: checkpoint, places, blocks, edits: checkpoint.blockEdits });
  return upgradeContent(checkpoint, { patches: HOF_PATCHES, kit: WORLD.kit, getBlock: world.getBlock, blocks, placement, regions, ...options });
}

export function rehearseLift(checkpoint, { validate, ...options } = {}) {
  if (!options.steps && !liftDue(checkpoint)) return null;
  try {
    const delta = liftOf(checkpoint, options);
    if (!delta) return null;
    const state = validate(applyDelta(checkpoint, delta));
    if (liftOf(state, options)) throw new Error('Ein zweites Heben würde noch einmal etwas ändern');
    return { delta, state };
  } catch (cause) {
    throw Object.assign(new Error(`Die Welt ließ sich nicht umstellen (${cause?.message ?? cause})`, { cause }), { code: 'lift_failed' });
  }
}
