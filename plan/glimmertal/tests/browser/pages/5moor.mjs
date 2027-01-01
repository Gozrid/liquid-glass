import { createStage } from '../../../../../assets/js/os/store/apps/glimmer/stage.js';
import { GUARDIANS } from '../../../../../assets/js/os/store/apps/glimmer/content/creatures.js';
import chapter from '../../../../../assets/js/os/store/apps/glimmer/content/chapters/daemmermoor.js';
import { guardian } from './waechter-seite.mjs';
import { anchor, blocks, bySlot, chapters, read, sample, save, scene, sceneState, stations, wispCell } from './5moor-fixture.mjs';

const $ = (id) => document.getElementById(id);
const file = await (await fetch(sample)).text();
const key = 'glimmertal-5moor-pruefszene';
let model, stage, viewpoint = 1;

function setup(state) {
  stage?.dispose();
  model = scene(state);
  stage = createStage({ root: $('stage'), blocks, world: model.world, view: 2, stillWater: true, label: chapter.name });
  render();
}

function stand(actor, station) {
  const state = model.sim.readState();
  const [x, y, z] = station === 'steg' ? stations['moorlicht-west'].map((n, i) => n - (i === 2 ? 2 : 0)) : stations[station];      // Bohlenweg mit Blick über das Moor
  const offset = station === 'waechterin' ? (actor.slot === 1 ? -.65 : .65) : 0;
  state.actors[actor.id].pos = [x + .5 + offset, y, z + .5];
  state.actors[actor.id].yaw = Math.PI;
  state.actors[actor.id].pitch = -.08;
  viewpoint = actor.slot;
  setup(state);
}

function submit(actor, step, purpose, payload = {}) {
  const state = model.sim.readState();
  const kind = { strike: 'story.strike', thread: 'thread.hold' }[purpose] ?? 'story.agree';
  const base = { chapterId: chapter.id, stepId: step.id };
  const { chunks, result } = model.sim.submitAction({
    actorId: actor.id, actionId: (state.lastActions[actor.id]?.actionId ?? 0) + 1, kind,
    payload: purpose === 'thread' ? { target: payload } : purpose === 'strike' ? { ...base, weapon: null } : { ...base, purpose, ...payload },
  });
  if (chunks?.length) stage.dirty(chunks);
  $('result').dataset.accepted = String(result.accepted);
  $('result').textContent = 'Figur ' + actor.slot + (result.accepted ? ' hat bestätigt.' : ' kann hier noch nicht bestätigen (' + result.reason + ').');
  render();
}

guardian({ chapters, anchor, blocks, world: () => model.world, state: () => model.sim.readState(), edit: setup,
  strike(slot) { submit(bySlot(model.sim.readState())[slot - 1], chapter.steps.find((s) => s.encounter), 'strike'); return $('result').dataset.accepted === 'true'; } });

function button(root, action, label, run) {
  const el = document.createElement('button');
  el.dataset.action = action;
  el.textContent = label;
  el.onclick = run;
  root.append(el);
}

function render() {
  const state = model.sim.readState();
  const record = state.records.story[chapter.id];
  const step = chapter.steps.find(({ id }) => id === record.step);
  $('step').textContent = step.title;
  $('step').dataset.step = step.id;
  $('text').textContent = step.text.both;
  $('actors').replaceChildren();
  for (const actor of bySlot(state)) {
    const row = document.createElement('section');
    row.dataset.slot = actor.slot;
    row.append('Figur ' + actor.slot + ' ');
    $('actors').append(row);
    if (!step.mark) continue;
    button(row, 'arrive', step.puzzle ? 'Auf den Bohlenweg' : 'Zum Ziel gehen', () => stand(actor, step.puzzle ? 'steg' : step.mark.anchorId));
    if (step.puzzle) {
      button(row, 'thread', 'Faden aufs Irrlicht', () => submit(actor, step, 'thread', wispCell(record.puzzle?.n ?? 0).map((n) => n + .5)));
    } else if (step.encounter && state.records.storySettings.main.peaceful) {
      for (const choice of step.encounter.choices) {
        button(row, choice, GUARDIANS[step.encounter.id].riddle.answers[choice], () => submit(actor, step, 'riddle', { choice }));
      }
    } else {
      const labels = { start: 'Kapitel beginnen', step: 'Lichtsaat annehmen', encounter: 'Schatten lösen' };
      button(row, 'act', labels[step.agree], () => submit(actor, step, step.encounter ? 'strike' : step.agree));
    }
  }
}

function restart() {
  const state = sceneState(file, $('mode').value === 'peaceful');
  for (const actor of bySlot(state)) {
    actor.pos = [-19.5 + actor.slot, 20, 16.5];
    actor.yaw = Math.PI;
    actor.pitch = 0;
  }
  $('result').textContent = '';
  setup(state);
}
$('restart').onclick = restart;
$('resume').onclick = () => {
  localStorage.setItem(key, save(model.sim.readState()));
  setup(read(localStorage.getItem(key)));
  $('result').textContent = 'Stand wieder geladen.';
};

function frame(now) {
  const state = model.sim.readState();
  const rec = state.records.story[chapter.id];
  const actors = bySlot(state);
  const active = actors[viewpoint - 1];
  stage.look(active);
  const step = chapter.steps.find(({ id }) => id === rec.step);
  // Die Werkstatt liegt außerhalb des Dorfs: Für die Heimkehr zu Mira steht hier keine Marke
  const marks = [step.mark, step.partnerMark].filter((m) => stations[m?.anchorId]).map(({ anchorId }) => ({
    kind: 'goal',
    pos: stations[anchorId].map((n, i) => n + (i === 1 ? 1.2 : .5)),
  }));
  const weather = rec.done.includes('moorlichter') ? null : { kind: 'fog', strength: 1 };
  stage.draw({ actors: actors.map((actor) => ({ ...actor, look: state.records.look[actor.id] })), marks, weather, time: now / 1000 });
  requestAnimationFrame(frame);
}

restart();
window.moor = { state: () => model.sim.readState(), stats: () => stage.stats(), block: (pos) => model.world.getBlock(...pos) };
requestAnimationFrame(frame);
