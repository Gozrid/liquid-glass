import { blocks, cellOf, chapter, createLakeScene, prepareSample, SAMPLE } from '../../fixtures/5see.mjs';
import { guardian } from './waechter-seite.mjs';

const $ = (id) => document.getElementById(id);
const canvas = $('map');
const ctx = canvas.getContext('2d');
const size = 18;
const origin = [-12, 16];
const colors = {
  'block.grass': '#4c6645', 'block.gravel': '#c6b59b', 'block.plank': '#ba9366',
  'block.cobble': '#818e92', 'block.fence': '#74472f', 'block.water': '#37798b',
  'block.air': '#245b74', 'block.brick': '#743d50', 'block.roof': '#a64c4b',
};
const response = await fetch(SAMPLE);
if (!response.ok) throw new Error('0.8-Musterwelt fehlt');
let scene = createLakeScene(prepareSample(await response.text()));

guardian({ chapters: [{ ...chapter, requires: null }], anchor: (placeId, id) => scene.point(id), blocks, world: () => scene.world, state: () => scene.state(),
  edit(state) { scene = createLakeScene(state); render(); }, strike: (slot) => act(slot, 'strike', { weapon: null }) });

function draw() {
  for (let z = 16; z < 45; z++) {
    for (let x = -12; x < 13; x++) {
      const blocks = [20, 19, 18, 17].map((y) => scene.world.getBlock(x, y, z));
      const block = blocks.find((id) => id !== 'block.air') ?? 'block.air';
      ctx.fillStyle = colors[block] ?? '#88846a';
      ctx.fillRect((x - origin[0]) * size, (z - origin[1]) * size, size - 1, size - 1);
    }
  }
  function dot([x, , z], text, color) {
    ctx.fillStyle = color;
    ctx.fillRect((x - origin[0]) * size + 1, (z - origin[1]) * size + 1, size - 2, size - 2);
    ctx.font = 'bold 12px system-ui';
    ctx.fillStyle = '#091a24';
    ctx.textAlign = 'center';
    ctx.fillText(text, (x - origin[0] + .5) * size, (z - origin[1] + .75) * size);
  }
  const view = scene.view();
  if (view?.mark) dot(view.mark, view.partnerMark ? 'W' : 'Z', '#c4e6f4');
  if (view?.partnerMark) dot(view.partnerMark, 'O', '#c4e6f4');
  for (const actor of scene.actors()) dot(cellOf(actor.pos), actor.slot, actor.slot === 1 ? '#efc958' : '#f6e8aa');
}

function act(slot, kind, payload) {
  const { result } = scene.act(slot, kind, payload);
  $('result').textContent = result.accepted ? `Figur ${slot} hat bestätigt.` : `Figur ${slot}: ${result.reason}`;
  render();
  return result.accepted;
}

function button(panel, id, label, action) {
  const el = document.createElement('button');
  el.dataset.action = id;
  el.textContent = label;
  el.addEventListener('click', action);
  panel.append(el);
}

function render() {
  const view = scene.view();
  $('step').textContent = view?.title ?? 'Wasserform erworben';
  $('step').dataset.step = view?.id ?? 'frei';
  $('text').textContent = view?.text ?? 'Der Steg ist offen. Die Wasserform steht beiden Figuren zur Verfügung.';
  $('peaceful').checked = scene.state().records.storySettings?.main?.peaceful === true;
  $('actions').replaceChildren();
  for (const { slot } of scene.actors()) {
    if (!view) break;
    const panel = document.createElement('fieldset');
    panel.dataset.slot = slot;
    const legend = document.createElement('legend');
    legend.textContent = `Figur ${slot}`;
    panel.append(legend);
    $('actions').append(panel);
    if (view.agree === 'encounter') {
      if (view.peaceful) {
        for (const [choice, label] of view.encounter.choices.map((c) => [c, view.encounter.labels[c]])) {
          button(panel, choice, label, () => act(slot, 'agree', { purpose: 'riddle', choice }));
        }
      } else {
        legend.textContent += ` · Runde ${view.encounter.round}/${view.encounter.requiredHits}`;
        button(panel, 'strike', 'Wächter treffen', () => act(slot, 'strike', { weapon: null }));
      }
    } else if (view.agree === 'stations') {
      for (const [station, label] of [['mark', 'Westhebel bedienen'], ['partnerMark', 'Osthebel bedienen']]) {
        button(panel, station, label, () => act(slot, 'agree', { purpose: 'stations', station }));
      }
    } else if (view.agree) {
      button(panel, view.agree, view.agree === 'start' ? 'Oles Nachricht lesen' : 'Gabe annehmen',
        () => act(slot, 'agree', { purpose: view.agree }));
    }
  }
  draw();
}

canvas.addEventListener('click', (event) => {
  const slot = Number($('slot').value);
  const [x0, , z0] = cellOf(scene.actors()[slot - 1].pos);
  const rect = canvas.getBoundingClientRect();
  const x = origin[0] + Math.floor((event.clientX - rect.left) / rect.width * canvas.width / size);
  const z = origin[1] + Math.floor((event.clientY - rect.top) / rect.height * canvas.height / size);
  if (x !== x0 && z !== z0) {
    $('result').textContent = 'Wählt ein Feld in derselben Reihe oder Spalte.';
    return;
  }
  const pos = scene.walk(slot, [x, 20, z], 110);
  $('result').textContent = `Figur ${slot} steht bei ${pos[0]}, ${pos[2]}.`;
  render();
});
$('peaceful').addEventListener('change', () => act(1, 'peaceful', { enabled: $('peaceful').checked }));
$('resume').addEventListener('click', () => {
  scene = scene.reopen();
  $('result').textContent = 'Bestätigter Spielstand wurde neu geladen.';
  render();
});
render();
