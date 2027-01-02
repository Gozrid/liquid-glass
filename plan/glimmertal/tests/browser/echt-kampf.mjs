// Fünf Wächter mit echter Bedienung besiegen (Korrekturen W2 und P1):
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-kampf.mjs [altwald] [spiegelsee] [kammgebirge] [daemmermoor] [finale] [waffen] [nebengeschichte]
// Die Gastgeberin spielt mit Maus und Tasten, der Gast am Tablet nur mit Fingern. Für jedes Gebiet öffnen sie eine Welt, die kurz vor dem Kampf steht. Dann
// weichen beide aus, wenn der Wächter ausholt, ohne sich umzudrehen, und schlagen mit der bloßen Hand zu, sobald sein Licht für sie frei liegt.
// Geprüft ist auch, was danach gilt: Niemand hat etwas verloren, jeder Schlag und jeder Treffer hat die richtige Kraft gekostet, und am Leuchtpunkt geht das
// Kapitel weiter (Korrektur P1). In der Station „waffen“ stehen beide 19 Blöcke vor dem Schleusenwächter, nehmen Kupferschwert und Wanderstab aus der Leiste in die Hand,
// laufen hin und schlagen damit. Geprüft ist, dass jeder Schlag die Kraft der Waffe hat: Er bricht so viel von der Schale und kostet so viel Kraft,
// wie in content/creatures.js steht. Die letzte Station führt Heddas Nebengeschichte nach dem Finale bis zur Belohnung. Ohne Angabe laufen alle sieben.

import fs from 'node:fs';
import path from 'node:path';
import { assertServer, closeAll, launch, mod, runDir, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import { WIN, button, choose, finish, free, fromStore, goal, player, press, read, scenes, seen, sleep, sleepTillMorning, steer, together, turn, visit, walk } from './echt.mjs';
import { moveOf, places } from '../waechter.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
const { guardianDef } = await import(mod('glimmer/sim/encounters.js'));
const { CREATURES, HAND, weaponDef } = await import(mod('glimmer/content/creatures.js'));
const FIGHTS = ['altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale'], ARMED = 'waffen', SIDE = 'nebengeschichte';
const asked = process.argv.slice(2), ALL = [...FIGHTS, ARMED, SIDE], known = asked.filter((c) => ALL.includes(c)), stations = known.length ? known : ALL;
const fights = [...FIGHTS, ARMED].filter((c) => stations.includes(c));
/** Kampf mit Waffen: von diesem Anker aus laufen beide hin, A mit dem Schwert, B mit dem Stab. */
const WEAPONS = { chapter: 'spiegelsee', from: 'story-stein', ids: ['item.weapon.sword.copper', 'item.weapon.staff'] };
const TOUCH = Math.max(...Object.values(CREATURES).map((c) => c.touch?.kraft ?? 0));      // teuerste Berührung eines Wesens, das sich einmischt
await assertServer();
const run = runDir('echt-kampf');
const t = tally(), J = JSON.stringify, logs = [], metrics = { kampf: {} };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Welt kurz vor dem Kampf, beide ein paar Schritte vor dem Wächter, dazu die begehbaren Zellen um ihn. armed: beide stehen am Anker davor, die Waffen liegen auf der
 *  Leiste. near: je eine Zelle auf ihrem Weg, sechs Blöcke vor ihm. */
function before(chapter, armed = null) {
  const steps = STORY_CHAPTERS[chapter].steps, i = steps.findIndex((s) => s.agree === 'encounter'), step = steps[i];
  const world = playedWorld(chapter, steps[i - 1].id, { hour: 10, names: { 1: 'Lena', 2: 'Tom' }, peaceful: false }), w = open(world), mark = w.anchor(step.mark.placeId, step.mark.anchorId), [mx, y, mz] = mark;
  const solid = (x, h, z) => !!w.blocks.list[w.world.getIndex(x, h, z)]?.solid, cells = new Set();
  for (let x = mx - 12; x <= mx + 12; x++) for (let z = mz - 12; z <= mz + 12; z++) if (solid(x, y - 1, z) && !solid(x, y, z) && !solid(x, y + 1, z) && w.world.getBlock(x, y, z) !== 'block.water') cells.add([x, z].join());
  const spots = places(cells, mark);
  w.ids.forEach((id, k) => { world.actors[id].pos = [spots[k][0], y, spots[k][2]]; });
  let near = null;
  if (armed) {
    const [fx, , fz] = w.anchor(step.mark.placeId, armed.from), far = ([x, z], [u, v]) => Math.hypot(x - u, z - v), list = [...cells].map((c) => c.split(',').map(Number));
    const start = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]].map(([dx, dz]) => [fx + dx, fz + dz]).filter(([x, z]) => solid(x, y - 1, z) && !solid(x, y, z) && !solid(x, y + 1, z));
    const way = list.filter((c) => { const d = far(c, [mx, mz]); return d >= 5.5 && d <= 7.5; }).sort((a, b) => far(a, [fx, fz]) - far(b, [fx, fz]));
    const second = (all) => all.find((c) => far(c, all[0]) >= 1.4);
    [start, way].forEach((all) => { if (!second(all)) throw new Error(`${chapter}: kein Platz zum Hinlaufen`); });
    [start[0], second(start)].forEach(([x, z], k) => { world.actors[w.ids[k]].pos = [x + 0.5, y, z + 0.5]; });
    near = [way[0], second(way)].map(([x, z]) => [x, y, z]);
    armed.ids.forEach((id, k) => { const inv = world.records.inventory[w.ids[k]]; inv.items = Object.fromEntries(Object.entries({ ...inv.items, [id]: 1 }).sort(([a], [b]) => (a < b ? -1 : 1))); inv.bar[inv.bar.indexOf(null)] = id; });
  }
  world.blockEdits.sort((a, b) => a.pos[0] - b.pos[0] || a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2]);
  world.worldId = `w-echtkampf-${armed ? ARMED : chapter}`;
  return { world, step, cells, spots, near, mark, need: step.encounter.hits };
}

