// k11.mjs — Glimmertal, Korrekturen G1, B1, B16, G24 und G7 in einer echten Partie zu zweit (Computer und Tablet).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8111 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k11.mjs [g1] [b1] [b16] [g24] [g7] [hut] [bild]
//
// Ohne Angabe laufen alle Teile. Jeder Teil beginnt in einer vorbereiteten Welt kurz vor der geprüften Stelle (szenen/welt.mjs), ab dort zählt nur,
// was die beiden Geräte über Tasten, Klicks und Berührungen tun. Den Blick stellt debug.look. Den ganzen Weg durch Prolog und Altwald ohne Tagebuch geht cs-abnahme.mjs --weg kampf --bis altwald.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { agreeHere, closeJournal, confirmed, lookAt, openJournal, statusText, stride } from './6i-hilfen.mjs';
import { say } from './dorf-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { travelCells } = await import(mod('glimmer/sim/story.js'));
const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { BALLOON_REPAIR } = await import(mod('glimmer/content/places/himmelsinseln.js'));
await assertServer();
const want = process.argv.slice(2);
const on = (name) => !want.length || want.includes(name);
const run = runDir('k11');
const t = tally();
const logs = [];
const J = JSON.stringify;
const browser = await launch();
const NAMES = { 1: 'Lena', 2: 'Tom' };
const FORMATS = { computer: [1280, 800], tablet: [1180, 820], quer: [844, 390], hoch: [390, 844] };
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 80 });
const face = (p, act) => p.page.locator(`${WIN} .glim-touch-btn[data-act="${act}"]`).tap();
const q = (p, sel, fn = (e) => !!e) => p.page.evaluate(([w, s, f]) => { const e = document.querySelector(`${w} ${s}`); return new Function('e', `return (${f})(e)`)(e); }, [WIN, sel, fn.toString()]);
const clickOn = (p, sel) => p.page.locator(`${WIN} ${sel}`).first().click({ timeout: 8000 });
const textOf = (p, sel) => q(p, sel, (e) => (e && e.getClientRects().length ? e.innerText : ''));
const readyOf = (p) => textOf(p, '[data-glim-ready]');
const cardOf = (p) => q(p, '[data-view="chapter"][data-open="true"]', (e) => (e ? { id: e.dataset.chapter, text: e.innerText } : null));
/** Wartet auf einen Wert aus der Seite. Gibt den letzten zurück, auch wenn er nicht passt. */
async function settle(read, good, timeout = 8000) {
  const end = Date.now() + timeout;
  for (;;) { const now = await read(); if (good(now) || Date.now() > end) return now; await sleep(50); }
}

/** Welt gleich nach dem Schritt after. prep(w, { put, stand, items }) stellt Figuren und legt Dinge ins Gepäck. */
function made(chapter, after, prep = () => {}, opt = {}) {
  const from = playedWorld(chapter, after, { names: NAMES, ...opt });
  from.lastActions = {};
  const w = open(from, { scenes: [] });
  let n = 0;
  const put = (payload) => { const r = w.sim.submitAction({ actorId: w.ids[0], actionId: ++n, kind: 'pruefung.setzen', payload: { flush: true, ...payload } }).result; if (!r.accepted) throw new Error(`Prüfwelt: ${r.reason}`); };
  const spots = (cell, count) => { const list = travelCells((p) => w.world.getBlock(...p), w.blocks, cell, count); if (!list) throw new Error(`kein Platz an ${cell}`); return list; };
  prep(w, {
    put, spots,
    at: (i, cell) => put({ move: { [w.ids[i]]: [cell[0] + 0.5, cell[1], cell[2] + 0.5] } }),
    items: (i, items) => put({ records: [{ collection: 'inventory', id: w.ids[i], value: { items } }] }),
  });
  const out = JSON.parse(J(w.sim.readState()));
  out.lastActions = {};
  out.rev = 0;
  return out;
}
/** Beide neben einer Zelle. */
const beside = (placeId, anchorId) => (w, { at, spots }) => spots(w.anchor(placeId, anchorId), 4).slice(2).forEach((c, i) => at(i, c));

