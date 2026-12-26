// 1I · Prüftor „Abnahme über zwei Tage mit vertauschten Rollen“ (Phase 1) — durch die im Store installierte App:
//   GLIMMER_URL=http://127.0.0.1:8003 node plan/glimmertal/tests/browser/1i-abnahme.mjs
// Zwei dauerhafte Profile A und B (plan/glimmertal/.lokal/profile/1i-abn-a, -b), zwischen Tag 1 und Tag 2 werden beide Browser
// wirklich geschlossen und neu gestartet. Ein drittes dauerhaftes Profil C (-c) lädt die Welt aus einer Datei. Hilfsgeräte H
// (frische Kontexte ohne eigenen Stand) treten bei, wenn A oder B ohne die andere weiterspielen: Eine Welt läuft erst, wenn
// jemand beigetreten ist.
// Teile:
//   1 Tag 1: Welt anlegen, beitreten, Figuren gestalten      2 Bauen, Laterne, Leiste, Bauvorschlag, Geste
//   3 Unterbrechung während des Bauens                        4 Gemeinsam sichern (Gastgeberin und Bitte vom Gastgerät)
//   5 weiterbauen ohne Sichern, A hart schließen, B danach   6 Tag 2: B lädt ein, A tritt bei, alles ist da
//   7 weiterbauen mit vertauschten Rollen, sichern, beenden  8 das Profil mit dem älteren Stand eröffnet
//   9 auseinandergelaufene Stände und Wahl                   10 Datei: Export, Import im frischen Profil, kaputte Datei
//   11 Welt löschen, Speicher nicht verfügbar (auch 1i-speicher.mjs)   12 Datenbank getrennt (1i-speicher.mjs)
//   13 kein Platz mehr auf dem Gerät (1i-speicher.mjs)       14 zwei Fenster desselben Profils (1i-speicher.mjs)
// ABN_BIS=<n> beendet den Lauf nach Teil n (zum Eingrenzen).

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, openProfile, launch, openContext, closeAll, desktop, storeInstall, closeApp, runDir, tally, sleep, answerFigure } from '../lib.mjs';
import { datei, fluechtig, trennung, platz, fenster, BLOCK, EXPECTED as STORAGE_EXPECTED } from './1i-speicher.mjs';

await assertServer();
const run = runDir('1i-abnahme');
const t = tally();
const BIS = Number(process.env.ABN_BIS || 99);
const metrics = { base: BASE, when: new Date().toISOString(), open: {}, sync: {}, save: {}, db: {} };
const WIN = '.win[data-app="glimmer"]';
const j = (v) => JSON.stringify(v);
const T0 = Date.now();
const stamp = () => `${((Date.now() - T0) / 1000).toFixed(1)} s`;
const part = (n, title) => { t.note(''); t.note(`== ${n} · ${title}  (${stamp()})`); };
class Stop extends Error {}
const until_ = (n) => { if (n >= BIS) throw new Stop(`ABN_BIS=${BIS}`); };

