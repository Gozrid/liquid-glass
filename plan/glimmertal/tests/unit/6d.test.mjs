// 6D · Folgejahr: Nebengeschichten, Feste des Folgejahrs, Tageswege nach dem Finale (technik.md 15.4).
// Das Kapitel finale liefert 6FIN. Diese Prüfung setzt den vereinbarten Stand selbst: story.finale.done enthält abspann.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const { default: lindhain, LINDHAIN_ORIGIN } = await load('content/places/lindhain.js');
const { WORLD, STORY_CHAPTERS, blockTable, worldPlaces, worldStart } = await load('content/catalog.js');
const { PEOPLE, FESTIVALS, SIDE_STORIES, SIDE_END, FESTIVALS_AFTER, ROUTINES_AFTER, sideStoryOf } = await load('content/people/index.js');
const { default: folgejahr } = await load('content/chapters/folgejahr.js');
const { knownItem } = await load('content/items.js');
const { createVillage, finaleDone, villageConversation, villageFestival, villageReputation, villageSideStory } = await load('sim/village.js');
const { withStory, storyView, validateChapter, TEXT_MAX } = await load('sim/story.js');
const { createWorld } = await load('world/chunks.js');
const { BODY, moveBody, solidAt, raycast } = await load('world/collision.js');
const { DAY_TICKS, tickAt, calendarOf, timeOf } = await load('sim/clock.js');
const { createSimulation, baseRules } = await load('sim/actions.js');
const { villageRules } = await load('sim/village.js');
const { applyDeltas, newWorld, hashState } = await load('state.js');
const { encodeWorld, decodeWorld } = await load('save/codec.js');
const { validatePlace } = await load('place-format.js');

const blocks = blockTable();
const physics = { BODY, moveBody, raycast };
const floor = (pos) => pos.map(Math.floor);
const REACH = WORLD.config.reach;
const market = { placeId: 'lindhain', anchorId: 'market' };
// Ersatz für 6FIN mit der Schnittstelle aus dem Vertrag: Schritte abspann und frei, requires daemmermoor.
const finale = Object.freeze({
  format: 2, id: 'finale', name: 'Über den Wolken', requires: 'daemmermoor',
  world: { name: 'Über den Wolken', seed: 1, places: [], startItems: {}, abilities: [] },
  steps: [
    { id: 'abspann', title: 'Abspann', text: { both: 'Ersatzschritt der Prüfung.' }, mark: market, agree: 'step', when: null, next: 'frei' },
    { id: 'frei', title: 'Das Tal leuchtet', text: { both: 'Ersatzende der Prüfung.' }, when: null, next: null },
  ],
});
const CHAPTERS = { ...STORY_CHAPTERS, finale, folgejahr };
const chapterDone = (id) => ({ step: CHAPTERS[id].steps.at(-1).id, done: CHAPTERS[id].steps.slice(0, -1).map((s) => s.id) });
const finished = () => Object.fromEntries(['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale'].map((id) => [id, chapterDone(id)]));

function places() {
  return [...worldPlaces().filter(({ place }) => place.id !== 'lindhain'), { origin: LINDHAIN_ORIGIN, place: lindhain }];
}
function scene(state) {
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  const village = createVillage({ world, places: state.places });
  const anchors = new Map(world.anchors().map((a) => [`${a.placeId}/${a.id}`, a.pos]));
  const rules = withStory({ ...baseRules, ...villageRules }, CHAPTERS, { anchor: (p, a) => anchors.get(`${p}/${a}`) ?? null });
  const sim = createSimulation({ world, state, rules, physics, config: { village, reach: REACH } });
  return { world, village, sim };
}

