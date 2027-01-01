// 7a.mjs — Glimmertal 7A: die Pakete der Phase 7 in der echten Partie, zwei Store-Profile mit echter Verbindung.
//
// Aufruf vom Wurzelverzeichnis der Arbeitskopie, ohne Fenster und stumm, unter der gemeinsamen Sperre:
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8042 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7a.mjs [7k] [7f]
// Ohne Angabe laufen alle Szenen. Belege: berichte/7a/<Laufkennung>/ (Bilder, protokoll.txt, messwerte.json).
//
// Szene 7K (Gefahr und Kampf), Musterwelt lindhain-drei-gaben-inhalt5 mit einer Prüfhilfe: das Kapitel Altwald steht vor dem
// Import wieder am Wächterschritt (alle anderen Datensätze unverändert). Tag: „Friedlich“ aus, Werkbank von Hand, Wanderstab an
// der Werkbank, zum Wurzelwächter, eine Runde mit Ausweichen und Treffern über „Abbauen“ (story.strike), bei „Friedlich“ kein Treffer. Nacht (Uhr der
// Gastgeberin vorgestellt, Prüfhilfe): auf der dunklen Wiese südlich des Hofs erscheint ein Schatten auf beiden Geräten, die
// Mut-Anzeige sinkt, Schläge mit dem Stab vertreiben ihn, eine Figur fällt, die andere holt sie mit dem Faden (T), eine
// weitere fällt und wacht nach der Frist zu Hause auf, „Friedlich“ lässt alle Wesen vergehen. Zu jeder Aktion genau ein Klang
// je Gerät (Zähler der Klangtore, stumm).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASE, PLAN, WHERE, assertServer, desktop, inRegistry, mod, openProfile, runDir, sleep, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, frames, sameLive, until, walkTo, way } from './1i-licht-mess.mjs';
import { board, click, face, hud, openSaved, select } from './2i-hof-hilfen.mjs';
import { fight } from './waechter-hilfen.mjs';
const { VERSIONS } = await import(mod('glimmer/versions.js'));

await assertServer();
const wanted = process.argv.slice(2).filter((a) => /^7[a-z]$/.test(a));
const scenes = new Set(wanted.length ? wanted : ['7k', '7f', '7n', '7b', '7g', '7m']);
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
async function setup(name, { hasTouch = false, width = 1280, height = 800 } = {}) {
  const p = await openProfile(`7a-${run.id}-${name}`, { fresh: true, width, height, headless: true, hasTouch });
  profiles.push(p);
  p.page.setDefaultTimeout(10000);
  await desktop(p.page);
  assert.ok(await storeInstall(p.page));
  assert.equal(await inRegistry(p.page, (r) => r.info('glimmer').v), VERSIONS.app);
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
  await face(A, [x0, 40, z0 + 0.3]);                      // in den Himmel: kein Ziel im Blick, C öffnet das Herstellen von Hand
  await frames(A, 2);
  await A.page.keyboard.press('KeyC');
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
  let struck = null;
  await fight(pair, 'altwald', { rounds: 1, hit: async (p) => {
    if (p === A && !struck) { struck = await oneSound(pair, 'story.strike', () => confirmed(A, () => canvas(A).click()), 'Treffer am Wächter'); return; }
    await dbg(p, (d) => d.act('break'));
  } });
  const hits = await Promise.all(pair.map((p) => until(p, (d) => d.records().story?.altwald?.encounter?.hits ?? null)));
  checks.check(`Eine Runde gegen den Wächter mit „Abbauen“ gewonnen (strikeOf → story.strike), Hinweis „${gHint}“, Stand auf beiden Geräten`, hits.every((h) => h === 1), JSON.stringify([hits, struck?.accepted ?? null]));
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
  const dusk = await dbg(A, (d) => d.tick());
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

  // Mut sinkt bei einer Berührung. fight.hit kennt auch Treffer des Wächters (W2): Es zählt der erste neue
  const touched = await until(A, (d, night) => { const f = d.records().fight ?? {}; return Object.keys(f).find((id) => Number.isFinite(f[id]?.hit) && f[id].hit >= night) ?? null; }, dusk, 60000);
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
  checks.check('nach der Frist wacht die Figur zu Hause auf: Startplatz, Kraft −15, auf beiden Geräten gleich viele Klänge, mindestens einer',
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
// 7F · Pflanzen und Glimmerwesen
// =====================================================================================================================
const FINALE_DONE = { step: 'frei', done: ['start', 'ballon', 'aufstieg', 'inseln', 'krone', 'vereint', 'gabe', 'abspann'] };
const KIT_7F = { 'item.seed.radish': 2, 'item.fertilizer': 4, 'item.seed.cherry': 1, 'item.seed.glimmerberry': 1, 'item.crop.glimmerberry': 1 };
const SOUND_OF = { 'can.fill': 'can.fill', 'farm.till': 'farm.till', 'farm.sow': 'farm.sow', 'farm.water': 'farm.water', 'farm.harvest': 'farm.harvest',
  'farm.fertilize': 'farm.fertilize', 'pet.adopt': 'pet.adopt', 'pet.pet': 'pet.pet', 'pet.collect': 'farm.harvest' };
const records = (p) => dbg(p, (d) => d.records());
async function dismiss(p) {
  const box = node(p, '[data-glim-summary] [data-act="close"]');
  if (await box.isVisible().catch(() => false)) await box.click({ timeout: 5000 }).catch(() => {});
}
/** „Benutzen“ (Q) auf eine Zelle oder das, was gerade im Blick ist; verlangt die Art und genau einen Klang je Gerät. */
async function useOn(pair, p, cell, kind, label = kind) {
  if (cell) await face(p, [cell[0] + 0.5, cell[1] + 0.9, cell[2] + 0.5]);
  const target = await until(p, (d, [k, c]) => { const u = d.use(); return u?.kind === k && (!c || u.payload?.pos?.join() === c.join()) ? u : null; }, [kind, cell], 3000);
  assert.ok(target, `${label}: Ziel ${kind} ${cell ?? ''} fehlt, im Blick ${JSON.stringify(await dbg(p, (d) => ({ use: d.use(), hit: d.target()?.hit, held: d.held()[d.actorId] })))}`);
  const hint = (await hud(p, 'hint'))?.text ?? '';
  await oneSound(pair, SOUND_OF[kind], () => confirmed(p, () => p.page.keyboard.press('KeyQ')), `${label} („${hint}“)`);
  return hint;
}
/** Uhr der Gastgeberin vorstellen (Prüfhilfe), warten, bis beide Geräte die Zeit kennen, Morgenkarte schließen. */
async function clockTo(pair, host, dayNo, hour) {
  await dbg(host, async (d, [dd, hh]) => {
    const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href);
    const next = clockFor(dayLengthOf(d.records())).tickAt(dd, hh, 0);
    if (d.tick() < next) d.setClock(next);
  }, [dayNo, hour]);
  for (const p of pair) assert.ok(await until(p, (d, [dd, hh]) => d.time().day === dd && d.time().hour >= hh, [dayNo, hour], 10000), `Tag ${dayNo} ${hour} Uhr`);
  await sleep(400);
  for (const p of pair) await dismiss(p);
}
/** Standplatz mit drei Rasenzellen in Reichweite, fern vom Wasser (sonst greift „Benutzen“ zur Kanne). → { stand, cells } */
const bedSite = (p) => dbg(p, (d) => {
  const [x0, y, z0] = d.me().pos.map(Math.floor);
  const wet = (c) => { for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) for (const h of [-1, 0, 1]) { const q = [c[0] + i, c[1] + h, c[2] + k]; if (d.block(...q) === 'block.water' || d.waterAt(...q) > 0) return true; } return false; };
  const free = (x, z) => d.block(x, y, z) === 'block.air' && d.block(x, y + 1, z) === 'block.air' && d.blocks.list[d.world.getIndex(x, y - 1, z)]?.solid;
  const around = [];
  for (let r = 0; r <= 14; r++) for (let i = -r; i <= r; i++) for (let k = -r; k <= r; k++) if (Math.max(Math.abs(i), Math.abs(k)) === r) around.push([x0 + i, z0 + k]);
  for (const [x, z] of around) {
    if (!free(x, z) || wet([x, y - 1, z])) continue;
    const cells = [];
    for (const [dx, dz] of [[0, -2], [1, -2], [-1, -2], [0, 2], [1, 2], [-1, 2], [2, 0], [-2, 0]]) {
      const c = [x + dx, y - 1, z + dz];
      if (d.block(...c) === 'block.grass' && free(c[0], c[2]) && !wet(c) && !cells.some((o) => Math.abs(o[0] - c[0]) + Math.abs(o[2] - c[2]) < 2)) cells.push(c);
      if (cells.length === 3) return { stand: [x + 0.5, y, z + 0.5], cells };
    }
  }
  return null;
});
/** Wasser in Sichtweite für die Kanne. */
const waterCell = (p) => dbg(p, (d) => {
  const [x, y, z] = d.me().pos.map(Math.floor);
  let best = null;
  for (let i = -6; i <= 6; i++) for (let k = -6; k <= 6; k++) for (const h of [-1, 0]) {
    const c = [x + i, y + h, z + k];
    if (d.block(...c) !== 'block.water' || d.block(c[0], c[1] + 1, c[2]) !== 'block.air') continue;
    const dist = Math.hypot(i, k);
    if (dist >= 1.5 && (!best || dist < best.dist)) best = { c, dist };
  }
  return best?.c ?? null;
});
const cropAt = async (p, cell) => (await records(p)).field?.[cell.join(',')]?.crop ?? null;

