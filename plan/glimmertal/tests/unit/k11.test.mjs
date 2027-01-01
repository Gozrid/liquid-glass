// k11 · Geschichte in der Welt: B1 (wahrer Grund), B16 (Namen), G1 (Benutzen am Leuchtpunkt), G24 (Figur im Weg), G7 (Kapitelkarte, Gaben).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { mod } from '../lib.mjs';
import { playedWorld, open } from '../szenen/welt.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const story = await load('sim/story.js');
// Oberfläche ohne DOM laden, nur ihre reinen Hilfen (wie 6u.test.mjs)
const source = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = {
  '/assets/js/core/util.js': source("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} }; export const reducedMotion = coarse;"),
  '/assets/js/os/kit.js': source('export const style = () => {};'),
};
const hook = registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context);
  for (const [file, url] of Object.entries(stubs)) if (result.url.endsWith(file)) return { url, format: 'module', shortCircuit: true };
  return result;
} });
const hud = await load('ui/hud.js');
const journal = await load('ui/journal.js');
const card = await load('ui/chapter-card.js');
const controls = await load('ui/controls.js');
hook.deregister();
const { createSimulation, baseRules, formRules, giftRules, REASONS } = await load('sim/actions.js');
const { farmRules } = await load('sim/farm.js');
const { craftRules } = await load('sim/crafting.js');
const { villageRules, playerNames } = await load('sim/village.js');
const { eyeOf } = await load('sim/movement.js');
const { hintOf, handUse, goalFirst } = await load('hof.js');
const { CLOCK_BLOCK } = await load('content/blocks.js');
const { compass, wayTo } = await load('ui/compass.js');
const { PEOPLE, SIDE_END, sideStoryOf } = await load('content/people/index.js');
const { STORY_CHAPTERS, WORLD, blockTable } = await load('content/catalog.js');
const { BODY, moveBody, raycast } = await load('world/collision.js');

const THREAD = 'Taste T';
/** Eine echte Welt gleich nach dem Schritt after des Kapitels. act(i, …) führt die Regel aus, say(i, …) gibt den Satz wie play.js (refusal). */
function world(chapterId, after, { peaceful = false, names = { 1: 'Ada', 2: 'Bo' } } = {}) {
  const checkpoint = playedWorld(chapterId, after, { peaceful, names });
  checkpoint.lastActions = {};
  const base = open(checkpoint, { scenes: [] });
  const { anchor, ids, blocks } = base;
  const sim = createSimulation({ world: base.world, state: checkpoint, physics: { BODY, moveBody, raycast }, blocks, config: { ...WORLD.config, village: base.village },
    rules: story.withStory({ ...baseRules, ...formRules, ...giftRules, ...farmRules, ...craftRules, ...villageRules, 'pruefung.setzen': (ctx, { payload }) => payload },
      STORY_CHAPTERS, { anchor }) });
  let n = 0;
  const act = (i, kind, payload) => sim.submitAction({ actorId: ids[i], actionId: ++n, kind, payload }).result;
  const put = (out) => assert.equal(act(0, 'pruefung.setzen', { flush: true, ...out }).reason ?? null, null);
  const state = () => sim.readState();
  const view = (i = 0) => story.storyView(STORY_CHAPTERS, state(), ids[i], { anchor });
  const at = (id, place = chapterId === 'prolog' ? 'weidenhang' : chapterId) => anchor(place, id);
  const stand = (i, cell) => put({ move: { [ids[i]]: [cell[0] + 0.5, cell[1], cell[2] + 0.5] } });
  /** Neben einer Zelle stehen: der erste freie Platz im Umkreis, von dem aus die Zelle zu sehen ist. */
  const beside = (i, cell, skip = 0) => {
    const free = story.travelCells((p) => base.world.getBlock(...p), blocks, cell, 2 + skip);
    assert.ok(free, `Platz an ${cell}`);
    stand(i, free[i + skip]);
  };
  const away = (i) => { const p = state().actors[ids[i]].pos; put({ move: { [ids[i]]: [p[0] + 9, p[1] + 9, p[2]] } }); };
  const say = (i, kind, payload = {}) => {
    const before = view(i);
    const result = act(i, kind, payload);
    assert.equal(result.accepted, false, `${kind} ${JSON.stringify(payload)} muss abgelehnt werden`);
    assert.ok(REASONS.includes(result.reason), result.reason);
    const step = before && STORY_CHAPTERS[before.chapterId].steps.find((s) => s.id === before.id);
    const text = hud.storyReason(result.reason, { kind, payload, step, view: before, peaceful: before?.peaceful, partner: playerNames(state(), ids[i]).other, thread: THREAD })
      ?? hud.reasonText(result.reason, kind);
    return [result.reason, text];
  };
  const agree = (stepId, purpose = 'step', extra = {}) => ({ chapterId, stepId, purpose, ...extra });
  const ok = (i, kind, payload) => { const r = act(i, kind, payload); assert.equal(r.reason ?? null, null, `${kind} ${JSON.stringify(payload)}`); return r; };
  return { ...base, sim, act, ok, put, state, view, at, stand, beside, away, say, agree, ids };
}
const inventory = (id, items) => ({ collection: 'inventory', id, value: { items } });