/** Welt nach dem Abspann. edit(records) passt den Stand vor dem ersten Takt an. */
function startState({ tick = tickAt(3, 10), after = true, reputation = 5, items = {}, edit = () => {} } = {}) {
  const start = worldStart({ startItems: items });
  const story = { ...finished(), folgejahr: { step: 'jahr', done: [] } };
  if (!after) story.finale = { step: 'abspann', done: ['start'] };
  const state = newWorld({ ...WORLD, ...start, places: places(), tick, seed: 277, records: { ...start.records, story } });
  state.records.villageReputation = Object.fromEntries(PEOPLE.map(({ id }) => [id, { value: reputation }]));
  edit(state.records);
  return state;
}

/** Gastgeberin und Gast mit getrennten Welten. swap() lädt die gespeicherte Welt neu und tauscht die Rollen. */
function party(state) {
  let host = scene(state);
  let guest = scene(state);
  const ids = Object.keys(state.actors).sort((a, b) => state.actors[a].slot - state.actors[b].slot);
  const log = { deltas: [], start: state };
  return {
    ids,
    log,
    state: () => host.sim.readState(),
    village: () => host.village,
    send(slot, kind, payload, reason = null) {
      const actorId = ids[slot];
      const actionId = (host.sim.readState().lastActions[actorId]?.actionId ?? 0) + 1;
      const action = { actorId, actionId, kind, payload };
      const out = host.sim.submitAction(action);
      assert.equal(out.result.reason ?? null, reason, `${kind} ${JSON.stringify(payload)}`);
      if (out.delta) {
        log.deltas.push(out.delta);
        assert.equal(guest.sim.applyDelta(out.delta).applied, true);
      }
      assert.deepEqual(guest.sim.readState(), host.sim.readState());
      // Dieselbe Aktion noch einmal: gleiches Ergebnis, kein neues Delta.
      const again = host.sim.submitAction(action);
      assert.deepEqual(again.result, out.result);
      assert.equal(again.delta, null);
      return out;
    },
    /** Figuren neu aufstellen (wie eine Bewegung) und Uhr stellen: beide Geräte laden den Stand. */
    place(positions, tick) {
      const next = host.sim.readState();
      positions.forEach((pos, slot) => { if (pos) next.actors[ids[slot]].pos = [...pos]; });
      if (tick !== undefined) next.clock.tick = tick;
      host = scene(next);
      guest = scene(next);
      log.deltas = [];
      log.start = next;
    },
    /** Speichern, Laden und Gastgeberwechsel: das bisherige Gastgerät rechnet weiter. */
    async swap() {
      const before = host.sim.readState();
      assert.equal(await hashState(applyDeltas(log.start, log.deltas)), await hashState(before));
      const saved = decodeWorld(encodeWorld(guest.sim.readState()), { blocks, validatePlace });
      assert.equal(await hashState(saved), await hashState(before));
      host = scene(saved);
      guest = scene(before);
      log.deltas = [];
      log.start = saved;
    },
  };
}

const standAt = (pos, dx = 0) => [pos[0] + dx, pos[1], pos[2]];
const count = (state, actorId, itemId) => state.records.inventory[actorId]?.items?.[itemId] ?? 0;