/** Zielt auf das Glimmerwesen einer Figur, bis „Benutzen“ die Art kind anbietet (das Wesen bewegt sich neben ihr). */
async function aimPet(p, owner, kind) {
  for (let i = 0; i < 20; i++) {
    const pet = await dbg(p, (d, id) => d.pets().find((x) => x.owner === id) ?? null, owner);
    if (pet && i % 5 === 4) {
      // Ganz nah zielt die Schulterkamera am Wesen vorbei: drei Blöcke zurücktreten und erneut zielen
      const me = await dbg(p, (d) => d.me().pos);
      const dx = me[0] - pet.pos[0], dz = me[2] - pet.pos[2], n = Math.hypot(dx, dz) || 1;
      await walk(p, [pet.pos[0] + (dx / n) * 3, me[1], pet.pos[2] + (dz / n) * 3]).catch(() => {});
      continue;
    }
    if (pet) {
      await face(p, [pet.pos[0], pet.pos[1] + 0.25, pet.pos[2]]);
      if (await until(p, (d, k) => d.use()?.kind === k, kind, 400)) return true;
    }
    await sleep(150);
  }
  return false;
}

async function scene7f(A, B) {
  const pair = [A, B];
  const host = A;
  const me = await dbg(A, (d) => d.actorId);
  // Kanne füllen
  const pond = await waterCell(A);
  assert.ok(pond, 'Wasser in der Nähe');
  await hold(A, 'item.tool.can.wood');
  await useOn(pair, A, pond, 'can.fill', 'Kanne füllen');
  // Auf die offene Wiese südlich des Hofs (wie in 7K): fern von Bach und Teich
  await walk(A, MEADOW[0]);
  const site = await bedSite(A);
  assert.ok(site, 'Standplatz mit drei trockenen Rasenzellen in der Nähe');
  await walk(A, site.stand);
  const nearB = await dbg(B, (d, [sx, sy, sz]) => {
    for (const [dx, dz] of [[3, 3], [-3, 3], [3, -3], [-3, -3], [3, 0], [-3, 0], [0, 3], [0, -3]]) {
      const x = Math.floor(sx) + dx, z = Math.floor(sz) + dz;
      if (d.block(x, sy, z) === 'block.air' && d.block(x, sy + 1, z) === 'block.air' && d.blocks.list[d.world.getIndex(x, sy - 1, z)]?.solid) return [x + 0.5, sy, z + 0.5];
    }
    return null;
  }, site.stand);
  if (nearB) await walk(B, nearB).catch((e) => note(`Gast bleibt stehen: ${e.message}`));
  const cells = site.cells;
  const [radishCell, treeCell, glowCell] = cells;
  metrics.beds = { radishCell, treeCell, glowCell };
  // Hacken, säen (neue Pflanze, Setzling, Glimmerbeere nach dem Finale), düngen, gießen
  await hold(A, 'item.tool.hoe.wood');
  for (const c of cells) await useOn(pair, A, c, 'farm.till', 'Hacken');
  await hold(A, 'item.seed.radish');
  await useOn(pair, A, radishCell, 'farm.sow', 'Radieschen säen');
  await hold(A, 'item.seed.cherry');
  await useOn(pair, A, treeCell, 'farm.sow', 'Kirschsetzling setzen');
  await hold(A, 'item.seed.glimmerberry');
  await useOn(pair, A, glowCell, 'farm.sow', 'Glimmerbeere säen');
  await hold(A, 'item.fertilizer');
  await useOn(pair, A, radishCell, 'farm.fertilize', 'Radieschen düngen');
  await useOn(pair, A, glowCell, 'farm.fertilize', 'Glimmerbeere düngen');
  const water = async () => {
    await hold(A, 'item.tool.can.wood');
    for (const c of cells) {
      await face(A, [c[0] + 0.5, c[1] + 0.9, c[2] + 0.5]);
      const u = await until(A, (d, c) => { const u = d.use(); return u?.payload?.pos?.join() === c.join() || (u?.none && d.target()?.hit?.join() === c.join()) ? u : null; }, c, 2500);
      const f = (await records(A)).field?.[c.join()];
      if (u?.kind === 'farm.water') await useOn(pair, A, c, 'farm.water', 'Gießen');
      else note(`Gießen ${c}: ${u?.none ? `heute schon nass (Feld nass am Tag ${f?.wet})` : JSON.stringify({ u, hit: await dbg(A, (d) => d.target()?.hit) })}`);
    }
  };
  await water();
  const both = await Promise.all(pair.map(async (p) => { const f = (await records(p)).field ?? {}; return cells.map((c) => f[c.join(',')]?.crop?.id ?? null); }));
  checks.check('Radieschen, Kirschsetzling und Glimmerbeere gesät, Radieschen und Glimmerbeere gedüngt, auf beiden Geräten',
    JSON.stringify(both[0]) === JSON.stringify(both[1]) && both[0].join() === 'crop.radish,crop.cherry,crop.glimmerberry'
    && (await cropAt(A, radishCell))?.fertilized === true && (await cropAt(A, glowCell))?.fertilized === true, JSON.stringify(both));
  await face(A, [treeCell[0] + 0.5, treeCell[1] + 0.6, treeCell[2] + 3]);
  await frames(A, 4);
  await shot(A, 'beete');

  // Morgen für Morgen gießen, bis Radieschen und Glimmerbeere reif sind (Uhr vorgestellt, Prüfhilfe)
  let dayNo = 1;
  let radishDone = false;
  for (let n = 0; n < 5; n++) {
    dayNo += 1;
    await clockTo(pair, host, dayNo, 8);
    if (!radishDone && (await cropAt(A, radishCell))?.ripe) {
      await hold(A, 'item.tool.hoe.wood');
      const before = await dbg(A, (d) => d.items()['item.crop.radish'] || 0);
      await useOn(pair, A, radishCell, 'farm.harvest', 'Radieschen ernten');
      const after = await dbg(A, (d) => d.items()['item.crop.radish'] || 0);
      checks.check(`Radieschen am Morgen von Tag ${dayNo} reif und geerntet`, after === before + 1, `${before} → ${after}`);
      radishDone = true;
      await frames(A, 4);
      await shot(A, 'ernte');
    }
    const glow = await cropAt(A, glowCell);
    if (glow?.ripe && radishDone) break;
    await water();
  }
  checks.check('Radieschen (neue Pflanze) gesät, gedüngt und geerntet', radishDone);
  const tree = await cropAt(B, treeCell);
  checks.check('Kirschsetzling wächst auf beiden Geräten', !!tree && !tree.dead && JSON.stringify(tree) === JSON.stringify(await cropAt(A, treeCell)), JSON.stringify(tree));
  const glowRipe = await cropAt(A, glowCell);
  checks.check('Glimmerbeere nach dem Finale reif', !!glowRipe?.ripe, JSON.stringify(glowRipe));

  // Nacht: ein wildes Glimmerwesen über der reifen Glimmerbeere, auf beiden Geräten
  await clockTo(pair, host, dayNo, 21);
  const wildKey = `wild:${glowCell.join(',')}`;
  const wild = await Promise.all(pair.map((p) => until(p, (d, k) => d.pets().find((x) => x.key === k) ?? null, wildKey, 6000)));
  checks.check('nachts wartet ein wildes Glimmerwesen über der Glimmerbeere, auf beiden Geräten', wild.every(Boolean) && wild[0].id === wild[1].id, JSON.stringify(wild.map((w) => w && { id: w.id, key: w.key })));
  for (const p of pair) await face(p, [wild[0].pos[0], wild[0].pos[1] + 0.4, wild[0].pos[2]]);
  await frames(A, 4);
  await shot(A, 'wildes-wesen');
  await shot(B, 'wildes-wesen-gast');
  // Aufnehmen: Glimmerbeere in der Hand, auf das Wesen zielen
  await hold(A, 'item.crop.glimmerberry');
  await face(A, [wild[0].pos[0], wild[0].pos[1] + 0.4, wild[0].pos[2]]);
  await useOn(pair, A, null, 'pet.adopt', 'Glimmerwesen aufnehmen');
  const mine = await Promise.all(pair.map((p) => until(p, (d, id) => d.records().pet?.[id] ?? null, me, 4000)));
  const seen = await Promise.all(pair.map((p) => until(p, (d, id) => d.pets().find((x) => x.owner === id) ?? null, me, 4000)));
  checks.check('das Glimmerwesen gehört der Figur und folgt ihr, auf beiden Geräten', mine.every(Boolean) && seen.every(Boolean) && mine[0].kind === mine[1].kind, JSON.stringify(mine));
  // Die andere streichelt es
  assert.ok(await aimPet(B, me, 'pet.pet'), 'Blick der anderen auf das Glimmerwesen');
  await useOn(pair, B, null, 'pet.pet', 'Glimmerwesen streicheln (die andere)');
  const petted = await Promise.all(pair.map((p) => until(p, (d, id) => d.records().pet?.[id]?.petted ? d.records().pet[id] : null, me, 4000)));
  checks.check('Streicheln hebt die Laune, auf beiden Geräten', petted.every((x) => x && x.mood === 4), JSON.stringify(petted));
  await frames(B, 4);
  await shot(B, 'streicheln');

  // Morgen: Mitbringsel nehmen (Zufall nach Laune, sonst streicheln und den nächsten Morgen abwarten)
  let gift = null;
  for (let n = 0; n < 6 && !gift; n++) {
    dayNo += 1;
    await clockTo(pair, host, dayNo, 8);
    const pet = (await records(A)).pet?.[me];
    if (pet?.gift) {
      gift = pet.gift;
      assert.ok(await aimPet(A, me, 'pet.collect'), 'Blick auf das eigene Glimmerwesen');
      const before = await dbg(A, (d, id) => d.items()[id] || 0, gift.itemId);
      await useOn(pair, A, null, 'pet.collect', 'Mitbringsel nehmen');
      const after = await dbg(A, (d, id) => d.items()[id] || 0, gift.itemId);
      const gone = await Promise.all(pair.map((p) => until(p, (d, id) => !d.records().pet?.[id]?.gift, me, 4000)));
      checks.check(`Mitbringsel am Morgen von Tag ${dayNo} genommen (${gift.itemId} × ${gift.count ?? 1})`, after > before && gone.every(Boolean), `${before} → ${after}`);
      await frames(A, 4);
      await shot(A, 'mitbringsel');
    } else {
      note(`Tag ${dayNo}: noch kein Mitbringsel (Laune ${pet?.mood})`);
      assert.ok(await aimPet(A, me, 'pet.pet'), 'Blick auf das eigene Glimmerwesen');
      await useOn(pair, A, null, 'pet.pet', 'Eigenes Glimmerwesen streicheln');
    }
  }
  checks.check('ein Mitbringsel liegt bereit und lässt sich nehmen', !!gift);
  metrics.played7f = await Promise.all(pair.map(played));
  assert.ok(await sameLive(A, B, 14000), 'gleicher Stand am Ende der Szene');
}