// ---------- Hilfen (Muster: 0e.mjs) ----------
const stateIs = (p, want, timeout = 20000) => p.page.waitForFunction(([w, s]) => s.includes(document.querySelector(`${w} .glim`)?.dataset.state), [WIN, [].concat(want)], { timeout }).then(() => true, () => false);
const dbg = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const d = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.play?.debug;
  return d ? new Function('d', 'arg', `return (${src})(d, arg)`)(d, a) : null;
}, [fn.toString(), arg]);
const ses = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const s = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session;
  return s ? new Function('s', 'arg', `return (${src})(s, arg)`)(s, a) : null;
}, [fn.toString(), arg]);
async function until(p, fn, arg, timeout = 8000) {
  const end = Date.now() + timeout;
  for (;;) {
    const v = await dbg(p, fn, arg).catch(() => null);
    if (v || Date.now() > end) return v;
    await sleep(50);
  }
}
const frames = (p, n = 3) => p.page.evaluate((k) => new Promise((r) => { const step = () => (k-- > 0 ? requestAnimationFrame(step) : r()); step(); }), n);
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const btn = (a) => `${WIN} .glim-lobby button[data-act="${a}"]`;
const way = (w) => `${WIN} [data-way="${w}"]`;
const panelBtn = (a) => `${WIN} .glim-panel button[data-act="${a}"]`;
const rowSel = (id) => `${WIN} .glim-world[data-world="${id}"]`;
async function code(p, f) {
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area(f), { timeout: 20000 });
  return p.page.inputValue(area(f));
}
/** Codes über die Lobby tauschen, bis beide spielen. → { ok, ms } ab dem Einfügen der Einladung */
async function connect(host, guest) {
  const invite = await code(host, 'invite');
  const t0 = Date.now();
  await guest.page.fill(area('invite'), invite);
  await guest.page.click(btn('join'));
  const answer = await code(guest, 'answer');
  await host.page.fill(area('answer'), answer);
  await host.page.click(btn('connect'));
  const ok = (await Promise.all([stateIs(host, 'playing'), stateIs(guest, 'playing')])).every(Boolean);
  return { ok, ms: Date.now() - t0 };
}
const head = (p) => ses(p, (s) => s.net?.head || null);
const sameHead = (a, b) => !!a && !!b && a.worldId === b.worldId && a.rev === b.rev && a.hash === b.hash;
const loaded = (p) => until(p, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0 && s.chunks > 100 ? s : null; }, null, 20000);
const items = (p) => dbg(p, (d) => d.items());
const hudSave = (p) => p.page.evaluate((w) => { const e = document.querySelector(`${w} .glim-hud-save`); return e && !e.hidden ? { state: e.dataset.state, text: e.textContent } : null; }, WIN);
const hudClock = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim-hud-clock b`)?.textContent || '', WIN);
const hudStatus = (p) => p.page.evaluate((w) => { const el = document.querySelector(`${w} .glim-hud-status.is-on`); return el ? el.textContent : ''; }, WIN);
const syncStatus = (p) => ses(p, (s) => s.net?.sync?.status || null);
const worlds = (p) => ses(p, (s) => s.library().then((l) => l.list()));
const shared = (w) => !!w?.confirmed && w.confirmed.hash === w.head?.hash && w.rev === w.head?.rev;
const shot = async (p, name) => { try { await p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 78 }); } catch { /* Fenster weg */ } };
/** Kanonischer Text eines Werts (Schlüssel sortiert) für Vergleiche. */
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));
const editsKey = (edits) => (edits || []).map((e) => `${e.pos.join(',')}:${e.blockId}`).sort().join(' | ');
/** Bestätigter Stand der Partie auf diesem Gerät. */
const view = (p) => dbg(p, (d) => {
  const s = d.sim.readState();
  return { rev: s.rev, clock: s.clock?.tick ?? null, edits: s.blockEdits, inventory: s.records.inventory, look: s.records.look, ghost: s.records.ghost, actorId: d.actorId, otherId: d.otherId, role: d.role, tick: d.tick() };
});
async function gameMenu(p, act) {
  await p.page.keyboard.press('Escape');
  await p.page.waitForSelector(panelBtn(act), { timeout: 5000 });
  await p.page.click(panelBtn(act));
}
/** Mitte der Spielfläche mit der rechten Maustaste: „Setzen“ (bzw. in der Vorschlagsart „Vorschlagen“). */
async function rightClick(p) {
  const box = await p.page.locator(`${WIN} .glim-play canvas`).first().boundingBox();
  await p.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
}
/** Blick setzen, ein paar Bilder warten, Ziel lesen. */
async function aimAt(p, yaw, pitch) {
  await dbg(p, (d, [y, x]) => d.look(y, x), [yaw, pitch]);
  await frames(p, 4);
  return dbg(p, (d) => d.target());
}
/** Zur anderen Figur blicken. */
async function faceOther(p, pitch = -0.12) {
  await dbg(p, (d, x) => { const me = d.me().pos; const o = d.other().pos; d.look(Math.atan2(-(o[0] - me[0]), -(o[2] - me[2])), x); }, pitch);
  await frames(p, 6);
}
/** Startmenü: neue Welt mit Namen anlegen. */
async function newWorld(p, name) {
  await p.page.click(way('open'));
  await p.page.fill(`${WIN} [data-field="world-name"]`, name);
  await p.page.click(`${WIN} [data-act="create"]`);
}
/** Startmenü: Welt aus der Liste öffnen. → ms bis die Einladung bereitsteht */
async function openFromList(p, worldId) {
  await p.page.waitForSelector(`${rowSel(worldId)} [data-act="open-world"]`, { timeout: 15000 });
  const t0 = Date.now();
  await p.page.click(`${rowSel(worldId)} [data-act="open-world"]`);
  await answerFigure(p.page);                          // eine Welt aus einer Datei fragt nach der Figur (S6)
  await code(p, 'invite');
  return Date.now() - t0;
}
/** Aus der Partie zurück ins Startmenü (Spielmenü bzw. Pausenansicht). */
async function toMenu(p) {
  const st = await p.page.evaluate((w) => document.querySelector(`${w} .glim`)?.dataset.state, WIN);
  if (st === 'playing') { await gameMenu(p, 'menu'); } else if (await p.page.$(panelBtn('menu'))) await p.page.click(panelBtn('menu'));
  else if (await p.page.$(btn('back'))) await p.page.click(btn('back'));
  return stateIs(p, 'menu');
}
/** Zeilen der Weltliste, wie die Spielerin sie sieht. */
const menuRows = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-world`)].map((r) => ({
  worldId: r.dataset.world, name: r.querySelector('b')?.textContent, where: r.querySelector('[data-where]')?.dataset.where, text: r.querySelector('.glim-world-text')?.textContent,
})), WIN);
async function menuReady(p) {
  await p.page.waitForFunction((w) => { const x = document.querySelector(`${w} .glim-worlds`); return x && x.dataset.count !== ''; }, WIN, { timeout: 15000 }).catch(() => {});
  return menuRows(p);
}
/** IndexedDB fableos-glimmer dieses Profils: Datensätze je Speicher, für eine Welt oder alle, samt Größe als JSON. */
const dbInfo = (p, worldId = null) => p.page.evaluate(async (wid) => {
  const names = (await indexedDB.databases?.() || []).map((d) => d.name);
  if (!names.includes('fableos-glimmer')) return { missing: true };
  const db = await new Promise((res, rej) => { const r = indexedDB.open('fableos-glimmer'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const out = { version: db.version, stores: {}, bytes: 0 };
  for (const name of ['worlds', 'snapshots', 'events']) {
    const all = await new Promise((res, rej) => { const r = db.transaction(name, 'readonly').objectStore(name).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const mine = wid ? all.filter((x) => x.worldId === wid) : all;
    const bytes = mine.reduce((n, x) => n + JSON.stringify(x).length, 0);
    out.stores[name] = { count: mine.length, bytes, full: name === 'snapshots' ? mine.filter((x) => x.state).length : undefined };
    out.bytes += bytes;
  }
  db.close();
  const est = await navigator.storage?.estimate?.().catch(() => null);
  out.usage = est?.usage ?? null;
  return out;
}, worldId);
/** Ein Hilfsgerät: frischer Kontext, Store, „Beitreten“. */
async function helper(browser, tag) {
  const H = await openContext(browser, { tag: `${tag}: ` });
  await desktop(H.page);
  await storeInstall(H.page);
  await H.page.click(way('join'));
  return H;
}

const LOOK_A = { body: 'schmal', hair: 'zopf', hairColor: '4', top: 'kleid', topColor: '5', bottomColor: '9' };
const LOOK_B = { body: 'kraeftig', hair: 'locken', hairColor: '7', top: 'latzhose', topColor: '2', bottomColor: '3' };
const lookOf = (sel) => Object.fromEntries(Object.entries(sel).map(([k, v]) => [k, /^\d+$/.test(v) ? Number(v) : v]));
const matches = (look, sel) => !!look && Object.entries(lookOf(sel)).every(([k, v]) => look[k] === v);

const PA = '1i-abn-a';
const PB = '1i-abn-b';
const PC = '1i-abn-c';
let A = await openProfile(PA, { fresh: true, tag: 'A: ' });
let B = await openProfile(PB, { fresh: true, tag: 'B: ' });
let C = null;
let H = null;               // Browser der Hilfsgeräte
const helpers = [];
const logs = [];
const expected = [];        // erwartete Warnungen: [regex, Grund]
const keep = (p) => { if (p) { logs.push(...p.logs); p.logs.length = 0; } };
const W = {};               // Merkposten über die Tage

try {
  // ====================================================================
  part(1, 'Tag 1: A legt eine Welt an, B tritt bei, beide gestalten ihre Figur');
  // ====================================================================
  await Promise.all([desktop(A.page), desktop(B.page)]);
  t.check('A und B: Glimmertal im frischen Profil aus dem Store geladen', (await storeInstall(A.page)) && (await storeInstall(B.page)));
  const empty = await menuReady(A);
  t.check('A: Startmenü mit leerer Weltliste', empty.length === 0 && /Noch keine Welt/.test(await A.page.textContent(`${WIN} .glim-worlds`)));
  await newWorld(A, 'Wiesenhof am Bach');
  await B.page.click(way('join'));
  t.check('A lädt ein, B öffnet „Beitreten“', await stateIs(A, 'lobby') && await stateIs(B, 'lobby'));
  const c1 = await connect(A, B);
  metrics.sync.day1 = { ms: c1.ms, how: (await syncStatus(B))?.how };
  t.check('Codes getauscht, beide spielen', c1.ok, `${c1.ms} ms`);
  const [h1a, h1b] = [await head(A), await head(B)];
  t.check('gleicher Stand (Welt, Revision, Fingerabdruck)', sameHead(h1a, h1b), j(h1a));
  W.worldId = h1a.worldId;
  W.actor = { a: await dbg(A, (d) => d.actorId), b: await dbg(B, (d) => d.actorId) };
  t.check('A ist Gastgeberin, B Gast, zwei verschiedene Figuren', (await dbg(A, (d) => d.role)) === 'host' && (await dbg(B, (d) => d.role)) === 'guest' && W.actor.a !== W.actor.b, j(W.actor));
  t.check('beide: Welt aufgebaut', !!(await loaded(A)) && !!(await loaded(B)));
  t.check('B: Weltname im Spielmenü', await (async () => { await B.page.keyboard.press('Escape'); await B.page.waitForSelector(panelBtn('resume')); const tt = await B.page.textContent(`${WIN} .glim-panel h2`); await B.page.click(panelBtn('resume')); return tt === 'Wiesenhof am Bach'; })());

  // Figuren-Editor über das Spielmenü, echte Klicks
  for (const [p, sel, who] of [[A, LOOK_A, 'A'], [B, LOOK_B, 'B']]) {
    await gameMenu(p, 'avatar');
    const AV = `${WIN} [data-view="avatar"]`;
    await p.page.waitForSelector(AV, { timeout: 5000 });
    const preview = await p.page.evaluate((s) => (document.querySelector(`${s} canvas`) ? 'figure' : 'swatches'), AV);
    for (const [f, v] of Object.entries(sel)) await p.page.click(`${AV} [data-field="${f}"] [data-value="${v}"]`);
    await frames(p, 4);
    if (who === 'A') await shot(p, '1-figuren-editor-A');
    const checked = await p.page.evaluate((s) => Object.fromEntries([...document.querySelectorAll(`${s} [role="radiogroup"]`)].map((g) => [g.dataset.field, g.querySelector('[aria-checked="true"]')?.dataset.value])), AV);
    t.check(`${who}: Figuren-Editor aus dem Spielmenü, Vorschau ${preview}, Auswahl angezeigt`, preview === 'figure' && Object.entries(sel).every(([f, v]) => checked[f] === v), j(checked));
    await p.page.click(`${AV} [data-act="save"]`);
    t.check(`${who}: „Speichern“ schließt den Editor`, !(await p.page.$(AV)));
  }
  const lookSeen = async (p) => until(p, (d, ids) => { const l = d.records().look; return l[ids.a] && l[ids.b] ? l : null; }, W.actor);
  const lA = await lookSeen(A);
  const lB = await lookSeen(B);
  for (const p of [A, B]) await until(p, (d, [a, va, b, vb]) => d.records().look[a]?.hair === va && d.records().look[b]?.hair === vb, [W.actor.a, LOOK_A.hair, W.actor.b, LOOK_B.hair]);
  const LA = await dbg(A, (d) => d.records().look);
  const LB = await dbg(B, (d) => d.records().look);
  t.check('A sieht das Aussehen von B (Datensatz)', matches(LA[W.actor.b], LOOK_B), j(LA[W.actor.b]));
  t.check('B sieht das Aussehen von A (Datensatz)', matches(LB[W.actor.a], LOOK_A), j(LB[W.actor.a]));
  t.check('beide Geräte führen dieselben Aussehen', canon(LA) === canon(LB) && !!lA && !!lB, canon(LA) === canon(LB) ? '' : `${canon(LA)} ≠ ${canon(LB)}`);
  W.looks = LA;
  // Bild: jede blickt zur anderen
  await faceOther(A);
  await faceOther(B);
  await A.page.keyboard.press('KeyV');
  await B.page.keyboard.press('KeyV');
  await sleep(250);
  await shot(A, '1-A-sieht-B');
  await shot(B, '1-B-sieht-A');
  await A.page.keyboard.press('KeyV');
  await B.page.keyboard.press('KeyV');
  keep(A); keep(B);
  until_(1);

  // ====================================================================
  part(2, 'Bauen: setzen, abbauen, Laterne, Leiste, Bauvorschlag, Geste');
  // ====================================================================
  const inv0 = { a: await items(A), b: await items(B) };
  const startItems = {
    'block.plank': 48, 'block.stone': 24, 'block.grass': 12, 'block.lantern': 4,
    'item.tool.hoe.wood': 1, 'item.tool.can.wood': 1, 'item.seed.carrot': 6,
  };
  t.check('beide erhalten das Startmaterial für Bau und Hof', canon(inv0.a) === canon(startItems) && canon(inv0.b) === canon(inv0.a), j(inv0.a));
  // 2a · A setzt mit der rechten Maustaste eine Planke auf die Wiese im Süden
  await A.page.keyboard.press('Digit1');
  const aim1 = await aimAt(A, Math.PI + 0.35, -0.72);
  await rightClick(A);
  const set1 = await until(A, (d, pos) => d.block(...pos) === 'block.plank', aim1?.adjacent);
  const seen1 = await until(B, (d, pos) => d.block(...pos) === 'block.plank', aim1?.adjacent);
  t.check('A setzt eine Planke mit der rechten Maustaste, B sieht sie', !!aim1?.canPlace && !!set1 && !!seen1, aim1?.adjacent?.join());
  t.check('A: eine Planke weniger', (await items(A))['block.plank'] === 47);
  // 2b · B baut sie ab (Bedienweg act('break') nach Zielen)
  const aimB = await dbg(B, (d, pos) => { const me = d.me().pos; const eye = [me[0], me[1] + 1.6, me[2]]; const v = [pos[0] + 0.5 - eye[0], pos[1] + 0.5 - eye[1], pos[2] + 0.5 - eye[2]]; d.look(Math.atan2(-v[0], -v[2]), Math.asin(v[1] / Math.hypot(...v))); return true; }, aim1.adjacent);
  await frames(B, 4);
  const tgB = await dbg(B, (d) => d.target());
  await dbg(B, (d) => d.act('break'));
  const gone1 = await until(A, (d, pos) => d.block(...pos) === 'block.air', aim1.adjacent);
  await until(B, (d) => !d.pending());
  t.check('B zielt auf die Planke und baut sie ab, bei beiden ist die Zelle frei', aimB && tgB?.hit?.join() === aim1.adjacent.join() && !!gone1, tgB?.hit?.join());
  t.check('B hat die Planke erhalten (49)', (await items(B))['block.plank'] === 49);
  // 2c · A setzt zwei Planken und einen Stein (bleiben stehen)
  W.built = [];
  for (const [key, yaw, pitch, blockId] of [['Digit1', Math.PI + 0.35, -0.72, 'block.plank'], ['Digit1', Math.PI - 0.45, -0.75, 'block.plank'], ['Digit2', Math.PI, -0.62, 'block.stone']]) {
    await A.page.keyboard.press(key);
    const tg = await aimAt(A, yaw, pitch);
    await rightClick(A);
    const ok = tg?.canPlace && await until(A, (d, [pos, id]) => d.block(...pos) === id, [tg.adjacent, blockId]);
    if (ok) W.built.push({ pos: tg.adjacent, blockId, by: 'A' });
  }
  t.check('A setzt zwei Planken und einen Stein', W.built.length === 3, W.built.map((b) => b.pos.join(',')).join(' · '));
  // 2d · Laterne (Platz 4) mit Licht
  await A.page.keyboard.press('Digit4');
  const slotName = await A.page.evaluate((w) => document.querySelector(`${w} .glim-hud-slot.is-active`)?.dataset.block, WIN);
  const tgL = await aimAt(A, Math.PI + 0.9, -0.7);
  await rightClick(A);
  const lant = tgL?.canPlace && await until(B, (d, pos) => d.block(...pos) === 'block.lantern', tgL.adjacent);
  const light = lant ? await dbg(B, (d, p) => d.light(p[0], p[1] + 1, p[2]), tgL.adjacent) : null;
  t.check('Taste 4 wählt die Laterne, A setzt sie, B sieht sie leuchten', slotName === 'block.lantern' && !!lant && light?.local === 13, `${tgL?.adjacent?.join()} · Licht darüber ${j(light)}`);
  if (lant) { W.lantern = tgL.adjacent; W.built.push({ pos: tgL.adjacent, blockId: 'block.lantern', by: 'A' }); }
  const inv2 = await items(A);
  t.check('A: Material nimmt ab (45 Planken, 23 Steine, 3 Laternen)', inv2['block.plank'] === 45 && inv2['block.stone'] === 23 && inv2['block.lantern'] === 3, j(inv2));
  await A.page.keyboard.press('Digit1');
  // 2e · Leiste über das Inventar umbelegen: Gras auf Platz 6
  const beforeSwap = await dbg(A, (d) => d.bar());
  const swapped = [...beforeSwap];
  const grassSlot = beforeSwap.indexOf('block.grass');
  [swapped[grassSlot], swapped[5]] = [beforeSwap[5], beforeSwap[grassSlot]];
  await A.page.keyboard.press('KeyE');
  const INV = `${WIN} [data-view="inventory"]`;
  const invOpen = await A.page.waitForSelector(`${INV}[data-open="true"]`, { timeout: 4000 }).then(() => true, () => false);
  await A.page.click(`${INV} [data-act="item"][data-item="block.grass"]`);
  await A.page.click(`${INV} [data-act="slot"][data-slot="5"]`);
  await shot(A, '2-inventar-A');
  await A.page.click(`${INV} [data-act="done"]`);
  const barA = await until(A, (d) => (d.bar()[5] === 'block.grass' ? d.bar() : null));
  const barAatB = await until(B, (d, id) => (d.records().inventory[id]?.bar?.[5] === 'block.grass' ? d.records().inventory[id].bar : null), W.actor.a);
  const hudBar = await A.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-hud-slot`)].map((s) => s.dataset.block || null), WIN);
  t.check('E öffnet das Inventar, Gras auf Platz 6 gelegt, Leiste und HUD folgen', invOpen && j(barA) === j(swapped) && j(hudBar) === j(barA), j(barA));
  t.check('B führt die neue Leiste von A im Stand', j(barAatB) === j(barA));
  // 2f · Bauvorschlag: B schlägt in der Vorschlagsart einen Stein vor, A nimmt ihn mit R an
  await B.page.keyboard.press('Digit2');
  await B.page.keyboard.press('KeyF');
  const sugg = await dbg(B, (d) => d.suggest());
  const tgG = await aimAt(B, Math.PI + 0.4, -0.78);
  const invG0 = { a: await items(A), b: await items(B) };
  await rightClick(B);
  const ghost = tgG?.canPlace && await until(A, (d, k) => d.records().ghost[k] || null, tgG.adjacent.join(','));
  t.check('F schaltet bei B die Vorschlagsart ein, rechte Maustaste schlägt einen Stein vor, A sieht ihn', sugg === true && ghost?.blockId === 'block.stone' && ghost.by === W.actor.b, `${tgG?.adjacent?.join()} ${j(ghost)}`);
  t.check('der Vorschlag kostet B kein Material', (await items(B))['block.stone'] === invG0.b['block.stone']);
  await frames(A, 4);
  await dbg(A, (d, pos) => { const me = d.me().pos; const eye = [me[0], me[1] + 1.6, me[2]]; const v = [pos[0] + 0.5 - eye[0], pos[1] + 0.5 - eye[1], pos[2] + 0.5 - eye[2]]; d.look(Math.atan2(-v[0], -v[2]), Math.asin(v[1] / Math.hypot(...v))); }, tgG.adjacent);
  await A.page.keyboard.press('KeyV');
  await frames(A, 6);
  await sleep(250);
  await shot(A, '2-vorschlag-A');
  await A.page.keyboard.press('KeyV');
  await A.page.keyboard.press('KeyR');
  const accepted = await until(B, (d, pos) => d.block(...pos) === 'block.stone', tgG.adjacent);
  await until(A, (d) => !d.pending());
  await sleep(200);
  const invG1 = { a: await items(A), b: await items(B) };
  const ghostLeft = { a: await dbg(A, (d) => Object.keys(d.records().ghost).length), b: await dbg(B, (d) => Object.keys(d.records().ghost).length) };
  t.check('A nimmt mit R an: der Stein steht bei beiden, der Vorschlag ist weg', !!accepted && ghostLeft.a === 0 && ghostLeft.b === 0);
  t.check('Regel 9.8: das Material der Annehmenden (A) sinkt genau um einen Stein, B unverändert', invG1.a['block.stone'] === invG0.a['block.stone'] - 1 && invG1.b['block.stone'] === invG0.b['block.stone'], `A ${invG0.a['block.stone']} → ${invG1.a['block.stone']}, B ${invG0.b['block.stone']} → ${invG1.b['block.stone']}`);
  await A.page.keyboard.press('KeyR');
  await sleep(400);
  t.check('ein zweites R ändert nichts („kein Vorschlag“)', (await items(A))['block.stone'] === invG1.a['block.stone'] && /kein Vorschlag/.test(await hudStatus(A)), await hudStatus(A));
  if (accepted) W.built.push({ pos: tgG.adjacent, blockId: 'block.stone', by: 'B→A' });
  await B.page.keyboard.press('KeyF');
  await B.page.keyboard.press('Digit1');
  // 2g · Geste: A winkt über das Gestenrad, B sieht es
  await faceOther(B, -0.15);
  await B.page.keyboard.press('KeyV');
  await A.page.keyboard.press('KeyG');
  await A.page.waitForSelector(`${WIN} [data-view="gestures"][data-open="true"]`, { timeout: 4000 });
  await A.page.click(`${WIN} [data-view="gestures"] [data-kind="wave"]`);
  const wave = await until(B, (d, id) => d.records().gesture[id]?.kind === 'wave', W.actor.a);
  await sleep(300);
  await shot(B, '2-geste-B-sieht-A-winken');
  await B.page.keyboard.press('KeyV');
  t.check('G öffnet das Gestenrad, A winkt, B sieht die Geste', !!wave);
  t.check('beide Geräte haben denselben Stand', sameHead(await ses(A, (s) => s.net.store.head()), await ses(B, (s) => s.net.store.head())) || (await view(A)).rev === (await view(B)).rev, `rev ${(await view(A)).rev} / ${(await view(B)).rev}`);
  keep(A); keep(B);
  until_(2);

  // ====================================================================
  part(3, 'Unterbrechung während des Bauens');
  // ====================================================================
  const cutTarget = await aimAt(B, Math.PI + 0.25, -0.8);
  const pre3 = { a: await items(A), b: await items(B) };
  // B setzt eine Planke und reißt im selben Zug die Verbindung ab
  const sent = await ses(B, (s, pos) => { const ok = s.play.debug.request('block.set', { pos, blockId: 'block.plank' }); s.net.peer.close(); return ok; }, cutTarget.adjacent);
  const tCut = Date.now();
  const paused = (await Promise.all([stateIs(A, 'paused', 15000), stateIs(B, 'paused', 15000)])).every(Boolean);
  metrics.sync.pauseDetectMs = Date.now() - tCut;
  t.check('Verbindung getrennt, während B baut: beide halten an', sent && paused, `${metrics.sync.pauseDetectMs} ms`);
  const tk1 = { a: await dbg(A, (d) => d.tick()), b: await dbg(B, (d) => d.tick()), ca: await hudClock(A), cb: await hudClock(B) };
  await sleep(1500);
  const tk2 = { a: await dbg(A, (d) => d.tick()), b: await dbg(B, (d) => d.tick()), ca: await hudClock(A), cb: await hudClock(B) };
  t.check('die Uhr steht auf beiden Geräten (Schritt und Anzeige)', tk1.a === tk2.a && tk1.b === tk2.b && tk1.ca === tk2.ca && tk1.cb === tk2.cb
    && (await dbg(A, (d) => d.running())) === false && (await dbg(B, (d) => d.running())) === false, `A ${tk1.a} ${tk1.ca}, B ${tk1.b} ${tk1.cb}`);
  const rev3 = await dbg(A, (d) => d.rev());
  const during = await dbg(A, (d) => { const me = d.me().pos; return d.request('block.set', { pos: [Math.floor(me[0]) + 2, 20, Math.floor(me[2]) + 2], blockId: 'block.plank' }); });
  await sleep(300);
  t.check('in der Pause geht kein Bauwunsch durch, der Stand bleibt', during === false && (await dbg(A, (d) => d.rev())) === rev3, `rev ${rev3}`);
  const pauseText = await B.page.textContent(`${WIN} .glim-panel`);
  t.check('B liest, dass die Welt anhält, und kann erneut beitreten', /hält an/.test(pauseText) && /Erneut beitreten/.test(pauseText), pauseText.slice(0, 80));
  await shot(A, '3-pause-A');
  const placedAtHost = await dbg(A, (d, pos) => d.block(...pos), cutTarget.adjacent);
  await sleep(1500);
  await A.page.click(panelBtn('again'));
  await B.page.click(panelBtn('again'));
  const c3 = await connect(A, B);
  metrics.sync.reconnect = { ms: c3.ms, how: (await syncStatus(B))?.how, transfer: (await syncStatus(B))?.transfer };
  t.check('neu verbunden, beide spielen', c3.ok, `${c3.ms} ms, Übertragung zu B: ${metrics.sync.reconnect.how}`);
  const tk3 = await dbg(A, (d) => d.tick());
  await loaded(B);
  const [v3a, v3b] = [await view(A), await view(B)];
  t.check('nach dem Wiederverbinden: gleicher Fingerabdruck', sameHead(await head(A), await head(B)), j(await head(A)));
  t.check('Blöcke stimmen überein', editsKey(v3a.edits) === editsKey(v3b.edits), `${v3a.edits.length} Blockänderungen`);
  t.check('Materialmengen beider Figuren stimmen überein', canon(v3a.inventory) === canon(v3b.inventory));
  const cutPlaced = v3a.edits.some((e) => e.pos.join() === cutTarget.adjacent.join() && e.blockId === 'block.plank');
  t.check('die Planke aus dem Augenblick der Trennung: gilt sie, hat B genau eine weniger, sonst keine', cutPlaced === (placedAtHost === 'block.plank')
    && v3b.inventory[W.actor.b].items['block.plank'] === pre3.b['block.plank'] - (cutPlaced ? 1 : 0), `${cutPlaced ? 'gesetzt' : 'nicht angekommen'}, B ${pre3.b['block.plank']} → ${v3b.inventory[W.actor.b].items['block.plank']}`);
  if (cutPlaced) W.built.push({ pos: cutTarget.adjacent, blockId: 'block.plank', by: 'B (Trennung)' });
  await sleep(1000);
  const tk4 = { a: await dbg(A, (d) => d.tick()), b: await dbg(B, (d) => d.tick()) };
  t.check('die Uhr läuft dort weiter, wo sie stand', tk3 >= tk1.a && tk3 - tk1.a < 60 && tk4.a > tk3 + 10 && tk4.b > tk1.b, `angehalten ${tk1.a}, nach ${((Date.now() - tCut) / 1000).toFixed(1)} s Pause weiter bei ${tk3}, 1 s später ${tk4.a}`);
  keep(A); keep(B);
  until_(3);

  // ====================================================================
  part(4, 'Gemeinsam sichern');
  // ====================================================================
  let t4 = Date.now();
  await gameMenu(A, 'save');
  const both4 = await Promise.all([A, B].map((p) => p.page.waitForFunction((w) => document.querySelector(`${w} .glim-hud-save`)?.dataset.state === 'both', WIN, { timeout: 15000 }).then(() => true, () => false)));
  metrics.save.host = Date.now() - t4;
  const pills = [await hudSave(A), await hudSave(B)];
  t.check('„Gemeinsam sichern“ im Spielmenü von A: beide HUDs zeigen „Auf beiden Geräten gesichert“', both4.every(Boolean) && pills.every((x) => x?.text === 'Auf beiden Geräten gesichert'), `${metrics.save.host} ms`);
  await shot(B, '4-gemeinsam-gesichert-B');
  const l4 = { a: (await worlds(A)).find((w) => w.worldId === W.worldId), b: (await worlds(B)).find((w) => w.worldId === W.worldId) };
  t.check('die Weltliste beider Profile führt die Welt als gemeinsam gesichert', shared(l4.a) && shared(l4.b) && l4.a.confirmed.hash === l4.b.confirmed.hash, `rev ${l4.a?.confirmed?.rev} / ${l4.b?.confirmed?.rev}`);
  t.check('die Partie läuft nach dem Sichern weiter', (await stateIs(A, 'playing')) && (await dbg(A, (d) => d.running())));
  // vom Gastgerät erbeten
  await dbg(B, (d, pos) => d.request('block.set', { pos, blockId: 'block.grass' }), (await aimAt(B, Math.PI - 0.7, -0.75)).adjacent);
  await until(B, (d) => !d.pending());
  await sleep(300);
  t.check('nach einer neuen Revision zeigt das HUD den gemeinsamen Stand nicht mehr', (await hudSave(A)) === null);
  t4 = Date.now();
  await gameMenu(B, 'save');
  const asked = await hudStatus(B);
  const both4b = await Promise.all([A, B].map((p) => p.page.waitForFunction((w) => document.querySelector(`${w} .glim-hud-save`)?.dataset.state === 'both', WIN, { timeout: 15000 }).then(() => true, () => false)));
  metrics.save.guestAsk = Date.now() - t4;
  const l4b = { a: (await worlds(A)).find((w) => w.worldId === W.worldId), b: (await worlds(B)).find((w) => w.worldId === W.worldId) };
  t.check('„Gemeinsam sichern“ vom Gastgerät erbeten: beide gesichert, neuer gemeinsamer Kopf', /angefragt/.test(asked) && both4b.every(Boolean) && shared(l4b.a) && shared(l4b.b)
    && l4b.a.confirmed.hash === l4b.b.confirmed.hash && l4b.a.confirmed.rev > l4.a.confirmed.rev, `${metrics.save.guestAsk} ms, Meldung „${asked}“, rev ${l4b.a?.confirmed?.rev}`);
  const grassAt = (await view(A)).edits.find((e) => e.blockId === 'block.grass');
  if (grassAt) W.built.push({ pos: grassAt.pos, blockId: 'block.grass', by: 'B' });
  W.confirmed = l4b.a.confirmed;
  keep(A); keep(B);
  until_(4);

  // ====================================================================
  part(5, 'weiterbauen ohne Sichern, A hart schließen, B danach');
  // ====================================================================
  await A.page.keyboard.press('Digit2');
  const tg5 = await aimAt(A, Math.PI + 0.6, -0.95);
  await rightClick(A);
  const s5a = tg5?.canPlace && await until(B, (d, pos) => d.block(...pos) === 'block.stone', tg5.adjacent);
  if (s5a) W.built.push({ pos: tg5.adjacent, blockId: 'block.stone', by: 'A (nach dem Sichern)' });
  await A.page.keyboard.press('Digit1');
  await sleep(2600);                                   // A hat das Journal geschrieben (flushEvery 2 s)
  const tg5b = await aimAt(B, Math.PI - 1.1, -0.8);
  await B.page.keyboard.press('Digit3');
  const barB = await dbg(B, (d) => d.bar());
  const slot3 = barB[2];
  await rightClick(B);
  const s5b = tg5b?.canPlace && await until(A, (d, [pos, id]) => d.block(...pos) === id, [tg5b.adjacent, slot3]);
  if (s5b) W.built.push({ pos: tg5b.adjacent, blockId: slot3, by: 'B (zuletzt)' });
  t.check('A setzt einen Stein, danach B ihr Gras: beide sehen alles, nicht gemeinsam gesichert', !!s5a && !!s5b && (await hudSave(A)) === null, `${tg5?.adjacent?.join()} · ${tg5b?.adjacent?.join()} (${slot3})`);
  await until(B, (d) => !d.pending());
  W.day1 = { a: await view(A), b: await view(B), lastTickA: await dbg(A, (d) => d.tick()) };
  W.day1.clockLabel = await hudClock(A);
  // A: Browser hart schließen, ohne das Fenster der App zu schließen
  keep(A);
  const tA = Date.now();
  await A.close();
  t.check('A: Browser hart geschlossen', true, `${Date.now() - tA} ms`);
  const bPaused = await stateIs(B, 'paused', 20000);
  t.check('B bemerkt den Abbruch und hält an', bPaused, `${Date.now() - tA} ms`);
  await sleep(500);
  W.day1.bFinal = await view(B);
  W.day1.bHead = await ses(B, (s) => s.net.store.head());
  await closeApp(B.page);
  await sleep(800);
  keep(B);
  await B.close();
  t.check('B: Fenster geschlossen, Browser beendet', true);
  until_(5);

  // ====================================================================
  part(6, 'Tag 2: Browser neu, B öffnet und lädt ein, A tritt bei');
  // ====================================================================
  A = await openProfile(PA, { tag: 'A: ' });
  B = await openProfile(PB, { tag: 'B: ' });
  await Promise.all([desktop(A.page), desktop(B.page)]);
  t.check('beide Profile: Glimmertal ist noch installiert', (await storeInstall(A.page)) === false && (await storeInstall(B.page)) === false);
  const rowsA = await menuReady(A);
  const rowsB = await menuReady(B);
  t.check('die Welt steht in beiden Weltlisten', rowsA.some((r) => r.worldId === W.worldId && r.name === 'Wiesenhof am Bach') && rowsB.some((r) => r.worldId === W.worldId), j(rowsB));
  await shot(B, '6-weltliste-B-tag2');
  const pre6 = { a: (await worlds(A)).find((w) => w.worldId === W.worldId), b: (await worlds(B)).find((w) => w.worldId === W.worldId) };
  t.note(`Stand vor dem Abgleich: A rev ${pre6.a.head.rev} (Journal ${pre6.a.rev}), B rev ${pre6.b.head.rev}; A hatte zuletzt rev ${W.day1.a.rev} gesehen, B ${W.day1.bFinal.rev}`);
  metrics.open.day2B = await openFromList(B, W.worldId);
  t.check('B öffnet die Welt aus ihrer Liste und lädt ein', await stateIs(B, 'lobby'), `${metrics.open.day2B} ms bis zur Einladung`);
  await A.page.click(way('join'));
  const c6 = await connect(B, A);
  const tick6 = { b: await dbg(B, (d) => d.tick()), stored: await ses(B, (s) => s.net.store.peek()?.clock?.tick ?? null) };
  const st6 = { a: await syncStatus(A), b: await syncStatus(B) };
  metrics.sync.day2 = { ms: c6.ms, howA: st6.a?.how, howB: st6.b?.how, transfer: st6.a?.transfer || st6.b?.transfer };
  t.check('A tritt bei, beide spielen, Rollen vertauscht', c6.ok && (await dbg(B, (d) => d.role)) === 'host' && (await dbg(A, (d) => d.role)) === 'guest', `${c6.ms} ms`);
  const older = pre6.a.head.rev < pre6.b.head.rev ? 'A' : pre6.a.head.rev > pre6.b.head.rev ? 'B' : null;
  const tr = st6.a?.transfer?.dir === 'in' ? st6.a.transfer : st6.b?.transfer?.dir === 'in' ? st6.b.transfer : null;
  t.check('wer den älteren Stand hatte, hat den neueren erhalten', older === null ? st6.a.how === 'same'
    : older === 'A' ? ['delta', 'full'].includes(st6.a.how) && st6.a.transfer?.dir === 'in' : ['delta', 'full'].includes(st6.b.how) && st6.b.transfer?.dir === 'in',
  `älter: ${older || 'keiner'}, how A ${st6.a?.how} / B ${st6.b?.how}${tr ? `, ${tr.mode} ${tr.bytes} Bytes in ${tr.ms} ms` : ''}`);
  t.check('gleicher Fingerabdruck auf beiden', sameHead(await head(A), await head(B)), j(await head(A)));
  const tLoad6 = Date.now();
  await loaded(A); await loaded(B);
  metrics.open.day2LoadMs = Date.now() - tLoad6;
  const [v6a, v6b] = [await view(A), await view(B)];
  const want = W.day1.bFinal;
  t.check('jede spielt dieselbe Figur wie am Vortag', v6a.actorId === W.actor.a && v6b.actorId === W.actor.b, j({ a: v6a.actorId, b: v6b.actorId }));
  t.check('alle Blöcke sind da, auch die nach dem letzten Sichern', editsKey(v6a.edits) === editsKey(want.edits) && editsKey(v6b.edits) === editsKey(want.edits)
    && W.built.every((b) => v6a.edits.some((e) => e.pos.join() === b.pos.join() && e.blockId === b.blockId)), `${v6a.edits.length} Blockänderungen, davon ${W.built.length} gezielt geprüft`);
  t.check('die Laterne steht und leuchtet', !!W.lantern && (await dbg(A, (d, p) => d.block(...p), W.lantern)) === 'block.lantern' && (await dbg(A, (d, p) => d.light(...p).local, W.lantern)) === 14);
  t.check('beide Aussehen sind da', canon(v6a.look) === canon(W.looks) && canon(v6b.look) === canon(W.looks) && matches(v6b.look[W.actor.a], LOOK_A) && matches(v6a.look[W.actor.b], LOOK_B));
  t.check('beide Inventare und Leisten sind da', canon(v6a.inventory) === canon(want.inventory) && canon(v6b.inventory) === canon(want.inventory)
    && j(await dbg(A, (d) => d.bar())) === j(swapped), j(v6a.inventory[W.actor.a]));
  const lost = W.day1.lastTickA - want.clock;
  t.check('die Uhr beginnt dort, wo der letzte gesicherte Stand sie hatte', tick6.stored === want.clock && tick6.b >= want.clock && tick6.b <= want.clock + 20 && lost >= 0 && lost <= 30 * 20 + 40,
    `Tag 2 beginnt bei Schritt ${want.clock} (${tick6.b} beim ersten Lesen); zuletzt sichtbar bei A am Vortag: ${W.day1.lastTickA} (${W.day1.clockLabel}), mit dem harten Schließen verloren ${lost} Schritte = ${(lost / 20).toFixed(1)} s`);
  await sleep(1000);
  const tk6 = await dbg(B, (d) => d.tick());
  const tk6a = await dbg(A, (d) => d.tick());
  t.check('und läuft weiter, auf beiden Geräten', tk6 > tick6.b + 10 && Math.abs(tk6a - tk6) < 10, `${tick6.b} → ${tk6} (A ${tk6a})`);
  await faceOther(A, -0.15);
  await faceOther(B, -0.15);
  await B.page.keyboard.press('KeyV');
  await sleep(250);
  await shot(B, '6-tag2-B-gastgeberin');
  await B.page.keyboard.press('KeyV');
  keep(A); keep(B);
  until_(6);

  // ====================================================================
  part(7, 'weiterbauen mit vertauschten Rollen, gemeinsam sichern, beenden');
  // ====================================================================
  await A.page.keyboard.press('Digit1');
  const tg7a = await aimAt(A, 0.5, -0.8);
  await rightClick(A);
  const s7a = tg7a?.canPlace && await until(B, (d, pos) => d.block(...pos) === 'block.plank', tg7a.adjacent);
  await B.page.keyboard.press('Digit2');
  const tg7b = await aimAt(B, -0.5, -0.8);
  await rightClick(B);
  const s7b = tg7b?.canPlace && await until(A, (d, pos) => d.block(...pos) === 'block.stone', tg7b.adjacent);
  t.check('A baut als Gast, B als Gastgeberin, jede sieht es', !!s7a && !!s7b, `${tg7a?.adjacent?.join()} · ${tg7b?.adjacent?.join()}`);
  await until(A, (d) => !d.pending());
  const t7 = Date.now();
  await gameMenu(B, 'save');
  const both7 = await Promise.all([A, B].map((p) => p.page.waitForFunction((w) => document.querySelector(`${w} .glim-hud-save`)?.dataset.state === 'both', WIN, { timeout: 15000 }).then(() => true, () => false)));
  metrics.save.day2 = Date.now() - t7;
  t.check('B sichert als Gastgeberin gemeinsam, beide HUDs zeigen es', both7.every(Boolean), `${metrics.save.day2} ms`);
  W.day2 = { saved: (await worlds(B)).find((w) => w.worldId === W.worldId).confirmed };
  await sleep(2000);                                   // beide lesen die Meldung, dann beendet A
  await toMenu(A);
  await stateIs(B, 'paused', 15000);
  t.check('A beendet über das Spielmenü, B hält an und geht ins Startmenü', await toMenu(B));
  await sleep(300);
  const rows7 = { a: (await menuReady(A)).find((r) => r.worldId === W.worldId), b: (await menuReady(B)).find((r) => r.worldId === W.worldId) };
  t.note(`Weltliste nach dem Beenden: A „${rows7.a?.text}“ (${rows7.a?.where}), B „${rows7.b?.text}“ (${rows7.b?.where})`);
  const told7 = (r) => (r?.where === 'both' && /auf beiden Geräten gesichert/.test(r.text)) || (r?.where === 'later' && /gemeinsam gesichert, danach hier weitergespielt/.test(r.text));
  t.check('Weltliste nach gemeinsamem Sichern und Beenden: gemeinsam gesichert (danach höchstens die Uhr weiter)', told7(rows7.a) && told7(rows7.b), `A ${rows7.a?.where}, B ${rows7.b?.where}`);
  await shot(B, '7-weltliste-nach-dem-beenden-B');
  metrics.db.afterDay2 = { a: await dbInfo(A, W.worldId), b: await dbInfo(B, W.worldId) };
  keep(A); keep(B);
  until_(7);

  // ====================================================================
  part(8, 'das Profil mit dem älteren Stand eröffnet');
  // ====================================================================
  H = await launch();
  // B spielt mit einem Hilfsgerät weiter, A nicht
  metrics.open.day3B = await openFromList(B, W.worldId);
  const h8 = await helper(H, 'H1');
  helpers.push(h8);
  const c8h = await connect(B, h8);
  t.check('B öffnet die Welt, ein Hilfsgerät tritt bei (ohne die andere läuft keine Welt)', c8h.ok, `${c8h.ms} ms`);
  await loaded(B);
  await B.page.keyboard.press('Digit1');
  const tg8 = await aimAt(B, 1.2, -0.8);
  await rightClick(B);
  const s8 = tg8?.canPlace && await until(B, (d, pos) => d.block(...pos) === 'block.plank', tg8.adjacent);
  t.check('B baut weiter', !!s8, tg8?.adjacent?.join());
  await toMenu(B);
  await h8.close();
  const pre8 = { a: (await worlds(A)).find((w) => w.worldId === W.worldId), b: (await worlds(B)).find((w) => w.worldId === W.worldId) };
  t.check('jetzt hat A nachweislich den älteren Stand', pre8.a.head.rev < pre8.b.head.rev, `A rev ${pre8.a.head.rev}, B rev ${pre8.b.head.rev}`);
  metrics.open.olderA = await openFromList(A, W.worldId);
  await B.page.click(way('join'));
  const c8 = await connect(A, B);
  const st8 = { a: await syncStatus(A), b: await syncStatus(B) };
  metrics.sync.olderOpens = { ms: c8.ms, howA: st8.a?.how, transfer: st8.a?.transfer };
  t.check('A eröffnet, erhält den neueren Stand und bleibt Gastgeberin', c8.ok && (await dbg(A, (d) => d.role)) === 'host' && ['delta', 'full'].includes(st8.a?.how) && st8.a?.transfer?.dir === 'in',
    `how ${st8.a?.how}, ${st8.a?.transfer?.mode} ${st8.a?.transfer?.bytes} Bytes, ${c8.ms} ms`);
  t.check('gleicher Fingerabdruck, die Planke von B steht bei A', sameHead(await head(A), await head(B)) && (await dbg(A, (d, pos) => d.block(...pos), tg8.adjacent)) === 'block.plank');
  t.check('jede spielt weiter ihre eigene Figur', (await dbg(A, (d) => d.actorId)) === W.actor.a && (await dbg(B, (d) => d.actorId)) === W.actor.b);
  await toMenu(A);
  await stateIs(B, 'paused', 15000);
  await toMenu(B);
  keep(A); keep(B);
  until_(8);

  // ====================================================================
  part(9, 'auseinandergelaufene Stände');
  // ====================================================================
  const solo = async (p, tag, yaw, blockKey, blockId) => {
    await openFromList(p, W.worldId);
    const hx = await helper(H, tag);
    helpers.push(hx);
    const c = await connect(p, hx);
    await loaded(p);
    await p.page.keyboard.press(blockKey);
    const tg = await aimAt(p, yaw, -0.8);
    await rightClick(p);
    const ok = tg?.canPlace && await until(p, (d, [pos, id]) => d.block(...pos) === id, [tg.adjacent, blockId]);
    await toMenu(p);
    await hx.close();
    return { ok: c.ok && !!ok, pos: tg?.adjacent };
  };
  const xa = await solo(A, 'H2', 2.2, 'Digit2', 'block.stone');
  const xb = await solo(B, 'H3', -2.2, 'Digit1', 'block.plank');
  t.check('A und B spielen getrennt (je mit einem Hilfsgerät) und bauen je einen Block', xa.ok && xb.ok, `A Stein ${xa.pos?.join()}, B Planke ${xb.pos?.join()}`);
  const pre9 = { a: (await worlds(A)).find((w) => w.worldId === W.worldId), b: (await worlds(B)).find((w) => w.worldId === W.worldId) };
  W.listB0 = (await worlds(B)).length;
  await openFromList(A, W.worldId);
  await B.page.click(way('join'));
  const invite9 = await code(A, 'invite');
  const t9 = Date.now();
  await B.page.fill(area('invite'), invite9);
  await B.page.click(btn('join'));
  await A.page.fill(area('answer'), await code(B, 'answer'));
  await A.page.click(btn('connect'));
  const CH = `${WIN} [data-view="choice"]`;
  const choiceBoth = (await Promise.all([A, B].map((p) => p.page.waitForSelector(CH, { timeout: 20000 }).then(() => true, () => false)))).every(Boolean);
  metrics.sync.choiceShownMs = Date.now() - t9;
  const cards = await A.page.evaluate((s) => [...document.querySelectorAll(`${s} .glim-choice-card`)].map((c) => [...c.querySelectorAll('.glim-choice-detail p')].map((x) => x.textContent).join(', ')), CH);
  const cards9 = await B.page.evaluate((s) => [...document.querySelectorAll(`${s} .glim-choice-card`)].map((c) => [...c.querySelectorAll('.glim-choice-detail p')].map((x) => x.textContent).join(', ')), CH);
  t.check('beim Verbinden erscheint die Wahl auf beiden Geräten', choiceBoth, `${metrics.sync.choiceShownMs} ms · ${cards.join(' | ')}`);
  t.check('beide Geräte zeigen auf beiden Karten dieselben Angaben', cards.length === 2 && j(cards) === j(cards9) && cards.every((x) => /„Wiesenhof am Bach“ · \d+\. .+, Jahr \d+.*Gesichert \d\d\.\d\d\.\d{4}, \d\d:\d\d$/.test(x)), cards9.join(' | '));
  await A.page.click(`${CH} [data-act="pick-host"]`);
  await B.page.click(`${CH} [data-act="pick-guest"]`);
  const differ = (await Promise.all([A, B].map((p) => p.page.waitForSelector(`${CH}[data-differ="1"]`, { timeout: 8000 }).then(() => true, () => false)))).every(Boolean);
  const say9 = { a: await A.page.textContent(`${CH} .glim-lobby-status`), b: await B.page.textContent(`${CH} .glim-lobby-status`) };
  const who9 = await B.page.evaluate((s) => [...document.querySelectorAll(`${s} .glim-choice-who`)].map((x) => x.textContent), CH);
  t.check('verschiedene Wahlen bleiben auf beiden Geräten sichtbar', differ && /verschiedene/.test(say9.a) && /verschiedene/.test(say9.b) && who9.some((x) => /Du hast/.test(x)) && who9.some((x) => /Mitspielerin hat/.test(x)), `${say9.b} · ${who9.join(' / ')}`);
  await shot(B, '9-wahl-verschieden-B');
  await B.page.click(`${CH} [data-act="pick-host"]`);
  const agreed = (await Promise.all([stateIs(A, 'playing', 20000), stateIs(B, 'playing', 20000)])).every(Boolean);
  const st9 = { a: await syncStatus(A), b: await syncStatus(B) };
  metrics.sync.chosen = { ms: Date.now() - t9, howA: st9.a?.how, howB: st9.b?.how, transfer: st9.b?.transfer };
  t.check('nach der Einigung spielen beide den gewählten Stand (den von A)', agreed && sameHead(await head(A), await head(B)) && st9.b?.how === 'chosen'
    && (await dbg(B, (d, pos) => d.block(...pos), xa.pos)) === 'block.stone' && (await dbg(B, (d, pos) => d.block(...pos), xb.pos)) === 'block.air', `how B ${st9.b?.how}`);
  const list9 = await worlds(B);
  const copy = list9.find((w) => w.worldId !== W.worldId && /Kopie/.test(w.name));
  t.check('die unterlegene Kopie steht als eigene Welt in der Liste von B', !!copy && list9.length === W.listB0 + 1 && copy.name === 'Wiesenhof am Bach (Kopie)' && copy.head.rev === pre9.b.head.rev,
    copy ? `„${copy.name}“ rev ${copy.head.rev} (vorher bei B rev ${pre9.b.head.rev})` : j(list9.map((w) => w.name)));
  t.check('A hat keine Kopie bekommen', (await worlds(A)).length === 1);
  W.copyId = copy?.worldId;
  await toMenu(A);
  await stateIs(B, 'paused', 15000);
  await toMenu(B);
  const rows9 = await menuReady(B);
  const cut9 = await B.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-world-text b`)].map((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().width > 0), WIN);
  t.check('B sieht im Startmenü beide Welten, der Name der Kopie ist ganz zu lesen', rows9.length === 2 && rows9.some((r) => r.name === 'Wiesenhof am Bach (Kopie)') && cut9.every(Boolean), rows9.map((r) => r.name).join(' · '));
  await shot(B, '9-weltliste-mit-kopie-B');
  // die Kopie lässt sich öffnen: mit ihrem eigenen Stand
  if (W.copyId) {
    await openFromList(B, W.copyId);
    const cp = await ses(B, (s) => { const c = s.net.store.peek(); return { rev: c.rev, worldId: c.worldId, edits: c.blockEdits }; });
    const at = (pos) => cp.edits.find((e) => e.pos.join() === pos.join())?.blockId || null;
    t.check('die Kopie öffnet mit dem Stand von B: eigene Welt-ID, Planke von B, kein Stein von A', cp.worldId === W.copyId && cp.rev === pre9.b.head.rev && at(xb.pos) === 'block.plank' && at(xa.pos) === null, `rev ${cp.rev}`);
    await toMenu(B);
  }
  keep(A); keep(B);
  until_(9);

  // ====================================================================
  part(10, 'Datei: Export, Import im frischen Profil, kaputte Datei');
  // ====================================================================
  const aWorld = (await worlds(A)).find((w) => w.worldId === W.worldId);
  await menuReady(A);
  const [dl] = await Promise.all([A.page.waitForEvent('download', { timeout: 10000 }), A.page.click(`${rowSel(W.worldId)} [data-act="export-world"]`)]);
  const file = path.join(run.dir, '..', `.export-${run.id}.tmp`);
  await dl.saveAs(file);
  const text = fs.readFileSync(file, 'utf8');
  fs.rmSync(file, { force: true });
  const noteA = await A.page.textContent(`${WIN} .glim-start-note`);
  metrics.db.exportBytes = Buffer.byteLength(text);
  t.check('A sichert die Welt als Datei', dl.suggestedFilename() === 'Wiesenhof-am-Bach.glimmertal.world' && text.startsWith('{"type":"glimmertal.world","format":1,"world":{') && /Downloads/.test(noteA),
    `${dl.suggestedFilename()}, ${metrics.db.exportBytes} Bytes, „${noteA}“`);
  C = await openProfile(PC, { fresh: true, tag: 'C: ' });
  await desktop(C.page);
  await storeInstall(C.page);
  await menuReady(C);
  // erst die kaputte Datei
  await C.page.setInputFiles(`${WIN} [data-field="world-file"]`, { name: 'kaputt.glimmertal.world', mimeType: 'application/json', buffer: Buffer.from(text.slice(0, Math.floor(text.length / 2))) });
  await C.page.waitForSelector(`${WIN} .glim-start-note[data-kind="error"]`, { timeout: 8000 }).catch(() => {});
  const bad = { note: await C.page.textContent(`${WIN} .glim-start-note`), kind: await C.page.getAttribute(`${WIN} .glim-start-note`, 'data-kind'), rows: (await menuReady(C)).length, db: await dbInfo(C) };
  expected.push([/^C: warning: \[glimmer\] Welt aus Datei/, 'kaputte Datei: die Sitzung meldet den abgelehnten Import als Warnung']);
  const noteSeen = await C.page.evaluate((w) => { const n = document.querySelector(`${w} .glim-start-note`).getBoundingClientRect(); const b = document.querySelector(`${w} .glim-start`).getBoundingClientRect(); return n.height > 0 && n.top >= b.top - 1 && n.bottom <= b.bottom + 1; }, WIN);
  t.check('die Meldung steht sichtbar im Fenster (ohne Rollen)', noteSeen);
  t.check('C: eine kaputte Datei wird mit verständlicher Meldung abgelehnt, nichts ändert sich', bad.kind === 'error' && bad.note === 'Die Datei ist unvollständig oder beschädigt. Lass sie dir noch einmal schicken.' && bad.rows === 0 && (bad.db.missing || bad.db.stores.worlds.count === 0), `„${bad.note}“`);
  await shot(C, '10-kaputte-datei-C');
  // Dateien, die nicht kaputt sind: neuere Fassung, Unbekanntes, etwas ganz anderes (S8)
  const NEWER = 'Diese Welt stammt aus einer neueren Fassung von Glimmertal. Die Datei ist in Ordnung. Aktualisiere Glimmertal im App Store und lade sie dann noch einmal.';
  const UNKNOWN = 'In dieser Welt steckt etwas, das deine Fassung nicht kennt. Aktualisiere Glimmertal im App Store und lade sie dann noch einmal. Bewahre die Datei auf.';
  const changed = (f) => { const doc = JSON.parse(text); f(doc); return JSON.stringify(doc); };
  const files = [
    ['höherer Inhaltsstand', changed((d) => { d.world.records.world.info.content = 99; }), NEWER],
    ['unbekannter Generator', changed((d) => { d.world.generator = 99; }), NEWER],
    ['neueres Weltformat', changed((d) => { d.format = 99; d.world.format = 99; }), NEWER],
    ['unbekannter Block', changed((d) => { d.world.blockEdits[0].blockId = 'block.morgen'; }), UNKNOWN],
    ['unbekannter Gegenstand', changed((d) => { Object.values(d.world.records.inventory)[0].items['item.morgen'] = 1; }), UNKNOWN],
    ['Datei eines anderen Programms', '{"kein":"hof"}', 'Das ist keine Glimmertal-Welt. Ihr Name endet auf „.glimmertal.world“.'],
    ['Welt mit unmöglichen Grenzen (S11)', changed((d) => { d.world.bounds = { min: [-100000, 0, -100000], max: [100000, 64, 100000] }; }), 'Die Datei ist keine Glimmertal-Welt oder beschädigt.'],
    ['fehlendes Feld', changed((d) => { delete d.world.clock; }), 'Die Datei ist keine Glimmertal-Welt oder beschädigt.'],
  ];
  for (const [what, body, want] of files) {
    await C.page.setInputFiles(`${WIN} [data-field="world-file"]`, { name: 'neu.glimmertal.world', mimeType: 'application/json', buffer: Buffer.from(body) });
    await C.page.waitForFunction(([w, x]) => document.querySelector(`${w} .glim-start-note`)?.textContent === x, [WIN, want], { timeout: 8000 }).catch(() => {});
    const note = await C.page.textContent(`${WIN} .glim-start-note`);
    t.check(`C: ${what} nennt den passenden Rat, nichts wird geladen`, note === want && (await menuReady(C)).length === 0, `„${note}“`);
    if (what === 'höherer Inhaltsstand') await shot(C, '10-neuere-fassung-C');
  }
  await C.page.setInputFiles(`${WIN} [data-field="world-file"]`, { name: dl.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(text) });
  await C.page.waitForSelector(rowSel(W.worldId), { timeout: 8000 }).catch(() => {});
  const rowsC = await menuReady(C);
  const noteC = await C.page.textContent(`${WIN} .glim-start-note`);
  t.check('C: ein frisches Profil lädt die Datei, die Welt steht in der Liste', rowsC.length === 1 && rowsC[0].worldId === W.worldId && rowsC[0].name === 'Wiesenhof am Bach' && /ist geladen/.test(noteC), `„${noteC}“`);
  metrics.open.importedC = await openFromList(C, W.worldId);
  const cHead = await ses(C, (s) => s.net.store.head());
  t.check('C öffnet sie mit gleichem Fingerabdruck wie bei A', cHead?.hash === aWorld.head.hash && cHead.rev === aWorld.head.rev, `rev ${cHead?.rev} ${cHead?.hash?.slice(0, 16)}…`);
  const hC = await helper(H, 'H4');
  helpers.push(hC);
  const cC = await connect(C, hC);
  await loaded(C);
  const vC = await view(C);
  const fileEdits = JSON.parse(text).world.blockEdits;
  t.check('C spielt die importierte Welt mit einem Hilfsgerät: Blöcke wie in der Datei, Laterne und Stein von A sind da', cC.ok && editsKey(vC.edits) === editsKey(fileEdits) && (await dbg(C, (d, p) => d.block(...p), W.lantern)) === 'block.lantern'
    && (await dbg(C, (d, pos) => d.block(...pos), xa.pos)) === 'block.stone', `${vC.edits.length} Blockänderungen`);
  await toMenu(C);
  await hC.close();
  keep(C);
  // Welt aus Datei, die es hier schon gibt: ersetzen, als Kopie laden, jede behält ihre Figur (S6)
  expected.push(...STORAGE_EXPECTED);
  logs.push(...await datei(H, t, run.dir));
  until_(10);

  // ====================================================================
  part(11, 'Welt löschen, Speicher nicht verfügbar');
  // ====================================================================
  await menuReady(C);
  const dbBefore = await dbInfo(C, W.worldId);
  await C.page.click(`${rowSel(W.worldId)} [data-act="remove-world"]`);
  await C.page.waitForSelector(`${rowSel(W.worldId)} [data-act="remove-yes"]`, { timeout: 8000 });      // die Frage liest die Liste erst frisch (S12)
  const askText = await C.page.textContent(rowSel(W.worldId));
  await C.page.click(`${rowSel(W.worldId)} [data-act="remove-yes"]`);
  await C.page.waitForFunction((s) => !document.querySelector(s), rowSel(W.worldId), { timeout: 8000 }).catch(() => {});
  const dbAfter = await dbInfo(C, W.worldId);
  const dbAll = await dbInfo(C);
  t.check('Löschen fragt nach und entfernt die Welt aus der Liste', /löschen\?/.test(askText) && (await menuRows(C)).length === 0, askText);
  t.check('… und aus der Datenbank (Welt, Schnappschüsse, Journal)', dbBefore.stores.worlds.count === 1 && dbAfter.stores.worlds.count === 0 && dbAfter.stores.snapshots.count === 0 && dbAfter.stores.events.count === 0 && dbAll.bytes === 0,
    `vorher ${j(Object.fromEntries(Object.entries(dbBefore.stores).map(([k, v]) => [k, v.count])))}, nachher ${j(Object.fromEntries(Object.entries(dbAfter.stores).map(([k, v]) => [k, v.count])))}`);
  keep(C);
  // Speicher gesperrt: IndexedDB fableos-glimmer lässt sich nicht öffnen (wie in einem privaten Fenster mit Sperre)
  const N = await openContext(H, { tag: 'N: ', init: BLOCK });
  await desktop(N.page);
  await storeInstall(N.page);
  await N.page.waitForFunction((w) => /nicht erreichbar/.test(document.querySelector(`${w} .glim-start-stage`)?.textContent || ''), WIN, { timeout: 10000 }).catch(() => {});
  const nm = await N.page.evaluate((w) => ({
    stage: document.querySelector(`${w} .glim-start-stage`)?.textContent, list: !!document.querySelector(`${w} .glim-worlds:not([hidden])`),
    ways: [...document.querySelectorAll(`${w} [data-way]`)].map((b) => `${b.dataset.way}:${b.querySelector('span')?.textContent}:${b.disabled ? 'aus' : 'an'}`),
  }), WIN);
  expected.push([/^N: warning: \[glimmer\] Speicher für Welten/, 'gesperrter Speicher: die Sitzung meldet den Rückfall als Warnung']);
  t.check('Speicher gesperrt: das Startmenü erklärt es und bietet das Spiel ohne Speichern an', /nicht erreichbar/.test(nm.stage) && /bis zum Schließen/.test(nm.stage) && !nm.list && nm.ways.includes('open:Welt öffnen:an') && nm.ways.includes('join:Beitreten:an'), `${nm.stage} · ${nm.ways.join(', ')}`);
  await shot(N, '11-ohne-speicher-N');
  await N.page.click(way('open'));
  const hN = await helper(H, 'H5');
  helpers.push(hN);
  const cN = await connect(N, hN);
  t.check('ohne Speicher: „Welt öffnen“ lädt ein, eine Mitspielerin tritt bei, beide spielen', cN.ok, `${cN.ms} ms`);
  keep(N);
  await N.close();
  await hN.close();
  // „Gemeinsam sichern“ mit einem Gerät ohne Speicher, beide Rollen (S3)
  logs.push(...await fluechtig(H, t, run.dir));
  until_(11);

  // ====================================================================
  part(12, 'Der Browser trennt die Datenbank mitten in der Partie');
  // ====================================================================
  logs.push(...await trennung(H, t, run.dir));
  until_(12);

  // ====================================================================
  part(13, 'Kein Platz mehr auf dem Gerät');
  // ====================================================================
  logs.push(...await platz(H, t, run.dir));
  until_(13);

  // ====================================================================
  part(14, 'Zwei Fenster desselben Profils');
  // ====================================================================
  logs.push(...await fenster(H, t, run.dir));
  metrics.db.final = { a: await dbInfo(A), b: await dbInfo(B) };
} catch (err) {
  if (!(err instanceof Stop)) {
    t.check(`Lauf ohne Abbruch: ${String(err?.message || err).split('\n')[0]}`, false, (err?.stack || '').split('\n').slice(1, 3).join(' | '));
    await shot(A, 'abbruch-A');
    await shot(B, 'abbruch-B');
    if (C) await shot(C, 'abbruch-C');
  } else t.note(`(Lauf nach Teil ${BIS} beendet)`);
} finally {
  for (const p of [A, B, C, ...helpers]) keep(p);
  await A?.close();
  await B?.close();
  await C?.close();
  for (const x of helpers) await x.close();
  if (H) await closeAll(H);
}

// Erwartete Warnungen herausnehmen und nennen
const left = [];
const seenExpected = new Map();
for (const line of logs) {
  const hit = expected.find(([re]) => re.test(line));
  if (hit) seenExpected.set(hit[1], (seenExpected.get(hit[1]) || 0) + 1); else left.push(line);
}
for (const [why, n] of seenExpected) t.note(`erwartete Warnung (${n}×): ${why}`);
metrics.totalSeconds = Math.round((Date.now() - T0) / 1000);
const failed = t.done(left);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/1i-abnahme.mjs\nProfile: plan/glimmertal/.lokal/profile/${PA}, ${PB}, ${PC} (dauerhaft), Hilfsgeräte als frische Kontexte\nNode ${process.version} · ${new Date().toISOString()} · ${metrics.totalSeconds} s\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
