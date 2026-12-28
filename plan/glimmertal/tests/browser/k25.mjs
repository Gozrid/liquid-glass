// k25.mjs — Glimmertal, Korrekturen W5, G16, W7 und W9 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
// W6 und alle Zahlen prüft unit/k25.test.mjs, die Kampfwerte misst tests/kampf.mjs.
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8125 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k25.mjs [ballon] [nacht]
//
//   ballon   Frage und Zustimmung am Korb in beide Richtungen, Meldung in allen Formaten, „Zum Hof zurück“ im Spielmenü am Computer, Tablet und
//            Handy, Satz über die andere auf den Inseln, Alleinfahrt „zu {Name}“
//   nacht    ein echter Schatten fällt dem Schwert, einer dem Faden zum Opfer: je ein Glimmerfunke für die Figur, die es war
import fs from 'node:fs';
import path from 'node:path';
import { answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { aimCell, lookAt, statusText } from './6i-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { travelCells } = await import(mod('glimmer/sim/story.js'));
const { FUNKE } = await import(mod('glimmer/content/creatures.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k25', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], metrics = {};
const browser = await launch();
const NAMES = { 1: 'Lena', 2: 'Tom' };
const FORMATS = { tablet: [1180, 820], 'tablet-hoch': [820, 1180], hoch: [390, 844], quer: [844, 390] };
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 76 });
const key = (p, code) => p.page.keyboard.press(code).then(() => sleep(250));
const tap = (p, sel) => { const n = p.page.locator(`${WIN} ${sel}`).first(); return p.tablet ? n.tap() : n.click(); };
const text = (p, sel) => p.page.evaluate(([w, s]) => { const e = document.querySelector(`${w} ${s}`); return e?.getClientRects().length ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, [WIN, sel]);
const hint = (p) => text(p, '[data-glim-hint]');
async function settle(read, good, timeout = 5000) {
  const end = Date.now() + timeout;
  for (;;) { const now = await read(); if (good(now) || Date.now() > end) return now; await sleep(40); }
}
/** Flächen, Anzeigen und Leiste, die ein Kasten berührt. */
const touching = (p, sel) => p.page.evaluate(([w, s]) => {
  const el = document.querySelector(`${w} ${s}`);
  if (!el?.getClientRects().length) return ['nicht zu sehen'];
  const a = el.getBoundingClientRect(), win = document.querySelector(`${w} .glim-play`).getBoundingClientRect(), hit = [];
  if (a.left < win.left || a.right > win.right || a.top < win.top || a.bottom > win.bottom) hit.push('Rand');
  for (const x of document.querySelectorAll(`${w} :is(.glim-touch button, .glim-hud-pill, .glim-hud-journal, .glim-hud-step, .glim-hud-form, .glim-hud-slot, .glim-hud-status.is-on, .glim-hud-hint, .glim-hud-invite)`)) {
    if (x === el || el.contains(x) || x.contains(el)) continue;
    const b = x.getBoundingClientRect();
    if (b.width && !(b.left >= a.right || b.right <= a.left || b.top >= a.bottom || b.bottom <= a.top)) hit.push(x.dataset.act || x.className);
  }
  return hit;
}, [WIN, sel]);

async function pairIn(world) {
  const pair = [];
  for (const [i, size] of [{ width: 1280, height: 800 }, { width: 1180, height: 820, hasTouch: true }].entries()) {
    const p = await openContext(browser, { ...size, tag: `${'AB'[i]}: ` });
    p.tablet = !!i;
    p.tag = 'AB'[i];
    p.page.setDefaultTimeout(12000);
    pair.push(p);
    await devApp(p.page);
    await stateIs(p, 'menu');
  }
  const [A, B] = pair;
  await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k25.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
  await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click();
  await answerFigure(A.page);
  await B.page.click(way('join'));
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(A); await loaded(B);
  return pair;
}
async function part(name, world, fn) {
  if (only.length && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now();
  let pair = [];
  try {
    pair = await pairIn(world());
    await fn(...pair);
    t.check(`${name}: beide Welten sind danach gleich`, !!await sameLive(...pair));
  } catch (err) {
    t.check(`${name}: ohne Abbruch`, false, err.stack);
    for (const p of pair) await shot(p, `abbruch-${name}-${p.tag}`).catch(() => {});
  }
  metrics[`${name}Sekunden`] = Math.round((Date.now() - t0) / 1000);
  for (const p of pair) { logs.push(...p.logs); await p.close(); }
}
const sorted = (s) => { s.blockEdits.sort((x, y) => x.pos[0] - y.pos[0] || x.pos[1] - y.pos[1] || x.pos[2] - y.pos[2]); return s; };

const invite = (p) => text(p, '[data-glim-invite]');
const use = (p) => (p.tablet ? tap(p, '.glim-touch-btn[data-act="use"]') : p.page.keyboard.press('KeyQ')).then(() => sleep(250));
const items = (p, id) => dbg(p, (d, id) => d.records().inventory[d.actorId].items[id] ?? 0, id);
const size = async (p, name) => { const [width, height] = FORMATS[name]; await p.page.setViewportSize({ width, height }); await sleep(700); };
const heights = (p) => dbg(p, (d) => [d.me().pos[1], d.other().pos[1]].map((v) => Math.round(v * 10) / 10));
const TAL = 20, OBEN = 45;

// ---------- W7 und W9 ----------
const at = {};
function balloonWorld() {
  const s = playedWorld('finale', 'aufstieg', { hour: 10, names: NAMES }), w = open(s);
  for (const id of ['korb-tal', 'korb-inseln']) at[id] = w.anchor('himmelsinseln', id);
  travelCells((p) => w.world.getBlock(...p), w.blocks, at['korb-inseln'], 2).forEach((c, i) => { s.actors[w.ids[i]].pos = [c[0] + 0.5, c[1], c[2] + 0.5]; });
  return sorted(s);
}
/** Spielmenü öffnen, den Eintrag prüfen, in den Formaten ablichten. */
async function homeEntry(p, formats) {
  if (p.tablet) await tap(p, '.glim-hud [data-act="menu"], .glim-touch [data-act="menu"]'); else await p.page.keyboard.press('Escape');
  const entry = p.page.locator(`${WIN} .glim-panel [data-act="home"]`);
  await entry.waitFor({ timeout: 6000 });
  for (const name of formats) {
    if (FORMATS[name]) await size(p, name);
    await entry.scrollIntoViewIfNeeded(); await sleep(150);
    const seen = await entry.evaluate((e, w) => {
      const r = e.getBoundingClientRect(), win = document.querySelector(`${w} .glim-over`).getBoundingClientRect(), mid = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { text: e.innerText.replace(/\s+/g, ' '), h: Math.round(r.height), inside: r.left >= win.left && r.right <= win.right && r.top >= win.top && r.bottom <= win.bottom, front: e.contains(mid), fits: e.scrollWidth <= e.clientWidth };
    }, WIN);
    t.check(`W9 · ${p.tag} · ${name}: Eintrag mit Zusatz, ganz im Bild und tippbar`, seen.text === 'Zum Hof zurück Wenn du feststeckst: Du stehst sofort wieder am Hof.' && seen.h >= 48 && seen.inside && seen.front && seen.fits, J(seen));
    await shot(p, `menue-${name}`);
  }
  return entry;
}
await part('ballon', balloonWorld, async (A, B) => {
  const floor = (id) => [at[id][0], at[id][1] - 1, at[id][2]];
  for (const [asks, joins, from, y, goal] of [[A, B, 'korb-inseln', OBEN, TAL], [B, A, 'korb-tal', TAL, OBEN]]) {
    const who = asks === A ? 'Lena' : 'Tom', other = asks === A ? 'Tom' : 'Lena', key = joins.tablet ? 'Fläche „Benutzen“' : 'Taste Q';
    await aimCell(asks, floor(from));
    const before = await settle(() => hint(asks), (x) => x.includes('Fahren'));
    t.check(`W7 · ${from}: am Korb steht „Fahren“`, before.includes('Fahren'), J(before));
    await dbg(joins, (d) => d.look(d.me().yaw, 0.9));              // schaut in den Himmel, nicht auf den Korb
    const t0 = Date.now();
    await use(asks);
    const want = `${who} möchte losfahren. ${key} fährt mit.`, says = await settle(() => invite(joins), Boolean, 4000);
    (metrics.meldungMs ??= {})[from] = Date.now() - t0;
    t.check(`W7 · ${from}: die andere liest die Frage`, says === want, J(says));
    const waits = await settle(() => hint(asks), (x) => x.includes('Warte auf'), 3000);
    t.check(`W7 · ${from}: wer fragt, liest „Warte auf ${other}.“`, waits.includes(`Warte auf ${other}.`), J(waits));
    t.check(`W7 · ${from}: der erste Druck bewegt niemanden`, J(await heights(A)) === J([y, y]), J(await heights(A)));
    t.check(`W7 · ${from}: der Hinweis liegt auf keiner Anzeige`, !(await touching(asks, '[data-glim-hint]')).length, J(await touching(asks, '[data-glim-hint]')));
    await shot(asks, `frage-${asks.tag}`);
    if (joins.tablet) {
      for (const name of Object.keys(FORMATS)) {
        await size(joins, name);
        if (name === 'quer') t.check('W7 · quer: „Bitte hochkant“ steht über allem', await joins.page.locator(`${WIN} .glim-turn`).count() === 1);
        else { const hits = await touching(joins, '[data-glim-invite]'); t.check(`W7 · ${name}: die Meldung liegt auf keiner Fläche`, !hits.length, J(hits)); }
        await shot(joins, `meldung-${name}`);
      }
      await size(joins, 'tablet');
    } else await shot(joins, 'meldung-computer');
    await use(joins);
    const there = await Promise.all([A, B].map((p) => until(p, (d, y) => Math.abs(d.me().pos[1] - y) < 1 && Math.abs(d.other().pos[1] - y) < 1, goal, 15000)));
    t.check(`W7 · ${from}: nach dem zweiten Druck fahren beide, auch mit Blick in den Himmel`, there.every(Boolean), J(await heights(A)));
    t.check(`W7 · ${from}: danach steht keine Meldung mehr`, await settle(() => invite(joins), (x) => !x, 3000) === '');
    await sleep(1000);
  }
  // W9 am Computer, und der Satz über die andere auf den Inseln (W7)
  const stock = (p) => dbg(p, (d) => JSON.stringify([d.records().inventory[d.actorId].items, d.records().energy?.[d.actorId] ?? null, d.records().fight?.[d.actorId] ?? null]));
  const had = await stock(A), upstairs = await dbg(A, (d) => [...d.other().pos]);
  await (await homeEntry(A, ['computer'])).click();
  const home = await until(A, (d) => (d.me().pos[1] < 30 ? [...d.me().pos] : null), null, 6000);
  t.check('W9 · A steht wieder am Hof, die andere bleibt oben', !!home && Math.hypot(home[0], home[2]) < 40 && J(await dbg(A, (d) => [...d.other().pos])) === J(upstairs), J(home));
  t.check('W9 · Kraft, Mut und Gegenstände gleich', await stock(A) === had);
  const said = await settle(() => statusText(A), Boolean, 3000);
  t.check('W7 · A liest, wo die andere ist', said === 'Tom ist noch auf den Himmelsinseln. Der Ballon hinter dem Hof bringt dich hin.', J(said));
  await shot(A, 'satz-inseln');
  // Alleinfahrt
  await aimCell(B, floor('korb-inseln'));
  const solo = await settle(() => hint(B), (x) => x.includes('zu Lena'));
  t.check('W7 · am Korb steht „Fahren · zu Lena“', solo.includes('Fahren · zu Lena'), J(solo));
  await shot(B, 'allein');
  const stays = await dbg(A, (d) => [...d.me().pos]);
  await use(B);
  t.check('W7 · ein Druck bringt B allein ins Tal', !!await until(B, (d) => d.me().pos[1] < 22, null, 6000) && J(await dbg(A, (d) => [...d.me().pos])) === J(stays), J(await heights(B)));
  await sleep(800);
  await (await homeEntry(B, ['hoch', 'tablet-hoch', 'tablet'])).tap();
  t.check('W9 · B steht am Hof neben A', !!await until(B, (d) => Math.hypot(d.me().pos[0] - d.other().pos[0], d.me().pos[2] - d.other().pos[2]) < 6, null, 6000), J(await dbg(B, (d) => [d.me().pos, d.other().pos])));
  await sleep(500);
});

// ---------- W5 und G16 ----------
const SWORD = 'item.weapon.sword.copper';
/** Nachts auf einer ebenen Wiese südlich des Hofs, jede Figur mit Schwert, der Faden ist da. */
function nightWorld() {
  const s = playedWorld('prolog', 'frei', { hour: 21, names: NAMES, peaceful: false }), w = open(s), get = (x, y, z) => w.world.getBlock(x, y, z);
  const flat = (x, z) => { for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) { if (get(x + dx, 19, z + dz) !== 'block.grass') return false; for (let y = 20; y < 26; y++) if (get(x + dx, y, z + dz) !== 'block.air') return false; } return true; };
  let spot = null;
  for (let z = 50; z < 90 && !spot; z++) for (let x = -40; x < 50 && !spot; x++) if (flat(x, z)) spot = [x, 20, z];
  if (!spot) for (let z = -70; z < -24 && !spot; z++) for (let x = -60; x < 0 && !spot; x++) if (flat(x, z)) spot = [x, 20, z];
  if (!spot) throw new Error('keine ebene Wiese');
  metrics.wiese = spot;
  s.records.ability = { ...s.records.ability, thread: { from: 'prolog' } };
  for (const [i, id] of w.ids.entries()) {
    s.actors[id].pos = [spot[0] - 0.5 + i * 2, 20, spot[2] + 0.5];
    s.records.inventory[id] = { items: { [SWORD]: 1 }, bar: [SWORD, null, null, null, null, null, null, null, null] };
  }
  return sorted(s);
}
/** Nächster Schatten im Bild: Mitte und Boden darunter. */
const shadow = (p) => dbg(p, (d) => {
  const me = d.me().pos;
  return (d.scene()?.props ?? []).filter((x) => x.kind === 'creature' && x.type === 'schatten')
    .map((x) => ({ id: x.id, center: [x.pos[0], x.pos[1] + (x.lift || 0) + 0.55, x.pos[2]], foot: [x.pos[0], me[1] + 0.02, x.pos[2]], dist: Math.hypot(x.pos[0] - me[0], x.pos[2] - me[2]) })).sort((a, b) => a.dist - b.dist)[0] ?? null;
});
await part('nacht', nightWorld, async (A, B) => {
  await A.page.keyboard.press('Digit1');
  let blows = 0, first = null;
  const end = Date.now() + 90000;
  while (Date.now() < end && !await items(A, FUNKE)) {
    const c = await shadow(A);
    if (!c || c.dist > 2.8) { await sleep(120); continue; }
    await lookAt(A, c.center);
    if (!await until(A, (d, id) => d.sight().creature === id, c.id, 400)) continue;
    const n = await dbg(A, (d) => d.lastResult()?.actionId ?? -1);
    await dbg(A, (d) => d.act('break'));
    const r = await until(A, (d, n) => { const x = d.lastResult(); return x && x.actionId !== n && !d.pending() ? x : null; }, n, 3000);
    if (r?.accepted) { blows += 1; if (!first) { first = c.id; await shot(A, 'nacht-schlag'); } }
    await sleep(420);
  }
  metrics.schlaege = blows;
  t.check('W5 · der Schatten fällt, und A hat einen Funken', await items(A, FUNKE) === 1 && blows >= 2, J({ blows, funken: await items(A, FUNKE) }));
  const spark = await items(B, FUNKE), stop = Date.now() + 120000;
  let asked = null, seconds = null;
  while (Date.now() < stop && await items(B, FUNKE) === spark) {
    const c = await shadow(B);
    if (!c || c.dist > 9) { await sleep(120); continue; }
    if (await dbg(B, (d, id) => d.records().creature?.[id]?.lit ?? 0, c.id) === 0) {
      await lookAt(B, c.foot);
      await dbg(B, (d, target) => d.request('thread.hold', { target }), c.foot);
      asked ??= Date.now();
    } else if (!seconds) { seconds = (Date.now() - asked) / 1000; await shot(B, 'heimleuchten'); }
    await sleep(500);
  }
  t.check('G16 · der Faden löst den Schatten, und B bekommt einen Funken', await items(B, FUNKE) === spark + 1, J(await dbg(B, (d) => [d.lastResult(), d.records().creature])));
  for (const p of [A, B]) {
    const says = await settle(() => statusText(p), (x) => x.includes('Licht'), 3000);
    t.check(`G16 · ${p.tag} liest den Satz`, says === 'Der Schatten hat sein Licht wiedergefunden.', J(says));
  }
  await shot(B, 'heimgeleuchtet');
  metrics.sekundenBisLicht = seconds;
});

fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J({ ...metrics, zeilen: t.lines }, null, 1)}\n`);
const failed = t.done(logs);
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