test('Inhalt: zwölf Nebengeschichten, vier Feste nach dem Finale und neue Tagesziele mit gültigen Kennungen', () => {
  assert.deepEqual(SIDE_STORIES.map((s) => s.personId), PEOPLE.map((p) => p.id));
  assert.equal(new Set(SIDE_STORIES.map((s) => s.id)).size, 12);
  const anchorIds = new Set(lindhain.anchors.map((a) => a.id));
  for (const story of SIDE_STORIES) {
    assert.ok(story.steps.length >= 2 && story.steps.length <= 3, story.id);
    assert.equal(new Set(story.steps.map((s) => s.id)).size, story.steps.length);
    assert.ok(!story.steps.some((s) => s.id === SIDE_END));
    assert.ok(Number.isSafeInteger(story.reputation) && story.reputation >= 3 && story.reputation <= 6);
    assert.ok(knownItem(blocks, story.reward.itemId), story.reward.itemId);
    assert.ok(story.reward.count >= 1);
    assert.ok(story.steps.some((s) => s.kind === 'bring' || s.kind === 'together'), `${story.id} braucht eine Bitte oder einen Gang`);
    for (const step of story.steps) {
      assert.ok(['talk', 'bring', 'together', 'choose'].includes(step.kind));
      if (step.kind === 'bring') assert.ok(knownItem(blocks, step.request.itemId) && step.request.count >= 1, step.request.itemId);
      for (const text of [step.text, step.reply]) assert.ok(text.length > 20 && text.length <= 130, text);
      if (step.label) assert.ok(step.label.length <= 24);
    }
    assert.ok(story.title.length <= 40 && story.done.length <= 130);
  }
  assert.deepEqual(Object.keys(FESTIVALS_AFTER), FESTIVALS.map((f) => f.season));
  const speakers = {};
  for (const fest of Object.values(FESTIVALS_AFTER)) {
    assert.equal(fest.marker, `fest.${fest.season}`);
    assert.ok(knownItem(blocks, fest.gift.itemId) && fest.gift.count >= 1);
    assert.ok(fest.name.length <= 40 && fest.description.length <= 130);
    for (const [id, line] of Object.entries(fest.lines)) {
      assert.ok(PEOPLE.some((p) => p.id === id), id);
      assert.ok(line.length <= 130);
      speakers[id] = (speakers[id] ?? 0) + 1;
    }
  }
  assert.deepEqual(Object.values(speakers), PEOPLE.map(() => 2), 'jede Person spricht auf zwei Festen');
  for (const [id, { near }] of Object.entries(ROUTINES_AFTER)) {
    assert.ok(PEOPLE.some((p) => p.id === id) && anchorIds.has(near), `${id} → ${near}`);
  }
  validateChapter(folgejahr, { blocks, places: [{ place: lindhain }] });
  assert.equal(folgejahr.requires, 'finale');
  for (const step of folgejahr.steps) assert.ok(step.text.both.length <= TEXT_MAX);
});

// Seit G22 beginnen sechs Geschichten schon nach ihrem Kapitel. Feste, Tageswege und die anderen sechs warten auf den Abspann.
test('Vor dem Finale: nur die sechs Geschichten der Kapitel, sonst ist nichts sichtbar oder auslösbar', () => {
  const early = SIDE_STORIES.filter((s) => s.opens.chapter).map((s) => s.personId);
  assert.deepEqual([...early].sort(), ['brannik', 'jorin', 'mira', 'ole', 'pim', 'rosweth']);
  for (const variant of [{ after: false }, { after: false, edit: (r) => { delete r.story.finale; delete r.story.folgejahr; } }]) {
    const state = startState({ ...variant, items: { 'block.plank': 12 } });
    assert.equal(finaleDone(state.records), false);
    const run = party(state);
    for (const { id } of PEOPLE) {
      assert.equal(villageSideStory(state, id)?.stage ?? null, early.includes(id) ? 'active' : null, id);
      assert.equal(villageConversation(state, id, run.ids[0]).side?.stage ?? null, early.includes(id) ? 'active' : null, id);
    }
    const hedda = run.village().personAt('hedda', state.clock.tick, state.records);
    run.place([standAt(hedda.pos), standAt(hedda.pos)]);
    run.send(0, 'village.side', { personId: 'hedda', stepId: 'chronik' }, 'locked');
    const view = storyView(CHAPTERS, state, run.ids[0]);
    assert.notEqual(view?.chapterId, 'folgejahr');
    // Fest am 12. Tag: Ruf wie bisher, mit beiden das Andenken, keine Gabe und kein Vermerk des Folgejahrs.
    const tick = tickAt(12, 12);
    const marketPos = run.village().marketAt();
    run.place([standAt(marketPos, 0.5), standAt(marketPos, -0.5)], tick);
    assert.equal(villageFestival(tick, run.state().records).after, undefined);
    assert.deepEqual(villageFestival(tick, run.state().records), villageFestival(tick));
    const before = run.state();
    run.send(0, 'village.festival', {});
    assert.deepEqual(run.state().records.inventory, before.records.inventory);
    run.send(1, 'village.festival', {});
    const after = run.state();
    for (const id of run.ids) assert.equal(count(after, id, 'block.painting'), count(before, id, 'block.painting') + 1);
    assert.deepEqual(after.records.story, before.records.story);
    // Tageswege: ohne Finale genau wie bisher.
    for (let t = tickAt(3, 6); t < tickAt(3, 6) + DAY_TICKS; t += 997) {
      assert.deepEqual(run.village().peopleAt(t, after.records), run.village().peopleAt(t));
    }
  }
});