async function pairIn(world, { hints = false, scenes = false } = {}) {
  const A = await openContext(browser, { width: 1280, height: 800, tag: 'A: ', hints, scenes });
  const B = await openContext(browser, { width: 1280, height: 820, hasTouch: true, tag: 'B: ', hints, scenes });
  const pair = [A, B];
  await Promise.all(pair.map((p) => devApp(p.page)));
  for (const p of pair) { p.page.setDefaultTimeout(15000); await stateIs(p, 'menu'); await p.page.evaluate((w) => document.querySelector(`${w} button.wc.max`).click(), WIN); }
  await sleep(400);
  await B.page.setViewportSize({ width: 1180, height: 820 });
  await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'probe.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
  await A.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"] [data-act="open-world"]`).click({ timeout: 30000 });
  if (!await answerFigure(A.page, 1)) throw new Error('Frage nach der Figur fehlt');
  await B.page.click(way('join'));
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(A); await loaded(B);
  return pair;
}
async function part(name, world, opt, fn) {
  const [head] = name.split(' ');
  if (!on(head)) return;
  let pair = [];
  try { pair = await pairIn(world(), opt); await fn(...pair); } catch (err) {
    t.check(`${name}: Durchlauf ohne Abbruch`, false, err.stack);
    for (const [i, p] of pair.entries()) await shot(p, `abbruch-${name.replaceAll(' ', '-')}-${'ab'[i]}`).catch(() => {});
  }
  for (const p of pair) { logs.push(...p.logs); await p.close(); }
}
/** Blick zum Leuchtpunkt, bis „Benutzen“ zustimmen würde. */
async function aimMark(p, station = 'mark') {
  const cell = await until(p, (d, key) => d.step()?.[key] ?? null, station, 8000);
  if (!cell) throw new Error('kein Leuchtpunkt');
  for (const o of [[0.5, 0.5, 0.5], [0.5, 1.4, 0.5], [2.5, 0.5, 0.5], [-1.5, 0.5, 0.5], [0.5, 0.5, 2.5], [0.5, 0.5, -1.5]]) {
    await lookAt(p, cell.map((v, i) => v + o[i]));
    if (await until(p, (d) => d.use()?.kind === 'story.agree' || d.use()?.none, null, 1200)) return cell;
  }
  throw new Error(`Benutzen am Leuchtpunkt: ${J(await dbg(p, (d) => ({ use: d.use(), pos: d.me().pos, step: d.step() })))}`);
}
/** Merkt sich in der Seite, wann der Satz „ist bereit und wartet auf dich“ zum ersten Mal dasteht. */
const watchReady = (p) => p.page.evaluate((w) => {
  window.__readyAt = 0;
  clearInterval(window.__readyTimer);
  window.__readyTimer = setInterval(() => { const e = document.querySelector(`${w} [data-glim-ready]`); if (e?.getClientRects().length && e.textContent.includes('ist bereit und wartet auf dich')) { window.__readyAt = Date.now(); clearInterval(window.__readyTimer); } }, 10);
}, WIN);
const watchPress = (p) => p.page.evaluate(() => { window.__pressed = 0; window.addEventListener('keydown', (e) => { if (e.code === 'KeyQ') window.__pressed ||= Date.now(); }, { capture: true }); });

