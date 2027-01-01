import { baseRules, createSimulation, formRules } from '../../../../../assets/js/os/store/apps/glimmer/sim/actions.js';
import { clockFor, dayLengthOf } from '../../../../../assets/js/os/store/apps/glimmer/sim/clock.js';
import { CROPS } from '../../../../../assets/js/os/store/apps/glimmer/content/farm.js';
import { createVillage, villageRules } from '../../../../../assets/js/os/store/apps/glimmer/sim/village.js';
import { farmRules } from '../../../../../assets/js/os/store/apps/glimmer/sim/farm.js';
import { storyView, validateChapter, withStory } from '../../../../../assets/js/os/store/apps/glimmer/sim/story.js';
import { blockTable, WORLD, STORY_CHAPTERS, storyWorld } from '../../../../../assets/js/os/store/apps/glimmer/content/catalog.js';
import { encodeWorld, decodeWorld } from '../../../../../assets/js/os/store/apps/glimmer/save/codec.js';
import { validatePlace } from '../../../../../assets/js/os/store/apps/glimmer/place-format.js';
import { newWorld } from '../../../../../assets/js/os/store/apps/glimmer/state.js';
import * as physics from '../../../../../assets/js/os/store/apps/glimmer/world/collision.js';
import { createWorld } from '../../../../../assets/js/os/store/apps/glimmer/world/chunks.js';

import { guardian } from './waechter-seite.mjs';

const { prolog, altwald } = STORY_CHAPTERS;
const chapters = [prolog, altwald];
const blocks = blockTable();
const template = storyWorld();
for (const chapter of chapters) validateChapter(chapter, { blocks, validatePlace, places: template.places });
const $ = (id) => document.getElementById(id);
const map = $('map').getContext('2d');
const peaceful = () => $('peaceful').checked;
const air = (x, y, z) => world.getBlock(x, y, z) === 'block.air';
const coords = (pos) => pos.map((n) => Math.round(n * 10) / 10).join(' / ');
const STORAGE = 'glimmertal-4g-checkpoint';
const COLOR = ['#f1c970', '#a7e7e1'];
const PURPOSE = { start: 'Kapitel beginnen', step: 'Zustimmen', relocate: 'Stein hierher rufen', riddle: 'Rätsel lösen' };
const STATIONS = new Map();
const selectedStation = () => STATIONS.get($('station').value);
let sim, world, village, target, mapOrigin, action, resumeCount = 0;
const anchor = (placeId, anchorId) => world.anchors().find((a) => a.placeId === placeId && a.id === anchorId)?.pos ?? null;
const rules = withStory({ ...baseRules, ...formRules, ...farmRules, ...villageRules }, chapters, { anchor });

function setup(state) {
  world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  village = createVillage({ world, places: state.places });
  sim = createSimulation({ world, state, rules, physics, config: { ...WORLD.config, village } });
}

function fresh() {
  setup(newWorld({
    ...template,
    records: { ...template.records, storySettings: { main: { peaceful: true } } },
    generator: WORLD.generator,
    bounds: WORLD.bounds,
    seed: prolog.world.seed,
    spawnPlace: 'weidenhang',
    test: true,
  }));
}

guardian({ chapters, anchor, blocks, world: () => world, state: () => sim.readState(), edit(state) { setup(state); render(); },
  strike(slot) { submit(roles(sim.readState())[slot - 1], 'story.strike', { chapterId: altwald.id, stepId: 'waechter', weapon: null }); return $('result').dataset.accepted === 'true'; } });

function roles(state) {
  return Object.values(state.actors).sort((a, b) => a.slot - b.slot);
}

function view(state, actorId) {
  return storyView(chapters, state, actorId, { anchor });
}

const talkStep = (current) => chapters.find(({ id }) => id === current?.chapterId)?.steps.find((s) => s.id === current.id && s.when?.op === 'did' && s.when.personId);
const deedStep = (current) => chapters.find(({ id }) => id === current?.chapterId)?.steps.find((s) => s.id === current.id && s.when?.op === 'did' && !s.when.personId)?.when.kind;

/** Eine Zelle Wiese neben der Figur, für die Schritte saat und probe am Hof (Korrekturen G6, G5). */
function meadow(actor) {
  const [x, y, z] = actor.pos.map(Math.floor);
  for (let r = 1; r <= 3; r++) for (let i = -r; i <= r; i++) for (let k = -r; k <= r; k++) {
    if (world.getBlock(x + i, y - 1, z + k) === 'block.grass' && air(x + i, y, z + k) && air(x + i, y + 1, z + k) && Math.max(Math.abs(i), Math.abs(k)) === r) return [x + i, y - 1, z + k];
  }
  return null;
}