test('Alle zwölf Nebengeschichten lassen sich durchspielen, jede Belohnung kommt genau einmal, auch nach Unterbrechungen', async () => {
  const items = {};
  for (const story of SIDE_STORIES) {
    for (const step of story.steps) if (step.request) items[step.request.itemId] = (items[step.request.itemId] ?? 0) + step.request.count;
  }
  const state = startState({ items });
  // Figur 2 trägt nichts und bringt trotzdem alles: Der Rest kommt aus der Tasche von Figur 1 (Korrekturen H2).
  const second = Object.keys(state.actors).find((id) => state.actors[id].slot === 2);
  state.records.inventory[second] = { items: {} };
  const run = party(state);
  const [a, b] = run.ids;
  const tick = state.clock.tick;   // Tag 3, 10 Uhr: Fabius ist da, alle an ihren Tageszielen
  // „Das Tal leuchtet“ endet mit dem ersten Gespräch (G22)
  const greeter = run.village().personAt('hedda', tick, state.records);
  run.place([standAt(greeter.pos), standAt(greeter.pos)]);
  assert.equal(run.state().records.story.folgejahr.step, 'jahr');
  run.send(0, 'village.talk', { personId: 'hedda' });
  assert.equal(run.state().records.story.folgejahr.step, 'geschichten');
  let completed = 0;
  let interrupt = 0;
  for (const story of SIDE_STORIES) {
    const { personId } = story;
    const person = run.village().personAt(personId, tick, run.state().records);
    assert.ok(person, personId);
    assert.equal(villageSideStory(run.state(), personId).stage, 'active');
    for (const [index, step] of story.steps.entries()) {
      let slot = index % 2;
      // Gemeinsamer Gang: Fehlt die andere Figur, passiert nichts.
      if (step.kind === 'together') {
        run.place([standAt(person.pos), standAt(person.pos, 30)]);
        run.send(slot, 'village.side', { personId, stepId: step.id }, 'out_of_reach');
      }
      run.place([standAt(person.pos, 0.4), standAt(person.pos, -0.4)]);
      // Figur 2 bringt die Sachen. Reicht es zusammen nicht, bleibt die Bitte offen: k29.test.mjs.
      if (step.kind === 'bring') slot = 1;
      const actorId = run.ids[step.choices ? 1 - slot : slot];
      const before = run.state();
      const last = index === story.steps.length - 1;
      // Wahl (Jorins Linden, G22): Erst dieselbe Antwort beider zählt.
      const choice = step.choices ? { choice: step.choices[0].id } : {};
      if (step.choices) {
        run.send(slot, 'village.side', { personId, stepId: step.id }, 'invalid');
        run.send(1 - slot, 'village.side', { personId, stepId: step.id, choice: step.choices[1].id });
        run.send(slot, 'village.side', { personId, stepId: step.id, ...choice });
        assert.equal(villageSideStory(run.state(), personId).step.id, step.id, 'verschiedene Antworten lassen die Frage offen');
        run.send(slot, 'village.side', { personId, stepId: step.id, ...choice }, 'not_needed');
        slot = 1 - slot;
      }
      run.send(slot, 'village.side', { personId, stepId: step.id, ...choice });
      const now = run.state();
      if (step.kind === 'bring') {
        const { itemId, count: n } = step.request;
        const gained = last && story.reward.itemId === itemId ? story.reward.count : 0;
        const own = Math.min(n, count(before, b, itemId));
        assert.equal(count(now, b, itemId), count(before, b, itemId) - own + gained, 'zuerst die eigene Tasche');
        assert.equal(count(now, a, itemId), count(before, a, itemId) - (n - own), 'der Rest von der anderen');
      }
      assert.ok(now.records.sideStory[personId].done.includes(step.id));
      assert.equal(now.records.villageTalk[actorId].text, step.reply);
      // Doppelte Zustimmung zum selben Schritt (die andere Figur, gleichzeitig gesendet): keine Wirkung.
      run.send(1 - slot, 'village.side', { personId, stepId: step.id }, 'not_needed');
      if (++interrupt % 3 === 0) await run.swap();
    }
    const end = run.state();
    const saved = end.records.sideStory[personId];
    assert.equal(saved.step, SIDE_END);
    assert.deepEqual(saved.done, story.steps.map((s) => s.id));
    const winner = saved.reward.by;
    assert.deepEqual(saved.reward, { itemId: story.reward.itemId, count: story.reward.count, by: winner, day: timeOf(tick).day });
    const total = (s) => count(s, a, story.reward.itemId) + count(s, b, story.reward.itemId);
    const rewardTotal = total(end);
    for (const slot of [0, 1]) run.send(slot, 'village.side', { personId, stepId: story.steps.at(-1).id }, 'not_needed');
    await run.swap();
    run.send(1, 'village.side', { personId, stepId: story.steps[0].id }, 'not_needed');
    assert.equal(total(run.state()), rewardTotal);
    assert.equal(villageSideStory(run.state(), personId).stage, 'completed');
    assert.equal(villageSideStory(run.state(), personId).text, story.doneBy?.[saved.choice] ?? story.done);
    completed += 1;
    assert.equal(run.state().records.story.folgejahr.step, completed === 12 ? 'frei' : 'geschichten');
  }
  const end = run.state();
  // Jede Belohnung genau einmal: Start + Belohnungen − Bitten, für beide Figuren zusammen.
  const expected = { ...items };
  for (const story of SIDE_STORIES) {
    for (const step of story.steps) if (step.request) expected[step.request.itemId] -= step.request.count;
    expected[story.reward.itemId] = (expected[story.reward.itemId] ?? 0) + story.reward.count;
  }
  for (const [id, n] of Object.entries(expected)) assert.equal(count(end, a, id) + count(end, b, id), n, id);
  assert.deepEqual(end.records.story.folgejahr.done, ['jahr', 'geschichten']);
  for (const { id } of PEOPLE) assert.equal(villageReputation(end, id), 5 + 3 + (id === 'hedda' ? 1 : 0), id);   // Hedda: dazu das Gespräch am Anfang
});

