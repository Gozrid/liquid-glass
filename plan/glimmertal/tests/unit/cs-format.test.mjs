// Cutscenes A1/A2 · Format, Zeitleiste und Kamera (technik.md 17.1 bis 17.5)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { sceneWorld, open } from '../szenen/welt.mjs';
import { PROBE, VORLAGE } from '../szenen/probe.js';

const load = (file) => import(mod(`glimmer/${file}`));
const { expandScene, sceneList, validateScene, wrongReply, SHOTS, EASES, TEXT_MAX } = await load('scene/format.js');
const { SCENES, allScenes, sceneRefs } = await load('scene/list.js');
const { sceneEnv } = await load('scene/setting.js');
const { compileScene, sceneAt, blockOverlay } = await load('scene/timeline.js');
const { inFrame, easeOf } = await load('scene/shots.js');
const { findPath, pathOf, pathAt } = await load('scene/cast.js');
const { raycast } = await load('world/collision.js');
const { GIFTS, SCENE_PROPS, sceneParts } = await load('render/props/scene.js');
const { bildHinweise } = await import('../szenen/sicht.js');

const scenes = allScenes(PROBE), probe = scenes.find((s) => s.id === 'probe.alles');
const state = sceneWorld(probe, { scenes }), w = open(state, { scenes });
const refs = sceneRefs({ anchors: w.anchors, places: w.setting.places, blocks: w.blocks, scenes });
const envOf = (over = {}) => sceneEnv({ world: w.world, anchor: w.anchor, raycast: (o, d, max) => raycast(w.world, o, d, max), records: state.records, actors: state.actors,
  actorId: w.ids[0], people: w.village.peopleAt(state.clock.tick, state.records), minute: 600, ...over });
const plain = (v) => JSON.parse(JSON.stringify(v));
// Handy hoch, Handy quer, Tablet, Computer
const ASPECTS = { hoch: 390 / 844, quer: 844 / 390, tablet: 820 / 1180, computer: 1440 / 900 };

test('ausgelieferte Szenen und Probeszenen sind gültig', () => {
  for (const s of [...SCENES, ...scenes]) assert.deepEqual(validateScene(s, refs), [], s.id);
});

test('Falsche Antwort: ein Satz für alle oder einer je Antwort, unbekannte Antworten und zu lange Sätze fallen auf', () => {
  const at = probe.beats.findIndex((b) => b.choice), withWrong = (wrong) => { const s = plain(probe); s.beats[at].choice.wrong = wrong; return validateScene(s, refs).map((e) => [e.path, e.code]); };
  const p = `beats[${at}].choice.wrong`, long = 'x'.repeat(TEXT_MAX + 1);
  assert.deepEqual(withWrong('Nein.'), []);
  assert.deepEqual(withWrong({ trennen: 'Nein.' }), []);
  assert.deepEqual(withWrong({ trennen: 'Nein.', giessen: 'Zu nass.' }), [[`${p}.giessen`, 'unknown_answer']]);
  assert.deepEqual(withWrong({ trennen: long }), [[`${p}.trennen`, 'bad_text']]);
  assert.deepEqual(withWrong(long), [[p, 'bad_text']]);
  assert.deepEqual(withWrong(['Nein.']), [[p, 'bad_text']]);
  assert.equal(wrongReply({ wrong: 'Nein.' }, 'trennen'), 'Nein.');
  assert.equal(wrongReply({ wrong: { trennen: 'Dann stirbt sie.' } }, 'trennen'), 'Dann stirbt sie.');
  assert.match(wrongReply({ wrong: { trennen: 'Dann stirbt sie.' } }, 'anders'), /Überlegt noch einmal/);
  assert.match(wrongReply({}, 'trennen'), /Überlegt noch einmal/);
});