function syncStations(current, state) {
  STATIONS.clear();
  if (current?.mark) STATIONS.set('ziel', { label: 'Aktuelles Ziel', pos: current.mark });
  for (const chapter of chapters) {
    for (const step of chapter.steps) {
      if (!step.mark) continue;
      const pos = anchor(step.mark.placeId, step.mark.anchorId);
      if (pos) STATIONS.set(step.id, { label: step.title, pos });
    }
  }
  if (current?.chapterId === prolog.id && current.id === 'ankunft') {
    const hedda = village.personAt('hedda', state.clock.tick);
    if (hedda) STATIONS.set('hedda', { label: 'Hedda in Lindhain', pos: hedda.pos.map(Math.floor) });
  }
  // Gesprächsschritte (Korrekturen G4): zur Person selbst, die Marke steht an ihrem Arbeitsplatz
  const who = talkStep(current)?.when.personId, person = who && village.personAt(who, state.clock.tick);
  if (person) STATIONS.set('person', { label: 'Person in Lindhain', pos: person.pos.map(Math.floor) });
  const old = $('station').value;
  $('station').replaceChildren(...Array.from(STATIONS, ([id, { label }]) => new Option(label, id)));
  if (STATIONS.has(old)) $('station').value = old;
}

// Die Ortswahl setzt eine einzelne Figur an einen freien Standplatz aus dem Checkpoint.
// Anschließend laufen Bewegung, Aktion, Sicht und Reichweite über die Spielmodule.
function arrive(actor, pos) {
  const [x, y, z] = pos;
  const slots = [[1, 0], [1, 1], [0, -1], [0, 1], [-1, 0], [2, 0], [0, 0]];
  if (actor.slot === 2) slots.splice(0, 2, slots[1], slots[0]);
  const stand = slots.map(([dx, dz]) => [x + dx, y, z + dz])
    .find(([a, b, c]) => air(a, b, c) && air(a, b + 1, c) && !air(a, b - 1, c));
  if (!stand) return report('An diesem Ziel fehlt ein freier Standplatz.');
  const state = sim.readState();
  state.actors[actor.id].pos = [stand[0] + .5, stand[1], stand[2] + .5];
  setup(state);
  report('Figur ' + actor.slot + ' steht bei ' + coords(state.actors[actor.id].pos) + '.');
}

function move(actor, right, forward) {
  for (let i = 0; i < 5; i++) sim.step(.05, { [actor.id]: { right, forward, yaw: 0 } });
  sim.flush();
  report('Figur ' + actor.slot + ' ist gelaufen.');
}

function submit(actor, kind, payload) {
  const n = sim.readState().lastActions?.[actor.id]?.actionId ?? 0;
  action = { actorId: actor.id, actionId: n + 1, kind, payload };
  finish(sim.submitAction(action), actor.slot, kind);
}

function finish({ result, delta }, slot, kind) {
  const text = result.accepted ? 'angenommen' : 'abgelehnt (' + result.reason + ')';
  report('Figur ' + slot + ' · ' + kind + ' · ' + text + (delta ? ' · Revision ' + delta.rev : ' · keine neue Revision'));
  $('result').dataset.accepted = String(result.accepted);
  $('result').dataset.reason = result.reason ?? '';
  $('result').dataset.revision = delta?.rev ?? '';
}

function report(text) {
  $('result').textContent = text;
  render();
}

function button(parent, id, label, run) {
  const el = document.createElement('button');
  el.dataset.action = id;
  el.textContent = label;
  el.addEventListener('click', run);
  parent.append(el);
}

function draw(actors, mark, stone) {
  const { pos } = selectedStation();
  const cell = 32;
  const [cx, y, cz] = pos;
  const x0 = cx - 10;
  const z0 = cz - 5;
  mapOrigin = [x0, y, z0];
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 20; col++) {
      const x = x0 + col, z = z0 + row;
      const ground = world.getBlock(x, y - 1, z);
      map.fillStyle = !air(x, y, z) ? '#667368'
        : ground === 'block.air' ? '#1b2930'
          : ground === 'block.plank' ? '#996c46' : '#3c573b';
      map.fillRect(col * cell, row * cell, cell - 1, cell - 1);
    }
  }
  function dot(pos, color, label) {
    if (!pos) return;
    const px = (pos[0] - x0) * cell;
    const pz = (pos[2] - z0) * cell;
    map.fillStyle = color;
    map.fillRect(px - 10, pz - 10, 20, 20);
    map.fillStyle = '#18251e';
    map.font = 'bold 13px system-ui';
    map.textAlign = 'center';
    map.fillText(label, px, pz + 4);
  }
  const centered = (p) => p && [p[0] + .5, p[1], p[2] + .5];
  dot(centered(mark), '#f3edc8', 'Z');
  dot(centered(stone), '#98a4f0', 'S');
  dot(centered(target), '#e4a77b', 'X');
  for (const actor of actors) dot(actor.pos, COLOR[actor.slot - 1], String(actor.slot));
}