test('Ruf schaltet die Nebengeschichte frei, eine begonnene bleibt offen', () => {
  const state = startState({ reputation: 2 });
  const view = villageSideStory(state, 'brannik');
  assert.equal(view.stage, 'locked');
  assert.equal(view.requiredReputation, 4);
  const run = party(state);
  const brannik = run.village().personAt('brannik', state.clock.tick, state.records);
  run.place([standAt(brannik.pos), standAt(brannik.pos)]);
  run.send(0, 'village.side', { personId: 'brannik', stepId: 'klang' }, 'locked');
  run.send(0, 'village.side', { personId: 'hedda', stepId: 'chronik' }, 'out_of_reach');
  run.send(0, 'village.side', { personId: 'brannik', stepId: 7 }, 'invalid');
  const started = startState({ reputation: 2, edit: (r) => { r.sideStory = { brannik: { step: 'erz', done: ['klang'] } }; } });
  assert.equal(villageSideStory(started, 'brannik').stage, 'active');
  assert.equal(villageSideStory(started, 'brannik').step.id, 'erz');
  // Ein unbekannter gespeicherter Schritt fällt auf den ersten offenen zurück.
  const odd = startState({ edit: (r) => { r.sideStory = { brannik: { step: 'kaputt', done: ['klang'] } }; } });
  assert.equal(villageSideStory(odd, 'brannik').step.id, 'erz');
});