test('wide: Szenen mit weitem Blick übers Tal oder zu den Inseln zeigen auch auf dem Handy sechs Teilstücke', () => {
  assert.deepEqual(SCENES.filter((s) => s.wide).map((s) => s.id).sort(), ['finale.ballonfahrt', 'finale.tal', 'neben.pim', 'prolog.absturz']);
  assert.ok(validateScene({ ...plain(probe), wide: 6 }, refs).some((e) => e.path === 'wide' && e.code === 'bad_flag'));
});

test('swap: Wer im Spiel an der Station der anderen steht, spielt deren Rolle, auf beiden Geräten gleich', () => {
  const s = { ...plain(probe), swap: true, cast: { ich: { at: 'waechter' }, du: { at: 'schrein' } },
    beats: [{ camera: { shot: 'nah', on: 'ich' }, gesture: { ich: 'wave' } }, { text: 'Weiter.', camera: { shot: 'alle', on: ['ich', 'du'] }, move: { du: { to: 'ich' } } }] };
  delete s.props; delete s.blocks;
  assert.deepEqual(validateScene(s, refs), []);
  assert.ok(validateScene({ ...s, swap: 1 }, refs).some((e) => e.path === 'swap' && e.code === 'bad_flag'));
  const [a, b] = w.ids, spot = (id) => w.anchor('altwald', id).map((v, i) => v + (i === 1 ? 0 : 0.5));
  const film = (actorId, atMark, atShrine, over = {}) => compileScene({ ...s, ...over }, envOf({ actorId, actors: { ...state.actors, [atMark]: { ...state.actors[atMark], pos: spot('waechter') }, [atShrine]: { ...state.actors[atShrine], pos: spot('schrein') } } }));
  const waves = (c) => { const f = sceneAt(c, 0, 0.5, {}).figures.find((x) => x.gesture?.kind === 'wave'); return f.id; };
  assert.equal(waves(film(a, a, b)), 'ich');
  assert.equal(waves(film(b, a, b)), 'du', 'auf dem Gerät der anderen winkt dieselbe Figur');
  assert.equal(waves(film(a, b, a)), 'du');
  assert.equal(waves(film(a, b, a, { swap: false })), 'ich', 'ohne swap bleibt jede in ihrer Rolle');
  const c = film(a, b, a), me = c.beats[0].tracks.ich.start.pos;
  assert.ok(Math.hypot(me[0] - spot('schrein')[0], me[2] - spot('schrein')[2]) < 1.5);
  assert.ok(c.beats[1].tracks.ich.moves.length === 1 && !c.beats[1].tracks.du.moves.length);
});

test('Fehler nennen Stelle und Grund', () => {
  const broken = (edit) => { const s = plain(probe); edit(s); return validateScene(s, refs); };
  const at = (list, path, code) => assert.ok(list.some((e) => e.path === path && e.code === code && e.message), `${path} ${code}: ${JSON.stringify(list)}`);
  at(broken((s) => { s.beats[0].kamera = 1; }), 'beats[0].kamera', 'unknown_field');
  at(broken((s) => { s.beats[0].camera.shot = 'zoom'; }), 'beats[0].camera.shot', 'unknown_shot');
  at(broken((s) => { s.beats[0].camera.from = 'nirgends'; }), 'beats[0].camera.from', 'unknown_anchor');
  at(broken((s) => { s.cast.niemand = { at: 'waechter' }; }), 'cast.niemand', 'unknown_person');
  at(broken((s) => { s.beats[2].say = 'hedda'; }), 'beats[2].say', 'not_in_cast');
  at(broken((s) => { s.beats[5].gesture.ich = 'rad'; }), 'beats[5].gesture.ich', 'unknown_gesture');
  at(broken((s) => { s.beats[1].gesture.wurzelwaechter = 'wave'; }), 'beats[1].gesture.wurzelwaechter', 'unknown_gesture');
  at(broken((s) => { s.beats[0].sound = 'tusch'; }), 'beats[0].sound', 'unknown_sound');
  at(broken((s) => { s.beats[2].text = 'x'.repeat(141); }), 'beats[2].text', 'text_too_long');
  at(broken((s) => { s.after = { chapter: 'altwald', step: 'x' }; }), 'after', 'unknown_step');
  at(broken((s) => { s.after = { hug: true, world: 'neu' }; }), 'after', 'bad_after');
  at(broken((s) => { s.beats[0].build.tor = true; }), 'beats[0].build.tor', 'unknown_group');
  at(broken((s) => { s.blocks.bruecke.show = 'block.gibtsnicht'; }), 'blocks.bruecke.show', 'unknown_block');
  at(broken((s) => { delete s.beats[0].camera; }), 'beats[0].camera', 'no_camera');
  at(broken((s) => { s.beats[9].choice.options = { a: 'nur eine' }; }), 'beats[9].choice.options', 'bad_choice');
  // auch grob falsche Eingaben melden statt zu werfen
  for (const odd of [null, 1, {}, { beats: [null] }, { id: 'a', cast: { ich: 1 }, beats: [{ camera: 3, move: [], props: 1, light: 2, particles: 'x', title: 3 }] }]) assert.ok(validateScene(odd, refs).length > 0);
});

