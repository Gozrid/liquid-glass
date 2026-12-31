// Vier Wächter mit echter Bedienung besiegen (Korrektur W2):
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-kampf.mjs [altwald] [spiegelsee] [kammgebirge] [daemmermoor] [finale]
// Die Gastgeberin spielt mit Maus und Tasten, der Gast am Tablet nur mit Fingern. Für jedes Gebiet öffnen sie eine Welt, die kurz vor dem Kampf steht. Dann
// weichen beide aus, wenn der Wächter ausholt, ohne sich umzudrehen, und schlagen mit der bloßen Hand zu, sobald sein Licht für sie frei liegt.
// Ohne Angabe laufen Altwald, Spiegelsee, Kammgebirge und Dämmermoor, den Sturmwächter nennt man eigens.

import path from 'node:path';
import { assertServer, closeAll, launch, mod, runDir, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import { WIN, finish, fromStore, player, press, read, seen, sleep, steer, together, turn } from './echt.mjs';
import { moveOf, places } from '../waechter.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
const FIGHTS = ['altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale'];
const only = process.argv.slice(2).filter((c) => FIGHTS.includes(c)), chapters = only.length ? only : FIGHTS.slice(0, 4);
await assertServer();
const run = runDir('echt-kampf');
const t = tally(), J = JSON.stringify, logs = [], metrics = { kampf: {} };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Welt kurz vor dem Kampf, beide ein paar Schritte vor dem Wächter, dazu die begehbaren Zellen um ihn. */
function before(chapter) {
  const steps = STORY_CHAPTERS[chapter].steps, i = steps.findIndex((s) => s.agree === 'encounter'), step = steps[i];
  const world = playedWorld(chapter, steps[i - 1].id, { hour: 10, names: { 1: 'Lena', 2: 'Tom' }, peaceful: false }), w = open(world), mark = w.anchor(step.mark.placeId, step.mark.anchorId), [mx, y, mz] = mark;
  const solid = (x, h, z) => !!w.blocks.list[w.world.getIndex(x, h, z)]?.solid, cells = new Set();
  for (let x = mx - 12; x <= mx + 12; x++) for (let z = mz - 12; z <= mz + 12; z++) if (solid(x, y - 1, z) && !solid(x, y, z) && !solid(x, y + 1, z) && w.world.getBlock(x, y, z) !== 'block.water') cells.add([x, z].join());
  const spots = places(cells, mark);
  w.ids.forEach((id, k) => { world.actors[id].pos = [spots[k][0], y, spots[k][2]]; });
  world.blockEdits.sort((a, b) => a.pos[0] - b.pos[0] || a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2]);
  world.worldId = `w-echtkampf-${chapter}`;
  world.name = `Kampf ${chapter}`;
  return { world, step, cells, spots, need: step.encounter.hits };
}

/** Eine Spielerin im Kampf, bis er vorbei ist. */
async function play(p, chapter, home, cells, state) {
  const lean = steer(p), pictures = {};
  let blows = 0;
  try {
    while (!state.over) {
      const s = await read(p, (d, id) => { const f = d.fight(); return { me: d.me().pos, yaw: d.me().yaw, g: f.guardians[0] ?? null, fallen: f.fallen, mut: f.mut, sight: d.sight(), actorId: d.actorId, rec: d.records().story[id] }; }, chapter);
      if (!s) throw new Error(`${p.name}: keine Partie`);
      if (s.rec.step !== state.from) { state.over = true; break; }
      state.mut[p.name] = Math.min(state.mut[p.name] ?? 9, s.mut);
      if (s.fallen) { state.falls += 1; state.over = true; throw new Error(`${p.name} ist gefallen`); }
      if (!s.g) { await sleep(60); continue; }
      const next = moveOf({ me: s.me, actorId: s.actorId, g: s.g, cells, home });
      if (next.go) { await lean(wrap(Math.atan2(-(next.go[0] - s.me[0]), -(next.go[2] - s.me[2])) - s.yaw)); continue; }
      await lean(null);
      const name = `${chapter}-${s.g.phase}-${p.name}`;
      if (s.g.phase === 'warn' && s.g.age > 0.6 && !pictures[name]) { pictures[name] = true; await p.shot(path.join(run.dir, `${name}.png`)); continue; }
      const dx = s.g.pos[0] - s.me[0], dz = s.g.pos[2] - s.me[2], off = Math.abs(wrap(Math.atan2(-dx, -dz) - s.yaw));
      if (s.g.phase !== 'warn' && (off > 0.25 || (next.strike && !s.sight.guardian && !s.sight.creature))) { await turn(p, [s.g.pos[0], s.g.pos[1] + 1.4, s.g.pos[2]], { tol: 0.06 }); continue; }
      if (next.strike && (s.sight.guardian || s.sight.creature)) { await press(p, 'break'); blows += 1; if (!pictures[name]) { pictures[name] = true; await p.shot(path.join(run.dir, `${name}.png`)); } }
      await sleep(30);
    }
  } finally { await lean(null); }
  return blows;
}

const browser = await launch();
for (const chapter of chapters) {
  const { world, step, cells, spots, need } = before(chapter);
  const A = await player(browser, { name: 'A' }), B = await player(browser, { name: 'B', touch: true });
  const both = [A, B], t0 = Date.now();
  try {
    await Promise.all(both.map(fromStore));
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'kampf.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"]`).waitFor();
    await together(A, B, world);
    if (!await seen(B, (d) => d.fight().guardians[0] ?? null)) throw new Error('kein Wächter im Bild');
    const start = Date.now(), state = { from: step.id, over: false, falls: 0, mut: {} };
    const stop = setTimeout(() => { state.over = true; state.late = true; }, 240000);
    const blows = await Promise.all(both.map((p, i) => play(p, chapter, spots[i], cells, state))).finally(() => { clearTimeout(stop); state.over = true; });
    const end = await Promise.all(both.map((p) => seen(p, (d, [id, next]) => (d.records().story[id].step === next ? next : null), [chapter, step.next], 5000)));
    metrics.kampf[chapter] = { sekunden: Math.round((Date.now() - start) / 1000), runden: need, schlaege: blows, tiefsterMut: state.mut };
    t.check(`${chapter}: Maus und Finger besiegen den Wächter in ${need} Runden, niemand fällt`, end.every((e) => e === step.next) && !state.late, J(metrics.kampf[chapter]));
    t.check(`${chapter}: beide haben getroffen`, blows.every((n) => n > 0), J(blows));
    t.check(`${chapter}: beide Welten sind danach gleich`, !!await sameLive(A, B));
  } catch (err) {
    t.check(`${chapter}: ohne Abbruch`, false, err.stack);
    for (const p of both) await p.shot(path.join(run.dir, `abbruch-${chapter}-${p.name}.png`));
  }
  t.note(`${chapter}: ${Math.round((Date.now() - t0) / 1000)} s`);
  for (const p of both) { logs.push(...p.logs); await p.close(); }
}
await closeAll(browser);
process.exit(await finish(t, run, metrics, logs, 'node plan/glimmertal/tests/browser/echt-kampf.mjs') ? 1 : 0);
