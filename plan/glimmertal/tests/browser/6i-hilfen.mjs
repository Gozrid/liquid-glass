// 6i-hilfen.mjs — Hilfen des Store-Prüftors 6I (browser/6i.mjs): Wege über Stufen mit echten Tasten, Tagebuch, Benutzen.
//
// Wege: route() sucht in der Seite über die echten Weltzellen einen Weg für die eigene Figur. Begehbar ist eine Zelle mit
// festem Block darunter und zwei freien Zellen (kein fester Block, kein Wasser). Eine Zelle hinauf geht mit einem Sprung,
// hinab bis drei Zellen. Gerade Abschnitte auf gleicher Höhe werden zu einem Wegpunkt zusammengefasst, solange die Linie
// samt Körperbreite über begehbare Zellen führt. stride() geht die Wegpunkte mit der W-Taste ab (walkTo aus 1i-licht-mess),
// vor einer Stufe hinauf springt die Figur mit der Leertaste. Den Blick richtet die Prüfung über debug.look aus wie 5i.

import { sleep } from '../lib.mjs';
import { WIN, dbg, until, walkTo } from './1i-licht-mess.mjs';

/** Wie until aus 1i-licht-mess, mit einer Frist, die unter der Last anderer Läufe reicht. */
export const wait = (p, fn, arg, timeout = 30000) => until(p, fn, arg, timeout);

/** Weg der eigenen Figur zu goal (Fußpunkt). near > 0: jede begehbare Zelle höchstens near waagrecht entfernt, Höhe ± 1. */
export function route(p, goal, { near = 0, limit = 250000 } = {}) {
  return dbg(p, (d, [goal, near, limit]) => {
    const { list, index } = d.blocks;
    const solid = (x, y, z) => d.world.inBounds(x, y, z) && !!list[index[d.block(x, y, z)]]?.solid;
    const open = (x, y, z) => {
      if (!d.world.inBounds(x, y, z)) return false;
      const id = d.block(x, y, z);
      return id !== 'block.water' && !list[index[id]]?.solid;
    };
    const stand = (x, y, z) => solid(x, y - 1, z) && open(x, y, z) && open(x, y + 1, z);
    const me = d.me().pos;
    const fx = Math.floor(me[0]);
    const fz = Math.floor(me[2]);
    const fy = [Math.round(me[1]), Math.floor(me[1]), Math.round(me[1]) + 1, Math.round(me[1]) - 1].find((y) => stand(fx, y, fz));
    if (fy === undefined) return { error: 'Figur steht auf keiner begehbaren Zelle', me };
    const start = [fx, fy, fz];
    const g = [Math.floor(goal[0]), Math.round(goal[1]), Math.floor(goal[2])];
    const arrived = (c) => (near ? Math.hypot(c[0] - g[0], c[2] - g[2]) <= near && Math.abs(c[1] - g[1]) <= 1
      : c[0] === g[0] && c[1] === g[1] && c[2] === g[2]);
    const key = (c) => c[0] + ',' + c[1] + ',' + c[2];
    const prev = new Map([[key(start), null]]);
    const queue = [start];
    let end = null;
    for (let i = 0; i < queue.length && i < limit; i++) {
      const c = queue[i];
      if (arrived(c)) { end = c; break; }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = c[0] + dx;
        const z = c[2] + dz;
        for (const dy of [0, 1, -1, -2, -3]) {
          const y = c[1] + dy;
          if (!stand(x, y, z)) continue;
          if (dy === 1 && !open(c[0], c[1] + 2, c[2])) break;
          if (dy < 0) {
            let free = true;
            for (let yy = y + 2; yy <= c[1] + 1; yy++) if (!open(x, yy, z)) free = false;
            if (!free) break;
          }
          const n = [x, y, z];
          if (!prev.has(key(n))) { prev.set(key(n), c); queue.push(n); }
          break;
        }
      }
    }
    if (!end) return { error: 'kein Weg', start, goal: g, seen: prev.size };
    const cells = [];
    for (let c = end; c; c = prev.get(key(c))) cells.unshift(c);
    const clear = (a, b) => {
      if (a[1] !== b[1]) return false;
      const ax = a[0] + 0.5, az = a[2] + 0.5, bx = b[0] + 0.5, bz = b[2] + 0.5;
      const len = Math.hypot(bx - ax, bz - az);
      if (!len) return true;
      const nx = -(bz - az) / len, nz = (bx - ax) / len;
      for (let t = 0; t <= len + 1e-9; t += 0.2) {
        for (const s of [-0.36, 0, 0.36]) {
          const x = ax + (bx - ax) * (t / len) + nx * s;
          const z = az + (bz - az) * (t / len) + nz * s;
          if (!stand(Math.floor(x), a[1], Math.floor(z))) return false;
        }
      }
      return true;
    };
    const points = [];
    for (let i = 0; i < cells.length - 1;) {
      let j = i + 1;
      if (cells[j][1] === cells[i][1]) while (j + 1 < cells.length && clear(cells[i], cells[j + 1])) j++;
      points.push({ pos: [cells[j][0] + 0.5, cells[j][1], cells[j][2] + 0.5], up: cells[j][1] > cells[i][1] });
      i = j;
    }
    return { points, cells: cells.length, start, end };
  }, [goal, near, limit]);
}