test('Vorlage: Werte füllen Namen, Orte und Auslöser', () => {
  const list = expandScene(VORLAGE);
  assert.deepEqual(list.map((s) => [s.id, s.name, s.place, s.after.chapter, s.beats[0].title]), [['probe.gabe.formstab', 'Gabe: Formstab', 'altwald', 'altwald', 'Formstab'], ['probe.gabe.wasserform', 'Gabe: Wasserform', 'spiegelsee', 'spiegelsee', 'Wasserform']]);
  assert.deepEqual(list.map((s) => s.beats[0].particles.color), [[255, 214, 120], [120, 200, 255]]);
  for (const s of list) assert.deepEqual(validateScene(s, refs), []);
  assert.throws(() => expandScene({ ...VORLAGE, instances: [{ id: 'x', values: { ort: 'altwald' } }] }), /\$gabe fehlt/);
  assert.throws(() => sceneList([probe, probe]), /doppelt/);
});

test('die Probeszene benutzt jede Einstellung, jeden Übergang gibt es', () => {
  const used = new Set(probe.beats.flatMap((b) => [].concat(b.camera ?? [])).map((c) => c.shot));
  assert.deepEqual([...used].sort(), Object.keys(SHOTS).sort());
  for (const e of EASES) { assert.equal(easeOf(e, 0), 0); assert.equal(easeOf(e, 1), 1); let last = 0; for (let k = 0; k <= 1; k += 0.05) { const v = easeOf(e, k); assert.ok(v >= last - 1e-12); last = v; } }
});

test('sceneAt: vorwärts, rückwärts und mitten hinein dasselbe Bild', () => {
  const a = compileScene(probe, envOf()), b = compileScene(probe, envOf());
  assert.equal(a.warnings, undefined);
  const stops = a.beats.flatMap((beat, i) => (beat.off ? [] : [0, 0.31, 0.77, 1].map((k) => [i, beat.dur * k])));
  const forward = stops.map(([i, t]) => plain(sceneAt(a, i, t)));
  const back = [...stops].reverse().map(([i, t]) => plain(sceneAt(b, i, t))).reverse();
  assert.deepEqual(back, forward);
  for (const s of forward) {
    for (const v of [...s.camera.eye, ...s.camera.target, s.camera.yaw, s.camera.pitch, s.camera.fovY]) assert.ok(Number.isFinite(v));
    for (const f of s.figures) assert.ok(f.pos.every(Number.isFinite) && Number.isFinite(f.yaw));
  }
});