test('Feste des Folgejahrs: gemeinsame Gabe und Vermerk genau einmal, Festgespräche, späteres Jahr ohne Gabe', async () => {
  const state = startState({ tick: tickAt(12, 12) });
  const run = party(state);
  const [a, b] = run.ids;
  const stand = run.village().marketAt();
  for (const [season, fest] of Object.entries(FESTIVALS_AFTER)) {
    const index = FESTIVALS.findIndex((f) => f.season === season);
    const tick = tickAt(index * 14 + 12, FESTIVALS[index].from + 1);
    run.place([standAt(stand, 0.5), standAt(stand, -0.5)], tick);
    const event = villageFestival(tick, run.state().records);
    assert.equal(event.name, fest.name);
    assert.deepEqual(event.after, { marker: fest.marker, gift: fest.gift, visited: false });
    const before = run.state();
    run.send(1, 'village.festival', {});
    assert.equal(villageFestival(tick, run.state().records).after.visited, false, 'G21: Die Gabe hängt am gemeinsamen Moment');
    run.send(1, 'village.festival', {}, 'not_needed');
    run.send(0, 'village.festival', {});
    run.send(0, 'village.festival', {}, 'not_needed');
    const after = run.state();
    for (const id of [a, b]) assert.equal(count(after, id, fest.gift.itemId), count(before, id, fest.gift.itemId) + fest.gift.count);
    assert.equal(after.records.story.folgejahr.done.filter((m) => m === fest.marker).length, 1);
    assert.equal(after.records.villageFestival[FESTIVALS[index].id].year, 1);
    assert.equal(villageFestival(tick, after.records).after.visited, true);
    // Festgespräch: eigene Zeile, sonst die Beschreibung.
    const speaker = Object.keys(fest.lines)[0];
    const silent = PEOPLE.find((p) => !fest.lines[p.id]).id;
    for (const id of [speaker, silent]) {
      const pos = run.village().personAt(id, tick, after.records).pos;
      run.place([standAt(pos), standAt(pos)]);
      run.send(0, 'village.talk', { personId: id });
      assert.equal(run.state().records.villageTalk[a].text, fest.lines[id] ?? fest.description);
    }
    await run.swap();
  }
  // Im nächsten Jahr: Ruf ja, Gabe und Vermerk nicht noch einmal.
  const tick = tickAt(56 + 12, 12);
  assert.equal(calendarOf(timeOf(tick).day).year, 2);
  run.place([standAt(stand, 0.5), standAt(stand, -0.5)], tick);
  const before = run.state();
  for (const slot of [0, 1]) run.send(slot, 'village.festival', {});
  const after = run.state();
  assert.deepEqual(after.records.inventory, before.records.inventory);
  assert.deepEqual(after.records.story, before.records.story);
  assert.equal(after.records.villageFestival.blossom.year, 2);
  assert.equal(villageReputation(after, 'hedda'), villageReputation(before, 'hedda') + 1);
  assert.deepEqual(after.records.story.folgejahr.done, ['fest.spring', 'jahr', 'fest.summer', 'fest.autumn', 'fest.winter'], 'jahr: das erste Festgespräch');
});