/** Sprung auf die nächste Stufe: Blick zur Stufe, W und Leertaste gemeinsam. */
async function hop(p, to, guest) {
  await dbg(p, (d, to) => { const m = d.me().pos; d.look(Math.atan2(-(to[0] - m[0]), -(to[2] - m[2])), 0); }, to);
  await p.page.keyboard.down('KeyW');
  await p.page.keyboard.down('Space');
  await sleep(guest ? 480 : 340);
  await p.page.keyboard.up('Space');
  await p.page.keyboard.up('KeyW');
  await sleep(guest ? 260 : 120);
}

/** Geht mit echten Tasten zum Ziel. → { pos, points, ms } Wirft, wenn es keinen Weg gibt oder die Figur ihn nicht schafft. */
export async function stride(p, goal, { near = 0, log = null, again = 4 } = {}) {
  const t0 = Date.now();
  await p.page.waitForFunction(() => true);          // mit Szenenlotse: erst wenn keine Szene mehr läuft, denn sie kann die Figur versetzen
  const way = await route(p, goal, { near });
  if (!way || way.error) throw new Error(`Weg nach ${goal}: ${JSON.stringify(way)}`);
  const guest = await dbg(p, (d) => d.role === 'guest');
  for (const [k, point] of way.points.entries()) {
    const last = k === way.points.length - 1;
    if (point.up) await hop(p, point.pos, guest);
    const moved = await walkTo(p, point.pos, { guest, tol: last ? 0.3 : 0.45, timeout: 40000 });
    if (moved.moved && again) return stride(p, goal, { near, log, again: again - 1 });        // von der neuen Stelle aus neu suchen
    if (!moved.ok) throw new Error(`Weg nach ${goal} endet bei ${moved.pos} (Wegpunkt ${point.pos})`);
  }
  const end = way.points.at(-1)?.pos ?? goal;
  // Über eine Mauer oder Kante hinab ist sie am Ziel noch in der Luft: erst landen lassen
  const landed = () => until(p, (d, y) => Math.abs(d.me().pos[1] - y) <= 0.05, end[1], 2000);
  // Die Figur ist 0,6 breit: 0,3 neben der Mitte steht sie noch auf dem Rand des Nachbarblocks, etwa am Korb des Ballons. Dann ganz in die Zelle
  if (!await landed()) { await walkTo(p, end, { guest, tol: 0.15, timeout: 8000 }); await landed(); }
  const pos = await dbg(p, (d) => d.me().pos);
  if (Math.abs(pos[1] - end[1]) > 0.6) throw new Error(`Weg nach ${goal}: Füße bei ${pos}, Zielhöhe ${end[1]}`);
  const out = { role: guest ? 'guest' : 'host', goal, pos, points: way.points.length, ms: Date.now() - t0 };
  log?.push(out);
  return out;
}