// ---------- B1 · Jede Ablehnung nennt den wahren Grund ----------
test('B1: gesperrte Schritte nennen ihre Bedingung', () => {
  const basket = world('finale', 'ballon');
  basket.beside(0, basket.at('korb-tal', 'himmelsinseln'));
  basket.away(1);
  assert.deepEqual(basket.say(0, 'story.agree', basket.agree('aufstieg')), ['locked', 'Steigt beide in den Korb, dann geht es los.']);

  const gate = world('altwald', 'bruecke');
  assert.deepEqual(gate.say(0, 'story.agree', gate.agree('schrein')),
    ['locked', 'Eine von euch muss den Glimmerfaden auf den Boden am Tor halten (Taste T), bis ihr beide zugestimmt habt.']);
  const crown = world('finale', 'krone');
  assert.deepEqual(crown.say(0, 'story.agree', crown.agree('vereint')),
    ['locked', 'Eine von euch muss den Glimmerfaden auf das Herz der Krone halten (Taste T), bis ihr beide zugestimmt habt.']);

  const bridge = world('altwald', 'start');
  bridge.put({ records: bridge.ids.map((id) => inventory(id, {})) });
  assert.deepEqual(bridge.say(0, 'story.agree', bridge.agree('bruecke')), ['locked', 'Jede von euch braucht 5 × Holzplanke.']);
  const cloth = world('finale', 'start');
  cloth.put({ records: cloth.ids.map((id) => inventory(id, {})) });
  assert.deepEqual(cloth.say(0, 'story.agree', cloth.agree('ballon')), ['locked', 'Euch fehlt noch 2 Stoff. Fabius hat welchen, er ist heute in Lindhain.']);

  const steps = STORY_CHAPTERS.prolog.steps, quest = steps.findIndex((s) => s.when?.op === 'questDone');
  const hedda = world('prolog', steps[quest - 1].id);
  hedda.put({ records: [{ collection: 'villageQuest', id: 'hedda', value: null }] });
  assert.deepEqual(hedda.say(0, 'story.agree', hedda.agree(steps[quest].id)), ['locked', 'Erfüllt zuerst Heddas Auftrag in Lindhain.']);
});

test('B1: vorbei, friedlich und sonst gesperrt', () => {
  const run = world('altwald', 'schrein');
  assert.deepEqual(run.say(0, 'story.agree', run.agree('schrein')), ['locked', 'Diesen Schritt habt ihr schon geschafft.']);
  // Gleiche Kennung in einem anderen Kapitel zählt nicht als derselbe Schritt
  assert.deepEqual(run.say(0, 'story.strike', { chapterId: 'spiegelsee', stepId: 'waechter', weapon: null }), ['locked', 'Diesen Schritt habt ihr schon geschafft.']);
  assert.deepEqual(run.say(0, 'story.agree', run.agree('waechter')), ['locked', 'Das geht bei diesem Schritt noch nicht.']);
  const calm = world('altwald', 'schrein', { peaceful: true });
  assert.deepEqual(calm.say(0, 'story.strike', { chapterId: 'altwald', stepId: 'waechter', weapon: null }), ['locked', 'Im friedlichen Spiel löst ihr den Wächter im Tagebuch.']);
});

test('B1: am Wächter – noch nicht offen, die andere darf fehlen, selbst zu weit', () => {
  const hit = { chapterId: 'altwald', stepId: 'waechter', weapon: null };
  const run = world('altwald', 'schrein');
  const mark = run.view().mark;
  run.beside(0, mark); run.beside(1, mark);
  const early = ['not_ready', 'Noch nicht. Weicht aus, bis das Licht frei liegt. Dann trifft die von euch, die nicht angesehen wird.'];
  assert.deepEqual(run.say(0, 'story.strike', hit), early);
  const tick = run.state().clock.tick;
  run.put({ records: [{ collection: 'story', id: 'altwald', value: { ...run.state().records.story.altwald, encounter: { hits: 0, last: null, phase: 'offen', start: tick, at: tick, dur: 100, target: run.ids[1], schale: 3 } } }] });
  assert.deepEqual(run.say(1, 'story.strike', hit), early, 'die Angesehene');
  run.away(1);
  run.ok(0, 'story.strike', hit);
  // Selbst zu weit, im Takt der Hand
  run.away(0);
  run.put({ records: [{ collection: 'fight', id: run.ids[0], value: null }] });
  assert.deepEqual(run.say(0, 'story.strike', hit), ['out_of_reach', 'Geh näher an den Wächter.']);
});

