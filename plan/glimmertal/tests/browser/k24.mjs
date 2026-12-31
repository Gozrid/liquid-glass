// k24.mjs — Glimmertal, Korrekturen W1, W4 und W8 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8124 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k24.mjs [wasser] [fund]
//
// wasser: A läuft vom Steg am Spiegelsee ins Becken, B fällt in die obere Kammer. Beide lesen den Hinweis, tauchen mit der Taste und dem Knopf auf
//   und steigen aus. Neue Welt mit Generator 3
// fund: Die Nacht zum Tag 6 bringt Kiste, Satz auf der Morgenkarte und Kreis auf der Karte (vier Formate). B geht hin und öffnet sie, der Kreis
//   verschwindet auf beiden Geräten. Tag 7 schweigt, Tag 10 löst die alte Kiste ab
import fs from 'node:fs';
import path from 'node:path';
import { answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, walkTo, way } from './1i-licht-mess.mjs';
import { aim } from './2i-hof-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { REGIONS } = await import(mod('glimmer/content/catalog.js'));
const { FIND_LOOT } = await import(mod('glimmer/content/lore.js'));
const { createFindSystem } = await import(mod('glimmer/sim/finds.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k24', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], metrics = {};
const browser = await launch();
const SIZES = { computer: { width: 1280, height: 800 }, tablet: { width: 1180, height: 820 }, hoch: { width: 390, height: 844 }, quer: { width: 844, height: 390 } };
const NOTE = 'In der Ferne hat etwas gefunkelt. Schaut auf die Karte.', CHEST = 'block.former_cache';
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 78 });
const tap = (p, sel) => { const n = p.page.locator(`${WIN} ${sel}`).first(); return p.tablet ? n.tap() : n.click(); };
const clockAt = (s, day, hour, min) => { s.clock.tick = tickAt(day, hour, min); for (const k of ['calendar', 'farmday', 'tradeday']) s.records[k] = { main: { day } }; };
const clock = (A, B, day, hour, min = 0) => { const tick = tickAt(day, hour, min); return dbg(A, (d, tick) => d.setClock(tick), tick).then(() => until(B, (d, tick) => d.tick() >= tick, tick)); };
const card = async (p, day) => {
  const sel = `${WIN} [data-glim-summary][data-day="${day}"]`;
  await p.page.locator(sel).waitFor({ timeout: 20000 });
  return p.page.evaluate((sel) => [...document.querySelectorAll(`${sel} [data-part="notes"] p`)].map((n) => n.textContent), sel);
};
const dismiss = async (p) => { await tap(p, '[data-glim-summary] [data-act="close"]'); await p.page.locator(`${WIN} [data-glim-summary]`).waitFor({ state: 'detached' }); };
const book = async (p) => {
  if (!await p.page.locator(`${WIN} [data-view="journal"][data-open="true"]`).count()) { if (p.tablet) await tap(p, '.glim-hud-journal'); else await p.page.keyboard.press('KeyJ'); }
  await p.page.locator(`${WIN} [data-key="tab-map"]`).click();
  await sleep(700);
};
const shut = (p) => p.page.locator(`${WIN} .glim-journal [data-key="close"]`).click();
/** Der Kreis im Bild: Mitte, Maße und ob er ganz im Kartenrahmen liegt, dazu die Zeile der Legende. */
const circle = (p) => p.page.evaluate((w) => {
  const pin = document.querySelector(`${w} [data-key="map-frame"] [data-kind="find"]`), row = document.querySelector(`${w} .glim-journal-legend [data-kind="find"]`);
  if (!pin) return null;
  const r = pin.getBoundingClientRect(), f = pin.parentElement.getBoundingClientRect();
  return { mitte: pin.dataset.pos.split(',').map(Number), b: Math.round(r.width), h: Math.round(r.height), drin: r.left >= f.left - 1 && r.right <= f.right + 1 && r.top >= f.top - 1 && r.bottom <= f.bottom + 1, zeile: row?.innerText.replace(/\s+/g, ' ').trim() ?? '' };
}, WIN);