/** Blick auf die Mitte einer Zelle oder einen Punkt. */
export const lookAt = (p, point) => dbg(p, (d, q) => {
  const feet = d.me().pos;
  const dx = q[0] - feet[0], dy = q[1] - feet[1] - 1.62, dz = q[2] - feet[2];
  d.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
}, point);

/** Zielt auf eine Zelle und wartet, bis das gezeichnete Bild sie trifft (Aktionen lesen das Ziel des letzten Bilds). */
export async function aimCell(p, cell, point = [cell[0] + 0.5, cell[1] + 0.5, cell[2] + 0.5]) {
  await lookAt(p, point);
  const hit = await wait(p, (d, c) => d.target()?.hit?.join() === c.join(), cell, 8000);
  if (!hit) throw new Error(`Ziel ${cell} nicht im Bild: ${JSON.stringify(await dbg(p, (d) => ({ hit: d.target(), pos: d.me().pos })))}`);
}

/**
 * Sucht einen Platz neben einer Zelle, von dem aus das gezeichnete Bild sie trifft (Mauern einer Ruine verdecken je nach
 * Weltstartwert eine Seite). Probiert die Nachbarspalten im Abstand 1 bis 2, die nächsten zuerst, und je Platz die Oberseite
 * und die zugewandte Seite der Zelle. → { spot, point } Wirft, wenn kein Platz taugt.
 */
export async function approach(p, cell, { log = null } = {}) {
  const me = await dbg(p, (d) => d.me().pos);
  const spots = [];
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (dx || dz) spots.push([dx, dz]);
  spots.sort((u, v) => (Math.hypot(...u) - Math.hypot(...v))
    || (Math.hypot(cell[0] + u[0] + 0.5 - me[0], cell[2] + u[1] + 0.5 - me[2]) - Math.hypot(cell[0] + v[0] + 0.5 - me[0], cell[2] + v[1] + 0.5 - me[2])));
  const tried = [];
  for (const [dx, dz] of spots) {
    const way = await stride(p, [cell[0] + dx + 0.5, cell[1], cell[2] + dz + 0.5], { near: 0.5, log }).catch((err) => { tried.push([dx, dz, err.message]); return null; });
    if (!way) continue;
    const side = [cell[0] + 0.5 + Math.sign(dx) * 0.45, cell[1] + 0.5, cell[2] + 0.5 + Math.sign(dz) * 0.45];
    for (const point of [[cell[0] + 0.5, cell[1] + 0.95, cell[2] + 0.5], side]) {
      await lookAt(p, point);
      if (await wait(p, (d, c) => d.target()?.hit?.join() === c.join(), cell, 1500)) return { spot: [dx, dz], point };
    }
    tried.push([dx, dz, await dbg(p, (d) => d.target()?.hit ?? null)]);
  }
  throw new Error(`Kein Platz mit freiem Blick auf ${cell}: ${JSON.stringify(tried)}`);
}

/** Wartet auf das Ergebnis der eigenen Aktion, die input auslöst. → Ergebnis */
export async function confirmed(p, input, { accept = true } = {}) {
  const previous = await dbg(p, (d) => d.lastResult()?.actionId ?? -1);
  await input();
  const got = await wait(p, (d, previous) => {
    const next = d.lastResult();
    return next && next.actionId !== previous && !d.pending() ? next : null;
  }, previous, 40000);
  if (accept && !got?.accepted) {
    throw new Error(`Aktion abgelehnt: ${JSON.stringify({ got, pos: await dbg(p, (d) => d.me().pos), status: await statusText(p) })}`);
  }
  return got;
}

/** „Benutzen“ (Q) an einer Zelle mit dem erwarteten Vorschlag. → { use, result } */
export async function useAt(p, cell, kind, point) {
  await aimCell(p, cell, point);
  const use = await wait(p, (d, kind) => (d.use()?.kind === kind ? d.use() : null), kind, 8000);
  if (!use) throw new Error(`Benutzen an ${cell}: erwartet ${kind}, ist ${JSON.stringify(await dbg(p, (d) => d.use()))}`);
  const result = await confirmed(p, () => p.page.keyboard.press('KeyQ'));
  return { use, result };
}