test('B1: Zustimmen – die andere fehlt, an der Station, beim Rufen des Steins', () => {
  const run = world('altwald', 'schrein', { peaceful: true });
  run.put({ records: [{ collection: 'story', id: 'altwald', value: { step: 'gabe', done: ['start', 'bruecke', 'schrein', 'waechter'] } }] });
  const mark = run.view().mark;
  run.beside(0, mark); run.beside(1, mark);
  run.ok(1, 'story.agree', run.agree('gabe'));
  run.away(1);
  assert.deepEqual(run.say(0, 'story.agree', run.agree('gabe')), ['partner_away', 'Bo ist noch zu weit weg. Kommt beide zum Leuchtpunkt.']);
  run.away(0);
  assert.deepEqual(run.say(0, 'story.agree', run.agree('gabe')), ['out_of_reach', 'Geh näher an den Leuchtpunkt.']);

  // Rätsel (G2): Zu weit weg sagt die Station selbst, das Weggehen der anderen hält niemanden auf
  const harp = world('finale', 'aufstieg');
  const { mark: north, partnerMark: south } = harp.view();
  harp.beside(0, north); harp.beside(1, south);
  harp.ok(1, 'story.agree', harp.agree('inseln', 'together', { station: 'partnerMark' }));
  harp.away(1);
  harp.ok(0, 'story.agree', harp.agree('inseln', 'together', { station: 'mark' }));
  assert.equal(harp.say(1, 'story.agree', harp.agree('inseln', 'together', { station: 'partnerMark' }))[0], 'out_of_reach');
  const crank = world('kammgebirge', 'erzader'), hold = crank.view();
  assert.equal(hold.agree, 'hold');
  crank.beside(1, hold.partnerMark);
  assert.deepEqual(crank.say(1, 'story.agree', crank.agree('winde', 'hold', { station: 'partnerMark' })), ['not_ready', 'Erst muss Ada die Winde halten. Dann gibt das Gegengewicht nach.']);

  const stone = world('altwald', 'auftakt');
  stone.put({ records: [] });
  const next = stone.view(), call = (target) => ({ chapterId: next.chapterId, stepId: next.id, purpose: 'relocate', target });
  assert.equal(next.agree, 'start');
  stone.beside(0, next.mark); stone.beside(1, next.mark);
  const foot = stone.state().actors[stone.ids[0]].pos.map(Math.floor);
  // eine freie Zelle über freier Luft, in Reichweite
  assert.deepEqual(stone.say(0, 'story.agree', call([foot[0], foot[1] + 4, foot[2]])), ['not_ready', 'Dort fehlt fester Boden. Wähle eine freie Stelle auf dem Boden.']);
  const cells = story.travelCells((p) => stone.world.getBlock(...p), stone.blocks, next.mark, 12);
  const target = cells.slice(2).find((c) => { const r = stone.act(1, 'story.agree', call(c)); return r.accepted; });
  assert.ok(target, 'ein Platz für den Stein');
  stone.away(1);
  assert.deepEqual(stone.say(0, 'story.agree', call(target)), ['partner_away', 'Bo erreicht diese Stelle nicht. Stellt euch beide in die Nähe.']);
});

test('B1: am Ballon fehlt die andere, ohne Namen steht „Die andere“', () => {
  const run = world('finale', 'aufstieg', { names: { 1: '', 2: '' } });
  // Seit W7 fährt allein, wer zur anderen will: Hier ist sie am selben Ende, aber nicht am Korb
  run.beside(0, run.at('korb-tal', 'himmelsinseln'));
  run.beside(1, run.at('korb-tal', 'himmelsinseln'));
  run.away(1);
  assert.deepEqual(run.say(0, 'story.travel', { chapterId: 'finale', to: 'himmelsinseln' }), ['partner_away', 'Die andere steht noch nicht am Korb. Kommt beide zum Ballon.']);
});

test('B1: feste Sätze je Aktion, an den echten Regeln', () => {
  assert.equal(REASONS.at(-1), 'partner_away');
  assert.equal(hud.reasonText('locked'), 'Das geht hier noch nicht.');
  assert.equal(hud.reasonText('not_ready'), 'Noch nicht so weit.');
  assert.equal(hud.reasonText('partner_away'), 'Die andere ist noch zu weit weg.');
  for (const code of REASONS) assert.notEqual(hud.reasonText(code), code, `${code} hat einen Satz`);

  const run = world('finale', STORY_CHAPTERS.finale.steps.at(-2).id);
  run.beside(0, run.at('spawn.1', 'weidenhang') ?? run.at('story-stein', 'himmelsinseln'));
  const [x, y, z] = run.state().actors[run.ids[0]].pos.map(Math.floor);
  const [stone, air, plant] = [[x + 2, y, z], [x + 2, y + 1, z], [x - 2, y, z]];
  run.put({ blocks: [{ pos: stone, blockId: 'block.plank' }, { pos: air, blockId: 'block.air' }, { pos: [x + 2, y + 2, z], blockId: 'block.air' }, { pos: plant, blockId: 'block.air' },
    { pos: [x - 2, y - 1, z], blockId: 'block.stone' }, { pos: [x, y - 1, z + 2], blockId: 'block.stone' }, { pos: [x, y, z + 2], blockId: 'block.plank' },
    { pos: [x, y, z - 2], blockId: 'block.hive' }, { pos: [x + 1, y, z - 2], blockId: 'block.workbench' }],
  records: [inventory(run.ids[0], { 'block.plank': 1 }), ...['formstab', 'steinruf', 'wasserform', 'lichtsaat'].map((id) => ({ collection: 'ability', id, value: { from: 'finale' } })),
    { collection: 'animal', id: 'a9', value: { id: 'a9', kind: 'animal.chicken', home: [x, y, z + 1], born: 1, since: 0, mood: 3 } }] });
  const line = (from, to) => ({ from, to, blockId: 'block.plank' });
  for (const [kind, payload, reason, text] of [
    ['gift.stone', { pos: stone, mode: 'raise' }, 'not_tillable', 'Der Steinruf wirkt nur auf Gras, Erde, Stein, Sand und Kies.'],
    ['gift.stone', { pos: [x, y - 1, z + 2], mode: 'raise' }, 'occupied', 'Über dem Block muss es frei sein.'],
    ['gift.light', { pos: plant, mode: 'plant' }, 'not_tillable', 'Lichtsaat wächst nur auf Gras oder Erde.'],
    ['gift.light', { pos: plant, mode: 'lift' }, 'nothing_there', 'Hier wächst keine Lichtsaat.'],
    ['gift.water', { pos: plant, mode: 'stop' }, 'no_water', 'Hier ist kein Wasser, das du auflösen kannst.'],
    ['form.place', line(stone, air), 'occupied', 'In der Fläche steht schon etwas.'],
    ['form.place', line(air, [x + 20, y + 1, z]), 'out_of_reach', 'Ein Ende liegt zu weit weg. Geh näher heran.'],
    ['form.place', line(air, [x + 2, y + 2, z]), 'no_material', 'Dein Material reicht nicht für die ganze Fläche.'],
    ['form.place', line(air, [x + 3, y + 2, z + 1]), 'invalid', 'Der Formstab setzt nur Linien und flache Flächen.'],
    ['village.festival', {}, 'not_ready', 'Gerade ist kein Fest.'],
  ]) assert.deepEqual(run.say(0, kind, payload), [reason, text], kind);

  const later = 'Noch nicht so weit – schau morgen wieder.';
  assert.deepEqual(run.say(0, 'hive.collect', { pos: [x, y, z - 2] }), ['not_ready', 'Die Bienen brauchen mehr blühende Blumen im Umkreis.']);   // Korrekturen H9
  const person = run.village.personAt('jorin', run.state().clock.tick, run.state().records);
  run.put({ records: [{ collection: 'villageQuest', id: 'jorin', value: null }] });
  run.beside(0, person.pos.map(Math.floor));
  assert.deepEqual(run.say(0, 'village.quest.complete', { personId: 'jorin' }), ['not_ready', 'Nehmt den Auftrag zuerst an.']);
  for (const kind of ['craft.collect', 'animal.collect']) assert.equal(hud.reasonText('not_ready', kind), later);
});

