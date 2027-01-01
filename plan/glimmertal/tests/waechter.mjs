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

// ---------- Für Browsertore: Was eine Spielerin im Kampf jetzt tut. Rein, liest nur, was auf ihrem Bild zu sehen ist. ----------
const inside = (z, [x, , y], edge) => {
  const dx = x - z.at[0], dz = y - z.at[2];
  if (z.kind === 'kreis') return Math.hypot(dx, dz) < z.r + edge;
  const along = dx * z.dir[0] + dz * z.dir[1];
  return along > -edge && along < z.l + edge && Math.abs(dx * z.dir[1] - dz * z.dir[0]) < z.b + edge;
};
const danger = (zones, p, edge) => zones.some((z) => inside(z, p, edge));
const cellOf = (p) => [Math.floor(p[0]), Math.floor(p[2])], middle = ([x, z]) => [x + 0.5, 0, z + 0.5];
const free = (cells, a, b) => {          // gerade Strecke mit Körperbreite nur über begehbare Zellen
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.2));
  for (let i = 1; i <= n; i++) for (const [u, v] of [[-0.31, -0.31], [0.31, -0.31], [-0.31, 0.31], [0.31, 0.31]]) {
    if (!cells.has(cellOf([a[0] + (b[0] - a[0]) * i / n + u, 0, a[2] + (b[2] - a[2]) * i / n + v]).join())) return false;
  }
  return true;
};
/** Nächste Wegstelle zur nächsten Zelle, für die good gilt. → [x,0,z] oder null (keine erreichbar) */
function toward(cells, from, good) {
  const start = cellOf(from), back = new Map([[start.join(), null]]), queue = [start];
  for (let i = 0; i < queue.length; i++) {
    if (good(middle(queue[i]))) {
      const way = [];
      for (let c = queue[i]; c; c = back.get(c.join())) way.unshift(middle(c));
      for (let k = way.length - 1; k > 0; k--) if (free(cells, from, way[k])) return way[k];
      return way[1] ?? way[0];
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = [queue[i][0] + dx, queue[i][1] + dz], key = c.join();
      if (cells.has(key) && !back.has(key)) { back.set(key, queue[i]); queue.push(c); }
    }
  }
  return null;
}
/** Zwei Plätze möglichst weit auseinander, zwei Schritte vor ihm und mit room Blöcken Platz nach hinten. cells: Set aus 'x,z' auf seiner Höhe */
export function places(cells, mark, room = 2) {
  const m = [mark[0] + 0.5, 0, mark[2] + 0.5], list = [...cells].map((c) => middle(c.split(',').map(Number)))
    .filter((p) => { const d = Math.hypot(p[0] - m[0], p[2] - m[2]); return d >= 1.9 && d <= 2.3 && free(cells, p, [p[0] + (p[0] - m[0]) / d * room, 0, p[2] + (p[2] - m[2]) / d * room]); });
  let best = null;
  for (const a of list) for (const b of list) { const d = Math.hypot(a[0] - b[0], a[2] - b[2]); if (!best || d > best.d + 1e-6) best = { d, pair: [a, b] }; }
  if (!best) throw new Error('kein Platz für zwei am Wächter');
  return best.pair;
}
/** → { go: Stelle oder null, strike: jetzt zuschlagen } */
export function moveOf({ me, actorId, g, cells, home }) {
  const m = g.pos, d = Math.hypot(me[0] - m[0], me[2] - m[2]), at = (p, tol) => Math.hypot(me[0] - p[0], me[2] - p[2]) <= tol;
  if (g.phase === 'warn') return { go: danger(g.zones, me, 0.25) ? toward(cells, me, (p) => !danger(g.zones, p, 0.3)) : null, strike: false };
  if (g.phase === 'offen' && (g.target !== actorId || g.both)) {
    return { go: d <= 2.4 ? null : free(cells, me, home) ? home : toward(cells, me, (p) => p[0] === home[0] && p[2] === home[2]), strike: d <= 2.6 };
  }
  return { go: at(home, 0.35) ? null : free(cells, me, home) ? home : toward(cells, me, (p) => p[0] === home[0] && p[2] === home[2]), strike: false };
}
/** Plätze für die Handlung nach der richtigen Antwort, je Figur einer. */
export function calmPlaces(kind, cells, mark) {
  if (kind !== 'zusammen') return places(cells, mark, 0);          // am Steg des Spiegelsees ist hinter ihm kein Platz zum Ausweichen, aber zum Stehen
  const [a] = places(cells, mark), b = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => [a[0] + x, 0, a[2] + z]).find((p) => free(cells, a, p));
  return [a, b];
}