test('Fest vor dem Finale gefeiert, dann Abspann am selben Festtag: nur noch die Gabe des Folgejahrs', () => {
  const tick = tickAt(12, 12);
  const { year } = calendarOf(timeOf(tick).day);
  const state = startState({ tick, edit: (r) => { r.villageFestival = { blossom: { year, day: 12 } }; } });
  const run = party(state);
  const stand = run.village().marketAt();
  run.place([standAt(stand, 0.5), standAt(stand, -0.5)]);
  const before = run.state();
  for (const slot of [0, 1]) run.send(slot, 'village.festival', {});
  const after = run.state();
  assert.deepEqual(after.records.villageReputation, before.records.villageReputation);
  assert.deepEqual(after.records.story.folgejahr.done, ['fest.spring']);
  run.send(1, 'village.festival', {}, 'not_needed');
});

test('Ältere Welt ohne sideStory und folgejahr: Ansichten und Regeln arbeiten, das Fest legt den Kapitelstand an', () => {
  const tick = tickAt(12, 12);
  const state = startState({ tick, edit: (r) => { delete r.story.folgejahr; delete r.sideStory; } });
  assert.equal(villageSideStory(state, 'lotte').stage, 'active');
  assert.equal(storyView(CHAPTERS, state, 'x'), null);
  const run = party(state);
  const stand = run.village().marketAt();
  run.place([standAt(stand, 0.5), standAt(stand, -0.5)]);
  for (const slot of [0, 1]) run.send(slot, 'village.festival', {});
  assert.deepEqual(run.state().records.story.folgejahr, { step: 'jahr', done: ['fest.spring'] });
  const view = storyView(CHAPTERS, run.state(), run.ids[0], { anchor: () => [0, 20, 0] });
  assert.equal(view.chapterId, 'folgejahr');
  assert.equal(view.id, 'jahr');
  const lotte = run.village().personAt('lotte', tick, run.state().records);
  run.place([standAt(lotte.pos), standAt(lotte.pos)]);
  run.send(0, 'village.side', { personId: 'lotte', stepId: 'teig' });
  assert.deepEqual(run.state().records.sideStory.lotte, { step: 'mehl', done: ['teig'] });
});

test('Speichern, Laden und Gastgeberwechsel: Feste und abgeschlossene Geschichten bleiben vermerkt, beide Geräte gleich', async () => {
  const state = startState({ tick: tickAt(12, 12), items: { 'block.lantern': 1 } });
  const run = party(state);
  const stand = run.village().marketAt();
  run.place([standAt(stand, 0.5), standAt(stand, -0.5)]);
  for (const slot of [0, 1]) run.send(slot, 'village.festival', {});
  const fabius = run.village().personAt('fabius', tickAt(12, 12), run.state().records);
  run.place([standAt(fabius.pos), standAt(fabius.pos)]);
  run.send(0, 'village.talk', { personId: 'fabius' });
  run.send(1, 'village.side', { personId: 'fabius', stepId: 'pass' });
  run.send(0, 'village.side', { personId: 'fabius', stepId: 'laterne' });
  const marked = run.state();
  await run.swap();
  // Das frühere Gastgerät ist Gastgeberin: gleicher Stand, nichts lässt sich ein zweites Mal holen.
  assert.deepEqual(run.state().records.sideStory, marked.records.sideStory);
  assert.deepEqual(run.state().records.story.folgejahr, { step: 'geschichten', done: ['fest.spring', 'jahr'] });
  run.send(1, 'village.side', { personId: 'fabius', stepId: 'laterne' }, 'not_needed');
  run.place([standAt(stand, 0.5), standAt(stand, -0.5)]);
  run.send(1, 'village.festival', {}, 'not_needed');
  await run.swap();
  assert.deepEqual(run.state().records, marked.records);
  assert.equal(count(run.state(), run.ids[0], 'item.wear.abendrot'), 1);
  assert.equal(count(run.state(), run.ids[1], 'item.wear.abendrot'), 0);
});

