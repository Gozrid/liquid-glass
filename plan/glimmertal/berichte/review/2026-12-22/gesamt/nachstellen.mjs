// GES · Nachstellen am echten Regelwerk, ohne Browser. Aufruf: node plan/glimmertal/berichte/review/2026-12-22/gesamt/nachstellen.mjs
import { mod } from '../../../../tests/lib.mjs';
import { guardianScene, scene } from '../../../../tests/browser/pages/7k-fixture.mjs';
const load = (f) => import(mod(`glimmer/${f}`));
const { STORY_CHAPTERS, WORLD, PLACES, worldPlaces } = await load('content/catalog.js');
const { PEOPLE } = await load('content/people/index.js');
const { villageRules, villageConversation } = await load('sim/village.js');
const { tickAt } = await load('sim/clock.js');
const { guardianProps } = await load('sim/encounters.js');
const { storyView } = await load('sim/story.js');
const ids = ['p-eins', 'p-zwei'];
const act = (host, slot, kind, payload) => {
  const actorId = ids[slot];
  const actionId = (host.sim.readState().lastActions[actorId]?.actionId ?? 0) + 1;
  return host.sim.submitAction({ actorId, actionId, kind, payload }).result;
};

console.log('== A · Wächter im Kampf: Schläge bis zum Sieg, Kraft, leere Hand');
for (const id of ['altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale']) {
  const { state, step } = guardianScene(id, false);
  const host = scene(state, { host: false });
  const energy = JSON.stringify(host.sim.readState().records.energy ?? null);
  let n = 0;
  while (host.sim.readState().records.story[id].step === step.id && n < 20) {
    const r = act(host, n % 2, 'story.strike', { chapterId: id, stepId: step.id });
    if (!r.accepted) { console.log('  abgelehnt', r.reason); break; }
    n++;
  }
  const s = host.sim.readState();
  console.log(`${id}: ${n} angenommene Schläge, danach Schritt ${s.records.story[id].step}, Takt ${state.clock.tick} → ${s.clock.tick}, Kraft unverändert ${energy === JSON.stringify(s.records.energy ?? null)}`);
}

console.log('\n== B · Friedlich: beide wählen dieselbe falsche Antwort');
for (const id of ['altwald', 'finale']) {
  const { state, step } = guardianScene(id, true);
  const host = scene(state, { host: false });
  const wrong = step.encounter.choices.find((c) => c !== step.encounter.answer);
  const res = [0, 1].map((slot) => act(host, slot, 'story.agree', { chapterId: id, stepId: step.id, purpose: 'riddle', choice: wrong }));
  const { records, actors } = host.sim.readState();
  const view = storyView(STORY_CHAPTERS, { records, actors }, ids[0], { anchor: host.anchor });
  console.log(`${id} „${wrong}“: ${res.map((r) => (r.accepted ? 'angenommen' : r.reason)).join(', ')} · Datensatz ${JSON.stringify(records.story[id])}`);
  console.log(`   Text danach: ${view?.text} · Felder: ${Object.keys(view ?? {}).join(',')}`);
}

console.log('\n== C · Dorf: was eine Person nach erledigtem Auftrag sagt (Regel village.talk, je Tag einmal)');
const talk = villageRules['village.talk'];
for (const person of PEOPLE.slice(0, 3)) {
  const heard = new Set();
  const pos = [0.5, 20, 0.5];
  for (let day = 20; day < 40; day++) {
    if ([26, 40].includes(day)) continue;                     // Festtage
    const tick = tickAt(day, 10);
    const state = { clock: { tick }, actors: { [ids[0]]: { id: ids[0], slot: 0, pos }, [ids[1]]: { id: ids[1], slot: 1, pos } },
      records: { villageQuest: { [person.id]: { stage: 'completed', day: 2 } }, villageReputation: { [person.id]: { value: day } } } };
    const world = { inBounds: () => true, getBlock: () => 'block.air' };
    const ctx = { state, world, physics: { BODY: { eye: 1.6, width: 0.6, height: 1.8 } }, actor: state.actors[ids[0]], config: { reach: 5, village: { personAt: () => ({ id: person.id, pos }) } } };
    const out = talk(ctx, { actorId: ids[0], payload: { personId: person.id } });
    if (out.reject) { heard.add('ABGELEHNT ' + out.reject); continue; }
    heard.add(out.records.find((r) => r.collection === 'villageTalk').value.text);
  }
  console.log(`${person.name}: ${heard.size} verschiedene Sätze in 19 Tagen · ${[...heard].join(' | ')}`);
}

console.log('\n== D · Wege der Geschichte (Luftlinie der Kapitelmarken, 4,3 Blöcke je Sekunde)');
const placed = new Map();
for (const { origin, place } of worldPlaces()) for (const a of place.anchors) placed.set(`${place.id}/${a.id}`, a.pos.map((v, i) => v + origin[i]));
for (const { origin, place } of [(await load('content/catalog.js')).storyWorld().places].flat()) for (const a of place.anchors) placed.set(`${place.id}/${a.id}`, a.pos.map((v, i) => v + origin[i]));
for (const { origin, place } of (await load('content/catalog.js')).REGIONS) for (const a of place.anchors) placed.set(`${place.id}/${a.id}`, a.pos.map((v, i) => v + origin[i]));
let last = placed.get('weidenhang/door');
let total = 0;
for (const id of ['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale']) {
  let sum = 0; const missing = [];
  for (const s of STORY_CHAPTERS[id].steps) {
    if (!s.mark) continue;
    const p = placed.get(`${s.mark.placeId}/${s.mark.anchorId}`);
    if (!p) { missing.push(`${s.mark.placeId}/${s.mark.anchorId}`); continue; }
    sum += Math.hypot(p[0] - last[0], p[2] - last[2]); last = p;
  }
  total += sum;
  console.log(`${id}: ${Math.round(sum)} Blöcke, ${Math.round(sum / 4.3)} s${missing.length ? ' · ohne Anker: ' + missing.join(', ') : ''}`);
}
console.log(`zusammen ${Math.round(total)} Blöcke, ${Math.round(total / 4.3)} s`);
console.log('Baumeister-Orte:', Object.keys(PLACES).join(', '), '· Startgepäck je Figur:', JSON.stringify(WORLD.startItems));