test('B1: Das Tagebuch zeigt den Stand des Rätsels, und play.js bildet genau einen Satz', () => {
  const src = (file) => fs.readFileSync(new URL(`../../../../assets/js/os/store/apps/glimmer/${file}`, import.meta.url), 'utf8');
  const [play, journal] = [src('play.js'), src('ui/journal.js')];
  assert.match(journal, /dataset: { puzzle: view.puzzle.kind } }, view.puzzle.status/);
  assert.match(play, /journalFeedback = why;/);
  assert.match(play, /hud\.setStatus\(why\)/);
  assert.doesNotMatch(play, /noch gesperrt|ist am Zug/);
});

// ---------- B16 · Das Tagebuch nennt die andere beim Namen ----------
test('B16: Figuren und Rufziel heißen wie im Spiel, ohne Namen „Die andere“', () => {
  const actors = { a: { pos: [1, 2, 3] }, b: { pos: [4, 5, 6] } };
  const names = playerNames({ records: { look: { a: { name: 'Lena' }, b: { name: 'Tom' } } } }, 'a');
  assert.deepEqual(journal.journalActors(actors, 'a', names).map((f) => f.name), ['Du', 'Tom']);
  assert.deepEqual(journal.journalActors(actors, 'a').map((f) => f.name), ['Du', 'Die andere']);
  const view = { agree: 'start', mark: [0, 0, 0], votes: { relocate: { b: [7, 8, 9] } } };
  assert.ok(journal.journalPins({ actors, actorId: 'a', anchors: [], view, names }).some((p) => p.name === 'Tom · Rufziel'));
  const src = fs.readFileSync(new URL('../../../../assets/js/os/store/apps/glimmer/ui/journal.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /'Andere Figur'/);
});

// ---------- G1 · „Benutzen“ am Leuchtpunkt ----------
const MAIN = ['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale'];
/** Alle Schritte mit Zustimmung samt dem Schritt davor: { chapter, step, before: [Kapitel, Schritt] | [null] }. */
const agreements = () => {
  const out = [];
  let before = [null, null];
  for (const id of MAIN) for (const step of STORY_CHAPTERS[id].steps) {
    if (step.agree) out.push({ chapter: STORY_CHAPTERS[id], step, before });
    if (step.next !== null) before = [id, step.id];
  }
  return out;
};
/** Wie aim() in play.js: Strahl von der Figur auf ein Ziel, höchstens einen Block hinter der ersten Wand. */
function look(w, i, target, view = w.view(i)) {
  const eye = eyeOf(w.state().actors[w.ids[i]].pos, BODY);
  const to = target.map((v, k) => v - eye[k]), far = Math.hypot(...to), dir = far < 1e-6 ? [0, 0, 1] : to.map((v) => v / far);
  const hit = raycast(w.world, eye, dir, 5);
  return story.storyTargetAt({ eye, dir, limit: hit ? Math.min(5, hit.distance + 1) : 5, view, actorId: w.ids[i] });
}

test('G1: Jede Marke aller Kapitel ist vom Standplatz aus zu treffen, mit der Aktion und dem Wort des Schritts', () => {
  const texts = {};
  for (const { chapter, step, before } of agreements()) {
    const w = world(before[0] ?? null, before[1], { peaceful: true });
    const view = w.view();
    assert.deepEqual([view.chapterId, view.id], [chapter.id, step.id]);
    if (step.agree === 'guide') {          // G2: Das Irrlicht braucht beide Fäden, „Benutzen“ hat hier nichts zu tun
      for (const i of [0, 1]) { const cell = w.view(i).mark ?? w.at(step.mark.anchorId); w.beside(i, w.at(step.mark.anchorId)); assert.equal(look(w, i, cell.map((v) => v + 0.5)), null, step.id); }
      continue;
    }
    for (const key of step.partnerMark ? ['mark', 'partnerMark'] : ['mark']) {
      const cell = view[key], centre = cell.map((v) => v + 0.5);
      w.beside(0, cell);
      const use = look(w, 0, centre);
      const name = `${chapter.id}/${step.id}/${key}`;
      assert.ok(use, name);
      assert.deepEqual(use.pos, cell, name);
      texts[name] = hintOf(use);
      if (step.agree === 'encounter') { assert.equal(use.panel, 'chapter'); continue; }
      assert.deepEqual(use.payload, { chapterId: chapter.id, stepId: step.id, purpose: step.agree, ...(step.partnerMark ? { station: key } : {}) }, name);
      // Dieselbe Stelle erfüllt auch die Regel: Reichweite und Sicht reichen, höchstens die Bedingung des Schritts fehlt noch
      const r = w.act(0, use.kind, use.payload);
      assert.ok(r.accepted || r.reason === 'locked' || (step.agree === 'hold' && key === 'partnerMark' && r.reason === 'not_ready'), `${name}: ${r.reason}`);
      if (step.partnerMark) { assert.equal(look(w, 0, centre).none, step.agree === 'hold' && r.accepted ? true : undefined, `${name}: nur die Halterin hat nichts mehr zu tun`); continue; }
      if (r.accepted) assert.deepEqual([look(w, 0, centre).none, story.storyReady(w.view(0), w.ids[0]), story.storyReady(w.view(1), w.ids[1])], [true, 'me', 'other'], name);
    }
  }
  assert.equal(Object.keys(texts).length, 32);
  assert.equal(texts['kammgebirge/heimkehr/mark'], 'Geben · Glimmererz');
  assert.equal(texts['prolog/bruchlandung/mark'], 'Umsehen · Landeplatz');
  assert.equal(texts['altwald/start/mark'], 'Bereit melden · Story-Stein');
  assert.equal(texts['altwald/waechter/mark'], 'Entscheiden · Wächter');
  assert.equal(texts['spiegelsee/schleuse/partnerMark'], 'Drehen · Schleusenrad');
  assert.equal(texts['kammgebirge/winde/mark'], 'Halten · Winde');
  assert.equal(texts['kammgebirge/winde/partnerMark'], 'Lösen · Gegengewicht');
  assert.equal(texts['finale/gabe/mark'], 'Annehmen · Freies Formen');
});

test('G1: Ein Ding mit eigener Bedienung geht vor, wenn es direkt im Blick und außerhalb des Kastens steht', () => {
  /** Was „Benutzen“ von einer Zelle aus mit Blick auf ein Ding täte, wie useNow() in play.js; null, wenn etwas davor steht. */
  const from = (w, cell, stand, view) => {
    const eye = eyeOf([stand[0] + 0.5, stand[1], stand[2] + 0.5], BODY), to = [cell[0] + 0.5 - eye[0], cell[1] + 0.9 - eye[1], cell[2] + 0.5 - eye[2]];
    const far = Math.hypot(...to), dir = to.map((v) => v / far), hit = raycast(w.world, eye, dir, 5);
    if (hit?.hit.join() !== cell.join()) return null;
    const target = { hit: hit.hit, blockId: w.world.getBlock(...hit.hit) };
    const goal = story.storyTargetAt({ eye, dir, limit: Math.min(5, hit.distance + 1), view, actorId: w.ids[0] });
    return { goal, use: goalFirst({ goal, target }) ? goal : handUse({ target, records: w.state().records, actorId: w.ids[0] }) };
  };
  const looks = (w, cell, view) => {
    const out = [];
    for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
      const c = [cell[0] + x, cell[1], cell[2] + z], solid = (p) => w.blocks.list[w.blocks.index[w.world.getBlock(...p)]].solid;
      if (solid(c) || solid([c[0], c[1] + 1, c[2]]) || !solid([c[0], c[1] - 1, c[2]])) continue;
      const r = from(w, cell, c, view);
      if (r?.goal) out.push(r.use);
    }
    return out;
  };
  const near = (w, mark, id) => {
    const out = [];
    for (let x = -6; x <= 6; x++) for (let y = -1; y <= 2; y++) for (let z = -6; z <= 6; z++) { const c = [mark[0] + x, mark[1] + y, mark[2] + z]; if (w.world.getBlock(...c) === id) out.push(c); }
    return out;
  };
  // Landeplatz: Kiste und Bett öffnen von jedem Platz aus, an dem auch der Leuchtpunkt im Strahl liegt
  const start = world(null, null), landing = start.view();
  for (const [id, want] of [['block.crate', (u) => u.panel === 'crate'], ['block.bed', (u) => u.kind === 'rest.start']]) {
    const uses = near(start, landing.mark, id).flatMap((c) => looks(start, c, landing));
    assert.ok(uses.length > 0 && uses.every(want), `${id}: ${JSON.stringify(uses.map(hintOf))}`);
  }
  // Am Leuchtpunkt selbst bleibt es beim Zustimmen
  start.beside(0, landing.mark);
  const goal = look(start, 0, landing.mark.map((v) => v + 0.5));
  assert.equal(goal.kind, 'story.agree');
  assert.equal(goalFirst({ goal }), true);
  // Schleuse: Auch mit Blick auf das Former-Rad dreht die Taste es
  const lock = world('spiegelsee', 'start'), wheels = lock.view();
  for (const key of ['mark', 'partnerMark']) {
    const turning = near(lock, wheels[key], 'block.former_wheel').filter((c) => Math.abs(c[0] - wheels[key][0]) <= 1 && Math.abs(c[2] - wheels[key][2]) <= 1);
    const uses = turning.flatMap((c) => looks(lock, c, wheels));
    assert.ok(uses.length > 0 && uses.every((u) => u.kind === 'story.agree' && u.payload.station === key), `${key}: ${JSON.stringify(uses.map(hintOf))}`);
  }
  // Selbst Gebautes: neben dem Kasten geht es vor, im Kasten nicht. Boden und Beet gehen mit leerer Hand nie vor
  const [x, y, z] = goal.pos, at = (d, blockId) => ({ hit: [x + d, y, z], blockId });
  for (const id of ['block.crate', 'block.chest', 'block.workbench', 'block.stove', 'block.barrel', 'block.bed', 'block.trough', 'block.hive', CLOCK_BLOCK, 'block.seeds']) {
    assert.deepEqual([goalFirst({ goal, target: at(2, id) }), goalFirst({ goal, target: at(1, id) })], [false, true], id);
    assert.ok(handUse({ target: at(2, id), actorId: 'a' }), `${id} hat eine Bedienung`);
  }
  for (const id of ['block.grass', 'block.dirt', 'block.soil', 'block.soil_sown', 'block.table', 'block.stone']) assert.equal(goalFirst({ goal, target: at(2, id) }), true, id);
  // Steht ein Tier, ein Wesen oder Wasser davor, ist die Kiste nicht direkt im Blick
  for (const front of [{ animal: {} }, { pet: {} }, { waterCell: [0, 0, 0] }]) assert.equal(goalFirst({ goal, target: at(2, 'block.crate'), ...front }), true);
  // Schon bereit: an der Marke nichts Fremdes, daneben alles wie sonst
  const ready = { none: true, pos: goal.pos };
  assert.deepEqual([goalFirst({ goal: ready, target: at(1, 'block.barrel') }), goalFirst({ goal: ready, target: at(2, 'block.grass') }), goalFirst({ goal: ready }), goalFirst({ goal: null })], [true, false, false, false]);
});

test('G1: Mit Hacke, Saat oder Kanne in der Hand geht das Feld außerhalb des Kastens vor, im Kasten der Leuchtpunkt', () => {
  const HOE = 'item.tool.hoe.wood', CAN = 'item.tool.can.wood', SEED = 'item.seed.carrot';
  const w = world(null, null), view = w.view(), mark = view.mark, items = { [HOE]: 1, [CAN]: 1, [SEED]: 3 };
  const inBox = (c) => Math.abs(c[0] - mark[0]) <= 1 && Math.abs(c[2] - mark[2]) <= 1;
  const solid = (p) => w.blocks.list[w.blocks.index[w.world.getBlock(...p)]].solid;
  // Landeplatz im Prolog: jedes Gras im Umkreis, von jedem Platz aus, an dem auch der Leuchtpunkt im Strahl liegt
  const seen = { in: 0, out: 0 }, cells = new Set();
  for (let sx = -4; sx <= 4; sx++) for (let sz = -4; sz <= 4; sz++) {
    const stand = [mark[0] + sx, mark[1], mark[2] + sz];
    if (solid(stand) || solid([stand[0], stand[1] + 1, stand[2]]) || !solid([stand[0], stand[1] - 1, stand[2]])) continue;
    const eye = eyeOf([stand[0] + 0.5, stand[1], stand[2] + 0.5], BODY);
    for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) {
      const cell = [mark[0] + x, mark[1] - 1, mark[2] + z];
      if (w.world.getBlock(...cell) !== 'block.grass') continue;
      const to = [cell[0] + 0.5 - eye[0], cell[1] + 0.95 - eye[1], cell[2] + 0.5 - eye[2]], far = Math.hypot(...to), dir = to.map((v) => v / far);
      const hit = raycast(w.world, eye, dir, WORLD.config.reach);
      if (hit?.hit.join() !== cell.join()) continue;
      const goal = story.storyTargetAt({ eye, dir, limit: Math.min(5, hit.distance + 1), view, actorId: w.ids[0] });
      if (!goal) continue;
      const base = { goal, target: { hit: cell, blockId: 'block.grass' }, records: w.state().records, actorId: w.ids[0], inventory: { items } };
      assert.equal(goalFirst({ ...base, held: HOE }), inBox(cell), `Hacke, Stand ${stand}, Gras ${cell}`);
      assert.equal(goalFirst({ ...base, held: null }), true);
      seen[inBox(cell) ? 'in' : 'out']++;
      if (!inBox(cell)) cells.add(cell.join());
    }
  }
  assert.ok(seen.out > 100 && cells.size > 20, JSON.stringify([seen, cells.size]));
  // Jede passende Stelle, je Werkzeug, neben dem Kasten und darin
  const goal = { kind: 'story.agree', pos: mark }, cell = (d) => [mark[0] + d, mark[1] - 1, mark[2]];
  const first = (d, blockId, held, more = {}, crop = null) => goalFirst({ goal, target: { hit: cell(d), blockId }, held, seed: SEED, inventory: { items }, actorId: 'a', today: 20,
    records: { can: { a: { water: 9 } }, field: { [cell(d).join()]: { pos: cell(d), ...(crop ? { crop } : {}) } } }, ...more });
  const young = { id: 'crop.carrot', days: 1 }, ripe = { id: 'crop.carrot', days: 9, ripe: true };
  for (const [blockId, held, crop] of [['block.grass', HOE], ['block.dirt', HOE], ['block.soil', SEED], ['block.soil', CAN], ['block.soil_sown', CAN, young], ['block.soil_sown', HOE, ripe]]) {
    assert.deepEqual([first(2, blockId, held, {}, crop), first(1, blockId, held, {}, crop)], [false, true], `${blockId} mit ${held}`);
    assert.equal(first(2, blockId, null, {}, crop), true, `${blockId} mit leerer Hand`);
    assert.equal(first(2, blockId, 'block.plank', {}, crop), true, `${blockId} mit Planke`);
  }
  assert.equal(first(2, 'block.grass', SEED), true, 'Saat hackt nicht');
  assert.equal(first(2, 'block.grass', CAN), true, 'die Kanne hackt nicht');
  assert.equal(first(2, 'block.stone', HOE), true, 'am Stein tut die Hacke nichts');
  assert.equal(first(2, 'block.soil_sown', CAN, { weather: 'rain' }, young), true, 'schon nass');
  for (const front of [{ animal: { id: 's', kind: 'animal.sheep' } }, { waterCell: cell(2) }]) assert.equal(first(2, 'block.grass', HOE, front), true, 'nicht direkt im Blick');
});