/** Eine Spielerin im Kampf, bis er vorbei ist. */
async function play(p, chapter, home, cells, state, station = chapter) {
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
      const name = `${station}-${s.g.phase}-${p.name}`;
      if (s.g.phase === 'warn' && s.g.age > 0.6 && !pictures[name]) { pictures[name] = true; await p.shot(path.join(run.dir, `${name}.png`)); continue; }
      const dx = s.g.pos[0] - s.me[0], dz = s.g.pos[2] - s.me[2], off = Math.abs(wrap(Math.atan2(-dx, -dz) - s.yaw));
      if (s.g.phase !== 'warn' && (off > 0.25 || (next.strike && !s.sight.guardian && !s.sight.creature))) { await turn(p, [s.g.pos[0], s.g.pos[1] + 1.4, s.g.pos[2]], { tol: 0.06 }); continue; }
      if (next.strike && (s.sight.guardian || s.sight.creature)) { await press(p, 'break'); blows += 1; if (!pictures[name]) { pictures[name] = true; await p.shot(path.join(run.dir, `${name}.png`)); } }
      await sleep(30);
    }
  } finally { await lean(null); }
  return blows;
}

/** Schreibt in der Seite Bild für Bild mit, bis der Kampf vorbei ist: Kraft vorher und nachher, Zahl der Schläge und der Treffer, dazu jeder Schlag auf die Schale
 *  { wer, vorher, nachher } (nachher 0: Runde gewonnen). Der letzte Schlag fehlt darin, mit ihm ist der Kampf vorbei. Liest nur. */
const ledger = (p, chapter, from) => read(p, (d, [chapter, from]) => new Promise((resolve) => {
  const start = d.fight(), swings = new Set([start.swing]), hurts = new Set([start.hit]), vorher = d.energy().value, t0 = performance.now(), schale = [];
  let e = d.records().story[chapter].encounter ?? {};
  const step = () => {
    const f = d.fight();
    swings.add(f.swing); hurts.add(f.hit);
    const rec = d.records().story[chapter], now = rec.encounter ?? {};
    if (rec.step === from) {
      if ((now.hits ?? 0) > (e.hits ?? 0)) schale.push({ wer: now.last, vorher: e.schale, nachher: 0 });
      else if (now.schale < e.schale) schale.push({ wer: now.last, vorher: e.schale, nachher: now.schale });
      e = now;
    }
    if (rec.step !== from || performance.now() - t0 > 250000) resolve({ vorher, nachher: d.energy().value, schlaege: swings.size - 1, treffer: hurts.size - 1, schale });
    else requestAnimationFrame(step);
  };
  step();
}), [chapter, from]);

