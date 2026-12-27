import { WIN, dbg, frames, until, walkTo, sameLive, stateIs } from './1i-licht-mess.mjs';
import { answerFigure } from '../lib.mjs';

export const panel = (act) => WIN + ' .glim-panel [data-act="' + act + '"]';
export const click = (p, sel) => p.page.locator(WIN + ' ' + sel).click({ timeout: 8000 });
export const face = (p, pos) => dbg(p, (d, point) => {
  const feet = d.me().pos;
  const dx = point[0] - feet[0], dy = point[1] - feet[1] - 1.62, dz = point[2] - feet[2];
  d.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
}, pos);
export const aim = (p, cell) => face(p, [cell[0] + 0.5, cell[1] + 0.9, cell[2] + 0.5]);
export async function go(p, ...waypoints) {
  for (const [x, z, tol = 0.35] of waypoints) {
    const r = await walkTo(p, [x, 20, z], { tol, timeout: 14000, guest: await dbg(p, (d) => d.role === 'guest') });
    if (!r.ok) throw new Error('Weg zu ' + [x, z] + ' endet bei ' + r.pos);
  }
}
export async function slot(p, item) {
  const bar = await dbg(p, (d) => d.bar());
  if (!bar.includes(item)) {
    await p.page.keyboard.press('KeyE');
    const inv = '[data-view="inventory"][data-open="true"] ';
    await click(p, inv + '[data-act="item"][data-item="' + item + '"]');
    await click(p, inv + '[data-act="slot"][data-slot="8"]');
    await click(p, inv + '[data-act="done"]');
    await p.page.keyboard.press('Digit9');
  } else await p.page.keyboard.press('Digit' + (bar.indexOf(item) + 1));
  await frames(p, 2);
}
export const rev = (p) => dbg(p, (d) => d.rev());
export const records = (p) => dbg(p, (d) => d.sim.readState().records);
export const audio = (p, name) => dbg(p, (d, n) => d.audio().sounds.played[n] || 0, name);
export const items = (p, id) => dbg(p, (d, key) => d.items()[key] || 0, id);
export const hud = (p, code) => p.page.evaluate((key) => {
  const e = document.querySelector('.win[data-app="glimmer"] [data-glim-' + key + ']');
  return e && !e.hidden ? { text: e.textContent.trim(), ...e.dataset } : null;
}, code);
export async function invoke(p, cell, kind) {
  if (cell) await aim(p, cell);
  const target = await until(p, (d, [kind, cell]) => {
    const u = d.use();
    return (u?.kind === kind || u?.panel === kind) && (!cell || (u.payload?.pos || u.pos)?.join() === cell.join()) ? u : null;
  }, [kind, cell], 2400);
  if (!target) throw new Error('Ziel ' + kind + ' ' + cell + ': ' + JSON.stringify(await dbg(p, (d) => ({ use: d.use(), hit: d.target(), pos: d.me().pos }))));
  const hint = (await hud(p, 'hint'))?.text;
  const before = await dbg(p, (d) => d.lastResult()?.actionId);
  await p.page.keyboard.press('KeyQ');
  if (target.panel) {
    const opened = await until(p, (d, kind) => d.panel()?.kind === kind, kind);
    if (!opened) throw new Error('Tafel öffnet nicht: ' + kind);
    return { hint };
  }
  const result = await until(p, (d, id) => {
    const r = d.lastResult();
    return r && r.actionId !== id ? r : null;
  }, before);
  if (!result) throw new Error('Keine Antwort auf Q bei ' + kind);
  return { ...result, hint };
}
export async function change(p, action) {
  const before = await rev(p);
  await action();
  const after = await until(p, (d, r) => d.rev() > r && d.rev(), before);
  if (!after) throw new Error('Aktion ohne Revision nach ' + before);
  return after - before;
}
export async function toMenu(p) {
  if (await stateIs(p, 'playing', 300)) await p.page.keyboard.press('Escape');
  await p.page.locator(panel('menu')).click({ timeout: 9000 });
  if (!await stateIs(p, 'menu')) throw new Error('Startmenü fehlt');
}
/** Welt aus der Liste öffnen. Kommt sie aus einer Datei, spielt dieses Gerät die erste Figur. */
export async function openSaved(p, id) {
  await click(p, '.glim-world[data-world="' + id + '"] [data-act="open-world"]');
  await answerFigure(p.page);
}
export async function shared(a, b) {
  return sameLive(a, b, 12000);
}
export const board = (view, act, attr = '') => '[data-view="' + view + '"][data-open="true"] [data-act="' + act + '"]' + attr;
export const tab = (p, name) => click(p, board('crate', 'tab', '[data-tab="' + name + '"]'));
export async function select(p, view, area, item) {
  await click(p, area === 'recipe' ? board(view, 'recipe', '[data-recipe="' + item + '"]') :
    board(view, 'item', '[data-area="' + area + '"][data-item="' + item + '"]'));
}