test('G1: hinter einer Wand, zu weit weg und beim Kampf gibt es kein Ziel', () => {
  const view = { chapterId: 'x', id: 's', agree: 'step', mark: [0, 1, 0], votes: {}, use: { verb: 'Öffnen', what: 'Tor' } };
  const eye = [0.5, 1.6, 6], dir = [0, 0, -1];
  assert.equal(story.storyTargetAt({ eye, dir, view })?.verb, 'Öffnen', 'Kasten 1 Block um die Zelle, also ab 4 Blöcken');
  assert.equal(story.storyTargetAt({ eye: [0.5, 1.6, 7.1], dir, view }), null, 'weiter als 5 Blöcke');
  assert.equal(story.storyTargetAt({ eye, dir, view, limit: 3 }), null, 'Wand nach 2 Blöcken, der Kasten beginnt nach 4');
  assert.ok(story.storyTargetAt({ eye, dir, view, limit: 4 }), 'höchstens einen Block hinter der Wand');
  assert.equal(story.storyTargetAt({ eye, dir: [0, 0, 1], view }), null, 'Blick weg');
  const fight = { ...view, agree: 'encounter' };
  assert.equal(story.storyTargetAt({ eye, dir, view: fight }), null);
  assert.equal(story.storyReady(fight, 'a'), null);
  assert.equal(story.storyTargetAt({ eye, dir, view: null }), null);
});

