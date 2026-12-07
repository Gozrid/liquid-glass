// 7a.mjs — Glimmertal 7A: die Pakete der Phase 7 in der echten Partie, zwei Store-Profile mit echter Verbindung.
//
// Aufruf vom Wurzelverzeichnis der Arbeitskopie, ohne Fenster und stumm, unter der gemeinsamen Sperre:
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8042 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7a.mjs [7k] [7f]
// Ohne Angabe laufen alle Szenen. Belege: berichte/7a/<Laufkennung>/ (Bilder, protokoll.txt, messwerte.json).
//
// Szene 7K (Gefahr und Kampf), Musterwelt lindhain-drei-gaben-inhalt5 mit einer Prüfhilfe: das Kapitel Altwald steht vor dem
// Import wieder am Wächterschritt (alle anderen Datensätze unverändert). Tag: „Friedlich“ aus, Werkbank von Hand, Wanderstab an
// der Werkbank, zum Wurzelwächter, ein Treffer mit „Abbauen“ (story.strike), bei „Friedlich“ kein Treffer. Nacht (Uhr der
// Gastgeberin vorgestellt, Prüfhilfe): auf der dunklen Wiese südlich des Hofs erscheint ein Schatten auf beiden Geräten, die
// Mut-Anzeige sinkt, Schläge mit dem Stab vertreiben ihn, eine Figur fällt, die andere holt sie mit dem Faden (T), eine
// weitere fällt und wacht nach der Frist zu Hause auf, „Friedlich“ lässt alle Wesen vergehen. Zu jeder Aktion genau ein Klang
// je Gerät (Zähler der Klangtore, stumm).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASE, PLAN, WHERE, assertServer, desktop, inRegistry, openProfile, runDir, sleep, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, frames, sameLive, until, walkTo, way } from './1i-licht-mess.mjs';
import { board, click, face, hud, openSaved, select } from './2i-hof-hilfen.mjs';

await assertServer();
const wanted = process.argv.slice(2).filter((a) => /^7[a-z]$/.test(a));
const scenes = new Set(wanted.length ? wanted : ['7k', '7f']);
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const run = runDir('7a', day);
const checks = tally();
const profiles = [];
const portable = (text) => String(text).replaceAll(os.homedir(), '~');
const metrics = { address: BASE, checkout: WHERE, node: process.version, platform: process.platform, scenes: [...scenes], sounds: [], steps: [] };
const node = (p, selector) => p.page.locator(`${WIN} ${selector}`);
const shot = (p, label) => p.shot(path.join(run.dir, label + '.png'));
const note = (text) => { checks.note(text); metrics.steps.push(text); };
const journal = '[data-view="journal"][data-open="true"]';
const command = (p, key) => node(p, `${journal} [data-key="${key}"]`);
const FIXTURE = path.join(PLAN, 'tests/fixtures/saves/lindhain-drei-gaben-inhalt5.glimmertal.world');

// ---------- Profile, Verbindung ----------
async function setup(name) {
  const p = await openProfile(`7a-${run.id}-${name}`, { fresh: true, width: 1280, height: 800, headless: true });
  profiles.push(p);
  p.page.setDefaultTimeout(10000);
  await desktop(p.page);
  assert.ok(await storeInstall(p.page));
  assert.equal(await inRegistry(p.page, (r) => r.info('glimmer').v), '0.95');
  metrics.chromium = p.ctx.browser().version();
  return p;
}
async function start(host, guest, text, worldId) {
  await node(host, '[data-field="world-file"]').setInputFiles({ name: 'probe.glimmertal.world', mimeType: 'application/json', buffer: Buffer.from(text) });
  await openSaved(host, worldId);
  await guest.page.locator(way('join')).click();
  const result = await connect(host, guest);
  assert.ok(result.ok, 'Store-Profile spielen gemeinsam');
  assert.equal(await dbg(host, (d) => d.role), 'host');
  assert.ok(await sameLive(host, guest, 14000), 'gleicher Stand auf beiden Geräten');
}

