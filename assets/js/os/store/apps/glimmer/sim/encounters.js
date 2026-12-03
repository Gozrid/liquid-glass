// Glimmertal: persistierbarer Stand eines gemeinsamen Wächterkampfs und friedliche Rätselwahl.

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