test('G1: use wird geprüft, der Kopf des Schritts nennt, wer bereit ist, und ganz nah zählt auch die Höhe', () => {
  const { blocks, setting: { places } } = open(playedWorld(null, null), { scenes: [] });
  const bad = (use) => { const c = structuredClone(STORY_CHAPTERS.altwald); c.steps[1].use = use; return () => story.validateChapter(c, { blocks, places }); };
  for (const use of [{ verb: 'Öffnen' }, { verb: '', what: 'Tor' }, { verb: 'x'.repeat(25), what: 'Tor' }, { verb: 'a', what: 'b', partner: { verb: 'c', what: 'd' } }]) {
    assert.throws(bad(use), (e) => e.field.startsWith('steps[1].use'), JSON.stringify(use));
  }
  assert.deepEqual(hud.readyText('none', { verb: 'Öffnen' }), ['Geht beide hin:', 'Öffnen']);
  assert.deepEqual(hud.readyText('me', { partner: 'Tom' })[0], 'Du bist bereit. Jetzt fehlt noch Tom.');
  assert.deepEqual(hud.readyText('me')[0], 'Du bist bereit. Jetzt fehlt noch die andere.');
  assert.deepEqual(hud.readyText('other', { partner: 'Lena' })[0], 'Lena ist bereit und wartet auf dich.');
  assert.equal(hud.readyText(null), null);
  assert.equal(wayTo({ mark: [0, 10, 0] }, [0, 22, 0], 'a'), '12 Blöcke weiter unten');
  assert.equal(wayTo({ mark: [0, 26, 0] }, [0, 22, 0], 'a'), '');
});