function render() {
  const state = sim.readState();
  const actors = roles(state);
  const current = view(state, actors[0].id);
  $('peaceful').checked = !!state.records.storySettings?.main?.peaceful;
  syncStations(current, state);
  $('chapter').textContent = current?.chapterName ?? 'Kapitelstand';
  $('objective').textContent = current?.title ?? 'Kein offenes Kapitel';
  $('objective').dataset.chapter = current?.chapterId ?? '';
  $('objective').dataset.step = current?.id ?? '';
  const abilities = state.records.ability ?? {};
  $('ability').textContent = 'Glimmerfaden ' + (abilities.thread ? 'frei' : 'gesperrt') + ' · Formstab ' + (abilities.formstab ? 'frei' : 'gesperrt');
  $('ability').dataset.formstab = String(!!abilities.formstab);
  const stone = state.records.story.altwald.stone ?? anchor('altwald', 'story-stein');
  $('target').textContent = target ? 'Ausgewählt ' + coords(target) : 'Ein Zielfeld auf der Karte auswählen.';
  $('roles').replaceChildren();
  for (const actor of actors) {
    const other = actors.find((a) => a.id !== actor.id);
    const own = view(state, actor.id);
    const panel = document.createElement('article');
    panel.dataset.slot = actor.slot;
    $('roles').append(panel);
    const heading = document.createElement('h3');
    heading.textContent = 'Figur ' + actor.slot;
    const pos = document.createElement('small');
    pos.className = 'position';
    pos.textContent = coords(actor.pos);
    const instruction = document.createElement('p');
    instruction.textContent = own?.text ?? altwald.steps.at(-1).text.both;
    if (own?.role === 'light') heading.textContent += ' · hält den Faden';
    if (own?.role === 'fetch') heading.textContent += ' · folgt dem Faden';
    const decisions = document.createElement('p');
    decisions.className = 'muted';
    const votes = Object.entries(own?.votes ?? {}).flatMap(([purpose, byActor]) => {
      const vote = byActor?.[other.id];
      return vote ? [Array.isArray(vote) ? PURPOSE[purpose] + ' · ' + coords(vote) : vote === true ? PURPOSE[purpose] : vote] : [];
    });
    decisions.textContent = 'Wahl der anderen Figur · ' + (votes.join(', ') || 'offen');
    panel.append(heading, pos, instruction, decisions);
    const travel = document.createElement('div');
    travel.className = 'actions';
    panel.append(travel);
    button(travel, 'arrive', 'Zur Ortsansicht', () => arrive(actor, selectedStation().pos));
    for (const [id, label, right, forward] of [
      ['north', '↑', 0, 1], ['west', '←', -1, 0], ['south', '↓', 0, -1], ['east', '→', 1, 0],
    ]) button(travel, id, label, () => move(actor, right, forward));
    const actions = document.createElement('div');
    actions.className = 'actions';
    panel.append(actions);
    const story = (kind, fields) => submit(actor, 'story.' + kind, { chapterId: own.chapterId, stepId: own.id, ...fields });
    if (own?.agree === 'start' || own?.agree === 'step') {
      button(actions, own.agree, PURPOSE[own.agree], () => story('agree', { purpose: own.agree }));
    }
    if (own?.chapterId === prolog.id && own.id === 'ankunft') {
      const quest = state.records.villageQuest?.hedda;
      if (!quest) button(actions, 'quest-accept', 'Heddas Auftrag annehmen', () => submit(actor, 'village.quest.accept', { personId: 'hedda' }));
      if (quest?.stage === 'accepted') button(actions, 'quest-complete', 'Hedda vier Planken geben', () => submit(actor, 'village.quest.complete', { personId: 'hedda' }));
    }
    const deed = deedStep(own);
    if (deed === 'farm.sow') {
      button(actions, 'sow', 'Hacken und säen', () => {
        const pos = meadow(actor);
        submit(actor, 'farm.till', { pos });
        submit(actor, 'farm.sow', { pos, itemId: CROPS.find((c) => state.records.inventory[actor.id].items[c.seed] > 0 && c.seasons.includes('spring'))?.seed });
      });
    }
    if (deed === 'form.place') {
      button(actions, 'form', 'Formstab am Boden', () => {
        const [x, y, z] = meadow(actor);
        submit(actor, 'form.place', { from: [x, y + 1, z], to: [x, y + 1, z], blockId: 'block.plank' });
      });
    }
    if (own?.chapterId === prolog.id && own.id === 'glimmerfaden') {
      button(actions, 'evening', 'Bis 18 Uhr warten', () => { sim.setClock(clockFor(dayLengthOf(state)).tickAt(1, 18)); sim.step(1 / 20, {}); sim.flush(); report('Es ist Abend.'); });
    }
    const talk = talkStep(own);
    if (talk) button(actions, 'talk', 'Reden', () => submit(actor, 'village.talk', { personId: talk.when.personId }));
    if (own?.chapterId === altwald.id && own.id === 'start' && target) {
      button(actions, 'relocate', PURPOSE.relocate, () => story('agree', { purpose: 'relocate', target }));
    }
    if (own?.encounter) {
      if (peaceful()) {
        for (const choice of own.encounter.choices ?? []) {
          button(actions, choice, choice[0].toUpperCase() + choice.slice(1), () => story('agree', { purpose: 'riddle', choice }));
        }
      } else {
        const progress = document.createElement('p');
        progress.textContent = 'Runde ' + own.encounter.round + ' / ' + own.encounter.requiredHits;
        actions.append(progress);
        button(actions, 'strike', 'Wächter treffen', () => story('strike', { weapon: null }));
      }
    }
    if (abilities.thread && own?.mark) {
      button(actions, 'hold', 'Faden zum Ziel halten', () => submit(actor, 'thread.hold', { target: own.mark.map((v) => v + .5) }));
      button(actions, 'release', 'Faden lösen', () => submit(actor, 'thread.release', {}));
    }
    if (target) button(actions, 'build', 'Steinblock setzen', () => submit(actor, 'block.set', { pos: target, blockId: 'block.stone' }));
    if (action?.actorId === actor.id) button(actions, 'repeat', 'Letzte Aktion erneut senden', () => finish(sim.submitAction(action), actor.slot, action.kind));
  }
  draw(actors, current?.mark, stone);
}