// ---------- G1 ----------
await part('g1', () => made(null, null, beside('weidenhang', 'spawn.1')), {}, async (A, B) => {
  const first = await dbg(A, (d) => d.step()?.id);
  await aimMark(A);
  const line = await settle(() => readyOf(A), (x) => x.includes('Geht beide hin'));
  t.check('G1 · niemand ist bereit: Zeile unter dem Schritt mit Taste', /Geht beide hin:/.test(line) && /\bQ\b/.test(line), J(line));
  t.check('G1 · am Fadenkreuz steht, was Q tut', /Q/.test(await textOf(A, '[data-glim-hint]')), J(await textOf(A, '[data-glim-hint]')));
  await shot(A, 'g1-niemand-computer');
  await watchReady(B); await watchPress(A);
  await confirmed(A, () => A.page.keyboard.press('KeyQ'));
  await until(B, () => window.__readyAt > 0, null, 6000);
  const ms = await B.page.evaluate(() => window.__readyAt) - await A.page.evaluate(() => window.__pressed);
  t.check('G1 · Zustimmung steht auf dem anderen Gerät innerhalb einer Sekunde', ms > 0 && ms <= 1000, `${ms} ms`);
  t.check('G1 · die andere liest den Namen in der Zeile und einmal als Meldung', await readyOf(B) === 'Lena ist bereit und wartet auf dich.' && await settle(() => statusText(B), (x) => x.includes('Lena')) === 'Lena ist bereit und wartet auf dich.', J([await readyOf(B), await statusText(B)]));
  t.check('G1 · am Knopf „Tagebuch“ steht ein Punkt, nur bei der anderen', await q(B, '.glim-hud-journal', (e) => e.dataset.dot) === 'true' && await q(A, '.glim-hud-journal', (e) => e.dataset.dot) !== 'true');
  t.check('G1 · wer bereit ist, liest, wer fehlt', await settle(() => readyOf(A), (x) => x.startsWith('Du bist')) === 'Du bist bereit. Jetzt fehlt noch Tom.', J(await readyOf(A)));
  await shot(B, 'g1-wartet-tablet');
  const before = await dbg(A, (d) => d.lastResult()?.actionId);
  await A.page.keyboard.press('KeyQ'); await sleep(600);
  t.check('G1 · noch einmal Q sendet nichts', await dbg(A, (d) => d.lastResult()?.actionId) === before && await dbg(A, (d) => d.step()?.id) === first);
  await aimMark(B);
  await sleep(300);
  t.check('G1 · die Fläche „Benutzen“ sagt, was sie tut', (await textOf(B, '[data-glim-hint]')).startsWith('Benutzen'), J(await textOf(B, '[data-glim-hint]')));
  await confirmed(B, () => face(B, 'use'));
  t.check('G1 · beide bereit: der nächste Schritt läuft auf beiden Geräten', !!await until(A, (d, id) => d.step()?.id !== id, first) && !!await until(B, (d, id) => d.step()?.id !== id, first));
  t.check('G1 · die Tagebücher blieben zu', !(await cardOf(A)) && await A.page.locator(`${WIN} [data-view="journal"][data-open="true"]`).count() === 0);
});
// Zeile und Meldung in allen Formaten, mit dem längsten Text: Nichts liegt auf Uhr, Kompass oder Flächen
await part('g1 formate', () => made('altwald', 'schrein', (w, h) => { beside('altwald', 'waechter')(w, h); h.put({ records: [{ collection: 'story', id: 'altwald', value: { step: 'gabe', done: ['start', 'bruecke', 'schrein', 'waechter'] } }] }); }), {}, async (A, B) => {
  await aimMark(A); await confirmed(A, () => A.page.keyboard.press('KeyQ'));
  await settle(() => readyOf(B), (x) => x.startsWith('Lena'));
  const free = (p, name) => async () => {
    const hits = await q(p, '.glim-hud-step', (el) => {
      const a = el.getBoundingClientRect(), hit = [];
      for (const x of el.closest('.glim-play').querySelectorAll('.glim-hud-pill, .glim-touch button, .glim-hud-journal')) {
        const b = x.getBoundingClientRect();
        if (b.width && !(b.left >= a.right || b.right <= a.left || b.top >= a.bottom || b.bottom <= a.top)) hit.push(x.dataset.act || x.className);
      }
      return hit;
    });
    t.check(`G1 · ${name}: der Kasten mit dem Schritt berührt keine Fläche`, !hits.length, J(hits));
  };
  for (const [name, [width, height]] of Object.entries(FORMATS)) {
    const p = name === 'computer' ? A : B;
    await p.page.setViewportSize({ width, height }); await sleep(900);
    await free(p, name)();
    await shot(p, `g1-schritt-${name}`);
  }
  // Der längste Satz der ganzen Geschichte, eingesetzt in dasselbe Bild
  await B.page.setViewportSize({ width: 390, height: 844 }); await sleep(500);
  await B.page.evaluate((w) => { const p = document.querySelector(`${w} .glim-hud-step-live p, ${w} .glim-hud-step p`); p.dataset.was = p.textContent; p.textContent = 'M'.repeat(8) + ' ' + 'Geht gemeinsam weiter und haltet den Faden fest, '.repeat(3).slice(0, 111); }, WIN);
  await free(B, 'hoch, 120 Zeichen')();
  await shot(B, 'g1-laengster-text-hoch');
});