// =====================================================================================================================
// 7N · Namen, Kleidung, Tageslänge
// =====================================================================================================================
const AV = `${WIN} [data-view="avatar"]`;
const panelBtn = (act) => `${WIN} .glim-panel [data-act="${act}"]`;
async function gameMenu(p, act) {
  await p.page.keyboard.press('Escape');
  await p.page.waitForSelector(panelBtn(act), { timeout: 5000 });
  await p.page.click(panelBtn(act));
}
/** Figuren-Editor aus dem Spielmenü: Name eintragen, wahlweise Stücke wählen, speichern (look.set). */
async function dress(pair, p, { name = null, pick = {} } = {}) {
  await gameMenu(p, 'avatar');
  await p.page.waitForSelector(AV, { timeout: 5000 });
  if (name !== null) await p.page.fill(`${AV} input[data-field="name"]`, name);
  for (const [field, value] of Object.entries(pick)) await p.page.click(`${AV} [data-field="${field}"] [data-value="${value}"]`);
  await confirmed(p, () => p.page.click(`${AV} [data-act="save"]`));
  await p.page.waitForSelector(AV, { state: 'detached', timeout: 5000 });
}
const tagOf = (p) => p.page.evaluate((w) => { const e = document.querySelector(`${w} .glim-nametag`); return e && !e.hidden ? e.textContent : null; }, WIN);
/** Blick auf die Partnerin, bis ihr Namensschild erscheint. */
async function faceOther(p) {
  const other = await dbg(p, (d) => d.other()?.pos ?? null);
  assert.ok(other, 'Partnerin im Stand');
  await face(p, [other[0], other[1] + 1.6, other[2]]);
  await frames(p, 4);
}