// ---------- Klang: genau einer je Gerät ----------
const played = (p) => dbg(p, (d) => ({ ...d.audio().sounds.played }));
/** Führt input aus und verlangt auf beiden Geräten genau einen weiteren Klang name (oder einen aus names). */
async function oneSound(pair, names, input, label) {
  const list = [].concat(names);
  const sum = (counts) => list.reduce((n, k) => n + (counts[k] || 0), 0);
  const before = await Promise.all(pair.map(played));
  const out = await input();
  const reached = await Promise.all(pair.map((p, i) => until(p, (d, [l, n]) => {
    const c = d.audio().sounds.played;
    return l.reduce((s, k) => s + (c[k] || 0), 0) > n;
  }, [list, sum(before[i])], 6000)));
  await sleep(500);
  const after = await Promise.all(pair.map(played));
  const delta = after.map((a, i) => sum(a) - sum(before[i]));
  metrics.sounds.push({ label, names: list, delta });
  checks.check(`${label}: genau ein Klang je Gerät (${list.join(' / ')})`, reached.every(Boolean) && delta.every((n) => n === 1), JSON.stringify(delta));
  return out;
}

// ---------- Aktionen ----------
async function confirmed(p, input) {
  const previous = await dbg(p, (d) => d.lastResult()?.actionId ?? -1);
  await input();
  const got = await until(p, (d, prev) => { const r = d.lastResult(); return r && r.actionId !== prev && !d.pending() ? r : null; }, previous);
  assert.ok(got?.accepted, `Aktion abgelehnt: ${JSON.stringify(got)}`);
  return got;
}
async function journalAction(p, key) {
  await p.page.keyboard.press('KeyJ');
  await node(p, journal).waitFor();
  await command(p, 'tab-chapter').click();
  await confirmed(p, () => command(p, key).click());
  await command(p, 'close').click();
  await node(p, journal).waitFor({ state: 'hidden' });
}
async function peaceful(pair, p, on) {
  await oneSound(pair, 'ui.tap', () => journalAction(p, 'peaceful'), `„Friedlich“ ${on ? 'an' : 'aus'}`);
  for (const q of pair) assert.ok(await until(q, (d, v) => d.records().storySettings?.main?.peaceful === v, on), 'Friedlich auf beiden Geräten');
}
/** Legt einen Gegenstand auf Platz 9 der Leiste und wählt ihn (Inventar wie eine Spielerin). */
async function hold(p, item) {
  const bar = await dbg(p, (d) => d.bar());
  if (!bar.includes(item)) {
    await p.page.keyboard.press('KeyE');
    const inv = '[data-view="inventory"][data-open="true"] ';
    await click(p, inv + '[data-act="item"][data-item="' + item + '"]');
    await click(p, inv + '[data-act="slot"][data-slot="8"]');
    await click(p, inv + '[data-act="done"]');
    await p.page.keyboard.press('Digit9');
  } else await p.page.keyboard.press('Digit' + (bar.indexOf(item) + 1));
  assert.ok(await until(p, (d, id) => d.held()[d.actorId] === id, item), `${item} in der Hand`);
}
async function craft(pair, p, recipe) {
  await select(p, 'craft', 'recipe', 'recipe.' + recipe);
  await oneSound(pair, 'craft.make', () => confirmed(p, () => click(p, board('craft', 'make'))), `Herstellen ${recipe}`);
}
const canvas = (p) => node(p, '.glim-play canvas');
/** Datenattribute und Text eines sichtbaren HUD-Elements oder null. */
const shown = (p, selector) => p.page.evaluate(([w, sel]) => {
  const e = document.querySelector(`${w} ${sel}`);
  return e && !e.hidden ? { ...e.dataset, text: e.textContent.trim() } : null;
}, [WIN, selector]);

