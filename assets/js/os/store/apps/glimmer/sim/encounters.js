// Glimmertal: persistierbarer Stand eines gemeinsamen Wächterkampfs und friedliche Rätselwahl.
//
// 7K · Wächter als Wesen (technik.md 16.8). Der Kampf bleibt die Regel story.strike in sim/story.js: Tagebuch und ein Treffer
// an der Figur in der Welt senden dieselbe Aktion, alle Fortschrittskennungen bleiben. Neu sind reine Abfragen für die
// Darstellung und das Zielen, auf beiden Geräten aus dem bestätigten Stand:
//   guardianProps(chapters, records, anchor) → [{ kind: 'guardian', id, chapterId, stepId, pos, hits, requiredHits, last,
//                                                 peaceful, look }…]   look = GUARDIANS[id] (Farben, Höhe) oder null
//     chapters  Kapitel (Objekt nach ID oder Liste), nur Format 2 · anchor(placeId, anchorId) → Zelle oder null
//     Ein Eintrag je spielbarem Kapitel, dessen aktueller Schritt agree: 'encounter' trägt und dessen Marke aufgelöst ist.
//     pos = Mitte der Markenzelle am Boden (Fußpunkt der Wächterfigur). Nach dem Sieg (oder der Rätsellösung) entfällt er.
//   guardianAt({ eye, dir, limit, guardians }) → Eintrag oder null    erste Wächterfigur im Blickstrahl (dir normiert)
//   GUARDIAN_RADIUS = 0.8 · guardianHeight(id) → Höhe der Figur in Blöcken
//   strikeOf(guardian) → { kind: 'story.strike', payload: { chapterId, stepId } } oder null („Friedlich“: Rätsel im Tagebuch)

import { GUARDIANS } from '../content/creatures.js';

const id = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9_.-]{0,63}$/.test(value);

export function checkEncounter(encounter) {
  if (!encounter || typeof encounter !== 'object' || Array.isArray(encounter)
    || Object.keys(encounter).some((key) => !['id', 'hits', 'choices', 'answer'].includes(key))) return false;
  const { hits, choices, answer } = encounter;
  return id(encounter.id) && Number.isSafeInteger(hits) && hits >= 2 && hits <= 100
    && Array.isArray(choices) && choices.length >= 2 && choices.length <= 8 && choices.every(id)
    && new Set(choices).size === choices.length && choices.includes(answer);
}

export function strike(encounter, progress, actorId) {
  if (progress?.last === actorId) return null;
  const hits = (progress?.hits ?? 0) + 1;
  return { hits, last: actorId, won: hits >= encounter.hits };
}

export function encounterView(encounter, progress) {
  if (!encounter) return null;
  return {
    id: encounter.id,
    hits: progress?.hits ?? 0,
    last: progress?.last ?? null,
    requiredHits: encounter.hits,
    choices: [...encounter.choices],
  };
}

// ---------------------------------------------------------------------------
// 7K · Wächter als Figur in der Welt
// ---------------------------------------------------------------------------
export const GUARDIAN_RADIUS = 0.8;
export const guardianHeight = (encounterId) => GUARDIANS[encounterId]?.height ?? 2.8;
const isCell3 = (c) => Array.isArray(c) && c.length === 3 && c.every(Number.isSafeInteger);

export function guardianProps(chapters, records = {}, anchor = () => null) {
  const list = (Array.isArray(chapters) ? chapters : Object.values(chapters ?? {})).filter((c) => c?.format === 2);
  const byId = new Map(list.map((c) => [c.id, c]));
  const peaceful = records.storySettings?.main?.peaceful === true;
  const out = [];
  for (const chapter of list) {
    const rec = records.story?.[chapter.id];
    if (!rec) continue;
    if (chapter.requires) {
      const previous = byId.get(chapter.requires);
      if (!previous || records.story?.[previous.id]?.step !== previous.steps.at(-1).id) continue;
    }
    const step = chapter.steps.find((s) => s.id === rec.step);
    if (!step || step.agree !== 'encounter' || !step.encounter || !step.mark) continue;
    const cell = anchor(step.mark.placeId, step.mark.anchorId);
    if (!isCell3(cell)) continue;
    out.push({
      kind: 'guardian', id: step.encounter.id, chapterId: chapter.id, stepId: step.id,
      pos: [cell[0] + 0.5, cell[1], cell[2] + 0.5],
      hits: rec.encounter?.hits ?? 0, requiredHits: step.encounter.hits, last: rec.encounter?.last ?? null, peaceful,
      look: GUARDIANS[step.encounter.id] ?? null,
    });
  }
  return out;
}

export function guardianAt({ eye, dir, limit = 5, guardians = [] } = {}) {
  let best = null;
  let bestT = Infinity;
  for (const g of guardians) {
    const h = guardianHeight(g.id);
    let near = 0, far = limit;
    for (let i = 0; i < 3 && near <= far; i++) {
      const lo = g.pos[i] - (i === 1 ? 0 : GUARDIAN_RADIUS);
      const hi = g.pos[i] + (i === 1 ? h : GUARDIAN_RADIUS);
      if (Math.abs(dir[i]) < 1e-9) { if (eye[i] < lo || eye[i] > hi) far = -1; continue; }
      const a = (lo - eye[i]) / dir[i], b = (hi - eye[i]) / dir[i];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    if (near <= far && near < bestT) { best = g; bestT = near; }
  }
  return best;
}

export const strikeOf = (g) => (g && !g.peaceful ? { kind: 'story.strike', payload: { chapterId: g.chapterId, stepId: g.stepId } } : null);
