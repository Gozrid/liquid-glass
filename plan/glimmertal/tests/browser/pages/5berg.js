import { createStage } from '../../../../../assets/js/os/store/apps/glimmer/stage.js';
import * as physics from '../../../../../assets/js/os/store/apps/glimmer/world/collision.js';
import { stepActor } from '../../../../../assets/js/os/store/apps/glimmer/sim/movement.js';
import { createWorld } from '../../../../../assets/js/os/store/apps/glimmer/world/chunks.js';
import { createMountainWorld, position, gateCells } from '../../fixtures/5berg.mjs';

const { checkpoint, blocks } = await createMountainWorld();
const world = createWorld({ meta: checkpoint, places: checkpoint.places, edits: checkpoint.blockEdits, blocks });
const stage = createStage({ root: document.querySelector('#mine'), blocks, world, mode: 'first', view: 2, label: 'Tiefmine' });

const keys = new Set();
const lower = new Set(['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']);
addEventListener('keydown', (event) => {
  if (lower.has(event.key) && (event.key !== ' ' || event.target.tagName !== 'BUTTON')) {
    event.preventDefault();
    keys.add(event.key);
  }
});
addEventListener('keyup', (event) => keys.delete(event.key));
addEventListener('blur', () => keys.clear());

let actor, motion;
function placeCamera(local, yaw, pitch = 0) {
  actor = { pos: position(local), yaw, pitch };
  motion = { vel: [0, 0, 0], onGround: true };
}
const restart = () => placeCamera([1.5, 12, 6.5], -Math.PI / 2);
restart();
document.querySelector('#restart').addEventListener('click', restart);

const gate = document.querySelector('#gate');
gate.addEventListener('click', () => {
  const opening = gate.getAttribute('aria-pressed') === 'false';
  stage.dirty(world.applyChanges(gateCells.map((pos) => ({ pos, blockId: opening ? 'block.air' : 'block.log' }))));
  gate.setAttribute('aria-pressed', String(opening));
  gate.textContent = opening ? 'Gatter für die Prüfung schließen' : 'Gatter für die Prüfung öffnen';
});

const axis = (yes, no) => Number(keys.has(yes)) - Number(keys.has(no));
const output = document.querySelector('#position');
const dt = 0.05;
let previous = performance.now(), pending = 0;
function tick(now) {
  pending += Math.min(0.2, (now - previous) / 1000);
  previous = now;
  while (pending >= dt) {
    ({ actor, motion } = stepActor(world, physics, actor, motion, {
      forward: axis('w', 's'),
      right: axis('d', 'a'),
      jump: keys.has(' '),
      yaw: actor.yaw + axis('ArrowLeft', 'ArrowRight') * dt * 1.8,
      pitch: actor.pitch + axis('ArrowUp', 'ArrowDown') * dt * 1.8,
    }, dt));
    pending -= dt;
  }
  stage.frame({ pose: actor });
  output.value = actor.pos.map((v) => v.toFixed(1)).join(' / ');
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

window.mountainTest = { world, stage, placeCamera, actor: () => actor, checkpoint };
