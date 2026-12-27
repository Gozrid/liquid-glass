// 7q-hilfen.mjs — Hilfen des Abnahmetors 7Q (browser/7q.mjs): eigener Server, Profile, Verbindung, Sichern, Wege, Uhr, Hand.
//
// Wie 3i-update.mjs und 0e-offline.mjs startet das Tor seinen eigenen, kurzlebigen Server auf einem freien Port und beendet
// ihn für den Offline-Start. Darum muss GLIMMER_URL gesetzt sein, bevor lib.mjs geladen wird: 7q.mjs lädt diese Datei erst
// danach (dynamischer Import).
//
// Gehen: go() nimmt den Weg aus 6i-hilfen (stride: Stufen hinauf mit Sprung, bis drei hinab) und, falls es dort keinen gibt,
// den ebenen Weg aus 5i (Breitensuche auf einer Höhe). Den Blick richtet die Prüfung über debug.look aus wie 4i, 5i und 6i.

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { BASE, ROOT, sleep } from '../lib.mjs';
import { WIN, connect, dbg, frames, handFree, sameLive, ses, stateIs, until, walkTo, way } from './1i-licht-mess.mjs';
import { face, openSaved, panel } from './2i-hof-hilfen.mjs';
import { closeJournal, command, confirmed, journal, node, openJournal, stride, wait } from './6i-hilfen.mjs';

// ---------- Server ----------
export const answers = () => fetch(`${BASE}/os.html`, { cache: 'no-store' }).then((res) => res.ok, () => false);
let server = null;
/** Startet python3 -m http.server auf dem Port von BASE für die Arbeitskopie. Wirft, wenn dort schon ein Server antwortet. */
export async function serve() {
  if (await answers()) throw new Error(`Unter ${BASE} antwortet schon ein Server. 7Q braucht einen freien Port (GLIMMER_7Q_PORT).`);
  const port = new URL(BASE).port;
  server = spawn('python3', ['-m', 'http.server', port, '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 80 && !(await answers()) && server.exitCode === null; i++) await sleep(100);
  if (!(await answers())) throw new Error('Prüfserver startet nicht');
}
export async function stopServer() {
  if (!server || server.exitCode !== null || server.signalCode) return;
  await new Promise((done) => { server.once('exit', done); server.kill('SIGTERM'); });
  server = null;
}
process.on('exit', () => { try { server?.kill('SIGKILL'); } catch { /* schon beendet */ } });

// ---------- Allgemein ----------
export const center = ([x, y, z]) => [x + 0.5, y, z + 0.5];
export const both = (pair, fn) => Promise.all(pair.map(fn));
export const records = (p) => dbg(p, (d) => d.sim.readState().records);
export const actorOf = (p) => dbg(p, (d) => d.actorId);
export const inventoryOf = (p, actorId) => dbg(p, (d, id) => d.sim.readState().records.inventory?.[id]?.items ?? {}, actorId);
export const musicOf = (p) => dbg(p, (d) => d.audio().music.scene?.place ?? null);
export const role = (p) => dbg(p, (d) => d.role);

export async function anchorCell(p, placeId, anchorId) {
  const at = await dbg(p, (d, [placeId, anchorId]) => d.world.anchors().find((a) => a.placeId === placeId && a.id === anchorId)?.pos ?? null,
    [placeId, anchorId]);
  if (!at) throw new Error(`Weltanker ${placeId}/${anchorId} fehlt`);
  return at;
}
export async function step(pair, id, key, timeout = 40000) {
  for (const p of pair) {
    const ok = await wait(p, (d, [id, key]) => d.sim.readState().records.story?.[id]?.step === key, [id, key], timeout);
    if (!ok) throw new Error(`${id} erwartet ${key}, ist ${JSON.stringify((await records(p))?.story?.[id])}`);
  }
}
export async function blocksAre(pair, cells, wanted, what) {
  for (const p of pair) {
    const ok = await wait(p, (d, [cells, id]) => cells.every((c) => d.block(...c) === id), [cells, wanted], 30000);
    if (!ok) throw new Error(`${what}: ${wanted} fehlt auf ${await role(p)}`);
  }
}

// ---------- Wege ----------
/** Ebener Weg wie in 5i: Breitensuche auf der Höhe des Ziels, W-Taste. */
async function flat(p, target) {
  const route = await dbg(p, (d, [tx, y, tz]) => {
    const start = [Math.floor(d.me().pos[0]), Math.floor(d.me().pos[2])];
    const end = [Math.floor(tx), Math.floor(tz)];
    const queue = [start];
    const byCell = new Map([[start.join(), null]]);
    const passable = (x, z) => d.world.inBounds(x, y, z) && Math.hypot(x - tx, z - tz) < 90
      && d.blocks.list[d.world.getIndex(x, y - 1, z)]?.solid && d.block(x, y, z) === 'block.air' && d.block(x, y + 1, z) === 'block.air';
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      if (current.join() === end.join()) break;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = [current[0] + dx, current[1] + dz];
        if (byCell.has(next.join()) || !passable(...next)) continue;
        byCell.set(next.join(), current);
        queue.push(next);
      }
    }
    if (!byCell.has(end.join())) return null;
    const cells = [];
    for (let current = end; current; current = byCell.get(current.join())) cells.unshift(current);
    const turns = [];
    let prior;
    for (let i = 1; i < cells.length; i++) {
      const diff = cells[i].map((n, axis) => n - cells[i - 1][axis]).join();
      if (prior && prior !== diff) turns.push([cells[i - 1][0] + 0.5, y, cells[i - 1][1] + 0.5]);
      prior = diff;
    }
    return [...turns, [tx, y, tz]];
  }, target);
  if (!route) throw new Error(`kein Weg nach ${target}`);
  const guest = await dbg(p, (d) => d.role === 'guest');
  for (const point of route) {
    const moved = await walkTo(p, point, { guest, tol: 0.3, timeout: 30000 });
    if (!moved.ok) throw new Error(`Weg zu ${point} endet bei ${moved.pos}`);
  }
}
/** Geht zum Fußpunkt target (x, y, z). near: Zielkreis. → Wegbeleg */
export async function go(p, target, { near = 0, log = null } = {}) {
  try {
    return await stride(p, target, { near, log });
  } catch (first) {
    try {
      await flat(p, target);
      const pos = await dbg(p, (d) => d.me().pos);
      const out = { goal: target, pos, flat: true };
      log?.push(out);
      return out;
    } catch (second) {
      throw new Error(`${first.message} · eben: ${second.message}`);
    }
  }
}
/** Freie Standzelle (fester Boden, zwei Luftzellen) nahe einer Zelle, die nächsten zuerst. */
export const standNear = (p, cell, { min = 1, max = 4 } = {}) => dbg(p, (d, [c, min, max]) => {
  const solid = (x, y, z) => !!d.blocks.list[d.world.getIndex(x, y, z)]?.solid;
  const open = (x, y, z) => d.block(x, y, z) !== 'block.water' && !solid(x, y, z);
  const spots = [];
  for (let dx = -max; dx <= max; dx++) for (let dz = -max; dz <= max; dz++) {
    const r = Math.hypot(dx, dz);
    if (r < min || r > max) continue;
    for (const dy of [0, 1, -1, 2, -2]) {
      const x = c[0] + dx, y = c[1] + dy, z = c[2] + dz;
      if (solid(x, y - 1, z) && open(x, y, z) && open(x, y + 1, z)) { spots.push({ pos: [x + 0.5, y, z + 0.5], r: r + Math.abs(dy) * 0.5 }); break; }
    }
  }
  return spots.sort((a, b) => a.r - b.r).map((s) => s.pos);
}, [cell, min, max]);

