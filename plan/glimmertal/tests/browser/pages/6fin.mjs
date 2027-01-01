// 6fin.mjs — Glimmertal 6FIN: Paketszene des Finales mit zwei Figuren, Gastgeberin und Gast.
// Jede Aktion läuft über die Simulation der Gastgeberin, der Gast spielt dasselbe Delta ein. „Benutzen“ am Korb fragt
// dieselbe Hilfe wie die Partie (travelUse). „Rollen tauschen“ speichert, lädt beide Seiten neu und vertauscht die Rollen.
import { createStage } from '../../../../../assets/js/os/store/apps/glimmer/stage.js';
import { BASKET, CROWN_LEAVES } from '../../../../../assets/js/os/store/apps/glimmer/content/places/himmelsinseln.js';
import { guardian } from './waechter-seite.mjs';
import {
  anchor, blocks, bySlot, chapter, chapters, heartTarget, read, sample, save, scene, sceneState, standAt, stations, useAt,
} from './6fin-fixture.mjs';

const $ = (id) => document.getElementById(id);
const file = await (await fetch(sample)).text();
let host, guest, stage, hostSlot = 1, viewName = null, synced = true, lastUse = null;

const VIEWS = {
  wiese: { from: [24.5, 22.2, -10.5], to: [27.5, 25.5, -25] },
  landeplatz: { from: [24.5, 47.2, -46.5], to: [41, 45.5, -38] },
  raetsel: { from: [41.5, 49.6, -31.5], to: [53, 48.5, -44] },
  krone: { from: [56.5, 54.4, -46.5], to: [62.5, 57.5, -55] },
  rueckkehr: { from: [27.5, 21.8, -13.5], to: [29.5, 34, -40] },
};

function setup(state) {
  stage?.dispose();
  host = scene(state);
  guest = scene(read(save(state)));
  synced = JSON.stringify(guest.sim.readState()) === JSON.stringify(host.sim.readState());
  stage = createStage({ root: $('stage'), blocks, world: host.world, view: 4, mode: 'first', label: chapter.name });
  render();
}

function stand(slot, anchorId) {
  const state = host.sim.readState();
  const actor = bySlot(state)[slot - 1];
  actor.pos = standAt(anchorId, slot);
  actor.yaw = 0;
  actor.pitch = 0;
  setup(state);
}

function submit(slot, kind, payload) {
  const state = host.sim.readState();
  const actor = bySlot(state)[slot - 1];
  const out = host.sim.submitAction({ actorId: actor.id, actionId: (state.lastActions[actor.id]?.actionId ?? 0) + 1, kind, payload });
  if (out.chunks?.length) stage.dirty(out.chunks);
  if (out.delta) guest.sim.applyDelta(out.delta);
  synced = synced && JSON.stringify(guest.sim.readState()) === JSON.stringify(host.sim.readState());
  const { result } = out;
  $('result').dataset.accepted = String(result.accepted);
  $('result').dataset.reason = result.reason ?? '';
  $('result').textContent = 'Figur ' + slot + (result.accepted ? ' hat gehandelt (' + kind + ').' : ' kann das hier nicht (' + result.reason + ').');
  render();
}

guardian({ chapters, anchor, blocks, world: () => host.world, state: () => host.sim.readState(), edit: setup,
  strike(slot) { submit(slot, 'story.strike', { chapterId: chapter.id, stepId: 'krone', weapon: null }); return $('result').dataset.accepted === 'true'; } });

/** „Benutzen“ am nächsten Korb: Randzelle zur Figur hin, Aktion aus travelUse. */
function use(slot) {
  const state = host.sim.readState();
  const actor = bySlot(state)[slot - 1];
  const near = ['korb-tal', 'korb-inseln'].map((id) => stations[id])
    .sort((a, b) => Math.hypot(a[0] - actor.pos[0], a[1] - actor.pos[1], a[2] - actor.pos[2]) - Math.hypot(b[0] - actor.pos[0], b[1] - actor.pos[1], b[2] - actor.pos[2]))[0];
  const cell = [near[0] + BASKET.max[0], near[1], near[2]];
  lastUse = useAt(cell, state.records);
  if (lastUse?.kind) submit(slot, lastUse.kind, lastUse.payload);
  else {
    $('result').dataset.accepted = 'false';
    $('result').dataset.reason = 'nothing';
    $('result').textContent = 'Am Korb gibt es nichts zu tun.';
  }
}