// ---------- B1 ----------
const strikeWorld = (far) => () => made('altwald', 'schrein', (w, h) => {
  beside('altwald', 'waechter')(w, h);
  if (far) { const c = h.spots(w.anchor('altwald', 'story-stein'), 1)[0]; h.at(1, c); }
}, { peaceful: false });
await part('b1 wächter', strikeWorld(false), {}, async (A, B) => {
  await openJournal(A, 'chapter');
  const page = await textOf(A, '[data-view="journal"][data-open="true"]');
  t.check('B1 · W2: das Tagebuch erklärt den Kampf und hat keinen Knopf zum Schlagen', page.includes('Runde 1 von 3.') && !await A.page.locator(`${WIN} [data-view="journal"][data-open="true"] [data-key="strike"]`).count(), page.slice(0, 300));
  await closeJournal(A);
  // Solange das Licht nicht frei liegt, tut „Abbauen“ auf die Wächterfigur nichts, und beide lesen, was dran ist
  const at = await until(A, (d) => d.fight().guardians[0]?.pos ?? null, null, 5000);
  for (const up of [1, 1.6, 0.6, 2.2]) { await lookAt(A, [at[0], at[1] + up, at[2]]); if (await until(A, (d) => d.sight().guardian, null, 1200)) break; }
  await until(A, (d) => d.fight().guardians[0]?.phase === 'warn', null, 15000);
  const was = await dbg(A, (d) => d.lastResult()?.actionId ?? -1), says = await Promise.all([A, B].map((p) => textOf(p, '[data-glim-fight]')));
  await dbg(A, (d) => d.act('break'));
  await sleep(300);
  t.check('B1 · W2: vor der offenen Phase kommt kein Schlag und keine Ablehnung', await dbg(A, (d) => d.lastResult()?.actionId ?? -1) === was);
  t.check('B1 · W2: eine liest „Weg da!“, die andere „Mach dich bereit.“', says.some((x) => x === 'Er sieht dich an. Weg da!') && says.some((x) => /^Er sieht (Lena|Tom) an\. Mach dich bereit\.$/.test(x)), J(says));
  await shot(A, 'b1-holt-aus');
});
await part('b1 fern', strikeWorld(true), {}, async (A) => {
  const says = await settle(() => textOf(A, '[data-glim-fight]'), Boolean);
  await sleep(4000);
  t.check('B1 · die andere ist nicht am Wächter: er wartet, und der Satz sagt es', says === 'Er wartet, bis ihr beide da seid.' && (await dbg(A, (d) => d.fight().guardians[0]?.phase)) === 'wartet', J(says));
});
await part('b1 station', () => made('spiegelsee', 'auftakt', beside('spiegelsee', 'story-stein')), {}, async (A, B) => {
  await aimMark(B);
  await confirmed(B, () => B.page.keyboard.press('KeyQ'));
  t.check('G2 · wer am Leuchtpunkt zugestimmt hat, ist bereit', (await settle(() => readyOf(A), (x) => x.includes('Tom ist bereit'))) === 'Tom ist bereit und wartet auf dich.', J(await readyOf(A)));
  const from = await dbg(B, (d) => d.me().pos);
  // Vom Platz weg: der erste begehbare Weg, der weit genug führt
  for (const [dx, dz] of [[9, 0], [0, 9], [0, -9], [-9, 0], [7, 7], [7, -7]]) if (await stride(B, [from[0] + dx, from[1], from[2] + dz], { near: 2 }).catch(() => null)) break;
  const gone = await dbg(B, (d) => d.me().pos);
  t.note(`Tom ging ${Math.hypot(gone[0] - from[0], gone[2] - from[2]).toFixed(1)} Blöcke weg`);
  t.check('G2 · geht sie danach weg, verschwindet „ist bereit und wartet“', !/ist bereit/.test(await settle(() => readyOf(A), (x) => !x.includes('ist bereit'))), J(await readyOf(A)));
  await shot(A, 'b1-station-weg');
  await aimMark(A);
  const r = await confirmed(A, () => A.page.keyboard.press('KeyQ'), { accept: false });
  const says = 'Tom ist noch zu weit weg. Kommt beide zum Leuchtpunkt.';
  t.check('B1 · Platz verlassen: die Meldung nennt den Grund', r?.reason === 'partner_away' && (await settle(() => statusText(A), (x) => x === says)) === says, J([r, await statusText(A)]));
  await shot(A, 'b1-station-zu');
  await stride(B, from, { near: 1 });
  t.check('G2 · kommt sie zurück, gilt ihre Zustimmung wieder', (await settle(() => readyOf(A), (x) => x.includes('Tom ist bereit'))) === 'Tom ist bereit und wartet auf dich.', J(await readyOf(A)));
});