// ---------- Gehen auf ebenem Boden (wie 5i) ----------
async function walk(p, target) {
  const route = await dbg(p, (d, [tx, y, tz]) => {
    const start = [Math.floor(d.me().pos[0]), Math.floor(d.me().pos[2])];
    const end = [Math.floor(tx), Math.floor(tz)];
    const queue = [start];
    const byCell = new Map([[start.join(), null]]);
    const passable = (x, z) => d.world.inBounds(x, y, z) && Math.hypot(x - tx, z - tz) < 80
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
  assert.ok(route, `Kein ebener Weg von ${await dbg(p, (d) => d.me().pos)} nach ${target}`);
  const guest = await dbg(p, (d) => d.role === 'guest');
  for (const point of route) {
    const moved = await walkTo(p, point, { guest, tol: 0.35, timeout: 24000 });
    assert.ok(moved.ok, `Weg zu ${point} endet bei ${moved.pos}`);
  }
}

// =====================================================================================================================
// 7K · Gefahr und Kampf
// =====================================================================================================================
const GUARDIAN_SPOT = [[-35.5, 20, 1.5], [-35.5, 20, 3.5]];
const MEADOW = [[-4.5, 20, 36.5], [-6.5, 20, 36.5]];
const fights = (p) => dbg(p, (d) => d.records().fight ?? {});
const downIds = (f) => Object.keys(f).filter((id) => f[id]?.down).sort();

/** Schlägt mit „Abbauen“ auf das nächste Wesen, bis ein Schlag angenommen ist. → { id, gone } oder null */
async function strikeCreature(pair, p, type = 'schatten') {
  // Wartet, bis ein Wesen dieser Art in Reichweite treibt (Schatten entstehen etwa alle 7 s je Figur und kommen näher)
  for (let attempt = 0; attempt < 240; attempt++) {
    const c = await dbg(p, (d, type) => {
      const me = d.me().pos;
      const list = (d.scene()?.props ?? []).filter((x) => x.kind === 'creature' && (!type || x.type === type))
        .map((x) => ({ id: x.id, center: [x.pos[0], x.pos[1] + (x.lift || 0) + 0.55, x.pos[2]], dist: Math.hypot(x.pos[0] - me[0], x.pos[2] - me[2]) }))
        .sort((a, b) => a.dist - b.dist);
      return list[0] ?? null;
    }, type);
    if (!c || c.dist > 2.6) { await sleep(250); continue; }
    await face(p, c.center);
    await frames(p, 2);
    if (!await until(p, (d, id) => d.sight().creature === id, c.id, 500)) continue;
    const hint = (await hud(p, 'hint'))?.text ?? '';
    const before = await Promise.all(pair.map(played));
    const prev = await dbg(p, (d) => d.lastResult()?.actionId ?? -1);
    await canvas(p).click();
    const r = await until(p, (d, id) => { const x = d.lastResult(); return x && x.actionId !== id && !d.pending() ? x : null; }, prev, 3000);
    if (!r?.accepted) { metrics.steps.push(`Schlag ${attempt}: ${r?.reason ?? 'kein Ergebnis'}`); await sleep(400); continue; }
    const counted = await Promise.all(pair.map((q, i) => until(q, (d, n) => {
      const x = d.audio().sounds.played; return (x['combat.hit'] || 0) + (x['combat.dispel'] || 0) > n;
    }, (before[i]['combat.hit'] || 0) + (before[i]['combat.dispel'] || 0), 5000)));
    await sleep(400);
    const after = await Promise.all(pair.map(played));
    const delta = after.map((a, i) => ['combat.hit', 'combat.dispel'].map((k) => (a[k] || 0) - (before[i][k] || 0)));
    const gone = !(await dbg(p, (d, id) => !!d.records().creature?.[id], c.id));
    metrics.sounds.push({ label: 'Schlag', delta, gone });
    checks.check(`Schlag mit dem Stab angenommen (${gone ? 'Schatten vergeht' : 'Treffer'}), Hinweis „${hint}“, genau ein Klang je Gerät`,
      counted.every(Boolean) && delta.every(([h, x]) => h + x === 1 && (gone ? x === 1 : h === 1)), JSON.stringify(delta));
    return { id: c.id, gone };
  }
  return null;
}

async function scene7k(A, B) {
  const pair = [A, B];
  // Tag: Friedlich aus, Werkbank und Wanderstab
  await peaceful(pair, A, false);
  const [x0, , z0] = await dbg(A, (d) => d.me().pos);
  await face(A, [x0, 40, z0 + 0.3]);                      // in den Himmel: „Benutzen“ ohne Ziel öffnet das Herstellen von Hand
  await frames(A, 2);
  await A.page.keyboard.press('KeyQ');
  assert.ok(await until(A, (d) => d.panel()?.kind === 'craft'), 'Herstellen von Hand');
  await craft(pair, A, 'workbench');
  await A.page.keyboard.press('Escape');
  await until(A, (d) => !d.panel());
  const bench = await dbg(A, (d) => {
    const [x, y, z] = d.me().pos.map(Math.floor);
    // fern vom Wasser: sonst wählt „Benutzen“ das Füllen der Kanne statt der Werkbank
    const dry = (c) => { for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) for (const h of [-1, 0]) if (d.block(c[0] + i, y + h, c[2] + k) === 'block.water' || d.waterAt(c[0] + i, y + h, c[2] + k) > 0) return false; return true; };
    const ring = [];
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) >= 2) ring.push([dx, dz]);
    ring.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    for (const [dx, dz] of ring) {
      const c = [x + dx, y, z + dz];
      if (dry(c) && d.block(...c) === 'block.air' && d.block(c[0], y + 1, c[2]) === 'block.air' && d.blocks.list[d.world.getIndex(c[0], y - 1, c[2])]?.solid) return c;
    }
    return null;
  });
  assert.ok(bench, 'freie Zelle für die Werkbank');
  await hold(A, 'block.workbench');
  await face(A, [bench[0] + 0.5, bench[1] - 0.01, bench[2] + 0.5]);
  assert.ok(await until(A, (d, c) => d.target()?.adjacent?.join() === c.join(), bench), 'Ziel für die Werkbank');
  await oneSound(pair, 'block.set', () => confirmed(A, () => canvas(A).click({ button: 'right' })), 'Werkbank gesetzt');
  await face(A, [bench[0] + 0.5, bench[1] + 0.5, bench[2] + 0.5]);
  assert.ok(await until(A, (d) => d.use()?.panel === 'craft'), 'Benutzen öffnet die Werkbank');
  await A.page.keyboard.press('KeyQ');
  assert.ok(await until(A, (d) => d.panel()?.kind === 'craft'));
  await craft(pair, A, 'weapon.staff');
  await A.page.keyboard.press('Escape');
  await until(A, (d) => !d.panel());
  await hold(A, 'item.weapon.staff');
  checks.check('Werkbank von Hand, Wanderstab an der Werkbank, Stab in der Hand', true);

  // Wurzelwächter im Altwald: Figur auf beiden Geräten, Treffer im Kampf, bei „Friedlich“ nicht
  await Promise.all(pair.map((p, i) => walk(p, GUARDIAN_SPOT[i])));
  const guards = await Promise.all(pair.map((p) => until(p, (d) => d.fight().guardians.find((g) => g.id === 'wurzelwaechter') ?? null)));
  checks.check('Wurzelwächter steht auf beiden Geräten als Figur', guards.every(Boolean) && guards[0].pos.join() === guards[1].pos.join(), JSON.stringify(guards[0]?.pos));
  const g = guards[0];
  const gCenter = [g.pos[0], g.pos[1] + 1.4, g.pos[2]];
  await face(A, gCenter);
  assert.ok(await until(A, (d) => d.sight().guardian === 'wurzelwaechter'), 'Wächter im Blick');
  const gHint = (await hud(A, 'hint'))?.text;
  await shot(A, 'waechter');
  await oneSound(pair, 'story.strike', () => confirmed(A, () => canvas(A).click()), 'Treffer am Wächter');
  const hits = await Promise.all(pair.map((p) => until(p, (d) => d.records().story?.altwald?.encounter?.hits ?? null)));
  checks.check(`Wächter mit „Abbauen“ getroffen (strikeOf → story.strike), Hinweis „${gHint}“, Treffer auf beiden Geräten`, hits.every((h) => h === 1), JSON.stringify(hits));
  await peaceful(pair, B, true);
  await face(A, gCenter);
  assert.ok(await until(A, (d) => d.sight().guardian === 'wurzelwaechter' && d.fight().guardians[0]?.peaceful === true), 'friedlicher Wächter im Blick');
  const lastBefore = await dbg(A, (d) => d.lastResult()?.actionId);
  await canvas(A).click();
  await sleep(800);
  const status = await A.page.evaluate((w) => document.querySelector(`${w} .glim-hud-status`)?.textContent ?? '', WIN);
  const hitsAfter = await dbg(A, (d) => d.records().story?.altwald?.encounter?.hits);
  checks.check('bei „Friedlich“ kein Treffer: keine Aktion, Hinweis aufs Tagebuch', await dbg(A, (d) => d.lastResult()?.actionId) === lastBefore && hitsAfter === 1,
    `Meldung „${status}“`);
  await shot(A, 'waechter-friedlich');
  await peaceful(pair, B, false);

  // Nacht auf der dunklen Wiese südlich des Hofs
  await Promise.all(pair.map((p, i) => walk(p, MEADOW[i])));
  await A.page.evaluate(async (w) => {
    const d = document.querySelector(`${w} .glim`)._glimmer.session.play.debug;
    const { tickAt } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href);
    d.setClock(tickAt(d.time().day, 21, 0));
  }, WIN);
  assert.ok(await until(B, (d) => d.time().hour >= 21, null, 8000), 'Nacht auf beiden Geräten');
  for (const p of pair) await face(p, [-5.5, 20.8, 30.5]);
  const seen = await Promise.all(pair.map((p) => until(p, (d) => { const c = d.records().creature ?? {}; return Object.keys(c).find((id) => c[id]?.kind === 'schatten') ?? null; }, null, 30000)));
  const same = seen[0] && await until(B, (d, id) => !!d.records().creature?.[id], seen[0], 4000);
  checks.check('nachts ohne Licht erscheint ein Schatten auf beiden Geräten', !!seen[0] && !!same, String(seen[0]));
  // Bild: beide Geräte schauen auf denselben Schatten
  const look = await dbg(A, (d, id) => d.scene().props.find((x) => x.id === id)?.pos ?? null, seen[0]);
  if (look) for (const p of pair) await face(p, [look[0], look[1] + 1.2, look[2]]);
  await frames(A, 4);
  await shot(A, 'nacht-gastgeberin');
  await shot(B, 'nacht-gast');

  // Mut sinkt bei einer Berührung
  const touched = await until(A, (d) => { const f = d.records().fight ?? {}; return Object.keys(f).find((id) => Number.isFinite(f[id]?.hit)) ?? null; }, null, 60000);
  assert.ok(touched, 'eine Figur wird berührt');
  const owner = (await dbg(A, (d) => d.actorId)) === touched ? A : B;
  await sleep(300);
  const courage = await shown(owner, '[data-glim-courage]');
  const touchSounds = (await Promise.all(pair.map(played))).map((c) => c['combat.touch'] || 0);
  checks.check('Mut-Anzeige reagiert auf die Berührung', !!courage && Number(courage.value) < Number(courage.max), JSON.stringify(courage));
  checks.check('Berührung klingt auf beiden Geräten', touchSounds.every((n) => n >= 1), JSON.stringify(touchSounds));
  await shot(owner, 'beruehrt');

  // Schläge mit dem Stab, bis ein Schatten vergeht
  let dispelled = false;
  for (let n = 0; n < 6 && !dispelled; n++) {
    const s = await strikeCreature(pair, A);
    if (!s) break;
    if (n === 0) await shot(A, 'treffer');
    dispelled = s.gone;
  }
  const funke = await dbg(A, (d) => d.items()['item.glimmer.funke'] || 0);
  checks.check('ein Schlag mit dem Stab vertreibt den Schatten, er lässt einen Glimmerfunken', dispelled && funke >= 1, `Funken ${funke}`);

  // Eine Figur fällt, die andere holt sie mit dem Faden
  const fall1 = await until(A, (d) => { const f = d.records().fight ?? {}; return Object.keys(f).find((id) => f[id]?.down) ?? null; }, null, 150000);
  assert.ok(fall1, 'eine Figur fällt');
  const ids = await Promise.all(pair.map((p) => dbg(p, (d) => d.actorId)));
  const fallen = ids[0] === fall1 ? A : B;
  const helper = fallen === A ? B : A;
  await sleep(400);
  const cards = await Promise.all([shown(fallen, '[data-glim-down]'), shown(helper, '[data-glim-partner]')]);
  checks.check('Gefallen: Karte auf dem eigenen Gerät, Hinweis auf dem anderen', !!cards[0] && !!cards[1], JSON.stringify(cards.map((c) => c?.text)));
  await shot(fallen, 'gefallen');
  await shot(helper, 'partnerin-gefallen');
  await oneSound(pair, 'combat.revive', () => confirmed(helper, () => helper.page.keyboard.press('KeyT')), 'Wiederbeleben mit dem Faden');
  const revived = await Promise.all(pair.map((p) => until(p, (d, id) => { const f = d.records().fight?.[id]; return f && !f.down && f.revived ? f.revived : null; }, fall1)));
  checks.check('die andere holt sie mit dem Faden zurück (auf beiden Geräten)', revived.every((r) => r?.by === ids[pair.indexOf(helper)]), JSON.stringify(revived));
  await shot(helper, 'faden');

  // Ein weiterer Fall ohne Hilfe: nach der Frist wacht die Figur zu Hause auf
  const fall2 = await until(A, (d) => { const f = d.records().fight ?? {}; return Object.keys(f).find((id) => f[id]?.down) ?? null; }, null, 150000);
  assert.ok(fall2, 'eine Figur fällt erneut');
  const sleeper = ids[0] === fall2 ? A : B;
  const kraft = await dbg(sleeper, (d) => d.energy().value);
  const wakeBefore = await Promise.all(pair.map(played));
  const woke = await until(sleeper, (d) => !d.fight().fallen, null, 50000);
  assert.ok(woke, 'aufgewacht');
  // Zuhause: Startplätze von Weidenhang (creatureConfig · home); die Darstellung folgt dem Versetzen kurz danach
  const homeDist = async () => dbg(sleeper, (d) => {
    const spawns = d.world.anchors().filter((a) => a.placeId === 'weidenhang' && /^spawn\.[12]$/.test(a.id)).map((a) => a.pos);
    const me = d.me().pos;
    return Math.min(...spawns.map((c) => Math.hypot(me[0] - c[0] - 0.5, me[2] - c[2] - 0.5)));
  });
  for (let i = 0; i < 50 && !((await homeDist()) < 4); i++) await sleep(100);
  const home = await dbg(sleeper, (d) => d.me().pos);
  const near = await homeDist();
  await sleep(1500);
  const wakeAfter = await Promise.all(pair.map(played));
  const wakes = wakeAfter.map((a, i) => (a['combat.wake'] || 0) - (wakeBefore[i]['combat.wake'] || 0));
  const kraftAfter = await dbg(sleeper, (d) => d.energy().value);
  checks.check('nach der Frist wacht die Figur zu Hause auf: Startplatz, Kraft −15, ein Klang je Gerät',
    near < 4 && kraftAfter <= kraft - 15 && wakes.every((n) => n >= 1) && wakes[0] === wakes[1], JSON.stringify({ home, near, kraft, kraftAfter, wakes }));
  metrics.sounds.push({ label: 'Aufwachen', delta: wakes });
  await frames(sleeper, 6);
  await shot(sleeper, 'aufgewacht');

  // „Friedlich“ lässt alle Wesen vergehen
  const standing = (await fights(A))[ids[1]]?.down ? A : B;
  await peaceful(pair, standing, true);
  const empty = await Promise.all(pair.map((p) => until(p, (d) => Object.keys(d.records().creature ?? {}).length === 0 && !d.fight().fallen, null, 8000)));
  await sleep(300);
  const courageGone = (await Promise.all(pair.map((p) => shown(p, '[data-glim-courage]')))).every((c) => c === null);
  checks.check('„Friedlich“ lässt alle Wesen vergehen, die Mut-Anzeige verschwindet', empty.every(Boolean) && courageGone);
  await frames(A, 4);
  await shot(A, 'friedlich');
  metrics.played7k = await Promise.all(pair.map(played));
  assert.ok(await sameLive(A, B, 14000), 'gleicher Stand am Ende der Szene');
}