// ---------- Profile, Verbindung, Sichern ----------
/** Zählt, wie oft der Abspann sichtbar wird (wie watchCredits in 6i-hilfen). Anders als dort hängt der Beobachter neu an,
 *  wenn das App-Fenster geschlossen und neu geöffnet wurde (Unterbrechungen im Spiegelsee und im Dämmermoor). */
export const watchCredits = (p) => p.page.evaluate((w) => {
  window.__glim6iCredits = [];
  const root = document.querySelector(w);
  if (!root || window.__glim7qCreditsRoot === root) return;
  window.__glim7qCreditsRoot = root;
  new MutationObserver((list) => {
    for (const m of list) {
      const el = m.target;
      if (el.classList?.contains('glim-credits') && !el.hidden && m.oldValue !== null) window.__glim6iCredits.push(el.dataset.agree);
    }
  }).observe(root, { subtree: true, attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
}, WIN);
export async function pair(host, guest, log = null) {
  await guest.page.locator(way('join')).click();
  const result = await connect(host, guest);
  if (!result.ok) throw new Error('Store-Profile spielen nicht gemeinsam');
  log?.push(result.ms);
  await watchCredits(host);
  await watchCredits(guest);
  return result;
}
export async function synchronized(a, b, log = null) {
  const result = await sameLive(a, b, 30000);
  if (!result) throw new Error('Welt-ID, Revision und Hash stimmen nicht überein');
  log?.push(result);
  return result;
}
/** Gemeinsam sichern über das Spielmenü der Gastgeberin. → gemeinsamer Kopf */
export async function save(host, guest, log = null) {
  await handFree(host);
  const button = host.page.locator(panel('save'));
  // Kommt gerade die Karte am Kapitelende (Korrekturen G7), schließt Escape nur sie: dann noch einmal
  for (let i = 0; i < 3 && !await button.isVisible(); i++) {
    const card = await dbg(host, (d) => d.hud.chapterOpen());
    await host.page.keyboard.press('Escape');
    await button.waitFor({ timeout: 1500 }).catch(() => console.log(`     Escape öffnet kein Menü, davor offene Karte: ${card}`));
  }
  await button.click();
  await host.page.waitForFunction(() => document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.net?.saved === 'both', null,
    { timeout: 30000 });
  return synchronized(host, guest, log);
}
export async function leave(p) {
  const menu = p.page.locator(panel('menu'));
  for (let attempt = 0; attempt < 4 && !await menu.isVisible(); attempt++) {
    if (await stateIs(p, 'playing', 300)) await p.page.keyboard.press('Escape');
    await menu.waitFor({ timeout: 800 }).catch(() => {});
  }
  await menu.click();
  if (!await stateIs(p, 'menu')) throw new Error('Startmenü fehlt');
  await ses(p, (s) => s.settled?.());
}
/** Kopf einer Welt in der Weltbibliothek dieses Profils. → { rev, hash, confirmed } oder null */
export const shelved = (p, worldId) => ses(p, async (s, id) => {
  const w = (await (await s.library()).list()).find((e) => e.worldId === id);
  return w?.head ? { rev: w.head.rev, hash: w.head.hash, confirmed: w.confirmed ? { rev: w.confirmed.rev, hash: w.confirmed.hash } : null } : null;
}, worldId);
/** Weltdatei über „Datei“ im Startmenü laden (Eingabe der Spielerin). */
export async function importWorld(p, file, text) {
  await node(p, '[data-field="world-file"]').setInputFiles({ name: file, mimeType: 'application/json', buffer: Buffer.from(text) });
}
export { openSaved };
/** Bestätigter Stand der Gastgeberin als Weltdatei (wie 4i und 5i). → { text, state, hash } */
export const exportState = (p) => ses(p, async (s) => {
  const state = await s.net.store.exportState();
  const { encodeWorld } = await import(new URL('assets/js/os/store/apps/glimmer/save/codec.js', document.baseURI).href);
  return { text: encodeWorld(state), rev: state.rev, worldId: state.worldId, hash: await s.net.store.hash(state) };
});
/**
 * Prüfhilfe „Material geben“: Beide stehen im Startmenü. Die Weltbibliothek jedes Profils ersetzt die Welt durch dieselbe
 * Datei (importWorld mit replace, Figurenbindung bleibt). → Kopf der neuen Datei je Profil
 */
export const replaceWorld = (p, text) => ses(p, async (s, text) => {
  const lib = await s.library();
  const info = await lib.importWorld(text, { replace: true });
  const w = (await lib.list()).find((e) => e.worldId === info.worldId);
  return { worldId: info.worldId, rev: w?.head?.rev, hash: w?.head?.hash };
}, text);
export const exportShelf = (p, worldId) => ses(p, async (s, id) => (await s.library()).exportWorld(id), worldId);

// ---------- Uhr, Morgen ----------
export async function dismiss(p) {
  const box = node(p, '[data-glim-summary] [data-act="close"]');
  if (await box.isVisible().catch(() => false)) await box.click({ timeout: 5000 }).catch(() => {});
}
/** Prüfhilfe: Uhr der Gastgeberin vorstellen (Tageslänge der Welt), beide Geräte kennen die Zeit, Morgenkarten schließen. */
export async function clockTo(pair, host, dayNo, hour, minute = 0) {
  await dbg(host, async (d, [dd, hh, mm]) => {
    const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href);
    const next = clockFor(dayLengthOf(d.records())).tickAt(dd, hh, mm);
    if (d.tick() < next) d.setClock(next);
  }, [dayNo, hour, minute]);
  for (const p of pair) {
    if (!await until(p, (d, [dd, hh]) => d.time().day === dd && d.time().hour >= hh, [dayNo, hour], 15000)) {
      throw new Error(`Tag ${dayNo} ${hour} Uhr fehlt: ${JSON.stringify(await dbg(p, (d) => d.time()))}`);
    }
  }
  await sleep(500);
  for (const p of pair) {
    const card = node(p, '[data-glim-summary] [data-act="close"]');
    if (await card.waitFor({ timeout: 2500 }).then(() => true, () => false)) await card.click().catch(() => {});
  }
}

// ---------- Hand, Herstellen ----------
/** Legt einen Gegenstand auf Platz 9 der Leiste und wählt ihn (Inventar wie eine Spielerin, wie 7a). */
export async function hold(p, item) {
  const bar = await dbg(p, (d) => d.bar());
  if (!bar.includes(item)) {
    await p.page.keyboard.press('KeyE');
    const inv = `${WIN} [data-view="inventory"][data-open="true"] `;
    await p.page.locator(inv + `[data-act="item"][data-item="${item}"]`).click({ timeout: 8000 });
    await p.page.locator(inv + '[data-act="slot"][data-slot="8"]').click({ timeout: 8000 });
    await p.page.locator(inv + '[data-act="done"]').click({ timeout: 8000 });
    await p.page.keyboard.press('Digit9');
  } else await p.page.keyboard.press('Digit' + (bar.indexOf(item) + 1));
  if (!await until(p, (d, id) => d.held()[d.actorId] === id, item, 8000)) throw new Error(`${item} nicht in der Hand`);
}
export const canvas = (p) => node(p, '.glim-play canvas[aria-label="Spielwelt"]');
/** „Benutzen“ (Q) auf eine Zelle oder das, was im Blick ist; verlangt die Art. → Ergebnis */
export async function useOn(p, cell, kind) {
  if (cell) await face(p, [cell[0] + 0.5, cell[1] + 0.9, cell[2] + 0.5]);
  const target = await until(p, (d, [k, c]) => { const u = d.use(); return u?.kind === k && (!c || !u.payload?.pos || u.payload.pos.join() === c.join()) ? u : null; },
    [kind, cell], 4000);
  if (!target) throw new Error(`Benutzen ${kind} ${cell ?? ''}: im Blick ${JSON.stringify(await dbg(p, (d) => ({ use: d.use(), hit: d.target()?.hit, held: d.held()[d.actorId] })))}`);
  return confirmed(p, () => p.page.keyboard.press('KeyQ'));
}
/** Herstellen von Hand: Blick in den Himmel, C öffnet die Tafel, Rezept wählen, herstellen. */
export async function craftByHand(p, recipe) {
  const [x0, , z0] = await dbg(p, (d) => d.me().pos);
  await face(p, [x0, 60, z0 + 0.3]);
  await frames(p, 2);
  await p.page.keyboard.press('KeyC');
  if (!await until(p, (d) => d.panel()?.kind === 'craft')) throw new Error('Herstellen von Hand öffnet sich nicht');
  await craftAt(p, recipe);
  await p.page.keyboard.press('Escape');
  await until(p, (d) => !d.panel());
}
const craftBoard = `${WIN} [data-view="craft"][data-open="true"]`;
export async function craftAt(p, recipe) {
  const pick = p.page.locator(`${craftBoard} [data-act="recipe"][data-recipe="${recipe}"]`);
  if (!await pick.isVisible().catch(() => false)) {
    const all = p.page.locator(`${craftBoard} [data-act="group"][data-group="all"]`);
    if (await all.isVisible().catch(() => false)) await all.click();
  }
  await pick.click({ timeout: 8000 });
  return confirmed(p, () => p.page.locator(`${craftBoard} [data-act="make"]`).click({ timeout: 8000 }));
}

// ---------- Figuren-Editor (wie 7a) ----------
const AV = `${WIN} [data-view="avatar"]`;
export async function dress(p, { name = null, pick = {} } = {}) {
  // Kommt gerade die Karte am Kapitelende (Korrekturen G7), schließt Escape nur sie: dann noch einmal
  const menu = p.page.locator(`${WIN} .glim-panel [data-act="avatar"]`);
  for (let i = 0; i < 3 && !await menu.isVisible(); i++) {
    await p.page.waitForSelector(`${WIN} [data-view="chapter"]`, { state: 'detached', timeout: 5000 });
    await p.page.keyboard.press('Escape');
    await menu.waitFor({ timeout: 2500 }).catch(() => {});
  }
  await p.page.waitForSelector(`${WIN} .glim-panel [data-act="avatar"]`, { timeout: 5000 });
  await p.page.click(`${WIN} .glim-panel [data-act="avatar"]`);
  await p.page.waitForSelector(AV, { timeout: 5000 });
  if (name !== null) await p.page.fill(`${AV} input[data-field="name"]`, name);
  for (const [field, value] of Object.entries(pick)) await p.page.click(`${AV} [data-field="${field}"] [data-value="${value}"]`);
  const result = await confirmed(p, () => p.page.click(`${AV} [data-act="save"]`));
  await p.page.waitForSelector(AV, { state: 'detached', timeout: 5000 });
  return result;
}

// ---------- Tagebuch ----------
export async function journalText(p, tab) {
  await openJournal(p, tab);
  const text = await node(p, journal).innerText();
  return text;
}
export { closeJournal, command, journal, node, openJournal };

// ---------- Dateien ----------
export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}