// ---------- B16 ----------
await part('b16', () => made('altwald', 'schrein', beside('altwald', 'waechter'), { peaceful: true }), {}, async (A, B) => {
  for (const [p, mine, other] of [[A, 'Lena', 'Tom'], [B, 'Tom', 'Lena']]) {
    if (p === B) await clickOn(B, '.glim-hud-journal'); else await openJournal(p, 'chapter');
    const keys = await p.page.evaluate((w) => [...document.querySelectorAll(`${w} [data-view="journal"][data-open="true"] [data-key^="tab-"]`)].filter((e) => !e.hidden).map((e) => e.dataset.key), WIN);
    let all = '';
    for (const key of keys) { await clickOn(p, `[data-view="journal"][data-open="true"] [data-key="${key}"]`); await sleep(200); all += `${await q(p, '[data-view="journal"][data-open="true"]', (e) => `${e.innerText} ${[...e.querySelectorAll('[aria-label],[title]')].map((x) => `${x.getAttribute('aria-label')} ${x.title}`).join(' ')}`)}\n`; }
    t.check(`B16 · Gerät ${mine}: alle ${keys.length} Reiter nennen ${other}, nirgends „Andere Figur“ oder „von der anderen“`, keys.length >= 5 && all.includes(other) && !/andere Figur|von der anderen|Die andere/i.test(all), J(all.match(/.{0,40}(andere Figur|von der anderen|die andere).{0,40}/i)?.[0] ?? ''));
    await clickOn(p, '[data-view="journal"][data-open="true"] [data-key="tab-chapter"]');
    await sleep(200);
    await shot(p, `b16-${mine}`);
  }
  await B.page.setViewportSize({ width: 390, height: 844 }); await sleep(500);
  await shot(B, 'b16-hoch');
});

// ---------- G24 ----------
await part('g24', () => made('finale', 'start', (w, { at, spots, items }) => {
  const mark = w.anchor('himmelsinseln', 'korb-tal');
  spots(mark, 6).slice(4).forEach((c, i) => at(i, c));
  for (const i of [0, 1]) items(i, { 'item.cloth': 2, 'block.plank': 6 });
  const gap = (BALLOON_REPAIR.gaps).map((o) => o.map((v, i) => v + mark[i])).find(([x, y, z]) => w.blocks.list[w.blocks.index[w.world.getBlock(x, y - 1, z)]]?.solid && w.world.getBlock(x, y + 1, z) === 'block.air');
  if (!gap) throw new Error('keine begehbare Lücke im Korb');
  at(0, gap);
}), {}, async (A, B) => {
  const [mine, theirs] = [await settle(() => readyOf(A), (x) => x.startsWith('Tritt')), await settle(() => readyOf(B), (x) => x.startsWith('Lena'))];
  t.check('G24 · wer im Korb steht, liest es, bevor jemand zustimmt', mine === 'Tritt einen Schritt aus dem Korb, sonst passt kein Brett hinein.', J(mine));
  t.check('G24 · die andere liest, wer im Korb steht', theirs === 'Lena steht noch im Korb.', J(theirs));
  await shot(A, 'g24-ich'); await shot(B, 'g24-andere');
  const goal = await dbg(B, (d) => d.me().pos);
  const spot = await dbg(A, (d) => d.me().pos);
  let out = null;
  for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { out = await stride(A, [spot[0] + dx, goal[1], spot[2] + dz], { near: 1 }).catch(() => null); if (out) break; }
  t.check('G24 · nach einem Schritt zur Seite verschwindet der Satz auf beiden Geräten', !!out && !(await settle(() => readyOf(A), (x) => !/Korb/.test(x))).includes('Korb') && !(await settle(() => readyOf(B), (x) => !/im Korb/.test(x))).includes('im Korb'), J([await readyOf(A), await readyOf(B)]));
  await agreeHere(A); await agreeHere(B);
  t.check('G24 · danach gelingt das Flicken', !!await until(A, (d) => d.step()?.id === 'aufstieg', null, 8000), J(await dbg(A, (d) => d.step()?.id)));
});