/**
 * Beim laufenden Schritt zustimmen oder die Station bedienen: Blick zum Leuchtpunkt, dann „Benutzen“ (Q), ohne Tagebuch (Korrekturen G1).
 * station 'mark' | 'partnerMark' bei zwei Stationen. Steht jemand aus dem Dorf im Blick, dreht sich die Figur weiter. → Ergebnis
 */
export async function agreeHere(p, station = 'mark') {
  const cell = await wait(p, (d, key) => (d.step()?.agree ? d.step()[key] : null), station, 8000);
  if (!cell) throw new Error(`Kein Schritt mit Zustimmung: ${JSON.stringify(await dbg(p, (d) => d.step()))}`);
  const points = [[0.5, 0.5, 0.5], [0.5, 1.4, 0.5], [2.5, 0.5, 0.5], [-1.5, 0.5, 0.5], [0.5, 0.5, 2.5], [0.5, 0.5, -1.5]];
  for (const point of points) {
    await lookAt(p, cell.map((v, i) => v + point[i]));
    const use = await wait(p, (d, key) => { const u = d.use(); return u?.kind === 'story.agree' && (u.payload.station ?? 'mark') === key ? u : null; }, station, 1200);
    if (use) return confirmed(p, () => p.page.keyboard.press('KeyQ'));
  }
  throw new Error(`Benutzen am Leuchtpunkt ${cell}: ${JSON.stringify(await dbg(p, (d) => ({ use: d.use(), pos: d.me().pos, step: d.step()?.id })))}`);
}

/** Meldung des HUD oder ''. */
export const statusText = (p) => p.page.evaluate((w) => {
  const el = document.querySelector(`${w} .glim-hud-status`);
  return el && el.classList.contains('is-on') ? el.textContent : '';
}, WIN);

// ---------- Tagebuch ----------
export const journal = '[data-view="journal"][data-open="true"]';
export const node = (p, selector) => p.page.locator(`${WIN} ${selector}`);
export const command = (p, key) => node(p, `${journal} [data-key="${key}"]`);

export async function openJournal(p, tab = 'chapter') {
  if (!await node(p, journal).isVisible()) {
    // Kommt gerade die Karte am Kapitelende (Korrekturen G7), schluckt sie die Taste: dann noch einmal
    for (let i = 0; i < 3 && !await node(p, journal).isVisible(); i++) {
      await node(p, '[data-view="chapter"]').waitFor({ state: 'detached', timeout: 15000 });
      await p.page.keyboard.press('KeyJ');
      await node(p, journal).waitFor({ timeout: 5000 }).catch(() => {});
    }
    await node(p, journal).waitFor({ timeout: 5000 });
  }
  await command(p, `tab-${tab}`).click();
}
export async function closeJournal(p) {
  if (await node(p, journal).isVisible()) await command(p, 'close').click();
  await node(p, journal).waitFor({ state: 'hidden', timeout: 15000 });
}
/** Kapitelaktion im Tagebuch, bestätigt. */
export async function journalAction(p, key) {
  await openJournal(p, 'chapter');
  const result = await confirmed(p, () => command(p, key).click());
  await closeJournal(p);
  return result;
}
/** Gabe wählen oder ablegen: legt sie in die Hand und schließt das Tagebuch selbst (play.js onGift). */
export async function chooseGift(p, id) {
  await openJournal(p, 'chapter');
  await command(p, id).click();
  await node(p, journal).waitFor({ state: 'hidden', timeout: 15000 });
}

/** Zählt, wie oft sich der Abspann öffnet, und merkt sich, ob dabei eine Zustimmung ausstand. */
export const watchCredits = (p) => p.page.evaluate((w) => {
  window.__glim6iCredits = [];
  if (window.__glim6iObserver) return;
  window.__glim6iObserver = true;
  const root = document.querySelector(`${w}`);
  new MutationObserver((list) => {
    for (const m of list) {
      const el = m.target;
      if (el.classList?.contains('glim-credits') && !el.hidden && m.oldValue !== null) window.__glim6iCredits.push(el.dataset.agree);
    }
  }).observe(root, { subtree: true, attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
}, WIN);
export const creditsSeen = (p) => p.page.evaluate(() => window.__glim6iCredits ?? null);