test('Dauern, Text im Takt, Spuren gleichzeitig', () => {
  const c = compileScene(probe, envOf());
  assert.equal(c.beats[0].dur, 4);                       // Fahrt 4 s, Titel 3,8 s, Brücke 3,5 s
  const said = c.beats[2];
  assert.equal(said.text.text, 'Wer weckt mich? Ada und Bo, ich kenne euer Licht.');
  assert.equal(sceneAt(c, 2, 0).text.shown < 3, true);
  const half = sceneAt(c, 2, said.text.plan.dur / 2).text.shown;
  assert.ok(half > 10 && half < said.text.text.length);
  assert.equal(sceneAt(c, 2, 0, { full: true }).text.done, true);
  assert.equal(sceneAt(c, 2, said.dur).text.done, true);
  // Jorin geht: Weg, Schritte und Ankunft vor der Figur
  const walk = c.beats[3], steps = walk.events.filter((e) => e.name === 'step');
  assert.ok(steps.length >= 4, `${steps.length} Schritte`);
  const end = sceneAt(c, 3, walk.dur), jorin = end.figures.find((f) => f.id === 'jorin'), ich = end.figures.find((f) => f.id === 'ich');
  assert.equal(jorin.visible, true);
  assert.ok(Math.abs(Math.hypot(jorin.pos[0] - ich.pos[0], jorin.pos[2] - ich.pos[2]) - 1.4) < 0.1);
  assert.equal(sceneAt(c, 8, 0.1).figures.find((f) => f.id === 'jorin').visible, false);
});

test('Laufwege: nie durch Blöcke, immer auf festem Boden', () => {
  const c = compileScene(probe, envOf()), solid = (x, y, z) => w.blocks.list[w.world.getIndex(Math.floor(x), Math.floor(y), Math.floor(z))].solid;
  for (let t = 0; t <= c.beats[3].motion; t += 0.05) {
    const p = sceneAt(c, 3, t).figures.find((f) => f.id === 'jorin').pos;
    assert.equal(solid(p[0], p[1] + 0.1, p[2]), false, `steckt bei ${p}`);
    assert.equal(solid(p[0], p[1] + 1.1, p[2]), false);
  }
  // Durchs Dorf: von jeder Haustür zum Markt, quer an Häusern vorbei
  const market = w.anchor('lindhain', 'market'), doors = w.anchors.filter((a) => a.placeId === 'lindhain' && a.id.startsWith('door.'));
  assert.equal(doors.length, 12);
  let bends = 0;
  for (const d of doors) {
    const way = findPath(w.world, [d.pos[0] + 0.5, d.pos[1], d.pos[2] + 0.5], [market[0] + 0.5, market[1], market[2] + 2.5]);
    assert.ok(way, d.id);
    if (way.length > 2) bends += 1;
    const path = pathOf(way);
    for (let s = 0; s <= path.length; s += 0.25) { const p = pathAt(path, s); assert.equal(solid(p[0], p[1] + 0.6, p[2]) || solid(p[0], p[1] + 1.5, p[2]), false, `${d.id} steckt bei ${p}`); }
  }
  assert.ok(bends > 3, 'Wege gehen um Häuser herum');
});

test('near: der Weg endet im gewünschten Abstand vor dem Ziel, beide treffen sich in der Mitte', () => {
  const meet = (near) => { const c = compileScene({ id: 'probe.nah', name: 'Nah', place: 'altwald', after: { world: 'neu' }, cast: { ich: { at: ['waechter', [-1.2, 0, -3]] }, du: { at: ['waechter', [1.2, 0, -3]] } },
    beats: [{ camera: { shot: 'alle', on: ['ich', 'du'] }, move: { ich: { to: [['ich', 'du'], [0, 0, 0]], near }, du: { to: [['ich', 'du'], [0, 0, 0]], near } } }] }, envOf()); const [a, b] = sceneAt(c, 0, c.beats[0].dur).figures; return [Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]), c.warnings]; };
  for (const near of [0.4, 0.8]) { const [d, w] = meet(near); assert.ok(Math.abs(d - 2 * near) < 0.05, `${near}: ${d}`); assert.equal(w, undefined); }
  assert.ok(Math.abs(meet(3)[0] - 2.4) < 0.05, 'schon näher als near: beide bleiben stehen');
});