$('station').addEventListener('change', render);
$('peaceful').addEventListener('change', () => submit(roles(sim.readState())[0], 'story.peaceful', { enabled: peaceful() }));
$('map').addEventListener('click', (event) => {
  const { left, top, width, height } = $('map').getBoundingClientRect();
  const scale = Math.min(width / 640, height / 320);
  const c = Math.floor((event.clientX - left - (width - 640 * scale) / 2) / (32 * scale));
  const r = Math.floor((event.clientY - top - (height - 320 * scale) / 2) / (32 * scale));
  if (c >= 0 && c < 20 && r >= 0 && r < 10) {
    target = [mapOrigin[0] + c, mapOrigin[1] - Number($('floor').checked), mapOrigin[2] + r];
    render();
  }
});
$('set-target').addEventListener('click', () => {
  const [x, y, z] = selectedStation().pos;
  target = [x + 2, y, z + 2];
  render();
});
$('restart').addEventListener('click', () => {
  target = action = null;
  resumeCount = 0;
  fresh();
  $('station').value = 'ziel';
  report('Neue Prüfwelt gestartet.');
});
$('resume').addEventListener('click', () => {
  const save = { state: encodeWorld(sim.readState()), target, count: resumeCount + 1 };
  sessionStorage.setItem(STORAGE, JSON.stringify(save));
  location.reload();
});

const stored = sessionStorage.getItem(STORAGE);
if (stored) {
  const save = JSON.parse(stored);
  sessionStorage.removeItem(STORAGE);
  setup(decodeWorld(save.state, { blocks, validatePlace }));
  target = save.target;
  resumeCount = save.count;
  report('Bestätigter Stand wieder geladen · Unterbrechung ' + resumeCount);
} else {
  fresh();
  render();
}
window.scene4g = {
  state: () => sim.readState(),
  view: () => view(sim.readState(), roles(sim.readState())[0].id),
  block: (pos) => world.getBlock(...pos),
};