async function scene7nNew(A, B) {
  const pair = [A, B];
  // Neue Welt mit Tageslänge 10 über das Startmenü der Gastgeberin, die andere tritt bei
  await A.page.click(way('open'));
  await A.page.click(`${WIN} [data-field="day-length"] [data-day-length="10"]`);
  await A.page.fill(`${WIN} [data-field="world-name"]`, 'Kurzer Tag');
  await A.page.click(`${WIN} [data-act="create"]`);
  await B.page.locator(way('join')).click();
  const result = await connect(A, B);
  assert.ok(result.ok, 'Store-Profile spielen gemeinsam');
  assert.ok(await sameLive(A, B, 14000), 'gleicher Stand auf beiden Geräten');
  const lengths = await Promise.all(pair.map((p) => dbg(p, (d) => d.dayLength())));
  checks.check('neue Welt mit Tageslänge 10 auf beiden Geräten', lengths.every((n) => n === 10), JSON.stringify(lengths));
  // Uhr: gleich auf beiden Geräten, schneller als bei 14 (dort 60/14 · 20 ≈ 1,43 Spielminuten je Sekunde, hier 2)
  const read = () => Promise.all(pair.map((p) => dbg(p, (d) => ({ minute: d.time().minute + (d.time().day - 1) * 1440, label: d.time().label, at: performance.now() }))));
  const t0 = await read();
  await sleep(8000);
  const t1 = await read();
  const rate = t1.map((x, i) => (x.minute - t0[i].minute) / ((x.at - t0[i].at) / 1000));
  const labels = await Promise.all(pair.map((p) => hudClockText(p)));
  const minuteOf = (l) => { const [h, m] = l.split(':').map(Number); return h * 60 + m; };
  metrics.clock10 = { rate, labels };
  checks.check('Uhr der Welt läuft auf beiden Geräten gleich und schneller als bei 14 (Spielminuten je Sekunde)',
    rate.every((r) => r > 1.7 && r < 2.3) && Math.abs(minuteOf(labels[0]) - minuteOf(labels[1])) <= 1, JSON.stringify({ rate: rate.map((r) => r.toFixed(2)), labels }));
  // Namen geben, Schild über der Partnerin
  await dress(pair, A, { name: 'Lena' });
  await dress(pair, B, { name: 'Tom' });
  const names = await Promise.all(pair.map((p) => until(p, (d) => { const l = d.records().look ?? {}; const n = Object.values(l).map((x) => x?.name).filter(Boolean).sort(); return n.length === 2 ? n : null; })));
  checks.check('beide geben sich Namen, beide Geräte kennen sie', names.every((n) => n?.join() === 'Lena,Tom'), JSON.stringify(names));
  for (const p of pair) await faceOther(p);
  const tags = await Promise.all(pair.map((p) => until(p, (d) => document.querySelector('.win[data-app="glimmer"] .glim-nametag:not([hidden])')?.textContent ?? null, null, 3000)));
  checks.check('Name über der Partnerin: A sieht „Tom“, B sieht „Lena“', tags[0] === 'Tom' && tags[1] === 'Lena', JSON.stringify(tags));
  await shot(A, 'namensschild');
  // Gesperrtes Stück: der Wahlknopf zeigt die Herkunft und lässt sich nicht wählen
  await gameMenu(A, 'avatar');
  await A.page.waitForSelector(AV, { timeout: 5000 });
  const before = await A.page.getAttribute(`${AV} [data-field="top"] [aria-checked="true"]`, 'data-value');
  await A.page.click(`${AV} [data-field="top"] [data-value="strickjacke"]`, { force: true });
  await sleep(200);
  const after = await A.page.getAttribute(`${AV} [data-field="top"] [aria-checked="true"]`, 'data-value');
  const hintText = (await A.page.textContent(`${AV} .glim-av-hint`))?.trim() ?? '';
  const lock = await A.page.getAttribute(`${AV} [data-field="top"] [data-value="strickjacke"]`, 'data-lock');
  checks.check('gesperrtes Stück (Strickjacke) lässt sich nicht anziehen, der Editor nennt die Herkunft', lock === 'locked' && after === before && /Webstuhl/.test(hintText), JSON.stringify({ before, after, lock, hintText }));
  await shot(A, 'editor-gesperrt');
  await A.page.click(`${AV} [data-act="cancel"]`).catch(() => A.page.keyboard.press('Escape'));
}
const hudClockText = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim-hud-clock b`)?.textContent?.trim() ?? '', WIN);

async function scene7nVillage(A, B) {
  const pair = [A, B];
  await dress(pair, A, { name: 'Lena' });
  await dress(pair, B, { name: 'Tom' });
  // Gekauftes Stück (Weste aus Fabius' Wagen, Prüfhilfe: im Gepäck) anziehen, beide Geräte sehen es
  await dress(pair, A, { pick: { top: 'weste' } });
  const me = await dbg(A, (d) => d.actorId);
  const worn = await Promise.all(pair.map((p) => until(p, (d, id) => d.records().look?.[id]?.top === 'weste' ? d.records().look[id] : null, me, 4000)));
  checks.check('gekauftes Kleidungsstück (Weste) lässt sich anziehen, auf beiden Geräten', worn.every(Boolean), JSON.stringify(worn.map((l) => l?.top)));
  await faceOther(B);
  await shot(B, 'weste-gast');
  // Dorfgespräch mit Anrede: eine Person mit Namen im Gruß
  const target = await dbg(A, (d) => {
    const me = d.me().pos;
    const named = ['pim'];                                  // Pims Gruß nennt den Namen (G8)
    return d.people().filter((x) => named.includes(x.id)).map((x) => ({ id: x.id, pos: x.pos, dist: Math.hypot(x.pos[0] - me[0], x.pos[2] - me[2]) })).sort((a, b) => a.dist - b.dist)[0] ?? null;
  });
  assert.ok(target, 'eine Person mit Anrede im Gruß ist im Dorf');
  const person = target.id;
  for (let tries = 0; tries < 3; tries++) {
    const pos = await dbg(A, (d, id) => d.people().find((x) => x.id === id)?.pos ?? null, person);
    const spot = await dbg(A, (d, pos) => {
      const y = Math.floor(pos[1]);
      for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2, -2], [-2, 2]]) {
        const x = Math.floor(pos[0]) + dx, z = Math.floor(pos[2]) + dz;
        if (d.block(x, y, z) === 'block.air' && d.block(x, y + 1, z) === 'block.air' && d.blocks.list[d.world.getIndex(x, y - 1, z)]?.solid) return [x + 0.5, y, z + 0.5];
      }
      return null;
    }, pos);
    if (!spot) continue;
    await walk(A, spot).catch((e) => note(`Weg zu ${person}: ${e.message}`));
    const now = await dbg(A, (d, id) => d.people().find((x) => x.id === id)?.pos ?? null, person);
    await face(A, [now[0], now[1] + 1.05, now[2]]);
    if (await until(A, (d, id) => { const u = d.use(); return u?.panel === 'village' && u.personId === id; }, person, 2500)) break;
  }
  await A.page.keyboard.press('KeyQ');
  assert.ok(await until(A, (d, id) => d.panel()?.kind === 'village' && d.panel().personId === id, person), `Gespräch mit ${person}`);
  const talk = await A.page.textContent(`${WIN} [data-view="village"]:not([hidden]) [data-talk="${person}"]`);
  checks.check(`Dorfgespräch spricht die Figur mit Namen an (${person})`, /Lena/.test(talk ?? ''), talk);
  await shot(A, 'dorf-anrede');
  await A.page.keyboard.press('Escape');
}

// =====================================================================================================================
// 7B · Baustoffe und Möbel
// =====================================================================================================================
const KIT_7B = { 'block.plaster': 4, 'item.crop.sunflower': 1, 'item.honey': 1, 'block.glass': 1, 'item.ingot.copper': 2 };
/** Freie Standzellen um die Figur, untereinander mindestens zwei Felder auseinander, fern vom Wasser. */
const freeCells = (p, n) => dbg(p, (d, n) => {
  const [x, y, z] = d.me().pos.map(Math.floor);
  const other = d.other()?.pos ?? null;            // nicht dort, wo die Partnerin steht (sonst blocked_by_actor)
  const free = (c) => !other || Math.hypot(c[0] + 0.5 - other[0], c[2] + 0.5 - other[2]) > 2;
  const dry = (c) => { for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) for (const h of [-1, 0]) if (d.block(c[0] + i, y + h, c[2] + k) === 'block.water' || d.waterAt(c[0] + i, y + h, c[2] + k) > 0) return false; return true; };
  const ring = [];
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) >= 2) ring.push([dx, dz]);
  ring.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const out = [];
  for (const [dx, dz] of ring) {
    const c = [x + dx, y, z + dz];
    if (out.some((o) => Math.max(Math.abs(o[0] - c[0]), Math.abs(o[2] - c[2])) < 2)) continue;
    if (free(c) && dry(c) && d.block(...c) === 'block.air' && d.block(c[0], y + 1, c[2]) === 'block.air' && d.blocks.list[d.world.getIndex(c[0], y - 1, c[2])]?.solid) out.push(c);
    if (out.length === n) break;
  }
  return out;
}, n);
async function placeBlock(pair, p, item, cell, label) {
  await hold(p, item);
  await face(p, [cell[0] + 0.5, cell[1] - 0.01, cell[2] + 0.5]);
  assert.ok(await until(p, (d, c) => d.target()?.adjacent?.join() === c.join(), cell), `Ziel für ${label}`);
  await oneSound(pair, 'block.set', () => confirmed(p, () => canvas(p).click({ button: 'right' })), label);
  const seen = await Promise.all(pair.map((q) => until(q, (d, [c, id]) => d.block(...c) === id, [cell, item], 4000)));
  checks.check(`${label}: auf beiden Geräten gesetzt`, seen.every(Boolean));
}

async function scene7b(A, B) {
  const pair = [A, B];
  // Werkbank von Hand, setzen: auf der Wiese, dort ist der Boden eben und trocken (am Startpunkt fehlt Platz für fünf Zellen)
  await Promise.all(pair.map((p, i) => walk(p, MEADOW[i])));
  const [x0, , z0] = await dbg(A, (d) => d.me().pos);
  await face(A, [x0, 40, z0 + 0.3]);
  await frames(A, 2);
  await A.page.keyboard.press('KeyC');
  assert.ok(await until(A, (d) => d.panel()?.kind === 'craft'), 'Herstellen von Hand');
  await craft(pair, A, 'workbench');
  await A.page.keyboard.press('Escape');
  await until(A, (d) => !d.panel());
  const cells = await freeCells(A, 5);
  assert.equal(cells.length, 5, `fünf freie Zellen: ${JSON.stringify(cells)}`);
  const [bench, plaster, chair, candle, clock] = cells;
  await placeBlock(pair, A, 'block.workbench', bench, 'Werkbank gesetzt');
  await face(A, [bench[0] + 0.5, bench[1] + 0.5, bench[2] + 0.5]);
  assert.ok(await until(A, (d) => d.use()?.panel === 'craft'), 'Benutzen öffnet die Werkbank');
  await A.page.keyboard.press('KeyQ');
  assert.ok(await until(A, (d) => d.panel()?.station?.id === 'workbench' || d.panel()?.kind === 'craft'), 'Werkbank offen');
  // Gliederung: Gruppenreihe mit Natur, Baustoff, Farbe, Möbel, Licht; jede Gruppe zeigt nur ihre Rezepte
  const craftBoard = `${WIN} [data-view="craft"][data-open="true"]`;
  const groups = await A.page.$$eval(`${craftBoard} [data-act="group"]`, (bs) => bs.map((b) => b.dataset.group));
  checks.check('Werkbank gegliedert: Gruppenreihe über den Rezepten', ['all', 'color', 'furniture', 'light'].every((g) => groups.includes(g)), groups.join(', '));
  await A.page.click(`${craftBoard} [data-act="group"][data-group="color"]`);
  await craft(pair, A, 'plaster.yellow');
  await A.page.click(`${craftBoard} [data-act="group"][data-group="furniture"]`);
  await craft(pair, A, 'chair');
  await craft(pair, A, 'clock');
  await A.page.click(`${craftBoard} [data-act="group"][data-group="light"]`);
  await craft(pair, A, 'candle');
  await shot(A, 'werkbank-gruppen');
  await A.page.keyboard.press('Escape');
  await until(A, (d) => !d.panel());
  await placeBlock(pair, A, 'block.plaster_yellow', plaster, 'gelber Putz gesetzt');
  await placeBlock(pair, A, 'block.chair', chair, 'Stuhl gesetzt');
  await placeBlock(pair, A, 'block.candle', candle, 'Kerze gesetzt');
  await placeBlock(pair, A, 'block.clock', clock, 'Uhr gesetzt');
  // Uhr beim Benutzen: Zeit, Tag und Jahreszeit
  await face(A, [clock[0] + 0.5, clock[1] + 0.5, clock[2] + 0.5]);
  assert.ok(await until(A, (d) => d.use()?.panel === 'clock'), 'Fadenkreuz auf der Uhr');
  const hint = (await hud(A, 'hint'))?.text ?? '';
  await A.page.keyboard.press('KeyQ');
  const status = await until(A, () => document.querySelector('.win[data-app="glimmer"] .glim-hud-status.is-on')?.textContent ?? null, null, 3000);
  const time = await dbg(A, (d) => d.time());
  checks.check('Uhr beim Benutzen: Zeit, Tag und Jahreszeit', /Uhr ablesen/.test(hint) && new RegExp(`^${time.label.slice(0, 3)}\\d\\d Uhr, \\S+ · Tag ${time.day} · \\d+\\. (Frühling|Sommer|Herbst|Winter), Jahr \\d+$`).test(status ?? ''), JSON.stringify({ hint, status }));
  await sleep(400);                                         // Meldung erst ganz eingeblendet (Übergang der Deckkraft)
  await shot(A, 'uhr');
  // Nacht: die Kerze leuchtet auf beiden Geräten
  await dbg(A, async (d) => {
    const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href);
    d.setClock(clockFor(dayLengthOf(d.records())).tickAt(d.time().day, 22, 0));
  });
  for (const p of pair) assert.ok(await until(p, (d) => d.time().hour >= 22, null, 8000), 'Nacht');
  const lit = await Promise.all(pair.map((p) => until(p, (d, c) => { const l = d.world.lightAt(c[0], c[1] + 1, c[2]).local; return l > 0 ? l : null; }, candle, 4000)));
  checks.check('Kerze leuchtet nachts auf beiden Geräten (Lichtfeld über der Kerze)', lit.every((l) => l >= 6) && lit[0] === lit[1], JSON.stringify(lit));
  for (const p of pair) { await face(p, [candle[0] + 0.5, candle[1] + 0.3, candle[2] + 0.5]); await frames(p, 6); }
  await shot(A, 'kerze-nacht');
  await shot(B, 'kerze-nacht-gast');
  // Touch: die Gliederung der Werkbank mit Tippen (Gast mit Touch, 390 × 844; der Store öffnet sich nur breit, daher erst jetzt schmal)
  // Fenster erst maximieren (Doppelklick auf die Titelleiste), dann folgt es der schmalen Fläche wie auf einem Telefon
  await B.page.dblclick('.win[data-app="glimmer"] .win-bar', { position: { x: 200, y: 10 } });
  assert.ok(await B.page.waitForFunction(() => document.querySelector('.win[data-app="glimmer"]')?.classList.contains('is-max')).then(() => true, () => false), 'Fenster maximiert');
  await B.page.setViewportSize({ width: 390, height: 844 });
  await frames(B, 4);
  const benchB = bench;
  await face(B, [benchB[0] + 0.5, benchB[1] + 0.5, benchB[2] + 0.5]);
  if (!await until(B, (d) => d.use()?.panel === 'craft', null, 2500)) {
    await walk(B, [bench[0] + 0.5 + (bench[0] > x0 ? -2 : 2), bench[1], bench[2] + 0.5]);
    await face(B, [benchB[0] + 0.5, benchB[1] + 0.5, benchB[2] + 0.5]);
  }
  assert.ok(await until(B, (d) => d.use()?.panel === 'craft'), 'Gast zielt auf die Werkbank');
  await B.page.keyboard.press('KeyQ');
  assert.ok(await until(B, (d) => d.panel()?.kind === 'craft'), 'Werkbank beim Gast offen');
  await B.page.tap(`${craftBoard} [data-act="group"][data-group="furniture"]`);
  const shownB = await B.page.$$eval(`${craftBoard} [data-act="recipe"]`, (bs) => bs.map((b) => b.dataset.recipe));
  const sizes = await B.page.$$eval(`${craftBoard} [data-act="group"], ${craftBoard} [data-act="recipe"]`, (bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  const overflow = await B.page.$eval(`${craftBoard} .glim-pan-box`, (b) => b.scrollWidth > b.clientWidth + 1);
  checks.check('Touch hochkant: Gruppe „Möbel“ per Tippen, nur Möbel-Rezepte, Ziele ≥ 44 px, kein waagrechter Überlauf',
    shownB.includes('recipe.chair') && !shownB.includes('recipe.candle') && sizes.every(([w, h]) => w >= 44 && h >= 44) && !overflow, JSON.stringify({ n: shownB.length, small: sizes.filter(([w, h]) => w < 44 || h < 44), overflow }));
  await shot(B, 'werkbank-touch-hoch');
  await B.page.setViewportSize({ width: 844, height: 390 });
  await B.page.tap('.win[data-app="glimmer"] .glim-turn [data-act="sideways"]');      // „Bitte hochkant“ (B15): trotzdem weiter
  await frames(B, 4);
  const overflowQ = await B.page.$eval(`${craftBoard} .glim-pan-box`, (b) => b.scrollWidth > b.clientWidth + 1);
  const lastRecipe = B.page.locator(`${craftBoard} [data-act="recipe"]`).last();
  await lastRecipe.scrollIntoViewIfNeeded();
  await lastRecipe.tap();
  const picked = await until(B, () => document.querySelector('.win[data-app="glimmer"] [data-view="craft"]')?.dataset.sel ?? null, null, 2000);
  checks.check('Touch quer: kein waagrechter Überlauf, letztes Rezept der Gruppe erreichbar', !overflowQ && /^recipe:/.test(picked ?? ''), JSON.stringify({ overflowQ, picked }));
  await shot(B, 'werkbank-touch-quer');
  await B.page.keyboard.press('Escape');
}

// =====================================================================================================================
// 7G · Küche, Werkzeug, Vorkommen
// Prüfhilfen: Goldtee (Licht) und Kohlrouladen (Ausdauer) und ein Tisch im Gepäck, beide Figuren ohne Kraft (sonst Küche, Feld
// und ein langer Tag).
const KIT_7G = { 'item.food.golden_tea': 1, 'item.food.cabbage_rolls': 1, 'block.table': 1 };
async function scene7g(A, B) {
  const pair = [A, B];
  await Promise.all(pair.map((p, i) => walk(p, MEADOW[i])));
  // Ohne Kraft: Abbauen lehnt ab, das HUD sagt warum
  const ground = await dbg(B, (d) => { const [x, y, z] = d.me().pos.map(Math.floor); return [x + 2, y - 1, z]; });
  await face(B, [ground[0] + 0.5, ground[1] + 0.99, ground[2] + 0.5]);
  assert.ok(await until(B, (d, c) => d.target()?.hit?.join() === c.join(), ground), 'Ziel zum Abbauen');
  const before = await dbg(B, (d) => d.lastResult()?.actionId ?? -1);
  await canvas(B).click();
  const res = await until(B, (d, prev) => { const r = d.lastResult(); return r && r.actionId !== prev ? r : null; }, before, 4000);
  const status = await until(B, () => document.querySelector('.win[data-app="glimmer"] .glim-hud-status.is-on')?.textContent?.trim() || null, null, 2000);
  const sameBlock = await Promise.all(pair.map((p) => dbg(p, (d, c) => d.block(...c), ground)));
  checks.check('ohne Kraft: Abbauen abgelehnt (no_energy), das HUD nennt den Grund, der Block bleibt auf beiden Geräten',
    res?.accepted === false && res.reason === 'no_energy' && /Kraft/.test(status ?? '') && sameBlock[0] === sameBlock[1] && sameBlock[0] !== 'block.air',
    JSON.stringify({ res, status, sameBlock }));
  // Tisch setzen, Goldtee am Tisch (Licht), Kohlrouladen am selben Tisch (Ausdauer, gemeinsam gegessen)
  const [table] = await freeCells(A, 1);
  assert.ok(table, 'freie Zelle für den Tisch');
  await placeBlock(pair, A, 'block.table', table, 'Tisch gesetzt');
  // Erst Nacht (Uhr vorgestellt, Prüfhilfe), dann essen: die Stärke hält vier Minuten, ein Sprung der Uhr danach ließe sie
  // ablaufen. So zeigt das Bild das eigene Licht im Dunkeln.
  await dbg(A, async (d) => {
    const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href);
    d.setClock(clockFor(dayLengthOf(d.records())).tickAt(d.time().day, 22, 0));
  });
  for (const p of pair) assert.ok(await until(p, (d) => d.time().hour >= 22, null, 8000), 'Nacht');
  const eatAt = async (p, item, label) => {
    await hold(p, item);
    await face(p, [table[0] + 0.5, table[1] + 0.9, table[2] + 0.5]);
    const u = await until(p, (d, c) => { const x = d.use(); return x?.kind === 'food.eat' && x.payload?.pos?.join() === c.join() ? x : null; }, table, 3000);
    checks.check(`${label}: „Benutzen“ isst am Tisch (food.eat mit pos)`, !!u, JSON.stringify(u ?? await dbg(p, (d) => d.use())));
    await oneSound(pair, 'food.eat', () => confirmed(p, () => p.page.keyboard.press('KeyQ')), label);
  };
  await eatAt(A, 'item.food.golden_tea', 'Goldtee am Tisch');
  const me = await dbg(A, (d) => d.actorId);
  const buffs = await Promise.all(pair.map((p) => until(p, (d, id) => d.records().buff?.[id] ?? null, me, 4000)));
  checks.check('Stärke „Eigenes Licht“ auf beiden Geräten', buffs.every((b) => b?.kind === 'light') && buffs[0].until === buffs[1].until, JSON.stringify(buffs));
  const pill = await until(A, () => { const e = document.querySelector('.win[data-app="glimmer"] [data-glim-buff]'); return e && !e.hidden ? { ...e.dataset, text: e.textContent.trim() } : null; }, null, 3000);
  checks.check('HUD zeigt die laufende Stärke mit Restzeit', pill?.kind === 'light' && /^Eigenes Licht · \d+:\d\d$/.test(pill.text), JSON.stringify(pill));
  await eatAt(B, 'item.food.cabbage_rolls', 'Kohlrouladen am selben Tisch');
  const meals = await Promise.all(pair.map((p) => until(p, (d) => { const m = d.records().meal ?? {}; const v = Object.values(m); return v.length === 2 && v.every((x) => Number.isSafeInteger(x.shared)) ? m : null; }, null, 4000)));
  checks.check('gemeinsam am selben Tisch gegessen: beide bekommen den Bonus, auf beiden Geräten', meals.every(Boolean) && JSON.stringify(meals[0]) === JSON.stringify(meals[1]), JSON.stringify(meals[0]));
  const stamina = await dbg(B, (d) => d.records().buff?.[d.actorId]?.kind ?? null);
  checks.check('Stärke „Ausdauer“ bei der anderen', stamina === 'stamina', String(stamina));
  await face(B, (await dbg(A, (d) => d.me().pos)).map((v, i) => v + (i === 1 ? 1 : 0)));
  await frames(B, 6);
  await shot(B, 'licht-der-staerke-gast');
  const aPos = await dbg(A, (d) => d.me().pos);
  const lit = await Promise.all(pair.map((p) => until(p, (d, at) => d.lights().find((l) => l.radius === 12 && Math.hypot(l.pos[0] - at[0], l.pos[2] - at[2]) < 2) ?? null, aPos, 3000)));
  checks.check('Licht der Stärke an der Figur auf beiden Geräten (Punktlicht Reichweite 12 statt des schwachen eigenen Lichts)',
    lit.every((l) => l && l.strength === 0.9), JSON.stringify(lit));
  // Die Meldung steht je nach Länge gut drei Sekunden (ui/hud.js setStatus), die Szene ist bis hier oft schneller. Darum
  // bis fünf Sekunden warten. Eine spätere andere Meldung darf stehen, es zählt der Text.
  const statusB = await until(B, () => {
    const text = document.querySelector('.win[data-app="glimmer"] .glim-hud-status.is-on')?.textContent?.trim() ?? '';
    return /fehlt dir die Kraft/.test(text) ? null : text || '(keine Meldung)';
  }, null, 5000);
  checks.check('die Meldung „fehlt die Kraft“ blendet nach kurzer Zeit aus', !!statusB, String(statusB));
  metrics.buff7g = { pill, buffs, meals: meals[0] };
}

// =====================================================================================================================
// 7M · Karte und Geschichte
async function scene7m(A, B) {
  const pair = [A, B];
  await Promise.all(pair.map((p, i) => walk(p, MEADOW[i])));
  const seen = await Promise.all(pair.map((p) => until(p, (d) => d.records().mapSeen?.main ?? null, null, 6000)));
  checks.check('besuchte Flächen (mapSeen) auf beiden Geräten gleich', seen.every(Boolean) && JSON.stringify(seen[0]) === JSON.stringify(seen[1]), String(seen[0]?.ground?.length));
  // Tagebuch, Karte: Bild fertig, Stelle wählen, markieren
  await A.page.keyboard.press('KeyJ');
  await node(A, journal).waitFor();
  await command(A, 'tab-map').click();
  const ready = await A.page.waitForFunction((w) => document.querySelector(`${w} .glim-journal-frame`) && !document.querySelector(`${w} [data-view="map-pending"]`), WIN, { timeout: 20000 }).then(() => true, () => false);
  checks.check('Karte im Tagebuch mit Geländebild (Maler fertig)', ready);
  const lore = await command(A, 'tab-lore').isVisible();
  checks.check('Welt ohne Wildnis (Generator 1): Reiter „Inschriften“ für die aus den Kapiteln (G3)', lore === true, String(lore));
  await shot(A, 'karte');
  const frame = A.page.locator(`${WIN} .glim-journal-frame`);
  const box = await frame.boundingBox();
  await A.page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.5);
  const name = command(A, 'map-mark-name');
  await name.fill('Pilze am Bach');
  await oneSound(pair, 'ui.tap', () => confirmed(A, () => command(A, 'map-mark').click()), 'Markierung setzen');
  const marks = await Promise.all(pair.map((p) => until(p, (d) => { const m = Object.values(d.records().mapMark ?? {}); return m.length ? m : null; }, null, 4000)));
  checks.check('Markierung auf beiden Geräten', marks.every((m) => m?.length === 1 && m[0].name === 'Pilze am Bach'), JSON.stringify(marks[0]));
  await shot(A, 'markierung');
  await command(A, 'close').click();
  // Die andere sieht sie im Tagebuch
  await B.page.keyboard.press('KeyJ');
  await node(B, journal).waitFor();
  await command(B, 'tab-map').click();
  const listB = await until(B, (d, w) => document.querySelector(`${w} [data-view="marks"]`)?.textContent ?? null, WIN, 4000);
  checks.check('die andere sieht die Markierung in ihrer Liste', /Pilze am Bach/.test(listB ?? ''), listB ?? '');
  await shot(B, 'markierung-gast');
  // Umbenennen bei der anderen
  const id = marks[0][0].id;
  await command(B, `map-rename-${id}`).click();
  await command(B, 'map-rename-name').fill('Steinpilze');
  await oneSound(pair, 'ui.tap', () => confirmed(B, () => command(B, 'map-rename-save').click()), 'Markierung umbenennen');
  const renamed = await Promise.all(pair.map((p) => until(p, (d, i) => d.records().mapMark?.[i]?.name === 'Steinpilze', id, 4000)));
  checks.check('umbenannt auf beiden Geräten', renamed.every(Boolean));
  await command(B, 'close').click();
  // Rezeptsperre der Freundschaft: Honigmilch an der Werkbank gesperrt (Anselm hat noch keinen Ruf)
  const locked = await dbg(A, async (d) => {
    const { friendRecipeLock } = await import(new URL('assets/js/os/store/apps/glimmer/sim/village.js', document.baseURI).href);
    return friendRecipeLock('recipe.food.honey_milk', d.records());
  });
  checks.check('Rezept der Freundschaft ohne Ruf gesperrt (Satz für die Werkbank)', /Ruf/.test(locked), locked);
  const stones = await Promise.all(pair.map((p) => until(p, (d) => d.stone(), null, 3000)));
  checks.check('Steinhälften leuchten nah beieinander auf beiden Geräten', stones.every((v) => v > 0.5 && v <= 1) && stones[0] === stones[1], JSON.stringify(stones));
  // Bild: die andere schaut A an, A in der Ich-Sicht (sonst verdeckt die eigene Figur die nahe Partnerin)
  // A tritt dafür zwei Schritte zurück (vier Blöcke Abstand, die Steinhälften leuchten weiter über der Hälfte).
  await walk(A, [MEADOW[0][0] + 2, MEADOW[0][1], MEADOW[0][2]]).catch((e) => note(`Schritt zurück: ${e.message}`));
  const aPos = await dbg(A, (d) => d.me().pos);
  await face(B, [aPos[0], aPos[1] + 1.5, aPos[2]]);
  await dbg(A, (d) => d.stage.camera.setMode('first'));
  await frames(A, 4);
  const bPos = await dbg(A, (d) => d.other().pos);
  await face(A, [bPos[0], bPos[1] + 1.15, bPos[2]]);
  await frames(A, 6);
  await shot(A, 'steinhaelften');
  await dbg(A, (d) => d.stage.camera.setMode('shoulder'));
  metrics.map7m = { seenBytes: seen[0]?.ground?.length ?? 0, marks: marks[0] };
}

// =====================================================================================================================
const closedLogs = [];
/** Je Szene ein frisches Paar Store-Profile (die vorigen schließen, ihre Konsole bleibt im Protokoll). */
async function freshPair(tag, { touchB = false } = {}) {
  for (const p of profiles.splice(0)) { closedLogs.push(...p.logs); await p.close(); }
  note(`Szene ${tag}`);
  return [await setup('a-' + tag), await setup('b-' + tag, touchB ? { hasTouch: true } : {})];
}
try {
  if (scenes.has('7k')) {
    const [A, B] = await freshPair('7k');
    const file = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    const altwald = file.world.records.story.altwald;
    // Prüfhilfe: das Kapitel Altwald steht wieder am Wächterschritt, damit der Wurzelwächter als Figur am Schrein steht
    file.world.records.story.altwald = { ...altwald, step: 'waechter', done: ['start', 'bruecke', 'schrein'] };
    await start(A, B, JSON.stringify(file), file.world.worldId);
    await scene7k(A, B);
  }
  if (scenes.has('7n')) {
    const [A, B] = await freshPair('7n');
    await scene7nNew(A, B);
    const [C, D] = await freshPair('7n-dorf');
    const file = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    // Prüfhilfe: die Weste aus Fabius' Wagen liegt im Gepäck beider Figuren (Kauf im Laden prüft 3i)
    for (const inv of Object.values(file.world.records.inventory)) inv.items['item.wear.weste'] = 1;
    await start(C, D, JSON.stringify(file), file.world.worldId);
    await scene7nVillage(C, D);
  }
  if (scenes.has('7b')) {
    const [A, B] = await freshPair('7b', { touchB: true });
    const file = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    // Prüfhilfe: Putz, Sonnenblume, Honig, Glas und Kupfer im Gepäck (sonst aus Laden, Feld und Schmiede)
    for (const inv of Object.values(file.world.records.inventory)) for (const [id, n] of Object.entries(KIT_7B)) inv.items[id] = (inv.items[id] || 0) + n;
    await start(A, B, JSON.stringify(file), file.world.worldId);
    await scene7b(A, B);
  }
  if (scenes.has('7g')) {
    const [A, B] = await freshPair('7g');
    const file = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    // Prüfhilfen: Gerichte mit Stärke und ein Tisch im Gepäck, beide Figuren ohne Kraft
    for (const inv of Object.values(file.world.records.inventory)) for (const [id, n] of Object.entries(KIT_7G)) inv.items[id] = (inv.items[id] || 0) + n;
    file.world.records.energy = Object.fromEntries(Object.keys(file.world.records.inventory).map((id) => [id, { value: 0, max: 100 }]));
    await start(A, B, JSON.stringify(file), file.world.worldId);
    await scene7g(A, B);
  }
  if (scenes.has('7m')) {
    const [A, B] = await freshPair('7m');
    const file = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    await start(A, B, JSON.stringify(file), file.world.worldId);
    await scene7m(A, B);
  }
  if (scenes.has('7f')) {
    const [A, B] = await freshPair('7f');
    const file = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    // Prüfhilfen: das Finale ist mit dem Abspann abgeschlossen (wie nach 6fin), beide Figuren tragen Saat, Setzling, Dünger
    // und eine Glimmerbeere im Gepäck (sonst aus Rosweths und Fabius' Laden)
    file.world.records.story.finale = FINALE_DONE;
    for (const inv of Object.values(file.world.records.inventory)) for (const [id, n] of Object.entries(KIT_7F)) inv.items[id] = (inv.items[id] || 0) + n;
    await start(A, B, JSON.stringify(file), file.world.worldId);
    await scene7f(A, B);
  }
} catch (error) {
  metrics.error = portable(error.stack ?? error.message);
  checks.check(portable(error.message), false);
  for (const [i, p] of profiles.entries()) await shot(p, `fehler-${i}`);
} finally {
  const logs = [...closedLogs, ...profiles.flatMap((p) => p.logs)].map(portable);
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