test('Blöcke nur im Bild: alt, nach und nach neu, am Ende der echte Block', () => {
  const c = compileScene(probe, envOf()), n = c.groups.bruecke.cells.length, shown = (t, i = 0) => blockOverlay(sceneAt(c, i, t)).filter(([, id]) => id !== null).length;
  assert.ok(n > 0);
  assert.equal(shown(0), n);
  const mid = shown(2);
  assert.ok(mid > 0 && mid < n);
  assert.equal(shown(4), 0);
  assert.equal(shown(1, 5), 0);
  assert.equal(c.groups.bruecke.cells.every(({ pos }) => w.world.getBlock(...pos) === 'block.plank'), true);
});

test('Blockgruppe mit only: Selbstgebautes bleibt im Bild stehen', () => {
  const s = plain(probe); s.blocks.bruecke.only = 'block.plank';
  assert.deepEqual(validateScene(s, refs), []);
  const env = envOf(), all = compileScene(s, env).groups.bruecke.cells, own = all[0].pos.join();
  assert.equal(all.length, compileScene(probe, env).groups.bruecke.cells.length);
  const world = Object.create(w.world, { getBlock: { value: (...pos) => (pos.join() === own ? 'block.stone' : w.world.getBlock(...pos)) } });
  const c = compileScene(s, { ...env, world });
  assert.equal(c.groups.bruecke.cells.length, all.length - 1);
  assert.ok(blockOverlay(sceneAt(c, 0, 0)).every(([pos]) => pos.join() !== own));
  const none = compileScene(s, { ...env, world: Object.create(w.world, { getBlock: { value: () => 'block.stone' } }) });
  assert.deepEqual(blockOverlay(sceneAt(none, 0, 2)), []);
  s.blocks.bruecke.only = 'block.gibtsnicht';
  assert.deepEqual(validateScene(s, refs).map((e) => [e.path, e.code]), [['blocks.bruecke.only', 'unknown_block']]);
});

test('Entscheidung und Bedingungen folgen dem Spielstand', () => {
  const calm = compileScene(probe, envOf()), hot = compileScene(probe, envOf({ records: { ...state.records, storySettings: { main: { peaceful: false } } } }));
  assert.equal(calm.beats[9].off, false);
  assert.equal(calm.beats[9].choice.step, 'waechter');
  assert.equal(hot.beats[9].off, true);
  assert.throws(() => sceneAt(hot, 9, 0));
  const again = plain(state.records);
  again.story.altwald.done.push('waechter');
  assert.equal(compileScene(probe, envOf({ records: again })).beats[9].off, true);
});

test('Kamera: Motiv im Bild und Auge frei, in allen vier Bildformaten und aus beiden Sichten', () => {
  for (const actorId of w.ids) for (const [name, aspect] of Object.entries(ASPECTS)) {
    const c = compileScene(probe, envOf({ actorId }));
    for (const [i, beat] of c.beats.entries()) if (!beat.off) for (const k of [0, 0.2, 0.5, 0.8, 1]) {
      const s = sceneAt(c, i, beat.dur * k, { aspect }), where = `${name} Abschnitt ${i} bei ${k}`;
      const [x, y, z] = s.camera.eye.map(Math.floor);
      assert.equal(w.world.getIndex(x, y, z), 0, `${where}: Auge in ${w.world.getBlock(x, y, z)}`);
      const shot = beat.shots.findLast((q) => beat.dur * k >= q.begin).shot;
      const subjects = shot.shot === 'alle' ? shot.on : ['nah', 'schulter', 'folgen'].includes(shot.shot) ? [shot.on] : shot.shot === 'umkreisen' ? shot.around : [];
      for (const id of [].concat(subjects)) {
        const f = s.figures.find((q) => q.id === id), head = [f.pos[0], f.pos[1] + f.height * 0.86, f.pos[2]], p = inFrame(s.camera, aspect, head);
        assert.ok(p.depth > 0.4 && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98, `${where}: ${id} bei ${p.x.toFixed(2)}/${p.y.toFixed(2)}`);
      }
    }
  }
});

