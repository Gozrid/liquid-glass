// waechter.mjs — spielt für Prüfungen einen Wächter durch: den Kampf in Runden (W2) und das Rätsel mit Handlung (G10). Rein, läuft in Node und Browser.
//
// battle({ chapterId, state, tick, strike, rounds, warn, max }) → Zahl der Schritte
//   state()              bestätigter Stand der Partie · tick()  ein Schritt der Gastgeberin (samt createGuardianSystem)
//   strike(actorId, encounter)  sendet den Schlag und meldet, ob er zählt
//   rounds               so viele Runden sollen gewonnen sein, ohne Angabe bis zum Sieg (der Schritt ist weiter)
//   warn(encounter)      einmal je Ausholen, zum Ausweichen
// until(tick, wahr, max) → Zahl der Schritte bis wahr()
export function until(tick, holds, max = 2000, what = 'Bedingung') {
  let n = 0;
  while (!holds()) { if (n++ >= max) throw new Error(`${what}: nach ${max} Schritten nicht eingetreten`); tick(); }
  return n;
}
export function battle({ chapterId, state, tick, strike, rounds = Infinity, warn = () => {}, last = false, max = 6000 }) {
  const from = state().records.story[chapterId].step, seen = {};
  let warned = null, n = 0;
  for (;;) {
    const s = state(), rec = s.records.story[chapterId], e = rec.encounter ?? {}, now = s.clock.tick;
    if (rec.step !== from || (e.hits ?? 0) >= rounds) return n;
    if (n++ >= max) throw new Error(`Kampf ${chapterId}: nach ${max} Schritten ${JSON.stringify(e)}`);
    if (e.phase === 'warn' && warned !== e.start) { warned = e.start; warn(e); }
    if (e.phase === 'offen') for (const id of Object.keys(s.actors).sort().reverse()) {
      if (!last && id === e.target) continue;
      if (now < (seen[id] ?? -Infinity) + 17) continue;
      seen[id] = now;
      strike(id, e);
      if (state().records.story[chapterId].step !== from) return n;
    }
    tick();
  }
}

// Für Prüfungen, deren Partie nur Aktionen kennt: Sie öffnen ihren Stand nach edit(stand) neu, hier rechnet das echte System darauf weiter.
// Ausweichen, Mut und Kraft prüft k27.test.mjs mit echter Bewegung, deshalb bleiben fight und energy des Systems hier außen vor.
//   env = { system, world, blocks, physics?, ids, chapterId, mark, kind }   world() aktuell geöffnete Welt · mark Zelle · kind GUARDIANS[…].riddle.calm.kind
/** Uhr und System weiter, bis until(stand) gilt. Ändert den übergebenen Stand. */
export function advance(state, env, until, max = 1200) {
  for (let n = 0; !until(state); n++) {
    if (n >= max) throw new Error(`advance: ${JSON.stringify(state.records.story[env.chapterId])}`);
    state.clock.tick += 1;
    const out = env.system.run({ state, world: env.world(), blocks: env.blocks, physics: env.physics });
    for (const { collection, id, value } of out?.records ?? []) if (collection !== 'fight' && collection !== 'energy') { if (value === null) delete state.records[collection][id]; else (state.records[collection] ??= {})[id] = value; }
    for (const b of out?.blocks ?? []) { state.blockEdits = state.blockEdits.filter((e) => String(e.pos) !== String(b.pos)); state.blockEdits.push(b); }
  }
  return state;
}
const recOf = (state, env) => state.records.story[env.chapterId];
/** Bis das Licht frei liegt. → Figur, die er ansieht */
export function openUp(run, env) {
  let target;
  run.edit((s) => { advance(s, env, (x) => recOf(x, env).encounter?.phase === 'offen'); target = recOf(s, env).encounter.target; });
  return target;
}
const beside = (s, env, spots) => env.ids.forEach((id, i) => { const [dx, dz] = spots[i]; Object.assign(s.actors[id], { pos: [env.mark[0] + 0.5 + dx, env.mark[1], env.mark[2] + 0.5 + dz], yaw: Math.atan2(dx, dz) }); });
/** Kämpft bis zum Sieg oder bis rounds Runden gewonnen sind. strike(actorId) muss zählen. */
export function winFight(run, env, { rounds = Infinity } = {}) {
  const from = recOf(run.state(), env).step, was = structuredClone(run.state().actors), home = () => run.edit((s) => { s.actors = was; });
  run.edit((s) => beside(s, env, [[1.5, 0], [-1.5, 0]]));
  for (let n = 0; n < 100; n++) {
    const rec = recOf(run.state(), env);
    if (rec.step !== from || (rec.encounter?.hits ?? 0) >= rounds) return home();
    const target = openUp(run, env);
    for (const id of env.last?.(recOf(run.state(), env)) ? env.ids : env.ids.filter((x) => x !== target)) { if (recOf(run.state(), env).step === from) run.strike(id); }
    if (recOf(run.state(), env).step === from) run.edit((s) => { s.clock.tick += 16; });
  }
  throw new Error('winFight: kein Sieg');
}
/** Tut nach der richtigen Antwort, was sie sagt, bis der nächste Schritt da ist. Danach stehen beide wieder, wo sie standen. */
export function actCalm(run, env) {
  const from = recOf(run.state(), env).step, m = [env.mark[0] + 0.5, env.mark[1], env.mark[2] + 0.5];
  run.edit((s) => {
    const was = structuredClone([s.actors, s.records.thread ?? null]);
    beside(s, env, env.kind === 'zusammen' ? [[1.5, 0], [2.2, 0]] : [[1.5, 0], [-1.5, 0]]);
    env.ids.forEach((id) => {
      if (['faden', 'faeden'].includes(env.kind)) (s.records.thread ??= {})[id] = { target: [...m], pos: [...s.actors[id].pos], tick: s.clock.tick };
    });
    advance(s, env, (x) => recOf(x, env).step !== from);
    [s.actors] = was;
    if (was[1]) [, s.records.thread] = was; else delete s.records.thread;
  });
}
