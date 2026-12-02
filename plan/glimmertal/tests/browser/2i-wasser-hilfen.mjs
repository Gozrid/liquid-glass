// Eingaben und Zustandsproben im laufenden Spielfenster.
import assert from 'node:assert/strict';
import { WIN, dbg, ses, until, frames, stateIs, walkTo } from './1i-licht-mess.mjs';

export const air = 'block.air';
export const block = (p, cell) => dbg(p, (d, c) => d.block(...c), cell);
export const press = async (p, key) => {
  await p.page.keyboard.press(key);
  await frames(p, 2);
};
export async function go(p, x, z, tol = 0.3) {
  const guest = await dbg(p, (d) => d.role === 'guest');
  const moved = await walkTo(p, [x, 20, z], { guest, tol, timeout: 12000 });
  assert(moved.ok, `Weg nach ${x},${z}: ${JSON.stringify(moved)}`);
}
export async function look(p, point) {
  const pos = await dbg(p, (d) => d.me().pos);
  const [dx, dy, dz] = point.map((v, i) => v - pos[i]);
  await dbg(p, (d, [yaw, pitch]) => d.look(yaw, pitch),
    [Math.atan2(-dx, -dz), Math.atan2(dy - 1.62, Math.hypot(dx, dz))]);
  await frames(p, 2);
  return dbg(p, (d) => d.target());
}
const top = ([x, y, z]) => [x + 0.5, y + 0.99, z + 0.5];
const sameCell = (a, b) => a?.join() === b.join();
export async function click(p, button) {
  const b = await p.page.locator(`${WIN} .glim-play canvas`).first().boundingBox();
  assert(b, 'Spielfläche fehlt');
  await p.page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button });
}
export async function dig(p, cell, onClick = () => {}) {
  const target = await look(p, top(cell));
  assert(sameCell(target?.hit, cell), `Abbauziel ${cell}: ${JSON.stringify(target)}`);
  await click(p, 'left');
  onClick();
  if (!await until(p, (d, c) => d.block(...c) === 'block.air', cell, 2000)) {
    await click(p, 'left');
    onClick();
    assert(await until(p, (d, c) => d.block(...c) === 'block.air', cell),
      `Abbau ${cell}: ${JSON.stringify(await dbg(p, (d) => d.lastResult()))}`);
  }
}
export async function plug(p, cell) {
  await press(p, 'Digit3');
  const target = await look(p, top([cell[0], cell[1] - 1, cell[2]]));
  assert(sameCell(target?.adjacent, cell) && target.canPlace, `Setzziel ${cell}: ${JSON.stringify(target)}`);
  await click(p, 'right');
  assert(await until(p, (d, c) => d.block(...c) === 'block.grass', cell),
    `Verschließen ${cell}: ${JSON.stringify(await dbg(p, (d) => d.lastResult()))}`);
}
export async function use(p, cell, kind) {
  const target = await look(p, top(cell));
  const action = await dbg(p, (d) => d.use());
  assert(sameCell(target?.hit, cell) && action?.kind === kind,
    `Benutzen ${cell}: ${JSON.stringify({ target, action })}`);
  await press(p, 'KeyQ');
}
const panel = (id) => `${WIN} .glim-panel button[data-act="${id}"]`;
export async function gameMenu(p, id) {
  const action = p.page.locator(panel(id));
  if (!await action.isVisible()) await p.page.keyboard.press('Escape');
  await action.click({ timeout: 6000 });
}
export async function end(p) {
  await gameMenu(p, 'menu');
  assert(await stateIs(p, 'menu'), 'Startmenü fehlt');
  await ses(p, (s) => s.settled());
}
export async function save(p) {
  await gameMenu(p, 'save');
  return p.page.waitForSelector(`${WIN} .glim-hud-save[data-state="both"]`,
    { timeout: 12000 }).then(() => true, () => false);
}
export const openWorld = (p, id) => p.page.click(`${WIN} .glim-world[data-world="${id}"] [data-act="open-world"]`,
  { timeout: 15000 });