function checkAfterDay(world, village, records, day) {
  const anchors = new Map(world.anchors().filter((a) => a.placeId === 'lindhain').map((a) => [a.id, a.pos]));
  const event = villageFestival(tickAt(day, 12)) ?? villageFestival(tickAt(day, 19));
  const festival = event && FESTIVALS.find((f) => f.id === event.id), late = festival?.from > 12, back = late ? 1 : 22;       // G21: Vom Lichterabend sind alle erst nach 22 Uhr zurück
  const first = tickAt(day, 6);
  const people = village.peopleAt(first, records);
  assert.equal(people.length, [3, 8, 12].includes(calendarOf(day).dayOfSeason) ? 12 : 11);
  const goal = (id, tick) => floor(village.personAt(id, tick, records).pos);
  for (const person of people) {
    const { id } = person;
    let previous = person.pos;
    assert.deepEqual(floor(previous), anchors.get(`door.${id}`), id);
    assert.deepEqual(goal(id, tickAt(day, back)), anchors.get(`door.${id}`), id);
    if (!festival || late) {
      const routine = ROUTINES_AFTER[id];
      const spot = goal(id, tickAt(day, 10));
      if (routine) {
        const near = anchors.get(routine.near);
        assert.ok(Math.max(Math.abs(spot[0] - near[0]), Math.abs(spot[2] - near[2])) <= 2, `${id} neben ${routine.near}`);
        assert.ok(![...anchors.values()].some((a) => a.join() === spot.join()), `${id} steht auf keinem Anker`);
      } else {
        assert.deepEqual(spot, anchors.get(`work.${id}`), id);
      }
    }
    if (festival) for (const minute of [0, (festival.to - festival.from) * 60 - 1]) {
      assert.equal(village.personAt(id, tickAt(day, festival.from) + minute * 14, records).activity, 'festival', `${id} in Minute ${minute} des Fests`);
    }
    for (let tick = first; tick < first + DAY_TICKS; tick += 5) {
      const now = village.personAt(id, tick, records).pos;
      assert.ok(Math.hypot(...now.map((x, i) => x - previous[i])) <= 0.500000001, `${id} springt bei ${tick}`);
      const [x, y, z] = floor(now);
      assert.ok(solidAt(world, x, y - 1, z), `${id} ohne Boden bei ${tick}`);
      assert.ok(!solidAt(world, x, y, z) && !solidAt(world, x, y + 1, z), `${id} kollidiert bei ${tick}`);
      previous = now;
    }
  }
  if (!festival) {
    const spots = village.peopleAt(tickAt(day, 10), records).map((p) => floor(p.pos).join());
    assert.equal(new Set(spots).size, spots.length, 'keine zwei an derselben Stelle');
  }
}

test('Tageswege nach dem Finale: neue Tagesziele im ausgelieferten Lindhain begehbar, an Fest- und Werktagen', () => {
  const state = startState();
  const { world, village } = scene(state);
  for (const day of [1, 3, 12, 26, 54]) checkAfterDay(world, village, state.records, day);
  // Der Zugriff aus createVillage ersetzt das Argument (Partie: records: () => rec).
  const live = createVillage({ world, places: state.places, records: () => state.records });
  assert.deepEqual(live.peopleAt(tickAt(3, 10)), village.peopleAt(tickAt(3, 10), state.records));
  assert.notDeepEqual(live.personAt('mira', tickAt(3, 10)).pos, village.personAt('mira', tickAt(3, 10)).pos);
  // Ein verbauter Platz neben Selmas Tisch: Mira bleibt an ihrem alten Arbeitsplatz.
  const selma = world.anchors().find((a) => a.placeId === 'lindhain' && a.id === 'work.selma').pos;
  const edits = [];
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const pos = [selma[0] + dx, selma[1], selma[2] + dz];
      if ((dx || dz) && world.getBlock(...pos) === 'block.air') edits.push({ pos, blockId: 'block.stone' });
    }
  }
  world.applyChanges(edits);
  village.changed(edits);
  const mira = world.anchors().find((a) => a.placeId === 'lindhain' && a.id === 'work.mira').pos;
  assert.deepEqual(floor(village.personAt('mira', tickAt(3, 10), state.records).pos), mira);
});