async function part(name, build, fn, opt = {}) {
  if (only.length && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now(), pair = [];
  try {
    const world = build();
    for (const [i, size] of [SIZES.computer, { ...SIZES.tablet, hasTouch: true }].entries()) {
      const p = await openContext(browser, { ...size, tag: `${'AB'[i]}: `, ...opt });
      Object.assign(p, { tablet: !!i, tag: 'AB'[i] });
      p.page.setDefaultTimeout(12000);
      pair.push(p);
      await devApp(p.page);
      await stateIs(p, 'menu');
    }
    const [A, B] = pair;
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k24.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click();
    await answerFigure(A.page);
    await B.page.click(way('join'));
    if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
    await loaded(A); await loaded(B);
    await fn(A, B);
    t.check(`${name}: beide Welten sind danach gleich`, !!await sameLive(A, B));
  } catch (err) {
    t.check(`${name}: ohne Abbruch`, false, err.stack);
    for (const p of pair) await shot(p, `abbruch-${name}-${p.tag}`).catch(() => {});
  }
  metrics[`${name}Sekunden`] = Math.round((Date.now() - t0) / 1000);
  for (const p of pair) { logs.push(...p.logs); await p.close(); }
}

// ---------- W1 ----------
const pointer = (p, sel, type, id, x, y) => p.page.evaluate(([w, sel, type, id, x, y]) => {
  const el = document.querySelector(`${w} ${sel}`), r = el.getBoundingClientRect();
  el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: r.left + (x ?? r.width / 2), clientY: r.top + (y ?? r.height / 2), bubbles: true, cancelable: true }));
}, [WIN, sel, type, id, x, y]);
const swim = {
  // A mit Leertaste und W, B mit dem Knopf „Springen“ und dem linken Daumen
  up: (p, on) => (p.tablet ? pointer(p, '.glim-touch [data-act="jump"]', on ? 'pointerdown' : 'pointerup', 31) : p.page.keyboard[on ? 'down' : 'up']('Space')),
  walk: async (p, on) => {
    if (!p.tablet) return p.page.keyboard[on ? 'down' : 'up']('KeyW');
    if (!on) return pointer(p, '.glim-touch', 'pointerup', 32, 200, 440);
    await pointer(p, '.glim-touch', 'pointerdown', 32, 200, 520);
    return pointer(p, '.glim-touch', 'pointermove', 32, 200, 440);
  },
};
const y = (p) => dbg(p, (d) => d.me().pos[1]);
const lesson = (p) => p.page.evaluate((w) => { const n = document.querySelector(`${w} [data-glim-teach]:not([hidden])`); return n?.dataset.id === 'tauchen' ? n.innerText : ''; }, WIN);
let shift = [0, 0, 0];
await part('wasser', () => {
  const s = playedWorld('altwald', 'frei', { day: 3, hour: 10 });
  const own = s.places.find((p) => p.place.id === 'spiegelsee') ?? REGIONS.find((r) => r.place.id === 'spiegelsee');
  shift = own.origin.map((v, i) => v - REGIONS.find((r) => r.place.id === 'spiegelsee').origin[i]);
  const at = (p) => p.map((v, i) => v + shift[i]), [a, b] = open(s).ids;
  Object.assign(s.actors[a], { pos: at([0.5, 20, 50.5]) });
  Object.assign(s.actors[b], { pos: at([0.5, 20, 41.5]) });
  metrics.generator = s.generator;
  return s;
}, async (A, B) => {
  t.check('neue Geschichtswelt mit Generator 3', metrics.generator === 3, String(metrics.generator));
  for (const p of [A, B]) {
    const top = await y(p);
    await dbg(p, (d) => d.look(-Math.PI / 2, 0));
    await swim.walk(p, true);
    const low = await until(p, (d) => (d.me().pos[1] < 18.4 ? d.me().pos : null), null, 6000);
    const text = await (async () => { for (let i = 0; i < 80; i++) { const s = await lesson(p); if (s) return s; await sleep(50); } return ''; })();
    await swim.walk(p, false);
    t.check(`${p.tag} · fällt ins Wasser und liest, wie es wieder hinaufgeht`, !!low && text.includes(p.tablet ? 'Halte Springen gedrückt, um aufzutauchen.' : 'Halte die Leertaste gedrückt, um aufzutauchen.'), J({ top, low, text }));
    await shot(p, `wasser-hinweis-${p.tag}`);
    await sleep(1200);
    const ground = await y(p);
    await swim.up(p, true);
    const t0 = Date.now(), high = await until(p, (d, g) => d.me().pos[1] >= g + 1.5, ground, 3000);
    const ms = Date.now() - t0;
    await sleep(900);
    const held = await y(p);
    t.check(`${p.tag} · hält die Taste und taucht auf`, high === true && held > ground + 1.5, J({ ground, held, ms }));
    await shot(p, `wasser-oben-${p.tag}`);
    let out = null, tries = 0;
    for (let k = 0; k < 16 && !out; k++) {
      tries++;
      await dbg(p, (d, a) => d.look(a, 0), (k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI / 8 - Math.PI / 2);
      await swim.walk(p, true);
      // steht: Füße trocken und fester Boden darunter. Allein über den Rand hebt schon das Schwimmen
      out = await until(p, (d) => { const [x, y, z] = d.me().pos.map((v, i) => Math.floor(v + (i === 1 ? 0.01 : 0))); return d.me().pos[1] >= 19.99 && !d.waterAt(x, y, z) && d.block(x, y - 1, z) !== 'block.air' ? d.me().pos : null; }, null, 2600);
      await swim.walk(p, false);
    }
    await swim.up(p, false);
    await sleep(700);
    const dry = await dbg(p, (d) => { const [x, y, z] = d.me().pos.map(Math.floor); return { pos: d.me().pos, wasser: d.waterAt(x, y, z) }; });
    metrics[`ausstieg${p.tag}`] = { tries, ms, dry };
    t.check(`${p.tag} · steigt aus und steht wieder oben`, !!out && dry.pos[1] >= 19.99 && !dry.wasser, J(metrics[`ausstieg${p.tag}`]));
    await shot(p, `wasser-draussen-${p.tag}`);
  }
}, { hints: true });

// ---------- W8 ----------
const plan = {};
/** Wo die Nacht zu Tag day die Kiste hinlegt, gerechnet mit demselben System wie im Spiel. */
function findOn(s, day) {
  const w = open(s), state = { ...s, records: { ...s.records, calendar: { main: { day } } } };
  return createFindSystem({ places: w.setting.places }).run({ world: w.world, state })?.records[0].value.pos ?? null;
}
await part('fund', () => {
  const s = playedWorld('prolog', 'frei', { day: 5, hour: 10 }), [a, b] = open(s).ids, { world } = open(s);
  clockAt(s, 5, 1, 55);
  const pos = findOn(s, 6);
  if (!pos) throw new Error('kein Fund in der Prüfwelt');
  // zwei freie Stellen 8 bis 10 Blöcke entfernt, von denen ein ebener Weg zur Kiste führt
  const free = (x, y, z) => world.getBlock(x, y - 1, z) === 'block.grass' && [0, 1].every((h) => world.getBlock(x, y + h, z) === 'block.air');
  const spots = [];
  for (let k = 0; k < 64 && spots.length < 2; k++) for (const far of [8, 9, 10]) {
    const dir = [Math.cos(k * Math.PI / 32), Math.sin(k * Math.PI / 32)];
    let h = pos[1], ok = true;
    for (let r = 1; r <= far && ok; r += 0.5) { const [x, z] = [pos[0] + 0.5 + dir[0] * r, pos[2] + 0.5 + dir[1] * r].map(Math.floor); if (x === pos[0] && z === pos[2]) continue; const g = [h, h - 1, h + 1].find((v) => free(x, v, z)); if (g === undefined) ok = false; else h = g; }
    const spot = [Math.floor(pos[0] + 0.5 + dir[0] * far), h, Math.floor(pos[2] + 0.5 + dir[1] * far)];
    if (ok && spots.every((q) => Math.hypot(q[0] - spot[0], q[2] - spot[2]) > 1.5)) { spots.push(spot); break; }
  }
  if (spots.length < 2) throw new Error('kein ebener Weg zum Fund');
  [a, b].forEach((id, i) => { s.actors[id].pos = [spots[i][0] + 0.5, spots[i][1], spots[i][2] + 0.5]; });
  if (findOn(s, 6)?.join() !== pos.join()) throw new Error('der Fund liegt mit den Figuren anderswo');
  Object.assign(plan, { pos, spots });
  return s;
}, async (A, B) => {
  const { pos } = plan, loot = FIND_LOOT[1];
  for (const p of [A, B]) {
    const notes = await card(p, 6);
    t.check(`${p.tag} · die Morgenkarte am Tag 6 meldet den Fund`, notes.at(-1) === NOTE, J(notes));
    await shot(p, `fund-karte-${p.tag}`);
    await dismiss(p);
    const seen = await until(p, (d, pos) => d.block(...pos), pos);
    t.check(`${p.tag} · die Kiste liegt da, wo die Platzwahl sie hinlegt`, seen === CHEST && await dbg(p, (d) => d.records().find.main.n) === 2, J([pos, seen]));
  }
  for (const p of [A, B]) {
    for (const [name, size] of Object.entries(p.tablet ? { tablet: SIZES.tablet, hoch: SIZES.hoch, quer: SIZES.quer } : { computer: SIZES.computer })) {
      await p.page.setViewportSize(size);
      await sleep(500);
      if (name === 'quer') await p.page.locator(`${WIN} button`, { hasText: 'Trotzdem weiter' }).tap();      // Tafel „Bitte hochkant“
      await book(p);
      const c = await circle(p);
      const far = c && Math.hypot(c.mitte[0] - pos[0], c.mitte[2] - pos[2]);
      t.check(`Karte ${name}: ein runder Kreis, ganz im Bild, die Kiste liegt darin, aber nicht in der Mitte`, !!c && c.drin && Math.abs(c.b - c.h) <= 2 && c.b >= 12 && far > 2 && far < 12, J({ ...c, far }));
      t.check(`Karte ${name}: Die Zeile nennt keine Koordinaten`, !!c && /^Etwas glitzert hier/.test(c.zeile) && /irgendwo im Kreis$/.test(c.zeile), c?.zeile);
      await p.page.locator(`${WIN} [data-key="map-frame"]`).scrollIntoViewIfNeeded();
      await shot(p, `fund-kreis-${name}`);
      await shut(p);
    }
    if (p.tablet) await p.page.setViewportSize(SIZES.tablet);
  }
  const before = await dbg(B, (d) => d.items());
  const from = await dbg(B, (d) => d.me().pos), dx = from[0] - pos[0] - 0.5, dz = from[2] - pos[2] - 0.5, len = Math.hypot(dx, dz);
  await walkTo(B, [pos[0] + 0.5 + dx / len * 1.9, pos[1], pos[2] + 0.5 + dz / len * 1.9], { tol: 0.5, guest: true });
  await aim(B, [pos[0], pos[1] - 0.4, pos[2]]);
  const use = await until(B, (d) => (d.use()?.kind === 'cache.open' ? d.use() : null));
  await shot(B, 'fund-kiste-B');
  t.check('B · steht vor der Kiste und kann sie öffnen', !!use, J(await dbg(B, (d) => [d.use(), d.me().pos])));
  await tap(B, '.glim-touch-btn[data-act="use"]');
  const opened = await until(B, (d, k) => !!d.records().cache?.[k], pos.join());
  const after = await dbg(B, (d) => d.items());
  t.check('B · bekommt 2 Eisenbarren und 4 Glimmerfunken', opened === true && loot.every(([id, n]) => (after[id] ?? 0) - (before[id] ?? 0) === n), J(loot.map(([id]) => [id, before[id] ?? 0, after[id] ?? 0])));
  await sleep(300);
  await shot(B, 'fund-offen-B');
  for (const p of [A, B]) {
    await until(p, (d, k) => !!d.records().cache?.[k], pos.join());
    await book(p);
    t.check(`${p.tag} · der Kreis ist fort`, await circle(p) === null);
    await shut(p);
  }
  for (const day of [6, 7, 8, 9]) {
    await clock(A, B, day, 1, 58);
    for (const p of [A, B]) {
      const notes = await card(p, day + 1);
      if (day + 1 === 7) t.check(`${p.tag} · am Tag 7 steht nichts davon auf der Karte`, !notes.includes(NOTE), J(notes));
      if (day + 1 === 10) t.check(`${p.tag} · am Tag 10 kommt der nächste`, notes.at(-1) === NOTE, J(notes));
      await dismiss(p);
    }
  }
  for (const p of [A, B]) {
    const now = await dbg(p, (d, pos) => ({ alt: d.block(...pos), find: d.records().find.main }), pos);
    t.check(`${p.tag} · die offene Kiste ist fort, die neue liegt woanders`, now.alt === 'block.air' && now.find.n === 3 && now.find.pos?.join() !== pos.join(), J(now));
  }
});

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J({ ...metrics, fund: plan }, null, 2)}\n`);
await closeAll(browser);
console.log(path.relative(process.cwd(), run.dir));
process.exit(failed ? 1 : 0);
