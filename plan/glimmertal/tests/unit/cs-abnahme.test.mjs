// Cutscenes J · Gesamtabnahme: Bild neben dem Text auf dem Handy quer (technik.md 17.4)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { sceneWorld, open } from '../szenen/welt.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const { SCENES } = await load('scene/list.js');
const { sceneEnv } = await load('scene/setting.js');
const { compileScene, sceneAt } = await load('scene/timeline.js');
const { inFrame, mixCamera, roomOf } = await load('scene/shots.js');
const { perspective, viewMatrix, mul } = await load('render/camera.js');
const { raycast } = await load('world/collision.js');

const FLACH = { fenster: { width: 832, height: 220 }, vollbild: { width: 844, height: 390 }, klein: { width: 667, height: 210 }, notch: { width: 844, height: 390, left: 47, right: 47 } };

test('Handy quer: Text und Antworten stehen neben dem Bild, sonst unten', () => {
  for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }, { width: 1180, height: 820 }, { width: 500, height: 400 }]) {
    const r = roomOf(size);
    assert.deepEqual([r.side, r.shift, r.aspect], [null, 0, size.width / size.height]);
    assert.deepEqual(roomOf(size, true).side, null);
  }
  for (const [name, size] of Object.entries(FLACH)) for (const asks of [false, true]) {
    const r = roomOf(size, asks), half = (r.aspect * size.height) / size.width, from = (r.shift - half + 1) / 2 * size.width, to = (r.shift + half + 1) / 2 * size.width;
    assert.ok(r.side.text >= 220 && (asks ? r.side.answers >= 180 : r.side.answers === 0), name);
    assert.ok(Math.abs(to + 8 + (asks ? r.side.answers : r.side.text) + 8 + (size.right ?? 0) - size.width) < 1e-6, `${name}: freier Teil endet an der rechten Spalte`);
    assert.ok(Math.abs(from - (asks ? 16 + r.side.text + (size.left ?? 0) : 0)) < 1e-6, `${name}: freier Teil beginnt am Rand oder an der linken Spalte`);
    assert.ok(to - from > size.width * 0.25, `${name}: es bleibt Platz für das Bild`);
  }
});

test('Verschobene Bildmitte: Zeichnung und Rechnung sind sich einig, ein Übergang gleitet', () => {
  const cam = { eye: [3, 4, 5], yaw: 0.7, pitch: -0.2, fovY: 0.95, shift: -0.4 }, aspect = 3.8, p = [-1, 3.5, 0.5];
  const m = mul(perspective(cam.fovY, aspect, 0.05, 200, cam.shift), viewMatrix(cam.eye, cam.yaw, cam.pitch));
  const at = (r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r], q = inFrame(cam, aspect, p);
  assert.ok(Math.abs(at(0) / at(3) - q.x) < 1e-5 && Math.abs(at(1) / at(3) - q.y) < 1e-5);
  assert.equal(perspective(1, 1.5, 0.1, 10)[8], -0);
  assert.equal(mixCamera({ ...cam, target: p, shift: undefined }, { ...cam, target: p }, 0.5).shift, -0.2);
});