function button(root, action, label, run) {
  const el = document.createElement('button');
  el.dataset.action = action;
  el.textContent = label;
  el.onclick = run;
  root.append(el);
}

const PLACES = [['story-stein', 'Story-Stein'], ['korb-tal', 'Korb im Tal'], ['korb-inseln', 'Landekorb'], ['harfe-nord', 'Nordharfe'],
  ['harfe-sued', 'Südharfe'], ['waechter', 'Sturmwächter'], ['kronenplatz', 'Krone']];

function render() {
  const state = host.sim.readState();
  const rec = state.records.story[chapter.id];
  const step = chapter.steps.find(({ id }) => id === rec.step);
  $('step').textContent = step.title;
  $('step').dataset.step = step.id;
  $('text').textContent = step.text.both;
  $('roles').textContent = 'Gastgeberin: Figur ' + hostSlot + ' · Gast: Figur ' + (3 - hostSlot) + (synced ? ' · beide Stände gleich' : ' · Stände weichen ab');
  $('roles').dataset.synced = String(synced);
  $('actors').replaceChildren();
  const payload = { chapterId: chapter.id, stepId: step.id };
  for (const actor of bySlot(state)) {
    const row = document.createElement('section');
    const slot = actor.slot;
    row.dataset.slot = slot;
    row.append('Figur ' + slot + ' ');
    for (const [id, label] of PLACES) button(row, 'goto-' + id, 'Zu: ' + label, () => stand(slot, id));
    button(row, 'use', 'Benutzen am Korb', () => use(slot));
    if (step.agree === 'start' || step.agree === 'step') button(row, 'agree', 'Zustimmen', () => submit(slot, 'story.agree', { ...payload, purpose: step.agree }));
    if (step.agree === 'together') {
      button(row, 'mark', 'Nordharfe spielen', () => submit(slot, 'story.agree', { ...payload, purpose: 'together', station: 'mark' }));
      button(row, 'partnerMark', 'Südharfe spielen', () => submit(slot, 'story.agree', { ...payload, purpose: 'together', station: 'partnerMark' }));
    }
    if (step.encounter) {
      if (state.records.storySettings.main.peaceful) {
        for (const choice of step.encounter.choices) button(row, choice, choice, () => submit(slot, 'story.agree', { ...payload, purpose: 'riddle', choice }));
      } else {
        button(row, 'strike', 'Knoten lösen', () => submit(slot, 'story.strike', { ...payload, weapon: null }));
      }
    }
    if (step.when?.op === 'threadAtMark') button(row, 'thread', 'Faden zum Herz', () => submit(slot, 'thread.hold', { target: heartTarget() }));
    $('actors').append(row);
  }
}

function restart() {
  hostSlot = 1;
  viewName = null;
  $('result').textContent = '';
  setup(sceneState(file, $('mode').value === 'peaceful'));
}
$('restart').onclick = restart;
$('swap').onclick = () => {
  const before = host.sim.readState();
  hostSlot = 3 - hostSlot;
  setup(read(save(before)));
  $('result').textContent = 'Rollen getauscht, Stand neu geladen.';
};

function poseOf(name) {
  const { from, to } = VIEWS[name];
  const d = to.map((v, i) => v - from[i]);
  return { pos: [from[0], from[1] - 1.62, from[2]], yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) };
}

function frame(now) {
  const state = host.sim.readState();
  const rec = state.records.story[chapter.id];
  const actors = bySlot(state);
  const own = actors[hostSlot - 1];
  stage.look(viewName ? poseOf(viewName) : { pos: own.pos, yaw: own.yaw, pitch: own.pitch });
  const step = chapter.steps.find(({ id }) => id === rec.step);
  const marks = [step.mark, step.partnerMark].filter(Boolean).map(({ anchorId }) => ({
    kind: 'goal', pos: stations[anchorId].map((n, i) => n + (i === 1 ? 1.2 : 0.5)),
  }));
  stage.draw({ actors: actors.map((actor) => ({ ...actor, look: state.records.look?.[actor.id] })), marks, time: now / 1000 });
  requestAnimationFrame(frame);
}

restart();
window.fin = {
  state: () => host.sim.readState(),
  guest: () => guest.sim.readState(),
  synced: () => synced,
  hostSlot: () => hostSlot,
  lastUse: () => lastUse,
  stats: () => stage.stats(),
  block: (pos) => host.world.getBlock(...pos),
  view: (name) => { viewName = name; },
  stations,
  leaf: stations.herz.map((v, i) => v + CROWN_LEAVES[0][i]),
};
requestAnimationFrame(frame);
