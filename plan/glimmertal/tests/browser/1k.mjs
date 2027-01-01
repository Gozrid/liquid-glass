// 1K · Prüftor „Hofprobe mit beiden Rollen“ (technik.md 10.8 „I“) — durch die im Store installierte App:
//   GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/1k.mjs
// Zwei dauerhafte Profile A und B (plan/glimmertal/.lokal/profile/1k-a, -b). Gegangen wird mit der W-Taste, „Faden“ ist die
// Taste T, „Benutzen“ die Taste Q. Den Blick richtet die Prüfung über debug.look aus (wie die Lichtprobe: Der kopflose
// Browser hat keinen Zeigerfang).
// Teile:
//   1 Hofprobe 1: A lädt über „Hofprobe“ ein, B tritt bei       2 A hält das Fadenlicht, B greift zu spät und zu früh
//   3 B nimmt das Saatgut, die Verbindung reißt dabei ab          4 gemeinsam das Beet vorbereiten und säen, Abschluss
//   5 Neustart beider Browser, B eröffnet (Gastgeberwechsel)      6 Hofprobe 2 mit vertauschten Rollen bis ins Beet
//   7 mitten im Schritt: Neustart, A eröffnet, zu Ende spielen    8 reguläre Welt: Faden und Hof bleiben gesperrt
// HOF_BIS=<n> beendet den Lauf nach Teil n (zum Eingrenzen).

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, mod, openProfile, desktop, storeInstall, runDir, tally, sleep } from '../lib.mjs';
import { WIN, dbg, ses, until, frames, way, stateIs, newWorld, connect, head, sameHead, liveHead, sameLive, loaded, walkTo, walkPath } from './1i-licht-mess.mjs';
const { VERSIONS } = await import(mod('glimmer/versions.js'));

await assertServer();
const run = runDir('1k');
const t = tally();
const BIS = Number(process.env.HOF_BIS || 99);
const metrics = { base: BASE, when: new Date().toISOString(), walk: {}, sync: {}, steps: {} };
const j = (v) => JSON.stringify(v);
const T0 = Date.now();
const stamp = () => `${((Date.now() - T0) / 1000).toFixed(1)} s`;
const part = (n, title) => { t.note(''); t.note(`== ${n} · ${title}  (${stamp()})`); };
class Stop extends Error {}
const until_ = (n) => { if (n >= BIS) throw new Stop(`HOF_BIS=${BIS}`); };

// ---------- Orte der Hofprobe (Weltkoordinaten, technik.md 10.4) ----------
const SEEDS = [4, 13, 12];                                  // das Saatgutbündel in der Nische
const SEEDS_FACE = [5, 13.5, 12.5];                         // Mitte seiner Ostseite
const LICHT = [12.5, 13, 11.5];                             // Anker licht im Westgang
const SAATGUT = [5.5, 13, 12.5];                            // Anker saatgut vor dem Bündel
const SEED = 'item.seed.carrot';
const EYE = 1.62;
/** Vom Startplatz über den Hofweg durch das Tor, die Treppe hinab und um die Biegung in den Westgang. */
const DOWN = [[-1.5, 20, 1.5], [6.5, 20, 1.5], [15.5, 20, 1.6], [17.5, 20, 2.0], [18.6, 19, 2.0], [24.5, 13, 2.0], [26.0, 13, 2.0], [26.0, 13, 11.6], [21.5, 13, 11.6]];
/** Zurück: bis an den Fuß der Treppe, hinauf (mit Sprüngen), über den Hofweg zum Beet. */
const TO_STAIRS = [[21.5, 13, 11.6], [26.0, 13, 11.6], [26.0, 13, 2.0]];
const STAIRS_TOP = [16.5, 20, 1.6];
const TO_BEET = [[6.5, 20, 1.5], [-5.5, 20, 1.5]];
/** Standplätze auf dem Beet und die Felder, die von dort bestellt werden (Gras y 19, x −12…−8, z −1…4). */
const BEET = {
  west: { at: [-10.5, 20, 0.5], cells: [[-12, 19, 0], [-11, 19, 1], [-12, 19, 2]] },
  east: { at: [-9.5, 20, 2.5], cells: [[-8, 19, 1], [-8, 19, 3], [-9, 19, 4]] },
};