// ---------- G24 · Wer beim Flicken im Weg steht ----------
test('G24: Korb und Brücke nennen, wer im Weg steht, vor der Zustimmung und bei der Ablehnung', () => {
  for (const [chapterId, before, stepId, own, other, both] of [
    ['finale', 'start', 'ballon', 'Tritt einen Schritt aus dem Korb, sonst passt kein Brett hinein.', 'Bo steht noch im Korb.', 'Tretet beide einen Schritt aus dem Korb.'],
    ['altwald', 'start', 'bruecke', 'Tritt einen Schritt von der Lücke weg, sonst passt kein Brett hinein.', 'Bo steht noch in der Lücke.', 'Tretet beide einen Schritt von der Lücke weg.'],
  ]) {
    const w = world(chapterId, before);
    const step = STORY_CHAPTERS[chapterId].steps.find((s) => s.id === stepId), { mark } = w.view();
    const solid = (pos) => !!w.blocks.list[w.world.getIndex(...pos)]?.solid;
    const seen = (i) => hud.stuckText(story.bridgeBlockers(step, mark, w.state().actors, { BODY, solid }), w.ids[i], chapterId, i === 0 ? 'Bo' : 'Ada');
    const gap = step.then.find((e) => e.op === 'bridge').offsets.map((o) => o.map((v, i) => v + mark[i])).find((c) => !solid(c));
    w.put({ records: w.ids.map((id) => inventory(id, { 'block.plank': 9, 'item.cloth': 2 })) });
    w.beside(0, mark); w.beside(1, mark, 6);
    assert.equal(seen(0), '', `${stepId}: niemand im Weg`);
    w.stand(1, gap);
    assert.deepEqual([seen(0), seen(1)], [other, own]);
    // Der Satz zur Ablehnung, falls die Regel trotzdem greift
    const at = { kind: 'story.agree', payload: w.agree(stepId), step, view: w.view() };
    assert.equal(hud.storyReason('blocked_by_actor', at), both);
    w.beside(1, mark, 6);
    assert.equal(seen(1), '', 'einen Schritt zur Seite, der Satz ist weg');
    w.ok(0, 'story.agree', w.agree(stepId)); w.ok(1, 'story.agree', w.agree(stepId));
    assert.ok(solid(gap), 'das Flicken gelingt');
  }
  assert.equal(hud.storyReason('blocked_by_actor', { kind: 'story.agree', payload: { purpose: 'relocate' }, step: { then: [] } }), null);
});