const browser = await launch();
for (const station of fights) {
  const armed = station === ARMED ? WEAPONS : null, chapter = armed?.chapter ?? station, hands = [0, 1].map((i) => weaponDef(armed?.ids[i] ?? null));
  const { world, step, cells, spots, near, mark, need } = before(chapter, armed);
  const A = await player(browser, { name: 'A' }), B = await player(browser, { name: 'B', touch: true });
  const both = [A, B], t0 = Date.now();
  try {
    await Promise.all(both.map(fromStore));
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'kampf.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"]`).waitFor();
    await together(A, B, { worldId: world.worldId, figure: 1 });
    if (!await seen(B, (d) => d.fight().guardians[0] ?? null)) throw new Error('kein Wächter im Bild');
    const bag = () => Promise.all(both.map((p) => read(p, (d) => d.items()))), had = await bag(), books = Promise.all(both.map((p) => ledger(p, chapter, step.id)));
    if (armed) {
      // Waffe aus der Leiste in die Hand, dann hinlaufen: A mit Tasten und Maus, B am Knüppel
      const far = () => Promise.all(both.map((p) => read(p, (d, m) => Math.hypot(d.me().pos[0] - m[0] - 0.5, d.me().pos[2] - m[2] - 0.5), mark))), from = await far();
      await Promise.all(both.map((p, i) => choose(p, armed.ids[i])));
      t.check(`${station}: beide nehmen ihre Waffe in die Hand, und beide Geräte sehen es`, (await Promise.all(both.map((p) => seen(p, (d, ids) => { const h = Object.values(d.held()); return ids.every((id) => h.includes(id)); }, armed.ids, 5000)))).every(Boolean), armed.ids.join(', '));
      await Promise.all(both.map((p, i) => walk(p, near[i])));
      const to = await far();
      metrics.anlauf = { vorher: from, nachher: to };
      t.check(`${station}: beide laufen mit Tasten und Knüppel zum Wächter`, from.every((d) => d >= 15) && to.every((d) => d <= 8.5), J(metrics.anlauf));
    }
    const start = Date.now(), state = { from: step.id, over: false, falls: 0, mut: {} };
    const stop = setTimeout(() => { state.over = true; state.late = true; }, 240000);
    const blows = await Promise.all(both.map((p, i) => play(p, chapter, spots[i], cells, state, station))).finally(() => { clearTimeout(stop); state.over = true; });
    const end = await Promise.all(both.map((p) => seen(p, (d, [id, next]) => (d.records().story[id].step === next ? next : null), [chapter, step.next], 5000)));
    metrics.kampf[station] = { sekunden: Math.round((Date.now() - start) / 1000), runden: need, schlaege: blows, tiefsterMut: state.mut };
    t.check(`${station}: Maus und Finger besiegen den Wächter in ${need} Runden, niemand fällt`, end.every((e) => e === step.next) && !state.late, J(metrics.kampf[station]));
    t.check(`${station}: beide haben getroffen`, blows.every((n) => n > 0), J(blows));
    const has = await bag(), lost = both.flatMap((p, i) => Object.entries(had[i]).filter(([id, n]) => (has[i][id] ?? 0) < n).map(([id, n]) => `${p.name}: ${id} ${n} → ${has[i][id] ?? 0}`));
    t.check(`${station}: niemand hat im Kampf etwas verloren`, !lost.length, lost.join(', '));
    // Ein Schlag kostet die Kraft der Waffe, mit der Hand 1. Ein Treffer des Wächters kostet seine Kraft, die Berührung eines Wesens höchstens TOUCH
    const kraft = metrics.kampf[station].kraft = await books;
    const worst = Math.max(guardianDef(step.encounter.id).fight.kraft, TOUCH);
    t.check(`${station}: Die Kraft sinkt genau um Schläge und Treffer`, kraft.every((k, i) => { const rest = k.vorher - k.nachher - k.schlaege * hands[i].kraft; return k.treffer ? rest >= k.treffer && rest <= k.treffer * worst : rest === 0; }), J(kraft));
    if (armed) {
      // Beide Geräte schreiben dieselben Schläge mit. Mit der Hand bräche jeder nur 1 heraus
      const ids = await Promise.all(both.map((p) => read(p, (d) => d.actorId))), list = kraft[0].schale, own = ids.map((id) => list.filter((s) => s.wer === id));
      t.check(`${station}: Jeder Schlag bricht so viel aus der Schale, wie die Waffe stark ist`, own.every((l, i) => l.some((s) => s.vorher - s.nachher > HAND.damage) && l.every((s) => s.nachher === Math.max(0, s.vorher - hands[i].damage))) && own[0].length + own[1].length === list.length, J({ staerke: hands.map((w) => `${w.name} ${w.damage}`), schlaege: own }));
    }
    await scenes(both, 8000);
    await Promise.all(both.map(free));
    if (STORY_CHAPTERS[chapter].steps.find((s) => s.id === step.next).when) t.check(`${station}: Danach zeigt das Kapitel beiden den nächsten Leuchtpunkt`, (await Promise.all(both.map((p) => seen(p, (d) => d.step()?.mark ?? null)))).every(Boolean), step.next);
    else {
      await goal(both, chapter, step.next);
      await scenes(both, 6000);
      await Promise.all(both.map(free));
      const rec = await read(A, (d, id) => d.records().story[id], chapter);
      t.check(`${station}: Danach geht das Kapitel weiter, „${step.next}“ ist mit echter Bedienung getan`, rec.done.includes(step.next), J(rec));
    }
    t.check(`${station}: beide Welten sind danach gleich`, !!await sameLive(A, B));
  } catch (err) {
    t.check(`${station}: ohne Abbruch`, false, err.stack);
    for (const p of both) await p.shot(path.join(run.dir, `abbruch-${station}-${p.name}.png`));
  }
  t.note(`${station}: ${Math.round((Date.now() - t0) / 1000)} s`);
  for (const p of both) { logs.push(...p.logs); await p.close(); }
}
if (stations.includes(SIDE)) {
  // Nach dem Finale stehen beide auf einer Anhöhe im Osten. Hedda hat ihre Geschichte erzählt und wartet auf sechs Planken
  const file = new URL('../fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world', import.meta.url), { worldId } = JSON.parse(fs.readFileSync(file, 'utf8')).world;
  const A = await player(browser, { name: 'A' }), B = await player(browser, { name: 'B', touch: true }), both = [A, B];
  const side = (p) => read(p, (d) => d.records().sideStory?.hedda ?? null), lamps = () => Promise.all(both.map((p) => read(p, (d) => d.items()['block.lantern'] ?? 0)));
  try {
    await Promise.all(both.map(fromStore));
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles(file.pathname);
    await A.page.locator(`${WIN} .glim-world[data-world="${worldId}"]`).waitFor();
    await together(A, B, { worldId, figure: 1 });
    await scenes(both);
    // In dieser Welt ist es kurz vor Mitternacht: erst schlafen, am Morgen steht Hedda am Rathaus
    await sleepTillMorning(both);
    await scenes(both);
    const before = await lamps(), from = await side(A), planks = await read(A, (d) => d.items()['block.plank']);
    await Promise.all(both.map((p) => visit(p, 'hedda')));
    await button(A, 'village.side:', async () => (await side(A)).done.includes('holz'));
    t.check('Nebengeschichte: Hedda nimmt sechs Planken für die Tafel', from.step === 'holz' && await read(A, (d) => d.items()['block.plank']) === planks - 6, J(await side(A)));
    await button(B, 'village.side:', async () => !!(await side(B)).reward);
    await A.shot(path.join(run.dir, 'nebengeschichte-A.png'));
    const end = await side(A), after = await lamps();
    t.check('Nebengeschichte: Mit beiden an der Glocke ist sie zu Ende, die drei Laternen sind da', end.done.includes('glocke') && end.reward.itemId === 'block.lantern' && after[0] + after[1] === before[0] + before[1] + 3, J({ end, before, after }));
    await Promise.all(both.map(free));
    await scenes(both);
    t.check('Nebengeschichte: beide Welten sind danach gleich', !!await sameLive(A, B));
  } catch (err) {
    t.check('Nebengeschichte: ohne Abbruch', false, err.stack);
    for (const p of both) await p.shot(path.join(run.dir, `abbruch-${SIDE}-${p.name}.png`));
  }
  for (const p of both) { logs.push(...p.logs); await p.close(); }
}
await closeAll(browser);
process.exit(await finish(t, run, metrics, logs, 'node plan/glimmertal/tests/browser/echt-kampf.mjs') ? 1 : 0);