test('Bildprüfung: ein Gegenstand vor der Figur oder am Auge fällt auf, Schein und Durchsichtiges nicht', () => {
  const look = { shot: 'fest', at: ['waechter', [0, 1.6, -5]], look: 'ich', time: 2 };
  const hints = (props) => bildHinweise(compileScene({ id: 'probe.bild', name: 'Bild', place: 'altwald', after: { world: 'neu' }, cast: { ich: { at: ['waechter', [0, 0, -2]] } }, props, beats: [{ camera: look }] }, envOf()), { formate: { computer: 1.6 } }).map((h) => h.text).join(' · ');
  assert.equal(hints({}).includes('Gegenstand'), false);
  assert.match(hints({ tafel: { kind: 'tafel', at: ['waechter', [0, 0.5, -3.4]] } }), /„ich“ ist vom Gegenstand „tafel“ verdeckt/);
  assert.match(hints({ stein: { kind: 'glimmstein', at: ['waechter', [0, 1.5, -4.8]] } }), /Kamera steckt im Gegenstand „stein“/);
  assert.equal(hints({ funken: { kind: 'lichtstrom', at: ['waechter', [6, 1, -3]], to: ['waechter', [7, 1, -3]] } }).includes('Gegenstand'), false);
});

test('Gaben: jede Art hat eigene Teile, alle Werte sind endlich', () => {
  assert.ok(SCENE_PROPS.includes('gabe'));
  const shapes = GIFTS.map((mode) => sceneParts({ id: 'g', kind: 'gabe', mode, pos: [1, 2, 3], age: 1, yaw: 0 }, { time: 1.5, eye: [0, 0, 0] }));
  for (const parts of shapes) { assert.ok(parts.length > 5); for (const q of parts) assert.ok([...q.m, ...q.color].every(Number.isFinite)); }
  assert.equal(new Set(shapes.map((parts) => JSON.stringify(parts.map((q) => q.color)))).size, GIFTS.length);
});

test('Titel: low setzt ihn ins untere Drittel, sonst steht er oben', () => {
  const s = plain(probe), i = s.beats.findIndex((b) => b.title), at = (v) => { s.beats[i].title = v; const e = validateScene(s, refs); if (e.length) return e[0].code; const c = compileScene(s, envOf()); return sceneAt(c, i, c.beats[i].title.t0 + 1).title.low; };
  assert.deepEqual([at('Ort'), at({ text: 'Ort', low: true }), at({ text: 'Ort', low: 1 })], [false, true, 'bad_flag']);
});

test('Weniger Bewegung: ruhige Kamera, Blende statt Übergang', () => {
  const c = compileScene(probe, envOf({ reduced: true }));
  const a = sceneAt(c, 0, 1).camera, b = sceneAt(c, 0, 3).camera;
  assert.deepEqual(a.eye, b.eye);
  assert.ok(sceneAt(c, 4, 0.05).fade.black > 0.5);
  assert.equal(sceneAt(c, 4, 0.6).fade.black, 0);
});

test('jede ausgelieferte Szene läuft in ihrer Welt aus beiden Sichten und Spielweisen durch', () => {
  for (const s of SCENES) for (const peaceful of [true, false]) {
    const st = sceneWorld(s, { peaceful }), q = open(st);
    for (const actorId of q.ids) {
      const env = sceneEnv({ world: q.world, anchor: q.anchor, raycast: (o, d, max) => raycast(q.world, o, d, max), records: st.records, actors: st.actors, actorId, people: q.village.peopleAt(st.clock.tick, st.records) });
      const c = compileScene(s, env);
      assert.equal(c.warnings, undefined, `${s.id}: ${JSON.stringify(c.warnings)}`);
      for (const [i, beat] of c.beats.entries()) if (!beat.off) for (const aspect of Object.values(ASPECTS)) for (const k of [0, 0.5, 1]) sceneAt(c, i, beat.dur * k, { aspect });
    }
  }
});