// ---------- Hilfen ----------
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const panelBtn = (a) => `${WIN} .glim-panel button[data-act="${a}"]`;
const btn = (a) => `${WIN} .glim-lobby button[data-act="${a}"]`;
const rowSel = (id) => `${WIN} .glim-world[data-world="${id}"]`;
const shot = async (p, name) => { try { await p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 78 }); } catch { /* Fenster weg */ } };
const items = (p) => dbg(p, (d) => d.items());
const seedsOf = async (p) => (await items(p))?.[SEED] || 0;
const block = (p, c) => dbg(p, (d, pos) => d.block(...pos), c);
const rev = (p) => dbg(p, (d) => d.rev());
const hudStatus = (p) => p.page.evaluate((w) => { const el = document.querySelector(`${w} .glim-hud-status.is-on`); return el ? el.textContent : ''; }, WIN);
/** Schrittanzeige, wie die Spielerin sie sieht. null, wenn keine da oder ausgeblendet ist. */
const hudStep = (p) => p.page.evaluate((w) => {
  const el = document.querySelector(`${w} [data-glim-step]`);
  if (!el || el.hidden || !el.getClientRects().length) return null;
  return { step: el.dataset.step, role: el.dataset.role, control: el.dataset.control, final: el.dataset.final, text: el.textContent.replace(/\s+/g, ' ').trim() };
}, WIN);
/** Bestätigter Stand der Partie auf diesem Gerät: was für die Hofprobe zählt. */
const story = (p) => dbg(p, (d) => {
  const s = d.sim.readState();
  const field = s.records.field || {};
  return {
    rev: s.rev, step: s.records.story?.fadenprobe?.step ?? null, done: s.records.story?.fadenprobe?.done ?? null,
    thread: s.records.thread || {}, fields: Object.keys(field).sort(), sown: Object.keys(field).filter((k) => field[k].crop).sort(),
    seeds: Object.fromEntries(Object.entries(s.records.inventory).map(([id, inv]) => [id, inv.items?.['item.seed.carrot'] || 0])),
    ability: Object.keys(s.records.ability || {}).sort(), actorId: d.actorId, otherId: d.otherId, role: d.role,
  };
});
/** Wartet, bis der bestätigte Stand die Bedingung erfüllt. → Stand oder null */
async function storyIs(p, test, arg = null, timeout = 8000) {
  const end = Date.now() + timeout;
  for (;;) {
    const s = await story(p).catch(() => null);
    if (s && test(s, arg)) return s;
    if (Date.now() > end) return null;
    await sleep(60);
  }
}
/** Blick auf einen Weltpunkt richten, ein paar Bilder warten, Zielblock lesen. */
async function aimPoint(p, point) {
  const pos = await dbg(p, (d) => d.me().pos);
  const dx = point[0] - pos[0], dy = point[1] - (pos[1] + EYE), dz = point[2] - pos[2];
  await dbg(p, (d, [y, x]) => d.look(y, x), [Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]);
  await frames(p, 5);
  return dbg(p, (d) => d.target());
}
/** Blick auf die Oberseite einer Zelle. → Zielblock */
const aimCell = (p, c) => aimPoint(p, [c[0] + 0.5, c[1] + 1, c[2] + 0.5]);
const press = async (p, key) => { await p.page.keyboard.press(key); await frames(p, 3); };
/** Was das letzte Bild gezeichnet hat: Fäden, Marken, Punktlichter. */
const scene = (p) => dbg(p, (d) => { const s = d.scene(); return s ? { threads: s.threads, marks: s.marks, lights: s.lights.length, actors: s.actors } : null; });
const hasMark = (sc, kind, pos = null) => !!sc?.marks?.some((m) => m.kind === kind && (!pos || m.pos.every((v, i) => Math.abs(v - pos[i]) < 0.01)));
async function gameMenu(p, act) {
  await p.page.keyboard.press('Escape');
  await p.page.waitForSelector(panelBtn(act), { timeout: 5000 });
  await p.page.click(panelBtn(act));
}
async function toMenu(p) {
  const st = await p.page.evaluate((w) => document.querySelector(`${w} .glim`)?.dataset.state, WIN);
  if (st === 'playing') await gameMenu(p, 'menu');
  else if (await p.page.$(panelBtn('menu'))) await p.page.click(panelBtn('menu'));
  else if (await p.page.$(btn('back'))) await p.page.click(btn('back'));
  return stateIs(p, 'menu');
}
const menuRows = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-world`)].map((r) => ({ worldId: r.dataset.world, name: r.querySelector('b')?.textContent, where: r.querySelector('[data-where]')?.dataset.where })), WIN);
async function menuReady(p) {
  await p.page.waitForFunction((w) => { const x = document.querySelector(`${w} .glim-worlds`); return x && x.dataset.count !== ''; }, WIN, { timeout: 15000 }).catch(() => {});
  return menuRows(p);
}
async function openFromList(p, worldId) {
  await p.page.waitForSelector(`${rowSel(worldId)} [data-act="open-world"]`, { timeout: 15000 });
  await p.page.click(`${rowSel(worldId)} [data-act="open-world"]`);
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area('invite'), { timeout: 20000 });
}
const guestOf = async (p) => (await dbg(p, (d) => d.role)) === 'guest';
/** Die Treppe hinauf: W und Leertaste gehalten, der Blick folgt dem Ziel, bis die Figur oben auf dem Hofweg steht. */
async function climb(p) {
  const t0 = Date.now();
  let pos = null;
  await p.page.keyboard.down('KeyW');
  await p.page.keyboard.down('Space');
  try {
    for (;;) {
      pos = await dbg(p, (d) => d.me().pos);
      const dx = STAIRS_TOP[0] - pos[0], dz = STAIRS_TOP[2] - pos[2];
      if (Math.hypot(dx, dz) < 0.7 && pos[1] > 19.5) break;
      if (Date.now() - t0 > 40000) return { ok: false, pos, ms: Date.now() - t0 };
      await dbg(p, (d, y) => d.look(y, 0), Math.atan2(-dx, -dz));
      await sleep(40);
    }
  } finally {
    await p.page.keyboard.up('Space');
    await p.page.keyboard.up('KeyW');
  }
  await sleep(300);
  return { ok: true, pos, ms: Date.now() - t0 };
}
/** Linke Maustaste in der Mitte der Spielfläche: „Abbauen“. */
async function leftClick(p) {
  const box = await p.page.locator(`${WIN} .glim-play canvas`).first().boundingBox();
  await p.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
/** Vom Startplatz in den Stollen bis `end`. → { ok, ms } */
async function descend(p, end) {
  const guest = await guestOf(p);
  const r = await walkPath(p, [...DOWN, ...end], { guest, timeout: 40000 });
  return { ok: r.ok, ms: r.ms, pos: r.pos };
}
/** Aus dem Stollen zurück auf das Beet. → { ok, ms } */
async function ascend(p, from, spot) {
  const guest = await guestOf(p);
  const a = await walkPath(p, [...from, ...TO_STAIRS], { guest, timeout: 40000 });
  if (!a.ok) return { ok: false, ms: a.ms, pos: a.pos, at: 'Stollen' };
  const b = await climb(p);
  if (!b.ok) return { ok: false, ms: a.ms + b.ms, pos: b.pos, at: 'Treppe' };
  const c = await walkPath(p, [...TO_BEET, spot.at], { guest, timeout: 40000, tol: 0.25 });
  return { ok: c.ok, ms: a.ms + b.ms + c.ms, pos: c.pos, at: 'Hofweg' };
}
/** Q auf eine Zelle: zielen, prüfen, drücken. → Zielblock vor dem Drücken */
async function useOn(p, cell) {
  const target = await aimCell(p, cell);
  if (target?.hit?.join() === cell.join()) await press(p, 'KeyQ');
  return target;
}
/** Beide Figuren bestellen je drei Felder mit `kind` ('till' oder 'sow'). → Liste der Felder, bei denen das Zielen nicht traf */
async function work(pairs) {
  const missed = [];
  for (let i = 0; i < 3; i++) {
    for (const [p, spot] of pairs) {
      const target = await useOn(p, spot.cells[i]);
      if (target?.hit?.join() !== spot.cells[i].join()) missed.push({ cell: spot.cells[i], target });
      await sleep(120);
    }
  }
  return missed;
}
/** Verb und Text der Zielanzeige am Fadenkreuz. */
const aimLabel = (p) => p.page.evaluate((w) => { const el = document.querySelector(`${w} .glim-hud-aim.is-on`); return el ? { verb: el.dataset.verb ?? null, text: el.textContent } : null; }, WIN);
/** Kleinster Abstand des Kameraauges zu einer festen Zelle entlang der sechs Achsen, geprüft bis `reach`. */
const eyeClear = (p, reach = 0.25) => dbg(p, (d, r) => {
  const eye = d.view()?.eye;
  if (!eye) return null;
  const solid = (x, y, z) => d.block(Math.floor(x), Math.floor(y), Math.floor(z)) !== 'block.air';
  const tight = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].filter(([x, y, z]) => solid(eye[0] + x * r, eye[1] + y * r, eye[2] + z * r));
  return { eye, inside: solid(...eye), tight };
}, reach);
const posText = (pos) => (pos ? pos.map((v) => v.toFixed(2)).join(', ') : '–');

const PA = '1k-a';
const PB = '1k-b';
let A = await openProfile(PA, { fresh: true, tag: 'A: ' });
let B = await openProfile(PB, { fresh: true, tag: 'B: ' });
const logs = [];
const keep = (p) => { if (p) { logs.push(...p.logs); p.logs.length = 0; } };
const W = {};

try {
  // ====================================================================
  part(1, 'Hofprobe 1: A wählt „Hofprobe“, B tritt bei');
  // ====================================================================
  await Promise.all([desktop(A.page), desktop(B.page)]);
  t.check('A und B: Glimmertal im frischen Profil aus dem Store geladen', (await storeInstall(A.page)) && (await storeInstall(B.page)));
  const ways = await A.page.$$eval(`${WIN} [data-way]`, (b) => b.map((x) => [x.dataset.way, x.disabled, x.querySelector('span').textContent]));
  t.check('Startmenü bietet „Hofprobe“ zwischen „Neue Welt“ und „Beitreten“ an', j(ways.map((w) => w[0])) === j(['open', 'probe', 'join', 'build']) && ways[1][1] === false && ways[1][2] === 'Hofprobe', j(ways));
  const versions = await ses(A, (s) => s.versions);
  t.check(`Fassung ${VERSIONS.app} mit Protokoll ${VERSIONS.protocol}`, versions.app === VERSIONS.app && versions.protocol === VERSIONS.protocol, j(versions));
  await shot(A, '1-startmenue-A');
  await A.page.click(way('probe'));
  await B.page.click(way('join'));
  t.check('A lädt ein, B öffnet „Beitreten“', await stateIs(A, 'lobby') && await stateIs(B, 'lobby'));
  await A.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area('invite'), { timeout: 20000 }).catch(() => {});
  const invite = await A.page.inputValue(area('invite')).catch(() => '');
  const c1 = await connect(A, B);
  metrics.sync.first = c1.ms;
  const invitePrefix = `GLIM${versions.protocol}-E-`;
  t.check(`Codes getauscht (Präfix ${invitePrefix}), beide spielen`, c1.ok && invite.startsWith(invitePrefix), `${c1.ms} ms`);
  t.check('gleicher Stand nach dem Abgleich', sameHead(await head(A), await head(B)), j(await head(A)));
  await loaded(A); await loaded(B);
  const s1 = { a: await story(A), b: await story(B) };
  W.one = (await head(A)).worldId;
  W.a = s1.a.actorId; W.b = s1.b.actorId;
  t.check('beide: Schritt „faden“, Faden und Hof freigeschaltet, noch keine Saat', s1.a.step === 'faden' && s1.b.step === 'faden' && j(s1.a.ability) === j(['farm', 'thread']) && j(s1.b.ability) === j(['farm', 'thread'])
    && Object.values(s1.a.seeds).every((n) => n === 0), j(s1.a));
  t.check('die Welt heißt „Hofprobe“ und trägt das Saatgut in der Nische', (await ses(A, (s) => s.net.store.peek().records.world.info.name)) === 'Hofprobe' && (await block(A, SEEDS)) === 'block.seeds' && (await block(B, SEEDS)) === 'block.seeds');
  const h1 = { a: await hudStep(A), b: await hudStep(B) };
  t.check('HUD beider: Schritt 1 „Fadenlicht halten“ ohne Rolle, Bedienung „Faden“', h1.a?.step === 'faden' && h1.b?.step === 'faden' && h1.a.role === '' && h1.a.control === 'thread' && /Fadenlicht halten/.test(h1.a.text), j(h1.a));
  const sc1 = await scene(A);
  t.check('Ziel des Schritts leuchtet über dem Anker vor dem Saatgut', hasMark(sc1, 'goal', [5.5, 14.2, 12.5]), j(sc1?.marks));
  await shot(A, '1-start-A');
  await shot(B, '1-start-B');
  until_(1);

  // ====================================================================
  part(2, 'A hält das Fadenlicht, B greift zu');
  // ====================================================================
  const [wa, wb] = await Promise.all([descend(A, [LICHT]), descend(B, [[9.5, 13, 11.5], SAATGUT])]);
  metrics.walk.down1 = { a: wa.ms, b: wb.ms };
  t.check('A geht mit der W-Taste zum Anker „licht“ im Westgang', wa.ok, `${wa.ms} ms, bei ${posText(wa.pos)}`);
  t.check('B geht als Gast durch den Stollen bis vor das Saatgut', wb.ok, `${wb.ms} ms, bei ${posText(wb.pos)}`);
  const dark = await dbg(A, (d, c) => d.light(c[0] + 1, c[1], c[2]), SEEDS);
  t.check('die Nische ist ohne Faden dunkel (Lichtfeld 0/0)', dark && dark.sky === 0 && dark.local === 0, j(dark));
  await aimPoint(A, SEEDS_FACE);
  await shot(A, '2-vor-dem-faden-A');
  // B greift ohne Licht zu
  const tb = await aimPoint(B, SEEDS_FACE);
  t.check('B hat das Bündel in Griffweite im Blick', tb?.blockId === 'block.seeds' && tb.hit.join() === SEEDS.join(), j(tb));
  // Seit Phase 2 ersetzt der Hinweis am Fadenkreuz die Zielanzeige, wo „Benutzen“ etwas tut (technik.md 11.8)
  const lbl = await aimLabel(B);
  const hintB = await B.page.evaluate((w) => { const el = document.querySelector(`${w} [data-glim-hint]`); return el && !el.hidden ? { control: el.dataset.control, text: el.dataset.text } : null; }, WIN);
  t.check('am Bündel nennt der Hinweis, was „Benutzen“ tut, statt „Abbauen“ anzubieten', hintB?.control === 'use' && /Saat/.test(hintB.text) && lbl === null, j({ hintB, lbl }));
  await press(B, 'KeyQ');
  await until(B, (d) => !d.pending(), null, 4000);
  const early = { status: await hudStatus(B), last: await dbg(B, (d) => d.lastResult()) };
  t.check('ohne Licht bleibt das Bündel liegen: B liest, dass es Fadenlicht braucht', early.last?.accepted === false && early.last.reason === 'not_lit' && early.status.length > 8 && (await block(A, SEEDS)) === 'block.seeds', j(early));
  t.note(`Meldung: „${early.status}“`);
  // A hält den Faden
  await aimPoint(A, SEEDS_FACE);
  await press(A, 'KeyT');
  const held = await storyIs(A, (s, id) => !!s.thread[id] && s.step === 'holen', W.a);
  const heldB = await storyIs(B, (s, id) => !!s.thread[id] && s.step === 'holen', W.a);
  t.check('A drückt T: der Faden steht, der Schritt rückt in derselben Revision auf „holen“, auch bei B', !!held && !!heldB && held.rev === heldB.rev, held ? `rev ${held.rev}, Ziel ${posText(held.thread[W.a].target)}` : 'kein Faden');
  const tgt = held?.thread[W.a]?.target || [0, 0, 0];
  t.check('der Faden zielt auf die Ostseite des Bündels, Fußpunkt ist As Standplatz', Math.hypot(tgt[0] - 5, tgt[1] - 13.5, tgt[2] - 12.5) < 0.6 && Math.hypot(held.thread[W.a].pos[0] - LICHT[0], held.thread[W.a].pos[2] - LICHT[2]) < 0.5, posText(tgt));
  await frames(A, 4); await frames(B, 4);
  const sc2 = { a: await scene(A), b: await scene(B) };
  t.check('beide Bilder zeichnen As Faden, sein Licht und den Schimmer um das Bündel', [sc2.a, sc2.b].every((s) => s?.threads?.length === 1 && s.threads[0].id === W.a && hasMark(s, 'lit', SEEDS)), j(sc2.b?.marks));
  const h2 = { a: await hudStep(A), b: await hudStep(B) };
  t.check('HUD: A liest die Rolle Licht (Bedienung Faden), B die Rolle Holen (Bedienung Benutzen)', h2.a?.step === 'holen' && h2.a.role === 'light' && h2.a.control === 'thread' && h2.b?.step === 'holen' && h2.b.role === 'fetch' && h2.b.control === 'use' && h2.a.text !== h2.b.text, `${j(h2.a)} / ${j(h2.b)}`);
  await frames(A, 20);
  const clear = await eyeClear(A);
  t.check('As Schulterkamera hält im engen Gang Abstand zur Wand (kein Blick durch den Fels)', !!clear && !clear.inside && clear.tight.length === 0, j(clear));
  await shot(A, '2-faden-A');
  await shot(B, '2-faden-B');
  // A geht einen Schritt weg: der Faden erlischt ohne Aktion, kommt A zurück, gilt er wieder
  await walkTo(A, [LICHT[0] + 2.5, 13, LICHT[2]], { timeout: 8000 });
  await frames(A, 4); await frames(B, 6);
  const away = { a: await scene(A), b: await scene(B), hb: await hudStep(B) };
  t.check('A geht weg: der Faden erlischt auf beiden Geräten ohne Aktion, B liest „Das Licht ist erloschen“', away.a.threads.length === 0 && away.b.threads.length === 0 && !hasMark(away.b, 'lit') && away.hb?.role === '' && /erloschen/.test(away.hb.text) && !!(await story(A)).thread[W.a], j(away.hb));
  await press(B, 'KeyQ');
  await until(B, (d) => !d.pending(), null, 4000);
  t.check('ohne aktives Licht greift B wieder ins Leere', (await dbg(B, (d) => d.lastResult()))?.reason === 'not_lit');
  await walkTo(A, LICHT, { timeout: 8000, tol: 0.2 });
  await frames(A, 4); await frames(B, 6);
  t.check('A steht wieder am Platz: der Faden gilt weiter, ohne neu zu drücken', (await scene(B)).threads.length === 1 && (await dbg(A, (d) => !!d.thread())) === true);
  until_(2);

  // ====================================================================
  part(3, 'B nimmt das Saatgut, die Verbindung reißt dabei ab');
  // ====================================================================
  await aimPoint(B, SEEDS_FACE);
  const sent = await ses(B, (s) => { s.play.debug.act('use'); const p = s.play.debug.pending(); s.net.peer.close(); return p; });
  const paused = (await Promise.all([stateIs(A, 'paused', 15000), stateIs(B, 'paused', 15000)])).every(Boolean);
  t.check('B greift zu und die Verbindung reißt im selben Zug ab: beide halten an', sent === true && paused);
  const atHost = { block: await block(A, SEEDS), story: await story(A) };
  t.note(`bei der Gastgeberin angekommen: ${atHost.block === 'block.air' ? 'ja, das Bündel ist schon vergeben' : 'nein, das Bündel liegt noch'} (rev ${atHost.story.rev})`);
  metrics.steps.cutArrived = atHost.block === 'block.air';
  await shot(B, '3-pause-B');
  await A.page.click(panelBtn('again'));
  await B.page.click(panelBtn('again'));
  const c3 = await connect(A, B);
  metrics.sync.reconnect = c3.ms;
  t.check('neu verbunden, beide spielen, gleicher Stand', c3.ok && sameHead(await head(A), await head(B)) && !!(await sameLive(A, B)), `${c3.ms} ms`);
  await frames(A, 6); await frames(B, 6);
  t.check('der Faden hat Trennung und Abgleich überstanden: A hält weiter', (await dbg(A, (d) => !!d.thread())) === true && (await scene(B)).threads.length === 1);
  if ((await block(A, SEEDS)) === 'block.seeds') {
    await aimPoint(B, SEEDS_FACE);
    await press(B, 'KeyQ');
  }
  const took = await storyIs(A, (s) => s.step === 'beet');
  const tookB = await storyIs(B, (s) => s.step === 'beet');
  t.check('Saat genau einmal je Figur: beide haben drei Samen, das Bündel ist weg, Schritt „beet“', !!took && !!tookB && j(Object.values(took.seeds)) === j([3, 3]) && j(tookB.seeds) === j(took.seeds)
    && (await block(A, SEEDS)) === 'block.air' && (await block(B, SEEDS)) === 'block.air', took ? j(took.seeds) : 'Schritt nicht erreicht');
  await dbg(B, (d, pos) => d.request('seed.take', { pos }), SEEDS);
  await until(B, (d) => !d.pending(), null, 4000);
  const second = await dbg(B, (d) => d.lastResult());
  const again = await story(A);
  t.check('ein zweiter Griff bringt nichts mehr (nothing_there)', second?.reason === 'nothing_there' && j(again.seeds) === j(took?.seeds) && (await seedsOf(A)) === 3 && (await seedsOf(B)) === 3, `${j(second)} ${j(again.seeds)}`);
  const bars = { a: await dbg(A, (d) => d.bar()), b: await dbg(B, (d) => d.bar()) };
  t.check('die Saat liegt bei beiden in der Leiste', bars.a.includes(SEED) && bars.b.includes(SEED), j(bars.b));
  const h3 = { a: await hudStep(A), b: await hudStep(B) };
  t.check('HUD beider: Schritt 3 „Beet vorbereiten“ mit Bedienung Benutzen', h3.a?.step === 'beet' && h3.b?.step === 'beet' && h3.a.control === 'use' && h3.b.control === 'use', `${j(h3.a)} / ${j(h3.b)}`);
  t.check('das Ziel des Schritts leuchtet jetzt über dem Beet', hasMark(await scene(A), 'goal', [-9.5, 21.2, 1.5]));
  await shot(B, '3-saat-B');
  until_(3);

  // ====================================================================
  part(4, 'gemeinsam das Beet vorbereiten und säen');
  // ====================================================================
  await press(A, 'KeyT');
  const released = await storyIs(A, (s, id) => !s.thread[id], W.a);
  t.check('A löst den Faden mit T', !!released && (await scene(A)).threads.length === 0);
  const [ua, ub] = await Promise.all([ascend(A, [], BEET.west), ascend(B, [[9.5, 13, 11.5]], BEET.east)]);
  metrics.walk.up1 = { a: ua.ms, b: ub.ms };
  t.check('A geht zurück, die Treppe hinauf und auf das Beet', ua.ok, `${ua.ms} ms, bei ${posText(ua.pos)}${ua.ok ? '' : `, hängt: ${ua.at}`}`);
  t.check('B geht als Gast denselben Weg auf das Beet', ub.ok, `${ub.ms} ms, bei ${posText(ub.pos)}${ub.ok ? '' : `, hängt: ${ub.at}`}`);
  await shot(A, '4-beet-vorher-A');
  const missTill = await work([[A, BEET.west], [B, BEET.east]]);
  const tilled = await storyIs(A, (s) => s.fields.length === 6 && s.step === 'saeen', null, 10000);
  const tilledB = await storyIs(B, (s) => s.fields.length === 6 && s.step === 'saeen', null, 10000);
  t.check('jede hackt drei Grasfelder mit Q: sechs Felder Ackerboden, Schritt „saeen“ auf beiden Geräten', !missTill.length && !!tilled && !!tilledB, missTill.length ? j(missTill) : tilled ? tilled.fields.join(' | ') : j(await story(A)));
  const soil = await Promise.all([...BEET.west.cells, ...BEET.east.cells].map((c) => block(B, c)));
  t.check('B sieht alle sechs Felder als Ackerboden', soil.every((b) => b === 'block.soil'), j(soil));
  await shot(B, '4-beet-acker-B');
  const missSow = await work([[A, BEET.west], [B, BEET.east]]);
  const sown = await storyIs(A, (s) => s.sown.length === 6 && s.step === 'frei', null, 10000);
  const sownB = await storyIs(B, (s) => s.sown.length === 6 && s.step === 'frei', null, 10000);
  t.check('jede sät ihre drei Samen mit Q: sechs besäte Felder, Schritt „frei“', !missSow.length && !!sown && !!sownB && j(sown.done) === j(['faden', 'holen', 'beet', 'saeen']), missSow.length ? j(missSow) : sown ? j(sown.seeds) : j(await story(A)));
  t.check('alle Samen sind verbraucht, bei beiden', !!sown && Object.values(sown.seeds).every((n) => n === 0) && (await seedsOf(A)) === 0 && (await seedsOf(B)) === 0);
  const beds = await Promise.all([...BEET.west.cells, ...BEET.east.cells].map((c) => block(A, c)));
  t.check('A sieht alle sechs Felder als besätes Beet', beds.every((b) => b === 'block.soil_sown'), j(beds));
  await frames(A, 4); await frames(B, 4);
  const h4 = { a: await hudStep(A), b: await hudStep(B) };
  t.check('HUD beider: Abschluss der Hofprobe, kein Ziel mehr im Bild', h4.a?.final === 'true' && h4.b?.final === 'true' && !hasMark(await scene(A), 'goal'), `${j(h4.a)}`);
  t.note(`Abschlusstext: „${h4.a?.text}“`);
  await shot(A, '4-abschluss-A');
  await shot(B, '4-abschluss-B');
  // Nach dem Abschluss: frei bauen geht weiter, das Beet bleibt
  await aimCell(A, BEET.west.cells[0]);
  const before = await dbg(A, (d) => d.lastResult()?.actionId ?? null);
  await leftClick(A);
  // H8: Der erste Schlag fragt nur nach
  const asked = await A.page.waitForFunction((w) => document.querySelector(`${w} [data-glim-hint]`)?.textContent.includes('Möhre ausreißen? Noch einmal abbauen.'), WIN, { timeout: 3000 }).then(() => true, () => false);
  await until(A, (d) => !d.pending(), null, 3000);
  t.check('Abbauen auf einem besäten Feld fragt erst nach, das Beet bleibt', asked && (await dbg(A, (d) => d.lastResult()?.actionId ?? null)) === before && (await block(A, BEET.west.cells[0])) === 'block.soil_sown');
  t.check('gleicher laufender Fingerabdruck auf beiden Geräten', !!(await sameLive(A, B)), j([await liveHead(A), await liveHead(B)]));
  W.endOne = await story(A);
  until_(4);

  // ====================================================================
  part(5, 'Neustart beider Browser, B eröffnet die Welt');
  // ====================================================================
  t.check('beide zurück im Startmenü (erst das Gastgerät, dann die Gastgeberin)', (await toMenu(B)) && (await toMenu(A)));
  await Promise.all([ses(A, (s) => s.settled()), ses(B, (s) => s.settled())]);
  for (const p of [A, B]) keep(p);
  await A.close(); await B.close();
  A = await openProfile(PA, { tag: 'A: ' });
  B = await openProfile(PB, { tag: 'B: ' });
  await Promise.all([desktop(A.page), desktop(B.page)]);
  t.check('beide Profile: Glimmertal ist noch installiert', (await storeInstall(A.page)) === false && (await storeInstall(B.page)) === false);
  const rowsB = await menuReady(B);
  t.check('die Hofprobe steht in beiden Weltlisten', rowsB.some((r) => r.worldId === W.one && r.name === 'Hofprobe') && (await menuReady(A)).some((r) => r.worldId === W.one), j(rowsB));
  await shot(B, '5-weltliste-B');
  await openFromList(B, W.one);
  await A.page.click(way('join'));
  const c5 = await connect(B, A);
  t.check('B eröffnet, A tritt bei: Rollen der Geräte vertauscht', c5.ok && (await dbg(B, (d) => d.role)) === 'host' && (await dbg(A, (d) => d.role)) === 'guest', `${c5.ms} ms`);
  await loaded(A); await loaded(B);
  const s5 = { a: await story(A), b: await story(B) };
  t.check('Beet und Schritt haben Neustart und Gastgeberwechsel überstanden', s5.b.step === 'frei' && j(s5.b.sown) === j(W.endOne.sown) && j(s5.a.sown) === j(W.endOne.sown) && j(s5.b.seeds) === j(W.endOne.seeds), `${s5.b.sown.length} Felder, Schritt ${s5.b.step}`);
  const beds5 = await Promise.all([...BEET.west.cells, ...BEET.east.cells].map((c) => block(B, c)));
  t.check('die Welt zeigt die sechs besäten Felder, das Bündel bleibt weg', beds5.every((b) => b === 'block.soil_sown') && (await block(B, SEEDS)) === 'block.air');
  await frames(A, 6); await frames(B, 6);
  t.check('eine abgeschlossene Hofprobe zeigt beim Öffnen keinen Schritt mehr', (await hudStep(A)) === null && (await hudStep(B)) === null);
  t.check('gleicher laufender Fingerabdruck auf beiden Geräten', !!(await sameLive(A, B)), j([await liveHead(A), await liveHead(B)]));
  await shot(B, '5-nach-neustart-B');
  t.check('beide zurück im Startmenü', (await toMenu(A)) && (await toMenu(B)));
  await Promise.all([ses(A, (s) => s.settled()), ses(B, (s) => s.settled())]);
  until_(5);

  // ====================================================================
  part(6, 'Hofprobe 2 mit vertauschten Rollen: B hält das Licht, A holt');
  // ====================================================================
  await menuReady(B);
  await B.page.click(way('probe'));
  await A.page.click(way('join'));
  const c6 = await connect(B, A);
  t.check('B wählt „Hofprobe“: eine neue Welt, A tritt bei', c6.ok && (await head(B)).worldId !== W.one, `${c6.ms} ms`);
  W.two = (await head(B)).worldId;
  await loaded(A); await loaded(B);
  const s6 = await story(B);
  W.b2 = s6.actorId; W.a2 = s6.otherId;
  t.check('die neue Hofprobe beginnt von vorn: Schritt „faden“, Saatgut liegt in der Nische, Beet ist Gras', s6.step === 'faden' && s6.fields.length === 0 && (await block(B, SEEDS)) === 'block.seeds' && (await block(A, BEET.west.cells[0])) === 'block.grass');
  const [wb6, wa6] = await Promise.all([descend(B, [LICHT]), descend(A, [[9.5, 13, 11.5], SAATGUT])]);
  metrics.walk.down2 = { a: wa6.ms, b: wb6.ms };
  t.check('B geht zum Anker „licht“, A als Gast vor das Saatgut', wb6.ok && wa6.ok, `B ${wb6.ms} ms, A ${wa6.ms} ms`);
  await aimPoint(B, SEEDS_FACE);
  await press(B, 'KeyT');
  const held6 = await storyIs(A, (s, id) => !!s.thread[id] && s.step === 'holen', W.b2);
  const h6 = { a: await hudStep(A), b: await hudStep(B) };
  t.check('B hält das Fadenlicht: A liest die Rolle Holen, B die Rolle Licht', !!held6 && h6.b?.role === 'light' && h6.a?.role === 'fetch', `${j(h6.a)} / ${j(h6.b)}`);
  // Die Halterin selbst kommt nicht ans Saatgut: sie müsste ihren Platz verlassen
  await aimPoint(A, SEEDS_FACE);
  await shot(A, '6-licht-von-B-im-Bild-von-A');
  // Diesmal reißt die Verbindung, bevor der Griff die Gastgeberin erreicht: Er darf nicht verloren scheinen und nicht doppelt zählen
  await ses(A, (s) => { s.net.peer.close(); s.play.debug.act('use'); });
  const paused6 = (await Promise.all([stateIs(A, 'paused', 15000), stateIs(B, 'paused', 15000)])).every(Boolean);
  t.check('A greift zu, die Verbindung ist schon weg: beide halten an, das Bündel liegt noch', paused6 && (await block(B, SEEDS)) === 'block.seeds' && Object.values((await story(B)).seeds).every((n) => n === 0));
  await B.page.click(panelBtn('again'));
  await A.page.click(panelBtn('again'));
  const c6b = await connect(B, A);
  await frames(A, 6); await frames(B, 6);
  const after6 = await story(B);
  t.check('neu verbunden: der verlorene Griff wirkt nicht nach, B hält weiter', c6b.ok && sameHead(await head(A), await head(B)) && (await block(A, SEEDS)) === 'block.seeds' && Object.values(after6.seeds).every((n) => n === 0) && (await scene(A)).threads.length === 1, `${c6b.ms} ms, ${j(after6.seeds)}`);
  await aimPoint(A, SEEDS_FACE);
  await press(A, 'KeyQ');
  const took6 = await storyIs(B, (s) => s.step === 'beet');
  t.check('A nimmt das Saatgut: je drei Samen, Schritt „beet“', !!took6 && j(Object.values(took6.seeds)) === j([3, 3]) && (await seedsOf(A)) === 3 && (await seedsOf(B)) === 3, took6 ? j(took6.seeds) : j(await story(B)));
  const [ub6, ua6] = await Promise.all([ascend(B, [], BEET.east), ascend(A, [[9.5, 13, 11.5]], BEET.west)]);
  metrics.walk.up2 = { a: ua6.ms, b: ub6.ms };
  t.check('beide gehen zurück auf das Beet (der Faden von B erlischt unterwegs von selbst)', ua6.ok && ub6.ok && (await scene(A)).threads.length === 0, `A ${ua6.ms} ms, B ${ub6.ms} ms`);
  const missOne = [];
  for (const [p, spot] of [[A, BEET.west], [B, BEET.east]]) { const target = await useOn(p, spot.cells[0]); if (target?.hit?.join() !== spot.cells[0].join()) missOne.push(target); }
  const two = await storyIs(B, (s) => s.fields.length === 2, null, 8000);
  t.check('jede hackt ein Feld: zwei von sechs, der Schritt bleibt „beet“', !missOne.length && !!two && two.step === 'beet', two ? two.fields.join(' | ') : j(missOne));
  W.midTwo = await story(B);
  until_(6);

  // ====================================================================
  part(7, 'mitten im Schritt: Neustart, A eröffnet, zu Ende spielen');
  // ====================================================================
  t.check('beide zurück im Startmenü', (await toMenu(A)) && (await toMenu(B)));
  await Promise.all([ses(A, (s) => s.settled()), ses(B, (s) => s.settled())]);
  for (const p of [A, B]) keep(p);
  await A.close(); await B.close();
  A = await openProfile(PA, { tag: 'A: ' });
  B = await openProfile(PB, { tag: 'B: ' });
  await Promise.all([desktop(A.page), desktop(B.page)]);
  await storeInstall(A.page); await storeInstall(B.page);
  const rowsA7 = await menuReady(A);
  t.check('A sieht beide Hofproben in der Weltliste', rowsA7.filter((r) => r.name === 'Hofprobe').length === 2 && rowsA7.some((r) => r.worldId === W.two), j(rowsA7));
  await shot(A, '7-weltliste-A');
  await openFromList(A, W.two);
  await B.page.click(way('join'));
  const c7 = await connect(A, B);
  t.check('A eröffnet die zweite Hofprobe, B tritt bei (Gastgeberwechsel mitten im Schritt)', c7.ok && (await dbg(A, (d) => d.role)) === 'host', `${c7.ms} ms`);
  await loaded(A); await loaded(B);
  const s7 = { a: await story(A), b: await story(B) };
  t.check('Schritt „beet“, zwei Felder, je drei Samen: alles ist da', s7.a.step === 'beet' && j(s7.a.fields) === j(W.midTwo.fields) && j(s7.b.fields) === j(W.midTwo.fields) && j(s7.a.seeds) === j(W.midTwo.seeds) && (await block(A, SEEDS)) === 'block.air', j(s7.a));
  const h7 = { a: await hudStep(A), b: await hudStep(B) };
  t.check('HUD beider: wieder Schritt 3 „Beet vorbereiten“', h7.a?.step === 'beet' && h7.b?.step === 'beet', j(h7.a));
  t.check('beide stehen noch auf dem Beet', Math.hypot((await dbg(A, (d) => d.me().pos))[0] - BEET.west.at[0], (await dbg(A, (d) => d.me().pos))[2] - BEET.west.at[2]) < 1 && Math.hypot((await dbg(B, (d) => d.me().pos))[0] - BEET.east.at[0], (await dbg(B, (d) => d.me().pos))[2] - BEET.east.at[2]) < 1);
  const miss7 = [];
  for (let i = 1; i < 3; i++) for (const [p, spot] of [[A, BEET.west], [B, BEET.east]]) { const target = await useOn(p, spot.cells[i]); if (target?.hit?.join() !== spot.cells[i].join()) miss7.push(target); await sleep(120); }
  const tilled7 = await storyIs(B, (s) => s.fields.length === 6 && s.step === 'saeen', null, 10000);
  t.check('die restlichen vier Felder: Schritt „saeen“', !miss7.length && !!tilled7, tilled7 ? '' : j(await story(A)));
  const missSow7 = await work([[A, BEET.west], [B, BEET.east]]);
  const end7 = await storyIs(B, (s) => s.sown.length === 6 && s.step === 'frei', null, 10000);
  t.check('beide säen: Abschluss der zweiten Hofprobe', !missSow7.length && !!end7 && (await hudStep(A))?.final === 'true' && (await hudStep(B))?.final === 'true', end7 ? '' : j(await story(B)));
  t.check('gleicher laufender Fingerabdruck auf beiden Geräten', !!(await sameLive(A, B)), j([await liveHead(A), await liveHead(B)]));
  await shot(B, '7-abschluss-B');
  W.end = await liveHead(A);
  until_(7);

  // ====================================================================
  part(8, 'gewöhnliche Welt: der Faden bleibt gesperrt, der Hof ist offen');
  // ====================================================================
  t.check('beide zurück im Startmenü', (await toMenu(B)) && (await toMenu(A)));
  await Promise.all([ses(A, (s) => s.settled()), ses(B, (s) => s.settled())]);
  await menuReady(A);
  // Musterwelt für spätere Fassungen: die abgeschlossene zweite Hofprobe als Datei. Erst nach dem Verlassen, denn das
  // Journal schreibt verzögert, und exportWorld liest den gespeicherten Stand.
  W.sample = await ses(A, async (s, id) => (await s.library()).exportWorld(id), W.two);
  const sample = JSON.parse(W.sample).world;
  t.check('die Datei der abgeschlossenen Hofprobe trägt den Endstand (dazu die Revision vom Verlassen)', sample.worldId === W.two && sample.rev >= W.end.rev && sample.rev <= W.end.rev + 2 && sample.records.story?.fadenprobe?.step === 'frei' && Object.values(sample.records.field).filter((f) => f.crop).length === 6, `Revision ${sample.rev}, Endstand ${W.end.rev}`);
  await newWorld(A, 'Ohne Probe');
  await B.page.click(way('join'));
  const c8 = await connect(A, B);
  t.check('A legt eine gewöhnliche Welt an, B tritt bei', c8.ok, `${c8.ms} ms`);
  await loaded(A);
  await loaded(B);
  const s8 = await story(A);
  const grass = await dbg(A, (d) => { const me = d.me().pos.map(Math.floor); for (const [dx, dz] of [[-1, 2], [-2, 1], [-2, 2], [1, 2], [-1, -1]]) { const c = [me[0] + dx, me[1] - 1, me[2] + dz]; if (d.block(...c) === 'block.grass' && d.block(c[0], c[1] + 1, c[2]) === 'block.air') return c; } return null; });
  const bar8 = await dbg(A, (d) => d.bar());
  t.check('Startausstattung des Hofs in der Leiste: Holzhacke, Kanne und Möhrensaat', bar8.includes('item.tool.hoe.wood') && bar8.includes('item.tool.can.wood') && bar8.includes('item.seed.carrot'), j(bar8));
  await press(A, `Digit${bar8.indexOf('item.tool.hoe.wood') + 1}`);
  const t8 = grass ? await aimCell(A, grass) : null;
  const last8 = j(await dbg(A, (d) => d.lastResult()));
  await press(A, 'KeyT');
  await sleep(300);
  const afterT = await story(A);
  t.check('ohne Freischaltung tut T nichts: kein Faden, keine Aktion', s8.ability.length === 0 && s8.step === null && j(await dbg(A, (d) => d.lastResult())) === last8 && j(afterT.thread) === '{}' && t8?.blockId === 'block.grass', j({ grass, target: t8, ability: s8.ability }));
  const starts = await Promise.all([hudStep(A), hudStep(B)]);
  t.check('gewöhnliche Welt zeigt beiden den Prolog am Landeplatz', starts.every((v) => v?.step === 'bruchlandung' && v.final === 'false'), j(starts));
  const direct = await dbg(A, (d, target) => d.request('thread.hold', { target }), [grass[0] + 0.5, grass[1] + 1, grass[2] + 0.5]);
  await until(A, (d) => !d.pending(), null, 3000);
  t.check('auch die Regel selbst lehnt den Faden ab (locked)', direct === true && (await dbg(A, (d) => d.lastResult()))?.reason === 'locked', j(await dbg(A, (d) => d.lastResult())));
  // Der Hof braucht seit Phase 2 keine Freischaltung: Q hackt, sät und gießt
  await aimCell(A, grass);
  const hint8 = await A.page.evaluate((w) => { const el = document.querySelector(`${w} [data-glim-hint]`); return el && !el.hidden ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }, WIN);
  t.check('mit der Hacke in der Hand nennt der Hinweis am Gras „Hacken“', /Hacken/.test(hint8) && (await dbg(A, (d) => d.use()))?.kind === 'farm.till', hint8);
  const energy0 = (await dbg(A, (d) => d.energy())).value;
  await press(A, 'KeyQ');
  const tilled8 = await storyIs(A, (s, key) => s.fields.includes(key), grass.join(','));
  const tilled8B = await storyIs(B, (s, key) => s.fields.includes(key), grass.join(','));
  t.check('Q hackt das Gras zu Ackerboden, auf beiden Geräten, und kostet Kraft', !!tilled8 && !!tilled8B && (await block(B, grass)) === 'block.soil' && (await dbg(A, (d) => d.energy())).value < energy0, `Kraft ${energy0} → ${(await dbg(A, (d) => d.energy())).value}`);
  await aimCell(A, grass);
  await press(A, 'KeyQ');
  const sown8 = await storyIs(B, (s, key) => s.sown.includes(key), grass.join(','));
  t.check('Q sät Möhren aus der Leiste, B sieht das besäte Beet', !!sown8 && (await block(A, grass)) === 'block.soil_sown' && (await seedsOf(A)) === 5, `Saat übrig: ${await seedsOf(A)}`);
  const hof8 = await Promise.all([A, B].map((p) => p.page.evaluate((w) => {
    const v = (sel) => { const el = document.querySelector(`${w} ${sel}`); return el && !el.hidden ? el.textContent.replace(/\s+/g, ' ').trim() : null; };
    return { energy: v('[data-glim-energy]'), coins: v('[data-glim-coins]'), date: v('[data-glim-date]') };
  }, WIN)));
  t.check('beide lesen Kraft, Münzen und Datum des Hofs', hof8.every((h) => h.energy !== null && /100/.test(h.coins || '') && /1\. Frühling, Jahr 1/.test(h.date || '')), j(hof8));
  t.check('beide Geräte stehen auf demselben Stand', !!(await sameLive(A, B)));
  await shot(A, '8-gewoehnliche-welt-A');
} catch (err) {
  if (!(err instanceof Stop)) {
    t.check(`Lauf ohne Abbruch: ${String(err?.message || err).split('\n')[0]}`, false, (err?.stack || '').split('\n').slice(1, 3).join(' | '));
    await shot(A, 'abbruch-A');
    await shot(B, 'abbruch-B');
  } else t.note(`(Lauf nach Teil ${BIS} beendet)`);
} finally {
  for (const p of [A, B]) keep(p);
  await A?.close();
  await B?.close();
}

metrics.totalSeconds = Math.round((Date.now() - T0) / 1000);
const failed = t.done(logs);
if (W.sample && !failed) fs.writeFileSync(path.join(run.dir, 'hofprobe-abgeschlossen.glimmertal.world'), W.sample);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/1k.mjs\nProfile: plan/glimmertal/.lokal/profile/${PA}, ${PB} (dauerhaft)\nNode ${process.version} · ${new Date().toISOString()} · ${metrics.totalSeconds} s\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