// =====================================================================================================================
try {
  const A = await setup('a');
  const B = await setup('b');
  if (scenes.has('7k')) {
    const file = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    const altwald = file.world.records.story.altwald;
    // Prüfhilfe: das Kapitel Altwald steht wieder am Wächterschritt, damit der Wurzelwächter als Figur am Schrein steht
    file.world.records.story.altwald = { ...altwald, step: 'waechter', done: ['start', 'bruecke', 'schrein'] };
    await start(A, B, JSON.stringify(file), file.world.worldId);
    await scene7k(A, B);
  }
} catch (error) {
  metrics.error = portable(error.stack ?? error.message);
  checks.check(portable(error.message), false);
  for (const [i, p] of profiles.entries()) await shot(p, `fehler-${i}`);
} finally {
  const logs = profiles.flatMap((p) => p.logs).map(portable);
  const failures = checks.done(logs);
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
    `env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=${BASE} GLIMMER_PLAYWRIGHT=… python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7a.mjs ${wanted.join(' ')}`.trim(),
    `Node ${process.version} · Chromium ${metrics.chromium ?? '?'} · ohne Fenster, stumm · zwei Store-Profile, echte Verbindung · ${WHERE}`,
    ...checks.lines, '',
  ].join('\n'));
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
  for (const p of profiles) await p.close();
  process.exitCode = failures ? 1 : 0;
}