// ---------- G7 ----------
// Der letzte Schritt eines Kapitels ist das Gespräch zu Hause (Korrekturen G4): beide stehen bei Jorin, danach kommt die Karte
const lastWorld = () => made('altwald', 'gabe', (w, { at, spots }) => {
  const state = w.sim.readState(), person = w.village.personAt('jorin', state.clock.tick, state.records);
  spots(person.pos.map(Math.floor), 4).slice(2).forEach((c, i) => at(i, c));
});
await part('g7', lastWorld, { hints: true }, async (A, B) => {
  for (const p of [A, B]) await q(p, '.glim-av [data-act="cancel"]', (e) => { e?.click(); return !!e; });
  await sleep(500);
  for (const p of [A, B]) await q(p, '.glim-av [data-act="cancel"]', (e) => { e?.click(); return !!e; });
  t.check('G7 · beim Laden erscheint keine Karte', !(await cardOf(A)) && !(await cardOf(B)));
  await say(A, 'jorin');
  const cards = [await settle(() => cardOf(A), Boolean), await settle(() => cardOf(B), Boolean)];
  t.check('G7 · das Kapitelende öffnet auf jedem Gerät eine Karte: geschafft, Gabe mit Bedienung, Andenken, Wegweiser',
    cards.every((c) => c?.id === 'altwald' && /· geschafft/.test(c.text) && /Ihr habt den Formstab\./.test(c.text) && /Neu im Kleiderschrank: /.test(c.text) && /Weiter geht es bei Ole in Lindhain\./.test(c.text)), J(cards));
  await sleep(9000);
  t.check('G7 · nach neun Sekunden steht sie noch', !!(await cardOf(A)) && !!(await cardOf(B)));
  t.check('G7 · solange sie steht, liegt kein Hinweis darüber', await q(A, '[data-glim-teach]', (e) => !e || e.hidden || !e.getClientRects().length));
  for (const [name, [width, height]] of Object.entries(FORMATS)) {
    const p = name === 'computer' ? A : B;
    await p.page.setViewportSize({ width, height }); await sleep(600);
    const fits = await q(p, '[data-view="chapter"] [data-act="close"]', (e) => { e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth; });
    t.check(`G7 · ${name}: „Weiter“ ist zu erreichen`, fits);
    await q(p, '[data-view="chapter"] .glim-sum-card', (e) => { e.scrollTop = 0; return true; });
    await shot(p, `g7-karte-${name}`);
  }
  await B.page.setViewportSize({ width: 1180, height: 820 }); await sleep(400);
  await clickOn(B, '[data-view="chapter"] [data-act="close"]');
  t.check('G7 · „Weiter“ schließt nur die eigene Karte', !(await settle(() => cardOf(B), (x) => !x)) && !!(await cardOf(A)));
  const piece = await q(A, '[data-view="chapter"] [data-act="wear"]', (e) => e?.dataset.item ?? null);
  await clickOn(A, '[data-view="chapter"] [data-act="wear"]');
  await A.page.locator(`${WIN} .glim-av [data-act="save"]`).waitFor();
  await sleep(500);
  await shot(A, 'g7-anziehen');
  await confirmed(A, () => clickOn(A, '.glim-av [data-act="save"]'));
  const look = await dbg(A, (d) => d.people()[d.actorId]?.look ?? d.records().look?.[d.actorId]);
  t.check('G7 · „Anziehen“ öffnet den Editor mit dem Stück, Speichern übernimmt es', !!piece && Object.values(look ?? {}).some((v) => v === piece || v === piece.split('.').at(-1)), J([piece, look]));
});
await part('g7 prolog', () => made('prolog', 'glimmerfaden', (w, h) => {
  beside('lindhain', 'market')(w, h);
  h.put({ records: [{ collection: 'villageQuest', id: 'hedda', value: { stage: 'completed', day: 2 } }] });
}, { hour: 20 }), { hints: true }, async (A, B) => {
  for (const p of [A, B]) { await sleep(600); await q(p, '.glim-av [data-act="cancel"]', (e) => { e?.click(); return !!e; }); }
  t.note(`Schritt ${J(await dbg(A, (d) => [d.step()?.id, d.step()?.agree]))}`);
  await agreeHere(A); await agreeHere(B);
  const c = [await settle(() => cardOf(A), Boolean), await settle(() => cardOf(B), Boolean)];
  t.check('G7 · Prologkarte: Bedienung des Fadens je Gerät und der Satz zu den Hälften', c.every((x) => x?.id === 'prolog' && x.text.includes('Kommt euch nahe, dann leuchten eure Hälften.')) && /Taste T/.test(c[0].text) && !/Taste/.test(c[1].text), J(c));
  await sleep(600);
  await shot(A, 'g7-prolog');
  await dbg(A, (d, tick) => d.setClock(tick), tickAt(3, 22));
  await until(B, (d) => d.time().hour >= 21, null, 8000);
  t.check('G7 · solange die Karte steht, wartet die Meldung zu den Anhängern', await statusText(A) !== 'Schau auf eure Anhänger.');
  for (const p of [A, B]) await clickOn(p, '[data-view="chapter"] [data-act="close"]');
  const [pa, pb] = [await dbg(A, (d) => d.me().pos), await dbg(B, (d) => d.me().pos)];
  if (Math.hypot(pa[0] - pb[0], pa[2] - pb[2]) > 2.5) await stride(A, pb, { near: 2 });
  const says = [await settle(() => statusText(A), (x) => x.includes('Anhänger')), await settle(() => statusText(B), (x) => x.includes('Anhänger'))];
  t.check('G7 · im Dunkeln nah beieinander: „Schau auf eure Anhänger.“ auf beiden Geräten', says.every((x) => x === 'Schau auf eure Anhänger.'), J(says));
  await shot(A, 'g7-anhaenger');
});
await part('g7 szene', lastWorld, { hints: true, scenes: true }, async (A, B) => {
  const done = async (p) => { await q(p, '.glim-av [data-act="cancel"]', (e) => { e?.click(); return !!e; }); await q(p, '.glim-scene [data-act="skip"]', (e) => { e?.click(); return !!e; }); };
  // Szenen, die beim Betreten anstehen, erst zu Ende bringen
  for (let calm = 0; calm < 6;) { await done(A); await done(B); calm = await dbg(A, (d) => !d.film().live && !d.film().main) ? calm + 1 : 0; await sleep(500); }
  await say(B, 'jorin');
  const live = await until(A, (d) => d.film().live?.id ?? null, null, 15000);
  await sleep(1500);
  t.check('G7 · nach dem letzten Gespräch läuft zuerst die Szene, ohne Karte', live === 'altwald.heimkehr' && !(await cardOf(A)) && !(await cardOf(B)), J(live));
  for (let i = 0; i < 40 && !(await cardOf(A) && await cardOf(B)); i++) { for (const p of [A, B]) if (!await cardOf(p)) await done(p); await sleep(400); }
  t.check('G7 · danach kommt die Karte auf beiden Geräten', (await cardOf(A))?.id === 'altwald' && (await cardOf(B))?.id === 'altwald' && !await dbg(A, (d) => d.film().live));
});