// ---------- G7 · Karte am Ende jedes Kapitels ----------
test('G7: Jedes Kapitelende löst genau eine Karte mit Text aus, jeder andere Schritt keine', () => {
  const seen = [];
  const order = MAIN.flatMap((id) => STORY_CHAPTERS[id].steps.filter((s) => s.next !== null).map((s) => [id, s]));
  let last = open(playedWorld(null, null), { scenes: [] }).sim.readState().records.story;
  for (const [id, step] of order) {
    const now = playedWorld(id, step.id).records.story;
    const ends = card.chapterEnds(last, now, STORY_CHAPTERS);
    assert.deepEqual(ends, step.next === 'frei' ? [id] : [], `${id}/${step.id}`);
    seen.push(...ends);
    last = now;
  }
  // Folgejahr: Die zwölfte Nebengeschichte schließt es ab, über die echte Regel des Kapitels
  // (das erste Gespräch, mit dem „jahr“ endet, liegt schon zurück: G22)
  const w = world('finale', 'abspann');
  w.put({ records: [{ collection: 'story', id: 'folgejahr', value: { step: 'geschichten', done: ['jahr'] } }] });
  const people = PEOPLE.map((p) => p.id).filter(sideStoryOf);
  assert.equal(people.length, 12);
  for (const [i, id] of people.entries()) {
    const before = w.state().records.story;
    w.put({ records: [{ collection: 'sideStory', id, value: { step: SIDE_END, done: [], reward: { itemId: 'item.cloth', count: 1, by: w.ids[0], day: 3 } } }] });
    const ends = card.chapterEnds(before, w.state().records.story, STORY_CHAPTERS);
    assert.deepEqual(ends, i === 11 ? ['folgejahr'] : [], `${i + 1}. Geschichte: ${JSON.stringify(w.state().records.story.folgejahr)}`);
    seen.push(...ends);
  }
  assert.deepEqual(seen, [...MAIN, 'folgejahr']);
  assert.deepEqual(card.chapterEnds({}, last, STORY_CHAPTERS), [], 'beim Laden keine Karte');
});

test('G7: Karte nennt Kapitel, Abschluss, Gabe mit Bedienung, Andenken und Wegweiser', () => {
  const w = open(playedWorld(null, null), { scenes: [] });
  const of = (id, touch = false) => card.chapterCard(id, { chapters: STORY_CHAPTERS, touch, anchor: w.anchor });
  const prolog = of('prolog');
  assert.equal(prolog.title, `${STORY_CHAPTERS.prolog.name} · geschafft`);
  assert.equal(prolog.text, 'Weidenhang ist euer Zuhause, und zwischen euch spannt sich ein Licht. Aber im Altwald ist es still geworden.');
  assert.equal(prolog.gift.text, 'Ihr habt den Glimmerfaden. Taste T spannt ihn auf die Stelle, die du ansiehst.');
  assert.equal(of('prolog', true).gift.text, 'Ihr habt den Glimmerfaden. Fläche „Faden“ spannt ihn auf die Stelle, die du ansiehst.');
  assert.equal(prolog.halves, 'Kommt euch nahe, dann leuchten eure Hälften.');
  const pieces = Object.fromEntries([...MAIN, 'folgejahr'].map((id) => [id, of(id).pieces.map((p) => p.name).join()]));
  assert.deepEqual(pieces, { prolog: 'Fliegerbrille', altwald: 'Blattkranz', spiegelsee: 'Muschelkette', kammgebirge: 'Grubenlampe', daemmermoor: 'Moorlicht', finale: 'Glimmerumhang', folgejahr: 'Festtracht' });
  // Die Richtung stimmt mit der Karte überein
  const door = w.anchor('weidenhang', 'door');
  for (const [id, person, name] of [['prolog', 'jorin', 'Jorin'], ['altwald', 'ole', 'Ole'], ['spiegelsee', 'brannik', 'Brannik'],
    ['kammgebirge', 'mira', 'Mira'], ['daemmermoor', 'hedda', 'Hedda']]) {
    const wind = compass(door, w.anchor('lindhain', `work.${person}`)).split('Richtung ')[1];
    assert.equal(of(id).way, `Weiter geht es bei ${name} in Lindhain. Lindhain liegt ${wind ? `vom Hof aus im ${wind}` : 'gleich am Hof'}.`);
    if (id !== 'prolog') assert.equal(of(id).halves, '');
  }
  assert.match(of('finale').way, /^Weiter geht es auf dem Marktplatz\. Lindhain liegt vom Hof aus im /);
  const end = of('folgejahr');
  assert.deepEqual([end.gift, end.way], [null, '']);
  for (const id of ['thread', 'formstab', 'wasserform', 'steinruf', 'lichtsaat', 'freiform']) for (const touch of [false, true]) assert.match(controls.giftText(id, touch), /^Ihr [^{}]+\.$/);
});

test('G7: Kleidung steht im Inventar unter einer eigenen Überschrift', () => {
  const { blocks } = open(playedWorld(null, null), { scenes: [] });
  const groups = hud.groupIds(['block.plank', 'item.cloth', 'item.wear.strohhut'], (id) => hud.thingDef(blocks, id));
  assert.deepEqual(groups.map((g) => [g.name, g.ids]), [['Blöcke', ['block.plank']], ['Material', ['item.cloth']], ['Kleidung', ['item.wear.strohhut']]]);
});

test('G7: Kleidung im Inventar hat ein Zeichen', async () => {
  const { itemIcon } = await load('ui/item-icons.js');
  const { WARDROBE } = await load('content/looks.js');
  for (const p of WARDROBE.filter((x) => x.item)) assert.ok(itemIcon(hud.thingDef(blockTable(), p.item)), p.item);
});
