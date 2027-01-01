// waechter-seite.mjs — Wächter auf den Paketseiten, deren Partie nur Aktionen kennt (4g, 5see, 5moor, 6fin): Das echte System rechnet auf dem Stand weiter,
// geschlagen wird mit der Aktion der Seite. window.waechter = { fight(runden), calm() }
import { createGuardianSystem } from '../../../../../assets/js/os/store/apps/glimmer/sim/encounters.js';
import { GUARDIANS } from '../../../../../assets/js/os/store/apps/glimmer/content/creatures.js';
import * as physics from '../../../../../assets/js/os/store/apps/glimmer/world/collision.js';
import { actCalm, winFight } from '../../waechter.mjs';

/** state() · edit(stand) öffnet einen geänderten Stand · strike(slot) → angenommen? */
export function guardian({ chapters, anchor, blocks, world, state, edit, strike }) {
  const env = () => {
    const s = state(), [chapter, step] = chapters.flatMap((c) => { const at = c.steps.find((x) => x.id === s.records.story[c.id]?.step); return at?.encounter ? [[c, at]] : []; })[0] ?? [];
    if (!step) throw new Error('kein Wächter dran');
    return { system: createGuardianSystem({ chapters, anchor }), world, blocks, physics, ids: Object.keys(s.actors).sort(), chapterId: chapter.id, mark: anchor(step.mark.placeId, step.mark.anchorId),
      kind: GUARDIANS[step.encounter.id].riddle.calm.kind, last: (rec) => GUARDIANS[step.encounter.id].fight.beide && (rec.encounter?.hits ?? 0) === step.encounter.hits - 1 };
  };
  const run = { state, edit(change) { const s = structuredClone(state()); change(s); edit(s); },
    strike(actorId) { if (!strike(state().actors[actorId].slot)) throw new Error('Schlag abgelehnt'); } };
  window.waechter = { fight: (rounds = Infinity) => winFight(run, env(), { rounds }), calm: () => actCalm(run, env()) };
}