// ---------- Strohhut kaufen und über das Inventar anziehen ----------
await part('hut', () => made('prolog', 'ankunft', (w, { at, spots, put }) => {
  const state = w.sim.readState(), person = w.village.personAt('rosweth', state.clock.tick, state.records);
  spots(person.pos.map(Math.floor), 4).slice(2).forEach((c, i) => at(i, c));
  put({ records: [{ collection: 'purse', id: 'main', value: { coins: 500 } }] });
}), {}, async (A) => {
  const who = await until(A, (d) => d.people() && Object.values(d.people()).find((x) => x?.id === 'rosweth')?.pos, null, 3000).catch(() => null);
  const panel = '[data-view="village"][data-open="true"]';
  for (let i = 0; i < 16 && !(await A.page.locator(`${WIN} ${panel}`).count()); i++) {
    if (who) await lookAt(A, [who[0], who[1] + 1.2, who[2]]); else await dbg(A, (d, a) => d.look(a, -0.05), i * Math.PI / 8);
    await sleep(300);
    if (/Ansprechen/.test(await textOf(A, '[data-glim-hint]'))) { await A.page.keyboard.press('KeyQ'); await sleep(500); }
  }
  await clickOn(A, `${panel} [data-key="buy"]`);
  await clickOn(A, `${panel} [data-key="shop.buy:item.wear.strohhut"]`);
  await confirmed(A, () => clickOn(A, `${panel} [data-act="trade"]`));
  await A.page.keyboard.press('Escape'); await sleep(500);
  await A.page.keyboard.press('KeyE');
  await A.page.locator(`${WIN} .glim-inv`).waitFor();
  const inv = await textOf(A, '.glim-inv');
  t.check('G7 · im Inventar steht der Hut unter „Kleidung“', /Kleidung/i.test(inv) && inv.toLowerCase().indexOf('kleidung') < inv.indexOf('Strohhut'), J(inv.slice(0, 400)));
  await clickOn(A, '.glim-inv [data-item="item.wear.strohhut"]');
  await sleep(200);
  await shot(A, 'g7-inventar');
  await clickOn(A, '.glim-inv [data-act="wear"]');
  await A.page.locator(`${WIN} .glim-av [data-act="save"]`).waitFor();
  await sleep(500);
  await shot(A, 'g7-strohhut');
  await confirmed(A, () => clickOn(A, '.glim-av [data-act="save"]'));
  const look = await dbg(A, (d) => d.records().look?.[d.actorId] ?? d.people()[d.actorId]);
  t.check('G7 · Strohhut gekauft und über das Inventar angezogen, ohne das Menü', J(look).includes('strohhut'), J(look));
});