test('Handy quer: In keiner Szene liegt das Gesicht der sprechenden Figur oder das Motiv unter dem Text', () => {
  const bad = [];
  for (const s of SCENES) for (const peaceful of s.beats.some((b) => b.when) ? [true, false] : [true]) {
    const st = sceneWorld(s, { peaceful }), q = open(st);
    const c = compileScene(s, sceneEnv({ world: q.world, anchor: q.anchor, raycast: (o, d, max) => raycast(q.world, o, d, max), records: st.records, actors: st.actors, actorId: q.ids[0], people: q.village.peopleAt(st.clock.tick, st.records) }));
    for (const [name, size] of Object.entries(FLACH)) for (const [i, beat] of c.beats.entries()) if (!beat.off && beat.text) for (const k of [0.3, 1]) {
      const room = roomOf(size, !!beat.choice), t = beat.dur * k, view = sceneAt(c, i, t, { aspect: room.aspect }), shot = beat.shots.findLast((x) => t >= x.begin).shot, half = (room.aspect * size.height) / size.width;
      const ids = new Set([...(view.text.unseen ? [] : [view.text.who]), ...(['alle', 'nah', 'schulter', 'umkreisen'].includes(shot.shot) ? [].concat(shot.on ?? shot.around) : [])]);
      for (const id of ids) {
        const f = view.figures.find((x) => x.id === id);
        if (!f?.visible) continue;
        const p = inFrame({ ...view.camera, shift: room.shift }, size.width / size.height, [f.pos[0], f.pos[1] + f.height * 0.86, f.pos[2]]);
        if (p.depth < 0.3 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;                // nicht im Bild: Sache der Bildprüfung
        if (p.x > room.shift + half || p.x < room.shift - half) bad.push(`${s.id} ${name} Abschnitt ${i} bei ${k}: ${id} bei ${p.x.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual(bad, []);
});

test('Dunkle Haut: Der Blick bleibt lesbar, Augen ohne Kontrast bekommen einen hellen Rand', async () => {
  const { actorParts, eyesStandOut } = await load('render/actors.js');
  const { LOOKS } = await load('content/looks.js');
  const count = (skin, eyes) => actorParts({ id: 'a', slot: 1, pos: [0, 0, 0], look: { body: 'mittel', skin, hair: 'kurz', hairColor: 1, eyes, top: 'hemd', topColor: 0, bottomColor: 0 } }).length;
  const plain = count(0, 0);
  LOOKS.skin.forEach((s, skin) => LOOKS.eyes.forEach((e, eyes) => {
    const n = (c) => c.map((v) => (v > 1 ? v / 255 : v));
    assert.equal(count(skin, eyes) - plain, eyesStandOut({ skin: n(s), eyes: n(e) }) ? 0 : 2, `Haut ${skin}, Augen ${eyes}`);
  }));
  assert.equal(count(0, 1), plain, 'helle Haut bleibt, wie sie war');
  assert.equal(count(6, 0), plain + 2, 'dunkle Augen auf dunkler Haut');
});

/** Kommt man zu Fuß von start nach goal? Eine Stufe hinauf, beliebig hinab, wie es Schritt und Sprung im Spiel schaffen. Wasser trägt nicht. */
function reaches({ world, blocks }, start, goal) {
  const solid = (x, y, z) => world.inBounds(x, y, z) && !!blocks.list[blocks.index[world.getBlock(x, y, z)]]?.solid, open = (x, y, z) => world.inBounds(x, y, z) && !solid(x, y, z);
  const seen = new Set([start.join()]), queue = [start], end = goal.join();
  for (const c of queue) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = c[0] + dx, z = c[2] + dz;
    let y = c[1];
    if (!open(x, y + 1, z)) { if (!(open(x, y + 2, z) && open(c[0], y + 2, c[2]))) continue; y += 1; } else if (!open(x, y, z)) { if (!open(x, y + 2, z) || !open(c[0], y + 2, c[2])) continue; y += 1; }
    if (!open(x, y, z) || !open(x, y + 1, z)) continue;
    while (y > 0 && open(x, y - 1, z)) y -= 1;
    const key = [x, y, z].join();
    if (y > 0 && !seen.has(key)) { seen.add(key); queue.push([x, y, z]); }
    if (key === end) return true;
  }
  return false;
}

test('Nach jeder Szene kommen beide wieder weg, egal wo sie vorher standen', async () => {
  const { travelCells } = await load('sim/story.js'), bad = [], cell = (p) => [Math.floor(p[0]), Math.round(p[1]), Math.floor(p[2])];
  for (const s of SCENES) for (const peaceful of [true, false]) for (const from of ['dort', 'hof']) {
    const st = sceneWorld(s, { peaceful }), q = open(st), [a, b] = q.ids;
    const door = q.anchor('weidenhang', 'door'), top = q.anchor('himmelsinseln', 'korb-inseln');
    let n = 90000;
    const act = (actorId, kind, payload) => q.sim.submitAction({ actorId, actionId: ++n, kind, payload }).result;
    if (from === 'hof') { const cells = travelCells((p) => q.world.getBlock(...p), q.blocks, door, 2).map((c) => [c[0] + 0.5, c[1], c[2] + 0.5]); act(a, 'pruefung.setzen', { move: { [a]: cells[0], [b]: cells[1] } }); }
    if (!act(a, 'scene.start', { sceneId: s.id, who: [a, b], probe: true }).accepted) { bad.push(`${s.id}: beginnt nicht`); continue; }
    for (const stage of ['dunkel', 'da']) for (const id of q.ids) { const m = q.sim.readState().records.scene.main; act(id, 'scene.ready', { run: m.run, stage }); }
    assert.ok(q.sim.readState().records.scene.main?.open, `${s.id}: offen`);
    for (const id of q.ids) act(id, 'scene.skip', { run: q.sim.readState().records.scene.main?.run, on: true });
    const after = q.sim.readState(), goal = (p) => (p[1] > 60 ? top : door);
    assert.ok(!after.records.scene.main, `${s.id}: beendet`);
    for (const id of q.ids) { const c = cell(after.actors[id].pos), g = goal(c); if (!reaches(q, c, g)) bad.push(`${s.id} ${peaceful ? 'friedlich' : 'gefahren'} von ${from}: ${c} erreicht ${g} nicht`); }
  }
  assert.deepEqual(bad, []);
});