// ---------- „Steuerung“ und „Das Bild ist weg“ ----------
await part('bild', () => made(null, null), {}, async (A) => {
  await ses(A, (s) => s.showControls());
  const page = () => A.page.evaluate((w) => /Steuerung/.test([...document.querySelectorAll(`${w} [role="dialog"], ${w} .glim-panel`)].filter((e) => e.getClientRects().length).map((e) => e.innerText).join(' ')), WIN);
  await sleep(400);
  t.check('Zusatz · „Steuerung“ öffnet sich in der Partie', await page());
  await A.page.keyboard.press('Escape'); await sleep(400);
  await dbg(A, (d) => { d.stage.canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); return true; });
  await A.page.getByText('Das Bild ist weg').first().waitFor({ timeout: 15000 });
  await ses(A, (s) => s.showControls());
  await sleep(500);
  t.check('Zusatz · über „Das Bild ist weg“ öffnet sie sich nicht', !await page() && await A.page.getByText('Das Bild ist weg').first().isVisible());
  await shot(A, 'zusatz-bild-weg');
});

// ---------- Ende ----------
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Adresse ${BASE} · ${WHERE} · Node ${process.version} · Chromium ${browser.version()} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n`);
await closeAll(browser);
console.log(`Belege: berichte/k11/${run.id}/`);
process.exit(failed ? 1 : 0);
